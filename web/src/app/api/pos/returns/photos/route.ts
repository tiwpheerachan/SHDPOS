// /api/pos/returns/photos — รูปสภาพสินค้าที่รับคืน (Storage ส่วนตัว · bucket return-evidence · 0156)
//   GET  ?return_id=                                → รูปของใบคืน (signed URL 1 ชม.)
//   POST multipart: return_id, order_item_id?, file[] → แนบรูป (jpeg/png/webp/heic ≤ 10MB · ≤ 6 รูป/ครั้ง)
//   สิทธิ์: ผู้ขอคืน/ผู้อนุมัติ ในสาขาของใบคืน (หลังบ้าน: return.view)
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isSameOrigin } from "@/lib/server/same-origin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const BUCKET = "return-evidence";
const MAX = 10 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heic" };
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

async function ctx(req: NextRequest, returnId: string) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return { error: reply({ error: "กรุณาเข้าสู่ระบบ" }, 401) };
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) return { error: reply({ error: "ไม่มีสิทธิ์" }, 403) };
  if (!["return.create", "return.approve", "return.view"].some((k) => hasPerm(profile.email, authz, k as "return.create")) && authz.permission_overrides?.["return.create"] !== "approval")
    return { error: reply({ error: "ไม่มีสิทธิ์ดูรูปการคืน" }, 403) };
  if (!UUID.test(returnId)) return { error: reply({ error: "ระบุใบคืนไม่ถูกต้อง" }, 400) };
  const r = await supabaseAdmin().from("returns").select("id,branch_id,return_no,status").eq("id", returnId).maybeSingle();
  if (!r.data) return { error: reply({ error: "ไม่พบใบคืน" }, 404) };
  const allowed = await visibleBranchIds(authz);
  if (allowed !== null && !allowed.includes(r.data.branch_id as string)) return { error: reply({ error: "ไม่มีสิทธิ์ในสาขานี้" }, 403) };
  return { actor: authz.employee_id, ret: r.data as { id: string; branch_id: string; return_no: string; status: string } };
}

export async function GET(req: NextRequest) {
  const c = await ctx(req, req.nextUrl.searchParams.get("return_id") ?? "");
  if ("error" in c) return c.error;
  const sb = supabaseAdmin();
  const rows = await sb.from("return_photos").select("id,order_item_id,path,mime,taken_by,taken_at").eq("return_id", c.ret.id).order("taken_at");
  if (rows.error) return reply({ error: "อ่านรูปไม่สำเร็จ — ตรวจ migration 0156" }, 503);
  const list = rows.data ?? [];
  const signed = list.length ? await sb.storage.from(BUCKET).createSignedUrls(list.map((r) => r.path as string), 3600) : { data: [] as { signedUrl: string }[] };
  return reply({ photos: list.map((r, i) => ({ ...r, url: signed.data?.[i]?.signedUrl ?? null })) });
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const form = await req.formData().catch(() => null);
  if (!form) return reply({ error: "ข้อมูลอัปโหลดไม่ถูกต้อง" }, 400);
  const c = await ctx(req, String(form.get("return_id") ?? ""));
  if ("error" in c) return c.error;
  const item = String(form.get("order_item_id") ?? "").trim() || null;
  if (item && !UUID.test(item)) return reply({ error: "รายการไม่ถูกต้อง" }, 400);
  const files = form.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f).slice(0, 6);
  if (!files.length) return reply({ error: "ไม่มีไฟล์รูป" }, 400);
  const sb = supabaseAdmin();
  const saved: string[] = [];
  for (const f of files) {
    const mime = f.type || "image/jpeg";
    const ext = EXT[mime];
    if (!ext) return reply({ error: "รองรับเฉพาะรูป jpg/png/webp/heic" }, 400);
    if (f.size > MAX) return reply({ error: "รูปใหญ่เกิน 10MB" }, 400);
    const path = `${c.ret.branch_id}/${c.ret.id}/${randomUUID()}.${ext}`;
    const up = await sb.storage.from(BUCKET).upload(path, Buffer.from(await f.arrayBuffer()), { contentType: mime, upsert: false });
    if (up.error) return reply({ error: `อัปโหลดไม่สำเร็จ: ${up.error.message}` }, 503);
    const ins = await sb.from("return_photos").insert({ return_id: c.ret.id, order_item_id: item, path, mime, taken_by: c.actor }).select("id").single();
    if (ins.error) return reply({ error: "บันทึกรูปไม่สำเร็จ" }, 503);
    saved.push(ins.data.id as string);
  }
  return reply({ ok: true, ids: saved });
}
