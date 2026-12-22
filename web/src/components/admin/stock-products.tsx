"use client";
// =====================================================================
// สต๊อก › รายสินค้า (ใช้ทั้งแท็บภาพรวม และหน้าของสาขาเดียว)
//   ยอดรวมแยกส่วน · การ์ดสถานะกดกรองได้ · ตารางคอลัมน์มาตรฐาน (เรียง/กรอง/ซ่อนที่หัวคอลัมน์) หรือการ์ด
//   กดสินค้า = แผงขวา (stock-product-drawer) · กฎสถานะอยู่ที่ lib/stock-status
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRightLeft, BookOpen, Clock, Copy, Download, LayoutGrid, List, Loader2, PanelRightOpen, ScanLine, Search, X as Close } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { XTable, type XCol } from "@/components/admin/xtable";
import { copyText } from "@/components/admin/xgrid";
import type { StockProducts } from "@/lib/server/stock-products";
import { coverBucket, STOCK_STATUS_ORDER, type StockStatus } from "@/lib/stock-status";
import { refOf, SEG, segs, Spark, StatusBadge, StockBar, useBuckets, useStatusMeta, useStockText, type ProductFilter, type ProductRef, type Row } from "@/components/admin/stock-ui";

const card = "rounded-2xl border border-line bg-surface";

/** ปุ่มลงมือทำของสินค้า 1 ตัว — ขอโอน / ไปเปิดขาย / ดูสมุด */
export function StockAction({ r, X, onLedger }: { r: Row; X: ReturnType<typeof useStockText>; onLedger: (p: ProductRef) => void }) {
  const { L } = useI18n(), { employee } = useSession();
  const n = X.target(r), cls = "h-7 px-2.5 rounded-lg text-[11.5px] inline-flex items-center gap-1 whitespace-nowrap";
  if (r.status !== "check" && n && can(employee, "transfer.request")) return <Link href={X.moveUrl(r, n)} className={`${cls} bg-brand text-white`}><ArrowRightLeft size={12} />{L("ขอโอน", "Transfer", "调拨")}</Link>;
  if (r.status === "blocked" && can(employee, "product.view")) return <Link href={`/admin/products?q=${encodeURIComponent(r.sku)}`} className={`${cls} border border-line hover:bg-surface2`}>{L("ไปเปิดขาย", "Activate", "去开售")}</Link>;
  if (r.status === "check") return <button onClick={() => onLedger(refOf(r))} className={`${cls} border border-line hover:bg-surface2`}><BookOpen size={12} />{L("ดูสมุด", "Ledger", "流水")}</button>;
  return null;
}

export function StockProductList({ d, rows, branch, days, busy, f, setF, onOpen, onSerials, onLedger }: { d: StockProducts; rows: Row[]; branch: string; days: number; busy: boolean; f: ProductFilter; setF: (f: ProductFilter) => void; onOpen: (id: string, ids: string[]) => void; onSerials: (p: ProductRef) => void; onLedger: (p: ProductRef) => void }) {
  const { L } = useI18n();
  const M = useStatusMeta(), B = useBuckets(), X = useStockText(d, days, branch);
  const [limit, setLimit] = useState(40);
  const set = (p: Partial<ProductFilter>) => setF({ ...f, ...p });
  useEffect(() => setLimit(40), [f, branch]);

  // ค้นหา/แบรนด์/หมวด/ช่วง มีผลกับการ์ดสถานะด้วย · สถานะกรองเฉพาะรายการ
  const base = useMemo(() => {
    const w = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => (!f.brand || r.brand === f.brand) && (!f.category || r.category === f.category) && (!f.cover || (r.status !== "idle" && coverBucket(r) === f.cover)) && (f.age < 0 || X.own(r).some((b) => (b.age?.[f.age] ?? 0) > 0)) && w.every((x) => `${r.sku} ${r.name} ${r.brand} ${r.category}`.toLowerCase().includes(x)));
  }, [rows, f.q, f.brand, f.category, f.cover, f.age, X]);
  const stat = useMemo(() => { const m = {} as Record<StockStatus, { n: number; qty: number }>; for (const s of STOCK_STATUS_ORDER) m[s] = { n: 0, qty: 0 }; for (const r of base) { m[r.status].n++; m[r.status].qty += r.on_hand; } return m; }, [base]);
  const list = useMemo(() => {
    const x = base.filter((r) => (f.status === "all" ? r.status !== "idle" : r.status === f.status)), last = Number.MAX_SAFE_INTEGER;
    const by: Record<ProductFilter["sort"], (a: Row, b: Row) => number> = {
      urgent: (a, b) => STOCK_STATUS_ORDER.indexOf(a.status) - STOCK_STATUS_ORDER.indexOf(b.status) || b.need - a.need || b.on_hand - a.on_hand,
      on_hand: (a, b) => b.on_hand - a.on_hand, sold: (a, b) => b.sold - a.sold, cover: (a, b) => (a.cover ?? last) - (b.cover ?? last), age: (a, b) => (b.oldest_days ?? -1) - (a.oldest_days ?? -1), value: (a, b) => (b.value ?? 0) - (a.value ?? 0) };
    return [...x].sort((a, b) => by[f.sort](a, b) || a.sku.localeCompare(b.sku));
  }, [base, f.status, f.sort]);

  const sum = (g: (r: Row) => number) => base.reduce((s, r) => s + g(r), 0);
  const tot = { on_hand: sum((r) => r.on_hand), available: sum((r) => r.available), quarantine: sum((r) => r.quarantine), held: sum((r) => r.held), transit: sum((r) => r.transit), sold: sum((r) => r.sold), short: sum((r) => r.short) };
  const T = segs(tot), inStock = base.filter((r) => r.on_hand > 0).length, valued = base.filter((r) => r.value != null), noCost = base.filter((r) => r.no_cost).length;
  const opts = (key: "brand" | "category") => [...rows.reduce((m, r) => (r[key] ? m.set(r[key], (m.get(r[key]) ?? 0) + 1) : m), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const open = (r: Row) => onOpen(r.product_id, list.map((x) => x.product_id));
  const action = (r: Row) => <StockAction r={r} X={X} onLedger={onLedger} />;
  const where = (r: Row) => r.branches.filter((b) => b.on_hand !== 0 && b.branch_id !== branch).map((b) => `${X.bc(b.branch_id)} ${formatInt(b.on_hand)}`);
  const xls = () => downloadExcel(stampFilename("stock-products"), [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "brand", label: L("แบรนด์", "Brand", "品牌") }, { key: "category", label: L("หมวด", "Category", "类别") },
    { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: Row) => M[r.status].label }, { key: "advice", label: L("คำแนะนำ", "Advice", "建议"), map: (r: Row) => X.advise(r) }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") },
    { key: "reserved", label: L("จอง", "Reserved", "预留") }, { key: "quarantine", label: L("พักตรวจ", "Quarantine", "待检") }, { key: "held", label: L("กันไว้", "Held", "锁定") }, { key: "transit", label: L("ระหว่างทาง", "In transit", "在途") }, { key: "sold", label: L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`) },
    { key: "cover", label: L("พอขาย (วัน)", "Cover (days)", "可售天数"), map: (r: Row) => (r.cover == null ? "" : Math.round(r.cover * 10) / 10) }, { key: "need", label: L("ควรเติม", "Need", "需补") }, { key: "oldest_days", label: L("อายุ (วัน)", "Age (days)", "库龄") },
    ...(d.cost ? [{ key: "value", label: L("มูลค่าตามทุน", "Value at cost", "成本价值"), map: (r: Row) => r.value ?? "" }] : []), { key: "branches", label: L("แยกสาขา", "By branch", "按门店"), map: (r: Row) => r.branches.map((b) => `${X.bc(b.branch_id)} ${b.on_hand}`).join(" · ") }], list);
  const dash = <span className="text-muted/50">—</span>;
  const cols: XCol<Row>[] = [
    { key: "name", label: L("สินค้า", "Product", "商品"), width: 290, text: (r) => `${r.name} ${r.sku}`, render: (r) => (
      <span className="flex items-center gap-2.5 py-1.5"><span className="h-10 w-10 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={15} /></span>
        <span className="min-w-0"><span className="block truncate font-medium" translate="no">{r.name || r.sku}</span><span className="block text-[10.5px] text-muted truncate" translate="no">{r.brand ? `${r.brand} · ` : ""}<span className="font-mono">{r.sku}</span></span></span></span>) },
    { key: "status", label: L("สถานะ", "Status", "状态"), width: 150, text: (r) => M[r.status].label, render: (r) => <StatusBadge s={r.status} /> },
    { key: "advice", label: L("สิ่งที่ควรทำ", "Next step", "建议"), width: 270, text: (r) => X.advise(r), render: (r) => <span className="text-[12px] whitespace-normal leading-snug line-clamp-2">{X.advise(r)}</span> },
    { key: "on_hand", label: L("คงเหลือ", "On hand", "在库"), type: "number", right: true, width: 110, text: (r) => String(r.on_hand), render: (r) => <span title={X.barTip(r)}><b className={r.on_hand < 0 ? "text-danger" : ""}>{formatInt(r.on_hand)}</b><StockBar r={r} className="h-1.5 mt-0.5" /></span> },
    { key: "available", label: L("พร้อมขาย", "Available", "可售"), type: "number", right: true, width: 90, text: (r) => String(r.available), render: (r) => <b className={r.available > 0 ? "text-ok" : "text-danger"}>{formatInt(r.available)}</b> },
    { key: "sold", label: L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`), type: "number", right: true, width: 110, text: (r) => String(r.sold), render: (r) => <span className="inline-flex items-end gap-2">{branch ? null : <Spark v={r.spark} />}<span className={r.sold ? "" : "text-muted/50"}>{formatInt(r.sold)}</span></span> },
    { key: "cover", label: L("พอขาย (วัน)", "Cover (days)", "可售天数"), type: "number", right: true, width: 105, text: (r) => (r.cover == null ? "" : String(Math.round(r.cover * 10) / 10)), render: (r) => (r.cover == null ? dash : X.dayT(r.cover)) },
    { key: "age", label: L("อายุ (วัน)", "Age (days)", "库龄"), type: "number", right: true, width: 90, text: (r) => (r.oldest_days == null ? "" : String(r.oldest_days)), render: (r) => (r.oldest_days == null ? dash : X.dayT(r.oldest_days)) },
    ...(d.cost ? [{ key: "value", label: L("มูลค่า", "Value", "价值"), type: "number" as const, right: true, width: 100, text: (r: Row) => (r.value == null ? "" : String(r.value)), render: (r: Row) => (r.value == null ? <span title={L("ยังไม่มีต้นทุน", "No cost set", "无成本")}>{dash}</span> : formatTHB(r.value, false)) }] : []),
    { key: "where", label: branch ? L("มีที่สาขาอื่น", "At other branches", "他店库存") : L("อยู่ที่สาขา", "Branches", "所在门店"), width: 200, text: (r) => where(r).join(" · "), render: (r) => { const w = where(r); return <span className="text-[11.5px] text-muted">{w.length ? `${w.slice(0, 2).join(" · ")}${w.length > 2 ? ` +${w.length - 2}` : ""}` : "—"}</span>; } },
  ];
  const sel = "h-9 px-2.5 rounded-xl border border-line bg-surface text-[12.5px] max-w-[190px]";

  return (
    <div className="space-y-4">
      {/* ยอดรวม */}
      <section data-guide="stock-kpis" className={`${card} p-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center`}>
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3"><span className="text-[12px] text-muted">{L("คงเหลือทั้งหมด", "Total on hand", "总库存")}</span><b className="text-[28px] leading-none tnum">{formatInt(tot.on_hand)}</b><span className="text-[12px] text-muted">{branch ? L(`ชิ้น · ${formatInt(inStock)} รายการสินค้า`, `units · ${formatInt(inStock)} products`, `件 · ${formatInt(inStock)} 商品`) : L(`ชิ้น · ${formatInt(inStock)} รายการสินค้า · ${d.branches.length} สาขา`, `units · ${formatInt(inStock)} products · ${d.branches.length} branches`, `件 · ${formatInt(inStock)} 商品 · ${d.branches.length} 门店`)}</span></div>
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
          <div className="relative flex-1 min-w-[200px] max-w-[340px]"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={L("ค้นหาสินค้า SKU แบรนด์", "Search product, SKU, brand", "搜索商品、SKU、品牌")} className="h-9 w-full pl-8 pr-8 rounded-xl border border-line bg-surface text-[12.5px]" />{f.q ? <button onClick={() => set({ q: "" })} aria-label={L("ล้าง", "Clear", "清除")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><Close size={14} /></button> : null}</div>
          <select value={f.brand} onChange={(e) => set({ brand: e.target.value })} className={sel} aria-label={L("แบรนด์", "Brand", "品牌")}><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{opts("brand").map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}</select>
          {opts("category").length > 1 ? <select value={f.category} onChange={(e) => set({ category: e.target.value })} className={sel} aria-label={L("หมวด", "Category", "类别")}><option value="">{L("ทุกหมวด", "All categories", "全部类别")}</option>{opts("category").map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}</select> : null}
          <select value={f.sort} onChange={(e) => set({ sort: e.target.value as ProductFilter["sort"] })} className={sel} aria-label={L("เรียงตาม", "Sort", "排序")}>
            <option value="urgent">{L("เรียง: ด่วนก่อน", "Sort: most urgent", "排序：紧急优先")}</option><option value="on_hand">{L("เรียง: คงเหลือมากสุด", "Sort: on hand", "排序：库存最多")}</option><option value="sold">{L("เรียง: ขายดีสุด", "Sort: best selling", "排序：销量")}</option><option value="cover">{L("เรียง: ใกล้หมดก่อน", "Sort: least cover", "排序：可售天数")}</option><option value="age">{L("เรียง: อยู่นานสุด", "Sort: oldest", "排序：库龄")}</option>{d.cost ? <option value="value">{L("เรียง: มูลค่าสูงสุด", "Sort: value", "排序：价值")}</option> : null}</select>
          {f.status !== "all" ? <button onClick={() => set({ status: "all" })} className="inline-flex items-center gap-1"><StatusBadge s={f.status} /><Close size={12} className="text-muted" /></button> : null}
          {f.cover ? <button onClick={() => set({ cover: "" })} className="h-7 px-2 rounded-lg bg-surface2 text-[11.5px] inline-flex items-center gap-1">{L("พอขาย", "Cover", "可售")}: {B.cover[f.cover]}<Close size={12} className="text-muted" /></button> : null}
          {f.age >= 0 ? <button onClick={() => set({ age: -1 })} className="h-7 px-2 rounded-lg bg-surface2 text-[11.5px] inline-flex items-center gap-1">{L("อายุ", "Age", "库龄")}: {B.age[f.age]}<Close size={12} className="text-muted" /></button> : null}
          <span className="ml-auto text-[12px] text-muted tnum inline-flex items-center gap-1.5">{busy ? <Loader2 size={13} className="animate-spin" /> : null}{L(`${formatInt(list.length)} รายการ`, `${formatInt(list.length)} items`, `${formatInt(list.length)} 项`)}</span>
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{([["table", List, L("ตาราง", "Table", "表格")], ["cards", LayoutGrid, L("การ์ด", "Cards", "卡片")]] as const).map(([v, I, t]) => <button key={v} onClick={() => set({ view: v })} title={t} aria-label={t} aria-pressed={f.view === v} className={`h-8 w-8 grid place-items-center rounded-[10px] ${f.view === v ? "bg-surface shadow-sm" : "text-muted"}`}><I size={14} /></button>)}</div>
          <button onClick={xls} disabled={!list.length} className="h-9 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1 disabled:opacity-40"><Download size={12} />Excel</button>
          <OpenInSheetButton size="sm" from={xls} disabled={!list.length} title={L("สต๊อกรายสินค้า", "Stock by product", "商品库存")} />
        </div>

        {!list.length ? <p className="py-14 text-center text-[13px] text-muted">{rows.length ? L("ไม่พบสินค้าตามตัวกรองนี้", "No products match these filters", "无匹配商品") : L("ยังไม่มีสต๊อกในสาขาที่เลือก", "No stock at the selected branches", "所选门店暂无库存")}</p>
        : f.view === "table" ? (
          <div className="p-3"><XTable<Row> key={branch} rows={list} cols={cols} rowKey={(r) => r.product_id} onRow={open} actions={action} pageSize={50}
            totals={(v) => ({ name: L(`รวม ${formatInt(v.length)} รายการ`, `Total ${formatInt(v.length)}`, `合计 ${formatInt(v.length)}`), on_hand: formatInt(v.reduce((s, r) => s + r.on_hand, 0)), available: formatInt(v.reduce((s, r) => s + r.available, 0)), sold: formatInt(v.reduce((s, r) => s + r.sold, 0)), ...(d.cost ? { value: v.some((r) => r.value != null) ? formatTHB(v.reduce((s, r) => s + (r.value ?? 0), 0), false) : "—" } : {}) })}
            ctx={(r) => [{ header: r.sku }, { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <PanelRightOpen size={13} />, onClick: () => open(r) }, { label: L("ดู SN ของสินค้านี้", "Serials", "查看SN"), icon: <ScanLine size={13} />, onClick: () => onSerials(refOf(r)) }, { label: L("สมุดเข้า-ออก", "Ledger", "流水"), icon: <BookOpen size={13} />, onClick: () => onLedger(refOf(r)) }, "sep", { label: L("คัดลอก SKU", "Copy SKU", "复制SKU"), icon: <Copy size={13} />, onClick: () => void copyText(r.sku) }]} /></div>
        ) : (<>
          <div className="p-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">{list.slice(0, limit).map((r) => (
            <article key={r.product_id} className="rounded-2xl border border-line p-3 flex flex-col gap-2.5">
              <button onClick={() => open(r)} className="flex gap-3 text-left group"><span className="h-16 w-16 rounded-xl overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={20} /></span><span className="min-w-0"><span className="text-[13px] font-medium leading-snug line-clamp-2 group-hover:text-brand" translate="no">{r.name || r.sku}</span><span className="block text-[11px] text-muted truncate" translate="no">{r.brand ? `${r.brand} · ` : ""}{r.sku}</span></span></button>
              <div title={X.barTip(r)}><div className="flex items-baseline gap-1.5"><b className={`text-[20px] tnum leading-none ${r.available > 0 ? "text-ok" : "text-danger"}`}>{formatInt(r.available)}</b><span className="text-[11.5px] text-muted">{L(`พร้อมขาย จาก ${formatInt(r.on_hand)}`, `available of ${formatInt(r.on_hand)}`, `可售 / 共 ${formatInt(r.on_hand)}`)}</span><span className="ml-auto"><Spark v={r.spark} /></span></div><StockBar r={r} className="h-1.5 mt-2" /></div>
              <p className="text-[11.5px] text-muted flex flex-wrap gap-x-3"><span>{L(`ขาย ${formatInt(r.sold)}`, `Sold ${formatInt(r.sold)}`, `销 ${formatInt(r.sold)}`)}</span>{r.cover != null ? <span>{L(`พอขาย ${X.day(r.cover)} วัน`, `${X.day(r.cover)}d cover`, `可售 ${X.day(r.cover)} 天`)}</span> : null}{r.oldest_days != null ? <span className="inline-flex items-center gap-1"><Clock size={11} />{L(`${r.oldest_days} วัน`, `${r.oldest_days}d`, `${r.oldest_days}天`)}</span> : null}</p>
              <div className="mt-auto pt-2 border-t border-line/70 flex items-end gap-2"><span className="min-w-0"><StatusBadge s={r.status} /><span className="block mt-1 text-[11.5px] text-muted">{X.advise(r)}</span></span><span className="ml-auto">{action(r)}</span></div>
            </article>))}</div>
          {limit < list.length ? <button onClick={() => setLimit(limit + 40)} className="w-full py-2.5 text-[12px] text-brand hover:bg-surface2 border-t border-line">{L(`แสดงเพิ่ม (${formatInt(limit)} จาก ${formatInt(list.length)})`, `Show more (${formatInt(limit)} of ${formatInt(list.length)})`, `显示更多 (${formatInt(limit)}/${formatInt(list.length)})`)}</button> : null}
        </>)}
      </section>
    </div>
  );
}

function Mini({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return <div className="rounded-xl bg-surface2/60 px-3 py-2.5"><p className="text-[11.5px] text-muted">{label}</p><p className="text-[18px] font-bold tnum leading-tight">{value}</p><p className={`text-[10.5px] ${warn ? "text-warn" : "text-muted"}`}>{sub}</p></div>;
}
