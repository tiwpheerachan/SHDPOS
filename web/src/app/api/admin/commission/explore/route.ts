// =====================================================================
// /api/admin/commission/explore — ตัวเจาะค่าคอม (หน้า /admin/commission)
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
      const plans = livePlans(await currentPlans(sb, own && !canView ? null : w)).filter((p) => Date.parse(p.ends_at) > Date.now() - 62 * 86400000 || range.from);
      const b = plans.length ? await exploreBundle(sb, plans, range, w) : null;
      const brandIds = [...new Set(plans.map((p) => p.brand_id).filter(Boolean))] as string[];
      let qb = sb.from("brands").select("id,name").order("name").limit(500);
      if (seen !== null) qb = qb.in("id", seen.length ? seen : ["00000000-0000-0000-0000-000000000000"]);
      const allB = canView ? ((await qb).data ?? []) : brandIds.length ? ((await sb.from("brands").select("id,name").in("id", brandIds)).data ?? []) : [];
      const bName = new Map(allB.map((x) => [String(x.id), String(x.name)]));
      const rows = brandIds.map((bid) => {
        const ps = plans.filter((p) => p.brand_id === bid);
        const s = slice(b!, { plan: null }, scope, names.sellerPerson);
        const codes = new Set(ps.map((p) => p.code));
        const attrs = s.attrs.filter((a) => codes.has(a.plan)), lines = dedupe(s.lines.filter((d) => codes.has(d.k.slice(0, d.k.indexOf("|")))));
        const units = ps.flatMap((p) => b!.results.get(p.code)?.lines.flatMap((l) => l.units) ?? []).filter((u) => u.target && Number.isFinite(u.value));
        return { brand_id: bid, brand: bName.get(bid) ?? "—", plans: ps.map((p) => ({ code: p.code, name: p.name, status: p.status, starts_at: p.starts_at, ends_at: p.ends_at, window: b!.wins.get(p.code) })),
          commission: r2(attrs.reduce((a, x) => a + x.amount, 0)), sales: r2(lines.reduce((a, d) => a + d.net, 0)), people: new Set(attrs.map((a) => a.person)).size,
          unassigned: restricted ? 0 : r2(ps.reduce((a, p) => a + (b!.results.get(p.code)?.unassigned ?? 0), 0)),
          progress: restricted || !units.length ? null : Math.round((units.reduce((a, u) => a + Math.min(1.5, u.value / (u.target as number)), 0) / units.length) * 1000) / 10,
          reached: restricted ? null : units.filter((u) => u.reached).length, units: restricted ? null : units.length };
      }).filter((r) => !own || r.commission || r.sales).sort((a, z) => z.commission - a.commission);
      const without = canView ? allB.filter((x) => !brandIds.includes(String(x.id))).map((x) => ({ id: String(x.id), name: String(x.name) })) : [];
      return reply({ brands: rows, without, perms, me: meKey, generated_at: new Date().toISOString() });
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
