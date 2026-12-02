"use client";
// =====================================================================
// สินค้าและราคา → แคตตาล็อกเต็มทุกแบรนด์ (Dataverse MDM + สินค้าใน POS) — ค้นหา/กรอง/เรียง/แบ่งหน้าที่เซิร์ฟเวอร์
//   คอลัมน์: รูป (กดดูเต็มจอ) · สินค้า+สภาพ · แบรนด์ · สถานะ POS · ราคา POS / อ้างอิง / ขายจริงเฉลี่ย · ขาย 90 วัน · สต๊อก · ขายล่าสุด
//   กดแถว = รายละเอียด (แกลเลอรี · ยอดรายเดือน · สาขา · สต๊อก · รุ่นเดียวกัน · ปุ่มแก้ราคา/ตรวจสินค้า) · มุมมองตาราง/การ์ด · Excel
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, LayoutGrid, Rows3, Download, Loader2, Package, Store, TrendingUp, Tag, Boxes, Sparkles, ChevronDown, ScanLine } from "lucide-react";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { ImageLightbox } from "@/components/image-lightbox";
import { CatalogDetailDrawer, condName, condTone, type PosPrice } from "@/components/admin/catalog-detail-drawer";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";

type Row = {
  key: string; sku_id: string | null; sku: string; sku_code: string; name: string; name_en: string | null; brand_id: string | null; brand_name: string | null; brand_origin: string | null;
  cond: string; cond_grade: string | null; cond_hint: string | null; cond_hint_grade: string | null; serial_tracking: boolean | null;
  pos_id: string | null; price: number | null; is_active: boolean | null; track_serial: boolean | null; image_url: string | null; cost?: number | null;
  on_hand: number | null; stock_branches: number | null; units_90d: number | null; revenue_90d: number | null; bills_90d: number | null; avg_price_90d: number | null;
  ref_price: number | null; last_sold: string | null; units_all: number | null; revenue_all: number | null; branches_90d: number | null;
};
type Summary = { in_pos: number; active: number; normal: number; selling: number; revenue_90d: number; noprice: number };
type PosInfo = { id: string; current_price: number; price: number; rule_id: string | null; rule_name: string | null; rule_ends_at: string | null; branch_rules: number };
type Ref = { id: string; name: string; origin?: string | null };

const PAGE = 60;
const n = (x: number | null | undefined) => Number(x) || 0;

export function CatalogTable({ brands, posProducts, branchName, perms, onListPrice, onRule, onReview, onHistory }: {
  brands: Ref[]; posProducts: PosInfo[]; branchName: (id: string) => string; perms: { list: boolean; period: boolean; review: boolean; cost: boolean };
  onListPrice: (posId: string) => void; onRule: (posIds: string[], locked?: boolean) => void; onReview: (posId: string) => void; onHistory: (posId: string) => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [brand, setBrand] = useState(""), [cond, setCond] = useState("normal"), [pos, setPos] = useState("all"), [sort, setSort] = useState("revenue");
  const [view, setView] = useState<"table" | "grid">("table");
  const [rows, setRows] = useState<Row[]>([]), [total, setTotal] = useState(0), [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [more, setMore] = useState(false);
  const [open, setOpen] = useState<{ key: string; sku: string; title: string } | null>(null);
  const [box, setBox] = useState<{ sku: string; title: string; src: string | null } | null>(null);
  const [exporting, setExporting] = useState(false);
  const seq = useRef(0);
  const posMap = useMemo(() => new Map(posProducts.map((p) => [p.id, p])), [posProducts]);
  useEffect(() => { const qq = new URLSearchParams(window.location.search).get("q"); if (qq) { setQ(qq); setQd(qq); } try { const v = localStorage.getItem("catalog.view"); if (v === "grid" || v === "table") setView(v); } catch { /* ไม่มี storage */ } }, []);
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const params = useCallback((offset: number, limit = PAGE) => new URLSearchParams({ ...(qd ? { q: qd } : {}), ...(brand ? { brand } : {}), ...(cond ? { cond } : {}), pos, sort, limit: String(limit), offset: String(offset) }), [qd, brand, cond, pos, sort]);
  const load = useCallback(async (append: boolean) => {
    const my = ++seq.current;
    append ? setMore(true) : setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/admin/catalog?${params(append ? rows.length : 0)}`, { cache: "no-store" });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      if (my !== seq.current) return;
      setRows((x) => (append ? [...x, ...j.rows] : j.rows)); setTotal(j.total); setSummary(j.summary);
    } catch (e) { if (my === seq.current) setErr(e instanceof Error ? e.message : String(e)); }
    finally { if (my === seq.current) { setBusy(false); setMore(false); } }
  }, [params, rows.length]);
  useEffect(() => { void load(false); }, [qd, brand, cond, pos, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const setV = (v: "table" | "grid") => { setView(v); try { localStorage.setItem("catalog.view", v); } catch { /* ไม่มี storage */ } };
  const posPrice = (r: Row): PosPrice => { const p = r.pos_id ? posMap.get(r.pos_id) : null; return p ? { current_price: p.current_price, price: p.price, rule_id: p.rule_id, rule_name: p.rule_name, rule_ends_at: p.rule_ends_at, branch_rules: p.branch_rules } : null; };
  const brandLabel = (r: Row) => r.brand_name ? `${r.brand_name}` : L("ไม่มีแบรนด์", "No brand", "无品牌");
  const exportXls = async () => {
    setExporting(true);
    try {
      const all: Row[] = [];
      for (let off = 0; off < Math.min(total, 5000); off += 200) { const r = await fetch(`/api/admin/catalog?${params(off, 200)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); all.push(...j.rows); if (j.rows.length < 200) break; }
      downloadExcel(stampFilename("catalog"), [
        { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "brand", label: L("แบรนด์", "Brand", "品牌"), map: (r: Row) => r.brand_name ?? "" },
        { key: "cond", label: L("สภาพ", "Condition", "状态"), map: (r: Row) => condName(L, r.cond, r.cond_grade) },
        { key: "pos", label: L("สถานะ POS", "POS status", "POS 状态"), map: (r: Row) => (r.pos_id ? (r.is_active ? L("เปิดขาย", "On sale", "在售") : L("ปิดขาย/รอตรวจ", "Off/pending", "未上架")) : L("ยังไม่นำเข้า", "Not in POS", "未导入")) },
        { key: "price", label: L("ราคา POS", "POS price", "POS 价"), map: (r: Row) => n(posPrice(r)?.current_price ?? r.price) || "" },
        { key: "ref", label: L("ราคาอ้างอิง", "Reference price", "参考价"), map: (r: Row) => n(r.ref_price) || "" },
        { key: "avg", label: L("ขายจริงเฉลี่ย 90 วัน", "Avg sold 90d", "90 天均价"), map: (r: Row) => Math.round(n(r.avg_price_90d)) || "" },
        { key: "u90", label: L("ชิ้น 90 วัน", "Units 90d", "90 天件数"), map: (r: Row) => n(r.units_90d) },
        { key: "r90", label: L("ยอด 90 วัน", "Sales 90d", "90 天销售"), map: (r: Row) => Math.round(n(r.revenue_90d)) },
        { key: "stock", label: L("สต๊อก POS", "POS stock", "POS 库存"), map: (r: Row) => n(r.on_hand) },
        { key: "last", label: L("ขายล่าสุด", "Last sold", "最近售出"), map: (r: Row) => r.last_sold ?? "" },
        { key: "sku_id", label: "sku_id", map: (r: Row) => r.sku_id ?? "" },
      ], all, L("แคตตาล็อกสินค้า", "Product catalog", "商品目录"));
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setExporting(false); }
  };

  const sel = "h-9 rounded-xl border border-line bg-surface px-2.5 text-[12.5px]";
  const seg = (v: string, cur: string, set: (x: string) => void, label: string, count?: number) => (
    <button key={v} onClick={() => set(v)} className={`h-8 px-3 rounded-[10px] text-[12px] whitespace-nowrap ${cur === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{label}{count != null ? <span className="ml-1 text-[10.5px] text-muted tnum">{formatInt(count)}</span> : null}</button>
  );
  const maxRev = Math.max(1, ...rows.map((r) => n(r.revenue_90d)));
  const dateFmt = (s: string | null) => (s ? new Date(`${s}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");

  return (
    <div className="space-y-3">
      {/* สรุป */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <Tile icon={<Package size={14} />} label={L("SKU ตามตัวกรอง", "SKUs (filtered)", "SKU（筛选后）")} value={formatInt(total)} />
        <Tile icon={<Store size={14} />} label={L("อยู่ใน POS", "In POS", "已在 POS")} value={formatInt(summary?.in_pos ?? 0)} sub={L(`เปิดขาย ${formatInt(summary?.active ?? 0)}`, `${formatInt(summary?.active ?? 0)} on sale`, `在售 ${formatInt(summary?.active ?? 0)}`)} />
        <Tile icon={<TrendingUp size={14} />} label={L("มียอดขาย 90 วัน", "Sold in 90d", "90 天有销售")} value={formatInt(summary?.selling ?? 0)} />
        <Tile icon={<Boxes size={14} />} label={L("ยอดขาย 90 วัน", "Sales 90d", "90 天销售额")} value={`฿${formatCompact(summary?.revenue_90d ?? 0)}`} />
        <Tile icon={<Sparkles size={14} />} label={L("ของใหม่ (ปกติ)", "New (normal)", "全新（正常）")} value={formatInt(summary?.normal ?? 0)} />
        <Tile icon={<Tag size={14} />} label={L("อยู่ใน POS แต่ยังไม่มีราคา", "In POS, no price", "POS 无价格")} value={formatInt(summary?.noprice ?? 0)} warn={(summary?.noprice ?? 0) > 0} />
      </div>

      {/* ตัวกรอง */}
      <div className="card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU / รหัส JST", "Search name / SKU / JST code", "搜索名称/SKU/JST 编码")} className="w-full h-9 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px] outline-none focus:border-brand/50" /></div>
          <select value={brand} onChange={(e) => setBrand(e.target.value)} className={sel}>
            <option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.origin === "dataverse_auto" ? ` · ${L("อัตโนมัติ", "auto", "自动")}` : ""}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={sel}>
            <option value="revenue">{L("เรียง: ยอดขาย 90 วัน", "Sort: sales 90d", "排序：90 天销售")}</option>
            <option value="units">{L("เรียง: ชิ้นที่ขาย 90 วัน", "Sort: units 90d", "排序：90 天件数")}</option>
            <option value="last_sold">{L("เรียง: ขายล่าสุด", "Sort: last sold", "排序：最近售出")}</option>
            <option value="price">{L("เรียง: ราคา", "Sort: price", "排序：价格")}</option>
            <option value="stock">{L("เรียง: สต๊อก", "Sort: stock", "排序：库存")}</option>
            <option value="name">{L("เรียง: ชื่อ A–Z", "Sort: name A–Z", "排序：名称")}</option>
          </select>
          <div className="ml-auto flex items-center gap-1.5">
            <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
              <button onClick={() => setV("table")} title={L("ตาราง", "Table", "表格")} className={`h-8 w-8 grid place-items-center rounded-[10px] ${view === "table" ? "bg-surface shadow-sm" : "text-muted"}`}><Rows3 size={15} /></button>
              <button onClick={() => setV("grid")} title={L("การ์ดรูป", "Cards", "卡片")} className={`h-8 w-8 grid place-items-center rounded-[10px] ${view === "grid" ? "bg-surface shadow-sm" : "text-muted"}`}><LayoutGrid size={15} /></button>
            </div>
            <button onClick={() => void exportXls()} disabled={exporting || !total} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 hover:border-ink/40 disabled:opacity-50">{exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}Excel</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">
            {seg("all", pos, setPos, L("ทั้งหมด", "All", "全部"))}{seg("in", pos, setPos, L("อยู่ใน POS", "In POS", "已在 POS"))}{seg("active", pos, setPos, L("เปิดขาย", "On sale", "在售"))}
            {seg("not_in", pos, setPos, L("ยังไม่นำเข้า", "Not in POS", "未导入"))}{seg("selling", pos, setPos, L("มียอดขาย 90 วัน", "Selling", "有销售"))}{seg("noprice", pos, setPos, L("รอตั้งราคา", "No price", "待定价"))}
          </div>
          <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">
            {seg("normal", cond, setCond, L("ของใหม่", "New", "全新"))}{seg("not_normal", cond, setCond, L("ไม่ใช่ของใหม่", "Not new", "非全新"))}{seg("unreviewed", cond, setCond, L("ยังไม่ตรวจสภาพ", "Unreviewed", "未核查"))}{seg("", cond, setCond, L("ทุกสภาพ", "Any", "全部状态"))}
          </div>
          {busy ? <Loader2 size={15} className="animate-spin text-muted" /> : null}
        </div>
      </div>

      {err ? <p className="text-sm text-danger">{err}</p> : null}

      {view === "table" ? (
        <div className="card overflow-hidden">
          <div className="overflow-auto max-h-[70vh]">
            <table className="w-full text-[12.5px] border-separate border-spacing-0">
              <thead className="sticky top-0 z-10 bg-surface2 text-[11px] text-muted"><tr>
                <th className="border-b border-line text-left font-medium px-3 py-2 w-[64px]">{L("รูป", "Image", "图片")}</th>
                <th className="border-b border-line text-left font-medium px-2 py-2">{L("สินค้า", "Product", "商品")}</th>
                <th className="border-b border-line text-left font-medium px-2 py-2">{L("แบรนด์", "Brand", "品牌")}</th>
                <th className="border-b border-line text-center font-medium px-2 py-2">{L("สถานะ POS", "POS status", "POS 状态")}</th>
                <th className="border-b border-line text-right font-medium px-2 py-2">{L("ราคาขาย POS", "POS price", "POS 售价")}</th>
                <th className="border-b border-line text-right font-medium px-2 py-2" title={L("ราคาอ้างอิงจาก Dataverse / ราคาเฉลี่ยที่ขายได้จริง 90 วัน", "Dataverse reference / actual average 90d", "参考价 / 90 天实售均价")}>{L("อ้างอิง · ขายจริง", "Ref · actual", "参考·实售")}</th>
                <th className="border-b border-line text-right font-medium px-2 py-2 min-w-[150px]">{L("ขาย 90 วัน", "Sold 90d", "90 天销售")}</th>
                <th className="border-b border-line text-right font-medium px-2 py-2">{L("สต๊อก POS", "POS stock", "POS 库存")}</th>
                <th className="border-b border-line text-right font-medium px-3 py-2">{L("ขายล่าสุด", "Last sold", "最近售出")}</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => {
                  const pp = posPrice(r), price = n(pp?.current_price ?? r.price), special = pp?.rule_id && pp.current_price !== pp.price;
                  const avg = n(r.avg_price_90d), ref = n(r.ref_price);
                  return (
                    <tr key={r.key} onClick={() => setOpen({ key: r.key, sku: r.sku, title: r.name })} className="hover:bg-brand/[0.035] cursor-pointer">
                      <td className="border-b border-line/70 px-3 py-2">
                        <button onClick={(e) => { e.stopPropagation(); setBox({ sku: r.sku, title: r.name, src: r.image_url }); }} className="w-12 h-12 rounded-xl overflow-hidden border border-line block hover:ring-2 hover:ring-brand/40" title={L("ดูรูปเต็มจอ", "View image", "查看大图")}>
                          <SkuImage sku={r.sku} src={r.image_url} iconSize={16} className="w-full h-full" />
                        </button>
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 max-w-[340px]">
                        <p className="font-medium leading-snug line-clamp-2" translate="no">{r.name}</p>
                        <p className="font-mono text-[10.5px] text-muted truncate" translate="no">{r.sku}</p>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {r.cond !== "normal" ? <span className={`text-[10px] px-1.5 py-px rounded-md ${condTone(r.cond)}`}>{condName(L, r.cond, r.cond_grade)}</span> : null}
                          {r.cond === "unreviewed" && r.cond_hint ? <span className="text-[10px] px-1.5 py-px rounded-md bg-surface2 text-muted">{L("คำใบ้: ", "hint: ", "提示：")}{condName(L, r.cond_hint, r.cond_hint_grade)}</span> : null}
                          {(r.track_serial ?? r.serial_tracking) ? <span className="text-[10px] px-1.5 py-px rounded-md bg-surface2 text-muted inline-flex items-center gap-0.5"><ScanLine size={9} />SN</span> : null}
                        </div>
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 whitespace-nowrap" translate="no">{brandLabel(r)}{r.brand_origin === "dataverse_auto" ? <span className="block text-[10px] text-warn">{L("อัตโนมัติ", "auto", "自动")}</span> : null}</td>
                      <td className="border-b border-line/70 px-2 py-2 text-center whitespace-nowrap">
                        {r.pos_id ? (r.is_active ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-ok/10 text-ok">{L("เปิดขาย", "On sale", "在售")}</span> : <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface2 text-muted">{L("ปิด/รอตรวจ", "Off/pending", "未上架")}</span>)
                          : <span className="text-[11px] px-2 py-0.5 rounded-full border border-dashed border-line text-muted">{L("ยังไม่นำเข้า", "Not in POS", "未导入")}</span>}
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">
                        {r.pos_id ? (price ? <><span className={`font-semibold ${special ? "text-danger" : ""}`}>{formatTHB(price, false)}</span>{special ? <span className="block text-[10px] text-muted line-through">{formatTHB(n(pp?.price), false)}</span> : null}</> : <span className="text-[11px] text-warn">{L("ยังไม่ตั้งราคา", "No price", "未定价")}</span>) : <span className="text-muted">—</span>}
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">
                        <span className="block">{ref ? formatTHB(ref, false) : "—"}</span>
                        {avg ? <span className={`block text-[10.5px] ${ref && avg < ref * 0.97 ? "text-warn" : "text-muted"}`}>{formatTHB(avg, false)}{ref ? ` (${(((avg - ref) / ref) * 100).toFixed(0)}%)` : ""}</span> : null}
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap">
                        {n(r.revenue_90d) ? <>
                          <span className="tnum font-medium">{formatTHB(n(r.revenue_90d), false)}</span>
                          <span className="block text-[10.5px] text-muted tnum">{formatInt(n(r.units_90d))} {L("ชิ้น", "pcs", "件")} · {formatInt(n(r.branches_90d))} {L("สาขา", "br.", "店")}</span>
                          <span className="mt-1 ml-auto block h-1 w-24 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-brand/70" style={{ width: `${(n(r.revenue_90d) / maxRev) * 100}%` }} /></span>
                        </> : <span className="text-muted">—</span>}
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">{r.pos_id ? <>{formatInt(n(r.on_hand))}{n(r.stock_branches) ? <span className="block text-[10.5px] text-muted">{formatInt(n(r.stock_branches))} {L("สาขา", "br.", "店")}</span> : null}</> : <span className="text-muted">—</span>}</td>
                      <td className="border-b border-line/70 px-3 py-2 text-right whitespace-nowrap text-muted">{dateFmt(r.last_sold)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && !busy ? <p className="text-center text-sm text-muted py-12">{L("ไม่พบสินค้าตามตัวกรอง", "No products match", "没有符合的商品")}</p> : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {rows.map((r) => {
            const pp = posPrice(r), price = n(pp?.current_price ?? r.price);
            return (
              <button key={r.key} onClick={() => setOpen({ key: r.key, sku: r.sku, title: r.name })} className="card p-2 text-left hover:shadow-card hover:border-brand/30 transition flex flex-col">
                <span className="relative block aspect-square rounded-xl overflow-hidden border border-line">
                  <SkuImage sku={r.sku} src={r.image_url} iconSize={26} className="w-full h-full" />
                  {r.cond !== "normal" ? <span className={`absolute bottom-1.5 left-1.5 text-[9.5px] px-1.5 py-0.5 rounded-md ${condTone(r.cond)} bg-surface/90`}>{condName(L, r.cond, r.cond_grade)}</span> : null}
                  <span className={`absolute top-1.5 right-1.5 text-[9.5px] px-1.5 py-0.5 rounded-md ${r.pos_id ? (r.is_active ? "bg-ok text-white" : "bg-surface/90 text-muted") : "bg-surface/90 text-muted border border-dashed border-line"}`}>{r.pos_id ? (r.is_active ? L("เปิดขาย", "On sale", "在售") : L("ปิด", "Off", "未上架")) : L("ยังไม่นำเข้า", "Not in POS", "未导入")}</span>
                </span>
                <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-brand/80 truncate" translate="no">{brandLabel(r)}</span>
                <span className="text-[12px] font-medium leading-snug line-clamp-2 flex-1" translate="no">{r.name}</span>
                <span className="mt-1 flex items-end justify-between gap-1">
                  <span className="tnum text-[13px] font-bold">{price ? formatTHB(price, false) : n(r.ref_price) ? <span className="text-muted font-medium text-[11.5px]">~{formatTHB(n(r.ref_price), false)}</span> : "—"}</span>
                  {n(r.units_90d) ? <span className="text-[10px] text-muted tnum">{formatInt(n(r.units_90d))} {L("ชิ้น/90ว", "pcs/90d", "件/90天")}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-[12px] text-muted px-1">
        <span>{L(`แสดง ${formatInt(rows.length)} จาก ${formatInt(total)} รายการ`, `Showing ${formatInt(rows.length)} of ${formatInt(total)}`, `显示 ${formatInt(rows.length)} / ${formatInt(total)}`)}</span>
        {rows.length < total ? <button onClick={() => void load(true)} disabled={more} className="h-9 px-4 rounded-xl border border-line bg-surface text-ink inline-flex items-center gap-1.5 hover:border-ink/40 disabled:opacity-50">{more ? <Loader2 size={13} className="animate-spin" /> : <ChevronDown size={14} />}{L("โหลดเพิ่ม", "Load more", "加载更多")}</button> : null}
      </div>
      <p className="text-[11px] text-muted px-1">{L("แหล่งข้อมูล: แคตตาล็อก Dataverse (MDM) ทุก SKU + สินค้าที่นำเข้า POS · ราคาอ้างอิง = ค่าประมาณของ Dataverse จากข้อมูลขายย้อนหลัง · ยอดขาย = POS + ระบบเดิม (Lark) · สินค้าที่ยังไม่นำเข้า POS ขายที่หน้าร้านไม่ได้จนกว่าจะนำเข้าจากคลังกลาง",
        "Source: every SKU in the Dataverse (MDM) catalog + products imported to POS · reference price = Dataverse estimate from historical sales · sales = POS + legacy (Lark) · items not yet in POS can't be sold until imported from the central warehouse",
        "来源：Dataverse (MDM) 全部 SKU + 已导入 POS 的商品 · 参考价 = Dataverse 根据历史销售的估算 · 销售 = POS + 旧系统 (Lark) · 未导入 POS 的商品需先从中央仓库导入才能销售")}</p>

      {open ? <CatalogDetailDrawer itemKey={open.key} sku={open.sku} title={open.title} branchName={branchName} onClose={() => setOpen(null)} onOpen={(key, sku, title) => setOpen({ key, sku, title })}
        posPrice={(() => { const r = rows.find((x) => x.key === open.key); return r ? posPrice(r) : null; })()}
        perms={perms}
        onListPrice={(() => { const r = rows.find((x) => x.key === open.key); return r?.pos_id ? () => onListPrice(r.pos_id!) : undefined; })()}
        onRule={(() => { const r = rows.find((x) => x.key === open.key); return r?.pos_id ? () => onRule([r.pos_id!], true) : undefined; })()}
        onReview={(() => { const r = rows.find((x) => x.key === open.key); return r?.pos_id ? () => onReview(r.pos_id!) : undefined; })()}
        onHistory={(() => { const r = rows.find((x) => x.key === open.key); return r?.pos_id ? () => onHistory(r.pos_id!) : undefined; })()} /> : null}
      {box ? <ImageLightboxFor sku={box.sku} src={box.src} title={box.title} onClose={() => setBox(null)} /> : null}
    </div>
  );
}

/** กดรูปในตาราง → โหลดรูปทุกแหล่งของ SKU นั้นแล้วเปิดเต็มจอ */
function ImageLightboxFor({ sku, src, title, onClose }: { sku: string; src: string | null; title: string; onClose: () => void }) {
  const [imgs, setImgs] = useState<{ url: string; caption?: string }[] | null>(null);
  useEffect(() => {
    void fetch("/api/img/sku", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ skus: [sku] }) })
      .then((r) => (r.ok ? r.json() : {})).then((j: Record<string, { url: string; source: string }[]>) => {
        const list = [...(src ? [{ url: src, caption: "POS" }] : []), ...(j[sku.trim().toUpperCase()] ?? []).map((x) => ({ url: x.url, caption: x.source }))];
        setImgs(list.length ? list : []);
      }).catch(() => setImgs([]));
  }, [sku, src]);
  if (imgs === null) return null;
  if (!imgs.length) { const fb = skuImageUrl(sku); return fb ? <ImageLightbox images={[{ url: fb }]} title={title} onClose={onClose} /> : null; }
  return <ImageLightbox images={imgs} title={title} onClose={onClose} />;
}

function Tile({ icon, label, value, sub, warn }: { icon: React.ReactNode; label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border px-3.5 py-3 bg-surface ${warn ? "border-warn/40" : "border-line"}`}>
      <p className="text-[11px] text-muted flex items-center gap-1.5"><span className={warn ? "text-warn" : "text-brand"}>{icon}</span>{label}</p>
      <p className="text-[20px] font-semibold tnum mt-0.5">{value}</p>
      {sub ? <p className="text-[11px] text-muted">{sub}</p> : null}
    </div>
  );
}
