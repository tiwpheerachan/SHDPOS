// =====================================================================
// ตัวคิดค่าคอมมิชชันจากแผน (0154) — ใช้ร่วม: หน้าดูค่าคอม · พรีวิวชีตแม่แบบ (จำลองยอดจริง) · สคริปต์ทดสอบ
//   ยอดที่เข้าเงื่อนไขมาจาก SQL pos_commission_facts (ต่อ รายการ × คนขาย × สาขา) → ที่นี่คิด เป้า/ขั้น/ส่วนแบ่ง (ฟังก์ชันล้วน ไม่แตะฐานข้อมูล)
//
//   นับยอดของใคร (credit) — ขั้นตัดจาก "หน่วยนับเป้า":
//     seller = ยอดของพนักงานแต่ละคน (รวมทุกสาขา)   · branch = ยอดรวมทั้งสาขา   · plan = ยอดรวมทั้งแผน (ทุกคนทุกสาขาในรายการนี้)
//   ขั้น (tiers) = [{min, rate}] เรียงน้อย→มาก · tier_on = pct (min เป็น % ของเป้า) | abs (min เป็นยอดจริง) · ถึงขั้นไหน ใช้อัตราขั้นนั้นกับยอดทั้งหมด (เหมือน 0082)
//   จ่ายแบบ (pay): percent = % ของยอดขาย · per_unit = บาทต่อชิ้น · fixed = เงินก้อนเมื่อถึงขั้น (ต่อหน่วยนับเป้า)
//     → "ก้อนค่าคอม" (pool) ของแต่ละหน่วยนับเป้า แล้วแบ่งตาม "ส่วนแบ่ง":
//   ส่วนแบ่ง (splits) ของรายการ (line ว่าง = ทุกรายการในแผน) — ไม่มีแบบ % ของก้อนเลย = คนขายได้ 100% ของก้อนตามสัดส่วนยอดตัวเอง
//     share = pool_pct (% ของก้อน · รวมไม่เกิน 100) | sales_pct (% ของยอดขาย จ่ายเพิ่มเมื่อหน่วยนั้นถึงขั้นแรก) | fixed (บาท เมื่อถึงขั้นแรก)
//     role  = seller (คนขายในบิล ตามสัดส่วนยอดตัวเอง) · team (ทุกคนที่มียอดในหน่วยนั้น หารเท่ากัน)
//             manager / supervisor (ผู้จัดการ / หัวหน้าของสาขาที่ขาย — ระบุบุคคล = คนนั้นแทน) · person (บุคคลที่ระบุ ได้จากทั้งรายการ)
//   ไม่มีผู้รับ (เช่น สาขาไม่มีผู้จัดการ) → เข้ายอด "ยังไม่มีผู้รับ" (unassigned) ไม่หายเงียบ
// =====================================================================

export type Metric = "sales" | "units" | "bills" | "margin";
export type Credit = "seller" | "branch" | "plan";
export type Pay = "percent" | "per_unit" | "fixed";
export type Tier = { min: number; rate: number };
export type Person = { k: string; n: string };
export type PlanLine = {
  key: string; name: string; scope: "brand" | "category" | "sku"; brand_id: string | null; category_id: string | null; product_ids: string[]; branch_ids: string[];
  metric: Metric; target: number | null; credit: Credit; tier_on: "pct" | "abs"; pay: Pay; tiers: Tier[];
  /** "branch" = ใช้เป้ายอดขายรายเดือนของแต่ละสาขา (pos_sales_targets) แทน target · ไม่ระบุ = เป้าสาขาไม่มีผลกับค่าคอม */ target_from?: "branch";
  min_price: number | null; no_discount: boolean; deduct_returns: boolean; channel: string; new_cust: boolean; note?: string | null;
  /** เฉพาะกฎเดิม 0082 ที่แปลงมา: ช่วงเวลาของกฎเอง */ from?: string; to?: string;
};
export type SplitRole = "seller" | "team" | "manager" | "supervisor" | "person";
export type Split = { line: string | null; role: SplitRole; person: Person | null; share: "pool_pct" | "sales_pct" | "fixed"; value: number; stake?: string | null; note?: string | null };
export type Plan = {
  code: string; version?: number; name: string; brand_id: string | null; period_type: "monthly" | "quarterly" | "custom"; starts_at: string; ends_at: string;
  status: "draft" | "active" | "closed" | "cancelled"; owner_key: string | null; owner_name: string; approvers: Person[]; branch_ids: string[]; include_legacy: boolean;
  lines: PlanLine[]; splits: Split[]; note?: string | null;
};
/** แถวยอดจาก pos_commission_facts — seller = คีย์คนขาย (e:/n:/?) */
export type FactRow = { line: string; seller: string; branch: string | null; units: number; sales: number; bills: number; margin: number | null; legacy: number; name?: string | null };
export type Facts = { rows: FactRow[]; billsBranch: Map<string, number>; billsLine: Map<string, number>; /** เป้าสาขา: คีย์รายการ|สาขา → เป้าทั้งช่วงแผน (เฉพาะรายการ target_from = branch) */ goals?: Map<string, number> };
/** ผู้จัดการ/หัวหน้าตามสาขา (คีย์บุคคล = อีเมลตัวเล็ก หรือ emp:<id>) */
export type Staff = { key: string; name: string; role: string; branches: string[] };

export type UnitResult = {
  unit: string; label: string; branch: string | null; seller: string | null;
  value: number; target: number | null; pct: number | null; tier: number; rate: number | null; next: number | null; gap: number | null;
  sales: number; units: number; bills: number; margin: number | null; legacy: number; pool: number; reached: boolean;
};
export type Payout = { person: string; name: string; line: string; unit: string; branch: string | null; role: SplitRole; share: Split["share"]; value: number; base: number; amount: number };
export type LineResult = { key: string; name: string; units: UnitResult[]; pool: number; sales: number; unitsSold: number; paid: number; unassigned: number };
export type PlanResult = { code: string; lines: LineResult[]; payouts: Payout[]; byPerson: { person: string; name: string; amount: number; sales: number }[]; total: number; sales: number; unassigned: number; warnings: string[] };

/** คีย์รายการในพารามิเตอร์/ผลของ pos_commission_facts (รายการไม่ซ้ำกันข้ามแผน · prefix แยกรุ่นปัจจุบัน/หลังแก้) */
export const lineFactKey = (code: string, line: string, prefix = "") => `${prefix}${code}|${line}`;
export const lineKeyOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 120);
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (x: unknown) => (x == null || x === "" ? 0 : Number(x) || 0);

/** jsonb จาก pos_commission_facts → Facts */
export function parseFacts(j: unknown): Facts {
  const o = (j ?? {}) as { rows?: unknown[][]; bb?: unknown[][]; bl?: unknown[][] };
  const rows: FactRow[] = (o.rows ?? []).map((r) => ({ line: String(r[0]), seller: String(r[1]), branch: r[2] == null ? null : String(r[2]), units: num(r[3]), sales: num(r[4]), bills: num(r[5]), margin: r[6] == null ? null : num(r[6]), legacy: num(r[7]), name: r[8] == null ? null : String(r[8]) }));
  return { rows, billsBranch: new Map((o.bb ?? []).map((r) => [`${r[0]}|${r[1] ?? ""}`, num(r[2])])), billsLine: new Map((o.bl ?? []).map((r) => [String(r[0]), num(r[1])])) };
}

/** ค่าที่ใช้ตัดขั้นของหน่วยนับเป้า */
const metricOf = (m: Metric, a: { sales: number; units: number; bills: number; margin: number | null }) => (m === "sales" ? a.sales : m === "units" ? a.units : m === "bills" ? a.bills : a.margin ?? 0);
/** ขั้นที่ถึง (index) + อัตรา + เกณฑ์ขั้นถัดไป */
export function pickTier(line: Pick<PlanLine, "tiers" | "tier_on" | "target">, value: number): { tier: number; rate: number | null; next: number | null; thresholds: number[] } {
  const tiers = [...line.tiers].sort((a, z) => a.min - z.min);
  const usePct = line.tier_on === "pct" && line.target != null && line.target > 0;
  const thresholds = tiers.map((t) => (usePct ? (t.min / 100) * (line.target as number) : t.min));
  let tier = -1;
  for (let i = 0; i < tiers.length; i++) if (thresholds[i] <= value + 1e-9) tier = i;
  const next = thresholds.find((x) => x > value + 1e-9) ?? null;
  return { tier, rate: tier >= 0 ? tiers[tier].rate : null, next, thresholds };
}

/** ส่วนแบ่งของรายการ (ไม่มี = คนขาย 100%) */
export function splitsFor(plan: Pick<Plan, "splits">, line: Pick<PlanLine, "key" | "name">): Split[] {
  const own = plan.splits.filter((s) => s.line == null || s.line === "" || s.line === line.key || s.line.trim().toLowerCase() === line.name.trim().toLowerCase());
  // ไม่มีส่วนแบ่งแบบ "% ของก้อน" เลย = ก้อนทั้งหมดเป็นของคนขาย (ส่วนแบ่งแบบ % ยอด / เงินก้อน เป็นของเพิ่มต่างหาก)
  return own.some((s) => s.share === "pool_pct") ? own : [{ line: null, role: "seller", person: null, share: "pool_pct", value: 100 }, ...own];
}

export type EngineCtx = { prefix?: string; sellerName: (key: string, fallback?: string | null) => string; sellerPerson: (key: string) => string; staff: Staff[]; branchName?: (id: string | null) => string };

/** คิดแผนเดียว (ยอดของรายการต้องใช้คีย์ line = PlanLine.key) */
export function computePlan(plan: Plan, facts: Facts, ctx: EngineCtx): PlanResult {
  const payouts: Payout[] = [], lines: LineResult[] = [], warnings: string[] = [];
  let unassignedAll = 0;
  const add = (p: Omit<Payout, "amount"> & { amount: number }) => { if (Math.abs(p.amount) > 1e-9) payouts.push(p); };
  for (const line of plan.lines) {
    const lk = lineFactKey(plan.code, line.key, ctx.prefix);
    const rows = facts.rows.filter((r) => r.line === lk);
    // หน่วยนับเป้า
    const unitKey = (r: FactRow) => (line.credit === "seller" ? `s:${r.seller}` : line.credit === "branch" ? `b:${r.branch ?? ""}` : "all");
    const groups = new Map<string, FactRow[]>();
    for (const r of rows) { const k = unitKey(r); groups.set(k, [...(groups.get(k) ?? []), r]); }
    const units: UnitResult[] = [];
    let unassigned = 0, linePool = 0;
    const splits = splitsFor(plan, line);
    const poolPct = splits.filter((s) => s.share === "pool_pct").reduce((a, s) => a + s.value, 0);
    if (poolPct > 100 + 1e-9) warnings.push(`${line.name}: pool_pct ${poolPct} > 100`);
    // ผู้รับ "person" สะสมจากทุกหน่วย (ได้ครั้งเดียวต่อรายการสำหรับ fixed)
    let anyReached = false, lineSales = 0, lineUnits = 0;
    const personPool = new Map<number, number>(), personSales = new Map<number, number>();
    for (const [uk, g] of groups) {
      const sales = g.reduce((a, r) => a + r.sales, 0), unitsSold = g.reduce((a, r) => a + r.units, 0);
      const marginKnown = g.every((r) => r.margin != null);
      const margin = marginKnown ? g.reduce((a, r) => a + (r.margin ?? 0), 0) : null;
      const legacy = g.reduce((a, r) => a + r.legacy, 0);
      const bills = line.credit === "seller" ? g.reduce((a, r) => a + r.bills, 0)
        : line.credit === "branch" ? facts.billsBranch.get(`${lk}|${g[0].branch ?? ""}`) ?? g.reduce((a, r) => a + r.bills, 0)
        : facts.billsLine.get(lk) ?? g.reduce((a, r) => a + r.bills, 0);
      const salesR = r2(sales);
      const value = metricOf(line.metric, { sales: salesR, units: unitsSold, bills, margin });
      // ใช้เป้าสาขา: เป้าของสาขานั้นเอง · ยังไม่ตั้งเป้า = ยังไม่ถึงขั้น (ไม่ใช่ถึงทันที)
      const store = line.target_from === "branch", target = store ? facts.goals?.get(`${lk}|${g[0].branch ?? ""}`) ?? null : line.target;
      if (store && target == null && value > 0) warnings.push(`${line.name}: ${ctx.branchName?.(g[0].branch) ?? g[0].branch ?? "—"} ยังไม่ตั้งเป้ายอดขาย`);
      const t = store && target == null ? { tier: -1, rate: null, next: null } : pickTier({ ...line, target }, value);
      const reached = t.tier >= 0;
      const pool = !reached ? 0 : line.pay === "percent" ? (salesR * (t.rate ?? 0)) / 100 : line.pay === "per_unit" ? unitsSold * (t.rate ?? 0) : (t.rate ?? 0);
      // น้ำหนักของคนขายในหน่วย: บาท/ชิ้น → ตามชิ้น · อื่น ๆ → ตามยอด (ยอดเป็น 0 → ตามชิ้น)
      const wOf = (r: FactRow) => (line.pay === "per_unit" ? r.units : sales !== 0 ? r.sales : r.units);
      const W = g.reduce((a, r) => a + wOf(r), 0);
      const sellerAgg = new Map<string, { w: number; sales: number }>();
      for (const r of g) { const s = sellerAgg.get(r.seller) ?? { w: 0, sales: 0 }; s.w += wOf(r); s.sales += r.sales; sellerAgg.set(r.seller, s); }
      const branchAgg = new Map<string, { w: number; sales: number }>();
      for (const r of g) { const b = r.branch ?? ""; const s = branchAgg.get(b) ?? { w: 0, sales: 0 }; s.w += wOf(r); s.sales += r.sales; branchAgg.set(b, s); }
      const branchOfUnit = line.credit === "branch" ? g[0].branch : null;
      const sellerOfUnit = line.credit === "seller" ? g[0].seller : null;
      units.push({
        unit: uk, label: sellerOfUnit ? ctx.sellerName(sellerOfUnit, g[0].name) : branchOfUnit !== null || line.credit === "branch" ? (ctx.branchName?.(branchOfUnit) ?? branchOfUnit ?? "—") : plan.name,
        branch: branchOfUnit, seller: sellerOfUnit, value, target, pct: target ? Math.round((value / target) * 1000) / 10 : null,
        tier: t.tier, rate: t.rate, next: t.next, gap: t.next != null ? t.next - value : null, sales: salesR, units: unitsSold, bills, margin, legacy: r2(legacy), pool: r2(pool), reached,
      });
      linePool += pool; lineSales += salesR; lineUnits += unitsSold;
      if (!reached) continue;
      anyReached = true;
      const managersAt = (b: string, role: "manager" | "supervisor") => ctx.staff.filter((s) => s.role === role && s.branches.includes(b));
      splits.forEach((sp, si) => {
        const v = sp.value;
        if (sp.role === "seller") {
          for (const [sk, a] of sellerAgg) {
            const amt = sp.share === "pool_pct" ? (W ? (pool * a.w) / W : 0) * (v / 100) : sp.share === "sales_pct" ? (a.sales * v) / 100 : a.w > 0 ? v : 0;
            add({ person: ctx.sellerPerson(sk), name: ctx.sellerName(sk, g.find((r) => r.seller === sk)?.name), line: line.key, unit: uk, branch: branchOfUnit, role: "seller", share: sp.share, value: v, base: sp.share === "pool_pct" ? (W ? (pool * a.w) / W : 0) : a.sales, amount: amt });
          }
        } else if (sp.role === "team") {
          const ppl = [...sellerAgg.entries()].filter(([, a]) => a.w > 0);
          const total = sp.share === "pool_pct" ? (pool * v) / 100 : sp.share === "sales_pct" ? (salesR * v) / 100 : v;
          for (const [sk] of ppl) add({ person: ctx.sellerPerson(sk), name: ctx.sellerName(sk, g.find((r) => r.seller === sk)?.name), line: line.key, unit: uk, branch: branchOfUnit, role: "team", share: sp.share, value: v, base: total, amount: total / ppl.length });
          if (!ppl.length) unassigned += total;
        } else if (sp.role === "manager" || sp.role === "supervisor") {
          for (const [b, a] of branchAgg) {
            const part = sp.share === "pool_pct" ? (W ? (pool * a.w) / W : 0) * (v / 100) : sp.share === "sales_pct" ? (a.sales * v) / 100 : v;
            const who = sp.person ? [{ key: sp.person.k, name: sp.person.n }] : managersAt(b, sp.role).map((m) => ({ key: m.key, name: m.name }));
            if (!who.length) { unassigned += part; continue; }
            for (const w of who) add({ person: w.key, name: w.name, line: line.key, unit: uk, branch: b || null, role: sp.role, share: sp.share, value: v, base: sp.share === "pool_pct" ? (W ? (pool * a.w) / W : 0) : a.sales, amount: part / who.length });
          }
        } else if (sp.role === "person") {
          if (!sp.person) { unassigned += sp.share === "pool_pct" ? (pool * v) / 100 : sp.share === "sales_pct" ? (salesR * v) / 100 : 0; return; }
          if (sp.share === "pool_pct") personPool.set(si, (personPool.get(si) ?? 0) + pool);
          else if (sp.share === "sales_pct") personSales.set(si, (personSales.get(si) ?? 0) + salesR);
        }
      });
      // ส่วนที่ไม่ได้แบ่ง (pool_pct รวม < 100) ไม่จ่าย — แสดงในพรีวิวเป็นคำเตือน
    }
    splits.forEach((sp, si) => {
      if (sp.role !== "person" || !sp.person) return;
      const v = sp.value;
      if (sp.share === "pool_pct" && personPool.has(si)) add({ person: sp.person.k, name: sp.person.n, line: line.key, unit: "all", branch: null, role: "person", share: sp.share, value: v, base: personPool.get(si)!, amount: (personPool.get(si)! * v) / 100 });
      if (sp.share === "sales_pct" && personSales.has(si)) add({ person: sp.person.k, name: sp.person.n, line: line.key, unit: "all", branch: null, role: "person", share: sp.share, value: v, base: personSales.get(si)!, amount: (personSales.get(si)! * v) / 100 });
      if (sp.share === "fixed" && anyReached) add({ person: sp.person.k, name: sp.person.n, line: line.key, unit: "all", branch: null, role: "person", share: sp.share, value: v, base: 0, amount: v });
    });
    unassignedAll += unassigned;
    lines.push({ key: line.key, name: line.name, units: units.sort((a, z) => z.value - a.value), pool: r2(linePool), sales: r2(lineSales), unitsSold: lineUnits, paid: 0, unassigned: r2(unassigned) });
  }
  // ปัดต่อ (คน × รายการ × หน่วย × สาขา) แบบเดียวกับรายงาน 0082
  const merged = new Map<string, Payout>();
  for (const p of payouts) { const k = `${p.person}|${p.line}|${p.unit}|${p.branch ?? ""}|${p.role}|${p.share}`; const o = merged.get(k); if (o) { o.amount += p.amount; o.base += p.base; } else merged.set(k, { ...p }); }
  const final = [...merged.values()].map((p) => ({ ...p, amount: r2(p.amount), base: r2(p.base) })).filter((p) => p.amount !== 0);
  for (const l of lines) l.paid = r2(final.filter((p) => p.line === l.key).reduce((a, p) => a + p.amount, 0));
  const byP = new Map<string, { person: string; name: string; amount: number; sales: number }>();
  for (const p of final) { const o = byP.get(p.person) ?? { person: p.person, name: p.name, amount: 0, sales: 0 }; o.amount = r2(o.amount + p.amount); byP.set(p.person, o); }
  // ยอดขายของคน (เฉพาะที่ขายเอง)
  for (const line of plan.lines) for (const r of facts.rows.filter((x) => x.line === lineFactKey(plan.code, line.key, ctx.prefix))) { const k = ctx.sellerPerson(r.seller); const o = byP.get(k); if (o) o.sales = r2(o.sales + r.sales); }
  const total = r2(final.reduce((a, p) => a + p.amount, 0));
  return { code: plan.code, lines, payouts: final, byPerson: [...byP.values()].sort((a, z) => z.amount - a.amount), total, sales: r2(lines.reduce((a, l) => a + l.sales, 0)), unassigned: r2(unassignedAll), warnings };
}

/** คาดการณ์สิ้นรอบ: ยอดถึงวันนี้ × (วันทั้งรอบ / วันที่ผ่านไป) แล้วคิดขั้นใหม่ (ใช้ทั้งหน้ารายละเอียดแผนและหน้ารวมรายแบรนด์) */
export function projectFacts(f: Facts, factor: number): Facts {
  if (!(factor > 1)) return f;
  return { ...(f.goals ? { goals: f.goals } : {}), rows: f.rows.map((r) => ({ ...r, units: r.units * factor, sales: r.sales * factor, bills: Math.round(r.bills * factor), margin: r.margin == null ? null : r.margin * factor, legacy: r.legacy * factor })),
    billsBranch: new Map([...f.billsBranch].map(([k, v]) => [k, Math.round(v * factor)])), billsLine: new Map([...f.billsLine].map(([k, v]) => [k, Math.round(v * factor)])) };
}

// ── ช่วงเวลา (เวลาไทย) ─────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
/** YYYY-MM-DD → ISO เที่ยงคืนเวลาไทย */
export const bkkMidnight = (ymd: string) => `${ymd}T00:00:00+07:00`;
export const addDays = (ymd: string, d: number) => { const t = new Date(`${ymd}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
export const monthEnd = (ymd: string) => { const [y, m] = ymd.split("-").map(Number); return `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`; };
export const quarterEnd = (ymd: string) => { const [y, m] = ymd.split("-").map(Number); const qm = Math.floor((m - 1) / 3) * 3 + 3; return `${y}-${pad(qm)}-${pad(new Date(Date.UTC(y, qm, 0)).getUTCDate())}`; };
/** วันสิ้นสุดอัตโนมัติตามรอบ (ว่าง = สิ้นเดือน / สิ้นไตรมาส) */
export const autoEnd = (period: Plan["period_type"], start: string) => (period === "quarterly" ? quarterEnd(start) : monthEnd(start));
/** ช่วงย้อนหลัง "รอบเต็มล่าสุด" สำหรับจำลอง: รายเดือน = เดือนก่อน · รายไตรมาส = ไตรมาสก่อน · กำหนดเอง = ช่วงยาวเท่ากันที่จบเมื่อวาน (≤ 92 วัน) */
export function lastFullPeriod(period: Plan["period_type"], startYmd: string, endYmd: string, today: string): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  if (period === "monthly") { const s = m === 1 ? `${y - 1}-12-01` : `${y}-${pad(m - 1)}-01`; return { from: s, to: monthEnd(s) }; }
  if (period === "quarterly") { const qs = Math.floor((m - 1) / 3) * 3 + 1; const pm = qs - 3; const s = pm < 1 ? `${y - 1}-${pad(pm + 12)}-01` : `${y}-${pad(pm)}-01`; return { from: s, to: quarterEnd(s) }; }
  const len = Math.min(92, Math.max(1, Math.round((Date.parse(`${endYmd}T00:00:00Z`) - Date.parse(`${startYmd}T00:00:00Z`)) / 86400000) + 1));
  const to = addDays(today, -1); return { from: addDays(to, -(len - 1)), to };
}

/** แปลงกฎเดิม 0082/0083 → รายการในแผนเดียวกัน (กลุ่มเดียวกัน = เจาะจงสุดชนะเหมือนเดิม) — ใช้พิสูจน์ว่าตัวคิดใหม่ได้ผลเท่ากฎเดิม */
export type LegacyRule = { id: string; name: string; scope: "sku" | "category" | "brand"; brand_id: string | null; category_id: string | null; product_ids: string[]; branch_ids: string[]; basis: "units" | "sales"; calc: "per_unit" | "percent"; tier_scope?: "employee" | "branch"; tiers: Tier[]; starts_at: string; ends_at: string; status: string; created_at?: string };
export function legacyRulesToPlan(rules: LegacyRule[]): { plan: Plan; factLines: Record<string, unknown>[] } {
  const active = rules.filter((r) => r.status === "active");
  const byCreated = [...active].sort((a, z) => Date.parse(z.created_at ?? "0") - Date.parse(a.created_at ?? "0"));
  const lines: PlanLine[] = active.map((r) => ({ key: r.id, name: r.name, scope: r.scope, brand_id: r.brand_id, category_id: r.category_id, product_ids: r.product_ids, branch_ids: r.branch_ids,
    metric: r.basis === "units" ? "units" : "sales", target: null, credit: r.tier_scope === "branch" ? "branch" : "seller", tier_on: "abs", pay: r.calc, tiers: r.tiers.map((t) => ({ min: Number(t.min), rate: Number(t.rate) })),
    min_price: null, no_discount: false, deduct_returns: true, channel: "all", new_cust: false, from: r.starts_at, to: r.ends_at }));
  const plan: Plan = { code: "LEGACY-0082", name: "กฎค่าคอมเดิม (0082)", brand_id: null, period_type: "custom", starts_at: "", ends_at: "", status: "active", owner_key: null, owner_name: "—", approvers: [], branch_ids: [], include_legacy: false, lines, splits: [] };
  const factLines = active.map((r) => ({ k: lineFactKey(plan.code, r.id), g: "legacy-0082", prio: r.scope === "sku" ? 0 : r.scope === "category" ? 1 : 2, ord: byCreated.indexOf(r), f: r.starts_at, t: r.ends_at, scope: r.scope, brand_id: r.brand_id, category_id: r.category_id, product_ids: r.product_ids, branch_ids: r.branch_ids, deduct_returns: true, legacy: false }));
  return { plan, factLines };
}

/** รายการของแผน → พารามิเตอร์ของ pos_commission_facts (กลุ่ม = แผน → ในแผนเดียวกันเจาะจงสุดชนะ) */
export function factLinesOf(plan: Plan, keyPrefix = "", window?: { from: string; to: string }): Record<string, unknown>[] {
  return plan.lines.map((l, i) => ({
    k: lineFactKey(plan.code, l.key, keyPrefix), g: `${keyPrefix}${plan.code}`, prio: l.scope === "sku" ? 0 : l.scope === "category" ? 1 : 2, ord: i,
    f: window?.from ?? plan.starts_at, t: window?.to ?? plan.ends_at, scope: l.scope, brand_id: l.brand_id ?? plan.brand_id, category_id: l.category_id,
    product_ids: l.product_ids, branch_ids: l.branch_ids.length ? l.branch_ids : plan.branch_ids, min_price: l.min_price, no_discount: l.no_discount,
    deduct_returns: l.deduct_returns, channel: l.channel, new_cust: l.new_cust, legacy: plan.include_legacy,
  }));
}
