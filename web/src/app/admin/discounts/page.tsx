"use client";
// =====================================================================
// ประวัติส่วนลด (หน้ารายงานมาตรฐาน) — ส่วนลดแต่ละก้อนมาจากไหน (พนักงาน/โปร/คูปอง/แต้ม/ของแถม) ใครให้ ส่งไป JST แบบไหน JST รับหรือยัง
//   ตัวกรองแถวเดียว (ช่วงวันที่ · สาขา/แบรนด์ · ที่มา · ผู้ให้ส่วนลด · สถานะ JST · ค้นหา) + มุมมอง/แชร์ + ความสดข้อมูล
//   KPI เทียบช่วงก่อนหน้ายาวเท่ากัน · กราฟรายวันแยกที่มา · อันดับผู้ให้/แคมเปญ — ทุกตัวกดแล้วกรองทั้งหน้า · แถวกดดูที่มา · Excel
//   JST รับส่วนลดได้ 2 ระดับ: รายสินค้า (lineDiscount) · ทั้งบิล (billDiscount) — แคมเปญ/คูปองคำนวณในระบบเรา แล้วบอกที่มาในหมายเหตุบิล
// =====================================================================
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgePercent, Search, ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, RefreshCw, Layers, UserRound, Cloud, Gift, Ticket, Tag, Receipt, Coins, X, Info, Trophy } from "lucide-react";
import clsx from "clsx";
import { useL } from "@/lib/i18n/provider";
import { formatTHB } from "@/lib/money";
import { OwSaleBadge } from "@/components/pos/ow-sale-badge";
import { FilterBar, useAdminScope, useDefaultFilter, rangeToDates, EMPTY_FILTER, type AdminFilter, type RangeKey } from "@/components/admin/filters";
import { DropdownFilter, type DdOpt } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { DataFreshnessBadge } from "@/components/admin/data-freshness-badge";
import { ExportShareBar } from "@/components/admin/export-share";
import { KpiTile, Card, EmptyState, SkeletonTable, type KpiAccent } from "@/components/ui";
import type { DiscountBreakdown } from "@/lib/discount-breakdown";

type Row = {
  order_no: string; branch_id: string; status: string; sale_at: string; grand_total: number; breakdown: DiscountBreakdown; cashier_id: string | null; cashier: string | null; approved_by: string | null;
  jst: { state: string; ow_status: string | null; sale_no: string | null; jst_order_no: string | null; sent_line_discount: number | null; sent_bill_discount: number | null; remark: string | null; consistent: boolean | null } | null;
};
type Data = { from: string; to: string; rows: Row[]; truncated?: boolean };
type Src = "line" | "bill" | "promo" | "coupon" | "points" | "gift";
type Jst = "ok" | "pending" | "failed" | "mismatch" | "not_sent";
type DF = { src: Src | "all"; staff: string[]; jst: Jst[]; q: string; day: string | null };
type St = { filter: Record<string, unknown>; df: DF };
const DF0: DF = { src: "all", staff: [], jst: [], q: "", day: null };

// สีแยกที่มา (คงที่ทุกที่ในหน้า: กราฟ · แถบสัดส่วน · ป้าย)
const SRC_META: Record<Src, { color: string; icon: typeof Tag; th: string; en: string; zh: string }> = {
  line: { color: "#7950D8", icon: Tag, th: "ส่วนลดรายการ (พนักงาน)", en: "Line discount (staff)", zh: "单品折扣（员工）" },
  bill: { color: "#E8795F", icon: Receipt, th: "ส่วนลดท้ายบิล (พนักงาน)", en: "Bill discount (staff)", zh: "整单折扣（员工）" },
  promo: { color: "#2FA58A", icon: BadgePercent, th: "โปรรายสินค้า", en: "Product promo", zh: "商品促销" },
  coupon: { color: "#3B8FD9", icon: Ticket, th: "คูปอง / แคมเปญ", en: "Coupon / campaign", zh: "优惠券 / 活动" },
  points: { color: "#D9A21B", icon: Coins, th: "ใช้แต้ม", en: "Points redeemed", zh: "积分抵扣" },
  gift: { color: "#9A93A8", icon: Gift, th: "ของแถม", en: "Gifts", zh: "赠品" },
};
const MONEY_SRC: Exclude<Src, "gift">[] = ["line", "bill", "promo", "coupon", "points"];
const amt = (b: DiscountBreakdown, s: Src): number =>
  s === "line" ? b.lineTotal : s === "bill" ? b.billManual : s === "promo" ? b.lineCampaignTotal ?? 0
    : s === "coupon" ? b.coupon?.amount ?? 0 : s === "points" ? b.points?.value ?? 0 : 0;
const has = (b: DiscountBreakdown, s: Src) => (s === "gift" ? b.gifts.length > 0 : amt(b, s) > 0);
const jstOf = (r: Row): Jst => !r.jst ? "not_sent" : r.jst.consistent === false ? "mismatch" : ["blocked", "dead"].includes(r.jst.state) || /fail|reject/i.test(r.jst.ow_status ?? "") ? "failed" : r.jst.jst_order_no ? "ok" : "pending";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null); // ช่วงก่อนเป็น 0 = เทียบ % ไม่ได้
const r2 = (n: number) => Math.round(n * 100) / 100;

function kpis(rows: Row[]) {
  const k = { bills: rows.length, total: 0, gross: 0, line: 0, bill: 0, promo: 0, coupon: 0, points: 0, gifts: 0 };
  for (const r of rows) {
    const b = r.breakdown;
    k.total += b.total; k.gross += b.gross; k.gifts += b.gifts.reduce((a, g) => a + g.qty, 0);
    k.line += amt(b, "line"); k.bill += amt(b, "bill"); k.promo += amt(b, "promo"); k.coupon += amt(b, "coupon"); k.points += amt(b, "points");
  }
  return k;
}

export default function DiscountHistoryPage() {
  const L = useL();
  const { branches, brands } = useAdminScope();
  const [filter, setFilter] = useDefaultFilter();
  const [df, setDf] = useState<DF>(DF0);
  const [cur, setCur] = useState<Data | null>(null), [prev, setPrev] = useState<Data | null>(null);
  const [error, setError] = useState(""), [loading, setLoading] = useState(true), [nonce, setNonce] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  // ── โหลดช่วงปัจจุบัน + ช่วงก่อนหน้ายาวเท่ากัน ──
  const prevRange = useMemo(() => { const span = +filter.to - +filter.from; return { from: new Date(+filter.from - span), to: new Date(filter.from) }; }, [filter.from, filter.to]);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    const get = (f: Date, t: Date) => fetch(`/api/admin/discounts?from=${encodeURIComponent(f.toISOString())}&to=${encodeURIComponent(t.toISOString())}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? L("อ่านข้อมูลไม่สำเร็จ", "Failed to read data", "读取数据失败")); return j as Data; });
    Promise.all([get(filter.from, filter.to), filter.range === "all" ? Promise.resolve(null) : get(prevRange.from, prevRange.to).catch(() => null)])
      .then(([c, p]) => { if (alive) { setCur(c); setPrev(p); } })
      .catch((e) => alive && setError(e instanceof Error ? e.message : L("เชื่อมเซิร์ฟเวอร์ไม่ได้", "Cannot reach server", "无法连接服务器")))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [filter.from, filter.to, filter.range, prevRange, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const branchById = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const branchName = (id: string) => { const b = branchById.get(id); return b ? b.name_th || b.name : "—"; };

  // ── ตัวกรองระดับหน้า (สาขา/แบรนด์จาก FilterBar) — ใช้ทั้งช่วงนี้และช่วงก่อน ──
  const scopeRows = useCallback((rows: Row[]) => rows.filter((r) => {
    if (filter.branchIds.length && !filter.branchIds.includes(r.branch_id)) return false;
    if (filter.brandIds.length) { const bb = branchById.get(r.branch_id)?.brand_id; if (!bb || !filter.brandIds.includes(bb)) return false; }
    return true;
  }), [filter.branchIds, filter.brandIds, branchById]);
  const base = useMemo(() => scopeRows(cur?.rows ?? []), [cur, scopeRows]);
  const basePrev = useMemo(() => scopeRows(prev?.rows ?? []), [prev, scopeRows]);

  // ตัวกรองของหน้านี้ (ไม่รวมช่องที่กำลังสร้างตัวเลือก — ตัวเลือกบอกยอดตามตัวกรองอื่นที่เหลือ)
  const pass = useCallback((r: Row, skip?: keyof DF) => {
    const b = r.breakdown;
    if (skip !== "src" && df.src !== "all" && !has(b, df.src)) return false;
    if (skip !== "staff" && df.staff.length && !df.staff.includes(r.cashier_id ?? "-")) return false;
    if (skip !== "jst" && df.jst.length && !df.jst.includes(jstOf(r))) return false;
    if (skip !== "day" && df.day && dayKey(r.sale_at) !== df.day) return false;
    const q = df.q.trim().toLowerCase();
    if (q && ![r.order_no, b.coupon?.code ?? "", r.cashier ?? "", ...(b.lineCampaigns ?? []).map((x) => x.code), ...b.gifts.map((g) => g.sku)].some((x) => x.toLowerCase().includes(q))) return false;
    return true;
  }, [df]);
  const rows = useMemo(() => base.filter((r) => pass(r)), [base, pass]);
  const rowsPrev = useMemo(() => basePrev.filter((r) => pass(r, "day")), [basePrev, pass]);
  const k = useMemo(() => kpis(rows), [rows]), kp = useMemo(() => kpis(rowsPrev), [rowsPrev]);
  const hasPrev = !!prev;

  // ── ตัวเลือกดรอปดาวน์ (สร้างจากข้อมูลจริง + ยอด) ──
  const srcOpts: DdOpt[] = useMemo(() => (Object.keys(SRC_META) as Src[]).map((s) => {
    const rs = base.filter((r) => pass(r, "src") && has(r.breakdown, s));
    return { value: s, label: L(SRC_META[s].th, SRC_META[s].en, SRC_META[s].zh), count: rs.length, amount: s === "gift" ? undefined : r2(rs.reduce((a, r) => a + amt(r.breakdown, s), 0)) };
  }).filter((o) => o.count), [base, pass, L]);
  const staffOpts: DdOpt[] = useMemo(() => {
    const m = new Map<string, DdOpt>();
    for (const r of base) { if (!pass(r, "staff")) continue; const id = r.cashier_id ?? "-"; const o = m.get(id) ?? { value: id, label: r.cashier ?? L("ไม่ระบุ", "Unknown", "未知"), count: 0, amount: 0 }; o.count! += 1; o.amount = r2(o.amount! + r.breakdown.total); m.set(id, o); }
    return [...m.values()].sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  }, [base, pass, L]);
  const JST_LABEL: Record<Jst, string> = { ok: L("JST รับแล้ว", "JST received", "JST 已接收"), pending: L("รอส่ง / รอ JST", "Pending", "待处理"), failed: L("JST ไม่รับ", "JST rejected", "JST 拒收"), mismatch: L("ยอดที่ส่งไม่ตรง", "Sent amount mismatch", "发送金额不符"), not_sent: L("ไม่ส่ง (สาขาไม่ผูก)", "Not sent (branch unlinked)", "未发送") };
  const jstOpts: DdOpt[] = useMemo(() => (Object.keys(JST_LABEL) as Jst[]).map((j) => { const rs = base.filter((r) => pass(r, "jst") && jstOf(r) === j); return { value: j, label: JST_LABEL[j], count: rs.length, amount: r2(rs.reduce((a, r) => a + r.breakdown.total, 0)) }; }).filter((o) => o.count), [base, pass]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── กราฟรายวันแยกที่มา (ไม่กรองวัน — กดแท่งเพื่อเลือกวัน) ──
  const daily = useMemo(() => {
    const m = new Map<string, Record<string, number | string>>();
    for (const r of base) {
      if (!pass(r, "day")) continue;
      const key = dayKey(r.sale_at), x = m.get(key) ?? { key, label: new Date(`${key}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) };
      for (const s of MONEY_SRC) x[s] = r2(((x[s] as number) ?? 0) + amt(r.breakdown, s));
      m.set(key, x);
    }
    return [...m.values()].sort((a, b) => String(a.key).localeCompare(String(b.key)));
  }, [base, pass]);
  const mix = MONEY_SRC.map((s) => ({ s, v: k[s], p: kp[s] })).filter((x) => x.v > 0 || x.p > 0);
  const mixMax = Math.max(1, ...mix.map((x) => x.v));
  const campaigns = useMemo(() => {
    const m = new Map<string, { code: string; name: string | null; amount: number; bills: number }>();
    const add = (code: string, name: string | null | undefined, a: number) => { const x = m.get(code) ?? { code, name: name ?? null, amount: 0, bills: 0 }; x.amount = r2(x.amount + a); x.bills += 1; m.set(code, x); };
    for (const r of rows) { const b = r.breakdown; if (b.coupon) add(b.coupon.code, b.coupon.campaign, b.coupon.amount); for (const x of b.lineCampaigns ?? []) add(x.code, x.campaign, x.amount); }
    return [...m.values()].sort((a, b) => b.amount - a.amount).slice(0, 6);
  }, [rows]);
  const topStaff = staffOpts.slice(0, 6);

  // ── มุมมอง ──
  const viewState: St = { filter: { ...filter, from: filter.from.toISOString(), to: filter.to.toISOString() }, df };
  const applyState = (st: St) => {
    const f = (st.filter ?? {}) as Partial<AdminFilter> & { from?: string; to?: string; range?: RangeKey };
    const range = (f.range ?? "30d") as RangeKey;
    const dates = range === "custom" && f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates(range);
    setFilter({ ...EMPTY_FILTER, ...(f as object), range, ...dates } as AdminFilter);
    setDf({ ...DF0, ...(st.df ?? {}) });
  };

  // ── Excel ──
  type X = Row & { _branch: string };
  const xrows: X[] = rows.map((r) => ({ ...r, _branch: branchName(r.branch_id) }));
  const xcols = [
    { key: "order_no", label: L("เลขบิล", "Bill no.", "单号"), type: "bill" as const, map: (r: X) => r.order_no },
    { key: "sale_at", label: L("เวลา", "Time", "时间"), map: (r: X) => new Date(r.sale_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), type: "branch" as const, map: (r: X) => r._branch },
    { key: "gross", label: L("ยอดก่อนลด", "Before discount", "折前"), type: "money" as const, map: (r: X) => r.breakdown.gross },
    ...MONEY_SRC.map((s) => ({ key: s, label: L(SRC_META[s].th, SRC_META[s].en, SRC_META[s].zh), type: "money" as const, map: (r: X) => r2(amt(r.breakdown, s)) })),
    { key: "codes", label: L("รหัสโปร/คูปอง", "Promo/coupon codes", "优惠码"), map: (r: X) => [r.breakdown.coupon?.code, ...(r.breakdown.lineCampaigns ?? []).map((x) => x.code)].filter(Boolean).join(", ") },
    { key: "gifts", label: L("ของแถม", "Gifts", "赠品"), map: (r: X) => r.breakdown.gifts.map((g) => `${g.sku}×${g.qty}`).join(", ") },
    { key: "total", label: L("รวมส่วนลด", "Total discount", "折扣合计"), type: "money" as const, map: (r: X) => r.breakdown.total },
    { key: "net", label: L("ยอดสุทธิ", "Net total", "净额"), type: "money" as const, map: (r: X) => r.grand_total },
    { key: "cashier", label: L("ผู้ให้ส่วนลด", "Given by", "给予人"), map: (r: X) => r.cashier ?? "" },
    { key: "approved", label: L("ผู้อนุมัติ", "Approved by", "审批人"), map: (r: X) => r.approved_by ?? "" },
    { key: "jst", label: "JST", map: (r: X) => JST_LABEL[jstOf(r)] },
    { key: "jst_no", label: L("เลข JST", "JST no.", "JST 单号"), map: (r: X) => r.jst?.jst_order_no ?? "" },
  ];

  const chips: { label: string; clear: () => void }[] = [
    ...(df.day ? [{ label: `${L("วันที่", "Day", "日期")} ${new Date(`${df.day}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}`, clear: () => setDf({ ...df, day: null }) }] : []),
    ...(df.src !== "all" ? [{ label: L(SRC_META[df.src].th, SRC_META[df.src].en, SRC_META[df.src].zh), clear: () => setDf({ ...df, src: "all" }) }] : []),
    ...df.staff.map((s) => ({ label: staffOpts.find((o) => o.value === s)?.label ?? s, clear: () => setDf({ ...df, staff: df.staff.filter((x) => x !== s) }) })),
    ...df.jst.map((j) => ({ label: JST_LABEL[j], clear: () => setDf({ ...df, jst: df.jst.filter((x) => x !== j) }) })),
  ];
  const tile = (label: string, value: string, cur: number, prv: number, accent: KpiAccent, icon: React.ReactNode, onClick?: () => void, sub?: string, active?: boolean) => (
    <button type="button" onClick={onClick} disabled={!onClick} className={clsx("text-left rounded-[22px] transition", onClick && "hover:-translate-y-0.5 hover:shadow-pop", active && "ring-2 ring-brand")}>
      <KpiTile label={label} value={value} delta={hasPrev ? pct(cur, prv) : null} accent={accent} icon={icon} sub={sub ?? (hasPrev ? L(`ช่วงก่อน ${formatTHB(prv)}`, `prev ${formatTHB(prv)}`, `上期 ${formatTHB(prv)}`) : undefined)} />
    </button>
  );
  const pickSrc = (s: Src) => setDf((d) => ({ ...d, src: d.src === s ? "all" : s }));

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* หัวหน้า */}
      <header className="flex flex-wrap items-center gap-3">
        <span className="h-10 w-10 grid place-items-center rounded-2xl bg-brand/10 text-brand"><BadgePercent size={18} /></span>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{L("ประวัติส่วนลด", "Discount history", "折扣记录")}</h1>
          <p className="text-[11.5px] text-muted">{L("ส่วนลดแต่ละก้อนมาจากไหน · ใครให้ · ส่งไป JST เป็นส่วนลดรายสินค้า/ทั้งบิล · JST รับแล้วหรือยัง", "Where each discount came from · who gave it · how it was sent to JST · whether JST received it", "每笔折扣的来源 · 谁给的 · 如何发送到 JST · JST 是否接收")}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DataFreshnessBadge nonce={nonce} guide="ops-disc-fresh" />
          <button onClick={() => setNonce((n) => n + 1)} className="h-8 px-2.5 rounded-full bg-surface border border-line inline-flex items-center gap-1.5 text-[11.5px] hover:border-ink/40">
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />{loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("รีเฟรช", "Refresh", "刷新")}
          </button>
          <span data-guide="ops-disc-export"><ExportShareBar<X> filename="discount-history" title={L("ประวัติส่วนลด", "Discount history", "折扣记录")} rows={xrows} columns={xcols} size="sm" /></span>
        </div>
      </header>

      {/* ตัวกรองแถวเดียว */}
      <div data-guide="ops-disc-range">
        <FilterBar value={filter} onChange={setFilter} branches={branches} brands={brands} hideViews
          hideDims={["provinces", "storeTypes", "salespersonIds", "cashierIds", "categoryIds", "skus", "paymentMethods", "channels", "orderStatuses", "customerTypes", "posIds", "flags"]}
          extra={<>
            <span data-guide="ops-disc-sources"><DropdownFilter single label={L("ที่มาส่วนลด", "Source", "来源")} icon={<Layers size={13} />} options={srcOpts} selected={df.src === "all" ? [] : [df.src]} onChange={(x) => setDf({ ...df, src: (x[0] as Src) ?? "all" })} allLabel={L("ทุกที่มา", "All sources", "所有来源")} /></span>
            <DropdownFilter label={L("ผู้ให้ส่วนลด", "Given by", "给予人")} icon={<UserRound size={13} />} options={staffOpts} selected={df.staff} onChange={(x) => setDf({ ...df, staff: x })} allLabel={L("ทุกคน", "Everyone", "全部")} />
            <DropdownFilter label="JST" icon={<Cloud size={13} />} options={jstOpts} selected={df.jst} onChange={(x) => setDf({ ...df, jst: x as Jst[] })} allLabel={L("ทุกสถานะ", "All", "全部")} />
            <div data-guide="ops-disc-search" className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={df.q} onChange={(e) => setDf({ ...df, q: e.target.value })} placeholder={L("เลขบิล / คูปอง / พนักงาน / SKU", "Bill / coupon / staff / SKU", "单号 / 优惠码 / 员工 / SKU")} className="h-9 w-52 pl-8 pr-2 rounded-xl bg-surface border border-line text-xs outline-none focus:border-brand/50" />
            </div>
            <PageViews<St> report="discounts" state={viewState} onApply={applyState} shareButton
              normalize={(x) => ({ ...x, filter: x.filter?.range === "custom" ? x.filter : { ...x.filter, from: null, to: null } })} defaultLabel={L("ค่าเริ่มต้น (30 วัน)", "Default (30 days)", "默认（30天）")} />
          </>} />
      </div>

      {chips.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="text-muted">{L("กรองอยู่:", "Filtered:", "已筛选：")}</span>
          {chips.map((c, i) => <button key={i} onClick={c.clear} className="h-7 pl-2.5 pr-1.5 rounded-full bg-ink text-surface inline-flex items-center gap-1">{c.label}<X size={12} /></button>)}
          <button onClick={() => setDf({ ...DF0, q: df.q })} className="h-7 px-2 text-muted hover:text-ink">{L("ล้างทั้งหมด", "Clear all", "清除全部")}</button>
        </div>
      ) : null}

      {error ? <Card className="p-4 text-sm text-danger flex items-center gap-2" role="alert"><AlertTriangle size={16} />{error}</Card> : null}
      {cur?.truncated ? <div className="flex items-center gap-2 rounded-2xl border border-warn/30 bg-warn/10 px-4 py-2 text-[12px]"><Info size={14} />{L("ช่วงนี้มีบิลเกิน 3,000 ใบ แสดงเฉพาะล่าสุด — ย่อช่วงวันที่เพื่อดูครบ", "More than 3,000 bills — showing the latest only; narrow the date range", "单据超过 3,000，仅显示最新 — 请缩小日期范围")}</div> : null}

      {/* KPI — กดเพื่อกรองตามที่มา */}
      <div data-guide="ops-disc-kpis" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {tile(L("ส่วนลดรวม", "Total discount", "折扣总额"), formatTHB(k.total), k.total, kp.total, "coral", <BadgePercent size={15} />, undefined,
          k.gross ? L(`${((k.total / k.gross) * 100).toFixed(1)}% ของยอดก่อนลด`, `${((k.total / k.gross) * 100).toFixed(1)}% of gross`, `占折前 ${((k.total / k.gross) * 100).toFixed(1)}%`) : undefined)}
        {tile(L("บิลที่มีส่วนลด", "Discounted bills", "有折扣单据"), k.bills.toLocaleString(), k.bills, kp.bills, "lavender", <Receipt size={15} />, undefined,
          hasPrev ? L(`ช่วงก่อน ${kp.bills.toLocaleString()} บิล`, `prev ${kp.bills} bills`, `上期 ${kp.bills} 单`) : undefined)}
        {tile(L("พนักงานให้ (รายการ+ท้ายบิล)", "Staff-given (line+bill)", "员工给予"), formatTHB(k.line + k.bill), k.line + k.bill, kp.line + kp.bill, "peach", <UserRound size={15} />, () => pickSrc(df.src === "line" ? "bill" : "line"), undefined, df.src === "line" || df.src === "bill")}
        {tile(L("โปร / คูปอง", "Promo / coupon", "促销 / 优惠券"), formatTHB(k.promo + k.coupon), k.promo + k.coupon, kp.promo + kp.coupon, "lime", <Ticket size={15} />, () => pickSrc("coupon"), undefined, df.src === "coupon" || df.src === "promo")}
        {tile(L("ใช้แต้ม", "Points redeemed", "积分抵扣"), formatTHB(k.points), k.points, kp.points, "mint", <Coins size={15} />, () => pickSrc("points"), undefined, df.src === "points")}
        {tile(L("ของแถม (ชิ้น)", "Gifts (pcs)", "赠品（件）"), k.gifts.toLocaleString(), k.gifts, kp.gifts, "neutral", <Gift size={15} />, () => pickSrc("gift"),
          hasPrev ? L(`ช่วงก่อน ${kp.gifts} ชิ้น`, `prev ${kp.gifts} pcs`, `上期 ${kp.gifts} 件`) : undefined, df.src === "gift")}
      </div>

      {/* กราฟ + อันดับ */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-[13px] font-semibold">{L("ส่วนลดรายวัน แยกตามที่มา", "Daily discount by source", "每日折扣（按来源）")}</h3>
            <span className="text-[11px] text-muted">{L("กดแท่งเพื่อดูเฉพาะวันนั้น", "Click a bar to filter that day", "点击柱形筛选当天")}</span>
          </div>
          {daily.length ? (
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 6, right: 4, left: -8, bottom: 0 }} onClick={(e) => { const key = (e?.activePayload?.[0]?.payload as { key?: string } | undefined)?.key; if (key) setDf((d) => ({ ...d, day: d.day === key ? null : key })); }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--c-line, #e7e4ee)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--c-muted, #8a8597)" }} interval="preserveStartEnd" minTickGap={12} />
                  <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 10, fill: "var(--c-muted, #8a8597)" }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip cursor={{ fill: "rgba(121,80,216,0.06)" }} contentStyle={{ borderRadius: 12, fontSize: 12, border: "1px solid var(--c-line, #e7e4ee)" }}
                    formatter={(v: number, name: string) => [formatTHB(v), L(SRC_META[name as Src].th, SRC_META[name as Src].en, SRC_META[name as Src].zh)]} />
                  {MONEY_SRC.map((s, i) => <Bar key={s} dataKey={s} stackId="a" maxBarSize={36} fill={SRC_META[s].color} radius={i === MONEY_SRC.length - 1 ? [4, 4, 0, 0] : 0} cursor="pointer" opacity={df.day ? 0.85 : 1} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="h-[230px] grid place-items-center text-xs text-muted">{loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("ไม่มีข้อมูลในช่วงนี้", "No data in this period", "此期间无数据")}</div>}
          {/* สัดส่วนตามที่มา (คลิกกรอง) */}
          <div className="mt-3 space-y-1.5">
            {mix.map(({ s, v, p }) => {
              const M = SRC_META[s], d = hasPrev ? pct(v, p) : null;
              return (
                <button key={s} onClick={() => pickSrc(s)} className={clsx("w-full grid grid-cols-[150px_1fr_auto_52px] items-center gap-2 text-[12px] rounded-lg px-1.5 py-1 hover:bg-surface2", df.src === s && "bg-surface2")}>
                  <span className="flex items-center gap-1.5 truncate text-left"><span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: M.color }} />{L(M.th, M.en, M.zh)}</span>
                  <span className="h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(v / mixMax) * 100}%`, background: M.color }} /></span>
                  <span className="tnum font-medium">{formatTHB(v)}</span>
                  <span className={clsx("tnum text-[10.5px] text-right", d == null ? "text-muted" : d > 0 ? "text-danger" : "text-ok")}>{d == null ? "—" : `${d > 0 ? "↑" : "↓"}${Math.abs(d).toFixed(0)}%`}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="grid gap-3">
          <Card className="p-4">
            <h3 className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><Trophy size={14} className="text-brand" />{L("ผู้ให้ส่วนลดสูงสุด", "Top discount givers", "折扣最多的员工")}</h3>
            {topStaff.length ? topStaff.map((o, i) => (
              <button key={o.value} onClick={() => setDf((d) => ({ ...d, staff: d.staff.includes(o.value) ? d.staff.filter((x) => x !== o.value) : [...d.staff, o.value] }))}
                className={clsx("w-full flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12.5px] hover:bg-surface2", df.staff.includes(o.value) && "bg-surface2")}>
                <span className={clsx("h-6 w-6 rounded-full grid place-items-center text-[11px] font-bold shrink-0", i === 0 ? "bg-brand text-brandInk" : "bg-surface2 text-muted")}>{i + 1}</span>
                <span className="flex-1 truncate text-left">{o.label}</span>
                <span className="text-[11px] text-muted">{o.count} {L("บิล", "bills", "单")}</span>
                <span className="tnum font-semibold w-24 text-right">{formatTHB(o.amount ?? 0)}</span>
              </button>
            )) : <p className="text-xs text-muted py-4 text-center">—</p>}
          </Card>
          <Card className="p-4">
            <h3 className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><Ticket size={14} className="text-brand" />{L("โปร / คูปองที่ใช้มากสุด", "Top promos / coupons", "最常用促销/优惠券")}</h3>
            {campaigns.length ? campaigns.map((c) => (
              <button key={c.code} onClick={() => setDf((d) => ({ ...d, q: d.q === c.code ? "" : c.code }))} className={clsx("w-full flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12.5px] hover:bg-surface2", df.q === c.code && "bg-surface2")}>
                <span className="font-mono text-[11.5px] rounded-md bg-surface2 px-1.5 py-0.5 shrink-0" translate="no">{c.code}</span>
                <span className="flex-1 truncate text-left text-muted">{c.name ?? ""}</span>
                <span className="text-[11px] text-muted">{c.bills} {L("บิล", "bills", "单")}</span>
                <span className="tnum font-semibold w-24 text-right">{formatTHB(c.amount)}</span>
              </button>
            )) : <p className="text-xs text-muted py-4 text-center">{L("ไม่มีการใช้โปร/คูปองในช่วงนี้", "No promos/coupons used", "此期间无促销/优惠券")}</p>}
          </Card>
        </div>
      </div>

      {/* ตารางรายบิล */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2 border-b border-line">
          <h3 className="text-[13px] font-semibold">{L("รายบิล", "By bill", "按单据")}</h3>
          <span className="text-[11px] text-muted">{rows.length.toLocaleString()} {L("บิล · กดแถวดูที่มาของส่วนลดและสิ่งที่ส่งไป JST", "bills · click a row for sources and what was sent to JST", "单 · 点击行查看来源与发送到 JST 的内容")}</span>
        </div>
        <div className="max-h-[calc(100vh-260px)] min-h-[240px] overflow-auto">
          {loading && !cur ? <SkeletonTable rows={8} cols={8} /> : rows.length ? (
            <table className="w-full text-xs">
              <thead className="bg-surface2 text-muted sticky top-0 z-10"><tr>
                {["", L("บิล", "Bill", "单据"), L("เวลา", "Time", "时间"), L("สาขา", "Branch", "门店"), L("ที่มา", "Sources", "来源"), L("รายละเอียด", "Detail", "明细"), L("รวมส่วนลด", "Total discount", "折扣合计"), "%", L("ยอดสุทธิ", "Net total", "净额"), L("ผู้ให้ส่วนลด", "Given by", "给予人"), "JST"].map((h, i) => <th key={i} className={clsx("font-medium px-3 py-2 whitespace-nowrap", i >= 6 && i <= 8 ? "text-right" : "text-left")}>{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line/60">
                {rows.slice(0, 800).map((r) => {
                  const b = r.breakdown, isOpen = expanded === r.order_no, j = jstOf(r);
                  return (
                    <Fragment key={r.order_no}>
                      <tr data-guide="ops-disc-row" className={clsx("cursor-pointer", isOpen ? "bg-brand/[0.05]" : "hover:bg-surface2/50")} onClick={() => setExpanded(isOpen ? null : r.order_no)}>
                        <td className="pl-3 w-6 text-muted">{isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                        <td className="px-3 py-2 font-mono whitespace-nowrap" translate="no">{r.order_no}</td>
                        <td className="px-3 py-2 whitespace-nowrap text-muted">{new Date(r.sale_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                        <td className="px-3 py-2 whitespace-nowrap max-w-[160px] truncate">{branchName(r.branch_id)}</td>
                        <td className="px-3 py-2"><span className="flex gap-1">{(Object.keys(SRC_META) as Src[]).filter((s) => has(b, s)).map((s) => { const M = SRC_META[s], I = M.icon; return <span key={s} title={L(M.th, M.en, M.zh)} className="h-5 w-5 rounded-md grid place-items-center text-white" style={{ background: M.color }}><I size={11} /></span>; })}</span></td>
                        <td className="px-3 py-2 min-w-[180px]">
                          {(b.lineCampaigns ?? []).map((x, i) => <span key={i} className="block whitespace-nowrap"><span translate="no" className="font-mono">{x.code}</span> · {formatTHB(x.amount)}</span>)}
                          {b.coupon ? <span className="block whitespace-nowrap"><span translate="no" className="font-mono">{b.coupon.code}</span> · {formatTHB(b.coupon.amount)}</span> : null}
                          {b.points ? <span className="block whitespace-nowrap">{b.points.points} {L("แต้ม", "pts", "积分")} · {formatTHB(b.points.value)}</span> : null}
                          {amt(b, "line") ? <span className="block whitespace-nowrap text-muted">{L("รายการ", "Line", "单品")} {formatTHB(amt(b, "line"))}</span> : null}
                          {b.billManual ? <span className="block whitespace-nowrap text-muted">{L("ท้ายบิล", "Bill", "整单")} {formatTHB(b.billManual)}</span> : null}
                          {b.gifts.length ? <span className="block whitespace-nowrap text-muted" translate="no">🎁 {b.gifts.map((g) => `${g.sku}×${g.qty}`).join(", ")}</span> : null}
                        </td>
                        <td className="px-3 py-2 tnum text-right font-semibold text-danger">{formatTHB(b.total)}</td>
                        <td className="px-3 py-2 tnum text-right text-muted">{b.gross ? `${((b.total / b.gross) * 100).toFixed(0)}%` : "—"}</td>
                        <td className="px-3 py-2 tnum text-right">{formatTHB(r.grand_total)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{r.cashier ?? "—"}{r.approved_by ? <span className="block text-[10px] text-muted">{L("อนุมัติ", "Approved", "审批")}: {r.approved_by}</span> : null}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {j === "mismatch" ? <span className="inline-flex items-center gap-1 text-danger font-medium"><AlertTriangle size={12} />{JST_LABEL.mismatch}</span>
                            : <OwSaleBadge status={r.jst ? { state: r.jst.state, reason: null, ow_status: r.jst.ow_status, sale_no: r.jst.sale_no, jst_order_no: r.jst.jst_order_no, sent_at: null } : null} />}
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr><td colSpan={11} className="bg-surface2/40 px-4 py-3">
                          <div className="grid sm:grid-cols-2 gap-3 text-[11.5px]">
                            <div data-guide="ops-disc-detail" className="rounded-xl bg-surface border border-line p-3 space-y-1">
                              <p className="font-semibold text-xs mb-1">{L("ที่มาของส่วนลด (ระบบเรา)", "Discount sources (our system)", "折扣来源（本系统）")}</p>
                              <p className="flex justify-between"><span>{L("ยอดก่อนลด", "Before discount", "折前金额")}</span><span className="tnum">{formatTHB(b.gross)}</span></p>
                              {b.lines.map((l, i) => <p key={i} className="flex justify-between gap-2"><span>{L("ส่วนลดรายการ", "Line discount", "单品折扣")} <span translate="no" className="font-mono">{l.sku}</span> <span className="text-muted">({L("พนักงาน", "staff", "员工")})</span></span><span className="tnum text-danger">-{formatTHB(l.amount)}</span></p>)}
                              {(b.lineCampaigns ?? []).map((x, i) => <p key={`lc${i}`} className="flex justify-between gap-2"><span>{L("โปรรายสินค้า", "Product promo", "商品促销")} <span translate="no" className="font-mono">{x.code}</span>{x.campaign ? ` · ${x.campaign}` : ""} (<span translate="no">{x.sku}</span>)</span><span className="tnum text-danger">-{formatTHB(x.amount)}</span></p>)}
                              {b.billManual ? <p className="flex justify-between"><span>{L("ส่วนลดท้ายบิล", "Bill discount", "整单折扣")} <span className="text-muted">({L("พนักงาน", "staff", "员工")})</span></span><span className="tnum text-danger">-{formatTHB(b.billManual)}</span></p> : null}
                              {b.coupon ? <p className="flex justify-between gap-2"><span>{L("คูปอง", "Coupon", "优惠券")} <span translate="no" className="font-mono">{b.coupon.code}</span>{b.coupon.campaign ? ` · ${b.coupon.campaign}` : ""}</span><span className="tnum text-danger">-{formatTHB(b.coupon.amount)}</span></p> : null}
                              {b.points ? <p className="flex justify-between"><span>{L("ใช้แต้ม", "Points redeemed", "使用积分")} {b.points.points}</span><span className="tnum text-danger">-{formatTHB(b.points.value)}</span></p> : null}
                              {b.gifts.map((g, i) => <p key={i}>{L("ของแถม", "Gift", "赠品")} <span translate="no" className="font-mono">{g.sku}</span>×{g.qty}{g.campaign ? ` · ${g.campaign}` : ""} <span className="text-muted">({L("ราคา 0", "price 0", "价格 0")})</span></p>)}
                              <p className="flex justify-between font-semibold pt-1 border-t border-line/60"><span>{L("ยอดสุทธิ", "Net total", "净额")}</span><span className="tnum">{formatTHB(r.grand_total)}</span></p>
                            </div>
                            <div data-guide="ops-disc-jst" className="rounded-xl bg-surface border border-line p-3 space-y-1">
                              <p className="font-semibold text-xs mb-1 flex items-center gap-1.5">{L("ที่ส่งไป JST", "Sent to JST", "已发送到 JST")} {r.jst?.consistent === true ? <CheckCircle2 size={13} className="text-ok" /> : r.jst?.consistent === false ? <AlertTriangle size={13} className="text-danger" /> : null}</p>
                              {r.jst ? <>
                                <p className="flex justify-between gap-2"><span>{L("ส่วนลดรายสินค้า", "Line discount", "单品折扣")} (lineDiscount)</span><span><span className="tnum">{r.jst.sent_line_discount != null ? formatTHB(r.jst.sent_line_discount) : "—"}</span> <span className="text-muted">/ {L("ควรเป็น", "expected", "应为")} {formatTHB(b.jst.lineDiscount)}</span></span></p>
                                <p className="flex justify-between gap-2"><span>{L("ส่วนลดทั้งบิล", "Bill discount", "整单折扣")} (billDiscount)</span><span><span className="tnum">{r.jst.sent_bill_discount != null ? formatTHB(r.jst.sent_bill_discount) : "—"}</span> <span className="text-muted">/ {L("ควรเป็น", "expected", "应为")} {formatTHB(b.jst.billDiscount)}</span></span></p>
                                <p>{L("ของแถม (บรรทัดราคา 0)", "Gifts (zero-price lines)", "赠品（0 价行）")}: {b.jst.freebieLines}</p>
                                <p className="break-words">{L("หมายเหตุบิลใน JST", "JST bill remark", "JST 单据备注")}: <span className="text-muted">{r.jst.remark ?? "—"}</span></p>
                                <p>{L("คลังกลาง", "Central warehouse", "中央仓")}: <span className="font-mono" translate="no">{r.jst.sale_no ?? "—"}</span> · JST: <span className="font-mono" translate="no">{r.jst.jst_order_no ?? "—"}</span></p>
                              </> : <p className="text-muted">{L("บิลนี้ไม่ได้ส่งคลังกลาง (สาขายังไม่ผูก)", "Not sent to central warehouse (branch not linked)", "此单据未发送到中央仓（门店未绑定）")}</p>}
                            </div>
                          </div>
                        </td></tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          ) : <EmptyState icon={<BadgePercent size={26} />} title={L("ไม่มีบิลที่มีส่วนลดตามตัวกรองนี้", "No discounted bills match these filters", "没有符合筛选的折扣单据")} />}
          {rows.length > 800 ? <p className="text-center text-[11px] text-muted py-2">{L(`แสดง 800 จาก ${rows.length.toLocaleString()} บิล — ดาวน์โหลด Excel เพื่อดูทั้งหมด`, `Showing 800 of ${rows.length} — download Excel for all`, `显示 800 / ${rows.length} — 下载 Excel 查看全部`)}</p> : null}
        </div>
      </Card>
    </div>
  );
}
