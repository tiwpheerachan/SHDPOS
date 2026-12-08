"use client";
// =====================================================================
// สินค้าและราคา → แคตตาล็อกเต็มทุกแบรนด์ (Dataverse MDM + สินค้าใน POS) — ค้นหา/กรอง/เรียง/แบ่งหน้าที่เซิร์ฟเวอร์
//   เน้นราคา: รูป (กดดูเต็มจอ) · สินค้า+สภาพ · แบรนด์ · สถานะ POS · ราคาตอนนี้ (+ชื่อโปร) · ราคาอ้างอิง · ปุ่มตั้งราคา
//   กดแถว = หน้าต่างตั้งราคาสินค้านั้น (SKU ย่อย · ประวัติ/เทมเพลต · กราฟราคา) · ตั้งหลายรายการ = ตามตัวกรอง (ตั้งในหน้าต่าง / Excel / นำเข้า+AI)
//   ยอดขายรายสินค้าอยู่ที่หน้า ยอดขาย → แท็บสินค้า
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ban, Gift, PackageCheck, Search, LayoutGrid, Rows3, Download, Loader2, Package, Store, Tag, Sparkles, ChevronDown, ScanLine, Layers, FileDown, FileUp, X, Sheet, Columns3, Copy, Hash, Type, Filter, FilterX, ArrowDownAZ, ArrowUpZA, Image as ImageIcon, EyeOff } from "lucide-react";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { ImageLightbox } from "@/components/image-lightbox";
import { condName, condTone, type PosPrice } from "@/components/admin/catalog-detail-drawer";
import { PriceDialog, type PosP } from "@/components/admin/price-dialog";
import { useSession } from "@/lib/store/session";
import { hiddenCols } from "@/lib/field-access";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { cachedJson, invalidateCache } from "@/lib/client-cache";
import { BulkPricingModal } from "@/components/admin/bulk-pricing-modal";
import { BulkActivateDrawer, type ActivateRow } from "@/components/admin/bulk-activate-drawer";
import { SaleControlsDrawer } from "@/components/admin/sale-controls-drawer";
import { SheetViewTabs } from "@/components/admin/sheet-view-tabs";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, copyText, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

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

export function CatalogTable({ brands, categories = [], posProducts, branches, perms, onSaved, onReload, onExport, onImport, onSheet }: {
  brands: Ref[]; categories?: Ref[]; posProducts: PosInfo[]; branches: Branch[]; perms: { list: boolean; period: boolean; review: boolean; cost: boolean; bulk?: boolean; block?: boolean; hold?: boolean; gift?: boolean };
  /** หลังตั้งราคา → โหลดราคาใหม่ */ onSaved: () => void; /** โหลดสินค้า/ราคาใหม่และรอจนเสร็จ (หลังสร้างสินค้าใน POS) */ onReload?: () => Promise<void>;
  /** ดาวน์โหลดเทมเพลต Excel เฉพาะสินค้าที่กรอง */ onExport: (posIds: string[]) => void; /** นำเข้าไฟล์ราคา (AI ตรวจ) */ onImport: () => void; /** เปิดในมุมมองตาราง Excel (เฉพาะที่กรอง) */ onSheet: (posIds: string[]) => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [brand, setBrand] = useState(""), [cond, setCond] = useState("normal"), [pos, setPos] = useState("all"), [sort, setSort] = useState("revenue");
  const [view, setView] = useState<"table" | "grid">("table");
  // ข้อมูลทั้งชุดตามตัวกรองหลัก (ค้นหา/แบรนด์/สภาพ/สถานะ POS) — ดึงทีละ 5,000 แถว แล้วกรองคอลัมน์/เรียง/แบ่งหน้าในเครื่อง (ตัวกรองเห็นทุกแถว ไม่ใช่แค่หน้าที่เปิด)
  const [all, setAll] = useState<Row[]>([]), [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [progress, setProgress] = useState<{ got: number; total: number } | null>(null);
  const [page, setPage] = useState(0), [pageSize, setPageSize] = useState(() => { try { return Number(localStorage.getItem("catalog.pageSize")) || 100; } catch { return 100; } });
  const [colFilters, setColFilters] = useState<ColFilters>({}), [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [gHidden, setGHidden] = useState<string[]>(() => ls.get<string[]>(GHIDE, DEFAULT_HIDDEN)), [gWidths, setGWidths] = useState<Record<string, number>>(() => ls.get<Record<string, number>>(GWIDTH, {}));
  useEffect(() => ls.set(GHIDE, gHidden), [gHidden]);
  useEffect(() => ls.set(GWIDTH, gWidths), [gWidths]);
  const [open, setOpen] = useState<{ key: string; title: string } | null>(null);
  const [bulk, setBulk] = useState<null | "menu" | { ids: string[] }>(null), [bulkBusy, setBulkBusy] = useState(false), [bulkErr, setBulkErr] = useState("");
  const [box, setBox] = useState<{ sku: string; title: string; src: string | null } | null>(null);
  const [exporting, setExporting] = useState(false);
  const seq = useRef(0);
  const posMap = useMemo(() => new Map(posProducts.map((p) => [p.id, p])), [posProducts]);
  useEffect(() => { const qq = new URLSearchParams(window.location.search).get("q"); if (qq) { setQ(qq); setQd(qq); } try { const v = localStorage.getItem("catalog.view"); if (v === "grid" || v === "table") setView(v); } catch { /* ไม่มี storage */ } }, []);
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const params = useCallback((offset: number, limit = PAGE) => new URLSearchParams({ ...(qd ? { q: qd } : {}), ...(brand ? { brand } : {}), ...(cond ? { cond } : {}), pos, sort: "revenue", limit: String(limit), offset: String(offset), bulk: "1" }), [qd, brand, cond, pos]);
  const load = useCallback(async () => {
    const my = ++seq.current;
    setBusy(true); setErr(""); setProgress(null);
    try {
      let got: Row[] = [], total = 0;
      for (let off = 0; off < 60000; off += 5000) {
        const url = `/api/admin/catalog?${params(off, 5000)}`;
        const r = await cachedJson<{ rows: Row[]; total: number; summary: Summary }>(url).then((j) => ({ ok: true, status: 200, j }), (e: { status?: number; message: string }) => ({ ok: false, status: e.status ?? 500, j: { error: e.message } as Record<string, unknown> }));
        const j = r.j as Record<string, unknown> & { rows: Row[]; total: number; summary: Summary }; if (r.status === 401) throw Error(L("เซสชันหมดอายุ — รีเฟรชหน้าแล้วล็อกอินใหม่", "Session expired — refresh and sign in", "会话已过期")); if (!r.ok) throw Error(String(j.error ?? "error"));
        if (my !== seq.current) return;
        got = [...got, ...(j.rows as Row[])]; total = j.total;
        if (off === 0) setSummary(j.summary);
        setAll(got); setProgress({ got: got.length, total });
        if (got.length >= total || (j.rows as Row[]).length < 5000) break;
      }
    } catch (e) { if (my === seq.current) setErr(e instanceof Error ? e.message : String(e)); }
    finally { if (my === seq.current) { setBusy(false); setProgress(null); } }
  }, [params, L]);
  useEffect(() => { setPage(0); void load(); }, [qd, brand, cond, pos]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridRef = useRef<HTMLDivElement>(null);
  const brandLabel0 = (r: Row) => r.brand_name ? `${r.brand_name}` : L("ไม่มีแบรนด์", "No brand", "无品牌");
  const posPrice0 = (r: Row): PosPrice => { const p = r.pos_id ? posMap.get(r.pos_id) : null; return p ? { current_price: p.current_price, price: p.price, rule_id: p.rule_id, rule_name: p.rule_name, rule_ends_at: p.rule_ends_at, branch_rules: p.branch_rules } : null; };
  // สิทธิ์รายคอลัมน์ (ตั้งที่ ผู้ใช้ & สิทธิ์ › ข้อมูลที่เห็นได้ › สินค้าและราคา) — เซิร์ฟเวอร์ตัดข้อมูลแล้ว หน้าจอซ่อนคอลัมน์ให้ตรงกัน
  const { employee } = useSession();
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "pricing"), [employee?.field_access]);
  const gcols = useMemo(() => catalogCols(L, perms.cost).filter((c) => !noCols.has(c.key === "promo" ? "promo_cur" : c.key)), [L, perms.cost, noCols]);
  const typeOf = useCallback((k: string): ColType => gcols.find((c) => c.key === k)?.type ?? "text", [gcols]);
  const textOf = useCallback((r: Row, k: string) => cellTextOf(r, k, L, posPrice0, brandLabel0), [L, posMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => applyColFilters(all, colFilters, textOf, typeOf), [all, colFilters, textOf, typeOf]);
  const sorted = useMemo(() => {
    if (!colSort) return filtered;
    const t = typeOf(colSort.key);
    return [...filtered].sort((a, b) => { const x = textOf(a, colSort.key), y = textOf(b, colSort.key); if (x === "" && y !== "") return 1; if (y === "" && x !== "") return -1; return (t === "number" ? (Number(x) || 0) - (Number(y) || 0) : x.localeCompare(y)) * colSort.dir; });
  }, [filtered, colSort, textOf, typeOf]);
  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { if (page >= pages) setPage(0); }, [pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => sorted.slice(page * pageSize, (page + 1) * pageSize), [sorted, page, pageSize]);
  const setFilter = (k: string, f: ColFilter | null) => { setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; }); setPage(0); };
  const valuesFor = useCallback((k: string) => { const { [k]: _omit, ...rest } = colFilters; void _omit; return applyColFilters(all, rest, textOf, typeOf).map((r) => textOf(r, k)); }, [all, colFilters, textOf, typeOf]);
  // ตัวเลขทุกจุดนับจากแถวที่กรองอยู่จริง (รวมตัวกรองคอลัมน์) — ไม่ใช้สรุปจากเซิร์ฟเวอร์ที่ไม่รู้ตัวกรองคอลัมน์
  const counts = useMemo(() => {
    let inPos = 0, active = 0, noprice = 0, promo = 0;
    for (const r of sorted) { if (!r.pos_id) continue; inPos++; const p = posMap.get(r.pos_id); if (r.is_active) active++; if (!(n(p?.price ?? r.price) > 0)) noprice++; if (p?.rule_id) promo++; }
    return { inPos, active, noprice, promo, notIn: sorted.length - inPos };
  }, [sorted, posMap]);
  const [selRows, setSelRows] = useState<Row[]>([]);
  const [scope, setScope] = useState<"filtered" | "selected">("filtered"), [includeNew, setIncludeNew] = useState(true);
  const goPage = (pg: number) => { setPage(Math.max(0, Math.min(pages - 1, pg))); gridRef.current?.scrollTo({ top: 0 }); };

  const setV = (v: "table" | "grid") => { setView(v); try { localStorage.setItem("catalog.view", v); } catch { /* ไม่มี storage */ } };
  const posPrice = posPrice0, brandLabel = brandLabel0;
  // ตั้งราคาหลายรายการ / ดาวน์โหลด = ตามที่กรองอยู่จริง (รวมตัวกรองคอลัมน์)
  const scopeRows = () => (scope === "selected" && selRows.length ? selRows : sorted);
  const CHUNK = 1000, DIALOG_MAX = 300;
  const [makeProg, setMakeProg] = useState<{ done: number; total: number } | null>(null);
  /** รายการสินค้า POS ของขอบเขตที่เลือก — ถ้าติ๊กให้เพิ่มสินค้าที่ยังไม่มีในระบบขาย: สร้างให้ก่อน (ปิดขายไว้) ทยอยทีละ 1,000 จนครบ แล้วโหลดราคาใหม่ */
  const newIds = useRef(new Map<string, string>());
  const resolvePosIds = async (rs: Row[]) => {
    const ids = new Set(rs.map((r) => r.pos_id).filter(Boolean) as string[]);
    const missing = rs.filter((r) => !r.pos_id && r.sku_id).map((r) => r.sku_id!);
    if (includeNew && missing.length) {
      if (!confirm(L(`จะเพิ่มสินค้า ${formatInt(missing.length)} รายการเข้าระบบขายหน้าร้าน (POS)\n\n• เพิ่มแบบ “ปิดขาย” ไว้ก่อน — หน้าร้านยังขายไม่ได้\n• เปิดขายได้หลังตรวจ SN/หมวด/ต้นทุน\n• ตั้งราคาได้ทันที\n\nดำเนินการต่อ?`,
        `Add ${formatInt(missing.length)} products to POS?\n\n• Added as “off sale” — not sellable yet\n• Enable after checking SN/category/cost\n• Can be priced right away`, `将 ${formatInt(missing.length)} 个商品加入 POS（暂不销售）？`))) throw Error(L("ยกเลิกแล้ว", "Cancelled", "已取消"));
      let bad = 0;
      setMakeProg({ done: 0, total: missing.length });
      try {
        for (let i = 0; i < missing.length; i += CHUNK) {
          const part = missing.slice(i, i + CHUNK);
          const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "prepare_dv_products", sku_ids: part }) });
          const j = await r.json().catch(() => ({}));
          if (r.status === 401) throw Error(L("เซสชันหมดอายุ — รีเฟรชหน้าแล้วล็อกอินใหม่ (ที่เพิ่มไปแล้วยังอยู่)", "Session expired — refresh and sign in (items already added are kept)", "会话已过期"));
          if (!r.ok) throw Error(`${j.error ?? L("เพิ่มสินค้าเข้า POS ไม่สำเร็จ", "Couldn't add products to POS", "添加失败")} — ${L(`เพิ่มแล้ว ${formatInt(i)} จาก ${formatInt(missing.length)}`, `${formatInt(i)} of ${formatInt(missing.length)} added`, `已添加 ${formatInt(i)}`)}`);
          const res = (j.results ?? []) as { sku_id: string; id?: string; error?: string }[];
          for (const x of res) if (x.id) { ids.add(x.id); newIds.current.set(x.sku_id, x.id); }
          bad += res.filter((x) => x.error).length + (j.skipped ?? 0);
          setMakeProg({ done: Math.min(missing.length, i + part.length), total: missing.length });
        }
      } finally { setMakeProg(null); }
      invalidateCache("/api/admin/catalog");
      if (onReload) await onReload();
      void load();
      if (bad) setBulkErr(L(`เพิ่มไม่ได้ ${formatInt(bad)} รายการ (นอกแบรนด์ที่คุณดูแล หรือข้อมูลคลังกลางไม่ครบ) — รายการอื่นไปต่อได้`, `${formatInt(bad)} item(s) couldn't be added — continuing with the rest`, `${formatInt(bad)} 项无法添加`));
    }
    return [...ids];
  };
  // ตรวจและเปิดขายหลายรายการ — เฉพาะที่ยังไม่เปิดขาย · สินค้าที่ยังไม่อยู่ใน POS จะถูกเพิ่ม (ปิดขาย) ก่อน
  const [act, setAct] = useState<ActivateRow[] | null>(null), [actBusy, setActBusy] = useState(false);
  // ระงับขาย / กันสต๊อก — สินค้าที่อยู่ใน POS จากแถวที่เลือก (ไม่เลือก = เปิดดูรายการอย่างเดียว)
  const [ctl, setCtl] = useState<null | { ids: { id: string; sku: string; name: string }[]; tab: "block" | "hold" }>(null);
  const openCtl = (rs: Row[], tab: "block" | "hold") => setCtl({ tab, ids: rs.filter((r) => r.pos_id).slice(0, 2000).map((r) => ({ id: r.pos_id!, sku: r.sku, name: r.name })) });
  const ACT_MAX = 2000;
  const openActivate = async (rs: Row[]) => {
    const off = rs.filter((r) => !r.is_active).slice(0, ACT_MAX);
    if (!off.length) { setBulkErr(L("รายการที่เลือกเปิดขายอยู่แล้วทั้งหมด", "Everything selected is already on sale", "所选商品均已在售")); return; }
    setActBusy(true); setBulkErr("");
    try {
      await resolvePosIds(off);
      const out: ActivateRow[] = [];
      for (const r of off) {
        const id = r.pos_id ?? (r.sku_id ? newIds.current.get(r.sku_id) : undefined); if (!id) continue;
        const p = posMap.get(id) as (PosInfo & { category_id?: string | null; track_serial?: boolean | null }) | undefined;
        out.push({ pos_id: id, sku: r.sku, name: r.name, image_url: r.image_url, brand_id: p?.brand_id ?? r.brand_id, category_id: p?.category_id ?? null, price: n(p?.price ?? r.price),
          track_serial: r.pos_id ? (p?.track_serial ?? r.track_serial) : null, is_active: false, ref_price: r.ref_price, avg_price_90d: r.avg_price_90d, units_90d: r.units_90d });
      }
      if (!out.length) throw Error(L("ไม่มีสินค้าที่เปิดขายได้ในรายการนี้", "Nothing to enable here", "无可上架商品"));
      setAct(out);
    } catch (e) { setBulkErr(e instanceof Error ? e.message : String(e)); } finally { setActBusy(false); }
  };
  const exportXls = async () => {
    setExporting(true);
    try {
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
      ], sorted, L("แคตตาล็อกสินค้า", "Product catalog", "商品目录"));
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setExporting(false); }
  };

  const sel = "h-9 rounded-xl border border-line bg-surface px-2.5 text-[12.5px]";
  const seg = (v: string, cur: string, set: (x: string) => void, label: string, count?: number) => (
    <button key={v} onClick={() => set(v)} className={`h-8 px-3 rounded-[10px] text-[12px] whitespace-nowrap ${cur === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{label}{count != null ? <span className="ml-1 text-[10.5px] text-muted tnum">{formatInt(count)}</span> : null}</button>
  );
  const dateFmt = (s: string | null) => (s ? new Date(`${s}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");

  // แถบมุมมองแบบหน้ายอดขาย — วางติดหัวตาราง (ควบคุมตารางด้านล่าง) · จำตัวกรอง/ตัวกรองคอลัมน์/การเรียง/คอลัมน์/ความกว้าง/ตาราง-การ์ด/แถวต่อหน้า · แชร์ทีม/รายคน/ลิงก์สาธารณะ
  const viewTabs = (
      <SheetViewTabs report="catalog_sheet" shareKind="page_view" publicPath="/share/page/"
        capture={() => ({ q, brand, cond, pos, colFilters, colSort, view, pageSize, hidden: gHidden, widths: gWidths })}
        apply={(st) => { const v = (st ?? {}) as Record<string, unknown>; setQ((v.q as string) ?? ""); setQd(((v.q as string) ?? "").trim()); setBrand((v.brand as string) ?? ""); setCond(st ? ((v.cond as string) ?? "") : "normal"); setPos((v.pos as string) ?? "all");
          setColFilters((v.colFilters as ColFilters) ?? {}); setColSort((v.colSort as { key: string; dir: 1 | -1 } | null) ?? null); if (v.view === "grid" || v.view === "table") setView(v.view); if (typeof v.pageSize === "number") setPageSize(v.pageSize);
          setGHidden(Array.isArray(v.hidden) ? (v.hidden as string[]) : DEFAULT_HIDDEN); setGWidths(v.widths && typeof v.widths === "object" ? (v.widths as Record<string, number>) : {}); setPage(0); }} />
  );
  return (
    <div className="space-y-3">
      {/* สรุป */}
      <div data-guide="prod-catalog-kpi" className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <Tile icon={<Package size={14} />} label={L("SKU ตามตัวกรอง", "SKUs (filtered)", "SKU（筛选后）")} value={formatInt(total)} sub={total !== all.length ? L(`จาก ${formatInt(all.length)}`, `of ${formatInt(all.length)}`, `共 ${formatInt(all.length)}`) : undefined} />
        <Tile icon={<Store size={14} />} label={L("อยู่ใน POS · เปิดขาย", "In POS · on sale", "已在 POS · 在售")} value={`${formatInt(counts.inPos)} · ${formatInt(counts.active)}`} sub={counts.notIn ? L(`ยังไม่อยู่ใน POS ${formatInt(counts.notIn)}`, `${formatInt(counts.notIn)} not in POS`, `未导入 ${formatInt(counts.notIn)}`) : undefined} />
        <Tile icon={<Tag size={14} />} label={L("อยู่ใน POS แต่ยังไม่มีราคา", "In POS, no price", "POS 无价格")} value={formatInt(counts.noprice)} warn={counts.noprice > 0} />
        <Tile icon={<Sparkles size={14} />} label={L("กำลังใช้ราคาโปร", "On promo now", "促销中")} value={formatInt(counts.promo)} />
      </div>

      {/* ตัวกรอง */}
      <div className="card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div data-guide="prod-catalog-search" className="relative flex-1 min-w-[220px] max-w-md"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU / รหัส JST", "Search name / SKU / JST code", "搜索名称/SKU/JST 编码")} className="w-full h-9 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px] outline-none focus:border-brand/50" /></div>
          <select value={brand} onChange={(e) => setBrand(e.target.value)} className={sel}>
            <option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.origin === "dataverse_auto" ? ` · ${L("อัตโนมัติ", "auto", "自动")}` : ""}</option>)}
          </select>
          <select value={sort} onChange={(e) => { setSort(e.target.value); setColSort(({ revenue: { key: "r90", dir: -1 }, price: { key: "now", dir: -1 }, stock: { key: "on_hand", dir: -1 }, name: { key: "name", dir: 1 } } as Record<string, { key: string; dir: 1 | -1 }>)[e.target.value] ?? null); }} className={sel}>
            <option value="revenue">{L("เรียง: ขายดีก่อน", "Sort: best sellers", "排序：畅销优先")}</option>
            <option value="price">{L("เรียง: ราคา", "Sort: price", "排序：价格")}</option>
            <option value="stock">{L("เรียง: สต๊อก", "Sort: stock", "排序：库存")}</option>
            <option value="name">{L("เรียง: ชื่อ A–Z", "Sort: name A–Z", "排序：名称")}</option>
          </select>
          <div className="ml-auto flex items-center gap-1.5">
            {perms.block || perms.hold ? <button data-guide="prod-sale-controls-btn" onClick={() => openCtl(selRows.length > 1 ? selRows : [], perms.block ? "block" : "hold")} title={L("ระงับขายสินค้า (ทุกสาขา/บางสาขา) หรือกันสต๊อกไว้ไม่ให้ขาย — เลือกแถวก่อน หรือกดเพื่อดูรายการที่มีผลอยู่", "Block sales or hold stock — select rows first, or open to see active entries", "停售/锁定库存")}
              className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:border-ink/40"><Ban size={14} />{selRows.length > 1 ? L(`ระงับขาย/กันสต๊อก (${formatInt(selRows.length)})`, `Block/hold (${formatInt(selRows.length)})`, `停售/锁定 (${formatInt(selRows.length)})`) : L("ระงับขาย/กันสต๊อก", "Block / hold", "停售/锁定")}</button> : null}
            {perms.bulk ? <button data-guide="prod-bulk-activate-btn" onClick={() => void openActivate(selRows.length > 1 ? selRows : sorted)} disabled={!total || actBusy} title={L("ตรวจราคา แบรนด์ หมวด SN แล้วเปิดขายพร้อมกันหลายรายการ (ใช้แถวที่เลือก ถ้าไม่ได้เลือก = ทุกแถวที่กรองอยู่)", "Review and enable many products at once (selected rows, or all filtered rows)", "批量审核上架")}
              className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40">{actBusy ? <Loader2 size={14} className="animate-spin" /> : <Store size={14} />}{selRows.length > 1 ? L(`ตรวจและเปิดขาย (${formatInt(selRows.length)} ที่เลือก)`, `Review & enable (${formatInt(selRows.length)} selected)`, `审核上架 (${formatInt(selRows.length)})`) : L("ตรวจและเปิดขาย", "Review & enable", "审核上架")}</button> : null}
            <button data-guide="prod-bulk-pricing-btn" onClick={() => { setBulkErr(""); setScope("filtered"); setBulk("menu"); }} disabled={!total} className="h-9 px-3.5 rounded-xl bg-ink text-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40"><Layers size={14} />{L("ตั้งราคาหลายรายการ", "Bulk pricing", "批量定价")}</button>
            <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
              <button onClick={() => setV("table")} title={L("ตาราง", "Table", "表格")} className={`h-8 w-8 grid place-items-center rounded-[10px] ${view === "table" ? "bg-surface shadow-sm" : "text-muted"}`}><Rows3 size={15} /></button>
              <button onClick={() => setV("grid")} title={L("การ์ดรูป", "Cards", "卡片")} className={`h-8 w-8 grid place-items-center rounded-[10px] ${view === "grid" ? "bg-surface shadow-sm" : "text-muted"}`}><LayoutGrid size={15} /></button>
            </div>
            <button onClick={() => void exportXls()} disabled={exporting || !total} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 hover:border-ink/40 disabled:opacity-50">{exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}Excel</button>
            <OpenInSheetButton size="sm" from={() => void exportXls()} disabled={exporting || !sorted.length} title={L("แคตตาล็อกสินค้า", "Product catalog", "商品目录")} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div data-guide="prod-pos-filter" className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">
            {seg("all", pos, setPos, L("ทั้งหมด", "All", "全部"))}{seg("in", pos, setPos, L("อยู่ใน POS", "In POS", "已在 POS"))}{seg("active", pos, setPos, L("เปิดขาย", "On sale", "在售"))}
            {seg("noprice", pos, setPos, L("รอตั้งราคา", "No price", "待定价"))}{seg("not_in", pos, setPos, L("ยังไม่นำเข้า", "Not in POS", "未导入"))}
          </div>
          <div data-guide="prod-cond-filter" className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">
            {seg("normal", cond, setCond, L("ของใหม่", "New", "全新"))}{seg("not_normal", cond, setCond, L("ไม่ใช่ของใหม่", "Not new", "非全新"))}{seg("unreviewed", cond, setCond, L("ยังไม่ตรวจสภาพ", "Unreviewed", "未核查"))}{seg("", cond, setCond, L("ทุกสภาพ", "Any", "全部状态"))}
          </div>
          {busy ? <Loader2 size={15} className="animate-spin text-muted" /> : null}
        </div>
      </div>

      {err ? <p className="text-sm text-danger">{err}</p> : null}

      <FilterChips filters={colFilters} label={(k) => gcols.find((c) => c.key === k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => { setColFilters({}); setPage(0); }} count={total} total={all.length} />
      {view === "table" ? (
        <CatalogGrid tabs={viewTabs} cols={gcols} rows={rows} busy={busy} offset={page * pageSize} total={total} gridRef={gridRef} textOf={textOf} typeOf={typeOf} valuesFor={valuesFor}
          colFilters={colFilters} setFilter={setFilter} colSort={colSort} setColSort={(x) => { setColSort(x); setPage(0); }} posPrice={posPrice} brandLabel={brandLabel} dateFmt={dateFmt}
          onOpen={(r) => setOpen({ key: r.key, title: r.name })} onImage={(r) => setBox({ sku: r.sku, title: r.name, src: r.image_url })} onSheet={(r) => r.pos_id && onSheet([r.pos_id])} hidden={gHidden} setHidden={setGHidden} widths={gWidths} setWidths={setGWidths} onActivateSelected={perms.bulk ? () => void openActivate(selRows) : undefined} onActivateRow={perms.bulk ? (r: Row) => void openActivate([r]) : undefined} onControlSelected={perms.block || perms.hold ? (tab: "block" | "hold") => openCtl(selRows, tab) : undefined}
          onGiftSelected={perms.gift ? () => { const list = selRows.filter((r) => r.pos_id).slice(0, 50).map((r) => ({ product_id: r.pos_id!, sku: r.sku, name: r.name, is_active: !!r.is_active, brand_id: r.brand_id })); if (list.length) window.location.href = `/admin/campaigns?gift_for=${encodeURIComponent(JSON.stringify(list))}`; } : undefined} onSelectRows={setSelRows} onBulkSelected={() => { setScope("selected"); setBulkErr(""); setBulk("menu"); }} />
      ) : (
        <>{viewTabs}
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
        </>
      )}

      {/* แบ่งหน้า (แบบแถบสถานะ Excel) */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-gradient-to-r from-brand to-[#2B3F7A] text-white/90 px-3 py-1.5 text-[12px]">
        <span className="tnum">{total ? L(`แถว ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} จาก ${formatInt(total)}`, `Rows ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} of ${formatInt(total)}`, `第 ${formatInt(page * pageSize + 1)}–${formatInt(Math.min(total, (page + 1) * pageSize))} 行 / 共 ${formatInt(total)}`) : L("ไม่มีแถว", "No rows", "无数据")}</span>
        {progress ? <span className="inline-flex items-center gap-1"><Loader2 size={13} className="animate-spin" />{L(`กำลังโหลด ${formatInt(progress.got)}/${formatInt(progress.total)}`, `Loading ${formatInt(progress.got)}/${formatInt(progress.total)}`, `加载中 ${formatInt(progress.got)}/${formatInt(progress.total)}`)}</span> : busy ? <Loader2 size={13} className="animate-spin" /> : null}
        <span className="ml-auto inline-flex items-center gap-1">
          <button onClick={() => goPage(0)} disabled={!page} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">«</button>
          <button onClick={() => goPage(page - 1)} disabled={!page} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">‹</button>
          <span className="tnum px-1">{L("หน้า", "Page", "页")}</span>
          <input key={page} defaultValue={page + 1} onKeyDown={(e) => { if (e.key === "Enter") { const v = Math.max(1, Math.min(Math.ceil(total / pageSize) || 1, Number((e.target as HTMLInputElement).value) || 1)); goPage(v - 1); } }} className="w-12 h-7 rounded-md bg-white/15 text-center tnum outline-none focus:bg-white/25" />
          <span className="tnum px-1">/ {formatInt(Math.max(1, Math.ceil(total / pageSize)))}</span>
          <button onClick={() => goPage(page + 1)} disabled={(page + 1) * pageSize >= total} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">›</button>
          <button onClick={() => goPage(pages - 1)} disabled={(page + 1) * pageSize >= total} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">»</button>
          <select value={pageSize} onChange={(e) => { const v = Number(e.target.value); setPageSize(v); try { localStorage.setItem("catalog.pageSize", String(v)); } catch { /* ไม่มีที่เก็บ */ } }} className="ml-2 h-7 rounded-md bg-white/15 px-1.5 text-white outline-none [&>option]:text-ink">
            {[50, 100, 200].map((x) => <option key={x} value={x}>{L(`${x} แถว/หน้า`, `${x} / page`, `${x} 行/页`)}</option>)}</select>
        </span>
      </div>
      <p className="text-[11px] text-muted px-1">{L("แหล่งข้อมูล: แคตตาล็อก Dataverse (MDM) ทุก SKU + สินค้าที่นำเข้า POS · ราคาอ้างอิง = ค่าประมาณของ Dataverse จากข้อมูลขายย้อนหลัง · ยอดขาย = POS + ระบบเดิม (Lark) · สินค้าที่ยังไม่นำเข้า POS ขายที่หน้าร้านไม่ได้จนกว่าจะนำเข้าจากคลังกลาง",
        "Source: every SKU in the Dataverse (MDM) catalog + products imported to POS · reference price = Dataverse estimate from historical sales · sales = POS + legacy (Lark) · items not yet in POS can't be sold until imported from the central warehouse",
        "来源：Dataverse (MDM) 全部 SKU + 已导入 POS 的商品 · 参考价 = Dataverse 根据历史销售的估算 · 销售 = POS + 旧系统 (Lark) · 未导入 POS 的商品需先从中央仓库导入才能销售")}</p>

      {open ? <PriceDialog itemKey={open.key} title={open.title} offSale={(() => { const r = all.find((x) => x.key === open.key); return !!r?.pos_id && !r.is_active; })()}
        onActivate={perms.bulk ? () => { const r = all.find((x) => x.key === open.key); setOpen(null); if (r) void openActivate([r]); } : undefined} posProducts={posProducts} branches={branches} perms={perms} onClose={() => setOpen(null)} onSaved={onSaved} /> : null}
      {bulk && typeof bulk === "object" ? <PriceDialog title={L(`ตั้งราคา ${bulk.ids.length} รายการตามตัวกรอง`, `Pricing ${bulk.ids.length} filtered items`, `为筛选的 ${bulk.ids.length} 项定价`)} initialPosIds={bulk.ids} posProducts={posProducts} branches={branches} perms={perms} onClose={() => setBulk(null)} onSaved={onSaved} /> : null}
      {bulk === "menu" ? <BulkPricingModal base={scopeRows()} selectedCount={selRows.length} scope={scope} setScope={setScope} posPrice={(r) => posPrice(r as Row)}
        hideStock={noCols.has("stock")} hideSales={noCols.has("sold")}
        canCreate={perms.list} includeNew={includeNew} setIncludeNew={setIncludeNew} busy={bulkBusy} progress={makeProg} err={bulkErr} dialogMax={DIALOG_MAX}
        onClose={() => setBulk(null)}
        onRun={(kind, picked) => {
          setBulkErr("");
          if (kind === "import") { setBulk(null); onImport(); return; }
          setBulkBusy(true);
          void resolvePosIds(picked as Row[]).then((ids) => {
            if (!ids.length) { setBulkErr(L("ไม่มีสินค้าที่ตั้งราคาได้ในรายการนี้", "Nothing to price in this selection", "没有可定价的商品")); return; }
            if (kind === "dialog") setBulk({ ids });
            else { setBulk(null); if (kind === "sheet") onSheet(ids); else onExport(ids); }
          }).catch((e: unknown) => setBulkErr(e instanceof Error ? e.message : String(e))).finally(() => setBulkBusy(false));
        }} /> : null}
      {bulkErr && !bulk ? <p className="text-[12px] text-danger">{bulkErr}</p> : null}
      {ctl ? <SaleControlsDrawer products={ctl.ids} branches={branches} can={{ block: !!perms.block, hold: !!perms.hold }} initialTab={ctl.tab} onClose={() => setCtl(null)} /> : null}
      {act ? <BulkActivateDrawer rows={act} brands={brands} categories={categories} canPrice={perms.list} onClose={() => setAct(null)} onDone={() => { invalidateCache("/api/admin/catalog"); onSaved(); void load(); }} /> : null}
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
// คอลัมน์ครบ (~30) เลื่อนแนวนอน · หัวสีตามกลุ่ม · ตรึงรูป/SKU/ชื่อ · ปรับ/ซ่อนคอลัมน์ · เมนูหัวคอลัมน์ (เรียง/กรองตามเงื่อนไข/กรองตามค่า) · คลิกขวา (คัดลอก/กรองค่านี้/ตั้งราคา…)
// คลิก = เลือกช่อง · ดับเบิลคลิก/Enter = ตั้งราคา · ลูกศร/Shift = เลือกช่วง · ⌘C คัดลอก (วางลง Excel ได้)
type GKey = "product" | "state" | "price" | "sales" | "action";
const GSTYLE: Record<GKey, { head: string; letter: string; body: string }> = {
  product: { head: "bg-brand text-white", letter: "text-white/55", body: "" },
  state: { head: "bg-peach text-[#7A3B22]", letter: "text-[#7A3B22]/50", body: "bg-peach/[0.12]" },
  price: { head: "bg-aqua text-brand", letter: "text-brand/45", body: "bg-aqua/[0.12]" },
  sales: { head: "bg-mint text-[#1F5E46]", letter: "text-[#1F5E46]/50", body: "bg-mint/[0.14]" },
  action: { head: "bg-lavender text-[#4B3FB8]", letter: "text-[#4B3FB8]/50", body: "" },
};
type GCol = { key: string; label: string; w: number; g: GKey; type: ColType; right?: boolean; sticky?: boolean; title?: string; nofilter?: boolean };
type L3 = (th: string, en: string, zh: string) => string;
function catalogCols(L: L3, cost: boolean): GCol[] {
  return [
    { key: "img", label: L("รูป", "Img", "图"), w: 46, g: "product", type: "text", sticky: true, nofilter: true },
    { key: "sku", label: "SKU", w: 165, g: "product", type: "text", sticky: true },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 260, g: "product", type: "text", sticky: true },
    { key: "name_en", label: L("ชื่ออังกฤษ", "English name", "英文名"), w: 180, g: "product", type: "text" },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 110, g: "product", type: "text" },
    { key: "brand_src", label: L("ที่มาแบรนด์", "Brand source", "品牌来源"), w: 95, g: "product", type: "text" },
    { key: "sku_code", label: L("รหัส MDM", "MDM code", "MDM 编码"), w: 150, g: "product", type: "text" },
    { key: "cond", label: L("สภาพ", "Condition", "状态"), w: 100, g: "state", type: "text" },
    { key: "sn", label: "SN", w: 56, g: "state", type: "text" },
    { key: "pos", label: L("สถานะ POS", "POS status", "POS 状态"), w: 105, g: "state", type: "text" },
    { key: "list", label: L("ราคาหลัก", "List price", "标价"), w: 100, g: "price", type: "number", right: true },
    { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 110, g: "price", type: "number", right: true },
    { key: "promo", label: L("ชื่อโปร", "Promo", "促销"), w: 140, g: "price", type: "text" },
    { key: "promo_end", label: L("โปรถึง", "Promo ends", "促销结束"), w: 95, g: "price", type: "date" },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 100, g: "price", type: "number", right: true, title: L("ค่าประมาณ Dataverse จากยอดขายย้อนหลัง", "Dataverse estimate", "Dataverse 估算") },
    { key: "diff", label: L("ต่างจากอ้างอิง %", "vs ref. %", "与参考差 %"), w: 100, g: "price", type: "number", right: true },
    ...(cost ? [{ key: "cost", label: L("ทุน", "Cost", "成本"), w: 90, g: "price" as GKey, type: "number" as ColType, right: true }] : []),
    { key: "on_hand", label: L("สต๊อก", "Stock", "库存"), w: 75, g: "sales", type: "number", right: true },
    { key: "stock_br", label: L("สาขาที่มีของ", "Branches w/ stock", "有货门店"), w: 95, g: "sales", type: "number", right: true },
    { key: "u90", label: L("ชิ้น 90 วัน", "Units 90d", "90天件数"), w: 85, g: "sales", type: "number", right: true },
    { key: "r90", label: L("ยอด 90 วัน", "Sales 90d", "90天销售额"), w: 115, g: "sales", type: "number", right: true },
    { key: "b90", label: L("บิล 90 วัน", "Bills 90d", "90天单数"), w: 80, g: "sales", type: "number", right: true },
    { key: "a90", label: L("ราคาขายจริงเฉลี่ย", "Avg sold price", "实售均价"), w: 115, g: "sales", type: "number", right: true },
    { key: "br90", label: L("สาขาที่ขาย 90 วัน", "Selling branches", "销售门店"), w: 105, g: "sales", type: "number", right: true },
    { key: "last", label: L("ขายล่าสุด", "Last sold", "最近售出"), w: 95, g: "sales", type: "date" },
    { key: "uall", label: L("ชิ้นทั้งหมด", "Units all-time", "累计件数"), w: 95, g: "sales", type: "number", right: true },
    { key: "rall", label: L("ยอดทั้งหมด", "Sales all-time", "累计销售额"), w: 125, g: "sales", type: "number", right: true },
    { key: "act", label: "", w: 84, g: "action", type: "text", nofilter: true },
  ];
}
/** ข้อความของช่อง (ใช้กรอง/เรียง/คัดลอก) — ตัวเลขเป็นตัวเลขดิบ · วันที่ YYYY-MM-DD */
function cellTextOf(r: Row, k: string, L: L3, posPrice: (r: Row) => PosPrice, brandLabel: (r: Row) => string): string {
  const pp = posPrice(r), numS = (x: number | null | undefined) => (x != null && Number(x) !== 0 ? String(Math.round(Number(x) * 100) / 100) : "");
  switch (k) {
    case "sku": return r.sku; case "name": return r.name; case "name_en": return r.name_en ?? ""; case "brand": return brandLabel(r); case "sku_code": return r.sku_code ?? "";
    case "brand_src": return r.brand_origin === "dataverse_auto" ? L("อัตโนมัติ", "Auto", "自动") : r.brand_id ? L("ตั้งเอง", "Manual", "手动") : "";
    case "cond": return condName(L, r.cond, r.cond_grade);
    case "sn": return (r.track_serial ?? r.serial_tracking) ? "SN" : "";
    case "pos": return r.pos_id ? (r.is_active ? L("เปิดขาย", "On sale", "在售") : L("ปิด/รอตรวจ", "Off", "未上架")) : L("ยังไม่นำเข้า", "Not in POS", "未导入");
    case "list": return r.pos_id ? numS(pp?.price ?? r.price) : "";
    case "now": return r.pos_id ? numS(pp?.current_price ?? r.price) : "";
    case "promo": return pp?.rule_name ?? ""; case "promo_end": return pp?.rule_ends_at ? pp.rule_ends_at.slice(0, 10) : "";
    case "ref": return numS(r.ref_price);
    case "diff": { const now = n(pp?.current_price ?? r.price), ref = n(r.ref_price); return now && ref ? String(Math.round(((now - ref) / ref) * 1000) / 10) : ""; }
    case "cost": return numS(r.cost); case "on_hand": return numS(r.on_hand); case "stock_br": return numS(r.stock_branches); case "u90": return numS(r.units_90d); case "r90": return numS(r.revenue_90d);
    case "b90": return numS(r.bills_90d); case "a90": return numS(r.avg_price_90d); case "br90": return numS(r.branches_90d); case "last": return r.last_sold ?? ""; case "uall": return numS(r.units_all); case "rall": return numS(r.revenue_all);
    default: return "";
  }
}
const colLetter = (i: number) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const GHIDE = "catalog.grid.hidden.v1", GWIDTH = "catalog.grid.widths.v1", DEFAULT_HIDDEN = ["name_en", "sku_code"];
const ls = { get: <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }, set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ไม่มีที่เก็บ */ } } };

function CatalogGrid({ tabs, cols: all, rows, busy, offset, total, gridRef, textOf, typeOf, valuesFor, colFilters, setFilter, colSort, setColSort, posPrice, brandLabel, dateFmt, onOpen, onImage, onSheet, onSelectRows, onBulkSelected, onActivateSelected, onControlSelected, onGiftSelected, onActivateRow, hidden, setHidden, widths, setWidths}: {
  /** แถบมุมมอง — วางติดหัวตาราง */ tabs?: React.ReactNode;
  cols: GCol[]; rows: Row[]; busy: boolean; offset: number; total: number; gridRef: React.RefObject<HTMLDivElement>;
  textOf: (r: Row, k: string) => string; typeOf: (k: string) => ColType; valuesFor: (k: string) => string[];
  colFilters: ColFilters; setFilter: (k: string, f: ColFilter | null) => void; colSort: { key: string; dir: 1 | -1 } | null; setColSort: (x: { key: string; dir: 1 | -1 } | null) => void;
  posPrice: (r: Row) => PosPrice; brandLabel: (r: Row) => string; dateFmt: (s: string | null) => string;
  /** คอลัมน์ที่ซ่อน/ความกว้าง — อยู่ที่ตารางแม่เพื่อบันทึกไปกับมุมมอง */ hidden: string[]; setHidden: React.Dispatch<React.SetStateAction<string[]>>; widths: Record<string, number>; setWidths: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  onOpen: (r: Row) => void; onImage: (r: Row) => void; onSheet: (r: Row) => void; onSelectRows?: (rows: Row[]) => void; onBulkSelected?: () => void; onActivateSelected?: () => void; onControlSelected?: (tab: "block" | "hold") => void; onGiftSelected?: () => void; onActivateRow?: (r: Row) => void;
}) {
  const { L } = useI18n();

  const [colsOpen, setColsOpen] = useState(false);
  const cols = all.filter((c) => !hidden.includes(c.key) || c.sticky).map((c) => ({ ...c, w: widths[c.key] ?? c.w }));
  const left = useMemo(() => { const m: Record<string, number> = {}; let x = 40; for (const c of cols) if (c.sticky) { m[c.key] = x; x += c.w; } return m; }, [cols]);
  const resizing = useRef<{ key: string; x: number; w: number } | null>(null);
  useEffect(() => {
    const mv = (e: MouseEvent) => { const r = resizing.current; if (r) setWidths((w) => ({ ...w, [r.key]: Math.max(40, Math.min(600, r.w + e.clientX - r.x)) })); };
    const up = () => { resizing.current = null; document.body.style.cursor = ""; dragging.current = false; };
    window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
  }, []);
  // การเลือกช่อง
  const [sel, setSel] = useState({ r: 0, c: 2 }), [anchor, setAnchor] = useState({ r: 0, c: 2 });
  const dragging = useRef(false);
  useEffect(() => { setSel({ r: 0, c: 2 }); setAnchor({ r: 0, c: 2 }); }, [offset, rows.length]);
  const rg = { r1: Math.min(sel.r, anchor.r), r2: Math.max(sel.r, anchor.r), c1: Math.min(sel.c, anchor.c), c2: Math.max(sel.c, anchor.c) };
  const inRg = (r: number, c: number) => r >= rg.r1 && r <= rg.r2 && c >= rg.c1 && c <= rg.c2;
  useEffect(() => { onSelectRows?.(rows.slice(rg.r1, rg.r2 + 1)); }, [rg.r1, rg.r2, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (r: number, c: number, ext = false) => {
    const nr = Math.max(0, Math.min(rows.length - 1, r)), nc = Math.max(0, Math.min(cols.length - 1, c));
    setSel({ r: nr, c: nc }); if (!ext) setAnchor({ r: nr, c: nc });
    requestAnimationFrame(() => document.querySelector(`[data-gcell="${nr}-${nc}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };
  const rangeTsv = (withHead = false) => {
    const lines: string[] = [];
    if (withHead) lines.push(cols.slice(rg.c1, rg.c2 + 1).map((c) => c.label).join("\t"));
    for (let r = rg.r1; r <= rg.r2; r++) lines.push(cols.slice(rg.c1, rg.c2 + 1).map((c) => (rows[r] ? textOf(rows[r], c.key) : "")).join("\t"));
    return lines.join("\n");
  };
  const [toast, setToast] = useState("");
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 1600); };
  const copy = async (s: string, what: string) => { if (await copyText(s)) flash(L(`คัดลอก${what}แล้ว`, `Copied ${what}`, `已复制${what}`)); };
  const onKey = (e: React.KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (mod && k.toLowerCase() === "c") { e.preventDefault(); void copy(rangeTsv(), ""); return; }
    if (mod && k.toLowerCase() === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); setSel({ r: rows.length - 1, c: cols.length - 1 }); return; }
    if (mod) return;
    if (k === "ArrowDown") { e.preventDefault(); move(sel.r + 1, sel.c, e.shiftKey); }
    else if (k === "ArrowUp") { e.preventDefault(); move(sel.r - 1, sel.c, e.shiftKey); }
    else if (k === "ArrowRight" || (k === "Tab" && !e.shiftKey)) { e.preventDefault(); move(sel.r, sel.c + 1, e.shiftKey && k !== "Tab"); }
    else if (k === "ArrowLeft" || (k === "Tab" && e.shiftKey)) { e.preventDefault(); move(sel.r, sel.c - 1, e.shiftKey && k !== "Tab"); }
    else if (k === "Enter" && rows[sel.r]) { e.preventDefault(); onOpen(rows[sel.r]); }
  };
  // เมนู
  const [hmenu, setHmenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [cmenu, setCmenu] = useState<{ x: number; y: number; r: number; c: number } | null>(null);
  const openHead = (e: React.MouseEvent, key: string) => { e.preventDefault(); e.stopPropagation(); const rc = (e.currentTarget as HTMLElement).closest("th")!.getBoundingClientRect(); setHmenu({ x: rc.left, y: rc.bottom + 2, key }); };
  const ctxItems = (r: number, c: number): CtxItem[] => {
    const row = rows[r], col = cols[c]; if (!row || !col) return [];
    const v = textOf(row, col.key), multi = rg.r2 > rg.r1 || rg.c2 > rg.c1;
    const show = v === "" ? L("(ว่าง)", "(blank)", "（空白）") : v.length > 24 ? `${v.slice(0, 24)}…` : v;
    const distinct = () => [...new Set(valuesFor(col.key).map((x) => (x.trim() === "" ? "(ว่าง)" : x.trim())))];
    const key = v.trim() === "" ? "(ว่าง)" : v.trim();
    return [
      { header: `${row.sku} · ${col.label || L("ปุ่ม", "Action", "操作")}` },
      { label: multi ? L(`คัดลอกช่วงที่เลือก (${(rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1)} ช่อง)`, "Copy selection", "复制选区") : L("คัดลอกค่าในช่อง", "Copy cell", "复制单元格"), icon: <Copy size={13} />, hint: "⌘C", onClick: () => void copy(rangeTsv(), "") },
      ...(multi ? [{ label: L("คัดลอกช่วงพร้อมหัวคอลัมน์", "Copy with headers", "连表头复制"), icon: <Copy size={13} />, onClick: () => void copy(rangeTsv(true), "") }] : []),
      { label: L("คัดลอก SKU", "Copy SKU", "复制 SKU"), icon: <Hash size={13} />, onClick: () => void copy(row.sku, " SKU") },
      { label: L("คัดลอกชื่อสินค้า", "Copy product name", "复制商品名"), icon: <Type size={13} />, onClick: () => void copy(row.name, L("ชื่อ", " name", "名称")) },
      { label: L("คัดลอกทั้งแถว (พร้อมหัวคอลัมน์)", "Copy whole row (with headers)", "复制整行"), icon: <Rows3 size={13} />, onClick: () => void copy(`${cols.filter((x) => x.label).map((x) => x.label).join("\t")}\n${cols.filter((x) => x.label).map((x) => textOf(row, x.key)).join("\t")}`, L("แถว", " row", "行")) },
      ...(col.label ? [{ label: L(`คัดลอกทั้งคอลัมน์ “${col.label}” (${formatInt(total)} แถวที่กรอง)`, `Copy column “${col.label}” (${formatInt(total)} rows)`, `复制整列`), icon: <Columns3 size={13} />, onClick: () => void copy([col.label, ...valuesFor(col.key)].join("\n"), L("คอลัมน์", " column", "列")) }] : []),
      "sep",
      ...(!col.nofilter ? [
        { label: L(`กรองเฉพาะ “${show}”`, `Filter to “${show}”`, `仅筛选“${show}”`), icon: <Filter size={13} />, onClick: () => setFilter(col.key, { ...(colFilters[col.key] ?? {}), values: [key] }) },
        { label: L(`ไม่เอา “${show}”`, `Exclude “${show}”`, `排除“${show}”`), icon: <FilterX size={13} />, onClick: () => setFilter(col.key, { ...(colFilters[col.key] ?? {}), values: (colFilters[col.key]?.values ?? distinct()).filter((x) => x !== key) }) },
        ...(isActive(colFilters[col.key]) ? [{ label: L(`ล้างตัวกรอง “${col.label}”`, `Clear filter on “${col.label}”`, `清除筛选`), icon: <X size={13} />, onClick: () => setFilter(col.key, null) }] : []),
        { label: col.type === "number" ? L("เรียงน้อย → มาก", "Sort ascending", "升序") : L("เรียง ก → ฮ / A → Z", "Sort A → Z", "升序"), icon: <ArrowDownAZ size={13} />, onClick: () => setColSort({ key: col.key, dir: 1 }) },
        { label: col.type === "number" ? L("เรียงมาก → น้อย", "Sort descending", "降序") : L("เรียง ฮ → ก / Z → A", "Sort Z → A", "降序"), icon: <ArrowUpZA size={13} />, onClick: () => setColSort({ key: col.key, dir: -1 }) },
        "sep" as const] : []),
      { label: row.pos_id ? L("ตั้งราคาสินค้านี้", "Set this product's price", "为此商品定价") : L("ดูสินค้านี้", "View this product", "查看此商品"), icon: <Tag size={13} />, hint: "Enter", onClick: () => onOpen(row) },
      { label: L("เปิดในตาราง Excel ตั้งราคา", "Open in pricing sheet", "在定价表中打开"), icon: <Sheet size={13} />, disabled: !row.pos_id, onClick: () => onSheet(row) },
      ...(rg.r2 > rg.r1 ? [{ label: L(`ตั้งราคาหลายรายการ — ${rg.r2 - rg.r1 + 1} แถวที่เลือก`, `Bulk price ${rg.r2 - rg.r1 + 1} selected rows`, `批量定价选中 ${rg.r2 - rg.r1 + 1} 行`), icon: <Layers size={13} />, onClick: () => onBulkSelected?.() }] : []),
      ...(onActivateSelected ? [{ label: rg.r2 > rg.r1 ? L(`ตรวจและเปิดขาย — ${rg.r2 - rg.r1 + 1} แถวที่เลือก`, `Review & enable ${rg.r2 - rg.r1 + 1} selected rows`, `审核上架选中 ${rg.r2 - rg.r1 + 1} 行`) : L("ตรวจและเปิดขายสินค้านี้", "Review & enable this product", "审核上架此商品"), icon: <Store size={13} />, disabled: !!row.is_active && rg.r2 === rg.r1, onClick: () => onActivateSelected() }] : []),
      ...(onControlSelected ? [{ label: L(`ระงับขาย — ${rg.r2 - rg.r1 + 1} แถว`, `Block sales — ${rg.r2 - rg.r1 + 1} row(s)`, `停售 ${rg.r2 - rg.r1 + 1} 行`), icon: <Ban size={13} />, disabled: !row.pos_id, onClick: () => onControlSelected("block") },
        { label: L("กันสต๊อกสินค้านี้", "Hold stock for this product", "锁定此商品库存"), icon: <PackageCheck size={13} />, disabled: !row.pos_id, onClick: () => onControlSelected("hold") }] : []),
      ...(onGiftSelected ? [{ label: L("ดูโปรที่สินค้านี้มีอยู่", "See this product's promotions", "查看此商品促销"), icon: <Tag size={13} />, onClick: () => { window.location.href = `/admin/campaigns?promo_of=${encodeURIComponent(row.sku)}`; } }] : []),
      ...(onGiftSelected ? [{ label: rg.r2 > rg.r1 ? L(`ตั้งของแถม — ซื้อ ${rg.r2 - rg.r1 + 1} สินค้าที่เลือก`, `Set up gift for ${rg.r2 - rg.r1 + 1} selected`, `为所选设置赠品`) : L("ตั้งของแถมให้สินค้านี้", "Set up a gift for this product", "为此商品设置赠品"), icon: <Gift size={13} />, disabled: !row.pos_id, onClick: () => onGiftSelected() }] : []),
      { label: L("ดูรูปสินค้า", "View image", "查看图片"), icon: <ImageIcon size={13} />, onClick: () => onImage(row) },
      ...(col.label && !col.sticky ? ["sep" as const, { label: L(`ซ่อนคอลัมน์ “${col.label}”`, `Hide column “${col.label}”`, `隐藏列`), icon: <EyeOff size={13} />, onClick: () => setHidden((h) => [...h, col.key]) }] : []),
    ];
  };
  const money = (x: string) => (x ? formatTHB(Number(x), false) : "");
  const cell = (r: Row, c: GCol): React.ReactNode => {
    const pp = posPrice(r), t = textOf(r, c.key);
    switch (c.key) {
      case "img": return <button onClick={(e) => { e.stopPropagation(); onImage(r); }} className="w-7 h-7 rounded-md overflow-hidden border border-line block mx-auto hover:ring-2 hover:ring-coral/50"><SkuImage sku={r.sku} src={r.image_url} iconSize={11} className="w-full h-full" /></button>;
      case "sku": case "sku_code": return <span className="font-mono text-[11.5px]" translate="no">{t}</span>;
      case "name": return <span className="font-medium" translate="no">{t}</span>;
      case "name_en": case "brand": case "promo": return <span translate="no" className={c.key === "promo" ? "text-danger" : ""}>{t}</span>;
      case "brand_src": return <span className={r.brand_origin === "dataverse_auto" ? "text-warn" : ""}>{t}</span>;
      case "cond": return <span className={`text-[10.5px] px-1.5 py-px rounded-md ${condTone(r.cond)}`}>{t}</span>;
      case "sn": return t ? <ScanLine size={13} className="mx-auto text-muted" /> : "";
      case "pos": return r.pos_id && !r.is_active && onActivateRow
        ? <button onClick={(e) => { e.stopPropagation(); onActivateRow(r); }} title={L("กดเพื่อตรวจและเปิดขาย", "Click to review & enable", "点击上架")} className="text-[10.5px] px-1.5 py-px rounded-full bg-warn/15 text-warn hover:bg-brand hover:text-white inline-flex items-center gap-1">{t} · {L("เปิดขาย", "Enable", "上架")} →</button>
        : <span className={`text-[10.5px] px-1.5 py-px rounded-full ${r.pos_id ? (r.is_active ? "bg-ok/12 text-ok" : "bg-warn/15 text-warn") : "border border-dashed border-line text-muted"}`}>{t}</span>;
      case "now": { const sp = pp?.rule_id && pp.current_price !== pp.price; return r.pos_id && !t ? <span className="text-[10.5px] text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span> : <span className="font-semibold text-ink">{money(t)}{sp ? <span className="ml-1 text-[9.5px] px-1 rounded bg-danger text-white align-middle">{L("โปร", "promo", "促销")}</span> : null}</span>; }
      case "diff": return t === "" ? "" : <span className={Number(t) < -3 ? "text-warn" : "text-muted"}>{Number(t) >= 0 ? "+" : ""}{Math.round(Number(t))}%</span>;
      case "promo_end": case "last": return t ? dateFmt(t) : "";
      case "list": case "ref": case "cost": case "r90": case "a90": case "rall": return money(t);
      case "on_hand": case "stock_br": case "u90": case "b90": case "br90": case "uall": return t ? formatInt(Number(t)) : "";
      case "act": return <button onClick={(e) => { e.stopPropagation(); onOpen(r); }} className={`h-6 px-2 rounded-md text-[11px] inline-flex items-center gap-1 ${r.pos_id ? "bg-coral/15 text-[#4B3FB8] hover:bg-coral hover:text-white" : "text-muted"}`}><Tag size={11} />{r.pos_id ? L("ตั้งราคา", "Price", "定价") : L("ดู", "View", "查看")}</button>;
      default: return t;
    }
  };
  const selStats = useMemo(() => {
    if ((rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1) < 2) return null;
    let cnt = 0, nums = 0, sum = 0;
    for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) { const row = rows[r], col = cols[c]; if (!row || !col) continue; const v = textOf(row, col.key); if (v === "") continue; cnt++; if (col.type === "number") { nums++; sum += Number(v) || 0; } }
    return { cnt, nums, sum };
  }, [rg.r1, rg.r2, rg.c1, rg.c2, rows, cols, textOf]);
  const totalW = cols.reduce((s, c) => s + c.w, 0) + 40;
  const hcol = hmenu ? all.find((c) => c.key === hmenu.key) : null;
  return (
    <div data-guide="prod-catalog-grid" className="relative">
      <div className="flex items-center justify-end mb-1.5 gap-2 text-[11.5px] text-muted">
        <span className="mr-auto">{selStats ? <span className="text-ink tnum">{L("จำนวน", "Count", "计数")} {formatInt(selStats.cnt)}{selStats.nums ? ` · ${L("ผลรวม", "Sum", "求和")} ${formatTHB(selStats.sum, false)} · ${L("เฉลี่ย", "Avg", "平均")} ${formatTHB(selStats.sum / selStats.nums, false)}` : ""}</span>
          : L("คลิกเลือกช่อง · ดับเบิลคลิก/Enter = ตั้งราคา · ▾ ที่หัวคอลัมน์ = เรียง/กรอง · คลิกขวา = เมนู (คัดลอก/กรองค่านี้…) · ⌘C คัดลอกไป Excel", "Click to select · double-click/Enter to price · ▾ on headers to sort/filter · right-click for menu · ⌘C copies to Excel", "单击选择 · 双击/Enter 定价 · 表头 ▾ 排序/筛选 · 右键菜单 · ⌘C 复制")}</span>
        {toast ? <span className="text-ok">{toast}</span> : null}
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
              <button onClick={() => setHidden(DEFAULT_HIDDEN)} className="mt-1 w-full text-left px-1.5 py-1 underline">{L("ค่าเริ่มต้น", "Defaults", "默认")}</button>
            </div></> : null}
        </span>
      </div>
      {tabs ? <div className="rounded-t-xl border border-b-0 border-line bg-surface">{tabs}</div> : null}
      <div ref={gridRef} tabIndex={0} onKeyDown={onKey} className={`overflow-auto border border-line bg-surface outline-none focus:ring-2 focus:ring-coral/30 select-none ${tabs ? "rounded-b-xl border-t-0" : "rounded-xl"}`} style={{ maxHeight: "calc(100vh - 330px)", minHeight: 240 }}>
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ width: totalW, tableLayout: "fixed" }}>
          <colgroup><col style={{ width: 40 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
          <thead className="sticky top-0 z-20"><tr style={{ height: 40 }}>
            <th className="sticky left-0 z-30 bg-brand border-b border-r border-white/10 cursor-pointer" title={L("เลือกทั้งหมด", "Select all", "全选")} onClick={() => { setAnchor({ r: 0, c: 0 }); setSel({ r: rows.length - 1, c: cols.length - 1 }); }} />
            {cols.map((c, ci) => { const st = GSTYLE[c.g], fl = isActive(colFilters[c.key]), so = colSort?.key === c.key ? colSort.dir : null, colSel = rg.c1 <= ci && ci <= rg.c2 && rg.r2 - rg.r1 + 1 === rows.length;
              return (
                <th key={c.key} style={c.sticky ? { left: left[c.key] } : undefined} title={c.title} onContextMenu={(e) => { if (!c.nofilter) openHead(e, c.key); }}
                  className={`${c.sticky ? "sticky z-30" : ""} group/h relative border-b border-r border-black/5 pl-2 pr-5 py-1 align-bottom font-normal ${c.key === "list" || c.key === "now" ? "bg-sky-300 text-ink" : st.head} ${colSel ? "ring-2 ring-inset ring-coral" : ""} ${c.right ? "text-right" : "text-left"}`}>
                  <span onClick={() => { setAnchor({ r: 0, c: ci }); setSel({ r: rows.length - 1, c: ci }); }} className={`block text-[9.5px] leading-none mb-1 cursor-pointer ${st.letter}`}>{colLetter(ci)}</span>
                  <span onClick={() => { if (!c.nofilter) setColSort(so === 1 ? { key: c.key, dir: -1 } : so === -1 ? null : { key: c.key, dir: c.type === "number" ? -1 : 1 }); }} className={`block whitespace-nowrap overflow-hidden text-ellipsis text-[11.5px] font-semibold ${c.nofilter ? "" : "cursor-pointer"}`}>{c.label}{so ? (so === 1 ? " ↑" : " ↓") : ""}</span>
                  {!c.nofilter ? <button onClick={(e) => openHead(e, c.key)} title={L("เรียง / กรอง", "Sort / filter", "排序 / 筛选")}
                    className={`absolute right-1 bottom-1.5 h-4 w-4 grid place-items-center rounded ${fl ? "bg-coral text-white opacity-100" : "opacity-60 group-hover/h:opacity-100 hover:bg-black/10"}`}>{fl ? <Filter size={9} /> : <ChevronDown size={11} />}</button> : null}
                  <span onMouseDown={(e) => { e.preventDefault(); resizing.current = { key: c.key, x: e.clientX, w: c.w }; document.body.style.cursor = "col-resize"; }}
                    onDoubleClick={() => setWidths((w) => ({ ...w, [c.key]: fitWidth(rows.map((r) => textOf(r, c.key)), c.label) }))} title={L("ลากเพื่อปรับ · ดับเบิลคลิก = พอดีเนื้อหา", "Drag to resize · double-click to auto-fit", "拖动调整 · 双击自适应")}
                    className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-coral/60" />
                </th>); })}
          </tr></thead>
          <tbody>{rows.map((r, ri) => (
            <tr key={r.key} style={{ height: 34 }} className="group">
              <td onClick={() => { setAnchor({ r: ri, c: 0 }); setSel({ r: ri, c: cols.length - 1 }); }} onDoubleClick={() => onOpen(r)}
                className={`sticky left-0 z-10 border-b border-r border-line/60 text-[10.5px] text-center tnum cursor-pointer bg-surface2 ${rg.r1 <= ri && ri <= rg.r2 ? "shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.22)] text-brand font-semibold" : "text-muted group-hover:shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.08)]"}`}>{offset + ri + 1}</td>
              {cols.map((c, ci) => { const on = inRg(ri, ci), cur = sel.r === ri && sel.c === ci; return (
                <td key={c.key} data-gcell={`${ri}-${ci}`} style={c.sticky ? { left: left[c.key] } : undefined}
                  onMouseDown={(e) => { if (e.button === 2) return; gridRef.current?.focus(); if (e.shiftKey) setSel({ r: ri, c: ci }); else { setSel({ r: ri, c: ci }); setAnchor({ r: ri, c: ci }); } dragging.current = true; }}
                  onMouseEnter={() => { if (dragging.current) setSel({ r: ri, c: ci }); }}
                  onDoubleClick={() => onOpen(r)}
                  onContextMenu={(e) => { e.preventDefault(); gridRef.current?.focus(); if (!on) { setSel({ r: ri, c: ci }); setAnchor({ r: ri, c: ci }); } setCmenu({ x: e.clientX, y: e.clientY, r: ri, c: ci }); }}
                  className={`${c.sticky ? "sticky z-10 bg-surface" : c.key === "list" || c.key === "now" ? "bg-sky-200/50 dark:bg-sky-500/20 text-ink font-semibold" : GSTYLE[c.g].body} relative border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""} ${c.key === "img" || c.key === "sn" || c.key === "act" ? "text-center px-1" : ""} ${on ? "shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.22)]" : "group-hover:shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.08)]"} ${cur ? "outline outline-2 -outline-offset-2 outline-coral" : ""}`}
                  title={c.key === "name" ? r.name : undefined}>{cell(r, c)}</td>); })}
            </tr>))}</tbody>
        </table>
        {!rows.length && !busy ? <p className="text-center text-sm text-muted py-12">{L("ไม่พบสินค้าตามตัวกรอง", "No products match", "没有符合的商品")}</p> : null}
        {busy && !rows.length ? <div className="py-12 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : null}
      </div>
      {hmenu && hcol ? <ColumnMenu x={hmenu.x} y={hmenu.y} label={hcol.label} type={hcol.type} values={valuesFor(hcol.key)} filter={colFilters[hcol.key]} sortDir={colSort?.key === hcol.key ? colSort.dir : null}
        onSort={(d) => setColSort(d ? { key: hcol.key, dir: d } : null)} onFilter={(f) => setFilter(hcol.key, f)} onClose={() => setHmenu(null)}
        onHide={hcol.sticky ? undefined : () => setHidden((h) => [...h, hcol.key])} onAutoFit={() => setWidths((w) => ({ ...w, [hcol.key]: fitWidth(rows.map((r) => textOf(r, hcol.key)), hcol.label) }))} /> : null}
      {cmenu ? <ContextMenu x={cmenu.x} y={cmenu.y} items={ctxItems(cmenu.r, cmenu.c)} onClose={() => setCmenu(null)} /> : null}
    </div>
  );
}
