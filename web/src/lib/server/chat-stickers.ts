// สติกเกอร์ในแชท — เก็บเป็นไฟล์ใน bucket ส่วนตัว chat-files ล้วน ๆ (ไม่ใช้ตาราง)
//   stickers/img/<uuid>.<png|webp|gif>  รูปสติกเกอร์ ไม่ลบ (ข้อความเก่ายังต้องแสดงได้) · stickers/my/<pid>/<ชื่อเดียวกัน>  = อยู่ในชุดของคนนั้น
import type { SupabaseClient } from "@supabase/supabase-js";
import { CHAT_BUCKET, type ChatCtx } from "@/lib/server/chat";
import { PosError } from "@/lib/server/pos-context";
import { STICKER_ID, STICKER_MAX, STICKER_SIZE } from "@/lib/chat-types";

const img = (id: string) => `stickers/img/${id}`, my = (c: ChatCtx, id = "") => `stickers/my/${c.pid}${id && `/${id}`}`;
const MIME = { png: "image/png", webp: "image/webp", gif: "image/gif" } as const;
const idOf = (v: unknown) => { const id = String(v ?? ""); if (!STICKER_ID.test(id)) throw new PosError("ไม่พบสติกเกอร์นี้", 404); return id; };
export function stickersAllowed(c: ChatCtx) { if (!c.can.sticker) throw new PosError("ไม่มีสิทธิ์ใช้สติกเกอร์ในแชท", 403); }

export async function myStickers(sb: SupabaseClient, c: ChatCtx): Promise<string[]> {
  const r = await sb.storage.from(CHAT_BUCKET).list(my(c), { limit: STICKER_MAX + 20, sortBy: { column: "created_at", order: "desc" } });
  if (r.error) throw Error(r.error.message);
  return (r.data ?? []).map((f) => f.name).filter((n) => STICKER_ID.test(n));
}
/** ตรวจว่ามีรูปจริง (รหัสสุ่ม 122 บิต เดาไม่ได้) */
export async function stickerExists(sb: SupabaseClient, v: unknown): Promise<string> {
  const id = idOf(v), r = await sb.storage.from(CHAT_BUCKET).list("stickers/img", { limit: 1, search: id }); if (r.error) throw Error(r.error.message);
  if (!r.data?.some((f) => f.name === id)) throw new PosError("ไม่พบสติกเกอร์นี้", 404); return id;
}
async function join(sb: SupabaseClient, c: ChatCtx, id: string) {
  const mine = await myStickers(sb, c); if (mine.includes(id)) return;
  if (mine.length >= STICKER_MAX) throw new PosError(`เก็บสติกเกอร์ได้สูงสุด ${STICKER_MAX} ตัว เอาตัวที่ไม่ใช้ออกก่อน`, 409);
  const r = await sb.storage.from(CHAT_BUCKET).upload(my(c, id), Buffer.from("1"), { contentType: "text/plain", upsert: true }); if (r.error) throw Error(r.error.message);
}
export async function keepSticker(sb: SupabaseClient, c: ChatCtx, v: unknown, on: boolean) {
  stickersAllowed(c); if (on) return join(sb, c, await stickerExists(sb, v));
  const r = await sb.storage.from(CHAT_BUCKET).remove([my(c, idOf(v))]); if (r.error) throw Error(r.error.message);
}
export async function addSticker(sb: SupabaseClient, c: ChatCtx, buf: Buffer): Promise<string> {
  stickersAllowed(c); if (buf.length > STICKER_SIZE) throw new PosError("สติกเกอร์ใหญ่เกิน 1MB", 413);
  const ext = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "png" : /^GIF8[79]a/.test(buf.toString("latin1", 0, 6)) ? "gif" : buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP" ? "webp" : null;
  if (!ext) throw new PosError("รูปนี้ทำเป็นสติกเกอร์ไม่ได้ ลองใช้ PNG, JPG หรือ GIF");
  if ((await myStickers(sb, c)).length >= STICKER_MAX) throw new PosError(`เก็บสติกเกอร์ได้สูงสุด ${STICKER_MAX} ตัว เอาตัวที่ไม่ใช้ออกก่อน`, 409);
  const id = `${crypto.randomUUID()}.${ext}`, up = await sb.storage.from(CHAT_BUCKET).upload(img(id), buf, { contentType: MIME[ext], upsert: false }); if (up.error) throw Error(up.error.message);
  await join(sb, c, id); return id;
}
export async function stickerFile(sb: SupabaseClient, v: unknown): Promise<{ data: ArrayBuffer; mime: string }> {
  const id = idOf(v), f = await sb.storage.from(CHAT_BUCKET).download(img(id)); if (f.error || !f.data) throw new PosError("ไม่พบสติกเกอร์นี้", 404);
  return { data: await f.data.arrayBuffer(), mime: MIME[id.split(".")[1] as keyof typeof MIME] };
}
