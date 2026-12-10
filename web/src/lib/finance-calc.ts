// =====================================================================
// ตัวคำนวณหน้าการเงิน — จากบิลชุดเดียวกับหน้ายอดขาย (POS + Lark, กรองสิทธิ์รายแบรนด์แล้วที่เซิร์ฟเวอร์)
//   ซื่อสัตย์ต่อข้อมูล: "รับชำระ" = ยอดที่ลูกค้าจ่ายตามบิล ไม่ใช่เงินเข้าบัญชีจริง (ยังไม่เชื่อม statement ธนาคาร)
//   ไม่ระบุ ≠ 0 · ค่าธรรมเนียมบัตรแสดงเฉพาะที่ระบบบันทึกจริง (POS) · VAT ของ Lark = ประมาณการจากราคารวม VAT 7%
// =====================================================================
import type { Order } from "@/lib/types";
import { isCountedSale, saleAt, bkkDay } from "@/lib/sales-basis";

export type Bucket = "card" | "qr" | "transfer" | "online" | "cash" | "other" | "unknown";
export const BUCKETS: Bucket[] = ["card", "qr", "transfer", "online", "cash", "other", "unknown"];
export const BUCKET_COLOR: Record<Bucket, string> = {
  card: "#7950D8", qr: "#2BB8A6", transfer: "#3B82F6", online: "#F59E0B", cash: "#10B981", other: "#94A3B8", unknown: "#CBD5E1",
};
/** เงินที่ผ่านระบบธนาคาร/แพลตฟอร์ม (ต้องรอเงินเข้า/กระทบยอด) */
export const NON_CASH: Bucket[] = ["card", "qr", "transfer", "online"];

export function bucketOf(method: string | null | undefined): Bucket {
  const m = (method ?? "").toLowerCase();
  if (!m || m === "unspecified" || m === "hidden") return "unknown";
  if (m === "cash") return "cash";
  if (m === "credit_card" || m === "debit_card" || m === "edc" || m === "installment") return "card";
  if (m === "qr_promptpay") return "qr";
  if (m === "bank_transfer") return "transfer";
  if (m.startsWith("online")) return "online";
  return "other";
}

/** ชื่อธนาคารที่พนักงานพิมพ์เอง (kbank / KBANK / กสิกร / THQRKBANK / SHD-KBAN) → ชื่อเดียว · อ่านไม่ออก = null */
const BANKS: [RegExp, string][] = [
  [/kbank|kban|กสิกร|kasikorn/i, "KBank"], [/scb|ไทยพาณิชย์|siam commercial/i, "SCB"], [/ktb|กรุงไทย|krungthai/i, "KTB"],
  [/krungsri|กรุงศรี|\bbay\b/i, "Krungsri"], [/uob|ยูโอบี/i, "UOB"], [/bbl|กรุงเทพ|bangkok bank/i, "BBL"], [/ttb|tmb|ทีเอ็มบี|ทหารไทย/i, "ttb"],
  [/gsb|ออมสิน/i, "GSB"], [/kkp|เกียรตินาคิน/i, "KKP"], [/cimb/i, "CIMB"], [/citi/i, "Citi"], [/ktc/i, "KTC"], [/aeon|อิออน/i, "AEON"],
];
export function bankOf(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  for (const [re, name] of BANKS) if (re.test(s)) return name;
  return null;
}
/** เจ้าของเครื่อง EDC จากชื่อในระบบเดิม: SHD-KBAN → SHD · RB-SCB → RB · Rabbit-KRUNGSRI → Rabbit */
export function terminalOwner(raw: string | null | undefined): string | null {
  const m = /^\s*([A-Za-z]+)-/.exec(raw ?? "");
  return m ? m[1].toUpperCase() === "RABBIT" ? "Rabbit" : m[1].toUpperCase() : null;
}

export type PayRow = {
  o: Order; day: string; branch: string; source: "pos" | "lark"; channel: string; method: string; bucket: Bucket;
  amount: number; bank: string | null; bankRaw: string | null; terminal: string | null; ref: string | null; fee: number | null;
};

/** แตกการชำระของบิลที่นับเป็นยอดขาย → แถวละ 1 การชำระ (บิล Lark ที่ไม่มีวิธีชำระ = แถว "ไม่ระบุ" ตามยอดบิล) */
export function payRows(orders: Order[]): PayRow[] {
  const out: PayRow[] = [];
  for (const o of orders) {
    if (!isCountedSale(o)) continue;
    const src = o.source === "lark" ? "lark" : "pos";
    const day = bkkDay(saleAt(o));
    const ob = o as Order & { payment_bank?: string | null };
    const pays = o.payments?.length ? o.payments : [{ method: "unspecified", amount: o.grand_total }];
    let sum = 0;
    for (const p of pays) {
      const pp = p as typeof p & { acquirer_bank?: string | null; reference_no?: string | null; fee_amount?: number | null };
      const amt = Number(p.amount) || 0; sum += amt;
      // เครดิตจากการคืน (เปลี่ยนสินค้า 0156) ไม่ใช่เงินเข้าจริง → ไม่นับในยอดรับเงิน (แสดงแยกด้วย exchangeCreditOf) · ยังนับใน sum กันเกิดแถว "ไม่ระบุ"
      if (p.method === "exchange_credit") continue;
      const bucket = bucketOf(p.method);
      // Lark: payment_bank = ธนาคารที่รับเงิน (QR/โอน/บัตร) · acquirer_bank = ชื่อเครื่อง EDC · POS: acquirer_bank = ธนาคารผู้รับบัตร
      const bankRaw = src === "lark" ? ob.payment_bank || pp.acquirer_bank || null : pp.acquirer_bank || null;
      out.push({ o, day, branch: o.branch_id, source: src, channel: o.channel || "", method: p.method, bucket, amount: amt,
        bank: bankOf(bankRaw) ?? (src === "lark" ? bankOf(pp.acquirer_bank) : null), bankRaw,
        terminal: src === "lark" ? pp.acquirer_bank || null : null, ref: pp.reference_no || null, fee: pp.fee_amount ?? null });
    }
    // ยอดบิลที่ไม่ได้ผูกกับการชำระ (Lark บางบรรทัดไม่มีวิธีชำระ) → ไม่ระบุ
    const gap = Math.round((o.grand_total - sum) * 100) / 100;
    if (gap > 0.5) out.push({ o, day, branch: o.branch_id, source: src, channel: o.channel || "", method: "unspecified", bucket: "unknown", amount: gap, bank: null, bankRaw: null, terminal: null, ref: null, fee: null });
  }
  return out;
}

/** เครดิตจากการคืนที่ใช้จ่ายบิลเปลี่ยนสินค้า (ไม่ใช่เงินเข้า) — แสดงแยกเป็น "ไม่ใช่เงินสด/ไม่ใช่เงินเข้า" */
export function exchangeCreditOf(orders: Order[]): number {
  let n = 0;
  for (const o of orders) if (isCountedSale(o)) for (const p of o.payments ?? []) if (p.method === "exchange_credit") n += Number(p.amount) || 0;
  return n;
}

/** คืนเงิน/ยกเลิก: บิลคืนของ Lark (status voided, ยอดติดลบ) + เอกสารคืน/ยกเลิก/ลดหนี้ของ POS */
export type RefundRow = { branch: string; day: string; kind: "lark_return" | "return" | "void" | "credit_note"; amount: number; o?: Order };
export function refundRows(orders: Order[], adjustments: { branch_id: string; kind: string; amount: number; at: string }[]): RefundRow[] {
  const out: RefundRow[] = [];
  for (const o of orders) if (o.source === "lark" && o.status === "voided" && o.grand_total < 0) out.push({ branch: o.branch_id, day: bkkDay(saleAt(o)), kind: "lark_return", amount: -o.grand_total, o });
  for (const a of adjustments) out.push({ branch: a.branch_id, day: bkkDay(a.at), kind: a.kind === "void" ? "void" : a.kind === "credit_note" ? "credit_note" : "return", amount: Math.abs(Number(a.amount) || 0) });
  return out;
}

export type FinKpi = {
  received: number; bills: number; avgBill: number; refunds: number; net: number; cash: number; nonCash: number;
  unknown: number; discount: number; vat: number; vatEstimated: boolean; fee: number; feeKnown: number; byBucket: Record<Bucket, number>;
};
export function finKpi(rows: PayRow[], refunds: RefundRow[], orders: Order[]): FinKpi {
  const byBucket = Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;
  let fee = 0, feeKnown = 0;
  for (const r of rows) { byBucket[r.bucket] += r.amount; if (r.fee != null) { fee += r.fee; feeKnown += r.amount; } }
  const received = rows.reduce((s, r) => s + r.amount, 0);
  const counted = orders.filter(isCountedSale);
  const bills = counted.length;
  const ref = refunds.reduce((s, r) => s + r.amount, 0);
  const vatEstimated = counted.some((o) => o.source === "lark");
  return {
    received, bills, avgBill: bills ? received / bills : 0, refunds: ref, net: received - ref,
    cash: byBucket.cash, nonCash: NON_CASH.reduce((s, b) => s + byBucket[b], 0), unknown: byBucket.unknown + byBucket.other,
    discount: counted.reduce((s, o) => s + (Number(o.discount_total) || 0), 0),
    vat: counted.reduce((s, o) => s + (Number(o.vat_amount) || 0), 0), vatEstimated, fee, feeKnown, byBucket,
  };
}

export const groupSum = <T,>(rows: T[], key: (r: T) => string, val: (r: T) => number) => {
  const m = new Map<string, number>();
  for (const r of rows) { const k = key(r); m.set(k, (m.get(k) ?? 0) + val(r)); }
  return m;
};

/** ตารางรายสาขา: แยกวิธีรับเงิน + คืนเงิน + สุทธิ */
export type BranchFin = { id: string; bills: number; received: number; refunds: number; net: number; byBucket: Record<Bucket, number>; prev: number };
export function branchFin(rows: PayRow[], refunds: RefundRow[], prevRows: PayRow[]): BranchFin[] {
  const m = new Map<string, BranchFin>();
  const get = (id: string) => { let x = m.get(id); if (!x) { x = { id, bills: 0, received: 0, refunds: 0, net: 0, byBucket: Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>, prev: 0 }; m.set(id, x); } return x; };
  const seen = new Set<string>();
  for (const r of rows) { const x = get(r.branch); x.received += r.amount; x.byBucket[r.bucket] += r.amount; if (!seen.has(r.o.id)) { seen.add(r.o.id); x.bills++; } }
  for (const r of refunds) get(r.branch).refunds += r.amount;
  for (const r of prevRows) if (m.has(r.branch)) get(r.branch).prev += r.amount;
  for (const x of m.values()) x.net = x.received - x.refunds;
  return [...m.values()].sort((a, b) => b.received - a.received);
}

/** สิ่งที่ต้องตรวจสอบ (คุณภาพข้อมูลการเงิน) */
export type Issue = { key: string; n: number; amount: number; rows: PayRow[] };
export function finIssues(rows: PayRow[]): Issue[] {
  const mk = (key: string, f: (r: PayRow) => boolean): Issue => { const rs = rows.filter(f); return { key, n: new Set(rs.map((r) => r.o.id)).size, amount: rs.reduce((s, r) => s + r.amount, 0), rows: rs }; };
  return [
    mk("no_method", (r) => r.bucket === "unknown"),
    mk("no_bank", (r) => (r.bucket === "card" || r.bucket === "qr" || r.bucket === "transfer") && !r.bank),
    mk("pos_no_ref", (r) => r.source === "pos" && (r.bucket === "card" || r.bucket === "transfer") && !r.ref),
    mk("unmapped_place", (r) => r.branch.startsWith("lark:")),
  ].filter((i) => i.n > 0);
}
