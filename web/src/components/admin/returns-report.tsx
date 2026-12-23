"use client";
// =====================================================================
// หลังบ้าน › ยอดขาย › คืน / เปลี่ยนสินค้า (0156)
//   ภาพรวม (KPI เทียบช่วงก่อน + กราฟกดกรองได้) · รายการ (ตารางคอลัมน์มาตรฐาน) · จาก→เป็น (เปลี่ยนจากตัวไหนไปตัวไหน) · รออนุมัติ (กดอนุมัติ/ปฏิเสธ + หมายเหตุ)
//   ตัวกรองแถวเดียว: ช่วงวันที่ · แบรนด์ · สาขา · ประเภท · เหตุผล · วิธีคืนเงิน · สถานะ · พนักงาน · ค้น SKU/SN/RT/บิล
//   มุมมอง/แชร์ (PageViews report="returns") · Excel/เปิดในชีต (ExportShareBar) · เจาะ: แถว → รายละเอียด + ที่มาของบิล + ไทม์ไลน์ SN + ศูนย์เอกสาร
// =====================================================================
import { ShareRequestButton } from "@/components/chat/share-request";
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { RotateCcw, RefreshCcw, Wallet, Percent, Wrench, Hourglass, RefreshCw, Search, Check, X, ScanLine, FileText, Store, Tag, User, ListFilter, CalendarRange, ArrowRight, Image as ImageIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { useAdminScope } from "@/components/admin/filters";
import { PageViews } from "@/components/admin/page-views";
import { DropdownFilter, type DdOpt } from "@/components/admin/dropdown-filter";
import { XTable, type XCol } from "@/components/admin/xtable";
import { ExportShareBar } from "@/components/admin/export-share";
import type { ExcelCol } from "@/lib/export";
import { personRefOf } from "@/lib/sheets/table-types";
import { Badge, Button, Card, Drawer, DetailRow, EmptyState, Input, KpiTile, Segmented } from "@/components/ui";
import { OrderTraceButton } from "@/components/order-trace";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { paymentLabel } from "@/lib/finance";
import type { CtxItem } from "@/components/admin/xgrid";
import { SnChips } from "@/components/sn-chips";
import { ReturnPolicyPanel } from "@/components/admin/return-policy";

type Item = { order_item_id: string; product_id: string | null; sku: string; name: string; qty: number; line_total: number; condition: string; serials: string[]; brand_id: string | null };
type ExL = { seq: number; from_sku: string | null; from_name: string | null; from_serial: string | null; from_amount: number; to_sku: string | null; to_name: string | null; to_serial: string | null; sold_serial: string | null; qty: number; to_amount: number; sold_amount: number | null; price_diff: number; to_order_item_id: string | null };
type R = {
  id: string; return_no: string; kind: "return" | "void"; type: "refund" | "exchange" | "claim"; status: string; created_at: string; approved_at: string | null; branch_id: string; brand_id: string | null;
  reason_code: string | null; reason_note: string | null; refund_method: string | null; refund_amount: number; requested_by: string | null; approved_by: string | null; decided_note: string | null;
  jst_state: string; ow_linked: boolean; points_reversed: number; exchange_state: string; exchange_planned_total: number; exchange_credit: number; exchange_collect: number; exchange_refund: number;
  purchase_days: number | null; over_window: boolean; over_window_limit: number | null; over_window_reason: string | null; needs_approval: boolean;
  paperwork_state: "none" | "pending" | "done"; oa_no: string | null; ext_cn_no: string | null; paperwork_at: string | null; paperwork_by: string | null;
  order: { id: string; order_no: string; client_uuid: string; created_at: string; sale_at?: string; grand_total: number; customer_name: string | null } | null;
  new_order: { id: string; order_no: string; client_uuid: string; grand_total: number } | null; cn_no: string | null; photos: number; items: Item[]; exchange: ExL[];
};
type Sold = { branch_id: string; brand_id: string | null; sku: string; product_id: string | null; units: number; bills: number };
type Data = { from: string; to: string; rows: R[]; sold: Sold[]; bills: number; prev: { count: number; refund: number; units: number; sold_units: number; exchanges: number }; names: Record<string, string>; can_approve: boolean; can_paperwork: boolean; can_policy: boolean; fetched_at: string; took_ms: number };
type S = { range: "7" | "30" | "90" | "custom"; from: string; to: string; brands: string[]; branches: string[]; types: string[]; reasons: string[]; methods: string[]; statuses: string[]; staff: string[]; overs: string[]; papers: string[]; q: string; tab: "overview" | "list" | "exchange" | "inbox" | "paper" | "policy" };
const DEF: S = { range: "30", from: "", to: "", brands: [], branches: [], types: [], reasons: [], methods: [], statuses: [], staff: [], overs: [], papers: [], q: "", tab: "overview" };
const REASONS: Record<string, [string, string, string]> = {
  defective: ["สินค้าชำรุด/เสีย", "Defective", "损坏"], wrong_item: ["ได้ผิดรุ่น/ผิดสี", "Wrong item", "错货"], customer_change: ["ลูกค้าเปลี่ยนใจ", "Changed mind", "改主意"],
  warranty: ["เคลมประกัน", "Warranty", "保修"], price_error: ["คิดราคาผิด", "Price error", "价格错误"], missing_parts: ["อุปกรณ์ไม่ครบ", "Missing parts", "缺件"], void: ["ยกเลิกบิล", "Void", "作废"],
};
const day = (d: Date) => d.toISOString().slice(0, 10);

export function ReturnsReport() {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const { branches, brands } = useAdminScope();
  const [s, setS] = useState<S>(DEF);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<R | null>(null);
  const [photos, setPhotos] = useState<{ id: string; url: string | null }[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const set = (p: Partial<S>) => setS((x) => ({ ...x, ...p }));
  const dl = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-US";
  const fmt = (iso: string) => new Date(iso).toLocaleString(dl, { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });

  const span = useMemo(() => {
    if (s.range === "custom" && s.from && s.to) return { from: new Date(`${s.from}T00:00:00+07:00`), to: new Date(new Date(`${s.to}T00:00:00+07:00`).getTime() + 86400_000) };
    const to = new Date(); return { from: new Date(to.getTime() - Number(s.range === "custom" ? 30 : s.range) * 86400_000), to };
  }, [s.range, s.from, s.to]);
  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const r = await fetch(`/api/admin/returns?from=${encodeURIComponent(span.from.toISOString())}&to=${encodeURIComponent(span.to.toISOString())}`, { cache: "no-store" });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setData(j);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [span]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    setPhotos(null);
    if (!detail || !detail.photos) return;
    void fetch(`/api/pos/returns/photos?return_id=${detail.id}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setPhotos(j.photos ?? [])).catch(() => setPhotos([]));
  }, [detail]);

  // ---- ป้าย ----
  const brName = (id: string) => { const b = branches.find((x) => x.id === id); return b ? `${b.code} · ${locale === "th" ? b.name_th ?? b.name : b.name}` : "—"; };
  const bdName = (id: string | null) => (id ? brands.find((x) => x.id === id)?.name ?? "—" : "—");
  const who = (id: string | null) => (id ? data?.names[id] ?? "—" : "—");
  const typeKey = (r: R) => (r.kind === "void" ? "void" : r.type);
  const typeLabel = (k: string) => k === "void" ? L("ยกเลิกบิล", "Void", "作废") : k === "exchange" ? L("เปลี่ยนสินค้า", "Exchange", "换货") : k === "claim" ? L("เคลม", "Claim", "保修") : L("คืนเงิน", "Refund", "退款");
  const reasonLabel = (c: string | null) => (c ? (REASONS[c] ? L(...REASONS[c]) : c) : "—");
  const statusKey = (r: R) => r.status === "pending_approval" ? "pending" : r.status === "rejected" ? "rejected" : r.exchange_state === "awaiting_sale" ? "awaiting_sale" : "approved";
  const statusLabel = (k: string) => ({ pending: L("รออนุมัติ", "Pending", "待审批"), rejected: L("ปฏิเสธ", "Rejected", "已拒绝"), awaiting_sale: L("อนุมัติ · รอขายของใหม่", "Approved · awaiting sale", "已批准·待售"), approved: L("อนุมัติแล้ว", "Approved", "已批准") } as Record<string, string>)[k] ?? k;
  const statusTone = (k: string) => (k === "pending" ? "warn" : k === "rejected" ? "danger" : k === "awaiting_sale" ? "info" : "ok") as "warn" | "danger" | "info" | "ok";
  const condLabel = (c: string) => (c === "sellable" ? L("ขายต่อได้", "Resellable", "可再售") : c === "opened_box" ? L("ไม่ครบกล่อง", "Incomplete box", "包装不全") : L("ชำรุด", "Defective", "损坏"));
  /** เงินที่คืนลูกค้าจริง (ไม่นับเครดิตที่ใช้ซื้อของใหม่) */
  const moneyBack = (r: R) => (r.status !== "completed" ? 0 : r.type === "exchange" && r.kind === "return" ? Number(r.exchange_refund) : r.type === "claim" ? 0 : Number(r.refund_amount));
  const methodKey = (r: R) => (r.type === "exchange" && r.kind === "return" ? (Number(r.exchange_refund) > 0 ? r.refund_method ?? "—" : "exchange_credit") : r.refund_method ?? "—");
  const fromText = (r: R) => r.items.map((i) => `${i.sku}×${Number(i.qty)}${i.serials.length ? ` (${i.serials.join(", ")})` : ""} · ${condLabel(i.condition)}`).join(" | ");
  const toText = (r: R) => r.exchange.filter((l) => l.to_sku).map((l) => `${l.to_sku}×${Number(l.qty)}${(l.sold_serial ?? l.to_serial) ? ` (${l.sold_serial ?? l.to_serial})` : ""}`).join(" | ");
  const overKey = (r: R) => (r.over_window ? "over" : "in");
  const paperLabel = (k: string) => ({ pending: L("รอเอกสาร OA/CN", "Awaiting OA/CN", "待OA/CN"), done: L("ออกเอกสารแล้ว", "Docs issued", "已出单据"), none: L("ไม่ต้องทำเอกสาร", "Not needed", "无需") } as Record<string, string>)[k] ?? k;
  const boughtAt = (r: R) => r.order?.sale_at ?? r.order?.created_at ?? null;
  const snFrom = (r: R) => r.items.flatMap((i) => i.serials ?? []);
  const snTo = (r: R) => r.exchange.map((l) => l.sold_serial ?? l.to_serial).filter((x): x is string => !!x);
  const jstLabel = (j: string) => (j === "pending" ? L("รอทำใน JST", "Awaiting JST", "待JST") : j === "done" ? L("ทำใน JST แล้ว", "Done in JST", "JST已处理") : "—");

  // ---- กรอง ----
  const rows = useMemo(() => {
    if (!data) return [] as R[];
    const q = s.q.trim().toUpperCase();
    return data.rows.filter((r) =>
      (!s.brands.length || s.brands.includes(r.brand_id ?? "") || r.items.some((i) => s.brands.includes(i.brand_id ?? ""))) &&
      (!s.branches.length || s.branches.includes(r.branch_id)) && (!s.types.length || s.types.includes(typeKey(r))) &&
      (!s.reasons.length || s.reasons.includes(r.reason_code ?? "")) && (!s.methods.length || s.methods.includes(methodKey(r))) &&
      (!s.statuses.length || s.statuses.includes(statusKey(r))) && (!s.staff.length || s.staff.includes(r.requested_by ?? "")) &&
      (!(s.overs ?? []).length || s.overs.includes(overKey(r))) && (!(s.papers ?? []).length || s.papers.includes(r.paperwork_state ?? "none")) &&
      (!q || r.return_no.toUpperCase().includes(q) || (r.order?.order_no ?? "").toUpperCase().includes(q) || (r.new_order?.order_no ?? "").toUpperCase().includes(q)
        || r.items.some((i) => i.sku.toUpperCase().includes(q) || i.name.toUpperCase().includes(q) || i.serials.some((x) => x.toUpperCase().includes(q)))
        || r.exchange.some((l) => (l.to_sku ?? "").toUpperCase().includes(q) || (l.sold_serial ?? l.to_serial ?? "").toUpperCase().includes(q) || (l.from_serial ?? "").toUpperCase().includes(q))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, s]);
  const inPeriod = (r: R) => !!data && r.created_at >= data.from && r.created_at < data.to;
  const pr = rows.filter(inPeriod);
  const opts = (vals: [string, string][], amt?: (v: string) => number): DdOpt[] => {
    const cnt = new Map<string, number>(); for (const [v] of vals) cnt.set(v, (cnt.get(v) ?? 0) + 1);
    const lab = new Map(vals); return [...cnt.entries()].map(([v, c]) => ({ value: v, label: lab.get(v) ?? v, count: c, amount: amt ? amt(v) : c })).sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  };
  const all = data?.rows ?? [];

  // ---- KPI ----
  const k = useMemo(() => {
    const done = pr.filter((r) => r.status === "completed");
    const units = pr.filter((r) => r.status !== "rejected").reduce((n, r) => n + r.items.reduce((m, i) => m + Number(i.qty), 0), 0);
    const bad = pr.filter((r) => r.status !== "rejected").reduce((n, r) => n + r.items.filter((i) => i.condition !== "sellable").reduce((m, i) => m + Number(i.qty), 0), 0);
    const soldF = (data?.sold ?? []).filter((x) => (!s.branches.length || s.branches.includes(x.branch_id)) && (!s.brands.length || s.brands.includes(x.brand_id ?? "")));
    const soldUnits = soldF.reduce((n, x) => n + Number(x.units), 0);
    return { count: pr.length, refund: done.reduce((n, r) => n + moneyBack(r), 0), units, soldUnits, rate: soldUnits ? (units / soldUnits) * 100 : 0, bad, badRate: units ? (bad / units) * 100 : 0,
      exchanges: pr.filter((r) => r.type === "exchange" && r.kind === "return").length, collected: done.reduce((n, r) => n + Number(r.exchange_collect || 0), 0),
      pending: rows.filter((r) => r.status === "pending_approval").length, soldF };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pr, rows, data, s.branches, s.brands]);
  const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);
  const prevRate = data && data.prev.sold_units ? (data.prev.units / data.prev.sold_units) * 100 : 0;

  // ---- กราฟ (กดแล้วกรองทั้งหน้า) ----
  const byReason = useMemo(() => { const m = new Map<string, number>(); for (const r of pr) m.set(r.reason_code ?? "—", (m.get(r.reason_code ?? "—") ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [pr]);
  const byMethod = useMemo(() => { const m = new Map<string, number>(); for (const r of pr) { const v = moneyBack(r) || (r.type === "exchange" ? Number(r.exchange_credit) : 0); if (v > 0) m.set(methodKey(r), (m.get(methodKey(r)) ?? 0) + v); } return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [pr]); // eslint-disable-line react-hooks/exhaustive-deps
  const byBrand = useMemo(() => {
    const ret = new Map<string, number>(), sold = new Map<string, number>();
    for (const r of pr) if (r.status !== "rejected") for (const i of r.items) { const b = i.brand_id ?? r.brand_id ?? "—"; ret.set(b, (ret.get(b) ?? 0) + Number(i.qty)); }
    for (const x of k.soldF) sold.set(x.brand_id ?? "—", (sold.get(x.brand_id ?? "—") ?? 0) + Number(x.units));
    return [...ret.entries()].map(([b, u]) => ({ b, u, sold: sold.get(b) ?? 0, rate: sold.get(b) ? (u / sold.get(b)!) * 100 : 0 })).sort((a, b) => b.rate - a.rate || b.u - a.u).slice(0, 10);
  }, [pr, k.soldF]);
  const bySku = useMemo(() => {
    const ret = new Map<string, { u: number; name: string; bad: number }>(), sold = new Map<string, number>();
    for (const r of pr) if (r.status !== "rejected") for (const i of r.items) { const c = ret.get(i.sku) ?? { u: 0, name: i.name, bad: 0 }; c.u += Number(i.qty); if (i.condition !== "sellable") c.bad += Number(i.qty); ret.set(i.sku, c); }
    for (const x of k.soldF) sold.set(x.sku, (sold.get(x.sku) ?? 0) + Number(x.units));
    return [...ret.entries()].map(([sku, v]) => ({ sku, ...v, sold: sold.get(sku) ?? 0, rate: sold.get(sku) ? (v.u / sold.get(sku)!) * 100 : 0 })).sort((a, b) => b.u - a.u || b.rate - a.rate).slice(0, 10);
  }, [pr, k.soldF]);
  const Bars = ({ data: d, fmtV, onPick, guide }: { data: { key: string; label: string; value: number; sub?: string }[]; fmtV: (n: number) => string; onPick: (k: string) => void; guide?: string }) => {
    const max = Math.max(1, ...d.map((x) => x.value));
    if (!d.length) return <p className="py-8 text-center text-xs text-muted">{L("ไม่มีข้อมูลในช่วงนี้", "No data in this period", "此期间无数据")}</p>;
    return (<div data-guide={guide} className="space-y-1.5">{d.map((x, i) => (
      <button key={x.key} onClick={() => onPick(x.key)} className="w-full text-left group rounded-lg px-1.5 py-1 hover:bg-surface2" title={L("กดเพื่อกรองทั้งหน้า", "Click to filter the page", "点击筛选")}>
        <div className="flex items-baseline justify-between gap-3"><span className="text-[12px] font-medium truncate">{x.label}</span><span className="text-[12px] tnum text-muted shrink-0">{fmtV(x.value)}</span></div>
        <div className="h-2 mt-1 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(3, (x.value / max) * 100)}%`, background: `rgb(var(--c-${["brand", "aqua", "peach", "mint", "lavender", "coral"][i % 6]}))` }} /></div>
        {x.sub ? <p className="text-[10.5px] text-muted mt-0.5">{x.sub}</p> : null}
      </button>))}</div>);
  };

  // ---- ตาราง ----
  const cols: XCol<R>[] = [
    { key: "date", label: L("วันที่", "Date", "日期"), type: "date", width: 128, text: (r) => r.created_at.slice(0, 16).replace("T", " "), render: (r) => <span className="text-muted">{fmt(r.created_at)}</span> },
    { key: "no", label: L("เลขที่ RT", "RT no.", "退货单号"), width: 150, text: (r) => r.return_no, render: (r) => <span className="font-mono">{r.return_no}</span> },
    { key: "bill", label: L("บิลเดิม", "Original bill", "原单"), width: 190, text: (r) => r.order?.order_no ?? "", render: (r) => r.order ? <span className="font-mono inline-flex items-center gap-1">{r.order.order_no}<OrderTraceButton clientUuid={r.order.client_uuid} orderNo={r.order.order_no} className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-brand" label="" /></span> : "—" },
    { key: "bought", label: L("ซื้อเมื่อ", "Purchased", "购买于"), type: "date", width: 100, text: (r) => (boughtAt(r) ?? "").slice(0, 10), render: (r) => <span className="text-muted">{boughtAt(r) ? new Date(boughtAt(r)!).toLocaleDateString(dl) : "—"}</span> },
    { key: "days", label: L("ผ่านมา (วัน)", "Days since sale", "已过天数"), type: "number", right: true, width: 92, text: (r) => (r.purchase_days == null ? "" : String(r.purchase_days)), render: (r) => r.purchase_days == null ? "—" : <span className={r.over_window ? "text-warn font-semibold" : ""} title={r.over_window ? `${L("เกินนโยบาย", "Over window", "超期")} (${r.over_window_limit} ${L("วัน", "d", "天")}) — ${r.over_window_reason ?? ""}` : undefined}>{r.purchase_days}{r.over_window ? " ⚠" : ""}</span> },
    { key: "branch", label: L("สาขา", "Branch", "门店"), width: 170, text: (r) => brName(r.branch_id) },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), width: 110, text: (r) => bdName(r.items[0]?.brand_id ?? r.brand_id), hidden: true },
    { key: "staff", label: L("พนักงาน", "Staff", "员工"), width: 110, text: (r) => who(r.requested_by) },
    { key: "approver", label: L("ผู้อนุมัติ", "Approver", "审批人"), width: 110, text: (r) => (r.status === "pending_approval" ? "" : who(r.approved_by)) },
    { key: "type", label: L("ประเภท", "Type", "类型"), width: 100, text: (r) => typeLabel(typeKey(r)), render: (r) => <Badge tone={r.type === "exchange" ? "info" : r.kind === "void" ? "danger" : r.type === "claim" ? "warn" : "neutral"}>{typeLabel(typeKey(r))}</Badge> },
    { key: "from", label: L("สินค้าที่คืน (SKU/SN/สภาพ)", "Returned (SKU/SN/condition)", "退回商品"), width: 280, text: fromText },
    { key: "sn_from", label: L("SN ที่คืน", "SN returned", "退回SN"), width: 210, text: (r) => snFrom(r).join(", "), render: (r) => <SnChips sns={snFrom(r)} max={3} /> },
    { key: "to", label: L("เปลี่ยนเป็น (SKU/SN)", "Exchanged to (SKU/SN)", "换为"), width: 220, text: toText },
    { key: "sn_to", label: L("SN ที่ให้ใหม่", "SN given", "换出SN"), width: 210, text: (r) => snTo(r).join(", "), render: (r) => <SnChips tone="brand" sns={snTo(r)} max={3} /> },
    { key: "qty", label: L("ชิ้น", "Qty", "件"), type: "number", right: true, width: 60, text: (r) => String(r.items.reduce((n, i) => n + Number(i.qty), 0)) },
    { key: "value", label: L("มูลค่าคืน", "Return value", "退货额"), type: "number", right: true, width: 104, text: (r) => String(r.refund_amount), render: (r) => formatTHB(r.refund_amount, false) },
    { key: "money", label: L("เงินคืนลูกค้า", "Money back", "实退"), type: "number", right: true, width: 104, text: (r) => String(moneyBack(r)), render: (r) => <b>{formatTHB(moneyBack(r), false)}</b> },
    { key: "method", label: L("วิธีคืนเงิน", "Refund method", "退款方式"), width: 130, text: (r) => paymentLabel(methodKey(r), locale) },
    { key: "collect", label: L("เก็บส่วนต่าง", "Diff collected", "补收差价"), type: "number", right: true, width: 100, text: (r) => String(r.exchange_collect || 0), render: (r) => (r.exchange_collect ? formatTHB(r.exchange_collect, false) : "—") },
    { key: "reason", label: L("เหตุผล", "Reason", "原因"), width: 180, text: (r) => `${reasonLabel(r.reason_code)}${r.reason_note ? ` — ${r.reason_note}` : ""}` },
    { key: "status", label: L("สถานะ", "Status", "状态"), width: 150, text: (r) => statusLabel(statusKey(r)), render: (r) => <Badge tone={statusTone(statusKey(r))}>{statusLabel(statusKey(r))}</Badge> },
    { key: "cn", label: L("ใบลดหนี้ภายใน (อ้างอิง)", "Internal CN (ref.)", "内部贷项单（参考）"), width: 150, text: (r) => r.cn_no ?? "" },
    { key: "ext_cn", label: L("CN ทางบัญชี", "Accounting CN", "会计贷项单"), width: 130, text: (r) => r.ext_cn_no ?? "" },
    { key: "oa", label: L("เลข OA", "OA no.", "OA单号"), width: 110, text: (r) => r.oa_no ?? "" },
    { key: "paper", label: L("งานเอกสาร", "Paperwork", "单据"), width: 130, text: (r) => paperLabel(r.paperwork_state ?? "none"), render: (r) => r.paperwork_state === "pending" ? <Badge tone="warn">{paperLabel("pending")}</Badge> : r.paperwork_state === "done" ? <Badge tone="ok">{paperLabel("done")}</Badge> : <span className="text-muted">—</span> },
    { key: "jst", label: "JST", width: 110, text: (r) => jstLabel(r.jst_state) },
    { key: "over", label: L("นโยบายรับคืน", "Return window", "退货期限"), width: 130, text: (r) => (r.over_window ? `${L("เกินนโยบาย", "Over window", "超期")} (${r.over_window_limit ?? "?"} ${L("วัน", "d", "天")})` : r.purchase_days == null ? "" : L("ภายในนโยบาย", "Within window", "期限内")) },
    { key: "over_reason", label: L("เหตุผลเกินนโยบาย", "Over-window reason", "超期原因"), width: 180, text: (r) => r.over_window_reason ?? "" },
    { key: "newbill", label: L("บิลใหม่", "Replacement bill", "新单"), width: 190, text: (r) => r.new_order?.order_no ?? "", render: (r) => r.new_order ? <span className="font-mono inline-flex items-center gap-1">{r.new_order.order_no}<OrderTraceButton clientUuid={r.new_order.client_uuid} orderNo={r.new_order.order_no} className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-brand" label="" /></span> : "—" },
  ];
  type XRow = ExL & { r: R };
  const xrows: XRow[] = useMemo(() => pr.filter((r) => r.type === "exchange" && r.kind === "return").flatMap((r) => r.exchange.map((l) => ({ ...l, r }))), [pr]);
  const xcols: XCol<XRow>[] = [
    { key: "date", label: L("วันที่", "Date", "日期"), type: "date", width: 128, text: (x) => x.r.created_at.slice(0, 16).replace("T", " "), render: (x) => <span className="text-muted">{fmt(x.r.created_at)}</span> },
    { key: "no", label: "RT", width: 150, text: (x) => x.r.return_no, render: (x) => <span className="font-mono">{x.r.return_no}</span> },
    { key: "fsku", label: L("จาก SKU", "From SKU", "原SKU"), width: 140, text: (x) => x.from_sku ?? L("(เพิ่ม)", "(added)", "(新增)") },
    { key: "fsn", label: L("จาก SN", "From SN", "原SN"), width: 150, text: (x) => x.from_serial ?? "", render: (x) => <SnChips sns={[x.from_serial]} /> },
    { key: "tsku", label: L("เป็น SKU", "To SKU", "新SKU"), width: 140, text: (x) => x.to_sku ?? "" },
    { key: "tname", label: L("สินค้าใหม่", "New item", "新商品"), width: 200, text: (x) => x.to_name ?? "" },
    { key: "tsn", label: L("เป็น SN", "To SN", "新SN"), width: 150, text: (x) => x.sold_serial ?? x.to_serial ?? "", render: (x) => <SnChips tone="brand" sns={[x.sold_serial ?? x.to_serial]} /> },
    { key: "same", label: L("รุ่นเดิม", "Same model", "同型号"), width: 80, text: (x) => (x.from_sku && x.from_sku === x.to_sku ? L("ใช่", "Yes", "是") : "") },
    { key: "qty", label: L("ชิ้น", "Qty", "件"), type: "number", right: true, width: 60, text: (x) => String(x.qty) },
    { key: "diff", label: L("ส่วนต่าง", "Price diff", "差价"), type: "number", right: true, width: 100, text: (x) => String(x.price_diff), render: (x) => <span className={x.price_diff > 0 ? "text-coral" : "text-ok"}>{formatTHB(x.price_diff, false)}</span> },
    { key: "state", label: L("สถานะ", "State", "状态"), width: 130, text: (x) => (x.to_order_item_id ? L("ขายแล้ว", "Sold", "已售") : x.r.status === "pending_approval" ? L("รออนุมัติ", "Pending", "待审批") : x.r.exchange_state === "awaiting_sale" ? L("รอขาย", "Awaiting sale", "待售") : x.r.exchange_state === "refunded" ? L("คืนเงินแทน", "Refunded", "已退款") : "—") },
    { key: "newbill", label: L("บิลใหม่", "New bill", "新单"), width: 180, text: (x) => x.r.new_order?.order_no ?? "" },
  ];
  const ctxMenu = (r: R): CtxItem[] => [
    { header: r.return_no },
    { label: L("ดูรายละเอียด", "View details", "查看详情"), icon: <ArrowRight size={13} />, onClick: () => setDetail(r) },
    { label: L("เปิดในศูนย์เอกสาร", "Open in documents", "在单据中心打开"), icon: <FileText size={13} />, onClick: () => window.open(`/admin/documents?group=return&q=${encodeURIComponent(r.return_no)}`, "_self") },
  ];

  async function decide(r: R, approve: boolean) {
    setBusy(r.id);
    try {
      const res = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "decide", return_id: r.id, approve, note: notes[r.id] ?? "" }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: approve ? L(`อนุมัติ ${r.return_no} แล้ว`, `Approved ${r.return_no}`, `已批准 ${r.return_no}`) : L(`ปฏิเสธ ${r.return_no} แล้ว`, `Rejected ${r.return_no}`, `已拒绝 ${r.return_no}`) });
      await load();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(null); }
  }

  const pendingRows = rows.filter((r) => r.status === "pending_approval");
  const paperRows = rows.filter((r) => (r.paperwork_state ?? "none") !== "none");
  const [paperEdit, setPaperEdit] = useState<Record<string, { oa: string; cn: string }>>({});
  const [paperShow, setPaperShow] = useState<"pending" | "done" | "all">("pending");
  async function savePaper(r: R, done: boolean) {
    setBusy(r.id);
    try {
      const e = paperEdit[r.id] ?? { oa: r.oa_no ?? "", cn: r.ext_cn_no ?? "" };
      const res = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "paperwork", return_id: r.id, oa_no: e.oa, ext_cn_no: e.cn, done }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: done ? L(`${r.return_no} ออกเอกสารแล้ว`, `${r.return_no} docs issued`, "已出单据") : L(`บันทึก ${r.return_no} แล้ว`, `Saved ${r.return_no}`, "已保存") });
      await load();
    } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(null); }
  }
  const awaiting = rows.filter((r) => r.status === "completed" && r.exchange_state === "awaiting_sale");
  // ชนิดคอลัมน์ใน Excel ของแอป: บิลเดิม/บิลใหม่เปิดได้ · พนักงาน/ผู้อนุมัติ = ป้ายคน @ — ไฟล์ดาวน์โหลดไม่เปลี่ยน
  const rHint: Record<string, Pick<ExcelCol<R>, "type" | "ref">> = {
    bill: { type: "bill", ref: (r) => (r.order ? { s: "pos", ...(r.order.client_uuid ? { u: r.order.client_uuid } : {}) } : null) },
    newbill: { type: "bill", ref: (r) => (r.new_order ? { s: "pos", ...(r.new_order.client_uuid ? { u: r.new_order.client_uuid } : {}) } : null) },
    staff: { type: "person", ref: (r) => personRefOf(r.requested_by) }, approver: { type: "person", ref: (r) => (r.status === "pending_approval" ? null : personRefOf(r.approved_by)) },
  };
  const exportCols: ExcelCol<R>[] = cols.map((c) => ({ key: c.key, label: c.label, map: (r: R) => { const v = c.text(r); return c.type === "number" ? Number(v) || 0 : v; }, ...rHint[c.key] }));
  const anyFilter = s.brands.length + s.branches.length + s.types.length + s.reasons.length + s.methods.length + s.statuses.length + s.staff.length > 0 || !!s.q;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* ===== หัวหน้า ===== */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><RotateCcw size={20} className="text-brand" />{L("คืน / เปลี่ยนสินค้า", "Returns & exchanges", "退换货")}</h1>
          <p data-guide="returns-freshness" className="text-[11.5px] text-muted mt-0.5 flex items-center gap-1.5" title={L("อ่านสดจากระบบกลางทุกครั้งที่เปิด/กดรีเฟรช (ใบคืน · บิล · ยอดขายช่วงเดียวกัน)", "Read live from the central DB on open/refresh", "实时读取")}>
            <span className={clsx("w-2 h-2 rounded-full", err ? "bg-danger" : "bg-ok")} />
            {L("ข้อมูลสดจากระบบกลาง (POS)", "Live from central POS", "实时 POS 数据")}{data ? ` · ${L("อัปเดต", "updated", "更新")} ${new Date(data.fetched_at).toLocaleTimeString(dl, { hour: "2-digit", minute: "2-digit" })}` : ""}
            <button onClick={() => void load()} className="ml-1 text-brand hover:underline inline-flex items-center gap-0.5"><RefreshCw size={11} className={loading ? "animate-spin" : ""} />{L("รีเฟรช", "Refresh", "刷新")}</button>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PageViews<S> report="returns" state={s} onApply={(v) => setS({ ...DEF, ...v })} shareButton normalize={(v) => ({ ...v, tab: undefined })} />
          <ExportShareBar filename="returns-exchanges" title={L("คืน / เปลี่ยนสินค้า", "Returns & exchanges", "退换货")} columns={exportCols} rows={rows} size="sm" />
        </div>
      </div>

      {/* ===== ตัวกรองแถวเดียว ===== */}
      <div data-guide="returns-filters" className="flex flex-wrap items-center gap-2">
        <Segmented size="sm" value={s.range} onChange={(v) => set({ range: v })} options={[{ value: "7", label: L("7 วัน", "7d", "7天") }, { value: "30", label: L("30 วัน", "30d", "30天") }, { value: "90", label: L("90 วัน", "90d", "90天") }, { value: "custom", label: L("กำหนดเอง", "Custom", "自定义") }]} />
        {s.range === "custom" ? (<span className="inline-flex items-center gap-1"><CalendarRange size={14} className="text-muted" />
          <input type="date" className="input !h-9 !w-[140px] text-xs" value={s.from || day(span.from)} onChange={(e) => set({ from: e.target.value, to: s.to || day(new Date()) })} />
          <span className="text-muted">–</span><input type="date" className="input !h-9 !w-[140px] text-xs" value={s.to || day(new Date())} onChange={(e) => set({ to: e.target.value, from: s.from || day(span.from) })} /></span>) : null}
        <DropdownFilter label={L("แบรนด์", "Brand", "品牌")} icon={<Tag size={13} />} selected={s.brands} onChange={(v) => set({ brands: v })} options={opts(all.flatMap((r) => [...new Set(r.items.map((i) => i.brand_id ?? r.brand_id ?? ""))].filter(Boolean).map((b) => [b, bdName(b)] as [string, string])))} />
        <DropdownFilter label={L("สาขา", "Branch", "门店")} icon={<Store size={13} />} selected={s.branches} onChange={(v) => set({ branches: v })} options={opts(all.map((r) => [r.branch_id, brName(r.branch_id)]))} />
        <DropdownFilter label={L("ประเภท", "Type", "类型")} icon={<ListFilter size={13} />} selected={s.types} onChange={(v) => set({ types: v })} options={opts(all.map((r) => [typeKey(r), typeLabel(typeKey(r))]))} />
        <DropdownFilter label={L("เหตุผล", "Reason", "原因")} selected={s.reasons} onChange={(v) => set({ reasons: v })} options={opts(all.map((r) => [r.reason_code ?? "", reasonLabel(r.reason_code)]))} />
        <DropdownFilter label={L("วิธีคืนเงิน", "Refund method", "退款方式")} icon={<Wallet size={13} />} selected={s.methods} onChange={(v) => set({ methods: v })} options={opts(all.map((r) => [methodKey(r), paymentLabel(methodKey(r), locale)]))} />
        <DropdownFilter label={L("สถานะ", "Status", "状态")} selected={s.statuses} onChange={(v) => set({ statuses: v })} options={opts(all.map((r) => [statusKey(r), statusLabel(statusKey(r))]))} />
        <DropdownFilter label={L("พนักงาน", "Staff", "员工")} icon={<User size={13} />} selected={s.staff} onChange={(v) => set({ staff: v })} options={opts(all.filter((r) => r.requested_by).map((r) => [r.requested_by!, who(r.requested_by)]))} />
        <DropdownFilter label={L("นโยบายรับคืน", "Return window", "退货期限")} selected={s.overs ?? []} onChange={(v) => set({ overs: v })} options={opts(all.map((r) => [overKey(r), r.over_window ? L("เกินนโยบาย", "Over window", "超期") : L("ภายในนโยบาย", "Within window", "期限内")]))} />
        <DropdownFilter label={L("งานเอกสาร", "Paperwork", "单据")} icon={<FileText size={13} />} selected={s.papers ?? []} onChange={(v) => set({ papers: v })} options={opts(all.map((r) => [r.paperwork_state ?? "none", paperLabel(r.paperwork_state ?? "none")]))} />
        <div className="relative"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={s.q} onChange={(e) => set({ q: e.target.value })} placeholder={L("SKU / SN / RT / บิล", "SKU / SN / RT / bill", "SKU / SN / 单号")} className="!h-9 pl-8 !w-[200px] text-xs" /></div>
        {anyFilter ? <button className="text-[12px] text-brand hover:underline" onClick={() => setS((x) => ({ ...DEF, range: x.range, from: x.from, to: x.to, tab: x.tab }))}>{L("ล้างตัวกรอง", "Clear filters", "清除筛选")}</button> : null}
      </div>

      <div data-guide="returns-tabs"><Segmented value={s.tab} onChange={(v) => set({ tab: v })} options={[
        { value: "overview", label: L("ภาพรวม", "Overview", "概览") },
        { value: "list", label: `${L("รายการ", "List", "明细")} (${pr.length})` },
        { value: "exchange", label: `${L("เปลี่ยนจาก → เป็น", "Exchanged from → to", "换货 原→新")} (${xrows.length})` },
        { value: "inbox", label: `${L("รออนุมัติ", "Approvals", "待审批")} (${pendingRows.length})` },
        { value: "paper", label: `${L("งานเอกสารหลังบ้าน", "Back-office paperwork", "后台单据")} (${paperRows.filter((r) => r.paperwork_state === "pending").length})` },
        { value: "policy", label: L("นโยบายรับคืน", "Return policy", "退货政策") },
      ]} /></div>

      {err ? <Card className="p-4 text-sm text-danger">{err}</Card> : !data ? <Card className="p-10 text-center text-sm text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</Card> : s.tab === "overview" ? (
        <div className="space-y-4">
          <div data-guide="returns-kpis" className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2">
            <button className="text-left" onClick={() => set({ tab: "list" })}><KpiTile label={L("คืน/เปลี่ยน (ใบ)", "Returns (docs)", "退换单数")} value={formatInt(k.count)} delta={pct(k.count, data.prev.count)} icon={<RotateCcw size={15} />} /></button>
            <button className="text-left" onClick={() => set({ tab: "list", statuses: ["approved", "awaiting_sale"] })}><KpiTile label={L("เงินคืนลูกค้าจริง", "Money refunded", "实际退款")} value={`฿${formatCompact(k.refund)}`} delta={pct(k.refund, data.prev.refund)} icon={<Wallet size={15} />} /></button>
            <button className="text-left" onClick={() => set({ tab: "list" })}><KpiTile label={L("อัตราคืน (ชิ้น)", "Return rate (units)", "退货率")} value={`${k.rate.toFixed(2)}%`} sub={`${formatInt(k.units)} / ${formatInt(k.soldUnits)} ${L("ชิ้นที่ขาย", "sold", "已售")}`} delta={prevRate ? pct(k.rate, prevRate) : null} icon={<Percent size={15} />} /></button>
            <button className="text-left" onClick={() => set({ tab: "exchange" })}><KpiTile label={L("เปลี่ยนสินค้า", "Exchanges", "换货")} value={formatInt(k.exchanges)} sub={`${L("เก็บส่วนต่าง", "diff collected", "补收")} ฿${formatCompact(k.collected)}`} delta={pct(k.exchanges, data.prev.exchanges)} icon={<RefreshCcw size={15} />} /></button>
            <button className="text-left" onClick={() => set({ tab: "list" })}><KpiTile label={L("อัตราชำรุด/ไม่ครบ", "Defective rate", "损坏率")} value={`${k.badRate.toFixed(1)}%`} sub={`${formatInt(k.bad)} ${L("ชิ้นเข้าพักตรวจ", "pcs to inspection", "件待检")}`} icon={<Wrench size={15} />} /></button>
            <button className="text-left" onClick={() => set({ tab: "inbox" })}><KpiTile label={L("รออนุมัติ", "Pending approval", "待审批")} value={formatInt(k.pending)} sub={awaiting.length ? `${awaiting.length} ${L("รอขายของใหม่", "awaiting sale", "待售")}` : undefined} icon={<Hourglass size={15} />} /></button>
          </div>
          <p className="text-[11px] text-muted">{L("เทียบช่วงก่อนหน้ายาวเท่ากัน · อัตราคืน = ชิ้นที่คืน ÷ ชิ้นที่ขายในช่วงเดียวกัน (POS เท่านั้น ไม่รวมยอด Lark) · เงินคืนจริงไม่นับเครดิตที่ใช้ซื้อของใหม่", "Compared with the previous equal period · rate = units returned ÷ units sold (POS only) · money back excludes credit used for replacements", "与上一等长期间比较 · 仅POS数据")}</p>
          <div className="grid lg:grid-cols-2 gap-3">
            <Card className="p-4 space-y-2"><p className="text-sm font-semibold">{L("เหตุผลยอดฮิต", "Top reasons", "主要原因")}</p>
              <Bars guide="returns-chart-reasons" data={byReason.map(([c, n]) => ({ key: c, label: reasonLabel(c === "—" ? null : c), value: n }))} fmtV={(n) => `${formatInt(n)} ${L("ใบ", "docs", "单")}`} onPick={(c) => set({ reasons: [c], tab: "list" })} /></Card>
            <Card className="p-4 space-y-2"><p className="text-sm font-semibold">{L("เงินคืนตามวิธี (รวมเครดิตเปลี่ยนสินค้า)", "Refunds by method (incl. exchange credit)", "按方式退款")}</p>
              <Bars data={byMethod.map(([m, v]) => ({ key: m, label: paymentLabel(m, locale), value: v }))} fmtV={(n) => formatTHB(n, false)} onPick={(m) => set({ methods: [m], tab: "list" })} /></Card>
            <Card className="p-4 space-y-2"><p className="text-sm font-semibold">{L("อัตราคืนรายแบรนด์", "Return rate by brand", "品牌退货率")}</p>
              <Bars data={byBrand.map((x) => ({ key: x.b, label: bdName(x.b === "—" ? null : x.b), value: x.rate, sub: `${formatInt(x.u)} / ${formatInt(x.sold)} ${L("ชิ้น", "pcs", "件")}` }))} fmtV={(n) => `${n.toFixed(2)}%`} onPick={(b) => set({ brands: b === "—" ? [] : [b], tab: "list" })} /></Card>
            <Card className="p-4 space-y-2"><p className="text-sm font-semibold">{L("SKU ที่ถูกคืนมากสุด", "Most returned SKUs", "退货最多SKU")}</p>
              <Bars data={bySku.map((x) => ({ key: x.sku, label: `${x.sku} · ${x.name}`, value: x.u, sub: `${L("อัตราคืน", "rate", "退货率")} ${x.rate.toFixed(1)}% · ${L("ชำรุด", "defective", "损坏")} ${x.bad}` }))} fmtV={(n) => `${formatInt(n)} ${L("ชิ้น", "pcs", "件")}`} onPick={(sku) => set({ q: sku, tab: "list" })} /></Card>
          </div>
        </div>
      ) : s.tab === "list" ? (
        <div data-guide="returns-list"><XTable<R> rows={pr} cols={cols} rowKey={(r) => r.id} onRow={(r) => setDetail(r)} ctx={ctxMenu} pageSize={200}
          totals={(v) => ({ no: `${v.length} ${L("ใบ", "docs", "单")}`, qty: formatInt(v.reduce((n, r) => n + r.items.reduce((m, i) => m + Number(i.qty), 0), 0)), value: formatTHB(v.reduce((n, r) => n + Number(r.refund_amount), 0), false), money: formatTHB(v.reduce((n, r) => n + moneyBack(r), 0), false), collect: formatTHB(v.reduce((n, r) => n + Number(r.exchange_collect || 0), 0), false) })}
          empty={<EmptyState icon={<RotateCcw size={28} />} title={L("ไม่มีรายการคืน/เปลี่ยนในช่วงนี้", "No returns in this period", "此期间无退换")} />} /></div>
      ) : s.tab === "exchange" ? (
        <div data-guide="returns-exchange"><XTable<XRow> rows={xrows} cols={xcols} rowKey={(x) => `${x.r.id}-${x.seq}`} onRow={(x) => setDetail(x.r)} pageSize={200}
          totals={(v) => ({ qty: formatInt(v.reduce((n, x) => n + Number(x.qty), 0)), diff: formatTHB(v.reduce((n, x) => n + Number(x.price_diff), 0), false) })}
          empty={<EmptyState icon={<RefreshCcw size={28} />} title={L("ยังไม่มีการเปลี่ยนสินค้าในช่วงนี้", "No exchanges in this period", "此期间无换货")} />} /></div>
      ) : s.tab === "policy" ? (
        <ReturnPolicyPanel />
      ) : s.tab === "paper" ? (
        <div data-guide="returns-paperwork" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" value={paperShow} onChange={setPaperShow} options={[{ value: "pending", label: L("รอเอกสาร OA/CN", "Awaiting OA/CN", "待OA/CN") }, { value: "done", label: L("ออกแล้ว", "Issued", "已出") }, { value: "all", label: L("ทั้งหมด", "All", "全部") }]} />
            <p className="text-[12px] text-muted">{L("เปลี่ยนสินค้าทำที่หน้าร้านได้ทันที — หลังบ้านเปิด OA และฝ่ายบัญชีออกใบลดหนี้ในระบบบัญชี แล้วกรอกเลขที่นี่", "Exchanges complete at the store immediately — back office opens the OA and accounting issues the CN in its own system, then records the numbers here", "门店可立即换货 — 后台开OA、会计在其系统开贷项单后在此登记单号")}</p>
          </div>
          {!paperRows.filter((r) => paperShow === "all" || r.paperwork_state === paperShow).length ? <Card><EmptyState icon={<FileText size={28} />} title={L("ไม่มีงานเอกสารค้าง", "No paperwork pending", "无待处理单据")} /></Card> : null}
          <div className="grid lg:grid-cols-2 gap-3">
            {paperRows.filter((r) => paperShow === "all" || r.paperwork_state === paperShow).map((r) => { const e = paperEdit[r.id] ?? { oa: r.oa_no ?? "", cn: r.ext_cn_no ?? "" }; const setE = (p: Partial<{ oa: string; cn: string }>) => setPaperEdit((x) => ({ ...x, [r.id]: { ...e, ...p } })); return (
              <Card key={r.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button className="text-left min-w-0" onClick={() => setDetail(r)}>
                    <p className="font-mono font-semibold">{r.return_no} <span className="font-sans text-[12px] text-muted">· {typeLabel(typeKey(r))} · {brName(r.branch_id)}</span></p>
                    <p className="text-[12px] text-muted">{who(r.requested_by)} · {fmt(r.created_at)} · {L("บิลเดิม", "orig.", "原单")} {r.order?.order_no}{r.new_order ? ` → ${r.new_order.order_no}` : ""}</p>
                  </button>
                  <Badge tone={r.paperwork_state === "done" ? "ok" : "warn"}>{paperLabel(r.paperwork_state)}</Badge>
                </div>
                <div className="text-[12.5px] flex flex-wrap items-center gap-1.5">{fromText(r)}{snTo(r).length ? <><ArrowRight size={13} className="text-brand" /><SnChips tone="brand" sns={snTo(r)} /></> : null}</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <label className="text-[11.5px] text-muted">{L("เลข OA", "OA no.", "OA单号")}<Input disabled={!data.can_paperwork} value={e.oa} onChange={(ev) => setE({ oa: ev.target.value })} className="!h-10 mt-0.5" placeholder="OA-…" /></label>
                  <label className="text-[11.5px] text-muted">{L("เลขใบลดหนี้ทางบัญชี", "Accounting CN no.", "会计贷项单号")}<Input disabled={!data.can_paperwork} value={e.cn} onChange={(ev) => setE({ cn: ev.target.value })} className="!h-10 mt-0.5" placeholder="CN-…" /></label>
                </div>
                {r.cn_no ? <p className="text-[11.5px] text-muted">{L("ใบลดหนี้ภายใน (อ้างอิง)", "Internal CN (ref.)", "内部贷项单（参考）")}: <span className="font-mono">{r.cn_no}</span></p> : null}
                {data.can_paperwork ? <div className="flex flex-wrap gap-2 justify-end">
                  <Button variant="soft" className="!h-10" disabled={!!busy} onClick={() => void savePaper(r, r.paperwork_state === "done")}>{L("บันทึกเลข", "Save numbers", "保存单号")}</Button>
                  {r.paperwork_state === "done"
                    ? <Button variant="ghost" className="!h-10" disabled={!!busy} onClick={() => void savePaper(r, false)}>{L("ยกเลิก “ออกแล้ว”", "Mark not issued", "撤销已出")}</Button>
                    : <Button variant="primary" className="!h-10" loading={busy === r.id} onClick={() => void savePaper(r, true)}><Check size={15} />{L("ออกเอกสารแล้ว", "Docs issued", "已出单据")}</Button>}
                </div> : <p className="text-[11.5px] text-muted text-right">{L("ต้องมีสิทธิ์ “บันทึกงานเอกสารคืน/เปลี่ยน”", "Requires “Return paperwork”", "需单据权限")}</p>}
              </Card>); })}
          </div>
        </div>
      ) : (
        <div data-guide="returns-inbox" className="space-y-3">
          {!pendingRows.length ? <Card><EmptyState icon={<Check size={28} />} title={L("ไม่มีคำขอรออนุมัติ", "Nothing to approve", "无待审批")} /></Card> : null}
          <div className="grid lg:grid-cols-2 gap-3">
            {pendingRows.map((r) => (
              <Card key={r.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button className="text-left min-w-0" onClick={() => setDetail(r)}>
                    <p className="font-mono font-semibold">{r.return_no} <span className="font-sans text-[12px] text-muted">· {typeLabel(typeKey(r))} · {reasonLabel(r.reason_code)}</span></p>
                    <p className="text-[12px] text-muted">{brName(r.branch_id)} · {who(r.requested_by)} · {fmt(r.created_at)}</p>
                  </button>
                  <b className="tnum">{formatTHB(r.refund_amount)}</b>
                </div>
                <p className="text-[12.5px]">{fromText(r)}</p>
                {r.exchange.length ? <p className="text-[12.5px] text-brand flex items-start gap-1"><RefreshCcw size={13} className="mt-0.5 shrink-0" />{toText(r)} · {L("ของใหม่", "new", "新品")} {formatTHB(r.exchange_planned_total, false)}</p> : null}
                {r.reason_note ? <p className="text-[12px] text-muted">“{r.reason_note}”</p> : null}
                {data.can_approve ? (<>
                  <Input value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} placeholder={L("หมายเหตุผู้อนุมัติ (ไม่บังคับ)", "Approver note (optional)", "审批备注（可选）")} className="!h-10 text-sm" />
                  <div className="flex gap-2">
                    <Button variant="primary" className="flex-1 !h-11" loading={busy === r.id} onClick={() => void decide(r, true)}><Check size={15} />{L("อนุมัติ", "Approve", "批准")}</Button>
                    <Button variant="soft" className="flex-1 !h-11" disabled={!!busy} onClick={() => void decide(r, false)}><X size={15} />{L("ปฏิเสธ", "Reject", "拒绝")}</Button>
                  </div></>) : <p className="text-[12px] text-muted">{L("ต้องมีสิทธิ์อนุมัติคืนสินค้า", "Requires return approval permission", "需审批权限")}</p>}
                <ShareRequestButton kind="return" id={r.id} no={r.return_no} className="w-full !h-10" />
              </Card>
            ))}
          </div>
          {awaiting.length ? (<Card className="p-4 space-y-2"><p className="text-sm font-semibold">{L("อนุมัติแล้ว · รอขายของใหม่ที่หน้าร้าน", "Approved · replacement not yet sold", "已批准·待门店售新品")}</p>
            {awaiting.map((r) => <button key={r.id} onClick={() => setDetail(r)} className="w-full text-left text-[12.5px] flex justify-between gap-2 py-1.5 border-t border-line/60"><span><span className="font-mono">{r.return_no}</span> · {brName(r.branch_id)} · {toText(r)}</span><span className="tnum">{L("เครดิต", "credit", "抵扣")} {formatTHB(r.refund_amount, false)}</span></button>)}
          </Card>) : null}
        </div>
      )}

      {/* ===== รายละเอียด (เจาะที่มา) ===== */}
      <Drawer open={!!detail} onClose={() => setDetail(null)} width="lg" title={detail ? <span className="font-mono">{detail.return_no}</span> : ""} subtitle={detail ? `${typeLabel(typeKey(detail))} · ${brName(detail.branch_id)}` : ""}
        badge={detail ? <Badge tone={statusTone(statusKey(detail))}>{statusLabel(statusKey(detail))}</Badge> : null}>
        {detail ? (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {detail.order ? <span className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 h-9 text-[12px]">{L("บิลเดิม", "Original", "原单")} <b className="font-mono">{detail.order.order_no}</b><OrderTraceButton clientUuid={detail.order.client_uuid} orderNo={detail.order.order_no} className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-brand" label="" /></span> : null}
              {detail.new_order ? <span className="inline-flex items-center gap-1 rounded-xl border border-brand/40 bg-brand/5 px-2.5 h-9 text-[12px]">{L("บิลใหม่", "New bill", "新单")} <b className="font-mono">{detail.new_order.order_no}</b><OrderTraceButton clientUuid={detail.new_order.client_uuid} orderNo={detail.new_order.order_no} className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted hover:text-brand" label="" /></span> : null}
              <a href={`/admin/documents?group=return&q=${encodeURIComponent(detail.return_no)}`} className="inline-flex items-center gap-1 rounded-xl border border-line px-2.5 h-9 text-[12px] text-brand hover:bg-surface2"><FileText size={13} />{L("ศูนย์เอกสาร", "Documents", "单据中心")}</a>
            </div>
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("เหตุผล", "Reason", "原因")}>{reasonLabel(detail.reason_code)}{detail.reason_note ? ` — ${detail.reason_note}` : ""}</DetailRow>
              <DetailRow label={L("ขอโดย / อนุมัติโดย", "Requested / approved by", "申请/审批")}>{who(detail.requested_by)} / {detail.status === "pending_approval" ? "—" : who(detail.approved_by)}{detail.approved_at ? ` · ${fmt(detail.approved_at)}` : ""}</DetailRow>
              <DetailRow label={L("มูลค่าคืน", "Return value", "退货额")}>{formatTHB(detail.refund_amount)}</DetailRow>
              <DetailRow label={L("เงินคืนลูกค้าจริง", "Money back", "实退")}>{formatTHB(moneyBack(detail))} · {paymentLabel(methodKey(detail), locale)}</DetailRow>
              {detail.type === "exchange" ? <DetailRow label={L("เครดิตที่ใช้ / เก็บเพิ่ม", "Credit used / collected", "抵扣/补收")}>{formatTHB(detail.exchange_credit)} / {formatTHB(detail.exchange_collect)}</DetailRow> : null}
              <DetailRow label={L("ซื้อเมื่อ / ผ่านมา", "Purchased / days", "购买/已过")}>{boughtAt(detail) ? new Date(boughtAt(detail)!).toLocaleDateString(dl) : "—"} · {detail.purchase_days ?? "—"} {L("วัน", "days", "天")}{detail.over_window ? <span className="text-warn"> · {L(`เกินนโยบาย (${detail.over_window_limit} วัน)`, `over window (${detail.over_window_limit}d)`, "超期")}{detail.over_window_reason ? ` — ${detail.over_window_reason}` : ""}</span> : null}</DetailRow>
              <DetailRow label={L("ใบลดหนี้ภายใน (อ้างอิง)", "Internal CN (ref.)", "内部贷项单（参考）")}>{detail.cn_no ?? "—"}</DetailRow>
              <DetailRow label={L("งานเอกสาร · OA · CN บัญชี", "Paperwork · OA · accounting CN", "单据·OA·会计贷项")}>{paperLabel(detail.paperwork_state ?? "none")} · {detail.oa_no ?? "—"} · {detail.ext_cn_no ?? "—"}</DetailRow>
              <DetailRow label="JST">{jstLabel(detail.jst_state)}</DetailRow>
              {detail.points_reversed ? <DetailRow label={L("หักแต้มคืน", "Points reversed", "扣回积分")}>{formatInt(detail.points_reversed)}</DetailRow> : null}
              {detail.decided_note ? <DetailRow label={L("หมายเหตุผู้อนุมัติ", "Approver note", "审批备注")}>{detail.decided_note}</DetailRow> : null}
            </div>
            <div className="rounded-2xl border border-line divide-y divide-line/60">
              {detail.items.map((i, n) => (
                <div key={n} className="px-3 py-2.5 text-[12.5px] flex items-start gap-2">
                  <div className="flex-1 min-w-0"><p className="font-medium">{i.name}</p><p className="font-mono text-[11px] text-muted">{i.sku}{i.serials.map((sn) => <a key={sn} href={`/admin/serials?sn=${encodeURIComponent(sn)}`} className="ml-1.5 text-brand hover:underline inline-flex items-center gap-0.5"><ScanLine size={10} />{sn}</a>)}</p><p className="text-[11px] text-muted">{condLabel(i.condition)}</p></div>
                  <span className="tnum">×{Number(i.qty)}</span><span className="tnum w-20 text-right">{formatTHB(i.line_total, false)}</span>
                </div>))}
              {detail.exchange.map((l) => (
                <div key={l.seq} className="px-3 py-2.5 text-[12.5px] flex items-start gap-2 bg-brand/5">
                  <RefreshCcw size={14} className="text-brand mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0"><p>{l.from_sku ? <>{l.from_sku}{l.from_serial ? <a href={`/admin/serials?sn=${encodeURIComponent(l.from_serial)}`} className="font-mono text-brand hover:underline"> ({l.from_serial})</a> : null} → </> : `${L("เพิ่ม", "added", "新增")} `}<b>{l.to_sku}</b>{(l.sold_serial ?? l.to_serial) ? <a href={`/admin/serials?sn=${encodeURIComponent((l.sold_serial ?? l.to_serial)!)}`} className="font-mono text-brand hover:underline"> ({l.sold_serial ?? l.to_serial})</a> : null}</p><p className="text-[11px] text-muted">{l.to_name}{l.to_order_item_id ? ` · ${L("ขายแล้ว", "sold", "已售")}` : ""}</p></div>
                  <span className={clsx("tnum", l.price_diff > 0 ? "text-coral" : "text-ok")}>{l.price_diff > 0 ? "+" : ""}{formatTHB(l.price_diff, false)}</span>
                </div>))}
            </div>
            {detail.photos ? (
              <div className="space-y-1.5"><p className="text-[12px] font-semibold flex items-center gap-1"><ImageIcon size={13} />{L("รูปสภาพสินค้า", "Condition photos", "商品照片")}</p>
                {photos === null ? <p className="text-[12px] text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : <div className="grid grid-cols-3 gap-2">{photos.map((p) => p.url ? <a key={p.id} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="" className="w-full aspect-square object-cover rounded-xl border border-line" /></a> : null)}</div>}
              </div>) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
