"use client";
// งานสาขา = แบบฟอร์ม (0181) + รอบนับสต๊อก (0144) + งานทั่วไป (pos_work_items) — แปลงสามแหล่งเป็นรูปเดียวกัน · สีบอกชนิดงาน ไอคอนและข้อความบอกสถานะ
import { AlertCircle, Check, ClipboardCheck, FileCheck2, FileSpreadsheet, ListTodo, RotateCcw, Timer, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import type { CountRun } from "@/lib/server/count-runs";
import type { FormRun, RunPhase } from "@/lib/forms";
import type { BoardTask, JobKind, JobPerson } from "@/lib/jobs";
import { bkkToday } from "@/lib/count-schedule";
import { hm } from "@/components/work/count-shared";
import { phaseText, type Lx } from "./form-text";

export type Job = { key: string; kind: JobKind; id: string; title: string; branch_id: string; branch_name: string; date: string; starts_at: string; due_at: string; phase: RunPhase; label: string | null; pct: number | null; passed: boolean | null; fails: number; by: string | null; people: JobPerson[]; form?: FormRun; count?: CountRun; task?: BoardTask };
const COUNT_PHASE: Record<CountRun["phase"], RunPhase> = { upcoming: "upcoming", open: "open", overdue: "overdue", counting: "open", recount: "returned", review: "submitted", done: "reviewed", cancelled: "cancelled" };
export const formJob = (r: FormRun): Job => ({ key: `f${r.id}`, kind: "form", id: r.id, title: r.plan_name || r.form_name, branch_id: r.branch_id, branch_name: r.branch_name, date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase: r.phase, label: null, pct: r.pct, passed: r.passed, fails: r.fails, by: r.by, people: r.people ?? [], form: r });
export const countJob = (r: CountRun, L: Lx): Job => ({ key: `c${r.id}`, kind: "count", id: r.id, title: r.plan_name, branch_id: r.branch_id, branch_name: r.branch_name, date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase: r.phase === "counting" && Date.now() > Date.parse(r.due_at) ? "overdue" : COUNT_PHASE[r.phase],
  label: r.phase === "counting" ? L("กำลังนับ", "Counting", "盘点中") : r.phase === "recount" ? L("นับซ้ำ", "Recount", "复盘") : r.phase === "done" ? L("เสร็จแล้ว", "Done", "已完成") : null, pct: null, passed: null, fails: r.diff?.lines ?? 0, by: r.claimed_by_name, people: r.people ?? [], count: r });
export function taskJob(t: BoardTask, L: Lx): Job {
  const due = t.due_at ?? `${t.day}T23:59:00+07:00`, open = t.status === "todo" || t.status === "in_progress" || t.status === "blocked", late = open && !!t.due_at && Date.parse(t.due_at) < Date.now();
  return { key: `t${t.id}`, kind: "task", id: t.id, title: t.title, branch_id: t.branch_id, branch_name: t.branch_name, date: t.day, starts_at: due, due_at: due, phase: t.status === "done" ? "reviewed" : t.status === "cancelled" ? "cancelled" : late ? "overdue" : t.status === "blocked" ? "returned" : t.day > bkkToday() ? "upcoming" : "open",
    label: t.status === "done" ? L("เสร็จแล้ว", "Done", "已完成") : late ? null : t.status === "blocked" ? L("ติดขัด", "Blocked", "受阻") : t.status === "in_progress" ? L("กำลังทำ", "In progress", "进行中") : null, pct: null, passed: null, fails: 0, by: t.status === "done" ? t.people[0]?.name ?? null : null, people: t.people, task: t };
}
/** หน้าร้าน: รอบที่เริ่มแล้วเปิดรอบนั้น ยังไม่เริ่มไปหน้านับสต๊อก (เลือกวิธีนับที่นั่น) */
export const countHref = (r: CountRun, admin = false) => (admin ? `/admin/work?view=jobs&sub=counts&run=${r.id}` : r.session_id ? `/pos/count/${r.session_id}` : "/pos/count");

/** ชนิดงานบนตาราง (รายงานขายประจำวันแยกสีจากแบบฟอร์มอื่น) */
export type Tone = "form" | "daily" | "count" | "task";
export const TONES: Tone[] = ["form", "daily", "count", "task"];
export const TONE_VAR: Record<Tone, string> = { form: "--viz-1", daily: "--viz-7", count: "--viz-3", task: "--viz-4" };
export const toneOf = (j: Job): Tone => (j.kind === "form" ? (j.form?.layout === "daily_sales" ? "daily" : "form") : j.kind);
export const toneText = (t: Tone, L: Lx) => ({ form: L("แบบฟอร์ม", "Form", "表单"), daily: L("รายงานขายประจำวัน", "Daily sales report", "每日销售报告"), count: L("นับสต๊อก", "Stock count", "盘点"), task: L("งานทั่วไป", "Task", "一般任务") })[t];
export function ToneIcon({ t, size = 13, className }: { t: Tone; size?: number; className?: string }) { const I = { form: FileCheck2, daily: FileSpreadsheet, count: ClipboardCheck, task: ListTodo }[t]; return <I size={size} className={className} aria-hidden />; }
/** ผลนับสั้น ๆ บนการ์ด/แถว: นับไปเท่าไร ตรงหรือต่างกี่รายการ (ยอดระบบซ่อนอยู่ = ไม่มีผล) */
export function countNote(j: Job, L: Lx): string | null {
  const c = j.count; if (!c) return null;
  if (c.phase === "counting" || c.phase === "recount") return c.progress?.total ? L(`นับแล้ว ${c.progress.done}/${c.progress.total}`, `${c.progress.done}/${c.progress.total} counted`, `已盘 ${c.progress.done}/${c.progress.total}`) : null;
  if (!isDone(j) || !c.diff) return null;
  return c.diff.lines ? L(`ต่าง ${c.diff.lines} รายการ`, `${c.diff.lines} differ`, `差异 ${c.diff.lines} 项`) : L("ตรงครบ", "All match", "全部一致");
}
export const isDone = (j: Job) => j.phase === "submitted" || j.phase === "reviewed";
export const statusText = (j: Job, L: Lx) => j.label ?? (j.phase === "reviewed" && j.kind === "form" ? phaseText("reviewed", L) : phaseText(j.phase, L));
/** เวลาของงาน: แบบฟอร์ม/นับ = ช่วงเวลา · งานทั่วไป = ต้องเสร็จก่อน */
export const timeText = (j: Job, L: Lx) => (j.kind === "task" ? (j.task?.due_at ? L(`ก่อน ${hm(j.due_at)}`, `by ${hm(j.due_at)}`, `${hm(j.due_at)} 前`) : L("ไม่กำหนดเวลา", "No due time", "无截止时间")) : `${hm(j.starts_at)}–${hm(j.due_at)}`);

export function PhaseMark({ j, size = 15 }: { j: Job; size?: number }) {
  const s = { width: size, height: size }, i = Math.round(size * 0.7);
  if (j.phase === "reviewed") return <span aria-hidden style={s} className="rounded-full bg-ok text-white grid place-items-center shrink-0"><Check size={i} strokeWidth={3} /></span>;
  if (j.phase === "submitted") return <span aria-hidden style={s} className="rounded-full border-[1.5px] border-ok text-ok grid place-items-center shrink-0"><Check size={i - 1} strokeWidth={3} /></span>;
  if (j.phase === "overdue") return <AlertCircle aria-hidden size={size} className="text-danger shrink-0" />;
  if (j.phase === "returned") return <RotateCcw aria-hidden size={size - 1} className="text-warn shrink-0" />;
  if (j.label) return <Timer aria-hidden size={size} className="text-brand shrink-0" />;
  return null;
}
export function Crew({ people, size = 18, max = 3 }: { people: JobPerson[]; size?: number; max?: number }) {
  const L = useL();
  if (!people.length) return <span title={L("ยังไม่มีคนทำ", "No one assigned", "未分配人员")} style={{ width: size, height: size }} className="grid place-items-center rounded-full bg-surface text-muted shrink-0"><UserPlus size={Math.round(size * 0.58)} aria-hidden /></span>;
  return <span className="flex shrink-0 -space-x-1.5" title={people.map((p) => p.name).join(", ")}>{people.slice(0, max).map((p) => <Avatar key={p.id} name={p.name} src={p.photo} size={size} className="ring-2 ring-surface" />)}{people.length > max ? <span style={{ height: size, minWidth: size }} className="grid place-items-center rounded-full bg-surface2 ring-2 ring-surface text-[10px] tnum px-1">+{people.length - max}</span> : null}</span>;
}

/** การ์ดงานในตาราง — พื้นสีอ่อน = ชนิดงาน · พื้นแดงอ่อน + ตัวหนังสือแดง = เลยกำหนด · พื้นเทา + เครื่องหมายถูก = เสร็จ (ไม่มีกรอบและแถบข้าง) */
export function JobBlock({ j, open, sub, dense, crew = true }: { j: Job; open: (j: Job) => void; /** บรรทัดรอง (เช่นชื่อสาขา) */ sub?: string; dense?: boolean; crew?: boolean }) {
  const L = useL(), t = toneOf(j), done = isDone(j), off = j.phase === "cancelled", late = j.phase === "overdue", v = `var(${TONE_VAR[t]})`, note = countNote(j, L), st = note && !isDone(j) ? note : `${statusText(j, L)}${note ? ` · ${note}` : ""}`, quiet = j.phase === "open" || j.phase === "upcoming";
  return (
    <button type="button" data-job onClick={() => open(j)} title={`${toneText(t, L)} · ${j.title} · ${j.branch_name} · ${timeText(j, L)} · ${st}${j.people.length ? ` · ${j.people.map((p) => p.name).join(", ")}` : ""}`}
      style={{ background: done || off ? "rgb(var(--c-surface-2)/.7)" : late ? "rgb(var(--c-danger)/.075)" : `rgb(${v}/.11)` }}
      className={`relative w-full rounded-xl text-left transition duration-150 hover:-translate-y-px hover:shadow-[0_6px_16px_-8px_rgb(var(--c-ink)/.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transform-none ${dense ? "px-2 py-1.5" : "px-3 py-2"}`}>
      <span className="flex items-center gap-2"><i aria-hidden className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: `rgb(${v}/${done || off ? 0.45 : 1})` }} /><span className={`truncate flex-1 text-[12.5px] font-medium leading-5 ${off ? "line-through text-muted" : done ? "text-muted" : "text-ink"}`}>{j.title}</span>{late ? null : <PhaseMark j={j} />}</span>
      <span className="flex items-center gap-1.5 min-h-[20px] pl-[15px]"><span className={`truncate flex-1 text-[11.5px] tnum ${late ? "text-danger" : "text-muted"}`}>{sub ? `${sub} · ` : ""}{j.pct !== null ? `${j.pct}% · ` : ""}{quiet && !j.label ? timeText(j, L) : st}</span>{crew && (j.people.length || !(done || off)) ? <Crew people={j.people} size={20} /> : null}</span>
    </button>
  );
}
