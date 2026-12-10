// =====================================================================
// /api/admin/returns/policy — นโยบายรับคืนรายแบรนด์ (0157)
//   GET  → ค่าเริ่มต้น (brand_id = null) + นโยบายรายแบรนด์ที่เห็นได้ + รายชื่อแบรนด์/หมวด (ให้ตั้งค่าแยกหมวด)
//   POST {brand_id|null, refund_days, exchange_days, claim_days, over_window, approve_refund, approve_exchange, approve_claim, category_overrides, note}
//        {action:"delete", brand_id} → ลบนโยบายแบรนด์ (กลับไปใช้ค่าเริ่มต้น)
//   สิทธิ์: อ่าน = return.view | return.approve | return.policy_manage · แก้ = return.policy_manage
//           แบรนด์: ต้องอยู่ในแบรนด์ที่เห็นได้ (สิทธิ์รายแบรนด์ sales.view) · ค่าเริ่มต้นทุกแบรนด์ = เฉพาะคนที่เห็นทุกแบรนด์
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBrandIds } from "@/lib/sso/scope";
import { aclFor, aclBrands } from "@/lib/sso/access";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return null;
  const vis = visibleBrandIds(authz), ab = aclBrands(await aclFor(profile.email, authz, "sales.view"));
  const brands = vis === null ? ab : ab === null ? vis : vis.filter((b) => ab.includes(b));
  return { profile, authz, brands, canEdit: hasPerm(profile.email, authz, "return.policy_manage"),
    canRead: ["return.view", "return.approve", "return.policy_manage"].some((k) => hasPerm(profile.email, authz, k as "return.view")) };
}

export async function GET(req: NextRequest) {
  const c = await ctx(req);
  if (!c || !c.canRead) return reply({ error: "ไม่มีสิทธิ์ดูนโยบายรับคืน" }, 403);
  const sb = supabaseAdmin();
  const [pol, br, cat] = await Promise.all([
    sb.from("return_policies").select("*").order("updated_at", { ascending: false }),
    sb.from("brands").select("id,name").order("name"),
    sb.from("categories").select("id,name_th").order("name_th"),
  ]);
  if (pol.error) return reply({ error: "อ่านนโยบายไม่สำเร็จ — ตรวจ migration 0157" }, 503);
  const ok = (b: string | null) => b === null || c.brands === null || c.brands.includes(b);
  return reply({ policies: (pol.data ?? []).filter((p) => ok(p.brand_id as string | null)), brands: (br.data ?? []).filter((b) => ok(b.id as string)), categories: cat.data ?? [],
    can_edit: c.canEdit, can_edit_default: c.canEdit && c.brands === null });
}

const days = (v: unknown, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 3650 ? n : d; };
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req);
  if (!c || !c.canEdit) return reply({ error: "ไม่มีสิทธิ์ตั้งนโยบายรับคืน" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const brand = b.brand_id == null || b.brand_id === "" ? null : String(b.brand_id);
  if (brand !== null && !UUID.test(brand)) return reply({ error: "แบรนด์ไม่ถูกต้อง" }, 400);
  if (brand === null ? c.brands !== null : c.brands !== null && !c.brands.includes(brand)) return reply({ error: "ไม่มีสิทธิ์ในแบรนด์นี้" }, 403);
  const sb = supabaseAdmin();
  const actor = c.authz.employee_id ?? null;
  if (b.action === "delete") {
    if (brand === null) return reply({ error: "ลบค่าเริ่มต้นไม่ได้" }, 400);
    const d = await sb.from("return_policies").delete().eq("brand_id", brand);
    if (d.error) return reply({ error: "ลบไม่สำเร็จ" }, 503);
    await sb.from("audit_logs").insert({ action: "return_policy_delete", actor_id: actor, ref_table: "return_policies", after_data: { brand_id: brand } });
    return reply({ ok: true });
  }
  // หมวด: {category_id: {refund_days?, exchange_days?, claim_days?}}
  const ov: Record<string, Record<string, number>> = {};
  if (b.category_overrides && typeof b.category_overrides === "object") for (const [k, v] of Object.entries(b.category_overrides as Record<string, Record<string, unknown>>).slice(0, 200)) {
    if (!UUID.test(k) || !v || typeof v !== "object") continue;
    const o: Record<string, number> = {};
    for (const f of ["refund_days", "exchange_days", "claim_days"]) if (v[f] !== undefined && v[f] !== null && v[f] !== "") o[f] = days(v[f], 0);
    if (Object.keys(o).length) ov[k] = o;
  }
  const row = {
    brand_id: brand, refund_days: days(b.refund_days, 7), exchange_days: days(b.exchange_days, 14), claim_days: days(b.claim_days, 365),
    over_window: b.over_window === "block" ? "block" : "approval", approve_refund: b.approve_refund !== false, approve_exchange: b.approve_exchange === true, approve_claim: b.approve_claim === true,
    category_overrides: ov, note: typeof b.note === "string" ? b.note.slice(0, 500) : null, updated_by: actor, updated_at: new Date().toISOString(),
  };
  const ex = brand === null ? await sb.from("return_policies").select("id").is("brand_id", null).maybeSingle() : await sb.from("return_policies").select("id").eq("brand_id", brand).maybeSingle();
  const w = ex.data ? await sb.from("return_policies").update(row).eq("id", ex.data.id as string).select("*").single() : await sb.from("return_policies").insert(row).select("*").single();
  if (w.error) return reply({ error: `บันทึกไม่สำเร็จ: ${w.error.message}` }, 503);
  await sb.from("audit_logs").insert({ action: "return_policy_save", actor_id: actor, ref_table: "return_policies", ref_id: w.data.id, after_data: row });
  return reply({ policy: w.data });
}
