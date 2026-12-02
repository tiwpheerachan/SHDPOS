"use client";
// =====================================================================
// สินค้าและราคา → แคตตาล็อกเต็มทุกแบรนด์ (Dataverse MDM + สินค้าใน POS) — ค้นหา/กรอง/เรียง/แบ่งหน้าที่เซิร์ฟเวอร์
//   เน้นราคา: รูป (กดดูเต็มจอ) · สินค้า+สภาพ · แบรนด์ · สถานะ POS · ราคาตอนนี้ (+ชื่อโปร) · ราคาอ้างอิง · ปุ่มตั้งราคา
//   กดแถว = หน้าต่างตั้งราคาสินค้านั้น (SKU ย่อย · ประวัติ/เทมเพลต · กราฟราคา) · ตั้งหลายรายการ = ตามตัวกรอง (ตั้งในหน้าต่าง / Excel / นำเข้า+AI)
//   ยอดขายรายสินค้าอยู่ที่หน้า ยอดขาย → แท็บสินค้า
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, LayoutGrid, Rows3, Download, Loader2, Package, Store, Tag, Sparkles, ChevronDown, ScanLine, Layers, FileDown, FileUp, X, Sheet, Columns3 } from "lucide-react";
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
  const [page, setPage] = useState(0), [pageSize, setPageSize] = useState(() => { try { return Number(localStorage.getItem("catalog.pageSize")) || 100; } catch { return 100; } });
  const [open, setOpen] = useState<{ key: string; title: string } | null>(null);
  const [bulk, setBulk] = useState<null | "menu" | { ids: string[] }>(null), [bulkBusy, setBulkBusy] = useState(false), [bulkErr, setBulkErr] = useState("");
  const [box, setBox] = useState<{ sku: string; title: string; src: string | null } | null>(null);
  const [exporting, setExporting] = useState(false);
  const seq = useRef(0);
  const posMap = useMemo(() => new Map(posProducts.map((p) => [p.id, p])), [posProducts]);
  useEffect(() => { const qq = new URLSearchParams(window.location.search).get("q"); if (qq) { setQ(qq); setQd(qq); } try { const v = localStorage.getItem("catalog.view"); if (v === "grid" || v === "table") setView(v); } catch { /* ไม่มี storage */ } }, []);
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const params = useCallback((offset: number, limit = PAGE) => new URLSearchParams({ ...(qd ? { q: qd } : {}), ...(brand ? { brand } : {}), ...(cond ? { cond } : {}), pos, sort, limit: String(limit), offset: String(offset) }), [qd, brand, cond, pos, sort]);
  // แบ่งหน้า (หน้าละ 50/100/200 แถว) — เปลี่ยนตัวกรอง = กลับหน้าแรก
  const load = useCallback(async (pg: number) => {
    const my = ++seq.current;
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/admin/catalog?${params(pg * pageSize, pageSize)}`, { cache: "no-store" });
      const j = await r.json(); if (r.status === 401) throw Error(L("เซสชันหมดอายุ — รีเฟรชหน้าแล้วล็อกอินใหม่", "Session expired — refresh and sign in", "会话已过期")); if (!r.ok) throw Error(j.error);
      if (my !== seq.current) return;
      setRows(j.rows); setTotal(j.total); setSummary(j.summary); setPage(pg);
      gridRef.current?.scrollTo({ top: 0 });
    } catch (e) { if (my === seq.current) setErr(e instanceof Error ? e.message : String(e)); }
    finally { if (my === seq.current) { setBusy(false); setMore(false); } }
  }, [params, pageSize, L]);
  useEffect(() => { void load(0); }, [qd, brand, cond, pos, sort, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridRef = useRef<HTMLDivElement>(null);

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
        <CatalogGrid rows={rows} busy={busy} offset={page * pageSize} perms={perms} posPrice={posPrice} brandLabel={brandLabel} dateFmt={dateFmt} gridRef={gridRef}
          sort={sort} onSort={setSort} onOpen={(r) => setOpen({ key: r.key, title: r.name })} onImage={(r) => setBox({ sku: r.sku, title: r.name, src: r.image_url })} />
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

      {/* แบ่งหน้า (แบบแถบสถานะ Excel) */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-gradient-to-r from-brand to-[#2B3F7A] text-white/90 px-3 py-1.5 text-[12px]">
        <span className="tnum">{total ? L(`แถว ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} จาก ${formatInt(total)}`, `Rows ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} of ${formatInt(total)}`, `第 ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} 行 / 共 ${formatInt(total)}`) : L("ไม่มีแถว", "No rows", "无数据")}</span>
        {busy ? <Loader2 size={13} className="animate-spin" /> : null}
        <span className="ml-auto inline-flex items-center gap-1">
          <button onClick={() => void load(0)} disabled={!page || busy} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">«</button>
          <button onClick={() => void load(page - 1)} disabled={!page || busy} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">‹</button>
          <span className="tnum px-1">{L("หน้า", "Page", "页")}</span>
          <input key={page} defaultValue={page + 1} onKeyDown={(e) => { if (e.key === "Enter") { const v = Math.max(1, Math.min(Math.ceil(total / pageSize) || 1, Number((e.target as HTMLInputElement).value) || 1)); void load(v - 1); } }} className="w-12 h-7 rounded-md bg-white/15 text-center tnum outline-none focus:bg-white/25" />
          <span className="tnum px-1">/ {formatInt(Math.max(1, Math.ceil(total / pageSize)))}</span>
          <button onClick={() => void load(page + 1)} disabled={(page + 1) * pageSize >= total || busy} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">›</button>
          <button onClick={() => void load(Math.max(0, Math.ceil(total / pageSize) - 1))} disabled={(page + 1) * pageSize >= total || busy} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">»</button>
          <select value={pageSize} onChange={(e) => { const v = Number(e.target.value); setPageSize(v); try { localStorage.setItem("catalog.pageSize", String(v)); } catch { /* ไม่มีที่เก็บ */ } }} className="ml-2 h-7 rounded-md bg-white/15 px-1.5 text-white outline-none [&>option]:text-ink">
            {[50, 100, 200].map((x) => <option key={x} value={x}>{L(`${x} แถว/หน้า`, `${x} / page`, `${x} 行/页`)}</option>)}</select>
        </span>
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

// ═════════════ ตารางสินค้าแบบ Excel ═════════════
// คอลัมน์ครบ (~30) เลื่อนแนวนอน · หัวสีตามกลุ่ม (ธีม) · ตรึงรูป/SKU/ชื่อ · ลากปรับความกว้าง · เลือกคอลัมน์ที่แสดง · คลิกหัวเพื่อเรียง · คลิกแถว = ตั้งราคา
type GKey = "product" | "state" | "price" | "sales" | "action";
const GSTYLE: Record<GKey, { head: string; letter: string; body: string }> = {
  product: { head: "bg-brand/90 text-white", letter: "text-white/55", body: "" },
  state: { head: "bg-peach text-[#7A3B22]", letter: "text-[#7A3B22]/50", body: "bg-peach/[0.12]" },
  price: { head: "bg-aqua text-brand", letter: "text-brand/45", body: "bg-aqua/[0.12]" },
  sales: { head: "bg-mint text-[#1F5E46]", letter: "text-[#1F5E46]/50", body: "bg-mint/[0.14]" },
  action: { head: "bg-lavender text-[#4B3FB8]", letter: "text-[#4B3FB8]/50", body: "" },
};
type GCol = { key: string; label: string; w: number; g: GKey; right?: boolean; sticky?: boolean; server?: string; title?: string };
const colLetter = (i: number) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const GHIDE = "catalog.grid.hidden.v1", GWIDTH = "catalog.grid.widths.v1";
const ls = { get: <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }, set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ไม่มีที่เก็บ */ } } };

function CatalogGrid({ rows, busy, offset, perms, posPrice, brandLabel, dateFmt, gridRef, sort, onSort, onOpen, onImage }: {
  rows: Row[]; busy: boolean; offset: number; perms: { cost: boolean }; posPrice: (r: Row) => PosPrice; brandLabel: (r: Row) => string; dateFmt: (s: string | null) => string;
  gridRef: React.RefObject<HTMLDivElement>; sort: string; onSort: (s: string) => void; onOpen: (r: Row) => void; onImage: (r: Row) => void;
}) {
  const { L } = useI18n();
  const all: GCol[] = useMemo(() => [
    { key: "img", label: L("รูป", "Img", "图"), w: 46, g: "product", sticky: true },
    { key: "sku", label: "SKU", w: 165, g: "product", sticky: true },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 260, g: "product", sticky: true, server: "name" },
    { key: "name_en", label: L("ชื่ออังกฤษ", "English name", "英文名"), w: 180, g: "product" },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 110, g: "product" },
    { key: "brand_src", label: L("ที่มาแบรนด์", "Brand source", "品牌来源"), w: 95, g: "product" },
    { key: "sku_code", label: L("รหัส MDM", "MDM code", "MDM 编码"), w: 150, g: "product" },
    { key: "cond", label: L("สภาพ", "Condition", "状态"), w: 100, g: "state" },
    { key: "sn", label: "SN", w: 50, g: "state" },
    { key: "pos", label: L("สถานะ POS", "POS status", "POS 状态"), w: 100, g: "state" },
    { key: "list", label: L("ราคาหลัก", "List price", "标价"), w: 100, g: "price", right: true, server: "price" },
    { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 110, g: "price", right: true, server: "price" },
    { key: "promo", label: L("ชื่อโปร", "Promo", "促销"), w: 140, g: "price" },
    { key: "promo_end", label: L("โปรถึง", "Promo ends", "促销结束"), w: 95, g: "price" },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 100, g: "price", right: true, title: L("ค่าประมาณ Dataverse จากยอดขายย้อนหลัง", "Dataverse estimate", "Dataverse 估算") },
    { key: "diff", label: L("ต่างจากอ้างอิง", "vs ref.", "与参考差"), w: 90, g: "price", right: true },
    ...(perms.cost ? [{ key: "cost", label: L("ทุน", "Cost", "成本"), w: 90, g: "price" as GKey, right: true }] : []),
    { key: "on_hand", label: L("สต๊อก", "Stock", "库存"), w: 75, g: "sales", right: true, server: "stock" },
    { key: "stock_br", label: L("สาขาที่มีของ", "Branches w/ stock", "有货门店"), w: 90, g: "sales", right: true },
    { key: "u90", label: L("ชิ้น 90 วัน", "Units 90d", "90天件数"), w: 85, g: "sales", right: true, server: "revenue" },
    { key: "r90", label: L("ยอด 90 วัน", "Sales 90d", "90天销售额"), w: 115, g: "sales", right: true, server: "revenue" },
    { key: "b90", label: L("บิล 90 วัน", "Bills 90d", "90天单数"), w: 80, g: "sales", right: true },
    { key: "a90", label: L("ราคาขายจริงเฉลี่ย", "Avg sold price", "实售均价"), w: 115, g: "sales", right: true },
    { key: "br90", label: L("สาขาที่ขาย 90 วัน", "Selling branches", "销售门店"), w: 100, g: "sales", right: true },
    { key: "last", label: L("ขายล่าสุด", "Last sold", "最近售出"), w: 95, g: "sales" },
    { key: "uall", label: L("ชิ้นทั้งหมด", "Units all-time", "累计件数"), w: 95, g: "sales", right: true },
    { key: "rall", label: L("ยอดทั้งหมด", "Sales all-time", "累计销售额"), w: 125, g: "sales", right: true },
    { key: "act", label: "", w: 84, g: "action" },
  ], [L, perms.cost]);
  const [hidden, setHidden] = useState<string[]>(() => ls.get<string[]>(GHIDE, ["name_en", "sku_code"]));
  const [widths, setWidths] = useState<Record<string, number>>(() => ls.get<Record<string, number>>(GWIDTH, {}));
  useEffect(() => ls.set(GHIDE, hidden), [hidden]);
  useEffect(() => ls.set(GWIDTH, widths), [widths]);
  const [colsOpen, setColsOpen] = useState(false);
  const cols = all.filter((c) => !hidden.includes(c.key) || c.sticky).map((c) => ({ ...c, w: widths[c.key] ?? c.w }));
  const left = useMemo(() => { const m: Record<string, number> = {}; let x = 40; for (const c of cols) if (c.sticky) { m[c.key] = x; x += c.w; } return m; }, [cols]);
  const [local, setLocal] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const resizing = useRef<{ key: string; x: number; w: number } | null>(null);
  useEffect(() => {
    const mv = (e: MouseEvent) => { const r = resizing.current; if (r) setWidths((w) => ({ ...w, [r.key]: Math.max(40, Math.min(600, r.w + e.clientX - r.x)) })); };
    const up = () => { resizing.current = null; document.body.style.cursor = ""; };
    window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
  }, []);
  const val = (r: Row, k: string): number | string | null => {
    const pp = posPrice(r);
    switch (k) {
      case "list": return r.pos_id ? n(pp?.price ?? r.price) || null : null;
      case "now": return r.pos_id ? n(pp?.current_price ?? r.price) || null : null;
      case "ref": return n(r.ref_price) || null;
      case "diff": { const now = n(pp?.current_price ?? r.price), ref = n(r.ref_price); return now && ref ? ((now - ref) / ref) * 100 : null; }
      case "cost": return n(r.cost) || null;
      case "on_hand": return r.on_hand; case "stock_br": return r.stock_branches; case "u90": return r.units_90d; case "r90": return r.revenue_90d; case "b90": return r.bills_90d;
      case "a90": return r.avg_price_90d; case "br90": return r.branches_90d; case "uall": return r.units_all; case "rall": return r.revenue_all;
      case "name": return r.name; case "sku": return r.sku; case "brand": return brandLabel(r); case "last": return r.last_sold;
      default: return null;
    }
  };
  const shown = useMemo(() => {
    if (!local) return rows;
    return [...rows].sort((a, b) => { const x = val(a, local.key), y = val(b, local.key); if (typeof x === "number" || typeof y === "number") return ((Number(x) || 0) - (Number(y) || 0)) * local.dir; return String(x ?? "").localeCompare(String(y ?? "")) * local.dir; });
  }, [rows, local]); // eslint-disable-line react-hooks/exhaustive-deps
  const clickHead = (c: GCol) => { if (c.key === "img" || c.key === "act") return; if (c.server && (c.server !== sort || local)) { setLocal(null); onSort(c.server); return; } setLocal((s) => (s?.key === c.key ? (s.dir === -1 ? { key: c.key, dir: 1 } : null) : { key: c.key, dir: -1 })); };
  const money = (x: number | null) => (x ? formatTHB(x, false) : "");
  const num = (x: number | null) => (x != null && x !== 0 ? formatInt(x) : "");
  const cell = (r: Row, c: GCol): React.ReactNode => {
    const pp = posPrice(r);
    switch (c.key) {
      case "img": return <button onClick={(e) => { e.stopPropagation(); onImage(r); }} className="w-7 h-7 rounded-md overflow-hidden border border-line block mx-auto hover:ring-2 hover:ring-coral/50"><SkuImage sku={r.sku} src={r.image_url} iconSize={11} className="w-full h-full" /></button>;
      case "sku": return <span className="font-mono text-[11.5px]" translate="no">{r.sku}</span>;
      case "name": return <span className="font-medium" translate="no">{r.name}</span>;
      case "name_en": return <span translate="no">{r.name_en ?? ""}</span>;
      case "brand": return <span translate="no">{brandLabel(r)}</span>;
      case "brand_src": return r.brand_origin === "dataverse_auto" ? <span className="text-warn">{L("อัตโนมัติ", "Auto", "自动")}</span> : r.brand_id ? L("ตั้งเอง", "Manual", "手动") : "";
      case "sku_code": return <span className="font-mono text-[11px]" translate="no">{r.sku_code}</span>;
      case "cond": return <span className={`text-[10.5px] px-1.5 py-px rounded-md ${condTone(r.cond)}`}>{condName(L, r.cond, r.cond_grade)}</span>;
      case "sn": return (r.track_serial ?? r.serial_tracking) ? <ScanLine size={13} className="mx-auto text-muted" /> : "";
      case "pos": return r.pos_id ? (r.is_active ? <span className="text-[10.5px] px-1.5 py-px rounded-full bg-ok/12 text-ok">{L("เปิดขาย", "On sale", "在售")}</span> : <span className="text-[10.5px] px-1.5 py-px rounded-full bg-surface2 text-muted">{L("ปิด/รอตรวจ", "Off", "未上架")}</span>) : <span className="text-[10.5px] px-1.5 py-px rounded-full border border-dashed border-line text-muted">{L("ยังไม่นำเข้า", "Not in POS", "未导入")}</span>;
      case "now": { const v = val(r, "now") as number | null; const sp = pp?.rule_id && pp.current_price !== pp.price; return r.pos_id && !v ? <span className="text-[10.5px] text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span> : <span className={sp ? "text-danger font-semibold" : "font-semibold"}>{money(v)}</span>; }
      case "promo": return pp?.rule_name ? <span className="text-danger" translate="no">{pp.rule_name}</span> : "";
      case "promo_end": return pp?.rule_ends_at ? dateFmt(pp.rule_ends_at.slice(0, 10)) : "";
      case "diff": { const d = val(r, "diff") as number | null; return d == null ? "" : <span className={d < -3 ? "text-warn" : "text-muted"}>{d >= 0 ? "+" : ""}{d.toFixed(0)}%</span>; }
      case "last": return r.last_sold ? dateFmt(r.last_sold) : "";
      case "list": case "ref": case "cost": case "r90": case "a90": case "rall": return money(val(r, c.key) as number | null);
      case "on_hand": case "stock_br": case "u90": case "b90": case "br90": case "uall": return num(val(r, c.key) as number | null);
      case "act": return <span className={`h-6 px-2 rounded-md text-[11px] inline-flex items-center gap-1 ${r.pos_id ? "bg-coral/15 text-[#4B3FB8] group-hover:bg-coral group-hover:text-white" : "text-muted"}`}><Tag size={11} />{r.pos_id ? L("ตั้งราคา", "Price", "定价") : L("ดู", "View", "查看")}</span>;
      default: return "";
    }
  };
  const totalW = cols.reduce((s, c) => s + c.w, 0) + 40;
  return (
    <div className="relative">
      <div className="flex items-center justify-end mb-1.5 gap-2 text-[11.5px] text-muted">
        <span className="mr-auto">{L("เลื่อนซ้าย–ขวาเพื่อดูคอลัมน์ทั้งหมด · ลากขอบหัวคอลัมน์เพื่อปรับความกว้าง · คลิกหัวเพื่อเรียง · คลิกแถวเพื่อตั้งราคา", "Scroll sideways for all columns · drag header edges to resize · click a header to sort · click a row to price", "左右滚动查看全部列 · 拖动表头边缘调整宽度 · 点击表头排序 · 点击行定价")}</span>
        {Object.keys(widths).length ? <button onClick={() => setWidths({})} className="underline">{L("คืนความกว้าง", "Reset widths", "重置列宽")}</button> : null}
        <span className="relative">
          <button onClick={() => setColsOpen(!colsOpen)} className="h-7 px-2 rounded-md border border-line bg-surface inline-flex items-center gap-1 text-ink"><Columns3 size={13} />{L(`คอลัมน์ (${cols.length}/${all.length})`, `Columns (${cols.length}/${all.length})`, `列 (${cols.length}/${all.length})`)}</button>
          {colsOpen ? <>
            <div className="fixed inset-0 z-40" onClick={() => setColsOpen(false)} />
            <div className="absolute right-0 z-50 mt-1 w-[240px] rounded-xl border border-line bg-surface shadow-pop p-2 max-h-[60vh] overflow-auto">
              {all.filter((c) => !c.sticky && c.key !== "act").map((c) => (
                <label key={c.key} className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-surface2 cursor-pointer text-ink">
                  <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => setHidden((h) => (h.includes(c.key) ? h.filter((x) => x !== c.key) : [...h, c.key]))} className="accent-[rgb(var(--c-coral))]" />
                  <span className={`w-2 h-2 rounded-full ${GSTYLE[c.g].head.split(" ")[0]}`} />{c.label}</label>))}
              <button onClick={() => setHidden(["name_en", "sku_code"])} className="mt-1 w-full text-left px-1.5 py-1 underline">{L("ค่าเริ่มต้น", "Defaults", "默认")}</button>
            </div></> : null}
        </span>
      </div>
      <div ref={gridRef} className="overflow-auto rounded-xl border border-line bg-surface" style={{ maxHeight: "calc(100vh - 330px)", minHeight: 240 }}>
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ width: totalW, tableLayout: "fixed" }}>
          <colgroup><col style={{ width: 40 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
          <thead className="sticky top-0 z-20"><tr style={{ height: 40 }}>
            <th className="sticky left-0 z-30 bg-brand/90 border-b border-r border-white/10" />
            {cols.map((c, ci) => { const st = GSTYLE[c.g], act = (local?.key === c.key) || (!local && c.server === sort && ["name", "price", "stock", "revenue"].includes(sort) && (c.key === ({ name: "name", price: "now", stock: "on_hand", revenue: "r90" } as Record<string, string>)[sort]));
              return (
                <th key={c.key} style={c.sticky ? { left: left[c.key] } : undefined} title={c.title}
                  className={`${c.sticky ? "sticky z-30" : ""} relative border-b border-r border-black/5 px-2 py-1 align-bottom font-normal ${st.head} ${c.right ? "text-right" : "text-left"}`}>
                  <span className={`block text-[9.5px] leading-none mb-1 ${st.letter}`}>{colLetter(ci)}</span>
                  <span onClick={() => clickHead(c)} className={`block whitespace-nowrap overflow-hidden text-ellipsis text-[11.5px] font-semibold ${c.key !== "img" && c.key !== "act" ? "cursor-pointer" : ""}`}>{c.label}{act ? (local?.dir === 1 ? " ↑" : " ↓") : ""}</span>
                  <span onMouseDown={(e) => { e.preventDefault(); resizing.current = { key: c.key, x: e.clientX, w: c.w }; document.body.style.cursor = "col-resize"; }} onDoubleClick={() => setWidths((w) => { const x = { ...w }; delete x[c.key]; return x; })}
                    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-coral/60" />
                </th>); })}
          </tr></thead>
          <tbody>{shown.map((r, i) => (
            <tr key={r.key} onClick={() => onOpen(r)} style={{ height: 34 }} className="group cursor-pointer">
              <td className="sticky left-0 z-10 bg-surface2 group-hover:bg-coral/20 border-b border-r border-line/60 text-[10.5px] text-center tnum text-muted">{offset + i + 1}</td>
              {cols.map((c) => (
                <td key={c.key} style={c.sticky ? { left: left[c.key] } : undefined}
                  className={`${c.sticky ? "sticky z-10 bg-surface" : GSTYLE[c.g].body} group-hover:!bg-coral/[0.08] border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""} ${c.key === "img" || c.key === "sn" || c.key === "act" ? "text-center px-1" : ""}`}
                  title={c.key === "name" ? r.name : undefined}>{cell(r, c)}</td>))}
            </tr>))}</tbody>
        </table>
        {!rows.length && !busy ? <p className="text-center text-sm text-muted py-12">{L("ไม่พบสินค้าตามตัวกรอง", "No products match", "没有符合的商品")}</p> : null}
        {busy && !rows.length ? <div className="py-12 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : null}
      </div>
    </div>
  );
}
