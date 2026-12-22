// =====================================================================
// กฎสถานะสต๊อกรายสินค้า (ล้วน ๆ ไม่แตะฐานข้อมูล — ทดสอบด้วย scripts/test-stock-status.ts)
//   พร้อมขาย = คงเหลือ + ระหว่างโอน(otwo) − จองโอน − จองออเดอร์ − พักตรวจ − กันไว้   (สูตรเดียวกับหน้าขาย/รายงานเดิม)
//   ขาย/วัน  = (ขาย − รับคืน) ในช่วง ÷ จำนวนวัน · พอขาย(วัน) = พร้อมขาย ÷ ขาย/วัน
//   ต้องเติมที่สาขา: จองเกินของ → พอขาย < coverDays → ถึงจุดสั่งซื้อ · ต้นทางแนะนำ = สาขาที่เหลือเกินพอขาย targetDays มากสุด
// =====================================================================
export type StockStatus = "check" | "out" | "low" | "move" | "blocked" | "aged" | "over" | "nosale" | "ok" | "idle";
export const STOCK_STATUS_ORDER: StockStatus[] = ["check", "out", "low", "move", "blocked", "aged", "over", "nosale", "ok", "idle"];
export const RULES = { coverDays: 7, targetDays: 30, ageDays: 90, overDays: 120 };

export type BranchIn = { branch_id: string; on_hand: number; otwo: number; reserved: number; reserved_order: number; quarantine: number; held: number; reorder_point: number; max_level: number | null; sold: number; oldest_days: number | null; serials: number | null; ledger: number;
  /** เสริมสำหรับมุมมองรายสาขา (ไม่ใช้ตัดสินสถานะ) · age = จำนวนชิ้นตามช่วงอายุ AGE_EDGES */
  qty_in?: number; qty_out?: number; last_move?: string | null; last_sale?: string | null; counted_at?: string | null; age?: number[] };
export type BranchOut = BranchIn & { available: number; per_day: number; cover: number | null; need: number; need_reason: "oversold" | "cover" | "reorder" | null; from: string | null; from_qty: number; issues: Issue[] };
export type Issue = "negative" | "serial" | "ledger";
export type ProductOut = { status: StockStatus; on_hand: number; available: number; short: number; reserved: number; quarantine: number; held: number; transit: number; sold: number; per_day: number; cover: number | null; oldest_days: number | null; need: number; issues: Issue[]; branches: BranchOut[] };

/** ช่วงอายุของที่เหลือ (วัน): ≤30 · 31–60 · 61–90 · 91–180 · >180 */
export const AGE_EDGES = [30, 60, 90, 180];
export const ageBucket = (days: number) => { const i = AGE_EDGES.findIndex((e) => days <= e); return i < 0 ? AGE_EDGES.length : i; };

const EPS = 0.0005;
export function evaluateProduct(p: { is_active: boolean; is_stocked: boolean }, rows: BranchIn[], days: number, rules = RULES): ProductOut {
  const br: BranchOut[] = rows.map((r) => {
    const available = r.on_hand + r.otwo - r.reserved - r.reserved_order - r.quarantine - r.held;
    const per_day = Math.max(0, r.sold) / Math.max(1, days);
    const issues: Issue[] = [];
    if (r.on_hand < -EPS) issues.push("negative");
    if (r.serials != null && Math.abs(r.serials - r.on_hand) > EPS && r.on_hand >= 0) issues.push("serial");
    if (Math.abs(r.ledger - r.on_hand) > EPS) issues.push("ledger");
    return { ...r, available, per_day, cover: per_day > 0 ? Math.max(0, available) / per_day : null, need: 0, need_reason: null, from: null, from_qty: 0, issues };
  });
  if (p.is_stocked) for (const b of br) {
    if (b.available < -EPS && b.reserved_order > 0) { b.need = Math.ceil(-b.available + b.per_day * rules.targetDays); b.need_reason = "oversold"; }
    else if (b.per_day > 0 && (b.cover ?? 0) < rules.coverDays) { b.need = Math.max(1, Math.ceil(b.per_day * rules.targetDays - Math.max(0, b.available))); b.need_reason = "cover"; }
    else if (p.is_active && b.reorder_point > 0 && b.available <= b.reorder_point) { b.need = Math.max(1, Math.ceil((b.max_level && b.max_level > b.reorder_point ? b.max_level : b.reorder_point * 2) - Math.max(0, b.available))); b.need_reason = "reorder"; }
  }
  // ต้นทาง: เหลือเกินพอขาย targetDays และเกินจุดสั่งซื้อของตัวเอง · จัดให้สาขาที่ด่วนสุดก่อน และไม่แจกของชิ้นเดิมซ้ำหลายสาขา
  const spare = new Map(br.map((b) => [b.branch_id, b.need ? 0 : Math.max(0, Math.floor(b.available - Math.max(b.per_day * rules.targetDays, b.reorder_point)))]));
  const rank = { oversold: 0, cover: 1, reorder: 2 } as const;
  for (const b of br.filter((x) => x.need > 0).sort((x, y) => rank[x.need_reason!] - rank[y.need_reason!] || (x.cover ?? 0) - (y.cover ?? 0))) {
    const [src, qty] = [...spare].filter(([id]) => id !== b.branch_id).sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
    if (src && qty > 0) { b.from = src; b.from_qty = Math.min(b.need, qty); spare.set(src, qty - b.from_qty); }
  }
  return summarize(p, br, days, rules);
}

/** รวมหลายสาขา (หรือสาขาเดียว) เป็นสถานะเดียว — need/from ของแต่ละสาขาคิดมาจากทุกสาขาแล้ว */
export function summarize(p: { is_active: boolean; is_stocked: boolean }, br: BranchOut[], days: number, rules = RULES): ProductOut {
  const sum = (f: (b: BranchOut) => number) => br.reduce((s, b) => s + f(b), 0);
  const on_hand = sum((b) => b.on_hand), available = sum((b) => Math.max(0, b.available)), short = sum((b) => Math.max(0, -b.available)), sold = sum((b) => b.sold);
  const per_day = Math.max(0, sold) / Math.max(1, days), cover = per_day > 0 ? available / per_day : null;
  const ages = br.filter((b) => b.on_hand > 0 && b.oldest_days != null).map((b) => b.oldest_days!);
  const oldest_days = ages.length ? Math.max(...ages) : null;
  const issues = [...new Set(br.flatMap((b) => b.issues))], need = sum((b) => b.need);
  const wanted = p.is_stocked && (p.is_active || sold > 0 || need > 0);
  const status: StockStatus =
    issues.length ? "check"
    : need > 0 && br.every((b) => b.need <= b.from_qty) ? "move"
    : wanted && available <= 0 && !(on_hand > 0 && !need && sold <= 0) ? "out"
    : need > 0 ? "low"
    : on_hand <= 0 ? "idle"
    : !p.is_active ? "blocked"
    : (oldest_days ?? 0) >= rules.ageDays && per_day * 30 < on_hand * 0.25 ? "aged"
    : cover != null && cover > rules.overDays ? "over"
    : sold <= 0 ? "nosale" : "ok";
  return { status, on_hand, available, short, reserved: sum((b) => b.reserved + b.reserved_order), quarantine: sum((b) => b.quarantine), held: sum((b) => b.held), transit: sum((b) => b.otwo), sold, per_day, cover, oldest_days, need, issues,
    branches: [...br].sort((a, b) => Number(b.need > 0) - Number(a.need > 0) || b.on_hand - a.on_hand) };
}

/** มองเฉพาะสาขาเดียว: ตัวเลขและสถานะของสาขานั้น แต่ยังรู้ว่าสาขาไหนมีของเหลือให้โอน (branches ยังครบทุกสาขา) */
export function focusBranch<T extends ProductOut & { is_active: boolean; is_stocked: boolean }>(r: T, branch: string, days: number): T | null {
  const b = r.branches.find((x) => x.branch_id === branch);
  return b ? { ...r, ...summarize(r, [b], days), branches: r.branches } : null;
}

/** เส้นทางโอนที่แนะนำ รวมเป็นคู่สาขา (จาก → ไป) เรียงตามจำนวนสินค้า */
export function transferRoutes(rows: Pick<ProductOut, "branches">[]) {
  const m = new Map<string, { from: string; to: string; products: number; qty: number }>();
  for (const r of rows) for (const b of r.branches) if (b.from && b.from_qty > 0) {
    const k = `${b.from}|${b.branch_id}`, x = m.get(k) ?? { from: b.from, to: b.branch_id, products: 0, qty: 0 };
    x.products++; x.qty += b.from_qty; m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.products - a.products || b.qty - a.qty);
}

/** ของที่มีจะอยู่ได้นานแค่ไหน — ช่วงพอขาย (วัน) ต่อสินค้า */
export type CoverBucket = "none" | "w1" | "m1" | "m2" | "m4" | "more" | "nosale";
export const COVER_ORDER: CoverBucket[] = ["none", "w1", "m1", "m2", "m4", "more", "nosale"];
export const coverBucket = (r: Pick<ProductOut, "available" | "cover">): CoverBucket =>
  r.available <= 0 ? "none" : r.cover == null ? "nosale" : r.cover < 7 ? "w1" : r.cover < 30 ? "m1" : r.cover < 60 ? "m2" : r.cover <= 120 ? "m4" : "more";

/** สัดส่วนสต๊อกเทียบสัดส่วนยอดขายต่อแบรนด์ (%) — ต่างกันมาก = ของกองผิดที่ */
export function brandBalance(rows: { brand: string; on_hand: number; sold: number }[], top = 8) {
  const m = new Map<string, { brand: string; stock: number; sold: number }>();
  for (const r of rows) { const x = m.get(r.brand) ?? { brand: r.brand, stock: 0, sold: 0 }; x.stock += Math.max(0, r.on_hand); x.sold += r.sold; m.set(r.brand, x); }
  const all = [...m.values()].map((x) => ({ ...x, sold: Math.max(0, x.sold) })), S = all.reduce((a, x) => a + x.stock, 0), N = all.reduce((a, x) => a + x.sold, 0);
  const pct = (v: number, t: number) => (t > 0 ? Math.round((v / t) * 1000) / 10 : 0);
  return { totalSold: N, rows: all.filter((x) => x.stock > 0 || x.sold > 0).map((x) => ({ ...x, stockPct: pct(x.stock, S), soldPct: pct(x.sold, N) })).sort((a, b) => Math.max(b.stockPct, b.soldPct) - Math.max(a.stockPct, a.soldPct)).slice(0, top) };
}

/** ยอดคงเหลือสิ้นวันย้อนหลัง: เริ่มจากยอดจริงวันนี้ แล้วถอยทีละวัน */
export type Move = { d: string; b: string; t: string; in: number; out: number };
export function dailyFlow(moves: Move[], onHand: number, dayList: string[], hide: (type: string) => boolean = () => false) {
  const by = new Map(dayList.map((d) => [d, { in: 0, out: 0, net: 0 }]));
  for (const m of moves) { const x = by.get(m.d); if (!x) continue; x.net += m.in - m.out; if (!hide(m.t)) { x.in += m.in; x.out += m.out; } }
  let close = onHand; const out: { day: string; in: number; out: number; closing: number }[] = [];
  for (const d of [...dayList].reverse()) { const x = by.get(d)!; out.push({ day: d, in: x.in, out: -x.out, closing: close }); close -= x.net; }
  return out.reverse();
}
