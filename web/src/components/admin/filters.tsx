"use client";
import { tr } from "@/lib/i18n/tr";

import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Filter, Check, X, Bookmark, Save, Trash2, Calendar, Search, ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { listBranches, listBrands, listEmployees, listCategories, listProducts, listTerminals } from "@/lib/data/repo";
import type { Branch, Brand, Category, Employee, Product, Terminal } from "@/lib/types";
import { visibleBranchIds } from "@/lib/permissions";
import { Button, Modal, Input } from "@/components/ui";
import { PageViews } from "@/components/admin/page-views";

export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "mtd" | "ytd" | "all" | "custom";
/** ข้อมูลแรกสุดในระบบ (ยอดขายระบบเดิม Lark เริ่ม ม.ค. 2024) — ปุ่ม "ทั้งหมด" */
export const DATA_START = new Date(2024, 0, 1);

export interface AdminFilter {
  range: RangeKey;
  from: Date;
  to: Date;
  brandIds: string[];
  branchIds: string[];
  provinces: string[];
  storeTypes: string[];
  salespersonIds: string[];
  cashierIds: string[];
  categoryIds: string[];
  skus: string[];
  paymentMethods: string[];
  channels: string[];
  orderStatuses: string[];
  customerTypes: string[];
  posIds: string[];
  flags: string[];
}

type ArrayKey =
  | "brandIds" | "branchIds" | "provinces" | "storeTypes" | "salespersonIds" | "cashierIds"
  | "categoryIds" | "skus" | "paymentMethods" | "channels" | "orderStatuses" | "customerTypes"
  | "posIds" | "flags";

export const EMPTY_FILTER: Omit<AdminFilter, "range" | "from" | "to"> = {
  brandIds: [], branchIds: [], provinces: [], storeTypes: [], salespersonIds: [], cashierIds: [],
  categoryIds: [], skus: [], paymentMethods: [], channels: [], orderStatuses: [], customerTypes: [],
  posIds: [], flags: [],
};

export function rangeToDates(range: RangeKey, prev?: { from: Date; to: Date }): { from: Date; to: Date } {
  const to = new Date();
  const from = new Date();
  switch (range) {
    case "today": from.setHours(0, 0, 0, 0); break;
    case "yesterday": {
      from.setDate(from.getDate() - 1); from.setHours(0, 0, 0, 0);
      const t = new Date(from); t.setHours(23, 59, 59, 999); return { from, to: t };
    }
    // นับเต็มวันตั้งแต่ต้นวันแรก (ไม่ตัดกลางวัน — บิลระบบเดิมไม่มีเวลา ตั้งเป็นเที่ยงวัน)
    case "7d": from.setDate(to.getDate() - 7); from.setHours(0, 0, 0, 0); break;
    case "30d": from.setDate(to.getDate() - 30); from.setHours(0, 0, 0, 0); break;
    case "mtd": from.setDate(1); from.setHours(0, 0, 0, 0); break;
    case "ytd": from.setMonth(0, 1); from.setHours(0, 0, 0, 0); break;
    case "all": return { from: new Date(DATA_START), to };
    case "custom": return prev ?? { from, to };
  }
  return { from, to };
}

/** ตัวกรองที่จำกัดตามสิทธิ์ของผู้ใช้ */
export function useAdminScope() {
  const { employee } = useSession();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const refresh = useCallback(async () => {
    const [b, br] = await Promise.all([listBranches(), listBrands()]);
    setBranches(b);
    setBrands(br);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const allowedBranches = useMemo(() => {
    if (!employee) return [];
    const ids = new Set(visibleBranchIds(employee, branches.map((b) => b.id)));
    return branches.filter((b) => ids.has(b.id) && b.branch_type !== "warehouse");
  }, [branches, employee]);

  const allowedBrands = useMemo(() => {
    if (!employee) return [];
    if (employee.data_scope === "company") return brands;
    if (employee.brand_ids.length) return brands.filter((b) => employee.brand_ids.includes(b.id));
    const ids = new Set(allowedBranches.map((b) => b.brand_id));
    return brands.filter((b) => ids.has(b.id));
  }, [brands, employee, allowedBranches]);

  return { branches: allowedBranches, brands: allowedBrands, allBranches: branches, refresh };
}

// ---------------------------------------------------------------------
type Opt = { value: string; label: string };
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function FilterBar({
  value,
  onChange,
  branches,
  brands,
  hideViews,
  hideDims,
  extra,
  viewsReport,
}: {
  value: AdminFilter;
  onChange: (f: AdminFilter) => void;
  branches: Branch[];
  brands: Brand[];
  /** หน้าที่มีเมนูมุมมองแบบบันทึกบนเซิร์ฟเวอร์ (ViewsMenu) ของตัวเองแล้ว */
  hideViews?: boolean;
  /** ซ่อนช่องในหน้าต่างตัวกรอง (หน้าที่มีดรอปดาวน์ของตัวเองสำหรับค่านั้นแล้ว) */
  hideDims?: ArrayKey[];
  /** ดรอปดาวน์ตัวกรองเพิ่มเติมของหน้า — แสดงในแถวเดียวกัน */
  extra?: React.ReactNode;
  /** มาตรฐาน PageViews: รหัสหน้า → ปุ่ม "มุมมอง" บันทึกบนเซิร์ฟเวอร์ + แชร์ (แทนมุมมองในเครื่องแบบเดิม) */
  viewsReport?: string;
}) {
  const { t, locale } = useI18n();
  const { employee } = useSession();
  const [open, setOpen] = useState(false);
  const [focusDim, setFocusDim] = useState<ArrayKey | null>(null);
  const [viewsOpen, setViewsOpen] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useCatalogProducts();
  const [terminals, setTerminals] = useState<Terminal[]>([]);

  useEffect(() => {
    void (async () => {
      const [e, c, p, tm] = await Promise.all([listEmployees(), listCategories(), listProducts(), listTerminals()]);
      setEmployees(e); setCategories(c); setProducts(p); setTerminals(tm);
    })();
  }, []);

  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const pk = (o: { name_th?: string | null; name_en?: string | null; name_zh?: string | null; name?: string }) =>
    locale === "th" ? o.name_th ?? o.name ?? "" : locale === "zh" ? o.name_zh ?? o.name ?? "" : o.name_en ?? o.name ?? "";

  // ----- option lists -----
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, locale === "th" ? b.name_th ?? b.name : b.name])), [branches, locale]);
  const empName = useMemo(() => new Map(employees.map((e) => [e.id, `${e.nickname ?? e.first_name} · ${e.employee_code}`])), [employees]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, pk(c)])), [categories, locale]);
  const prodName = useMemo(() => new Map(products.map((p) => [p.sku, `${p.sku} · ${locale === "th" ? p.name_th : p.name_en ?? p.name_th}`])), [products, locale]);
  const termName = useMemo(() => new Map(terminals.map((tm) => [tm.id, tm.name ?? tm.code])), [terminals]);

  const opt = {
    brand: brands.map((b) => ({ value: b.id, label: `${locale === "zh" ? b.name_zh ?? b.name : b.name}${(b as { origin?: string }).origin === "dataverse_auto" ? (locale === "th" ? " · อัตโนมัติ" : locale === "zh" ? " · 自动" : " · auto") : ""}` })),
    branch: branches.map((b) => ({ value: b.id, label: branchName.get(b.id) ?? b.id })),
    province: Array.from(new Set(branches.map((b) => b.province).filter(Boolean))).map((p) => ({ value: p as string, label: p as string })),
    storeType: [
      { value: "brand_shop", label: L("ร้านสาขา", "Brand Shop", "品牌店") },
      { value: "vending", label: L("ตู้ขายอัตโนมัติ", "Vending", "自动售货") },
    ],
    employee: employees.map((e) => ({ value: e.id, label: empName.get(e.id) ?? e.id })),
    category: categories.map((c) => ({ value: c.id, label: catName.get(c.id) ?? c.id })),
    product: products.map((p) => ({ value: p.sku, label: prodName.get(p.sku) ?? p.sku })),
    pos: terminals.map((tm) => ({ value: tm.id, label: termName.get(tm.id) ?? tm.id })),
    payment: [
      ["cash", t.payment.cash], ["qr_promptpay", t.payment.qr_promptpay ?? "QR"], ["credit_card", t.payment.credit_card],
      ["debit_card", t.payment.debit_card ?? "Debit"], ["bank_transfer", t.payment.bank_transfer], ["edc", "EDC"],
      ["gift_card", t.payment.gift_card ?? "Gift"], ["store_credit", t.payment.store_credit ?? "Credit"],
    ].map(([value, label]) => ({ value: value as string, label: label as string })),
    channel: [
      { value: "offline", label: L("หน้าร้าน", "Offline", "门店") },
      { value: "online_shopee", label: "Shopee" }, { value: "online_lazada", label: "Lazada" },
      { value: "online_tiktok", label: "TikTok" }, { value: "online_website", label: L("เว็บไซต์", "Website", "官网") },
      { value: "event", label: L("อีเวนต์", "Event", "活动") }, { value: "b2b", label: "B2B" },
    ],
    status: [
      { value: "completed", label: t.orders.completed }, { value: "voided", label: t.orders.voided },
      { value: "refunded", label: L("คืนเงิน", "Refunded", "已退款") },
      { value: "partially_refunded", label: L("คืนบางส่วน", "Partial refund", "部分退款") },
    ],
    customer: [
      { value: "walkin", label: L("ลูกค้าทั่วไป", "Walk-in", "散客") },
      { value: "member", label: L("สมาชิก", "Member", "会员") },
    ],
    flag: [
      { value: "discounted", label: L("มีส่วนลด/โปรฯ", "Discounted / Promo", "有折扣/促销") },
      { value: "returned", label: L("มีการคืนสินค้า", "Has return", "有退货") },
    ],
  };

  // ----- dimension config for chips & modal -----
  const DIMS: { key: ArrayKey; label: string; opts: Opt[]; search?: boolean; group: string }[] = [
    { key: "brandIds", label: t.common.brand, opts: opt.brand, group: "biz" },
    { key: "branchIds", label: t.common.branch, opts: opt.branch, search: true, group: "biz" },
    { key: "provinces", label: L("จังหวัด", "Province", "省份"), opts: opt.province, search: true, group: "biz" },
    { key: "storeTypes", label: L("ประเภทร้าน", "Store type", "门店类型"), opts: opt.storeType, group: "biz" },
    { key: "salespersonIds", label: L("พนักงานขาย", "Salesperson", "销售员"), opts: opt.employee, search: true, group: "biz" },
    { key: "cashierIds", label: L("แคชเชียร์", "Cashier", "收银员"), opts: opt.employee, search: true, group: "biz" },
    { key: "posIds", label: L("เครื่อง POS", "POS / Register", "收银机"), opts: opt.pos, search: true, group: "biz" },
    { key: "categoryIds", label: L("หมวดหมู่", "Category", "品类"), opts: opt.category, search: true, group: "prod" },
    { key: "skus", label: L("สินค้า / SKU", "Product / SKU", "商品/SKU"), opts: opt.product, search: true, group: "prod" },
    { key: "paymentMethods", label: t.admin.paymentMix, opts: opt.payment, group: "txn" },
    { key: "channels", label: L("ช่องทางขาย", "Sales channel", "销售渠道"), opts: opt.channel, group: "txn" },
    { key: "orderStatuses", label: L("สถานะบิล", "Order status", "订单状态"), opts: opt.status, group: "txn" },
    { key: "flags", label: L("โปรฯ / คืนสินค้า", "Promo / Return", "促销/退货"), opts: opt.flag, group: "txn" },
    { key: "customerTypes", label: L("ประเภทลูกค้า", "Customer type", "客户类型"), opts: opt.customer, group: "cust" },
  ];
  const dims = hideDims?.length ? DIMS.filter((d) => !hideDims.includes(d.key)) : DIMS;
  const GROUPS: { id: string; label: string }[] = [
    { id: "biz", label: L("ธุรกิจ / สาขา", "Business", "业务") },
    { id: "prod", label: L("สินค้า", "Product", "商品") },
    { id: "txn", label: L("ธุรกรรม", "Transaction", "交易") },
    { id: "cust", label: L("ลูกค้า", "Customer", "客户") },
  ];
  const labelOf = (key: ArrayKey, v: string) => DIMS.find((d) => d.key === key)?.opts.find((o) => o.value === v)?.label ?? v;

  const setRange = (range: RangeKey) => {
    if (range === "custom") { onChange({ ...value, range }); return; }
    const { from, to } = rangeToDates(range);
    onChange({ ...value, range, from, to });
  };
  const toggle = (key: ArrayKey, v: string) => {
    const list = value[key];
    onChange({ ...value, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] });
  };
  const clearAll = () => {
    const { from, to } = rangeToDates("30d");
    onChange({ range: "30d", from, to, ...EMPTY_FILTER });
  };

  const activeCount = DIMS.reduce((s, d) => s + value[d.key].length, 0);
  const activeChips = DIMS.flatMap((d) => value[d.key].map((v) => ({ key: d.key, v, label: labelOf(d.key, v) })));

  const DATE_PRESETS: { value: RangeKey; label: string }[] = [
    { value: "today", label: t.common.today },
    { value: "yesterday", label: t.common.yesterday },
    { value: "7d", label: "7D" },
    { value: "30d", label: "30D" },
    { value: "mtd", label: "MTD" },
    { value: "ytd", label: "YTD" },
    { value: "all", label: tr("ทั้งหมด", "All time", "全部") },
  ];

  // ชิปสรุปตัวกรองที่ใช้อยู่ (รวมต่อมิติ: "แบรนด์: Dreame +1")
  const activeDims = dims.filter((d) => value[d.key].length);
  const rangeLabel = value.range === "custom"
    ? `${value.from.toLocaleDateString("th-TH", { day: "numeric", month: "short" })} – ${value.to.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}`
    : ({ today: L("วันนี้", "Today", "今天"), yesterday: L("เมื่อวาน", "Yesterday", "昨天"), "7d": L("7 วันล่าสุด", "Last 7 days", "近7天"), "30d": L("30 วันล่าสุด", "Last 30 days", "近30天"), mtd: L("เดือนนี้", "This month", "本月"), ytd: L("ปีนี้", "This year", "今年"), all: L("ทั้งหมด", "All time", "全部") } as Record<string, string>)[value.range] ?? value.range;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span data-guide="report-date-range" className="inline-flex"><DateRangeButton label={rangeLabel} value={value} presets={DATE_PRESETS} L={L}
          onPreset={setRange} onCustom={(from, to) => onChange({ ...value, range: "custom", from, to })} /></span>
        <button data-guide="report-filter" onClick={() => setOpen(true)} className={`h-9 px-3 rounded-xl border text-xs inline-flex items-center gap-1.5 ${activeCount ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink/40"}`}>
          <Filter size={13} />{t.common.filter}{activeCount ? <span className="px-1.5 rounded-full bg-surface/20 text-[10px] tnum">{activeCount}</span> : null}
        </button>
        {viewsReport ? <PageViews<Record<string, unknown>> report={viewsReport} state={{ ...value, from: value.from.toISOString(), to: value.to.toISOString() }}
          normalize={(x) => (x.range === "custom" ? x : { ...x, from: null, to: null })}
          onApply={(x) => { const range = (x.range ?? "30d") as RangeKey; const d = range === "custom" && x.from && x.to ? { from: new Date(String(x.from)), to: new Date(String(x.to)) } : rangeToDates(range); onChange({ ...EMPTY_FILTER, ...(x as object), range, ...d } as AdminFilter); }} />
        : !hideViews ? <button className="h-9 px-3 rounded-xl border border-line bg-surface text-xs inline-flex items-center gap-1.5 hover:border-ink/40" onClick={() => setViewsOpen(true)}>
          <Bookmark size={13} /> {L("มุมมอง", "Views", "视图")}
        </button> : null}
        {extra ? <><span className="w-px h-5 bg-line mx-0.5 hidden sm:block" />{extra}</> : null}
      </div>

      {activeDims.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeDims.map((d) => (
            <span key={d.key} className="h-7 pl-2.5 pr-1 rounded-full bg-brand/[0.08] text-[11.5px] inline-flex items-center gap-1 max-w-[280px]">
              <button onClick={() => { setFocusDim(d.key); setOpen(true); }} className="truncate"><span className="text-muted">{d.label}:</span> {labelOf(d.key, value[d.key][0])}{value[d.key].length > 1 ? ` +${value[d.key].length - 1}` : ""}</button>
              <button onClick={() => onChange({ ...value, [d.key]: [] })} className="h-5 w-5 grid place-items-center rounded-full hover:bg-brand/15" aria-label={L("ล้าง", "Clear", "清除")}><X size={11} /></button>
            </span>
          ))}
          <button onClick={clearAll} className="text-[11px] text-muted hover:text-ink px-1">{L("ล้างทั้งหมด", "Clear all", "清除全部")}</button>
        </div>
      ) : null}

      {/* ===== แผงตัวกรอง (ขวา): ซ้าย = มิติ · ขวา = ตัวเลือกของมิตินั้น ===== */}
      {open ? (
        <FilterPanel dims={dims} groups={GROUPS} value={value} focus={focusDim} setFocus={setFocusDim} onToggle={toggle}
          onSet={(k, v) => onChange({ ...value, [k]: v })} onClear={clearAll} onClose={() => setOpen(false)} L={L} title={t.common.filter} />
      ) : null}

      {/* ===== Saved Views ===== */}
      <SavedViewsModal
        open={viewsOpen}
        onClose={() => setViewsOpen(false)}
        userId={employee?.id ?? "anon"}
        current={value}
        onLoad={(f) => { onChange(f); setViewsOpen(false); }}
        L={L}
      />
    </div>
  );
}


// ---------------------------------------------------------------------
// Saved Views — บันทึกมุมมองตัวกรองต่อผู้ใช้ (localStorage)
// ---------------------------------------------------------------------
interface SavedView { id: string; name: string; filter: AdminFilter }

function loadViews(userId: string): SavedView[] {
  try {
    const raw = localStorage.getItem(`shdpos.views.${userId}`);
    if (!raw) return [];
    const arr = JSON.parse(raw) as (Omit<SavedView, "filter"> & { filter: Omit<AdminFilter, "from" | "to"> & { from: string; to: string } })[];
    return arr.map((v) => ({ ...v, filter: { ...v.filter, from: new Date(v.filter.from), to: new Date(v.filter.to) } }));
  } catch {
    return [];
  }
}
function persistViews(userId: string, views: SavedView[]) {
  try {
    localStorage.setItem(`shdpos.views.${userId}`, JSON.stringify(views.map((v) => ({ ...v, filter: { ...v.filter, from: v.filter.from.toISOString(), to: v.filter.to.toISOString() } }))));
  } catch { /* ignore */ }
}

function SavedViewsModal({ open, onClose, userId, current, onLoad, L }: {
  open: boolean; onClose: () => void; userId: string; current: AdminFilter;
  onLoad: (f: AdminFilter) => void; L: (th: string, en: string, zh: string) => string;
}) {
  const [views, setViews] = useState<SavedView[]>([]);
  const [name, setName] = useState("");

  useEffect(() => { if (open) setViews(loadViews(userId)); }, [open, userId]);

  const save = () => {
    if (!name.trim()) return;
    const next = [...views, { id: `${Date.now()}`, name: name.trim(), filter: current }];
    setViews(next); persistViews(userId, next); setName("");
  };
  const remove = (id: string) => {
    const next = views.filter((v) => v.id !== id);
    setViews(next); persistViews(userId, next);
  };

  return (
    <Modal open={open} onClose={onClose} title={L("มุมมองที่บันทึก", "Saved Views", "已保存视图")} size="md">
      <div className="space-y-4">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("ตั้งชื่อมุมมองปัจจุบัน…", "Name current view…", "命名当前视图…")}
            onKeyDown={(e) => e.key === "Enter" && save()} />
          <Button variant="primary" disabled={!name.trim()} onClick={save}><Save size={15} /> {L("บันทึก", "Save", "保存")}</Button>
        </div>
        {views.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {views.map((v) => (
              <li key={v.id} className="flex items-center gap-2 px-3 py-2.5">
                <Bookmark size={14} className="text-muted shrink-0" />
                <button onClick={() => onLoad(v.filter)} className="flex-1 text-left text-sm font-medium hover:text-brand truncate">{v.name}</button>
                <button onClick={() => remove(v.id)} className="p-1.5 rounded-lg hover:bg-danger/10 text-muted hover:text-danger"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center text-xs text-muted py-6">{L("ยังไม่มีมุมมองที่บันทึก", "No saved views yet", "暂无已保存视图")}</p>
        )}
      </div>
    </Modal>
  );
}

export function useDefaultFilter(): [AdminFilter, (f: AdminFilter) => void] {
  const { from, to } = rangeToDates("30d");
  const [filter, setFilter] = useState<AdminFilter>({ range: "30d", from, to, ...EMPTY_FILTER });
  return [filter, setFilter];
}


// ---------------------------------------------------------------------
// ปุ่มช่วงวันที่แบบดรอปดาวน์ (แทนปุ่มเรียงยาว) — ช่วงสำเร็จรูป + กำหนดเอง
// ---------------------------------------------------------------------
function DateRangeButton({ label, value, presets, onPreset, onCustom, L }: {
  label: string; value: AdminFilter; presets: { value: RangeKey; label: string }[];
  onPreset: (r: RangeKey) => void; onCustom: (from: Date, to: Date) => void; L: (th: string, en: string, zh: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(iso(value.from)), [to, setTo] = useState(iso(value.to));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) { setFrom(iso(value.from)); setTo(iso(value.to)); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", out); return () => document.removeEventListener("mousedown", out);
  }, [open]);
  const NAMES: Record<string, string> = { today: L("วันนี้", "Today", "今天"), yesterday: L("เมื่อวาน", "Yesterday", "昨天"), "7d": L("7 วันล่าสุด", "Last 7 days", "近7天"), "30d": L("30 วันล่าสุด", "Last 30 days", "近30天"), mtd: L("เดือนนี้", "This month", "本月"), ytd: L("ปีนี้", "This year", "今年"), all: L("ทั้งหมด", "All time", "全部") };
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="h-9 pl-3 pr-2 rounded-xl border border-line bg-surface text-xs inline-flex items-center gap-1.5 hover:border-ink/40">
        <Calendar size={13} className="text-muted" /><span className="font-medium">{label}</span><ChevronDown size={13} className="text-muted" />
      </button>
      {open ? (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-[300px] bg-surface border border-line rounded-2xl shadow-pop p-2">
          <div className="grid grid-cols-2 gap-1">
            {presets.map((p) => (
              <button key={p.value} onClick={() => { onPreset(p.value); setOpen(false); }} className={`h-8 px-2.5 rounded-lg text-left text-xs ${value.range === p.value ? "bg-ink text-surface" : "hover:bg-surface2"}`}>{NAMES[p.value] ?? p.label}</button>
            ))}
          </div>
          <div className="border-t border-line mt-2 pt-2">
            <p className="text-[11px] text-muted mb-1.5 px-0.5">{L("กำหนดเอง", "Custom range", "自定义")}</p>
            <div className="flex items-center gap-1.5">
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 text-xs flex-1" />
              <span className="text-muted text-xs">–</span>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 text-xs flex-1" />
            </div>
            <button disabled={!from || !to || from > to} onClick={() => { const a = new Date(`${from}T00:00:00`), b = new Date(`${to}T23:59:59.999`); onCustom(a, b); setOpen(false); }}
              className="mt-2 w-full h-8 rounded-lg bg-ink text-surface text-xs disabled:opacity-40">{L("ใช้ช่วงนี้", "Apply", "应用")}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------
// แผงตัวกรองด้านขวา — ซ้ายเป็นรายการมิติ (บอกจำนวนที่เลือก) · ขวาเป็นตัวเลือกของมิติที่กด (ค้นหา/เลือกทั้งหมด/ล้าง)
// ---------------------------------------------------------------------
function FilterPanel({ dims, groups, value, focus, setFocus, onToggle, onSet, onClear, onClose, L, title }: {
  dims: { key: ArrayKey; label: string; opts: Opt[]; search?: boolean; group: string }[]; groups: { id: string; label: string }[];
  value: AdminFilter; focus: ArrayKey | null; setFocus: (k: ArrayKey) => void; onToggle: (k: ArrayKey, v: string) => void; onSet: (k: ArrayKey, v: string[]) => void;
  onClear: () => void; onClose: () => void; L: (th: string, en: string, zh: string) => string; title: string;
}) {
  const cur = dims.find((d) => d.key === focus) ?? dims[0];
  const [q, setQ] = useState("");
  useEffect(() => { setQ(""); }, [cur?.key]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const sel = cur ? value[cur.key] : [];
  const list = (cur?.opts ?? []).filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase()));
  const total = dims.reduce((s, d) => s + value[d.key].length, 0);
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/20" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[680px] h-full bg-surface border-l border-line shadow-pop flex flex-col">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
          <Filter size={15} /><p className="text-[15px] font-semibold">{title}</p>
          {total ? <span className="px-2 rounded-full bg-ink text-surface text-[11px] tnum">{total}</span> : null}
          <button onClick={onClose} className="ml-auto h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
        </div>
        <div className="flex-1 min-h-0 flex">
          <nav className="w-[210px] shrink-0 border-r border-line overflow-auto py-2">
            {groups.map((g) => {
              const ds = dims.filter((d) => d.group === g.id); if (!ds.length) return null;
              return (
                <div key={g.id} className="mb-2">
                  <p className="px-4 pt-1.5 pb-1 text-[10.5px] uppercase tracking-wide text-muted">{g.label}</p>
                  {ds.map((d) => (
                    <button key={d.key} onClick={() => setFocus(d.key)} className={`w-full flex items-center gap-2 px-4 py-2 text-left text-[13px] ${cur?.key === d.key ? "bg-brand/[0.08] font-medium border-r-2 border-brand" : "hover:bg-surface2"}`}>
                      <span className="flex-1 truncate">{d.label}</span>
                      {value[d.key].length ? <span className="min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-ink text-surface text-[10px] tnum">{value[d.key].length}</span> : <span className="text-[10.5px] text-muted tnum">{d.opts.length || ""}</span>}
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
          {cur ? (
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="p-3 border-b border-line space-y-2">
                <div className="flex items-center gap-2"><p className="text-sm font-semibold flex-1">{cur.label}</p>
                  {cur.opts.length > 1 ? <button onClick={() => onSet(cur.key, sel.length === cur.opts.length ? [] : cur.opts.map((o) => o.value))} className="text-[11px] text-muted hover:text-ink">{sel.length === cur.opts.length ? L("ไม่เลือกเลย", "Select none", "全不选") : L("เลือกทั้งหมด", "Select all", "全选")}</button> : null}
                  {sel.length ? <button onClick={() => onSet(cur.key, [])} className="text-[11px] text-muted hover:text-ink">{L("ล้าง", "Clear", "清除")}</button> : null}
                </div>
                {cur.opts.length > 7 ? (
                  <div className="relative"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={L(`ค้นหา${cur.label}`, `Search ${cur.label}`, "搜索")} className="w-full h-9 pl-8 pr-3 rounded-lg border border-line bg-surface text-sm" /></div>
                ) : null}
              </div>
              <ul className="flex-1 overflow-auto p-1.5">
                {list.map((o) => {
                  const on = sel.includes(o.value);
                  return (
                    <li key={o.value}><button onClick={() => onToggle(cur.key, o.value)} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] ${on ? "bg-brand/[0.07]" : "hover:bg-surface2"}`}>
                      <span className={`h-4 w-4 shrink-0 rounded grid place-items-center border ${on ? "bg-ink border-ink text-surface" : "border-line"}`}>{on ? <Check size={11} /> : null}</span>
                      <span className="truncate">{o.label}</span>
                    </button></li>
                  );
                })}
                {!list.length ? <li className="px-3 py-6 text-center text-xs text-muted">{L("ไม่พบ", "No match", "无匹配")}</li> : null}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="px-5 py-3 border-t border-line flex items-center gap-2">
          <button onClick={onClear} className="text-xs text-muted hover:text-ink">{L("ล้างทั้งหมด", "Clear all", "清除全部")}</button>
          <button onClick={onClose} className="ml-auto h-9 px-5 rounded-xl bg-ink text-surface text-sm">{L("ดูผลลัพธ์", "Show results", "查看结果")}{total ? ` (${total})` : ""}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
