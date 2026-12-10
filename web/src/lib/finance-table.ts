// =====================================================================
// ตารางคอลัมน์ละเอียดของหน้าการเงิน — คำนวณจาก "แถวรับชำระ" ชุดเดียวกับภาพรวม (payRows / refundRows ใน finance-calc)
//   → ผลรวมทุกตารางเท่ากับ KPI ของหน้าการเงินเสมอ (พิสูจน์ด้วย scripts/test-finance-tables.ts)
//   • รับเงินรายวัน (วัน × สาขา) · pivot รายสาขา/ช่องทาง/วิธีรับเงิน (+ เทียบช่วงก่อน + เส้นแนวโน้ม) · รายการรับเงินรายการเดียว · ค่าธรรมเนียมบัตร
//   • ค่าธรรมเนียม: บันทึกจริงในบิล POS (fee_amount) ก่อน · ไม่มี → ประมาณจากอัตรา MDR (0080) ที่มีผล ณ วันขาย · ไม่มีอัตรา = ไม่รู้ (ไม่ใช่ 0)
//   ไม่มีชื่อ/เบอร์ลูกค้าในตารางเหล่านี้ · เลข TID มาจากเซิร์ฟเวอร์แบบมาสก์ (เต็มเฉพาะ edc.manage)
// =====================================================================
import type { Order } from "@/lib/types";
import { BUCKETS, NON_CASH, type Bucket, type PayRow, type RefundRow } from "@/lib/finance-calc";
import { isCountedSale, saleAt } from "@/lib/sales-basis";

export type MdrRate = { acquirer: string; service: string; card_type: string; installment_months: number; rate_pct: number; fixed_fee: number; vat_on_fee: boolean; effective_from: string; effective_to: string | null };
export type EdcTerminal = { id: string; acquirer: string; label: string | null; tid: string | null; branch_id: string | null };

/** ชื่อธนาคารที่อ่านได้ (bankOf) → รหัสผู้รับบัตรในทะเบียน EDC */
const ACQ: Record<string, string> = { KBank: "KBANK", SCB: "SCB", Krungsri: "KRUNGSRI", UOB: "UOB", BBL: "BBL", KTB: "KTB", ttb: "TTB" };
/** วิธีชำระ → บริการในตารางอัตรา MDR (เหมือน serviceForMethod ฝั่งเซิร์ฟเวอร์ + QR) */
function serviceOf(method: string, bucket: Bucket): string | null {
  if (method === "debit_card") return "debit";
  if (method === "installment") return "installment";
  if (bucket === "card") return "card";
  if (bucket === "qr") return "thqr";
  return null;
}
/** สูตรเดียวกับ computeFee (lib/server/edc.ts): ยอด × % + ค่าคงที่ (+VAT 7% บนค่าธรรมเนียม) */
export function feeFor(amount: number, r: Pick<MdrRate, "rate_pct" | "fixed_fee" | "vat_on_fee">): number {
  if (!(amount > 0)) return 0;
  const base = (amount * Number(r.rate_pct)) / 100 + Number(r.fixed_fee || 0);
  return Math.round((r.vat_on_fee ? base * 1.07 : base) * 100) / 100;
}

type PayExtra = { card_brand?: string | null; card_last4?: string | null; approval_code?: string | null; installment_months?: number | null; edc_terminal_id?: string | null; tid?: string | null; received_at?: string | null };

export type FeeKind = "recorded" | "estimated" | "unknown" | "none";
export type LedgerRow = PayRow & {
  id: string; time: string | null; staff: string | null; acquirer: string | null; cardType: string | null; tid: string | null; termLabel: string | null;
  fee: number | null; feeKind: FeeKind; status: "cash" | "pending" | "partial_refund" | "unknown"; months: number;
};

/** แถวรับชำระ → แถวรายการรับเงิน (เติมเวลา พนักงาน เครื่อง EDC ค่าธรรมเนียม สถานะ) — ลำดับ/จำนวนแถวเท่าเดิม */
export function ledgerRows(rows: PayRow[], rates: MdrRate[], terminals: Map<string, EdcTerminal>): LedgerRow[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const o = r.o as Order & { payments?: PayExtra[] };
    const n = seen.get(r.o.id) ?? 0; seen.set(r.o.id, n + 1);
    const pay = (o.payments?.find((p) => p.method === r.method && Math.abs(Number(p.amount) - r.amount) < 0.01) ?? {}) as PayExtra;
    const term = pay.edc_terminal_id ? terminals.get(pay.edc_terminal_id) ?? null : null;
    const acquirer = term?.acquirer ?? (r.bank ? ACQ[r.bank] ?? null : null);
    const lark = r.source === "lark";
    const cardType = pay.card_brand ?? (lark && r.bankRaw && /alipay|wechat|union|unipay|cardx|jcb|amex/i.test(r.bankRaw) ? r.bankRaw : null);
    const months = Number(pay.installment_months) || 0;
    // ค่าธรรมเนียม
    let fee: number | null = null, feeKind: FeeKind = "none";
    const svc = serviceOf(r.method, r.bucket);
    // บิล POS ที่บันทึก 0 เพราะตอนขายยังไม่ตั้งอัตรา ≠ ไม่มีค่าธรรมเนียม → ลองประมาณจากอัตราปัจจุบัน
    if (r.fee != null && !lark && r.fee > 0) { fee = r.fee; feeKind = "recorded"; }
    else if (svc) {
      const rate = acquirer ? pickRate(rates, acquirer, svc, months, (pay.card_brand ?? "").toLowerCase(), r.day) : null;
      if (rate) { fee = feeFor(r.amount, rate); feeKind = "estimated"; } else feeKind = "unknown";
    }
    const status: LedgerRow["status"] = r.o.status === "partially_refunded" ? "partial_refund" : r.bucket === "cash" ? "cash" : NON_CASH.includes(r.bucket) ? "pending" : "unknown";
    const staff = r.o.cashier_id ?? r.o.salesperson_id ?? r.o.items?.find((i) => i.salesperson_id)?.salesperson_id ?? null;
    return { ...r, id: `${r.o.id}#${n}`, time: lark ? null : pay.received_at ?? saleAt(r.o), staff, acquirer, cardType, tid: pay.tid ?? null, termLabel: term?.label ?? (lark ? r.terminal : null), fee, feeKind, status, months };
  });
}
function pickRate(rates: MdrRate[], acquirer: string, service: string, months: number, card: string, day: string): MdrRate | null {
  const live = rates.filter((x) => x.acquirer === acquirer && x.service === service && (service !== "installment" || x.installment_months === months) && x.effective_from <= day && (!x.effective_to || x.effective_to >= day));
  return live.find((x) => x.card_type === card) ?? live.find((x) => x.card_type === "all") ?? null;
}

// ── รับเงินรายวัน: วัน × สาขา ──
export type DailyRow = {
  key: string; day: string; branch: string; bills: number; gross: number; discount: number; received: number; refunds: number; net: number; vat: number;
  byBucket: Record<Bucket, number>; fee: number; feeEst: number; feeUnknown: number; netAfterFee: number;
  cashCounted: number | null; cashExpected: number | null; cashVariance: number | null; shifts: number;
};
export type ShiftDay = { branch_id: string; day: string; n: number; expected: number; counted: number; variance: number };
const zero = () => Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;

export function dailyRows(led: LedgerRow[], refunds: RefundRow[], shiftDays: ShiftDay[] = []): DailyRow[] {
  const m = new Map<string, DailyRow & { _b: Set<string> }>();
  const get = (day: string, branch: string) => {
    const key = `${day}|${branch}`;
    let x = m.get(key);
    if (!x) { x = { key, day, branch, bills: 0, gross: 0, discount: 0, received: 0, refunds: 0, net: 0, vat: 0, byBucket: zero(), fee: 0, feeEst: 0, feeUnknown: 0, netAfterFee: 0, cashCounted: null, cashExpected: null, cashVariance: null, shifts: 0, _b: new Set() }; m.set(key, x); }
    return x;
  };
  for (const r of led) {
    const x = get(r.day, r.branch);
    x.received += r.amount; x.byBucket[r.bucket] += r.amount;
    if (r.fee != null) { x.fee += r.fee; if (r.feeKind === "estimated") x.feeEst += r.fee; }
    if (r.feeKind === "unknown") x.feeUnknown += r.amount;
    if (!x._b.has(r.o.id)) { x._b.add(r.o.id); x.bills++; x.discount += Number(r.o.discount_total) || 0; x.vat += Number(r.o.vat_amount) || 0; }
  }
  for (const r of refunds) get(r.day, r.branch).refunds += r.amount;
  for (const s of shiftDays) {
    const key = `${s.day}|${s.branch_id}`;
    const x = m.get(key); if (!x) continue; // กะที่ไม่มียอดในตัวกรองนี้ ไม่สร้างแถวใหม่
    x.cashCounted = (x.cashCounted ?? 0) + s.counted; x.cashExpected = (x.cashExpected ?? 0) + s.expected; x.cashVariance = (x.cashVariance ?? 0) + s.variance; x.shifts += s.n;
  }
  return [...m.values()].map(({ _b, ...x }) => ({ ...x, gross: x.received + x.discount, net: x.received - x.refunds, netAfterFee: x.received - x.refunds - x.fee }))
    .sort((a, b) => b.day.localeCompare(a.day) || b.received - a.received);
}

// ── pivot รายสาขา / ช่องทาง / วิธีรับเงิน ──
export type PivotRow = { key: string; bills: number; received: number; refunds: number; net: number; fee: number; share: number; prev: number; delta: number; deltaPct: number | null; spark: number[]; byBucket: Record<Bucket, number> };
export function pivotRows(led: LedgerRow[], prevRows: PayRow[], refunds: RefundRow[], keyOf: (r: PayRow) => string, days: string[], refundKey?: (r: RefundRow) => string | null): PivotRow[] {
  const m = new Map<string, PivotRow & { _b: Set<string>; _d: Map<string, number> }>();
  const get = (k: string) => { let x = m.get(k); if (!x) { x = { key: k, bills: 0, received: 0, refunds: 0, net: 0, fee: 0, share: 0, prev: 0, delta: 0, deltaPct: null, spark: [], byBucket: zero(), _b: new Set(), _d: new Map() }; m.set(k, x); } return x; };
  let total = 0;
  for (const r of led) {
    const x = get(keyOf(r)); x.received += r.amount; total += r.amount; x.byBucket[r.bucket] += r.amount; if (r.fee != null) x.fee += r.fee;
    if (!x._b.has(r.o.id)) { x._b.add(r.o.id); x.bills++; }
    x._d.set(r.day, (x._d.get(r.day) ?? 0) + r.amount);
  }
  if (refundKey) for (const r of refunds) { const k = refundKey(r); if (k != null) get(k).refunds += r.amount; }
  for (const r of prevRows) { const k = keyOf(r); if (m.has(k)) get(k).prev += r.amount; }
  return [...m.values()].map(({ _b, _d, ...x }) => ({ ...x, net: x.received - x.refunds, share: total ? (x.received / total) * 100 : 0, delta: x.received - x.prev, deltaPct: x.prev > 0 ? ((x.received - x.prev) / x.prev) * 100 : null, spark: days.map((d) => _d.get(d) ?? 0) }))
    .sort((a, b) => b.received - a.received);
}

// ── ค่าธรรมเนียมบัตร: ตามเครื่อง / ธนาคาร / ประเภทบัตร ──
export type FeeRow = { key: string; group: string; acquirer: string | null; bills: number; amount: number; fee: number; recorded: number; estimated: number; unknownAmt: number; rate: number | null };
export function feeRows(led: LedgerRow[], by: "terminal" | "bank" | "card"): FeeRow[] {
  const m = new Map<string, FeeRow & { _b: Set<string> }>();
  for (const r of led) {
    if (r.bucket !== "card" && r.bucket !== "qr") continue;
    const k = by === "terminal" ? r.termLabel ?? r.tid ?? "—" : by === "bank" ? r.acquirer ?? "—" : (r.cardType ?? (r.bucket === "qr" ? "QR" : "—")).toUpperCase();
    let x = m.get(k);
    if (!x) { x = { key: k, group: k, acquirer: r.acquirer, bills: 0, amount: 0, fee: 0, recorded: 0, estimated: 0, unknownAmt: 0, rate: null, _b: new Set() }; m.set(k, x); }
    x.amount += r.amount; if (!x._b.has(r.o.id)) { x._b.add(r.o.id); x.bills++; }
    if (r.feeKind === "recorded") { x.fee += r.fee ?? 0; x.recorded += r.fee ?? 0; }
    else if (r.feeKind === "estimated") { x.fee += r.fee ?? 0; x.estimated += r.fee ?? 0; }
    else if (r.feeKind === "unknown") x.unknownAmt += r.amount;
  }
  return [...m.values()].map(({ _b, ...x }) => ({ ...x, rate: x.amount - x.unknownAmt > 0 ? (x.fee / (x.amount - x.unknownAmt)) * 100 : null })).sort((a, b) => (a.key === "—" ? 1 : b.key === "—" ? -1 : b.amount - a.amount));
}

/** วันทั้งหมดในช่วง (เวลาไทย) — แกนเส้นแนวโน้ม */
export function daysBetween(from: Date, to: Date): string[] {
  const out: string[] = [];
  const d0 = new Date(+from + 7 * 3600_000); d0.setUTCHours(0, 0, 0, 0);
  const end = +to + 7 * 3600_000;
  for (let t = +d0; t <= end && out.length < 1300; t += 86400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** ยอดรวมตามนิยามหน้ายอดขาย (บิลที่นับเป็นยอดขาย × grand_total) — ใช้เทียบในสคริปต์กระทบยอด */
export const salesTotal = (orders: Order[]) => orders.filter(isCountedSale).reduce((s, o) => s + o.grand_total, 0);
