"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOwSaleStatus } from "@/components/pos/ow-sale-badge";
import { TaxRequestModal, useTaxReqStatus } from "@/components/tax-request";
import {
  ReceiptText, Ban, Search, RefreshCw, X, AlertTriangle, CalendarRange, TrendingUp, TrendingDown,
  Wallet, Users, UploadCloud, Sparkles,
  FileText,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listOrders, voidOrder, getBranch, refreshServerOrderStatuses, listEmployees } from "@/lib/data/repo";
import { isLiveMode } from "@/lib/supabase/client";
import { db } from "@/lib/offline/db";
import { flush, subscribeSync } from "@/lib/offline/sync";
import { uuidv4 } from "@/lib/uuid";
import { receiptLink } from "@/lib/receipt-link";
import type { Branch, Order } from "@/lib/types";
import { Button, Input, Modal, EmptyState, Field, Segmented, Skeleton } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { formatTHB, formatInt } from "@/lib/money";
import { can, needsApproval } from "@/lib/permissions";
import { ApprovalModal, type ApprovalRequestInput } from "@/components/pos/approval-modal";
import { OrderDrawer } from "@/components/pos/order-drawer";
import { buildReceipt } from "@/lib/printing/receipt";
import { printEscPos } from "@/lib/printing/bridge";
import {
  type RangeKey, type PayGroup, type IssueKind, type OutboxState, type MatchKind,
  rangeBounds, startOfDay, dayKey, toDateInput, isVoidish, countsAsSale,
  PAY_GROUPS, PAY_META, payLabel, orderPayGroups, payAmounts,
  ISSUE_META, orderIssue, parseQuery, matchOrder, MATCH_META,
} from "@/components/pos/orders-smart";
import { OrdersTable } from "@/components/pos/orders-table";

const COMPANY = {
  name_th: "บริษัท เอส เอช ดี เทคโนโลยี จำกัด",
  tax_id: "0000000000000",
  address: "กรุงเทพมหานคร",
  phone: "02-000-0000",
};

/** โหลดย้อนหลังครั้งเดียว 60 วัน (ข้อมูลในเครื่อง) → สลับช่วง/เทียบยอดช่วงก่อนได้ทันที */
const WINDOW_DAYS = 60;
type StatusF = "all" | "completed" | "voided" | "issues";
type CustF = "all" | "member" | "walkin";

export default function PosOrdersPage() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const session = useSession();
  const employee = session.employee;
  const branchId = session.branchId;
  const live = isLiveMode();

  const [all, setAll] = useState<Order[]>([]);
  const [branch, setBranch] = useState<Branch>();
  const [range, setRange] = useState<RangeKey>("today");
  const [customFrom, setCustomFrom] = useState(() => toDateInput(new Date(Date.now() - 6 * 86_400_000)));
  const [customTo, setCustomTo] = useState(() => toDateInput(new Date()));
  const [status, setStatus] = useState<StatusF>("all");
  const [pay, setPay] = useState<PayGroup | null>(null);
  const [cust, setCust] = useState<CustF>("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [detail, setDetail] = useState<Order | null>(null);
  const [voidTarget, setVoidTarget] = useState<Order | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [approvalReq, setApprovalReq] = useState<ApprovalRequestInput | null>(null);
  const [staffMap, setStaffMap] = useState<Map<string, string>>(new Map());
  const [outbox, setOutbox] = useState<Record<string, OutboxState>>({});
  const [flushing, setFlushing] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // ช่วงที่ต้องโหลด: 60 วัน หรือไกลกว่านั้นถ้าเลือกกำหนดเอง
  const loadFrom = useMemo(() => {
    const base = startOfDay(new Date(Date.now() - WINDOW_DAYS * 86_400_000));
    if (range === "custom" && customFrom) { const f = new Date(`${customFrom}T00:00:00`); if (f < base) return dayKey(f.toISOString()); }
    return dayKey(base.toISOString());
  }, [range, customFrom]);

  const reload = useCallback(async () => {
    if (!branchId) { setAll([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const list = await listOrders({ branchIds: [branchId], from: new Date(`${loadFrom}T00:00:00`) });
      setAll(list); setLoadedAt(new Date());
      setLoading(false);
      // สถานะยกเลิก/คืนจากระบบกลาง (ทำจากเครื่องอื่น หรือหัวหน้าอนุมัติภายหลัง)
      if (await refreshServerOrderStatuses(list)) setAll([...list]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }, [branchId, loadFrom]);

  useEffect(() => {
    void reload();
    if (branchId) void getBranch(branchId).then(setBranch);
  }, [branchId, reload]);

  useEffect(() => {
    void listEmployees().then((es) => setStaffMap(new Map(es.map((e) => [e.id, e.nickname || e.first_name || e.employee_code]))));
  }, []);

  // กลับมาที่แท็บนี้ → ดึงใหม่ (บิลที่เพิ่งขายจากหน้าขาย)
  useEffect(() => {
    const h = () => { if (document.visibilityState === "visible") void reload(); };
    // ข้อมูลสาขาถูกดึงลงเครื่องใหม่ (หลังเลือกสาขา/รีเฟรชข้อมูล) → โหลดรายการใหม่
    const r = () => void reload();
    document.addEventListener("visibilitychange", h);
    window.addEventListener("pos-data-refreshed", r);
    return () => { document.removeEventListener("visibilitychange", h); window.removeEventListener("pos-data-refreshed", r); };
  }, [reload]);

  // คิวส่งขึ้นระบบกลางในเครื่อง (outbox) — บอกได้ว่าบิลไหนยังไม่ขึ้น/ส่งไม่ผ่าน
  const uuidKey = useMemo(() => all.map((o) => o.client_uuid).filter(Boolean).join(","), [all]);
  const readOutbox = useCallback(async () => {
    if (!live || !uuidKey) return;
    try {
      const rows = await db().pending.where("client_uuid").anyOf(uuidKey.split(",")).toArray();
      const m: Record<string, OutboxState> = {};
      for (const r of rows) if (r.op === "create_order" && r.status !== "done") m[r.client_uuid] = r.status === "failed" ? "failed" : "pending";
      setOutbox(m);
    } catch { /* อ่านคิวไม่ได้: ข้าม */ }
  }, [live, uuidKey]);
  useEffect(() => {
    void readOutbox();
    return subscribeSync(() => void readOutbox());
  }, [readOutbox]);

  // ── ช่วงวันที่ ─────────────────────────────────────────────
  const bounds = useMemo(() => rangeBounds(range, customFrom, customTo), [range, customFrom, customTo, loadedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const inRange = useCallback((o: Order, from: Date, to: Date) => { const t0 = new Date(o.created_at).getTime(); return t0 >= from.getTime() && t0 <= to.getTime(); }, []);
  const rangeOrders = useMemo(() => all.filter((o) => inRange(o, bounds.from, bounds.to)), [all, bounds, inRange]);
  const prevOrders = useMemo(() => (bounds.prevFrom && bounds.prevTo ? all.filter((o) => inRange(o, bounds.prevFrom!, bounds.prevTo!)) : null), [all, bounds, inRange]);

  // สถานะคลังกลาง/JST: บิลในช่วงที่ดู + 7 วันล่าสุด (เพื่อเตือนบิลค้างที่อยู่นอกช่วง)
  const recentCut = useMemo(() => Date.now() - 7 * 86_400_000, [loadedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const owStatus = useOwSaleStatus(
    useMemo(() => [...rangeOrders, ...all.filter((o) => new Date(o.created_at).getTime() >= recentCut)].map((o) => o.client_uuid), [rangeOrders, all, recentCut]),
  );
  // ป้าย "ขอใบกำกับแล้ว / ออกแล้ว" รายบิล + ปุ่มขอใบกำกับภาษี (ค้นบิล)
  const [taxOpen, setTaxOpen] = useState(false), [taxNonce, setTaxNonce] = useState(0);
  const taxStatus = useTaxReqStatus(useMemo(() => rangeOrders.map((o) => o.client_uuid), [rangeOrders]), taxNonce);
  const outboxOrNull = live ? outbox : null;
  const issueOf = useCallback((o: Order): IssueKind | null => orderIssue(o, o.client_uuid ? owStatus[o.client_uuid] : null, outboxOrNull), [owStatus, outboxOrNull]);

  // ── ค้นหา ────────────────────────────────────────────────
  const pq = useMemo(() => parseQuery(q), [q]);
  const staffOf = useCallback((o: Order) => (o.salesperson_id ? staffMap.get(o.salesperson_id) : undefined) ?? (o.cashier_id ? staffMap.get(o.cashier_id) : undefined), [staffMap]);
  const matches = useMemo(() => {
    const m = new Map<string, { kind: MatchKind; detail?: string }>();
    if (!pq) return m;
    for (const o of all) { const r = matchOrder(o, pq, staffOf(o)); if (r) m.set(o.id, r); }
    return m;
  }, [all, pq, staffOf]);
  const searched = useMemo(() => (pq ? rangeOrders.filter((o) => matches.has(o.id)) : rangeOrders), [rangeOrders, pq, matches]);

  // ── ตัวกรองแบบ facet (นับจำนวนของแต่ละมิติ โดยใช้ตัวกรองมิติอื่น) ──
  const passStatus = useCallback((o: Order, s: StatusF) =>
    s === "all" ? true : s === "completed" ? !isVoidish(o) : s === "voided" ? isVoidish(o) : issueOf(o) !== null, [issueOf]);
  const passPay = (o: Order, p: PayGroup | null) => !p || orderPayGroups(o).includes(p);
  const passCust = (o: Order, c: CustF) => c === "all" || (c === "member") === !!(o.customer_id || o.customer_name || o.customer_phone);

  const facets = useMemo(() => {
    const st = { all: 0, completed: 0, voided: 0, issues: 0 } as Record<StatusF, number>;
    const py: Partial<Record<PayGroup, number>> = {};
    const cu = { all: 0, member: 0, walkin: 0 } as Record<CustF, number>;
    for (const o of searched) {
      if (passPay(o, pay) && passCust(o, cust)) (["all", "completed", "voided", "issues"] as StatusF[]).forEach((s) => { if (passStatus(o, s)) st[s]++; });
      if (passStatus(o, status) && passCust(o, cust)) for (const g of orderPayGroups(o)) py[g] = (py[g] ?? 0) + 1;
      if (passStatus(o, status) && passPay(o, pay)) (["all", "member", "walkin"] as CustF[]).forEach((c) => { if (passCust(o, c)) cu[c]++; });
    }
    return { st, py, cu };
  }, [searched, status, pay, cust, passStatus]);

  const filtered = useMemo(() => searched.filter((o) => passStatus(o, status) && passPay(o, pay) && passCust(o, cust)), [searched, status, pay, cust, passStatus]);
  const filtersOn = status !== "all" || pay !== null || cust !== "all" || !!q;
  const clearAll = () => { setStatus("all"); setPay(null); setCust("all"); setQ(""); };

  // ── KPI ──────────────────────────────────────────────────
  const kpi = useMemo(() => {
    const sale = filtered.filter(countsAsSale);
    const net = sale.reduce((s, o) => s + o.grand_total, 0);
    const items = sale.reduce((s, o) => s + o.items.filter((i) => !i.is_gift).reduce((a, i) => a + i.qty, 0), 0);
    const voids = filtered.filter(isVoidish);
    const voidAmt = voids.reduce((s, o) => s + o.grand_total, 0);
    const payTot: Partial<Record<PayGroup, number>> = {};
    for (const o of sale) for (const [g, a] of Object.entries(payAmounts(o))) payTot[g as PayGroup] = (payTot[g as PayGroup] ?? 0) + (a ?? 0);
    const paySum = Object.values(payTot).reduce((s, a) => s + (a ?? 0), 0);
    const paySplit = PAY_GROUPS.filter((g) => (payTot[g] ?? 0) > 0).map((g) => ({ g, amt: payTot[g]!, pct: paySum ? (payTot[g]! / paySum) * 100 : 0 })).sort((a, b) => b.amt - a.amt);
    const prevNet = prevOrders && !filtersOn ? prevOrders.filter(countsAsSale).reduce((s, o) => s + o.grand_total, 0) : null;
    const delta = prevNet != null && prevNet > 0 ? ((net - prevNet) / prevNet) * 100 : null;
    return { count: sale.length, net, avg: sale.length ? net / sale.length : 0, items, voids: voids.length, voidAmt, paySplit, prevNet, delta };
  }, [filtered, prevOrders, filtersOn]);

  // ── บิลต้องตรวจ ──────────────────────────────────────────
  const issues = useMemo(() => {
    const by: Partial<Record<IssueKind, number>> = {};
    let n = 0;
    for (const o of rangeOrders) { const i = issueOf(o); if (i) { by[i] = (by[i] ?? 0) + 1; n++; } }
    const ids = new Set(rangeOrders.map((o) => o.id));
    const outside = all.filter((o) => !ids.has(o.id) && new Date(o.created_at).getTime() >= recentCut && issueOf(o)).length;
    return { n, by, outside, queued: rangeOrders.filter((o) => o.client_uuid && outboxOrNull?.[o.client_uuid]).length };
  }, [rangeOrders, all, issueOf, recentCut, outboxOrNull]);

  // ช่วงว่าง → แนะนำช่วงอื่นพร้อมจำนวนบิล
  const altCounts = useMemo(() => {
    const c = (k: RangeKey) => { const b = rangeBounds(k, customFrom, customTo); return all.filter((o) => inRange(o, b.from, b.to) && (!pq || matches.has(o.id))).length; };
    return { yesterday: c("yesterday"), "7d": c("7d"), "30d": c("30d") } as Record<"yesterday" | "7d" | "30d", number>;
  }, [all, customFrom, customTo, inRange, pq, matches]);
  const outsideMatches = pq ? matches.size - searched.length : 0;
  const matchSummary = useMemo(() => {
    const c: Partial<Record<MatchKind, number>> = {};
    for (const o of searched) { const m = matches.get(o.id); if (m) c[m.kind] = (c[m.kind] ?? 0) + 1; }
    return Object.entries(c) as [MatchKind, number][];
  }, [searched, matches]);

  // เปิด drawer อัตโนมัติเมื่อมาจาก Command Search (?focus=order_no)
  useEffect(() => {
    if (loading || !all.length) return;
    const no = new URLSearchParams(window.location.search).get("focus");
    if (no) { const o = all.find((x) => x.order_no === no); if (o) setDetail(o); }
  }, [loading, all]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail as { kind: string; key: string };
      if (d?.kind === "order") { const o = all.find((x) => x.order_no === d.key); if (o) setDetail(o); }
    };
    window.addEventListener("shd:focus", h);
    return () => window.removeEventListener("shd:focus", h);
  }, [all]);

  // ── คีย์ลัด: / ค้นหา · Esc ล้าง (↑↓ Enter อยู่ในตาราง) ──
  const overlayOpen = !!detail || !!voidTarget || !!approvalReq;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (overlayOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      const typing = !!tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SELECT" || tgt.isContentEditable);
      if (e.key === "/" && !typing) { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); return; }
      if (e.key === "Escape" && tgt === searchRef.current) { if (q) setQ(""); else searchRef.current?.blur(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [overlayOpen, q]);

  async function reprint(o: Order) {
    const docUrl = isLiveMode() ? await receiptLink(o.client_uuid) : null;
    const res = await printEscPos(
      session.printer,
      buildReceipt({ docUrl, order: o, branch, cashier: employee ?? undefined, company: COMPANY, width: session.printer.width, copyLabel: L("สำเนา / REPRINT", "COPY / REPRINT", "副本 / 补打") })
    );
    toast.push(
      res.ok
        ? { tone: "ok", title: t.pos.reprint }
        : { tone: "danger", title: t.pos.printFailed, body: res.error ?? undefined }
    );
  }

  function askVoid(o: Order) {
    if (!employee) return;
    // โหมดจริง: ระบบกลางตัดสินสิทธิ์อนุมัติเอง (ไม่เชื่อผู้อนุมัติจากเครื่อง)
    if (isLiveMode()) { setVoidTarget(o); return; }
    if (needsApproval(employee, "pos.void")) {
      setVoidTarget(o);
      setApprovalReq({
        kind: "void",
        minRole: "supervisor",
        branchId: branchId!,
        requestedBy: employee.id,
        amount: o.grand_total,
        reason: L(`ยกเลิกบิล ${o.order_no}`, `Void order ${o.order_no}`, `作废订单 ${o.order_no}`),
        payload: { order_no: o.order_no },
      });
      return;
    }
    setVoidTarget(o);
  }

  async function doVoid() {
    if (!voidTarget || !employee) return;
    if (isLiveMode()) {
      if (!voidTarget.client_uuid) { toast.push({ tone: "warn", title: L("บิลนี้ยังไม่อยู่ในระบบกลาง", "Bill not synced", "未同步") }); return; }
      try {
        const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", payload: {
          client_uuid: uuidv4(), order_client_uuid: voidTarget.client_uuid, kind: "void", type: "refund",
          refund_method: null, reason_code: "void", reason_note: voidReason || null, shift_id: session.shift?.id ?? null } }) });
        const j = await r.json(); if (!r.ok) throw Error(j.error);
        toast.push(j.approved_now
          ? { tone: "warn", title: L(`ยกเลิกบิลแล้ว · คืนเงิน ${formatTHB(j.refund_amount, false)}`, `Voided · refund ${formatTHB(j.refund_amount, false)}`, "已作废"), body: j.ow_linked ? L("บิลอยู่ใน JST แล้ว — สร้างงานให้ทีมคลังกลางทำรับคืนใน JST", "Task created for JST return", "已建任务") : voidTarget.order_no }
          : { tone: "info", title: L("ส่งคำขอยกเลิกบิลแล้ว — รอหัวหน้าอนุมัติที่หน้า คืน/เปลี่ยนสินค้า", "Void requested — awaiting approval", "已提交作废申请"), body: voidTarget.order_no });
      } catch (e) { toast.push({ tone: "danger", title: L("ยกเลิกบิลไม่สำเร็จ", "Void failed", "作废失败"), body: e instanceof Error ? e.message : String(e) }); return; }
      setVoidTarget(null); setVoidReason(""); await reload(); return;
    }
    await voidOrder(voidTarget.id, employee.id, voidReason || "-");
    setVoidTarget(null);
    setVoidReason("");
    await reload();
    toast.push({ tone: "warn", title: t.orders.void, body: voidTarget.order_no });
  }

  async function retrySync() {
    setFlushing(true);
    try { await flush(); } finally { setFlushing(false); await readOutbox(); }
  }

  if (!employee) return null;
  const showGp = can(employee, "report.gross_profit");
  const dateLoc = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-US";
  const prevLabel = range === "today" ? L("เมื่อวาน ณ เวลานี้", "yesterday by now", "昨天同一时间")
    : range === "yesterday" ? L("วันก่อนหน้า", "the day before", "前一天")
    : range === "7d" ? L("7 วันก่อนหน้า", "previous 7 days", "前7天") : L("30 วันก่อนหน้า", "previous 30 days", "前30天");
  const chip = (active: boolean, tone: "brand" | "danger" = "brand") => [
    "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-xs font-medium transition-colors whitespace-nowrap",
    active
      ? tone === "danger" ? "bg-danger text-white border-danger" : "bg-brand text-brandInk border-brand"
      : "bg-surface border-line text-ink hover:border-brand/40 hover:bg-surface2",
  ].join(" ");
  const count = (n: number | undefined, active: boolean) => (
    <span className={`tnum text-[10.5px] min-w-[1.25rem] text-center px-1 rounded-full ${active ? "bg-white/20" : "bg-surface2 text-muted"}`}>{formatInt(n ?? 0)}</span>
  );
  const firstIssueKinds = (Object.entries(issues.by) as [IssueKind, number][]).sort((a, b) => b[1] - a[1]);
  const rangeLabelShort: Record<RangeKey, string> = {
    today: L("วันนี้", "Today", "今天"), yesterday: L("เมื่อวาน", "Yesterday", "昨天"),
    "7d": L("7 วัน", "7 days", "7天"), "30d": L("30 วัน", "30 days", "30天"), custom: L("กำหนดเอง", "Custom", "自定义"),
  };

  const upd = loadedAt ? loadedAt.toLocaleTimeString(dateLoc, { hour: "2-digit", minute: "2-digit" }) : "";
  const kcell = "px-4 py-2.5 min-w-0 border-line";
  const emptyNode = loading && !all.length ? (
    <div className="p-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
  ) : error ? (
    <div className="py-12 px-6 text-center">
      <AlertTriangle size={26} className="mx-auto text-danger mb-2" />
      <p className="text-sm font-medium">{L("โหลดรายการบิลไม่สำเร็จ", "Couldn't load bills", "加载单据失败")}</p>
      <p className="text-xs text-muted mt-1 break-words">{error}</p>
      <Button variant="ghost" className="mt-3 h-9 text-xs" onClick={() => void reload()}><RefreshCw size={14} /> {L("ลองอีกครั้ง", "Try again", "重试")}</Button>
    </div>
  ) : !filtered.length ? (
    <div className="py-8 px-6 text-center">
      <EmptyState
        icon={<ReceiptText size={26} />}
        title={rangeOrders.length && filtersOn
          ? L("ไม่มีบิลที่ตรงกับตัวกรอง", "No bills match these filters", "没有符合筛选的单据")
          : pq ? L("ไม่พบบิลที่ค้นหา", "No bills match your search", "未找到相关单据")
          : L(`ยังไม่มีบิลช่วง${rangeLabelShort[range]}`, `No bills for ${rangeLabelShort[range].toLowerCase()}`, `${rangeLabelShort[range]}暂无单据`)}
        body={pq ? L("ลองพิมพ์เลขบิลบางส่วน, 4 ตัวท้ายเบอร์, SN หรือยอดเงิน", "Try part of a bill no., last 4 phone digits, an SN or an amount", "可尝试部分单号、电话后4位、序列号或金额") : undefined}
      />
      <div className="-mt-6 flex flex-wrap justify-center gap-2">
        {filtersOn && rangeOrders.length ? (
          <Button variant="ghost" className="h-9 text-xs" onClick={clearAll}><X size={14} /> {L("ล้างตัวกรอง", "Clear filters", "清除筛选")}</Button>
        ) : null}
        {(["yesterday", "7d", "30d"] as const).filter((k) => k !== range && altCounts[k] > 0).map((k) => (
          <Button key={k} variant="ghost" className="h-9 text-xs" onClick={() => setRange(k)}>
            {L("ดู", "View", "查看")} {rangeLabelShort[k]} <span className="tnum text-muted">({formatInt(altCounts[k])})</span>
          </Button>
        ))}
      </div>
    </div>
  ) : null;

  return (
    <PosPage
      title={t.orders.title}
      icon={<ReceiptText size={18} />}
      actions={
        <>
          {upd ? <span className="hidden sm:inline text-[11px] text-muted">{L("อัปเดต", "Updated", "更新于")} {upd}</span> : null}
          {live && (can(employee, "taxinv.request") || can(employee, "taxinv.manage")) ? (
            <button type="button" data-guide="taxinv-orders-btn" onClick={() => setTaxOpen(true)}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-line text-xs text-muted hover:text-ink hover:bg-surface2">
              <FileText size={14} /><span className="hidden sm:inline">{L("ขอใบกำกับภาษี", "Tax invoice request", "申请税票")}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void reload()}
            className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-line text-xs text-muted hover:text-ink hover:bg-surface2"
            title={t.common.refresh}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /><span className="hidden sm:inline">{t.common.refresh}</span>
          </button>
        </>
      }
    >
      <div className="p-4 sm:p-6 space-y-3">
        {/* ── แถบเตือนบิลต้องตรวจ ── */}
        {!loading && (issues.n > 0 || issues.outside > 0) ? (
          <div className="rounded-xl border border-warn/40 bg-warn/[0.07] px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="w-7 h-7 rounded-lg bg-warn/15 text-warn grid place-items-center shrink-0"><AlertTriangle size={15} /></span>
            <p className="text-[13px] font-semibold">
              {issues.n > 0
                ? L(`มี ${issues.n} บิลต้องตรวจ`, `${issues.n} bill(s) need attention`, `${issues.n} 张单据需检查`)
                : L(`มี ${issues.outside} บิลต้องตรวจในช่วง 7 วันที่ผ่านมา`, `${issues.outside} bill(s) in the last 7 days need attention`, `近7天有 ${issues.outside} 张单据需检查`)}
            </p>
            <p className="text-xs text-muted flex flex-wrap gap-x-2 gap-y-0.5 min-w-0 flex-1">
              {firstIssueKinds.map(([k, n]) => <span key={k}>{L(ISSUE_META[k].th, ISSUE_META[k].en, ISSUE_META[k].zh)} <b className="tnum text-ink">{n}</b></span>)}
              {issues.n > 0 && issues.outside > 0 ? <span>· {L(`นอกช่วงนี้อีก ${issues.outside}`, `${issues.outside} more outside this range`, `范围外另有 ${issues.outside}`)}</span> : null}
              <span>· {L("เปิดบิลเพื่อดูสาเหตุ — บิลที่ JST ไม่รับ กด \"ส่งใหม่\" ในรายละเอียดบิล ไม่ต้องเปิดบิลใหม่", "Open a bill to see why — JST-rejected bills can be resent from the bill detail", "打开单据查看原因 — JST 拒收的单据可在详情中重新发送")}</span>
            </p>
            <div className="flex flex-wrap gap-2 shrink-0">
              {issues.queued > 0 ? (
                <Button variant="ghost" className="h-8 px-3 text-xs" disabled={flushing} onClick={() => void retrySync()}>
                  <UploadCloud size={14} /> {flushing ? L("กำลังส่ง…", "Sending…", "发送中…") : L("ส่งขึ้นระบบกลางอีกครั้ง", "Retry upload", "重新上传")}
                </Button>
              ) : null}
              <Button className="h-8 px-3 text-xs" onClick={() => { if (issues.n === 0) setRange("7d"); setStatus("issues"); setPay(null); setCust("all"); setQ(""); }}>
                {L("ดูเฉพาะบิลที่ต้องตรวจ", "Show bills needing attention", "只看需检查的单据")}
              </Button>
            </div>
          </div>
        ) : null}

        {/* ── KPI แถบเดียว ── */}
        <div data-guide="pos-orders-kpi" className="card grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.7fr)] overflow-hidden">
          <div className={kcell}>
            <p className="text-[11px] text-muted flex items-center gap-1.5"><Wallet size={12} />{L("ยอดขายสุทธิ", "Net sales", "净销售额")}</p>
            {loading ? <Skeleton className="h-6 w-24 mt-1" /> : <p className="text-lg font-semibold tnum leading-tight truncate">฿{formatTHB(kpi.net, false)}</p>}
            <p className="text-[10.5px] truncate">
              {kpi.delta != null ? (
                <span className={`inline-flex items-center gap-1 font-medium ${kpi.delta >= 0 ? "text-ok" : "text-danger"}`}>
                  {kpi.delta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{kpi.delta >= 0 ? "+" : ""}{kpi.delta.toFixed(0)}%
                  <span className="text-muted font-normal">{L("เทียบ", "vs", "对比")} {prevLabel}</span>
                </span>
              ) : (
                <span className="text-muted">{kpi.prevNet === 0 && kpi.net > 0 ? L("ช่วงก่อนหน้าไม่มียอด", "No sales in prior period", "上期无销售") : filtersOn ? L("ตามตัวกรองที่เลือก", "Matching current filters", "按当前筛选") : L("ไม่รวมบิลยกเลิก/คืนครบ", "Excludes voided/refunded", "不含作废/全退")}</span>
              )}
            </p>
          </div>
          <div className={`${kcell} border-l`}>
            <p className="text-[11px] text-muted flex items-center gap-1.5"><ReceiptText size={12} />{L("บิล", "Bills", "单数")}</p>
            {loading ? <Skeleton className="h-6 w-12 mt-1" /> : <p className="text-lg font-semibold tnum leading-tight">{formatInt(kpi.count)}</p>}
            <p className="text-[10.5px] text-muted truncate tnum">{formatInt(kpi.items)} {L("ชิ้น", "items", "件")} · {kpi.count ? (kpi.items / kpi.count).toFixed(1) : "0"} {L("ชิ้น/บิล", "per bill", "件/单")}</p>
          </div>
          <div className={`${kcell} border-t sm:border-t-0 sm:border-l`}>
            <p className="text-[11px] text-muted">{L("เฉลี่ยต่อบิล", "Avg per bill", "客单价")}</p>
            {loading ? <Skeleton className="h-6 w-20 mt-1" /> : <p className="text-lg font-semibold tnum leading-tight truncate">฿{formatTHB(kpi.avg, false)}</p>}
            <p className="text-[10.5px] text-muted truncate">{L("ยอดสุทธิ ÷ บิลที่นับยอด", "Net ÷ counted bills", "净额 ÷ 计入单数")}</p>
          </div>
          <div className={`${kcell} border-t border-l sm:border-t-0`}>
            <p className="text-[11px] text-muted flex items-center gap-1.5"><Ban size={12} />{L("ยกเลิก / คืน", "Voids / returns", "作废 / 退货")}</p>
            {loading ? <Skeleton className="h-6 w-12 mt-1" /> : (
              <p className={`text-lg font-semibold tnum leading-tight truncate ${kpi.voids ? "text-danger" : ""}`}>
                {formatInt(kpi.voids)}{kpi.voids ? <span className="text-xs font-medium text-muted"> · ฿{formatTHB(kpi.voidAmt, false)}</span> : null}
              </p>
            )}
            <p className="text-[10.5px] truncate">
              {issues.n > 0
                ? <button type="button" onClick={() => setStatus("issues")} className="text-warn font-medium hover:underline">{L(`ต้องตรวจ ${issues.n} บิล`, `${issues.n} need attention`, `${issues.n} 张需检查`)}</button>
                : <span className="text-ok">{L("ไม่มีบิลค้างตรวจ", "Nothing to check", "无待检查单据")}</span>}
            </p>
          </div>
          <div className={`${kcell} col-span-2 sm:col-span-4 lg:col-span-1 border-t lg:border-t-0 lg:border-l`}>
            <p className="text-[11px] text-muted flex items-center gap-1.5"><Wallet size={12} />{L("รับเงินด้วย", "Paid by", "收款方式")}</p>
            {loading ? <Skeleton className="h-2.5 w-full mt-2" /> : kpi.paySplit.length ? (
              <>
                <div className="mt-1.5 h-2.5 w-full rounded-full overflow-hidden flex bg-surface2" role="img" aria-label={kpi.paySplit.map((p) => `${payLabel(p.g, L)} ${p.pct.toFixed(0)}%`).join(", ")}>
                  {kpi.paySplit.map((p) => <span key={p.g} className={`${PAY_META[p.g].bar} h-full border-r border-surface last:border-r-0`} style={{ width: `${p.pct}%` }} title={`${payLabel(p.g, L)} ฿${formatTHB(p.amt, false)}`} />)}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px]">
                  {kpi.paySplit.slice(0, 5).map((p) => (
                    <span key={p.g} className="inline-flex items-center gap-1 whitespace-nowrap"><span className={`w-2 h-2 rounded-sm ${PAY_META[p.g].bar}`} />{payLabel(p.g, L)} <b className="tnum">{p.pct.toFixed(0)}%</b><span className="text-muted tnum">฿{formatTHB(p.amt, false)}</span></span>
                  ))}
                </div>
              </>
            ) : <p className="text-sm text-muted mt-1">—</p>}
          </div>
        </div>

        {/* ── ตารางบิลแบบ Excel (แถบเครื่องมือแถวเดียว: ช่วง · ค้นหา · ตัวกรอง · คอลัมน์ · Excel) ── */}
        {!branchId ? (
          <div className="card"><EmptyState icon={<ReceiptText size={26} />} title={L("เลือกสาขาก่อน เพื่อดูรายการบิล", "Pick a branch to see its bills", "请先选择门店以查看单据")} body={L("กดปุ่มสาขาที่แถบด้านบน", "Use the branch button in the top bar", "点击顶部栏的门店按钮")} /></div>
        ) : (
          <OrdersTable
            orders={filtered}
            live={live}
            locale={locale}
            L={L}
            employee={employee}
            owStatus={owStatus}
            taxStatus={taxStatus}
            issueOf={issueOf}
            staffOf={staffOf}
            matches={matches}
            searching={!!pq}
            keysDisabled={overlayOpen}
            searchRef={searchRef}
            loading={loading}
            onOpen={setDetail}
            onReprint={(x) => void reprint(x)}
            onVoid={askVoid}
            empty={emptyNode}
            toolbar={
              <>
                <Segmented
                  size="sm"
                  value={range}
                  onChange={setRange}
                  options={(["today", "yesterday", "7d", "30d", "custom"] as RangeKey[]).map((k) => ({
                    value: k,
                    label: k === "custom"
                      ? <span className="inline-flex items-center gap-1" title={rangeLabelShort.custom}><CalendarRange size={14} /></span>
                      : rangeLabelShort[k],
                  }))}
                />
                {range === "custom" ? (
                  <span className="flex items-center gap-1.5">
                    <Input type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 w-36 text-xs" aria-label={L("ตั้งแต่", "From", "从")} />
                    <span className="text-muted text-xs">–</span>
                    <Input type="date" value={customTo} min={customFrom} max={toDateInput(new Date())} onChange={(e) => setCustomTo(e.target.value)} className="h-9 w-36 text-xs" aria-label={L("ถึง", "To", "至")} />
                  </span>
                ) : null}
                <div data-guide="pos-orders-search" className="relative w-full sm:w-64 xl:w-72">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    ref={searchRef}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={L("บิล · ลูกค้า/เบอร์ · สินค้า · SN · ยอด", "Bill · customer/phone · item · SN · amount", "单号 · 客户/电话 · 商品 · 序列号 · 金额")}
                    title={L("ค้นหา เลขบิล · ลูกค้า/เบอร์ · SKU/ชื่อสินค้า · SN · ยอดเงิน · เลขอ้างอิงชำระ · พนักงาน (กด / เพื่อค้นหา)", "Search bill no. · customer/phone · SKU/product · SN · amount · payment ref · staff (press /)", "搜索 单号 · 客户/电话 · SKU/商品 · 序列号 · 金额 · 付款参考号 · 员工（按 / ）")}
                    className="pl-8 pr-9 h-9 text-xs"
                    aria-label={t.common.search}
                  />
                  {q ? (
                    <button type="button" onClick={() => { setQ(""); searchRef.current?.focus(); }} className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center rounded-md text-muted hover:bg-surface2" aria-label={t.common.reset}><X size={14} /></button>
                  ) : (
                    <kbd className="hidden md:inline-grid absolute right-2 top-1/2 -translate-y-1/2 h-5 min-w-5 px-1 place-items-center rounded border border-line bg-surface2 text-[10px] text-muted font-mono">/</kbd>
                  )}
                </div>
                {([
                  ["all", L("ทั้งหมด", "All", "全部")],
                  ["completed", L("สำเร็จ", "Completed", "已完成")],
                  ["voided", L("ยกเลิก/คืน", "Voided/returned", "作废/退货")],
                ] as [StatusF, string][]).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setStatus(k)} className={chip(status === k)}>{label}{count(facets.st[k], status === k)}</button>
                ))}
                <button type="button" data-guide="pos-orders-issues" onClick={() => setStatus(status === "issues" ? "all" : "issues")} className={chip(status === "issues", "danger")}>
                  <AlertTriangle size={12} className={status === "issues" ? "" : facets.st.issues ? "text-warn" : "text-muted"} />
                  {L("มีปัญหา", "Issues", "有问题")}{count(facets.st.issues, status === "issues")}
                </button>
                <span className="w-px h-5 bg-line hidden sm:block" />
                {PAY_GROUPS.filter((g) => (facets.py[g] ?? 0) > 0 || pay === g).map((g) => (
                  <button key={g} type="button" onClick={() => setPay(pay === g ? null : g)} className={chip(pay === g)}>
                    <span className={`w-2 h-2 rounded-sm ${PAY_META[g].bar}`} />{payLabel(g, L)}{count(facets.py[g], pay === g)}
                  </button>
                ))}
                <span className="w-px h-5 bg-line hidden sm:block" />
                {([["member", L("มีลูกค้า", "Customer", "有客户")], ["walkin", L("ทั่วไป", "Walk-in", "散客")]] as [CustF, string][]).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setCust(cust === k ? "all" : k)} className={chip(cust === k)} title={k === "member" ? L("บิลที่มีข้อมูลลูกค้า", "Bills with customer info", "有客户信息的单据") : L("บิลลูกค้าทั่วไป (ไม่ระบุลูกค้า)", "Walk-in bills", "散客单据")}>
                    <Users size={12} />{label}{count(facets.cu[k], cust === k)}
                  </button>
                ))}
                {filtersOn ? (
                  <button type="button" onClick={clearAll} className="h-8 px-1.5 text-xs text-muted hover:text-ink inline-flex items-center gap-1"><X size={13} />{L("ล้าง", "Clear", "清除")}</button>
                ) : null}
              </>
            }
            subbar={pq ? (
              <p className="text-xs text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                <Sparkles size={13} className="text-brand" />
                <span>{L(`พบ ${searched.length} บิล`, `${searched.length} bill(s) found`, `找到 ${searched.length} 张`)}</span>
                {matchSummary.map(([k, n]) => (
                  <span key={k} className="inline-flex items-center gap-1 rounded-full bg-brand/10 text-brand px-2 py-0.5 font-medium">
                    {L("จาก", "by", "按")} {L(MATCH_META[k].th, MATCH_META[k].en, MATCH_META[k].zh)} <b className="tnum">{n}</b>
                  </span>
                ))}
                {outsideMatches > 0 ? (
                  <button type="button" onClick={() => setRange(range === "30d" ? "custom" : altCounts["7d"] > searched.length && range !== "7d" ? "7d" : "30d")} className="text-brand font-medium hover:underline">
                    {L(`+ อีก ${outsideMatches} บิลนอกช่วงนี้`, `+ ${outsideMatches} more outside this range`, `+ 范围外另有 ${outsideMatches} 张`)}
                  </button>
                ) : null}
              </p>
            ) : null}
          />
        )}
        <p className="hidden md:block text-[11px] text-muted text-center">
          {L("คีย์ลัด: / ค้นหา · ↑ ↓ เลือกบิล · Enter เปิด · Esc ล้างคำค้น · กดหัวคอลัมน์ = เรียง/กรอง · คลิกขวาที่แถว = เมนู", "Shortcuts: / search · ↑ ↓ select · Enter open · Esc clear · tap a header to sort/filter · right-click a row for actions", "快捷键：/ 搜索 · ↑ ↓ 选择 · Enter 打开 · Esc 清除 · 点表头排序/筛选 · 右键行打开菜单")}
        </p>
      </div>

      {/* Transaction Center — รายละเอียดบิลแบบเต็ม */}
      <OrderDrawer
        order={detail}
        branch={branch}
        employee={employee}
        showGp={showGp}
        onClose={() => setDetail(null)}
        onReprint={(o) => void reprint(o)}
        onVoid={(o) => { setDetail(null); askVoid(o); }}
      />
      <TaxRequestModal open={taxOpen} onClose={() => setTaxOpen(false)} onDone={() => setTaxNonce((n) => n + 1)} />

      {/* ยกเลิกบิล */}
      <Modal
        open={Boolean(voidTarget) && !approvalReq}
        onClose={() => setVoidTarget(null)}
        title={t.orders.void}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setVoidTarget(null)}>{t.common.cancel}</Button>
            <Button variant="danger" disabled={!voidReason.trim()} onClick={() => void doVoid()}>{t.orders.void}</Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm">
            {voidTarget?.order_no} · <span className="tnum font-semibold">{formatTHB(voidTarget?.grand_total ?? 0)}</span>
          </p>
          <p className="text-xs text-muted">{isLiveMode()
            ? L("ระบบกลางคิดยอดคืนเงินจากบิลจริง · ผู้ไม่มีสิทธิ์อนุมัติจะเป็นคำขอรอหัวหน้า · บิลที่เข้า JST แล้ว สินค้าจะกลับเข้าสต๊อกหลังทีมคลังกลางทำรับคืนใน JST · ระบบไม่ได้โอนเงินคืนให้", "Server computes refund; JST-synced bills restock after central team processes the return; no money is sent automatically", "系统计算退款；已入JST的单据需中央仓处理退货后回库")
            : L("สินค้าจะถูกคืนเข้าสต๊อกอัตโนมัติ และบันทึกลง audit log", "Items are returned to stock automatically and logged to the audit log", "商品将自动退回库存并记入审计日志")}</p>
          <Field label={t.orders.voidReason}>
            <Input autoFocus value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <ApprovalModal
        request={approvalReq}
        onClose={() => setApprovalReq(null)}
        onApproved={() => toast.push({ tone: "ok", title: t.approval.approved })}
      />
    </PosPage>
  );
}
