"use client";
// ตารางงานสาขา (หลังบ้าน) — ตารางมอบงาน (สาขาหรือคน × วัน: แบบฟอร์ม + นับสต๊อก + งานทั่วไป) · ผลประเมิน · ตั้งเวลา · แบบฟอร์มของแบรนด์
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, CalendarClock, ChevronLeft, ChevronRight, Copy, FileCheck2, ListChecks, Pencil, Plus, Power, Send, UserCheck, UserRound } from "lucide-react";
import { Avatar, Badge, Button, Drawer, Input, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { StockFilterBar, type FilterChip } from "@/components/admin/stock-filter-bar";
import { PageViews } from "@/components/admin/page-views";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { ExportShareBar } from "@/components/admin/export-share";
import { useToast } from "@/components/toast-host";
import { stampFilename } from "@/lib/export";
import { useL } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { bkkToday, dayNum, dayStr, describeSchedule, nextOccurrences } from "@/lib/count-schedule";
import type { CountRun } from "@/lib/server/count-runs";
import type { FormPlan, FormRun, FormTpl, RunPhase } from "@/lib/forms";
import { GlassTabs, dow } from "@/components/work/count-shared";
import { Q, RoundPreview, ScheduleSteps, branchText, presetOf, type SchedForm } from "@/components/work/count-plan-form";
import { FormBuilder, blankDraft, toDraft, type Draft } from "./form-builder";
import { PHASE_TONE, NotReady, ShareButtons, api, dayText, errText, phaseText } from "./form-text";
import { TONES, TONE_VAR, ToneIcon, countJob, formJob, taskJob, toneOf, toneText, type Job } from "./jobs-shared";
import { BrandLogo, DayDrawer, PhaseBar, doneOf, type JBranch, type JBrand } from "./jobs-week";
import { JobsBoard, type AssignInit } from "./jobs-board";
import { CrewEditor } from "./jobs-assign";
import type { AssignResult, BoardMeta, SkipWhy } from "@/lib/jobs";
import { accessText, type Person } from "./access-editor";
import { isOpen } from "@/lib/form-access";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const MyCalendar = lazyView(() => import("@/components/work/my-calendar").then((m) => m.MyCalendar));
const WorkTaskDialog = lazyPanel(() => import("@/components/work/task-dialog").then((m) => m.WorkTaskDialog));
const CountRunDetail = lazyPanel(() => import("@/components/work/count-run-detail").then((m) => m.CountRunDetail));
const JobsAssign = lazyPanel(() => import("./jobs-assign").then((m) => m.JobsAssign));
const FormRunView = lazyView(() => import("./form-run").then((m) => m.FormRunView));

type Branch = JBranch;
type Payload = { ready: boolean; today: string; can: { manage: boolean; plan: boolean; review: boolean; results: boolean; view: boolean; central: boolean }; runs: FormRun[]; forms: FormTpl[]; plans: FormPlan[]; meta: { branches: Branch[]; brands: JBrand[]; categories: { id: string; name: string }[]; people: Person[] } };
type Sub = "week" | "results" | "plans" | "forms";
type PlanDraft = SchedForm & { id: string | null; version: number; form_id: string; name: string; touched: boolean; note: string };
type Fail = { label: string; form: string; n: number; total: number; branches: string[] };
const NO_BOARD: BoardMeta = { ready: false, tasks: [], people: [], categories: [], can: { form: false, count: false, task: false } };
const monday = (d: string) => dayStr(dayNum(d) - ((dow(d) + 6) % 7));

export function JobsAdmin({ openReport, person: fromPerson }: { /** ไปแท็บรายงานขายประจำวันของวันนั้น */ openReport?: (day: string) => void; /** เปิดมาดูตามคนนี้ */ person?: string | null } = {}) {
  const L = useL(), toast = useToast(), sp = useSearchParams(), me = useSession((s) => s.employee?.id ?? "");
  const [by, setBy] = useState<"branch" | "person">(fromPerson ? "person" : "branch"), [weeks, setWeeks] = useState<1 | 2>(1), [person, setPerson] = useState<string[]>(fromPerson ? [fromPerson] : []), [bare, setBare] = useState(false), [byMe, setByMe] = useState(false), [board, setBoard] = useState<BoardMeta>(NO_BOARD), [task, setTask] = useState<Job | null>(null), [who, setWho] = useState<string | null>(null);
  const [sub, setSub] = useState<Sub>(() => (["results", "plans", "forms"].includes(sp.get("sub") ?? "") ? (sp.get("sub") as Sub) : "week"));
  const [week, setWeek] = useState(() => monday(bkkToday())), [span, setSpan] = useState(30), [brand, setBrand] = useState<string[]>([]), [phase, setPhase] = useState<string[]>([]), [branch, setBranch] = useState<string[]>([]), [kind, setKind] = useState<string[]>([]), [q, setQ] = useState(""), [all, setAll] = useState(false);
  const [d, setD] = useState<Payload | null>(null), [counts, setCounts] = useState<CountRun[]>([]), [fails, setFails] = useState<Fail[]>([]), [err, setErr] = useState(""), [loading, setLoading] = useState(false);
  const [day, setDay] = useState<string | null>(null), [assign, setAssign] = useState<(AssignInit & { form?: string }) | null>(null), [after, setAfter] = useState<string | null>(null), [count, setCount] = useState<Job | null>(null);
  const [job, setJob] = useState<Job | null>(null), [draft, setDraft] = useState<Draft | null>(null), [plan, setPlan] = useState<PlanDraft | null>(null);
  const today = bkkToday(), results = sub === "results", from = results ? dayStr(dayNum(today) - span + 1) : week, to = results ? today : dayStr(dayNum(week) + weeks * 7 - 1);
  const load = useCallback(async () => {
    setLoading(true);
    const [a, c, x, m] = await Promise.allSettled([api<Payload>(`/api/forms?part=admin&from=${from}&to=${to}`), api<{ runs: CountRun[] }>(`/api/pos/count-runs?branch_id=all&from=${from}&to=${to}`), results ? api<{ items: Fail[] }>(`/api/forms?part=fails&from=${from}&to=${to}`) : Promise.resolve({ items: [] as Fail[] }), api<BoardMeta>(`/api/forms/assign?from=${from}&to=${to}`)]);
    setBoard(m.status === "fulfilled" ? m.value : NO_BOARD);
    if (a.status === "fulfilled") { setD(a.value); setErr(""); } else setErr(errText(a.reason));
    setCounts(c.status === "fulfilled" ? c.value.runs ?? [] : []); setFails(x.status === "fulfilled" ? x.value.items ?? [] : []); setLoading(false);
  }, [from, to, results]);
  useEffect(() => { void load(); }, [load]);
  const act = async (body: object, ok: string) => { try { const r = await api<{ id?: string }>("/api/forms", body); toast.push({ tone: "ok", title: ok }); window.dispatchEvent(new Event("shd:work-changed")); await load(); return r; } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "That didn't work", "操作失败"), body: errText(e) }); return null; } };

  const branches = useMemo(() => (d?.ready ? d.meta.branches : []).filter((b) => b.active && (!brand.length || b.brands.some((x) => brand.includes(x))) && (!branch.length || branch.includes(b.id)) && (!q.trim() || `${b.code} ${b.name}`.toLowerCase().includes(q.trim().toLowerCase()))), [d, brand, branch, q]);
  // pool = ตามแบรนด์/สาขา/ค้นหา · match(j, ข้าม) = ผ่านตัวกรองที่เหลือ (ข้ามตัวเองเพื่อบอกจำนวนของแต่ละตัวเลือก)
  const pool = useMemo(() => {
    const ok = new Set(branches.map((b) => b.id));
    return [...(d?.ready ? d.runs.map(formJob) : []), ...counts.map((r) => countJob(r, L)), ...(results ? [] : board.tasks.map((t) => taskJob(t, L)))].filter((j) => ok.has(j.branch_id) && (!brand.length || !j.form?.brand_id || brand.includes(j.form.brand_id)));
  }, [d, counts, board, branches, brand, results, L]);
  const kindOf = (j: Job) => (j.form ? j.form.form_id : j.kind);
  const match = useCallback((j: Job, skip = "") => (skip === "phase" || !phase.length || phase.includes(j.phase)) && (skip === "kind" || !kind.length || kind.includes(j.form ? j.form.form_id : j.kind)) && (skip === "person" || !person.length || j.people.some((p) => person.includes(p.id))) && (skip === "bare" || !bare || (!j.people.length && ["open", "upcoming", "overdue", "returned"].includes(j.phase))) && (skip === "byMe" || !byMe || j.people.some((p) => p.by === me)), [phase, kind, person, bare, byMe, me]);
  const jobs = useMemo(() => pool.filter((j) => match(j)), [pool, match]);
  if (err && !d) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><Button size="sm" className="mt-3" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <Skeleton className="h-72" />;
  if (!d.ready) return <NotReady />;
  if (draft) return <FormBuilder draft={draft} set={setDraft} brands={d.meta.brands} people={d.meta.people ?? []} central={d.can.central} onClose={() => { setDraft(null); setAfter(null); }} onSaved={(id) => { setDraft(null); if (after && d.can.plan) setAssign({ cells: [], days: [after], form: id }); else setSub("forms"); setAfter(null); void load(); }} />;

  const newPlan = (form = ""): PlanDraft => ({ id: null, version: 0, form_id: form, name: "", touched: false, note: "", branch_ids: [], preset: "daily", freq: "daily", every: "1", weekdays: [1], monthdays: [0], start_date: today, end_date: "", start_time: "10:00", window_min: 120 });
  const editPlan = (p: FormPlan): PlanDraft => ({ id: p.id, version: p.version, form_id: p.form_id, name: p.name, touched: true, note: p.note ?? "", branch_ids: p.branch_ids, preset: p.end_date === p.start_date ? "once" : presetOf(p.freq, p.every), freq: p.freq, every: String(p.every), weekdays: p.weekdays, monthdays: p.monthdays, start_date: p.start_date, end_date: p.end_date ?? "", start_time: p.start_time.slice(0, 5), window_min: p.window_min });
  const cols: StoreCol<Job>[] = [
    { key: "date", label: L("วันที่", "Date", "日期"), w: 120, type: "date", text: (j) => j.date, render: (j) => dayText(j.date, L) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), w: 200, text: (j) => j.branch_name },
    { key: "title", label: L("งาน", "Task", "任务"), w: 220, text: (j) => j.title },
    { key: "phase", label: L("สถานะ", "Status", "状态"), w: 130, text: (j) => j.label ?? phaseText(j.phase, L), render: (j) => <Badge tone={PHASE_TONE[j.phase]}>{j.label ?? phaseText(j.phase, L)}</Badge> },
    { key: "pct", label: L("คะแนน %", "Score %", "得分 %"), w: 100, type: "number", right: true, text: (j) => (j.pct === null ? "" : String(j.pct)), render: (j) => (j.pct === null ? "" : <b className={j.passed === false ? "text-danger" : ""}>{j.pct}%</b>) },
    { key: "pass", label: L("ผล", "Result", "结果"), w: 100, text: (j) => (j.passed === null ? "" : j.passed ? L("ผ่าน", "Pass", "合格") : L("ไม่ผ่าน", "Fail", "不合格")) },
    { key: "fails", label: L("ข้อที่ต้องแก้", "Items to fix", "需整改项"), w: 110, type: "number", right: true, text: (j) => (j.fails ? String(j.fails) : "") },
    { key: "crew", label: L("มอบให้", "Assigned to", "分派给"), w: 170, text: (j) => j.people.map((p) => p.name).join(", ") },
    { key: "by", label: L("ผู้ทำ", "Done by", "完成人"), w: 150, text: (j) => j.by ?? "" },
  ];
  const attention = jobs.filter((j) => j.kind === "form" && (j.phase === "submitted" || j.phase === "overdue")), phases: RunPhase[] = ["open", "overdue", "submitted", "returned", "reviewed", "upcoming", "cancelled"];
  const openJob = (j: Job) => { if (j.count) setCount(j); else if (j.task) setTask(j); else setJob(j); };
  const used = d.meta.brands.filter((b) => d.meta.branches.some((x) => x.active && x.brands.includes(b.id)) || d.forms.some((f) => f.brand_id === b.id));
  const canAdd = board.ready && (board.can.form || board.can.count || board.can.task), n = (k: string, f: (j: Job) => boolean) => pool.filter((j) => match(j, k) && f(j)).length, total = doneOf(jobs);
  const brandOf = (b: Branch) => d.meta.brands.find((x) => x.id === (b.brand_id ?? b.brands[0])) ?? null;
  const bOpts = d.meta.branches.filter((b) => b.active && (!brand.length || b.brands.some((x) => brand.includes(x)))).map((b) => ({ value: b.id, label: b.name, count: branch.length ? undefined : n("", (j) => j.branch_id === b.id), avatar: <BrandLogo b={brandOf(b)} size={20} /> }));
  const seen = new Set(branches.map((b) => b.id)), wOpts = board.people.map((p) => ({ value: p.id, label: p.name, count: n("person", (j) => j.people.some((x) => x.id === p.id)), avatar: <Avatar name={p.name} src={p.photo} size={20} />, here: p.branches.some((x) => seen.has(x)) })).filter((p) => p.here || p.count || person.includes(p.value)).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const tint = (v: string, icon: React.ReactNode) => <span style={{ color: `rgb(var(${v}))` }}>{icon}</span>, kOpts = [...(results ? [] : (["count", "task"] as const).map((k) => ({ value: k as string, label: toneText(k, L), count: n("kind", (j) => kindOf(j) === k), avatar: tint(TONE_VAR[k], <ToneIcon t={k} size={14} />) }))), ...d.forms.map((f) => { const t = f.layout === "daily_sales" ? "daily" as const : "form" as const; return { value: f.id, label: f.name, count: n("kind", (j) => kindOf(j) === f.id), avatar: tint(TONE_VAR[t], <ToneIcon t={t} size={14} />) }; })];
  const pOpts = phases.map((p) => ({ value: p as string, label: phaseText(p, L), count: n("phase", (j) => j.phase === p) }));
  const only = (p: RunPhase) => phase.length === 1 && phase[0] === p, flip = (p: RunPhase) => setPhase(only(p) ? [] : [p]);
  const quick = [
    { key: "overdue", label: L("เลยกำหนด", "Overdue", "已逾期"), dot: "--c-danger", n: n("phase", (j) => j.phase === "overdue"), on: only("overdue"), set: () => flip("overdue") },
    { key: "open", label: L("รอทำ", "To do", "待办"), dot: "--viz-1", n: n("phase", (j) => j.phase === "open"), on: only("open"), set: () => flip("open") },
    { key: "submitted", label: L("รอตรวจ", "To review", "待审核"), dot: "--viz-6", n: n("phase", (j) => j.phase === "submitted"), on: only("submitted"), set: () => flip("submitted") },
    { key: "bare", label: L("ยังไม่มีคนทำ", "No one assigned", "未分配人员"), dot: "--viz-4", n: pool.filter((j) => match(j, "bare") && !j.people.length && ["open", "upcoming", "overdue", "returned"].includes(j.phase)).length, on: bare, set: () => setBare((v) => !v) },
    { key: "byMe", label: L("ที่ฉันมอบ", "Assigned by me", "我分派的"), dot: "--viz-7", n: n("byMe", (j) => j.people.some((p) => p.by === me)), on: byMe, set: () => setByMe((v) => !v) },
  ];
  const chip = (key: string, label: string, sel: string[], opts: { value: string; label: string }[], set: (v: string[]) => void): FilterChip[] => (sel.length ? [{ key, label, value: sel.map((v) => opts.find((o) => o.value === v)?.label ?? "—").join(", "), clear: () => set([]) }] : []);
  const chips = [...chip("brand", L("แบรนด์", "Brand", "品牌"), brand, d.meta.brands.map((b) => ({ value: b.id, label: b.name })), setBrand), ...chip("branch", L("สาขา", "Branch", "门店"), branch, d.meta.branches.map((b) => ({ value: b.id, label: b.name })), setBranch), ...chip("person", L("คนทำ", "Person", "执行人"), person, board.people.map((p) => ({ value: p.id, label: p.name })), setPerson), ...chip("kind", L("งาน", "Task", "任务"), kind, kOpts, setKind), ...chip("phase", L("สถานะ", "Status", "状态"), phase, pOpts, setPhase),
    ...(bare ? [{ key: "bare", label: L("คนทำ", "Person", "执行人"), value: L("ยังไม่มีคนทำ", "No one assigned", "未分配人员"), clear: () => setBare(false) }] : []), ...(byMe ? [{ key: "byMe", label: L("มอบโดย", "Assigned by", "分派人"), value: L("ฉัน", "Me", "我"), clear: () => setByMe(false) }] : []), ...(q.trim() ? [{ key: "q", label: L("ค้นหา", "Search", "搜索"), value: q, clear: () => setQ("") }] : [])];
  const clearAll = () => { setBrand([]); setBranch([]); setPerson([]); setKind([]); setPhase([]); setBare(false); setByMe(false); setQ(""); };
  const saveCrew = (j: Job) => async (people: string[]) => { try { await api("/api/forms/assign", { action: "people", kind: j.kind, run_id: j.id, people }); toast.push({ tone: "ok", title: L("บันทึกคนทำแล้ว", "Saved", "已保存执行人") }); window.dispatchEvent(new Event("shd:work-changed")); setJob(null); setCount(null); await load(); return true; } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Couldn't save", "保存失败"), body: errText(e) }); return false; } };
  const st = { sub, brand, branch, kind, phase, q, span, by, weeks, person, bare, byMe };

  return (
    <div className="space-y-4" data-guide="jobs-admin">
      <div className="flex flex-wrap items-center gap-2">
        <GlassTabs size="sm" value={sub} onChange={setSub} items={[{ key: "week", label: L("ตารางสัปดาห์", "Week", "周计划"), "data-guide": "jobs-tab-week" }, { key: "results", label: L("ผลประเมิน", "Results", "评估结果"), "data-guide": "jobs-tab-results" }, { key: "plans", label: L("ตั้งเวลาไว้", "Schedules", "计划"), badge: d.plans.filter((p) => p.active).length, "data-guide": "jobs-tab-plans" }, { key: "forms", label: L("แบบฟอร์ม", "Forms", "表单"), badge: d.forms.filter((f) => f.active).length, "data-guide": "jobs-tab-forms" }]} />
        {sub === "week" ? <span data-guide="jobs-by"><GlassTabs size="sm" value={by} onChange={setBy} items={[{ key: "branch", label: L("ดูตามสาขา", "By branch", "按门店"), icon: <Building2 size={13} /> }, { key: "person", label: L("ดูตามคน", "By person", "按人员"), icon: <UserRound size={13} /> }]} /></span> : null}
        <PageViews<typeof st> report="store-jobs" state={st} onApply={(v) => { setSub(v.sub ?? "week"); setBrand(v.brand ?? []); setPhase(v.phase ?? []); setBranch(v.branch ?? []); setKind(v.kind ?? []); setQ(v.q ?? ""); setSpan(v.span ?? 30); setBy(v.by ?? "branch"); setWeeks(v.weeks === 2 ? 2 : 1); setPerson(v.person ?? []); setBare(!!v.bare); setByMe(!!v.byMe); }} />
        <span className="ml-auto flex gap-2">
          {d.can.manage ? <Button data-guide="jobs-new-form" size="sm" onClick={() => setDraft(blankDraft(d.can.central ? "" : d.meta.brands[0]?.id ?? ""))}><Plus size={14} />{L("สร้างแบบฟอร์ม", "New form", "新建表单")}</Button> : null}
          {d.can.plan ? <Button data-guide="jobs-new-plan" size="sm" onClick={() => setPlan(newPlan())}><CalendarClock size={14} />{L("ตั้งงานประจำ", "Repeating task", "重复任务")}</Button> : null}
          {canAdd ? <Button data-guide="jobs-assign" size="sm" variant="primary" onClick={() => setAssign({ cells: [], people: person.length ? person : undefined })}><Plus size={14} />{L("เพิ่มงาน", "Add tasks", "添加任务")}</Button> : null}
        </span>
      </div>
      {used.length > 1 ? <div data-guide="jobs-brands" role="group" aria-label={L("กรองตามแบรนด์", "Filter by brand", "按品牌筛选")} className="flex gap-1.5 overflow-x-auto pb-1 -mb-1">{[null, ...used].map((b) => { const on = b ? brand.includes(b.id) : !brand.length; return <button key={b?.id ?? "all"} type="button" aria-pressed={on} onClick={() => { setBranch([]); setBrand(b ? (on ? brand.filter((x) => x !== b.id) : [...brand, b.id]) : []); }} className={`shrink-0 inline-flex items-center gap-2 h-10 rounded-xl border pl-1.5 pr-3 text-[12.5px] ${on ? "border-brand bg-brand/10 font-medium" : "border-line bg-surface hover:bg-surface2"}`}>{b ? <><BrandLogo b={b} />{b.name}</> : <span className="pl-1.5">{L("ทุกแบรนด์", "All brands", "全部品牌")}</span>}</button>; })}</div> : null}
      {sub === "week" || results ? <div className="space-y-2">
        <div data-guide="jobs-filters" className="flex flex-wrap items-center gap-2">
          {sub === "week" ? <span className="inline-flex items-center gap-1 mr-1"><Button size="icon" aria-label={L("สัปดาห์ก่อน", "Previous week", "上一周")} onClick={() => setWeek(dayStr(dayNum(week) - 7))}><ChevronLeft size={15} /></Button><b className="min-w-[142px] text-center text-[14.5px] tnum">{dayText(week, L)} – {dayText(to, L)}</b><Button size="icon" aria-label={L("สัปดาห์ถัดไป", "Next week", "下一周")} disabled={dayNum(week) > dayNum(today) + 48} onClick={() => setWeek(dayStr(dayNum(week) + 7))}><ChevronRight size={15} /></Button>{week !== monday(today) ? <Button size="sm" variant="ghost" onClick={() => setWeek(monday(today))}>{L("สัปดาห์นี้", "This week", "本周")}</Button> : null}
            <span role="group" aria-label={L("ช่วงที่แสดง", "Range", "显示范围")} className="inline-flex rounded-xl border border-line p-0.5 ml-1">{([1, 2] as const).map((n) => <button key={n} type="button" aria-pressed={weeks === n} onClick={() => setWeeks(n)} className={`h-8 px-2.5 rounded-lg text-[12.5px] ${weeks === n ? "bg-brand text-brandInk" : "text-muted hover:text-ink"}`}>{L(`${n} สัปดาห์`, `${n} week${n > 1 ? "s" : ""}`, `${n} 周`)}</button>)}</span></span> : null}
          <DropdownFilter label={L("สาขา", "Branch", "门店")} options={bOpts} selected={branch} onChange={setBranch} width={320} />
          <DropdownFilter label={L("คนทำ", "Person", "执行人")} options={wOpts} selected={person} onChange={setPerson} />
          <DropdownFilter label={L("งาน", "Task", "任务")} options={kOpts} selected={kind} onChange={setKind} width={320} />
          <DropdownFilter label={L("สถานะ", "Status", "状态")} options={pOpts} selected={phase} onChange={setPhase} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} aria-label={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="!h-9 !w-36 text-[12.5px]" />
          {sub === "week" ? <label className="inline-flex items-center gap-1.5 text-[12.5px] text-muted ml-auto"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{by === "branch" ? L("แสดงสาขาที่ยังไม่มีงาน", "Show branches without tasks", "显示无任务门店") : L("แสดงคนที่ยังไม่มีงาน", "Show people without tasks", "显示无任务人员")}</label> : null}
        </div>
        {sub === "week" ? <div data-guide="jobs-quick" className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
          {quick.map((x) => <button key={x.key} type="button" aria-pressed={x.on} disabled={!x.n && !x.on} onClick={x.set} className={`inline-flex items-center gap-1.5 h-8 rounded-full border px-3 disabled:opacity-45 ${x.on ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink/40"}`}><i className="w-2 h-2 rounded-full" style={{ background: `rgb(var(${x.dot}))` }} />{x.label}<b className="tnum">{x.n}</b></button>)}
          {total.all ? <span className="ml-auto flex items-center gap-2 text-muted"><PhaseBar jobs={jobs} className="h-2 w-32" /><span className="tnum">{L(`เสร็จ ${total.done} จาก ${total.all} งาน`, `${total.done} of ${total.all} done`, `已完成 ${total.done}/${total.all}`)}</span></span> : null}
        </div> : null}
        <StockFilterBar chips={chips} count={L(`${jobs.length} จาก ${pool.length} งาน`, `${jobs.length} of ${pool.length} tasks`, `${jobs.length}/${pool.length} 项`)} onClear={clearAll} />
      </div> : null}
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}

      {sub === "week" ? <>
        <JobsBoard by={by} start={week} weeks={weeks} jobs={jobs} branches={branches} brands={d.meta.brands} staff={board.people} person={person} all={all} busy={loading} canAdd={canAdd} me={me} open={openJob} openDay={setDay} openPerson={setWho} assign={setAssign} />
        <div className="flex justify-end"><ExportShareBar share={false} size="sm" filename={stampFilename("store-tasks")} title={L("ตารางงานสาขา", "Store tasks", "门店任务")} columns={cols.map((c) => ({ key: c.key, label: c.label, map: (j: Job) => c.text(j) }))} rows={jobs} /></div>
      </> : null}

      {results ? <>
        <div className="flex flex-wrap items-center gap-3 text-[13px]"><div className="inline-flex rounded-xl border border-line p-0.5">{[7, 30, 90].map((n) => <button key={n} type="button" aria-pressed={span === n} onClick={() => setSpan(n)} className={`h-8 px-3 rounded-lg text-[12.5px] ${span === n ? "bg-brand text-brandInk" : "text-muted"}`}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</button>)}</div>
          <span className="text-muted">{L(`รอตรวจ ${attention.filter((j) => j.phase === "submitted").length} · เลยกำหนด ${attention.filter((j) => j.phase === "overdue").length} · ไม่ผ่าน ${jobs.filter((j) => j.passed === false).length}`, `${attention.filter((j) => j.phase === "submitted").length} to review · ${attention.filter((j) => j.phase === "overdue").length} overdue · ${jobs.filter((j) => j.passed === false).length} failed`, `待审核 ${attention.filter((j) => j.phase === "submitted").length} · 逾期 ${attention.filter((j) => j.phase === "overdue").length} · 不合格 ${jobs.filter((j) => j.passed === false).length}`)}</span></div>
        {fails.length ? <section data-guide="jobs-fails" className="rounded-2xl border border-line bg-surface p-4"><h3 className="text-[14px] font-semibold">{L("ข้อที่ไม่ผ่านบ่อย", "Most often failed", "最常不合格的项目")}</h3><p className="text-[12px] text-muted mb-3">{L("ทุกสาขาที่คุณดูแล ไม่ตามตัวกรองแบรนด์", "All branches you manage; the brand filter doesn't apply", "您管理的全部门店，不受品牌筛选影响")}</p><ul className="space-y-2.5">{fails.map((x, i) => <li key={i} className="text-[13px]"><div className="flex gap-3"><span className="flex-1 min-w-0 truncate" title={x.branches.join(", ")}>{x.label} <span className="text-muted">· {x.form}</span></span><span className="tnum text-muted shrink-0">{L(`${x.n} จาก ${x.total} ครั้ง · ${x.branches.length} สาขา`, `${x.n} of ${x.total} · ${x.branches.length} branches`, `${x.n}/${x.total} 次 · ${x.branches.length} 家`)}</span></div><div className="h-1.5 mt-1 rounded-full bg-surface2"><div className="h-full rounded-full bg-danger" style={{ width: `${(x.n / x.total) * 100}%` }} /></div></li>)}</ul></section> : null}
        <StoreGrid<Job> id="store-jobs" cols={cols} rows={[...jobs.filter((j) => j.kind === "form" && j.phase !== "upcoming")].sort((a, b) => Number(b.phase === "submitted") - Number(a.phase === "submitted") || b.starts_at.localeCompare(a.starts_at))} rowKey={(j) => j.key} onRowClick={openJob} exportName="store-results" exportTitle={L("ผลประเมินสาขา", "Store results", "门店评估结果")} empty={L("ช่วงนี้ยังไม่มีผลประเมิน", "No results in this period", "此期间暂无结果")} />
      </> : null}

      {sub === "plans" ? <ul data-guide="jobs-plans" className="rounded-2xl border border-line bg-surface divide-y divide-line">{d.plans.filter((p) => !brand.length || p.branch_ids.some((b) => branches.some((x) => x.id === b))).map((p) => <li key={p.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${p.active ? "" : "opacity-60"}`}><div className="min-w-[220px] flex-1"><p className="text-[14px] font-medium">{p.name}{p.active ? null : <span className="text-muted font-normal"> · {L("ปิดอยู่", "Off", "已停用")}</span>}</p><p className="text-[12.5px] text-muted">{p.form_name} · {describeSchedule(p, L)} · {branchText(p.branch_ids, d.meta, L)}</p></div>
        {p.active ? <ShareButtons href="/pos/work?view=jobs" label={`${p.name} · ${p.form_name}`} /> : null}
        {p.editable ? <span className="flex gap-1.5"><Button size="sm" onClick={() => setPlan(editPlan(p))}><Pencil size={13} />{L("แก้ไข", "Edit", "编辑")}</Button><Button size="sm" onClick={() => void act({ action: "plan_active", id: p.id, active: !p.active }, p.active ? L("ปิดตารางแล้ว", "Schedule off", "计划已停用") : L("เปิดตารางแล้ว", "Schedule on", "计划已启用"))}><Power size={13} />{p.active ? L("ปิด", "Turn off", "停用") : L("เปิด", "Turn on", "启用")}</Button></span> : null}</li>)}{d.plans.length ? null : <li className="px-4 py-8 text-center text-[13px] text-muted">{L("ยังไม่ได้ตั้งตารางงาน", "No schedules yet", "尚未设置计划")}</li>}</ul> : null}

      {sub === "forms" ? <ul data-guide="jobs-forms" className="rounded-2xl border border-line bg-surface divide-y divide-line">{d.forms.filter((f) => !brand.length || !f.brand_id || brand.includes(f.brand_id)).map((f) => <li key={f.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${f.active ? "" : "opacity-60"}`}>{f.brand_id ? <BrandLogo b={d.meta.brands.find((b) => b.id === f.brand_id) ?? null} size={30} /> : <FileCheck2 size={18} className="text-muted" />}<div className="min-w-[200px] flex-1"><p className="text-[14px] font-medium">{f.name}</p><p className="text-[12.5px] text-muted">{f.brand_name ?? L("ทุกแบรนด์", "All brands", "全部品牌")} · {L(`${f.fields.filter((x) => x.type !== "section").length} ข้อ · ผ่านที่ ${f.pass_pct}% · ใช้ใน ${f.used} ตาราง`, `${f.fields.filter((x) => x.type !== "section").length} questions · pass at ${f.pass_pct}% · used in ${f.used} schedules`, `${f.fields.filter((x) => x.type !== "section").length} 题 · 合格线 ${f.pass_pct}% · 用于 ${f.used} 个计划`)}</p>{f.access && !(isOpen(f.access.fill) && isOpen(f.access.view)) ? <p className="text-[12px] text-muted">{L("กรอก", "Fill in", "填写")}: {accessText(f.access.fill, d.meta.people ?? [], L)} · {L("ดูผล", "See results", "查看结果")}: {accessText(f.access.view, d.meta.people ?? [], L)}</p> : null}</div>
        <span className="flex flex-wrap gap-1.5">{d.can.plan && f.active ? <Button size="sm" onClick={() => setAssign({ cells: [], form: f.id })}><Send size={13} />{L("ส่งครั้งเดียว", "Send once", "发送一次")}</Button> : null}{d.can.plan && f.active ? <Button size="sm" onClick={() => setPlan(newPlan(f.id))}><CalendarClock size={13} />{L("ตั้งตาราง", "Schedule", "安排")}</Button> : null}{f.editable ? <Button size="sm" onClick={() => setDraft(toDraft(f))}><Pencil size={13} />{L("แก้ไข", "Edit", "编辑")}</Button> : null}{d.can.manage ? <Button size="sm" onClick={() => setDraft({ ...toDraft(f, true), brand_id: f.brand_id ?? (d.can.central ? "" : d.meta.brands[0]?.id ?? "") })}><Copy size={13} />{L("ทำสำเนา", "Copy", "复制")}</Button> : null}{f.editable ? <Button size="sm" onClick={() => void act({ action: "form_active", id: f.id, active: !f.active }, f.active ? L("ปิดแบบฟอร์มแล้ว", "Form off", "表单已停用") : L("เปิดแบบฟอร์มแล้ว", "Form on", "表单已启用"))}><Power size={13} />{f.active ? L("ปิด", "Turn off", "停用") : L("เปิด", "Turn on", "启用")}</Button> : null}</span></li>)}{d.forms.length ? null : <li className="px-4 py-8 text-center text-[13px] text-muted">{L("ยังไม่มีแบบฟอร์ม กด “สร้างแบบฟอร์ม” มีตัวอย่างให้เริ่ม 4 แบบ", "No forms yet. “New form” has 4 starters.", "暂无表单，点击「新建表单」有 4 个模板可选")}</li>}</ul> : null}

      {day && !job && !count && !assign && !plan ? <DayDrawer day={day} set={(x) => { setDay(x); if (x && (x < from || x > to)) setWeek(monday(x)); }} jobs={jobs} brands={d.meta.brands} branches={d.meta.branches} can={{ manage: d.can.manage, plan: d.can.plan, report: !!openReport }} open={openJob} assign={() => setAssign({ cells: [], days: [day] })} newForm={() => { setAfter(day); setDay(null); setDraft(blankDraft(d.can.central ? "" : d.meta.brands[0]?.id ?? "")); }} plan={() => setPlan({ ...newPlan(), start_date: day })} report={() => openReport?.(day)} /> : null}
      {assign ? <JobsAssign init={assign.cells.length ? assign : { ...assign, cells: [] }} preset={assign.form} forms={d.forms} branches={d.meta.branches} brands={d.meta.brands} meta={board} close={() => setAssign(null)} send={async (cells, tasks) => {
        try {
          const r = await api<AssignResult>("/api/forms/assign", { action: "assign", cells, tasks }), why = (w: SkipWhy, n: number) => ({ past: L(`ข้าม ${n} งานในวันที่ผ่านมาแล้ว`, `${n} skipped: day has passed`, `跳过 ${n} 项：日期已过`), brand: L(`ข้าม ${n} สาขาที่ไม่ได้ขายแบรนด์นั้น`, `${n} skipped: branch doesn't sell that brand`, `跳过 ${n} 家：不销售该品牌`), exists: L(`${n} งานมีอยู่แล้ว`, `${n} already there`, `${n} 项已存在`), no_person: L(`ข้าม ${n} สาขาที่ไม่มีคนที่เลือก`, `${n} skipped: none of the people work there`, `跳过 ${n} 家：所选人员不在该店`) })[w];
          toast.push({ tone: r.added || r.joined ? "ok" : "warn", title: r.added ? L(`มอบงานแล้ว ${r.added} งาน`, `${r.added} tasks assigned`, `已分派 ${r.added} 项`) : r.joined ? L("เพิ่มคนให้งานเดิมแล้ว", "People added to existing tasks", "已为现有任务添加人员") : L("ไม่มีงานใหม่", "Nothing new to add", "没有新任务"), body: [r.added && r.joined ? L(`เพิ่มคนให้งานเดิม ${r.joined} งาน`, `People added to ${r.joined} existing`, `为 ${r.joined} 项现有任务添加人员`) : "", ...r.skipped.map((x) => why(x.why, x.n))].filter(Boolean).join(" · ") || undefined });
          window.dispatchEvent(new Event("shd:work-changed")); setSub("week"); const first = cells.map((x) => x.day).sort()[0]; if (first < from || first > to) setWeek(monday(first)); else await load(); return true;
        } catch (e) { toast.push({ tone: "danger", title: L("มอบงานไม่สำเร็จ", "Couldn't assign", "分派失败"), body: errText(e) }); return false; }
      }} /> : null}
      <CountRunDetail run={count?.count ?? null} mode="admin" onClose={() => setCount(null)} extra={count && board.ready ? <CrewEditor key={count.id + count.people.map((p) => p.id).join()} people={count.people} branch={count.branch_id} staff={board.people} can={board.can.count && count.phase !== "reviewed" && count.phase !== "cancelled"} save={saveCrew(count)} /> : null} />
      <WorkTaskDialog open={!!task} id={task?.id} branches={d.meta.branches} onClose={() => setTask(null)} onSaved={() => void load()} />
      <Drawer open={!!who} onClose={() => setWho(null)} width="xl" title={L("ปฏิทินรายคน", "Personal calendar", "个人日历")}>{who ? <div className="p-4"><MyCalendar key={who} admin person={who} openTask={(id) => { const j = jobs.find((x) => x.id === id); setTask(j ?? ({ id } as Job)); }} assignTo={canAdd ? (id) => { setWho(null); setBy("person"); setPerson(id ? [id] : []); setSub("week"); } : undefined} /></div> : null}</Drawer>
      <Drawer open={!!job} onClose={() => setJob(null)} width="lg" title={job?.branch_name ?? ""} subtitle={job ? dayText(job.date, L) : ""}>{job ? <div className="p-5 space-y-4">{board.ready ? <CrewEditor key={job.id + job.people.map((p) => p.id).join()} people={job.people} branch={job.branch_id} staff={board.people} can={board.can.form && job.phase !== "submitted" && job.phase !== "reviewed" && job.phase !== "cancelled"} save={saveCrew(job)} /> : null}{d.can.plan ? <RunTools key={job.id} job={job} act={act} close={() => setJob(null)} /> : null}<FormRunView id={job.id} sticky={false} onChanged={() => void load()} /></div> : null}</Drawer>
      {plan ? <PlanDrawer f={plan} set={setPlan} d={d} today={today} save={async () => { const r = await act({ action: "plan_save", plan: { id: plan.id, version: plan.version, form_id: plan.form_id, name: plan.name, note: plan.note, branch_ids: plan.branch_ids, freq: plan.freq, every: Number(plan.every), weekdays: plan.weekdays, monthdays: plan.monthdays, start_date: plan.start_date, end_date: plan.end_date || null, start_time: plan.start_time, window_min: plan.window_min } }, L("บันทึกตารางแล้ว งานขึ้นหน้าร้านให้เอง", "Schedule saved; tasks appear in stores", "计划已保存，任务会出现在门店")); if (r) { setPlan(null); setSub("plans"); } }} /> : null}
    </div>
  );
}

function RunTools({ job, act, close }: { job: Job; act: (b: object, ok: string) => Promise<unknown>; close: () => void }) {
  const L = useL(), [why, setWhy] = useState<string | null>(null), [busy, setBusy] = useState(false);
  if (job.phase === "submitted" || job.phase === "reviewed") return null;
  const go = async (b: object, ok: string) => { setBusy(true); if (await act({ run_id: job.id, ...b }, ok)) close(); setBusy(false); };
  return <div data-guide="jobs-run-tools" className="flex flex-wrap items-center gap-2">{job.phase === "cancelled" ? <Button size="sm" loading={busy} onClick={() => void go({ action: "run_restore" }, L("เปิดงานคืนแล้ว", "Task restored", "任务已恢复"))}>{L("เปิดงานนี้คืน", "Restore task", "恢复任务")}</Button> : why === null ? <>
    <Button size="sm" loading={busy} onClick={() => void go({ action: "run_extend", minutes: 1440 }, L("ขยายเวลาแล้ว", "Extended", "已延长"))}>{L("ขยายเวลา 1 วัน", "Extend by 1 day", "延长 1 天")}</Button><Button size="sm" variant="ghost" onClick={() => setWhy("")}>{L("ยกเลิกงานนี้", "Cancel this task", "取消任务")}</Button></>
    : <><input autoFocus value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} placeholder={L("เหตุผลที่ยกเลิก", "Why cancel?", "取消原因")} aria-label={L("เหตุผลที่ยกเลิก", "Reason", "取消原因")} className="input h-9 flex-1 min-w-[180px] text-[13px]" /><Button size="sm" variant="danger" loading={busy} disabled={why.trim().length < 3} onClick={() => void go({ action: "run_cancel", reason: why }, L("ยกเลิกงานแล้ว", "Task cancelled", "任务已取消"))}>{L("ยืนยันยกเลิก", "Confirm cancel", "确认取消")}</Button><Button size="sm" variant="ghost" onClick={() => setWhy(null)}>{L("ไม่ยกเลิก", "Keep it", "保留")}</Button></>}</div>;
}

function PlanDrawer({ f, set, d, today, save }: { f: PlanDraft; set: (f: PlanDraft | null) => void; d: Payload; today: string; save: () => Promise<void> }) {
  const L = useL(), [busy, setBusy] = useState(false), form = d.forms.find((x) => x.id === f.form_id);
  // แบบฟอร์มของแบรนด์ → เลือกได้เฉพาะสาขาที่ขายแบรนด์นั้น (สาขาที่ยังไม่ตั้งแบรนด์เลือกได้)
  const fits = (b: Branch, x = form) => !x?.brand_id || !b.brands.length || b.brands.includes(x.brand_id), meta = { ...d.meta, branches: d.meta.branches.filter((b) => fits(b)) };
  const up = (p: Partial<PlanDraft>) => set({ ...f, ...p });
  const pickForm = (id: string) => { const x = d.forms.find((y) => y.id === id); up({ form_id: id, name: f.touched ? f.name : x?.name ?? "", branch_ids: f.branch_ids.filter((b) => { const y = d.meta.branches.find((z) => z.id === b); return !!y && fits(y, x); }) }); };
  const every = Number(f.every), daysOk = !(f.freq === "weekly" && !f.weekdays.length) && !(f.freq === "monthly" && !f.monthdays.length) && Number.isInteger(every) && every >= 1 && every <= 52 && !!f.start_date && (!f.end_date || f.end_date >= f.start_date), timeOk = /^\d{2}:\d{2}$/.test(f.start_time) && f.window_min >= 15 && f.window_min <= 10080;
  const done = [!!form, f.branch_ids.length > 0, daysOk, timeOk, f.name.trim().length > 1], preview = daysOk && timeOk ? nextOccurrences({ ...f, every, end_date: f.end_date || null }, today > f.start_date ? today : f.start_date, 6) : [];
  return (
    <Drawer open onClose={() => set(null)} width="lg" title={f.id ? L("แก้ไขตารางงาน", "Edit schedule", "编辑计划") : L("ตั้งตารางงานให้สาขา", "Schedule a store task", "为门店安排任务")} footer={<div className="flex items-center gap-2 w-full"><span className="text-[12.5px] text-muted mr-auto">{done.every(Boolean) ? "" : L("ยังตอบไม่ครบทุกข้อ", "Some steps are incomplete", "尚有未完成的步骤")}</span><Button variant="ghost" onClick={() => set(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} disabled={!done.every(Boolean)} onClick={() => { setBusy(true); void save().finally(() => setBusy(false)); }}>{L("บันทึกตาราง", "Save schedule", "保存计划")}</Button></div>}>
      <div className="p-5 space-y-7" data-guide="jobs-plan-form">
        <Q n={1} t={L("ให้สาขากรอกแบบฟอร์มไหน", "Which form?", "填写哪个表单？")} done={done[0]}>
          <div className="grid sm:grid-cols-2 gap-2">{d.forms.filter((x) => x.active || x.id === f.form_id).map((x) => <button key={x.id} type="button" aria-pressed={x.id === f.form_id} onClick={() => pickForm(x.id)} className={`text-left rounded-xl border px-3.5 py-2.5 ${x.id === f.form_id ? "border-brand bg-brand/5" : "border-line hover:bg-surface2"}`}><span className="block text-[13.5px] font-medium">{x.name}</span><span className="block text-[12px] text-muted">{x.brand_name ?? L("ทุกแบรนด์", "All brands", "全部品牌")}</span></button>)}</div>
          {d.forms.some((x) => x.active) ? null : <p className="text-[13px] text-muted">{L("ยังไม่มีแบบฟอร์ม ต้องสร้างก่อน", "No forms yet; create one first", "暂无表单，请先创建")}</p>}
          <p className="text-[12px] text-muted mt-2">{L("ถ้าต้องการให้นับสต๊อก ตั้งที่แท็บ “รอบนับสต๊อก” งานจะขึ้นรวมกันที่หน้าร้าน", "For stock counts use the “Stock counts” tab; both appear together in the store", "盘点请在「盘点轮次」设置，两者会一起显示在门店")}</p>
        </Q>
        <ScheduleSteps f={f} set={(p) => up(p)} meta={meta} done={done.slice(1, 4)} once />
        <Q n={5} t={L("ชื่องานและข้อความถึงสาขา", "Task name and note to branches", "任务名称与留言")} done={done[4]} last>
          <Input value={f.name} maxLength={120} onChange={(e) => up({ name: e.target.value, touched: true })} aria-label={L("ชื่องาน", "Task name", "任务名称")} />
          <textarea rows={2} value={f.note} maxLength={500} onChange={(e) => up({ note: e.target.value })} placeholder={L("ข้อความถึงสาขา (ไม่บังคับ)", "Note to branches (optional)", "给门店的留言（可选）")} aria-label={L("ข้อความถึงสาขา", "Note to branches", "给门店的留言")} className="input w-full !h-auto py-2 mt-2 text-[13.5px]" />
          <RoundPreview preview={preview} />
        </Q>
      </div>
    </Drawer>
  );
}
