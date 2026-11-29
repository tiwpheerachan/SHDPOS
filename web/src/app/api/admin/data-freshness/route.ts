// =====================================================================
// GET /api/admin/data-freshness — ข้อมูลอัปเดตล่าสุดเมื่อไร (แสดงบนแดชบอร์ด)
//   lark: ยอดขายวันล่าสุดที่ทีม Data ส่งมา · ทีม Data อัปเดตข้อมูลล่าสุดเมื่อไร (dv_updated_at) · เราดึงล่าสุดเมื่อไร · ดึงอัตโนมัติเปิดอยู่ไหม
//   pos: บิลล่าสุดในระบบกลาง
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { getFreshness } from "@/lib/server/data-freshness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "sales.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  return reply(await getFreshness(supabaseAdmin()));
}
