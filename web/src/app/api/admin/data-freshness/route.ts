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
import { dataverseReady } from "@/lib/server/dataverse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "sales.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  const since = new Date(Date.now() - 45 * 86400_000).toISOString().slice(0, 10);
  const [lastSale, upstream, runs, pos] = await Promise.all([
    sb.from("legacy_sales_lines").select("sale_date").order("sale_date", { ascending: false }).limit(1).maybeSingle(),
    sb.from("legacy_sales_lines").select("dv_updated_at").gte("sale_date", since).order("dv_updated_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
    sb.from("legacy_sync_runs").select("kind,status,error,fetched,started_at,finished_at").order("id", { ascending: false }).limit(30),
    sb.from("orders").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const list = runs.data ?? [];
  const okRun = list.find((r) => r.status === "ok");
  const autoRun = list.find((r) => r.kind === "auto");
  return reply({
    lark: {
      last_sale_date: lastSale.data?.sale_date ?? null,
      upstream_updated_at: upstream.data?.dv_updated_at ?? null,
      pulled_at: okRun?.finished_at ?? null,
      last_auto_at: autoRun?.finished_at ?? autoRun?.started_at ?? null,
      last_error: list[0]?.status === "error" ? list[0].error : null,
      auto_ready: dataverseReady() && process.env.LEGACY_SYNC !== "0" && process.env.DAILY_JOBS !== "0",
    },
    pos: { last_order_at: pos.data?.created_at ?? null },
    now: new Date().toISOString(),
  });
}
