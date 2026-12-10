// /api/admin/sales-data — บิลจริงจากระบบกลางสำหรับหน้ายอดขาย/ผลงานพนักงาน (แทนข้อมูลในเครื่อง)
//   GET ?from=ISO&to=ISO → { orders: Order[], branches, brands, employees, truncated }
//   สิทธิ์ sales.view รายแบรนด์ (lib/sso/access) · ?need=finance ตัดกับ finance.view · ต้นทุน/ลูกค้าตาม report.cost / customer.view รายแบรนด์ · เห็นเฉพาะสาขาในขอบเขต · data_scope=own เห็นเฉพาะบิลตัวเอง · ต้นทุน/กำไรซ่อนถ้าไม่มี report.cost
//   ยอดขายระบบเดิม (Lark) ส่งแบบบีบอัดใน legacy (หน้าเว็บกางเป็นบิลเอง — lib/legacy-expand) · ?legacy=0 ปิด
//   ตัวกรองละเอียด (พนักงาน/หมวด/SKU/ชำระ/ช่องทาง/สถานะ ฯลฯ) คิดฝั่งหน้าเว็บด้วย applyOrderFilters (สูตรเดียวกับทุกหน้า)
import { NextRequest, NextResponse } from "next/server";
import { loadSalesData } from "@/lib/server/sales-data";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclAnd, aclAny, aclBranches } from "@/lib/sso/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

async function getHandler(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์ดูยอดขาย" }, 403);
  // สิทธิ์รายแบรนด์: ยอดขาย (∩ การเงิน เมื่อเรียกจากหน้าการเงิน) · ต้นทุน · ข้อมูลลูกค้า
  let acl = await aclFor(profile.email, authz, "sales.view");
  const finance = req.nextUrl.searchParams.get("need") === "finance";
  if (finance) acl = aclAnd(acl, await aclFor(profile.email, authz, "finance.view"));
  if (!aclAny(acl)) return reply({ error: "ไม่มีสิทธิ์ดูยอดขาย" }, 403);
  const [costAcl, custAcl] = await Promise.all([aclFor(profile.email, authz, "report.cost"), aclFor(profile.email, authz, "customer.view")]);
  const from = new Date(req.nextUrl.searchParams.get("from") ?? ""), to = new Date(req.nextUrl.searchParams.get("to") ?? "");
  if (Number.isNaN(+from) || Number.isNaN(+to) || to < from || +to - +from > 1200 * 86400_000) return reply({ error: "ช่วงวันที่ไม่ถูกต้อง (ไม่เกิน 1,200 วัน)" }, 400);
  const sb = supabaseAdmin();
  const allowed = aclBranches(acl) ?? (await visibleBranchIds(authz));
  const showCost = hasPerm(profile.email, authz, "report.cost");
  const own = authz.data_scope === "own" ? authz.employee_id ?? null : null;
  try { return reply(await loadSalesData(sb, { from, to, allowed, showCost, own, legacy: req.nextUrl.searchParams.get("legacy") !== "0", acl, costAcl, custAcl, hidden: authz.isSuperadmin ? [] : authz.field_access?.sales ?? [], financeDetail: finance, edcFull: finance && hasPerm(profile.email, authz, "edc.manage") })); }
  catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503); }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
