// /api/admin/loyalty — ตั้งค่าระบบสะสมแต้มรายแบรนด์ (สิทธิ์ loyalty.manage)
//   GET  : โปรแกรมทุกแบรนด์ + กฎเสริม + ตัวเลือก (แบรนด์/สาขา/หมวด/สินค้าที่อ้างอิง)
//   POST : save_program · save_rule · archive_rule · simulate (เรียกสูตรเดียวกับตอนบันทึกบิล: pos_loyalty_calc)
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { requireSameOrigin, PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { brandLimit, aclBrands } from "@/lib/server/brand-limit";
import { visibleBranchIds } from "@/lib/sso/scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const CHANNELS = ["offline", "online_shopee", "online_lazada", "online_tiktok", "online_website", "event", "b2b", "other"];
// ค่าที่ customer_segment() คืนจริง
const SEGMENTS = ["all", "new", "returning", "vip", "lost"];
const CONDITIONS = ["none", "birthday_day", "birthday_month", "first_purchase"];

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!hasPerm(profile.email, authz, "loyalty.manage")) throw new PosError("ไม่มีสิทธิ์ตั้งค่าแต้มสะสม", 403);
  // คนที่จำกัดแบรนด์: เห็น/แก้เฉพาะแบรนด์ของตัวเอง · ค่าเริ่มต้นทั้งบริษัทอ่านได้อย่างเดียว · null = ทุกแบรนด์
  const brands = aclBrands(await brandLimit(profile.email, authz, ["loyalty.manage"]));
  return { actor: authz.employee_id ?? null, brands, branches: brands === null ? null : await visibleBranchIds(authz) };
}
type Brands = string[] | null;
/** แบรนด์ที่ขออ่าน: จำกัดแบรนด์ + ไม่ระบุ → ใช้แบรนด์เดียวที่มี หรือให้เลือกก่อน */
function readBrand(brands: Brands, raw: string | null): string | null {
  const b = raw && UUID.test(raw) ? raw : null;
  if (brands === null) return b;
  if (b) { if (!brands.includes(b)) throw new PosError("ไม่มีสิทธิ์แบรนด์นี้", 403); return b; }
  if (brands.length === 1) return brands[0];
  throw new PosError("เลือกแบรนด์ก่อนดูตัวเลข", 400);
}
function canWrite(brands: Brands, brand: string | null) {
  if (brands === null || (brand && brands.includes(brand))) return;
  throw new PosError(brand ? "ไม่มีสิทธิ์แบรนด์นี้" : "ค่าเริ่มต้นใช้ทุกแบรนด์ — แก้ได้เฉพาะผู้ที่ดูแลทุกแบรนด์", 403);
}
const fail = (e: unknown) => e instanceof PosError ? reply({ error: e.message }, e.status) : reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 500);

const num = (v: unknown, label: string, min = 0, max = 1e9): number => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new PosError(`${label} ไม่ถูกต้อง`);
  return n;
};
const optNum = (v: unknown, label: string, min = 0, max = 1e9) => (v === null || v === undefined || v === "" ? null : num(v, label, min, max));
const uuids = (v: unknown, label: string): string[] => {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > 500 || v.some((x) => !UUID.test(String(x)))) throw new PosError(`${label} ไม่ถูกต้อง`);
  return [...new Set(v.map(String))];
};

export async function GET(req: NextRequest) {
  try {
    const { brands: mine } = await ctx(req);
    const sb = supabaseAdmin();
    // ?expiring=30&brand=<uuid> → ลูกค้าที่แต้มจะหมดอายุ (ให้ทีมการตลาดชวนใช้)
    const stats = req.nextUrl.searchParams.get("stats");
    if (stats !== null) {
      const brand = readBrand(mine, req.nextUrl.searchParams.get("brand"));
      const r = await sb.rpc("pos_loyalty_stats", { p_brand: brand, p_days: Math.min(Math.max(Number(stats) || 30, 1), 365) });
      if (r.error) throw new PosError("อ่านสถิติไม่สำเร็จ — ตรวจ migration 0066", 503);
      return reply({ stats: r.data });
    }
    // ?breakdown=earn|redeem|expire&days=30&brand= → ที่มาของตัวเลขแต้ม (แยกแบรนด์/สาขา/วัน + รายการล่าสุด)
    const bk = req.nextUrl.searchParams.get("breakdown");
    if (bk !== null) {
      if (!["earn", "redeem", "expire"].includes(bk)) throw new PosError("ประเภทไม่ถูกต้อง", 400);
      const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get("days")) || 30, 1), 365);
      const brand = readBrand(mine, req.nextUrl.searchParams.get("brand"));
      let q = sb.from("loyalty_ledger").select("id,order_id,branch_id,brand_id,points_delta,created_at,note").eq("kind", bk).gte("created_at", new Date(Date.now() - days * 86400_000).toISOString()).order("created_at", { ascending: false }).limit(5000);
      if (brand) q = q.eq("brand_id", brand);
      const rows = (await q).data ?? [];
      const oids = [...new Set(rows.map((r) => r.order_id).filter(Boolean))].slice(0, 1000) as string[];
      const [br, bd, ords] = await Promise.all([
        sb.from("branches").select("id,name,name_th"), sb.from("brands").select("id,name"),
        oids.length ? sb.from("orders").select("id,order_no").in("id", oids) : Promise.resolve({ data: [] as { id: string; order_no: string }[] }),
      ]);
      const bn = new Map((br.data ?? []).map((b) => [b.id, b.name_th ?? b.name])), dn = new Map((bd.data ?? []).map((b) => [b.id, b.name])), on = new Map((ords.data ?? []).map((o) => [o.id, o.order_no]));
      const group = (key: (r: (typeof rows)[number]) => string) => { const m = new Map<string, { pts: number; n: number }>(); for (const r of rows) { const k = key(r); const x = m.get(k) ?? { pts: 0, n: 0 }; x.pts += Math.abs(r.points_delta); x.n++; m.set(k, x); } return [...m].map(([k, x]) => ({ k, ...x })).sort((a, b) => b.pts - a.pts); };
      return reply({
        total: rows.reduce((s2, r) => s2 + Math.abs(r.points_delta), 0), count: rows.length,
        byBrand: group((r) => (r.brand_id ? dn.get(r.brand_id) ?? "—" : "ทุกแบรนด์")), byBranch: group((r) => (r.branch_id ? bn.get(r.branch_id) ?? "—" : "—")),
        byDay: group((r) => new Date(+new Date(r.created_at) + 7 * 3600_000).toISOString().slice(0, 10)).sort((a, b) => a.k.localeCompare(b.k)),
        recent: rows.slice(0, 50).map((r) => ({ at: r.created_at, pts: Math.abs(r.points_delta), order_no: r.order_id ? on.get(r.order_id) ?? null : null, branch: r.branch_id ? bn.get(r.branch_id) ?? "—" : "—", brand: r.brand_id ? dn.get(r.brand_id) ?? "—" : "—", note: r.note })),
      });
    }
    const ex = req.nextUrl.searchParams.get("expiring");
    if (ex !== null) {
      const days = Math.min(Math.max(Number(ex) || 30, 1), 365);
      const brand = readBrand(mine, req.nextUrl.searchParams.get("brand"));
      const r = await sb.rpc("pos_points_expiring_report", { p_days: days, p_brand: brand, p_limit: 2000 });
      if (r.error) throw new PosError("อ่านรายงานแต้มใกล้หมดอายุไม่สำเร็จ — ตรวจ migration 0065", 503);
      const last = await sb.from("audit_logs").select("amount,after_data,created_at").eq("action", "points_expire_run").order("created_at", { ascending: false }).limit(1).maybeSingle();
      return reply({ days, rows: r.data ?? [], last_run: last.data ?? null });
    }
    const [prog, rules, brands, branches, cats, tiers] = await Promise.all([
      sb.from("loyalty_programs").select("*"),
      sb.from("loyalty_rules").select("*").is("archived_at", null).order("priority", { ascending: false }).order("created_at"),
      sb.from("brands").select("id,name").order("name"),
      sb.from("branches").select("id,name,code,brand_id").order("name"),
      sb.from("categories").select("id,name_th,name_en").eq("is_active", true).order("sort_order"),
      sb.from("loyalty_tiers").select("*").order("min_spend"),
    ]);
    if (prog.error || rules.error) throw new PosError("อ่านการตั้งค่าแต้มไม่สำเร็จ — ตรวจ migration 0061", 503);
    const ok = (b: unknown) => mine === null || b === null || mine.includes(String(b));
    for (const x of [prog, rules, tiers]) if (x.data) x.data = x.data.filter((r) => ok(r.brand_id));
    if (brands.data) brands.data = brands.data.filter((b) => ok(b.id));
    const pids = [...new Set((rules.data ?? []).flatMap((r) => r.product_ids ?? []))];
    const prods = pids.length ? await sb.from("products").select("id,sku,name_th").in("id", pids) : { data: [] };
    return reply({ programs: prog.data ?? [], rules: rules.data ?? [], brands: brands.data ?? [], company_editable: mine === null, branches: branches.data ?? [], categories: cats.data ?? [], products: prods.data ?? [], tiers: tiers.data ?? [] });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const { actor, brands: mine, branches: myBranches } = await ctx(req);
    const b = await req.json();
    const sb = supabaseAdmin();
    // กฎเดิมต้องเป็นของแบรนด์ที่แก้ได้
    const ownRule = async (id: string) => {
      if (mine === null) return;
      const cur = await sb.from("loyalty_rules").select("brand_id").eq("id", id).maybeSingle();
      if (cur.error || !cur.data) throw new PosError("ไม่พบกฎ", 404);
      canWrite(mine, (cur.data.brand_id as string | null) ?? null);
    };
    switch (b.action) {
      case "save_program": {
        const brand = b.brand_id == null || b.brand_id === "" ? null : String(b.brand_id);
        if (brand && !UUID.test(brand)) throw new PosError("แบรนด์ไม่ถูกต้อง");
        canWrite(mine, brand);
        const row = {
          brand_id: brand, active: b.active !== false,
          spend_per_unit: num(b.spend_per_unit, "ยอดต่อหน่วย", 0.01, 1e7),
          points_per_unit: Math.floor(num(b.points_per_unit, "แต้มต่อหน่วย", 0, 1e6)),
          min_spend: num(b.min_spend ?? 0, "ยอดขั้นต่ำ", 0, 1e9),
          max_points_per_bill: optNum(b.max_points_per_bill, "เพดานแต้มต่อบิล", 0, 1e7),
          earn_on_redeemed_bill: b.earn_on_redeemed_bill !== false,
          expiry_months: optNum(b.expiry_months, "อายุแต้ม (เดือน)", 1, 120),
          note: b.note ? String(b.note).slice(0, 500) : null, updated_by: actor, updated_at: new Date().toISOString(),
        };
        // upsert ด้วย brand (null = ค่าเริ่มต้น) — unique index ใช้ coalesce จึงหาแล้วอัปเดตเอง
        const cur = brand ? await sb.from("loyalty_programs").select("id").eq("brand_id", brand).maybeSingle() : await sb.from("loyalty_programs").select("id").is("brand_id", null).maybeSingle();
        if (cur.error) throw new PosError("อ่านโปรแกรมไม่สำเร็จ", 503);
        const r = cur.data ? await sb.from("loyalty_programs").update(row).eq("id", cur.data.id).select().single() : await sb.from("loyalty_programs").insert(row).select().single();
        if (r.error) throw new PosError("บันทึกไม่สำเร็จ: " + r.error.message, 400);
        return reply({ program: r.data });
      }
      case "delete_program": {
        // ลบโปรแกรมรายแบรนด์ = กลับไปใช้ค่าเริ่มต้น (ค่าเริ่มต้นลบไม่ได้)
        if (!UUID.test(String(b.brand_id))) throw new PosError("ลบค่าเริ่มต้นไม่ได้ — ปิดใช้งานแทน");
        canWrite(mine, String(b.brand_id));
        const r = await sb.from("loyalty_programs").delete().eq("brand_id", b.brand_id);
        if (r.error) throw new PosError("ลบไม่สำเร็จ", 400);
        return reply({ ok: true });
      }
      case "save_rule": {
        const r = b.rule ?? {};
        const kind = String(r.kind);
        if (!["multiplier", "per_item", "bonus"].includes(kind)) throw new PosError("ประเภทกฎไม่ถูกต้อง");
        const name = String(r.name ?? "").trim();
        if (!name || name.length > 200) throw new PosError("กรุณาตั้งชื่อกฎ");
        const brand = r.brand_id ? String(r.brand_id) : null;
        if (brand && !UUID.test(brand)) throw new PosError("แบรนด์ไม่ถูกต้อง");
        canWrite(mine, brand);
        if (r.id) await ownRule(String(r.id));
        const days: number[] = Array.isArray(r.days_of_week) ? [...new Set((r.days_of_week as unknown[]).map(Number))] : [];
        if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new PosError("วันในสัปดาห์ไม่ถูกต้อง");
        const time = (v: unknown) => (v ? (/^\d{2}:\d{2}$/.test(String(v)) ? String(v) : (() => { throw new PosError("เวลาไม่ถูกต้อง (HH:MM)"); })()) : null);
        const ts = (v: unknown, label: string) => { if (!v) return null; const d = new Date(String(v)); if (Number.isNaN(d.getTime())) throw new PosError(`${label} ไม่ถูกต้อง`); return d.toISOString(); };
        const channels = Array.isArray(r.channels) ? r.channels.map(String) : [];
        if (channels.some((c: string) => !CHANNELS.includes(c))) throw new PosError("ช่องทางไม่ถูกต้อง");
        const seg = String(r.target_segment ?? "all");
        if (!SEGMENTS.includes(seg)) throw new PosError("กลุ่มลูกค้าไม่ถูกต้อง");
        const cond = String(r.customer_condition ?? "none");
        if (!CONDITIONS.includes(cond)) throw new PosError("เงื่อนไขลูกค้าไม่ถูกต้อง");
        const row = {
          brand_id: brand, name, kind, active: r.active !== false,
          starts_at: ts(r.starts_at, "วันเริ่ม"), ends_at: ts(r.ends_at, "วันสิ้นสุด"),
          days_of_week: days, time_from: time(r.time_from), time_to: time(r.time_to),
          branch_ids: uuids(r.branch_ids, "สาขา"), channels, target_segment: seg, customer_condition: cond,
          product_ids: uuids(r.product_ids, "สินค้า"), category_ids: uuids(r.category_ids, "หมวดสินค้า"),
          multiplier: kind === "multiplier" ? num(r.multiplier, "ตัวคูณ", 1, 100) : null,
          points_per_unit: kind === "per_item" ? Math.floor(num(r.points_per_unit, "แต้มต่อชิ้น", 0, 1e6)) : null,
          bonus_points: kind === "bonus" ? Math.floor(num(r.bonus_points, "แต้มโบนัส", 0, 1e7)) : null,
          min_spend: num(r.min_spend ?? 0, "ยอดขั้นต่ำ", 0, 1e9), min_qty: Math.floor(num(r.min_qty ?? 1, "จำนวนขั้นต่ำ", 1, 1e6)),
          priority: Math.floor(num(r.priority ?? 0, "ลำดับ", -1000, 1000)),
          updated_by: actor, updated_at: new Date().toISOString(),
        };
        if (row.starts_at && row.ends_at && row.ends_at <= row.starts_at) throw new PosError("วันสิ้นสุดต้องหลังวันเริ่ม");
        const res = r.id
          ? await sb.from("loyalty_rules").update(row).eq("id", String(r.id)).select().single()
          : await sb.from("loyalty_rules").insert({ ...row, created_by: actor }).select().single();
        if (res.error) throw new PosError("บันทึกกฎไม่สำเร็จ: " + res.error.message, 400);
        return reply({ rule: res.data });
      }
      case "archive_rule": {
        if (!UUID.test(String(b.id))) throw new PosError("รหัสกฎไม่ถูกต้อง");
        await ownRule(String(b.id));
        const r = await sb.from("loyalty_rules").update({ archived_at: new Date().toISOString(), active: false, updated_by: actor }).eq("id", b.id);
        if (r.error) throw new PosError("ลบกฎไม่สำเร็จ", 400);
        return reply({ ok: true });
      }
      case "save_tiers": {
        // บันทึกชุดระดับของแบรนด์ทั้งชุด (แทนที่ของเดิม) — brand_id null = ค่าเริ่มต้นทุกแบรนด์
        const brand = b.brand_id ? String(b.brand_id) : null;
        if (brand && !UUID.test(brand)) throw new PosError("แบรนด์ไม่ถูกต้อง");
        canWrite(mine, brand);
        const list = Array.isArray(b.tiers) ? b.tiers.slice(0, 10) : [];
        const codes = new Set<string>();
        const rows = list.map((t: Record<string, unknown>, i: number) => {
          const name = String(t.name ?? "").trim();
          if (!name || name.length > 60) throw new PosError(`ระดับที่ ${i + 1}: กรุณาตั้งชื่อ`);
          const code = (String(t.code ?? "").trim().toLowerCase() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `tier${i + 1}`).slice(0, 30);
          if (!/^[a-z0-9_-]{1,30}$/.test(code)) throw new PosError(`ระดับ ${name}: รหัสใช้ a-z 0-9 - _ เท่านั้น`);
          if (codes.has(code)) throw new PosError(`รหัสระดับซ้ำ: ${code}`); codes.add(code);
          const color = /^#[0-9a-f]{6}$/i.test(String(t.color)) ? String(t.color) : "#9CA3AF";
          return { brand_id: brand, code, name, min_spend: num(t.min_spend ?? 0, `ยอดขั้นต่ำของ ${name}`, 0, 1e10), multiplier: num(t.multiplier ?? 1, `ตัวคูณของ ${name}`, 1, 10),
            color, perks: t.perks ? String(t.perks).slice(0, 300) : null, active: t.active !== false, updated_by: actor, updated_at: new Date().toISOString() };
        });
        const spends = rows.map((r: { min_spend: number }) => r.min_spend);
        if (new Set(spends).size !== spends.length) throw new PosError("ยอดขั้นต่ำของแต่ละระดับต้องไม่ซ้ำกัน");
        const del = brand ? await sb.from("loyalty_tiers").delete().eq("brand_id", brand) : await sb.from("loyalty_tiers").delete().is("brand_id", null);
        if (del.error) throw new PosError("บันทึกระดับไม่สำเร็จ", 400);
        if (rows.length) { const ins = await sb.from("loyalty_tiers").insert(rows); if (ins.error) throw new PosError("บันทึกระดับไม่สำเร็จ: " + ins.error.message, 400); }
        return reply({ ok: true });
      }
      case "simulate": {
        if (!UUID.test(String(b.branch_id))) throw new PosError("กรุณาเลือกสาขา");
        if (mine !== null && myBranches && !myBranches.includes(String(b.branch_id))) throw new PosError("ไม่มีสิทธิ์สาขานี้", 403);
        const items = Array.isArray(b.items) ? b.items.filter((i: { product_id?: string }) => UUID.test(String(i?.product_id))).slice(0, 100) : [];
        const r = await sb.rpc("pos_loyalty_calc", {
          p_branch: b.branch_id, p_channel: CHANNELS.includes(b.channel) ? b.channel : "offline", p_customer: null,
          p_at: b.at ? new Date(b.at).toISOString() : new Date().toISOString(), p_net: num(b.net, "ยอดซื้อ", 0, 1e9),
          p_items: items.map((i: { product_id: string; qty?: number }) => ({ product_id: i.product_id, qty: Number(i.qty) || 1, is_gift: false })),
          p_redeemed: Math.floor(Number(b.redeem_points) || 0),
          p_sim: { tier_code: typeof b.sim?.tier_code === "string" ? b.sim.tier_code.slice(0, 30) : null, birthday: b.sim?.birthday === true, birthday_month: b.sim?.birthday_month === true, first_purchase: b.sim?.first_purchase === true },
        });
        if (r.error) throw new PosError("คำนวณไม่สำเร็จ: " + r.error.message, 400);
        return reply({ result: r.data });
      }
      default: throw new PosError("คำสั่งไม่ถูกต้อง");
    }
  } catch (e) { return fail(e); }
}
