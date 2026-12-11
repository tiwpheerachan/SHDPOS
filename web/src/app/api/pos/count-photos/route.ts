// /api/pos/count-photos — รูปหลักฐานการนับสต๊อก (Storage ส่วนตัว · bucket count-evidence · 0144)
//   GET    ?session_id=                                  → รูปทั้งหมดของรอบนับ (สินค้า · ผู้ถ่าย · เวลา · signed URL 1 ชม.)
//   POST   multipart: session_id, product_id?, note?, file[]  → อัปโหลด (0163: รูป/PDF/วิดีโอสั้น/เอกสาร · รูป ≤ 15MB · วิดีโอ ≤ 60MB · อื่น ≤ 20MB
//                                                               · ≤ 10 ไฟล์/ครั้ง — หน้าเว็บส่งเป็นชุด จึงแนบได้ไม่จำกัด)
//   DELETE ?photo_id=                                    → ลบแบบเก็บประวัติ (soft delete · ไฟล์จริงเก็บไว้เป็นหลักฐาน)
//                                                          เฉพาะผู้ถ่าย หรือผู้มีสิทธิ์อนุมัติผลนับ · ลบไม่ได้หลังอนุมัติแล้ว
//   สิทธิ์: inventory.count ในสาขาของรอบนับ
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { hasPerm } from "@/lib/sso/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const BUCKET = "count-evidence";
const MAX_FILES = 10;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heic", "image/gif": "gif",
  "application/pdf": "pdf", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/3gpp": "3gp",
  "text/plain": "txt", "text/csv": "csv", "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
const BY_NAME: Record<string, string> = Object.fromEntries(Object.entries(EXT).map(([m, e]) => [e, m]).concat([["jpeg", "image/jpeg"], ["heif", "image/heif"], ["m4v", "video/mp4"]]));
const maxFor = (mime: string) => (mime.startsWith("video/") ? 60 : mime.startsWith("image/") ? 15 : 20) * 1024 * 1024;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown, fallback: string) => reply({ error: e instanceof Error ? e.message : fallback }, e instanceof PosError ? e.status : 400);

async function sessionOf(id: string) {
  if (!UUID.test(id)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
  const { data, error } = await supabaseAdmin().from("pos_count_sessions").select("id,branch_id,status,count_no").eq("id", id).maybeSingle();
  if (error) throw new PosError("อ่านรอบนับไม่สำเร็จ", 503);
  if (!data) throw new PosError("ไม่พบรอบนับ", 404);
  return data as { id: string; branch_id: string; status: string; count_no: string };
}

export async function GET(req: NextRequest) {
  try {
    const s = await sessionOf(req.nextUrl.searchParams.get("session_id") ?? "");
    const ctx = await posContext(req, "inventory.count", s.branch_id);
    const canApprove = hasPerm(ctx.profile.email, ctx.authz, "inventory.count_approve");
    const sb = supabaseAdmin();
    const rows = await sb.from("pos_count_photos").select("id,product_id,path,mime,note,taken_by,taken_at,file_name,size_bytes").eq("session_id", s.id).is("deleted_at", null).order("taken_at");
    if (rows.error) throw new PosError("อ่านรูปหลักฐานไม่สำเร็จ — ตรวจ migration 0144", 503);
    const list = rows.data ?? [];
    const signed = list.length ? await sb.storage.from(BUCKET).createSignedUrls(list.map((r) => r.path as string), 3600) : { data: [] as { signedUrl: string }[] };
    const pids = [...new Set(list.map((r) => r.product_id).filter(Boolean))] as string[];
    const eids = [...new Set(list.map((r) => r.taken_by).filter(Boolean))] as string[];
    const [prods, emps] = await Promise.all([
      pids.length ? sb.from("products").select("id,sku,name_th").in("id", pids) : Promise.resolve({ data: [] as { id: string; sku: string; name_th: string }[] }),
      eids.length ? sb.from("employees").select("id,first_name,last_name,nickname,photo_url").in("id", eids) : Promise.resolve({ data: [] as Record<string, string | null>[] }),
    ]);
    const P = new Map((prods.data ?? []).map((p) => [p.id as string, p]));
    const E = new Map((emps.data ?? []).map((e) => [e.id as string, e]));
    const locked = s.status === "approved";
    return reply({
      status: s.status,
      photos: list.map((r, i) => {
        const p = r.product_id ? P.get(r.product_id as string) : undefined;
        const e = r.taken_by ? E.get(r.taken_by as string) : undefined;
        return {
          id: r.id, product_id: r.product_id, sku: p?.sku ?? null, product_name: p?.name_th ?? null, note: r.note, mime: r.mime, file_name: r.file_name ?? null, size_bytes: r.size_bytes ?? null,
          taken_by: r.taken_by, taken_by_name: e ? ([e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname) : null, taken_by_photo: e?.photo_url ?? null,
          taken_at: r.taken_at, url: signed.data?.[i]?.signedUrl ?? null,
          can_delete: !locked && (r.taken_by === ctx.actorId || canApprove),
        };
      }),
    });
  } catch (e) { return fail(e, "อ่านรูปหลักฐานไม่สำเร็จ"); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const form = await req.formData().catch(() => null);
    if (!form) throw new PosError("ข้อมูลอัปโหลดไม่ถูกต้อง");
    const s = await sessionOf(String(form.get("session_id") ?? ""));
    const ctx = await posContext(req, "inventory.count", s.branch_id);
    if (s.status === "approved" || s.status === "cancelled") throw new PosError("รอบนับนี้ปิดแล้ว — แนบรูปเพิ่มไม่ได้", 409);
    const sb = supabaseAdmin();
    const pid = String(form.get("product_id") ?? "").trim() || null;
    if (pid) {
      if (!UUID.test(pid)) throw new PosError("รหัสสินค้าไม่ถูกต้อง");
      const ln = await sb.from("pos_count_lines").select("product_id").eq("session_id", s.id).eq("product_id", pid).maybeSingle();
      if (!ln.data) throw new PosError("สินค้านี้ไม่อยู่ในรอบนับ");
    }
    const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
    const all = form.getAll("file").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
    if (!all.length) throw new PosError("ยังไม่ได้เลือกไฟล์");
    if (all.length > MAX_FILES) throw new PosError(`ส่งได้ครั้งละไม่เกิน ${MAX_FILES} ไฟล์ (หน้าเว็บแบ่งส่งให้เอง)`);
    const done: { id: string; name: string }[] = [], skipped: { name: string; reason: string }[] = [];
    for (const f of all) {
      // บางเครื่อง (iOS HEIC) ไม่ส่งชนิดไฟล์มา → ดูจากนามสกุลแทน
      const mime = (f.type || BY_NAME[(f.name.split(".").pop() ?? "").toLowerCase()] || "").toLowerCase();
      const ext = EXT[mime];
      if (!ext) { skipped.push({ name: f.name, reason: "รองรับรูป · PDF · วิดีโอ (MP4/MOV/WEBM) · Excel/Word/CSV/TXT" }); continue; }
      if (f.size > maxFor(mime)) { skipped.push({ name: f.name, reason: `ใหญ่เกิน ${Math.round(maxFor(mime) / 1048576)}MB` }); continue; }
      if (!f.size) { skipped.push({ name: f.name, reason: "ไฟล์ว่าง" }); continue; }
      const path = `${s.id}/${randomUUID()}.${ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, Buffer.from(await f.arrayBuffer()), { contentType: mime, upsert: false });
      if (up.error) { skipped.push({ name: f.name, reason: `อัปโหลดไม่สำเร็จ: ${up.error.message}` }); continue; }
      const ins = await sb.from("pos_count_photos").insert({ session_id: s.id, product_id: pid, path, mime, note, taken_by: ctx.actorId, file_name: f.name.slice(0, 200), size_bytes: f.size }).select("id").single();
      if (ins.error) { await sb.storage.from(BUCKET).remove([path]); skipped.push({ name: f.name, reason: "บันทึกไม่สำเร็จ" }); continue; }
      done.push({ id: ins.data.id as string, name: f.name });
    }
    if (done.length) await sb.from("audit_logs").insert({ action: "stock_count", actor_id: ctx.actorId, branch_id: s.branch_id, ref_table: "pos_count_sessions", ref_id: s.id, ref_no: s.count_no,
      after_data: { event: "photo_add", photos: done.map((d) => d.id), product_id: pid } });
    return reply({ ok: done.length > 0, uploaded: done.length, ids: done.map((d) => d.id), skipped, error: done.length ? undefined : skipped[0]?.reason }, done.length ? 200 : 400);
  } catch (e) { return fail(e, "อัปโหลดรูปไม่สำเร็จ"); }
}

export async function DELETE(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const photoId = req.nextUrl.searchParams.get("photo_id") ?? "";
    if (!UUID.test(photoId)) throw new PosError("ระบุรูปไม่ถูกต้อง");
    const sb = supabaseAdmin();
    const row = await sb.from("pos_count_photos").select("id,session_id,taken_by,product_id").eq("id", photoId).is("deleted_at", null).maybeSingle();
    if (!row.data) throw new PosError("ไม่พบรูป", 404);
    const s = await sessionOf(row.data.session_id as string);
    const ctx = await posContext(req, "inventory.count", s.branch_id);
    if (s.status === "approved") throw new PosError("รอบนับอนุมัติแล้ว — ลบรูปหลักฐานไม่ได้", 409);
    if (row.data.taken_by !== ctx.actorId && !hasPerm(ctx.profile.email, ctx.authz, "inventory.count_approve")) throw new PosError("ลบได้เฉพาะรูปที่คุณถ่ายเอง (หรือผู้มีสิทธิ์อนุมัติผลนับ)", 403);
    const up = await sb.from("pos_count_photos").update({ deleted_at: new Date().toISOString() }).eq("id", photoId).is("deleted_at", null);
    if (up.error) throw new PosError("ลบรูปไม่สำเร็จ", 503);
    await sb.from("audit_logs").insert({ action: "stock_count", actor_id: ctx.actorId, branch_id: s.branch_id, ref_table: "pos_count_sessions", ref_id: s.id, ref_no: s.count_no,
      after_data: { event: "photo_remove", photo: photoId, taken_by: row.data.taken_by, product_id: row.data.product_id } });
    return reply({ ok: true });
  } catch (e) { return fail(e, "ลบรูปไม่สำเร็จ"); }
}
