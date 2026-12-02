"use client";
// =====================================================================
// สินค้าและราคา → แคตตาล็อกเต็มทุกแบรนด์ (Dataverse MDM + สินค้าใน POS) — ค้นหา/กรอง/เรียง/แบ่งหน้าที่เซิร์ฟเวอร์
//   เน้นราคา: รูป (กดดูเต็มจอ) · สินค้า+สภาพ · แบรนด์ · สถานะ POS · ราคาตอนนี้ (+ชื่อโปร) · ราคาอ้างอิง · ปุ่มตั้งราคา
//   กดแถว = หน้าต่างตั้งราคาสินค้านั้น (SKU ย่อย · ประวัติ/เทมเพลต · กราฟราคา) · ตั้งหลายรายการ = ตามตัวกรอง (ตั้งในหน้าต่าง / Excel / นำเข้า+AI)
//   ยอดขายรายสินค้าอยู่ที่หน้า ยอดขาย → แท็บสินค้า
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, LayoutGrid, Rows3, Download, Loader2, Package, Store, Tag, Sparkles, ChevronDown, ScanLine, Layers, FileDown, FileUp, X, Sheet } from "lucide-react";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { ImageLightbox } from "@/components/image-lightbox";
import { condName, condTone, type PosPrice } from "@/components/admin/catalog-detail-drawer";
import { PriceDialog, type PosP } from "@/components/admin/price-dialog";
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
type PosInfo = PosP & { rule_ends_at: string | null; branch_rules: number };
type Branch = { id: string; code: string; name: string; name_th: string | null; brand_id: string | null; brand_ids?: string[] };
type Ref = { id: string; name: string; origin?: string | null };

const PAGE = 60;
const n = (x: number | null | undefined) => Number(x) || 0;

export function CatalogTable({ brands, posProducts, branches, perms, onSaved, onExport, onImport, onSheet }: {
  brands: Ref[]; posProducts: PosInfo[]; branches: Branch[]; perms: { list: boolean; period: boolean; review: boolean; cost: boolean };
  /** หลังตั้งราคา → โหลดราคาใหม่ */ onSaved: () => void;
  /** ดาวน์โหลดเทมเพลต Excel เฉพาะสินค้าที่กรอง */ onExport: (posIds: string[]) => void; /** นำเข้าไฟล์ราคา (AI ตรวจ) */ onImport: () => void; /** เปิดในมุมมองตาราง Excel (เฉพาะที่กรอง) */ onSheet: (posIds: string[]) => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [brand, setBrand] = useState(""), [cond, setCond] = useState("normal"), [pos, setPos] = useState("all"), [sort, setSort] = useState("revenue");
  const [view, setView] = useState<"table" | "grid">("table");
  const [rows, setRows] = useState<Row[]>([]), [total, setTotal] = useState(0), [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [more, setMore] = useState(false);
  const [open, setOpen] = useState<{ key: string; title: string } | null>(null);
  const [bulk, setBulk] = useState<null | "menu" | { ids: string[] }>(null), [bulkBusy, setBulkBusy] = useState(false), [bulkErr, setBulkErr] = useState("");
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
  const filteredPosIds = async () => {
    const ids: string[] = [];
    for (let off = 0; off < Math.min(total, 3000); off += 200) {
      const r = await fetch(`/api/admin/catalog?${params(off, 200)}`, { cache: "no-store" }); const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw Error(L("เซสชันหมดอายุ — กรุณาเข้าสู่ระบบใหม่ (รีเฟรชหน้าแล้วล็อกอิน) ร่างในตาราง Excel ยังอยู่", "Session expired — please sign in again (refresh and log in). Your sheet draft is kept.", "会话已过期 — 请重新登录（刷新后登录），表格草稿仍保留"));
      if (!r.ok) throw Error(j.error ?? L("โหลดรายการไม่สำเร็จ", "Couldn't load the list", "加载列表失败"));
      for (const x of j.rows as Row[]) if (x.pos_id) ids.push(x.pos_id);
      if (j.rows.length < 200) break;
    }
    return [...new Set(ids)];
  };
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <Tile icon={<Package size={14} />} label={L("SKU ตามตัวกรอง", "SKUs (filtered)", "SKU（筛选后）")} value={formatInt(total)} />
        <Tile icon={<Store size={14} />} label={L("อยู่ใน POS · เปิดขาย", "In POS · on sale", "已在 POS · 在售")} value={`${formatInt(summary?.in_pos ?? 0)} · ${formatInt(summary?.active ?? 0)}`} />
        <Tile icon={<Tag size={14} />} label={L("อยู่ใน POS แต่ยังไม่มีราคา", "In POS, no price", "POS 无价格")} value={formatInt(summary?.noprice ?? 0)} warn={(summary?.noprice ?? 0) > 0} />
        <Tile icon={<Sparkles size={14} />} label={L("กำลังใช้ราคาโปร", "On promo now", "促销中")} value={formatInt(posProducts.filter((p) => p.rule_id).length)} />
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
            <option value="revenue">{L("เรียง: ขายดีก่อน", "Sort: best sellers", "排序：畅销优先")}</option>
            <option value="price">{L("เรียง: ราคา", "Sort: price", "排序：价格")}</option>
            <option value="stock">{L("เรียง: สต๊อก", "Sort: stock", "排序：库存")}</option>
            <option value="name">{L("เรียง: ชื่อ A–Z", "Sort: name A–Z", "排序：名称")}</option>
          </select>
          <div className="ml-auto flex items-center gap-1.5">
            <button onClick={() => { setBulkErr(""); setBulk("menu"); }} disabled={!total} className="h-9 px-3.5 rounded-xl bg-ink text-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40"><Layers size={14} />{L("ตั้งราคาหลายรายการ", "Bulk pricing", "批量定价")}</button>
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
            {seg("noprice", pos, setPos, L("รอตั้งราคา", "No price", "待定价"))}{seg("not_in", pos, setPos, L("ยังไม่นำเข้า", "Not in POS", "未导入"))}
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
                <th className="border-b border-line text-right font-medium px-2 py-2">{L("ราคาขายตอนนี้", "Selling now", "当前售价")}</th>
                <th className="border-b border-line text-right font-medium px-2 py-2" title={L("ค่าประมาณของ Dataverse จากข้อมูลขายย้อนหลัง", "Dataverse estimate from historical sales", "Dataverse 根据历史销售的估算")}>{L("ราคาอ้างอิง", "Reference", "参考价")}</th>
                <th className="border-b border-line px-3 py-2" />
              </tr></thead>
              <tbody>
                {rows.map((r) => {
                  const pp = posPrice(r), price = n(pp?.current_price ?? r.price), special = pp?.rule_id && pp.current_price !== pp.price;
                  const ref = n(r.ref_price);
                  return (
                    <tr key={r.key} onClick={() => setOpen({ key: r.key, title: r.name })} className="group hover:bg-brand/[0.035] cursor-pointer">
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
                        {r.pos_id ? (price ? <><span className={`font-semibold ${special ? "text-danger" : ""}`}>{formatTHB(price, false)}</span>
                          {special ? <span className="block text-[10.5px] text-danger">{pp?.rule_name}<span className="text-muted line-through ml-1">{formatTHB(n(pp?.price), false)}</span></span> : null}</>
                          : <span className="text-[11px] px-2 py-0.5 rounded-full bg-warn/12 text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span>) : <span className="text-muted">—</span>}
                      </td>
                      <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">{ref ? <>{formatTHB(ref, false)}{price ? <span className={`block text-[10.5px] ${price < ref * 0.97 ? "text-warn" : "text-muted"}`}>{price >= ref ? "+" : ""}{(((price - ref) / ref) * 100).toFixed(0)}%</span> : null}</> : <span className="text-muted">—</span>}</td>
                      <td className="border-b border-line/70 px-3 py-2 text-right whitespace-nowrap">
                        <span className={`h-8 px-3 rounded-lg text-[12px] inline-flex items-center gap-1.5 ${r.pos_id ? "border border-line group-hover:border-brand" : "text-muted"}`}><Tag size={13} />{r.pos_id ? L("ตั้งราคา", "Set price", "定价") : L("ดู", "View", "查看")}</span>
                      </td>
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
              <button key={r.key} onClick={() => setOpen({ key: r.key, title: r.name })} className="card p-2 text-left hover:shadow-card hover:border-brand/30 transition flex flex-col">
                <span className="relative block aspect-square rounded-xl overflow-hidden border border-line">
                  <SkuImage sku={r.sku} src={r.image_url} iconSize={26} className="w-full h-full" />
                  {r.cond !== "normal" ? <span className={`absolute bottom-1.5 left-1.5 text-[9.5px] px-1.5 py-0.5 rounded-md ${condTone(r.cond)} bg-surface/90`}>{condName(L, r.cond, r.cond_grade)}</span> : null}
                  <span className={`absolute top-1.5 right-1.5 text-[9.5px] px-1.5 py-0.5 rounded-md ${r.pos_id ? (r.is_active ? "bg-ok text-white" : "bg-surface/90 text-muted") : "bg-surface/90 text-muted border border-dashed border-line"}`}>{r.pos_id ? (r.is_active ? L("เปิดขาย", "On sale", "在售") : L("ปิด", "Off", "未上架")) : L("ยังไม่นำเข้า", "Not in POS", "未导入")}</span>
                </span>
                <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-brand/80 truncate" translate="no">{brandLabel(r)}</span>
                <span className="text-[12px] font-medium leading-snug line-clamp-2 flex-1" translate="no">{r.name}</span>
                <span className="mt-1 flex items-end justify-between gap-1">
                  <span className="tnum text-[13px] font-bold">{price ? formatTHB(price, false) : n(r.ref_price) ? <span className="text-muted font-medium text-[11.5px]">~{formatTHB(n(r.ref_price), false)}</span> : "—"}</span>
                  {pp?.rule_name ? <span className="text-[10px] text-danger truncate max-w-[50%]">{pp.rule_name}</span> : null}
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

      {open ? <PriceDialog itemKey={open.key} title={open.title} posProducts={posProducts} branches={branches} perms={perms} onClose={() => setOpen(null)} onSaved={onSaved} /> : null}
      {bulk && typeof bulk === "object" ? <PriceDialog title={L(`ตั้งราคา ${bulk.ids.length} รายการตามตัวกรอง`, `Pricing ${bulk.ids.length} filtered items`, `为筛选的 ${bulk.ids.length} 项定价`)} initialPosIds={bulk.ids} posProducts={posProducts} branches={branches} perms={perms} onClose={() => setBulk(null)} onSaved={onSaved} /> : null}
      {bulk === "menu" ? (
        <div className="fixed inset-0 z-[80] bg-black/40 grid place-items-center p-4" onClick={() => setBulk(null)}>
          <div className="w-full max-w-md rounded-2xl bg-surface border border-line shadow-pop p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-center"><p className="font-semibold mr-auto">{L("ตั้งราคาหลายรายการ", "Bulk pricing", "批量定价")}</p>{bulkErr ? <p role="alert" className="basis-full order-last mt-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[12px] text-danger">{bulkErr}</p> : null}<button onClick={() => setBulk(null)} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2"><X size={16} /></button></div>
            <p className="text-[12px] text-muted">{L(`ใช้กับสินค้าในตัวกรองตอนนี้ที่อยู่ใน POS (${formatInt(summary?.in_pos ?? 0)} รายการ) — สินค้าที่ยังไม่อยู่ใน POS ตั้งราคาไม่ได้`, `Applies to filtered items already in POS (${formatInt(summary?.in_pos ?? 0)}) — items not in POS can't be priced`, `适用于当前筛选中已在 POS 的商品（${formatInt(summary?.in_pos ?? 0)}）`)}</p>
            {([[<Tag key="a" size={16} />, L("ตั้งราคาในหน้าต่างเดียว", "Set prices in one dialog", "在一个窗口中定价"), L("ราคาโปร/ช่วงเวลา หรือราคาปกติ ให้ทุกรายการพร้อมกัน · ตรวจและยืนยันก่อนบันทึก", "Promo/period or list price for all at once · review & confirm", "一次性设置促销价或标价"), async () => { setBulkBusy(true); try { const ids = await filteredPosIds(); setBulk(ids.length ? { ids } : null); } finally { setBulkBusy(false); } }],
              [<Sheet key="s" size={16} />, L("ตั้งราคาในตาราง Excel บนเว็บ (เฉพาะที่กรอง)", "Price in the web Excel sheet (filtered only)", "在网页 Excel 表格中定价（仅筛选）"), L("กรอกเหมือน Excel · วางจาก Excel ได้ · ตรวจกฎ + AI ก่อนบันทึก", "Type like Excel · paste from Excel · rules + AI check before saving", "像 Excel 一样填写 · 可粘贴 · 保存前规则 + AI 检查"), async () => { setBulkBusy(true); try { const ids = await filteredPosIds(); setBulk(null); onSheet(ids); } finally { setBulkBusy(false); } }],
              [<FileDown key="b" size={16} />, L("ดาวน์โหลดเทมเพลต Excel (เฉพาะที่กรอง)", "Download Excel template (filtered only)", "下载 Excel 模板（仅筛选）"), L("กรอกราคาในไฟล์ แล้วนำเข้ากลับ", "Fill prices in the file, then import", "在文件中填写价格后导入"), async () => { setBulkBusy(true); try { const ids = await filteredPosIds(); setBulk(null); onExport(ids); } finally { setBulkBusy(false); } }],
              [<FileUp key="c" size={16} />, L("นำเข้าไฟล์ราคา (AI ตรวจ)", "Import price file (AI review)", "导入价格文件（AI 审核）"), L("พรีวิว · AI ตรวจความผิดปกติ · ยืนยันก่อนใช้ · ย้อนกลับทั้งชุดได้", "Preview · AI checks anomalies · confirm · revertible", "预览 · AI 检查 · 确认 · 可整批撤回"), async () => { setBulk(null); onImport(); }]] as const).map(([icon, t, d, fn], k) => (
              <button key={k} disabled={bulkBusy} onClick={() => { setBulkErr(""); void Promise.resolve(fn()).catch((e: unknown) => setBulkErr(e instanceof Error ? e.message : String(e))); }} className="w-full text-left rounded-xl border border-line p-3 hover:border-brand/50 flex gap-3 disabled:opacity-50">
                <span className="w-9 h-9 rounded-lg bg-brand/10 text-brand grid place-items-center shrink-0">{bulkBusy && k < 3 ? <Loader2 size={16} className="animate-spin" /> : icon}</span>
                <span><span className="block text-[13px] font-semibold">{t}</span><span className="block text-[11.5px] text-muted">{d}</span></span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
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
