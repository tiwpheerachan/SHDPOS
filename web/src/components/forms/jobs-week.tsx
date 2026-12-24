"use client";
// ส่วนประกอบร่วมของงานสาขา: โลโก้แบรนด์ แถบสัดส่วนสถานะ และแผงผลของทั้งวัน (ตัวตารางอยู่ jobs-board.tsx)
import { useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, FileSpreadsheet, Plus } from "lucide-react";
import { Button, Drawer } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { RunPhase } from "@/lib/forms";
import { dayText, phaseText } from "./form-text";
import { Crew, TONE_VAR, ToneIcon, timeText, toneOf, type Job } from "./jobs-shared";

export type JBranch = { id: string; code: string; name: string; active: boolean; brand_id: string | null; brands: string[] };
export type JBrand = { id: string; name: string; logo: string | null };
/** สีสถานะของบอร์ดนี้: ม่วง = ส่งแล้วรอตรวจ · เขียว = เสร็จ · ฟ้า = ทำได้ตอนนี้ · แดง = เลยกำหนด · เหลือง = ส่งกลับแก้ */
export const PHASE_VAR: Record<RunPhase, string> = { upcoming: "--c-muted", open: "--viz-1", overdue: "--c-danger", returned: "--viz-4", submitted: "--viz-7", reviewed: "--viz-6", cancelled: "--c-muted" };
const tint = (p: RunPhase, a: number) => `rgb(var(${PHASE_VAR[p]})/${a})`;
const DONE: RunPhase[] = ["submitted", "reviewed"], ORDER: RunPhase[] = ["reviewed", "submitted", "returned", "overdue", "open", "upcoming"];
export const doneOf = (list: Job[]) => { const live = list.filter((j) => j.phase !== "cancelled"); return { done: live.filter((j) => DONE.includes(j.phase)).length, all: live.length }; };
export const mayAssign = (day: string, today: string) => dayNum(today) - dayNum(day) <= 31 && dayNum(day) - dayNum(today) <= 60;

/** โลโก้แบรนด์ทรงกลม: รูปจัตุรัสเต็มวง · รูปแนวนอนย่อให้อยู่ในวง (ไม่ถูกตัด) */
export function BrandLogo({ b, size = 26 }: { b: JBrand | null; size?: number }) {
  const [bad, setBad] = useState(false), [wide, setWide] = useState(false);
  return <span aria-hidden className="inline-grid place-items-center rounded-full overflow-hidden shrink-0 bg-white ring-1 ring-ink/[.07]" style={{ width: size, height: size }}>{b?.logo && !bad
    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={b.logo} alt="" onLoad={(e) => { const r = e.currentTarget.naturalWidth / (e.currentTarget.naturalHeight || 1); setWide(r > 1.25 || r < 0.8); }} onError={() => setBad(true)} className={wide ? "object-contain" : "w-full h-full object-cover"} style={wide ? { width: size * 0.74, height: size * 0.74 } : undefined} />
    : <span className="w-full h-full grid place-items-center bg-surface2 text-muted font-semibold" style={{ fontSize: Math.max(9, size * 0.38) }}>{(b?.name ?? "–").slice(0, 2)}</span>}</span>;
}
/** แถบสัดส่วนสถานะ */
export function PhaseBar({ jobs, className = "h-2" }: { jobs: Job[]; className?: string }) {
  const L = useL(), n = ORDER.map((p) => ({ p, n: jobs.filter((j) => j.phase === p).length })).filter((x) => x.n);
  return <span role="img" aria-label={n.map((x) => `${phaseText(x.p, L)} ${x.n}`).join(", ")} className={`flex gap-[2px] rounded-full overflow-hidden bg-surface2 ${className}`}>{n.map((x) => <span key={x.p} style={{ flex: x.n, background: tint(x.p, x.p === "upcoming" ? 0.3 : 1) }} />)}</span>;
}
/** ผลของทั้งวัน: แยกตามสถานะ กดดูคำตอบได้ทีละงาน */
export function DayDrawer({ day, set, jobs, brands, branches, can, open, assign, newForm, plan, report }: { day: string; set: (d: string | null) => void; jobs: Job[]; brands: JBrand[]; branches: JBranch[]; can: { manage: boolean; plan: boolean; report: boolean }; open: (j: Job) => void; assign: () => void; newForm: () => void; plan: () => void; report: () => void }) {
  const L = useL(), today = bkkToday(), js = jobs.filter((j) => j.date === day), p = doneOf(js), scored = js.filter((j) => j.pct !== null), brandOf = (id: string) => { const b = branches.find((x) => x.id === id); return brands.find((x) => x.id === (b?.brand_id ?? b?.brands[0])) ?? null; };
  const group: RunPhase[] = day < today ? ["overdue", "returned", "submitted", "reviewed", "open", "upcoming", "cancelled"] : ["overdue", "open", "returned", "submitted", "reviewed", "upcoming", "cancelled"];
  return (
    <Drawer open onClose={() => set(null)} width="lg" title={`${dayText(day, L)}${day === today ? ` · ${L("วันนี้", "Today", "今天")}` : ""}`} subtitle={p.all ? L(`เสร็จ ${p.done} จาก ${p.all} งาน`, `${p.done} of ${p.all} done`, `已完成 ${p.done}/${p.all}`) : L("ไม่มีงาน", "No tasks", "无任务")}>
      <div className="p-5 space-y-5" data-guide="jobs-day-panel">
        <div className="flex flex-wrap items-center gap-2">
          {can.plan && mayAssign(day, today) ? <Button size="sm" variant="primary" onClick={assign}><Plus size={14} />{L("เพิ่มงานในวันนี้", "Add tasks", "添加任务")}</Button> : null}
          {can.manage ? <Button size="sm" onClick={newForm}><Plus size={14} />{L("สร้างแบบฟอร์ม", "New form", "新建表单")}</Button> : null}
          {can.plan && day >= today ? <Button size="sm" onClick={plan}><CalendarClock size={14} />{L("ตั้งตาราง", "Schedule", "安排")}</Button> : null}
          {can.report && day <= today ? <Button size="sm" onClick={report}><FileSpreadsheet size={14} />{L("รายงานขายประจำวัน", "Daily sales report", "每日销售报告")}</Button> : null}
          <span className="ml-auto flex gap-1"><Button size="icon" aria-label={L("วันก่อน", "Previous day", "前一天")} onClick={() => set(dayStr(dayNum(day) - 1))}><ChevronLeft size={15} /></Button><Button size="icon" aria-label={L("วันถัดไป", "Next day", "后一天")} onClick={() => set(dayStr(dayNum(day) + 1))}><ChevronRight size={15} /></Button></span>
        </div>
        {js.length ? <div><PhaseBar jobs={js} className="h-3" /><p className="mt-2 text-[12.5px] text-muted">{group.map((x) => ({ x, n: js.filter((j) => j.phase === x).length })).filter((x) => x.n).map((x) => `${phaseText(x.x, L)} ${x.n}`).join(" · ")}{scored.length ? ` · ${L("คะแนนเฉลี่ย", "average score", "平均得分")} ${Math.round(scored.reduce((a, j) => a + j.pct!, 0) / scored.length)}%` : ""}</p></div>
          : <p className="rounded-2xl bg-surface2/60 px-4 py-8 text-center text-[13.5px] text-muted">{L("วันนี้ไม่มีงานตามตัวกรอง", "No tasks match your filters on this day", "当天没有符合筛选的任务")}</p>}
        {group.map((x) => { const l = js.filter((j) => j.phase === x); return l.length ? (
          <section key={x}><h3 className="flex items-center gap-2 text-[13px] font-medium mb-1.5"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: tint(x, 1) }} />{phaseText(x, L)} <span className="text-muted tnum">{l.length}</span></h3>
            <ul className="rounded-2xl border border-line divide-y divide-line overflow-hidden">{l.map((j) => <li key={j.key}><button type="button" onClick={() => open(j)} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-surface2/60"><BrandLogo b={brandOf(j.branch_id)} /><span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium truncate">{j.branch_name}</span><span className="flex items-center gap-1.5 text-[12px] text-muted"><span style={{ color: `rgb(var(${TONE_VAR[toneOf(j)]}))` }} className="shrink-0"><ToneIcon t={toneOf(j)} /></span><span className="truncate">{j.title} · {timeText(j, L)}{j.by ? ` · ${j.by}` : ""}</span></span></span><Crew people={j.people} size={22} />{j.pct !== null ? <b className={`tnum text-[14px] ${j.passed === false ? "text-danger" : ""}`}>{j.pct}%</b> : null}{j.fails ? <span className="text-[12px] text-danger">{L(`ต้องแก้ ${j.fails}`, `${j.fails} to fix`, `需整改 ${j.fails}`)}</span> : null}<ChevronRight size={15} className="text-muted shrink-0" /></button></li>)}</ul></section>) : null; })}
      </div>
    </Drawer>
  );
}
