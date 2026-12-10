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
  // ?bill=<เลขบิลระบบเดิม>&day=YYYY-MM-DD → บิล Lark ใบเดียว (เปิดจากช่องเลขบิลในชีตงาน) · สิทธิ์/ACL/ซ่อนฟิลด์ชุดเดียวกับหน้ายอดขาย
  const billNo = (req.nextUrl.searchParams.get("bill") ?? "").trim();
  if (billNo) {
    if (!/^[\w-]{1,60}$/.test(billNo)) return reply({ error: "เลขบิลไม่ถูกต้อง" }, 400);
    if (authz.data_scope === "own") return reply({ error: "ไม่มีสิทธิ์ดูบิลระบบเดิม" }, 403);
    const sb0 = supabaseAdmin();
    let day = req.nextUrl.searchParams.get("day") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      const r = await sb0.from("legacy_sales_lines").select("sale_date").eq("source", "lark").eq("order_no", billNo).limit(1).maybeSingle();
      day = r.data?.sale_date ? String(r.data.sale_date).slice(0, 10) : "";
      if (!day) return reply({ error: "ไม่พบบิลนี้ในระบบเดิม" }, 404);
    }
    const allowedB = aclBranches(acl) ?? (await visibleBranchIds(authz));
    try {
      const d = await loadSalesData(sb0, { from: new Date(`${day}T00:00:00+07:00`), to: new Date(`${day}T23:59:59+07:00`), allowed: allowedB, showCost: false, own: null, legacy: true, acl, costAcl, custAcl, hidden: authz.isSuperadmin ? [] : authz.field_access?.sales ?? [] });
      const lg = d.legacy as { bills: unknown[][] } | null;
      const bills = (lg?.bills ?? []).filter((b) => b[2] === billNo);
      if (!lg || !bills.length) return reply({ error: "ไม่พบบิลนี้ หรือไม่มีสิทธิ์ดูสาขาของบิลนี้" }, 404);
      return reply({ legacy: { ...lg, bills }, branches: d.branches });
    } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503); }
  }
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
