// /api/forms/files — รูปหลักฐานของแบบฟอร์มสาขา (bucket ส่วนตัว) · POST multipart run_id, field_id, file · DELETE ?id= (เฉพาะรูปที่ตัวเองแนบ ก่อนส่งผล)
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { FORM_BUCKET, formsReady, must, needBranch, storeCtx, formAccess } from "@/lib/server/forms";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heic" };
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
async function openRun(req: NextRequest, id: string) {
  const c = await storeCtx(req), sb = supabaseAdmin();
  if (!c.can.fill || !c.actor) throw new PosError("ไม่มีสิทธิ์กรอกแบบฟอร์ม", 403);
  if (!UUID.test(id) || !(await formsReady(sb))) throw new PosError("ไม่พบงานนี้", 404);
  const run = (await sb.from("pos_form_runs").select("id,branch_id,form_id,cancelled_at").eq("id", id).maybeSingle()).data as { id: string; branch_id: string; form_id: string; cancelled_at: string | null } | null;
  if (!run) throw new PosError("ไม่พบงานนี้", 404);
  needBranch(c, run.branch_id);
  const form = (await sb.from("pos_forms").select("*").eq("id", run.form_id).maybeSingle()).data as { brand_id: string | null; access?: unknown } | null;
  if (!form || !formAccess(c, form).fill) throw new PosError("แบบฟอร์มนี้กำหนดคนกรอกไว้ และไม่มีชื่อคุณ", 403);
  if (run.cancelled_at || (must(await sb.from("pos_form_submissions").select("id").eq("run_id", id).neq("status", "returned").limit(1), "ตรวจงาน") as unknown[]).length) throw new PosError("งานนี้ปิดแล้ว แก้รูปไม่ได้", 409);
  return { c, sb, run, actor: c.actor };
}
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const fd = await req.formData().catch(() => null), f = fd?.get("file"), field = String(fd?.get("field_id") ?? "");
    if (!fd || !(f instanceof File) || !f.size) throw new PosError("ยังไม่ได้เลือกรูป");
    const { sb, run, actor } = await openRun(req, String(fd.get("run_id") ?? ""));
    const mime = (f.type || (/\.hei[cf]$/i.test(f.name) ? "image/heic" : "")).toLowerCase(), ext = EXT[mime];
    if (!ext) throw new PosError("รองรับเฉพาะรูปภาพ"); if (f.size > 15 * 1024 * 1024) throw new PosError("รูปใหญ่เกิน 15MB");
    const form = (await sb.from("pos_forms").select("fields").eq("id", run.form_id).single()).data as { fields: { id: string }[] } | null;
    if (!form?.fields.some((x) => x.id === field)) throw new PosError("ไม่พบคำถามนี้ในแบบฟอร์ม กรุณาโหลดใหม่", 409);
    if ((must(await sb.from("pos_form_files").select("id").eq("run_id", run.id).is("deleted_at", null).limit(101), "ตรวจรูป") as unknown[]).length >= 100) throw new PosError("แนบรูปได้ไม่เกิน 100 รูปต่องาน");
    const path = `${run.id}/${randomUUID()}.${ext}`, up = await sb.storage.from(FORM_BUCKET).upload(path, Buffer.from(await f.arrayBuffer()), { contentType: mime, upsert: false });
    if (up.error) throw new PosError("อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง", 503);
    const r = await sb.from("pos_form_files").insert({ run_id: run.id, field_id: field, path, mime, size_bytes: f.size, file_name: f.name.slice(0, 200), created_by: actor }).select("id,created_at").single();
    if (r.error) { await sb.storage.from(FORM_BUCKET).remove([path]); throw new PosError("บันทึกรูปไม่สำเร็จ", 503); }
    const url = (await sb.storage.from(FORM_BUCKET).createSignedUrl(path, 3600)).data?.signedUrl ?? null;
    return reply({ file: { id: r.data.id, field_id: field, url, name: f.name, by: null, at: r.data.created_at, mine: true } });
  } catch (e) { return fail(e); }
}
export async function DELETE(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const id = req.nextUrl.searchParams.get("id") ?? ""; if (!UUID.test(id)) throw new PosError("รูปไม่ถูกต้อง");
    const row = (await supabaseAdmin().from("pos_form_files").select("id,run_id,created_by").eq("id", id).is("deleted_at", null).maybeSingle()).data as { run_id: string; created_by: string } | null;
    if (!row) throw new PosError("ไม่พบรูป", 404);
    const { sb, actor } = await openRun(req, row.run_id);
    if (row.created_by !== actor) throw new PosError("ลบได้เฉพาะรูปที่คุณแนบเอง", 403);
    must(await sb.from("pos_form_files").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("id"), "ลบรูป");
    return reply({ ok: true });
  } catch (e) { return fail(e); }
}
