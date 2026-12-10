"use client";
// =====================================================================
// Admin → การเงิน — ภาพรวมเงินรับชำระสำหรับเจ้าของ/ฝ่ายบัญชี
//   ข้อมูลชุดเดียวกับหน้ายอดขาย (บิล POS + ยอด Lark) ผ่าน /api/admin/sales-data?need=finance
//   → สิทธิ์ ยอดขาย ∩ การเงิน รายแบรนด์/สาขา ตัดที่เซิร์ฟเวอร์ (ไม่อ่านข้อมูลในเครื่อง)
//   ซื่อสัตย์ต่อข้อมูล: "รับชำระ" = ยอดตามบิล ไม่ใช่เงินเข้าบัญชีจริง · ไม่ระบุ ≠ 0 · ค่าธรรมเนียม/VAT บอกว่าจริงหรือประมาณการ
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Wallet, RotateCcw, Banknote, Clock, Receipt, Landmark, RefreshCw, Download, Database, AlertTriangle, CreditCard, Store, FileText,
  CalendarCheck, Coins, ChevronDown, Info, ArrowUpRight, ArrowDownRight, Layers, Sheet, Loader2, LayoutDashboard, Table2, UserRound,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { Card, EmptyState, KpiTile, Segmented } from "@/components/ui";
import { FilterBar, useAdminScope, useDefaultFilter, rangeToDates, EMPTY_FILTER, type AdminFilter, type RangeKey } from "@/components/admin/filters";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { SalesDrill, type DrillCtx, type DrillFilter } from "@/components/admin/sales-drill";
import { useSalesData } from "@/lib/hooks/use-sales-data";
import { applyOrderFilters } from "@/lib/analytics";
import { isLiveMode } from "@/lib/supabase/client";
import { can } from "@/lib/permissions";
import { formatTHB, formatCompact, formatInt } from "@/lib/money";
import { downloadExcel, stampFilename, type ExcelCol } from "@/lib/export";
import { OpenInSheetButton, useOpenInSheet } from "@/components/admin/open-in-sheet-button";
import { isCountedSale } from "@/lib/sales-basis";
import {
  BUCKETS, BUCKET_COLOR, NON_CASH, payRows, refundRows, finKpi, exchangeCreditOf, branchFin, finIssues, groupSum, terminalOwner,
  type Bucket, type PayRow, type BranchFin,
} from "@/lib/finance-calc";
import type { Order } from "@/lib/types";
import { FinanceCompare, compareRange, rangeText, type Cmp } from "@/components/admin/finance-compare";
import { FinanceAI } from "@/components/admin/finance-ai";
import { saleTypeLabel } from "@/lib/legacy-expand";
import { FinanceTables, type FinTab } from "@/components/admin/finance-tables";
import type { MdrRate, EdcTerminal, ShiftDay } from "@/lib/finance-table";
import { OrderTraceDrawer } from "@/components/order-trace";
import { LarkBillDrawer } from "@/components/admin/lark-bill-drawer";

type DF = { source: "all" | "pos" | "lark"; bucket: string[]; channel: string[]; staff: string[] };
const DF0: DF = { source: "all", bucket: [], channel: [], staff: [] };
// มุมมองหน้า: ภาพรวม (การ์ด/กราฟ) | ตาราง (คอลัมน์ละเอียด) — บันทึกในมุมมอง (PageViews) + ลิงก์ ?fv=table&ft=ledger
type FinView = { view: "overview" | "table"; tab: FinTab; mode: "table" | "chart" };
const FV0: FinView = { view: "overview", tab: "daily", mode: "table" };
const FIN_TABS: FinTab[] = ["daily", "branch", "channel", "method", "ledger", "fees"];
type FinState = { filter: Record<string, unknown>; df: DF; gran: Gran; cmp?: Cmp; fv?: FinView };
type Gran = "day" | "week" | "month";
type Fresh = { lark: { last_sale_date: string | null; pulled_at: string | null; last_error: string | null }; pos: { last_order_at: string | null } };
type Ops = {
  tax_invoices: { n: number; cancelled: number; amount: number; vat: number }; credit_notes: { n: number; amount: number; vat: number };
  tax_requests_pending: number; periods: { branch_id: string; period: string; status: string; closed_at: string | null }[];
  shifts: { open: number; closed: number; variance: number; short: { branch_id: string; shift_no: string; variance: number; closed_at: string }[]; over: number };
  cash_moves: Record<string, number>; edc_terminals: number; mdr_rates: number; shift_days?: ShiftDay[];
};
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const share = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
const ago = (iso: string | null) => {
  if (!iso) return "—";
  const m = Math.round((Date.now() - +new Date(iso)) / 60_000);
  return m < 1 ? "<1m" : m < 60 ? `${m}m` : m < 48 * 60 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

export default function AdminFinancePage() {
  const { L, locale, t } = useI18n();
  const { employee } = useSession();
  const scope = useAdminScope();
  const [filter, setFilter] = useDefaultFilter();
  const [df, setDf] = useState<DF>(DF0);
  const [gran, setGran] = useState<Gran>("day");
  const [nonce, setNonce] = useState(0);
  const [drill, setDrill] = useState<{ title: string; start: DrillFilter[]; orders?: Order[]; prev?: Order[] } | null>(null);
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 }>({ k: "received", dir: -1 });
  const [showDaily, setShowDaily] = useState(false);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [ops, setOps] = useState<Ops | null>(null);
  const [opsErr, setOpsErr] = useState("");
  const allowed = can(employee, "finance.view");
  const [fv, setFv] = useState<FinView>(FV0);
  const [bill, setBill] = useState<Order | null>(null);
  const [edc, setEdc] = useState<{ rates: MdrRate[]; terminals: EdcTerminal[]; loaded: boolean }>({ rates: [], terminals: [], loaded: false });
  // ลิงก์ตรง ?fv=table&ft=ledger → เปิดมุมมองตารางแท็บนั้น
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ft = q.get("ft") as FinTab | null;
    if (q.get("fv") === "table" || ft) setFv((x) => ({ ...x, view: "table", tab: ft && FIN_TABS.includes(ft) ? ft : x.tab }));
  }, []);
  useEffect(() => {
    if (fv.view !== "table") return;
    const u = new URL(window.location.href); u.searchParams.set("fv", "table"); u.searchParams.set("ft", fv.tab);
    window.history.replaceState(window.history.state, "", u.toString());
  }, [fv.view, fv.tab]);
  // อัตรา MDR + ทะเบียนเครื่อง EDC (เลข TID มาสก์ตามสิทธิ์ที่เซิร์ฟเวอร์) — ใช้ประมาณค่าธรรมเนียมในตาราง
  useEffect(() => {
    if (!allowed || !isLiveMode() || fv.view !== "table" || edc.loaded) return;
    void fetch("/api/admin/edc", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      setEdc({ rates: (j?.rates ?? []).map((x: MdrRate) => ({ ...x, rate_pct: Number(x.rate_pct), fixed_fee: Number(x.fixed_fee) })), terminals: (j?.terminals ?? []).map((t: EdcTerminal) => ({ id: t.id, acquirer: t.acquirer, label: t.label, tid: t.tid, branch_id: t.branch_id })), loaded: true });
    }).catch(() => setEdc((x) => ({ ...x, loaded: true })));
  }, [allowed, fv.view, edc.loaded]);

  // ── ข้อมูล: ช่วงปัจจุบัน + ช่วงก่อนหน้า (ยาวเท่ากัน) โหลดครั้งเดียว ──
  // ช่วงที่เทียบ: ช่วงก่อนหน้า (ยาวเท่ากัน) · เดือนที่แล้ว · ปีที่แล้ว · กำหนดเอง — โหลดแยกจากช่วงปัจจุบัน
  const [cmp, setCmp] = useState<Cmp>({ mode: "prev" });
  const curRange = useMemo(() => ({ from: filter.from, to: filter.to }), [filter.from, filter.to]);
  const cmpRange = useMemo(() => compareRange(curRange, cmp), [curRange, cmp]);
  const sales = useSalesData(curRange, { nonce, need: "finance", enabled: allowed });
  const salesC = useSalesData(cmpRange, { nonce, need: "finance", enabled: allowed });
  useEffect(() => {
    if (!allowed || !isLiveMode()) return;
    void fetch("/api/admin/data-freshness", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setFresh(j)).catch(() => {});
  }, [nonce, allowed]);
  useEffect(() => {
    if (!allowed || !isLiveMode()) return;
    setOpsErr("");
    void fetch(`/api/admin/finance-ops?from=${encodeURIComponent(filter.from.toISOString())}&to=${encodeURIComponent(filter.to.toISOString())}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setOps(j); })
      .catch((e) => setOpsErr(e instanceof Error ? e.message : String(e)));
  }, [filter.from, filter.to, nonce, allowed]);

  const branches = useMemo(() => { const m = new Map([...scope.branches, ...salesC.branches, ...sales.branches].map((b) => [b.id, b])); return [...m.values()]; }, [sales.branches, salesC.branches, scope.branches]);
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, (locale === "th" ? b.name_th ?? b.name : b.name) || b.id])), [branches, locale]);
  const brandNames = useMemo(() => new Map([...salesC.brands, ...sales.brands].map((b) => [b.id, locale === "zh" ? b.name_zh ?? b.name : b.name])), [sales.brands, salesC.brands, locale]);
  const empName = useMemo(() => new Map(sales.employees.map((e) => [e.id, e.nickname || e.first_name || e.id])), [sales.employees]);

  const bucketLabel = (b: string) => ({
    card: L("บัตร / EDC", "Card / EDC", "刷卡 / EDC"), qr: L("QR พร้อมเพย์", "QR PromptPay", "二维码"), transfer: L("โอนเงิน", "Bank transfer", "转账"),
    online: L("ออนไลน์ / แพลตฟอร์ม", "Online / platform", "线上 / 平台"), cash: L("เงินสด", "Cash", "现金"), other: L("อื่น ๆ", "Other", "其他"), unknown: L("ไม่ระบุ", "Unspecified", "未注明"),
  } as Record<string, string>)[b] ?? b;
  const payLabel = (m: string) => ({ online_payment: L("ชำระออนไลน์", "Online payment", "在线支付"), unspecified: L("ไม่ระบุ", "Unspecified", "未注明") } as Record<string, string>)[m] ?? (t.payment as Record<string, string>)[m] ?? m;
  const chanLabel = (c: string) => ({ offline: L("หน้าร้าน", "In-store", "门店"), online: L("ออนไลน์", "Online", "线上"), event: L("อีเว้นท์", "Event", "活动"), delivery: L("เดลิเวอรี", "Delivery", "外卖"),
    online_shopee: "Shopee", online_lazada: "Lazada", online_tiktok: "TikTok Shop", online_website: L("เว็บไซต์", "Website", "官网"), online_line: "LINE", b2b: "B2B", other: L("อื่น ๆ", "Other", "其他") } as Record<string, string>)[c] ?? (c || L("ไม่ระบุ", "Unspecified", "未注明"));

  // ── ตัวกรอง: FilterBar (ช่วง/สาขา/แบรนด์) + แหล่งข้อมูล/วิธีรับเงิน/ช่องทาง ──
  // พนักงานที่รับเงิน: แคชเชียร์ (POS) · ระบบเดิมไม่มีแคชเชียร์ → พนักงานขายของบิล
  const staffOf = (o: Order) => o.cashier_id ?? o.salesperson_id ?? o.items?.find((i) => i.salesperson_id)?.salesperson_id ?? "";
  const fCur = useMemo(() => ({ ...filter }), [filter]);
  const fPrev = useMemo(() => ({ ...filter, from: cmpRange.from, to: cmpRange.to }), [filter, cmpRange]);
  const applyDf = (list: Order[]) => list.filter((o) => {
    if (df.source !== "all" && (o.source === "lark" ? "lark" : "pos") !== df.source) return false;
    if (df.channel.length && !df.channel.includes(o.channel || "")) return false;
    if (df.staff.length && !df.staff.includes(staffOf(o))) return false;
    return true;
  });
  const baseCur = useMemo(() => applyOrderFilters(sales.orders, fCur, { branches }), [sales.orders, fCur, branches]);
  const basePrev = useMemo(() => applyOrderFilters(salesC.orders, fPrev, { branches }), [salesC.orders, fPrev, branches]);
  const current = useMemo(() => applyDf(baseCur), [baseCur, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const previous = useMemo(() => applyDf(basePrev), [basePrev, df]); // eslint-disable-line react-hooks/exhaustive-deps
  const keepBucket = (r: PayRow) => !df.bucket.length || df.bucket.includes(r.bucket);
  const rows = useMemo(() => payRows(current).filter(keepBucket), [current, df.bucket]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevRows = useMemo(() => payRows(previous).filter(keepBucket), [previous, df.bucket]); // eslint-disable-line react-hooks/exhaustive-deps
  // คืนเงิน: บิลคืน Lark ในช่วง + เอกสารคืน/ยกเลิก/ลดหนี้ POS ในช่วง (ตามสาขาที่กรอง)
  const inBranches = (id: string) => !filter.branchIds.length || filter.branchIds.includes(id);
  const adjIn = (a: { at: string; branch_id: string }, f: { from: Date; to: Date }) => { const x = new Date(a.at); return x >= f.from && x <= f.to && inBranches(a.branch_id); };
  const posAdj = df.source === "lark" ? [] : sales.adjustments;
  const posAdjC = df.source === "lark" ? [] : salesC.adjustments;
  const refunds = useMemo(() => refundRows(current, posAdj.filter((a) => adjIn(a, fCur))), [current, posAdj, fCur]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevRefunds = useMemo(() => refundRows(previous, posAdjC.filter((a) => adjIn(a, fPrev))), [previous, posAdjC, fPrev]); // eslint-disable-line react-hooks/exhaustive-deps
  const k = useMemo(() => finKpi(rows, refunds, current), [rows, refunds, current]);
  // เครดิตจากการคืนที่ใช้จ่ายบิลเปลี่ยนสินค้า — ไม่นับเป็นเงินเข้า (แสดงแยก)
  const exCredit = useMemo(() => exchangeCreditOf(current), [current]);
  const kp = useMemo(() => finKpi(prevRows, prevRefunds, previous), [prevRows, prevRefunds, previous]);

  // ── เจาะที่มาของตัวเลข ──
  const branchBrand = useMemo(() => new Map(branches.map((b) => [b.id, b.brand_id ?? null])), [branches]);
  const drillCtx: DrillCtx = useMemo(() => ({
    branchName: (id) => branchName.get(id) ?? id, brandName: (id) => brandNames.get(id) ?? L("แบรนด์อื่น", "Other brand", "其他品牌"),
    personName: (id) => empName.get(id) ?? L("ไม่ทราบชื่อ", "Unknown", "未知"), payLabel, chanLabel, branchBrand: (id) => branchBrand.get(id) ?? null,
  }), [branchName, brandNames, empName, branchBrand]); // eslint-disable-line react-hooks/exhaustive-deps
  const ordersOf = (rs: PayRow[]) => [...new Map(rs.map((r) => [r.o.id, r.o])).values()];
  const openDrill = (title: string, f: (r: PayRow) => boolean = () => true, start: DrillFilter[] = []) =>
    setDrill({ title, start, orders: ordersOf(rows.filter(f)), prev: ordersOf(prevRows.filter(f)) });
  const applyDrill = (path: DrillFilter[]) => {
    let f = { ...filter }; const d2 = { ...df };
    for (const p of path) {
      if (p.dim === "brand") f = { ...f, brandIds: [p.value] };
      else if (p.dim === "branch" && !p.value.startsWith("lark:")) f = { ...f, branchIds: [p.value] };
      else if (p.dim === "day") { const a = new Date(`${p.value}T00:00:00+07:00`), b = new Date(`${p.value}T23:59:59.999+07:00`); f = { ...f, range: "custom", from: a, to: b }; }
      else if (p.dim === "channel") d2.channel = [p.value];
      else if (p.dim === "source") d2.source = p.value as DF["source"];
    }
    setFilter(f); setDf(d2);
  };

  // ── มุมมอง (PageViews) ──
  const viewState: FinState = { filter: { ...filter, from: filter.from.toISOString(), to: filter.to.toISOString() }, df, gran, cmp, fv };
  const applyState = (st: FinState) => {
    const f = (st.filter ?? {}) as Partial<AdminFilter> & { from?: string; to?: string; range?: RangeKey };
    const range = (f.range ?? "30d") as RangeKey;
    const dates = range === "custom" && f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates(range);
    setFilter({ ...EMPTY_FILTER, ...(f as object), range, ...dates } as AdminFilter);
    setDf({ ...DF0, ...(st.df ?? {}) }); if (st.gran) setGran(st.gran); setCmp(st.cmp ?? { mode: "prev" }); setFv({ ...FV0, ...(st.fv ?? {}) });
  };

  // ── ชุดข้อมูลของแต่ละส่วน ──
  const mix = BUCKETS.map((b) => ({ b, v: k.byBucket[b], p: kp.byBucket[b] })).filter((x) => x.v > 0 || x.p > 0);
  const keyOf = (day: string) => (gran === "day" ? day : gran === "month" ? day.slice(0, 7) : (() => { const d = new Date(`${day}T12:00:00+07:00`); const w = (d.getUTCDay() + 6) % 7; return new Date(+d - w * 86400_000).toISOString().slice(0, 10); })());
  const trend = useMemo(() => {
    const m = new Map<string, Record<string, number | string>>();
    for (const r of rows) { const key = keyOf(r.day); const x = m.get(key) ?? { key }; x[r.bucket] = ((x[r.bucket] as number) ?? 0) + r.amount; m.set(key, x); }
    return [...m.values()].sort((a, b) => String(a.key).localeCompare(String(b.key)));
  }, [rows, gran]); // eslint-disable-line react-hooks/exhaustive-deps
  const trendBuckets = BUCKETS.filter((b) => k.byBucket[b] > 0);
  const banks = useMemo(() => {
    const m = new Map<string, { bank: string; card: number; qr: number; transfer: number; total: number; bills: Set<string> }>();
    for (const r of rows) {
      if (r.bucket !== "card" && r.bucket !== "qr" && r.bucket !== "transfer") continue;
      const key = r.bank ?? "—";
      const x = m.get(key) ?? { bank: key, card: 0, qr: 0, transfer: 0, total: 0, bills: new Set<string>() };
      x[r.bucket] += r.amount; x.total += r.amount; x.bills.add(r.o.id); m.set(key, x);
    }
    return [...m.values()].sort((a, b) => (a.bank === "—" ? 1 : b.bank === "—" ? -1 : b.total - a.total));
  }, [rows]);
  const terminals = useMemo(() => {
    const m = new Map<string, { t: string; amount: number; bills: Set<string> }>();
    for (const r of rows) { if (r.bucket !== "card" || !r.terminal) continue; const x = m.get(r.terminal) ?? { t: r.terminal, amount: 0, bills: new Set<string>() }; x.amount += r.amount; x.bills.add(r.o.id); m.set(r.terminal, x); }
    return [...m.values()].sort((a, b) => b.amount - a.amount);
  }, [rows]);
  const cardNoTerminal = rows.filter((r) => r.bucket === "card" && r.source === "lark" && !r.terminal).reduce((s, r) => s + r.amount, 0);
  const bTable = useMemo(() => {
    const list = branchFin(rows, refunds, prevRows);
    const val = (x: BranchFin) => (sort.k === "name" ? 0 : sort.k in x.byBucket ? x.byBucket[sort.k as Bucket] : (x as unknown as Record<string, number>)[sort.k] ?? 0);
    return sort.k === "name" ? list.sort((a, b) => (branchName.get(a.id) ?? a.id).localeCompare(branchName.get(b.id) ?? b.id) * sort.dir) : list.sort((a, b) => (val(a) - val(b)) * sort.dir);
  }, [rows, refunds, prevRows, sort, branchName]);
  const bCols = BUCKETS.filter((b) => bTable.some((x) => x.byBucket[b] > 0));
  const channels = useMemo(() => [...groupSum(rows, (r) => r.channel, (r) => r.amount).entries()].map(([c, v]) => ({ c, v, p: prevRows.filter((r) => r.channel === c).reduce((s, r) => s + r.amount, 0) })).sort((a, b) => b.v - a.v), [rows, prevRows]);
  const revType = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of current) { if (!isCountedSale(o)) continue; for (const i of o.items) { const t2 = i.sale_type ? saleTypeLabel(i.sale_type) : i.kind === "service" ? L("บริการ", "Service", "服务") : L("ขายสินค้า", "Product sale", "商品销售"); m.set(t2, (m.get(t2) ?? 0) + (Number(i.line_total) || 0)); } }
    return [...m.entries()].map(([label, v]) => ({ label, v })).filter((x) => Math.abs(x.v) > 0.5).sort((a, b) => b.v - a.v);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  const refundByBranch = useMemo(() => [...groupSum(refunds, (r) => r.branch, (r) => r.amount).entries()].map(([id, v]) => ({ id, v, base: bTable.find((b) => b.id === id)?.received ?? 0 })).sort((a, b) => b.v - a.v), [refunds, bTable]);
  const issues = useMemo(() => finIssues(rows), [rows]);
  // Dataverse 0119: ราคาต่ำกว่าราคาอ้างอิงโดยไม่ได้กรอกส่วนลด (ส่วนลดแฝง — ค่าประมาณ ข้อมูลย้อนหลัง)
  const implied = useMemo(() => {
    const bills = current.filter((o) => isCountedSale(o) && o.items.some((i) => (Number(i.implied_discount) || 0) > 0));
    return { bills, amount: bills.reduce((t, o) => t + o.items.reduce((u, i) => u + (Number(i.implied_discount) || 0), 0), 0) };
  }, [current]);
  const daily = useMemo(() => {
    const m = new Map<string, { day: string; bills: Set<string>; received: number; refunds: number } & Record<Bucket, number>>();
    const get = (day: string) => { let x = m.get(day); if (!x) { x = { day, bills: new Set<string>(), received: 0, refunds: 0, ...(Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>) }; m.set(day, x); } return x; };
    for (const r of rows) { const x = get(r.day); x[r.bucket] += r.amount; x.received += r.amount; x.bills.add(r.o.id); }
    for (const r of refunds) get(r.day).refunds += r.amount;
    return [...m.values()].sort((a, b) => b.day.localeCompare(a.day));
  }, [rows, refunds]);

  // ── ส่งออก Excel ──
  const xBranches = () => ({ columns: [
    { key: "name", label: L("สาขา", "Branch", "门店"), map: (x: BranchFin) => branchName.get(x.id) ?? x.id },
    { key: "bills", label: L("บิล", "Bills", "单数") },
    ...bCols.map((b) => ({ key: b, label: bucketLabel(b), map: (x: BranchFin) => Math.round(x.byBucket[b] * 100) / 100 })),
    { key: "received", label: L("รับชำระ", "Received", "收款"), map: (x: BranchFin) => Math.round(x.received * 100) / 100 },
    { key: "refunds", label: L("คืนเงิน/ยกเลิก", "Refunds/voids", "退款/作废"), map: (x: BranchFin) => Math.round(x.refunds * 100) / 100 },
    { key: "net", label: L("สุทธิ", "Net", "净额"), map: (x: BranchFin) => Math.round(x.net * 100) / 100 },
  ] as ExcelCol<BranchFin>[], rows: bTable, title: L("การเงินรายสาขา", "Finance by branch", "按门店财务") });
  const exportBranches = () => { const x = xBranches(); downloadExcel(stampFilename("finance-branches"), x.columns, x.rows, x.title); };
  const xDaily = () => ({ columns: [
    { key: "day", label: L("วันที่", "Date", "日期") }, { key: "bills", label: L("บิล", "Bills", "单数"), map: (x: (typeof daily)[number]) => x.bills.size },
    ...trendBuckets.map((b) => ({ key: b, label: bucketLabel(b), map: (x: (typeof daily)[number]) => Math.round(x[b] * 100) / 100 })),
    { key: "received", label: L("รับชำระ", "Received", "收款"), map: (x: (typeof daily)[number]) => Math.round(x.received * 100) / 100 },
    { key: "refunds", label: L("คืนเงิน", "Refunds", "退款"), map: (x: (typeof daily)[number]) => Math.round(x.refunds * 100) / 100 },
  ] as ExcelCol<(typeof daily)[number]>[], rows: daily, title: L("การเงินรายวัน", "Finance by day", "按日财务") });
  const exportDaily = () => { const x = xDaily(); downloadExcel(stampFilename("finance-daily"), x.columns, x.rows, x.title); };
  const xPayments = () => ({ columns: [
    { key: "day", label: L("วันที่", "Date", "日期"), map: (r: PayRow) => r.day }, { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), map: (r: PayRow) => r.o.order_no },
    { key: "src", label: L("แหล่ง", "Source", "来源"), map: (r: PayRow) => (r.source === "lark" ? "Lark" : "POS") }, { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r: PayRow) => branchName.get(r.branch) ?? r.branch },
    { key: "ch", label: L("ช่องทาง", "Channel", "渠道"), map: (r: PayRow) => chanLabel(r.channel) }, { key: "bucket", label: L("วิธีรับเงิน", "Method", "方式"), map: (r: PayRow) => bucketLabel(r.bucket) },
    { key: "method", label: L("วิธีชำระ (ละเอียด)", "Method (detail)", "支付明细"), map: (r: PayRow) => payLabel(r.method) },
    { key: "bank", label: L("ธนาคาร", "Bank", "银行"), map: (r: PayRow) => r.bank ?? "" }, { key: "raw", label: L("ธนาคาร (ตามที่บันทึก)", "Bank (as recorded)", "银行（原始）"), map: (r: PayRow) => r.bankRaw ?? "" },
    { key: "term", label: "EDC", map: (r: PayRow) => r.terminal ?? "" }, { key: "ref", label: L("เลขอ้างอิง", "Reference", "参考号"), map: (r: PayRow) => r.ref ?? "" },
    { key: "amount", label: L("ยอด", "Amount", "金额"), map: (r: PayRow) => Math.round(r.amount * 100) / 100 },
  ] as ExcelCol<PayRow>[], rows, title: L("รายการรับชำระ", "Payments", "收款明细") });
  const exportPayments = () => { const x = xPayments(); downloadExcel(stampFilename("finance-payments"), x.columns, x.rows, x.title); };
  const sheet = useOpenInSheet();

  // สรุปตัวเลขสำหรับ AI — ไม่มีรายบิล/ชื่อ/เบอร์ลูกค้า (ชื่อสาขา/ธนาคาร/ช่องทางเท่านั้น)
  const aiSummary = () => {
    const r0 = (n: number) => Math.round(n);
    const kpiOf = (x: typeof k) => ({ collected: r0(x.received), bills: x.bills, avg_bill: r0(x.avgBill), refunds: r0(x.refunds), net: r0(x.net), cash: r0(x.cash), non_cash: r0(x.nonCash), unspecified: r0(x.unknown), discount: r0(x.discount), vat: r0(x.vat), vat_estimated: x.vatEstimated, card_fee_recorded: r0(x.fee), by_method: Object.fromEntries(BUCKETS.filter((b) => x.byBucket[b]).map((b) => [b, r0(x.byBucket[b])])) });
    const prevBranch = new Map(branchFin(prevRows, prevRefunds, []).map((b) => [b.id, b]));
    return {
      period: { current: rangeText(curRange, "th"), compared: rangeText(cmpRange, "th"), compare_mode: cmp.mode },
      filters: { branches: filter.branchIds.map((id) => branchName.get(id) ?? id), brands: filter.brandIds.map((id) => brandNames.get(id) ?? id), source: df.source, methods: df.bucket, channels: df.channel },
      current: kpiOf(k), compared: kpiOf(kp),
      branches: bTable.slice(0, 25).map((b) => ({ name: branchName.get(b.id) ?? b.id, unmapped: b.id.startsWith("lark:"), collected: r0(b.received), compared_collected: r0(prevBranch.get(b.id)?.received ?? 0), refunds: r0(b.refunds), bills: b.bills, cash: r0(b.byBucket.cash), card: r0(b.byBucket.card), qr: r0(b.byBucket.qr), transfer: r0(b.byBucket.transfer), online: r0(b.byBucket.online), unspecified: r0(b.byBucket.unknown) })),
      banks: banks.slice(0, 10).map((b) => ({ bank: b.bank, total: r0(b.total), card: r0(b.card), qr: r0(b.qr), transfer: r0(b.transfer) })),
      edc_terminals: terminals.slice(0, 12).map((x) => ({ terminal: x.t, amount: r0(x.amount), bills: x.bills.size })),
      channels: channels.map((c) => ({ channel: chanLabel(c.c), collected: r0(c.v), compared: r0(c.p) })),
      revenue_type: revType.slice(0, 8).map((x) => ({ type: x.label, amount: r0(x.v) })),
      refunds_by_branch: refundByBranch.slice(0, 10).map((x) => ({ branch: branchName.get(x.id) ?? x.id, refunds: r0(x.v), rate_pct: x.base ? +((x.v / x.base) * 100).toFixed(2) : null })),
      data_quality: issues.map((i) => ({ issue: i.key, bills: i.n, amount: r0(i.amount) })),
      implied_discount_estimate: { bills: implied.bills.length, amount: r0(implied.amount), note: "Dataverse estimate for historical Lark lines sold below reference price without an entered discount; not included in collected/net" },
      accounting: ops ? { tax_invoices: ops.tax_invoices, credit_notes: ops.credit_notes, tax_requests_pending: ops.tax_requests_pending, cash_shifts: { closed: ops.shifts.closed, open: ops.shifts.open, variance: ops.shifts.variance, short: ops.shifts.short.length }, mdr_rates_set: ops.mdr_rates, edc_registered: ops.edc_terminals } : null,
      freshness: { lark_through: fresh?.lark.last_sale_date ?? null, lark_lag_days: larkLag },
      notes: ["collected = per-bill payments, not bank deposits (no statement connected)", "Lark VAT is estimated 7/107", "Lark has no sale time and no card fees"],
    };
  };

  if (!allowed) return <div className="p-4 sm:p-6"><EmptyState icon={<Landmark size={22} />} title={L("ไม่มีสิทธิ์ดูการเงิน", "No access to Finance", "无财务权限")} body={L("ขอสิทธิ์ “ดูการเงิน” จากผู้ดูแล", "Ask an admin for “View finance”", "请向管理员申请“查看财务”")} /></div>;

  const loading = sales.loading && !sales.orders.length;
  const loadingC = salesC.loading && !salesC.orders.length;
  const cmpLabel = ({ prev: L("ช่วงก่อน", "prev", "上期"), month: L("เดือนก่อน", "last mo.", "上月"), year: L("ปีก่อน", "last yr", "去年"), custom: L("ช่วงที่เลือก", "chosen", "所选") } as Record<string, string>)[cmp.mode];
  // ยอดหลักล้านขึ้นไปแสดงเป็นบาทเต็ม (ไม่มีสตางค์) ไม่ให้ล้นการ์ด — ตัวเลขละเอียดดูได้ในมุมมองตาราง
  const v = (n: number) => (loading ? "…" : Math.abs(n) >= 1_000_000 ? formatInt(Math.round(n)) : formatTHB(n, false));
  const larkLag = fresh?.lark.last_sale_date ? Math.round((Date.now() - +new Date(`${fresh.lark.last_sale_date}T12:00:00+07:00`)) / 86400_000) : null;
  const kpis: { label: string; value: string; delta: number | null; sub: string; icon: React.ReactNode; accent?: "coral" | "lime" | "lavender" | "mint" | "peach"; ink?: boolean; invert?: boolean; onClick: () => void }[] = [
    { label: L("รับชำระตามบิล", "Collected (per bills)", "账单收款"), value: v(k.received), delta: pct(k.received, kp.received), ink: true, icon: <Wallet size={14} />,
      sub: L(`${formatInt(k.bills)} บิล · เฉลี่ย ${formatTHB(k.avgBill, false)}`, `${formatInt(k.bills)} bills · avg ${formatTHB(k.avgBill, false)}`, `${formatInt(k.bills)} 单 · 均 ${formatTHB(k.avgBill, false)}`), onClick: () => openDrill(L("รับชำระตามบิล", "Collected", "收款")) },
    { label: L("คืนเงิน / ยกเลิก", "Refunds / voids", "退款 / 作废"), value: v(k.refunds), delta: pct(k.refunds, kp.refunds), invert: true, icon: <RotateCcw size={14} />, accent: "coral",
      sub: L(`${share(k.refunds, k.received).toFixed(1)}% ของยอดรับชำระ`, `${share(k.refunds, k.received).toFixed(1)}% of collected`, `占收款 ${share(k.refunds, k.received).toFixed(1)}%`), onClick: () => document.getElementById("fin-refunds")?.scrollIntoView({ behavior: "smooth" }) },
    { label: L("สุทธิหลังคืนเงิน", "Net after refunds", "退款后净额"), value: v(k.net), delta: pct(k.net, kp.net), icon: <Coins size={14} />, accent: "lime",
      sub: L("รับชำระ − คืนเงิน/ยกเลิก", "Collected − refunds", "收款 − 退款"), onClick: () => openDrill(L("สุทธิหลังคืนเงิน", "Net", "净额")) },
    { label: L("รอเงินเข้า (ไม่ใช่เงินสด)", "Awaiting settlement", "待到账（非现金）"), value: v(k.nonCash), delta: pct(k.nonCash, kp.nonCash), icon: <Clock size={14} />, accent: "lavender",
      sub: L(`บัตร · QR · โอน · ออนไลน์ = ${share(k.nonCash, k.received).toFixed(0)}% · ยังไม่กระทบยอดธนาคาร`, `Card · QR · transfer · online = ${share(k.nonCash, k.received).toFixed(0)}% · not reconciled`, `刷卡·二维码·转账·线上 = ${share(k.nonCash, k.received).toFixed(0)}% · 未对账`)
        + (exCredit > 0 ? L(` · เครดิตจากการคืน (เปลี่ยนสินค้า) ${v(exCredit)} แยกไว้ ไม่นับเป็นเงินเข้า`, ` · return credit (exchanges) ${v(exCredit)} shown separately, not cash-in`, ` · 退货抵扣 ${v(exCredit)} 单列，不计入收款`) : ""),
      onClick: () => openDrill(L("รับผ่านธนาคาร/แพลตฟอร์ม", "Via bank/platform", "经银行/平台"), (r) => NON_CASH.includes(r.bucket)) },
    { label: L("เงินสด", "Cash", "现金"), value: v(k.cash), delta: pct(k.cash, kp.cash), icon: <Banknote size={14} />, accent: "mint",
      sub: L(`${share(k.cash, k.received).toFixed(1)}% ของยอด · ต้องตรงกับเงินในลิ้นชัก`, `${share(k.cash, k.received).toFixed(1)}% · must match drawer`, `占 ${share(k.cash, k.received).toFixed(1)}% · 需与钱箱一致`), onClick: () => openDrill(L("เงินสด", "Cash", "现金"), (r) => r.bucket === "cash") },
    { label: L("ภาษีขาย (VAT)", "Output VAT", "销项税"), value: v(k.vat), delta: pct(k.vat, kp.vat), icon: <Receipt size={14} />, accent: "peach",
      sub: k.vatEstimated ? L("ยอด Lark = ประมาณการ 7/107 ของราคารวม VAT", "Lark = estimated 7/107 of VAT-inclusive", "Lark = 含税价 7/107 估算") : L("ตามที่บันทึกในบิล POS", "As recorded on POS bills", "按 POS 单据记录"), onClick: () => openDrill(L("ภาษีขาย", "Output VAT", "销项税")) },
  ];
  const th = (key: string, label: string, right = true) => (
    <th className={`px-3 py-2 font-medium whitespace-nowrap cursor-pointer select-none hover:text-ink ${right ? "text-right" : "text-left"}`} onClick={() => setSort((s) => ({ k: key, dir: s.k === key ? (-s.dir as 1 | -1) : key === "name" ? 1 : -1 }))}>
      {label}{sort.k === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</th>
  );
  const Delta = ({ d, invert }: { d: number | null; invert?: boolean }) => d == null ? <span className="text-muted">—</span> : (
    <span className={`inline-flex items-center tnum ${(invert ? d <= 0 : d >= 0) ? "text-ok" : "text-danger"}`}>{d >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(d).toFixed(1)}%</span>
  );
  const sourceOpts = [{ value: "all", label: L("ทุกแหล่ง", "All sources", "全部来源") }, { value: "pos", label: "POS", count: baseCur.filter((o) => o.source !== "lark").length }, { value: "lark", label: L("Lark (ระบบเดิม)", "Lark (legacy)", "Lark（旧系统）"), count: baseCur.filter((o) => o.source === "lark").length }];
  const bucketOpts = BUCKETS.map((b) => ({ value: b, label: bucketLabel(b), amount: payRows(baseCur).filter((r) => r.bucket === b).reduce((s, r) => s + r.amount, 0) })).filter((o) => (o.amount ?? 0) > 0);
  const staffOpts = [...groupSum(baseCur.filter(isCountedSale), staffOf, (o) => o.grand_total).entries()].filter(([id]) => id).map(([id, a]) => ({ value: id, label: empName.get(id) ?? id, amount: a })).sort((a, b) => b.amount - a.amount);
  const chanOpts = [...groupSum(baseCur.filter(isCountedSale), (o) => o.channel || "", (o) => o.grand_total).entries()].map(([c, a]) => ({ value: c, label: chanLabel(c), amount: a })).sort((a, b) => b.amount - a.amount);
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 } };
  const latestPeriod = ops?.periods.length ? ops.periods.reduce((m, p) => (p.period > m ? p.period : m), ops.periods[0].period) : null;
  const prevMonth = (() => { const d = new Date(Date.now() + 7 * 3600_000); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  const closedPrev = ops ? ops.periods.filter((p) => p.period === prevMonth && p.status === "closed").length : 0;
  const posBranches = new Set(current.filter((o) => o.source !== "lark").map((o) => o.branch_id)).size;

  return (
    <div className="p-4 sm:p-6 space-y-5 page-enter">
      {/* ===== หัวหน้า ===== */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 mr-auto">
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2"><Landmark size={22} className="text-brand" />{L("การเงิน", "Finance", "财务")}</h1>
          <p className="text-xs text-muted mt-1">{L("เงินรับชำระตามบิล POS + Lark · แยกวิธีรับเงิน ธนาคาร สาขา ช่องทาง · เทียบช่วงก่อนหน้า", "Collections from POS + Lark bills · by method, bank, branch, channel · vs previous period", "POS + Lark 账单收款 · 按方式、银行、门店、渠道 · 对比上期")}</p>
        </div>
        <div data-guide="fin-view-switch" className="w-full sm:w-auto order-last sm:order-none">
          <Segmented size="sm" value={fv.view} onChange={(v) => setFv((x) => ({ ...x, view: v }))} options={[
            { value: "overview", label: <span className="inline-flex items-center gap-1"><LayoutDashboard size={13} />{L("ภาพรวม", "Overview", "概览")}</span> },
            { value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Tables", "表格")}</span> }]} />
        </div>
        <div data-guide="fin-freshness" className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          {fresh ? <>
            <span className="h-8 px-2.5 rounded-full bg-surface border border-line inline-flex items-center gap-1.5" title={L("บิล POS ล่าสุด", "Last POS bill", "最新 POS 单据")}><span className="w-1.5 h-1.5 rounded-full bg-ok animate-pulse" />POS <span className="text-muted">{ago(fresh.pos.last_order_at)}</span></span>
            <span className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 border ${larkLag != null && larkLag > 2 ? "bg-warn/10 border-warn/30" : "bg-surface border-line"}`}
              title={[L(`ดึงล่าสุด ${ago(fresh.lark.pulled_at)}`, `Pulled ${ago(fresh.lark.pulled_at)}`, `最近拉取 ${ago(fresh.lark.pulled_at)}`), larkLag != null && larkLag > 2 ? L(`ยอด Lark ขาด ${larkLag} วัน — ตัวเลขช่วงล่าสุดยังไม่ครบ`, `Lark is ${larkLag} days behind`, `Lark 落后 ${larkLag} 天`) : "", fresh.lark.last_error ?? ""].filter(Boolean).join("\n")}>
              <Database size={12} className="text-muted" />Lark <span className="text-muted">{L("ถึง", "thru", "至")} {fresh.lark.last_sale_date ?? "—"}</span></span>
          </> : null}
          <button onClick={() => setNonce((n) => n + 1)} className="h-8 px-2.5 rounded-full bg-surface border border-line inline-flex items-center gap-1.5 hover:border-ink/40">
            <RefreshCw size={12} className={sales.loading || salesC.loading ? "animate-spin" : ""} />{sales.loading || salesC.loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("รีเฟรช", "Refresh", "刷新")}</button>
          <details data-guide="fin-excel" className="relative">
            <summary className="list-none h-8 px-2.5 rounded-full bg-ink text-surface inline-flex items-center gap-1.5 cursor-pointer"><Download size={12} />Excel<ChevronDown size={12} /></summary>
            <div className="absolute right-0 mt-1 z-20 w-56 rounded-xl border border-line bg-surface shadow-card p-1 text-[12.5px]">
              <button onClick={exportBranches} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2">{L("สรุปรายสาขา", "By branch", "按门店")}</button>
              <button onClick={exportDaily} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2">{L("สรุปรายวัน", "By day", "按日")}</button>
              <button onClick={exportPayments} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2">{L(`รายการรับชำระทุกบิล (${formatInt(rows.length)})`, `All payments (${formatInt(rows.length)})`, `全部收款（${formatInt(rows.length)}）`)}</button>
              {sheet.can ? <div data-guide="open-in-sheet" className="border-t border-line mt-1 pt-1">
                <p className="px-3 pt-1 pb-0.5 text-[10.5px] text-muted inline-flex items-center gap-1">{sheet.opening ? <Loader2 size={11} className="animate-spin" /> : <Sheet size={11} />}{L("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开")}</p>
                <button disabled={sheet.opening || !bTable.length} onClick={() => { const x = xBranches(); void sheet.open(x.title, x.columns, x.rows, "/admin/finance"); }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2 disabled:opacity-40">{L("สรุปรายสาขา", "By branch", "按门店")}</button>
                <button disabled={sheet.opening || !daily.length} onClick={() => { const x = xDaily(); void sheet.open(x.title, x.columns, x.rows, "/admin/finance"); }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2 disabled:opacity-40">{L("สรุปรายวัน", "By day", "按日")}</button>
                <button disabled={sheet.opening || !rows.length} onClick={() => { const x = xPayments(); void sheet.open(x.title, x.columns, x.rows, "/admin/finance"); }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2 disabled:opacity-40">{L(`รายการรับชำระทุกบิล (${formatInt(rows.length)})`, `All payments (${formatInt(rows.length)})`, `全部收款（${formatInt(rows.length)}）`)}</button>
              </div> : null}
            </div>
          </details>
        </div>
      </div>

      {/* ===== ตัวกรองแถวเดียว ===== */}
      <FilterBar value={filter} onChange={setFilter} branches={scope.branches} brands={scope.brands} hideDims={["salespersonIds", "paymentMethods", "channels"]} hideViews
        extra={<>
          <DropdownFilter single label={L("แหล่งข้อมูล", "Source", "来源")} icon={<Database size={13} />} options={sourceOpts} selected={df.source === "all" ? [] : [df.source]} onChange={(x) => setDf({ ...df, source: (x[0] as DF["source"]) ?? "all" })} allLabel={L("ทุกแหล่ง", "All", "全部")} />
          <DropdownFilter label={L("วิธีรับเงิน", "Method", "收款方式")} icon={<CreditCard size={13} />} options={bucketOpts} selected={df.bucket} onChange={(x) => setDf({ ...df, bucket: x })} allLabel={L("ทั้งหมด", "All", "全部")} />
          <DropdownFilter label={L("ช่องทาง", "Channel", "渠道")} icon={<Store size={13} />} options={chanOpts} selected={df.channel} onChange={(x) => setDf({ ...df, channel: x })} allLabel={L("ทั้งหมด", "All", "全部")} />
          <DropdownFilter label={L("พนักงานรับเงิน", "Cashier", "收银员")} icon={<UserRound size={13} />} options={staffOpts} selected={df.staff} onChange={(x) => setDf({ ...df, staff: x })} allLabel={L("ทุกคน", "Everyone", "全部")} />
          <PageViews<FinState> report="finance" state={viewState} onApply={applyState} shareButton normalize={(x) => ({ ...x, filter: x.filter?.range === "custom" ? x.filter : { ...x.filter, from: null, to: null } })} defaultLabel={L("ค่าเริ่มต้น (30 วัน)", "Default (30 days)", "默认（30 天）")} />
        </>} />

      {sales.error || salesC.error ? <Card className="p-4 text-sm text-danger flex items-center gap-2"><AlertTriangle size={16} />{sales.error || salesC.error}</Card> : null}

      <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface2/60 px-4 py-2.5 text-[12px] text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        <span>{L("“รับชำระ” คือยอดที่ลูกค้าจ่ายตามบิล ยังไม่ใช่เงินเข้าบัญชีจริง — ระบบยังไม่ได้เชื่อม statement ธนาคาร/รายงานปิดยอด EDC · ยอด Lark ไม่มีเวลาขายและไม่มีค่าธรรมเนียม",
          "“Collected” = what customers paid per bill, not money in the bank yet — bank statements / EDC settlement aren't connected · Lark has no sale time or fees",
          "“收款”为账单金额，并非实际到账 — 尚未对接银行流水 / EDC 结算 · Lark 无销售时间与手续费")}</span>
      </div>

      {/* ===== KPI ===== */}
      <div data-guide="fin-kpis" className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        {kpis.map((x, i) => (
          <button key={i} type="button" onClick={x.onClick} className="text-left rounded-[22px] hover:ring-2 hover:ring-brand/30 transition" title={L("กดเพื่อดูว่าตัวเลขมาจากไหน", "Click to see where this comes from", "点击查看来源")}>
            <KpiTile label={x.label} value={x.value} delta={x.invert && x.delta != null ? -x.delta : x.delta} sub={x.sub} accent={x.accent} variant={x.ink ? "ink" : "plain"} icon={x.icon} />
          </button>
        ))}
      </div>

      {fv.view === "table" ? (
        <FinanceTables L={L} tab={fv.tab} onTab={(t) => setFv((x) => ({ ...x, tab: t }))} mode={fv.mode} onMode={(m) => setFv((x) => ({ ...x, mode: m }))}
          rows={rows} prevRows={prevRows} refunds={refunds} range={curRange} cmpLabel={cmpLabel} loading={loading}
          rates={edc.rates} terminals={edc.terminals} edcLoaded={edc.loaded} shiftDays={df.source === "lark" ? [] : ops?.shift_days ?? []}
          branchName={(id) => branchName.get(id) ?? id} chanLabel={chanLabel} bucketLabel={bucketLabel} payLabel={payLabel} personName={(id) => empName.get(id) ?? id}
          onDrill={(t, f, start) => openDrill(t, f, start)} onBill={setBill} />
      ) : <>
      {/* ===== นักวิเคราะห์ AI ===== */}
      <div data-guide="fin-ai"><FinanceAI L={L} lang={locale} disabled={loading || !rows.length} sig={`${+filter.from}|${+filter.to}|${filter.branchIds.join()}|${filter.brandIds.join()}|${JSON.stringify(df)}|${JSON.stringify(cmp)}|${rows.length}|${prevRows.length}`} summary={aiSummary} /></div>

      {/* ===== เทียบผลประกอบการ ===== */}
      <div data-guide="fin-compare"><FinanceCompare L={L} locale={locale} loading={loading || loadingC} mode={cmp} onMode={setCmp}
        cur={{ k, rows, refunds, range: curRange }} cmp={{ k: kp, rows: prevRows, refunds: prevRefunds, range: cmpRange }}
        bucketLabel={bucketLabel} branchName={(id) => branchName.get(id) ?? id} chanLabel={chanLabel} onDrill={(t, f) => openDrill(t, f)} /></div>

      {!loading && !rows.length && !sales.error ? (
        <Card className="p-8"><EmptyState icon={<Wallet size={22} />} title={L("ไม่มียอดรับชำระในช่วงนี้", "No collections in this period", "此期间无收款")} body={L("ลองขยายช่วงวันที่หรือล้างตัวกรอง", "Try a wider date range or clear filters", "请扩大日期范围或清除筛选")} /></Card>
      ) : null}

      {/* ===== เงินมาทางไหน + แนวโน้ม ===== */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card data-guide="fin-mix" className="p-4">
          <p className="font-semibold text-[14px]">{L("เงินมาทางไหน", "How money came in", "收款方式")}</p>
          <p className="text-[11.5px] text-muted mb-2">{L("สัดส่วนยอดรับชำระตามวิธีรับเงิน · กดเพื่อดูที่มา", "Share by payment method · click to drill", "按收款方式占比 · 点击查看")}</p>
          <div className="flex items-center gap-3">
            <div className="relative w-[150px] h-[150px] shrink-0">
              <ResponsiveContainer><PieChart><Pie data={mix} dataKey="v" nameKey="b" innerRadius={48} outerRadius={70} paddingAngle={1.5} stroke="none" onClick={(d: { b?: Bucket }) => d.b && openDrill(bucketLabel(d.b), (r) => r.bucket === d.b)}>
                {mix.map((m) => <Cell key={m.b} fill={BUCKET_COLOR[m.b]} className="cursor-pointer" />)}</Pie>
                <Tooltip {...tip} formatter={(val: number, _n, p: { payload?: { b: Bucket } }) => [formatTHB(val, false), bucketLabel(p.payload?.b ?? "")]} /></PieChart></ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none text-center"><div><p className="text-[10px] text-muted">{L("รวม", "Total", "合计")}</p><p className="text-[13px] font-semibold tnum">{formatCompact(k.received)}</p></div></div>
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              {mix.map((m) => (
                <button key={m.b} onClick={() => openDrill(bucketLabel(m.b), (r) => r.bucket === m.b)} className="w-full flex items-center gap-2 text-[12px] rounded-lg px-1.5 py-1 hover:bg-surface2 text-left">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: BUCKET_COLOR[m.b] }} />
                  <span className="flex-1 truncate">{bucketLabel(m.b)}</span>
                  <span className="tnum text-muted">{share(m.v, k.received).toFixed(1)}%</span>
                  <span className="tnum font-medium w-[72px] text-right">{formatCompact(m.v)}</span>
                  <span className="w-[54px] text-right text-[11px]"><Delta d={pct(m.v, m.p)} /></span>
                </button>
              ))}
            </div>
          </div>
        </Card>
        <Card className="p-4 xl:col-span-2">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="mr-auto"><p className="font-semibold text-[14px]">{L("รับชำระตามเวลา แยกวิธีรับเงิน", "Collections over time by method", "按时间与方式收款")}</p>
              <p className="text-[11.5px] text-muted">{L("ชี้เพื่อดูยอดแต่ละวิธี · กดจุดเพื่อเจาะวันนั้น", "Hover for each method · click to drill", "悬停查看 · 点击下钻")}</p></div>
            <Segmented value={gran} onChange={setGran} options={[{ value: "day", label: L("วัน", "Day", "日") }, { value: "week", label: L("สัปดาห์", "Week", "周") }, { value: "month", label: L("เดือน", "Month", "月") }]} />
          </div>
          <div className="h-[230px]">
            <ResponsiveContainer>
              <AreaChart data={trend} margin={{ left: 0, right: 8, top: 6 }} onClick={(e: { activeLabel?: string }) => { const key = e?.activeLabel; if (key) openDrill(String(key), (r) => keyOf(r.day) === key); }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
                <XAxis dataKey="key" tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(s: string) => (gran === "month" ? s : s.slice(5))} minTickGap={18} />
                <YAxis tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(n: number) => formatCompact(n)} width={52} />
                <Tooltip {...tip} formatter={(val: number, name: string) => [formatTHB(val, false), bucketLabel(name)]} />
                {trendBuckets.map((b) => <Area key={b} type="monotone" dataKey={b} stackId="1" stroke={BUCKET_COLOR[b]} fill={BUCKET_COLOR[b]} fillOpacity={0.55} strokeWidth={1.5} />)}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ===== ธนาคาร + เครื่อง EDC ===== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><Landmark size={15} className="text-muted" />{L("ธนาคารที่รับเงิน", "Receiving banks", "收款银行")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L("บัตร · QR · โอน รวมชื่อที่สะกดต่างกัน (kbank / กสิกร / THQRKBANK → KBank) · — = บันทึกไม่ครบ", "Card · QR · transfer · different spellings merged (kbank / Kasikorn / THQRKBANK → KBank) · — = not recorded", "刷卡·二维码·转账 · 合并不同写法（kbank / 开泰 / THQRKBANK → KBank）· — = 未记录")}</p>
          <div className="space-y-2">
            {banks.slice(0, 10).map((b) => {
              const max = banks[0]?.total || 1;
              return (
                <button key={b.bank} onClick={() => openDrill(`${L("ธนาคาร", "Bank", "银行")} ${b.bank}`, (r) => (r.bucket === "card" || r.bucket === "qr" || r.bucket === "transfer") && (r.bank ?? "—") === b.bank)} className="w-full text-left group">
                  <div className="flex items-center justify-between text-[12px] mb-1"><span className={`font-medium ${b.bank === "—" ? "text-muted" : ""}`}>{b.bank === "—" ? L("ไม่ระบุธนาคาร", "Bank not recorded", "未记录银行") : b.bank}</span>
                    <span className="tnum"><span className="text-muted mr-2">{formatInt(b.bills.size)} {L("บิล", "bills", "单")}</span>{formatTHB(b.total, false)}</span></div>
                  <div className="h-2.5 rounded-full bg-surface2 overflow-hidden flex group-hover:ring-1 group-hover:ring-brand/30" style={{ width: `${Math.max(4, (b.total / max) * 100)}%` }}>
                    {(["card", "qr", "transfer"] as const).map((x) => b[x] > 0 ? <span key={x} title={`${bucketLabel(x)} ${formatTHB(b[x], false)}`} style={{ width: `${(b[x] / b.total) * 100}%`, background: BUCKET_COLOR[x] }} /> : null)}
                  </div>
                </button>
              );
            })}
            {!banks.length ? <p className="text-sm text-muted py-6 text-center">{L("ไม่มียอดผ่านธนาคาร", "No bank payments", "无银行收款")}</p> : null}
          </div>
          <div className="flex gap-3 mt-3 text-[11px] text-muted">{(["card", "qr", "transfer"] as const).map((x) => <span key={x} className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: BUCKET_COLOR[x] }} />{bucketLabel(x)}</span>)}</div>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><CreditCard size={15} className="text-muted" />{L("เครื่องรับบัตร (EDC)", "Card terminals (EDC)", "刷卡机 (EDC)")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L("ยอดรูดบัตรตามชื่อเครื่องที่บันทึกในระบบเดิม · ใช้เทียบกับรายงานปิดยอดของธนาคาร", "Card sales by terminal name recorded in legacy · compare with bank settlement reports", "按旧系统记录的终端统计 · 用于与银行结算核对")}</p>
          {terminals.length ? (
            <div className="overflow-auto max-h-[300px]">
              <table className="w-full text-[12.5px]">
                <thead className="text-[11px] text-muted sticky top-0 bg-surface"><tr><th className="text-left font-medium py-1.5">{L("เครื่อง", "Terminal", "终端")}</th><th className="text-left font-medium">{L("เจ้าของ", "Owner", "所属")}</th><th className="text-right font-medium">{L("บิล", "Bills", "单数")}</th><th className="text-right font-medium">{L("ยอด", "Amount", "金额")}</th><th className="text-right font-medium">%</th></tr></thead>
                <tbody className="divide-y divide-line/60">
                  {terminals.map((x) => (
                    <tr key={x.t} className="hover:bg-surface2/60 cursor-pointer" onClick={() => openDrill(`EDC ${x.t}`, (r) => r.terminal === x.t)}>
                      <td className="py-1.5 font-mono text-[12px]" translate="no">{x.t}</td><td className="text-muted">{terminalOwner(x.t) ?? "—"}</td>
                      <td className="text-right tnum">{formatInt(x.bills.size)}</td><td className="text-right tnum font-medium">{formatTHB(x.amount, false)}</td>
                      <td className="text-right tnum text-muted">{share(x.amount, k.byBucket.card).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {cardNoTerminal > 0 ? <p className="text-[11px] text-warn mt-2">{L(`ยอดบัตร Lark ที่ไม่ระบุเครื่อง ${formatTHB(cardNoTerminal, false)}`, `Lark card sales with no terminal ${formatTHB(cardNoTerminal, false)}`, `Lark 未注明终端的刷卡 ${formatTHB(cardNoTerminal, false)}`)}</p> : null}
            </div>
          ) : <p className="text-sm text-muted py-6 text-center">{L("ไม่มีข้อมูลเครื่อง EDC ในช่วงนี้", "No terminal data in this period", "此期间无终端数据")}</p>}
        </Card>
      </div>

      {/* ===== รายสาขา ===== */}
      <Card data-guide="fin-branches" className="overflow-hidden">
        <div className="px-4 pt-4 pb-2 flex flex-wrap items-center gap-2">
          <div className="mr-auto"><p className="font-semibold text-[14px] flex items-center gap-1.5"><Store size={15} className="text-muted" />{L("รายสาขา", "By branch", "按门店")}</p>
            <p className="text-[11.5px] text-muted">{L("กดหัวคอลัมน์เพื่อเรียง · กดแถวเพื่อเจาะดูที่มา", "Click headers to sort · click a row to drill", "点击表头排序 · 点击行下钻")}</p></div>
          <button onClick={exportBranches} className="h-8 px-3 rounded-lg border border-line text-xs inline-flex items-center gap-1.5 hover:border-ink/40"><Download size={12} />Excel</button>
          <OpenInSheetButton size="xs" source="/admin/finance" build={xBranches} disabled={!bTable.length} />
        </div>
        <div className="overflow-auto max-h-[520px]">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface2 text-[11px] text-muted sticky top-0 z-10"><tr>
              {th("name", L("สาขา", "Branch", "门店"), false)}{th("bills", L("บิล", "Bills", "单数"))}
              {bCols.map((b) => <th key={b} className="px-3 py-2 font-medium text-right whitespace-nowrap cursor-pointer hover:text-ink" onClick={() => setSort((s) => ({ k: b, dir: s.k === b ? (-s.dir as 1 | -1) : -1 }))}>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: BUCKET_COLOR[b] }} />{bucketLabel(b)}{sort.k === b ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</span></th>)}
              {th("received", L("รับชำระ", "Collected", "收款"))}{th("refunds", L("คืนเงิน", "Refunds", "退款"))}{th("net", L("สุทธิ", "Net", "净额"))}
              <th className="px-3 py-2 font-medium text-right">{L("สัดส่วน", "Share", "占比")}</th><th className="px-3 py-2 font-medium text-right whitespace-nowrap">{L("เทียบ", "vs", "对比")} {cmpLabel}</th>
            </tr></thead>
            <tbody className="divide-y divide-line/60">
              {bTable.map((x) => (
                <tr key={x.id} className="hover:bg-surface2/60 cursor-pointer" onClick={() => openDrill(branchName.get(x.id) ?? x.id, (r) => r.branch === x.id, [{ dim: "branch", value: x.id, label: branchName.get(x.id) ?? x.id }])}>
                  <td className="px-3 py-2 font-medium max-w-[220px] truncate" translate="no">{branchName.get(x.id) ?? x.id}{x.id.startsWith("lark:") ? <span className="ml-1.5 text-[10px] text-warn">{L("ยังไม่จับคู่", "unmapped", "未匹配")}</span> : null}</td>
                  <td className="px-3 py-2 text-right tnum">{formatInt(x.bills)}</td>
                  {bCols.map((b) => <td key={b} className={`px-3 py-2 text-right tnum ${x.byBucket[b] ? "" : "text-muted/50"}`}>{x.byBucket[b] ? formatCompact(x.byBucket[b]) : "—"}</td>)}
                  <td className="px-3 py-2 text-right tnum font-semibold">{formatTHB(x.received, false)}</td>
                  <td className={`px-3 py-2 text-right tnum ${x.refunds ? "text-danger" : "text-muted/50"}`}>{x.refunds ? `−${formatCompact(x.refunds)}` : "—"}</td>
                  <td className="px-3 py-2 text-right tnum">{formatTHB(x.net, false)}</td>
                  <td className="px-3 py-2 text-right tnum text-muted">{share(x.received, k.received).toFixed(1)}%</td>
                  <td className="px-3 py-2 text-right text-[11.5px]"><Delta d={pct(x.received, x.prev)} /></td>
                </tr>
              ))}
            </tbody>
            {bTable.length > 1 ? <tfoot className="bg-surface2/70 font-semibold sticky bottom-0"><tr>
              <td className="px-3 py-2">{L(`รวม ${bTable.length} สาขา`, `Total ${bTable.length} branches`, `合计 ${bTable.length} 家`)}</td><td className="px-3 py-2 text-right tnum">{formatInt(k.bills)}</td>
              {bCols.map((b) => <td key={b} className="px-3 py-2 text-right tnum">{formatCompact(k.byBucket[b])}</td>)}
              <td className="px-3 py-2 text-right tnum">{formatTHB(k.received, false)}</td><td className="px-3 py-2 text-right tnum text-danger">−{formatCompact(k.refunds)}</td>
              <td className="px-3 py-2 text-right tnum">{formatTHB(k.net, false)}</td><td className="px-3 py-2 text-right">100%</td><td className="px-3 py-2 text-right text-[11.5px]"><Delta d={pct(k.received, kp.received)} /></td>
            </tr></tfoot> : null}
          </table>
          {!bTable.length ? <p className="text-sm text-muted py-10 text-center">{loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("ไม่มีข้อมูล", "No data", "无数据")}</p> : null}
        </div>
      </Card>

      {/* ===== ช่องทาง · ประเภทรายได้ · คืนเงิน ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="font-semibold text-[14px]">{L("ช่องทางขาย", "Sales channels", "销售渠道")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L("แพลตฟอร์มออนไลน์ = เงินเข้าตามรอบโอนของแพลตฟอร์ม", "Marketplaces pay out on their own cycle", "电商平台按其结算周期打款")}</p>
          <div className="space-y-2">{channels.map((c) => (
            <button key={c.c} onClick={() => openDrill(chanLabel(c.c), (r) => r.channel === c.c)} className="w-full text-left">
              <div className="flex items-center justify-between text-[12px] mb-1"><span>{chanLabel(c.c)}</span><span className="tnum"><span className="text-[11px] mr-2"><Delta d={pct(c.v, c.p)} /></span>{formatTHB(c.v, false)}</span></div>
              <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand/70" style={{ width: `${share(c.v, channels[0]?.v || 1)}%` }} /></div>
            </button>))}</div>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><Layers size={15} className="text-muted" />{L("ประเภทรายได้", "Revenue type", "收入类型")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L("ขายสินค้า vs บริการติดตั้ง/ค่าเดินทาง/B2B (ตามรายการในบิล)", "Products vs installation/travel/B2B (per line)", "商品与安装/上门/B2B（按明细）")}</p>
          <div className="space-y-2">{revType.slice(0, 8).map((x) => {
            const tot = revType.reduce((s, y) => s + Math.max(0, y.v), 0) || 1;
            return (<div key={x.label}>
              <div className="flex items-center justify-between text-[12px] mb-1"><span className="truncate mr-2">{x.label}</span><span className="tnum"><span className="text-muted mr-2">{share(Math.max(0, x.v), tot).toFixed(1)}%</span>{formatTHB(x.v, false)}</span></div>
              <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-[#2BB8A6]/70" style={{ width: `${share(Math.max(0, x.v), revType[0]?.v || 1)}%` }} /></div>
            </div>);
          })}{!revType.length ? <p className="text-sm text-muted text-center py-6">—</p> : null}</div>
        </Card>
        <Card className="p-4" id="fin-refunds">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><RotateCcw size={15} className="text-muted" />{L("คืนเงิน / ยกเลิก รายสาขา", "Refunds / voids by branch", "按门店退款 / 作废")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L(`รวม ${formatTHB(k.refunds, false)} · Lark = บิลคืนสินค้า · POS = เอกสารคืน/ยกเลิก/ลดหนี้`, `Total ${formatTHB(k.refunds, false)} · Lark = return bills · POS = return/void/credit note docs`, `合计 ${formatTHB(k.refunds, false)} · Lark = 退货单 · POS = 退货/作废/贷项`)}</p>
          <div className="space-y-1.5">{refundByBranch.slice(0, 8).map((x) => (
            <button key={x.id} onClick={() => setDrill({ title: L(`คืนเงิน · ${branchName.get(x.id) ?? x.id}`, `Refunds · ${branchName.get(x.id) ?? x.id}`, `退款 · ${branchName.get(x.id) ?? x.id}`), start: [], orders: refunds.filter((r) => r.branch === x.id && r.o).map((r) => ({ ...r.o!, status: "completed", grand_total: r.amount })) as Order[] })}
              className="w-full flex items-center gap-2 text-[12px] rounded-lg px-1.5 py-1 hover:bg-surface2 text-left">
              <span className="flex-1 truncate" translate="no">{branchName.get(x.id) ?? x.id}</span>
              <span className={`tnum text-[11px] ${share(x.v, x.base) > 10 ? "text-danger font-semibold" : "text-muted"}`}>{x.base ? `${share(x.v, x.base).toFixed(1)}%` : "—"}</span>
              <span className="tnum font-medium text-danger w-[80px] text-right">−{formatCompact(x.v)}</span>
            </button>))}
            {!refundByBranch.length ? <p className="text-sm text-muted text-center py-6">{L("ไม่มีการคืนเงินในช่วงนี้", "No refunds in this period", "此期间无退款")}</p> : null}
          </div>
        </Card>
      </div>

      {/* ===== งานบัญชี + ต้องตรวจสอบ ===== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><FileText size={15} className="text-muted" />{L("งานบัญชี", "Accounting", "会计事项")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L(`เอกสารจาก POS เท่านั้น (Lark ไม่มีข้อมูลนี้) · POS ขายแล้ว ${posBranches} สาขาในช่วงนี้`, `POS documents only (Lark has none) · ${posBranches} branches sold on POS this period`, `仅 POS 单据（Lark 无此数据）· 本期 ${posBranches} 家门店使用 POS`)}</p>
          {opsErr ? <p className="text-sm text-danger">{opsErr}</p> : !ops ? <p className="text-sm text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <OpsTile icon={<Receipt size={14} />} label={L("ใบกำกับภาษีที่ออก", "Tax invoices issued", "已开发票")} value={formatInt(ops.tax_invoices.n)}
                sub={L(`${formatTHB(ops.tax_invoices.amount, false)} · VAT ${formatTHB(ops.tax_invoices.vat, false)}${ops.tax_invoices.cancelled ? ` · ยกเลิก ${ops.tax_invoices.cancelled}` : ""}`, `${formatTHB(ops.tax_invoices.amount, false)} · VAT ${formatTHB(ops.tax_invoices.vat, false)}${ops.tax_invoices.cancelled ? ` · ${ops.tax_invoices.cancelled} cancelled` : ""}`, `${formatTHB(ops.tax_invoices.amount, false)} · 税额 ${formatTHB(ops.tax_invoices.vat, false)}${ops.tax_invoices.cancelled ? ` · 作废 ${ops.tax_invoices.cancelled}` : ""}`)} />
              <OpsTile icon={<Clock size={14} />} label={L("คำขอใบกำกับค้าง", "Pending invoice requests", "待开发票申请")} value={formatInt(ops.tax_requests_pending)} warn={ops.tax_requests_pending > 0} sub={L("รอออกใบกำกับภาษีเต็มรูป", "Awaiting full tax invoice", "待开具正式发票")} />
              <OpsTile icon={<RotateCcw size={14} />} label={L("ใบลดหนี้", "Credit notes", "贷项通知单")} value={formatInt(ops.credit_notes.n)} sub={L(`${formatTHB(ops.credit_notes.amount, false)} · VAT ${formatTHB(ops.credit_notes.vat, false)}`, `${formatTHB(ops.credit_notes.amount, false)} · VAT ${formatTHB(ops.credit_notes.vat, false)}`, `${formatTHB(ops.credit_notes.amount, false)} · 税 ${formatTHB(ops.credit_notes.vat, false)}`)} />
              <OpsTile icon={<CalendarCheck size={14} />} label={L("ปิดงวดบัญชี", "Period close", "会计期间结账")} value={latestPeriod ?? "—"} warn={posBranches > 0 && closedPrev < posBranches}
                sub={L(`เดือน ${prevMonth} ปิดแล้ว ${closedPrev}/${posBranches || "—"} สาขา`, `${prevMonth}: ${closedPrev}/${posBranches || "—"} branches closed`, `${prevMonth}：已结 ${closedPrev}/${posBranches || "—"} 家`)} />
              <OpsTile icon={<Banknote size={14} />} label={L("เงินสดขาด/เกิน (ปิดกะ)", "Cash over/short (shifts)", "现金长短款（交班）")} value={formatTHB(ops.shifts.variance, false)} warn={ops.shifts.short.length > 0}
                sub={L(`ปิดกะ ${ops.shifts.closed} · ขาด ${ops.shifts.short.length} · เกิน ${ops.shifts.over} · เปิดค้าง ${ops.shifts.open}`, `${ops.shifts.closed} closed · ${ops.shifts.short.length} short · ${ops.shifts.over} over · ${ops.shifts.open} open`, `已交 ${ops.shifts.closed} · 短 ${ops.shifts.short.length} · 长 ${ops.shifts.over} · 未交 ${ops.shifts.open}`)} />
              <OpsTile icon={<CreditCard size={14} />} label={L("ค่าธรรมเนียมบัตร (MDR)", "Card fees (MDR)", "刷卡手续费 (MDR)")} value={k.feeKnown ? formatTHB(k.fee, false) : L("ยังไม่มี", "None yet", "暂无")} warn={!ops.mdr_rates}
                sub={!ops.mdr_rates ? L(`ยังไม่ได้ตั้งอัตรา MDR · ทะเบียน EDC ${ops.edc_terminals} เครื่อง — ตั้งที่หน้ารับชำระ`, `MDR rates not set · ${ops.edc_terminals} EDC registered — set in Payments`, `未设置 MDR 费率 · 已登记 ${ops.edc_terminals} 台 — 在收款页设置`)
                  : L(`บันทึกจริงจากบิล POS ${formatTHB(k.feeKnown, false)} · อัตรา ${ops.mdr_rates} รายการ`, `Recorded on POS bills of ${formatTHB(k.feeKnown, false)} · ${ops.mdr_rates} rates`, `POS 实记 ${formatTHB(k.feeKnown, false)} · ${ops.mdr_rates} 个费率`)} />
            </div>
          )}
          {ops?.shifts.short.length ? (
            <div className="mt-3 rounded-xl border border-danger/25 bg-danger/[0.04] p-2.5 text-[12px] space-y-1">
              <p className="font-medium text-danger">{L("กะที่เงินสดขาด", "Shifts with cash short", "现金短款的班次")}</p>
              {ops.shifts.short.slice(0, 5).map((s) => <p key={s.shift_no} className="flex justify-between"><span translate="no">{branchName.get(s.branch_id) ?? s.branch_id} · {s.shift_no}</span><span className="tnum text-danger">{formatTHB(s.variance, false)}</span></p>)}
            </div>
          ) : null}
        </Card>
        <Card data-guide="fin-review" className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><AlertTriangle size={15} className="text-warn" />{L("ต้องตรวจสอบ", "Needs review", "待核查")}</p>
          <p className="text-[11.5px] text-muted mb-3">{L("ข้อมูลการชำระที่บันทึกไม่ครบ — ทำให้กระทบยอดกับธนาคารไม่ได้ · กดเพื่อดูบิล", "Incomplete payment records — can't reconcile with the bank · click to see bills", "付款记录不完整 — 无法与银行对账 · 点击查看单据")}</p>
          <div className="space-y-2">
            {issues.map((i) => {
              const label = ({
                no_method: [L("ไม่ระบุวิธีชำระ", "No payment method", "未注明支付方式"), L("ระบบเดิมไม่ได้บันทึกว่าจ่ายด้วยอะไร", "Legacy didn't record how it was paid", "旧系统未记录支付方式")],
                no_bank: [L("บัตร/QR/โอน ไม่ระบุธนาคาร", "Card/QR/transfer without bank", "刷卡/二维码/转账未注明银行"), L("ช่องธนาคารว่าง หรือกรอกเป็นคำอื่น เช่น “ทำแล้ว”", "Bank field empty or filled with other text, e.g. “done”", "银行栏为空或填写了其他文字（如“已完成”）")],
                pos_no_ref: [L("POS: บัตร/โอน ไม่มีเลขอ้างอิง", "POS: card/transfer without reference", "POS：刷卡/转账无参考号"), L("ไม่มีเลขอนุมัติ/เลขอ้างอิง จับคู่ statement ไม่ได้", "No approval/reference no.", "无授权/参考号")],
                unmapped_place: [L("ร้าน Lark ที่ยังไม่จับคู่สาขา", "Lark stores not mapped to a branch", "未匹配门店的 Lark 店铺"), L("ยอดนี้ไม่ลงสาขาใดในระบบ", "These sales don't belong to any branch yet", "此销售未归属任何门店")],
              } as Record<string, [string, string]>)[i.key];
              return (
                <button key={i.key} onClick={() => setDrill({ title: label[0], start: [], orders: ordersOf(i.rows) })} className="w-full flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:border-warn/50 hover:bg-warn/[0.04] text-left">
                  <span className="w-8 h-8 rounded-full bg-warn/12 text-warn grid place-items-center shrink-0"><AlertTriangle size={14} /></span>
                  <span className="flex-1 min-w-0"><span className="block text-[12.5px] font-medium">{label[0]}</span><span className="block text-[11px] text-muted">{label[1]}</span></span>
                  <span className="text-right"><span className="block tnum text-[12.5px] font-semibold">{formatTHB(i.amount, false)}</span><span className="block text-[11px] text-muted tnum">{formatInt(i.n)} {L("บิล", "bills", "单")} · {share(i.amount, k.received).toFixed(1)}%</span></span>
                </button>
              );
            })}
            {implied.bills.length ? (
              <button onClick={() => setDrill({ title: L("ส่วนลดแฝงในราคา", "Implied discounts", "隐性折扣"), start: [], orders: implied.bills })} className="w-full flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:border-warn/50 hover:bg-warn/[0.04] text-left">
                <span className="w-8 h-8 rounded-full bg-warn/12 text-warn grid place-items-center shrink-0"><Info size={14} /></span>
                <span className="flex-1 min-w-0"><span className="block text-[12.5px] font-medium">{L("ส่วนลดแฝงในราคา (ประมาณ)", "Implied discounts (estimate)", "隐性折扣（估算）")}</span>
                  <span className="block text-[11px] text-muted">{L("ขายต่ำกว่าราคาอ้างอิงโดยไม่ได้กรอกส่วนลด — ค่าประมาณจาก Dataverse สำหรับยอด Lark ย้อนหลัง", "Sold below reference price without an entered discount — Dataverse estimate for historical Lark sales", "低于参考价且未录入折扣 — Dataverse 对 Lark 历史数据的估算")}</span></span>
                <span className="text-right"><span className="block tnum text-[12.5px] font-semibold">~{formatTHB(implied.amount, false)}</span><span className="block text-[11px] text-muted tnum">{formatInt(implied.bills.length)} {L("บิล", "bills", "单")}</span></span>
              </button>
            ) : null}
            {!issues.length && !implied.bills.length && !loading ? <p className="text-sm text-ok text-center py-6">{L("ข้อมูลการชำระครบถ้วนในช่วงนี้", "Payment records are complete", "付款记录完整")}</p> : null}
            <div className="rounded-xl bg-surface2/70 px-3 py-2.5 text-[11.5px] text-muted flex gap-2"><Link2 />
              <span>{L("ยังไม่ได้เชื่อม: statement ธนาคาร · รายงานปิดยอด EDC (MID/TID) · รอบโอนเงินของ Shopee/Lazada — เมื่อเชื่อมแล้วจะแสดง “เงินเข้าจริง” และยอดที่ยังไม่เข้า",
                "Not connected yet: bank statements · EDC settlement (MID/TID) · marketplace payouts — once connected this page will show actual deposits and what's outstanding",
                "尚未对接：银行流水 · EDC 结算（MID/TID）· 电商平台打款 — 对接后将显示实际到账与未到账金额")}</span></div>
          </div>
        </Card>
      </div>

      {/* ===== รายวัน ===== */}
      <Card className="overflow-hidden">
        <button onClick={() => setShowDaily((s) => !s)} className="w-full px-4 py-3 flex items-center gap-2 text-left hover:bg-surface2/50">
          <CalendarCheck size={15} className="text-muted" /><span className="font-semibold text-[14px] mr-auto">{L(`สรุปรายวัน (${daily.length} วัน)`, `Daily summary (${daily.length} days)`, `每日汇总（${daily.length} 天）`)}</span>
          <ChevronDown size={16} className={`text-muted transition ${showDaily ? "rotate-180" : ""}`} />
        </button>
        {showDaily ? (
          <div className="overflow-auto max-h-[480px] border-t border-line">
            <table className="w-full text-[12.5px]">
              <thead className="bg-surface2 text-[11px] text-muted sticky top-0"><tr>
                <th className="px-3 py-2 text-left font-medium">{L("วันที่", "Date", "日期")}</th><th className="px-3 py-2 text-right font-medium">{L("บิล", "Bills", "单数")}</th>
                {trendBuckets.map((b) => <th key={b} className="px-3 py-2 text-right font-medium whitespace-nowrap">{bucketLabel(b)}</th>)}
                <th className="px-3 py-2 text-right font-medium">{L("รับชำระ", "Collected", "收款")}</th><th className="px-3 py-2 text-right font-medium">{L("คืนเงิน", "Refunds", "退款")}</th><th className="px-3 py-2 text-right font-medium">{L("สุทธิ", "Net", "净额")}</th>
              </tr></thead>
              <tbody className="divide-y divide-line/60">
                {daily.map((d) => (
                  <tr key={d.day} className="hover:bg-surface2/60 cursor-pointer" onClick={() => openDrill(d.day, (r) => r.day === d.day)}>
                    <td className="px-3 py-1.5 tnum">{d.day}</td><td className="px-3 py-1.5 text-right tnum">{formatInt(d.bills.size)}</td>
                    {trendBuckets.map((b) => <td key={b} className={`px-3 py-1.5 text-right tnum ${d[b] ? "" : "text-muted/50"}`}>{d[b] ? formatTHB(d[b], false) : "—"}</td>)}
                    <td className="px-3 py-1.5 text-right tnum font-medium">{formatTHB(d.received, false)}</td>
                    <td className={`px-3 py-1.5 text-right tnum ${d.refunds ? "text-danger" : "text-muted/50"}`}>{d.refunds ? `−${formatTHB(d.refunds, false)}` : "—"}</td>
                    <td className="px-3 py-1.5 text-right tnum">{formatTHB(d.received - d.refunds, false)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      </>}

      {bill && bill.source !== "lark" ? <OrderTraceDrawer key={bill.id} clientUuid={bill.client_uuid} orderNo={bill.order_no} onClose={() => setBill(null)} /> : null}
      {bill && bill.source === "lark" ? <LarkBillDrawer order={bill} branchName={branchName.get(bill.branch_id)} onClose={() => setBill(null)} /> : null}
      {drill ? <SalesDrill orders={drill.orders ?? current} prevOrders={drill.prev ?? previous} ctx={drillCtx} start={drill.start} title={drill.title} onClose={() => setDrill(null)} onApply={(p) => { applyDrill(p); setDrill(null); }} /> : null}
    </div>
  );
}

function Link2() { return <Info size={14} className="mt-0.5 shrink-0" />; }

function OpsTile({ icon, label, value, sub, warn }: { icon: React.ReactNode; label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${warn ? "border-warn/40 bg-warn/[0.05]" : "border-line"}`}>
      <p className="text-[11px] text-muted flex items-center gap-1.5"><span className={warn ? "text-warn" : ""}>{icon}</span>{label}</p>
      <p className="text-[18px] font-semibold tnum mt-0.5">{value}</p>
      <p className="text-[11px] text-muted leading-snug">{sub}</p>
    </div>
  );
}
