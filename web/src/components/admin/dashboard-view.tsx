"use client";
// =====================================================================
// แดชบอร์ดหลัก — ข้อมูลจริงทั้งหมด (POS + ยอดขายระบบเดิม Lark จาก Dataverse) ไม่มีตัวเลขจำลอง
//   แถบสถานะข้อมูล: POS สด · Lark ถึงวันไหน / ทีม Data อัปเดตล่าสุด / เราดึงล่าสุด (เตือนเมื่อข้อมูลค้าง)
//   ตัวกรองตามข้อมูลจริง: แหล่ง · ช่องทางขาย · ช่องทางออเดอร์ · ประเภทการขาย · วิธีชำระ · พนักงานขาย (+ ช่วงวันที่/แบรนด์/สาขาเดิม)
//   ทุกตัวเลขเทียบช่วงก่อนหน้ายาวเท่ากัน
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  TrendingUp, ShoppingBag, Wallet, Percent, Package, ReceiptText, RefreshCw, ArrowRight, ArrowUpRight, ArrowDownRight,
  ShieldCheck, Database, AlertTriangle, Store, X, Users, CalendarDays, Clock3, Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";
import { useSession } from "@/lib/store/session";
import { listProducts, stockAll, listApprovals } from "@/lib/data/repo";
import type { Branch, Brand, Employee, Order, Product, StockLevel } from "@/lib/types";
import { Card, KpiTile, Badge, EmptyState, Avatar, ProgressBar, SectionTitle, LiveDot, Segmented, type KpiAccent } from "@/components/ui";
import { HeroChart, Donut, SERIES_COLORS, type HeroPoint } from "@/components/charts";
import { ThailandMap, type ProvinceStat, type MapMetric } from "@/components/admin/thailand-map";
import { BranchGeoMap, type GeoBranch } from "@/components/admin/branch-geo-map";
import { GoogleBranchMap } from "@/components/admin/google-branch-map";
import { BranchExplorerPanel, type BranchRow } from "@/components/admin/branch-explorer-panel";
import { coordOf } from "@/lib/geo";
import { TH_TO_EN, provinceTH } from "@/lib/geo/th-provinces";
import { FilterBar, useAdminScope, useDefaultFilter, rangeToDates, EMPTY_FILTER, type AdminFilter, type RangeKey } from "@/components/admin/filters";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { SalesDrill, type DrillCtx, type DrillFilter } from "@/components/admin/sales-drill";
import { BrandSpotlight } from "@/components/admin/brand-spotlight";
import { PageViews } from "@/components/admin/page-views";
import { summarize, applyOrderFilters, dailySeries, byBranch, byBrand, byEmployee, topProducts, paymentMix, lowStockRows } from "@/lib/analytics";
import { formatTHB, formatCompact, formatInt } from "@/lib/money";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { isCountedSale, saleAt, bkkDay, bkkHour, bkkWeekday } from "@/lib/sales-basis";
import { useSalesData } from "@/lib/hooks/use-sales-data";
import { SkuImage } from "@/components/sku-image";
import { pollWhileVisible } from "@/lib/poll";

type Metric = "revenue" | "orders" | "profit" | "units";
type Gran = "daily" | "weekly" | "monthly";
type Fresh = { lark: { last_sale_date: string | null; upstream_updated_at: string | null; pulled_at: string | null; last_auto_at: string | null; last_error: string | null; auto_ready: boolean }; pos: { last_order_at: string | null }; now: string };
/** ตัวกรองเพิ่มเติมจากค่าที่มีจริงในข้อมูล */
type DF = { source: "all" | "pos" | "lark"; channel: string[]; orderSource: string[]; saleType: string[]; payment: string[]; person: string[] };
const DF0: DF = { source: "all", channel: [], orderSource: [], saleType: [], payment: [], person: [] };
const NONE = "(ไม่ระบุ)"; // ค่าข้อมูล/คีย์กลุ่ม — แปลตอนแสดงผลเท่านั้น
const noneL = () => tr("(ไม่ระบุ)", "(Unspecified)", "(未指定)");
/** แปลค่าข้อมูลภาษาไทยที่ระบบเติมเอง (ไม่แตะค่าที่มาจากผู้ใช้) */
const valL = (v: string) => (v === NONE ? noneL() : v === "ขายปกติ" ? tr("ขายปกติ", "Normal sale", "正常销售") : v === "ขายสินค้า" ? tr("ขายสินค้า", "Product sale", "商品销售") : v);
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const ago = (iso: string | null, now = Date.now()) => {
  if (!iso) return "—";
  const m = Math.round((now - +new Date(iso)) / 60_000);
  return m < 1 ? tr("เมื่อสักครู่", "just now", "刚刚") : m < 60 ? tr(`${m} นาทีที่แล้ว`, `${m} min ago`, `${m} 分钟前`) : m < 48 * 60 ? tr(`${Math.round(m / 60)} ชม.ที่แล้ว`, `${Math.round(m / 60)} h ago`, `${Math.round(m / 60)} 小时前`) : tr(`${Math.round(m / 1440)} วันที่แล้ว`, `${Math.round(m / 1440)} d ago`, `${Math.round(m / 1440)} 天前`);
};
const thDate = (s: string | null, time = false) => (s ? new Date(s.length === 10 ? `${s}T12:00:00+07:00` : s).toLocaleString(tr("th-TH", "en-GB", "zh-CN"), time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "2-digit" }) : "—");

/** สถานะของหน้าที่บันทึกเป็น "มุมมอง" (มาตรฐาน PageViews) */
export type DashState = { filter: Record<string, unknown>; df: DF; metric: Metric; gran: Gran; mapView: "region" | "geo"; mapMetric: MapMetric };
/** หน้าแชร์สาธารณะส่งข้อมูลมาให้ (ไม่ต้องล็อกอิน) */
export type DashShared = { name: string; mode: "live" | "snapshot"; at?: string | null; state: DashState; orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; fresh: Fresh | null; onRefresh?: () => void; busy?: boolean };
/** บิลแบบย่อ (เฉพาะฟิลด์ที่แดชบอร์ดใช้) — ใช้ทำภาพนิ่งให้เล็กลง */
export const slimOrder = (o: Order) => ({
  id: o.id, order_no: o.order_no, branch_id: o.branch_id, created_at: o.created_at, sale_occurred_at: (o as Order & { sale_occurred_at?: string }).sale_occurred_at, status: o.status, channel: o.channel,
  order_source: o.order_source, source: o.source, grand_total: o.grand_total, discount_total: o.discount_total, cost_total: 0, gross_profit: 0, salesperson_id: o.salesperson_id, cashier_id: o.cashier_id,
  payments: o.payments.map((p) => ({ method: p.method, amount: p.amount })),
  items: o.items.map((i) => ({ sku: i.sku, name: i.name, qty: i.qty, line_total: i.line_total, unit_price: i.unit_price, brand_id: i.brand_id, sale_type: i.sale_type, salesperson_id: i.salesperson_id, product_id: i.product_id, returned_qty: i.returned_qty })),
});

export function DashboardView({ shared }: { shared?: DashShared }) {
  const { t, locale, L } = useI18n();
  const { employee } = useSession();
  const scope0 = useAdminScope();
  const scope = shared ? { ...scope0, branches: [] as Branch[], brands: [] as Brand[] } : scope0;
  const [filter, setFilter] = useDefaultFilter();
  const [df, setDf] = useState<DF>(DF0);
  const [nonce, setNonce] = useState(0);
  const [metric, setMetric] = useState<Metric>("revenue");
  const [gran, setGran] = useState<Gran>("daily");
  const [focusProv, setFocusProv] = useState<string | null>(null);
  const [mapMetric, setMapMetric] = useState<MapMetric>("sales");
  const [mapView, setMapView] = useState<"region" | "geo">("region");
  const showGp = !shared && can(employee, "report.gross_profit");

  // ── มุมมอง: สถานะหน้า ↔ บันทึก/แชร์ ──
  const viewState: DashState = useMemo(() => ({ filter: { ...filter, from: filter.from.toISOString(), to: filter.to.toISOString() }, df, metric, gran, mapView, mapMetric }), [filter, df, metric, gran, mapView, mapMetric]);
  const applyState = (st: DashState) => {
    const f = (st.filter ?? {}) as Record<string, unknown> & { range?: RangeKey; from?: string; to?: string };
    const range = (f.range ?? "30d") as RangeKey;
    const dates = range === "custom" && f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates(range);
    setFilter({ ...EMPTY_FILTER, ...(f as object), range, ...dates } as AdminFilter);
    setDf({ ...DF0, ...(st.df ?? {}) }); if (st.metric) setMetric(st.metric); if (st.gran) setGran(st.gran); if (st.mapView) setMapView(st.mapView); if (st.mapMetric) setMapMetric(st.mapMetric);
  };
  const sharedApplied = useRef(false);
  useEffect(() => { if (shared && !sharedApplied.current) { sharedApplied.current = true; applyState(shared.state); } }, [shared]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── ข้อมูล: โหลดช่วงปัจจุบัน + ช่วงก่อนหน้า (เทียบ %) ครั้งเดียว ──
  const span = +filter.to - +filter.from;
  const loadRange = useMemo(() => ({ from: new Date(+filter.from - span), to: filter.to }), [filter.from, filter.to, span]);
  const sales0 = useSalesData(loadRange, { nonce, enabled: !shared });
  const sharedData = useMemo(() => (shared ? { orders: shared.orders, branches: shared.branches, brands: shared.brands, employees: shared.employees, loading: !!shared.busy, error: "" } : null), [shared]);
  const sales = sharedData ?? sales0;
  const [products, setProducts] = useState<Product[]>([]);
  const [stock, setStock] = useState<(StockLevel & { key: string })[]>([]);
  const [approvals, setApprovals] = useState(0);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  useEffect(() => {
    if (shared) return;
    void Promise.all([listProducts(), stockAll(), (isLiveMode() ? fetch("/api/admin/approvals?days=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => (j ? Object.values(j.waiting as Record<string, number | null>).reduce<number>((n, x) => n + (x ?? 0), 0) : 0)) : listApprovals().then((a) => a.filter((x) => x.status === "pending").length)).catch(() => 0)]).then(([p, s, a]) => {
      setProducts(p); setStock(s); setApprovals(a);
    });
  }, []);
  useEffect(() => { if (shared) setFresh(shared.fresh); }, [shared]);
  useEffect(() => {
    if (shared || !isLiveMode()) return;
    const load = () => void fetch("/api/admin/data-freshness", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setFresh(j)).catch(() => {});
    load(); return pollWhileVisible(load, 5 * 60_000);
  }, [nonce]);

  const branches = useMemo(() => [...sales.branches, ...scope.branches.filter((b) => !sales.branches.some((x) => x.id === b.id))], [sales.branches, scope.branches]);
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, (locale === "th" ? b.name_th ?? b.name : b.name) || b.id])), [branches, locale]);
  const empName = useMemo(() => new Map(sales.employees.map((e) => [e.id, e.nickname || e.first_name || e.id])), [sales.employees]);
  const empPhoto = useMemo(() => new Map(sales.employees.map((e) => [e.id, (e as { photo_url?: string | null }).photo_url ?? null])), [sales.employees]);
  const brandNames = useMemo(() => new Map(sales.brands.map((b) => [b.id, locale === "zh" ? b.name_zh ?? b.name : b.name])), [sales.brands, locale]);

  // ── ตัวกรอง: ช่วง/แบรนด์/สาขา (FilterBar) → ตัวกรองข้อมูล (df) ──
  const valOf = {
    channel: (o: Order) => o.channel || NONE,
    orderSource: (o: Order) => o.order_source || (o.source === "lark" ? NONE : "POS"),
    saleType: (o: Order) => o.items.find((i) => i.sale_type)?.sale_type || (o.source === "lark" ? NONE : "ขายปกติ"),
    payment: (o: Order) => o.payments[0]?.method || NONE,
    person: (o: Order) => o.salesperson_id ?? o.items.find((i) => i.salesperson_id)?.salesperson_id ?? o.cashier_id ?? NONE,
  };
  const applyDf = (list: Order[], skip?: keyof DF) => list.filter((o) => {
    if (df.source !== "all" && skip !== "source" && (o.source === "lark" ? "lark" : "pos") !== df.source) return false;
    for (const k of ["channel", "orderSource", "saleType", "payment", "person"] as const) {
      if (k === skip || !df[k].length) continue;
      if (!df[k].includes(valOf[k](o))) return false;
    }
    return true;
  });
  const fCur = useMemo(() => ({ ...filter }), [filter]);
  const fPrev = useMemo(() => ({ ...filter, from: new Date(+filter.from - span), to: filter.from }), [filter, span]);
  const baseCur = useMemo(() => applyOrderFilters(sales.orders, fCur, { branches, products }), [sales.orders, fCur, branches, products]);
  const basePrev = useMemo(() => applyOrderFilters(sales.orders, fPrev, { branches, products }), [sales.orders, fPrev, branches, products]);
  const current = useMemo(() => applyDf(baseCur), [baseCur, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const previous = useMemo(() => applyDf(basePrev), [basePrev, df]); // eslint-disable-line react-hooks/exhaustive-deps

  // ตัวเลือกตัวกรอง (นับจากข้อมูลจริง หลังกรองตัวอื่นแล้ว — แบบ faceted)
  const facets = useMemo(() => {
    const out = {} as Record<"channel" | "orderSource" | "saleType" | "payment" | "person", { v: string; n: number; amt: number }[]>;
    for (const k of ["channel", "orderSource", "saleType", "payment", "person"] as const) {
      const m = new Map<string, { n: number; amt: number }>();
      for (const o of applyDf(baseCur, k)) { if (!isCountedSale(o)) continue; const v = valOf[k](o); const x = m.get(v) ?? { n: 0, amt: 0 }; x.n++; x.amt += o.grand_total; m.set(v, x); }
      out[k] = [...m].map(([v, x]) => ({ v, ...x })).sort((a, b) => b.amt - a.amt);
    }
    const src = { pos: 0, lark: 0 };
    for (const o of applyDf(baseCur, "source")) if (isCountedSale(o)) src[o.source === "lark" ? "lark" : "pos"] += o.grand_total;
    return { ...out, src };
  }, [baseCur, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const payLabel = (m: string) => ({ online_payment: L("ชำระออนไลน์", "Online payment", "在线支付"), unspecified: L("ไม่ระบุ", "Unspecified", "未指定") } as Record<string, string>)[m] ?? (t.payment as Record<string, string>)[m] ?? m;
  const chanLabel = (c: string) => ({ offline: L("หน้าร้าน", "In-store", "门店"), online: L("ออนไลน์", "Online", "线上"), event: L("อีเว้นท์", "Event", "活动"), delivery: L("เดลิเวอรี", "Delivery", "外卖"),
    online_shopee: "Shopee", online_lazada: "Lazada", online_tiktok: "TikTok Shop", online_website: L("เว็บไซต์", "Website", "官网"), online_line: "LINE" } as Record<string, string>)[c] ?? c;
  const label = (k: keyof DF, v: string) => (k === "payment" ? payLabel(v) : k === "channel" ? chanLabel(v) : k === "person" ? empName.get(v) ?? (v === NONE ? noneL() : L("ไม่ทราบชื่อ", "Unknown", "未知")) : valL(v));
  const dfCount = (df.source !== "all" ? 1 : 0) + df.channel.length + df.orderSource.length + df.saleType.length + df.payment.length + df.person.length;

  const now = summarize(current), prev = summarize(previous);
  // กำไรขั้นต้นคิดเฉพาะบิล POS (ระบบเดิม Lark ไม่ส่งต้นทุนมา)
  const gpNow = summarize(current.filter((o) => o.source !== "lark")), gpPrev = summarize(previous.filter((o) => o.source !== "lark"));
  const discountPct = now.gross + now.discount > 0 ? (now.discount / (now.gross + now.discount)) * 100 : 0;
  const prevDiscountPct = prev.gross + prev.discount > 0 ? (prev.discount / (prev.gross + prev.discount)) * 100 : 0;
  const larkShare = facets.src.pos + facets.src.lark > 0 ? (facets.src.lark / (facets.src.pos + facets.src.lark)) * 100 : 0;

  // ── กราฟแนวโน้ม (เทียบช่วงก่อน) ──
  const metricOf = (o: Order) => (metric === "revenue" ? o.grand_total : metric === "orders" ? 1 : metric === "profit" ? (o.source === "lark" ? 0 : o.gross_profit) : o.items.reduce((s, it) => s + it.qty, 0));
  const hero = useMemo(() => {
    const keyOf = (iso: string) => { const d = bkkDay(iso); if (gran === "monthly") return d.slice(0, 7); if (gran === "weekly") { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); } return d; };
    const cur = new Map<string, number>(), pv = new Map<string, number>();
    for (const o of current) if (isCountedSale(o)) { const k = keyOf(saleAt(o)); cur.set(k, (cur.get(k) ?? 0) + metricOf(o)); }
    const prevKeys: string[] = [];
    for (const o of previous) if (isCountedSale(o)) { const k = keyOf(saleAt(o)); pv.set(k, (pv.get(k) ?? 0) + metricOf(o)); }
    let keys: string[];
    if (gran === "daily") keys = dailySeries([], filter.from, filter.to).map((d) => d.date);
    else keys = [...cur.keys()].sort();
    for (const k of [...pv.keys()].sort()) prevKeys.push(k);
    const pk = gran === "daily" ? dailySeries([], fPrev.from, fPrev.to).map((d) => d.date) : prevKeys;
    const TH_M = L("ม.ค.|ก.พ.|มี.ค.|เม.ย.|พ.ค.|มิ.ย.|ก.ค.|ส.ค.|ก.ย.|ต.ค.|พ.ย.|ธ.ค.", "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec", "1月|2月|3月|4月|5月|6月|7月|8月|9月|10月|11月|12月").split("|");
    const lab = (k: string) => (k.length === 7 ? `${TH_M[+k.slice(5) - 1]} ${k.slice(2, 4)}` : `${+k.slice(8)} ${TH_M[+k.slice(5, 7) - 1]}`);
    const vals = keys.map((k) => ({ label: lab(k), value: cur.get(k) ?? 0 }));
    const points: HeroPoint[] = vals.map((d, i, arr) => {
      const win = arr.slice(Math.max(0, i - 1), i + 2);
      return { label: d.label, value: d.value, line: win.reduce((s, x) => s + x.value, 0) / win.length, compare: pk[i] != null ? pv.get(pk[i]) ?? 0 : undefined };
    });
    return { points, keys, pk, keyOf };
  }, [current, previous, metric, gran, filter.from, filter.to, fPrev, L]); // eslint-disable-line react-hooks/exhaustive-deps
  const heroData = hero.points;
  const heroFmt = (n: number) => (metric === "revenue" || metric === "profit" ? formatTHB(n, false) : formatInt(n));

  // ── สรุปรายมิติ ──
  const branchRows = useMemo(() => {
    const p = new Map(byBranch(previous, branches, locale).map((b) => [b.id, b.value]));
    return byBranch(current, branches, locale).map((b) => ({ ...b, label: branchName.get(b.id) ?? b.label, prev: p.get(b.id) ?? 0, aov: b.orders ? b.value / b.orders : 0 }));
  }, [current, previous, branches, branchName, locale]);
  const brandRows = useMemo(() => byBrand(current, branches, brandNames), [current, branches, brandNames]);
  const empRows = useMemo(() => byEmployee(current, sales.employees).filter((e) => e.id !== NONE), [current, sales.employees]);
  // ไม่นับบรรทัดที่ระบบเดิมไม่ส่งรหัสสินค้า (รวมเป็นก้อนเดียวจะขึ้นอันดับ 1 เสมอ)
  const prodAll = useMemo(() => topProducts(current, 60), [current]);
  const unmappedProd = prodAll.find((p) => p.sku === "");
  const prodRows = useMemo(() => prodAll.filter((p) => p !== unmappedProd).slice(0, 8), [prodAll, unmappedProd]);
  const payRows = useMemo(() => paymentMix(current), [current]);
  const low = useMemo(() => lowStockRows(products, stock, branches, filter.branchIds.length ? filter.branchIds : undefined), [products, stock, branches, filter.branchIds]);
  const weekday = useMemo(() => {
    const names = L("จ|อ|พ|พฤ|ศ|ส|อา", "Mon|Tue|Wed|Thu|Fri|Sat|Sun", "一|二|三|四|五|六|日").split("|");
    const pos = new Array(7).fill(0), lark = new Array(7).fill(0);
    for (const o of current) if (isCountedSale(o)) (o.source === "lark" ? lark : pos)[(bkkWeekday(saleAt(o)) + 6) % 7] += o.grand_total;
    return names.map((n, i) => ({ n, pos: pos[i], lark: lark[i], tot: pos[i] + lark[i] }));
  }, [current, L]);
  const hours = useMemo(() => { // เวลาเฉพาะบิล POS (ระบบเดิมไม่มีเวลาขาย)
    const b = new Array(24).fill(0);
    for (const o of current) if (isCountedSale(o) && o.source !== "lark") b[bkkHour(saleAt(o))] += o.grand_total;
    return Array.from({ length: 13 }, (_, i) => ({ h: i + 9, v: b[i + 9] }));
  }, [current]);
  const recent = useMemo(() => [...current].sort((a, b) => (saleAt(b) > saleAt(a) ? 1 : -1)).slice(0, 14), [current]);

  // ภาพนิ่งสำหรับลิงก์สาธารณะ: บิลแบบย่อทุกช่วงที่หน้านี้ใช้ (ปัจจุบัน+ก่อนหน้า, เดือนนี้/ก่อน, ปีก่อน) ไม่ซ้ำ
  const snapshot = () => {
    const m = new Map<string, Order>();
    for (const o of [...sales.orders, ...paceData.orders, ...yoyData.orders]) m.set(o.id, o);
    const used = new Set([...m.values()].map((o) => o.branch_id));
    return { state: viewState, fresh, orders: [...m.values()].map(slimOrder), branches: branches.filter((b) => used.has(b.id)), brands: sales.brands, employees: sales.employees.map((e) => ({ id: e.id, first_name: e.first_name, nickname: e.nickname, photo_url: (e as { photo_url?: string | null }).photo_url ?? null })) };
  };

  // ── เจาะที่มาของตัวเลข: กดตัวเลข/แท่ง/แถวไหนก็ได้ ──
  const [drill, setDrill] = useState<{ title: string; start: DrillFilter[]; orders?: Order[]; prev?: Order[] } | null>(null);
  const openDrill = (title: string, start: DrillFilter[] = [], orders?: Order[], prev?: Order[]) => setDrill({ title, start, orders, prev });
  const branchBrandMap = useMemo(() => new Map(branches.map((b) => [b.id, b.brand_id ?? null])), [branches]);
  const drillCtx: DrillCtx = useMemo(() => ({
    branchName: (id) => branchName.get(id) ?? id, brandName: (id) => brandNames.get(id) ?? (id === NONE ? noneL() : L("แบรนด์อื่น", "Other brand", "其他品牌")),
    personName: (id) => label("person", id), payLabel, chanLabel, branchBrand: (id) => branchBrandMap.get(id) ?? null,
  }), [branchName, brandNames, branchBrandMap, empName]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyDrill = (path: DrillFilter[]) => {
    let f = { ...filter }; const d2 = { ...df };
    for (const p of path) {
      if (p.dim === "brand" && p.value !== NONE) f = { ...f, brandIds: [p.value] };
      else if (p.dim === "branch" && !p.value.startsWith("lark:")) f = { ...f, branchIds: [p.value] };
      else if (p.dim === "product" && !p.value.startsWith("name:")) f = { ...f, skus: [p.value] };
      else if (p.dim === "day") { const a = new Date(`${p.value}T00:00:00+07:00`), b = new Date(`${p.value}T23:59:59.999+07:00`); f = { ...f, range: "custom", from: a, to: b }; }
      else if (p.dim === "person") d2.person = [p.value];
      else if (p.dim === "channel") d2.channel = [p.value];
      else if (p.dim === "payment") d2.payment = [p.value];
      else if (p.dim === "saleType") d2.saleType = [p.value];
      else if (p.dim === "source") d2.source = p.value as DF["source"];
    }
    setFilter(f); setDf(d2);
  };
  // แดชบอร์ดรายแบรนด์: ยอดทั้งบริษัท (ไม่กรองแบรนด์) ไว้คิดสัดส่วน/อันดับ + แท็บแบรนด์
  const companyCur = useMemo(() => applyDf(applyOrderFilters(sales.orders, { ...fCur, brandIds: [] }, { branches, products })), [sales.orders, fCur, branches, products, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const brandTabs = useMemo(() => byBrand(companyCur, branches, brandNames).filter((b) => brandNames.has(b.id)).slice(0, 10), [companyCur, branches, brandNames]);
  const oneBrand = filter.brandIds.length === 1 ? filter.brandIds[0] : null;
  const drillHero = (i: number) => {
    const k = hero.keys[i], pk = hero.pk[i]; if (!k) return;
    const inB = (key?: string) => (o: Order) => !!key && hero.keyOf(saleAt(o)) === key;
    openDrill(`${heroData[i]?.label ?? k}`, [], current.filter(inB(k)), previous.filter(inB(pk)));
  };

  // ── ข้อมูลเสริมเพื่อธุรกิจ: เดือนนี้ vs เดือนก่อน (คาดการณ์สิ้นเดือน) · ปีที่แล้วช่วงเดียวกัน ──
  const nowBkk = new Date(Date.now() + 7 * 3600_000);
  const ymNow = nowBkk.toISOString().slice(0, 7);
  const paceRange = useMemo(() => ({ from: new Date(Date.UTC(nowBkk.getUTCFullYear(), nowBkk.getUTCMonth() - 1, 1) - 7 * 3600_000), to: new Date() }), [ymNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const yoyRange = useMemo(() => { const a = new Date(filter.from), b = new Date(filter.to); a.setFullYear(a.getFullYear() - 1); b.setFullYear(b.getFullYear() - 1); return { from: a, to: b }; }, [filter.from, filter.to]);
  const paceData0 = useSalesData(paceRange, { nonce, enabled: !shared });
  const yoyData0 = useSalesData(yoyRange, { nonce, enabled: !shared });
  const paceData = sharedData ?? paceData0, yoyData = sharedData ?? yoyData0;
  const noDate = useMemo(() => ({ ...filter, range: "custom" as const, from: new Date("2000-01-01T00:00:00Z"), to: new Date("2100-01-01T00:00:00Z") }), [filter]);
  const paceOrders = useMemo(() => applyDf(applyOrderFilters(paceData.orders, noDate, { branches, products })).filter(isCountedSale), [paceData.orders, noDate, branches, products, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const yoyCur = useMemo(() => applyDf(applyOrderFilters(yoyData.orders, { ...filter, from: yoyRange.from, to: yoyRange.to }, { branches, products })), [yoyData.orders, filter, yoyRange, branches, products, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const yoy = summarize(yoyCur);
  const pace = useMemo(() => {
    const prevYm = new Date(Date.UTC(nowBkk.getUTCFullYear(), nowBkk.getUTCMonth() - 1, 15)).toISOString().slice(0, 7);
    const dim = new Date(Date.UTC(nowBkk.getUTCFullYear(), nowBkk.getUTCMonth() + 1, 0)).getUTCDate();
    // นับถึงวันที่มีข้อมูลครบ (รวม Lark และ Lark ยังไม่มาถึงวันนี้ → ใช้วันสุดท้ายที่ Lark มี เพื่อเทียบอย่างยุติธรรม)
    const larkThrough = fresh?.lark.last_sale_date;
    const useLark = df.source !== "pos" && paceOrders.some((o) => o.source === "lark");
    let through = +nowBkk.toISOString().slice(8, 10);
    if (useLark && larkThrough) { if (larkThrough.slice(0, 7) === ymNow) through = Math.min(through, +larkThrough.slice(8, 10)); else if (larkThrough < `${ymNow}-01`) through = 0; }
    let mtd = 0, lastSame = 0, lastTotal = 0;
    for (const o of paceOrders) {
      const d = bkkDay(saleAt(o)), ym = d.slice(0, 7), day = +d.slice(8, 10);
      if (ym === ymNow && day <= through) mtd += o.grand_total;
      if (ym === prevYm) { lastTotal += o.grand_total; if (day <= through) lastSame += o.grand_total; }
    }
    const projected = through ? (mtd / through) * dim : 0;
    const prevDim = new Date(Date.UTC(nowBkk.getUTCFullYear(), nowBkk.getUTCMonth(), 0)).getUTCDate();
    return { mtd, lastSame, lastTotal, projected, through, dim, prevDim };
  }, [paceOrders, fresh, df.source, ymNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const yoyBrand = useMemo(() => {
    const p = new Map(byBrand(yoyCur, branches, brandNames).map((b) => [b.id, b.value]));
    return brandRows.slice(0, 6).map((b) => ({ ...b, prev: p.get(b.id) ?? 0 }));
  }, [yoyCur, branches, brandNames, brandRows]);

  // ส่วนผสมการขาย (ระดับรายการสินค้า) + อัตราบริการติดตั้งต่อยอดขายสินค้า
  const mix = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of current) if (isCountedSale(o)) for (const it of o.items) { const k = it.sale_type || (o.source === "lark" ? NONE : "ขายสินค้า"); m.set(k, (m.get(k) ?? 0) + it.line_total); }
    const rows = [...m].map(([k, v]) => ({ k, v })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const prod = (m.get("ขายสินค้า") ?? 0) + (m.get("ขายปกติ") ?? 0), svc = [...m].filter(([k]) => /บริการ|ติดตั้ง/.test(k)).reduce((s, [, v]) => s + v, 0);
    return { rows, attach: prod ? (svc / prod) * 100 : 0, svc };
  }, [current]);

  // ประสิทธิภาพพนักงานขาย
  const staffPerf = useMemo(() => {
    const m = new Map<string, { sales: number; bills: number; units: number; disc: number; br: Map<string, number> }>();
    for (const o of current) {
      if (!isCountedSale(o)) continue;
      const id = valOf.person(o); if (id === NONE) continue;
      const x = m.get(id) ?? { sales: 0, bills: 0, units: 0, disc: 0, br: new Map() };
      x.sales += o.grand_total; x.bills++; x.disc += o.discount_total; x.units += o.items.reduce((s, i) => s + i.qty, 0);
      x.br.set(o.branch_id, (x.br.get(o.branch_id) ?? 0) + 1); m.set(id, x);
    }
    return [...m].map(([id, x]) => ({ id, ...x, aov: x.sales / x.bills, upb: x.units / x.bills, dp: x.sales + x.disc ? (x.disc / (x.sales + x.disc)) * 100 : 0,
      branch: branchName.get([...x.br].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "") ?? "" })).sort((a, b) => b.sales - a.sales);
  }, [current, branchName]); // eslint-disable-line react-hooks/exhaustive-deps

  // ส่วนลดรายสาขา (% ของยอดก่อนลด)
  const discBranch = useMemo(() => {
    const m = new Map<string, { s: number; d: number }>();
    for (const o of current) if (isCountedSale(o)) { const x = m.get(o.branch_id) ?? { s: 0, d: 0 }; x.s += o.grand_total; x.d += o.discount_total; m.set(o.branch_id, x); }
    return [...m].filter(([, x]) => x.s > 20_000).map(([id, x]) => ({ id, label: branchName.get(id) ?? id, d: x.d, p: (x.d / (x.s + x.d)) * 100 })).sort((a, b) => b.p - a.p).slice(0, 10);
  }, [current, branchName]);

  // อีเว้นท์: ยอด/บิล/จำนวนวัน/ยอดต่อวัน
  const events = useMemo(() => {
    const m = new Map<string, { s: number; n: number; days: Set<string> }>();
    for (const o of current) if (isCountedSale(o) && o.channel === "event") { const x = m.get(o.branch_id) ?? { s: 0, n: 0, days: new Set<string>() }; x.s += o.grand_total; x.n++; x.days.add(bkkDay(saleAt(o))); m.set(o.branch_id, x); }
    return [...m].map(([id, x]) => ({ id, label: branchName.get(id) ?? id, s: x.s, n: x.n, days: x.days.size, perDay: x.s / Math.max(1, x.days.size) })).sort((a, b) => b.s - a.s);
  }, [current, branchName]);

  // ความครบถ้วนของข้อมูล (สิ่งที่ทำให้ตัวเลขยังไม่ครบ)
  const quality = useMemo(() => {
    let tot = 0, noSku = 0, unmappedShop = 0, unmatchedPerson = 0, larkTot = 0;
    const shops = new Set<string>(), persons = new Set<string>();
    for (const o of current) {
      if (!isCountedSale(o)) continue;
      tot += o.grand_total;
      if (o.source === "lark") larkTot += o.grand_total;
      for (const it of o.items) if (o.source === "lark" && !it.sku) noSku += it.line_total;
      if (o.branch_id.startsWith("lark:")) { unmappedShop += o.grand_total; shops.add(o.branch_id); }
      const pid = valOf.person(o); if (pid.startsWith("larkp:")) { unmatchedPerson += o.grand_total; persons.add(pid); }
    }
    return { tot, larkTot, noSku, unmappedShop, shops: shops.size, unmatchedPerson, persons: persons.size };
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  // ข้อสังเกตจากตัวเลขจริง
  const insights = useMemo(() => {
    const out: { tone: "good" | "warn" | "info"; text: string }[] = [];
    const g = pct(now.gross, prev.gross);
    if (g != null) out.push({ tone: g >= 0 ? "good" : "warn", text: L(`ยอดขาย${g >= 0 ? "เพิ่มขึ้น" : "ลดลง"} ${Math.abs(g).toFixed(1)}% เทียบช่วงก่อน (บิล ${pct(now.orders, prev.orders)?.toFixed(1) ?? "-"}% · บิลเฉลี่ย ${pct(now.avgBasket, prev.avgBasket)?.toFixed(1) ?? "-"}%)`, `Sales ${g >= 0 ? "up" : "down"} ${Math.abs(g).toFixed(1)}% vs previous period`, `销售额${g >= 0 ? "上升" : "下降"} ${Math.abs(g).toFixed(1)}%`) });
    const movers = branchRows.filter((b) => b.prev > 50_000).map((b) => ({ ...b, d: pct(b.value, b.prev)! })).sort((a, b) => b.d - a.d);
    if (movers[0] && movers[0].d > 5) out.push({ tone: "good", text: L(`${movers[0].label} โตแรงสุด +${movers[0].d.toFixed(0)}% (฿${formatCompact(movers[0].value)})`, `${movers[0].label} grew most +${movers[0].d.toFixed(0)}%`, `${movers[0].label} 增长最快`) });
    const worst = movers[movers.length - 1];
    if (worst && worst.d < -10) out.push({ tone: "warn", text: L(`${worst.label} ลดลงมากสุด ${worst.d.toFixed(0)}% (ช่วงก่อน ฿${formatCompact(worst.prev)} → ฿${formatCompact(worst.value)})`, `${worst.label} dropped most ${worst.d.toFixed(0)}%`, `${worst.label} 降幅最大`) });
    const best = [...weekday].sort((a, b) => b.tot - a.tot)[0];
    const FULL: Record<string, string> = { จ: "จันทร์", อ: "อังคาร", พ: "พุธ", พฤ: "พฤหัสบดี", ศ: "ศุกร์", ส: "เสาร์", อา: "อาทิตย์" };
    if (best?.tot) out.push({ tone: "info", text: L(`วัน${FULL[best.n] ?? best.n}ขายดีที่สุด (${((best.tot / Math.max(1, weekday.reduce((s, x) => s + x.tot, 0))) * 100).toFixed(0)}% ของยอด)`, `${best.n} is the best day`, `${best.n} 销售最佳`) });
    if (prodRows[0]) out.push({ tone: "info", text: L(`สินค้าขายดีอันดับ 1: ${prodRows[0].name} (${formatInt(prodRows[0].qty)} ชิ้น · ฿${formatCompact(prodRows[0].gross)})`, `Top product: ${prodRows[0].name}`, `畅销第一：${prodRows[0].name}`) });
    return out.slice(0, 5);
  }, [now, prev, branchRows, weekday, prodRows, L]);

  // ── แผนที่ ──
  const branchSales = useMemo(() => new Map(branchRows.map((b) => [b.id, { sales: b.value, orders: b.orders }])), [branchRows]);
  const realBranches = useMemo(() => (shared ? branches.filter((b) => !b.id.startsWith("lark:")) : scope.branches).filter((b) => b.branch_type !== "warehouse"), [scope.branches, shared, branches]);
  const provinceData = useMemo(() => {
    const out: Record<string, ProvinceStat> = {};
    for (const b of realBranches) { const en = TH_TO_EN[b.province ?? ""]; if (!en) continue; const s = branchSales.get(b.id) ?? { sales: 0, orders: 0 }; const c = out[en] ?? { sales: 0, orders: 0, branches: 0 }; c.sales += s.sales; c.orders += s.orders; c.branches += 1; out[en] = c; }
    return out;
  }, [realBranches, branchSales]);
  const focusBranches = useMemo(() => (focusProv ? realBranches.filter((b) => TH_TO_EN[b.province ?? ""] === focusProv).map((b) => ({ id: b.id, label: branchName.get(b.id) ?? b.id, ...(branchSales.get(b.id) ?? { sales: 0, orders: 0 }) })).sort((a, b) => b.sales - a.sales) : []), [focusProv, realBranches, branchName, branchSales]);
  const geoBranches = useMemo<GeoBranch[]>(() => realBranches.flatMap((b) => { const c = coordOf(b); if (!c) return []; const s = branchSales.get(b.id) ?? { sales: 0, orders: 0 }; return [{ id: b.id, label: branchName.get(b.id) ?? b.id, lat: c.lat, lng: c.lng, value: s.sales, orders: s.orders, province: b.province ?? null }]; }), [realBranches, branchSales, branchName]);
  const explorerRows = useMemo<BranchRow[]>(() => realBranches.map((b) => { const s = branchSales.get(b.id) ?? { sales: 0, orders: 0 }; return { id: b.id, label: branchName.get(b.id) ?? b.id, brandId: b.brand_id, brandName: b.brand_id ? brandNames.get(b.brand_id) ?? null : null, province: b.province ?? null, sales: s.sales, orders: s.orders }; }), [realBranches, branchSales, branchName, brandNames]);
  const zones = useMemo(() => { const m = new Map<string, string>(); for (const r of explorerRows) if (r.brandId && r.brandName) m.set(r.brandId, r.brandName); return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)); }, [explorerRows]);
  const toggleBranch = (id: string) => setFilter({ ...filter, branchIds: filter.branchIds.includes(id) ? filter.branchIds.filter((x) => x !== id) : [...filter.branchIds, id] });
  const onGeoFocus = (id: string | null) => { if (!id) { setFocusProv(null); return; } const b = realBranches.find((x) => x.id === id); setFocusProv(b ? TH_TO_EN[b.province ?? ""] ?? null : null); };
  const gmapKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "";

  const dataFilters = <>
          <DropdownFilter single label={L("แหล่ง", "Source", "来源")} icon={<Database size={13} />} allLabel={L("POS + Lark", "POS + Lark", "POS + Lark")}
            selected={df.source === "all" ? [] : [df.source]} onChange={(v) => setDf({ ...df, source: (v[0] as DF["source"]) ?? "all" })}
            options={[{ value: "pos", label: "POS", amount: facets.src.pos }, { value: "lark", label: L("Lark (ระบบเดิม)", "Lark (legacy)", "Lark（旧系统）"), amount: facets.src.lark }]} />
          {([["channel", L("ช่องทางขาย", "Channel", "渠道"), <Store key="i" size={13} />], ["orderSource", L("ช่องทางออเดอร์", "Order source", "订单来源"), <ReceiptText key="i" size={13} />],
            ["saleType", L("ประเภทการขาย", "Sale type", "销售类型"), <Sparkles key="i" size={13} />], ["payment", L("วิธีชำระ", "Payment", "支付"), <Wallet key="i" size={13} />]] as const).map(([k, title, icon]) =>
            facets[k].length > 1 || df[k].length ? <DropdownFilter key={k} label={title} icon={icon} allLabel={L("ทั้งหมด", "All", "全部")} selected={df[k]} onChange={(v) => setDf({ ...df, [k]: v })}
              options={facets[k].map((x) => ({ value: x.v, label: label(k, x.v), amount: x.amt }))} /> : null)}
          {facets.person.length > 1 ? <DropdownFilter label={L("พนักงานขาย", "Salesperson", "销售员")} icon={<Users size={13} />} allLabel={L(`ทุกคน (${facets.person.length})`, `All (${facets.person.length})`, "全部")} width={320}
            selected={df.person} onChange={(v) => setDf({ ...df, person: v })}
            options={facets.person.map((x) => ({ value: x.v, label: label("person", x.v), amount: x.amt, avatar: <Avatar name={label("person", x.v)} src={empPhoto.get(x.v) ?? undefined} size={20} /> }))} /> : null}
          {dfCount ? <button onClick={() => setDf(DF0)} className="text-xs text-muted hover:text-ink inline-flex items-center gap-1"><X size={12} />{L("ล้าง", "Clear", "清除")}</button> : null}
</>;

  // ── สถานะความสดของข้อมูล ──
  const todayBkk = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const larkLagDays = fresh?.lark.last_sale_date ? Math.round((+new Date(todayBkk) - +new Date(fresh.lark.last_sale_date)) / 86400_000) : null;
  const larkStale = larkLagDays != null && larkLagDays >= 2;
  const pullStale = fresh?.lark.pulled_at ? Date.now() - +new Date(fresh.lark.pulled_at) > 2 * 3600_000 : false;

  // ส่วนลดแฝงในราคา (Dataverse 0119 — ค่าประมาณของยอด Lark ย้อนหลัง ไม่รวมในส่วนลดจริง)
  const impliedDisc = current.filter(isCountedSale).reduce((t, o) => t + o.items.reduce((u, i) => u + (Number(i.implied_discount) || 0), 0), 0);
  const kpis: { label: string; value: string; delta?: number | null; sub?: string; accent?: KpiAccent; icon: React.ReactNode; ink?: boolean; invert?: boolean }[] = [
    { label: L("ยอดขาย", "Sales", "销售额"), value: `฿${formatCompact(now.gross)}`, delta: pct(now.gross, prev.gross), sub: L(`ก่อน VAT ฿${formatCompact(now.gross / 1.07)}`, `ex-VAT ฿${formatCompact(now.gross / 1.07)}`, `未税 ฿${formatCompact(now.gross / 1.07)}`), icon: <TrendingUp size={15} />, ink: true },
    { label: L("จำนวนบิล", "Bills", "单数"), value: formatInt(now.orders), delta: pct(now.orders, prev.orders), sub: L(`ช่วงก่อน ${formatInt(prev.orders)}`, `prev ${formatInt(prev.orders)}`, `上期 ${formatInt(prev.orders)}`), accent: "lavender", icon: <ShoppingBag size={15} /> },
    { label: L("บิลเฉลี่ย", "Avg bill", "客单价"), value: formatTHB(now.avgBasket), delta: pct(now.avgBasket, prev.avgBasket), accent: "peach", icon: <Wallet size={15} /> },
    { label: L("ชิ้นที่ขาย", "Units", "件数"), value: formatInt(now.units), delta: pct(now.units, prev.units), sub: now.orders ? L(`${(now.units / now.orders).toFixed(2)} ชิ้น/บิล`, `${(now.units / now.orders).toFixed(2)}/bill`, `${(now.units / now.orders).toFixed(2)}/单`) : undefined, accent: "mint", icon: <Package size={15} /> },
    { label: L("ส่วนลด", "Discount", "折扣"), value: `฿${formatCompact(now.discount)}`, delta: pct(discountPct, prevDiscountPct), sub: L(`${discountPct.toFixed(1)}% ของยอดก่อนลด${impliedDisc > 0 ? ` · แฝงในราคา ~฿${formatCompact(impliedDisc)}` : ""}`, `${discountPct.toFixed(1)}% of gross${impliedDisc > 0 ? ` · implied ~฿${formatCompact(impliedDisc)}` : ""}`, `${discountPct.toFixed(1)}%${impliedDisc > 0 ? ` · 隐性 ~฿${formatCompact(impliedDisc)}` : ""}`), accent: "coral", icon: <Percent size={15} />, invert: true },
    showGp
      ? { label: L("กำไรขั้นต้น (POS)", "Gross profit (POS)", "毛利 (POS)"), value: `฿${formatCompact(gpNow.grossProfit)}`, delta: pct(gpNow.grossProfit, gpPrev.grossProfit), sub: L(`${gpNow.gpPercent.toFixed(1)}% · Lark ไม่มีต้นทุน`, `${gpNow.gpPercent.toFixed(1)}% · Lark has no cost`, `${gpNow.gpPercent.toFixed(1)}%`), accent: "lime", icon: <Percent size={15} /> }
      : { label: L("สัดส่วนจาก Lark", "From Lark", "来自 Lark"), value: `${larkShare.toFixed(0)}%`, sub: L(`POS ฿${formatCompact(facets.src.pos)} · Lark ฿${formatCompact(facets.src.lark)}`, `POS ฿${formatCompact(facets.src.pos)} · Lark ฿${formatCompact(facets.src.lark)}`, `POS ฿${formatCompact(facets.src.pos)} · Lark ฿${formatCompact(facets.src.lark)}`), accent: "lime", icon: <Database size={15} /> },
  ];


  return (
    <div className="p-4 sm:p-6 space-y-4 w-full">
      {/* ===== หัวหน้า + สถานะข้อมูล (แถวเดียว) ===== */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 mr-auto">
          <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-tight leading-none" translate="no">{shared ? shared.name : t.cmd.title}</h1>
          <p className="text-xs text-muted mt-1">{shared
            ? (shared.mode === "snapshot" ? L(`ภาพนิ่ง ณ ${thDate(shared.at ?? null, true)} — ตัวเลขไม่เปลี่ยน`, `Snapshot of ${thDate(shared.at ?? null, true)}`, "快照") : L(`ข้อมูลสด · ${thDate(filter.from.toISOString().slice(0, 10))} – ${thDate(filter.to.toISOString().slice(0, 10))}`, "Live data", "实时数据"))
            : L("ยอดขายจริง POS + Lark · เทียบช่วงก่อนหน้า", "Real sales POS + Lark · vs previous period", "POS + Lark 真实销售 · 对比上期")}</p>
        </div>
        {fresh ? (
          <div data-guide="dash-freshness" className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <span className="h-8 px-2.5 rounded-full bg-surface border border-line inline-flex items-center gap-1.5" title={L(`บิล POS ล่าสุด ${ago(fresh.pos.last_order_at)}`, "Last POS bill", "最新 POS 单据")}>
              <LiveDot />POS <span className="text-muted">{ago(fresh.pos.last_order_at)}</span></span>
            <span className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 border ${larkStale || fresh.lark.last_error ? "bg-[rgb(var(--chart-2))]/10 border-[rgb(var(--chart-2))]/30" : "bg-surface border-line"}`}
              title={[L(`ทีม Data อัปเดต ${thDate(fresh.lark.upstream_updated_at, true)}`, `Data team updated ${thDate(fresh.lark.upstream_updated_at, true)}`, `数据团队更新于 ${thDate(fresh.lark.upstream_updated_at, true)}`), L(`เราดึงล่าสุด ${ago(fresh.lark.pulled_at)}`, `Pulled ${ago(fresh.lark.pulled_at)}`, `最近拉取 ${ago(fresh.lark.pulled_at)}`),
                larkStale ? L(`ยอด Lark หลัง ${thDate(fresh.lark.last_sale_date)} ยังไม่มาจาก API ของทีม Data — ตัวเลขช่วงนี้ยังไม่รวมยอด Lark`, "Lark sales after this date haven't arrived yet", "此日期之后的 Lark 销售尚未从数据团队 API 到达 — 这段数字暂不含 Lark") : "",
                fresh.lark.last_error ? `${L("ดึงล่าสุดผิดพลาด", "Last pull failed", "上次拉取失败")}: ${fresh.lark.last_error}` : "",
                !fresh.lark.auto_ready ? L("ยังไม่ได้เปิดดึงอัตโนมัติบนเซิร์ฟเวอร์", "Auto-pull off on server", "服务器尚未开启自动拉取") : ""].filter(Boolean).join("\n")}>
              <Database size={12} className={larkStale ? "text-[rgb(var(--chart-2))]" : "text-muted"} />Lark
              <span className={larkStale ? "font-semibold text-[rgb(var(--chart-2))]" : "text-muted"}>{L("ถึง", "thru", "至")} {thDate(fresh.lark.last_sale_date)}</span>
              {larkStale ? <span className="px-1.5 rounded-full bg-[rgb(var(--chart-2))] text-white text-[10px] font-medium">{L(`ขาด ${larkLagDays} วัน`, `${larkLagDays}d behind`, `缺 ${larkLagDays} 天`)}</span> : null}
              {!fresh.lark.auto_ready || fresh.lark.last_error ? <AlertTriangle size={12} className="text-danger" /> : null}
              <span className="text-muted hidden md:inline">· {L("ดึง", "pulled", "拉取")} {ago(fresh.lark.pulled_at)}</span>
            </span>
          </div>
        ) : null}
        {shared?.mode === "snapshot" ? null : <button onClick={() => (shared?.onRefresh ? shared.onRefresh() : setNonce((n) => n + 1))} disabled={sales.loading} title={L("โหลดข้อมูลล่าสุด", "Reload", "刷新")} className="h-8 px-3 rounded-full border border-line bg-surface text-[11.5px] inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-60">
          <RefreshCw size={12} className={sales.loading ? "animate-spin" : ""} />{sales.loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("รีเฟรช", "Refresh", "刷新")}
        </button>}
      </div>

      {/* ===== ตัวกรอง (แถวเดียว: ช่วงวันที่ · ตัวกรองเดิม · ดรอปดาวน์ตามข้อมูลจริง) ===== */}
      {shared ? <div className="flex flex-wrap items-center gap-2">{dataFilters}</div>
        : <FilterBar value={filter} onChange={setFilter} branches={scope.branches} brands={scope.brands} hideDims={["salespersonIds", "paymentMethods", "channels"]} hideViews
          extra={<><PageViews<DashState> report="dashboard" state={viewState} onApply={applyState} normalize={(x) => ({ ...x, filter: x.filter?.range === "custom" ? x.filter : { ...x.filter, from: null, to: null } })} publicPath="/share/page/" snapshot={snapshot} defaultLabel={L("ค่าเริ่มต้น (30 วัน)", "Default (30 days)", "默认（30天）")} />{dataFilters}</>} />}


      {sales.error ? <Card className="p-4 text-sm text-danger">{sales.error}</Card> : null}

      {/* ===== แท็บแบรนด์: ภาพรวม / แดชบอร์ดเฉพาะแบรนด์ ===== */}
      {brandTabs.length > 1 ? (
        <div data-guide="dash-brand-tabs" className="flex items-center gap-1 overflow-x-auto pb-0.5 -mb-1">
          <button onClick={() => setFilter({ ...filter, brandIds: [] })} className={`h-9 px-3.5 rounded-xl text-[12.5px] whitespace-nowrap border ${!filter.brandIds.length ? "bg-ink text-surface border-ink font-medium" : "border-line bg-surface hover:border-ink/40"}`}>{L("ภาพรวมทุกแบรนด์", "All brands", "全部品牌")}</button>
          {brandTabs.map((b) => {
            const on = oneBrand === b.id, tot = brandTabs.reduce((s2, x) => s2 + x.value, 0);
            return <button key={b.id} onClick={() => setFilter({ ...filter, brandIds: on ? [] : [b.id] })} className={`h-9 px-3.5 rounded-xl text-[12.5px] whitespace-nowrap border inline-flex items-center gap-1.5 ${on ? "bg-ink text-surface border-ink font-medium" : "border-line bg-surface hover:border-ink/40"}`}>
              {b.label}<span className={`tnum text-[10.5px] ${on ? "text-surface/70" : "text-muted"}`}>{tot ? ((b.value / tot) * 100).toFixed(0) : 0}%</span></button>;
          })}
        </div>
      ) : null}

      {/* ===== KPI ===== */}
      <div data-guide="dash-kpis" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((k, i) => <button key={i} type="button" onClick={() => openDrill(k.label)} className="text-left rounded-[22px] hover:ring-2 hover:ring-brand/30 transition" title={L("กดเพื่อดูว่าตัวเลขมาจากไหน", "Click to see where this comes from", "点击查看来源")}>
          <KpiTile label={k.label} value={sales.loading && !current.length ? "…" : k.value} delta={k.invert && k.delta != null ? -k.delta : k.delta} sub={k.sub} accent={k.accent} variant={k.ink ? "ink" : "plain"} icon={k.icon} /></button>)}
      </div>

      {oneBrand ? <BrandSpotlight brandId={oneBrand} brandName={brandNames.get(oneBrand) ?? ""} cur={current} prev={previous} yoy={yoyCur} company={companyCur} ctx={drillCtx} onDrill={(title, start) => openDrill(title, start, companyCur)} /> : null}

      {/* ===== จังหวะเดือนนี้ + เทียบปีที่แล้ว ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 lg:col-span-5 p-5">
          <SectionTitle right={<span className="text-[11px] text-muted">{L(`ข้อมูลครบถึงวันที่ ${pace.through}`, `Complete through day ${pace.through}`, `数据至 ${pace.through} 日`)}</span>}>{L("จังหวะยอดขายเดือนนี้", "This month's pace", "本月节奏")}</SectionTitle>
          <div className="grid grid-cols-2 gap-4 mt-3">
            <div><p className="text-[11px] text-muted">{L("ยอดเดือนนี้ (MTD)", "Month to date", "本月累计")}</p><p className="text-2xl font-semibold tnum">฿{formatCompact(pace.mtd)}</p>
              {(() => { const d = pct(pace.mtd, pace.lastSame); return d == null ? null : <p className={`text-xs tnum ${d >= 0 ? "text-ok" : "text-danger"}`}>{d >= 0 ? "+" : ""}{d.toFixed(1)}% <span className="text-muted">{L(`เทียบ ${pace.through} วันแรกเดือนก่อน (฿${formatCompact(pace.lastSame)})`, `vs first ${pace.through} days last month`, "对比上月同期")}</span></p>; })()}</div>
            <div><p className="text-[11px] text-muted">{L("คาดการณ์ทั้งเดือน", "Projected month", "预计全月")}</p><p className="text-2xl font-semibold tnum">฿{formatCompact(pace.projected)}</p>
              {(() => { const d = pct(pace.projected, pace.lastTotal); return d == null ? null : <p className={`text-xs tnum ${d >= 0 ? "text-ok" : "text-danger"}`}>{d >= 0 ? "+" : ""}{d.toFixed(1)}% <span className="text-muted">{L(`เทียบเดือนก่อนทั้งเดือน ฿${formatCompact(pace.lastTotal)}`, `vs last month ฿${formatCompact(pace.lastTotal)}`, "对比上月")}</span></p>; })()}</div>
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-[11px] text-muted mb-1"><span>{L("ทำได้แล้ว เทียบยอดเดือนก่อนทั้งเดือน", "Achieved vs last month total", "已完成/上月总额")}</span><span className="tnum">{pace.lastTotal ? ((pace.mtd / pace.lastTotal) * 100).toFixed(0) : 0}% · {L(`ผ่านไป ${((pace.through / pace.dim) * 100).toFixed(0)}% ของเดือน`, `${((pace.through / pace.dim) * 100).toFixed(0)}% of month elapsed`, `本月已过 ${((pace.through / pace.dim) * 100).toFixed(0)}%`)}</span></div>
            <div className="relative h-2.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-[rgb(var(--chart-1))]" style={{ width: `${Math.min(100, pace.lastTotal ? (pace.mtd / pace.lastTotal) * 100 : 0)}%` }} />
              <div className="absolute top-0 bottom-0 w-0.5 bg-ink/60" style={{ left: `${(pace.through / pace.dim) * 100}%` }} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="rounded-xl bg-surface2/70 p-3"><p className="text-[11px] text-muted">{L("เฉลี่ยต่อวันเดือนนี้", "Avg per day", "日均")}</p><p className="text-base font-semibold tnum">฿{formatCompact(pace.through ? pace.mtd / pace.through : 0)}</p>
              <p className="text-[11px] text-muted tnum">{L("เดือนก่อน", "Last month", "上月")} ฿{formatCompact(pace.lastTotal / pace.prevDim)}</p></div>
            <div className="rounded-xl bg-surface2/70 p-3"><p className="text-[11px] text-muted">{L("ต้องทำต่อวันเพื่อแซงเดือนก่อน", "Needed per day to beat last month", "超越上月所需日均")}</p>
              <p className="text-base font-semibold tnum">{pace.mtd >= pace.lastTotal ? L("แซงแล้ว 🎉", "Already ahead", "已超越") : `฿${formatCompact((pace.lastTotal - pace.mtd) / Math.max(1, pace.dim - pace.through))}`}</p>
              <p className="text-[11px] text-muted tnum">{L(`อีก ${pace.dim - pace.through} วัน`, `${pace.dim - pace.through} days left`, `剩 ${pace.dim - pace.through} 天`)}</p></div>
          </div>
        </Card>
        <Card className="col-span-12 lg:col-span-7 p-5">
          <SectionTitle right={<span className="text-[11px] text-muted">{thDate(yoyRange.from.toISOString().slice(0, 10))} – {thDate(yoyRange.to.toISOString().slice(0, 10))}</span>}>{L("เทียบปีที่แล้วช่วงเดียวกัน", "Year over year", "同比")}</SectionTitle>
          <div className="grid grid-cols-3 gap-3 mt-3">
            {([[L("ยอดขาย", "Sales", "销售额"), now.gross, yoy.gross, true], [L("บิล", "Bills", "单数"), now.orders, yoy.orders, false], [L("บิลเฉลี่ย", "Avg bill", "客单价"), now.avgBasket, yoy.avgBasket, true]] as const).map(([l, a, b, money]) => { const d = pct(a, b); return (
              <div key={l} className="rounded-xl bg-surface2/70 p-3"><p className="text-[11px] text-muted">{l}</p><p className="text-lg font-semibold tnum">{money ? `฿${formatCompact(a)}` : formatInt(a)}</p>
                <p className="text-[11px] tnum">{d == null ? <span className="text-muted">{L("ปีก่อนไม่มีข้อมูล", "No data last year", "去年无数据")}</span> : <><span className={d >= 0 ? "text-ok" : "text-danger"}>{d >= 0 ? "+" : ""}{d.toFixed(1)}%</span> <span className="text-muted">({money ? `฿${formatCompact(b)}` : formatInt(b)})</span></>}</p></div>); })}
          </div>
          <div className="mt-3 space-y-1.5">
            {yoyBrand.map((b) => { const d = pct(b.value, b.prev); const mx = Math.max(1, ...yoyBrand.map((x) => Math.max(x.value, x.prev))); return (
              <div key={b.id} className="flex items-center gap-2 text-xs"><span className="w-20 truncate">{b.label}</span>
                <div className="flex-1 flex flex-col gap-0.5"><div className="h-1.5 rounded-full bg-[rgb(var(--chart-1))]" style={{ width: `${(b.value / mx) * 100}%` }} /><div className="h-1.5 rounded-full bg-line" style={{ width: `${(b.prev / mx) * 100}%` }} /></div>
                <span className="w-28 text-right tnum">฿{formatCompact(b.value)} {d == null ? <span className="text-muted">{L("ใหม่", "new", "新")}</span> : <span className={d >= 0 ? "text-ok" : "text-danger"}>{d >= 0 ? "+" : ""}{d.toFixed(0)}%</span>}</span></div>); })}
            {yoyBrand.length ? <p className="text-[10.5px] text-muted flex gap-3 pt-1"><span className="inline-flex items-center gap-1"><i className="w-3 h-1.5 rounded-full bg-[rgb(var(--chart-1))]" />{L("ปีนี้", "This year", "今年")}</span><span className="inline-flex items-center gap-1"><i className="w-3 h-1.5 rounded-full bg-line" />{L("ปีที่แล้ว", "Last year", "去年")}</span></p> : null}
          </div>
        </Card>
      </div>

      {/* ===== แนวโน้ม + ข้อสังเกต ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 lg:col-span-8 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <SectionTitle>{L("แนวโน้มยอดขาย", "Sales trend", "销售趋势")}</SectionTitle>
              <p className="text-2xl font-semibold tnum mt-1">{heroFmt(heroData.reduce((s, d) => s + d.value, 0))}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Segmented size="sm" value={metric} onChange={setMetric} options={[
                { value: "revenue" as Metric, label: t.admin.sales }, { value: "orders" as Metric, label: t.admin.orderCount },
                ...(showGp ? [{ value: "profit" as Metric, label: t.admin.grossProfit }] : []), { value: "units" as Metric, label: t.admin.unitsSold }]} />
              <Segmented size="sm" value={gran} onChange={setGran} options={[
                { value: "daily" as Gran, label: L("วัน", "Day", "日") }, { value: "weekly" as Gran, label: L("สัปดาห์", "Week", "周") }, { value: "monthly" as Gran, label: L("เดือน", "Month", "月") }]} />
            </div>
          </div>
          <HeroChart data={heroData} valueFormat={heroFmt} accent="#9C90FC" onSelect={drillHero} />
          <div className="flex items-center gap-4 mt-3 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-coral" />{L("ช่วงนี้", "This period", "本期")}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-surface2 border border-line" />{L("ช่วงก่อนหน้า", "Previous period", "上期")}</span>
          </div>
        </Card>
        <Card className="col-span-12 lg:col-span-4 p-5">
          <SectionTitle right={<Link href="/admin/insights" className="text-[11px] text-muted hover:text-ink inline-flex items-center gap-1">{L("วิเคราะห์ต่อด้วย AI", "Analyze with AI", "AI 分析")}<ArrowRight size={11} /></Link>}>{L("ข้อสังเกตจากตัวเลขจริง", "What the numbers say", "数据洞察")}</SectionTitle>
          <ul className="mt-3 space-y-2">
            {insights.map((s, i) => (
              <li key={i} className={`flex gap-2.5 text-[13px] leading-snug rounded-xl px-3 py-2 ${s.tone === "good" ? "bg-ok/[0.07]" : s.tone === "warn" ? "bg-warn/[0.08]" : "bg-surface2"}`}>
                {s.tone === "good" ? <ArrowUpRight size={15} className="shrink-0 mt-0.5 text-ok" /> : s.tone === "warn" ? <ArrowDownRight size={15} className="shrink-0 mt-0.5 text-warn" /> : <Sparkles size={14} className="shrink-0 mt-0.5 text-muted" />}<span>{s.text}</span>
              </li>
            ))}
            {!insights.length ? <EmptyState title={t.common.empty} /> : null}
          </ul>
        </Card>
      </div>

      {/* ===== ตารางสาขา + แบรนด์/วิธีชำระ ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 lg:col-span-8 p-5">
          <SectionTitle right={<Link href="/admin/sales" className="text-[11px] text-muted hover:text-ink inline-flex items-center gap-1">{t.cmd.viewAll}<ArrowRight size={11} /></Link>}>{L("ผลงานรายสาขา", "Branch performance", "门店表现")}</SectionTitle>
          <div className="overflow-auto max-h-[420px] mt-3 -mx-1">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface z-[1]"><tr className="text-muted border-b border-line">
                <th className="text-left font-medium py-2 px-1 w-6">#</th><th className="text-left font-medium py-2">{L("สาขา", "Branch", "门店")}</th>
                <th className="text-right font-medium py-2 px-2">{L("ยอดขาย", "Sales", "销售额")}</th><th className="font-medium py-2 px-2 w-[22%]">{L("สัดส่วน", "Share", "占比")}</th>
                <th className="text-right font-medium py-2 px-2">{L("บิล", "Bills", "单")}</th><th className="text-right font-medium py-2 px-2">{L("บิลเฉลี่ย", "Avg", "均单")}</th><th className="text-right font-medium py-2 px-2">{L("เทียบช่วงก่อน", "vs prev", "环比")}</th>
              </tr></thead>
              <tbody>
                {branchRows.slice(0, 40).map((b, i) => {
                  const d = pct(b.value, b.prev), share = now.gross ? (b.value / now.gross) * 100 : 0, on = filter.branchIds.includes(b.id);
                  return (
                    <tr key={b.id} onClick={() => openDrill(b.label, [{ dim: "branch", value: b.id, label: b.label }])} className={`border-b border-line/50 cursor-pointer ${on ? "bg-brand/[0.06]" : "hover:bg-surface2"}`}>
                      <td className="py-2 px-1 text-muted tnum">{i + 1}</td>
                      <td className="py-2 max-w-[220px]"><span className="block truncate font-medium" title={b.label}>{b.label}</span>{b.id.startsWith("lark:") ? <span className="text-[10px] text-muted">{L("ร้านจาก Lark ที่ยังไม่ผูกสาขา", "Unmapped Lark shop", "未匹配门店")}</span> : null}</td>
                      <td className="py-2 px-2 text-right tnum font-semibold">฿{formatCompact(b.value)}</td>
                      <td className="py-2 px-2"><div className="flex items-center gap-2"><div className="flex-1"><ProgressBar value={(b.value / (branchRows[0]?.value || 1)) * 100} height={6} tone={i < 3 ? "coral" : "ink"} /></div><span className="tnum text-muted w-9 text-right">{share.toFixed(1)}%</span></div></td>
                      <td className="py-2 px-2 text-right tnum">{formatInt(b.orders)}</td>
                      <td className="py-2 px-2 text-right tnum">฿{formatCompact(b.aov)}</td>
                      <td className="py-2 px-2 text-right">{d == null ? <span className="text-muted">{L("ใหม่", "new", "新")}</span> : <span className={`tnum font-medium ${d >= 0 ? "text-ok" : "text-danger"}`}>{d >= 0 ? "+" : ""}{d.toFixed(1)}%</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!branchRows.length ? <EmptyState title={sales.loading ? L("กำลังโหลด…", "Loading…", "加载中…") : t.common.empty} /> : null}
          </div>
        </Card>
        <Card className="col-span-12 lg:col-span-4 p-5">
          <SectionTitle>{L("ยอดขายตามแบรนด์", "Sales by brand", "品牌销售")}</SectionTitle>
          <div className="mt-4 space-y-3">
            {brandRows.slice(0, 8).map((b, i) => (
              <div key={b.id} role="button" onClick={() => openDrill(b.label, [{ dim: "brand", value: b.id, label: b.label }])} className="cursor-pointer rounded-lg -mx-1.5 px-1.5 py-0.5 hover:bg-surface2">
                <div className="flex items-baseline justify-between mb-1"><span className="text-xs font-medium">{b.label}</span><span className="text-xs tnum font-semibold">฿{formatCompact(b.value)} <span className="text-muted font-normal">{now.gross ? ((b.value / now.gross) * 100).toFixed(0) : 0}%</span></span></div>
                <ProgressBar value={(b.value / (brandRows[0]?.value || 1)) * 100} height={7} tone={i === 0 ? "coral" : "ink"} />
              </div>
            ))}
            {!brandRows.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          <div className="mt-5 pt-4 border-t border-line">
            <p className="text-xs font-semibold mb-2">{L("วิธีชำระเงิน", "Payment methods", "支付方式")}</p>
            <Donut data={payRows.slice(0, 6).map((p) => ({ label: payLabel(p.method), value: p.value }))} size={132} thickness={18} centerValue={formatCompact(now.gross)} centerLabel={L("ยอดรวม", "Total", "合计")} />
          </div>
        </Card>
      </div>

      {/* ===== แผนที่ + บิลล่าสุด ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 lg:col-span-8 p-0 overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-4 pb-2 gap-2">
            <SectionTitle>{L("แผนที่ยอดขาย", "Sales map", "销售地图")}</SectionTitle>
            <div className="flex items-center gap-2 shrink-0">
              <Segmented size="sm" value={mapView} onChange={setMapView} options={[{ value: "region" as const, label: L("จังหวัด", "Region", "省") }, { value: "geo" as const, label: L("พิกัดจริง", "Geo", "坐标") }]} />
              <Segmented size="sm" value={mapMetric} onChange={setMapMetric} options={[{ value: "sales" as MapMetric, label: t.admin.gmv }, { value: "orders" as MapMetric, label: t.admin.orderCount }]} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_248px]">
            <div className="h-[300px] sm:h-[420px] px-2 pb-2">
              {mapView === "region" ? <ThailandMap data={provinceData} metric={mapMetric} focus={focusProv} onFocus={setFocusProv} />
                : gmapKey ? <GoogleBranchMap branches={geoBranches} metric={mapMetric} focusId={null} onFocus={onGeoFocus} apiKey={gmapKey} />
                : <BranchGeoMap branches={geoBranches} metric={mapMetric} focusId={null} onFocus={onGeoFocus} tileUrl={null} />}
            </div>
            <div className="border-t sm:border-t-0 sm:border-l border-line p-4 flex flex-col sm:h-[420px]">
              {focusProv ? (
                <>
                  <div className="flex items-center justify-between mb-2"><p className="eyebrow truncate">{provinceTH(focusProv)}</p><button onClick={() => setFocusProv(null)} className="text-[11px] text-muted hover:text-ink">← {L("กลับ", "Back", "返回")}</button></div>
                  <ol className="space-y-1.5 flex-1 overflow-y-auto pr-1 -mr-1">
                    {focusBranches.map((b, i) => (
                      <li key={b.id}><button onClick={() => toggleBranch(b.id)} className={`w-full flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left ${filter.branchIds.includes(b.id) ? "bg-brand/8" : "hover:bg-surface2"}`}>
                        <span className="tnum text-[11px] text-muted w-4">{i + 1}</span>
                        <div className="min-w-0 flex-1"><p className="text-xs font-medium truncate">{b.label}</p><ProgressBar value={(b.sales / (focusBranches[0]?.sales || 1)) * 100} height={4} /></div>
                        <span className="text-xs font-semibold tnum">฿{formatCompact(b.sales)}</span>
                      </button></li>
                    ))}
                  </ol>
                </>
              ) : <BranchExplorerPanel rows={explorerRows} zones={zones} metric={mapMetric} selectedIds={filter.branchIds} onToggle={toggleBranch} />}
            </div>
          </div>
        </Card>
        <Card className="col-span-12 lg:col-span-4 p-0 flex flex-col max-h-[470px]">
          <div className="px-5 pt-4 pb-3 border-b border-line"><SectionTitle right={<Link href="/admin/sales?tab=bills" className="text-[11px] text-muted hover:text-ink">{t.cmd.viewAll}</Link>}>{L("บิลล่าสุด", "Latest bills", "最新单据")}</SectionTitle></div>
          <ul className="overflow-y-auto divide-y divide-line/70 flex-1">
            {recent.map((o) => {
              const pid = valOf.person(o);
              return (
                <li key={o.id} className="px-5 py-2.5 flex items-center gap-3">
                  <Avatar name={empName.get(pid) ?? "?"} src={empPhoto.get(pid) ?? undefined} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium truncate">{branchName.get(o.branch_id) ?? ""}</p>
                    <p className="text-[10px] text-muted truncate">{o.source === "lark" ? thDate(bkkDay(saleAt(o))) : thDate(saleAt(o), true)} · {payLabel(o.payments[0]?.method ?? "")} · <span className={o.source === "lark" ? "text-[rgb(var(--chart-2))]" : ""}>{o.source === "lark" ? "Lark" : "POS"}</span></p>
                  </div>
                  {o.status === "voided" || o.status === "refunded" ? <Badge tone="danger">{t.orders.voided}</Badge> : null}
                  <span className="text-sm font-semibold tnum shrink-0">฿{formatCompact(o.grand_total)}</span>
                </li>
              );
            })}
            {!recent.length ? <li className="px-5 py-10 text-center text-xs text-muted">{t.common.empty}</li> : null}
          </ul>
        </Card>
      </div>

      {/* ===== สินค้า / พนักงาน / ช่วงเวลา ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 md:col-span-6 xl:col-span-4 p-5">
          <SectionTitle right={<Link href="/admin/products" className="text-[11px] text-muted hover:text-ink">{t.cmd.viewAll}</Link>}>{t.cmd.bestSellers}</SectionTitle>
          <div className="mt-3 space-y-1">
            {prodRows.map((p, i) => (
              <div key={p.sku} role="button" onClick={() => openDrill(p.name, [{ dim: "product", value: p.sku || `name:${p.name}`, label: p.name }])} className="flex items-center gap-3 rounded-xl hover:bg-surface2 px-2 py-1.5 -mx-1 cursor-pointer">
                <span className="w-7 h-7 rounded-lg bg-surface2 grid place-items-center text-[11px] font-bold tnum shrink-0">{i + 1}</span>
                {p.sku ? <span className="w-9 h-9 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={p.sku} iconSize={14} className="w-full h-full" /></span> : null}
                <div className="min-w-0 flex-1"><p className="text-xs font-medium truncate" title={p.name}>{p.name}</p><p className="text-[10px] font-mono text-muted">{p.sku}</p></div>
                <div className="text-right"><p className="text-xs font-semibold tnum">฿{formatCompact(p.gross)}</p><p className="text-[10px] text-muted tnum">{formatInt(p.qty)} {L("ชิ้น", "pcs", "件")}</p></div>
              </div>
            ))}
            {!prodRows.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          {unmappedProd ? <p className="text-[10.5px] text-muted mt-2">{L(`ไม่รวมยอด Lark ที่ไม่มีรหัสสินค้า ฿${formatCompact(unmappedProd.gross)} (${formatInt(unmappedProd.qty)} ชิ้น)`, `Excludes Lark lines without SKU ฿${formatCompact(unmappedProd.gross)}`, `不含无 SKU 的 Lark 行`)}</p> : null}
        </Card>
        <Card className="col-span-12 md:col-span-6 xl:col-span-4 p-5">
          <SectionTitle>{L("ส่วนผสมการขาย", "Sales mix", "销售构成")}</SectionTitle>
          <div className="mt-3 space-y-2.5">
            {mix.rows.slice(0, 7).map((r, i) => (
              <div key={r.k} role="button" onClick={() => openDrill(valL(r.k), [{ dim: "saleType", value: r.k, label: valL(r.k) }])} className="cursor-pointer rounded-lg -mx-1.5 px-1.5 py-0.5 hover:bg-surface2">
                <div className="flex justify-between text-xs mb-1"><span>{valL(r.k)}</span><span className="tnum font-semibold">฿{formatCompact(r.v)} <span className="text-muted font-normal">{((r.v / Math.max(1, mix.rows.reduce((s2, x) => s2 + x.v, 0))) * 100).toFixed(0)}%</span></span></div>
                <div className="h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(r.v / (mix.rows[0]?.v || 1)) * 100}%`, background: SERIES_COLORS[i % SERIES_COLORS.length] }} /></div>
              </div>
            ))}
            {!mix.rows.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          {mix.svc ? <div className="mt-4 rounded-xl bg-brand/[0.06] px-3 py-2.5 text-xs"><b className="text-base tnum">{mix.attach.toFixed(1)}%</b> {L("ยอดบริการติดตั้งต่อยอดขายสินค้า — บอกว่าขายพ่วงบริการได้ดีแค่ไหน", "installation revenue per product revenue (attach rate)", "安装服务占商品销售比")}</div> : null}
        </Card>
        <Card className="col-span-12 xl:col-span-4 p-5 space-y-5">
          <div>
            <SectionTitle><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{L("ยอดขายตามวันในสัปดาห์", "Sales by weekday", "按星期")}</span></SectionTitle>
            <div className="mt-3 flex items-end gap-2 h-28">
              {weekday.map((d, wi) => { const mx = Math.max(1, ...weekday.map((x) => x.tot)); return (
                <div key={d.n} role="button" onClick={() => openDrill(L(`วัน${d.n}`, d.n, `星期${d.n}`), [{ dim: "weekday", value: String((wi + 1) % 7), label: L(`วัน${d.n}`, d.n, `星期${d.n}`) }])} className="flex-1 flex flex-col items-center gap-1 cursor-pointer hover:opacity-80" title={`POS ฿${formatCompact(d.pos)} · Lark ฿${formatCompact(d.lark)}`}>
                  <span className="text-[9.5px] tnum text-muted">{formatCompact(d.tot)}</span>
                  <div className="w-full flex flex-col justify-end rounded-md overflow-hidden" style={{ height: `${Math.max(3, (d.tot / mx) * 80)}px` }}>
                    <div style={{ height: `${d.tot ? (d.lark / d.tot) * 100 : 0}%`, background: SERIES_COLORS[1] }} /><div className="flex-1" style={{ background: SERIES_COLORS[0] }} />
                  </div>
                  <span className="text-[10.5px] text-muted">{d.n}</span>
                </div>); })}
            </div>
            <div className="flex gap-3 mt-2 text-[10.5px] text-muted"><span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-sm" style={{ background: SERIES_COLORS[0] }} />POS</span><span className="inline-flex items-center gap-1"><i className="w-2 h-2 rounded-sm" style={{ background: SERIES_COLORS[1] }} />Lark</span></div>
          </div>
          <div>
            <SectionTitle><span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{L("ช่วงเวลาขายดี (เฉพาะ POS)", "Peak hours (POS only)", "高峰时段（仅 POS）")}</span></SectionTitle>
            <div className="mt-3 flex items-end gap-1 h-16">
              {hours.map((h) => { const mx = Math.max(1, ...hours.map((x) => x.v)); return <div key={h.h} className="flex-1 flex flex-col items-center gap-1" title={`${h.h}:00 ฿${formatCompact(h.v)}`}><div className="w-full rounded-sm bg-[rgb(var(--chart-1))]/70" style={{ height: `${Math.max(2, (h.v / mx) * 48)}px` }} /><span className="text-[9px] text-muted">{h.h}</span></div>; })}
            </div>
            <p className="text-[10.5px] text-muted mt-1.5">{L("ระบบเดิม (Lark) ไม่มีเวลาขาย จึงไม่รวมในกราฟนี้", "Lark has no sale time, so it's excluded here", "Lark 无销售时间，未计入")}</p>
          </div>
        </Card>
      </div>

      {/* ===== ประสิทธิภาพพนักงาน + ส่วนลดรายสาขา ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 xl:col-span-8 p-5">
          <SectionTitle right={<Link href="/admin/employees" className="text-[11px] text-muted hover:text-ink">{t.cmd.viewAll}</Link>}>{L("ประสิทธิภาพพนักงานขาย", "Salesperson productivity", "销售员效率")}</SectionTitle>
          <div className="overflow-auto max-h-[420px] mt-3 -mx-1">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface z-[1]"><tr className="text-muted border-b border-line">
                <th className="text-left font-medium py-2 px-1">{L("พนักงาน", "Salesperson", "销售员")}</th><th className="text-right font-medium py-2 px-2">{L("ยอดขาย", "Sales", "销售额")}</th>
                <th className="text-right font-medium py-2 px-2">{L("บิล", "Bills", "单")}</th><th className="text-right font-medium py-2 px-2">{L("บิลเฉลี่ย", "Avg bill", "客单价")}</th>
                <th className="text-right font-medium py-2 px-2">{L("ชิ้น/บิล", "Units/bill", "件/单")}</th><th className="text-right font-medium py-2 px-2">{L("% ส่วนลด", "Disc %", "折扣%")}</th><th className="text-left font-medium py-2 px-2">{L("สาขาหลัก", "Main branch", "主要门店")}</th>
              </tr></thead>
              <tbody>
                {staffPerf.slice(0, 30).map((e, i) => (
                  <tr key={e.id} onClick={() => openDrill(label("person", e.id), [{ dim: "person", value: e.id, label: label("person", e.id) }])} className={`border-b border-line/50 cursor-pointer ${df.person.includes(e.id) ? "bg-brand/[0.06]" : "hover:bg-surface2"}`}>
                    <td className="py-1.5 px-1"><span className="inline-flex items-center gap-2"><span className="text-muted tnum w-4">{i + 1}</span><Avatar name={label("person", e.id)} src={empPhoto.get(e.id) ?? undefined} size={24} /><span className="font-medium truncate max-w-[140px]">{label("person", e.id)}</span></span></td>
                    <td className="py-1.5 px-2 text-right tnum font-semibold">฿{formatCompact(e.sales)}</td>
                    <td className="py-1.5 px-2 text-right tnum">{formatInt(e.bills)}</td>
                    <td className="py-1.5 px-2 text-right tnum">฿{formatCompact(e.aov)}</td>
                    <td className="py-1.5 px-2 text-right tnum">{e.upb.toFixed(2)}</td>
                    <td className={`py-1.5 px-2 text-right tnum ${e.dp > discountPct * 1.5 && e.dp > 5 ? "text-danger font-medium" : ""}`}>{e.dp.toFixed(1)}%</td>
                    <td className="py-1.5 px-2 text-muted truncate max-w-[160px]">{e.branch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!staffPerf.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          <p className="text-[10.5px] text-muted mt-2">{L(`% ส่วนลดสีแดง = สูงกว่าค่าเฉลี่ย (${discountPct.toFixed(1)}%) เกิน 1.5 เท่า · กดแถวเพื่อดูที่มา`, "Red discount % = over 1.5× average · click a row to filter", "红色=折扣高于平均1.5倍")}</p>
        </Card>
        <Card className="col-span-12 xl:col-span-4 p-5">
          <SectionTitle>{L("สาขาที่ให้ส่วนลดสูง", "Highest discount branches", "折扣最高门店")}</SectionTitle>
          <div className="mt-3 space-y-2">
            {discBranch.map((b) => (
              <div key={b.id} role="button" onClick={() => openDrill(b.label, [{ dim: "branch", value: b.id, label: b.label }])} className="cursor-pointer rounded-lg -mx-1.5 px-1.5 py-0.5 hover:bg-surface2">
                <div className="flex justify-between text-xs mb-1"><span className="truncate pr-2">{b.label}</span><span className="tnum shrink-0"><b className={b.p > discountPct * 1.5 ? "text-danger" : ""}>{b.p.toFixed(1)}%</b> <span className="text-muted">฿{formatCompact(b.d)}</span></span></div>
                <div className="relative h-1.5 rounded-full bg-surface2"><div className="h-full rounded-full bg-[rgb(var(--c-warn))]" style={{ width: `${Math.min(100, (b.p / (discBranch[0]?.p || 1)) * 100)}%` }} />
                  <div className="absolute -top-0.5 -bottom-0.5 w-px bg-ink/60" style={{ left: `${Math.min(100, (discountPct / (discBranch[0]?.p || 1)) * 100)}%` }} /></div>
              </div>
            ))}
            {!discBranch.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          <p className="text-[10.5px] text-muted mt-3">{L(`เส้นดำ = ค่าเฉลี่ยทั้งหมด ${discountPct.toFixed(1)}%`, `Black line = overall average ${discountPct.toFixed(1)}%`, "黑线=平均")}</p>
        </Card>
      </div>

      {/* ===== อีเว้นท์ + ความครบถ้วนของข้อมูล ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 lg:col-span-7 p-5">
          <SectionTitle>{L("ผลงานอีเว้นท์", "Event performance", "活动表现")}</SectionTitle>
          {events.length ? (
            <div className="overflow-auto max-h-[320px] mt-3">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-surface"><tr className="text-muted border-b border-line"><th className="text-left font-medium py-2">{L("อีเว้นท์", "Event", "活动")}</th><th className="text-right font-medium py-2 px-2">{L("ยอดขาย", "Sales", "销售额")}</th><th className="text-right font-medium py-2 px-2">{L("บิล", "Bills", "单")}</th><th className="text-right font-medium py-2 px-2">{L("วันที่ขาย", "Days", "天数")}</th><th className="text-right font-medium py-2 px-2">{L("ยอด/วัน", "Sales/day", "日均")}</th></tr></thead>
                <tbody>{events.map((e) => (
                  <tr key={e.id} onClick={() => openDrill(e.label, [{ dim: "branch", value: e.id, label: e.label }])} className="border-b border-line/50 cursor-pointer hover:bg-surface2"><td className="py-1.5 max-w-[260px] truncate font-medium" title={e.label}>{e.label}</td><td className="py-1.5 px-2 text-right tnum font-semibold">฿{formatCompact(e.s)}</td><td className="py-1.5 px-2 text-right tnum">{formatInt(e.n)}</td><td className="py-1.5 px-2 text-right tnum">{e.days}</td>
                    <td className="py-1.5 px-2 text-right"><span className="inline-flex items-center gap-2 justify-end"><span className="w-16 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full bg-[rgb(var(--chart-2))]" style={{ width: `${(e.perDay / Math.max(1, ...events.map((x) => x.perDay))) * 100}%` }} /></span><span className="tnum">฿{formatCompact(e.perDay)}</span></span></td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <EmptyState title={L("ไม่มีอีเว้นท์ในช่วงนี้", "No events in this period", "此期间无活动")} />}
        </Card>
        <Card className="col-span-12 lg:col-span-5 p-5">
          <SectionTitle right={<Link href="/admin/dataverse" className="text-[11px] text-muted hover:text-ink">{L("จัดการจับคู่", "Fix mapping", "管理匹配")}</Link>}>{L("ความครบถ้วนของข้อมูล", "Data completeness", "数据完整性")}</SectionTitle>
          <ul className="mt-3 space-y-2.5 text-xs">
            {([
              [L("ยอด Lark ที่ไม่มีรหัสสินค้า", "Lark sales without SKU", "无 SKU 的 Lark 销售"), quality.noSku, quality.larkTot, L("จัดอันดับสินค้า/ผูกสต๊อกไม่ได้", "Can't attribute to products", "无法归属商品")],
              [L(`ร้าน Lark ที่ยังไม่ผูกสาขา (${quality.shops})`, `Unmapped Lark shops (${quality.shops})`, "未匹配门店"), quality.unmappedShop, quality.tot, L("ไม่ขึ้นบนแผนที่/สาขา", "Missing from map/branches", "不在地图上")],
              [L(`พนักงานขาย Lark ที่ยังไม่จับคู่ (${quality.persons} คน)`, `Unmatched Lark salespeople (${quality.persons})`, "未匹配销售员"), quality.unmatchedPerson, quality.tot, L("ไม่มีรูป/ไม่ผูกกับข้อมูลพนักงาน", "No photo/HR link", "无照片")],
            ] as const).map(([l, v, base, why]) => (
              <li key={l}>
                <div className="flex justify-between mb-1"><span>{l}</span><span className="tnum"><b>฿{formatCompact(v)}</b> <span className="text-muted">{base ? ((v / base) * 100).toFixed(1) : 0}%</span></span></div>
                <div className="h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-[rgb(var(--c-warn))]" style={{ width: `${base ? Math.min(100, (v / base) * 100) : 0}%` }} /></div>
                <p className="text-[10.5px] text-muted mt-0.5">{why}</p>
              </li>
            ))}
            {larkLagDays != null ? <li className={`rounded-lg px-2.5 py-2 ${larkStale ? "bg-warn/[0.08] text-warn" : "bg-ok/[0.07] text-ok"}`}>{larkStale ? L(`Lark ขาดข้อมูล ${larkLagDays} วันล่าสุด (มีถึง ${thDate(fresh?.lark.last_sale_date ?? null)})`, `Lark missing last ${larkLagDays} days`, "Lark 缺最近数据") : L("Lark ข้อมูลเป็นปัจจุบัน", "Lark data is current", "Lark 数据最新")}</li> : null}
          </ul>
        </Card>
      </div>

      {drill ? <SalesDrill orders={drill.orders ?? current} prevOrders={drill.prev ?? previous} ctx={drillCtx} start={drill.start} title={drill.title} onClose={() => setDrill(null)} onApply={applyDrill} noLinks={!!shared} /> : null}

      {shared ? null : (<>
      {/* ===== สต๊อกต้องดูแล + อนุมัติ ===== */}
      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 md:col-span-8 p-5">
          <SectionTitle right={<Link href="/admin/inventory" className="text-[11px] text-muted hover:text-ink">{t.cmd.viewAll}</Link>}>{L("สต๊อกที่ต้องเติม", "Stock to replenish", "需补货")}</SectionTitle>
          <div className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1">
            {low.slice(0, 10).map((l, i) => (
              <div key={i} className="flex items-center gap-2 py-1.5 border-b border-line/50 text-xs">
                <span className={`w-1.5 h-6 rounded-full ${l.critical ? "bg-danger" : "bg-warn"}`} />
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{l.name}</p><p className="text-[10px] text-muted truncate">{l.branch}</p></div>
                <span className="tnum font-semibold">{formatInt(l.qty)}</span>
              </div>
            ))}
          </div>
          {!low.length ? <EmptyState icon={<ShieldCheck size={22} />} title={L("สต๊อกพอทุกรายการ", "Stock is healthy", "库存充足")} /> : null}
        </Card>
        <Card className="col-span-12 md:col-span-4 p-5 flex flex-col">
          <SectionTitle>{t.cmd.approvalCenter}</SectionTitle>
          <div className="flex-1 grid place-items-center py-4"><div className="text-center"><p className="text-[40px] font-semibold tnum leading-none">{approvals}</p><p className="text-xs text-muted mt-1">{t.cmd.pendingApprovals}</p></div></div>
          <Link href="/admin/approvals" className="btn-primary w-full"><ShieldCheck size={16} /> {t.cmd.review}</Link>
        </Card>
      </div>
      </>)}
    </div>
  );
}
