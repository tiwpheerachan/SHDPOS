"use client";
// =====================================================================
// รอบนับสต๊อกตามตาราง (0144) — หลังบ้าน (หัวหน้า) · อยู่ใน "งานสาขา" (?view=jobs)
//   part="rounds" (แท็บย่อยนับสต๊อก, sub=counts) มุมมองจำใน ?cv=
//     list ผลนับทุกรอบของเดือน (ค่าเริ่มต้น) · calendar ปฏิทินรายเดือน <CountCalendar/> · days รายวันต่อสาขา · review รออนุมัติ
//     กดวัน → <CountDayPanel mode="admin"/> · กดแถว → <CountRunDetail mode="admin"/> รายสินค้า (ระบบ/คลังกลาง/นับได้/ต่าง/SN) · รูป · Excel
//   part="plans" (แท็บย่อยงานประจำ, sub=plans) ตารางนับเป็นแถว + ฟอร์มถามทีละข้อ (count-plan-form.tsx)
//   API: /api/admin/count-plans  · สิทธิ์ inventory.count_plan (แก้) / inventory.count_approve (ดู) · เห็นเฉพาะสาขาในขอบเขต
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Pencil, Copy, Trash2, Clock, History, XCircle, RotateCcw, ExternalLink, AlertTriangle, CalendarDays, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/toast-host";
import { Button, Input, Select, Field, Badge, Modal, EmptyState, Skeleton } from "@/components/ui";
import { StoreGrid, RowAction, type StoreCol } from "@/components/pos/transfers-grid";
import { ExportShareBar } from "@/components/admin/export-share";
import type { CtxItem } from "@/components/admin/xgrid";
import { stampFilename } from "@/lib/export";
import { bkkToday } from "@/lib/count-schedule";
import type { CountRun } from "@/lib/server/count-runs";
import { PlanDrawer, blankForm, planToForm, validate, KindIcon, planSentence, type Plan, type Meta, type Form } from "./count-plan-form";
import { CountCalendar, focusOk, useGhosts, type Focus } from "./count-calendar";
import { CountDayPanel } from "./count-day-panel";
import { CountRunDetail } from "./count-run-detail";
import { bdate, fromLocal, GlassTabs, gridOf, hasDiff, hm, isSubmitted, pctOf, toLocal, useCountDeepLink, useCountText, type Lx } from "./count-shared";
import { useDuration } from "./count-runs-board";
import { CountReviewQueue } from "./count-review";
import { CountDaysTable } from "./count-days";
import { COUNT_VIEWS, urlParam, type CountView } from "./count-link";

type Data = { today: string; from: string; to: string; can: { plan: boolean; approve: boolean }; plans: Plan[]; runs: CountRun[]; meta: Meta };
type HistEv = { at: string; by_name?: string; event: string; from?: unknown; to?: unknown; note?: string | null; minutes?: number; kind?: string; session?: string };
const API = "/api/admin/count-plans";

export function CountPlansAdmin({ part, only = null, plan = "", onSeePlan, create = 0, onCreate, onChanged }: {
  part: "rounds" | "plans"; /** เฉพาะสาขาเหล่านี้ (ตัวกรองแบรนด์ของหน้างานสาขา) */ only?: Set<string> | null;
  /** เปิดมาดูเฉพาะตารางนี้ */ plan?: string; onSeePlan?: (id: string) => void; /** > 0 = เปิดฟอร์มตั้งตารางใหม่ทันที */ create?: number; onCreate?: () => void; /** แก้รอบ/ตารางแล้ว */ onChanged?: () => void;
}) {
  const { L, PH, fmtDT, dayLabel, diffText } = useCountText();
  const toast = useToast();
  const dur = useDuration();
  const sp = useSearchParams();
  const cvOf = (v: string | null) => (COUNT_VIEWS.includes(v as CountView) ? (v as CountView) : null);
  const [cv, show] = useState<CountView>(() => cvOf(urlParam("cv")) ?? (plan ? "calendar" : "list"));
  const setCv = (v: CountView) => {
    show(v);
    try { const u = new URL(window.location.href); if (v !== "list") u.searchParams.set("cv", v); else u.searchParams.delete("cv"); window.history.replaceState(window.history.state, "", u.toString()); } catch { /* ไม่สำคัญ */ }
  };
  // คู่มือ/ลิงก์เปลี่ยน ?cv= ขณะเปิดอยู่
  useEffect(() => { const v = cvOf(urlParam("cv")); if (v) show(v); }, [sp]);
  const [month, setMonth] = useState(() => bkkToday().slice(0, 7));
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [branch, setBranch] = useState("");
  const [planFilter, setPlanFilter] = useState(plan);
  const [focus, setFocus] = useState<Focus>("all");
  const [day, setDay] = useState<string | null>(null);
  const [detail, setDetail] = useState<CountRun | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [resch, setResch] = useState<{ run: CountRun; starts: string; due: string; note: string } | null>(null);
  const [cancel, setCancel] = useState<{ run: CountRun; reason: string } | null>(null);
  const [hist, setHist] = useState<CountRun | null>(null);
  const [delPlan, setDelPlan] = useState<Plan | null>(null);
  const [reviews, setReviews] = useState<string[]>([]), reviewN = reviews.filter((b) => !only || only.has(b)).length;
  // จำนวนรอบที่รออนุมัติ (ป้ายบนแท็บ) — อ่านเบา ๆ ครั้งเดียว
  useEffect(() => { if (part === "rounds") void fetch("/api/admin/count-review", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.rows) setReviews(j.rows.filter((x: { status: string }) => x.status === "review").map((x: { branch_id: string }) => x.branch_id)); }).catch(() => null); }, [part]);

  const grid = useMemo(() => gridOf(month), [month]);
  useCountDeepLink({ api: API, day, setDay, run: detail, setRun: setDetail, setMonth });
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}?from=${grid.from}&to=${grid.to}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || r.statusText);
      setData(j); setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [grid.from, grid.to]);
  useEffect(() => { void load(); }, [load]);

  const call = async (body: Record<string, unknown>) => {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw Error(j.error || r.statusText);
    return j as Record<string, unknown>;
  };
  const post = async (body: Record<string, unknown>, ok: string, key: string) => {
    setBusy(key);
    try {
      const j = await call(body);
      toast.push({ tone: "ok", title: ok });
      await load();
      onChanged?.();
      return j;
    } catch (e) {
      toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Action failed", "操作失败"), body: e instanceof Error ? e.message : String(e) });
      return null;
    } finally { setBusy(null); }
  };

  const today = data?.today ?? bkkToday();
  const canPlan = !!data?.can.plan;
  const plans = useMemo(() => (data?.plans ?? []).filter((p) => !only || p.branch_ids.some((b) => only.has(b))), [data, only]);
  const meta: Meta = data?.meta ?? { branches: [], categories: [], brands: [] };
  const runsAll = useMemo(() => (data?.runs ?? []).filter((r) => (!only || only.has(r.branch_id)) && (!branch || r.branch_id === branch) && (!planFilter || r.plan_id === planFilter)), [data, only, branch, planFilter]);
  const calPlans = useMemo(() => plans.filter((p) => !planFilter || p.id === planFilter).map((p) => (only ? { ...p, branch_ids: p.branch_ids.filter((b) => only.has(b)) } : p)), [plans, planFilter, only]);
  const ghosts = useGhosts(calPlans, runsAll, grid.days, today, branch);

  // ── การกระทำกับรอบ ──
  const started = (r: CountRun) => !!r.session_id;
  const openResch = (r: CountRun) => setResch({ run: r, starts: toLocal(r.starts_at), due: toLocal(r.due_at), note: "" });
  const moveBody = (r: CountRun) => ({ action: "run_reschedule", run_id: r.id, starts_at: new Date(Date.parse(r.starts_at) + 3600_000).toISOString(), due_at: new Date(Date.parse(r.due_at) + 3600_000).toISOString(), note: "" });
  const moveHour = (r: CountRun) => void post(moveBody(r), L("เลื่อนไป 1 ชม. แล้ว", "Moved 1 h later", "已顺延 1 小时"), `r:${r.id}`);
  const extend = (r: CountRun, m: number) => void post({ action: "run_extend", run_id: r.id, minutes: m, note: "" }, L("ขยายเวลาแล้ว", "Extended", "已延长"), `r:${r.id}`);
  const restore = (r: CountRun) => void post({ action: "run_restore", run_id: r.id }, L("กู้คืนรอบแล้ว", "Round restored", "已恢复"), `r:${r.id}`);
  const bulk = async (rs: CountRun[], what: "extend" | "move") => {
    let ok = 0; const fails: string[] = [];
    for (const r of rs) {
      try { await call(what === "extend" ? { action: "run_extend", run_id: r.id, minutes: 60, note: L("ทำพร้อมกันหลายสาขา", "Bulk action", "批量操作") } : moveBody(r)); ok++; }
      catch (e) { fails.push(`${r.branch_name}: ${e instanceof Error ? e.message : e}`); }
    }
    toast.push({ tone: fails.length ? "warn" : "ok", title: L(`สำเร็จ ${ok} จาก ${rs.length} รอบ`, `${ok} of ${rs.length} rounds updated`, `成功 ${ok}/${rs.length}`), body: fails.slice(0, 3).join(" · ") || undefined });
    await load();
    onChanged?.();
  };

  // ═════════════ รายการ (ตาราง) ═════════════
  const inMonth = (d: string) => d >= grid.first && d <= grid.last;
  const listRows = runsAll.filter(focusOk(focus)).filter((r) => inMonth(bdate(r.starts_at)))
    // ที่ผ่านมาแล้ว (ล่าสุดก่อน) อยู่บน รอบที่ยังไม่ถึงอยู่ล่าง
    .sort((a, b) => { const fa = bdate(a.starts_at) > today, fb = bdate(b.starts_at) > today; return Number(fa) - Number(fb) || (Date.parse(a.starts_at) - Date.parse(b.starts_at)) * (fa ? 1 : -1); });
  const runCols: StoreCol<CountRun>[] = [
    { key: "date", label: L("วันที่", "Date", "日期"), w: 120, type: "date", text: (r) => bdate(r.starts_at),
      render: (r) => <span className={`tnum ${bdate(r.starts_at) === today ? "font-semibold text-brand" : ""}`}>{dayLabel(bdate(r.starts_at)).slice(0, -5)} {hm(r.starts_at)}</span> },
    { key: "branch", label: L("สาขา", "Branch", "门店"), w: 190, text: (r) => r.branch_name },
    { key: "plan", label: L("ตาราง", "Schedule", "计划"), w: 190, text: (r) => r.plan_name },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 150, text: (r) => PH[r.phase].label + (r.late && r.phase !== "overdue" ? ` (${L("ช้า", "late", "迟")})` : ""),
      render: (r) => <span className="inline-flex items-center gap-1"><Badge tone={PH[r.phase].tone}>{PH[r.phase].label}</Badge>{r.late && r.phase !== "overdue" ? <span className="text-[11px] text-danger font-medium">{L("ช้า", "late", "迟")}</span> : null}</span> },
    { key: "who", label: L("ผู้นับ", "Counted by", "盘点人"), w: 150, text: (r) => r.claimed_by_name ?? "" },
    { key: "progress", label: L("ความคืบหน้า", "Progress", "进度"), w: 100, type: "number", text: (r) => String(pctOf(r) ?? ""), render: (r) => { const p = pctOf(r); return p == null ? <span className="text-muted">—</span> : <span className="tnum">{p}%</span>; } },
    { key: "diff", label: L("ผลต่าง", "Variance", "差异"), w: 240, text: diffText,
      render: (r) => isSubmitted(r) ? <span className={`text-[12px] ${hasDiff(r) ? "text-warn font-medium" : "text-ok"}`}>{diffText(r)}</span> : <span className="text-muted">—</span> },
    { key: "photos", label: L("รูป", "Photos", "照片"), w: 70, type: "number", center: true, text: (r) => String(r.photos) },
  ];
  const runActions = (r: CountRun): CtxItem[] => [
    { header: `${r.branch_name} · ${dayLabel(bdate(r.starts_at))}` },
    { label: L("ดูรายละเอียดรอบนับ", "Open round detail", "查看轮次详情"), icon: <CalendarDays size={14} />, onClick: () => setDetail(r) },
    { label: started(r) ? L("ขยายเวลา", "Extend", "延长") : L("เลื่อน / ขยายเวลา", "Reschedule / extend", "改期/延长"), icon: <Clock size={14} />, disabled: !canPlan || r.phase === "cancelled" || r.phase === "done", onClick: () => openResch(r) },
    r.phase === "cancelled"
      ? { label: L("กู้คืนรอบนี้", "Restore", "恢复"), icon: <RotateCcw size={14} />, disabled: !canPlan, onClick: () => restore(r) }
      : { label: L("ยกเลิกรอบนี้", "Cancel round", "取消本轮"), icon: <XCircle size={14} />, danger: true, disabled: !canPlan || started(r), onClick: () => setCancel({ run: r, reason: "" }) },
    "sep",
    { label: L("เปิดหน้ารอบนับ", "Open count page", "打开盘点页"), icon: <ExternalLink size={14} />, disabled: !r.session_id, onClick: () => { if (r.session_id) window.open(`/pos/count?session=${r.session_id}`, "_blank"); } },
    { label: L("ประวัติ", "History", "历史"), icon: <History size={14} />, onClick: () => setHist(r) },
  ];
  const exportCols = [
    { key: "date", label: L("วันที่", "Date", "日期"), map: (r: CountRun) => bdate(r.starts_at) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r: CountRun) => r.branch_name },
    { key: "plan", label: L("ตาราง", "Schedule", "计划"), map: (r: CountRun) => r.plan_name },
    { key: "starts", label: L("เริ่ม", "Starts", "开始"), map: (r: CountRun) => fmtDT(r.starts_at) },
    { key: "due", label: L("ต้องเสร็จ", "Due", "截止"), map: (r: CountRun) => fmtDT(r.due_at) },
    { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: CountRun) => PH[r.phase].label + (r.late ? ` (${L("ช้า", "late", "迟")})` : "") },
    { key: "who", label: L("ผู้นับ", "Counted by", "盘点人"), map: (r: CountRun) => r.claimed_by_name ?? "" },
    { key: "count_no", label: L("เลขที่รอบนับ", "Count no.", "盘点单号"), map: (r: CountRun) => r.count_no ?? "" },
    { key: "progress", label: L("ความคืบหน้า %", "Progress %", "进度 %"), map: (r: CountRun) => pctOf(r) ?? "" },
    { key: "diff_lines", label: L("รายการที่ต่าง", "Lines differing", "差异项"), map: (r: CountRun) => r.diff?.lines ?? "" },
    { key: "diff_minus", label: L("ขาด (ชิ้น)", "Short (qty)", "短少"), map: (r: CountRun) => r.diff?.minus ?? "" },
    { key: "diff_plus", label: L("เกิน (ชิ้น)", "Over (qty)", "溢余"), map: (r: CountRun) => r.diff?.plus ?? "" },
    { key: "diff_value", label: L("มูลค่าผลต่าง", "Variance value", "差异金额"), map: (r: CountRun) => r.diff?.value ?? "" },
    { key: "photos", label: L("รูป", "Photos", "照片"), map: (r: CountRun) => r.photos },
    { key: "cancel", label: L("เหตุผลยกเลิก", "Cancel reason", "取消原因"), map: (r: CountRun) => r.cancel_reason ?? "" },
  ];

  useEffect(() => { if (create && canPlan) { setFormErr(null); setForm(blankForm(today)); onCreate?.(); } }, [create, canPlan]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data && err) return <EmptyState icon={<AlertTriangle size={26} />} title={L("โหลดรอบนับไม่สำเร็จ", "Couldn't load count rounds", "加载失败")} body={err} />;
  if (!data) return <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-16" /><Skeleton className="h-[480px]" /></div>;

  const runBranches = [...new Map(data.runs.filter((r) => !only || only.has(r.branch_id)).map((r) => [r.branch_id, r.branch_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const openNew = () => { setFormErr(null); setForm(blankForm(today)); };
  const dayRuns = day ? runsAll.filter((r) => bdate(r.starts_at) === day) : [];
  const seg = <GlassTabs size="sm" label={L("มุมมองผลนับ", "Count views", "盘点视图")} value={cv} onChange={setCv} items={[
    { key: "list", label: L("ผลนับ", "Results", "盘点结果"), "data-guide": "count-view-list" },
    { key: "calendar", label: L("ปฏิทิน", "Calendar", "日历"), "data-guide": "count-view-calendar" },
    { key: "days", label: L("รายวัน", "Daily", "每日"), "data-guide": "count-view-days" },
    { key: "review", label: L("รออนุมัติ", "To approve", "待审批"), badge: reviewN || null, hot: reviewN > 0, "data-guide": "count-view-review" },
  ]} />;
  const card = "rounded-[26px] bg-surface ring-1 ring-ink/[.05] shadow-[0_1px_2px_rgb(var(--c-ink)/.04),0_18px_44px_-28px_rgb(var(--c-ink)/.28)] px-4 sm:px-6 py-5";
  const head = (t: string) => <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5"><h2 className="text-[21px] font-semibold tracking-tight">{t}</h2><span className="ml-auto max-w-full">{seg}</span></div>;
  const field = "!h-9 !rounded-full text-[12.5px] sm:w-[170px]";

  return (
    <div className="min-w-0">
      {part === "rounds" ? <section data-guide="count-rounds" className={`${card} space-y-4`}>
        {cv === "review" ? <>{head(L("รออนุมัติผลนับ", "Counts to approve", "待审批盘点"))}<CountReviewQueue onCount={setReviews} only={only} /></>
        : cv === "days" ? <>{head(L("ผลนับรายวัน", "Daily results", "每日结果"))}<CountDaysTable key={only ? [...only].join() : "all"} mode="admin" branchId={null} branches={(data.meta.branches ?? []).filter((b) => !only || only.has(b.id)).map((b) => ({ id: b.id, name: b.name }))} /></>
        : <CountCalendar runs={runsAll} plans={calPlans} month={month} setMonth={setMonth} today={today} branch={branch} focus={focus} setFocus={setFocus} onDay={setDay} loading={loading} view={cv} aside={seg}
            controls={<>
              <Select value={branch} onChange={(e) => setBranch(e.target.value)} className={field} aria-label={L("สาขา", "Branch", "门店")}>
                <option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>
                {runBranches.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </Select>
              <Select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} className={field} aria-label={L("ตาราง", "Schedule", "计划")}>
                <option value="">{L("ทุกตารางนับ", "All schedules", "全部计划")}</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </>}
            list={
              <section data-guide="count-run-grid">
                <StoreGrid id="count-runs" cols={runCols} rows={listRows} rowKey={(r) => r.id} actions={runActions}
                  rowClass={(r) => (r.phase === "overdue" ? "bg-danger/5" : r.phase === "cancelled" ? "opacity-60" : "")}
                  onRowClick={(r) => setDetail(r)}
                  extraRight={<ExportShareBar share={false} size="md" filename={stampFilename("count-rounds")} title={L("รอบนับสต๊อก", "Stock count rounds", "盘点轮次")} columns={exportCols} rows={listRows} />}
                  primary={{ label: "", w: 96, render: (r) => (
                    <span data-guide="count-run-extend" className="block">
                      {r.session_id ? <RowAction strong={false} onClick={() => setDetail(r)}><CheckCircle2 size={13} />{L("ดูผล", "Result", "结果")}</RowAction>
                        : r.phase === "cancelled" ? <RowAction strong={false} onClick={() => setHist(r)}><History size={13} />{L("ประวัติ", "History", "历史")}</RowAction>
                        : <RowAction strong={r.phase === "overdue"} onClick={() => (canPlan ? openResch(r) : setHist(r))}><Clock size={13} />{L("เลื่อน", "Move", "改期")}</RowAction>}
                    </span>
                  ) }}
                  empty={<EmptyState icon={<CalendarDays size={26} />} title={L("ไม่มีรอบนับในเดือนนี้", "No rounds this month", "本月无轮次")} body={L("รอบนับจะถูกสร้างล่วงหน้า 21 วัน — ดูวันที่ไกลกว่านั้นในมุมมองปฏิทิน", "Rounds are generated 21 days ahead — see later dates in the calendar", "轮次提前 21 天生成 — 更远日期请看日历")} />} />
              </section>
            } />}
      </section> : (
        /* ═════════════ ตารางนับ (งานประจำ) ═════════════ */
        <section data-guide="count-plans">
          <div className="flex flex-wrap items-center gap-3 mb-2.5">
            <div className="min-w-0 flex-1"><h2 className="text-[15px] font-semibold">{L("นับสต๊อก", "Stock counts", "盘点")}</h2>
              <p className="text-[12.5px] text-muted">{L("ตั้งครั้งเดียว รอบขึ้นที่สาขาล่วงหน้า 21 วัน คนแรกที่กดเริ่มเป็นผู้รับผิดชอบ", "Set once; rounds appear in stores 21 days ahead and the first to start owns it", "设置一次，提前 21 天出现在门店，先开始者负责")}{canPlan ? "" : L(" · คุณดูได้อย่างเดียว", " · View only", " · 仅可查看")}</p></div>
            {canPlan ? <Button data-guide="count-plan-add" size="sm" className="!rounded-full !h-9 !px-4" onClick={openNew}><Plus size={15} />{L("ตั้งตารางนับ", "New schedule", "新建计划")}</Button> : null}
          </div>
          <ul className="rounded-2xl border border-line bg-surface divide-y divide-line">
            {plans.map((p) => {
              const n = p.next && p.active ? p.next : null, ms = n ? Date.parse(n.starts_at) - Date.now() : 0, at = n ? `${dayLabel(bdate(n.starts_at)).slice(0, -5)} ${hm(n.starts_at)}` : "";
              const extra = [p.scope_type === "category" ? L("เฉพาะหมวด", "One category", "单品类") : p.scope_type === "brand" ? L("เฉพาะแบรนด์", "One brand", "单品牌") : "", p.mode === "freeze" ? L("ล็อกสต๊อก", "Freeze", "冻结") : "", p.require_photo ? L("ต้องมีรูป", "Photo required", "须拍照") : "", p.end_date ? L(`ถึง ${p.end_date}`, `until ${p.end_date}`, `至 ${p.end_date}`) : ""].filter(Boolean).join(" · ");
              return (
                <li key={p.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3 ${p.active ? "" : "opacity-60"}`}>
                  <span className="text-muted shrink-0"><KindIcon k={p.count_kind} size={18} /></span>
                  <div className="min-w-[220px] flex-1"><p className="text-[14px] font-medium">{p.name}</p><p className="text-[12.5px] text-muted">{planSentence(p, meta, L)}{extra ? ` · ${extra}` : ""}</p></div>
                  <p className="text-[12.5px] tnum min-w-[150px]">{n ? <>{L("รอบถัดไป", "Next", "下一轮")} {at}<span className="block text-muted">{ms > 0 ? L(`อีก ${dur(ms)}`, `in ${dur(ms)}`, `${dur(ms)} 后`) : L("ถึงเวลาแล้ว", "now", "现在")}</span></> : <span className="text-muted">{p.active ? L("ไม่มีรอบถัดไป", "No next round", "无下一轮") : L("ปิดอยู่", "Off", "已停用")}</span>}</p>
                  <span className="flex items-center gap-1">
                    {onSeePlan ? <Button size="sm" variant="ghost" onClick={() => onSeePlan(p.id)}><CalendarDays size={14} />{L("ดูผลนับ", "Results", "查看结果")}</Button> : null}
                    {p.editable ? <Button size="sm" variant="ghost" onClick={() => { setFormErr(null); setForm(planToForm(p)); }}><Pencil size={13} />{L("แก้ไข", "Edit", "编辑")}</Button> : null}
                    {canPlan ? <Button size="icon" variant="ghost" title={L("ทำสำเนา", "Duplicate", "复制")} aria-label={L("ทำสำเนา", "Duplicate", "复制")} onClick={() => { setFormErr(null); setForm(planToForm(p, true)); }}><Copy size={14} /></Button> : null}
                    {p.editable ? <Button size="icon" variant="ghost" title={L("ลบ", "Delete", "删除")} aria-label={L("ลบ", "Delete", "删除")} onClick={() => setDelPlan(p)}><Trash2 size={14} /></Button> : null}
                    <button type="button" role="switch" aria-checked={p.active} aria-label={L("เปิดใช้", "Active", "启用")} disabled={!p.editable || busy === `t:${p.id}`}
                      onClick={() => void post({ action: "plan_toggle", id: p.id, active: !p.active }, p.active ? L("ปิดตารางแล้ว", "Schedule turned off", "已停用") : L("เปิดตารางแล้ว", "Schedule turned on", "已启用"), `t:${p.id}`)}
                      className={`relative ml-2 w-10 h-6 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50 ${p.active ? "bg-brand" : "bg-surface2 border border-line"}`}>
                      <span className={`absolute top-1/2 -translate-y-1/2 w-[18px] h-[18px] rounded-full bg-white shadow transition-all duration-200 ${p.active ? "left-[19px]" : "left-[3px]"}`} />
                    </button>
                  </span>
                </li>
              );
            })}
            {plans.length ? null : <li className="px-4 py-8 text-center text-[13px] text-muted">{L("ยังไม่มีตารางนับ", "No count schedules yet", "暂无盘点计划")}</li>}
          </ul>
        </section>
      )}

      {/* ═════════════ แผงวัน + รายละเอียดรอบ ═════════════ */}
      <CountDayPanel day={day} today={today} runs={dayRuns} ghosts={day ? ghosts.get(day) ?? [] : []} mode="admin" onClose={() => setDay(null)} onOpenRun={setDetail}
        admin={{ canPlan, busy, moveHour, extend, openResch, cancel: (r) => setCancel({ run: r, reason: "" }), restore, hist: setHist, bulk }} />
      <CountRunDetail run={detail} mode="admin" onClose={() => setDetail(null)} />
      {form ? <PlanDrawer form={form} setForm={setForm} meta={meta} today={today} err={formErr} busy={busy === "save"} onClose={() => setForm(null)}
        onSave={async () => {
          const f = form;
          setFormErr(null);
          const local = validate(f, L);
          if (local) { setFormErr(local); return; }
          const num2 = (s: string) => (s.trim() === "" ? 0 : Number(s) || 0);
          const res = await post({ action: "plan_save", plan: {
            id: f.id, version: f.version, name: f.name.trim(), branch_ids: f.branch_ids, count_kind: f.count_kind, scope_type: f.scope_type,
            scope: f.scope_type === "category" ? { category_id: f.category_id } : f.scope_type === "brand" ? { brand_id: f.brand_id } : {},
            mode: f.mode, blind: f.blind, thr: { qty: num2(f.thr_qty), pct: num2(f.thr_pct), value: num2(f.thr_value), recount_other: f.recount_other },
            freq: f.freq, every: Number(f.every) || 1, weekdays: f.weekdays, monthdays: f.monthdays, start_date: f.start_date, end_date: f.end_date || null,
            start_time: f.start_time, window_min: f.window_min, require_photo: f.require_photo, yield_to_sn: f.count_kind === "qty" && f.yield_to_sn, note: f.note,
          } }, f.id ? L("บันทึกตารางนับแล้ว — รอบที่ยังไม่เริ่มปรับตามตารางใหม่", "Schedule saved — unstarted rounds updated", "已保存 — 未开始的轮次已更新") : L("สร้างตารางนับแล้ว", "Schedule created", "已创建"), "save");
          if (res) setForm(null);
        }} />
      : null}

      {/* เลื่อน / ขยายเวลา */}
      <Modal open={!!resch} onClose={() => setResch(null)} size="md"
        title={resch && started(resch.run) ? L("ขยายเวลารอบนับ", "Extend round", "延长轮次") : L("เลื่อน / ขยายเวลารอบนับ", "Reschedule / extend round", "改期/延长")}
        footer={<><Button variant="ghost" onClick={() => setResch(null)}>{L("ปิด", "Close", "关闭")}</Button>
          <Button variant="primary" loading={!!resch && busy === `r:${resch.run.id}`} disabled={!resch || !resch.starts || !resch.due} onClick={async () => {
            if (!resch) return;
            const res = await post({ action: "run_reschedule", run_id: resch.run.id, starts_at: fromLocal(resch.starts), due_at: fromLocal(resch.due), note: resch.note }, L("บันทึกเวลาใหม่แล้ว", "New time saved", "已保存新时间"), `r:${resch.run.id}`);
            if (res) setResch(null);
          }}>{L("บันทึก", "Save", "保存")}</Button></>}>
        {resch ? (() => {
          const st = started(resch.run);
          const shift = (which: "both" | "due", min: number) => setResch((x) => {
            if (!x) return x;
            const add = (v: string) => toLocal(new Date(Date.parse(fromLocal(v)) + min * 60_000).toISOString());
            return which === "both" ? { ...x, starts: add(x.starts), due: add(x.due) } : { ...x, due: add(x.due) };
          });
          const chips: [string, number][] = [["+30 " + L("นาที", "min", "分钟"), 30], ["+1 " + L("ชม.", "h", "小时"), 60], ["+2 " + L("ชม.", "h", "小时"), 120], ["+1 " + L("วัน", "day", "天"), 1440]];
          return (
            <div className="space-y-3" data-guide="count-run-extend">
              <p className="text-[12.5px]"><span className="font-medium">{resch.run.branch_name}</span> · {resch.run.plan_name} · <span className="tnum">{dayLabel(bdate(resch.run.starts_at))} {hm(resch.run.starts_at)}–{hm(resch.run.due_at)}</span></p>
              {st ? <p className="rounded-xl bg-info/8 border border-info/25 px-3 py-2 text-[12px]">{L(`รอบนี้เริ่มนับแล้วโดย ${resch.run.claimed_by_name ?? "พนักงาน"} — เปลี่ยนได้เฉพาะเวลาที่ต้องเสร็จ`, `Already started by ${resch.run.claimed_by_name ?? "staff"} — only the due time can change`, "已开始 — 只能修改截止时间")}</p> : null}
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label={L("เริ่ม", "Starts", "开始")}><Input type="datetime-local" value={resch.starts} disabled={st} onChange={(e) => setResch({ ...resch, starts: e.target.value })} /></Field>
                <Field label={L("ต้องเสร็จภายใน", "Due by", "截止")}><Input type="datetime-local" value={resch.due} min={resch.starts} onChange={(e) => setResch({ ...resch, due: e.target.value })} /></Field>
              </div>
              {!st ? <div className="flex flex-wrap items-center gap-1.5"><span className="text-[11.5px] text-muted w-28">{L("เลื่อนทั้งรอบ", "Move round", "整体顺延")}</span>{chips.map(([t, m]) => <button key={`b${m}`} type="button" onClick={() => shift("both", m)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] hover:bg-surface2">{t}</button>)}</div> : null}
              <div className="flex flex-wrap items-center gap-1.5"><span className="text-[11.5px] text-muted w-28">{L("ขยายเวลาเสร็จ", "Extend due", "延长截止")}</span>{chips.map(([t, m]) => <button key={`d${m}`} type="button" onClick={() => shift("due", m)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] hover:bg-surface2">{t}</button>)}</div>
              <Field label={L("เหตุผล / หมายเหตุ (ไม่บังคับ)", "Reason / note (optional)", "原因/备注")}><Input value={resch.note} onChange={(e) => setResch({ ...resch, note: e.target.value })} placeholder={L("เช่น ของเข้าเยอะ ลูกค้าแน่นร้าน", "e.g. busy store, big delivery", "例如 到货多")} /></Field>
              <p className="text-[11px] text-muted">{L("เลื่อนเฉพาะรอบนี้ — ไม่เปลี่ยนตารางหลัก · ทุกการเปลี่ยนบันทึกในประวัติของรอบ", "Only this round moves — the schedule stays · every change is kept in history", "仅改本轮 — 不影响计划 · 记录在历史中")}</p>
            </div>
          );
        })() : null}
      </Modal>

      {/* ยกเลิกรอบ */}
      <Modal open={!!cancel} onClose={() => setCancel(null)} size="sm" title={L("ยกเลิกรอบนับนี้", "Cancel this round", "取消本轮")}
        footer={<><Button variant="ghost" onClick={() => setCancel(null)}>{L("ปิด", "Close", "关闭")}</Button>
          <Button variant="danger" loading={!!cancel && busy === `c:${cancel.run.id}`} disabled={!cancel || cancel.reason.trim().length < 3} onClick={async () => {
            if (!cancel) return;
            const res = await post({ action: "run_cancel", run_id: cancel.run.id, reason: cancel.reason }, L("ยกเลิกรอบแล้ว", "Round cancelled", "已取消"), `c:${cancel.run.id}`);
            if (res) setCancel(null);
          }}>{L("ยืนยันยกเลิก", "Cancel round", "确认取消")}</Button></>}>
        {cancel ? <div className="space-y-3">
          <p className="text-[12.5px]"><span className="font-medium">{cancel.run.branch_name}</span> · {dayLabel(bdate(cancel.run.starts_at))} {hm(cancel.run.starts_at)}</p>
          <Field label={L("เหตุผล (อย่างน้อย 3 ตัวอักษร)", "Reason (min 3 chars)", "原因（至少3字）")}><Input autoFocus value={cancel.reason} onChange={(e) => setCancel({ ...cancel, reason: e.target.value })} placeholder={L("เช่น ปิดร้านวันหยุด", "e.g. store closed", "例如 门店休息")} /></Field>
          <p className="text-[11px] text-muted">{L("กู้คืนได้ภายหลังจากแผงของวันนั้น", "You can restore it later from that day's panel", "之后可在当天面板恢复")}</p>
        </div> : null}
      </Modal>

      {/* ประวัติ */}
      <Modal open={!!hist} onClose={() => setHist(null)} size="md" title={L("ประวัติรอบนับ", "Round history", "轮次历史")}>
        {hist ? <div className="space-y-3">
          <p className="text-[12.5px]"><span className="font-medium">{hist.branch_name}</span> · {hist.plan_name} · {L("วันตามตาราง", "scheduled", "计划日")} {hist.run_date}</p>
          {hist.cancel_reason ? <p className="text-[12px] text-danger">{L("เหตุผลยกเลิก", "Cancel reason", "取消原因")}: {hist.cancel_reason}</p> : null}
          {(hist.history as HistEv[]).length ? <ol className="relative border-l border-line ml-2 space-y-3">
            {[...(hist.history as HistEv[])].reverse().map((h, i) => (
              <li key={i} className="ml-4">
                <span className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-brand" />
                <p className="text-[12.5px] font-medium">{evLabel(h, L)} <span className="text-muted font-normal">· {h.by_name ?? "—"} · {fmtDT(h.at)}</span></p>
                {evDetail(h, fmtDT, L) ? <p className="text-[12px] text-muted tnum">{evDetail(h, fmtDT, L)}</p> : null}
                {h.note ? <p className="text-[12px]">“{h.note}”</p> : null}
              </li>
            ))}
          </ol> : <p className="text-[12px] text-muted">{L("ยังไม่มีการเปลี่ยนแปลง — เวลาเป็นไปตามตาราง", "No changes yet — times follow the schedule", "暂无变更")}</p>}
        </div> : null}
      </Modal>

      {/* ลบตาราง */}
      <Modal open={!!delPlan} onClose={() => setDelPlan(null)} size="sm" title={L("ลบตารางนับ", "Delete schedule", "删除计划")}
        footer={<><Button variant="ghost" onClick={() => setDelPlan(null)}>{L("ปิด", "Close", "关闭")}</Button>
          <Button variant="danger" loading={!!delPlan && busy === `d:${delPlan.id}`} onClick={async () => {
            if (!delPlan) return;
            const res = await post({ action: "plan_delete", id: delPlan.id }, L("ดำเนินการแล้ว", "Done", "已完成"), `d:${delPlan.id}`);
            if (res?.deactivated) toast.push({ tone: "info", title: L("ตารางนี้มีรอบที่นับไปแล้ว จึงปิดใช้แทนการลบ (เก็บประวัติไว้)", "This schedule has counted rounds, so it was turned off instead of deleted", "已有盘点记录，改为停用") });
            if (res) setDelPlan(null);
          }}>{L("ลบ", "Delete", "删除")}</Button></>}>
        {delPlan ? <p className="text-[13px]">{L(`ลบ “${delPlan.name}” และรอบที่ยังไม่เริ่มทั้งหมด? ถ้ามีรอบที่นับไปแล้ว ระบบจะปิดใช้แทนเพื่อเก็บประวัติ`, `Delete “${delPlan.name}” and all unstarted rounds? If any round was counted, it will be turned off instead to keep history.`, `删除“${delPlan.name}”及未开始的轮次？若已有盘点，将改为停用`)}</p> : null}
      </Modal>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
function evLabel(h: HistEv, L: Lx) {
  const m: Record<string, string> = {
    reschedule: L("เลื่อนเวลา", "Rescheduled", "改期"), extend: L("ขยายเวลา", "Extended", "延长"), cancel: L("ยกเลิกรอบ", "Cancelled", "取消"),
    restore: L("กู้คืนรอบ", "Restored", "恢复"), start: L("เริ่มนับ", "Started", "开始盘点"), auto_skip: L("ระบบข้าม (ตั้งตารางหลังเวลา)", "Skipped by system", "系统跳过"),
  };
  return m[h.event] ?? h.event;
}
function evDetail(h: HistEv, fmt: (s: string | null) => string, L: Lx) {
  const ft = (v: unknown) => (v && typeof v === "object" ? v as { starts_at?: string; due_at?: string } : null);
  const a = ft(h.from), b = ft(h.to);
  if (a && b) return `${fmt(a.starts_at ?? null)}–${fmt(a.due_at ?? null)} → ${fmt(b.starts_at ?? null)}–${fmt(b.due_at ?? null)}${h.minutes ? ` (+${h.minutes} ${L("นาที", "min", "分钟")})` : ""}`;
  if (h.event === "start") return `${h.session ?? ""}${h.kind ? ` · ${h.kind === "qty" ? L("นับกล่อง", "Box count", "按箱") : L("นับ SN", "SN count", "SN")}` : ""}`;
  return "";
}
