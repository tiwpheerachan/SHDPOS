"use client";
// สินค้าและราคา — ราคาหลัก (List price) + ราคาช่วงเวลา (Period price) + ค่าคอมมิชชัน
//   • ราคาหลัก: ดึงจากคลังกลาง เป็นฐานเสมอ · แก้ได้เฉพาะสิทธิ์ price.list (หัวหน้าแบรนด์/เจ้าของ) ในแบรนด์ของตัวเอง
//   • ราคาช่วงเวลา: ทับราคาหลักตามช่วงวัน/สาขา · ตั้งเป็นราคา/ลดบาท/ลด% → ระบบคิดอีก 2 ค่า + ปัดเศษ · หน้าร้านใช้อัตโนมัติ
//   • ค่าคอม: ผูกสินค้า/หมวด/แบรนด์ + ขั้นยอดขาย + สาขาที่มีสิทธิ์
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, Search, Tag, CalendarRange, Plus, Pencil, Pause, Play, X, Copy, ChevronLeft, ChevronRight, AlertTriangle, Coins, Store, Layers, Boxes, CheckCircle2, ShieldCheck, RefreshCw, Lock, Unlock, FileDown, FileUp, History, Warehouse, Car } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { isLiveMode } from "@/lib/supabase/client";
import { PriceSourceBar } from "@/components/admin/brand-settings";
import { Badge, Button, Drawer, EmptyState, Field, Input, Modal, Segmented, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, ROUNDING, bkkEndExclusive, bkkStart, describeRule, ruleValue, toBkkYmd, type PriceMode, type PriceRule, type PriceScope, type PriceType, type Rounding } from "@/lib/pricing/rules";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { CatalogTable } from "@/components/admin/catalog-table";
import { invalidateCache } from "@/lib/client-cache";
import { usePriceTypes } from "@/components/admin/price-types-dialog";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const BranchStockTab = lazyView(() => import("@/components/admin/branch-stock-tab").then((m) => m.BranchStockTab));
const ExportTemplateModal = lazyPanel(() => import("@/components/admin/price-import").then((m) => m.ExportTemplateModal));
const ImportPricesModal = lazyPanel(() => import("@/components/admin/price-import").then((m) => m.ImportPricesModal));
const PriceHistoryTab = lazyView(() => import("@/components/admin/price-import").then((m) => m.PriceHistoryTab));
const ProductPriceTimeline = lazyPanel(() => import("@/components/admin/price-import").then((m) => m.ProductPriceTimeline));
const ProductsLegacy = lazyView(() => import("@/components/admin/products-legacy").then((m) => m.ProductsLegacy));
const ProductReviewDrawer = lazyPanel(() => import("@/components/admin/product-review-drawer").then((m) => m.ProductReviewDrawer));
const CommissionTab = lazyView(() => import("@/components/admin/commission-tab").then((m) => m.CommissionTab));
const FilmSettingsTab = lazyView(() => import("@/components/admin/film-settings-tab").then((m) => m.FilmSettingsTab));
const PricingWorkspace = lazyView(() => import("@/components/admin/pricing-workspace").then((m) => m.PricingWorkspace));
const PriceSheet = lazyView(() => import("@/components/admin/price-sheet").then((m) => m.PriceSheet));
const PriceLogTab = lazyView(() => import("@/components/admin/price-log-tab").then((m) => m.PriceLogTab));
const PriceTypesDialog = lazyPanel(() => import("@/components/admin/price-types-dialog").then((m) => m.PriceTypesDialog));

type P = { id: string; sku: string; name_th: string; name_en?: string | null; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; track_serial: boolean; image_url: string | null;
  current_price: number; rule_id: string | null; rule_name: string | null; price_type: string | null; rule_ends_at: string | null; branch_rules: number };
type Ref = { id: string; name: string; origin?: string | null };
type BranchRef = { id: string; code: string; name: string; name_th: string | null; brand_id: string | null };
type Data = { products: P[]; brands: Ref[]; categories: Ref[]; branches: BranchRef[]; perms: { list: boolean; period: boolean; cost: boolean; review: boolean; bulk?: boolean; block?: boolean; hold?: boolean; gift?: boolean; commission: boolean; commission_view: boolean } };
type Tab = "products" | "pricing" | "stock" | "commission" | "film";
type Sub = "sheet" | "period" | "history";
const baht = (n: number) => formatTHB(n, false);
const pct = (list: number, price: number) => (list > 0 ? Math.round(((list - price) / list) * 1000) / 10 : 0);

export default function ProductsPage() {
  return <Suspense fallback={null}><ProductsInner /></Suspense>;
}

function ProductsInner() {
  if (typeof window !== "undefined" && !isLiveMode()) return <ProductsLegacy />;
  return <ProductsLive />;
}

function ProductsLive() {
  const { L, locale } = useI18n();
  const sp = useSearchParams(), router = useRouter();
  // 2 แท็บหลัก: สินค้า | ตั้งราคา (ราคาหลัก · ราคาช่วงเวลา · ประวัติ) · สต๊อก/ค่าคอม/ฟิล์ม เป็นปุ่มเพิ่มเติม — ลิงก์เดิม ?tab=pos|prices|history ยังใช้ได้
  const rawTab = sp.get("tab") ?? "products";
  const tab: Tab = rawTab === "pos" || rawTab === "prices" || rawTab === "history" ? "pricing" : (["products", "pricing", "stock", "commission", "film"].includes(rawTab) ? rawTab as Tab : "products");
  const rawSub = sp.get("sub");
  // ตาราง Excel = ที่ตั้งราคาหลัก (ค่าเริ่มต้น) · ลิงก์เก่า ?sub=list (ราคาหลักเดิม) → ตาราง Excel
  const sub: Sub = rawTab === "prices" ? "period" : rawTab === "history" ? "history" : rawSub === "period" || rawSub === "history" ? rawSub : "sheet";
  const setTab = (t: Tab, s?: Sub) => { const u = new URLSearchParams(sp.toString()); u.set("tab", t); if (s) u.set("sub", s); else u.delete("sub"); window.history.replaceState(null, "", `/admin/products?${u}`); }; // เปลี่ยน URL ในเครื่อง (Next 14.1+ อัปเดต useSearchParams) — ไม่วิ่งไปเซิร์ฟเวอร์
  // แท็บที่เคยเปิดแล้วไม่ถูกทำลาย (ซ่อนไว้) — สลับกลับมาเห็นทันที ไม่โหลดใหม่
  // ค่าคอมย้ายไปกลุ่มยอดขาย (/admin/commission) — ลิงก์เดิม ?tab=commission พาไปที่ใหม่ (ยกเว้น &legacy=1 = กฎแบบเดิม 0082)
  useEffect(() => { if (rawTab === "commission" && sp.get("legacy") !== "1") router.replace(`/admin/commission${sp.get("plan") ? `?plan=${encodeURIComponent(sp.get("plan")!)}` : ""}`); }, [rawTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [seen, setSeen] = useState<Set<Tab>>(() => new Set([tab]));
  useEffect(() => { setSeen((x) => (x.has(tab) ? x : new Set([...x, tab]))); }, [tab]);
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null), [err, setErr] = useState("");
  const load = useCallback(async () => {
    invalidateCache("/api/admin/pricing?view=overview"); invalidateCache("/api/admin/catalog?pos=in"); // ราคาเปลี่ยน → ภาพรวม/ราคาอ้างอิงต้องดึงใหม่
    try { const r = await fetch("/api/admin/pricing?view=products", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setData(j); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const [ruleDraft, setRuleDraft] = useState<(Partial<PriceRule> & { locked?: boolean }) | null>(null);
  // โหมดแก้ไข: ปกติล็อกไว้กันพลาด — ต้องติ๊กเปิดก่อนจึงจะแก้ราคา/ค่าคอมได้ (ไม่จำค่า · เปิดหน้าใหม่ = ล็อกเสมอ)
  const [editMode, setEditMode] = useState(false);
  const canEditAny = !!data && (data.perms.list || data.perms.period || data.perms.commission || data.perms.review);
  const perms = data ? { ...data.perms, list: editMode && data.perms.list, period: editMode && data.perms.period, commission: editMode && data.perms.commission, review: editMode && data.perms.review, bulk: editMode && !!data.perms.bulk, block: editMode && !!data.perms.block, hold: editMode && !!data.perms.hold } : null;
  const view = data && perms ? { ...data, perms } : null;
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [listEdit, setListEdit] = useState<(P & { presetPrice?: number; presetReason?: string }) | null>(null);
  const [exportOpen, setExportOpen] = useState(false), [importOpen, setImportOpen] = useState(false), [timeline, setTimeline] = useState<P | null>(null);
  const [exportPicked, setExportPicked] = useState<string[] | undefined>(undefined);
  // ตาราง Excel ในเว็บ → ส่งเข้าขั้นตอนนำเข้าเดียวกับไฟล์ (ตรวจกฎ + AI → ยืนยัน → 1 ชุด ย้อนกลับได้)
  const [sheetIds, setSheetIds] = useState<string[] | undefined>(undefined), [sheetGrid, setSheetGrid] = useState<{ grid: unknown[][]; name: string } | undefined>(undefined), [sheetDone, setSheetDone] = useState(0);

  const kpi = useMemo(() => {
    const p = data?.products ?? [];
    return { all: p.length, active: p.filter((x) => x.is_active).length, noPrice: p.filter((x) => Number(x.price) <= 0).length, special: p.filter((x) => x.rule_id).length };
  }, [data]);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold flex items-center gap-2"><Package size={19} className="text-muted" />{L("สินค้าและราคา", "Products & pricing", "商品与价格")}</h1>
          <p className="text-[12.5px] text-muted mt-0.5">{L("ราคาหลักจากคลังกลางเป็นฐาน · ราคาช่วงเวลาทับราคาหลักตามวันที่และสาขา หน้าร้านใช้ให้อัตโนมัติ", "List price from the central warehouse is the base · period prices override it by date and branch, applied automatically at POS", "以中央仓标价为基准 · 时段价格按日期和门店覆盖标价，门店自动使用")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => void load()} title={L("รีเฟรช", "Refresh", "刷新")}><RefreshCw size={15} /></Button>
          {canEditAny ? (
            <label data-guide="prod-edit-mode" className={`h-9 pl-2 pr-3 rounded-xl border inline-flex items-center gap-2 cursor-pointer text-xs font-medium select-none transition ${editMode ? "border-warn/60 bg-warn/10 text-warn" : "border-line text-muted hover:bg-surface2"}`}>
              <input type="checkbox" checked={editMode} onChange={(e) => setEditMode(e.target.checked)} className="accent-[rgb(var(--c-warn))] w-4 h-4" />
              {editMode ? <Unlock size={14} /> : <Lock size={14} />}{L("เปิดโหมดแก้ไข", "Enable editing", "开启编辑")}
            </label>
          ) : null}
          {data && tab === "pricing" ? <Button data-guide="prod-download-template" variant="ghost" onClick={() => setExportOpen(true)}><FileDown size={15} />{L("ดาวน์โหลดเทมเพลต", "Download template", "下载模板")}</Button> : null}
          {perms && tab === "pricing" && (perms.period || perms.list) ? <Button data-guide="prod-import-prices" variant="soft" onClick={() => setImportOpen(true)}><FileUp size={15} />{L("นำเข้าราคา", "Import prices", "导入价格")}</Button> : null}
          {perms?.period && tab === "pricing" ? <Button data-guide="prod-group-pricing" variant="primary" onClick={() => setRuleDraft({ scope: "sku" })}><Layers size={15} />{L("ตั้งราคารายกลุ่มสินค้า", "Group pricing", "按商品组定价")}</Button> : null}
        </div>
      </div>

      {tab === "pricing" && sub !== "sheet" ? <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi icon={<Boxes size={16} />} tint="bg-lavender/25" label={L("สินค้าทั้งหมด", "Products", "商品总数")} value={formatInt(kpi.all)} />
        <Kpi icon={<CheckCircle2 size={16} />} tint="bg-mint/45" label={L("เปิดขาย", "On sale", "在售")} value={formatInt(kpi.active)} sub={kpi.all - kpi.active ? L(`ปิดขาย ${kpi.all - kpi.active}`, `${kpi.all - kpi.active} off sale`, `未上架 ${kpi.all - kpi.active}`) : undefined} />
        <Kpi icon={<AlertTriangle size={16} />} tint="bg-peach/45" label={L("รอตั้งราคา", "Missing price", "待定价")} value={formatInt(kpi.noPrice)} />
        <Kpi icon={<Tag size={16} />} tint="bg-coral/20" label={L("ใช้ราคาช่วงเวลาอยู่", "On period price now", "正在使用时段价")} value={formatInt(kpi.special)} />
      </div> : null}

      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="prod-main-tabs" className="inline-flex rounded-2xl border border-line bg-surface2/70 p-1">
          {([["products", <Package key="p" size={15} />, L("สินค้า", "Products", "商品")], ["pricing", <Tag key="t" size={15} />, L("ตั้งราคา", "Pricing", "定价")]] as const).map(([v, icon, label]) => (
            <button key={v} onClick={() => setTab(v)} className={`h-10 px-5 rounded-xl text-[13.5px] inline-flex items-center gap-2 transition ${tab === v ? "bg-surface shadow-sm font-semibold text-ink" : "text-muted hover:text-ink"}`}>{icon}{label}</button>
          ))}
        </div>
        <div data-guide="prod-more-tabs" className="ml-auto flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="text-muted mr-1">{L("เพิ่มเติม", "More", "更多")}:</span>
          <button onClick={() => setTab("stock")} className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 ${tab === "stock" ? "border-ink bg-ink text-surface" : "border-line hover:border-ink/40"}`}><Warehouse size={13} />{L("สต๊อกสาขา", "Branch stock", "门店库存")}</button>
          {/* ค่าคอม → เมนู ยอดขาย › ค่าคอมมิชชัน (/admin/commission) */}
          <button onClick={() => setTab("film")} className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 ${tab === "film" ? "border-ink bg-ink text-surface" : "border-line hover:border-ink/40"}`}><Car size={13} />{L("งานติดฟิล์ม", "Car film", "汽车贴膜")}</button>
        </div>
      </div>

      {editMode ? <p className="rounded-xl border border-warn/40 bg-warn/8 px-4 py-2.5 text-[12.5px] flex items-center gap-2"><Unlock size={14} className="text-warn shrink-0" />{L("โหมดแก้ไขเปิดอยู่ — การเปลี่ยนราคามีผลกับหน้าร้านทุกสาขาตามช่วงที่ตั้งทันที · ปิดสวิตช์เมื่อแก้เสร็จ", "Editing is on — price changes apply to POS immediately within their window · switch off when done", "编辑模式已开启 — 价格变更将按设定立即在门店生效 · 完成后请关闭")}</p>
        : canEditAny ? <p className="text-[11.5px] text-muted flex items-center gap-1.5"><Lock size={12} />{L("ล็อกการแก้ไขอยู่ (กันแก้ผิดโดยไม่ตั้งใจ) — ติ๊ก “เปิดโหมดแก้ไข” เมื่อต้องการตั้งราคา", "Editing is locked to prevent mistakes — tick “Enable editing” to change prices", "编辑已锁定以防误操作 — 勾选“开启编辑”后才能改价")}</p> : null}
      {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-4 py-2.5">{err}</p> : null}
      {!data && !err ? <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div> : null}
      {view && seen.has("products") ? <div className={tab === "products" ? "" : "hidden"}><CatalogTable brands={view.brands} posProducts={view.products} branches={view.branches} categories={view.categories} perms={{ list: view.perms.list, period: view.perms.period, review: view.perms.review, cost: view.perms.cost, bulk: view.perms.bulk, block: view.perms.block, hold: view.perms.hold, gift: view.perms.gift }}
        onSaved={() => void load()} onReload={load} onExport={(ids) => { setExportPicked(ids); setExportOpen(true); }} onImport={() => setImportOpen(true)} onSheet={(ids) => { setSheetIds(ids); setTab("pricing", "sheet"); }} /></div> : null}
      {view && seen.has("pricing") ? <div className={tab === "pricing" ? "space-y-3" : "hidden"}><PriceSourceBar brands={view.brands} /><PricingWorkspace
        sub={sub} onSub={(x) => setTab("pricing", x)}
        sheetView={<PriceSheet data={view} initialIds={sheetIds} initialDraft={sp.get("draft")} canEdit={view.perms.list || view.perms.period} doneSignal={sheetDone} onSubmit={(g) => { setSheetGrid(g); setImportOpen(true); }} />}
        periodView={<PeriodTab data={view} onEdit={(r) => setRuleDraft({ ...r, locked: r.scope === "sku" && r.product_ids?.length === 1 })} onChanged={load} />}
        historyView={<PriceLogTab batches={<PriceHistoryTab canEdit={!!perms && (perms.period || perms.list)} onChanged={() => void load()} />} />}
        /></div> : null}
      {tab === "stock" ? <BranchStockTab /> : null}
      {tab === "film" ? <FilmSettingsTab editMode={editMode} /> : null}
      {view && tab === "commission" ? <CommissionTab products={view.products} brands={view.brands} categories={view.categories} branches={view.branches} canManage={view.perms.commission} /> : null}

      {ruleDraft && view ? <PriceRuleDrawer data={view} initial={ruleDraft} onClose={() => setRuleDraft(null)} onSaved={() => { setRuleDraft(null); void load(); toast.push({ tone: "ok", title: L("บันทึกราคาช่วงเวลาแล้ว — หน้าร้านจะใช้ราคานี้ตามช่วงที่ตั้ง", "Period price saved — POS will apply it in the set window", "时段价格已保存 — 门店将在设定期间自动使用") }); }} /> : null}
      {exportOpen && data ? <ExportTemplateModal data={data} initialPicked={exportPicked} onClose={() => { setExportOpen(false); setExportPicked(undefined); }} /> : null}
      {importOpen && view ? <ImportPricesModal data={view} initialGrid={sheetGrid} onClose={() => { setImportOpen(false); setSheetGrid(undefined); }} onDone={() => { const fromSheet = !!sheetGrid; setImportOpen(false); setSheetGrid(undefined); void load(); if (fromSheet) setSheetDone((x) => x + 1); else setTab("pricing", "history"); }} /> : null}
      {timeline && view ? <ProductPriceTimeline product={timeline} canEdit={{ list: view.perms.list, period: view.perms.period }} onClose={() => setTimeline(null)}
        onRestoreList={(price) => { const p = timeline; setTimeline(null); setListEdit({ ...p, presetPrice: price, presetReason: L("นำราคาเดิมกลับมาใช้", "Restore previous price", "恢复原价") }); }}
        onReuseRule={(r) => { const p = timeline; setTimeline(null); setRuleDraft({ name: String(r.name ?? ""), price_type: r.price_type as PriceType, scope: (r.scope as PriceScope) ?? "sku", brand_id: (r.brand_id as string) ?? null, category_id: (r.category_id as string) ?? null,
          product_ids: (r.scope === "sku" ? (r.product_ids as string[]) : []) ?? [p.id], mode: r.mode as PriceMode, value: Number(r.value), rounding: r.rounding as Rounding, branch_ids: (r.branch_ids as string[]) ?? [] }); }} /> : null}
      {listEdit ? <ListPriceModal p={listEdit} onClose={() => setListEdit(null)} onSaved={() => { setListEdit(null); void load(); }} /> : null}
      <ProductReviewDrawer id={reviewId} onClose={() => { setReviewId(null); void load(); }} />
      <span className="hidden">{locale}</span>
    </div>
  );
}

function Kpi({ icon, tint, label, value, sub }: { icon: React.ReactNode; tint: string; label: string; value: string; sub?: string }) {
  return (
    <div className="card px-4 py-3 flex items-center gap-3">
      <span className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${tint}`}>{icon}</span>
      <div className="min-w-0"><p className="text-[11px] text-muted truncate">{label}</p><p className="text-lg font-semibold tnum leading-tight">{value}{sub ? <span className="ml-1.5 text-[11px] font-normal text-muted">{sub}</span> : null}</p></div>
    </div>
  );
}

// ═════════════ แท็บสินค้า ═════════════
// ═════════════ แท็บราคาช่วงเวลา ═════════════
type RuleStat = { rule_id: string; affected: number; priced: number; active: number; winning: number; eval_at: string; sample: { id: string; sku: string; name: string; list: number; active: boolean; rule_price: number | null; win: boolean | null; win_name: string | null; eff: number }[] };
// ราคาช่วงเวลา / โปร — แต่ละกฎ: สถานะ · แถบเวลาในเดือน · ขอบเขต · สาขา · "มีผลจริงกี่สินค้า และถ้าไม่มีผลเพราะอะไร" · ตัวอย่างสินค้า (ชนะ/ถูกกฎไหนทับ)
function PeriodTab({ data, onEdit, onChanged }: { data: Data; onEdit: (r: Partial<PriceRule>) => void; onChanged: () => void }) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const [month, setMonth] = useState(() => { const d = new Date(Date.now() + 7 * 3600000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });
  const [rules, setRules] = useState<PriceRule[] | null>(null), [names, setNames] = useState<Record<string, string>>({}), [stats, setStats] = useState<Record<string, RuleStat>>({}), [brNames, setBrNames] = useState<Record<string, string>>({});
  const [ph, setPh] = useState<"all" | "live" | "upcoming" | "paused" | "ended">("all"), [type, setType] = useState(""), [q, setQ] = useState(""), [open, setOpen] = useState<string | null>(null);
  const pt = usePriceTypes(); // ประเภทราคาที่เพิ่มเอง (0150) → ป้าย/ตัวกรองแสดงถูก
  const [ptOpen, setPtOpen] = useState(false);
  const range = useMemo(() => { const [y, m] = month.split("-").map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return { from: bkkStart(`${month}-01`), to: bkkEndExclusive(`${month}-${String(last).padStart(2, "0")}`) }; }, [month]);
  const load = useCallback(async () => {
    setRules(null);
    const r = await fetch(`/api/admin/pricing?view=rules&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, { cache: "no-store" });
    const j = await r.json(); if (!r.ok) { toast.push({ tone: "danger", title: j.error }); setRules([]); return; }
    setRules(j.rules); setNames(j.names ?? {}); setStats(j.stats ?? {}); setBrNames(j.branch_names ?? {});
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const shift = (d: number) => { const [y, m] = month.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + d, 1)); setMonth(`${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`); };
  const monthLabel = new Date(`${month}-15T00:00:00Z`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { month: "long", year: "numeric" });
  const now = Date.now();
  const phase = (r: PriceRule) => r.status === "paused" ? "paused" : Date.parse(r.ends_at) <= now ? "ended" : Date.parse(r.starts_at) > now ? "upcoming" : "live";
  const PH: Record<string, [string, string]> = { live: [L("กำลังใช้", "Live", "生效中"), "bg-ok/12 text-ok"], upcoming: [L("รอเริ่ม", "Upcoming", "待开始"), "bg-sky-500/12 text-sky-600"], paused: [L("หยุดอยู่", "Paused", "已暂停"), "bg-warn/15 text-warn"], ended: [L("หมดแล้ว", "Ended", "已结束"), "bg-surface2 text-muted"] };
  const bn = new Map(data.brands.map((b) => [b.id, b.name])), cn = new Map(data.categories.map((c) => [c.id, c.name])), pn = new Map(data.products.map((p) => [p.id, p]));
  const dt = (iso: string, end = false) => new Date(toBkkYmd(iso, end) + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short" });
  async function setStatus(r: PriceRule, status: PriceRule["status"]) {
    if (status === "cancelled" && !confirm(L(`ยกเลิก “${r.name}”? หน้าร้านกลับไปใช้ราคาหลักทันที`, `Cancel “${r.name}”? POS returns to list price.`, `取消“${r.name}”？`))) return;
    const res = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule: { ...r, status } }) });
    const j = await res.json(); if (!res.ok) { toast.push({ tone: "danger", title: j.error }); return; }
    toast.push({ tone: "ok", title: status === "active" ? L("เปิดใช้ราคาแล้ว", "Price resumed", "价格已恢复") : status === "paused" ? L("หยุดราคาชั่วคราว — หน้าร้านกลับไปใช้ราคาหลัก", "Paused — POS uses list price", "已暂停") : L("ยกเลิกแล้ว", "Cancelled", "已取消") });
    void load(); onChanged();
  }
  function duplicateNextMonth(r: PriceRule) {
    const add = (d: string) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString(); };
    onEdit({ ...r, id: undefined, version: undefined, status: "active", name: `${r.name} (${L("ต่อ", "next", "续")})`, starts_at: add(r.starts_at), ends_at: add(r.ends_at) });
  }
  const all = rules ?? [];
  const list = all.filter((r) => (ph === "all" || phase(r) === ph) && (!type || r.price_type === type) && (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())));
  const cnt = (k: string) => all.filter((r) => phase(r) === k).length;
  const endSoon = all.filter((r) => phase(r) === "live" && Date.parse(r.ends_at) - now < 7 * 86400_000).length;
  const winning = all.filter((r) => phase(r) === "live").reduce((a, r) => a + (stats[r.id]?.winning ?? 0), 0);
  const ms = Date.parse(range.from), me = Date.parse(range.to), pct = (t: number) => Math.max(0, Math.min(100, ((t - ms) / (me - ms)) * 100));
  const diag = (r: PriceRule, s?: RuleStat): [string, string] | null => {
    if (!s) return null;
    if (r.status === "paused") return [L("หยุดอยู่ — หน้าร้านใช้ราคาหลัก", "Paused — POS uses list price", "已暂停"), "text-warn"];
    if (!s.affected) return [L("ไม่มีสินค้าในขอบเขตนี้", "No products in scope", "范围内无商品"), "text-danger"];
    if (!s.priced) return [L("สินค้าในขอบเขตยังไม่มีราคาหลัก — กฎคิดราคาไม่ได้ (ตั้งราคาหลักก่อน)", "Products have no list price — rule can't apply", "商品无标价 — 规则无法计算"), "text-danger"];
    if (!s.winning) return [L("ถูกกฎที่เจาะจงกว่า/เริ่มทีหลังทับทั้งหมด", "Fully overridden by more specific/later rules", "被其他规则完全覆盖"), "text-danger"];
    if (s.winning < s.priced) return [L(`ทับกับกฎอื่นบางส่วน — มีผล ${s.winning} จาก ${s.priced}`, `Partly overridden — applies to ${s.winning} of ${s.priced}`, `部分被覆盖`), "text-warn"];
    if (!s.active) return [L("มีผลแต่สินค้าทั้งหมดยังปิดขาย", "Applies, but all products are off sale", "商品均未上架"), "text-warn"];
    return [L("มีผลครบตามขอบเขต", "Applies to all in scope", "全部生效"), "text-ok"];
  };
  const T = (k: typeof ph, label: string, v: number, tone = "") => <button key={k} onClick={() => setPh(ph === k ? "all" : k)} className={`text-left rounded-2xl border px-3 py-2 ${ph === k ? "border-coral ring-2 ring-coral/25 bg-coral/[0.06]" : "border-line bg-surface hover:border-coral/50"}`}><p className="text-[11px] text-muted">{label}</p><p className={`text-[18px] font-bold tnum ${tone}`}>{formatInt(v)}</p></button>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
        {T("live", L("กำลังใช้", "Live", "生效中"), cnt("live"), "text-ok")}{T("upcoming", L("รอเริ่ม", "Upcoming", "待开始"), cnt("upcoming"), "text-sky-600")}{T("paused", L("หยุดอยู่", "Paused", "已暂停"), cnt("paused"), "text-warn")}{T("ended", L("หมดแล้ว (เดือนนี้)", "Ended (this month)", "已结束"), cnt("ended"))}
        <div className="rounded-2xl border border-line bg-surface px-3 py-2"><p className="text-[11px] text-muted">{L("หมดใน 7 วัน", "Ending in 7 days", "7 天内结束")}</p><p className={`text-[18px] font-bold tnum ${endSoon ? "text-warn" : ""}`}>{formatInt(endSoon)}</p></div>
        <div className="rounded-2xl border border-line bg-surface px-3 py-2"><p className="text-[11px] text-muted">{L("สินค้าได้ราคาโปรตอนนี้", "Products on promo now", "促销中商品")}</p><p className="text-[18px] font-bold tnum text-danger">{formatInt(winning)}</p></div>
      </div>
      <div data-guide="prod-period-bar" className="card px-3 py-2.5 flex flex-wrap items-center gap-2">
        <button onClick={() => shift(-1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2"><ChevronLeft size={15} /></button>
        <span className="text-sm font-semibold min-w-[130px] text-center">{monthLabel}</span>
        <button onClick={() => shift(1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2"><ChevronRight size={15} /></button>
        <div className="relative ml-2"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อโปร", "Search promo", "搜索促销")} className="w-44 h-8 pl-7 pr-2 rounded-lg border border-line bg-surface text-[12px]" /></div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]"><option value="">{L("ทุกประเภท", "All types", "全部类型")}</option>{(Object.keys(PRICE_TYPE()) as PriceType[]).map((k) => <option key={k} value={k}>{PRICE_TYPE()[k].label}</option>)}</select>
        <button type="button" data-guide="prod-price-types" onClick={() => setPtOpen(true)} className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-line bg-surface text-[12px] hover:bg-surface2"><Tag size={13} />{L("ประเภทราคา", "Price types", "价格类型")}</button>
        {ptOpen ? <PriceTypesDialog onClose={() => setPtOpen(false)} onChanged={() => void pt.reload()} /> : null}
        <span className="text-[11px] text-muted ml-auto">{L("กติกา: SKU > หมวด > แบรนด์ · ระดับเดียวกันเริ่มทีหลังชนะ · ราคาหลัก 0 = กฎคิดไม่ได้", "Rule: SKU > category > brand · same level: later start wins · list price 0 = can't apply", "规则：SKU > 类别 > 品牌")}</span>
      </div>
      {rules === null ? <Skeleton className="h-24" /> : !list.length ? (
        <div className="card"><EmptyState icon={<CalendarRange size={26} />} title={all.length ? L("ไม่มีกฎตามตัวกรอง", "No rules match", "无匹配规则") : L("เดือนนี้ยังไม่มีราคาช่วงเวลา", "No period prices this month", "本月暂无时段价格")} body={L("ทุกสินค้าขายตามราคาหลัก · ตั้งโปรได้จากแผงตั้งราคาสินค้า หรือปุ่ม “ตั้งราคารายกลุ่มสินค้า”", "All products sell at list price · create promos from the price panel or “Group pricing”", "所有商品按标价销售")} /></div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          <div className="hidden md:grid grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_120px] gap-3 px-4 py-2 bg-brand text-white text-[11px] font-semibold">
            <span>{L("ราคาโปร", "Promo", "促销")}</span><span>{L("ช่วงเวลา (แถบ = เดือนที่เลือก)", "Period (bar = selected month)", "时间")}</span><span>{L("ขอบเขต · สาขา", "Scope · branches", "范围 · 门店")}</span><span>{L("มีผลจริงไหม", "Actually applied?", "是否生效")}</span><span className="text-right">{L("จัดการ", "Actions", "操作")}</span>
          </div>
          {list.map((r) => {
            const k = phase(r), T2 = PRICE_TYPE()[r.price_type], s = stats[r.id], dg = diag(r, s);
            const target = r.scope === "sku" ? (r.product_ids.length === 1 ? pn.get(r.product_ids[0])?.sku ?? "1 SKU" : L(`${r.product_ids.length} SKU`, `${r.product_ids.length} SKUs`, `${r.product_ids.length} 个 SKU`))
              : r.scope === "category" ? `${L("หมวด", "Category", "类别")} ${cn.get(r.category_id ?? "") ?? "?"}${r.brand_id ? ` · ${bn.get(r.brand_id) ?? ""}` : ""}` : `${L("ทั้งแบรนด์", "Whole brand", "整个品牌")} ${bn.get(r.brand_id ?? "") ?? "?"}`;
            const s0 = pct(Date.parse(r.starts_at)), e0 = pct(Date.parse(r.ends_at)), nowP = pct(now);
            return (
              <div key={r.id} className={k === "ended" ? "opacity-75" : ""}>
                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_120px] gap-3 px-4 py-3 items-center">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold flex flex-wrap items-center gap-1.5"><span className="truncate">{r.name}</span><span className={`text-[10px] px-1.5 py-px rounded ${PH[k][1]}`}>{PH[k][0]}</span></p>
                    <p className="text-[12px] mt-0.5"><span className={`text-[10.5px] px-1.5 py-px rounded mr-1 ${T2?.cls ?? ""}`}>{T2?.label}</span><b>{describeRule(r)}</b>{r.mode !== "price" ? <span className="text-muted"> · {ROUNDING()[r.rounding].split(" (")[0]}</span> : null}</p>
                    <p className="text-[10.5px] text-muted mt-0.5">{L("สร้างโดย", "by", "创建")} {names[r.created_by ?? ""] ?? "—"}{r.updated_by && r.updated_by !== r.created_by ? ` · ${L("แก้ล่าสุด", "edited by", "修改")} ${names[r.updated_by] ?? ""}` : ""}{r.note ? ` · ${r.note}` : ""}</p>
                  </div>
                  <div>
                    <p className="text-[12px] tnum">{dt(r.starts_at)} – {dt(r.ends_at, true)} <span className="text-muted text-[11px]">({Math.max(1, Math.round((Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 86400_000))} {L("วัน", "days", "天")})</span></p>
                    <div className="relative h-2 mt-1.5 rounded-full bg-surface2 overflow-hidden">
                      <div className={`absolute top-0 h-full rounded-full ${k === "live" ? "bg-ok" : k === "upcoming" ? "bg-sky-500" : k === "paused" ? "bg-warn" : "bg-muted/40"}`} style={{ left: `${s0}%`, width: `${Math.max(1.5, e0 - s0)}%` }} />
                      {nowP > 0 && nowP < 100 ? <div className="absolute top-[-2px] h-3 w-0.5 bg-danger" style={{ left: `${nowP}%` }} title={L("วันนี้", "today", "今天")} /> : null}
                    </div>
                  </div>
                  <div className="text-[12px] min-w-0"><p className="truncate" translate="no">{target}</p><p className="text-[11px] text-muted truncate" title={r.branch_ids.map((b) => brNames[b] ?? b).join(", ")}>{r.branch_ids.length ? `${L(`${r.branch_ids.length} สาขา`, `${r.branch_ids.length} branches`, `${r.branch_ids.length} 家`)}: ${r.branch_ids.slice(0, 2).map((b) => brNames[b] ?? "?").join(", ")}${r.branch_ids.length > 2 ? "…" : ""}` : L("ทุกสาขา", "All branches", "所有门店")}</p></div>
                  <div className="text-[11.5px]">
                    {s ? <>
                      <p className="tnum flex flex-wrap gap-x-2"><span title={L("สินค้าในขอบเขตกฎ", "In scope", "范围内")}>{L("ขอบเขต", "scope", "范围")} <b>{formatInt(s.affected)}</b></span><span title={L("มีราคาหลัก > 0", "Has list price", "有标价")}>{L("มีราคา", "priced", "有价")} <b>{formatInt(s.priced)}</b></span><span title={L("เปิดขาย", "On sale", "在售")}>{L("เปิดขาย", "on sale", "在售")} <b>{formatInt(s.active)}</b></span><span title={L("ตัวคิดราคาเลือกกฎนี้จริง", "Engine picks this rule", "实际生效")}>{L("ได้ราคานี้", "applied", "生效")} <b className={s.winning ? "text-ok" : "text-danger"}>{formatInt(s.winning)}</b></span></p>
                      {dg ? <p className={`mt-0.5 ${dg[1]}`}>{dg[0]}</p> : null}
                    </> : <span className="text-muted">—</span>}
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    <IconBtn title={open === r.id ? L("ซ่อนรายละเอียด", "Hide details", "收起") : L("ดูสินค้าที่ได้ราคานี้", "Show products", "查看商品")} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? <ChevronLeft size={14} className="rotate-90" /> : <ChevronRight size={14} className="rotate-90" />}</IconBtn>
                    {data.perms.period ? <>
                      {k !== "ended" ? <IconBtn title={L("แก้ไข", "Edit", "编辑")} onClick={() => onEdit(r)}><Pencil size={14} /></IconBtn> : null}
                      <IconBtn title={L("ทำซ้ำเดือนถัดไป", "Duplicate to next month", "复制到下个月")} onClick={() => duplicateNextMonth(r)}><Copy size={14} /></IconBtn>
                      {k === "live" || k === "upcoming" ? <IconBtn title={L("หยุดชั่วคราว", "Pause", "暂停")} onClick={() => void setStatus(r, "paused")}><Pause size={14} /></IconBtn> : null}
                      {k === "paused" ? <IconBtn title={L("ใช้ต่อ", "Resume", "恢复")} onClick={() => void setStatus(r, "active")}><Play size={14} /></IconBtn> : null}
                      {k !== "ended" ? <IconBtn title={L("ยกเลิกกฎ", "Cancel rule", "取消规则")} onClick={() => void setStatus(r, "cancelled")}><X size={14} /></IconBtn> : null}
                    </> : null}
                  </div>
                </div>
                {open === r.id && s ? (
                  <div className="px-4 pb-3">
                    <div className="rounded-xl border border-line overflow-auto max-h-72">
                      <table className="w-full text-[12px]"><thead className="sticky top-0 bg-surface2 text-[10.5px] text-muted"><tr><th className="text-left font-medium px-2 py-1.5">SKU</th><th className="text-left font-medium px-2">{L("สินค้า", "Product", "商品")}</th><th className="text-right font-medium px-2">{L("ราคาหลัก", "List", "标价")}</th><th className="text-right font-medium px-2">{L("ราคาตามกฎนี้", "This rule", "本规则价")}</th><th className="text-right font-medium px-2">{L("ราคาที่หน้าร้านใช้", "POS uses", "门店实际")}</th><th className="text-left font-medium px-2">{L("ผล", "Result", "结果")}</th></tr></thead>
                        <tbody className="divide-y divide-line/60">{s.sample.map((x) => (
                          <tr key={x.id}><td className="px-2 py-1 font-mono text-[11px]" translate="no">{x.sku}</td><td className="px-2 truncate max-w-[240px]" translate="no">{x.name}{!x.active ? <span className="ml-1 text-[10px] text-muted">({L("ปิดขาย", "off", "未上架")})</span> : null}</td>
                            <td className="px-2 text-right tnum">{Number(x.list) > 0 ? formatTHB(Number(x.list), false) : <span className="text-danger">0</span>}</td><td className="px-2 text-right tnum">{x.rule_price != null ? formatTHB(Number(x.rule_price), false) : "—"}</td><td className="px-2 text-right tnum font-semibold">{Number(x.eff) > 0 ? formatTHB(Number(x.eff), false) : "—"}</td>
                            <td className="px-2 text-[11px]">{x.win ? <span className="text-ok">{L("ได้ราคานี้", "Applied", "生效")}</span> : !(Number(x.list) > 0) ? <span className="text-danger">{L("ไม่มีราคาหลัก", "No list price", "无标价")}</span> : x.win_name ? <span className="text-warn">{L(`ถูก “${x.win_name}” ทับ`, `Overridden by “${x.win_name}”`, `被“${x.win_name}”覆盖`)}</span> : <span className="text-muted">{r.status === "paused" ? L("หยุดอยู่", "Paused", "已暂停") : L("ไม่มีผล ณ เวลานี้", "Not applied", "未生效")}</span>}</td></tr>))}</tbody></table>
                      {s.affected > s.sample.length ? <p className="text-center text-[11px] text-muted py-1.5">{L(`แสดง ${s.sample.length} จาก ${formatInt(s.affected)} สินค้า (ที่ได้ราคานี้ขึ้นก่อน)`, `Showing ${s.sample.length} of ${formatInt(s.affected)}`, `显示 ${s.sample.length} / ${formatInt(s.affected)}`)}</p> : null}
                    </div>
                    <p className="text-[10.5px] text-muted mt-1">{L(`ประเมิน ณ ${new Date(s.eval_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}${r.branch_ids.length ? " · ที่สาขาแรกของกฎ" : ""}`, `Evaluated at ${new Date(s.eval_at).toLocaleString("en-GB")}`, `评估时间 ${new Date(s.eval_at).toLocaleString("zh-CN")}`)}</p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
function IconBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return <button title={title} aria-label={title} onClick={onClick} className="h-8 w-8 grid place-items-center rounded-lg border border-line text-muted hover:text-brand hover:border-brand/50">{children}</button>;
}

// ═════════════ ตั้ง/แก้ราคาช่วงเวลา ═════════════
function PriceRuleDrawer({ data, initial, onClose, onSaved }: { data: Data; initial: Partial<PriceRule> & { locked?: boolean }; onClose: () => void; onSaved: () => void }) {
  const locked = !!initial.locked && initial.scope === "sku" && (initial.product_ids?.length ?? 0) === 1;
  const { L, locale } = useI18n();
  const today = toBkkYmd(new Date().toISOString());
  const monthEnd = (ymd: string) => { const [y, m] = ymd.split("-").map(Number); return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };
  const nextMonth1 = () => { const [y, m] = today.split("-").map(Number); const d = new Date(Date.UTC(y, m, 1)); return d.toISOString().slice(0, 10); };
  const first = initial.product_ids?.length ? data.products.find((p) => p.id === initial.product_ids![0]) : undefined;
  const [f, setF] = useState({
    name: initial.name ?? "", price_type: (initial.price_type ?? "monthly") as PriceType, scope: (initial.scope ?? "sku") as PriceScope,
    brand_id: initial.brand_id ?? first?.brand_id ?? data.brands[0]?.id ?? "", category_id: initial.category_id ?? "", product_ids: initial.product_ids ?? [],
    mode: (initial.mode ?? "percent") as PriceMode, value: initial.value != null ? String(initial.value) : "", rounding: (initial.rounding ?? "baht") as Rounding,
    allBranches: !(initial.branch_ids?.length), branch_ids: initial.branch_ids ?? [],
    from: initial.starts_at ? toBkkYmd(initial.starts_at) : today, to: initial.ends_at ? toBkkYmd(initial.ends_at, true) : monthEnd(today), note: initial.note ?? "",
    days: initial.days_of_week ?? [], tFrom: (initial.time_from ?? "").slice(0, 5), tTo: (initial.time_to ?? "").slice(0, 5),
  });
  const [q, setQ] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const targets = useMemo(() => f.scope === "sku" ? data.products.filter((p) => f.product_ids.includes(p.id))
    : data.products.filter((p) => f.scope === "category" ? p.category_id === f.category_id && (!f.brand_id || p.brand_id === f.brand_id) : p.brand_id === f.brand_id), [f.scope, f.product_ids, f.category_id, f.brand_id, data.products]);
  const val = Number(f.value);
  const preview = targets.slice(0, 200).map((p) => ({ p, v: val > 0 ? ruleValue(f.mode, val, Number(p.price), f.rounding) : null }));
  const bad = preview.filter((x) => x.v == null && val > 0).length;
  const belowCost = data.perms.cost ? preview.filter((x) => x.v != null && x.p.cost != null && x.v / 1.07 < (x.p.cost ?? 0)).length : 0;
  const search = q.trim().toLowerCase();
  const [pb, setPb] = useState(""), [pc, setPc] = useState("");
  // ตัวเลือกสินค้าแบบติ๊กได้หลายรายการ — กรองด้วยคำค้น/แบรนด์/หมวด (ไม่ต้องพิมพ์ก็เห็นรายการ)
  const pickList = data.products.filter((p) => (!search || p.sku.toLowerCase().includes(search) || p.name_th.toLowerCase().includes(search)) && (!pb || p.brand_id === pb) && (!pc || p.category_id === pc)).slice(0, 200);
  const brandBranches = data.branches.filter((b) => !f.brand_id || !b.brand_id || b.brand_id === f.brand_id);
  // ตั้งราคาเลยกับสินค้า 1 รายการ → โชว์ว่าเท่ากับลดกี่บาท/กี่ %
  const single = targets.length === 1 ? targets[0] : null;
  const valid = f.name.trim().length >= 2 && val > 0 && targets.length > 0 && f.from && f.to && f.to >= f.from && (f.mode !== "percent" || val < 100) && (f.allBranches || f.branch_ids.length > 0);
  async function save() {
    setBusy(true); setErr("");
    try {
      const rule = { id: initial.id, version: initial.version, status: initial.status ?? "active", name: f.name.trim(), price_type: f.price_type, scope: f.scope,
        brand_id: f.scope === "sku" ? (targets[0]?.brand_id ?? null) : f.brand_id || null, category_id: f.scope === "category" ? f.category_id : null, product_ids: f.scope === "sku" ? f.product_ids : [],
        mode: f.mode, value: val, rounding: f.mode === "price" ? "none" : f.rounding, branch_ids: f.allBranches ? [] : f.branch_ids,
        starts_at: bkkStart(f.from), ends_at: bkkEndExclusive(f.to), note: f.note,
        days_of_week: f.days, time_from: f.tFrom || null, time_to: f.tTo || null };
      const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const fmtD = (ymd: string) => new Date(ymd + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  return (
    <Drawer open onClose={onClose} width="lg" title={initial.id ? L("แก้ราคาช่วงเวลา", "Edit period price", "编辑时段价格") : L("ตั้งราคาช่วงเวลา", "New period price", "新建时段价格")}
      subtitle={L("ราคานี้ใช้แทนราคาหลักเฉพาะในช่วงวันที่และสาขาที่เลือก · หมดช่วงแล้วกลับเป็นราคาหลักเอง", "Replaces the list price only within the chosen dates and branches · reverts automatically", "仅在所选日期与门店内替代标价 · 到期自动恢复")}
      footer={<div className="flex items-center justify-between gap-2 w-full">
        <span className="text-[11.5px] text-muted">{targets.length ? L(`มีผลกับ ${targets.length} สินค้า`, `Affects ${targets.length} products`, `影响 ${targets.length} 个商品`) : ""}</span>
        <div className="flex gap-2"><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button data-guide="prod-rule-save" variant="primary" loading={busy} disabled={!valid} onClick={() => void save()}>{L("บันทึกราคา", "Save price", "保存价格")}</Button></div>
      </div>}>
      <div className="p-5 space-y-5 text-sm">
        <Step n={1} title={L("ชื่อและประเภทราคา", "Name & price type", "名称与价格类型")}>
          <Input data-guide="prod-rule-name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={L("เช่น โปรเดือน ธ.ค. 70mai", "e.g. December promo", "例如 12月促销")} />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(Object.keys(PRICE_TYPE()) as PriceType[]).map((k) => <button key={k} type="button" onClick={() => set({ price_type: k })} className={`h-8 px-3 rounded-full text-xs border ${f.price_type === k ? "border-brand bg-brand/10 text-brand font-medium" : "border-line hover:bg-surface2"}`}>{PRICE_TYPE()[k].label}</button>)}
          </div>
        </Step>

        <Step n={2} title={L("ใช้กับสินค้าไหน", "Which products", "适用商品")}>
          {locked && first ? (
            <div className="rounded-xl border border-line bg-surface2/50 px-3 py-2.5 flex items-center gap-3" translate="no">
              <span className="w-10 h-10 rounded-lg bg-surface overflow-hidden grid place-items-center shrink-0"><SkuImage sku={first.sku} src={first.image_url} iconSize={16} className="w-full h-full" /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium truncate">{first.name_th}</span><span className="block font-mono text-[11px] text-muted">{first.sku} · {L("ราคาหลัก", "List", "标价")} {baht(Number(first.price))}</span></span>
              <Lock size={14} className="text-muted shrink-0" aria-label={L("ล็อกเฉพาะสินค้านี้", "Locked to this product", "仅限此商品")} />
            </div>
          ) : <>
          <span data-guide="prod-rule-scope" className="inline-flex"><Segmented<PriceScope> value={f.scope} onChange={(v) => set({ scope: v })} options={[
            { value: "sku", label: <span className="inline-flex items-center gap-1"><Package size={13} />{L("เลือกสินค้า", "Pick SKUs", "选择商品")}</span> },
            { value: "category", label: <span className="inline-flex items-center gap-1"><Layers size={13} />{L("ทั้งหมวด", "Category", "整个类别")}</span> },
            { value: "brand", label: <span className="inline-flex items-center gap-1"><Store size={13} />{L("ทั้งแบรนด์", "Whole brand", "整个品牌")}</span> },
          ]} /></span>
          {f.scope !== "sku" ? (
            <div className="grid sm:grid-cols-2 gap-2 mt-2">
              <Field label={L("แบรนด์", "Brand", "品牌")}><Select value={f.brand_id} onChange={(e) => set({ brand_id: e.target.value })}>{data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
              {f.scope === "category" ? <Field label={L("หมวด", "Category", "类别")}><Select value={f.category_id} onChange={(e) => set({ category_id: e.target.value })}><option value="">—</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field> : null}
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              <div data-guide="prod-rule-search" className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ เพื่อเพิ่ม", "Search SKU / name to add", "搜索 SKU / 名称以添加")} className="pl-9" /></div>
              <div className="grid grid-cols-2 gap-2">
                <Select value={pb} onChange={(e) => setPb(e.target.value)} className="h-9"><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
                <Select value={pc} onChange={(e) => setPc(e.target.value)} className="h-9"><option value="">{L("ทุกหมวด", "All categories", "全部类别")}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted px-0.5">
                <span>{L(`พบ ${pickList.length} รายการ · เลือกแล้ว ${f.product_ids.length}`, `${pickList.length} found · ${f.product_ids.length} selected`, `找到 ${pickList.length} · 已选 ${f.product_ids.length}`)}</span>
                <span className="flex gap-3">
                  <button type="button" className="text-brand" onClick={() => set({ product_ids: [...new Set([...f.product_ids, ...pickList.map((p) => p.id)])] })}>{L("เลือกทั้งหมดที่พบ", "Select all found", "全选结果")}</button>
                  <button type="button" className="hover:text-ink" onClick={() => set({ product_ids: f.product_ids.filter((id) => !pickList.some((p) => p.id === id)) })}>{L("ล้างที่พบ", "Clear found", "清除结果")}</button>
                </span>
              </div>
              <div className="max-h-56 overflow-auto rounded-xl border border-line divide-y divide-line" translate="no">
                {pickList.map((p) => { const on = f.product_ids.includes(p.id); return (
                  <label key={p.id} className={`flex items-center gap-2.5 px-3 py-1.5 text-xs cursor-pointer ${on ? "bg-brand/[0.06]" : "hover:bg-surface2"}`}>
                    <input type="checkbox" checked={on} onChange={() => set({ product_ids: on ? f.product_ids.filter((x) => x !== p.id) : [...f.product_ids, p.id] })} className="accent-[rgb(var(--c-brand))]" />
                    <span className="flex-1 min-w-0 truncate"><span className="font-mono text-muted">{p.sku}</span> · {p.name_th}</span><span className="tnum shrink-0">{baht(Number(p.price))}</span>
                  </label>); })}
                {!pickList.length ? <p className="px-3 py-3 text-xs text-muted">{L("ไม่พบสินค้า", "No products", "没有商品")}</p> : null}
              </div>
              <div className="flex flex-wrap gap-1.5" translate="no">{targets.map((p) => <span key={p.id} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-surface2 text-[11.5px]"><span className="font-mono">{p.sku}</span><button onClick={() => set({ product_ids: f.product_ids.filter((x) => x !== p.id) })} className="h-5 w-5 grid place-items-center rounded-full hover:bg-line"><X size={11} /></button></span>)}</div>
            </div>
          )}
          </>}
        </Step>

        <Step n={3} title={L("ช่วงเวลา", "Period", "时段")}>
          <div className="flex flex-wrap gap-1.5 mb-2">
            <Chip onClick={() => set({ from: today, to: monthEnd(today) })}>{L("ถึงสิ้นเดือนนี้", "Until month end", "至本月底")}</Chip>
            <Chip onClick={() => { const s = nextMonth1(); set({ from: s, to: monthEnd(s) }); }}>{L("ทั้งเดือนหน้า", "All next month", "整个下月")}</Chip>
            <Chip onClick={() => { const e = new Date(Date.parse(today + "T00:00:00Z") + 6 * 86400000).toISOString().slice(0, 10); set({ from: today, to: e }); }}>{L("7 วัน", "7 days", "7 天")}</Chip>
          </div>
          <div data-guide="prod-rule-dates" className="grid grid-cols-2 gap-2">
            <Field label={L("เริ่ม (00:00)", "Start (00:00)", "开始 (00:00)")}><Input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} /></Field>
            <Field label={L("ถึง (สิ้นวัน)", "End (end of day)", "结束（当日结束）")}><Input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field>
          </div>
          <p className="text-[11px] text-muted mt-1">{fmtD(f.from)} 00:00 – {fmtD(f.to)} 23:59 ({L("เวลาไทย", "Bangkok time", "曼谷时间")})</p>
          {/* เฉพาะวัน/ช่วงเวลา (เช่น Happy hour ทุกศุกร์ 17:00–19:00) — ว่าง = ทุกวันทั้งวัน */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted mr-1">{L("เฉพาะวัน", "Only on", "仅限")}</span>
            {[L("อา", "Sun", "日"), L("จ", "Mon", "一"), L("อ", "Tue", "二"), L("พ", "Wed", "三"), L("พฤ", "Thu", "四"), L("ศ", "Fri", "五"), L("ส", "Sat", "六")].map((d, i) => (
              <button key={i} type="button" onClick={() => set({ days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i].sort() })}
                className={`h-7 min-w-[34px] px-1.5 rounded-full text-[11px] font-semibold ${f.days.includes(i) ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{d}</button>))}
            <span className="text-[11px] text-muted ml-2">{L("เวลา", "Time", "时间")}</span>
            <input type="time" value={f.tFrom} onChange={(e) => set({ tFrom: e.target.value })} className="h-7 rounded-lg border border-line bg-surface px-1.5 text-[12px]" />
            <span className="text-muted">–</span>
            <input type="time" value={f.tTo} onChange={(e) => set({ tTo: e.target.value })} className="h-7 rounded-lg border border-line bg-surface px-1.5 text-[12px]" />
          </div>
          {f.days.length || f.tFrom || f.tTo ? <p className="text-[11px] text-muted mt-1">{L("ราคานี้ใช้เฉพาะวัน/เวลาที่เลือก นอกช่วงกลับเป็นราคาหลัก · หน้าร้านอัปเดตราคาภายใน ~5 นาที (เซิร์ฟเวอร์ตรวจซ้ำทุกบิล)", "Applies only on the chosen days/times; otherwise list price · stores refresh within ~5 min (server re-checks every bill)", "仅在所选时段生效")}</p> : null}
        </Step>

        <Step n={4} title={L("สาขาที่ใช้ราคานี้", "Branches", "适用门店")}>
          <label data-guide="prod-rule-branches" className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.allBranches} onChange={(e) => set({ allBranches: e.target.checked })} className="accent-[rgb(var(--c-brand))]" />{L("ทุกสาขา", "All branches", "所有门店")}</label>
          {!f.allBranches ? <div className="mt-2 max-h-36 overflow-auto rounded-xl border border-line p-1.5 grid sm:grid-cols-2 gap-0.5">{brandBranches.map((b) => (
            <label key={b.id} className="flex items-center gap-2 text-xs px-1.5 py-1 rounded-lg hover:bg-surface2"><input type="checkbox" checked={f.branch_ids.includes(b.id)} onChange={(e) => set({ branch_ids: e.target.checked ? [...f.branch_ids, b.id] : f.branch_ids.filter((x) => x !== b.id) })} className="accent-[rgb(var(--c-brand))]" /><span className="truncate">{b.name_th ?? b.name}</span></label>
          ))}</div> : null}
        </Step>

        <Step n={5} title={L("ราคา", "Price", "价格")}>
          <Segmented<PriceMode> value={f.mode} onChange={(v) => set({ mode: v, value: "" })} options={[
            { value: "percent", label: L("ลดเป็น %", "% off", "按%减") }, { value: "amount", label: L("ลดเป็นบาท", "Baht off", "按金额减") }, { value: "price", label: L("ตั้งราคาเลย", "Set price", "直接定价") },
          ]} />
          <div data-guide="prod-rule-value" className="grid sm:grid-cols-2 gap-2 mt-2">
            <Field label={f.mode === "percent" ? L("ลดกี่ %", "Percent off", "折扣 %") : f.mode === "amount" ? L("ลดกี่บาท", "Baht off", "减多少元") : L("ราคาขาย (รวม VAT)", "Selling price (incl. VAT)", "售价（含税）")}>
              <Input inputMode="decimal" value={f.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.]/g, "") })} className="tnum text-base font-semibold" />
            </Field>
            {f.mode !== "price" ? <Field label={L("ปัดเศษ", "Rounding", "取整")}><Select value={f.rounding} onChange={(e) => set({ rounding: e.target.value as Rounding })}>{(Object.keys(ROUNDING()) as Rounding[]).map((k) => <option key={k} value={k}>{ROUNDING()[k]}</option>)}</Select></Field> : null}
          </div>
          {single && val > 0 ? (() => { const v = ruleValue(f.mode, val, Number(single.price), f.rounding); return v != null ? (
            <div className="mt-2 rounded-xl bg-brand/5 border border-brand/25 px-3 py-2 text-[12.5px] tnum">
              {L("ราคาหลัก", "List", "标价")} {baht(Number(single.price))} → <b className="text-danger text-sm">{baht(v)}</b> = {L("ลด", "off", "减")} <b>{baht(Number(single.price) - v)}</b> {L("บาท", "THB", "元")} (<b>{pct(Number(single.price), v)}%</b>)
            </div>) : null; })() : null}
          {bad ? <p className="mt-2 text-[12px] text-danger">{L(`${bad} สินค้าราคาจะติดลบ/เป็นศูนย์ — ระบบจะข้ามและขายราคาหลักแทน`, `${bad} product(s) would go to zero/negative — they keep the list price`, `${bad} 个商品价格将≤0 — 将保持标价`)}</p> : null}
          {belowCost ? <p className="mt-1 text-[12px] text-warn flex items-center gap-1"><AlertTriangle size={13} />{L(`${belowCost} สินค้าราคาต่ำกว่าต้นทุน`, `${belowCost} product(s) below cost`, `${belowCost} 个商品低于成本`)}</p> : null}
        </Step>

        {preview.length && val > 0 ? (
          <div data-guide="prod-rule-preview" className="rounded-xl border border-line overflow-hidden">
            <p className="px-3 py-2 text-[11.5px] font-semibold bg-surface2">{L("ตัวอย่างราคาที่หน้าร้านจะเห็น", "Preview at POS", "门店价格预览")}{targets.length > 200 ? ` (200/${targets.length})` : ""}</p>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-xs">
                <thead className="text-[10.5px] text-muted"><tr><th className="text-left font-medium px-3 py-1.5">SKU</th><th className="text-right font-medium px-2 py-1.5">{L("ราคาหลัก", "List", "标价")}</th><th className="text-right font-medium px-2 py-1.5">{L("ราคาใหม่", "New", "新价")}</th><th className="text-right font-medium px-2 py-1.5">{L("ลด", "Off", "减")}</th>{data.perms.cost ? <th className="text-right font-medium px-3 py-1.5">GP</th> : null}</tr></thead>
                <tbody className="divide-y divide-line/60" translate="no">
                  {preview.map(({ p, v }) => { const gp = data.perms.cost && v != null && p.cost != null ? Math.round(((v / 1.07 - p.cost) / (v / 1.07)) * 1000) / 10 : null; return (
                    <tr key={p.id}><td className="px-3 py-1.5"><span className="font-mono">{p.sku}</span><span className="block text-[10.5px] text-muted truncate max-w-[200px]">{p.name_th}</span></td>
                      <td className="px-2 py-1.5 text-right tnum text-muted">{baht(Number(p.price))}</td>
                      <td className={`px-2 py-1.5 text-right tnum font-semibold ${v == null ? "text-muted" : "text-danger"}`}>{v != null ? baht(v) : L("ข้าม", "skip", "跳过")}</td>
                      <td className="px-2 py-1.5 text-right tnum">{v != null ? `${pct(Number(p.price), v)}%` : "—"}</td>
                      {data.perms.cost ? <td className={`px-3 py-1.5 text-right tnum ${gp == null ? "" : gp < 0 ? "text-danger" : gp < 10 ? "text-warn" : "text-ok"}`}>{gp != null ? `${gp}%` : "—"}</td> : null}</tr>); })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        <Field label={L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注（可选）")}><Input value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
        {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      </div>
    </Drawer>
  );
}
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return <section><p className="text-[13px] font-semibold mb-2 flex items-center gap-2"><span className="h-5 w-5 rounded-full bg-brand text-brandInk text-[11px] grid place-items-center">{n}</span>{title}</p>{children}</section>;
}
function Chip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] hover:border-brand/50 hover:text-brand">{children}</button>;
}

// ═════════════ แก้ราคาหลัก ═════════════
function ListPriceModal({ p, onClose, onSaved }: { p: P & { presetPrice?: number; presetReason?: string }; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const toast = useToast();
  const [price, setPrice] = useState(String(p.presetPrice ?? (p.price || ""))), [reason, setReason] = useState(p.presetReason ?? ""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function save() {
    setBusy(true); setErr("");
    const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_list_price", product_id: p.id, price: Number(price), reason }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    toast.push({ tone: "ok", title: L("เปลี่ยนราคาหลักแล้ว", "List price updated", "标价已更新"), body: `${p.sku}: ${baht(Number(p.price))} → ${baht(Number(price))}` });
    onSaved();
  }
  return (
    <Modal open onClose={onClose} size="sm" title={<span translate="no">{L("ราคาหลัก", "List price", "标价")} · {p.sku}</span>}
      footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} disabled={!(Number(price) > 0) || reason.trim().length < 3} onClick={() => void save()}>{L("บันทึก", "Save", "保存")}</Button></>}>
      <div className="space-y-3">
        <p className="text-xs text-muted">{L("ราคาหลักคือราคาตั้งต้นที่หน้าร้านใช้เมื่อไม่มีราคาช่วงเวลา · ราคาช่วงเวลาแบบลด % / ลดบาท จะคิดจากราคาหลักใหม่ทันที", "The list price is used when no period price applies · %/baht-off period prices recalculate from it immediately", "无时段价时门店使用标价 · 按%/金额减的时段价会立即按新标价重算")}</p>
        <Field label={L("ราคาหลัก (รวม VAT)", "List price (incl. VAT)", "标价（含税）")}><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} className="tnum text-base font-semibold" autoFocus /></Field>
        <Field label={L("เหตุผล (บังคับ · เก็บในประวัติ)", "Reason (required · kept in history)", "原因（必填 · 记录在历史中）")}><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {p.cost != null && Number(price) > 0 ? <p className="text-[11.5px] text-muted tnum">GP {Math.round(((Number(price) / 1.07 - p.cost) / (Number(price) / 1.07)) * 1000) / 10}% ({L("ต้นทุน", "cost", "成本")} {baht(p.cost)})</p> : null}
        {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
      </div>
    </Modal>
  );
}
