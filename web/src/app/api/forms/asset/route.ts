// /api/forms/asset — รูปประกอบคำถามและรูปหัวฟอร์ม (bucket ส่วนตัว form-evidence/assets)
//   POST multipart file (สิทธิ์ form.manage) → {name}   ·   GET ?n=<name>  ต้องล็อกอิน  หรือ &t=<รหัสลิงก์สาธารณะ> ของฟอร์มที่ใช้รูปนี้
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { FORM_BUCKET, storeCtx } from "@/lib/server/forms";
import { publicForm } from "@/lib/server/public-form";
import { ASSET } from "@/lib/forms";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }, MIME: Record<string, string> = Object.fromEntries(Object.entries(EXT).map(([m, e]) => [e, m]));
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 400, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  try {
    const n = req.nextUrl.searchParams.get("n") ?? "", t = req.nextUrl.searchParams.get("t"), sb = supabaseAdmin();
    if (!ASSET.test(n)) throw new PosError("ไม่พบรูป", 404);
    if (t) { const f = await publicForm(sb, t); if (f.cover !== n && !f.fields.some((x) => x.image === n)) throw new PosError("ไม่พบรูป", 404); }
    else if (!readSession(req.cookies.get(SSO_COOKIE)?.value)) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
    const r = await sb.storage.from(FORM_BUCKET).download(`assets/${n}`); if (r.error || !r.data) throw new PosError("ไม่พบรูป", 404);
    return new NextResponse(await r.data.arrayBuffer(), { headers: { "Content-Type": MIME[n.split(".")[1]], "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req); if (!c.can.manage) throw new PosError("ไม่มีสิทธิ์สร้างแบบฟอร์ม", 403);
    const f = (await req.formData().catch(() => null))?.get("file"); if (!(f instanceof File) || !f.size) throw new PosError("ยังไม่ได้เลือกรูป");
    const ext = EXT[f.type.toLowerCase()]; if (!ext) throw new PosError("ใช้ได้เฉพาะรูป JPG PNG WEBP หรือ GIF"); if (f.size > 8 * 1024 * 1024) throw new PosError("รูปใหญ่เกิน 8MB");
    const name = `${randomUUID()}.${ext}`, up = await supabaseAdmin().storage.from(FORM_BUCKET).upload(`assets/${name}`, Buffer.from(await f.arrayBuffer()), { contentType: f.type, upsert: false });
    if (up.error) throw new PosError("อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง", 503);
    return NextResponse.json({ name }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return fail(e); }
}
