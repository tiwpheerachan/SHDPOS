// แบบฟอร์มที่เปิดเป็นลิงก์สาธารณะ (0185) — ใช้ร่วม /api/share/form และรูปประกอบ · ส่งออกเฉพาะสิ่งที่คนตอบต้องเห็น
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { bkkToday } from "@/lib/count-schedule";
import { sniffImage } from "@/lib/server/image-kind";
import { FORM_BUCKET } from "@/lib/server/forms";
import { PHOTO_MAX, cleanPublicOpts, takesPhoto, type Answers, type FormField, type FormFile, type PublicOpts } from "@/lib/forms";
export type PublicForm = { id: string; name: string; description: string; fields: FormField[]; pass_pct: number; version: number; cover: string | null; opts: PublicOpts };
export async function publicForm(sb: SupabaseClient, token: string): Promise<PublicForm> {
  const f = /^[A-Za-z0-9_-]{20,64}$/.test(token) ? ((await sb.from("pos_forms").select("*").eq("public_token", token).maybeSingle()).data as unknown as (PublicForm & { active: boolean; visibility: string; public_opts: unknown }) | null) : null;
  if (!f || !f.active || f.visibility !== "public") throw new PosError("ไม่พบแบบฟอร์มนี้ หรือเจ้าของปิดลิงก์แล้ว", 404);
  return { id: f.id, name: f.name, description: f.description, fields: f.fields, pass_pct: f.pass_pct, version: f.version, cover: f.cover ?? null, opts: cleanPublicOpts(f.public_opts) };
}
/** ปิดรับแล้วเพราะอะไร (null = ยังรับอยู่) */
export async function closedWhy(sb: SupabaseClient, f: PublicForm): Promise<"until" | "limit" | null> {
  if (f.opts.until && bkkToday() > f.opts.until) return "until";
  if (!f.opts.limit) return null;
  const r = await sb.from("pos_form_responses").select("id", { count: "exact", head: true }).eq("form_id", f.id).eq("source", "public").is("deleted_at", null);
  if (r.error) throw new PosError("ตรวจจำนวนคำตอบไม่สำเร็จ ลองอีกครั้ง", 503);
  return (r.count ?? 0) >= f.opts.limit ? "limit" : null;
}
// กันส่งรัว (ต่อเครื่องเซิร์ฟเวอร์): ต่อผู้ส่ง 40 ครั้ง และต่อฟอร์ม 600 ครั้ง ใน 10 นาที
const hits = new Map<string, number[]>();
export function tooFast(form: string, ip: string, one = 40, all = 600): boolean {
  const now = Date.now(), over = (k: string, max: number) => { const l = (hits.get(k) ?? []).filter((t) => now - t < 600_000); if (l.length >= max) { hits.set(k, l); return true; } l.push(now); hits.set(k, l); return false; };
  if (hits.size > 5000) for (const [k, l] of hits) if (now - (l[l.length - 1] ?? 0) > 600_000) hits.delete(k);
  return over(`${form}|${ip}`, one) || over(form, all);
}

// ── รูปจากลิงก์สาธารณะ (0188) ──
let up = false, upAt = 0;
export async function linkPhotosReady(sb: SupabaseClient): Promise<boolean> {
  if (up || Date.now() - upAt < 30_000) return up;
  up = !(await sb.from("pos_form_response_files").select("id").limit(1)).error; upAt = Date.now();
  return up;
}
type FileRow = { id: string; field_id: string; path: string; created_at: string };
const MAX_BYTES = 10 * 1024 * 1024, /** รูปต่อการตอบหนึ่งชุด */ MAX_EACH = 60, /** รูปที่อัปแล้วยังไม่ส่ง ต่อฟอร์มใน 24 ชม. (กันถมที่เก็บ) */ MAX_OPEN = 1500;
const outFile = (x: FileRow, url: string | null): FormFile => ({ id: x.id, field_id: x.field_id, url, name: null, by: null, at: x.created_at, mine: true });
/** รูปของการตอบที่ยังไม่ส่ง (เปิดหน้าใหม่แล้วรูปยังอยู่) */
export async function draftFiles(sb: SupabaseClient, f: PublicForm, cid: string): Promise<FormFile[]> {
  if (!(await linkPhotosReady(sb))) return [];
  const r = await sb.from("pos_form_response_files").select("id,field_id,path,created_at").eq("form_id", f.id).eq("client_id", cid).is("response_id", null).is("deleted_at", null).order("created_at", { ascending: true }).limit(MAX_EACH);
  if (r.error) throw new PosError("อ่านรูปไม่สำเร็จ ลองอีกครั้ง", 503);
  const rows = (r.data ?? []) as FileRow[]; if (!rows.length) return [];
  const urls = (await sb.storage.from(FORM_BUCKET).createSignedUrls(rows.map((x) => x.path), 3600)).data ?? [];
  return rows.map((x, i) => outFile(x, urls[i]?.signedUrl ?? null));
}
export async function addFile(sb: SupabaseClient, f: PublicForm, cid: string, field: string, file: File): Promise<FormFile> {
  if (!(await linkPhotosReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้รูปในลิงก์สาธารณะ (0188)", 503);
  const q = f.fields.find((x) => x.id === field); if (!q || !takesPhoto(q)) throw new PosError("ข้อนี้ไม่ได้ขอรูป โหลดหน้านี้ใหม่อีกครั้ง", 409);
  if (file.size > MAX_BYTES) throw new PosError("รูปใหญ่เกิน 10MB");
  const buf = Buffer.from(await file.arrayBuffer()), kind = sniffImage(buf); if (!kind) throw new PosError("รองรับเฉพาะรูปภาพ JPG PNG WEBP หรือ HEIC");
  const [mine, open, sent] = await Promise.all([sb.from("pos_form_response_files").select("id,field_id").eq("client_id", cid).is("deleted_at", null).limit(MAX_EACH + 1),
    sb.from("pos_form_response_files").select("id", { count: "exact", head: true }).eq("form_id", f.id).is("response_id", null).gte("created_at", new Date(Date.now() - 86_400_000).toISOString()),
    sb.from("pos_form_responses").select("id").eq("client_id", cid).limit(1)]);
  if (mine.error || open.error || sent.error) throw new PosError("ตรวจรูปไม่สำเร็จ ลองอีกครั้ง", 503);
  if (sent.data?.length) throw new PosError("คำตอบนี้ส่งไปแล้ว", 409);
  const had = (mine.data ?? []) as { field_id: string }[]; if (had.length >= MAX_EACH || had.filter((x) => x.field_id === field).length >= PHOTO_MAX) throw new PosError("แนบรูปครบจำนวนแล้ว");
  if ((open.count ?? 0) >= MAX_OPEN) throw new PosError("ตอนนี้มีรูปเข้ามามากเกินไป ลองใหม่ภายหลัง", 429);
  const path = `public/${f.id}/${randomUUID()}.${kind.ext}`, put = await sb.storage.from(FORM_BUCKET).upload(path, buf, { contentType: kind.mime, upsert: false }); if (put.error) throw new PosError("อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง", 503);
  const r = await sb.from("pos_form_response_files").insert({ form_id: f.id, client_id: cid, field_id: field, path, mime: kind.mime, size_bytes: buf.length }).select("id,field_id,path,created_at").single();
  if (r.error) { await sb.storage.from(FORM_BUCKET).remove([path]); throw new PosError("บันทึกรูปไม่สำเร็จ", 503); }
  return outFile(r.data as FileRow, (await sb.storage.from(FORM_BUCKET).createSignedUrl(path, 3600)).data?.signedUrl ?? null);
}
export async function dropFile(sb: SupabaseClient, f: PublicForm, cid: string, id: string) {
  const r = await sb.from("pos_form_response_files").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("form_id", f.id).eq("client_id", cid).is("response_id", null).is("deleted_at", null).select("id");
  if (r.error) throw new PosError("ลบรูปไม่สำเร็จ ลองอีกครั้ง", 503); if (!r.data?.length) throw new PosError("ไม่พบรูป", 404);
}
/** เหลือเฉพาะรูปที่ผู้ส่งคนนี้แนบไว้กับข้อนั้นจริง → คืนรหัสรูปที่ใช้ */
export async function keepFiles(sb: SupabaseClient, f: PublicForm, cid: string, a: Answers): Promise<string[]> {
  const want = Object.values(a).some((x) => x.files?.length), have = new Map((want ? await draftFiles(sb, f, cid) : []).map((x) => [x.id, x.field_id])), used: string[] = [];
  for (const [k, x] of Object.entries(a)) if (x.files) { x.files = x.files.filter((i) => have.get(i) === k); if (x.files.length) used.push(...x.files); else delete x.files; }
  return used;
}
