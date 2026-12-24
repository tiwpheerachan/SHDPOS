"use client";
// ตารางสัปดาห์งานสาขา — จัดกลุ่มตามแบรนด์ สีบอกสถานะ (มีข้อความ/จุดกำกับเสมอ) · กดหัววันดูผลทั้งวัน · กด + ส่งแบบฟอร์มให้สาขาในวันนั้น (ย้อนหลังได้)
import { useMemo, useState } from "react";
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, FileSpreadsheet, Plus, Send } from "lucide-react";
import { Button, Drawer } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { FormTpl, RunPhase } from "@/lib/forms";
import { dow } from "@/components/work/count-shared";
import { dayText, phaseText, slotText, type Lx } from "./form-text";
import type { Job } from "./jobs-shared";

export type JBranch = { id: string; code: string; name: string; active: boolean; brand_id: string | null; brands: string[] };
export type JBrand = { id: string; name: string; logo: string | null };
/** สีสถานะของบอร์ดนี้: ม่วง = ส่งแล้วรอตรวจ · เขียว = เสร็จ · ฟ้า = ทำได้ตอนนี้ · แดง = เลยกำหนด · เหลือง = ส่งกลับแก้ */
export const PHASE_VAR: Record<RunPhase, string> = { upcoming: "--c-muted", open: "--viz-1", overdue: "--c-danger", returned: "--viz-4", submitted: "--viz-7", reviewed: "--viz-6", cancelled: "--c-muted" };
const tint = (p: RunPhase, a: number) => `rgb(var(${PHASE_VAR[p]})/${a})`;
const DONE: RunPhase[] = ["submitted", "reviewed"], ORDER: RunPhase[] = ["reviewed", "submitted", "returned", "overdue", "open", "upcoming"];
export const doneOf = (list: Job[]) => { const live = list.filter((j) => j.phase !== "cancelled"); return { done: live.filter((j) => DONE.includes(j.phase)).length, all: live.length }; };
export const mayAssign = (day: string, today: string) => dayNum(today) - dayNum(day) <= 31 && dayNum(day) - dayNum(today) <= 60;

export function BrandLogo({ b, size = 26 }: { b: JBrand | null; size?: number }) {
  const [bad, setBad] = useState(false);
  return b?.logo && !bad ? <span className="inline-grid place-items-center rounded-lg bg-white border border-line overflow-hidden shrink-0 px-1" style={{ height: size, minWidth: size, maxWidth: size * 2.4 }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={b.logo} alt="" onError={() => setBad(true)} style={{ maxHeight: size - 6, maxWidth: size * 2.4 - 8 }} className="object-contain" /></span>
    : <span aria-hidden className="inline-grid place-items-center rounded-lg bg-surface2 border border-line text-[11px] font-semibold shrink-0" style={{ height: size, minWidth: size }}>{(b?.name ?? "–").slice(0, 2)}</span>;
}
/** แถบสัดส่วนสถานะ */
export function PhaseBar({ jobs, className = "h-2" }: { jobs: Job[]; className?: string }) {
  const L = useL(), n = ORDER.map((p) => ({ p, n: jobs.filter((j) => j.phase === p).length })).filter((x) => x.n);
  return <span role="img" aria-label={n.map((x) => `${phaseText(x.p, L)} ${x.n}`).join(", ")} className={`flex gap-[2px] rounded-full overflow-hidden bg-surface2 ${className}`}>{n.map((x) => <span key={x.p} style={{ flex: x.n, background: tint(x.p, x.p === "upcoming" ? 0.3 : 1) }} />)}</span>;
}
function Chip({ j, open, L }: { j: Job; open: (j: Job) => void; L: Lx }) {
  const text = j.label ?? phaseText(j.phase, L), off = j.phase === "cancelled";
  return (
    <button type="button" onClick={() => open(j)} title={`${j.title} · ${slotText(j, L)} · ${text}`} className="w-full rounded-lg pl-2.5 pr-2 py-1.5 text-left transition hover:brightness-95 border-l-[3px]" style={{ borderColor: tint(j.phase, off ? 0.4 : 1), background: tint(j.phase, off ? 0.06 : 0.13) }}>
      <span className="flex items-center gap-1.5"><span className={`truncate flex-1 text-[12.5px] font-medium ${off ? "line-through text-muted" : ""}`}>{j.title}</span>{j.pct !== null ? <b className={`tnum text-[12.5px] ${j.passed === false ? "text-danger" : ""}`}>{j.pct}%</b> : j.kind === "count" ? <ClipboardCheck size={13} className="opacity-60 shrink-0" /> : null}</span>
      <span className="block truncate text-[11px] text-muted">{text}{j.by && DONE.includes(j.phase) ? ` · ${j.by}` : ""}</span>
    </button>
  );
}

export function WeekBoard({ week, setWeek, jobs, branches, brands, all, setAll, busy, canPlan, open, openDay, assign }: {
  week: string; setWeek: (d: string) => void; jobs: Job[]; branches: JBranch[]; brands: JBrand[]; all: boolean; setAll: (v: boolean) => void; busy: boolean; canPlan: boolean; open: (j: Job) => void; openDay: (d: string) => void; assign: (day: string, branch: string) => void;
}) {
  const L = useL(), today = bkkToday(), days = useMemo(() => Array.from({ length: 7 }, (_, i) => dayStr(dayNum(week) + i)), [week]), [shut, setShut] = useState<string[]>([]), thisWeek = dayStr(dayNum(today) - ((dow(today) + 6) % 7));
  const cell = useMemo(() => { const m = new Map<string, Job[]>(); for (const j of [...jobs].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) { const k = `${j.branch_id}|${j.date}`; m.set(k, [...(m.get(k) ?? []), j]); } return m; }, [jobs]);
  const has = new Set(jobs.map((j) => j.branch_id)), withJobs = branches.filter((b) => has.has(b.id)), shown = all ? branches : withJobs;
  // สาขาที่ขายหลายแบรนด์อยู่ในกลุ่มแบรนด์หลัก และบอกแบรนด์อื่นไว้ใต้ชื่อ
  const groups = useMemo(() => { const m = new Map<string, JBranch[]>(); for (const b of shown) { const k = b.brand_id ?? b.brands[0] ?? ""; m.set(k, [...(m.get(k) ?? []), b]); } return [...m].map(([id, list]) => ({ id, brand: brands.find((x) => x.id === id) ?? null, list })).sort((a, b) => Number(!a.brand) - Number(!b.brand) || (a.brand?.name ?? "").localeCompare(b.brand?.name ?? "")); }, [shown, brands]);
  const total = doneOf(jobs);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <Button size="icon" aria-label={L("สัปดาห์ก่อน", "Previous week", "上一周")} onClick={() => setWeek(dayStr(dayNum(week) - 7))}><ChevronLeft size={15} /></Button><b className="min-w-[150px] text-center text-[14px]">{dayText(week, L)} – {dayText(days[6], L)}</b><Button size="icon" aria-label={L("สัปดาห์ถัดไป", "Next week", "下一周")} disabled={dayNum(week) > dayNum(today) + 13} onClick={() => setWeek(dayStr(dayNum(week) + 7))}><ChevronRight size={15} /></Button>
        {week !== thisWeek ? <Button size="sm" variant="ghost" onClick={() => setWeek(thisWeek)}>{L("สัปดาห์นี้", "This week", "本周")}</Button> : null}
        {total.all ? <span className="flex items-center gap-2 ml-1"><PhaseBar jobs={jobs} className="h-2.5 w-36" /><span className="tnum text-muted">{L(`เสร็จ ${total.done} จาก ${total.all} งาน`, `${total.done} of ${total.all} done`, `已完成 ${total.done}/${total.all}`)}</span></span> : null}
        <label className="inline-flex items-center gap-1.5 text-muted ml-auto"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L(`แสดงสาขาที่ไม่มีงานด้วย (${branches.length - withJobs.length})`, `Show branches without tasks (${branches.length - withJobs.length})`, `显示无任务门店 (${branches.length - withJobs.length})`)}</label>
      </div>
      <div data-guide="jobs-board" className={`overflow-auto max-h-[calc(100dvh-18rem)] rounded-2xl border border-line bg-surface ${busy ? "opacity-60" : ""}`}>
        <table className="w-full min-w-[1080px] table-fixed text-[12.5px] border-separate border-spacing-0">
          <thead><tr><th scope="col" className="sticky top-0 left-0 z-[4] w-[200px] bg-surface text-left align-bottom font-medium text-muted px-3 py-2 border-b border-line">{L("สาขา", "Branch", "门店")}</th>
            {days.map((x) => { const js = jobs.filter((j) => j.date === x), p = doneOf(js), now = x === today; return (
              <th key={x} scope="col" className="sticky top-0 z-[3] bg-surface border-b border-line p-1 font-normal text-left"><button type="button" data-guide={now ? "jobs-day" : undefined} onClick={() => openDay(x)} aria-label={L(`ดูงานวันที่ ${dayText(x, L)} เสร็จ ${p.done} จาก ${p.all}`, `Open ${dayText(x, L)}, ${p.done} of ${p.all} done`, `查看 ${dayText(x, L)}，完成 ${p.done}/${p.all}`)} className={`w-full rounded-xl px-2.5 py-2 text-left ${now ? "bg-brand text-brandInk" : "bg-surface2/60 hover:bg-surface2"}`}>
                <span className="flex items-baseline gap-1.5"><b className="text-[15px] tnum leading-none">{Number(x.slice(8))}</b><span className={`text-[12px] ${now ? "" : "text-muted"}`}>{dayText(x, L).split(" ")[0]}{now ? ` · ${L("วันนี้", "Today", "今天")}` : ""}</span><span className={`ml-auto text-[11.5px] tnum ${now ? "" : "text-muted"}`}>{p.all ? `${p.done}/${p.all}` : ""}</span></span>
                <PhaseBar jobs={js} className="h-1.5 mt-1.5" /></button></th>); })}</tr></thead>
          {groups.map((g) => { const js = jobs.filter((j) => g.list.some((b) => b.id === j.branch_id)), p = doneOf(js), hide = shut.includes(g.id); return (
            <tbody key={g.id || "none"}>
              <tr><th colSpan={8} scope="colgroup" className="p-0 border-b border-line bg-surface2/50 text-left font-normal"><button type="button" aria-expanded={!hide} onClick={() => setShut((s) => (hide ? s.filter((y) => y !== g.id) : [...s, g.id]))} className="sticky left-0 inline-flex items-center gap-2.5 px-3 py-2"><ChevronDown size={14} className={`text-muted transition-transform ${hide ? "-rotate-90" : ""}`} /><BrandLogo b={g.brand} /><b className="text-[13.5px]">{g.brand?.name ?? L("ยังไม่ระบุแบรนด์", "No brand set", "未设品牌")}</b><span className="text-[12px] text-muted">{L(`${g.list.length} สาขา`, `${g.list.length} branches`, `${g.list.length} 家`)}</span>{p.all ? <><PhaseBar jobs={js} className="h-2 w-28" /><span className="text-[12px] tnum text-muted">{Math.round((p.done / p.all) * 100)}%</span></> : null}</button></th></tr>
              {hide ? null : g.list.map((b) => { const more = b.brands.filter((x) => x !== g.id).map((x) => brands.find((y) => y.id === x)?.name).filter(Boolean); return (
                <tr key={b.id} className="group/row"><th scope="row" className="sticky left-0 z-[1] bg-surface text-left font-medium px-3 py-2.5 border-b border-line align-top">{b.name}{more.length ? <span className="block text-[11.5px] font-normal text-muted">{L("ขาย", "Also", "兼售")} {more.join(", ")} {L("ด้วย", "", "")}</span> : null}</th>
                  {days.map((x) => { const list = cell.get(`${b.id}|${x}`) ?? []; return <td key={x} className={`group/cell px-1 py-1 border-b border-l border-line align-top ${x === today ? "bg-brand/[.04]" : ""}`}><div className="space-y-1">{list.map((j) => <Chip key={j.key} j={j} open={open} L={L} />)}
                    {canPlan && mayAssign(x, today) ? <button type="button" onClick={() => assign(x, b.id)} aria-label={L(`ส่งแบบฟอร์มให้ ${b.name} วันที่ ${dayText(x, L)}`, `Send a form to ${b.name} for ${dayText(x, L)}`, `给 ${b.name} 发送 ${dayText(x, L)} 的表单`)} className={`w-full grid place-items-center rounded-lg text-muted hover:bg-surface2 opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 ${list.length ? "h-4" : "h-10"}`}><Plus size={14} /></button> : null}</div></td>; })}</tr>); })}
            </tbody>); })}
        </table>
        {shown.length ? null : <p className="px-5 py-12 text-center text-[13.5px] text-muted">{L("ไม่มีงานตามตัวกรองนี้ในสัปดาห์นี้ กดหัววันเพื่อส่งแบบฟอร์มให้สาขา", "No tasks match this week. Click a day to send a form to branches.", "本周没有符合筛选的任务。点击日期可向门店发送表单。")}</p>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">{ORDER.map((p) => <span key={p} className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: tint(p, p === "upcoming" ? 0.4 : 1) }} />{phaseText(p, L)}</span>)}</div>
    </div>
  );
}

/** ผลของทั้งวัน: แยกตามสถานะ กดดูคำตอบได้ทีละงาน */
export function DayDrawer({ day, set, jobs, brands, branches, can, open, assign, newForm, plan, report }: { day: string; set: (d: string | null) => void; jobs: Job[]; brands: JBrand[]; branches: JBranch[]; can: { manage: boolean; plan: boolean; report: boolean }; open: (j: Job) => void; assign: () => void; newForm: () => void; plan: () => void; report: () => void }) {
  const L = useL(), today = bkkToday(), js = jobs.filter((j) => j.date === day), p = doneOf(js), scored = js.filter((j) => j.pct !== null), brandOf = (id: string) => { const b = branches.find((x) => x.id === id); return brands.find((x) => x.id === (b?.brand_id ?? b?.brands[0])) ?? null; };
  const group: RunPhase[] = day < today ? ["overdue", "returned", "submitted", "reviewed", "open", "upcoming", "cancelled"] : ["overdue", "open", "returned", "submitted", "reviewed", "upcoming", "cancelled"];
  return (
    <Drawer open onClose={() => set(null)} width="lg" title={`${dayText(day, L)}${day === today ? ` · ${L("วันนี้", "Today", "今天")}` : ""}`} subtitle={p.all ? L(`เสร็จ ${p.done} จาก ${p.all} งาน`, `${p.done} of ${p.all} done`, `已完成 ${p.done}/${p.all}`) : L("ไม่มีงาน", "No tasks", "无任务")}>
      <div className="p-5 space-y-5" data-guide="jobs-day-panel">
        <div className="flex flex-wrap items-center gap-2">
          {can.plan && mayAssign(day, today) ? <Button data-guide="jobs-assign" size="sm" variant="primary" onClick={assign}><Send size={14} />{L("ส่งแบบฟอร์มให้สาขา", "Send a form", "发送表单")}</Button> : null}
          {can.manage ? <Button size="sm" onClick={newForm}><Plus size={14} />{L("สร้างแบบฟอร์ม", "New form", "新建表单")}</Button> : null}
          {can.plan && day >= today ? <Button size="sm" onClick={plan}><CalendarClock size={14} />{L("ตั้งตาราง", "Schedule", "安排")}</Button> : null}
          {can.report && day <= today ? <Button size="sm" onClick={report}><FileSpreadsheet size={14} />{L("รายงานขายประจำวัน", "Daily sales report", "每日销售报告")}</Button> : null}
          <span className="ml-auto flex gap-1"><Button size="icon" aria-label={L("วันก่อน", "Previous day", "前一天")} onClick={() => set(dayStr(dayNum(day) - 1))}><ChevronLeft size={15} /></Button><Button size="icon" aria-label={L("วันถัดไป", "Next day", "后一天")} onClick={() => set(dayStr(dayNum(day) + 1))}><ChevronRight size={15} /></Button></span>
        </div>
        {js.length ? <div><PhaseBar jobs={js} className="h-3" /><p className="mt-2 text-[12.5px] text-muted">{group.map((x) => ({ x, n: js.filter((j) => j.phase === x).length })).filter((x) => x.n).map((x) => `${phaseText(x.x, L)} ${x.n}`).join(" · ")}{scored.length ? ` · ${L("คะแนนเฉลี่ย", "average score", "平均得分")} ${Math.round(scored.reduce((a, j) => a + j.pct!, 0) / scored.length)}%` : ""}</p></div>
          : <p className="rounded-2xl bg-surface2/60 px-4 py-8 text-center text-[13.5px] text-muted">{L("วันนี้ไม่มีงานตามตัวกรอง", "No tasks match your filters on this day", "当天没有符合筛选的任务")}</p>}
        {group.map((x) => { const l = js.filter((j) => j.phase === x); return l.length ? (
          <section key={x}><h3 className="flex items-center gap-2 text-[13px] font-medium mb-1.5"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: tint(x, 1) }} />{phaseText(x, L)} <span className="text-muted tnum">{l.length}</span></h3>
            <ul className="rounded-2xl border border-line divide-y divide-line overflow-hidden">{l.map((j) => <li key={j.key}><button type="button" onClick={() => open(j)} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-surface2/60"><BrandLogo b={brandOf(j.branch_id)} /><span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium truncate">{j.branch_name}</span><span className="block text-[12px] text-muted truncate">{j.title} · {slotText(j, L)}{j.by ? ` · ${j.by}` : ""}</span></span>{j.pct !== null ? <b className={`tnum text-[14px] ${j.passed === false ? "text-danger" : ""}`}>{j.pct}%</b> : null}{j.fails ? <span className="text-[12px] text-danger">{L(`ต้องแก้ ${j.fails}`, `${j.fails} to fix`, `需整改 ${j.fails}`)}</span> : null}<ChevronRight size={15} className="text-muted shrink-0" /></button></li>)}</ul></section>) : null; })}
      </div>
    </Drawer>
  );
}

/** ส่งแบบฟอร์มให้สาขาทำครั้งเดียว (รวมย้อนหลัง) */
export function AssignDrawer({ init, forms, branches, brands, close, send }: { init: { day: string; branch?: string; form?: string }; forms: FormTpl[]; branches: JBranch[]; brands: JBrand[]; close: () => void; send: (b: { form_id: string; day: string; branch_ids: string[] }) => Promise<boolean> }) {
  const L = useL(), today = bkkToday(), [form, setForm] = useState(init.form ?? ""), [day, setDay] = useState(init.day), [ids, setIds] = useState<string[]>(init.branch ? [init.branch] : []), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const f = forms.find((x) => x.id === form), fits = (b: JBranch, x = f) => !x?.brand_id || !b.brands.length || b.brands.includes(x.brand_id), one = init.branch ? branches.find((b) => b.id === init.branch) : null;
  const usable = forms.filter((x) => x.active && (!one || fits(one, x))), list = branches.filter((b) => b.active && fits(b) && (!q.trim() || `${b.code} ${b.name}`.toLowerCase().includes(q.trim().toLowerCase()))), on = list.length > 0 && list.every((b) => ids.includes(b.id)), late = day < today;
  return (
    <Drawer open onClose={close} width="md" title={L("ส่งแบบฟอร์มให้สาขา", "Send a form to branches", "向门店发送表单")} subtitle={L("ทำครั้งเดียว ถ้าทำซ้ำทุกวันใช้ “ตั้งตารางงาน”", "One time only. For repeating tasks use “Schedule a task”.", "仅一次。重复任务请使用「安排任务」。")} footer={<div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={close}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} disabled={!f || !ids.length || !mayAssign(day, today)} onClick={() => { setBusy(true); void send({ form_id: form, day, branch_ids: ids }).then((ok) => { if (ok) close(); else setBusy(false); }); }}>{ids.length ? L(`ส่งให้ ${ids.length} สาขา`, `Send to ${ids.length}`, `发送给 ${ids.length} 家`) : L("ส่ง", "Send", "发送")}</Button></div>}>
      <div className="p-5 space-y-6" data-guide="jobs-assign-form">
        <section className="space-y-2"><h3 className="text-[13.5px] font-medium">{L("แบบฟอร์ม", "Form", "表单")}</h3>{usable.map((x) => <button key={x.id} type="button" aria-pressed={x.id === form} onClick={() => { setForm(x.id); setIds((v) => v.filter((id) => { const b = branches.find((y) => y.id === id); return !!b && fits(b, x); })); }} className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${x.id === form ? "border-brand bg-brand/5" : "border-line hover:bg-surface2"}`}><BrandLogo b={brands.find((b) => b.id === x.brand_id) ?? null} /><span className="min-w-0"><span className="block text-[13.5px] font-medium truncate">{x.name}</span><span className="block text-[12px] text-muted">{x.brand_name ?? L("ทุกแบรนด์", "All brands", "全部品牌")}</span></span></button>)}{usable.length ? null : <p className="text-[13px] text-muted">{L("ยังไม่มีแบบฟอร์มที่ใช้กับสาขานี้ได้ ต้องสร้างก่อน", "No form fits this branch yet; create one first", "暂无适用于该门店的表单，请先创建")}</p>}</section>
        <section><label className="text-[13.5px] font-medium block mb-1.5" htmlFor="assign-day">{L("ของวันที่", "For date", "日期")}</label><input id="assign-day" type="date" value={day} min={dayStr(dayNum(today) - 31)} max={dayStr(dayNum(today) + 60)} onChange={(e) => e.target.value && setDay(e.target.value)} className="input h-10 w-48" />{late ? <p className="mt-1.5 text-[12.5px] text-muted">{L("เป็นงานย้อนหลัง สาขามีเวลากรอก 24 ชั่วโมงนับจากตอนส่ง และตัวเลขที่ระบบเติมจะเป็นของวันนั้น", "This is back-dated. Branches get 24 hours to fill it in, and system numbers are for that day.", "此为补填任务。门店有 24 小时填写，系统数字以当天为准。")}</p> : null}</section>
        <section className="space-y-2"><div className="flex items-center gap-2"><h3 className="text-[13.5px] font-medium">{L("สาขา", "Branches", "门店")}</h3><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} aria-label={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="input h-9 w-44 ml-auto text-[12.5px]" /><Button size="sm" onClick={() => setIds(on ? ids.filter((x) => !list.some((b) => b.id === x)) : [...new Set([...ids, ...list.map((b) => b.id)])])}>{on ? L("ไม่เลือก", "Clear", "取消") : L("เลือกทั้งหมด", "Select all", "全选")}</Button></div>
          <ul className="rounded-xl border border-line divide-y divide-line max-h-[340px] overflow-y-auto">{list.map((b) => <li key={b.id}><label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-surface2/60"><input type="checkbox" checked={ids.includes(b.id)} onChange={(e) => setIds((v) => (e.target.checked ? [...v, b.id] : v.filter((x) => x !== b.id)))} className="w-4 h-4 accent-[rgb(var(--c-brand))]" /><span className="text-[13px] flex-1 min-w-0 truncate">{b.name}</span><span className="text-[11.5px] text-muted truncate max-w-[40%]">{b.brands.map((x) => brands.find((y) => y.id === x)?.name).filter(Boolean).join(", ")}</span></label></li>)}</ul></section>
      </div>
    </Drawer>
  );
}
