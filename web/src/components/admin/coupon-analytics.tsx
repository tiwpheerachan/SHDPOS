"use client";
// =====================================================================
// วิเคราะห์การใช้โปร/คูปอง — ใช้ 2 ที่:
//   • แท็บ "วิเคราะห์การใช้งาน" ในหน้าแคมเปญ (ทุกโปร · state ผูกกับ "มุมมอง" ของหน้า)
//   • ลิ้นชักรายงานรายโปร (lockCampaign) — เปิดจากแถวแคมเปญ หรือปุ่มในหน้าแก้โปร
// ตามมาตรฐานหน้ารายงาน (docs/PAGE_STANDARD.md):
//   ตัวกรองแถวเดียว (ช่วงวันที่ + ดรอปดาวน์จากค่าจริงพร้อมยอด) · KPI เทียบช่วงก่อนหน้า + กดดูบิลที่มา
//   · แนวโน้มรายวัน · แยกตามมิติ (กดแท่ง = กรองทั้งหน้า) · ข้อสังเกตอัตโนมัติ · ตาราง · Excel · ความสดของข้อมูล
// ข้อมูลจริงจาก /api/admin/coupons (กรองตามสิทธิ์ฝั่งเซิร์ฟเวอร์)
// =====================================================================
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Ticket, Download, TrendingDown, Receipt, Tag, Store, Layers, UserRound, Clock, BarChart3, Search, X, RefreshCw,
  Lightbulb, CalendarDays, Package, Filter,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Card, KpiTile, Drawer, EmptyState, Segmented } from "@/components/ui";
import { DropdownFilter, type DdOpt } from "@/components/admin/dropdown-filter";
import { SalesAreaTrend, RankedBars } from "@/components/charts-rich";
import { Sparkline } from "@/components/charts";
import { OrderTraceButton } from "@/components/order-trace";
import { formatTHB } from "@/lib/money";
import { downloadExcel } from "@/lib/export";
import { personRefOf } from "@/lib/sheets/table-types";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type DimKey = "campaign" | "branch" | "brand" | "employee" | "hour" | "weekday";
type Metric = "discount" | "uses" | "sales";
type RangeKey = "7d" | "30d" | "90d" | "mtd" | "ytd" | "all" | "custom";

export interface UsageState {
  range: RangeKey; from?: string; to?: string;
  campaigns: string[]; branches: string[]; brands: string[]; staff: string[];
  product: string; dim: DimKey; metric: Metric; view: "list" | "product";
}
export const DEFAULT_USAGE_STATE: UsageState = { range: "90d", campaigns: [], branches: [], brands: [], staff: [], product: "", dim: "campaign", metric: "discount", view: "list" };

interface Usage {
  id: string; order_no: string; at: string; branch_id: string; branch_name: string;
  brand_id: string; brand_name: string; employee_id: string; employee_name: string;
  customer_name: string | null; code: string; campaign_id: string; campaign_name: string;
  promo_type: string; discount: number; bill_total: number; products: { sku: string; name: string; qty: number }[];
}
interface CampaignMeta {
  id: string; code: string | null; name: string; discount_type: string; discount_value: number;
  max_discount: number | null; min_spend: number; active: boolean; promo_type: string;
  starts_at: string | null; ends_at: string | null; usage_limit?: number | null; per_customer_limit?: number | null;
}

const DAY = 86400000;
const ymd = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10); // วันที่ตามเวลาไทย
function rangeOf(s: UsageState, earliest: string | null): { from: string; to: string } {
  const now = new Date(), to = ymd(now);
  const back = (n: number) => ymd(new Date(now.getTime() - n * DAY));
  switch (s.range) {
    case "7d": return { from: back(6), to };
    case "30d": return { from: back(29), to };
    case "90d": return { from: back(89), to };
    case "mtd": return { from: to.slice(0, 8) + "01", to };
    case "ytd": return { from: to.slice(0, 5) + "01-01", to };
    case "all": return { from: earliest ?? back(364), to };
    default: return { from: s.from || back(29), to: s.to || to };
  }
}
const pctChange = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? null : 0);

export function CouponAnalytics({ initialCampaign, lockCampaign, state: ext, onState }: {
  initialCampaign?: string; lockCampaign?: boolean;
  /** ควบคุมจากภายนอก (ผูกกับมุมมองของหน้า) — ไม่ใส่ = จัดการเอง */
  state?: UsageState; onState?: (s: UsageState) => void;
}) {
  const { L, locale } = useI18n();
  const [own, setOwn] = useState<UsageState>(() => ({ ...DEFAULT_USAGE_STATE, dim: lockCampaign ? "branch" : "campaign", campaigns: !lockCampaign && initialCampaign ? [initialCampaign] : [] }));
  const st = ext ?? own;
  const set = (p: Partial<UsageState>) => { const n = { ...st, ...p }; if (onState) onState(n); else setOwn(n); };
  // เปิดแท็บจากปุ่ม 📈 ของแถว (initialCampaign เปลี่ยน) → กรองแคมเปญนั้น
  useEffect(() => { if (!lockCampaign && initialCampaign && !st.campaigns.includes(initialCampaign)) set({ campaigns: [initialCampaign] }); }, [initialCampaign]); // eslint-disable-line react-hooks/exhaustive-deps

  const [campaigns, setCampaigns] = useState<CampaignMeta[]>([]);
  const [usages, setUsages] = useState<Usage[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [drill, setDrill] = useState<{ title: string; rows: Usage[]; apply?: Partial<UsageState> } | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const r = await fetch("/api/admin/coupons", { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(r.status === 403 ? L("ไม่มีสิทธิ์ดูรายงานนี้", "You don't have access to this report", "无权查看此报表") : j.error || `HTTP ${r.status}`);
      setCampaigns(Array.isArray(j.campaigns) ? j.campaigns : []);
      setUsages(Array.isArray(j.usages) ? j.usages : []);
      setTruncated(!!j.truncated); setLoadedAt(new Date());
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [L]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const campById = useMemo(() => new Map(campaigns.map((c) => [c.id, c])), [campaigns]);
  const lockedMeta = lockCampaign && initialCampaign ? campById.get(initialCampaign) : undefined;
  const base = useMemo(() => (lockCampaign && initialCampaign ? usages.filter((u) => u.campaign_id === initialCampaign) : usages), [usages, lockCampaign, initialCampaign]);
  const earliest = useMemo(() => base.reduce<string | null>((m, u) => (!m || u.at < m ? u.at.slice(0, 10) : m), null), [base]);
  const { from, to } = rangeOf(st, earliest);
  const span = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1);
  const prevFrom = ymd(new Date(Date.parse(from) - span * DAY)), prevTo = ymd(new Date(Date.parse(from) - DAY));
  const dOf = (u: Usage) => ymd(new Date(u.at));

  // ตัวกรองที่ไม่ใช่วันที่ (ใช้ทั้งช่วงนี้และช่วงก่อนหน้า)
  const match = useCallback((u: Usage, skip?: keyof UsageState) => {
    if (skip !== "campaigns" && st.campaigns.length && !st.campaigns.includes(u.campaign_id)) return false;
    if (skip !== "branches" && st.branches.length && !st.branches.includes(u.branch_id)) return false;
    if (skip !== "brands" && st.brands.length && !st.brands.includes(u.brand_id)) return false;
    if (skip !== "staff" && st.staff.length && !st.staff.includes(u.employee_id)) return false;
    if (st.product) { const kw = st.product.toLowerCase(); if (!u.products.some((p) => `${p.name} ${p.sku}`.toLowerCase().includes(kw))) return false; }
    return true;
  }, [st.campaigns, st.branches, st.brands, st.staff, st.product]);
  const inRange = (u: Usage) => { const d = dOf(u); return d >= from && d <= to; };
  const cur = useMemo(() => base.filter((u) => inRange(u) && match(u)), [base, from, to, match]); // eslint-disable-line react-hooks/exhaustive-deps
  const prev = useMemo(() => base.filter((u) => { const d = dOf(u); return d >= prevFrom && d <= prevTo && match(u); }), [base, prevFrom, prevTo, match]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── KPI ──
  const sum = (rows: Usage[]) => { const uses = rows.length, discount = rows.reduce((s, u) => s + u.discount, 0), sales = rows.reduce((s, u) => s + u.bill_total, 0); return { uses, discount, sales, avg: uses ? discount / uses : 0, rate: sales + discount > 0 ? (discount / (sales + discount)) * 100 : 0 }; };
  const k = useMemo(() => sum(cur), [cur]);
  const kp = useMemo(() => sum(prev), [prev]);
  const days = useMemo(() => { const out: string[] = []; for (let t = Date.parse(from); t <= Date.parse(to) && out.length < 400; t += DAY) out.push(ymd(new Date(t))); return out; }, [from, to]);
  const daily = useMemo(() => {
    const m = new Map<string, { uses: number; discount: number; sales: number }>(days.map((d) => [d, { uses: 0, discount: 0, sales: 0 }]));
    for (const u of cur) { const x = m.get(dOf(u)); if (x) { x.uses++; x.discount += u.discount; x.sales += u.bill_total; } }
    return days.map((d) => ({ d, ...m.get(d)! }));
  }, [cur, days]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── ตัวเลือกดรอปดาวน์ (สร้างจากข้อมูลจริงในช่วงวันที่ · บอกจำนวนครั้ง/ส่วนลด) ──
  const optsOf = (key: "campaigns" | "branches" | "brands" | "staff", pick: (u: Usage) => [string, string]): DdOpt[] => {
    const m = new Map<string, DdOpt & { amount: number; count: number }>();
    for (const u of base) { if (!inRange(u) || !match(u, key)) continue; const [id, label] = pick(u); if (!id) continue; const o = m.get(id) ?? { value: id, label: label || "—", amount: 0, count: 0 }; o.amount += u.discount; o.count++; m.set(id, o); }
    for (const id of st[key]) if (!m.has(id)) m.set(id, { value: id, label: key === "campaigns" ? campById.get(id)?.name ?? id : id, amount: 0, count: 0 });
    return [...m.values()].sort((a, b) => b.amount - a.amount);
  };
  const campOpts = useMemo(() => optsOf("campaigns", (u) => [u.campaign_id, u.campaign_name]), [base, from, to, match, st.campaigns]); // eslint-disable-line react-hooks/exhaustive-deps
  const branchOpts = useMemo(() => optsOf("branches", (u) => [u.branch_id, u.branch_name]), [base, from, to, match, st.branches]); // eslint-disable-line react-hooks/exhaustive-deps
  const brandOpts = useMemo(() => optsOf("brands", (u) => [u.brand_id, u.brand_name]), [base, from, to, match, st.brands]); // eslint-disable-line react-hooks/exhaustive-deps
  const staffOpts = useMemo(() => optsOf("staff", (u) => [u.employee_id, u.employee_name]), [base, from, to, match, st.staff]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── แยกตามมิติ ──
  const WD = [L("อา.", "Sun", "周日"), L("จ.", "Mon", "周一"), L("อ.", "Tue", "周二"), L("พ.", "Wed", "周三"), L("พฤ.", "Thu", "周四"), L("ศ.", "Fri", "周五"), L("ส.", "Sat", "周六")];
  const thaiDate = (u: Usage) => new Date(new Date(u.at).getTime() + 7 * 3600_000);
  const keyOf = (u: Usage, dim: DimKey): [string, string] =>
    dim === "branch" ? [u.branch_id, u.branch_name] : dim === "brand" ? [u.brand_id || "-", u.brand_name || "—"] : dim === "employee" ? [u.employee_id || "-", u.employee_name || "—"]
      : dim === "hour" ? [String(thaiDate(u).getUTCHours()).padStart(2, "0"), `${String(thaiDate(u).getUTCHours()).padStart(2, "0")}:00`]
        : dim === "weekday" ? [String(thaiDate(u).getUTCDay()), WD[thaiDate(u).getUTCDay()]] : [u.campaign_id, u.campaign_name];
  const metricOf = (r: { uses: number; discount: number; sales: number }) => (st.metric === "uses" ? r.uses : st.metric === "sales" ? r.sales : r.discount);
  const groups = useMemo(() => {
    const m = new Map<string, { id: string; name: string; uses: number; discount: number; sales: number; rows: Usage[]; prev: number }>();
    for (const u of cur) { const [id, name] = keyOf(u, st.dim); const g = m.get(id) ?? { id, name, uses: 0, discount: 0, sales: 0, rows: [], prev: 0 }; g.uses++; g.discount += u.discount; g.sales += u.bill_total; g.rows.push(u); m.set(id, g); }
    for (const u of prev) { const [id] = keyOf(u, st.dim); const g = m.get(id); if (g) g.prev += st.metric === "uses" ? 1 : st.metric === "sales" ? u.bill_total : u.discount; }
    const arr = [...m.values()];
    return st.dim === "hour" || st.dim === "weekday" ? arr.sort((a, b) => Number(a.id) - Number(b.id)) : arr.sort((a, b) => metricOf(b) - metricOf(a));
  }, [cur, prev, st.dim, st.metric]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = groups.reduce((s, g) => s + metricOf(g), 0) || 1;
  const filterForDim = (g: { id: string }): Partial<UsageState> | undefined =>
    st.dim === "campaign" ? { campaigns: [g.id] } : st.dim === "branch" ? { branches: [g.id] } : st.dim === "brand" ? { brands: [g.id] } : st.dim === "employee" ? { staff: [g.id] } : undefined;

  const byProduct = useMemo(() => {
    const m = new Map<string, { sku: string; name: string; bills: number; qty: number; discount: number; rows: Usage[] }>();
    for (const u of cur) { const share = u.products.length ? u.discount / u.products.length : 0; for (const p of u.products) { const x = m.get(p.sku) ?? { sku: p.sku, name: p.name, bills: 0, qty: 0, discount: 0, rows: [] }; x.bills++; x.qty += p.qty; x.discount += share; x.rows.push(u); m.set(p.sku, x); } }
    return [...m.values()].sort((a, b) => b.bills - a.bills);
  }, [cur]);

  // ── ข้อสังเกตอัตโนมัติ ──
  const insights = useMemo(() => {
    const out: { tone: "ok" | "warn" | "info"; text: string }[] = [];
    if (!cur.length) return out;
    const ch = pctChange(k.uses, kp.uses);
    if (kp.uses > 0 && ch != null && Math.abs(ch) >= 10) out.push({ tone: ch > 0 ? "ok" : "warn", text: L(`ใช้โปร${ch > 0 ? "เพิ่มขึ้น" : "ลดลง"} ${Math.abs(Math.round(ch))}% จากช่วงก่อนหน้า (${kp.uses} → ${k.uses} ครั้ง)`, `Uses ${ch > 0 ? "up" : "down"} ${Math.abs(Math.round(ch))}% vs previous period (${kp.uses} → ${k.uses})`, `使用次数较上期${ch > 0 ? "增加" : "减少"} ${Math.abs(Math.round(ch))}%（${kp.uses} → ${k.uses}）`) });
    const top = (dim: DimKey) => { const m = new Map<string, { n: string; v: number }>(); for (const u of cur) { const [id, n] = keyOf(u, dim); const x = m.get(id) ?? { n, v: 0 }; x.v += u.discount; m.set(id, x); } const a = [...m.values()].sort((x, y) => y.v - x.v); return a.length > 1 ? { ...a[0], share: (a[0].v / (k.discount || 1)) * 100 } : null; };
    const tb = top("branch"); if (tb && tb.share >= 40) out.push({ tone: "info", text: L(`สาขา ${tb.n} ใช้ส่วนลดมากที่สุด ${Math.round(tb.share)}% ของทั้งหมด`, `${tb.n} accounts for ${Math.round(tb.share)}% of all discount`, `${tb.n} 占全部优惠的 ${Math.round(tb.share)}%`) });
    const te = top("employee"); if (te && te.share >= 50) out.push({ tone: "warn", text: L(`พนักงาน ${te.n} ใช้โปร ${Math.round(te.share)}% ของส่วนลดทั้งหมด — ตรวจว่าใช้ถูกเงื่อนไข`, `${te.n} applied ${Math.round(te.share)}% of all discount — check it was used correctly`, `${te.n} 使用了 ${Math.round(te.share)}% 的优惠 — 请核查`) });
    const wd = top("weekday"); if (wd) out.push({ tone: "info", text: L(`วันที่ใช้โปรมากที่สุด: ${wd.n}`, `Busiest day for promos: ${wd.n}`, `使用最多的日子：${wd.n}`) });
    if (k.rate > 0) out.push({ tone: k.rate >= 15 ? "warn" : "info", text: L(`ส่วนลดคิดเป็น ${k.rate.toFixed(1)}% ของยอดก่อนลด${k.rate >= 15 ? " — ค่อนข้างสูง" : ""}`, `Discount is ${k.rate.toFixed(1)}% of pre-discount sales${k.rate >= 15 ? " — quite high" : ""}`, `优惠占折前销售额 ${k.rate.toFixed(1)}%${k.rate >= 15 ? "，偏高" : ""}`) });
    if (lockedMeta?.usage_limit) { const used = base.length, left = lockedMeta.usage_limit - used; out.push({ tone: left <= lockedMeta.usage_limit * 0.1 ? "warn" : "info", text: L(`ใช้สิทธิ์ไปแล้ว ${used}/${lockedMeta.usage_limit} (เหลือ ${Math.max(0, left)})`, `Quota used ${used}/${lockedMeta.usage_limit} (${Math.max(0, left)} left)`, `已用 ${used}/${lockedMeta.usage_limit}（剩 ${Math.max(0, left)}）`) }); }
    return out.slice(0, 5);
  }, [cur, prev, k, kp, lockedMeta, base]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── ส่งออก ──
  const stamp = new Date().toISOString().slice(0, 10);
  function exportExcel() {
    if (st.view === "product") {
      downloadExcel(`promo-usage-products-${stamp}`, [
        { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "bills", label: L("บิล", "Bills", "单数") },
        { key: "qty", label: L("จำนวน", "Qty", "数量") }, { key: "discount", label: L("ส่วนลด (เฉลี่ยต่อสินค้า)", "Discount (allocated)", "优惠（分摊）"), map: (r: (typeof byProduct)[number]) => r.discount.toFixed(2) },
      ], byProduct, L(`การใช้โปรตามสินค้า ${from} – ${to}`, `Promo usage by product ${from} – ${to}`, `按商品 ${from} – ${to}`));
      return;
    }
    downloadExcel(`promo-usage-${stamp}`, [
      { key: "at", label: L("วัน-เวลา", "Date/time", "时间"), map: (u: Usage) => new Date(u.at).toLocaleString("th-TH"), type: "datetime" },
      // เลขบิล → ปุ่มเปิดบิลใน Excel ของแอป · พนักงาน → ป้ายคน @ (ไฟล์ดาวน์โหลดยังเป็นข้อความเดิม)
      { key: "order_no", label: L("เลขบิล", "Bill", "单号"), type: "bill", ref: () => ({ s: "pos" }) }, { key: "campaign_name", label: L("โปร", "Promo", "促销") }, { key: "code", label: L("รหัส", "Code", "代码") },
      { key: "products", label: L("สินค้า", "Products", "商品"), map: (u: Usage) => u.products.map((p) => `${p.sku}×${p.qty}`).join(", ") },
      { key: "branch_name", label: L("สาขา", "Branch", "门店"), type: "branch" }, { key: "brand_name", label: L("แบรนด์", "Brand", "品牌"), type: "brand" }, { key: "employee_name", label: L("พนักงาน", "Staff", "员工"), type: "person", ref: (u: Usage) => personRefOf(u.employee_id) },
      { key: "customer_name", label: L("ลูกค้า", "Customer", "顾客") }, { key: "discount", label: L("ส่วนลด", "Discount", "优惠"), type: "money" }, { key: "bill_total", label: L("ยอดสุทธิ", "Net", "净额"), type: "money" },
    ], cur, L(`การใช้โปร ${from} – ${to}`, `Promo usage ${from} – ${to}`, `促销使用 ${from} – ${to}`));
  }

  const RANGES: { v: RangeKey; l: string }[] = [
    { v: "7d", l: L("7 วัน", "7d", "7天") }, { v: "30d", l: L("30 วัน", "30d", "30天") }, { v: "90d", l: L("90 วัน", "90d", "90天") },
    { v: "mtd", l: L("เดือนนี้", "MTD", "本月") }, { v: "ytd", l: L("ปีนี้", "YTD", "今年") }, { v: "all", l: L("ทั้งหมด", "All", "全部") },
  ];
  const dimLabel: Record<DimKey, string> = { campaign: L("โปร", "Promo", "促销"), branch: L("สาขา", "Branch", "门店"), brand: L("แบรนด์", "Brand", "品牌"), employee: L("พนักงาน", "Staff", "员工"), hour: L("ชั่วโมง", "Hour", "小时"), weekday: L("วันในสัปดาห์", "Weekday", "星期") };
  const dimIcon: Record<DimKey, React.ReactNode> = { campaign: <Ticket size={13} />, branch: <Store size={13} />, brand: <Layers size={13} />, employee: <UserRound size={13} />, hour: <Clock size={13} />, weekday: <CalendarDays size={13} /> };
  const dims: DimKey[] = lockCampaign ? ["branch", "brand", "employee", "weekday", "hour"] : ["campaign", "branch", "brand", "employee", "weekday", "hour"];
  const mLabel: Record<Metric, string> = { discount: L("ส่วนลด", "Discount", "优惠"), uses: L("จำนวนครั้ง", "Uses", "次数"), sales: L("ยอดขาย", "Sales", "销售额") };
  const fmtM = (n: number) => (st.metric === "uses" ? n.toLocaleString() : formatTHB(n, false));
  const anyFilter = st.campaigns.length + st.branches.length + st.brands.length + st.staff.length + (st.product ? 1 : 0) > 0;
  const fmtDT = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const dlt = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null);

  if (loading && !usages.length) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[104px] rounded-2xl bg-surface2/70 animate-pulse" />)}</div>;
  if (err) return <div className="space-y-3"><EmptyState icon={<Ticket size={22} />} title={L("โหลดรายงานไม่สำเร็จ", "Couldn't load the report", "报表加载失败")} body={err} /><div className="text-center"><button onClick={() => void load()} className="h-9 px-4 rounded-xl bg-brand text-white text-[13px]">{L("ลองใหม่", "Retry", "重试")}</button></div></div>;

  return (
    <div className="space-y-4">
      {/* หัวรายโปร (ลิ้นชัก) */}
      {lockedMeta ? (
        <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px]">
          <span className="inline-flex items-center gap-1.5 font-semibold"><Ticket size={15} className="text-brand" />{lockedMeta.code ?? "—"}</span>
          <span>{lockedMeta.discount_type === "percent" ? L(`ลด ${lockedMeta.discount_value}%`, `${lockedMeta.discount_value}% off`, `减 ${lockedMeta.discount_value}%`) : L(`ลด ${formatTHB(lockedMeta.discount_value, false)}`, `${formatTHB(lockedMeta.discount_value, false)} off`, `减 ${formatTHB(lockedMeta.discount_value, false)}`)}{lockedMeta.min_spend ? L(` · ขั้นต่ำ ${formatTHB(lockedMeta.min_spend, false)}`, ` · min ${formatTHB(lockedMeta.min_spend, false)}`, ` · 满 ${formatTHB(lockedMeta.min_spend, false)}`) : ""}</span>
          <span className="text-muted">{lockedMeta.starts_at?.slice(0, 10) ?? "—"} → {lockedMeta.ends_at?.slice(0, 10) ?? L("ไม่กำหนด", "no end", "不限")}</span>
          <span className={`px-2 py-0.5 rounded-full text-[11px] ${lockedMeta.active ? "bg-ok/12 text-ok" : "bg-surface2 text-muted"}`}>{lockedMeta.active ? L("กำลังใช้", "Live", "进行中") : L("ปิดอยู่", "Off", "已关闭")}</span>
          {lockedMeta.usage_limit ? (
            <span className="flex items-center gap-2 min-w-[180px] flex-1">
              <span className="text-muted whitespace-nowrap">{L("ใช้สิทธิ์", "Quota", "名额")} <b className="text-ink tnum">{base.length}/{lockedMeta.usage_limit}</b></span>
              <span className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${base.length >= lockedMeta.usage_limit * 0.9 ? "bg-warn" : "bg-brand"}`} style={{ width: `${Math.min(100, (base.length / lockedMeta.usage_limit) * 100)}%` }} /></span>
            </span>) : null}
        </div>) : null}

      {/* ตัวกรองแถวเดียว */}
      <div data-guide="promo-usage-filter" className="flex flex-wrap items-center gap-2">
        <div data-guide="promo-usage-dates" className="flex items-center gap-1.5 flex-wrap">
          <Segmented size="sm" value={st.range} onChange={(v) => set({ range: v as RangeKey })} options={[...RANGES.map((r) => ({ value: r.v, label: r.l })), { value: "custom", label: L("กำหนดเอง", "Custom", "自定义") }]} />
          {st.range === "custom" ? <span className="flex items-center gap-1 text-[12px]"><input type="date" value={from} max={to} onChange={(e) => set({ from: e.target.value })} className="h-8 rounded-lg border border-line bg-bg px-2" />–<input type="date" value={to} min={from} onChange={(e) => set({ to: e.target.value })} className="h-8 rounded-lg border border-line bg-bg px-2" /></span> : null}
        </div>
        {!lockCampaign ? <DropdownFilter label={L("โปร", "Promo", "促销")} icon={<Ticket size={13} />} options={campOpts} selected={st.campaigns} onChange={(v) => set({ campaigns: v })} /> : null}
        <DropdownFilter label={L("สาขา", "Branch", "门店")} icon={<Store size={13} />} options={branchOpts} selected={st.branches} onChange={(v) => set({ branches: v })} />
        <DropdownFilter label={L("แบรนด์", "Brand", "品牌")} icon={<Layers size={13} />} options={brandOpts} selected={st.brands} onChange={(v) => set({ brands: v })} />
        <DropdownFilter label={L("พนักงาน", "Staff", "员工")} icon={<UserRound size={13} />} options={staffOpts} selected={st.staff} onChange={(v) => set({ staff: v })} />
        <label data-guide="promo-usage-product" className="h-9 flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-[12.5px] min-w-[170px]">
          <Search size={13} className="text-muted" /><input value={st.product} onChange={(e) => set({ product: e.target.value })} placeholder={L("สินค้า / SKU", "Product / SKU", "商品/SKU")} className="flex-1 bg-transparent outline-none min-w-0" />
          {st.product ? <button onClick={() => set({ product: "" })} className="text-muted"><X size={13} /></button> : null}
        </label>
        {anyFilter ? <button data-guide="promo-usage-apply" onClick={() => set({ campaigns: [], branches: [], brands: [], staff: [], product: "" })} className="h-9 px-3 rounded-xl text-[12.5px] text-muted hover:text-danger inline-flex items-center gap-1"><X size={13} />{L("ล้างตัวกรอง", "Clear", "清除")}</button> : null}
        <span className="flex-1" />
        <span className="text-[11.5px] text-muted inline-flex items-center gap-1.5" title={L("ข้อมูลจากบิลจริงในระบบ POS (สด)", "Live from POS bills", "来自 POS 实时单据")}>
          <span className={`h-1.5 w-1.5 rounded-full ${loading ? "bg-warn animate-pulse" : "bg-ok"}`} />{L("ข้อมูลสดจาก POS", "Live POS data", "POS 实时数据")}{loadedAt ? ` · ${loadedAt.toLocaleTimeString(locale === "th" ? "th-TH" : "en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}
          <button onClick={() => void load()} className="p-1 rounded-md hover:bg-surface2" title={L("โหลดใหม่", "Refresh", "刷新")}><RefreshCw size={12} className={loading ? "animate-spin" : ""} /></button>
        </span>
        <button data-guide="promo-usage-export" onClick={exportExcel} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Download size={14} />Excel</button>
        <OpenInSheetButton size="sm" from={exportExcel} disabled={st.view === "product" ? !byProduct.length : !cur.length} />
      </div>
      {truncated ? <p className="text-[11.5px] text-warn">{L("แสดง 5,000 รายการล่าสุด — ช่วงที่เก่ากว่านั้นอาจไม่ครบ", "Showing the latest 5,000 uses — older periods may be incomplete", "仅显示最近 5,000 条")}</p> : null}

      {/* KPI — เทียบช่วงก่อนหน้ายาวเท่ากัน · กดดูบิล */}
      <div data-guide="promo-usage-kpi" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: L("จำนวนครั้งที่ใช้", "Uses", "使用次数"), value: k.uses.toLocaleString(), delta: dlt(k.uses, kp.uses), icon: <Ticket size={14} />, accent: "lavender" as const, spark: daily.map((d) => d.uses) },
          { label: L("ส่วนลดรวม", "Total discount", "优惠总额"), value: formatTHB(k.discount, false), delta: dlt(k.discount, kp.discount), icon: <TrendingDown size={14} />, accent: "coral" as const, spark: daily.map((d) => d.discount) },
          { label: L("ยอดขายที่เกิดจากโปร", "Sales with promo", "促销带来销售"), value: formatTHB(k.sales, false), delta: dlt(k.sales, kp.sales), icon: <Receipt size={14} />, accent: "mint" as const, spark: daily.map((d) => d.sales) },
          { label: L("ส่วนลดเฉลี่ยต่อบิล", "Avg discount / bill", "单均优惠"), value: formatTHB(k.avg, false), delta: dlt(k.avg, kp.avg), icon: <Tag size={14} />, accent: "peach" as const, spark: daily.map((d) => (d.uses ? d.discount / d.uses : 0)), sub: L(`${k.rate.toFixed(1)}% ของยอดก่อนลด`, `${k.rate.toFixed(1)}% of pre-discount`, `占折前 ${k.rate.toFixed(1)}%`) },
        ].map((x) => (
          <button key={x.label} type="button" className="text-left" onClick={() => setDrill({ title: x.label, rows: cur })} title={L("กดดูบิลที่มา", "Click to see the bills", "点击查看单据")}>
            <KpiTile label={x.label} value={x.value} delta={x.delta} icon={x.icon} accent={x.accent} sub={x.sub ?? L(`ช่วงก่อน ${prevFrom.slice(5)}–${prevTo.slice(5)}`, `prev ${prevFrom.slice(5)}–${prevTo.slice(5)}`, `上期 ${prevFrom.slice(5)}–${prevTo.slice(5)}`)} spark={x.spark && x.spark.some((v) => v > 0) ? <Sparkline values={x.spark} /> : undefined} />
          </button>))}
      </div>

      {!cur.length ? (
        <EmptyState icon={<Ticket size={22} />} title={L("ยังไม่มีการใช้โปรในช่วงนี้", "No promo usage in this period", "此期间无使用记录")} body={anyFilter ? L("ลองล้างตัวกรองหรือขยายช่วงวันที่", "Try clearing filters or widening the date range", "请清除筛选或扩大日期范围") : L(`ช่วง ${from} ถึง ${to}`, `${from} to ${to}`, `${from} 至 ${to}`)} />
      ) : (<>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          {/* แนวโน้มรายวัน */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <p className="text-[13.5px] font-semibold flex-1">{L("แนวโน้มรายวัน", "Daily trend", "每日趋势")}</p>
              <Segmented size="sm" value={st.metric} onChange={(v) => set({ metric: v as Metric })} options={(["discount", "uses", "sales"] as Metric[]).map((m) => ({ value: m, label: mLabel[m] }))} />
            </div>
            <SalesAreaTrend data={daily.map((d) => ({ label: d.d.slice(5), value: metricOf(d) }))} config={{ value: { label: mLabel[st.metric], color: "rgb(var(--chart-1))" } }} valueFormat={(n) => (st.metric === "uses" ? String(n) : n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)))} />
          </Card>
          {/* ข้อสังเกตอัตโนมัติ */}
          <Card className="p-4">
            <p className="text-[13.5px] font-semibold mb-2 flex items-center gap-1.5"><Lightbulb size={15} className="text-amber-500" />{L("ข้อสังเกต", "Observations", "洞察")}</p>
            {insights.length ? <ul className="space-y-2">{insights.map((x, i) => (
              <li key={i} className={`rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${x.tone === "warn" ? "bg-warn/10 text-warn" : x.tone === "ok" ? "bg-ok/10 text-ok" : "bg-surface2/70"}`}>{x.text}</li>))}</ul>
              : <p className="text-[12.5px] text-muted">{L("ข้อมูลยังน้อยเกินไปสำหรับข้อสังเกต", "Not enough data for observations yet", "数据不足")}</p>}
          </Card>
        </div>

        {/* แยกตามมิติ — กดแท่ง/แถว = ดูบิล + กรองทั้งหน้า */}
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span data-guide="promo-usage-breakdown" className="text-[13.5px] font-semibold inline-flex items-center gap-1.5"><BarChart3 size={15} className="text-brand" />{L("แยกตาม", "Breakdown by", "按维度")}</span>
            <div className="flex flex-wrap gap-1">{dims.map((d) => (
              <button key={d} onClick={() => set({ dim: d })} className={`h-8 px-2.5 rounded-lg text-[12px] inline-flex items-center gap-1 ${st.dim === d ? "bg-brand text-white" : "bg-surface2 text-muted hover:text-ink"}`}>{dimIcon[d]}{dimLabel[d]}</button>))}</div>
            <span className="flex-1" /><span className="text-[11.5px] text-muted">{L(`วัดจาก${mLabel[st.metric]} · แท่งจาง = ช่วงก่อนหน้า`, `by ${mLabel[st.metric]} · faint = previous`, `按${mLabel[st.metric]} · 浅色=上期`)}</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
            <RankedBars compare data={groups.slice(0, 12).map((g) => ({ label: g.name.length > 18 ? g.name.slice(0, 17) + "…" : g.name, value: metricOf(g), prev: g.prev }))} valueFormat={fmtM} onBarClick={(i) => { const g = groups[i]; if (g) setDrill({ title: `${dimLabel[st.dim]}: ${g.name}`, rows: g.rows, apply: filterForDim(g) }); }} />
            <div className="overflow-auto">
              <table className="w-full text-[12.5px]">
                <thead><tr className="text-muted text-[11.5px] border-b border-line"><th className="text-left py-1.5 font-medium">{dimLabel[st.dim]}</th><th className="text-right font-medium">{L("ครั้ง", "Uses", "次")}</th><th className="text-right font-medium">{L("ส่วนลด", "Disc.", "优惠")}</th><th className="text-right font-medium">{L("ยอดขาย", "Sales", "销售")}</th><th className="text-right font-medium w-14">%</th></tr></thead>
                <tbody>{groups.map((g) => (
                  <tr key={g.id} onClick={() => setDrill({ title: `${dimLabel[st.dim]}: ${g.name}`, rows: g.rows, apply: filterForDim(g) })} className="border-b border-line/50 hover:bg-surface2/60 cursor-pointer">
                    <td className="py-1.5 pr-2 max-w-[200px] truncate">{g.name}</td><td className="text-right tnum">{g.uses}</td><td className="text-right tnum text-danger">{formatTHB(g.discount, false)}</td><td className="text-right tnum">{formatTHB(g.sales, false)}</td>
                    <td className="text-right"><span className="inline-flex items-center gap-1 tnum text-muted">{Math.round((metricOf(g) / total) * 100)}%</span></td>
                  </tr>))}</tbody>
              </table>
            </div>
          </div>
        </Card>

        {/* รายการ */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <span data-guide="promo-usage-view" className="inline-flex"><Segmented size="sm" value={st.view} onChange={(v) => set({ view: v as "list" | "product" })} options={[{ value: "list", label: L("รายการใช้", "Uses", "使用记录") }, { value: "product", label: L("ตามสินค้า", "By product", "按商品") }]} /></span>
            <span className="flex-1" /><span className="text-[12px] text-muted tnum">{st.view === "list" ? L(`${cur.length} รายการ`, `${cur.length} rows`, `${cur.length} 条`) : L(`${byProduct.length} สินค้า`, `${byProduct.length} products`, `${byProduct.length} 个商品`)}</span>
          </div>
          {st.view === "list" ? <UsageTable rows={cur.slice(0, 300)} showCampaign={!lockCampaign} fmtDT={fmtDT} /> : (
            <div className="overflow-auto">
              <table className="w-full text-[12.5px]">
                <thead><tr className="text-muted text-[11.5px] border-b border-line"><th className="text-left py-2 font-medium">SKU</th><th className="text-left font-medium">{L("สินค้า", "Product", "商品")}</th><th className="text-right font-medium">{L("บิล", "Bills", "单数")}</th><th className="text-right font-medium">{L("ชิ้น", "Qty", "件")}</th><th className="text-right font-medium">{L("ส่วนลด (เฉลี่ยต่อสินค้า)", "Discount (allocated)", "优惠（分摊）")}</th></tr></thead>
                <tbody>{byProduct.map((p) => (
                  <tr key={p.sku} onClick={() => setDrill({ title: `${p.sku} · ${p.name}`, rows: p.rows, apply: { product: p.sku } })} className="border-b border-line/50 hover:bg-surface2/60 cursor-pointer">
                    <td className="py-2 font-mono text-[11.5px] whitespace-nowrap"><Package size={12} className="inline mr-1 text-muted" />{p.sku}</td><td className="max-w-[260px] truncate">{p.name}</td><td className="text-right tnum">{p.bills}</td><td className="text-right tnum">{p.qty}</td><td className="text-right tnum text-danger">{formatTHB(p.discount, false)}</td>
                  </tr>))}</tbody>
              </table>
            </div>)}
          {st.view === "list" && cur.length > 300 ? <p className="mt-2 text-[11.5px] text-muted">{L("แสดง 300 รายการแรก — ดาวน์โหลด Excel เพื่อดูทั้งหมด", "Showing first 300 — download Excel for all", "显示前 300 条 — 下载 Excel 查看全部")}</p> : null}
        </Card>
      </>)}

      {/* เจาะที่มา: บิลจริงของตัวเลขที่กด + กรองทั้งหน้า */}
      <Drawer open={!!drill} onClose={() => setDrill(null)} width="lg" title={drill?.title ?? ""} subtitle={drill ? L(`${drill.rows.length} บิล · ส่วนลด ${formatTHB(drill.rows.reduce((s, u) => s + u.discount, 0), false)} · ${from} – ${to}`, `${drill.rows.length} bills · discount ${formatTHB(drill.rows.reduce((s, u) => s + u.discount, 0), false)}`, `${drill.rows.length} 单`) : undefined}>
        {drill ? <div className="p-5 space-y-3">
          {drill.apply ? <button onClick={() => { set(drill.apply!); setDrill(null); }} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Filter size={13} />{L("กรองทั้งหน้าด้วยค่านี้", "Filter the whole page by this", "按此筛选整页")}</button> : null}
          <UsageTable rows={drill.rows.slice(0, 500)} showCampaign={!lockCampaign} fmtDT={fmtDT} />
        </div> : null}
      </Drawer>
    </div>
  );
}

function UsageTable({ rows, showCampaign, fmtDT }: { rows: Usage[]; showCampaign: boolean; fmtDT: (iso: string) => string }) {
  const { L } = useI18n();
  return (
    <div className="overflow-auto">
      <table className="w-full text-[12.5px]">
        <thead><tr className="text-muted text-[11.5px] border-b border-line">
          <th className="text-left py-2 font-medium whitespace-nowrap">{L("วัน-เวลา", "When", "时间")}</th><th className="text-left font-medium">{L("บิล", "Bill", "单号")}</th>
          {showCampaign ? <th className="text-left font-medium">{L("โปร", "Promo", "促销")}</th> : null}
          <th className="text-left font-medium">{L("สินค้า", "Products", "商品")}</th><th className="text-left font-medium">{L("สาขา / พนักงาน", "Branch / staff", "门店/员工")}</th>
          <th className="text-right font-medium">{L("ส่วนลด", "Discount", "优惠")}</th><th className="text-right font-medium">{L("ยอดสุทธิ", "Net", "净额")}</th>
        </tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id} className="border-b border-line/50 align-top hover:bg-surface2/40">
            <td className="py-2 pr-2 whitespace-nowrap tnum">{fmtDT(u.at)}</td>
            <td className="pr-2 whitespace-nowrap"><span className="font-mono text-[11px]">{u.order_no || "—"}</span>{u.order_no ? <OrderTraceButton orderNo={u.order_no} label="" className="ml-1 inline-flex items-center h-6 w-6 justify-center rounded-md hover:bg-brand/10 align-middle" /> : null}</td>
            {showCampaign ? <td className="pr-2 max-w-[200px]"><p className="truncate">{u.campaign_name}</p>{u.code ? <span className="text-[10.5px] px-1.5 rounded bg-surface2 text-muted font-mono">{u.code}</span> : null}</td> : null}
            <td className="pr-2 max-w-[220px]"><p className="truncate" title={u.products.map((p) => `${p.name} ×${p.qty}`).join(", ")}>{u.products.map((p) => `${p.sku}×${p.qty}`).join(", ") || "—"}</p>{u.customer_name ? <p className="text-[11px] text-muted truncate">{u.customer_name}</p> : null}</td>
            <td className="pr-2 max-w-[200px]"><p className="truncate">{u.branch_name}</p><p className="text-[11px] text-muted truncate">{u.employee_name || "—"}{u.brand_name ? ` · ${u.brand_name}` : ""}</p></td>
            <td className="text-right tnum text-danger whitespace-nowrap">-{formatTHB(u.discount, false)}</td>
            <td className="text-right tnum whitespace-nowrap">{formatTHB(u.bill_total, false)}</td>
          </tr>))}</tbody>
      </table>
    </div>);
}
