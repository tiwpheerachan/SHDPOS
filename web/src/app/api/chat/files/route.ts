// POST /api/chat/files (multipart) — อัปโหลดไฟล์เข้าห้องแชท: thread, file (≤20MB), thumb? (jpeg ≤300KB), w?, h?
//   เก็บใน bucket ส่วนตัว chat-files · ชนิดไฟล์ตามรายการที่อนุญาต (ไม่เชื่อชนิดที่เบราว์เซอร์บอก) · คืน { item } ไว้แนบตอนส่งข้อความ
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { CHAT_BUCKET, chatCtx, memberOf } from "@/lib/server/chat";
import { CHAT_EXT, CHAT_FILE_MAX, extOf } from "@/lib/chat-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await chatCtx(req);
    if (Number(req.headers.get("content-length") ?? 0) > CHAT_FILE_MAX + 1024 * 1024) throw new PosError("ไฟล์ใหญ่เกิน 20MB", 413);
    const fd = await req.formData().catch(() => null), thread = String(fd?.get("thread") ?? ""), file = fd?.get("file"), thumb = fd?.get("thumb");
    if (!fd || !/^[0-9a-f-]{36}$/i.test(thread) || !(file instanceof File) || !file.size) throw new PosError("ข้อมูลไม่ครบ");
    if (file.size > CHAT_FILE_MAX) throw new PosError("ไฟล์ใหญ่เกิน 20MB", 413);
    const ext = extOf(file.name), mime = CHAT_EXT[ext];
    if (!mime) throw new PosError("ไฟล์ชนิดนี้ส่งไม่ได้ (รองรับรูป PDF Excel CSV Word PowerPoint วิดีโอ เสียง และ ZIP)");
    const sb = supabaseAdmin();
    await memberOf(sb, thread, c.key);
    const id = crypto.randomUUID(), path = `${thread}/${id}.${ext}`;
    const up = await sb.storage.from(CHAT_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: mime, upsert: false });
    if (up.error) throw Error(up.error.message);
    let tpath: string | null = null;
    if (mime.startsWith("image/") && thumb instanceof File && thumb.type === "image/jpeg" && thumb.size <= 300_000) {
      const t = await sb.storage.from(CHAT_BUCKET).upload(`${thread}/${id}-t.jpg`, Buffer.from(await thumb.arrayBuffer()), { contentType: "image/jpeg", upsert: false });
      if (!t.error) tpath = `${thread}/${id}-t.jpg`;
    }
    const num = (k: string) => { const n = Math.round(Number(fd.get(k))); return Number.isFinite(n) && n > 0 && n < 100_000 ? n : null; };
    const name = file.name.replace(/[\\/\u0000-\u001f]+/g, " ").trim().slice(-180), w = num("w"), h = num("h");
    const ins = await sb.from("chat_files").insert({ id, thread_id: thread, uploader_key: c.key, kind: "file", name, mime, size: file.size, w, h, path, thumb_path: tpath });
    if (ins.error) throw Error(ins.error.message);
    return reply({ item: { t: "file", id, name, mime, size: file.size, ...(w && h ? { w, h } : {}), ...(tpath ? { thumb: true } : {}) } });
  } catch (e) {
    if (e instanceof PosError) return reply({ error: e.message }, e.status);
    console.error("[chat/files]", e); return reply({ error: "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง" }, 500);
  }
}
