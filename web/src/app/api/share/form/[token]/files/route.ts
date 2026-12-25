// รูปของแบบฟอร์มสาธารณะ (0188) — GET ?cid= รูปที่แนบไว้แล้วแต่ยังไม่ส่ง · POST multipart client_id, field_id, file · DELETE ?cid=&id=
//   ไม่ต้องล็อกอิน: จำกัดชนิดจากเนื้อไฟล์ ขนาด จำนวนต่อคำตอบ และความถี่ · แนบได้เฉพาะข้อที่ฟอร์มขอรูป
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { addFile, closedWhy, draftFiles, dropFile, publicForm, tooFast } from "@/lib/server/public-form";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
type Ctx = { params: { token: string } };
const uuid = (v: unknown, m: string) => { const s = String(v ?? ""); if (!UUID.test(s)) throw new PosError(m); return s; };

export async function GET(req: NextRequest, { params }: Ctx) {
  try { const sb = supabaseAdmin(); return reply({ files: await draftFiles(sb, await publicForm(sb, params.token), uuid(req.nextUrl.searchParams.get("cid"), "รหัสการส่งไม่ถูกต้อง")) }); } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    requireSameOrigin(req);
    if (Number(req.headers.get("content-length") ?? 0) > 11 * 1024 * 1024) throw new PosError("รูปใหญ่เกิน 10MB", 413);
    const sb = supabaseAdmin(), f = await publicForm(sb, params.token);
    if (tooFast(`${f.id}:photo`, (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "-", 150, 1500)) throw new PosError("มีรูปเข้ามามากเกินไป รอสักครู่แล้วลองใหม่", 429);
    if (await closedWhy(sb, f)) throw new PosError("แบบฟอร์มนี้ปิดรับคำตอบแล้ว", 409);
    const fd = await req.formData().catch(() => null), file = fd?.get("file"); if (!fd || !(file instanceof File) || !file.size) throw new PosError("ยังไม่ได้เลือกรูป");
    return reply({ file: await addFile(sb, f, uuid(fd.get("client_id"), "รหัสการส่งไม่ถูกต้อง"), String(fd.get("field_id") ?? ""), file) });
  } catch (e) { return fail(e); }
}
export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    requireSameOrigin(req);
    const sb = supabaseAdmin(), q = req.nextUrl.searchParams; await dropFile(sb, await publicForm(sb, params.token), uuid(q.get("cid"), "รหัสการส่งไม่ถูกต้อง"), uuid(q.get("id"), "รูปไม่ถูกต้อง"));
    return reply({ ok: true });
  } catch (e) { return fail(e); }
}
