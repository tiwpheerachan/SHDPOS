"use client";
// =====================================================================
// แดชบอร์ดหลัก — ข้อมูลจริงทั้งหมด (POS + ยอดขายระบบเดิม Lark จาก Dataverse) ไม่มีตัวเลขจำลอง
//   แถบสถานะข้อมูล: POS สด · Lark ถึงวันไหน / ทีม Data อัปเดตล่าสุด / เราดึงล่าสุด (เตือนเมื่อข้อมูลค้าง)
//   ตัวกรองตามข้อมูลจริง: แหล่ง · ช่องทางขาย · ช่องทางออเดอร์ · ประเภทการขาย · วิธีชำระ · พนักงานขาย (+ ช่วงวันที่/แบรนด์/สาขาเดิม)
//   ทุกตัวเลขเทียบช่วงก่อนหน้ายาวเท่ากัน
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp, ShoppingBag, Wallet, Percent, Package, ReceiptText, RefreshCw, ArrowRight, ArrowUpRight, ArrowDownRight,
  ShieldCheck, Database, AlertTriangle, Store, X, Users, CalendarDays, Clock3, Sparkles,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { listProducts, stockAll, listApprovals } from "@/lib/data/repo";
import type { Order, Product, StockLevel } from "@/lib/types";
import { Card, KpiTile, Badge, EmptyState, Avatar, ProgressBar, SectionTitle, LiveDot, Segmented, type KpiAccent } from "@/components/ui";
import { HeroChart, Donut, SERIES_COLORS, type HeroPoint } from "@/components/charts";
import { ThailandMap, type ProvinceStat, type MapMetric } from "@/components/admin/thailand-map";
import { BranchGeoMap, type GeoBranch } from "@/components/admin/branch-geo-map";
import { GoogleBranchMap } from "@/components/admin/google-branch-map";
import { BranchExplorerPanel, type BranchRow } from "@/components/admin/branch-explorer-panel";
import { coordOf } from "@/lib/geo";
import { TH_TO_EN, provinceTH } from "@/lib/geo/th-provinces";
import { FilterBar, useAdminScope, useDefaultFilter } from "@/components/admin/filters";
import { summarize, applyOrderFilters, dailySeries, byBranch, byBrand, byEmployee, topProducts, paymentMix, lowStockRows } from "@/lib/analytics";
import { formatTHB, formatCompact, formatInt } from "@/lib/money";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { isCountedSale, saleAt, bkkDay, bkkHour, bkkWeekday } from "@/lib/sales-basis";
import { useSalesData } from "@/lib/hooks/use-sales-data";

type Metric = "revenue" | "orders" | "profit" | "units";
type Gran = "daily" | "weekly" | "monthly";
type Fresh = { lark: { last_sale_date: string | null; upstream_updated_at: string | null; pulled_at: string | null; last_auto_at: string | null; last_error: string | null; auto_ready: boolean }; pos: { last_order_at: string | null }; now: string };
/** ตัวกรองเพิ่มเติมจากค่าที่มีจริงในข้อมูล */
type DF = { source: "all" | "pos" | "lark"; channel: string[]; orderSource: string[]; saleType: string[]; payment: string[]; person: string[] };
const DF0: DF = { source: "all", channel: [], orderSource: [], saleType: [], payment: [], person: [] };
const NONE = "(ไม่ระบุ)";
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const ago = (iso: string | null, now = Date.now()) => {
  if (!iso) return "—";
  const m = Math.round((now - +new Date(iso)) / 60_000);
  return m < 1 ? "เมื่อสักครู่" : m < 60 ? `${m} นาทีที่แล้ว` : m < 48 * 60 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 1440)} วันที่แล้ว`;
};
const thDate = (s: string | null, time = false) => (s ? new Date(s.length === 10 ? `${s}T12:00:00+07:00` : s).toLocaleString("th-TH", time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "2-digit" }) : "—");

export default function CommandCenter() {
  const { t, locale, L } = useI18n();
  const { employee } = useSession();
  const scope = useAdminScope();
  const [filter, setFilter] = useDefaultFilter();
  const [df, setDf] = useState<DF>(DF0);
  const [nonce, setNonce] = useState(0);
  const [metric, setMetric] = useState<Metric>("revenue");
  const [gran, setGran] = useState<Gran>("daily");
  const [focusProv, setFocusProv] = useState<string | null>(null);
  const [mapMetric, setMapMetric] = useState<MapMetric>("sales");
  const [mapView, setMapView] = useState<"region" | "geo">("region");
  const showGp = can(employee, "report.gross_profit");

  // ── ข้อมูล: โหลดช่วงปัจจุบัน + ช่วงก่อนหน้า (เทียบ %) ครั้งเดียว ──
  const span = +filter.to - +filter.from;
  const loadRange = useMemo(() => ({ from: new Date(+filter.from - span), to: filter.to }), [filter.from, filter.to, span]);
  const sales = useSalesData(loadRange, { nonce });
  const [products, setProducts] = useState<Product[]>([]);
  const [stock, setStock] = useState<(StockLevel & { key: string })[]>([]);
  const [approvals, setApprovals] = useState(0);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  useEffect(() => {
    void Promise.all([listProducts(), stockAll(), listApprovals().catch(() => [])]).then(([p, s, a]) => {
      setProducts(p); setStock(s); setApprovals(Array.isArray(a) ? a.filter((x) => x.status === "pending").length : 0);
    });
  }, []);
  useEffect(() => {
    if (!isLiveMode()) return;
    const load = () => void fetch("/api/admin/data-freshness", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setFresh(j)).catch(() => {});
    load(); const id = setInterval(load, 5 * 60_000); return () => clearInterval(id);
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
  const label = (k: keyof DF, v: string) => (k === "payment" ? payLabel(v) : k === "channel" ? chanLabel(v) : k === "person" ? empName.get(v) ?? (v === NONE ? NONE : L("ไม่ทราบชื่อ", "Unknown", "未知")) : v);
  const dfCount = (df.source !== "all" ? 1 : 0) + df.channel.length + df.orderSource.length + df.saleType.length + df.payment.length + df.person.length;

  const now = summarize(current), prev = summarize(previous);
  // กำไรขั้นต้นคิดเฉพาะบิล POS (ระบบเดิม Lark ไม่ส่งต้นทุนมา)
  const gpNow = summarize(current.filter((o) => o.source !== "lark")), gpPrev = summarize(previous.filter((o) => o.source !== "lark"));
  const discountPct = now.gross + now.discount > 0 ? (now.discount / (now.gross + now.discount)) * 100 : 0;
  const prevDiscountPct = prev.gross + prev.discount > 0 ? (prev.discount / (prev.gross + prev.discount)) * 100 : 0;
  const larkShare = facets.src.pos + facets.src.lark > 0 ? (facets.src.lark / (facets.src.pos + facets.src.lark)) * 100 : 0;

  // ── กราฟแนวโน้ม (เทียบช่วงก่อน) ──
  const metricOf = (o: Order) => (metric === "revenue" ? o.grand_total : metric === "orders" ? 1 : metric === "profit" ? (o.source === "lark" ? 0 : o.gross_profit) : o.items.reduce((s, it) => s + it.qty, 0));
  const heroData: HeroPoint[] = useMemo(() => {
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
    const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    const lab = (k: string) => (k.length === 7 ? `${TH_M[+k.slice(5) - 1]} ${k.slice(2, 4)}` : `${+k.slice(8)} ${TH_M[+k.slice(5, 7) - 1]}`);
    const vals = keys.map((k) => ({ label: lab(k), value: cur.get(k) ?? 0 }));
    return vals.map((d, i, arr) => {
      const win = arr.slice(Math.max(0, i - 1), i + 2);
      return { label: d.label, value: d.value, line: win.reduce((s, x) => s + x.value, 0) / win.length, compare: pk[i] != null ? pv.get(pk[i]) ?? 0 : undefined };
    });
  }, [current, previous, metric, gran, filter.from, filter.to, fPrev]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (best?.tot) out.push({ tone: "info", text: L(`วัน${best.n}ขายดีที่สุด (${((best.tot / Math.max(1, weekday.reduce((s, x) => s + x.tot, 0))) * 100).toFixed(0)}% ของยอด)`, `${best.n} is the best day`, `${best.n} 销售最佳`) });
    if (prodRows[0]) out.push({ tone: "info", text: L(`สินค้าขายดีอันดับ 1: ${prodRows[0].name} (${formatInt(prodRows[0].qty)} ชิ้น · ฿${formatCompact(prodRows[0].gross)})`, `Top product: ${prodRows[0].name}`, `畅销第一：${prodRows[0].name}`) });
    return out.slice(0, 5);
  }, [now, prev, branchRows, weekday, prodRows, L]);

  // ── แผนที่ ──
  const branchSales = useMemo(() => new Map(branchRows.map((b) => [b.id, { sales: b.value, orders: b.orders }])), [branchRows]);
  const realBranches = useMemo(() => scope.branches.filter((b) => b.branch_type !== "warehouse"), [scope.branches]);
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

  // ── สถานะความสดของข้อมูล ──
  const todayBkk = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const larkLagDays = fresh?.lark.last_sale_date ? Math.round((+new Date(todayBkk) - +new Date(fresh.lark.last_sale_date)) / 86400_000) : null;
  const larkStale = larkLagDays != null && larkLagDays >= 2;
  const pullStale = fresh?.lark.pulled_at ? Date.now() - +new Date(fresh.lark.pulled_at) > 2 * 3600_000 : false;

  const kpis: { label: string; value: string; delta?: number | null; sub?: string; accent?: KpiAccent; icon: React.ReactNode; ink?: boolean; invert?: boolean }[] = [
    { label: L("ยอดขาย", "Sales", "销售额"), value: `฿${formatCompact(now.gross)}`, delta: pct(now.gross, prev.gross), sub: L(`ก่อน VAT ฿${formatCompact(now.gross / 1.07)}`, `ex-VAT ฿${formatCompact(now.gross / 1.07)}`, `未税 ฿${formatCompact(now.gross / 1.07)}`), icon: <TrendingUp size={15} />, ink: true },
    { label: L("จำนวนบิล", "Bills", "单数"), value: formatInt(now.orders), delta: pct(now.orders, prev.orders), sub: L(`ช่วงก่อน ${formatInt(prev.orders)}`, `prev ${formatInt(prev.orders)}`, `上期 ${formatInt(prev.orders)}`), accent: "lavender", icon: <ShoppingBag size={15} /> },
    { label: L("บิลเฉลี่ย", "Avg bill", "客单价"), value: formatTHB(now.avgBasket), delta: pct(now.avgBasket, prev.avgBasket), accent: "peach", icon: <Wallet size={15} /> },
    { label: L("ชิ้นที่ขาย", "Units", "件数"), value: formatInt(now.units), delta: pct(now.units, prev.units), sub: now.orders ? L(`${(now.units / now.orders).toFixed(2)} ชิ้น/บิล`, `${(now.units / now.orders).toFixed(2)}/bill`, `${(now.units / now.orders).toFixed(2)}/单`) : undefined, accent: "mint", icon: <Package size={15} /> },
    { label: L("ส่วนลด", "Discount", "折扣"), value: `฿${formatCompact(now.discount)}`, delta: pct(discountPct, prevDiscountPct), sub: L(`${discountPct.toFixed(1)}% ของยอดก่อนลด`, `${discountPct.toFixed(1)}% of gross`, `${discountPct.toFixed(1)}%`), accent: "coral", icon: <Percent size={15} />, invert: true },
    showGp
      ? { label: L("กำไรขั้นต้น (POS)", "Gross profit (POS)", "毛利 (POS)"), value: `฿${formatCompact(gpNow.grossProfit)}`, delta: pct(gpNow.grossProfit, gpPrev.grossProfit), sub: L(`${gpNow.gpPercent.toFixed(1)}% · Lark ไม่มีต้นทุน`, `${gpNow.gpPercent.toFixed(1)}% · Lark has no cost`, `${gpNow.gpPercent.toFixed(1)}%`), accent: "lime", icon: <Percent size={15} /> }
      : { label: L("สัดส่วนจาก Lark", "From Lark", "来自 Lark"), value: `${larkShare.toFixed(0)}%`, sub: L(`POS ฿${formatCompact(facets.src.pos)} · Lark ฿${formatCompact(facets.src.lark)}`, `POS ฿${formatCompact(facets.src.pos)} · Lark ฿${formatCompact(facets.src.lark)}`, ""), accent: "lime", icon: <Database size={15} /> },
  ];

  const Chips = ({ k, title, icon }: { k: "channel" | "orderSource" | "saleType" | "payment"; title: string; icon: React.ReactNode }) => facets[k].length > 1 || df[k].length ? (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[11px] text-muted inline-flex items-center gap-1 w-24 shrink-0">{icon}{title}</span>
      {facets[k].slice(0, 8).map((x) => {
        const on = df[k].includes(x.v);
        return (
          <button key={x.v} onClick={() => setDf({ ...df, [k]: on ? df[k].filter((y) => y !== x.v) : [...df[k], x.v] })}
            className={`h-7 px-2.5 rounded-full border text-[11.5px] inline-flex items-center gap-1.5 transition-colors ${on ? "bg-ink text-surface border-ink" : "border-line bg-surface hover:border-ink/40"}`}>
            {label(k, x.v)}<span className={`tnum text-[10.5px] ${on ? "text-surface/70" : "text-muted"}`}>฿{formatCompact(x.amt)}</span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div className="p-4 sm:p-6 space-y-4 w-full">
      {/* ===== หัวหน้า + สถานะข้อมูล ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight leading-none">{t.cmd.title}</h1>
          <p className="text-sm text-muted mt-1.5">{L("ยอดขายจริงจาก POS และระบบเดิม (Lark) รวมกัน · เทียบช่วงก่อนหน้ายาวเท่ากัน", "Real sales from POS + legacy (Lark) · compared with the previous period", "POS 与旧系统(Lark)真实销售 · 对比上期")}</p>
        </div>
        <button onClick={() => setNonce((n) => n + 1)} disabled={sales.loading} className="h-9 px-3 rounded-xl border border-line bg-surface text-xs inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-60">
          <RefreshCw size={13} className={sales.loading ? "animate-spin" : ""} />{sales.loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("โหลดข้อมูลล่าสุด", "Reload", "刷新")}
        </button>
      </div>

      {fresh ? (
        <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs ${larkStale || pullStale || fresh.lark.last_error ? "border-warn/40 bg-warn/[0.06]" : "border-line bg-surface"}`}>
          <span className="inline-flex items-center gap-2 font-medium"><LiveDot />POS <span className="text-muted font-normal">{L("บิลล่าสุด", "last bill", "最新单据")} {ago(fresh.pos.last_order_at)}</span></span>
          <span className="inline-flex items-center gap-2"><Database size={13} className="text-muted" /><b className="font-medium">Lark</b>
            <span className="text-muted">{L("มีข้อมูลถึง", "data through", "数据截至")}</span><b className={larkStale ? "text-warn" : ""}>{thDate(fresh.lark.last_sale_date)}</b>
            <span className="text-muted">· {L("ทีม Data อัปเดต", "Data team updated", "数据团队更新")} {thDate(fresh.lark.upstream_updated_at, true)}</span>
            <span className="text-muted">· {L("เราดึงล่าสุด", "pulled", "拉取")} {ago(fresh.lark.pulled_at)}</span></span>
          {!fresh.lark.auto_ready ? <span className="text-warn inline-flex items-center gap-1"><AlertTriangle size={12} />{L("ยังไม่ได้เปิดดึงอัตโนมัติบนเซิร์ฟเวอร์ (ตั้ง DATAVERSE_API_KEY)", "Auto-pull is off on the server", "服务器未开启自动拉取")}</span> : null}
          {larkStale ? <span className="text-warn inline-flex items-center gap-1 basis-full"><AlertTriangle size={12} />{L(`ยอดขาย Lark หลัง ${thDate(fresh.lark.last_sale_date)} ยังไม่มาจาก API ของทีม Data (${larkLagDays} วัน) — ตัวเลขช่วงนี้จะยังไม่รวมยอด Lark`, `Lark sales after ${thDate(fresh.lark.last_sale_date)} haven't arrived from the Data team API yet`, "Lark 数据尚未更新")}</span> : null}
          {fresh.lark.last_error ? <span className="text-danger basis-full">{L("ดึงล่าสุดผิดพลาด: ", "Last pull failed: ", "上次拉取失败：")}{fresh.lark.last_error}</span> : null}
        </div>
      ) : null}

      {/* ===== ตัวกรอง ===== */}
      <FilterBar value={filter} onChange={setFilter} branches={scope.branches} brands={scope.brands} />
      <Card className="p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-muted inline-flex items-center gap-1 w-24 shrink-0"><Database size={12} />{L("แหล่งข้อมูล", "Source", "来源")}</span>
          {([["all", L("ทั้งหมด", "All", "全部"), facets.src.pos + facets.src.lark], ["pos", "POS", facets.src.pos], ["lark", "Lark (ระบบเดิม)", facets.src.lark]] as const).map(([k, l, v]) => (
            <button key={k} onClick={() => setDf({ ...df, source: k })} className={`h-7 px-2.5 rounded-full border text-[11.5px] inline-flex items-center gap-1.5 ${df.source === k ? "bg-ink text-surface border-ink" : "border-line bg-surface hover:border-ink/40"}`}>
              {l}<span className={`tnum text-[10.5px] ${df.source === k ? "text-surface/70" : "text-muted"}`}>฿{formatCompact(v)}</span></button>
          ))}
          {dfCount ? <button onClick={() => setDf(DF0)} className="ml-auto text-[11px] text-muted hover:text-ink inline-flex items-center gap-1"><X size={12} />{L(`ล้างตัวกรองข้อมูล (${dfCount})`, `Clear (${dfCount})`, `清除 (${dfCount})`)}</button> : null}
        </div>
        <Chips k="channel" title={L("ช่องทางขาย", "Channel", "渠道")} icon={<Store size={12} />} />
        <Chips k="orderSource" title={L("ช่องทางออเดอร์", "Order source", "订单来源")} icon={<ReceiptText size={12} />} />
        <Chips k="saleType" title={L("ประเภทการขาย", "Sale type", "销售类型")} icon={<Sparkles size={12} />} />
        <Chips k="payment" title={L("วิธีชำระ", "Payment", "支付")} icon={<Wallet size={12} />} />
        {facets.person.length > 1 ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-muted inline-flex items-center gap-1 w-24 shrink-0"><Users size={12} />{L("พนักงานขาย", "Salesperson", "销售员")}</span>
            {df.person.map((p) => <button key={p} onClick={() => setDf({ ...df, person: df.person.filter((x) => x !== p) })} className="h-7 pl-1 pr-2 rounded-full bg-ink text-surface text-[11.5px] inline-flex items-center gap-1.5"><Avatar name={label("person", p)} src={empPhoto.get(p) ?? undefined} size={20} />{label("person", p)}<X size={11} /></button>)}
            <select value="" onChange={(e) => e.target.value && setDf({ ...df, person: [...df.person, e.target.value] })} className="h-7 rounded-full border border-line bg-surface px-2 text-[11.5px] max-w-[240px]">
              <option value="">{L(`+ เลือกพนักงาน (${facets.person.length} คน)`, `+ Pick (${facets.person.length})`, `+ 选择 (${facets.person.length})`)}</option>
              {facets.person.filter((x) => !df.person.includes(x.v)).map((x) => <option key={x.v} value={x.v}>{label("person", x.v)} · ฿{formatCompact(x.amt)}</option>)}
            </select>
          </div>
        ) : null}
      </Card>

      {sales.error ? <Card className="p-4 text-sm text-danger">{sales.error}</Card> : null}

      {/* ===== KPI ===== */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((k, i) => <KpiTile key={i} label={k.label} value={sales.loading && !current.length ? "…" : k.value} delta={k.invert && k.delta != null ? -k.delta : k.delta} sub={k.sub} accent={k.accent} variant={k.ink ? "ink" : "plain"} icon={k.icon} />)}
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
          <HeroChart data={heroData} valueFormat={heroFmt} accent="#9C90FC" />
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
                    <tr key={b.id} onClick={() => !b.id.startsWith("lark:") && toggleBranch(b.id)} className={`border-b border-line/50 ${b.id.startsWith("lark:") ? "" : "cursor-pointer"} ${on ? "bg-brand/[0.06]" : "hover:bg-surface2"}`}>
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
              <div key={b.id}>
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
              <div key={p.sku} className="flex items-center gap-3 rounded-xl hover:bg-surface2 px-2 py-1.5 -mx-1">
                <span className="w-7 h-7 rounded-lg bg-surface2 grid place-items-center text-[11px] font-bold tnum shrink-0">{i + 1}</span>
                <div className="min-w-0 flex-1"><p className="text-xs font-medium truncate" title={p.name}>{p.name}</p><p className="text-[10px] font-mono text-muted">{p.sku}</p></div>
                <div className="text-right"><p className="text-xs font-semibold tnum">฿{formatCompact(p.gross)}</p><p className="text-[10px] text-muted tnum">{formatInt(p.qty)} {L("ชิ้น", "pcs", "件")}</p></div>
              </div>
            ))}
            {!prodRows.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
          {unmappedProd ? <p className="text-[10.5px] text-muted mt-2">{L(`ไม่รวมยอด Lark ที่ไม่มีรหัสสินค้า ฿${formatCompact(unmappedProd.gross)} (${formatInt(unmappedProd.qty)} ชิ้น)`, `Excludes Lark lines without SKU ฿${formatCompact(unmappedProd.gross)}`, `不含无 SKU 的 Lark 行`)}</p> : null}
        </Card>
        <Card className="col-span-12 md:col-span-6 xl:col-span-4 p-5">
          <SectionTitle right={<Link href="/admin/employees" className="text-[11px] text-muted hover:text-ink">{t.cmd.viewAll}</Link>}>{L("พนักงานขายยอดสูงสุด", "Top salespeople", "销售排行")}</SectionTitle>
          <div className="mt-3 space-y-1">
            {empRows.slice(0, 8).map((e, i) => (
              <button key={e.id} onClick={() => setDf({ ...df, person: df.person.includes(e.id) ? df.person : [...df.person, e.id] })} className="w-full flex items-center gap-3 rounded-xl hover:bg-surface2 px-2 py-1.5 -mx-1 text-left">
                <span className="text-[11px] text-muted tnum w-4">{i + 1}</span>
                <Avatar name={empName.get(e.id) ?? e.label} src={empPhoto.get(e.id) ?? undefined} size={28} />
                <div className="min-w-0 flex-1"><p className="text-xs font-medium truncate">{empName.get(e.id) ?? e.label}</p><ProgressBar value={(e.value / (empRows[0]?.value || 1)) * 100} height={4} tone={i === 0 ? "coral" : "ink"} /></div>
                <div className="text-right"><p className="text-xs font-semibold tnum">฿{formatCompact(e.value)}</p><p className="text-[10px] text-muted tnum">{formatInt(e.orders)} {L("บิล", "bills", "单")}</p></div>
              </button>
            ))}
            {!empRows.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-4 p-5 space-y-5">
          <div>
            <SectionTitle><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{L("ยอดขายตามวันในสัปดาห์", "Sales by weekday", "按星期")}</span></SectionTitle>
            <div className="mt-3 flex items-end gap-2 h-28">
              {weekday.map((d) => { const mx = Math.max(1, ...weekday.map((x) => x.tot)); return (
                <div key={d.n} className="flex-1 flex flex-col items-center gap-1" title={`POS ฿${formatCompact(d.pos)} · Lark ฿${formatCompact(d.lark)}`}>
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
    </div>
  );
}
