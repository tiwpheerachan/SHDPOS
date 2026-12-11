// /api/admin/sales-pending-sku — ยอดขายที่ "รอผูก SKU" สำหรับหน้ายอดขาย (0161)
//   GET ?from=ISO&to=ISO → { pending: PendingSkuSale[], posted: {order_no, client_uuid}[] }
//   สิทธิ์ + ขอบเขตชุดเดียวกับ /api/admin/sales-data: sales.view รายแบรนด์ · สาขาในขอบเขต · data_scope own · customer.view รายแบรนด์ · ซ่อนฟิลด์ (field_access.sales)
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclAny, aclBranches } from "@/lib/sso/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadPendingSkuSales } from "@/lib/server/pending-sku-sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์ดูยอดขาย" }, 403);
  const acl = await aclFor(profile.email, authz, "sales.view");
  if (!aclAny(acl)) return reply({ error: "ไม่มีสิทธิ์ดูยอดขาย" }, 403);
  const custAcl = await aclFor(profile.email, authz, "customer.view");
  const from = new Date(req.nextUrl.searchParams.get("from") ?? ""), to = new Date(req.nextUrl.searchParams.get("to") ?? "");
  if (Number.isNaN(+from) || Number.isNaN(+to) || to < from || +to - +from > 1200 * 86400_000) return reply({ error: "ช่วงวันที่ไม่ถูกต้อง (ไม่เกิน 1,200 วัน)" }, 400);
  const allowed = aclBranches(acl) ?? (await visibleBranchIds(authz));
  const own = authz.data_scope === "own" ? authz.employee_id ?? null : null;
  if (authz.data_scope === "own" && !own) return reply({ pending: [], posted: [] });
  try {
    return reply(await loadPendingSkuSales(supabaseAdmin(), { from, to, allowed, own, acl, custAcl, hidden: authz.isSuperadmin ? [] : authz.field_access?.sales ?? [] }));
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503); }
}
