// POST /api/admin/sales-fields/upload (multipart) — อัปโหลดไฟล์หลักฐานเข้าคอลัมน์ไฟล์ของตารางยอดขาย
//   fields: order_key, field_id, file (รูป/PDF ≤15MB), thumb? (รูปย่อ jpeg ที่เบราว์เซอร์ทำให้), w?, h?
//   สิทธิ์เดียวกับการกรอกช่อง (sales.annotate / annotate_own + ล็อกรายบิล) · เก็บใน bucket ส่วนตัว คืน signed URL
//   คืน { item } — ผู้เรียกต้อง "set" รายการไฟล์ทั้งหมดของช่องต่อ (อัปโหลดอย่างเดียวยังไม่ผูกกับบิล)
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderKeyLock, SALES_FILE_BUCKET } from "@/lib/server/sales-field-values";
import { fieldAuthz } from "@/lib/server/sheet-source-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic", "image/heif": "heic", "application/pdf": "pdf" };
const MAX = 15 * 1024 * 1024;

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !(hasPerm(profile.email, authz, "sales.annotate") || hasPerm(profile.email, authz, "sales.annotate_own"))) return reply({ error: "ไม่มีสิทธิ์แนบไฟล์" }, 403);
  const fd = await req.formData().catch(() => null);
  if (!fd) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const key = String(fd.get("order_key") ?? "").slice(0, 300), fieldId = String(fd.get("field_id") ?? "");
  const file = fd.get("file"), thumb = fd.get("thumb");
  if (!key || !/^[0-9a-f-]{36}$/i.test(fieldId) || !(file instanceof File)) return reply({ error: "ข้อมูลไม่ครบ" }, 400);
  const ext = EXT[file.type];
  if (!ext) return reply({ error: "รองรับรูป (PNG/JPG/WEBP/GIF/HEIC) และ PDF เท่านั้น" }, 400);
  if (file.size > MAX) return reply({ error: "ไฟล์ใหญ่เกิน 15MB" }, 400);
  const sb = supabaseAdmin();
  const f = await sb.from("sales_fields").select("id,type").eq("id", fieldId).maybeSingle();
  if (f.data?.type !== "file") return reply({ error: "คอลัมน์นี้ไม่ใช่คอลัมน์ไฟล์" }, 400);
  const lock = await orderKeyLock(sb, await fieldAuthz({ email: profile.email, authz }), key);
  if (lock) return reply({ error: lock }, 403);
  const id = crypto.randomUUID(), path = `sales/${fieldId}/${id}.${ext}`;
  const up = await sb.storage.from(SALES_FILE_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (up.error) return reply({ error: up.error.message }, 500);
  let tpath: string | null = null;
  if (thumb instanceof File && thumb.type === "image/jpeg" && thumb.size <= 300_000) {
    tpath = `sales/${fieldId}/${id}-t.jpg`;
    const t = await sb.storage.from(SALES_FILE_BUCKET).upload(tpath, Buffer.from(await thumb.arrayBuffer()), { contentType: "image/jpeg", upsert: false });
    if (t.error) tpath = null;
  }
  const signed = await sb.storage.from(SALES_FILE_BUCKET).createSignedUrls([path, ...(tpath ? [tpath] : [])], 6 * 3600);
  const url = signed.data?.[0]?.signedUrl ?? null, thumb_url = tpath ? signed.data?.[1]?.signedUrl ?? null : null;
  const num = (k: string) => { const n = Math.round(Number(fd.get(k))); return Number.isFinite(n) && n > 0 ? n : null; };
  return reply({ item: { path, thumb: tpath, name: (file.name || `file.${ext}`).slice(0, 200), type: file.type, size: file.size, w: num("w"), h: num("h"), url, thumb_url } });
}
