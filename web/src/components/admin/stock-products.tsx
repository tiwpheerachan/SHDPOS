"use client";
// =====================================================================
// สต๊อก › ภาพรวม › รายสินค้า
//   ยอดรวมแยกส่วน (พร้อมขาย/จอง/พักตรวจ/กันไว้) · การ์ดสถานะกดกรองได้ · รายการสินค้า (ตาราง/การ์ด) พร้อมเหตุผลและสิ่งที่ควรทำ
//   กางแถว = แยกรายสาขา + ปุ่มขอโอนจากสาขาที่มีเหลือ · กดชื่อ = ตามรอยสินค้า · กฎสถานะอยู่ที่ lib/stock-status
// =====================================================================
import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRightLeft, BookOpen, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleSlash, Clock, Download, EyeOff, Hourglass, Layers, LayoutGrid, List, Loader2, PackageX, Search, ShieldAlert, TrendingDown, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import type { TraceTarget } from "@/components/admin/stock-trace-drawer";
import type { StockProducts } from "@/lib/server/stock-products";
import { STOCK_STATUS_ORDER, type BranchOut, type StockStatus } from "@/lib/stock-status";

type Row = StockProducts["rows"][number];
export type ProductFilter = { q: string; status: StockStatus | "all"; brand: string; category: string; sort: "urgent" | "on_hand" | "sold" | "cover" | "age" | "value"; view: "table" | "cards" };
export const PRODUCT_FILTER: ProductFilter = { q: "", status: "all", brand: "", category: "", sort: "urgent", view: "table" };

const SEG = { available: "#2FA27B", reserved: "#8E7CC3", quarantine: "#D9A53B", held: "#94A3B8" };
const card = "rounded-2xl border border-line bg-surface";
const PAGE = 25;

function useStatusMeta() {
  const { L } = useI18n();
  return useMemo(() => ({
    check: { label: L("ต้องตรวจสอบ", "Needs checking", "需核查"), hint: L("ยอดติดลบ · SN หรือสมุดไม่ตรงยอด", "Negative, or serials/ledger don't match", "负数或 SN/流水不符"), icon: ShieldAlert, tone: "text-danger", bg: "bg-danger/10" },
    out: { label: L("หมด", "Out of stock", "缺货"), hint: L("ไม่มีของพร้อมขายที่ไหนเลย", "Nothing sellable anywhere", "各店均无可售"), icon: PackageX, tone: "text-danger", bg: "bg-danger/10" },
    low: { label: L("ต้องสั่งเพิ่ม", "Reorder", "需补货"), hint: L("ใกล้หมด และของในสาขาอื่นไม่พอ", "Running low; other branches can't cover", "即将缺货且他店不足"), icon: TrendingDown, tone: "text-warn", bg: "bg-warn/12" },
    move: { label: L("ควรโอนช่วย", "Transfer", "建议调拨"), hint: L("บางสาขาขาด แต่สาขาอื่นมีเหลือ", "Short at a branch, spare at another", "部分门店缺、他店有余"), icon: ArrowRightLeft, tone: "text-brand", bg: "bg-brand/10" },
    blocked: { label: L("มีของ ยังไม่เปิดขาย", "Not on sale yet", "有货未开售"), hint: L("สินค้ายังปิดขายอยู่ หน้าร้านขายไม่ได้", "Product is inactive, stores can't sell it", "商品未启用，门店无法销售"), icon: EyeOff, tone: "text-warn", bg: "bg-warn/12" },
    aged: { label: L("ค้างสต๊อก", "Aged", "滞销"), hint: L("อยู่นานเกิน 90 วันและขายช้า", "Over 90 days and slow", "超90天且滞销"), icon: Hourglass, tone: "text-warn", bg: "bg-warn/12" },
    over: { label: L("มีมากเกิน", "Overstocked", "库存过多"), hint: L("พอขายเกิน 120 วัน", "Over 120 days of cover", "可售超120天"), icon: Layers, tone: "text-muted", bg: "bg-surface2" },
    nosale: { label: L("ยังไม่มียอดขาย", "No sales", "暂无销售"), hint: L("เปิดขายแล้ว แต่ไม่ขายในช่วงที่เลือก", "On sale but none sold in the period", "已开售但期内无销量"), icon: CircleSlash, tone: "text-muted", bg: "bg-surface2" },
    ok: { label: L("ปกติ", "Healthy", "正常"), hint: L("มีของพอขาย", "Enough stock", "库存充足"), icon: CircleCheck, tone: "text-ok", bg: "bg-ok/10" },
    idle: { label: L("ไม่มีของ · ไม่ได้ขาย", "Inactive, no stock", "无库存未销售"), hint: "", icon: CircleSlash, tone: "text-muted", bg: "bg-surface2" },
  }), [L]);
}

const segs = (r: { on_hand: number; available: number; quarantine: number; held: number }) => {
  const a = Math.max(0, r.available), q = Math.max(0, r.quarantine), h = Math.max(0, r.held);
  return { available: a, reserved: Math.max(0, r.on_hand - a - q - h), quarantine: q, held: h };
};

function StockBar({ r, className = "h-2" }: { r: Parameters<typeof segs>[0]; className?: string }) {
  const s = segs(r), t = s.available + s.reserved + s.quarantine + s.held;
  return <div className={`flex w-full gap-px rounded-full overflow-hidden bg-surface2 ${className}`}>{t > 0 ? (Object.keys(SEG) as (keyof typeof SEG)[]).map((k) => (s[k] > 0 ? <span key={k} style={{ width: `${(s[k] / t) * 100}%`, minWidth: 3, background: SEG[k] }} /> : null)) : null}</div>;
}
function Spark({ v }: { v: number[] }) {
  const m = Math.max(...v);
  if (!m) return null;
  return <span className="inline-flex items-end gap-px h-5" aria-hidden>{v.map((x, i) => <span key={i} className={`w-[4px] rounded-sm ${x ? "bg-brand/70" : "bg-line"}`} style={{ height: x ? `${Math.max(20, (x / m) * 100)}%` : 2 }} />)}</span>;
}

export function StockProductList({ branch, days, tick, f, setF, onTrace, onLedger }: { branch: string; days: number; tick: number; f: ProductFilter; setF: (f: ProductFilter) => void; onTrace: (t: TraceTarget) => void; onLedger: (f: { product?: { id: string; label: string }; branch?: string }) => void }) {
  const { L, locale } = useI18n();
  const M = useStatusMeta();
  const { employee } = useSession();
  const canMove = can(employee, "transfer.request"), canProduct = can(employee, "product.view");
  const [d, setD] = useState<StockProducts | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null), [page, setPage] = useState(0);
  const set = (p: Partial<ProductFilter>) => { setF({ ...f, ...p }); setPage(0); };
  useEffect(() => {
    let alive = true; setBusy(true); setErr("");
    void fetch(`/api/admin/stock-report?kind=products&days=${days}${branch ? `&branch=${branch}` : ""}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j.empty ? { ...j, rows: [], branches: [], days, cost: false } : j); })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [branch, days, tick]);
  useEffect(() => { setPage(0); setOpen(null); }, [branch, days, f.status, f.q]);

  const code = useMemo(() => new Map((d?.branches ?? []).map((b) => [b.id, b])), [d]);
  // ค้นหา/แบรนด์/หมวด มีผลกับการ์ดสถานะด้วย · สถานะกรองเฉพาะรายการ
  const base = useMemo(() => {
    const w = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (d?.rows ?? []).filter((r) => (!f.brand || r.brand === f.brand) && (!f.category || r.category === f.category) && w.every((x) => `${r.sku} ${r.name} ${r.brand} ${r.category}`.toLowerCase().includes(x)));
  }, [d, f.q, f.brand, f.category]);
  const stat = useMemo(() => { const m = {} as Record<StockStatus, { n: number; qty: number }>; for (const s of STOCK_STATUS_ORDER) m[s] = { n: 0, qty: 0 }; for (const r of base) { m[r.status].n++; m[r.status].qty += r.on_hand; } return m; }, [base]);
  const list = useMemo(() => {
    const x = base.filter((r) => (f.status === "all" ? r.status !== "idle" : r.status === f.status)), last = Number.MAX_SAFE_INTEGER;
    const by: Record<ProductFilter["sort"], (a: Row, b: Row) => number> = {
      urgent: (a, b) => STOCK_STATUS_ORDER.indexOf(a.status) - STOCK_STATUS_ORDER.indexOf(b.status) || b.need - a.need || b.on_hand - a.on_hand,
      on_hand: (a, b) => b.on_hand - a.on_hand, sold: (a, b) => b.sold - a.sold, cover: (a, b) => (a.cover ?? last) - (b.cover ?? last), age: (a, b) => (b.oldest_days ?? -1) - (a.oldest_days ?? -1), value: (a, b) => (b.value ?? 0) - (a.value ?? 0) };
    return [...x].sort((a, b) => by[f.sort](a, b) || a.sku.localeCompare(b.sku));
  }, [base, f.status, f.sort]);

  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <div className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /> {L("กำลังโหลด…", "Loading…", "加载中…")}</div>;

  const sum = (g: (r: Row) => number) => base.reduce((s, r) => s + g(r), 0);
  const tot = { on_hand: sum((r) => r.on_hand), available: sum((r) => r.available), quarantine: sum((r) => r.quarantine), held: sum((r) => r.held), transit: sum((r) => r.transit), sold: sum((r) => r.sold), short: sum((r) => r.short) };
  const T = segs(tot), inStock = base.filter((r) => r.on_hand > 0).length, valued = base.filter((r) => r.value != null), noCost = base.filter((r) => r.no_cost).length;
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), pg = Math.min(page, pages - 1), shown = list.slice(pg * PAGE, (pg + 1) * PAGE);
  const opts = (key: "brand" | "category") => [...d.rows.reduce((m, r) => (r[key] ? m.set(r[key], (m.get(r[key]) ?? 0) + 1) : m), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const day = (n: number) => (n >= 10 ? formatInt(Math.round(n)) : (Math.round(n * 10) / 10).toString());
  const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");
  const bc = (id: string | null) => (id ? code.get(id)?.code ?? "" : "");
  const moveUrl = (r: Row, b: BranchOut) => `/admin/transfers?request=1&to=${b.branch_id}${b.from ? `&from=${b.from}` : ""}&product=${r.product_id}&qty=${Math.max(1, Math.round(b.from_qty || b.need))}`;
  const why = (b: BranchOut) => b.need_reason === "oversold" ? L(`จองเกินของ ${formatInt(-b.available)} ชิ้น`, `${formatInt(-b.available)} over-reserved`, `超预留 ${formatInt(-b.available)}`) : b.need_reason === "cover" ? L(`พอขายอีก ${day(b.cover ?? 0)} วัน`, `${day(b.cover ?? 0)} days left`, `可售 ${day(b.cover ?? 0)} 天`) : L(`ถึงจุดสั่งซื้อ (${b.reorder_point})`, `At reorder point (${b.reorder_point})`, `达补货点 (${b.reorder_point})`);
  const issueText = (i: string) => ({ negative: L("ยอดติดลบ", "Negative stock", "负库存"), serial: L("จำนวน SN ไม่เท่ายอดคงเหลือ", "Serial count ≠ on hand", "SN 数量与库存不符"), ledger: L("สมุดเข้า-ออกไม่ตรงยอด", "Ledger ≠ on hand", "流水与库存不符") } as Record<string, string>)[i];
  /** ประโยคเดียว: เพราะอะไร + ควรทำอะไร */
  const advise = (r: Row): string => {
    const n = r.branches.find((b) => b.need > 0);
    if (r.status === "check") { const b = r.branches.find((x) => x.issues.length)!; return `${bc(b.branch_id)}: ${b.issues.map(issueText).join(" · ")}${b.issues.includes("serial") ? ` (SN ${formatInt(b.serials ?? 0)} / ${formatInt(b.on_hand)})` : ""}`; }
    if (n) return n.from ? L(`${bc(n.branch_id)} ${why(n)} → โอนจาก ${bc(n.from)} ${formatInt(n.from_qty)} ชิ้น`, `${bc(n.branch_id)}: ${why(n)} → move ${formatInt(n.from_qty)} from ${bc(n.from)}`, `${bc(n.branch_id)} ${why(n)} → 从 ${bc(n.from)} 调 ${formatInt(n.from_qty)}`) : L(`${bc(n.branch_id)} ${why(n)} → สั่งเพิ่ม ${formatInt(r.need)} ชิ้น`, `${bc(n.branch_id)}: ${why(n)} → order ${formatInt(r.need)}`, `${bc(n.branch_id)} ${why(n)} → 补 ${formatInt(r.need)}`);
    if (r.status === "blocked") return r.price > 0 ? L("ตรวจข้อมูลแล้วเปิดขาย", "Review and activate", "核对后开售") : L("ยังไม่มีราคา → ตั้งราคาแล้วเปิดขาย", "No price → set one and activate", "未定价 → 定价后开售");
    if (r.status === "aged") return L(`อยู่มา ${r.oldest_days} วัน → ทำโปรหรือย้ายสาขา`, `${r.oldest_days} days old → promote or move`, `已 ${r.oldest_days} 天 → 促销或调拨`);
    if (r.status === "over") return L(`พอขายอีก ${day(r.cover!)} วัน → ชะลอการสั่ง`, `${day(r.cover!)} days of cover → pause ordering`, `可售 ${day(r.cover!)} 天 → 暂缓订货`);
    if (r.status === "nosale") return r.available <= 0 ? L("ของทั้งหมดติดจอง/พักตรวจ", "All reserved or in quarantine", "全部预留或待检") : L(`ไม่มียอดขายใน ${days} วัน`, `No sales in ${days} days`, `${days} 天无销售`);
    if (r.status === "out") return L("ไม่มีของพร้อมขาย → สั่งเพิ่ม", "Nothing sellable → order more", "无可售 → 补货");
    return r.cover != null ? L(`พอขายอีก ${day(r.cover)} วัน`, `${day(r.cover)} days of cover`, `可售 ${day(r.cover)} 天`) : "";
  };
  const action = (r: Row) => {
    const n = r.branches.find((b) => b.need > 0 && b.from), cls = "h-7 px-2.5 rounded-lg text-[11.5px] inline-flex items-center gap-1 whitespace-nowrap";
    if (n && canMove) return <Link href={moveUrl(r, n)} className={`${cls} bg-brand text-white`}><ArrowRightLeft size={12} />{L("ขอโอน", "Transfer", "调拨")}</Link>;
    if (r.status === "blocked" && canProduct) return <Link href={`/admin/products?q=${encodeURIComponent(r.sku)}`} className={`${cls} border border-line hover:bg-surface2`}>{L("ไปเปิดขาย", "Activate", "去开售")}</Link>;
    if (r.status === "check") return <button onClick={() => onLedger({ product: { id: r.product_id, label: `${r.sku} · ${r.name}` }, ...(branch ? { branch } : {}) })} className={`${cls} border border-line hover:bg-surface2`}><BookOpen size={12} />{L("ดูสมุด", "Ledger", "流水")}</button>;
    return null;
  };
  const badge = (s: StockStatus) => { const I = M[s].icon; return <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${M[s].bg} ${M[s].tone}`}><I size={11} />{M[s].label}</span>; };
  const barTip = (r: Row) => { const s = segs(r); return [`${L("พร้อมขาย", "Available", "可售")} ${formatInt(s.available)}`, `${L("จอง", "Reserved", "预留")} ${formatInt(s.reserved)}`, `${L("พักตรวจ", "Quarantine", "待检")} ${formatInt(s.quarantine)}`, `${L("กันไว้", "Held", "锁定")} ${formatInt(s.held)}`].join(" · "); };
  const trace = (r: Row) => onTrace({ kind: "product", id: r.product_id, label: r.sku });
  const xls = () => downloadExcel(stampFilename("stock-products"), [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "brand", label: L("แบรนด์", "Brand", "品牌") }, { key: "category", label: L("หมวด", "Category", "类别") },
    { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: Row) => M[r.status].label }, { key: "advice", label: L("คำแนะนำ", "Advice", "建议"), map: (r: Row) => advise(r) }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") },
    { key: "reserved", label: L("จอง", "Reserved", "预留") }, { key: "quarantine", label: L("พักตรวจ", "Quarantine", "待检") }, { key: "held", label: L("กันไว้", "Held", "锁定") }, { key: "transit", label: L("ระหว่างทาง", "In transit", "在途") }, { key: "sold", label: L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`) },
    { key: "cover", label: L("พอขาย (วัน)", "Cover (days)", "可售天数"), map: (r: Row) => (r.cover == null ? "" : Math.round(r.cover * 10) / 10) }, { key: "need", label: L("ควรเติม", "Need", "需补") }, { key: "oldest_days", label: L("อายุ (วัน)", "Age (days)", "库龄") },
    ...(d.cost ? [{ key: "value", label: L("มูลค่าตามทุน", "Value at cost", "成本价值"), map: (r: Row) => r.value ?? "" }] : []), { key: "branches", label: L("แยกสาขา", "By branch", "按门店"), map: (r: Row) => r.branches.map((b) => `${bc(b.branch_id)} ${b.on_hand}`).join(" · ") }], list);

  const sel = "h-9 px-2.5 rounded-xl border border-line bg-surface text-[12.5px] max-w-[190px]";
  const th = "px-3 py-2 text-[11.5px] font-semibold text-left whitespace-nowrap";
  const branchTable = (r: Row) => (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[820px] text-[12px]">
        <thead className="text-muted border-b border-line"><tr>{[L("สาขา", "Branch", "门店"), L("คงเหลือ", "On hand", "在库"), L("พร้อมขาย", "Available", "可售"), L("จองโอน", "Resv. transfer", "调拨预留"), L("จองออเดอร์", "Resv. orders", "订单预留"), L("ระหว่างทาง", "Transit", "在途"), L("พักตรวจ", "Quar.", "待检"), L("กันไว้", "Held", "锁定"), L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`), L("พอขาย", "Cover", "可售天"), L("ควรทำ", "Action", "建议")].map((h, i) => <th key={i} className={`px-2.5 py-1.5 font-medium whitespace-nowrap ${i && i < 10 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line/60">{r.branches.map((b) => (
          <tr key={b.branch_id}>
            <td className="px-2.5 py-1.5"><button onClick={() => onTrace({ kind: "branch", id: b.branch_id, label: bc(b.branch_id) })} className="font-semibold hover:text-brand">{bc(b.branch_id)}</button> <span className="text-muted">{code.get(b.branch_id)?.name}</span></td>
            <td className={`px-2.5 text-right tnum font-semibold ${b.on_hand < 0 ? "text-danger" : ""}`}>{formatInt(b.on_hand)}</td><td className={`px-2.5 text-right tnum ${b.available < 0 ? "text-danger font-semibold" : "text-ok"}`}>{formatInt(b.available)}</td>
            {[b.reserved, b.reserved_order, b.otwo, b.quarantine, b.held].map((v, i) => <td key={i} className={`px-2.5 text-right tnum ${v ? "" : "text-muted/40"}`}>{formatInt(v)}</td>)}
            <td className="px-2.5 text-right tnum">{formatInt(b.sold)}</td><td className="px-2.5 text-right tnum whitespace-nowrap">{b.cover == null ? "—" : L(`${day(b.cover)} วัน`, `${day(b.cover)}d`, `${day(b.cover)}天`)}</td>
            <td className="px-2.5 py-1.5">{b.issues.length ? <span className="text-danger">{b.issues.map(issueText).join(" · ")} </span> : null}
              {b.need > 0 ? <span className="inline-flex flex-wrap items-center gap-1.5"><span className="text-warn">{why(b)} · {L(`ควรเติม ${formatInt(b.need)}`, `need ${formatInt(b.need)}`, `需补 ${formatInt(b.need)}`)}</span>
                {b.from && canMove ? <Link href={moveUrl(r, b)} className="h-6 px-2 rounded-md bg-brand text-white text-[11px] inline-flex items-center gap-1 whitespace-nowrap"><ArrowRightLeft size={11} />{L(`โอนจาก ${bc(b.from)} ${formatInt(b.from_qty)}`, `${formatInt(b.from_qty)} from ${bc(b.from)}`, `从 ${bc(b.from)} 调 ${formatInt(b.from_qty)}`)}</Link> : null}</span>
                : !b.issues.length ? <span className="text-muted">—</span> : null}</td>
          </tr>))}</tbody>
      </table></div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
        <span>{L("เข้า", "In", "入")} <b className="text-ok tnum">+{formatInt(r.qty_in)}</b> · {L("ออก", "Out", "出")} <b className="text-danger tnum">−{formatInt(r.qty_out)}</b> ({L(`${days} วัน`, `${days} days`, `${days} 天`)})</span>
        <span>{L("ขายล่าสุด", "Last sale", "最近销售")} {dt(r.last_sale)}</span><span>{L("เคลื่อนไหวล่าสุด", "Last movement", "最近变动")} {dt(r.last_move)}</span>{r.price > 0 ? <span>{L("ราคา", "Price", "售价")} {formatTHB(r.price, false)}</span> : null}
        <button onClick={() => trace(r)} className="ml-auto text-brand hover:underline">{L("ดูที่มาและ SN ทั้งหมด", "Full trail & serials", "完整追溯与SN")}</button>
        <button onClick={() => onLedger({ product: { id: r.product_id, label: `${r.sku} · ${r.name}` } })} className="text-brand hover:underline">{L("สมุดเข้า-ออก", "Ledger", "流水")}</button>
      </div>
    </div>);

  return (
    <div className="space-y-4">
      {/* ยอดรวม */}
      <section data-guide="stock-kpis" className={`${card} p-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center`}>
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3"><span className="text-[12px] text-muted">{L("คงเหลือทั้งหมด", "Total on hand", "总库存")}</span><b className="text-[28px] leading-none tnum">{formatInt(tot.on_hand)}</b><span className="text-[12px] text-muted">{L(`ชิ้น · ${formatInt(inStock)} รายการสินค้า · ${d.branches.length} สาขา`, `units · ${formatInt(inStock)} products · ${d.branches.length} branches`, `件 · ${formatInt(inStock)} 商品 · ${d.branches.length} 门店`)}</span></div>
          <StockBar r={tot} className="h-3 mt-3" />
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2.5 text-[12px]">{([["available", L("พร้อมขาย", "Available", "可售")], ["reserved", L("จองแล้ว", "Reserved", "预留")], ["quarantine", L("พักตรวจ", "Quarantine", "待检")], ["held", L("กันไว้", "Held", "锁定")]] as const).map(([k, t]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: SEG[k] }} /><span className="text-muted">{t}</span><b className="tnum">{formatInt(T[k])}</b></span>)}</div>
          {tot.short > 0 ? <p className="mt-2 text-[12px] text-danger inline-flex items-center gap-1.5"><AlertTriangle size={13} />{L(`จองเกินของที่มี ${formatInt(tot.short)} ชิ้น — ดูในสินค้าที่ควรโอน/สั่งเพิ่ม`, `${formatInt(tot.short)} units reserved beyond stock — see Transfer / Reorder`, `超预留 ${formatInt(tot.short)} 件`)}</p> : null}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <Mini label={L(`ขายสุทธิ ${days} วัน`, `Net sold, ${days} days`, `${days}天净销量`)} value={formatInt(tot.sold)} sub={L("ขาย หักรับคืน", "sales less returns", "销售减退货")} />
          <Mini label={L("ระหว่างทาง", "In transit", "在途")} value={formatInt(tot.transit)} sub={L("โอนออกแล้ว ยังไม่ถึง", "sent, not received", "已发未收")} />
          {d.cost ? <Mini label={L("มูลค่าตามทุน", "Value at cost", "成本价值")} value={valued.length ? formatTHB(valued.reduce((s, r) => s + (r.value ?? 0), 0), false) : "—"} sub={noCost ? L(`ยังไม่มีต้นทุน ${formatInt(noCost)} รายการ`, `${formatInt(noCost)} without cost`, `${formatInt(noCost)} 项无成本`) : L("ครบทุกรายการ", "all costed", "成本齐全")} warn={noCost > 0} /> : null}
        </div>
      </section>

      {/* สถานะ — กดกรอง */}
      <div data-guide="stock-status" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-9 gap-2.5">{STOCK_STATUS_ORDER.filter((s) => s !== "idle").map((s) => { const m = M[s], I = m.icon, on = f.status === s, n = stat[s].n; return (
        <button key={s} onClick={() => set({ status: on ? "all" : s })} aria-pressed={on} title={m.hint} className={`text-left rounded-2xl border px-3 py-2.5 transition ${on ? "border-brand ring-2 ring-brand/20 bg-brand/[0.04]" : "border-line bg-surface hover:border-ink/25"} ${n || on ? "" : "opacity-50"}`}>
          <span className="flex items-center gap-1.5"><span className={`h-6 w-6 rounded-lg grid place-items-center ${m.bg} ${m.tone}`}><I size={13} /></span><b className={`text-[18px] tnum leading-none ${n ? m.tone : "text-muted"}`}>{formatInt(n)}</b></span>
          <span className="block mt-1.5 text-[12px] font-medium leading-tight">{m.label}</span><span className="block text-[10.5px] text-muted leading-snug line-clamp-2">{m.hint}</span>
        </button>); })}</div>

      {/* รายการสินค้า */}
      <section data-guide="stock-product-list" className={`${card} overflow-hidden`}>
        <div className="p-3 flex flex-wrap items-center gap-2 border-b border-line">
          <div className="relative flex-1 min-w-[200px] max-w-[340px]"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={L("ค้นหาสินค้า SKU แบรนด์", "Search product, SKU, brand", "搜索商品、SKU、品牌")} className="h-9 w-full pl-8 pr-8 rounded-xl border border-line bg-surface text-[12.5px]" />{f.q ? <button onClick={() => set({ q: "" })} aria-label={L("ล้าง", "Clear", "清除")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><X size={14} /></button> : null}</div>
          <select value={f.brand} onChange={(e) => set({ brand: e.target.value })} className={sel} aria-label={L("แบรนด์", "Brand", "品牌")}><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{opts("brand").map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}</select>
          {opts("category").length > 1 ? <select value={f.category} onChange={(e) => set({ category: e.target.value })} className={sel} aria-label={L("หมวด", "Category", "类别")}><option value="">{L("ทุกหมวด", "All categories", "全部类别")}</option>{opts("category").map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}</select> : null}
          <select value={f.sort} onChange={(e) => set({ sort: e.target.value as ProductFilter["sort"] })} className={sel} aria-label={L("เรียงตาม", "Sort", "排序")}>
            <option value="urgent">{L("เรียง: ด่วนก่อน", "Sort: most urgent", "排序：紧急优先")}</option><option value="on_hand">{L("เรียง: คงเหลือมากสุด", "Sort: on hand", "排序：库存最多")}</option><option value="sold">{L("เรียง: ขายดีสุด", "Sort: best selling", "排序：销量")}</option><option value="cover">{L("เรียง: ใกล้หมดก่อน", "Sort: least cover", "排序：可售天数")}</option><option value="age">{L("เรียง: อยู่นานสุด", "Sort: oldest", "排序：库龄")}</option>{d.cost ? <option value="value">{L("เรียง: มูลค่าสูงสุด", "Sort: value", "排序：价值")}</option> : null}</select>
          {f.status !== "all" ? <button onClick={() => set({ status: "all" })} className="inline-flex items-center gap-1">{badge(f.status)}<X size={12} className="text-muted" /></button> : null}
          <span className="ml-auto text-[12px] text-muted tnum inline-flex items-center gap-1.5">{busy ? <Loader2 size={13} className="animate-spin" /> : null}{L(`${formatInt(list.length)} รายการ`, `${formatInt(list.length)} items`, `${formatInt(list.length)} 项`)}</span>
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{([["table", List, L("ตาราง", "Table", "表格")], ["cards", LayoutGrid, L("การ์ด", "Cards", "卡片")]] as const).map(([v, I, t]) => <button key={v} onClick={() => set({ view: v })} title={t} aria-label={t} aria-pressed={f.view === v} className={`h-8 w-8 grid place-items-center rounded-[10px] ${f.view === v ? "bg-surface shadow-sm" : "text-muted"}`}><I size={14} /></button>)}</div>
          <button onClick={xls} disabled={!list.length} className="h-9 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1 disabled:opacity-40"><Download size={12} />Excel</button>
          <OpenInSheetButton size="sm" from={xls} disabled={!list.length} title={L("สต๊อกรายสินค้า", "Stock by product", "商品库存")} />
        </div>

        {!list.length ? <p className="py-14 text-center text-[13px] text-muted">{d.rows.length ? L("ไม่พบสินค้าตามตัวกรองนี้", "No products match these filters", "无匹配商品") : L("ยังไม่มีสต๊อกในสาขาที่เลือก", "No stock at the selected branches", "所选门店暂无库存")}</p>
        : f.view === "table" ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-[12.5px]">
            <thead className="bg-brand text-white"><tr><th className="w-8" /><th className={th}>{L("สินค้า", "Product", "商品")}</th><th className={th}>{L("สถานะ และสิ่งที่ควรทำ", "Status & next step", "状态与建议")}</th><th className={`${th} w-[150px]`}>{L("คงเหลือ", "On hand", "在库")}</th><th className={`${th} text-right`}>{L("พร้อมขาย", "Available", "可售")}</th><th className={`${th} text-right`}>{L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`)}</th><th className={`${th} text-right`}>{L("พอขาย", "Cover", "可售天数")}</th><th className={`${th} text-right`}>{L("อายุ", "Age", "库龄")}</th>{d.cost ? <th className={`${th} text-right`}>{L("มูลค่า", "Value", "价值")}</th> : null}<th className={th}>{L("อยู่ที่", "Where", "所在")}</th></tr></thead>
            <tbody>{shown.map((r) => { const o = open === r.product_id, at = r.branches.filter((b) => b.on_hand !== 0); return (
              <Fragment key={r.product_id}>
                <tr onClick={() => setOpen(o ? null : r.product_id)} className={`border-t border-line/70 cursor-pointer ${o ? "bg-surface2/50" : "hover:bg-surface2/50"}`}>
                  <td className="pl-2 text-muted"><button aria-expanded={o} aria-label={L("ดูรายสาขา", "Show branches", "查看门店")} className="p-1">{o ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button></td>
                  <td className="px-3 py-2 max-w-[300px]"><div className="flex items-center gap-2.5">
                    <span className="h-11 w-11 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={16} /></span>
                    <span className="min-w-0"><button onClick={(e) => { e.stopPropagation(); trace(r); }} className="block max-w-full truncate font-medium text-left hover:text-brand" translate="no" title={r.name}>{r.name || r.sku}</button><span className="block text-[11px] text-muted truncate" translate="no">{r.brand ? `${r.brand} · ` : ""}<span className="font-mono">{r.sku}</span></span></span></div></td>
                  <td className="px-3 py-2"><div className="flex items-center gap-2"><span className="min-w-0">{badge(r.status)}<span className="block mt-0.5 text-[11.5px] text-muted max-w-[270px]">{advise(r)}</span></span><span className="ml-auto" onClick={(e) => e.stopPropagation()}>{action(r)}</span></div></td>
                  <td className="px-3 py-2" title={barTip(r)}><b className={`tnum ${r.on_hand < 0 ? "text-danger" : ""}`}>{formatInt(r.on_hand)}</b><StockBar r={r} className="h-1.5 mt-1" /></td>
                  <td className={`px-3 py-2 text-right tnum font-semibold ${r.available > 0 ? "text-ok" : "text-danger"}`}>{formatInt(r.available)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap"><span className="inline-flex items-end gap-2"><Spark v={r.spark} /><span className={`tnum ${r.sold ? "" : "text-muted/50"}`}>{formatInt(r.sold)}</span></span></td>
                  <td className="px-3 py-2 text-right tnum whitespace-nowrap">{r.cover == null ? <span className="text-muted/50">—</span> : L(`${day(r.cover)} วัน`, `${day(r.cover)}d`, `${day(r.cover)}天`)}</td>
                  <td className="px-3 py-2 text-right tnum whitespace-nowrap text-muted">{r.oldest_days == null ? "—" : L(`${r.oldest_days} วัน`, `${r.oldest_days}d`, `${r.oldest_days}天`)}</td>
                  {d.cost ? <td className="px-3 py-2 text-right tnum">{r.value == null ? <span className="text-muted/50" title={L("ยังไม่มีต้นทุน", "No cost set", "无成本")}>—</span> : formatTHB(r.value, false)}</td> : null}
                  <td className="px-3 py-2 text-[11.5px] text-muted whitespace-nowrap">{at.length ? <>{at.slice(0, 2).map((b) => `${bc(b.branch_id)} ${formatInt(b.on_hand)}`).join(" · ")}{at.length > 2 ? ` +${at.length - 2}` : ""}</> : "—"}</td>
                </tr>
                {o ? <tr className="bg-surface2/50"><td /><td colSpan={d.cost ? 9 : 8} className="px-3 pb-3">{branchTable(r)}</td></tr> : null}
              </Fragment>); })}</tbody>
          </table></div>
        ) : (
          <div className="p-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">{shown.map((r) => (
            <article key={r.product_id} className="rounded-2xl border border-line p-3 flex flex-col gap-2.5">
              <button onClick={() => trace(r)} className="flex gap-3 text-left group"><span className="h-16 w-16 rounded-xl overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={20} /></span><span className="min-w-0"><span className="text-[13px] font-medium leading-snug line-clamp-2 group-hover:text-brand" translate="no">{r.name || r.sku}</span><span className="block text-[11px] text-muted truncate" translate="no">{r.brand ? `${r.brand} · ` : ""}{r.sku}</span></span></button>
              <div title={barTip(r)}><div className="flex items-baseline gap-1.5"><b className={`text-[20px] tnum leading-none ${r.available > 0 ? "text-ok" : "text-danger"}`}>{formatInt(r.available)}</b><span className="text-[11.5px] text-muted">{L(`พร้อมขาย จาก ${formatInt(r.on_hand)}`, `available of ${formatInt(r.on_hand)}`, `可售 / 共 ${formatInt(r.on_hand)}`)}</span><span className="ml-auto"><Spark v={r.spark} /></span></div><StockBar r={r} className="h-1.5 mt-2" /></div>
              <p className="text-[11.5px] text-muted flex flex-wrap gap-x-3"><span>{L(`ขาย ${formatInt(r.sold)}`, `Sold ${formatInt(r.sold)}`, `销 ${formatInt(r.sold)}`)}</span>{r.cover != null ? <span>{L(`พอขาย ${day(r.cover)} วัน`, `${day(r.cover)}d cover`, `可售 ${day(r.cover)} 天`)}</span> : null}{r.oldest_days != null ? <span className="inline-flex items-center gap-1"><Clock size={11} />{L(`${r.oldest_days} วัน`, `${r.oldest_days}d`, `${r.oldest_days}天`)}</span> : null}</p>
              <div className="mt-auto pt-2 border-t border-line/70 flex items-end gap-2"><span className="min-w-0">{badge(r.status)}<span className="block mt-1 text-[11.5px] text-muted">{advise(r)}</span></span><span className="ml-auto">{action(r)}</span></div>
            </article>))}</div>
        )}
        {pages > 1 ? <div className="flex items-center justify-end gap-1.5 px-3 py-2 border-t border-line text-[12px] text-muted"><span className="tnum mr-1">{formatInt(pg * PAGE + 1)}–{formatInt(Math.min(list.length, (pg + 1) * PAGE))} / {formatInt(list.length)}</span><button disabled={!pg} onClick={() => setPage(pg - 1)} aria-label={L("ก่อนหน้า", "Previous", "上一页")} className="h-8 w-8 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronLeft size={14} /></button><button disabled={pg + 1 >= pages} onClick={() => setPage(pg + 1)} aria-label={L("ถัดไป", "Next", "下一页")} className="h-8 w-8 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronRight size={14} /></button></div> : null}
      </section>
    </div>
  );
}

function Mini({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return <div className="rounded-xl bg-surface2/60 px-3 py-2.5"><p className="text-[11.5px] text-muted">{label}</p><p className="text-[18px] font-bold tnum leading-tight">{value}</p><p className={`text-[10.5px] ${warn ? "text-warn" : "text-muted"}`}>{sub}</p></div>;
}
