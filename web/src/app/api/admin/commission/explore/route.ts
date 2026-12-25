// =====================================================================
// /api/admin/commission/explore — ตัวเจาะค่าคอม (หน้า /admin/commission)
//   GET ?view=people                                   → ค่าคอมถึงวันนี้รายคน ทุกแบรนด์ที่เห็น (หน้าผลงานพนักงาน)
//   GET ?view=brands                                   → การ์ดรายแบรนด์ (ค่าคอมถึงวันนี้ · ยอดเข้าเงื่อนไข · คน · แผน · % เป้า) + แบรนด์ที่ยังไม่มีแผน (ปุ่มตั้งค่าคอม)
//   GET ?view=brand&brand=&plan=&from=&to=&branch=&person=&product=&role=&category=
//        → KPI + ตาราง คน / สินค้า / สาขา (ตามตัวกรอง) + เส้นใย (Sankey: แบรนด์ → สาขา → คน → สินค้า ตามค่าคอม · top N + อื่น ๆ)
//   GET ?view=lines&brand=&…ตัวกรองเดียวกัน…&offset=&limit=  → บรรทัดบิล (วันที่ · เลขบิล · สาขา · คนขาย · สินค้า · จำนวน · ยอด · ค่าคอม · ผู้ได้) แบ่งหน้า
//   สิทธิ์: ดู = commission.view | commission.manage (สิทธิ์หลักหรือรายแบรนด์) · แบรนด์ต้องอยู่ใน ACL (sales.view ∩ ดู/ตั้งค่าคอม)
//          ของตัวเองอย่างเดียว (commission.self หรือขอบเขต own) = เห็นเฉพาะค่าคอมของตัวเอง · สาขาจำกัด = บรรทัดในสาขาที่เห็น (+ ของตัวเอง)
//   ตัวเลขชุดเดียวกับ /api/admin/commission/plans (ตัวคิดเดียวกัน) · ไม่ส่งต้นทุน/กำไร · บีบอัดคำตอบ
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { permAnyBrand } from "@/lib/sso/access";
import { visibleBranchIds } from "@/lib/sso/scope";
import { PosError } from "@/lib/server/pos-context";
import { withCompression } from "@/lib/server/with-compression";
import { commissionBrands, currentPlans, loadPeople, namesFor } from "@/lib/server/commission";
import { exploreBundle, productKey, slice, type Filters } from "@/lib/server/commission-explore";
import type { FactLine } from "@/lib/commission/attribute";
import { computePlan, projectFacts } from "@/lib/commission/engine";
import { dynamicOverlaps, staticOverlaps, type LegacyDef, type Overlap } from "@/lib/commission/overlaps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const isoOrNull = (s: string | null) => (s && Number.isFinite(Date.parse(s)) ? new Date(Date.parse(s)).toISOString() : null);

export const GET = withCompression(handler);
async function handler(req: NextRequest) {
  try {
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
    const authz = await resolveAuthz(profile);
    if (!authz.allowed) throw new PosError("ไม่มีสิทธิ์", 403);
    const w = { email: profile.email, authz };
    const canView = permAnyBrand(profile.email, authz, "commission.view") || permAnyBrand(profile.email, authz, "commission.manage");
    const canSelf = permAnyBrand(profile.email, authz, "commission.self");
    if (!canView && !canSelf) throw new PosError("ไม่มีสิทธิ์ดูค่าคอม", 403);
    const sp = req.nextUrl.searchParams;
    const view = sp.get("view") ?? "brands";
    const sb = supabaseAdmin();
    const [vb, people, seen] = await Promise.all([visibleBranchIds(authz), loadPeople(sb, w), canView ? commissionBrands(w) : Promise.resolve(null)]);
    const names = namesFor(people);
    const meKey = authz.employee_id ? people.empKey.get(authz.employee_id) ?? profile.email.toLowerCase() : profile.email.toLowerCase();
    const own = !canView || (authz.data_scope === "own" && !authz.isSuperadmin);
    const scope = { own, me: meKey, vb: own ? null : vb };
    const restricted = own || vb !== null;
    const range = { from: isoOrNull(sp.get("from")), to: isoOrNull(sp.get("to")) };
    const perms = { view: canView, self: canSelf, manage: permAnyBrand(profile.email, authz, "commission.manage"), own, restricted };
    const livePlans = (all: Awaited<ReturnType<typeof currentPlans>>) => all.filter((p) => p.status === "active" || p.status === "closed").filter((p) => Date.parse(p.starts_at) <= Date.now());

    if (view === "brands") {
      // ของตัวเองอย่างเดียว = ทุกแผน (ตัดเหลือเฉพาะของฉันทีหลัง) · ดูได้ = แผนในแบรนด์ที่เห็น
      const allCur = await currentPlans(sb, own && !canView ? null : w);
      const plans = livePlans(allCur).filter((p) => Date.parse(p.ends_at) > Date.now() - 62 * 86400000 || range.from);
      const drafts = allCur.filter((p) => p.status === "draft");
      const shown = [...plans, ...drafts.filter((d) => !plans.some((p) => p.code === d.code))];
      const refProd = [...new Set(shown.flatMap((p) => p.lines.flatMap((l) => l.product_ids)))], refCat = [...new Set(shown.flatMap((p) => p.lines.map((l) => l.category_id)).filter(Boolean))] as string[];
      const [b, pr, ct, lg, srcT] = await Promise.all([
        plans.length ? exploreBundle(sb, plans, range, w) : Promise.resolve(null),
        refProd.length ? sb.from("products").select("id,sku,name_th,brand_id,category_id").in("id", refProd.slice(0, 2000)) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
        refCat.length ? sb.from("categories").select("id,name_th").in("id", refCat) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
        canView ? sb.from("pos_commission_rules").select("id,name,scope,brand_id,category_id,product_ids,starts_at,ends_at,status").eq("status", "active").limit(500) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
        (() => { const ids = [...new Set(shown.map((p) => p.source_sheet_id).filter(Boolean))] as string[]; return ids.length ? sb.from("app_sheets").select("id,title").in("id", ids) : Promise.resolve({ data: [] as Record<string, unknown>[] }); })(),
      ]);
      const prodMap = new Map((pr.data ?? []).map((x) => [String(x.id), { sku: String(x.sku), name: String(x.name_th ?? ""), brand_id: (x.brand_id as string | null) ?? null, category_id: (x.category_id as string | null) ?? null }]));
      const catMap = new Map((ct.data ?? []).map((x) => [String(x.id), String(x.name_th ?? "")]));
      const sheetT = new Map((srcT.data ?? []).map((x) => [String(x.id), String(x.title)]));
      const brandIdsAll = [...new Set(shown.map((p) => p.brand_id).filter(Boolean))] as string[];
      let qb = sb.from("brands").select("id,name").order("name").limit(500);
      if (seen !== null) qb = qb.in("id", seen.length ? seen : ["00000000-0000-0000-0000-000000000000"]);
      const allB = canView ? ((await qb).data ?? []) : brandIdsAll.length ? ((await sb.from("brands").select("id,name").in("id", brandIdsAll)).data ?? []) : [];
      const bName = new Map(allB.map((x) => [String(x.id), String(x.name)]));
      // คำเตือนจ่ายซ้ำ/ซ้อน: จากนิยามแผน (ทุกแผนที่เห็น + กฎเดิม) · จากยอดจริง (เฉพาะคนที่เห็นทั้งหมด — ถูกจำกัดสาขา/ของตัวเองไม่แสดงตัวเลขรวม)
      const prodInfo = (id: string) => prodMap.get(id);
      let warnings: Overlap[] = canView ? staticOverlaps(shown, (lg.data ?? []) as unknown as LegacyDef[], prodInfo) : [];
      if (b && !restricted) warnings = [...warnings, ...dynamicOverlaps(b.attrs, b.results, (c) => plans.find((p) => p.code === c)?.brand_id ?? null)];
      const roleTxt = (r: string) => r;
      const planOut = (p: (typeof shown)[number]) => {
        const res = b?.results.get(p.code), win = b?.wins.get(p.code);
        const s0 = b && plans.includes(p) ? slice(b, { plan: p.code }, scope, names.sellerPerson) : null;
        const attrs = s0?.attrs ?? [], lines = s0 ? dedupe(s0.lines) : [];
        // คาดการณ์สิ้นรอบ (รอบยังไม่จบ) — ตัวคิดเดียวกับหน้าแผน
        const total = Date.parse(p.ends_at) - Date.parse(p.starts_at), gone = win ? Date.parse(win.to) - Date.parse(p.starts_at) : 0;
        const ongoing = !!res && Date.parse(p.ends_at) > Date.now() && gone > 86400000;
        const proj = ongoing && b ? computePlan(p, projectFacts(b.facts, total / gone), { staff: people.staff, ...names }) : null;
        const units = res?.lines.flatMap((l) => l.units).filter((u) => u.target && Number.isFinite(u.value)) ?? [];
        return {
          code: p.code, name: p.name, version: p.version, status: p.status, period_type: p.period_type, starts_at: p.starts_at, ends_at: p.ends_at, window: win ?? null, owner_name: p.owner_name, owner_key: p.owner_key,
          source: { sheet_id: p.source_sheet_id, sheet_title: p.source_sheet_id ? sheetT.get(p.source_sheet_id) ?? null : null, by: p.created_by_name, at: p.created_at, version: p.version },
          branches: p.branch_ids.map((x) => names.branchName(x)),
          sales: r2(lines.reduce((a, d) => a + d.net, 0)), commission: r2(attrs.reduce((a, x) => a + x.amount, 0)), people: new Set(attrs.map((a) => a.person)).size,
          projected: proj && !restricted ? proj.total : null, unassigned: restricted ? 0 : res?.unassigned ?? 0,
          progress: restricted || !units.length ? null : Math.round((units.reduce((a, u) => a + Math.min(1.5, u.value / (u.target as number)), 0) / units.length) * 1000) / 10,
          lines: p.lines.map((l) => {
            const lr = res?.lines.find((x) => x.key === l.key);
            const sp0 = p.splits.filter((x) => x.line == null || x.line === "" || x.line === l.key || x.line.trim().toLowerCase() === l.name.trim().toLowerCase());
            const recips = sp0.some((x) => x.share === "pool_pct") ? sp0 : [{ line: null, role: "seller" as const, person: null, share: "pool_pct" as const, value: 100 }, ...sp0];
            return { key: l.key, name: l.name, scope: l.scope, credit: l.credit, pay: l.pay, metric: l.metric, target: l.target, target_from: l.target_from ?? null, tier_on: l.tier_on, tiers: l.tiers,
              skus: l.product_ids.slice(0, 20).map((id) => { const x = prodMap.get(id); return x ? `${x.sku}${x.name && !x.name.startsWith(x.sku) ? ` · ${x.name}` : ""}` : id; }), sku_count: l.product_ids.length,
              category: l.category_id ? catMap.get(l.category_id) ?? null : null, branches: (l.branch_ids.length ? l.branch_ids : p.branch_ids).map((x) => names.branchName(x)),
              paid: restricted ? null : lr?.paid ?? 0, sales: restricted ? null : lr?.sales ?? 0,
              // ใครได้เท่าไรจากรายการนี้ (ถึงวันนี้) — ใช้ในชิปและภาพเส้นใย
              paid_by: (() => { const m = new Map<string, { who: string; role: string; amount: number }>(); for (const a of attrs) { if (a.line !== l.key) continue; const k = `${a.role}|${a.person}`; const o = m.get(k) ?? { who: a.name, role: a.role, amount: 0 }; o.amount = r2(o.amount + a.amount); m.set(k, o); } return [...m.values()].sort((x, z) => z.amount - x.amount).slice(0, 30); })(),
              recipients: recips.map((x) => ({ role: roleTxt(x.role), person: x.person?.n ?? null, share: x.share, value: x.value, stake: (x as { stake?: string | null }).stake ?? null })) };
          }),
          warnings: warnings.filter((x) => x.plans.includes(p.code)).map((x) => x.id),
        };
      };
      const rows = allB.map((x) => String(x.id)).filter((bid) => brandIdsAll.includes(bid) || canView).map((bid) => {
        const ps = shown.filter((p) => p.brand_id === bid).map(planOut);
        return { brand_id: bid, brand: bName.get(bid) ?? "—", plans: ps,
          commission: r2(ps.reduce((a, p) => a + p.commission, 0)), sales: r2(ps.reduce((a, p) => a + p.sales, 0)), people: ps.reduce((a, p) => a + p.people, 0),
          projected: ps.some((p) => p.projected != null) ? r2(ps.reduce((a, p) => a + (p.projected ?? p.commission), 0)) : null,
          unassigned: r2(ps.reduce((a, p) => a + p.unassigned, 0)), progress: ps.find((p) => p.progress != null)?.progress ?? null,
          warnings: warnings.filter((w0) => w0.brand_id === bid || ps.some((p) => w0.plans.includes(p.code))).map((w0) => w0.id) };
      }).filter((r) => !own || r.commission || r.sales).sort((a, z) => z.commission - a.commission || z.plans.length - a.plans.length || a.brand.localeCompare(z.brand));
      return reply({ brands: rows.filter((r) => r.plans.length), without: rows.filter((r) => !r.plans.length).map((r) => ({ id: r.brand_id, name: r.brand })), rows, warnings, perms, me: meKey, generated_at: new Date().toISOString() });
    }

    if (view === "people") {
      // ค่าคอมถึงวันนี้รายคน (ทุกแบรนด์ที่เห็น) — ชุดแผนเดียวกับการ์ด "ค่าคอมถึงวันนี้ (ทุกแบรนด์)" (ไม่ตัดตามช่วงวันที่ของหน้า เพราะขั้นค่าคอมคิดทั้งรอบ)
      //   ใช้ในหน้าผลงานพนักงาน · ตัดสิทธิ์ชุดเดียวกับตัวเจาะ (แบรนด์ ACL · สาขาที่เห็น · ของตัวเอง) · employee_id = จับคู่คนในระบบให้หน้าเว็บ (lark = คีย์ชื่อพนักงานขายระบบเดิม)
      const plans = livePlans(await currentPlans(sb, own && !canView ? null : w)).filter((p) => Date.parse(p.ends_at) > Date.now() - 62 * 86400000);
      const gen = new Date().toISOString();
      if (!plans.length) return reply({ people: [], plans: 0, perms, generated_at: gen });
      const b = await exploreBundle(sb, plans, {}, w);
      const s = slice(b, {}, scope, names.sellerPerson);
      const empOf = new Map([...people.empKey].map(([id, k]) => [k, id]));
      const m = new Map<string, { person: string; name: string; commission: number; plans: Set<string> }>();
      for (const a of s.attrs) { const o = m.get(a.person) ?? { person: a.person, name: a.name, commission: 0, plans: new Set<string>() }; o.commission += a.amount; o.plans.add(a.plan); m.set(a.person, o); }
      const out = [...m.values()].filter((o) => o.commission).map((o) => ({ person: o.person, name: o.name, employee_id: empOf.get(o.person) ?? (o.person.startsWith("emp:") ? o.person.slice(4) : null), lark: o.person.startsWith("lark:") ? o.person.slice(5) : null, commission: r2(o.commission), plans: o.plans.size }))
        .sort((a, z) => z.commission - a.commission);
      return reply({ people: out, plans: plans.length, perms, generated_at: gen });
    }

    const brand = String(sp.get("brand") ?? "");
    if (!UUID.test(brand)) throw new PosError("เลือกแบรนด์", 400);
    if (!own && seen !== null && !seen.includes(brand)) throw new PosError("แบรนด์นี้อยู่นอกสิทธิ์ของคุณ", 403);
    const plans = livePlans(await currentPlans(sb, own && !canView ? null : w, { brand }));
    const f: Filters = { plan: sp.get("plan") || null, branch: sp.get("branch") || null, person: sp.get("person") || null, product: sp.get("product") || null, role: sp.get("role") || null, category: sp.get("category") || null };
    if (!plans.length) return reply({ empty: true, perms, me: meKey, plans: [], generated_at: new Date().toISOString() });
    const b = await exploreBundle(sb, plans, range, w);
    const s = slice(b, f, scope, names.sellerPerson);
    const prodName = (d: FactLine) => (d.product_id ? b.products.get(d.product_id) : null);
    // สินค้าระบบเดิม (Lark) ที่ยังไม่จับคู่: คีย์มักเป็น "SKU ชื่อ" → ตัดชื่อที่ซ้ำ · ไม่มีเลย = "?" (หน้าเว็บแสดง "ไม่ระบุสินค้า")
    const pInfo = (d: FactLine) => { const p = prodName(d); if (p) return { sku: p.sku, name: p.name }; const k = (d.sku_key ?? "").trim(), n = (d.sku_name ?? "").trim(); if (!k && !n) return { sku: "?", name: "—" }; const sku = k ? k.split(/\s+/)[0] : "—"; return { sku, name: n && n !== sku ? (n.startsWith(`${sku} `) ? n.slice(sku.length + 1) : n) : k.slice(sku.length).trim() || "—" }; };
    const planName = new Map(plans.map((p) => [p.code, p]));
    const lineName = (k: string) => { const [code, key] = [k.slice(0, k.indexOf("|")), k.slice(k.indexOf("|") + 1)]; return planName.get(code)?.lines.find((l) => l.key === key)?.name ?? key; };

    if (view === "lines") {
      const offset = Math.max(0, Number(sp.get("offset")) || 0), limit = Math.min(500, Math.max(1, Number(sp.get("limit")) || 100));
      const byLine = new Map<string, typeof s.attrs>();
      for (const a of s.attrs) { const k = `${a.k}|${a.item}`; byLine.set(k, [...(byLine.get(k) ?? []), a]); }
      const rows = [...s.lines].sort((a, z) => z.at.localeCompare(a.at) || a.item.localeCompare(z.item));
      const page = rows.slice(offset, offset + limit).map((d) => {
        const at = byLine.get(`${d.k}|${d.item}`) ?? [];
        const rec = new Map<string, { person: string; name: string; role: string; amount: number }>();
        for (const a of at) { const k = `${a.person}|${a.role}`; const o = rec.get(k) ?? { person: a.person, name: a.name, role: a.role, amount: 0 }; o.amount = r2(o.amount + a.amount); rec.set(k, o); }
        const pi = pInfo(d);
        return { id: `${d.k}|${d.item}`, at: d.at, bill_no: d.bill_no, pos: !d.legacy, legacy: d.legacy, branch: d.branch, branch_name: names.branchName(d.branch), seller: names.sellerPerson(d.seller), seller_name: names.sellerName(d.seller, d.lname),
          product: productKey(d), sku: pi.sku, name: pi.name, qty: d.qty, net: r2(d.net), plan: d.k.slice(0, d.k.indexOf("|")), line: lineName(d.k),
          tier: at[0]?.tier ?? -1, rate: at[0]?.rate ?? null, commission: r2(at.reduce((x, a) => x + a.amount, 0)), recipients: [...rec.values()].sort((x, z) => z.amount - x.amount) };
      });
      const tot = { lines: rows.length, qty: rows.reduce((a, d) => a + d.qty, 0), net: r2(rows.reduce((a, d) => a + d.net, 0)), commission: r2(s.attrs.reduce((a, x) => a + x.amount, 0)) };
      return reply({ rows: page, total: tot, offset, limit, generated_at: new Date().toISOString() });
    }

    // ── ตาราง คน / สินค้า / สาขา (ตามตัวกรอง) ──
    const lines = dedupe(s.lines);
    type PRow = { person: string; name: string; roles: Set<string>; branches: Set<string>; sales: number; units: number; bills: Set<string>; commission: number; products: Set<string> };
    const ppl = new Map<string, PRow>();
    const P = (k: string, n: string) => { let o = ppl.get(k); if (!o) { o = { person: k, name: n, roles: new Set(), branches: new Set(), sales: 0, units: 0, bills: new Set(), commission: 0, products: new Set() }; ppl.set(k, o); } return o; };
    for (const d of lines) { const k = names.sellerPerson(d.seller); if (scope.own && k !== meKey) continue; if (f.person && k !== f.person) continue; const o = P(k, names.sellerName(d.seller, d.lname)); o.sales += d.net; o.units += d.qty; if (d.qty > 0) o.bills.add(d.bill); o.branches.add(names.branchName(d.branch)); o.products.add(productKey(d)); }
    for (const a of s.attrs) { const o = P(a.person, a.name); o.commission += a.amount; o.roles.add(a.role); const d = s.idx.get(`${a.k}|${a.item}`); if (d) { o.branches.add(names.branchName(d.branch)); o.products.add(productKey(d)); } }
    type GRow = { key: string; sku?: string; name: string; sales: number; units: number; bills: Set<string>; commission: number; people: Set<string>; branches: Set<string>; category?: string | null };
    const prod = new Map<string, GRow>(), brs = new Map<string, GRow>();
    const G = (m: Map<string, GRow>, k: string, init: () => Omit<GRow, "sales" | "units" | "bills" | "commission" | "people" | "branches">) => { let o = m.get(k); if (!o) { o = { ...init(), sales: 0, units: 0, bills: new Set(), commission: 0, people: new Set(), branches: new Set() }; m.set(k, o); } return o; };
    const gp = (d: FactLine) => G(prod, productKey(d), () => { const pi = pInfo(d); return { key: productKey(d), sku: pi.sku, name: pi.name, category: d.product_id ? b.products.get(d.product_id)?.category_id ?? null : null }; });
    const gb = (d: FactLine) => G(brs, d.branch ?? "-", () => ({ key: d.branch ?? "-", name: names.branchName(d.branch) }));
    for (const d of lines) for (const o of [gp(d), gb(d)]) { o.sales += d.net; o.units += d.qty; if (d.qty > 0) o.bills.add(d.bill); o.branches.add(d.branch ?? "-"); }
    for (const a of s.attrs) { const d = s.idx.get(`${a.k}|${a.item}`); if (!d) continue; for (const o of [gp(d), gb(d)]) { o.commission += a.amount; o.people.add(a.person); } }
    const outG = (m: Map<string, GRow>) => [...m.values()].map((o) => ({ key: o.key, sku: o.sku, name: o.name, category: o.category ?? null, sales: r2(o.sales), units: o.units, bills: o.bills.size, commission: r2(o.commission), people: o.people.size, branches: o.branches.size })).sort((a, z) => z.commission - a.commission || z.sales - a.sales);
    const peopleOut = [...ppl.values()].map((o) => ({ person: o.person, name: o.name, lark: o.person.startsWith("lark:"), roles: [...o.roles], branches: [...o.branches], sales: r2(o.sales), units: o.units, bills: o.bills.size, commission: r2(o.commission), products: o.products.size })).filter((o) => o.sales || o.commission).sort((a, z) => z.commission - a.commission || z.sales - a.sales);

    // ── เส้นใย: แบรนด์ → สาขา → คน → สินค้า (ค่าคอม) · top N ต่อชั้น + อื่น ๆ ──
    const topN = (m: Map<string, number>, n: number) => new Set([...m].sort((a, z) => z[1] - a[1]).slice(0, n).map(([k]) => k));
    const sumBy = (fn: (a: (typeof s.attrs)[number]) => string) => { const m = new Map<string, number>(); for (const a of s.attrs) { const k = fn(a); m.set(k, (m.get(k) ?? 0) + a.amount); } return m; };
    const brOf = (a: (typeof s.attrs)[number]) => s.idx.get(`${a.k}|${a.item}`)?.branch ?? "-", prOf = (a: (typeof s.attrs)[number]) => { const d = s.idx.get(`${a.k}|${a.item}`); return d ? productKey(d) : "?"; };
    const tB = topN(sumBy(brOf), 6), tP = topN(sumBy((a) => a.person), 8), tR = topN(sumBy(prOf), 8);
    const OTHER = "__other";
    const flows = new Map<string, number>();
    for (const a of s.attrs) {
      const bk = tB.has(brOf(a)) ? brOf(a) : OTHER, pk = tP.has(a.person) ? a.person : OTHER, rk = tR.has(prOf(a)) ? prOf(a) : OTHER;
      const k = `${bk}\u0000${pk}\u0000${rk}`; flows.set(k, (flows.get(k) ?? 0) + a.amount);
    }
    const nameP = new Map(peopleOut.map((p) => [p.person, p.name])), nameR = new Map(outG(prod).map((p) => [p.key, p.sku === "?" ? "ไม่ระบุสินค้า (Lark)" : !p.name || p.name === "—" || p.name.startsWith(p.sku ?? "") ? (p.name && p.name !== "—" ? p.name : p.sku ?? "—") : `${p.sku} · ${p.name}`]));
    const sankey = [...flows].filter(([, v]) => v > 0).map(([k, v]) => { const [bk, pk, rk] = k.split("\u0000"); return { branch: bk, branch_name: bk === OTHER ? null : names.branchName(bk === "-" ? null : bk), person: pk, person_name: pk === OTHER ? null : nameP.get(pk) ?? pk, product: rk, product_name: rk === OTHER ? null : nameR.get(rk) ?? rk, value: r2(v) }; });

    const brandRow = (await sb.from("brands").select("id,name").eq("id", brand).maybeSingle()).data;
    const res = plans.filter((p) => !f.plan || p.code === f.plan).map((p) => b.results.get(p.code)!);
    return reply({
      brand: brandRow, perms, me: meKey, filters: f,
      plans: plans.map((p) => ({ code: p.code, name: p.name, status: p.status, starts_at: p.starts_at, ends_at: p.ends_at, window: b.wins.get(p.code), lines: p.lines.map((l) => ({ key: l.key, name: l.name, scope: l.scope, credit: l.credit, pay: l.pay, metric: l.metric, target: l.target, tiers: l.tiers })), splits: p.splits })),
      kpi: { commission: r2(s.attrs.reduce((a, x) => a + x.amount, 0)), sales: r2(lines.reduce((a, d) => a + d.net, 0)), units: lines.reduce((a, d) => a + d.qty, 0), lines: lines.length, people: new Set(s.attrs.map((a) => a.person)).size,
        unassigned: restricted || f.person || f.role || f.product || f.branch || f.category ? null : r2(res.reduce((a, r) => a + r.unassigned, 0)) },
      people: peopleOut, products: outG(prod), branches: outG(brs).map((x) => ({ ...x, branch: x.key === "-" ? null : x.key })),
      roles: [...new Set(s.attrs.map((a) => a.role))], sankey, generated_at: new Date().toISOString(),
    });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, e instanceof PosError ? e.status : 503);
  }
}

/** บรรทัดเดียวกันอยู่หลายแผน (คนละกลุ่ม) → นับยอดครั้งเดียว */
function dedupe(lines: FactLine[]): FactLine[] {
  const seen = new Set<string>(); const out: FactLine[] = [];
  for (const d of lines) { if (seen.has(d.item)) continue; seen.add(d.item); out.push(d); }
  return out;
}
