"use client";
// กราฟรายงานการเรียน — ใช้ร่วมหน้าทีมและลิงก์แชร์เว็บ · กดส่วนไหนของกราฟ = กรองตารางรายคน (ถ้าส่ง onPick)
//   วาดด้วย HTML ล้วน เพื่อให้บันทึกเป็น PNG/PDF ได้ตรงกับที่เห็น
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, GraduationCap, Users, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { topicById } from "@/lib/guide/registry";
import { personStatus, STATUS_ORDER, summarize, type Bar, type PersonStatus } from "@/lib/guide/report-stats";
import type { Report, ReportRow } from "@/components/guide/learning-report";
import { useTx } from "@/components/guide/learning-shared";

export type Pick = { kind: "status" | "topic" | "group" | "branch" | "score"; id: string; label: string };
/** แถวที่ตรงกับส่วนของกราฟที่กด */
export function matchPick(r: ReportRow, p: Pick): boolean {
  if (p.kind === "status") return personStatus(r) === p.id;
  if (p.kind === "group") return r.groups.includes(p.id);
  if (p.kind === "branch") return (r.branch || "") === p.id;
  if (p.kind === "score") { const [lo, hi] = p.id.split("-").map(Number); return [...r.chapters, ...(r.selfStudy ?? [])].some((c) => c.best != null && Math.floor(c.best) >= lo && Math.floor(c.best) <= hi); }
  const c = r.chapters.find((x) => x.topic_id === p.id); // กดบท = คนที่ยังไม่ครบบทนั้น (บทเรียนเอง = คนที่เรียน)
  return c ? !c.done : !!r.selfStudy?.some((x) => x.topic_id === p.id && (x.learned || x.best != null));
}

export function useStatusLook() {
  const { L } = useI18n();
  return {
    done: { t: L("ครบทุกบท", "All done", "全部完成"), bar: "bg-ok", text: "text-ok", icon: CheckCircle2 },
    doing: { t: L("กำลังเรียน", "In progress", "学习中"), bar: "bg-info", text: "text-info", icon: Clock3 },
    overdue: { t: L("เลยกำหนด", "Overdue", "已逾期"), bar: "bg-danger", text: "text-danger", icon: AlertTriangle },
    new: { t: L("ยังไม่เริ่ม", "Not started", "未开始"), bar: "bg-muted/40", text: "text-muted", icon: CircleDashed },
    self: { t: L("เรียนเอง (ไม่ถูกกำหนด)", "Self-study (not assigned)", "自学（未分配）"), bar: "bg-warn/60", text: "text-warn", icon: Sparkles },
  } satisfies Record<PersonStatus, { t: string; bar: string; text: string; icon: typeof Clock3 }>;
}

const card = "rounded-2xl border border-line bg-surface p-4 min-w-0";
const Head = ({ t, sub, right }: { t: string; sub?: string; right?: React.ReactNode }) => <div className="flex items-start gap-2 mb-3"><div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold">{t}</p>{sub ? <p className="text-[11.5px] text-muted">{sub}</p> : null}</div>{right}</div>;
const None = ({ t }: { t: string }) => <p className="h-[120px] grid place-items-center text-center text-[12.5px] text-muted px-4">{t}</p>;
function Seg<T extends string | number>({ v, set, items }: { v: T; set: (v: T) => void; items: [T, string][] }) {
  return <span className="inline-flex rounded-lg border border-line bg-surface2/70 p-0.5 shrink-0" data-html2canvas-ignore>{items.map(([k, t]) => <button key={String(k)} onClick={() => set(k)} aria-pressed={v === k} className={`h-6 px-2 rounded-md text-[11px] ${v === k ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t}</button>)}</span>;
}

export function LearningCharts({ rep, onPick, onPerson }: { rep: Report; onPick?: (p: Pick) => void; onPerson?: (r: ReportRow) => void }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const s = useMemo(() => summarize(rep), [rep]);
  const look = useStatusLook();
  const [range, setRange] = useState<30 | 90>(30);
  const assigned = s.required > 0;
  const topicName = (id: string) => tx(topicById(id)?.title) || id;

  // 30 วัน = รายวัน · 90 วัน = รายสัปดาห์
  const trend = useMemo(() => {
    const by = new Map((rep.activity ?? []).map((a) => [a.d, a])); const step = range === 30 ? 1 : 7, n = range === 30 ? 30 : 13;
    const today = Date.now() + 7 * 3600_000; const day = (i: number) => new Date(today - i * 86400_000).toISOString().slice(0, 10);
    return Array.from({ length: n }, (_, k) => {
      const i = (n - 1 - k) * step; let learned = 0, tests = 0;
      for (let j = 0; j < step; j++) { const a = by.get(day(i + j)); if (a) { learned += a.learned; tests += a.tests; } }
      return { from: day(i + step - 1), to: day(i), learned, tests };
    });
  }, [rep.activity, range]);
  const tMax = Math.max(1, ...trend.map((x) => Math.max(x.learned, x.tests))), tSum = trend.reduce((a, x) => ({ l: a.l + x.learned, t: a.t + x.tests }), { l: 0, t: 0 });
  const dm = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short" });
  const sMax = Math.max(1, ...s.scores.map((x) => x.n)), sN = s.scores.reduce((a, x) => a + x.n, 0);
  const topics = s.topics.filter((t) => (assigned ? t.need : t.self || t.avg != null)).slice(0, 7), selfMax = Math.max(1, ...topics.map((t) => t.self));
  const click = (p: Pick) => (onPick ? { onClick: () => onPick(p), role: "button" as const, tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") onPick(p); } } : {});
  const hov = onPick ? "cursor-pointer hover:bg-surface2/70" : "";

  const kpi = (k: string, v: React.ReactNode, sub: string, icon: React.ReactNode, tone = "", p?: Pick) => (
    <div {...(p ? click(p) : {})} className={`${card} !p-3.5 ${p && onPick ? "cursor-pointer hover:border-brand/40" : ""}`}>
      <p className="text-[11.5px] text-muted flex items-center gap-1.5">{icon}{k}</p>
      <p className={`mt-1 text-[24px] font-bold tnum leading-none ${tone}`}>{v}</p>
      <p className="mt-1.5 text-[11.5px] text-muted">{sub}</p>
    </div>);
  return (
    <div className="space-y-3" data-guide="learn-charts">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`${card} !p-3.5`}>
          <p className="text-[11.5px] text-muted flex items-center gap-1.5"><GraduationCap size={13} />{L("ความคืบหน้ารวม", "Overall progress", "总体进度")}</p>
          <p className="mt-1 text-[24px] font-bold tnum leading-none">{s.pct == null ? "—" : `${s.pct}%`}</p>
          {assigned ? <><div className="mt-2 h-1.5 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${s.pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${s.pct ?? 0}%` }} /></div><p className="mt-1.5 text-[11.5px] text-muted tnum">{L(`ครบ ${s.done} จาก ${s.required} บท (คน × บท)`, `${s.done} of ${s.required} chapters (person × chapter)`, `${s.done}/${s.required} 章（人×章）`)}</p></>
            : <p className="mt-1.5 text-[11.5px] text-muted">{L("ยังไม่ได้กำหนดบทที่ต้องเรียน", "No required chapters yet", "尚未分配必修章节")}</p>}
        </div>
        {kpi(L("ผู้เรียน", "Learners", "学员"), s.people, L(`เรียนจบรวม ${s.learned} บท`, `${s.learned} chapters finished in total`, `共学完 ${s.learned} 章`), <Users size={13} />)}
        {kpi(look.done.t, s.status.done, assigned ? L(`${Math.round((s.status.done / Math.max(1, s.people)) * 100)}% ของผู้เรียน`, `${Math.round((s.status.done / Math.max(1, s.people)) * 100)}% of learners`, `占学员 ${Math.round((s.status.done / Math.max(1, s.people)) * 100)}%`) : "—", <CheckCircle2 size={13} className="text-ok" />, s.status.done ? "text-ok" : "", { kind: "status", id: "done", label: look.done.t })}
        {kpi(look.overdue.t, s.status.overdue, s.status.overdue ? L("ต้องตามทันที", "Follow up now", "需立即跟进") : L("ไม่มีคนเลยกำหนด", "Nobody is overdue", "无人逾期"), <AlertTriangle size={13} className={s.status.overdue ? "text-danger" : ""} />, s.status.overdue ? "text-danger" : "", { kind: "status", id: "overdue", label: look.overdue.t })}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className={card}>
          <Head t={L("ตอนนี้แต่ละคนอยู่ขั้นไหน", "Where everyone is now", "当前学习状态")} sub={L(`${s.people} คน`, `${s.people} people`, `${s.people} 人`)} />
          {s.people ? <>
            <div className="flex h-4 gap-[2px] rounded-full overflow-hidden">{STATUS_ORDER.filter((k) => s.status[k]).map((k) => <div key={k} title={`${look[k].t} ${s.status[k]}`} className={look[k].bar} style={{ flex: s.status[k] }} />)}</div>
            <div className="mt-3 space-y-0.5">{STATUS_ORDER.map((k) => { const n = s.status[k], I = look[k].icon; return (
              <div key={k} {...(n ? click({ kind: "status", id: k, label: look[k].t }) : {})} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 -mx-2 text-[12.5px] ${n ? hov : "opacity-50"}`}>
                <span className={`h-2.5 w-2.5 rounded-[3px] ${look[k].bar}`} /><I size={13} className="text-muted" /><span className="flex-1">{look[k].t}</span><b className="tnum">{n}</b><span className="w-10 text-right text-muted tnum text-[11.5px]">{Math.round((n / s.people) * 100)}%</span>
              </div>); })}</div>
          </> : <None t={L("ยังไม่มีผู้เรียน", "No learners yet", "暂无学员")} />}
        </div>

        <div className={`${card} lg:col-span-2`}>
          <Head t={L("จังหวะการเรียน", "Learning activity", "学习活跃度")} sub={L(`เรียนจบ ${tSum.l} บท · ทำแบบทดสอบ/แบบฝึก ${tSum.t} ครั้ง ใน ${range} วัน`, `${tSum.l} chapters finished · ${tSum.t} tests/practices in ${range} days`, `${range} 天内学完 ${tSum.l} 章 · 测验/练习 ${tSum.t} 次`)}
            right={<Seg v={range} set={setRange} items={[[30, L("30 วัน", "30 d", "30 天")], [90, L("90 วัน", "90 d", "90 天")]]} />} />
          {tSum.l + tSum.t ? <>
            <div className="flex">
              <div className="w-7 h-[150px] flex flex-col justify-between text-[10.5px] text-muted tnum text-right pr-1.5"><span>{tMax}</span><span>0</span></div>
              <div className="relative flex-1 h-[150px] border-b border-line flex items-end gap-[3px]">
                <span className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
                {trend.map((x, i) => (
                  <div key={x.to} className="group relative flex-1 h-full flex items-end justify-center gap-[2px] hover:bg-surface2/60 rounded-t">
                    {x.learned ? <span className="flex-1 max-w-[11px] rounded-t-[4px] bg-brand" style={{ height: `${(x.learned / tMax) * 100}%` }} /> : null}
                    {x.tests ? <span className="flex-1 max-w-[11px] rounded-t-[4px] bg-info" style={{ height: `${(x.tests / tMax) * 100}%` }} /> : null}
                    <span className={`pointer-events-none absolute z-20 bottom-full mb-1 hidden group-hover:block whitespace-nowrap rounded-lg border border-line bg-surface shadow-lg px-2.5 py-1.5 text-[11.5px] ${i < 4 ? "left-0" : i > trend.length - 5 ? "right-0" : "left-1/2 -translate-x-1/2"}`}><b>{x.from === x.to ? dm(x.to) : `${dm(x.from)} – ${dm(x.to)}`}</b><br />{L("เรียนจบ", "Finished", "学完")} <b className="tnum">{x.learned}</b> · {L("ทดสอบ/ฝึก", "Tests", "测验/练习")} <b className="tnum">{x.tests}</b></span>
                  </div>))}
              </div>
            </div>
            <div className="flex justify-between text-[10.5px] text-muted mt-1 pl-7"><span>{dm(trend[0].from)}</span><span>{dm(trend[Math.floor(trend.length / 2)].to)}</span><span>{L("วันนี้", "Today", "今天")}</span></div>
            <div className="flex gap-4 mt-2 text-[11.5px] text-muted pl-7"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-brand" />{L("บทที่เรียนจบ", "Chapters finished", "学完章节")}</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-info" />{L("ทำแบบทดสอบ/แบบฝึก", "Tests & practices", "测验/练习")}</span></div>
          </> : <None t={L(`ยังไม่มีใครเรียนจบหรือสอบใน ${range} วันนี้`, `Nothing finished in the last ${range} days`, `近 ${range} 天暂无记录`)} />}
        </div>
      </div>

      <div className={`grid gap-3 ${assigned ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        {assigned ? <div className={`${card} space-y-4`}>{([["group", s.byGroup, L("ความคืบหน้ารายกลุ่ม", "Progress by group", "各小组进度")], ["branch", s.byBranch, L("ความคืบหน้ารายสาขา", "Progress by branch", "各门店进度")]] as ["group" | "branch", Bar[], string][]).filter(([, b]) => b.length).map(([kind, bars, t]) => { const cap = s.byGroup.length ? 4 : 8; return (
          <div key={kind}>
            <Head t={t} sub={L("น้อยไปมาก แถวบนควรช่วยก่อน", "Lowest first — help the top rows first", "由低到高，优先帮助前几行")} />
            <div className="space-y-0.5 -mt-1">{bars.slice(0, cap).map((b) => { const name = b.label === "—" ? L("ไม่ระบุสาขา", "No branch", "未指定门店") : b.label; return (
              <div key={b.id || "-"} {...click({ kind, id: b.id, label: name })} className={`rounded-lg px-2 py-1.5 -mx-2 ${hov}`}>
                <div className="flex items-baseline gap-2 text-[12.5px]"><span className="flex-1 truncate" title={name}>{name}</span><span className="text-[11px] text-muted tnum">{L(`${b.people} คน`, `${b.people} ppl`, `${b.people} 人`)}</span><b className="tnum w-10 text-right">{b.required ? `${b.pct}%` : "—"}</b></div>
                <div className="mt-1 h-2 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${b.pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${b.pct}%` }} /></div>
              </div>); })}</div>
            {bars.length > cap ? <p className="text-[11.5px] text-muted pt-1">{L(`และอีก ${bars.length - cap} ดูในตาราง`, `and ${bars.length - cap} more in the table`, `另有 ${bars.length - cap} 项见表格`)}</p> : null}
          </div>); })}</div> : null}

        <div className={card}>
          <Head t={assigned ? L("บทที่ค้างมากที่สุด", "Chapters most behind", "进度最慢的章节") : L("บทที่คนเรียนมากที่สุด", "Most studied chapters", "学习最多的章节")} sub={assigned ? L("กดบท = ดูคนที่ยังไม่ครบบทนั้น", "Click = who hasn't finished it", "点击查看未完成者") : L("จากการเรียนเองของทีม", "From the team's self-study", "来自团队自学")} />
          {topics.length ? <div className="space-y-0.5">{topics.map((t) => { const p = assigned ? Math.round((t.done / t.need) * 100) : Math.round((t.self / selfMax) * 100); return (
            <div key={t.id} {...click({ kind: "topic", id: t.id, label: assigned ? L(`ยังไม่ครบ: ${topicName(t.id)}`, `Not done: ${topicName(t.id)}`, `未完成：${topicName(t.id)}`) : topicName(t.id) })} className={`rounded-lg px-2 py-1.5 -mx-2 ${hov}`}>
              <div className="flex items-baseline gap-2 text-[12.5px]"><span className="flex-1 truncate" title={topicName(t.id)}>{topicName(t.id)}</span><b className="tnum whitespace-nowrap">{assigned ? `${t.done}/${t.need}` : L(`${t.self} คน`, `${t.self} ppl`, `${t.self} 人`)}</b></div>
              <div className="mt-1 h-2 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${assigned && p === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${p}%` }} /></div>
              {t.failed || t.avg != null ? <p className="mt-0.5 text-[11px] text-muted">{t.avg != null ? L(`คะแนนเฉลี่ย ${t.avg}%`, `average ${t.avg}%`, `平均 ${t.avg}%`) : ""}{t.failed ? <span className="text-danger"> · {L(`สอบยังไม่ผ่าน ${t.failed} คน`, `${t.failed} not passed`, `${t.failed} 人未通过`)}</span> : null}</p> : null}
            </div>); })}</div> : <None t={L("ยังไม่มีการเรียน", "No learning yet", "暂无学习记录")} />}
        </div>

        <div className="space-y-3 min-w-0">
          <div className={card}>
            <Head t={L("คะแนนสอบกระจายอย่างไร", "Quiz score spread", "测验分数分布")} sub={L(`คะแนนดีสุดรายบท ${sN} รายการ`, `${sN} best scores (per chapter)`, `${sN} 个最佳成绩（按章节）`)} />
            {sN ? <div className="flex items-end gap-1.5 h-[96px]">{s.scores.map((b) => (
              <div key={b.lo} {...(b.n ? click({ kind: "score", id: `${b.lo}-${b.hi}`, label: L(`คะแนน ${b.lo}–${b.hi}%`, `Score ${b.lo}–${b.hi}%`, `分数 ${b.lo}–${b.hi}%`) }) : {})} className={`flex-1 h-full flex flex-col justify-end text-center rounded-lg ${b.n ? hov : ""}`}>
                <b className="text-[11.5px] tnum">{b.n || ""}</b><span className="mx-auto w-full max-w-[34px] rounded-t-[4px] bg-brand" style={{ height: `${(b.n / sMax) * 58}px` }} /><span className="border-t border-line text-[10.5px] text-muted tnum pt-1">{b.lo ? `${b.lo}–${b.hi}` : "<50"}</span>
              </div>))}</div> : <None t={L("ยังไม่มีใครทำแบบทดสอบ", "No quizzes taken yet", "暂无测验")} />}
          </div>
          {s.attention.length ? <div className={card}>
            <Head t={L("ควรตามก่อน", "Follow up first", "优先跟进")} sub={L("เลยกำหนด หรือสอบยังไม่ผ่าน", "Overdue or not passed", "已逾期或未通过")} />
            <div className="space-y-0.5">{s.attention.slice(0, 4).map((a, i) => <button key={i} disabled={!onPerson} onClick={() => onPerson?.(a.row)} className={`w-full text-left flex items-center gap-2 rounded-lg px-2 py-1.5 -mx-2 text-[12.5px] ${onPerson ? hov : ""}`}><span className="flex-1 truncate font-medium">{a.name}</span>{a.overdue ? <span className="text-danger text-[11.5px] whitespace-nowrap">{L(`เลยกำหนด ${a.overdue}`, `${a.overdue} overdue`, `逾期 ${a.overdue}`)}</span> : null}{a.failed ? <span className="text-warn text-[11.5px] whitespace-nowrap">{L(`ไม่ผ่าน ${a.failed}`, `${a.failed} failed`, `未过 ${a.failed}`)}</span> : null}</button>)}</div>
          </div> : null}
        </div>
      </div>
    </div>);
}
