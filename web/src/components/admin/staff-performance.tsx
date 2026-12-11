"use client";
// =====================================================================
// ผลงานพนักงาน — แท็บในหน้ายอดขาย (/admin/sales?tab=staff · /admin/employees พามาที่นี่)
//   มุมมอง: แดชบอร์ด · ตาราง · ตามตำแหน่ง (ตำแหน่ง | ทีมสาขา) · รายบุคคล (?person=)
//   ตัวกรองหลัก (วันที่/แบรนด์/สาขา/แหล่ง POS-Lark/มุมมอง/แชร์) อยู่บนหน้ายอดขาย · แท็บนี้เพิ่ม: ตำแหน่ง + ค้นหาคน (?srole= ?sq=)
//   ตัวเลขจาก lib/staff-perf (ปันยอดบิลตามรายการ) → ผลรวมทุกคน + "ไม่ระบุพนักงาน" = ยอดหน้ายอดขายพอดี · เทียบช่วงก่อนหน้า (ยาวเท่ากัน)
//   กดตัวเลข = เจาะที่มา (SalesDrill เฉพาะส่วนของคนนั้น) · กดแถว = รายบุคคล · Excel/เปิดใน Excel ของแอป (คน = ป้าย @ · เงิน ฿ · สาขา/แบรนด์)
//   สิทธิ์: report.employee_perf (หน้ายอดขาย) · ต้นทุน/กำไร = report.cost · ค่าคอม = commission.view · ขอบเขต own = เห็นเฉพาะตัวเอง
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Award, BarChart3, Briefcase, ChevronLeft, ChevronRight, Clock, Coins, Crown, ExternalLink, LayoutDashboard, Network, Package, Receipt, RotateCcw, Search, ShoppingBag, Store, Table2, TrendingUp, UserX, Users, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { loadAllPositions } from "@/lib/data/org";
import { isLiveMode } from "@/lib/supabase/client";
import type { Branch, Brand, Employee, Order } from "@/lib/types";
import { Card, CardHeader, EmptyState, KpiTile, Avatar, Segmented, Input, Badge } from "@/components/ui";
import { ExportShareBar } from "@/components/admin/export-share";
import { XTable, type XCol } from "@/components/admin/xtable";
import { DropdownFilter, type DdOpt } from "@/components/admin/dropdown-filter";
import { SalesDrill, type DrillCtx, type DrillFilter } from "@/components/admin/sales-drill";
import { DataFreshnessBadge } from "@/components/admin/data-freshness-badge";
import { OrderTraceDrawer } from "@/components/order-trace";
import { LarkBillDrawer } from "@/components/admin/lark-bill-drawer";
import { AreaChart, Sparkline, SERIES_COLORS } from "@/components/charts";
import { RankedBars } from "@/components/charts-rich";
import { salesSeries, type TimeGran } from "@/lib/analytics";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { ROLE_LABEL, can } from "@/lib/permissions";
import { positionLabel, positionLevel, type Locale } from "@/lib/positions";
import { isCountedSale, saleAt, bkkDay } from "@/lib/sales-basis";
import { hiddenCols } from "@/lib/field-access";
import { paymentLabel, CHANNEL_LABEL } from "@/lib/finance";
import { personRefOf } from "@/lib/sheets/table-types";
import type { ExcelCol } from "@/lib/export";
import { staffAggregate, ordersOfPerson, sparkSeries, pctChange, type StaffAgg } from "@/lib/staff-perf";
import type { CtxItem } from "@/components/admin/xgrid";

type View = "dashboard" | "table" | "person" | "position";
type Pos = { branch_id: string; employee_id: string; title: string };
/** แถวคน (รวมยอด + ข้อมูลประกอบ) */
type P = StaffAgg & {
  name: string; sub: string; code: string; photo: string | null; email: string | null; isLark: boolean;
  roleKey: string; roleLabel: string; posLabel: string; branchId: string | null; branchIds: string[]; brandIds: string[];
  prevSales: number | null; prevBills: number | null; delta: number | null; commission: number | null; rank: number;
  avg: number; ipb: number; discPct: number; retRate: number; multiPct: number; spark: number[];
};
type Group = { key: string; label: string; people: number; active: number; sales: number; bills: number; units: number; prev: number | null; avgPerson: number; avgBill: number; share: number; members: P[] };
export type StaffFilterPatch = { brandIds?: string[]; branchIds?: string[]; salespersonIds?: string[]; day?: string };

const baht = (n: number) => formatTHB(n, false);
const pctTxt = (n: number | null, digits = 1) => (n == null || !Number.isFinite(n) ? "—" : `${n >= 0 ? "+" : ""}${n.toFixed(digits)}%`);
/** "Tiw - Pheerachan (Senior …)" → ["Tiw - Pheerachan", "Senior …"] */
function splitName(label: string): [string, string] { const m = label.match(/^(.*?)\s*\((.+)\)\s*$/); return m ? [m[1], m[2]] : [label, ""]; }

export function StaffPerformance({ filtered, prevFiltered, employees, branches, brands, positions, range, onFilter }: {
  filtered: Order[]; prevFiltered?: Order[] | null; employees: Employee[]; branches: Branch[]; brands: Brand[];
  initialPerson?: string | null; positions?: Pos[] | null; range: { from: Date; to: Date };
  /** กรองทั้งหน้ายอดขาย (จากตัวเจาะ/กราฟ) */ onFilter?: (patch: StaffFilterPatch) => void;
}) {
  const { locale, L } = useI18n();
  const { employee } = useSession();
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams();
  // ── สถานะใน URL (ปุ่มย้อนกลับ/ลิงก์แชร์/มุมมองที่บันทึก พากลับมาที่เดิม) ──
  const svRaw = sp.get("sv") as View | null;
  const baseView: Exclude<View, "person"> = svRaw === "table" || svRaw === "position" ? svRaw : "dashboard";
  const personId = sp.get("person");
  const view: View = personId ? "person" : baseView;
  const roleSel = useMemo(() => (sp.get("srole") ?? "").split(",").filter(Boolean), [sp]);
  const q = sp.get("sq") ?? "";
  const grpBy: "role" | "branch" = sp.get("sgrp") === "branch" ? "branch" : "role";
  const mode: "table" | "chart" = sp.get("smode") === "chart" ? "chart" : "table";
  const pushedRef = useRef(false);
  const nav = (patch: Record<string, string | null>, push = false) => {
    const u = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v) u.set(k, v); else u.delete(k); }
    if (u.get("sv") === "dashboard") u.delete("sv");
    router[push ? "push" : "replace"](`${pathname}?${u}`, { scroll: false });
  };
  const setView = (v: Exclude<View, "person">) => nav({ sv: v, person: null });
  const openPerson = (id: string) => { if (!personId) pushedRef.current = true; nav({ person: id }, !personId); };
  const closePerson = () => { if (pushedRef.current) { pushedRef.current = false; router.back(); } else nav({ person: null }); };
  const [qDraft, setQDraft] = useState(q);
  useEffect(() => setQDraft(q), [q]);
  useEffect(() => { const id = setTimeout(() => { if (qDraft !== q) nav({ sq: qDraft.trim() || null }); }, 250); return () => clearTimeout(id); }, [qDraft]); // eslint-disable-line react-hooks/exhaustive-deps

  const [gran, setGran] = useState<TimeGran>("day");
  const [metric, setMetric] = useState<"sales" | "bills" | "avg" | "ipb">("sales");
  const [selGroup, setSelGroup] = useState<string | null>(null);
  const [drill, setDrill] = useState<{ title: string; orders: Order[]; prev: Order[]; start: DrillFilter[] } | null>(null);
  const [traceBill, setTraceBill] = useState<Order | null>(null);

  // ── สิทธิ์ ──
  const showCost = can(employee, "report.cost");
  const showComm = can(employee, "commission.view");
  const canMap = can(employee, "integration.manage");
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "sales"), [employee?.field_access]);
  const showDisc = !noCols.has("discount");
  const ownOnly = employee?.data_scope === "own";

  // ── ตำแหน่งจากผังองค์กร (โหมดจริงมากับข้อมูลยอดขาย · สาธิตโหลดในเครื่อง) ──
  const [allPos, setAllPos] = useState<Pos[]>([]);
  useEffect(() => { if (positions) setAllPos(positions); else void loadAllPositions().then(setAllPos); }, [positions]);
  const empBestPos = useMemo(() => {
    const m = new Map<string, { code: string; branchId: string }>();
    for (const p of allPos) { if (!p.title) continue; const cur = m.get(p.employee_id); if (!cur || positionLevel(p.title) > positionLevel(cur.code)) m.set(p.employee_id, { code: p.title, branchId: p.branch_id }); }
    return m;
  }, [allPos]);

  // ── ค่าคอมถึงวันนี้รายคน (commission.view · โหมดจริง) ──
  const [comm, setComm] = useState<Map<string, number> | null>(null);
  useEffect(() => {
    if (!showComm || !isLiveMode()) return;
    let alive = true;
    void fetch("/api/admin/commission/explore?view=people", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: { people?: { employee_id: string | null; lark: string | null; commission: number }[] } | null) => {
      if (!alive || !j?.people) return;
      const m = new Map<string, number>();
      for (const p of j.people) { const k = p.employee_id ?? (p.lark ? `larkp:${p.lark}` : null); if (k) m.set(k, (m.get(k) ?? 0) + p.commission); }
      setComm(m);
    }).catch(() => {});
    return () => { alive = false; };
  }, [showComm]);

  // ── ชื่อ ──
  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const branchById = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const branchName = (id: string | null | undefined) => { const b = id ? branchById.get(id) : null; return b ? (locale === "th" ? b.name_th ?? b.name : b.name) : "—"; };
  const brandName = (id: string) => brands.find((x) => x.id === id)?.name ?? L("แบรนด์อื่น", "Other brand", "其他品牌");
  const branchBrand = (id: string) => branchById.get(id)?.brand_id ?? null;
  const posLabel = (code: string) => positionLabel(code, locale as Locale);
  const larkRole = L("พนักงานขาย (Lark)", "Salesperson (Lark)", "销售员 (Lark)");
  const nameOf = (id: string) => { const e = empById.get(id); return e ? (e.nickname || e.first_name || id) : id.startsWith("larkp:") ? id.slice(6) : id; };

  // ── รวมยอด (ช่วงนี้ + ช่วงก่อนหน้า) ──
  const agg = useMemo(() => staffAggregate(filtered, branchBrand), [filtered, branches]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevAgg = useMemo(() => (prevFiltered ? staffAggregate(prevFiltered, branchBrand) : null), [prevFiltered, branches]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevById = useMemo(() => new Map((prevAgg?.rows ?? []).map((r) => [r.id, r])), [prevAgg]);

  const people = useMemo<P[]>(() => {
    const ids = new Set(agg.rows.map((r) => r.id));
    const base: StaffAgg[] = [...agg.rows];
    // คนที่มีตำแหน่งในผังแต่ยังไม่มียอด (เฉพาะสาขาที่อยู่ในตัวกรองนี้) → แถวยอด 0 ใช้ในมุมมองตามตำแหน่ง/ช่องว่างการขาย
    const seenBranches = new Set(filtered.map((o) => o.branch_id));
    for (const [eid, pos] of empBestPos) if (!ids.has(eid) && empById.has(eid) && seenBranches.has(pos.branchId)) base.push({ id: eid, sales: 0, bills: 0, units: 0, gp: 0, discount: 0, multiBills: 0, giftLines: 0, lines: 0, returnBills: 0, returnedUnits: 0, voids: 0, lastSale: null, activeDays: 0, days: new Map(), branchSales: new Map(), brandSales: new Map(), lark: 0, pos: 0 });
    const list = base.map((r) => {
      const e = empById.get(r.id);
      const isLark = r.id.startsWith("larkp:");
      const [nm, paren] = splitName(e ? (e.nickname || e.first_name || r.id) : nameOf(r.id));
      const full = e ? [e.first_name, e.last_name].filter(Boolean).join(" ") : "";
      const bp = empBestPos.get(r.id);
      const pl = bp ? posLabel(bp.code) : "";
      const roleLabel = isLark ? larkRole : pl || (e ? ROLE_LABEL[e.role]?.[locale as "th" | "en" | "zh"] ?? e.role : L("ไม่ทราบตำแหน่ง", "Unknown role", "未知职位"));
      const brs = [...r.branchSales.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
      const branchId = brs[0] ?? e?.home_branch_id ?? bp?.branchId ?? null;
      const prev = prevById.get(r.id);
      const prevSales = prevAgg ? prev?.sales ?? 0 : null;
      return {
        ...r, name: nm, sub: [paren, full && full !== nm ? full : "", e?.job_title ?? ""].filter(Boolean)[0] ?? "", code: e?.employee_code && !e.employee_code.includes("@") ? e.employee_code : "",
        photo: e?.photo_url ?? null, email: e?.email ?? null, isLark, roleKey: roleLabel, roleLabel, posLabel: pl,
        branchId, branchIds: brs.length ? brs : branchId ? [branchId] : [], brandIds: [...r.brandSales.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k),
        prevSales, prevBills: prevAgg ? prev?.bills ?? 0 : null, delta: prevSales == null ? null : pctChange(r.sales, prevSales),
        commission: comm ? comm.get(r.id) ?? 0 : null, rank: 0,
        avg: r.bills ? r.sales / r.bills : 0, ipb: r.bills ? r.units / r.bills : 0, discPct: r.sales + r.discount > 0 ? (r.discount / (r.sales + r.discount)) * 100 : 0,
        retRate: r.bills + r.returnBills > 0 ? (r.returnBills / (r.bills + r.returnBills)) * 100 : 0, multiPct: r.bills ? (r.multiBills / r.bills) * 100 : 0,
        spark: sparkSeries(r.days, range.from, range.to),
      } as P;
    }).sort((a, b) => b.sales - a.sales);
    list.forEach((p, i) => { p.rank = p.sales > 0 ? i + 1 : 0; });
    return ownOnly ? list.filter((p) => p.id === employee?.id) : list;
  }, [agg, prevAgg, prevById, empBestPos, empById, comm, range.from, range.to, locale, ownOnly, employee?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── ตัวกรองของแท็บนี้: ตำแหน่ง + ค้นหาคน ──
  const roleOpts: DdOpt[] = useMemo(() => {
    const m = new Map<string, { n: number; v: number }>();
    for (const p of people) { const x = m.get(p.roleKey) ?? { n: 0, v: 0 }; x.n++; x.v += p.sales; m.set(p.roleKey, x); }
    return [...m.entries()].map(([k, x]) => ({ value: k, label: k, count: x.n, amount: x.v })).sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  }, [people]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return people.filter((p) => (!roleSel.length || roleSel.includes(p.roleKey)) && (!term || `${p.name} ${p.sub} ${p.code} ${p.email ?? ""} ${p.roleLabel}`.toLowerCase().includes(term)));
  }, [people, roleSel, q]);
  const sellers = useMemo(() => list.filter((p) => p.sales > 0 || p.bills > 0 || p.returnBills > 0), [list]);
  const narrowed = roleSel.length > 0 || !!q.trim();

  // ── KPI ทีม ──
  const team = useMemo(() => {
    const s = (fn: (p: P) => number) => sellers.reduce((a, p) => a + fn(p), 0);
    const sales = narrowed ? s((p) => p.sales) : agg.total.sales;
    const bills = narrowed ? new Set(sellers.flatMap((p) => ordersOfPerson(filtered, p.id).map((o) => o.id))).size : agg.total.bills;
    const units = narrowed ? s((p) => p.units) : agg.total.units;
    const pSales = prevAgg ? (narrowed ? s((p) => p.prevSales ?? 0) : prevAgg.total.sales) : null;
    const pBills = prevAgg ? (narrowed ? s((p) => p.prevBills ?? 0) : prevAgg.total.bills) : null;
    const pUnits = prevAgg && !narrowed ? prevAgg.total.units : null;
    const active = sellers.filter((p) => p.sales > 0).length;
    const pActive = prevAgg ? prevAgg.rows.filter((r) => r.sales > 0 && (!narrowed || sellers.some((p) => p.id === r.id))).length : null;
    const disc = s((p) => p.discount), multi = s((p) => p.multiBills), pb = s((p) => p.bills), gifts = s((p) => p.giftLines), lines = s((p) => p.lines);
    const ret = s((p) => p.returnBills);
    return { sales, bills, units, avg: bills ? sales / bills : 0, ipb: bills ? units / bills : 0, active, pSales, pBills, pUnits, pActive, pAvg: pSales != null && pBills ? pSales / pBills : null,
      discPct: s((p) => p.sales) + disc > 0 ? (disc / (s((p) => p.sales) + disc)) * 100 : 0, multiPct: pb ? (multi / pb) * 100 : 0, giftPct: lines ? (gifts / lines) * 100 : 0, retRate: pb + ret ? (ret / (pb + ret)) * 100 : 0, ret };
  }, [sellers, narrowed, agg, prevAgg, filtered]);
  const best = sellers.find((p) => p.sales > 0) ?? null;

  // ── เจาะที่มา ──
  const drillCtx: DrillCtx = useMemo(() => ({
    branchName: (id) => branchName(id), brandName, personName: nameOf,
    payLabel: (m) => paymentLabel(m, locale as "th" | "en" | "zh"), chanLabel: (c) => CHANNEL_LABEL[c as keyof typeof CHANNEL_LABEL]?.[locale as "th" | "en" | "zh"] ?? c, branchBrand,
  }), [branches, brands, employees, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const drillPerson = (p: P) => setDrill({ title: `${p.name} · ${L("ยอดขาย", "Sales", "销售额")}`, orders: ordersOfPerson(filtered, p.id), prev: ordersOfPerson(prevFiltered ?? [], p.id), start: [] });
  const drillPeople = (title: string, ps: P[]) => setDrill({ title, orders: ps.flatMap((p) => ordersOfPerson(filtered, p.id)), prev: ps.flatMap((p) => ordersOfPerson(prevFiltered ?? [], p.id)), start: [] });
  const drillTeam = () => (narrowed ? drillPeople(L("ยอดขายตามตัวกรอง", "Filtered sales", "筛选后销售"), sellers) : setDrill({ title: L("ยอดขายทั้งทีม", "Team sales", "团队销售"), orders: filtered, prev: prevFiltered ?? [], start: [] }));
  const applyDrill = (path: DrillFilter[]) => {
    if (!onFilter) return;
    const patch: StaffFilterPatch = {};
    for (const f of path) {
      if (f.dim === "brand" && f.value !== "(ไม่ระบุ)") patch.brandIds = [f.value];
      else if (f.dim === "branch" && !f.value.startsWith("lark:")) patch.branchIds = [f.value];
      else if (f.dim === "person" && f.value !== "(ไม่ระบุ)") patch.salespersonIds = [f.value];
      else if (f.dim === "day") patch.day = f.value;
    }
    onFilter(patch); setDrill(null);
  };

  // ── ช่องว่างการขาย ──
  const coverage = useMemo(() => {
    if (ownOnly) return null;
    const days = (+range.to - +range.from) / 86400_000;
    const cutoff = new Date(+range.to - 7 * 86400_000).toISOString();
    const seen = new Set(filtered.map((o) => o.branch_id));
    const byId = new Map(people.map((p) => [p.id, p]));
    // บัญชีร้าน "[Brand Shop] …" เป็นบัญชีเครื่อง ไม่ใช่คน — ไม่นับ
    const idle = employees.filter((e) => e.status === "active" && ["staff", "supervisor", "manager"].includes(e.role) && !(e.first_name ?? "").trim().startsWith("[") && ((e.home_branch_id && seen.has(e.home_branch_id)) || e.branch_ids?.some((b) => seen.has(b))))
      .map((e) => ({ e, p: byId.get(e.id) })).filter(({ p }) => !p?.lastSale || (days >= 7 && p.lastSale < cutoff))
      .map(({ e, p }) => ({ id: e.id, name: e.nickname || e.first_name, photo: e.photo_url ?? null, last: p?.lastSale ?? null, branch: e.home_branch_id }))
      .sort((a, b) => (b.last ?? "").localeCompare(a.last ?? ""));
    const lark = people.filter((p) => p.isLark && p.sales > 0);
    return { idle, days7: days >= 7, lark, larkSales: lark.reduce((a, p) => a + p.sales, 0) };
  }, [people, employees, filtered, range.from, range.to, ownOnly]);

  // ── กลุ่ม (ตำแหน่ง / ทีมสาขา) ──
  const groups = useMemo<Group[]>(() => {
    const m = new Map<string, Group>();
    const total = sellers.reduce((a, p) => a + p.sales, 0) || 1;
    for (const p of list) {
      const key = grpBy === "role" ? p.roleKey : p.branchId ?? "-";
      const g = m.get(key) ?? { key, label: grpBy === "role" ? p.roleLabel : p.branchId ? branchName(p.branchId) : L("ไม่ระบุสาขา", "No branch", "未指定门店"), people: 0, active: 0, sales: 0, bills: 0, units: 0, prev: prevAgg ? 0 : null, avgPerson: 0, avgBill: 0, share: 0, members: [] };
      g.people++; if (p.sales > 0) g.active++; g.sales += p.sales; g.bills += p.bills; g.units += p.units; if (g.prev != null) g.prev += p.prevSales ?? 0; g.members.push(p);
      m.set(key, g);
    }
    return [...m.values()].map((g) => ({ ...g, avgPerson: g.people ? g.sales / g.people : 0, avgBill: g.bills ? g.sales / g.bills : 0, share: (g.sales / total) * 100 })).sort((a, b) => b.sales - a.sales);
  }, [list, sellers, grpBy, prevAgg, branches, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeGroup = groups.find((g) => g.key === selGroup) ?? groups[0] ?? null;

  const dl = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB";
  const dateTxt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(dl, { day: "numeric", month: "short", year: "2-digit" }) : "—");

  // ── ตารางคน (ใช้ในตาราง/สมาชิกกลุ่ม) ──
  const peopleCols: XCol<P>[] = [
    { key: "rank", label: L("อันดับ", "Rank", "排名"), type: "number", right: true, width: 64, text: (p) => (p.rank ? String(p.rank) : ""), render: (p) => (p.rank ? <span className={`inline-grid place-items-center min-w-[22px] h-[22px] px-1 rounded-md text-[11px] font-bold ${p.rank <= 3 ? "bg-brand/12 text-brand" : "bg-surface2 text-muted"}`}>{p.rank}</span> : <span className="text-muted">—</span>) },
    { key: "name", label: L("พนักงาน", "Staff", "员工"), width: 210, text: (p) => p.name, render: (p) => <PersonCell p={{ ...p, roleLabel: "" }} /> },
    { key: "role", label: L("ตำแหน่ง", "Role", "职位"), width: 140, text: (p) => p.roleLabel },
    { key: "branch", label: L("สาขา", "Branch", "门店"), width: 190, text: (p) => p.branchIds.map((b) => branchName(b)).join(", "), render: (p) => p.branchIds.length ? <span className="inline-flex items-center gap-1"><BranchChip name={branchName(p.branchIds[0])} />{p.branchIds.length > 1 ? <span className="text-[10.5px] text-muted">+{p.branchIds.length - 1}</span> : null}</span> : <span className="text-muted">—</span> },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), width: 120, text: (p) => p.brandIds.map(brandName).join(", "), hidden: true },
    { key: "sales", label: L("ยอดขาย", "Sales", "销售额"), type: "number", right: true, width: 120, text: (p) => String(p.sales), render: (p) => <button onClick={(e) => { e.stopPropagation(); drillPerson(p); }} className="font-semibold hover:text-brand hover:underline tnum" title={L("กดดูที่มาของยอด", "Click to see the source", "点击查看来源")}>{baht(p.sales)}</button> },
    { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", right: true, width: 70, text: (p) => String(p.bills), render: (p) => <button onClick={(e) => { e.stopPropagation(); drillPerson(p); }} className="hover:text-brand hover:underline tnum">{formatInt(p.bills)}</button> },
    { key: "avg", label: L("เฉลี่ย/บิล", "Avg bill", "客单价"), type: "number", right: true, width: 96, text: (p) => String(Math.round(p.avg * 100) / 100), render: (p) => baht(p.avg) },
    { key: "units", label: L("ชิ้น", "Units", "件数"), type: "number", right: true, width: 70, text: (p) => String(p.units), render: (p) => formatInt(p.units) },
    { key: "ipb", label: L("ชิ้น/บิล", "Items/bill", "件/单"), type: "number", right: true, width: 78, text: (p) => p.ipb.toFixed(2) },
    { key: "multi", label: L("บิลขายพ่วง", "Multi-item bills", "多件单"), type: "number", right: true, width: 96, text: (p) => p.multiPct.toFixed(1), render: (p) => `${p.multiPct.toFixed(0)}%`, hidden: true },
    ...(showDisc ? [{ key: "disc", label: L("ส่วนลด %", "Discount %", "折扣 %"), type: "number" as const, right: true, width: 84, text: (p: P) => p.discPct.toFixed(1), render: (p: P) => <span className={p.discPct > 10 ? "text-warn font-medium" : ""}>{p.discPct.toFixed(1)}%</span> }] : []),
    { key: "returns", label: L("บิลคืน", "Returns", "退货单"), type: "number", right: true, width: 70, text: (p) => String(p.returnBills), render: (p) => (p.returnBills ? <span className="text-danger">{p.returnBills}</span> : <span className="text-muted">0</span>) },
    { key: "retRate", label: L("อัตราคืน", "Return rate", "退货率"), type: "number", right: true, width: 82, text: (p) => p.retRate.toFixed(1), render: (p) => (p.returnBills ? `${p.retRate.toFixed(1)}%` : "—") },
    ...(showComm ? [{ key: "commission", label: L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金"), type: "number" as const, right: true, width: 116, text: (p: P) => String(p.commission ?? 0), render: (p: P) => (p.commission == null ? <span className="text-muted">…</span> : p.commission ? <b className="text-ok">{baht(p.commission)}</b> : <span className="text-muted">—</span>) }] : []),
    ...(showCost ? [{ key: "gp", label: L("กำไรขั้นต้น", "Gross profit", "毛利"), type: "number" as const, right: true, width: 110, text: (p: P) => String(p.gp), render: (p: P) => <span className="text-ok">{baht(p.gp)}</span> }] : []),
    { key: "last", label: L("ขายล่าสุด", "Last sale", "最近销售"), type: "date", width: 100, text: (p) => (p.lastSale ? bkkDay(p.lastSale) : ""), render: (p) => <span className="text-muted">{dateTxt(p.lastSale)}</span> },
    { key: "days", label: L("วันที่มียอด", "Active days", "有销售天数"), type: "number", right: true, width: 86, text: (p) => String(p.activeDays) },
    { key: "trend", label: L("แนวโน้ม", "Trend", "趋势"), width: 110, text: () => "", render: (p) => <span className="block w-[90px]"><Sparkline values={p.spark} height={22} color={SERIES_COLORS[7]} /></span> },
    { key: "prev", label: L("ช่วงก่อน", "Prev period", "上期"), type: "number", right: true, width: 104, text: (p) => String(p.prevSales ?? ""), render: (p) => <span className="text-muted">{p.prevSales == null ? "…" : baht(p.prevSales)}</span> },
    { key: "delta", label: L("เปลี่ยนแปลง", "Change", "变化"), type: "number", right: true, width: 92, text: (p) => (p.delta == null ? "" : p.delta.toFixed(1)), render: (p) => (p.prevSales === 0 && p.sales > 0 ? <Badge tone="info">{L("ใหม่", "New", "新")}</Badge> : <Delta v={p.delta} />) },
  ];
  const peopleTotals = (v: P[]) => {
    const s = (fn: (p: P) => number) => v.reduce((a, p) => a + fn(p), 0);
    const sales = s((p) => p.sales), bills = s((p) => p.bills), units = s((p) => p.units), prev = s((p) => p.prevSales ?? 0);
    return {
      name: L(`${v.length} คน`, `${v.length} people`, `${v.length} 人`), sales: baht(sales), bills: formatInt(bills), avg: bills ? baht(sales / bills) : "—", units: formatInt(units), ipb: bills ? (units / bills).toFixed(2) : "—",
      returns: formatInt(s((p) => p.returnBills)), commission: showComm ? baht(s((p) => p.commission ?? 0)) : "", gp: showCost ? baht(s((p) => p.gp)) : "", prev: prevAgg ? baht(prev) : "…",
      delta: prevAgg ? <Delta v={pctChange(sales, prev)} /> : "",
    } as Record<string, React.ReactNode>;
  };
  const rowCtx = (p: P): CtxItem[] => [
    { label: L("เปิดผลงานรายบุคคล", "Open personal dashboard", "打开个人仪表盘"), onClick: () => openPerson(p.id) },
    { label: L("ดูที่มาของยอด / บิล", "Drill into sales / bills", "查看销售来源/单据"), onClick: () => drillPerson(p) },
    ...(onFilter && !p.isLark ? [{ label: L("กรองทั้งหน้าเฉพาะคนนี้", "Filter whole page to this person", "整页筛选此人"), onClick: () => onFilter({ salespersonIds: [p.id] }) }] : []),
  ];

  // ── Excel / เปิดใน Excel ของแอป (ชนิดคอลัมน์: คน @ · เงิน · สาขา · แบรนด์ · วันที่) ──
  const excelPeople: ExcelCol<P>[] = [
    { key: "rank", label: L("อันดับ", "Rank", "排名"), map: (p) => p.rank || "" },
    { key: "name", label: L("พนักงาน", "Staff", "员工"), type: "person", map: (p) => p.name, ref: (p) => personRefOf(p.id, p.email) },
    { key: "code", label: L("รหัสพนักงาน", "Employee code", "工号"), map: (p) => p.code },
    { key: "role", label: L("ตำแหน่ง", "Role", "职位"), map: (p) => p.roleLabel },
    { key: "branch", label: L("สาขาหลัก", "Main branch", "主门店"), type: "branch", map: (p) => (p.branchId ? branchName(p.branchId) : "") },
    { key: "branches", label: L("ทุกสาขาที่ขาย", "All branches sold", "全部销售门店"), map: (p) => p.branchIds.map((b) => branchName(b)).join(", ") },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), type: "brand", map: (p) => (p.brandIds[0] ? brandName(p.brandIds[0]) : "") },
    { key: "sales", label: L("ยอดขาย", "Sales", "销售额"), type: "money", map: (p) => p.sales },
    { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", map: (p) => p.bills },
    { key: "avg", label: L("เฉลี่ย/บิล", "Avg bill", "客单价"), type: "money", map: (p) => Math.round(p.avg * 100) / 100 },
    { key: "units", label: L("ชิ้น", "Units", "件数"), type: "number", map: (p) => p.units },
    { key: "ipb", label: L("ชิ้น/บิล", "Items/bill", "件/单"), type: "number", map: (p) => Math.round(p.ipb * 100) / 100 },
    { key: "multi", label: L("บิลขายพ่วง %", "Multi-item bills %", "多件单 %"), type: "number", map: (p) => Math.round(p.multiPct * 10) / 10 },
    ...(showDisc ? [{ key: "disc", label: L("ส่วนลด %", "Discount %", "折扣 %"), type: "number" as const, map: (p: P) => Math.round(p.discPct * 10) / 10 }] : []),
    { key: "returns", label: L("บิลคืน", "Return bills", "退货单"), type: "number", map: (p) => p.returnBills },
    { key: "retRate", label: L("อัตราคืน %", "Return rate %", "退货率 %"), type: "number", map: (p) => Math.round(p.retRate * 10) / 10 },
    { key: "voids", label: L("บิลยกเลิก", "Voided bills", "作废单"), type: "number", map: (p) => p.voids },
    ...(showComm ? [{ key: "commission", label: L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金"), type: "money" as const, map: (p: P) => p.commission ?? 0 }] : []),
    ...(showCost ? [{ key: "gp", label: L("กำไรขั้นต้น", "Gross profit", "毛利"), type: "money" as const, map: (p: P) => p.gp }] : []),
    { key: "last", label: L("ขายล่าสุด", "Last sale", "最近销售"), type: "date", map: (p) => (p.lastSale ? bkkDay(p.lastSale) : "") },
    { key: "days", label: L("วันที่มียอด", "Active days", "有销售天数"), type: "number", map: (p) => p.activeDays },
    { key: "prev", label: L("ยอดช่วงก่อน", "Prev period sales", "上期销售额"), type: "money", map: (p) => p.prevSales ?? "" },
    { key: "delta", label: L("เปลี่ยนแปลง %", "Change %", "变化 %"), type: "number", map: (p) => (p.delta == null ? "" : Math.round(p.delta * 10) / 10) },
  ];
  const excelGroups: ExcelCol<Group>[] = [
    { key: "label", label: grpBy === "role" ? L("ตำแหน่ง", "Role", "职位") : L("สาขา", "Branch", "门店"), ...(grpBy === "branch" ? { type: "branch" as const } : {}), map: (g) => g.label },
    { key: "people", label: L("คน", "People", "人数"), type: "number", map: (g) => g.people },
    { key: "active", label: L("คนที่มียอด", "Active", "有销售人数"), type: "number", map: (g) => g.active },
    { key: "sales", label: L("ยอดขาย", "Sales", "销售额"), type: "money", map: (g) => Math.round(g.sales * 100) / 100 },
    { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", map: (g) => g.bills },
    { key: "avgPerson", label: L("เฉลี่ย/คน", "Avg / person", "人均"), type: "money", map: (g) => Math.round(g.avgPerson * 100) / 100 },
    { key: "avgBill", label: L("เฉลี่ย/บิล", "Avg bill", "客单价"), type: "money", map: (g) => Math.round(g.avgBill * 100) / 100 },
    { key: "share", label: L("สัดส่วน %", "Share %", "占比 %"), type: "number", map: (g) => Math.round(g.share * 10) / 10 },
    { key: "prev", label: L("ยอดช่วงก่อน", "Prev period", "上期"), type: "money", map: (g) => (g.prev == null ? "" : Math.round(g.prev * 100) / 100) },
  ];
  const rangeTxt = `${range.from.toLocaleDateString(dl, { day: "numeric", month: "short", year: "2-digit" })} – ${range.to.toLocaleDateString(dl, { day: "numeric", month: "short", year: "2-digit" })}`;

  // ── แนวโน้มทีม (เทียบช่วงก่อน รายวัน) ──
  const scopeOrders = useMemo(() => (narrowed ? sellers.flatMap((p) => ordersOfPerson(filtered, p.id)) : filtered), [narrowed, sellers, filtered]);
  const scopePrev = useMemo(() => (prevFiltered ? (narrowed ? sellers.flatMap((p) => ordersOfPerson(prevFiltered, p.id)) : prevFiltered) : null), [narrowed, sellers, prevFiltered]);
  const teamSeries = useMemo(() => {
    const cur = salesSeries(scopeOrders, gran);
    if (gran !== "day" || !scopePrev) return cur;
    const pv = salesSeries(scopePrev, "day");
    return cur.map((x, i) => ({ ...x, compare: pv[i]?.value }));
  }, [scopeOrders, scopePrev, gran]);
  const granOptions: { value: TimeGran; label: string }[] = [{ value: "day", label: L("รายวัน", "Daily", "每日") }, { value: "month", label: L("รายเดือน", "Monthly", "每月") }, { value: "year", label: L("รายปี", "Yearly", "每年") }];

  const toolbarExport = view === "position"
    ? <ExportShareBar<Group> share={false} size="sm" filename={`staff-${grpBy === "role" ? "roles" : "branches"}`} title={`${grpBy === "role" ? L("ผลงานตามตำแหน่ง", "Performance by role", "按职位业绩") : L("ผลงานตามทีมสาขา", "Performance by branch team", "按门店团队业绩")} · ${rangeTxt}`} columns={excelGroups} rows={groups} />
    : view !== "person" ? <ExportShareBar<P> share={false} size="sm" filename="staff-performance" title={`${L("ผลงานพนักงาน", "Staff performance", "员工业绩")} · ${rangeTxt}`} columns={excelPeople} rows={sellers} /> : null;

  return (
    <div className="space-y-4" data-guide="staff-root">
      {/* ── แถบของแท็บ: มุมมอง · ตำแหน่ง · ค้นหาคน · ความสดข้อมูล · ผังองค์กร · Excel ── */}
      <div className="flex flex-wrap items-center gap-2">
        <span data-guide="staff-views" className="inline-flex"><Segmented<Exclude<View, "person">> size="sm" value={baseView} onChange={setView} options={[
          { value: "dashboard", label: <span className="inline-flex items-center gap-1.5"><LayoutDashboard size={14} />{L("แดชบอร์ด", "Dashboard", "仪表盘")}</span> },
          { value: "table", label: <span className="inline-flex items-center gap-1.5"><Table2 size={14} />{L("ตาราง", "Table", "表格")}</span> },
          { value: "position", label: <span className="inline-flex items-center gap-1.5"><Briefcase size={14} />{L("ตามตำแหน่ง", "By position", "按职位")}</span> },
        ]} /></span>
        {!ownOnly ? <span data-guide="staff-role-filter" className="inline-flex"><DropdownFilter label={L("ตำแหน่ง", "Role", "职位")} icon={<Briefcase size={13} />} options={roleOpts} selected={roleSel} onChange={(v) => nav({ srole: v.join(",") || null })} /></span> : null}
        {!ownOnly ? <div data-guide="staff-search" className="relative w-full sm:w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder={L("ค้นหาพนักงาน", "Find staff", "搜索员工")} className="pl-8 pr-7 h-9 text-xs" />
          {qDraft ? <button onClick={() => setQDraft("")} aria-label={L("ล้าง", "Clear", "清除")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"><X size={13} /></button> : null}
        </div> : null}
        <span className="sm:ml-auto flex flex-wrap items-center gap-1.5">
          <DataFreshnessBadge guide="staff-freshness" />
          <Link href="/admin/org" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-line bg-surface hover:bg-surface2 text-sm text-ink"><Network size={15} className="text-brand" />{L("ผังองค์กร", "Org chart", "组织架构")}</Link>
          {toolbarExport ? <span data-guide="staff-export" className="inline-flex">{toolbarExport}</span> : null}
        </span>
      </div>
      {narrowed && view !== "person" ? <p className="text-[11.5px] text-muted">{L(`แสดง ${sellers.length} คนตามตำแหน่ง/คำค้น — ตัวเลขด้านล่างคิดเฉพาะคนกลุ่มนี้`, `Showing ${sellers.length} people by role/search — figures below cover only them`, `按职位/搜索显示 ${sellers.length} 人`)}</p> : null}

      {/* ============ แดชบอร์ด ============ */}
      {view === "dashboard" ? (
        <div className="space-y-4">
          <div data-guide="staff-kpis" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <button className="text-left" onClick={drillTeam}><KpiTile label={L("ยอดขาย", "Sales", "销售额")} value={`฿${formatCompact(team.sales)}`} delta={pctChange(team.sales, team.pSales)} accent="coral" icon={<TrendingUp size={14} />} sub={`฿${formatInt(Math.round(team.sales))}${team.pSales != null ? L(` · ก่อน ฿${formatCompact(team.pSales)}`, ` · prev ฿${formatCompact(team.pSales)}`, ` · 上期 ฿${formatCompact(team.pSales)}`) : ""}`} /></button>
            <button className="text-left" onClick={drillTeam}><KpiTile label={L("บิล", "Bills", "单数")} value={formatInt(team.bills)} delta={pctChange(team.bills, team.pBills)} accent="peach" icon={<Receipt size={14} />} /></button>
            <KpiTile label={L("เฉลี่ย/บิล", "Avg bill", "客单价")} value={`฿${baht(team.avg)}`} delta={team.pAvg != null ? pctChange(team.avg, team.pAvg) : null} accent="lavender" icon={<ShoppingBag size={14} />} />
            <KpiTile label={L("ชิ้นที่ขาย", "Units sold", "销售件数")} value={formatInt(team.units)} delta={team.pUnits != null ? pctChange(team.units, team.pUnits) : null} accent="mint" icon={<Package size={14} />} sub={L(`${team.ipb.toFixed(2)} ชิ้น/บิล`, `${team.ipb.toFixed(2)} items/bill`, `${team.ipb.toFixed(2)} 件/单`)} />
            <KpiTile label={L("พนักงานที่มียอด", "Active staff", "有销售员工")} value={formatInt(team.active)} delta={team.pActive != null ? pctChange(team.active, team.pActive) : null} accent="lime" icon={<Users size={14} />} sub={team.pActive != null ? L(`ก่อน ${team.pActive} คน`, `prev ${team.pActive}`, `上期 ${team.pActive}`) : undefined} />
            <button disabled={!best} onClick={() => best && openPerson(best.id)} className="card px-4 py-4 min-h-[118px] text-left flex flex-col justify-between hover:border-brand/40 transition-colors disabled:cursor-default">
              <p className="eyebrow inline-flex items-center gap-1"><Crown size={12} className="text-warn" />{L("ยอดเยี่ยม", "Top seller", "最佳销售")}</p>
              {best ? <span className="flex items-center gap-2.5 mt-2 min-w-0"><Avatar name={best.name} src={best.photo} size={36} /><span className="min-w-0"><span className="block text-sm font-semibold truncate">{best.name}</span><span className="block text-[11px] text-muted truncate">{best.roleLabel}</span></span></span> : <span className="text-muted">—</span>}
              {best ? <p className="text-[12px] tnum mt-1.5"><b>฿{baht(best.sales)}</b> <span className="text-muted">· {team.sales ? ((best.sales / team.sales) * 100).toFixed(1) : 0}%</span></p> : null}
            </button>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-0">
                <div><p className="text-sm font-semibold">{L("แนวโน้มยอดขายทีม", "Team sales trend", "团队销售趋势")}</p><p className="text-[11px] text-muted">{gran === "day" && scopePrev ? L("เส้นจาง = ช่วงก่อนหน้า (วันที่ตรงกัน)", "Faint line = previous period", "浅色线 = 上期") : L("รวมทุกคนในขอบเขตที่เลือก", "All staff in scope", "范围内全部员工")}</p></div>
                <Segmented<TimeGran> size="sm" value={gran} onChange={setGran} options={granOptions} />
              </div>
              <div className="p-4 pt-3">{teamSeries.length >= 2 ? <AreaChart data={teamSeries} height={220} color={SERIES_COLORS[7]} valueFormat={(n) => baht(n)} /> : teamSeries.length ? <HourBars hours={hourTotals(scopeOrders)} height={200} /> : <EmptyState title={L("ไม่มียอดในช่วงนี้", "No sales in range", "此期间无销售")} />}</div>
            </Card>
            <Card data-guide="staff-attach">
              <CardHeader title={L("คุณภาพการขาย", "Selling quality", "销售质量")} subtitle={L("ขายพ่วง · ส่วนลด · ของแถม · การคืน", "Attach · discount · gifts · returns", "连带·折扣·赠品·退货")} />
              <div className="p-4 pt-1 grid grid-cols-2 gap-2.5">
                {[
                  { l: L("ชิ้น/บิล", "Items/bill", "件/单"), v: team.ipb.toFixed(2), h: L("เฉลี่ยทั้งทีม", "Team average", "团队平均") },
                  { l: L("บิลขายพ่วง", "Multi-item bills", "多件单"), v: `${team.multiPct.toFixed(1)}%`, h: L("บิลที่ขาย ≥ 2 ชิ้น", "Bills with ≥ 2 items", "≥2 件的单") },
                  ...(showDisc ? [{ l: L("ส่วนลดที่ให้", "Discount given", "折扣"), v: `${team.discPct.toFixed(1)}%`, h: L("ของยอดก่อนลด", "of pre-discount", "占折前") }] : []),
                  { l: L("รายการของแถม", "Gift lines", "赠品行"), v: `${team.giftPct.toFixed(1)}%`, h: L("ของรายการทั้งหมด", "of all lines", "占全部行") },
                  { l: L("อัตราคืน", "Return rate", "退货率"), v: `${team.retRate.toFixed(1)}%`, h: L(`${formatInt(team.ret)} บิลมีการคืน`, `${formatInt(team.ret)} bills with returns`, `${formatInt(team.ret)} 单有退货`) },
                  { l: L("เฉลี่ย/คน", "Avg / person", "人均"), v: `฿${baht(team.active ? team.sales / team.active : 0)}`, h: L(`${team.active} คนที่มียอด`, `${team.active} active`, `${team.active} 人`) },
                ].map((k) => <div key={k.l} className="rounded-xl bg-surface2/60 px-3 py-2.5 min-w-0"><p className="text-[11px] text-muted truncate">{k.l}</p><p className="text-base font-semibold tnum leading-tight mt-0.5">{k.v}</p><p className="text-[10.5px] text-muted truncate">{k.h}</p></div>)}
              </div>
            </Card>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2" data-guide="staff-ranking">
              <CardHeader title={L("อันดับพนักงาน", "Leaderboard", "员工排行")} subtitle={L("ยอดขาย · เส้นแนวโน้ม · เทียบช่วงก่อน — กดชื่อเปิดรายบุคคล", "Sales · trend · vs previous — click to open", "销售·趋势·对比上期")} right={<button onClick={() => setView("table")} className="text-[12px] text-brand hover:underline inline-flex items-center gap-0.5">{L("ดูทั้งหมด", "View all", "查看全部")}<ChevronRight size={13} /></button>} />
              <div className="px-2 pb-2">
                {sellers.length ? sellers.slice(0, 10).map((p) => (
                  <button key={p.id} data-guide="staff-person" onClick={() => openPerson(p.id)} className="w-full grid grid-cols-[22px_minmax(0,1fr)_auto] sm:grid-cols-[22px_minmax(0,1fr)_90px_auto] items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-surface2 text-left">
                    <span className={`text-center text-[11px] font-bold ${p.rank && p.rank <= 3 ? "text-brand" : "text-muted"}`}>{p.rank || "—"}</span>
                    <span className="min-w-0 text-[12.5px]"><PersonCell p={{ ...p, sub: [p.roleLabel, p.branchId ? branchName(p.branchId) : ""].filter((x) => x && x !== "—").join(" · ") }} size={32} /></span>
                    <span className="hidden sm:block"><Sparkline values={p.spark} height={24} color={SERIES_COLORS[7]} /></span>
                    <span className="text-right"><span className="block text-[12.5px] font-semibold tnum">฿{baht(p.sales)}</span><span className="block text-[10.5px] text-muted tnum">{formatInt(p.bills)} {L("บิล", "bills", "单")} · {p.prevSales === 0 && p.sales > 0 ? L("ใหม่", "new", "新") : <Delta v={p.delta} />}</span></span>
                  </button>)) : <EmptyState title={L("ไม่มียอดขายตามตัวกรอง", "No sales for these filters", "无销售")} />}
              </div>
            </Card>
            <div className="space-y-4">
              <Card data-guide="staff-by-role">
                <CardHeader title={L("ยอดตามตำแหน่ง", "Sales by role", "按职位销售")} subtitle={L("กดแท่ง = กรองตำแหน่งนั้น", "Click a bar to filter", "点击筛选")} />
                <div className="px-3 pb-3">{groupsBy(sellers, (p) => p.roleKey, (p) => p.roleLabel).length ? <RankedBars data={groupsBy(sellers, (p) => p.roleKey, (p) => p.roleLabel).slice(0, 6).map((g) => ({ label: g.label.slice(0, 18), value: Math.round(g.sales) }))} valueFormat={(n) => baht(n)} onBarClick={(i) => { const g = groupsBy(sellers, (p) => p.roleKey, (p) => p.roleLabel)[i]; if (g) nav({ srole: g.key }); }} /> : <EmptyState title="—" />}</div>
              </Card>
              <Card data-guide="staff-by-branch">
                <CardHeader title={L("ยอดตามสาขา (ทีม)", "Sales by branch team", "按门店团队")} subtitle={L("กดแท่ง = กรองทั้งหน้าเป็นสาขานั้น", "Click to filter the page", "点击筛选整页")} />
                <div className="px-3 pb-3">{(() => { const gs = groupsBy(sellers, (p) => p.branchId ?? "-", (p) => (p.branchId ? branchName(p.branchId) : "—")).slice(0, 6); return gs.length ? <RankedBars data={gs.map((g) => ({ label: g.label.slice(0, 18), value: Math.round(g.sales) }))} valueFormat={(n) => baht(n)} onBarClick={(i) => { const g = gs[i]; if (g && g.key !== "-" && !g.key.startsWith("lark:") && onFilter) onFilter({ branchIds: [g.key] }); }} /> : <EmptyState title="—" />; })()}</div>
              </Card>
            </div>
          </div>

          <div className={`grid gap-4 ${showComm ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
            <Card data-guide="staff-returns">
              <CardHeader title={L("อัตราคืนรายคน", "Return rate by person", "个人退货率")} subtitle={L("บิลที่มีการคืน ÷ บิลขาย (≥ 3 บิล)", "Return bills ÷ sold bills (≥ 3 bills)", "退货单÷销售单")} right={<Link href="/admin/returns" className="text-[12px] text-brand hover:underline inline-flex items-center gap-0.5">{L("คืน/เปลี่ยน", "Returns", "退换")}<ExternalLink size={12} /></Link>} />
              <div className="px-2 pb-2">{(() => { const rs = sellers.filter((p) => p.returnBills > 0 && p.bills + p.returnBills >= 3).sort((a, b) => b.retRate - a.retRate).slice(0, 6); return rs.length ? rs.map((p) => (
                <button key={p.id} onClick={() => openPerson(p.id)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface2 text-left text-[12.5px]"><span className="flex-1 min-w-0"><PersonCell p={p} size={26} /></span><span className="text-muted tnum text-[11px]">{p.returnBills}/{p.bills + p.returnBills}</span><b className="tnum text-danger w-14 text-right">{p.retRate.toFixed(1)}%</b></button>)) : <p className="py-6 text-center text-xs text-muted">{L("ไม่มีการคืนในช่วงนี้", "No returns in this period", "此期间无退货")}</p>; })()}</div>
            </Card>
            {showComm ? <Card data-guide="staff-commission">
              <CardHeader title={L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金")} subtitle={L("รอบแผนปัจจุบัน ทุกแบรนด์ที่เห็น", "Current plan rounds, visible brands", "当前计划周期")} right={<Link href="/admin/commission" className="text-[12px] text-brand hover:underline inline-flex items-center gap-0.5">{L("ตัวเจาะค่าคอม", "Explorer", "佣金分析")}<ExternalLink size={12} /></Link>} />
              <div className="px-2 pb-2">{comm == null ? <p className="py-6 text-center text-xs text-muted">{isLiveMode() ? L("กำลังโหลด…", "Loading…", "加载中…") : L("โหมดสาธิตไม่มีค่าคอม", "No commission in demo", "演示无佣金")}</p> : (() => { const cs = list.filter((p) => (p.commission ?? 0) > 0).sort((a, b) => (b.commission ?? 0) - (a.commission ?? 0)).slice(0, 6); return cs.length ? cs.map((p) => (
                <button key={p.id} onClick={() => openPerson(p.id)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface2 text-left text-[12.5px]"><span className="flex-1 min-w-0"><PersonCell p={p} size={26} /></span><b className="tnum text-ok">฿{baht(p.commission ?? 0)}</b></button>)) : <p className="py-6 text-center text-xs text-muted">{L("ยังไม่มีค่าคอมของคนในขอบเขตนี้", "No commission for these people yet", "暂无佣金")}</p>; })()}</div>
            </Card> : null}
            <Card data-guide="staff-coverage">
              <CardHeader title={L("ช่องว่างที่ควรดู", "Coverage gaps", "需关注")} subtitle={L("คนที่ไม่มียอด · ชื่อ Lark ที่ยังไม่จับคู่ · ยอดไม่ระบุพนักงาน", "Idle staff · unmapped Lark sellers · unattributed sales", "无销售·未匹配·未指定")} />
              <div className="p-4 pt-1 space-y-3 text-[12.5px]">
                {coverage ? <>
                  <div>
                    <p className="flex items-center gap-1.5 font-medium"><UserX size={14} className="text-warn" />{coverage.days7 ? L(`ยังไม่มียอดใน 7 วันล่าสุด · ${coverage.idle.length} คน`, `No sales in the last 7 days · ${coverage.idle.length}`, `近 7 天无销售 · ${coverage.idle.length} 人`) : L(`ยังไม่มียอดในช่วงนี้ · ${coverage.idle.length} คน`, `No sales in this range · ${coverage.idle.length}`, `本期无销售 · ${coverage.idle.length} 人`)}</p>
                    {coverage.idle.length ? <div className="flex flex-wrap gap-1.5 mt-1.5">{coverage.idle.slice(0, 10).map((x) => <button key={x.id} onClick={() => openPerson(x.id)} title={x.last ? `${L("ขายล่าสุด", "Last sale", "最近销售")} ${dateTxt(x.last)}` : L("ไม่มียอดในช่วงนี้", "No sales in range", "本期无销售")} className="inline-flex items-center gap-1.5 h-7 pl-0.5 pr-2 rounded-full bg-surface2 hover:bg-brand/10 max-w-[160px]"><Avatar name={x.name} src={x.photo} size={22} /><span className="truncate text-[11.5px]">{x.name}</span></button>)}{coverage.idle.length > 10 ? <span className="text-[11px] text-muted self-center">+{coverage.idle.length - 10}</span> : null}</div> : <p className="text-[11.5px] text-muted mt-1">{L("ทุกคนมียอดแล้ว", "Everyone has sales", "全员有销售")}</p>}
                  </div>
                  <div className="flex items-start gap-1.5"><span className="font-medium flex-1">{L(`ชื่อพนักงานขาย Lark ที่ยังไม่จับคู่ · ${coverage.lark.length} ชื่อ`, `Unmapped Lark sellers · ${coverage.lark.length}`, `未匹配 Lark 销售员 · ${coverage.lark.length}`)}<span className="block text-[11px] text-muted font-normal">{L(`ยอด ฿${baht(coverage.larkSales)} ยังไม่นับเข้าคนในระบบ`, `฿${baht(coverage.larkSales)} not linked to a staff record`, `฿${baht(coverage.larkSales)} 未关联员工`)}</span></span>{coverage.lark.length && canMap ? <Link href="/admin/dataverse" className="text-[12px] text-brand hover:underline shrink-0 inline-flex items-center gap-0.5">{L("ไปจับคู่", "Map now", "去匹配")}<ExternalLink size={12} /></Link> : null}</div>
                  <div className="flex items-start gap-1.5"><span className="font-medium flex-1">{L("ยอดที่ไม่ระบุพนักงาน", "Sales without a salesperson", "未指定销售员")}<span className="block text-[11px] text-muted font-normal">{L(`${formatInt(agg.unattributed.bills)} บิล — รวมกับทุกคนแล้ว = ยอดหน้ายอดขาย`, `${formatInt(agg.unattributed.bills)} bills — plus everyone = sales page total`, `${formatInt(agg.unattributed.bills)} 单`)}</span></span><b className="tnum">฿{baht(agg.unattributed.sales)}</b></div>
                </> : <p className="text-muted">{L("เห็นเฉพาะผลงานของตัวเอง", "You can see only your own figures", "仅可查看本人")}</p>}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {/* ============ ตาราง ============ */}
      {view === "table" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<"table" | "chart"> size="sm" value={mode} onChange={(v) => nav({ smode: v === "chart" ? "chart" : null })} options={[{ value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Table", "表格")}</span> }, { value: "chart", label: <span className="inline-flex items-center gap-1"><BarChart3 size={13} />{L("กราฟ", "Chart", "图表")}</span> }]} />
            {mode === "chart" ? <Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: "sales", label: L("ยอดขาย", "Sales", "销售额") }, { value: "bills", label: L("บิล", "Bills", "单数") }, { value: "avg", label: L("เฉลี่ย/บิล", "Avg bill", "客单价") }, { value: "ipb", label: L("ชิ้น/บิล", "Items/bill", "件/单") }]} /> : null}
            <p className="text-[11.5px] text-muted ml-auto">{L(`${sellers.length} คน · กดแถว = รายบุคคล · กดยอด/บิล = ที่มา · คลิกขวา = เมนู · กดหัวคอลัมน์ = เรียง/กรอง/ซ่อน`, `${sellers.length} people · row = profile · sales/bills = source · right-click = menu`, `${sellers.length} 人`)}</p>
          </div>
          {mode === "chart" ? (() => {
            const val = (p: P) => (metric === "sales" ? p.sales : metric === "bills" ? p.bills : metric === "avg" ? p.avg : p.ipb);
            const top = [...sellers].filter((p) => p.bills > 0).sort((a, b) => val(b) - val(a)).slice(0, 20);
            return <Card className="p-3">{top.length ? <RankedBars compare={metric === "sales" && !!prevAgg} data={top.map((p) => ({ label: p.name.slice(0, 18), value: Math.round(val(p) * 100) / 100, prev: metric === "sales" ? p.prevSales ?? 0 : undefined }))} valueFormat={(n) => (metric === "bills" ? formatInt(n) : metric === "ipb" ? n.toFixed(2) : baht(n))} onBarClick={(i) => top[i] && openPerson(top[i].id)} /> : <EmptyState title={L("ไม่มีข้อมูล", "No data", "无数据")} />}
              {metric === "sales" && prevAgg ? <p className="text-[11px] text-muted mt-1">{L("แท่งจาง = ช่วงก่อนหน้า", "Faint bar = previous period", "浅色 = 上期")}</p> : null}</Card>;
          })() : (
            <div data-guide="staff-table"><XTable rows={sellers} cols={peopleCols} rowKey={(p) => p.id} onRow={(p) => openPerson(p.id)} ctx={rowCtx} totals={peopleTotals} pageSize={100}
              empty={<EmptyState icon={<Users size={22} />} title={L("ไม่มีพนักงานตามตัวกรอง", "No staff for these filters", "无员工")} />} /></div>
          )}
          {!narrowed && agg.unattributed.sales ? <p className="text-[11.5px] text-muted">{L(`+ ยอดที่ไม่ระบุพนักงาน ฿${baht(agg.unattributed.sales)} (${formatInt(agg.unattributed.bills)} บิล) · รวมทั้งหมด ฿${baht(agg.total.sales)} = ยอดหน้ายอดขาย`, `+ unattributed ฿${baht(agg.unattributed.sales)} (${formatInt(agg.unattributed.bills)} bills) · total ฿${baht(agg.total.sales)} = sales page`, `+ 未指定 ฿${baht(agg.unattributed.sales)}`)}</p> : null}
        </div>
      ) : null}

      {/* ============ ตามตำแหน่ง / ทีมสาขา ============ */}
      {view === "position" ? (
        <div className="space-y-4" data-guide="staff-position">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" value={grpBy} onChange={(v) => { setSelGroup(null); nav({ sgrp: v === "branch" ? "branch" : null }); }} options={[{ value: "role", label: <span className="inline-flex items-center gap-1"><Briefcase size={13} />{L("ตำแหน่ง", "Role", "职位")}</span> }, { value: "branch", label: <span className="inline-flex items-center gap-1"><Store size={13} />{L("ทีมสาขา", "Branch team", "门店团队")}</span> }]} />
            <Segmented<"table" | "chart"> size="sm" value={mode} onChange={(v) => nav({ smode: v === "chart" ? "chart" : null })} options={[{ value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Table", "表格")}</span> }, { value: "chart", label: <span className="inline-flex items-center gap-1"><BarChart3 size={13} />{L("กราฟ", "Chart", "图表")}</span> }]} />
            <p className="text-[11.5px] text-muted ml-auto">{grpBy === "role" ? L("ตำแหน่งจากผังองค์กร (ไม่มี = บทบาทในระบบ) · กดแถวดูสมาชิก", "Role from org chart (else system role) · click a row for members", "职位来自组织架构") : L("สาขาหลัก = สาขาที่คนนั้นขายได้มากสุดในช่วงนี้", "Main branch = where they sold most in range", "主门店 = 本期销售最多的门店")}</p>
          </div>
          {groups.length ? <>
            {mode === "chart" ? <Card className="p-3"><p className="text-[12px] font-semibold mb-1">{L("ยอดเฉลี่ยต่อคน", "Average sales per person", "人均销售额")}</p><RankedBars data={groups.slice(0, 15).map((g) => ({ label: g.label.slice(0, 18), value: Math.round(g.avgPerson), highlight: g.key === activeGroup?.key }))} valueFormat={(n) => baht(n)} onBarClick={(i) => groups[i] && setSelGroup(groups[i].key)} /></Card>
              : <XTable guide="staff-groups" rows={groups} rowKey={(g) => g.key} onRow={(g) => setSelGroup(g.key)} maxH="40vh"
                cols={[
                  { key: "label", label: grpBy === "role" ? L("ตำแหน่ง", "Role", "职位") : L("สาขา", "Branch", "门店"), width: 200, text: (g) => g.label, render: (g) => <span className={`font-medium ${g.key === activeGroup?.key ? "text-brand" : ""}`}>{g.key === activeGroup?.key ? "● " : ""}{g.label}</span> },
                  { key: "people", label: L("คน", "People", "人数"), type: "number", right: true, width: 64, text: (g) => String(g.people) },
                  { key: "active", label: L("มียอด", "Active", "有销售"), type: "number", right: true, width: 70, text: (g) => String(g.active) },
                  { key: "sales", label: L("ยอดขาย", "Sales", "销售额"), type: "number", right: true, width: 120, text: (g) => String(g.sales), render: (g) => <button onClick={(e) => { e.stopPropagation(); drillPeople(g.label, g.members.filter((p) => p.sales > 0)); }} className="font-semibold hover:text-brand hover:underline">{baht(g.sales)}</button> },
                  { key: "share", label: L("สัดส่วน", "Share", "占比"), type: "number", width: 130, text: (g) => g.share.toFixed(1), render: (g) => <span className="flex items-center gap-1.5"><span className="h-1.5 flex-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full bg-brand rounded-full" style={{ width: `${Math.min(100, g.share)}%` }} /></span><span className="text-[11px] text-muted tnum w-10 text-right">{g.share.toFixed(1)}%</span></span> },
                  { key: "avgPerson", label: L("เฉลี่ย/คน", "Avg / person", "人均"), type: "number", right: true, width: 110, text: (g) => String(g.avgPerson), render: (g) => baht(g.avgPerson) },
                  { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", right: true, width: 70, text: (g) => String(g.bills) },
                  { key: "avgBill", label: L("เฉลี่ย/บิล", "Avg bill", "客单价"), type: "number", right: true, width: 96, text: (g) => String(g.avgBill), render: (g) => baht(g.avgBill) },
                  { key: "delta", label: L("เทียบช่วงก่อน", "vs previous", "对比上期"), type: "number", right: true, width: 100, text: (g) => String(pctChange(g.sales, g.prev) ?? ""), render: (g) => <Delta v={pctChange(g.sales, g.prev)} /> },
                ]} />}
            {activeGroup ? <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiTile label={L("คนในกลุ่ม", "People", "人数")} value={formatInt(activeGroup.people)} accent="lavender" icon={<Users size={14} />} sub={L(`${activeGroup.active} คนมียอด`, `${activeGroup.active} active`, `${activeGroup.active} 人有销售`)} />
                <button className="text-left" onClick={() => drillPeople(activeGroup.label, activeGroup.members.filter((p) => p.sales > 0))}><KpiTile label={L("ยอดรวมกลุ่ม", "Group sales", "组合计")} value={`฿${baht(activeGroup.sales)}`} delta={pctChange(activeGroup.sales, activeGroup.prev)} accent="coral" icon={<TrendingUp size={14} />} /></button>
                <KpiTile label={L("เฉลี่ย/คน", "Avg / person", "人均")} value={`฿${baht(activeGroup.avgPerson)}`} accent="mint" icon={<Award size={14} />} />
                <KpiTile label={L("เฉลี่ย/บิล", "Avg bill", "客单价")} value={`฿${baht(activeGroup.avgBill)}`} accent="peach" icon={<Receipt size={14} />} sub={L(`${formatInt(activeGroup.bills)} บิล`, `${formatInt(activeGroup.bills)} bills`, `${formatInt(activeGroup.bills)} 单`)} />
              </div>
              <Card>
                <CardHeader title={`${activeGroup.label} · ${L("สมาชิก", "Members", "成员")}`} subtitle={grpBy === "role" ? L("จัดอันดับข้ามสาขา/แบรนด์ — เทียบคนตำแหน่งเดียวกัน", "Ranked across branches/brands — same role", "跨门店排名") : L("ทีมของสาขานี้", "This branch's team", "该门店团队")}
                  right={<ExportShareBar<P> share={false} size="sm" filename="staff-group-members" title={`${activeGroup.label} · ${rangeTxt}`} columns={excelPeople} rows={activeGroup.members} />} />
                <div className="p-3 pt-0"><XTable rows={activeGroup.members} cols={peopleCols.filter((c) => !["trend", "multi", "brand"].includes(c.key))} rowKey={(p) => p.id} onRow={(p) => openPerson(p.id)} ctx={rowCtx} totals={peopleTotals} maxH="55vh" /></div>
              </Card>
            </> : null}
          </> : <EmptyState title={L("ยังไม่มีข้อมูลตามตัวกรอง", "No data for these filters", "无数据")} body={L("ตั้งตำแหน่งได้ที่หน้าผังองค์กร", "Set positions in the org chart", "请在组织架构设置职位")} />}
        </div>
      ) : null}

      {/* ============ รายบุคคล ============ */}
      {view === "person" && personId ? (() => {
        const p = people.find((x) => x.id === personId) ?? null;
        if (!p) return <div className="space-y-3"><button onClick={closePerson} className="h-8 pl-2 pr-3 rounded-lg border border-line bg-surface hover:bg-surface2 text-xs font-medium inline-flex items-center gap-1"><ChevronLeft size={14} />{L("กลับ", "Back", "返回")}</button><EmptyState title={L("ไม่พบผลงานของพนักงานคนนี้ในช่วง/ตัวกรองที่เลือก", "No figures for this person in the current filters", "当前筛选下无此员工业绩")} body={L("ลองขยายช่วงวันที่หรือล้างตัวกรอง", "Try a wider date range or clear filters", "请扩大日期范围")} /></div>;
        return renderPerson(p);
      })() : null}

      {drill ? <SalesDrill orders={drill.orders} prevOrders={drill.prev} ctx={drillCtx} start={drill.start} title={drill.title} onClose={() => setDrill(null)} onApply={onFilter ? applyDrill : undefined} /> : null}
      {traceBill ? (traceBill.source === "lark"
        ? <LarkBillDrawer order={traceBill} branchName={branchName(traceBill.branch_id)} onClose={() => setTraceBill(null)} />
        : <OrderTraceDrawer key={traceBill.id} clientUuid={traceBill.client_uuid} orderNo={traceBill.order_no} onClose={() => setTraceBill(null)} />) : null}
    </div>
  );

  // ── รายบุคคล ──
  function renderPerson(p: P) {
    const ranked = sellers.filter((x) => x.sales > 0);
    const idx = ranked.findIndex((x) => x.id === p.id);
    const prevP = idx > 0 ? ranked[idx - 1] : null, nextP = idx >= 0 && idx < ranked.length - 1 ? ranked[idx + 1] : null;
    const mine = ordersOfPerson(filtered, p.id).sort((a, b) => saleAt(b).localeCompare(saleAt(a)));
    const hours = hourTotals(mine);
    const peakH = hours.indexOf(Math.max(...hours));
    const series = salesSeries(mine, gran);
    const useHourly = series.length < 2;
    const share = team.sales > 0 ? (p.sales / team.sales) * 100 : 0;
    const teamAvg = team.active ? team.sales / team.active : 0;
    const top = (() => { const m = new Map<string, { name: string; sku: string; qty: number; gross: number }>(); for (const o of mine) { let sum = 0; for (const x of o.items) sum += x.line_total; for (const it of o.items) { if (it.is_gift) continue; const k = it.sku || it.name; const c = m.get(k) ?? { name: it.name, sku: it.sku, qty: 0, gross: 0 }; c.qty += it.qty; c.gross += sum > 0 ? o.grand_total * (it.line_total / sum) : 0; m.set(k, c); } } return [...m.values()].sort((a, b) => b.gross - a.gross).slice(0, 8); })();
    const billCols: ExcelCol<Order>[] = [
      { key: "no", label: L("เลขบิล", "Bill no.", "单号"), type: "bill", map: (o) => o.order_no, ref: (o) => ({ s: o.source === "lark" ? "lark" : "pos", ...(o.client_uuid ? { u: o.client_uuid } : {}), d: bkkDay(saleAt(o)) }) },
      { key: "at", label: L("วันที่", "Date", "日期"), type: "datetime", map: (o) => saleAt(o).slice(0, 16).replace("T", " ") },
      { key: "branch", label: L("สาขา", "Branch", "门店"), type: "branch", map: (o) => branchName(o.branch_id) },
      { key: "seller", label: L("พนักงานขาย", "Salesperson", "销售员"), type: "person", map: () => p.name, ref: () => personRefOf(p.id, p.email) },
      { key: "items", label: L("สินค้า", "Items", "商品"), map: (o) => o.items.map((i) => `${i.sku ? `${i.sku} ` : ""}${i.name}×${i.qty}`).join(" | ") },
      { key: "units", label: L("ชิ้น", "Units", "件"), type: "number", map: (o) => o.items.reduce((a, i) => a + i.qty, 0) },
      { key: "amount", label: L("ยอดของคนนี้", "Amount (this person)", "本人金额"), type: "money", map: (o) => Math.round(o.grand_total * 100) / 100 },
      { key: "source", label: L("แหล่ง", "Source", "来源"), map: (o) => (o.source === "lark" ? "Lark" : "POS") },
    ];
    const tiles: { k: string; label: string; value: string; delta?: number | null; sub?: string; icon: React.ReactNode; accent: "coral" | "peach" | "lavender" | "mint" | "lime" | "neutral"; onClick?: () => void }[] = [
      { k: "sales", label: L("ยอดขาย", "Sales", "销售额"), value: `฿${baht(p.sales)}`, delta: p.delta, sub: L(`${share.toFixed(1)}% ของทีม`, `${share.toFixed(1)}% of team`, `占团队 ${share.toFixed(1)}%`), icon: <TrendingUp size={14} />, accent: "coral", onClick: () => drillPerson(p) },
      { k: "bills", label: L("บิล", "Bills", "单数"), value: formatInt(p.bills), delta: p.prevBills != null ? pctChange(p.bills, p.prevBills) : null, sub: L(`${p.activeDays} วันที่มียอด`, `${p.activeDays} active days`, `${p.activeDays} 天有销售`), icon: <Receipt size={14} />, accent: "peach", onClick: () => drillPerson(p) },
      { k: "avg", label: L("เฉลี่ย/บิล", "Avg bill", "客单价"), value: `฿${baht(p.avg)}`, sub: L(`ทีม ฿${baht(team.avg)}`, `team ฿${baht(team.avg)}`, `团队 ฿${baht(team.avg)}`), icon: <ShoppingBag size={14} />, accent: "lavender" },
      { k: "ipb", label: L("ชิ้น/บิล", "Items/bill", "件/单"), value: p.ipb.toFixed(2), sub: L(`${formatInt(p.units)} ชิ้น · ขายพ่วง ${p.multiPct.toFixed(0)}%`, `${formatInt(p.units)} units · multi ${p.multiPct.toFixed(0)}%`, `${formatInt(p.units)} 件`), icon: <Package size={14} />, accent: "mint" },
      ...(showDisc ? [{ k: "disc", label: L("ส่วนลดที่ให้", "Discount given", "折扣"), value: `${p.discPct.toFixed(1)}%`, sub: L(`฿${baht(p.discount)} · ทีม ${team.discPct.toFixed(1)}%`, `฿${baht(p.discount)} · team ${team.discPct.toFixed(1)}%`, `฿${baht(p.discount)}`), icon: <Coins size={14} />, accent: "neutral" as const }] : []),
      { k: "ret", label: L("คืน / ยกเลิก", "Returns / voids", "退货/作废"), value: `${p.returnBills} / ${p.voids}`, sub: L(`อัตราคืน ${p.retRate.toFixed(1)}% · ${formatInt(p.returnedUnits)} ชิ้น`, `return rate ${p.retRate.toFixed(1)}%`, `退货率 ${p.retRate.toFixed(1)}%`), icon: <RotateCcw size={14} />, accent: "neutral" },
      ...(showComm ? [{ k: "comm", label: L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金"), value: p.commission == null ? "…" : `฿${baht(p.commission)}`, sub: L("รอบแผนปัจจุบัน · กดเปิดตัวเจาะ", "current round · open explorer", "当前周期"), icon: <Coins size={14} />, accent: "mint" as const, onClick: () => router.push("/admin/commission") }] : []),
      ...(showCost ? [{ k: "gp", label: L("กำไรขั้นต้น", "Gross profit", "毛利"), value: `฿${baht(p.gp)}`, sub: p.pos <= 0 && p.lark > 0 ? L("ยอด Lark ไม่มีต้นทุน", "Lark sales carry no cost", "Lark 无成本") : p.sales ? `GP ${((p.gp / (p.sales / 1.07)) * 100).toFixed(1)}%${p.lark > 0 ? L(" · คิดเฉพาะ POS", " · POS only", " · 仅 POS") : ""}` : "—", icon: <Award size={14} />, accent: "lime" as const }] : []),
    ];
    return (
      <div className="space-y-4">
        {/* แถบนำทาง */}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={closePerson} className="h-8 pl-2 pr-3 rounded-lg border border-line bg-surface hover:bg-surface2 text-xs font-medium inline-flex items-center gap-1"><ChevronLeft size={14} />{L("กลับ", "Back", "返回")}</button>
          <nav className="text-xs text-muted flex items-center gap-1.5 min-w-0">
            <button onClick={closePerson} className="hover:text-ink">{L("ผลงานพนักงาน", "Staff performance", "员工业绩")}</button><ChevronRight size={12} />
            <span className="text-ink font-medium truncate">{p.name}</span>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span className="text-[11px] text-muted tnum mr-1">{idx >= 0 ? `${idx + 1} / ${ranked.length}` : L("ยังไม่มียอดในช่วงนี้", "No sales in range", "本期无销售")}</span>
            <button disabled={!prevP} onClick={() => prevP && openPerson(prevP.id)} title={prevP?.name ?? ""} aria-label={L("คนก่อนหน้า", "Previous person", "上一位")} className="h-8 w-8 rounded-lg border border-line bg-surface hover:bg-surface2 grid place-items-center disabled:opacity-35"><ChevronLeft size={14} /></button>
            <button disabled={!nextP} onClick={() => nextP && openPerson(nextP.id)} title={nextP?.name ?? ""} aria-label={L("คนถัดไป", "Next person", "下一位")} className="h-8 w-8 rounded-lg border border-line bg-surface hover:bg-surface2 grid place-items-center disabled:opacity-35"><ChevronRight size={14} /></button>
          </div>
        </div>

        {/* หัวโปรไฟล์ (เรียบ) */}
        <div data-guide="staff-profile" className="card p-4 flex flex-wrap items-center gap-4">
          <Avatar name={p.name} src={p.photo} size={56} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold leading-tight truncate">{p.name}</h2>
            <p className="text-[12px] text-muted truncate">{[p.sub, p.roleLabel].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ")}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {p.rank ? <span className="inline-flex items-center gap-1 h-[22px] px-2 rounded-md bg-brand/10 text-brand text-[11px] font-semibold"><Award size={12} />#{p.rank} / {ranked.length}</span> : null}
              {p.branchIds.slice(0, 3).map((b) => <BranchChip key={b} name={branchName(b)} />)}{p.branchIds.length > 3 ? <span className="text-[11px] text-muted">+{p.branchIds.length - 3}</span> : null}
              {p.brandIds.slice(0, 3).map((b) => <span key={b} className="h-[22px] px-2 rounded-md border border-line text-[11px] inline-flex items-center" translate="no">{brandName(b)}</span>)}
              {peakH >= 0 && hours[peakH] ? <span className="inline-flex items-center gap-1 h-[22px] px-2 rounded-md bg-surface2 text-[11px]"><Clock size={11} />{L("ขายดี", "Peak", "高峰")} {String(peakH).padStart(2, "0")}:00</span> : null}
              {p.code ? <span className="h-[22px] px-2 rounded-md bg-surface2 text-[11px] font-mono inline-flex items-center">{p.code}</span> : null}
              {p.isLark ? <Badge tone="warn">{L("ชื่อจาก Lark · ยังไม่จับคู่", "Lark name · unmapped", "Lark 名称·未匹配")}</Badge> : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button data-guide="staff-person-drill" onClick={() => drillPerson(p)} className="h-9 px-3 rounded-xl border border-line bg-surface hover:bg-surface2 text-sm inline-flex items-center gap-1.5"><Receipt size={15} className="text-brand" />{L("เจาะที่มา / บิล", "Drill / bills", "来源/单据")}</button>
            <ExportShareBar<Order> share={false} size="sm" filename={`staff-${p.name}-bills`} title={`${p.name} · ${L("บิล", "Bills", "单据")} · ${rangeTxt}`} columns={billCols} rows={mine} />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {tiles.map((k) => k.onClick
            ? <button key={k.k} className="text-left" onClick={k.onClick}><KpiTile label={k.label} value={k.value} delta={k.delta} sub={k.sub} icon={k.icon} accent={k.accent} /></button>
            : <KpiTile key={k.k} label={k.label} value={k.value} delta={k.delta} sub={k.sub} icon={k.icon} accent={k.accent} />)}
        </div>

        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-0">
              <div><p className="text-sm font-semibold inline-flex items-center gap-1.5"><TrendingUp size={14} className="text-brand" />{useHourly ? L("ยอดขายรายชั่วโมง", "Sales by hour", "按小时销售") : L("แนวโน้มผลงาน", "Performance trend", "业绩趋势")}</p><p className="text-[11px] text-muted">{useHourly ? L("ข้อมูลมีวันเดียว จึงแสดงรายชั่วโมง", "Single day — hourly", "仅一天数据") : granOptions.find((g) => g.value === gran)?.label}</p></div>
              {!useHourly ? <Segmented<TimeGran> size="sm" value={gran} onChange={setGran} options={granOptions} /> : null}
            </div>
            <div className="p-4 pt-3">{useHourly ? <HourBars hours={hours} height={170} /> : <AreaChart data={series} height={190} color={SERIES_COLORS[7]} valueFormat={(n) => baht(n)} />}</div>
          </Card>
          <Card>
            <CardHeader title={L("ตำแหน่งในทีม", "Standing in team", "团队位置")} subtitle={L("สัดส่วนยอด และเทียบค่าเฉลี่ยต่อคน", "Share and vs per-person average", "占比与人均对比")} />
            <div className="p-4 pt-1 space-y-3">
              <div className="flex items-center gap-4">
                <Radial pct={share} label={L("ของทีม", "of team", "团队")} />
                <div className="text-xs space-y-1 min-w-0">
                  <p className="text-muted">{L("เทียบเฉลี่ย/คน", "vs avg / person", "对比人均")}</p><p className={`font-semibold tnum ${p.sales >= teamAvg ? "text-ok" : "text-danger"}`}>{pctTxt(teamAvg ? ((p.sales - teamAvg) / teamAvg) * 100 : null, 0)}</p>
                  <p className="text-muted pt-1">{L("ทั้งทีม", "Team total", "团队合计")}</p><p className="font-semibold tnum">฿{baht(team.sales)}</p>
                </div>
              </div>
              <div className="space-y-1">{ranked.slice(0, 5).map((r, i) => (
                <button key={r.id} onClick={() => openPerson(r.id)} className={`w-full flex items-center gap-2 text-xs rounded-lg px-1.5 py-1 text-left ${r.id === p.id ? "bg-brand/8 text-brand font-medium" : "hover:bg-surface2"}`}>
                  <span className="w-4 text-center text-[10px] text-muted">{i + 1}</span><span className="flex-1 truncate">{r.name}</span>
                  <span className="w-14 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full bg-brand/70 rounded-full" style={{ width: `${(r.sales / (ranked[0]?.sales || 1)) * 100}%` }} /></span>
                  <span className="tnum w-20 text-right">{baht(r.sales)}</span></button>))}
                {idx >= 5 ? <p className="text-[11px] text-muted px-1.5">… {L("คนนี้อยู่อันดับ", "this person is #", "此员工排名")} {idx + 1}</p> : null}</div>
            </div>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader title={L("สินค้าขายดีของคนนี้", "Top products", "畅销商品")} subtitle={L("ตามยอดจริง (ไม่นับของแถม)", "By real sales (excl. gifts)", "按实际销售额")} />
            <div className="p-4 pt-1">{top.length ? <ol className="space-y-2.5">{top.map((t, i) => (
              <li key={t.sku + t.name} className="text-xs">
                <div className="flex items-center gap-2"><span className={`w-5 h-5 rounded-md grid place-items-center text-[10px] font-bold shrink-0 ${i < 3 ? "bg-brand/12 text-brand" : "bg-surface2 text-muted"}`}>{i + 1}</span>
                  <span className="flex-1 min-w-0 truncate" translate="no">{t.sku && !t.name.startsWith(t.sku) ? <span className="font-mono text-[10.5px] text-muted mr-1">{t.sku}</span> : null}<span className="font-medium">{t.name}</span></span>
                  <span className="text-muted tnum">{formatInt(t.qty)} {L("ชิ้น", "pcs", "件")}</span><span className="font-semibold tnum w-24 text-right">฿{baht(t.gross)}</span></div>
                <div className="ml-7 mt-1 h-1 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand/60" style={{ width: `${(t.gross / (top[0]?.gross || 1)) * 100}%` }} /></div>
              </li>))}</ol> : <EmptyState title={L("ไม่มีข้อมูล", "No data", "无数据")} />}</div>
          </Card>
          <Card>
            <CardHeader title={L("บิลล่าสุด", "Recent bills", "最近账单")} subtitle={L(`${formatInt(mine.length)} บิล · กดเพื่อดูที่มาของบิล`, `${formatInt(mine.length)} bills · click to trace`, `${formatInt(mine.length)} 单`)} right={mine.length > 8 ? <button onClick={() => drillPerson(p)} className="text-[12px] text-brand hover:underline">{L("ดูทั้งหมด", "View all", "查看全部")}</button> : null} />
            <div className="px-2 pb-2">{mine.length ? mine.slice(0, 8).map((o) => (
              <button key={o.id} onClick={() => setTraceBill(o)} className="group w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-surface2 text-left text-xs">
                <span className="w-8 h-8 rounded-lg bg-brand/8 text-brand grid place-items-center shrink-0"><Receipt size={14} /></span>
                <span className="min-w-0 flex-1"><span className="block font-mono truncate">{o.order_no}{o.source === "lark" ? <span className="ml-1.5 text-[10px] text-muted font-sans">Lark</span> : null}</span>
                  <span className="block text-[10.5px] text-muted truncate">{new Date(saleAt(o)).toLocaleString(dl, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {branchName(o.branch_id)} · {o.items.filter((x) => !x.is_gift)[0]?.name ?? "—"}</span></span>
                <span className="font-semibold tnum">฿{baht(o.grand_total)}</span><ChevronRight size={14} className="text-muted opacity-40 group-hover:opacity-100 group-hover:text-brand" />
              </button>)) : <EmptyState title={L("ไม่มีบิลในช่วงนี้", "No bills in range", "此期间无账单")} />}</div>
          </Card>
        </div>
      </div>
    );
  }
}

// ── ชิป ──
function PersonCell({ p, size = 26 }: { p: { name: string; photo: string | null; sub: string; roleLabel: string }; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 min-w-0 max-w-full align-middle">
      <Avatar name={p.name} src={p.photo} size={size} />
      <span className="min-w-0 leading-tight"><span className="block truncate font-medium text-ink">{p.name}</span>{p.sub || p.roleLabel ? <span className="block truncate text-[10.5px] text-muted">{p.sub || p.roleLabel}</span> : null}</span>
    </span>
  );
}
function BranchChip({ name }: { name: string }) {
  return <span className="inline-flex items-center gap-1 h-[22px] px-2 rounded-md bg-surface2 text-[11px] text-ink max-w-[160px] truncate align-middle"><Store size={11} className="text-muted shrink-0" /><span className="truncate">{name}</span></span>;
}
function Delta({ v }: { v: number | null }) {
  return v == null ? <span className="text-muted">—</span> : <span className={`tnum font-medium ${v >= 0 ? "text-ok" : "text-danger"}`}>{v >= 0 ? "↑" : "↓"} {Math.abs(v).toFixed(1)}%</span>;
}

/** รวมคนเป็นกลุ่ม (ยอดรวม) เรียงมากไปน้อย */
function groupsBy<T extends { sales: number }>(ps: T[], key: (p: T) => string, label: (p: T) => string) {
  const m = new Map<string, { key: string; label: string; sales: number }>();
  for (const p of ps) { const k = key(p); const g = m.get(k) ?? { key: k, label: label(p), sales: 0 }; g.sales += p.sales; m.set(k, g); }
  return [...m.values()].sort((a, b) => b.sales - a.sales);
}

// ยอดรายชั่วโมง (เวลาไทย) — ใช้เมื่อข้อมูลมีวันเดียว
function hourTotals(orders: Order[]) {
  const h = Array(24).fill(0) as number[];
  for (const o of orders) { if (!isCountedSale(o)) continue; const hr = new Date(new Date(saleAt(o)).toLocaleString("en-US", { timeZone: "Asia/Bangkok" })).getHours(); h[hr] += o.grand_total; }
  return h;
}
function HourBars({ hours, height = 210 }: { hours: number[]; height?: number }) {
  const max = Math.max(1, ...hours), peak = hours.indexOf(Math.max(...hours));
  const hs = hours.map((v, h) => (v ? h : -1)).filter((h) => h >= 0);
  const [h0, h1] = hs.length ? [Math.min(9, ...hs), Math.max(20, ...hs)] : [9, 20];
  return (
    <div className="flex items-end gap-1" style={{ height }}>
      {Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i).map((h) => (
        <div key={h} className="flex-1 h-full flex flex-col justify-end items-center gap-1 min-w-0" title={`${h}:00 · ${formatTHB(hours[h], false)}`}>
          <span className="text-[9.5px] tnum text-muted truncate max-w-full">{hours[h] ? formatInt(Math.round(hours[h])) : ""}</span>
          <div className={`w-full rounded-t-md ${h === peak && hours[h] ? "bg-brand" : "bg-brand/40"}`} style={{ height: `${(hours[h] / max) * 78}%`, minHeight: hours[h] ? 3 : 0 }} />
          <span className="text-[9.5px] text-muted tnum">{h}</span>
        </div>
      ))}
    </div>
  );
}
// เกจวงกลม (SVG) — เปอร์เซ็นต์จริง
function Radial({ pct, label }: { pct: number; label: string }) {
  const p = Math.max(0, Math.min(100, pct)), r = 52, c = 2 * Math.PI * r, off = c * (1 - p / 100);
  return (
    <svg viewBox="0 0 140 140" className="w-32 h-32 shrink-0">
      <circle cx="70" cy="70" r={r} fill="none" stroke="rgb(var(--c-surface-2))" strokeWidth="14" />
      <circle cx="70" cy="70" r={r} fill="none" stroke="rgb(var(--c-brand))" strokeWidth="14" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 70 70)" style={{ transition: "stroke-dashoffset .6s ease" }} />
      <text x="70" y="69" textAnchor="middle" fill="rgb(var(--c-ink))" style={{ fontSize: 24, fontWeight: 800 }}>{p < 10 ? p.toFixed(1) : p.toFixed(0)}%</text>
      <text x="70" y="89" textAnchor="middle" fill="rgb(var(--c-muted))" style={{ fontSize: 10 }}>{label}</text>
    </svg>
  );
}
