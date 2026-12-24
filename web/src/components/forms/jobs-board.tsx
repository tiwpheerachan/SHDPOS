"use client";
// ตารางมอบงานสาขา — แถวเป็นสาขาหรือเป็นคน × 1–2 สัปดาห์ · ลากคลุมหลายช่องแล้วเพิ่มหลายงานพร้อมกัน · สรุปท้ายตารางรายวัน
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckSquare, ChevronDown, Plus, UserPlus, X } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { AssignCell, StaffRow } from "@/lib/jobs";
import { dow } from "@/components/work/count-shared";
import { WD_EN, WD_TH, WD_ZH } from "@/lib/count-schedule";
import { dayText } from "./form-text";
import { BrandLogo, PhaseBar, doneOf, mayAssign, type JBranch, type JBrand } from "./jobs-week";
import { JobBlock, TONES, TONE_VAR, ToneIcon, isDone, toneOf, toneText, type Job } from "./jobs-shared";

type Row = { key: string; name: string; sub: string; /** สาขาที่จะใช้เมื่อกดเพิ่มงาน */ branch: string | null; person?: StaffRow; jobs: Job[] };
type Group = { key: string; head: React.ReactNode; name: string; rows: Row[] };
export type AssignInit = { cells: AssignCell[]; /** ยังไม่ได้เลือกสาขา: ตั้งต้นวันไว้ให้ */ days?: string[]; people?: string[] };

export function JobsBoard({ by, start, weeks, jobs, branches, brands, staff, person, all, busy, canAdd, me, open, openDay, openPerson, assign }: {
  by: "branch" | "person"; start: string; weeks: 1 | 2; jobs: Job[]; branches: JBranch[]; brands: JBrand[]; staff: StaffRow[]; /** กรองเฉพาะคน */ person: string[]; all: boolean; busy: boolean; canAdd: boolean; me: string; open: (j: Job) => void; openDay: (d: string) => void; openPerson: (id: string) => void; assign: (x: AssignInit) => void;
}) {
  const L = useL(), today = bkkToday(), days = useMemo(() => Array.from({ length: weeks * 7 }, (_, i) => dayStr(dayNum(start) + i)), [start, weeks]), [shut, setShut] = useState<string[]>([]), [sel, setSel] = useState<Set<string>>(new Set()), [multi, setMulti] = useState(false);
  const drag = useRef<{ r: number; c: number; moved: boolean } | null>(null);
  const groups = useMemo<Group[]>(() => {
    const at = new Map<string, Job[]>(), add = (k: string, j: Job) => { const l = at.get(k); if (l) l.push(j); else at.set(k, [j]); }, sorted = [...jobs].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    if (by === "branch") {
      sorted.forEach((j) => add(j.branch_id, j));
      const m = new Map<string, Row[]>();
      for (const b of branches) { const list = at.get(b.id) ?? []; if (!all && !list.length) continue; const k = b.brand_id ?? b.brands[0] ?? "", more = b.brands.filter((x) => x !== k).map((x) => brands.find((y) => y.id === x)?.name).filter(Boolean), n = staff.filter((p) => p.home === b.id).length; m.set(k, [...(m.get(k) ?? []), { key: b.id, name: b.name, sub: [n ? L(`${n} คน`, `${n} people`, `${n} 人`) : "", more.length ? `+ ${more.join(", ")}` : ""].filter(Boolean).join(" · "), branch: b.id, jobs: list }]); }
      return [...m].map(([k, rows]) => { const x = brands.find((y) => y.id === k) ?? null; return { key: k || "none", rows, name: x?.name ?? L("ยังไม่ระบุแบรนด์", "No brand set", "未设品牌"), head: <BrandLogo b={x} /> }; }).sort((a, b) => Number(a.key === "none") - Number(b.key === "none") || a.name.localeCompare(b.name));
    }
    const none: Job[] = []; for (const j of sorted) { if (!j.people.length) none.push(j); else for (const p of j.people) add(p.id, j); }
    const okBranch = new Set(branches.map((b) => b.id)), m = new Map<string, Row[]>(), bn = new Map(branches.map((b) => [b.id, b.name])), known = new Set(staff.map((p) => p.id));
    // คนที่มีงานแต่ไม่อยู่ในรายชื่อแล้ว (เช่นลาออก) ยังต้องเห็นงานที่ค้าง
    const extra: StaffRow[] = [...at.keys()].filter((id) => !known.has(id)).map((id) => { const p = sorted.flatMap((j) => j.people).find((x) => x.id === id)!; return { id, name: p.name, role: "", photo: p.photo, home: null, everywhere: false, branches: [] }; });
    for (const p of [...staff, ...extra]) {
      const list = at.get(p.id) ?? [], home = p.home && okBranch.has(p.home) ? p.home : p.branches.find((x) => okBranch.has(x)) ?? null;
      if (person.length ? !person.includes(p.id) : !list.length && (!all || p.everywhere || !home)) continue;
      const k = p.everywhere ? "hq" : home ?? "out"; m.set(k, [...(m.get(k) ?? []), { key: p.id, name: p.name, sub: L(`${doneOf(list).done}/${doneOf(list).all} งาน`, `${doneOf(list).done}/${doneOf(list).all} tasks`, `${doneOf(list).done}/${doneOf(list).all} 项`), branch: home ?? branches[0]?.id ?? null, person: p, jobs: list }]);
    }
    const brandOf = (id: string) => { const b = branches.find((x) => x.id === id); return brands.find((x) => x.id === (b?.brand_id ?? b?.brands[0])) ?? null; };
    const out = [...m].map(([k, rows]) => ({ key: k, rows: rows.sort((a, b) => Number(b.key === me) - Number(a.key === me) || a.name.localeCompare(b.name)), name: k === "hq" ? L("ส่วนกลาง (ดูแลทุกสาขา)", "Head office (all branches)", "总部（全部门店）") : k === "out" ? L("นอกสาขาที่เลือก", "Outside selected branches", "所选门店之外") : bn.get(k) ?? "—", head: k === "hq" || k === "out" ? null : <BrandLogo b={brandOf(k)} /> })).sort((a, b) => Number(a.key === "hq" || a.key === "out") - Number(b.key === "hq" || b.key === "out") || a.name.localeCompare(b.name));
    return none.length && !person.length ? [{ key: "none", name: L("ยังไม่มีคนทำ", "No one assigned", "未分配人员"), head: <UserPlus size={17} className="text-warn" />, rows: [{ key: "none", name: L("รอมอบคน", "Waiting for a person", "待分配"), sub: L(`${none.length} งาน`, `${none.length} tasks`, `${none.length} 项`), branch: null, jobs: none }] }, ...out] : out;
  }, [by, jobs, branches, brands, staff, person, all, me, L]);
  const flat = useMemo(() => groups.filter((g) => !shut.includes(g.key)).flatMap((g) => g.rows), [groups, shut]), index = useMemo(() => new Map(flat.map((r, i) => [r.key, i])), [flat]);
  const canPick = (r: Row | undefined, d: string) => canAdd && !!r?.branch && mayAssign(d, today);
  useEffect(() => { setSel(new Set()); }, [by, start, weeks]);
  const toInit = (keys: Iterable<string>): AssignInit => {
    const cells = new Map<string, AssignCell>(), who = new Set<string>();
    for (const k of keys) { const [row, d] = k.split("|"), r = flat[index.get(row) ?? -1]; if (!r?.branch) continue; cells.set(`${r.branch}|${d}`, { branch_id: r.branch, day: d }); if (r.person) who.add(r.person.id); }
    return { cells: [...cells.values()], people: who.size ? [...who] : undefined };
  };
  useEffect(() => {
    const up = () => { const x = drag.current; drag.current = null; if (!x || x.moved) return; const r = flat[x.r], d = days[x.c]; setSel(new Set()); if (canPick(r, d)) assign(toInit([`${r.key}|${d}`])); };
    window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up);
  }); // ใช้ค่าล่าสุดของแถว/วันทุกครั้ง
  const over = (r: number, c: number) => { const x = drag.current; if (!x || (!x.moved && x.r === r && x.c === c)) return; x.moved = true; const s = new Set<string>(); for (let i = Math.min(x.r, r); i <= Math.max(x.r, r); i++) for (let k = Math.min(x.c, c); k <= Math.max(x.c, c); k++) if (canPick(flat[i], days[k])) s.add(`${flat[i].key}|${days[k]}`); setSel(s); };
  const toggle = (k: string) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const wide = weeks === 2 ? 118 : 148;

  return (
    <div className="space-y-2.5">
      <div data-guide="jobs-board" className={`relative overflow-auto max-h-[calc(100dvh-17rem)] min-h-[320px] rounded-2xl border border-line bg-surface transition-opacity ${busy ? "opacity-60" : ""}`}>
        <table className="w-full table-fixed text-[12.5px] border-separate border-spacing-0 select-none" style={{ minWidth: 190 + days.length * wide }}>
          <colgroup><col style={{ width: 190 }} />{days.map((d) => <col key={d} />)}</colgroup>
          <thead><tr>
            <th scope="col" className="sticky top-0 left-0 z-[4] bg-surface text-left align-bottom font-medium text-muted px-3 pb-2.5 border-b border-line">{by === "branch" ? L("สาขา", "Branch", "门店") : L("คน", "Person", "人员")}</th>
            {days.map((d) => { const js = jobs.filter((j) => j.date === d), p = doneOf(js), now = d === today, w = dow(d); return (
              <th key={d} scope="col" className={`sticky top-0 z-[3] p-0 font-normal text-left border-b border-line ${w === 1 && d !== days[0] ? "border-l-2" : "border-l"} ${now ? "bg-brand text-brandInk" : "bg-surface"}`}>
                <button type="button" data-guide={now ? "jobs-day" : undefined} onClick={() => openDay(d)} aria-label={L(`ดูงานวันที่ ${dayText(d, L)} เสร็จ ${p.done} จาก ${p.all}`, `Open ${dayText(d, L)}, ${p.done} of ${p.all} done`, `查看 ${dayText(d, L)}，完成 ${p.done}/${p.all}`)} className={`w-full px-2.5 pt-2 pb-2 text-left ${now ? "" : "hover:bg-surface2/70"} ${d < today ? "opacity-70" : ""}`}>
                  <span className="flex items-baseline gap-1.5"><span className={`text-[12px] ${now ? "" : w === 0 || w === 6 ? "text-danger/80" : "text-muted"}`}>{L(WD_TH[w], WD_EN[w], WD_ZH[w])}</span><b className="text-[20px] leading-none tnum">{Number(d.slice(8))}</b>{now ? <span className="text-[11.5px]">{L("วันนี้", "Today", "今天")}</span> : null}<span className={`ml-auto text-[11.5px] tnum ${now ? "" : "text-muted"}`}>{p.all ? `${p.done}/${p.all}` : ""}</span></span>
                  <PhaseBar jobs={js} className="h-1 mt-2" />
                </button></th>); })}</tr></thead>
          {groups.map((g) => { const js = g.rows.flatMap((r) => r.jobs), p = doneOf(js), hide = shut.includes(g.key); return (
            <tbody key={g.key}>
              <tr><th colSpan={days.length + 1} scope="colgroup" className="p-0 border-b border-line bg-surface2/60 text-left font-normal"><button type="button" aria-expanded={!hide} onClick={() => setShut((s) => (hide ? s.filter((y) => y !== g.key) : [...s, g.key]))} className="sticky left-0 inline-flex items-center gap-2.5 px-3 py-1.5"><ChevronDown size={14} className={`text-muted transition-transform ${hide ? "-rotate-90" : ""}`} />{g.head}<b className="text-[13px]">{g.name}</b><span className="text-[12px] text-muted">{by === "branch" ? L(`${g.rows.length} สาขา`, `${g.rows.length} branches`, `${g.rows.length} 家`) : g.key === "none" ? "" : L(`${g.rows.length} คน`, `${g.rows.length} people`, `${g.rows.length} 人`)}</span>{p.all ? <span className="text-[12px] tnum text-muted">{L(`เสร็จ ${p.done}/${p.all}`, `${p.done}/${p.all} done`, `完成 ${p.done}/${p.all}`)}</span> : null}</button></th></tr>
              {hide ? null : g.rows.map((r) => { const ri = index.get(r.key)!, mine = r.key === me; return (
                <tr key={r.key}>
                  <th scope="row" className={`sticky left-0 z-[2] text-left font-medium px-3 py-2 border-b border-line align-top ${mine ? "bg-[rgb(var(--c-surface))] shadow-[inset_3px_0_0_rgb(var(--c-brand))]" : "bg-surface"}`}>
                    {r.person ? <button type="button" data-guide="jobs-person" onClick={() => openPerson(r.person!.id)} className="flex items-center gap-2 w-full text-left hover:underline underline-offset-2"><Avatar name={r.name} src={r.person.photo} size={30} /><span className="min-w-0"><span className="block truncate" translate="no">{r.name}{mine ? <span className="text-brand font-normal"> · {L("ฉัน", "Me", "我")}</span> : null}</span><span className="block text-[11.5px] font-normal text-muted tnum">{r.sub}</span></span></button>
                      : <><span className="block leading-snug">{r.name}</span>{r.sub ? <span className="block text-[11.5px] font-normal text-muted truncate">{r.sub}</span> : null}</>}</th>
                  {days.map((d, ci) => { const list = r.jobs.filter((j) => j.date === d), k = `${r.key}|${d}`, ok = canPick(r, d), on = sel.has(k), label = L(`เพิ่มงานให้ ${r.name} วันที่ ${dayText(d, L)}`, `Add tasks for ${r.name} on ${dayText(d, L)}`, `为 ${r.name} 添加 ${dayText(d, L)} 的任务`); return (
                    <td key={d} onPointerDown={(e) => { if (!ok || multi || e.pointerType !== "mouse" || e.button !== 0 || (e.target as HTMLElement).closest("[data-job]")) return; drag.current = { r: ri, c: ci, moved: false }; }} onPointerEnter={() => over(ri, ci)}
                      className={`group/cell p-1 border-b border-line align-top h-[58px] ${dow(d) === 1 && ci ? "border-l-2" : "border-l"} ${on ? "bg-brand/15 shadow-[inset_0_0_0_2px_rgb(var(--c-brand))]" : d === today ? "bg-brand/[.05]" : d < today ? "bg-surface2/30" : ""}`}>
                      <div className="flex flex-col gap-1 h-full">
                        {list.map((j) => <JobBlock key={j.key} j={j} open={open} dense={weeks === 2} sub={by === "person" && j.branch_id !== r.person?.home ? j.branch_name : undefined} crew={by === "branch" || j.people.length > 1} />)}
                        {ok ? <button type="button" aria-label={label} aria-pressed={multi ? on : undefined} onClick={(e) => { if (multi) toggle(k); else if (e.detail === 0) assign(toInit([k])); /* คีย์บอร์ด · เมาส์ใช้ pointerup ด้านบน */ }} onPointerUp={(e) => { if (!multi && e.pointerType !== "mouse") assign(toInit([k])); }}
                          className={`flex-1 w-full rounded-lg border border-dashed flex items-center justify-center gap-1 text-[11.5px] focus-visible:opacity-100 ${list.length ? "min-h-[18px] opacity-0 group-hover/cell:opacity-100 border-brand/50 text-brand" : "min-h-[46px] border-line text-muted/70 hover:border-brand/60 hover:text-brand"} ${multi ? "!opacity-100" : ""}`}>{multi ? <CheckSquare size={13} className={on ? "text-brand" : "opacity-40"} /> : <><Plus size={12} />{list.length || weeks === 2 ? null : L("เพิ่มงาน", "Add", "添加")}</>}</button>
                          : list.length ? null : <span className="m-auto text-muted/40" aria-hidden>–</span>}
                      </div></td>); })}
                </tr>); })}
            </tbody>); })}
          {jobs.length ? <tfoot><tr data-guide="jobs-summary"><th scope="row" className="sticky left-0 bottom-0 z-[4] bg-surface2 text-left align-top font-medium px-3 py-2 border-t border-line">{L("สรุปรายวัน", "Daily summary", "每日汇总")}<span className="block text-[11.5px] font-normal text-muted">{L("เสร็จ / ทั้งหมด", "Done / total", "完成 / 总数")}</span></th>
            {days.map((d) => { const js = jobs.filter((j) => j.date === d && j.phase !== "cancelled"), bare = js.filter((j) => !j.people.length && !isDone(j)).length; return <td key={d} className={`sticky bottom-0 z-[3] bg-surface2 border-t border-line border-l px-2 py-1.5 align-top ${d === today ? "shadow-[inset_0_2px_0_rgb(var(--c-brand))]" : ""}`}><div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11.5px] tnum">{TONES.map((t) => { const l = js.filter((j) => toneOf(j) === t); return l.length ? <div key={t} className="flex items-center gap-1" title={toneText(t, L)}><span style={{ color: `rgb(var(${TONE_VAR[t]}))` }}><ToneIcon t={t} size={12} /></span><span className="sr-only">{toneText(t, L)}</span>{l.filter(isDone).length}/{l.length}</div> : null; })}{bare ? <div className="flex items-center gap-1 text-warn font-medium" title={L("ยังไม่มีคนทำ", "No one assigned", "未分配人员")}><UserPlus size={12} aria-hidden /><span className="sr-only">{L("ยังไม่มีคนทำ", "No one assigned", "未分配人员")}</span>{bare}</div> : null}</div></td>; })}</tr></tfoot> : null}
        </table>
        {groups.length ? null : <p className="px-5 py-12 text-center text-[13.5px] text-muted">{L("ไม่มีงานตามตัวกรองนี้", "No tasks match these filters", "没有符合筛选的任务")}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
        {TONES.map((t) => <span key={t} className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-[4px]" style={{ background: `rgb(var(${TONE_VAR[t]}))` }} />{toneText(t, L)}</span>)}
        {canAdd ? <span className="ml-auto inline-flex items-center gap-3"><span className="hidden md:inline">{L("ลากคลุมเพื่อเลือกหลายช่องพร้อมกัน", "Drag across cells to select several", "拖动可同时选择多个格子")}</span><button type="button" data-guide="jobs-multi" aria-pressed={multi} onClick={() => { setMulti((v) => !v); setSel(new Set()); }} className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border ${multi ? "border-brand bg-brand/10 text-brand" : "border-line hover:bg-surface2"}`}><CheckSquare size={13} />{L("เลือกหลายช่อง", "Select several", "多选")}</button></span> : null}
      </div>
      {sel.size ? <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-6 z-40 flex items-center gap-2 rounded-2xl border border-line bg-surface shadow-pop pl-4 pr-2 py-2 text-[13px]"><span className="tnum">{L(`เลือก ${sel.size} ช่อง`, `${sel.size} cells selected`, `已选 ${sel.size} 格`)}</span><Button size="sm" variant="primary" onClick={() => { const x = toInit(sel); setSel(new Set()); setMulti(false); assign(x); }}><Plus size={14} />{L("เพิ่มงานในช่องที่เลือก", "Add tasks here", "为所选添加任务")}</Button><Button size="icon" variant="ghost" aria-label={L("ยกเลิกการเลือก", "Clear selection", "取消选择")} onClick={() => setSel(new Set())}><X size={14} /></Button></div> : null}
    </div>
  );
}
