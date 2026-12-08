"use client";

import { usePriceBook, priceOf, refreshPriceBook } from "@/lib/pricing/price-book";
import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Boxes, Search, AlertTriangle, XCircle, ShieldAlert, Truck, MinusCircle, Wallet, PackageCheck, Layers, Copy, Eye, ArrowLeftRight, SlidersHorizontal, ClipboardList, ScanLine, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { listProducts, stockForBranch, listCategories, listBrands, listTransfersForBranch } from "@/lib/data/repo";
import type { Brand, Category, Product, StockLevel, Transfer } from "@/lib/types";
import { Input, Select, Skeleton } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StockDrawer, incomingByProduct } from "@/components/pos/stock-drawer";
import { StockGrid, StockKpis, ChipGroup, type SCol } from "@/components/pos/stock-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { formatTHB, formatInt } from "@/lib/money";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";

type View = "all" | "low" | "out" | "neg" | "quar" | "incoming";
const VIEWS: View[] = ["all", "low", "out", "neg", "quar", "incoming"];
type Row = { p: Product; s: StockLevel; rp: number; sellable: number; incoming: number; quar: number; status: "neg" | "out" | "low" | "ok" };
type SnHit = { serial_no: string; status: string; sku: string | null; name: string | null; at_branch: boolean; branch_label: string | null };

export default function PosStockPage() {
  const { t, pick, locale, L } = useI18n();
  const router = useRouter();
  const session = useSession();
  // ราคาขายจริงมาจากสมุดราคาของสาขา (เหมือนหน้าขาย) — ราคาในตัวสินค้าเป็นแค่ราคาตั้งต้น
  const book = usePriceBook();
  useEffect(() => { void refreshPriceBook(); }, [session.branchId]);
  const px = (p: { id: string; price: number }) => { void book; return priceOf(p) || 0; };
  const employee = session.employee;
  const branchId = session.branchId;

  const [products, setProducts] = useCatalogProducts();
  const [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const [catId, setCatId] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Product | null>(null);
  const [sn, setSn] = useState<SnHit | null>(null);

  // ตัวกรองจากลิงก์ที่แชร์ (?view=&q=&cat=)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const v = sp.get("view") as View | null; if (v && VIEWS.includes(v)) setView(v);
    if (sp.get("q")) setQ(sp.get("q") ?? "");
    if (sp.get("cat")) setCatId(sp.get("cat") ?? "");
  }, []);

  useEffect(() => {
    if (!branchId) return;
    let alive = true;
    void (async () => {
      setLoading(true);
      const [p, s, c, b, tr] = await Promise.all([listProducts(), stockForBranch(branchId), listCategories(), listBrands().catch(() => [] as Brand[]), listTransfersForBranch(branchId).catch(() => [] as Transfer[])]);
      if (!alive) return;
      setProducts(p);
      setStock(s);
      setCategories(c);
      setBrands(b);
      setTransfers(tr);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps

  // เปิด drawer อัตโนมัติเมื่อมาจาก Command Search (?focus=SKU)
  useEffect(() => {
    if (loading || !products.length) return;
    const sku = new URLSearchParams(window.location.search).get("focus");
    if (sku) { const p = products.find((x) => x.sku === sku); if (p) setSelected(p); }
  }, [loading, products]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail as { kind: string; key: string };
      if (d?.kind === "product") { const p = products.find((x) => x.sku === d.key); if (p) setSelected(p); }
    };
    window.addEventListener("shd:focus", h);
    return () => window.removeEventListener("shd:focus", h);
  }, [products]);

  const catName = useMemo(() => new Map(categories.map((c) => [c.id, pick({ th: c.name_th, en: c.name_en, zh: c.name_zh })])), [categories, pick]);
  const brandName = useMemo(() => { const m = new Map<string, string>(); for (const b of brands) m.set(b.id, b.name); return m; }, [brands]);
  const incoming = useMemo(() => incomingByProduct(transfers, branchId), [transfers, branchId]);

  // ทุกแถวของสาขา (ก่อนกรอง) — ขายได้ = คงเหลือ − จองโอนออก − พักตรวจ
  const base = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const p of products) {
      const s = stock.get(p.id);
      if (!s) continue;
      const rp = Math.max(s.reorder_point, p.reorder_point);
      const quar = s.qty_quarantine ?? 0;
      const sellable = Math.max(0, s.qty_on_hand - (s.qty_reserved ?? 0) - quar);
      const status = s.qty_on_hand < 0 ? "neg" : s.qty_on_hand <= 0 ? "out" : s.qty_on_hand <= rp ? "low" : "ok";
      out.push({ p, s, rp, sellable, incoming: incoming.get(p.id) ?? 0, quar, status });
    }
    return out;
  }, [products, stock, incoming]);

  const counts = useMemo(() => {
    let low = 0, out = 0, neg = 0, quar = 0, inc = 0, units = 0, sell = 0, value = 0;
    for (const r of base) {
      if (r.status === "neg") { neg++; out++; } else if (r.status === "out") out++; else if (r.status === "low") low++;
      if (r.quar > 0) quar++;
      if (r.incoming > 0) inc++;
      units += Math.max(0, r.s.qty_on_hand); sell += r.sellable; value += Math.max(0, r.s.qty_on_hand) * px(r.p);
    }
    return { total: base.length, low, out, neg, quar, inc, units, sell, value };
  }, [base, book]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return base
      .filter(({ p }) => (catId ? p.category_id === catId : true))
      .filter(({ p }) => !term ? true
        : p.sku.toLowerCase().includes(term) || p.name_th.toLowerCase().includes(term) || (p.name_en ?? "").toLowerCase().includes(term)
          || (p.barcodes ?? []).some((b) => b.toLowerCase().includes(term)))
      .filter((r) =>
        view === "low" ? r.status === "low"
          : view === "out" ? r.status === "out" || r.status === "neg"
          : view === "neg" ? r.status === "neg"
          : view === "quar" ? r.quar > 0
          : view === "incoming" ? r.incoming > 0
          : true
      )
      .sort((a, b) => a.s.qty_on_hand - b.s.qty_on_hand); // ของน้อยสุดขึ้นก่อน (เรียงอื่นได้จากหัวคอลัมน์)
  }, [base, q, view, catId]);

  // ค้นด้วย SN/IMEI: ไม่เจอในชื่อ/SKU/บาร์โค้ด → ถามเซิร์ฟเวอร์ว่า SN นี้คือสินค้าอะไร (อ่านอย่างเดียว)
  const term = q.trim();
  useEffect(() => {
    setSn(null);
    if (!isLiveMode() || !branchId || term.length < 5 || /\s/.test(term) || rows.length) return;
    const h = window.setTimeout(() => {
      void fetch(`/api/pos/serial-lookup?branch_id=${encodeURIComponent(branchId)}&sn=${encodeURIComponent(term)}`, { cache: "no-store" })
        .then((r) => r.json()).then((j) => { if (j?.found) setSn(j as SnHit); }).catch(() => {});
    }, 450);
    return () => window.clearTimeout(h);
  }, [term, branchId, rows.length]);

  if (!employee) return null;
  const showCost = can(employee, "report.cost");
  const canAdjust = can(employee, "inventory.adjust");

  const statusCell = (r: Row) => r.status === "neg"
    ? <span className="px-2 py-0.5 rounded-full text-[11px] bg-danger/12 text-danger font-medium">{L("ติดลบ", "Negative", "负库存")}</span>
    : r.status === "out" ? <span className="px-2 py-0.5 rounded-full text-[11px] bg-danger/10 text-danger">{t.pos.outOfStock}</span>
    : r.status === "low" ? <span className="px-2 py-0.5 rounded-full text-[11px] bg-warn/15 text-warn inline-flex items-center gap-1"><AlertTriangle size={10} />{t.inventory.lowStock}</span>
    : <span className="px-2 py-0.5 rounded-full text-[11px] bg-ok/12 text-ok">OK</span>;
  const statusText = (r: Row) => r.status === "neg" ? L("ติดลบ", "Negative", "负库存") : r.status === "out" ? t.pos.outOfStock : r.status === "low" ? t.inventory.lowStock : "OK";
  const dash = (n: number) => (n ? formatInt(n) : <span className="text-muted/60">—</span>);
  const days = (iso?: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86400000)) : null);
  const sum = (f: (r: Row) => number) => rows.reduce((s, r) => s + f(r), 0);

  const cols: SCol<Row>[] = [
    { key: "sku", label: "SKU", w: 150, text: (r) => r.p.sku, render: (r) => <span className="font-mono text-[11.5px] text-muted" translate="no">{r.p.sku}</span>,
      total: <span className="font-normal text-muted">{L(`รวม ${formatInt(rows.length)} รายการ`, `${formatInt(rows.length)} items`, `共 ${formatInt(rows.length)} 项`)}</span> },
    { key: "name", label: t.admin.products, w: 250, text: (r) => pick({ th: r.p.name_th, en: r.p.name_en, zh: r.p.name_zh }),
      render: (r) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-md bg-surface2 border border-line/60 overflow-hidden shrink-0 grid place-items-center">
            {r.p.image_url ? <img src={r.p.image_url} alt="" loading="lazy" className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> /* eslint-disable-line @next/next/no-img-element */ : <Boxes size={13} className="text-muted" />}
          </span>
          <span data-guide="posx-stock-row" className="truncate font-medium hover:text-brand hover:underline" translate="no">{pick({ th: r.p.name_th, en: r.p.name_en, zh: r.p.name_zh })}</span>
          {r.p.track_serial ? <span className="shrink-0 text-[9.5px] px-1 rounded bg-surface2 text-muted font-semibold">SN</span> : null}
        </span>
      ) },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 96, text: (r) => brandName.get(r.p.brand_id ?? "") ?? "" },
    { key: "cat", label: L("หมวด", "Category", "分类"), w: 104, text: (r) => catName.get(r.p.category_id ?? "") ?? "" },
    { key: "onhand", label: t.inventory.onHand, w: 84, type: "number", right: true, text: (r) => String(r.s.qty_on_hand),
      render: (r) => <span className={clsx("font-semibold", r.status === "neg" || r.status === "out" ? "text-danger" : r.status === "low" ? "text-warn" : "")}>{formatInt(r.s.qty_on_hand)}</span>, total: formatInt(sum((r) => r.s.qty_on_hand)) },
    { key: "reserved", label: L("จองแล้ว", "Reserved", "已预留"), w: 80, type: "number", right: true, text: (r) => String(r.s.qty_reserved ?? 0), render: (r) => <span className="text-muted">{dash(r.s.qty_reserved ?? 0)}</span>, total: formatInt(sum((r) => r.s.qty_reserved ?? 0)) },
    { key: "quar", label: L("พักตรวจ", "Quarantine", "待检"), w: 80, type: "number", right: true, text: (r) => String(r.quar), render: (r) => (r.quar ? <span className="text-warn font-medium">{formatInt(r.quar)}</span> : dash(0)), total: formatInt(sum((r) => r.quar)) },
    { key: "sellable", label: L("พร้อมขาย", "Sellable", "可售"), w: 88, type: "number", right: true, tone: "bg-ok text-white", text: (r) => String(r.sellable),
      render: (r) => <b className={r.sellable <= 0 ? "text-danger" : "text-ok"}>{formatInt(r.sellable)}</b>, total: formatInt(sum((r) => r.sellable)) },
    { key: "incoming", label: L("กำลังส่งเข้า", "Incoming", "在途调入"), w: 92, type: "number", right: true, text: (r) => String(r.incoming),
      render: (r) => (r.incoming ? <span className="text-info font-medium inline-flex items-center gap-1"><Truck size={11} />{formatInt(r.incoming)}</span> : dash(0)), total: formatInt(sum((r) => r.incoming)) },
    { key: "rorder", label: L("จองบิล", "Order rsv.", "订单预留"), w: 80, type: "number", right: true, text: (r) => String(r.s.qty_reserved_order ?? 0), render: (r) => <span className="text-muted">{dash(r.s.qty_reserved_order ?? 0)}</span> },
    { key: "held", label: L("กันสต๊อก", "Held", "保留"), w: 80, type: "number", right: true, text: (r) => String(r.s.qty_held ?? 0), render: (r) => <span className="text-muted">{dash(r.s.qty_held ?? 0)}</span> },
    { key: "reorder", label: t.inventory.reorder, w: 76, type: "number", right: true, text: (r) => String(r.rp), render: (r) => <span className="text-muted">{dash(r.rp)}</span> },
    { key: "price", label: t.common.price, w: 92, type: "number", right: true, text: (r) => String(px(r.p)), render: (r) => (px(r.p) > 0 ? formatTHB(px(r.p), false) : <span className="text-[11px] text-warn">{L("ยังไม่ตั้งราคา", "No price", "未定价")}</span>) },
    ...(showCost ? [{ key: "cost", label: L("ต้นทุน", "Cost", "成本"), w: 88, type: "number" as const, right: true, text: (r: Row) => String(r.p.cost ?? 0), render: (r: Row) => <span className="text-muted">{r.p.cost ? formatTHB(r.p.cost, false) : "—"}</span> }] : []),
    { key: "value", label: L("มูลค่า (ราคาขาย)", "Value (retail)", "货值（售价）"), w: 108, type: "number", right: true, text: (r) => String(Math.max(0, r.s.qty_on_hand) * px(r.p)), render: (r) => formatTHB(Math.max(0, r.s.qty_on_hand) * px(r.p), false), total: formatTHB(sum((r) => Math.max(0, r.s.qty_on_hand) * px(r.p)), false) },
    { key: "age", label: L("อายุสต๊อก (วัน)", "Stock age (d)", "库龄（天）"), w: 96, type: "number", right: true, text: (r) => { const d = days(r.s.last_in_at); return d === null ? "" : String(d); }, render: (r) => { const d = days(r.s.last_in_at); return d === null ? dash(0) : <span className={d > 90 ? "text-warn" : "text-muted"}>{formatInt(d)}</span>; } },
    { key: "barcode", label: L("บาร์โค้ด", "Barcode", "条码"), w: 130, text: (r) => (r.p.barcodes ?? []).join(", "), render: (r) => <span className="font-mono text-[11px] text-muted" translate="no">{(r.p.barcodes ?? []).join(", ")}</span> },
    { key: "status", label: t.common.status, w: 100, text: statusText, render: statusCell },
  ];

  const actions = (r: Row): CtxItem[] => [
    { header: `${r.p.sku} · ${pick({ th: r.p.name_th, en: r.p.name_en, zh: r.p.name_zh })}` },
    { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <Eye size={13} />, hint: L("คลิกแถว", "click row", "点击行"), onClick: () => setSelected(r.p) },
    { label: L("คัดลอก SKU", "Copy SKU", "复制 SKU"), icon: <Copy size={13} />, onClick: () => void copyText(r.p.sku) },
    "sep",
    { label: L("ขอโอนสินค้าเข้าสาขา", "Request a transfer in", "申请调入"), icon: <ArrowLeftRight size={13} />, onClick: () => router.push("/pos/transfers") },
    { label: L("ตรวจนับสต๊อก", "Stock count", "盘点"), icon: <ClipboardList size={13} />, onClick: () => router.push("/pos/count") },
    { label: L("ขอปรับสต๊อก", "Request adjustment", "申请调整"), icon: <SlidersHorizontal size={13} />, disabled: !canAdjust, onClick: () => router.push("/pos/adjust") },
  ];

  const toggle = (v: View) => setView((cur) => (cur === v ? "all" : v));
  const shareUrl = typeof window !== "undefined"
    ? `${window.location.origin}/pos/stock?${new URLSearchParams({ ...(view !== "all" ? { view } : {}), ...(q.trim() ? { q: q.trim() } : {}), ...(catId ? { cat: catId } : {}) }).toString()}`
    : undefined;
  const selLevel = selected ? stock.get(selected.id) : undefined;

  return (
    <PosPage title={t.inventory.title} icon={<Boxes size={18} />}
      actions={<span className="text-[11.5px] text-muted hidden sm:inline">{L("ดูอย่างเดียว · ยอดเปลี่ยนจากขาย/รับ/โอน/นับ/ปรับ", "View only · changes via sales/receipts/transfers/counts/adjustments", "仅查看 · 通过销售/入库/调拨/盘点/调整变化")}</span>}>
      <div className="px-4 sm:px-6 py-4 space-y-3">
        <div data-guide="posx-stock-stats"><StockKpis items={[
          { key: "sku", label: "SKU", value: formatInt(counts.total), icon: <Layers size={15} />, tone: "brand", active: view === "all", onClick: () => setView("all") },
          { key: "units", label: L("ชิ้นคงเหลือ", "Units on hand", "现有件数"), value: formatInt(counts.units), icon: <Boxes size={15} /> },
          { key: "sell", label: L("พร้อมขาย (ชิ้น)", "Sellable units", "可售件数"), value: formatInt(counts.sell), icon: <PackageCheck size={15} />, tone: "ok" },
          { key: "value", label: L("มูลค่า (ราคาขาย)", "Retail value", "货值"), value: formatTHB(counts.value, false), icon: <Wallet size={15} /> },
          { key: "low", label: t.inventory.lowStock, value: formatInt(counts.low), icon: <AlertTriangle size={15} />, tone: counts.low ? "warn" : "neutral", active: view === "low", onClick: () => toggle("low") },
          { key: "out", label: t.pos.outOfStock, value: formatInt(counts.out), icon: <XCircle size={15} />, tone: counts.out ? "danger" : "neutral", active: view === "out", onClick: () => toggle("out") },
          { key: "quar", label: L("มีของพักตรวจ", "With quarantine", "有待检"), value: formatInt(counts.quar), icon: <ShieldAlert size={15} />, tone: counts.quar ? "warn" : "neutral", active: view === "quar", onClick: () => toggle("quar") },
          { key: "inc", label: L("กำลังส่งเข้า", "Incoming", "在途调入"), value: formatInt(counts.inc), icon: <Truck size={15} />, tone: counts.inc ? "info" : "neutral", active: view === "incoming", onClick: () => toggle("incoming") },
        ]} /></div>

        {sn ? (
          <div role="status" className="rounded-xl border border-brand/30 bg-brand/5 px-3 py-2 text-[12.5px] flex flex-wrap items-center gap-2">
            <ScanLine size={15} className="text-brand shrink-0" />
            <span className="font-mono" translate="no">{sn.serial_no}</span>
            <span className="text-muted">=</span>
            <b translate="no">{sn.sku}</b><span className="truncate" translate="no">{sn.name}</span>
            <span className={clsx("px-2 py-0.5 rounded-full text-[11px]", sn.at_branch ? "bg-ok/12 text-ok" : "bg-warn/15 text-warn")}>
              {sn.at_branch ? L("อยู่สาขานี้", "At this branch", "在本店") : L(`อยู่ที่ ${sn.branch_label ?? "—"}`, `At ${sn.branch_label ?? "—"}`, `在 ${sn.branch_label ?? "—"}`)} · {sn.status}
            </span>
            <span className="ml-auto inline-flex gap-1.5">
              {sn.sku ? <button type="button" onClick={() => { const p = products.find((x) => x.sku === sn.sku); if (p) setSelected(p); else setQ(sn.sku ?? ""); }} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px]">{L("เปิดสินค้า", "Open item", "打开商品")}</button> : null}
              <button type="button" onClick={() => setSn(null)} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2" aria-label={L("ปิด", "Close", "关闭")}><X size={14} /></button>
            </span>
          </div>
        ) : null}

        <div data-guide="posx-stock-table">
          {loading ? (
            <div className="space-y-1.5">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>
          ) : (
            <StockGrid<Row>
              id="pos-stock"
              rows={rows}
              rowKey={(r) => r.p.id}
              cols={cols}
              onOpen={(r) => setSelected(r.p)}
              actions={actions}
              defaultHidden={["rorder", "held", "age", "barcode", "value", "brand"]}
              rowClass={(r) => (r.status === "neg" ? "bg-danger/[0.04]" : "")}
              exportName={`stock-${session.branchId ?? "branch"}`}
              exportTitle={L("สต๊อกสาขา", "Branch stock", "门店库存")}
              share
              shareUrl={shareUrl}
              empty={!base.length ? t.common.empty : q ? L("ไม่พบสินค้าตามคำค้น — ลองค้นด้วย SKU / บาร์โค้ด / SN หรือเปลี่ยนหมวดเป็นทั้งหมด", "No match — try SKU / barcode / SN, or set category to All", "无匹配 — 试试 SKU / 条码 / SN，或将分类设为全部") : undefined}
              toolbar={
                <>
                  <div data-guide="posx-stock-search" className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ / บาร์โค้ด / SN", "Search SKU / name / barcode / SN", "搜索 SKU / 名称 / 条码 / SN")} className="pl-9 h-9" />
                  </div>
                  <span data-guide="posx-stock-view" className="inline-flex"><ChipGroup<View> value={view} onChange={setView} options={[
                    { value: "all", label: t.common.all, count: counts.total },
                    { value: "low", label: t.inventory.lowStock, count: counts.low, tone: "warn" },
                    { value: "out", label: t.pos.outOfStock, count: counts.out, tone: "danger" },
                    { value: "neg", label: L("ติดลบ", "Negative", "负库存"), count: counts.neg, tone: "danger" },
                    { value: "quar", label: L("พักตรวจ", "Quarantine", "待检"), count: counts.quar, tone: "warn" },
                    { value: "incoming", label: L("กำลังส่งเข้า", "Incoming", "在途"), count: counts.inc, tone: "info" },
                  ]} /></span>
                  <Select data-guide="posx-stock-category" value={catId} onChange={(e) => setCatId(e.target.value)} className="w-44 h-9">
                    <option value="">{t.common.all} · {L("หมวด", "Category", "分类")}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{pick({ th: c.name_th, en: c.name_en, zh: c.name_zh })}</option>
                    ))}
                  </Select>
                </>
              }
              footer={<p className="text-[11px] text-muted flex items-center gap-1.5"><MinusCircle size={11} />{L("พร้อมขาย = คงเหลือ − จองแล้ว − พักตรวจ · ตอบลูกค้าด้วยช่องพร้อมขาย · คลิกแถวเพื่อดูรายละเอียด/SN/ความเคลื่อนไหว · คลิกหัวคอลัมน์เพื่อเรียง/กรอง", "Sellable = on hand − reserved − quarantine · quote customers the Sellable figure · click a row for details/SN/movements · click a header to sort/filter", "可售 = 现有 − 预留 − 待检 · 以可售回答顾客 · 点击行查看详情/SN/流水 · 点击表头排序/筛选")}</p>}
            />
          )}
        </div>
      </div>

      <StockDrawer
        product={selected}
        branchId={branchId}
        level={selLevel}
        categoryName={selected ? catName.get(selected.category_id ?? "") : undefined}
        brandName={selected ? brandName.get(selected.brand_id ?? "") : undefined}
        onClose={() => setSelected(null)}
      />
    </PosPage>
  );
}
