"use client";
// =====================================================================
// รายการบิลหน้าร้าน (/pos/orders) — ตัวช่วยแบบ "ฉลาด"
//   · ช่วงวันที่ + ช่วงก่อนหน้า (เทียบยอด)
//   · ค้นหาช่องเดียว: เลขบิล / SN / SKU / ชื่อสินค้า / ลูกค้า / เบอร์ / ยอดเงิน / เลขอ้างอิงชำระ / พนักงาน
//   · กลุ่มวิธีชำระ + ตรวจหาบิลที่ "มีปัญหา" (ยังไม่ขึ้นระบบกลาง / JST ไม่รับ / รอแก้ SN)
//   · ตารางบิลแบบ Excel อยู่ที่ orders-table.tsx
// =====================================================================
import React from "react";
import clsx from "clsx";
import type { Order } from "@/lib/types";
import type { OwSaleStatus } from "@/components/pos/ow-sale-badge";

export type Lx = (th: string, en: string, zh: string) => string;
export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "custom";

const DAY = 86_400_000;
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const toDateInput = (d: Date) => dayKey(d.toISOString());

/** ขอบเขตช่วงวันที่ + ช่วงก่อนหน้าที่ยาวเท่ากัน (ไว้เทียบยอด) */
export function rangeBounds(key: RangeKey, customFrom: string, customTo: string, now = new Date()) {
  const sod = startOfDay(now);
  const span = (days: number) => {
    const from = new Date(sod.getTime() - (days - 1) * DAY);
    return { from, to: now, prevFrom: new Date(from.getTime() - days * DAY), prevTo: new Date(now.getTime() - days * DAY) };
  };
  switch (key) {
    case "today": return span(1); // เทียบเมื่อวาน ณ เวลาเดียวกัน
    case "yesterday": {
      const from = new Date(sod.getTime() - DAY), to = new Date(sod.getTime() - 1);
      return { from, to, prevFrom: new Date(from.getTime() - DAY), prevTo: new Date(to.getTime() - DAY) };
    }
    case "7d": return span(7);
    case "30d": return span(30);
    default: {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : sod;
      const t = customTo ? new Date(`${customTo}T23:59:59.999`) : now;
      return { from: f, to: t, prevFrom: null as Date | null, prevTo: null as Date | null };
    }
  }
}

// ── สถานะบิล ─────────────────────────────────────────────────────────
export const isVoidish = (o: Order) => o.status === "voided" || o.status === "refunded" || o.status === "partially_refunded";
/** ยอดที่ยังนับเป็นยอดขาย (ไม่รวมบิลยกเลิก/คืนครบ) */
export const countsAsSale = (o: Order) => o.status !== "voided" && o.status !== "refunded" && o.status !== "draft";

// ── วิธีชำระ (จัดกลุ่มให้อ่านง่ายหน้าร้าน) ───────────────────────────────
export type PayGroup = "cash" | "transfer" | "qr" | "card" | "installment" | "credit" | "other";
export const PAY_GROUPS: PayGroup[] = ["cash", "transfer", "qr", "card", "installment", "credit", "other"];
export function payGroup(m: string): PayGroup {
  if (m === "cash") return "cash";
  if (m === "bank_transfer") return "transfer";
  if (m === "qr_promptpay") return "qr";
  if (m === "credit_card" || m === "debit_card" || m === "edc") return "card";
  if (m === "installment") return "installment";
  if (m === "gift_card" || m === "store_credit") return "credit";
  return "other";
}
export const PAY_META: Record<PayGroup, { th: string; en: string; zh: string; bar: string; chip: string }> = {
  cash: { th: "เงินสด", en: "Cash", zh: "现金", bar: "bg-ok", chip: "bg-ok/10 text-ok" },
  transfer: { th: "โอน", en: "Transfer", zh: "转账", bar: "bg-info", chip: "bg-info/10 text-info" },
  qr: { th: "QR", en: "QR", zh: "QR", bar: "bg-brand", chip: "bg-brand/10 text-brand" },
  card: { th: "บัตร", en: "Card", zh: "刷卡", bar: "bg-warn", chip: "bg-warn/10 text-warn" },
  installment: { th: "ผ่อน", en: "Installment", zh: "分期", bar: "bg-coral", chip: "bg-coral/20 text-ink" },
  credit: { th: "เครดิต/บัตรของขวัญ", en: "Credit/gift", zh: "积分/礼品卡", bar: "bg-lavender", chip: "bg-lavender/30 text-ink" },
  other: { th: "อื่น ๆ", en: "Other", zh: "其他", bar: "bg-muted", chip: "bg-surface2 text-muted" },
};
export const payLabel = (g: PayGroup, L: Lx) => L(PAY_META[g].th, PAY_META[g].en, PAY_META[g].zh);
export const orderPayGroups = (o: Order) => [...new Set(o.payments.map((p) => payGroup(p.method)))];
/** ยอดรับจริงตามกลุ่มวิธีชำระ (เงินสดหักเงินทอน) */
export function payAmounts(o: Order): Partial<Record<PayGroup, number>> {
  const out: Partial<Record<PayGroup, number>> = {};
  let change = o.change_amount || 0;
  for (const p of o.payments) {
    const g = payGroup(p.method);
    let a = p.amount || 0;
    if (g === "cash" && change > 0) { const c = Math.min(change, a); a -= c; change -= c; }
    out[g] = (out[g] ?? 0) + a;
  }
  return out;
}

// ── บิลที่ต้องตรวจ ───────────────────────────────────────────────────
export type IssueKind = "sync_failed" | "unsynced" | "jst_failed" | "send_failed" | "sn_pending" | "held";
export const ISSUE_META: Record<IssueKind, { th: string; en: string; zh: string; tone: "danger" | "warn" | "info" }> = {
  sync_failed: { th: "ส่งขึ้นระบบกลางไม่ผ่าน", en: "Upload failed", zh: "上传失败", tone: "danger" },
  unsynced: { th: "ยังไม่ขึ้นระบบกลาง", en: "Not uploaded yet", zh: "尚未上传", tone: "warn" },
  jst_failed: { th: "JST ไม่รับ", en: "JST rejected", zh: "JST 拒收", tone: "danger" },
  send_failed: { th: "ส่งคลังกลางไม่ผ่าน", en: "Central send failed", zh: "中央仓发送失败", tone: "danger" },
  sn_pending: { th: "รอแก้ SN", en: "SN fix needed", zh: "待修正序列号", tone: "warn" },
  held: { th: "พักไว้ไม่ส่ง JST", en: "Held from JST", zh: "暂缓发送 JST", tone: "warn" },
};
export type OutboxState = "pending" | "failed";
/** outbox = null เมื่ออ่านคิวในเครื่องไม่ได้ (โหมดเดโม) → ใช้ is_offline_origin แบบเดิม */
export function orderIssue(o: Order, ow: OwSaleStatus | null | undefined, outbox: Record<string, OutboxState> | null): IssueKind | null {
  if (o.status === "voided") return null;
  const ob = o.client_uuid && outbox ? outbox[o.client_uuid] : undefined;
  if (ob === "failed") return "sync_failed";
  if (ob === "pending") return "unsynced";
  if (!outbox && o.is_offline_origin) return "unsynced";
  if (ow) {
    if (ow.ow_status === "failed") return "jst_failed";
    if (ow.ow_status === "sn_pending") return "sn_pending";
    if (ow.state === "blocked" && (ow.reason ?? "").startsWith("พักไว้ไม่ส่ง:")) return "held";
    if (["blocked", "dead"].includes(ow.state)) return "send_failed";
  }
  return null;
}

// ── ค้นหาอัจฉริยะ ─────────────────────────────────────────────────────
export type MatchKind = "bill" | "sn" | "sku" | "product" | "customer" | "phone" | "amount" | "ref" | "staff";
export const MATCH_META: Record<MatchKind, { th: string; en: string; zh: string }> = {
  bill: { th: "เลขบิล", en: "Bill no.", zh: "单号" },
  sn: { th: "SN", en: "SN", zh: "序列号" },
  sku: { th: "SKU", en: "SKU", zh: "SKU" },
  product: { th: "ชื่อสินค้า", en: "Product", zh: "商品" },
  customer: { th: "ลูกค้า", en: "Customer", zh: "客户" },
  phone: { th: "เบอร์โทร", en: "Phone", zh: "电话" },
  amount: { th: "ยอดเงิน", en: "Amount", zh: "金额" },
  ref: { th: "เลขอ้างอิงชำระ", en: "Payment ref", zh: "付款参考号" },
  staff: { th: "พนักงาน", en: "Staff", zh: "员工" },
};
export type ParsedQuery = { raw: string; tokens: string[]; digits: string; amount: number | null };
export function parseQuery(q: string): ParsedQuery | null {
  const raw = q.trim().toLowerCase();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  const num = raw.replace(/[฿,\s]/g, "");
  const amount = /^[1-9]\d*(\.\d{1,2})?$/.test(num) ? Number(num) : null;
  return { raw, tokens: raw.split(/\s+/).filter(Boolean), digits, amount };
}
export function matchOrder(o: Order, q: ParsedQuery, staffName?: string): { kind: MatchKind; detail?: string } | null {
  const has = (s?: string | null) => !!s && s.toLowerCase().includes(q.raw);
  if (has(o.order_no) || has(o.server_order_no)) return { kind: "bill" };
  if (q.raw.length >= 3) for (const it of o.items) { const sn = it.serials?.find((s) => has(s)); if (sn) return { kind: "sn", detail: sn }; }
  for (const it of o.items) if (has(it.sku)) return { kind: "sku", detail: it.sku };
  for (const it of o.items) { const n = it.name.toLowerCase(); if (q.tokens.every((tk) => n.includes(tk))) return { kind: "product", detail: it.name }; }
  if (o.customer_name && q.tokens.every((tk) => o.customer_name!.toLowerCase().includes(tk))) return { kind: "customer" };
  if (q.digits.length >= 3 && q.digits.length === q.raw.replace(/[\s-]/g, "").length && (o.customer_phone ?? "").replace(/\D/g, "").includes(q.digits)) return { kind: "phone", detail: o.customer_phone ?? undefined };
  if (q.amount != null && Math.abs(o.grand_total - q.amount) < 1) return { kind: "amount" };
  for (const p of o.payments) { const r = [p.reference_no, p.approval_code, p.card_last4].find((x) => has(x)); if (r) return { kind: "ref", detail: r }; }
  if (has(staffName)) return { kind: "staff", detail: staffName };
  return null;
}

// ── ป้ายเล็ก ─────────────────────────────────────────────────────────
const TONE: Record<string, string> = {
  ok: "bg-ok/10 text-ok border-ok/25", warn: "bg-warn/10 text-warn border-warn/25",
  danger: "bg-danger/10 text-danger border-danger/25", info: "bg-info/10 text-info border-info/25",
  neutral: "bg-surface2 text-muted border-line", brand: "bg-brand/10 text-brand border-brand/25",
};
export function Pill({ tone = "neutral", children, title, className }: { tone?: keyof typeof TONE | string; children: React.ReactNode; title?: string; className?: string }) {
  return <span title={title} className={clsx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", TONE[tone] ?? TONE.neutral, className)}>{children}</span>;
}

export function StatusPill({ o, issue, L }: { o: Order; issue: IssueKind | null; L: Lx }) {
  if (o.status === "voided") return <Pill tone="danger">{L("ยกเลิกแล้ว", "Voided", "已作废")}</Pill>;
  if (o.status === "refunded") return <Pill tone="danger">{L("คืนครบ", "Refunded", "已全额退款")}</Pill>;
  if (o.status === "partially_refunded") return <Pill tone="warn">{L("คืนบางส่วน", "Part refunded", "部分退款")}</Pill>;
  if (issue) { const m = ISSUE_META[issue]; return <Pill tone={m.tone}>{L(m.th, m.en, m.zh)}</Pill>; }
  return <Pill tone="ok">{L("สำเร็จ", "Completed", "已完成")}</Pill>;
}
