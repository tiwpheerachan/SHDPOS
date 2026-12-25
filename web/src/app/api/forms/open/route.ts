// /api/forms/open — ลิงก์ของทีม /f/<ฟอร์ม>  (สิทธิ์ form.fill + คนกรอกที่ฟอร์มกำหนด + สาขาในขอบเขต)
//   GET ?form=                     ข้อมูลหน้าแรกของลิงก์: ฟอร์ม · สาขาที่กรอกได้ · งานที่ค้าง/ส่งแล้วของวันนี้   (อ่านอย่างเดียว ไม่สร้างงาน)
//   POST {form_id, branch_id}      เริ่มกรอก → {id} ของงาน (ใบเดียวกับที่เห็นใน "งานสาขา")
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { formsReady, storeCtx } from "@/lib/server/forms";
import { openInfo, startRun } from "@/lib/server/form-open";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const uuid = (v: unknown, m: string) => { const s = String(v ?? ""); if (!UUID.test(s)) throw new PosError(m, 404); return s; };
async function ctx(req: NextRequest) { const c = await storeCtx(req), sb = supabaseAdmin(); if (!(await formsReady(sb))) throw new PosError("ระบบฟอร์มยังไม่เปิดใช้", 503); return { c, sb }; }
export async function GET(req: NextRequest) {
  try { const { c, sb } = await ctx(req); return reply(await openInfo(sb, c, uuid(req.nextUrl.searchParams.get("form"), "ลิงก์นี้ไม่ถูกต้อง"))); } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest) {
  try { requireSameOrigin(req); const { c, sb } = await ctx(req), b = object(await req.json()); return reply(await startRun(sb, c, uuid(b.form_id, "ลิงก์นี้ไม่ถูกต้อง"), uuid(b.branch_id, "เลือกสาขาก่อน"))); } catch (e) { return fail(e); }
}
