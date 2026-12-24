"use client";
// ปฏิทินงานของฉัน — งานที่คนอื่นมอบให้ (แบบฟอร์ม · นับสต๊อก · งานทั่วไป) · หัวหน้าเลือกดูปฏิทินของลูกทีมได้ (0184)
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, ChevronLeft, ChevronRight, MapPin, UserRound } from "lucide-react";
import { Avatar, Button, Drawer, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { StockFilterBar, type FilterChip } from "@/components/admin/stock-filter-bar";
import { api, dayText, errText, phaseText } from "@/components/forms/form-text";
import { PhaseBar, doneOf } from "@/components/forms/jobs-week";
import { Crew, JobBlock, PhaseMark, TONES, TONE_VAR, ToneIcon, countHref, countJob, formJob, isDone, statusText, taskJob, timeText, toneOf, toneText, type Job } from "@/components/forms/jobs-shared";
import { useL } from "@/lib/i18n/provider";
import { WD_EN, WD_TH, WD_ZH, bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { RunPhase } from "@/lib/forms";
import type { CalendarData } from "@/lib/jobs";
import { GlassTabs, dow } from "./count-shared";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const CountRunDetail = lazyPanel(() => import("./count-run-detail").then((m) => m.CountRunDetail));
const FormRunView = lazyView(() => import("@/components/forms/form-run").then((m) => m.FormRunView));

const monday = (d: string) => dayStr(dayNum(d) - ((dow(d) + 6) % 7)), PHASES: RunPhase[] = ["overdue", "open", "returned", "upcoming", "submitted", "reviewed"];

export function MyCalendar({ admin, openTask, assignTo, person: only }: { /** เปิดดูคนนี้ (ในแผงขวาของตารางงานสาขา) */ person?: string; admin: boolean; openTask: (id: string) => void; /** หัวหน้า: ไปตารางงานสาขาของคนนี้ */ assignTo?: (person: string | null) => void }) {
  const L = useL(), router = useRouter(), sp = useSearchParams(), today = bkkToday();
  const [mode, setMode] = useState<"month" | "week">("month"), [day, setDay] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(sp.get("day") ?? "") ? sp.get("day")! : today)), [person, setPerson] = useState(() => only ?? sp.get("person") ?? "");
  const [tone, setTone] = useState<string[]>([]), [branch, setBranch] = useState<string[]>([]), [phase, setPhase] = useState<string[]>([]), [giver, setGiver] = useState<string[]>([]), [own, setOwn] = useState(false);
  const [d, setD] = useState<CalendarData | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [job, setJob] = useState<Job | null>(null);
  const month = day.slice(0, 7), from = monday(mode === "month" ? `${month}-01` : day), to = mode === "week" ? dayStr(dayNum(from) + 6) : dayStr(dayNum(monday(dayStr(dayNum(`${month}-01`) + new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate() - 1))) + 6), days = useMemo(() => Array.from({ length: dayNum(to) - dayNum(from) + 1 }, (_, i) => dayStr(dayNum(from) + i)), [from, to]);
  const load = useCallback(async (quiet = false) => { if (!quiet) setBusy(true); try { setD(await api<CalendarData>(`/api/work/calendar?from=${from}&to=${to}${person ? `&person=${person}` : ""}`)); setErr(""); } catch (e) { if (!quiet) { setErr(errText(e)); setD((x) => (x && x.person?.id === (person || x.me) ? x : x ? { ...x, forms: [], counts: [], tasks: [] } : x)); } } finally { setBusy(false); } }, [from, to, person]);
  useEffect(() => { let on = true; void load(); const quiet = () => { if (on && !document.hidden) void load(true); }, t = setInterval(quiet, 60_000); window.addEventListener("shd:work-changed", quiet); return () => { on = false; clearInterval(t); window.removeEventListener("shd:work-changed", quiet); }; }, [load]);

  useEffect(() => { const x = sp.get("day"); if (!only && x && /^\d{4}-\d{2}-\d{2}$/.test(x)) { setDay(x); setPerson(sp.get("person") ?? ""); } }, [sp, only]);

  const me = !person || person === d?.me, every = useMemo(() => (d ? [...d.forms.map(formJob), ...d.counts.map((r) => countJob(r, L)), ...d.tasks.map((t) => taskJob(t, L))].filter((j) => j.phase !== "cancelled").sort((a, b) => a.date.localeCompare(b.date) || a.starts_at.localeCompare(b.starts_at)) : []), [d, L]);
  const who = person || d?.me || "", giverOf = useCallback((j: Job) => { if (j.task && j.task.source !== "manual") return "system"; return j.people.find((p) => p.id === who)?.by ?? ""; }, [who]);
  const nOwn = every.filter((j) => j.task?.own).length, base = every.filter((j) => own || !j.task?.own);
  const pass = (j: Job, skip = "") => (skip === "tone" || !tone.length || tone.includes(toneOf(j))) && (skip === "branch" || !branch.length || branch.includes(j.branch_id)) && (skip === "phase" || !phase.length || phase.includes(j.phase)) && (skip === "giver" || !giver.length || giver.includes(giverOf(j)));
  const jobs = base.filter((j) => pass(j)), count = (k: string, f: (j: Job) => boolean) => base.filter((j) => pass(j, k) && f(j)).length;
  const bOpts = [...new Map(base.map((j) => [j.branch_id, j.branch_name]))].map(([value, label]) => ({ value, label, count: count("branch", (j) => j.branch_id === value) })).sort((a, b) => a.label.localeCompare(b.label));
  const gOpts = [...new Map(base.map((j) => { const g = giverOf(j), p = j.people.find((x) => x.id === who); return [g, g === "system" ? L("ระบบสร้างให้", "Created by the system", "系统创建") : g === d?.me ? L("ฉัน", "Me", "我") : p?.by_name ?? "—"]; }))].map(([value, label]) => ({ value, label, count: count("giver", (j) => giverOf(j) === value) }));
  const tOpts = TONES.map((t) => ({ value: t as string, label: toneText(t, L), count: count("tone", (j) => toneOf(j) === t), avatar: <span style={{ color: `rgb(var(${TONE_VAR[t]}))` }}><ToneIcon t={t} size={14} /></span> })), pOpts = PHASES.map((p) => ({ value: p as string, label: phaseText(p, L), count: count("phase", (j) => j.phase === p) }));
  const chip = (key: string, label: string, sel: string[], opts: { value: string; label: string }[], set: (v: string[]) => void): FilterChip[] => (sel.length ? [{ key, label, value: sel.map((v) => opts.find((o) => o.value === v)?.label ?? v).join(", "), clear: () => set([]) }] : []);
  const chips = [...chip("tone", L("ชนิดงาน", "Type", "类型"), tone, tOpts, setTone), ...chip("phase", L("สถานะ", "Status", "状态"), phase, pOpts, setPhase), ...chip("branch", L("สาขา", "Branch", "门店"), branch, bOpts, setBranch), ...chip("giver", L("มอบโดย", "Assigned by", "分派人"), giver, gOpts, setGiver)], clear = () => { setTone([]); setPhase([]); setBranch([]); setGiver([]); };
  const open = (j: Job) => { if (j.task) { openTask(j.id); return; } if (j.count && me && !admin && j.phase !== "reviewed" && j.phase !== "submitted") { router.push(countHref(j.count)); return; } setJob(j); };
  const step = (n: number) => { if (mode === "week") return setDay(dayStr(dayNum(day) + n * 7)); const [y, m] = month.split("-").map(Number), x = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); setDay(x.slice(0, 7) === today.slice(0, 7) ? today : x); };
  const title = mode === "month" ? new Date(`${month}-01T12:00:00+07:00`).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { month: "long", year: "numeric" }) : `${dayText(from, L)} – ${dayText(to, L)}`;
  const sum = doneOf(jobs), late = jobs.filter((j) => j.phase === "overdue").length, name = d?.person?.name ?? "", dayJobs = jobs.filter((j) => j.date === day), cap = mode === "month" ? 3 : 99;
  const team = (d?.team ?? []).map((p) => ({ value: p.id, label: p.id === d?.me ? L(`${p.name} (ฉัน)`, `${p.name} (me)`, `${p.name}（我）`) : p.name, avatar: <Avatar name={p.name} src={p.photo} size={20} /> }));
  if (!d && err) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><div className="mt-3 flex gap-2"><Button size="sm" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button>{person ? <Button size="sm" variant="ghost" onClick={() => setPerson("")}>{L("กลับไปงานของฉัน", "Back to my tasks", "返回我的任务")}</Button> : null}</div></div>;
  if (!d) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" aria-label={L("ก่อนหน้า", "Previous", "上一页")} onClick={() => step(-1)}><ChevronLeft size={15} /></Button><b className="min-w-[150px] text-center text-[15px]">{title}</b><Button size="icon" aria-label={L("ถัดไป", "Next", "下一页")} onClick={() => step(1)}><ChevronRight size={15} /></Button>
        <Button size="sm" variant="ghost" onClick={() => setDay(today)}>{L("วันนี้", "Today", "今天")}</Button>
        <GlassTabs size="sm" value={mode} onChange={setMode} items={[{ key: "month", label: L("เดือน", "Month", "月") }, { key: "week", label: L("สัปดาห์", "Week", "周") }]} />
        {team.length ? <span data-guide="cal-person"><DropdownFilter single icon={<UserRound size={13} />} label={L("ดูปฏิทินของ", "Calendar of", "查看日历")} allLabel={L("ฉัน", "Me", "我")} options={team} selected={person ? [person] : []} onChange={(v) => { clear(); setPerson(v[0] === d.me ? "" : v[0] ?? ""); }} width={280} /></span> : null}
        <span data-guide="cal-filters" className="contents"><DropdownFilter label={L("ชนิดงาน", "Type", "类型")} options={tOpts} selected={tone} onChange={setTone} /><DropdownFilter label={L("สถานะ", "Status", "状态")} options={pOpts} selected={phase} onChange={setPhase} />{bOpts.length > 1 ? <DropdownFilter label={L("สาขา", "Branch", "门店")} options={bOpts} selected={branch} onChange={setBranch} /> : null}{gOpts.length > 1 ? <DropdownFilter label={L("มอบโดย", "Assigned by", "分派人")} options={gOpts} selected={giver} onChange={setGiver} /> : null}</span>
        {assignTo ? <Button data-guide="cal-assign" size="sm" variant="primary" className="ml-auto" onClick={() => assignTo(me ? null : person)}><CalendarPlus size={14} />{me ? L("มอบงานให้คนอื่น", "Assign to others", "分派给他人") : L(`มอบงานให้ ${name}`, `Assign to ${name}`, `分派给 ${name}`)}</Button> : null}
      </div>
      <StockFilterBar chips={chips} count={L(`${jobs.length} จาก ${base.length} งาน`, `${jobs.length} of ${base.length} tasks`, `${jobs.length}/${base.length} 项`)} onClear={clear} />
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
      <div className={`grid gap-4 items-start ${only ? "" : "xl:grid-cols-[minmax(0,1fr)_350px]"}`}>
        <section data-guide="ops-work-calendar" className={`rounded-2xl border border-line bg-surface overflow-hidden transition-opacity ${busy ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 border-b border-line">
            <Avatar name={name} src={d.person?.photo} size={32} /><div className="min-w-0"><h2 className="text-[14px] font-semibold truncate">{me ? L("งานที่มอบให้ฉัน", "Tasks assigned to me", "分派给我的任务") : L(`งานของ ${name}`, `${name}'s tasks`, `${name} 的任务`)}</h2><p className="text-[12px] text-muted tnum">{sum.all ? L(`เสร็จ ${sum.done} จาก ${sum.all} งาน`, `${sum.done} of ${sum.all} done`, `已完成 ${sum.done}/${sum.all}`) : L("ช่วงนี้ยังไม่มีงาน", "Nothing in this period", "此期间暂无任务")}{late ? <span className="text-danger font-medium">{L(` · เลยกำหนด ${late}`, ` · ${late} overdue`, ` · 逾期 ${late}`)}</span> : null}</p></div>
            {sum.all ? <PhaseBar jobs={jobs} className="h-2 w-32" /> : null}
            {nOwn ? <label className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-muted"><input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{me ? L(`รวมงานที่ฉันสร้างเอง (${nOwn})`, `Include tasks I made (${nOwn})`, `包含自建任务 (${nOwn})`) : L(`รวมงานที่เจ้าตัวสร้างเอง (${nOwn})`, `Include their own (${nOwn})`, `包含其自建任务 (${nOwn})`)}</label> : null}
          </div>
          <div className="grid grid-cols-7">
            {days.slice(0, 7).map((x) => <p key={x} className={`px-2 py-1.5 text-[12px] border-b border-line ${dow(x) === 0 || dow(x) === 6 ? "text-danger/80" : "text-muted"}`}>{L(WD_TH[dow(x)], WD_EN[dow(x)], WD_ZH[dow(x)])}</p>)}
            {days.map((x, i) => { const js = jobs.filter((j) => j.date === x), out = mode === "month" && x.slice(0, 7) !== month, on = x === day; return (
              <div key={x} onClick={() => setDay(x)} className={`relative min-w-0 p-1 cursor-pointer border-line ${i % 7 ? "border-l" : ""} ${i < days.length - 7 ? "border-b" : ""} ${mode === "month" ? "min-h-[64px] sm:min-h-[104px]" : "min-h-[180px] sm:min-h-[420px]"} ${on ? "bg-brand/[.07] shadow-[inset_0_0_0_2px_rgb(var(--c-brand))]" : out ? "bg-surface2/40" : x === today ? "bg-brand/[.04]" : "hover:bg-surface2/40"}`}>
                <button type="button" aria-pressed={on} aria-label={L(`${dayText(x, L)} มี ${js.length} งาน`, `${dayText(x, L)}, ${js.length} tasks`, `${dayText(x, L)}，${js.length} 项`)} onClick={() => setDay(x)} className="w-full flex items-center px-1 pb-1"><span className={`text-[13px] tnum grid place-items-center min-w-[24px] h-6 rounded-full ${x === today ? "bg-brand text-brandInk font-semibold" : out ? "text-muted/60" : "font-medium"}`}>{Number(x.slice(8))}</span>{js.length ? <span className="ml-auto text-[11px] text-muted tnum hidden sm:inline">{js.filter(isDone).length}/{js.length}</span> : null}</button>
                <div className="hidden sm:block space-y-1" onClick={(e) => e.stopPropagation()}>{js.slice(0, js.length > cap ? cap - 1 : cap).map((j) => <JobBlock key={j.key} j={j} open={open} dense crew={false} />)}{js.length > cap ? <button type="button" onClick={() => setDay(x)} className="w-full text-left px-2 py-0.5 text-[11.5px] text-brand hover:underline">{L(`อีก ${js.length - cap + 1} งาน`, `${js.length - cap + 1} more`, `还有 ${js.length - cap + 1} 项`)}</button> : null}</div>
                <div className="sm:hidden flex flex-wrap gap-1 px-1">{js.slice(0, 6).map((j) => <i key={j.key} className="w-2 h-2 rounded-full" style={{ background: j.phase === "overdue" ? "rgb(var(--c-danger))" : `rgb(var(${TONE_VAR[toneOf(j)]})/${isDone(j) ? 0.4 : 1})` }} />)}</div>
              </div>); })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2.5 border-t border-line text-[12px] text-muted">{TONES.map((t) => <span key={t} className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-[4px]" style={{ background: `rgb(var(${TONE_VAR[t]}))` }} />{toneText(t, L)}</span>)}</div>
        </section>
        <aside data-guide="cal-day" className="rounded-2xl border border-line bg-surface p-4 xl:sticky xl:top-4">
          <h3 className="text-[15px] font-semibold">{new Date(`${day}T12:00:00+07:00`).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { weekday: "long", day: "numeric", month: "long" })}</h3>
          <p className="text-[12.5px] text-muted mb-3">{dayJobs.length ? L(`${dayJobs.length} งาน เหลือ ${dayJobs.filter((j) => !isDone(j)).length}`, `${dayJobs.length} tasks, ${dayJobs.filter((j) => !isDone(j)).length} left`, `${dayJobs.length} 项，剩余 ${dayJobs.filter((j) => !isDone(j)).length}`) : me ? L("วันนี้ยังไม่มีใครมอบงานให้คุณ", "No one has assigned you anything this day", "当天没有分派给您的任务") : L(`${name} ไม่มีงานในวันนี้`, `${name} has no tasks this day`, `${name} 当天没有任务`)}</p>
          <ul className="space-y-2">{dayJobs.map((j) => { const t = toneOf(j), g = j.people.find((p) => p.id === who), v = `var(${TONE_VAR[t]})`; return (
            <li key={j.key}><button type="button" onClick={() => open(j)} className="relative w-full text-left rounded-xl border border-line pl-4 pr-3 py-2.5 overflow-hidden hover:border-brand/50"><span aria-hidden className="absolute left-0 inset-y-0 w-1" style={{ background: `rgb(${v})` }} />
              <span className="flex items-center gap-2 text-[12px] text-muted"><span style={{ color: `rgb(${v})` }}><ToneIcon t={t} /></span>{toneText(t, L)}<span className="ml-auto tnum">{timeText(j, L)}</span></span>
              <span className="mt-1 flex items-center gap-2"><b className={`flex-1 min-w-0 text-[14px] font-medium leading-snug ${j.phase === "reviewed" ? "text-muted" : ""}`}>{j.title}</b><PhaseMark j={j} size={17} /></span>
              <span className="mt-1 flex items-center gap-1 text-[12px] text-muted"><MapPin size={12} className="shrink-0" /><span className="truncate">{j.branch_name}</span></span>
              <span className="mt-1.5 flex items-center gap-2 text-[12px]"><span className={j.phase === "overdue" ? "text-danger font-medium" : j.phase === "returned" ? "text-warn font-medium" : "text-muted"}>{statusText(j, L)}</span><span className="ml-auto text-muted truncate">{j.task?.own ? L("สร้างเอง", "Self-made", "自建") : g?.by_name ? L(`มอบโดย ${g.by_name}`, `From ${g.by_name}`, `来自 ${g.by_name}`) : L("ระบบสร้างให้", "By the system", "系统创建")}</span>{j.people.length > 1 ? <Crew people={j.people} /> : null}</span>
            </button></li>); })}</ul>
        </aside>
      </div>
      <CountRunDetail run={job?.count ?? null} mode={admin ? "admin" : "store"} onClose={() => setJob(null)} onPrimary={(r) => router.push(countHref(r))} />
      <Drawer open={!!job?.form} onClose={() => setJob(null)} width="lg" title={job?.title ?? ""} subtitle={job ? `${job.branch_name} · ${dayText(job.date, L)}` : ""}>{job?.form ? <div className="p-5"><FormRunView id={job.id} sticky={false} onChanged={() => void load(true)} /></div> : null}</Drawer>
    </div>
  );
}
