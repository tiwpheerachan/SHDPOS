// =====================================================================
// กฎสถานะสต๊อกรายสินค้า (ล้วน ๆ ไม่แตะฐานข้อมูล — ทดสอบด้วย scripts/test-stock-status.ts)
//   พร้อมขาย = คงเหลือ + ระหว่างโอน(otwo) − จองโอน − จองออเดอร์ − พักตรวจ − กันไว้   (สูตรเดียวกับหน้าขาย/รายงานเดิม)
//   ขาย/วัน  = (ขาย − รับคืน) ในช่วง ÷ จำนวนวัน · พอขาย(วัน) = พร้อมขาย ÷ ขาย/วัน
//   ต้องเติมที่สาขา: จองเกินของ → พอขาย < coverDays → ถึงจุดสั่งซื้อ · ต้นทางแนะนำ = สาขาที่เหลือเกินพอขาย targetDays มากสุด
// =====================================================================
export type StockStatus = "check" | "out" | "low" | "move" | "blocked" | "aged" | "over" | "nosale" | "ok" | "idle";
export const STOCK_STATUS_ORDER: StockStatus[] = ["check", "out", "low", "move", "blocked", "aged", "over", "nosale", "ok", "idle"];
export const RULES = { coverDays: 7, targetDays: 30, ageDays: 90, overDays: 120 };

export type BranchIn = { branch_id: string; on_hand: number; otwo: number; reserved: number; reserved_order: number; quarantine: number; held: number; reorder_point: number; max_level: number | null; sold: number; oldest_days: number | null; serials: number | null; ledger: number };
export type BranchOut = BranchIn & { available: number; per_day: number; cover: number | null; need: number; need_reason: "oversold" | "cover" | "reorder" | null; from: string | null; from_qty: number; issues: Issue[] };
export type Issue = "negative" | "serial" | "ledger";
export type ProductOut = { status: StockStatus; on_hand: number; available: number; short: number; reserved: number; quarantine: number; held: number; transit: number; sold: number; per_day: number; cover: number | null; oldest_days: number | null; need: number; issues: Issue[]; branches: BranchOut[] };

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
  const sum = (f: (b: BranchOut) => number) => br.reduce((s, b) => s + f(b), 0);
  const on_hand = sum((b) => b.on_hand), available = sum((b) => Math.max(0, b.available)), short = sum((b) => Math.max(0, -b.available)), sold = sum((b) => b.sold);
  const per_day = Math.max(0, sold) / Math.max(1, days), cover = per_day > 0 ? available / per_day : null;
  const ages = br.filter((b) => b.on_hand > 0 && b.oldest_days != null).map((b) => b.oldest_days!);
  const oldest_days = ages.length ? Math.max(...ages) : null;
  const issues = [...new Set(br.flatMap((b) => b.issues))], need = sum((b) => b.need);
  const wanted = p.is_stocked && (p.is_active || sold > 0 || need > 0);
  const status: StockStatus =
    issues.length ? "check"
    : wanted && available <= 0 && !(on_hand > 0 && !need && sold <= 0) ? "out"
    : need > 0 ? (br.some((b) => b.need > 0 && b.from_qty < b.need) ? "low" : "move")
    : on_hand <= 0 ? "idle"
    : !p.is_active ? "blocked"
    : (oldest_days ?? 0) >= rules.ageDays && per_day * 30 < on_hand * 0.25 ? "aged"
    : cover != null && cover > rules.overDays ? "over"
    : sold <= 0 ? "nosale" : "ok";
  return { status, on_hand, available, short, reserved: sum((b) => b.reserved + b.reserved_order), quarantine: sum((b) => b.quarantine), held: sum((b) => b.held), transit: sum((b) => b.otwo), sold, per_day, cover, oldest_days, need, issues,
    branches: br.sort((a, b) => Number(b.need > 0) - Number(a.need > 0) || b.on_hand - a.on_hand) };
}
