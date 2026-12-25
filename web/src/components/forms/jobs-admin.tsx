"use client";
// ตารางงานสาขา (หลังบ้าน) — ตารางมอบงาน (สาขาหรือคน × วัน: แบบฟอร์ม + นับสต๊อก + งานทั่วไป) · ผลประเมิน · ตั้งเวลา · แบบฟอร์มของแบรนด์
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarClock, ChevronLeft, ChevronRight, ClipboardCheck, CopyPlus, Eye, FilePlus2, MoreHorizontal, Pencil, Plus, Power, Search, X } from "lucide-react";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { Avatar, Badge, Button, Drawer, Input, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { StockFilterBar, type FilterChip } from "@/components/admin/stock-filter-bar";
import { PageViews } from "@/components/admin/page-views";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { ExportShareBar } from "@/components/admin/export-share";
import { useToast } from "@/components/toast-host";
import { stampFilename } from "@/lib/export";
import { useL } from "@/lib/i18n/provider";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { bkkToday, dayNum, dayStr, describeSchedule, nextOccurrences } from "@/lib/count-schedule";
import type { CountRun } from "@/lib/server/count-runs";
import type { FormPlan, FormRun, FormTpl, RunPhase } from "@/lib/forms";
import { GlassTabs, dow } from "@/components/work/count-shared";
import { urlParam } from "@/components/work/count-link";
import { Q, RoundPreview, ScheduleSteps, branchText, presetOf, type SchedForm } from "@/components/work/count-plan-form";
import { blankDraft, formBody, toDraft, type BuilderTab, type Draft } from "./form-draft";
import { PHASE_TONE, NotReady, ShareButtons, api, dayText, errText, newField, phaseText, resultToast } from "./form-text";
import { TONE_VAR, ToneIcon, countJob, formJob, taskJob, toneText, type Job } from "./jobs-shared";
import { BrandLogo, DayDrawer, doneOf, type JBranch, type JBrand } from "./jobs-week";
import { JobsBoard, type AssignInit } from "./jobs-board";
import { CrewEditor } from "./jobs-assign";
import type { AssignResult, BoardMeta } from "@/lib/jobs";
import type { Person } from "./access-editor";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const MyCalendar = lazyView(() => import("@/components/work/my-calendar").then((m) => m.MyCalendar));
const WorkTaskDialog = lazyPanel(() => import("@/components/work/task-dialog").then((m) => m.WorkTaskDialog));
const CountPlansAdmin = lazyView(() => import("@/components/work/count-plans-admin").then((m) => m.CountPlansAdmin));
const CountRunDetail = lazyPanel(() => import("@/components/work/count-run-detail").then((m) => m.CountRunDetail));
const JobsAssign = lazyPanel(() => import("./jobs-assign").then((m) => m.JobsAssign));
const FormLookDrawer = lazyPanel(() => import("./branch-look").then((m) => m.FormLookDrawer));
const FormBuilder = lazyView(() => import("./form-builder").then((m) => m.FormBuilder));
const FormLinkDrawer = lazyPanel(() => import("./form-link").then((m) => m.FormLinkDrawer));
const FormsGallery = lazyView(() => import("./forms-gallery").then((m) => m.FormsGallery));
const JobsCopy = lazyPanel(() => import("./jobs-copy").then((m) => m.JobsCopy));
const FormRunView = lazyView(() => import("./form-run").then((m) => m.FormRunView));

type Branch = JBranch;
type Payload = { ready: boolean; today: string; share?: boolean; can: { publish: boolean; manage: boolean; plan: boolean; review: boolean; results: boolean; view: boolean; central: boolean }; runs: FormRun[]; forms: FormTpl[]; plans: FormPlan[]; meta: { branches: Branch[]; brands: JBrand[]; categories: { id: string; name: string }[]; people: Person[] } };
type Sub = "week" | "counts" | "results" | "plans" | "forms";
const SUBS: Sub[] = ["week", "counts", "results", "plans", "forms"], subOf = (v: string | null): Sub => (SUBS.includes(v as Sub) ? (v as Sub) : "week");
type PlanDraft = SchedForm & { id: string | null; version: number; form_id: string; name: string; touched: boolean; note: string };
type Fail = { label: string; form: string; n: number; total: number; branches: string[] };
const NO_BOARD: BoardMeta = { ready: false, tasks: [], people: [], categories: [], can: { form: false, count: false, task: false } };
const monday = (d: string) => dayStr(dayNum(d) - ((dow(d) + 6) % 7));

export function JobsAdmin({ openReport, person: fromPerson, link = 0 }: { /** ไปแท็บรายงานขายประจำวันของวันนั้น */ openReport?: (day: string) => void; /** เปิดมาดูตามคนนี้ */ person?: string | null; /** เปลี่ยนเมื่อเปิดจากลิงก์รอบนับ */ link?: number } = {}) {
  const L = useL(), toast = useToast(), sp = useSearchParams(), emp = useSession((s) => s.employee), me = emp?.id ?? "", canPlanCount = can(emp, "inventory.count_plan"), okCount = canPlanCount || can(emp, "inventory.count_approve");
  const [by, setBy] = useState<"branch" | "person">(fromPerson ? "person" : "branch"), [weeks, setWeeks] = useState<1 | 2>(1), [person, setPerson] = useState<string[]>(fromPerson ? [fromPerson] : []), [bare, setBare] = useState(false), [byMe, setByMe] = useState(false), [board, setBoard] = useState<BoardMeta>(NO_BOARD), [task, setTask] = useState<Job | null>(null), [who, setWho] = useState<string | null>(null);
  const [sub, setSub] = useState<Sub>(() => subOf(urlParam("sub"))), [seePlan, setSeePlan] = useState(""), [newCount, setNewCount] = useState(0);
  const [week, setWeek] = useState(() => monday(bkkToday())), [span, setSpan] = useState(30), [brand, setBrand] = useState<string[]>([]), [phase, setPhase] = useState<string[]>([]), [branch, setBranch] = useState<string[]>([]), [kind, setKind] = useState<string[]>([]), [q, setQ] = useState(""), [all, setAll] = useState(false);
  const [d, setD] = useState<Payload | null>(null), [counts, setCounts] = useState<CountRun[]>([]), [fails, setFails] = useState<Fail[]>([]), [err, setErr] = useState(""), [loading, setLoading] = useState(false);
  const [day, setDay] = useState<string | null>(null), [assign, setAssign] = useState<(AssignInit & { form?: string }) | null>(null), [after, setAfter] = useState<AssignInit | null>(null), [tab, setTab] = useState<BuilderTab>("questions"), [copy, setCopy] = useState(false), [count, setCount] = useState<Job | null>(null);
  const [job, setJob] = useState<Job | null>(null), [draft, setDraft] = useState<Draft | null>(null), [plan, setPlan] = useState<PlanDraft | null>(null);
  const [linkOf, setLinkOf] = useState<FormTpl | null>(null);
  const [more, setMore] = useState(false), moreRef = useRef<HTMLButtonElement>(null), closeMore = useCallback(() => setMore(false), []);
  // จำแท็บย่อยไว้ใน URL: โหลดหน้าใหม่แล้วอยู่ที่เดิม
  useEffect(() => { const u = new URL(window.location.href); if (sub === "week") u.searchParams.delete("sub"); else u.searchParams.set("sub", sub); if (sub !== "counts") for (const k of ["cv", "run", "day"]) u.searchParams.delete(k); if (u.toString() !== window.location.href) window.history.replaceState(window.history.state, "", u.toString()); }, [sub]);
  // ลิงก์/แจ้งเตือน/คู่มือเปลี่ยน ?sub= ขณะเปิดหน้านี้อยู่ (อ่านจาก URL ล่าสุดเสมอ กันสลับแท็บเร็วแล้วเด้งกลับ)
  useEffect(() => { if (urlParam("view") === "jobs") setSub(subOf(urlParam("sub"))); }, [sp]);
  const today = bkkToday(), results = sub === "results", from = results ? dayStr(dayNum(today) - span + 1) : week, to = results ? today : dayStr(dayNum(week) + weeks * 7 - 1);
  const fresh = useRef<Payload | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    const [a, c, x, m] = await Promise.allSettled([api<Payload>(`/api/forms?part=admin&from=${from}&to=${to}`), api<{ runs: CountRun[] }>(`/api/pos/count-runs?branch_id=all&from=${from}&to=${to}`), results ? api<{ items: Fail[] }>(`/api/forms?part=fails&from=${from}&to=${to}`) : Promise.resolve({ items: [] as Fail[] }), api<BoardMeta>(`/api/forms/assign?from=${from}&to=${to}`)]);
    setBoard(m.status === "fulfilled" ? m.value : NO_BOARD);
    if (a.status === "fulfilled") { setD(a.value); fresh.current = a.value; setErr(""); } else setErr(errText(a.reason));
    setCounts(c.status === "fulfilled" ? c.value.runs ?? [] : []); setFails(x.status === "fulfilled" ? x.value.items ?? [] : []); setLoading(false);
    return a.status === "fulfilled" ? a.value : null;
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
  // แท็บนับสต๊อก/งานประจำ: กรองตามแบรนด์ที่เลือกด้านบน
  const inBrand = useMemo(() => (brand.length ? new Set((d?.ready ? d.meta.branches : []).filter((b) => b.brands.some((x) => brand.includes(x))).map((b) => b.id)) : null), [d, brand]);
  if (err && !d) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><Button size="sm" className="mt-3" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <Skeleton className="h-72" />;
  if (!d.ready) return <NotReady />;
  const blank = () => blankDraft(d.can.central ? "" : d.meta.brands[0]?.id ?? "");
  if (draft) return <FormBuilder draft={draft} set={setDraft} brands={d.meta.brands} branches={d.meta.branches} people={d.meta.people ?? []} central={d.can.central} share={!!d.share} canPublish={d.can.publish} tab={tab} onClose={() => { setDraft(null); setAfter(null); void load(); }} onSaved={async (id, stay) => {
    const f = (await load())?.forms.find((x) => x.id === id);
    if (f && (stay || draft.id)) { setDraft(toDraft(f)); return; } // แก้ของเดิม หรือเพิ่งเปิดสาธารณะ: อยู่หน้านี้ต่อ
    setDraft(null); if (after && d.can.plan && f?.visibility !== "me") setAssign({ ...after, form: id }); else setSub("forms"); setAfter(null);
  }} />;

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

  const filters = (
    <span data-guide="jobs-filters" className="inline-flex flex-wrap items-center gap-0.5">
      <DropdownFilter quiet label={L("สาขา", "Branch", "门店")} options={bOpts} selected={branch} onChange={setBranch} width={320} />
      <DropdownFilter quiet label={L("คนทำ", "Person", "执行人")} options={wOpts} selected={person} onChange={setPerson} />
      <DropdownFilter quiet label={L("งาน", "Task", "任务")} options={kOpts} selected={kind} onChange={setKind} width={320} />
      <DropdownFilter quiet label={L("สถานะ", "Status", "状态")} options={pOpts} selected={phase} onChange={setPhase} />
      <label className="relative ml-1"><Search size={14} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} aria-label={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="h-9 w-40 rounded-full bg-surface2/80 pl-9 pr-3 text-[12.5px] outline-none placeholder:text-muted focus:ring-2 focus:ring-brand/20" /></label>
    </span>
  );
  const seg = <T extends string | number>(value: T, set: (v: T) => void, items: [T, string][], label: string) => <GlassTabs size="sm" label={label} value={String(value)} onChange={(k) => { const hit = items.find(([v]) => String(v) === k); if (hit) set(hit[0]); }} items={items.map(([v, t]) => ({ key: String(v), label: t }))} />;
  const tools = [
    ...(d.can.manage ? [{ "data-guide": "jobs-new-form", icon: <FilePlus2 size={17} />, label: L("สร้างแบบฟอร์ม", "New form", "新建表单"), about: L("แบบประเมิน เช็กลิสต์ หรือแบบสอบถาม", "Evaluation, checklist or survey", "评估、清单或问卷"), run: () => { setTab("questions"); setDraft(blank()); } }] : []),
    ...(d.can.plan ? [{ "data-guide": "jobs-new-plan", icon: <CalendarClock size={17} />, label: L("ตั้งงานประจำ", "Repeating task", "重复任务"), about: L("ขึ้นที่สาขาเองทุกวันหรือทุกสัปดาห์", "Appears daily or weekly by itself", "每天或每周自动出现"), run: () => setPlan(newPlan()) }] : []),
    ...(canPlanCount ? [{ "data-guide": "jobs-new-count", icon: <ClipboardCheck size={17} />, label: L("ตั้งตารางนับสต๊อก", "Stock count schedule", "盘点计划"), about: L("นับกล่องหรือ SN ตามรอบที่กำหนด", "Box or serial counts on a schedule", "按计划盘点箱数或 SN"), run: () => { setSub("plans"); setNewCount((n) => n + 1); } }] : []),
    ...(canAdd && d.share ? [{ "data-guide": "jobs-copy", icon: <CopyPlus size={17} />, label: L("คัดลอกช่วงวัน", "Copy dates", "复制日期"), about: L("ยกงานไปวางช่วงอื่น หรือเก็บเป็นเทมเพลต", "Paste tasks elsewhere or save a template", "粘贴到其他日期或存为模板"), run: () => setCopy(true) }] : []),
  ];
  const y = (x: string, o: Intl.DateTimeFormatOptions) => new Date(`${x}T12:00:00+07:00`).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), o);
  const range = week.slice(0, 7) === to.slice(0, 7) ? `${Number(week.slice(8))} – ${y(to, { day: "numeric", month: "long", year: "numeric" })}` : `${y(week, { day: "numeric", month: "short" })} – ${y(to, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="space-y-5" data-guide="jobs-admin">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <GlassTabs<Sub> size="sm" value={sub} onChange={(v) => { setSeePlan(""); setSub(v); }} label={L("งานสาขา", "Store tasks", "门店任务")} items={[
          { key: "week", label: L("ตาราง", "Board", "任务表"), "data-guide": "jobs-tab-week" }, ...(okCount ? [{ key: "counts" as const, label: L("นับสต๊อก", "Stock counts", "盘点"), "data-guide": "jobs-tab-counts" }] : []), { key: "results", label: L("ผลประเมิน", "Results", "评估结果"), "data-guide": "jobs-tab-results" },
          { key: "plans", label: L("งานประจำ", "Repeating", "重复任务"), "data-guide": "jobs-tab-plans" }, { key: "forms", label: L("แบบฟอร์ม", "Forms", "表单"), badge: d.forms.filter((f) => f.active).length || null, "data-guide": "jobs-tab-forms" }]} />
        <span className="ml-auto flex items-center gap-2">
          <PageViews<typeof st> param="saved" report="store-jobs" state={st} onApply={(v) => { setSub(v.sub ?? "week"); setBrand(v.brand ?? []); setPhase(v.phase ?? []); setBranch(v.branch ?? []); setKind(v.kind ?? []); setQ(v.q ?? ""); setSpan(v.span ?? 30); setBy(v.by ?? "branch"); setWeeks(v.weeks === 2 ? 2 : 1); setPerson(v.person ?? []); setBare(!!v.bare); setByMe(!!v.byMe); }} />
          {tools.length ? <><button ref={moreRef} type="button" data-guide="jobs-more" aria-haspopup="menu" aria-expanded={more} onClick={() => setMore((v) => !v)} className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface text-xs hover:border-ink/40"><MoreHorizontal size={16} />{L("เครื่องมือ", "Tools", "工具")}</button>
            <AnchoredPopover open={more} anchor={moreRef} onClose={closeMore} width={320} label={L("เครื่องมือ", "Tools", "工具")}><div className="p-2">{tools.map((x) => <button key={x["data-guide"]} type="button" data-guide={x["data-guide"]} onClick={() => { setMore(false); x.run(); }} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface2"><span className="w-9 h-9 grid place-items-center rounded-full bg-surface2 text-ink shrink-0">{x.icon}</span><span className="min-w-0"><span className="block text-[13.5px] font-medium">{x.label}</span><span className="block text-[12px] text-muted">{x.about}</span></span></button>)}</div></AnchoredPopover></> : null}
          {canAdd ? <Button data-guide="jobs-assign" size="sm" variant="primary" className="!rounded-full !h-9 !px-4" onClick={() => setAssign({ cells: [], people: person.length ? person : undefined })}><Plus size={15} />{L("เพิ่มงาน", "Add tasks", "添加任务")}</Button> : null}
        </span>
      </div>
      {used.length > 1 && sub !== "forms" ? <div data-guide="jobs-brands" role="group" aria-label={L("กรองตามแบรนด์", "Filter by brand", "按品牌筛选")} className="flex gap-1 overflow-x-auto no-scrollbar py-0.5">{[null, ...used].map((b) => { const on = b ? brand.includes(b.id) : !brand.length; return <button key={b?.id ?? "all"} type="button" aria-pressed={on} onClick={() => { setBranch([]); setBrand(b ? (on ? brand.filter((x) => x !== b.id) : [...brand, b.id]) : []); }} className={`shrink-0 inline-flex items-center gap-2.5 h-11 rounded-full text-[13px] transition-colors ${b ? "pl-1.5 pr-4" : "px-4"} ${on ? "bg-surface text-ink font-medium shadow-[0_1px_2px_rgb(var(--c-ink)/.06),0_4px_14px_-6px_rgb(var(--c-ink)/.18)]" : `text-muted hover:text-ink hover:bg-surface/60 ${b && brand.length ? "opacity-60" : ""}`}`}>{b ? <><BrandLogo b={b} size={32} />{b.name}</> : L("ทุกแบรนด์", "All brands", "全部品牌")}</button>; })}</div> : null}
      {results ? <div className="space-y-2">{filters}<StockFilterBar chips={chips} count={L(`${jobs.length} จาก ${pool.length} งาน`, `${jobs.length} of ${pool.length} tasks`, `${jobs.length}/${pool.length} 项`)} onClear={clearAll} /></div> : null}
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}

      {sub === "week" ? <section className="rounded-[26px] bg-surface ring-1 ring-ink/[.05] shadow-[0_1px_2px_rgb(var(--c-ink)/.04),0_18px_44px_-28px_rgb(var(--c-ink)/.28)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 sm:px-6 pt-5 pb-3">
          <h2 className="text-[21px] font-semibold tracking-tight tnum whitespace-nowrap">{range}</h2>
          <span className="inline-flex items-center">
            <button type="button" aria-label={L("สัปดาห์ก่อน", "Previous week", "上一周")} onClick={() => setWeek(dayStr(dayNum(week) - 7))} className="w-9 h-9 grid place-items-center rounded-full text-muted hover:bg-surface2 hover:text-ink"><ChevronLeft size={18} /></button>
            <button type="button" disabled={week === monday(today)} onClick={() => setWeek(monday(today))} className="h-9 px-3 rounded-full text-[13px] hover:bg-surface2 disabled:text-muted disabled:hover:bg-transparent">{L("สัปดาห์นี้", "This week", "本周")}</button>
            <button type="button" aria-label={L("สัปดาห์ถัดไป", "Next week", "下一周")} disabled={dayNum(week) > dayNum(today) + 48} onClick={() => setWeek(dayStr(dayNum(week) + 7))} className="w-9 h-9 grid place-items-center rounded-full text-muted hover:bg-surface2 hover:text-ink disabled:opacity-40"><ChevronRight size={18} /></button>
          </span>
          <span className="ml-auto flex flex-wrap items-center gap-2"><span data-guide="jobs-by">{seg(by, setBy, [["branch", L("ตามสาขา", "By branch", "按门店")], ["person", L("ตามคน", "By person", "按人员")]], L("มุมมองแถว", "Rows", "行"))}</span>{seg(weeks, setWeeks, [[1, L("1 สัปดาห์", "1 week", "1 周")], [2, L("2 สัปดาห์", "2 weeks", "2 周")]], L("ช่วงที่แสดง", "Range", "显示范围"))}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-6 pb-4">
          <div data-guide="jobs-quick" className="-ml-3 flex flex-wrap items-center text-[13px]">
            {quick.filter((x) => x.n || x.on).map((x) => <button key={x.key} type="button" aria-pressed={x.on} onClick={x.set} className={`inline-flex items-center gap-2 h-9 rounded-full px-3 transition-colors ${x.on ? "bg-surface2 text-ink font-medium" : "text-muted hover:text-ink hover:bg-surface2/70"}`}><i aria-hidden className="w-2 h-2 rounded-full" style={{ background: `rgb(var(${x.dot}))` }} />{x.label}<b className="tnum text-ink font-semibold">{x.n}</b>{x.on ? <X size={13} aria-hidden /> : null}</button>)}
            {total.all ? <span className="px-3 text-muted tnum">{L(`เสร็จ ${total.done} จาก ${total.all}`, `${total.done} of ${total.all} done`, `已完成 ${total.done}/${total.all}`)}</span> : null}
          </div>
          <span className="ml-auto">{filters}</span>
        </div>
        {chips.length ? <div className="px-5 pb-3">
        <StockFilterBar chips={chips} count={L(`${jobs.length} จาก ${pool.length} งาน`, `${jobs.length} of ${pool.length} tasks`, `${jobs.length}/${pool.length} 项`)} onClear={clearAll} /></div> : null}
        <JobsBoard by={by} start={week} weeks={weeks} jobs={jobs} branches={branches} brands={d.meta.brands} staff={board.people} person={person} all={all} busy={loading} canAdd={canAdd} me={me} open={openJob} openDay={setDay} openPerson={setWho} assign={setAssign} foot={<>
          <label className="inline-flex items-center gap-1.5 text-ink"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{by === "branch" ? L("แสดงสาขาที่ยังไม่มีงาน", "Show branches without tasks", "显示无任务门店") : L("แสดงคนที่ยังไม่มีงาน", "Show people without tasks", "显示无任务人员")}</label>
          <ExportShareBar share={false} size="sm" filename={stampFilename("store-tasks")} title={L("ตารางงานสาขา", "Store tasks", "门店任务")} columns={cols.map((c) => ({ key: c.key, label: c.label, map: (j: Job) => c.text(j) }))} rows={jobs} /></>} />
      </section> : null}

      {results ? <>
        <div className="flex flex-wrap items-center gap-3 text-[13px]"><div className="inline-flex rounded-xl border border-line p-0.5">{[7, 30, 90].map((n) => <button key={n} type="button" aria-pressed={span === n} onClick={() => setSpan(n)} className={`h-8 px-3 rounded-lg text-[12.5px] ${span === n ? "bg-brand text-brandInk" : "text-muted"}`}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</button>)}</div>
          <span className="text-muted">{L(`รอตรวจ ${attention.filter((j) => j.phase === "submitted").length} · เลยกำหนด ${attention.filter((j) => j.phase === "overdue").length} · ไม่ผ่าน ${jobs.filter((j) => j.passed === false).length}`, `${attention.filter((j) => j.phase === "submitted").length} to review · ${attention.filter((j) => j.phase === "overdue").length} overdue · ${jobs.filter((j) => j.passed === false).length} failed`, `待审核 ${attention.filter((j) => j.phase === "submitted").length} · 逾期 ${attention.filter((j) => j.phase === "overdue").length} · 不合格 ${jobs.filter((j) => j.passed === false).length}`)}</span></div>
        {fails.length ? <section data-guide="jobs-fails" className="rounded-2xl border border-line bg-surface p-4"><h3 className="text-[14px] font-semibold">{L("ข้อที่ไม่ผ่านบ่อย", "Most often failed", "最常不合格的项目")}</h3><p className="text-[12px] text-muted mb-3">{L("ทุกสาขาที่คุณดูแล ไม่ตามตัวกรองแบรนด์", "All branches you manage; the brand filter doesn't apply", "您管理的全部门店，不受品牌筛选影响")}</p><ul className="space-y-2.5">{fails.map((x, i) => <li key={i} className="text-[13px]"><div className="flex gap-3"><span className="flex-1 min-w-0 truncate" title={x.branches.join(", ")}>{x.label} <span className="text-muted">· {x.form}</span></span><span className="tnum text-muted shrink-0">{L(`${x.n} จาก ${x.total} ครั้ง · ${x.branches.length} สาขา`, `${x.n} of ${x.total} · ${x.branches.length} branches`, `${x.n}/${x.total} 次 · ${x.branches.length} 家`)}</span></div><div className="h-1.5 mt-1 rounded-full bg-surface2"><div className="h-full rounded-full bg-danger" style={{ width: `${(x.n / x.total) * 100}%` }} /></div></li>)}</ul></section> : null}
        <StoreGrid<Job> id="store-jobs" cols={cols} rows={[...jobs.filter((j) => j.kind === "form" && j.phase !== "upcoming")].sort((a, b) => Number(b.phase === "submitted") - Number(a.phase === "submitted") || b.starts_at.localeCompare(a.starts_at))} rowKey={(j) => j.key} onRowClick={openJob} exportName="store-results" exportTitle={L("ผลประเมินสาขา", "Store results", "门店评估结果")} empty={L("ช่วงนี้ยังไม่มีผลประเมิน", "No results in this period", "此期间暂无结果")} />
      </> : null}

      {sub === "counts" ? (okCount ? <CountPlansAdmin key={`c${link}${seePlan}`} part="rounds" only={inBrand} plan={seePlan} onChanged={() => void load()} /> : <p className="rounded-2xl border border-line bg-surface p-6 text-center text-[13.5px] text-muted">{L("ต้องมีสิทธิ์ตั้งตารางนับหรืออนุมัติผลนับ จึงจะดูผลนับทุกสาขาได้", "You need permission to schedule or approve counts to see results here", "需要盘点计划或审批权限才能查看")}</p>) : null}

      {sub === "plans" ? <div className="space-y-7"><section><h2 className="text-[15px] font-semibold mb-2.5">{L("แบบฟอร์ม", "Forms", "表单")}</h2><ul data-guide="jobs-plans" className="rounded-2xl border border-line bg-surface divide-y divide-line">{d.plans.filter((p) => !brand.length || p.branch_ids.some((b) => branches.some((x) => x.id === b))).map((p) => <li key={p.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${p.active ? "" : "opacity-60"}`}><div className="min-w-[220px] flex-1"><p className="text-[14px] font-medium">{p.name}{p.active ? null : <span className="text-muted font-normal"> · {L("ปิดอยู่", "Off", "已停用")}</span>}</p><p className="text-[12.5px] text-muted">{p.form_name} · {describeSchedule(p, L)} · {branchText(p.branch_ids, d.meta, L)}</p></div>
        {p.active ? <ShareButtons href="/pos/work?view=jobs" label={`${p.name} · ${p.form_name}`} /> : null}
        {p.editable ? <span className="flex gap-1.5"><Button size="sm" onClick={() => setPlan(editPlan(p))}><Pencil size={13} />{L("แก้ไข", "Edit", "编辑")}</Button><Button size="sm" onClick={() => void act({ action: "plan_active", id: p.id, active: !p.active }, p.active ? L("ปิดตารางแล้ว", "Schedule off", "计划已停用") : L("เปิดตารางแล้ว", "Schedule on", "计划已启用"))}><Power size={13} />{p.active ? L("ปิด", "Turn off", "停用") : L("เปิด", "Turn on", "启用")}</Button></span> : null}</li>)}{d.plans.length ? null : <li className="px-4 py-8 text-center text-[13px] text-muted">{L("ยังไม่ได้ตั้งตารางงาน", "No schedules yet", "尚未设置计划")}</li>}</ul></section>{okCount ? <CountPlansAdmin part="plans" only={inBrand} create={newCount} onCreate={() => setNewCount(0)} onSeePlan={(id) => { setSeePlan(id); setSub("counts"); }} onChanged={() => void load()} /> : null}</div> : null}

      {sub === "forms" ? <FormsGallery forms={d.forms.filter((f) => !brand.length || !f.brand_id || brand.includes(f.brand_id))} brands={d.meta.brands} people={d.meta.people ?? []} can={d.can} open={(f, t) => { setTab(t); setDraft(toDraft(f)); }} start={(t) => { setTab("questions"); setDraft({ ...blank(), name: t.name, fields: t.fields, layout: t.layout ?? "standard", style: t.style ?? "form" }); }} blank={() => { setTab("questions"); setDraft({ ...blank(), fields: [{ ...newField("text"), format: "short" }] }); }}
        link={setLinkOf} send={(f) => setAssign({ cells: [], form: f.id })} plan={(f) => setPlan(newPlan(f.id))} copy={(f) => { setTab("questions"); setDraft({ ...toDraft(f, true), brand_id: f.brand_id ?? blank().brand_id }); }} toggle={(f) => void act({ action: "form_active", id: f.id, active: !f.active }, f.active ? L("ปิดแบบฟอร์มแล้ว", "Form off", "表单已停用") : L("เปิดแบบฟอร์มแล้ว", "Form on", "表单已启用"))} /> : null}

      {linkOf ? <FormLinkDrawer form={linkOf} branches={d.meta.branches.filter((b) => b.active && (!linkOf.brand_id || !b.brands.length || b.brands.includes(linkOf.brand_id)))} onClose={() => setLinkOf(null)} /> : null}
      {day && !job && !count && !assign && !plan ? <DayDrawer day={day} set={(x) => { setDay(x); if (x && (x < from || x > to)) setWeek(monday(x)); }} jobs={jobs} brands={d.meta.brands} branches={d.meta.branches} can={{ manage: d.can.manage, plan: d.can.plan, report: !!openReport }} open={openJob} assign={() => setAssign({ cells: [], days: [day] })} newForm={() => { setAfter({ cells: [], days: [day] }); setDay(null); setTab("questions"); setDraft(blank()); }} plan={() => setPlan({ ...newPlan(), start_date: day })} report={() => openReport?.(day)} /> : null}
      {assign ? <JobsAssign init={assign.cells.length ? assign : { ...assign, cells: [] }} preset={assign.form} forms={d.forms} branches={d.meta.branches} brands={d.meta.brands} meta={board} close={() => setAssign(null)}
        newForm={d.can.manage ? (cells) => { setAfter({ ...assign, cells }); setAssign(null); setTab("questions"); setDraft(blank()); } : undefined}
        useStarter={d.can.manage ? async (s, ids) => {
          // ส่วนกลาง = ใช้ได้ทุกแบรนด์ · ผู้ดูแลแบรนด์ = แบรนด์ที่สาขาที่เลือกขาย
          const mine = d.meta.brands.filter((b) => ids.some((id) => d.meta.branches.find((x) => x.id === id)?.brands.includes(b.id)))[0] ?? d.meta.brands[0], r = await act({ action: "form_save", form: formBody({ ...blank(), name: s.name, layout: s.layout ?? "standard", style: s.style ?? "form", brand_id: d.can.central ? "" : mine?.id ?? "" }, s.fields) }, L(`สร้างแบบฟอร์ม “${s.name}” แล้ว`, `Form “${s.name}” created`, `已创建表单「${s.name}」`));
          return r?.id ? fresh.current?.forms.find((f) => f.id === r.id) ?? null : null;
        } : undefined} send={async (cells, tasks) => {
        try {
          toast.push(resultToast(await api<AssignResult>("/api/forms/assign", { action: "assign", cells, tasks }), L));
          window.dispatchEvent(new Event("shd:work-changed")); setSub("week"); const first = cells.map((x) => x.day).sort()[0]; if (first < from || first > to) setWeek(monday(first)); else await load(); return true;
        } catch (e) { toast.push({ tone: "danger", title: L("มอบงานไม่สำเร็จ", "Couldn't assign", "分派失败"), body: errText(e) }); return false; }
      }} /> : null}
      <CountRunDetail run={count?.count ?? null} mode={okCount ? "admin" : "store"} onClose={() => setCount(null)} extra={count && board.ready ? <CrewEditor key={count.id + count.people.map((p) => p.id).join()} people={count.people} branch={count.branch_id} staff={board.people} can={board.can.count && count.phase !== "reviewed" && count.phase !== "cancelled"} save={saveCrew(count)} /> : null} />
      <WorkTaskDialog open={!!task} id={task?.id} branches={d.meta.branches} onClose={() => setTask(null)} onSaved={() => void load()} />
      <Drawer open={!!who} onClose={() => setWho(null)} width="xl" title={L("ปฏิทินรายคน", "Personal calendar", "个人日历")}>{who ? <div className="p-4"><MyCalendar key={who} admin person={who} openTask={(id) => { const j = jobs.find((x) => x.id === id); setTask(j ?? ({ id } as Job)); }} assignTo={canAdd ? (id) => { setWho(null); setBy("person"); setPerson(id ? [id] : []); setSub("week"); } : undefined} /></div> : null}</Drawer>
      <Drawer open={!!job} onClose={() => setJob(null)} width="lg" title={job?.branch_name ?? ""} subtitle={job ? dayText(job.date, L) : ""}>{job ? <div className="p-5 space-y-4">{board.ready ? <CrewEditor key={job.id + job.people.map((p) => p.id).join()} people={job.people} branch={job.branch_id} staff={board.people} can={board.can.form && job.phase !== "submitted" && job.phase !== "reviewed" && job.phase !== "cancelled"} save={saveCrew(job)} /> : null}{d.can.plan ? <RunTools key={job.id} job={job} act={act} close={() => setJob(null)} /> : null}<FormRunView id={job.id} sticky={false} onChanged={() => void load()} /></div> : null}</Drawer>
      {copy ? <JobsCopy week={week} branches={d.meta.branches} can={board.can} close={() => setCopy(false)} done={(start) => { setCopy(false); setSub("week"); if (start < from || start > to) setWeek(monday(start)); else void load(); }} /> : null}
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
  const L = useL(), [busy, setBusy] = useState(false), form = d.forms.find((x) => x.id === f.form_id), [see, setSee] = useState(false);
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
          <div className="grid sm:grid-cols-2 gap-2">{d.forms.filter((x) => (x.active && x.visibility !== "me") || x.id === f.form_id).map((x) => <button key={x.id} type="button" aria-pressed={x.id === f.form_id} onClick={() => pickForm(x.id)} className={`text-left rounded-xl border px-3.5 py-2.5 ${x.id === f.form_id ? "border-brand bg-brand/5" : "border-line hover:bg-surface2"}`}><span className="block text-[13.5px] font-medium">{x.name}</span><span className="block text-[12px] text-muted">{x.brand_name ?? L("ทุกแบรนด์", "All brands", "全部品牌")}</span></button>)}</div>
          {d.forms.some((x) => x.active) ? null : <p className="text-[13px] text-muted">{L("ยังไม่มีแบบฟอร์ม ต้องสร้างก่อน", "No forms yet; create one first", "暂无表单，请先创建")}</p>}
          {form ? <Button size="sm" className="mt-2.5" data-guide="jobs-plan-look" onClick={() => setSee(true)}><Eye size={14} />{L("ดูแบบของแต่ละสาขาก่อนส่ง", "See each branch's version first", "发送前查看各门店版本")}</Button> : null}
          <p className="text-[12px] text-muted mt-2">{L("ถ้าต้องการให้นับสต๊อก ใช้ปุ่ม “ตั้งตารางนับ” ในแท็บงานประจำ", "For stock counts, use New schedule in the Repeating tab", "盘点请用「重复任务」中的「新建计划」")}</p>
        </Q>
        <ScheduleSteps f={f} set={(p) => up(p)} meta={meta} done={done.slice(1, 4)} once />
        <Q n={5} t={L("ชื่องานและข้อความถึงสาขา", "Task name and note to branches", "任务名称与留言")} done={done[4]} last>
          <Input value={f.name} maxLength={120} onChange={(e) => up({ name: e.target.value, touched: true })} aria-label={L("ชื่องาน", "Task name", "任务名称")} />
          <textarea rows={2} value={f.note} maxLength={500} onChange={(e) => up({ note: e.target.value })} placeholder={L("ข้อความถึงสาขา (ไม่บังคับ)", "Note to branches (optional)", "给门店的留言（可选）")} aria-label={L("ข้อความถึงสาขา", "Note to branches", "给门店的留言")} className="input w-full !h-auto py-2 mt-2 text-[13.5px]" />
          <RoundPreview preview={preview} />
        </Q>
        {see && form ? <FormLookDrawer form={form} brand={form.brand_name ?? ""} branches={f.branch_ids.length ? d.meta.branches.filter((b) => f.branch_ids.includes(b.id)) : d.meta.branches} first={f.branch_ids[0]} onClose={() => setSee(false)} /> : null}
      </div>
    </Drawer>
  );
}
