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
import { BrandLogo, doneOf, mayAssign, type JBranch, type JBrand } from "./jobs-week";
import { JobBlock, TONES, TONE_VAR, isDone, toneOf, toneText, type Job } from "./jobs-shared";

type Row = { key: string; name: string; sub: string; /** สาขาที่จะใช้เมื่อกดเพิ่มงาน */ branch: string | null; person?: StaffRow; jobs: Job[] };
type Group = { key: string; head: React.ReactNode; name: string; rows: Row[] };
export type AssignInit = { cells: AssignCell[]; /** ยังไม่ได้เลือกสาขา: ตั้งต้นวันไว้ให้ */ days?: string[]; people?: string[] };

export function JobsBoard({ by, start, weeks, jobs, branches, brands, staff, person, all, busy, canAdd, me, open, openDay, openPerson, assign, foot }: {
  by: "branch" | "person"; start: string; weeks: 1 | 2; jobs: Job[]; branches: JBranch[]; brands: JBrand[]; staff: StaffRow[]; /** กรองเฉพาะคน */ person: string[]; all: boolean; busy: boolean; canAdd: boolean; me: string; open: (j: Job) => void; openDay: (d: string) => void; openPerson: (id: string) => void; assign: (x: AssignInit) => void; /** ปุ่มท้ายตาราง */ foot?: React.ReactNode;
}) {
  const L = useL(), today = bkkToday(), days = useMemo(() => Array.from({ length: weeks * 7 }, (_, i) => dayStr(dayNum(start) + i)), [start, weeks]), [shut, setShut] = useState<string[]>([]), [sel, setSel] = useState<Set<string>>(new Set()), [multi, setMulti] = useState(false);
  const drag = useRef<{ r: number; c: number; moved: boolean } | null>(null);
  const groups = useMemo<Group[]>(() => {
    const at = new Map<string, Job[]>(), add = (k: string, j: Job) => { const l = at.get(k); if (l) l.push(j); else at.set(k, [j]); }, sorted = [...jobs].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    if (by === "branch") {
      sorted.forEach((j) => add(j.branch_id, j));
      const m = new Map<string, Row[]>();
      for (const b of branches) { const list = at.get(b.id) ?? []; if (!all && !list.length) continue; const k = b.brand_id ?? b.brands[0] ?? "", more = b.brands.filter((x) => x !== k).map((x) => brands.find((y) => y.id === x)?.name).filter(Boolean), n = staff.filter((p) => p.home === b.id).length; m.set(k, [...(m.get(k) ?? []), { key: b.id, name: b.name, sub: [n ? L(`${n} คน`, `${n} people`, `${n} 人`) : "", more.length ? `+ ${more.join(", ")}` : ""].filter(Boolean).join(" · "), branch: b.id, jobs: list }]); }
      return [...m].map(([k, rows]) => { const x = brands.find((y) => y.id === k) ?? null; return { key: k || "none", rows, name: x?.name ?? L("ยังไม่ระบุแบรนด์", "No brand set", "未设品牌"), head: <BrandLogo b={x} size={30} /> }; }).sort((a, b) => Number(a.key === "none") - Number(b.key === "none") || a.name.localeCompare(b.name));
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
    const out = [...m].map(([k, rows]) => ({ key: k, rows: rows.sort((a, b) => Number(b.key === me) - Number(a.key === me) || a.name.localeCompare(b.name)), name: k === "hq" ? L("ส่วนกลาง (ดูแลทุกสาขา)", "Head office (all branches)", "总部（全部门店）") : k === "out" ? L("นอกสาขาที่เลือก", "Outside selected branches", "所选门店之外") : bn.get(k) ?? "—", head: k === "hq" || k === "out" ? null : <BrandLogo b={brandOf(k)} size={30} /> })).sort((a, b) => Number(a.key === "hq" || a.key === "out") - Number(b.key === "hq" || b.key === "out") || a.name.localeCompare(b.name));
    return none.length && !person.length ? [{ key: "none", name: L("ยังไม่มีคนทำ", "No one assigned", "未分配人员"), head: <span className="w-[30px] h-[30px] grid place-items-center rounded-full bg-surface2 text-muted"><UserPlus size={15} /></span>, rows: [{ key: "none", name: L("รอมอบคน", "Waiting for a person", "待分配"), sub: L(`${none.length} งาน`, `${none.length} tasks`, `${none.length} 项`), branch: null, jobs: none }] }, ...out] : out;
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
  const wide = weeks === 2 ? 124 : 156, monday = (d: string, i: number) => (dow(d) === 1 && i ? "border-l border-l-line" : "");

  return (
    <div>
      <div data-guide="jobs-board" className={`relative overflow-auto max-h-[calc(100dvh-15rem)] min-h-[320px] border-t border-line/70 transition-opacity ${busy ? "opacity-60" : ""}`}>
        <table className="w-full table-fixed text-[13px] border-separate border-spacing-0 select-none" style={{ minWidth: 136 + days.length * wide }}>
          <colgroup><col className="w-[136px] sm:w-[216px]" />{days.map((d) => <col key={d} />)}</colgroup>
          <thead><tr>
            <th scope="col" className="sticky top-0 left-0 z-[4] bg-surface text-left align-bottom font-normal text-[12.5px] text-muted pl-4 sm:pl-6 pr-3 pb-3 border-b border-line/70">{by === "branch" ? L("สาขา", "Branch", "门店") : L("คน", "Person", "人员")}</th>
            {days.map((d, i) => { const p = doneOf(jobs.filter((j) => j.date === d)), now = d === today, w = dow(d); return (
              <th key={d} scope="col" aria-current={now ? "date" : undefined} className={`sticky top-0 z-[3] p-1 font-normal text-left border-b border-line/70 bg-surface ${monday(d, i)}`}>
                <button type="button" data-guide={now ? "jobs-day" : undefined} onClick={() => openDay(d)} aria-label={L(`ดูงานวันที่ ${dayText(d, L)} เสร็จ ${p.done} จาก ${p.all}`, `Open ${dayText(d, L)}, ${p.done} of ${p.all} done`, `查看 ${dayText(d, L)}，完成 ${p.done}/${p.all}`)} className="w-full flex items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-surface2/70 transition-colors">
                  <span className={`grid place-items-center h-9 min-w-[36px] rounded-full text-[19px] leading-none tnum ${now ? "bg-brand text-brandInk font-semibold" : d < today ? "text-muted" : "text-ink font-medium"}`}>{Number(d.slice(8))}</span>
                  <span className="min-w-0 leading-tight"><span className={`block text-[12.5px] ${now ? "font-semibold text-ink" : "text-muted"}`}>{now ? L("วันนี้", "Today", "今天") : L(WD_TH[w], WD_EN[w], WD_ZH[w])}</span>{p.all ? <span className="block text-[11.5px] tnum text-muted">{p.done}/{p.all}</span> : null}</span>
                </button></th>); })}</tr></thead>
          {groups.map((g, gi) => { const js = g.rows.flatMap((r) => r.jobs), p = doneOf(js), hide = shut.includes(g.key); return (
            <tbody key={g.key}>
              <tr><th colSpan={days.length + 1} scope="colgroup" className={`px-0 pb-1.5 text-left font-normal ${gi ? "pt-5" : "pt-3"}`}><button type="button" aria-expanded={!hide} onClick={() => setShut((s) => (hide ? s.filter((y) => y !== g.key) : [...s, g.key]))} className="sticky left-0 inline-flex items-center gap-3 rounded-full pl-4 sm:pl-6 pr-4 py-1 group/head">{g.head}<b className="text-[14.5px] font-semibold">{g.name}</b><span className="text-[12.5px] text-muted tnum">{[by === "branch" ? L(`${g.rows.length} สาขา`, `${g.rows.length} branches`, `${g.rows.length} 家`) : g.key === "none" ? "" : L(`${g.rows.length} คน`, `${g.rows.length} people`, `${g.rows.length} 人`), p.all ? L(`เสร็จ ${p.done}/${p.all}`, `${p.done}/${p.all} done`, `完成 ${p.done}/${p.all}`) : ""].filter(Boolean).join(" · ")}</span><ChevronDown size={15} className={`text-muted transition-transform ${hide ? "-rotate-90" : ""}`} /></button></th></tr>
              {hide ? null : g.rows.map((r) => { const ri = index.get(r.key)!, mine = r.key === me; return (
                <tr key={r.key} className="group/row">
                  <th scope="row" className="sticky left-0 z-[2] text-left font-medium pl-4 sm:pl-6 pr-3 py-3 border-b border-line/50 align-top bg-surface">
                    {r.person ? <button type="button" data-guide="jobs-person" onClick={() => openPerson(r.person!.id)} className="flex items-center gap-2.5 w-full text-left hover:underline underline-offset-2"><Avatar name={r.name} src={r.person.photo} size={34} className="rounded-full" /><span className="min-w-0"><span className="block truncate" translate="no">{r.name}{mine ? <span className="text-muted font-normal"> · {L("ฉัน", "Me", "我")}</span> : null}</span><span className="block text-[12px] font-normal text-muted tnum">{r.sub}</span></span></button>
                      : <><span className="block leading-snug">{r.name}</span>{r.sub ? <span className="block mt-0.5 text-[12px] font-normal text-muted truncate">{r.sub}</span> : null}</>}</th>
                  {days.map((d, ci) => { const list = r.jobs.filter((j) => j.date === d), k = `${r.key}|${d}`, ok = canPick(r, d), on = sel.has(k), label = L(`เพิ่มงานให้ ${r.name} วันที่ ${dayText(d, L)}`, `Add tasks for ${r.name} on ${dayText(d, L)}`, `为 ${r.name} 添加 ${dayText(d, L)} 的任务`); return (
                    <td key={d} onPointerDown={(e) => { if (!ok || multi || e.pointerType !== "mouse" || e.button !== 0 || (e.target as HTMLElement).closest("[data-job]")) return; drag.current = { r: ri, c: ci, moved: false }; }} onPointerEnter={() => over(ri, ci)}
                      className={`group/cell px-1 pt-1.5 pb-0.5 border-b border-line/50 align-top h-[60px] transition-colors ${monday(d, ci)} ${on ? "bg-brand/10" : d === today ? "bg-brand/[.025]" : ""}`}>
                      <div className="flex flex-col gap-1 h-full">
                        {list.map((j) => <JobBlock key={j.key} j={j} open={open} dense={weeks === 2} sub={by === "person" && j.branch_id !== r.person?.home ? j.branch_name : undefined} crew={by === "branch" || j.people.length > 1} />)}
                        {ok ? <button type="button" aria-label={label} aria-pressed={multi ? on : undefined} onClick={(e) => { if (multi) toggle(k); else if (e.detail === 0) assign(toInit([k])); /* คีย์บอร์ด · เมาส์ใช้ pointerup ด้านบน */ }} onPointerUp={(e) => { if (!multi && e.pointerType !== "mouse") assign(toInit([k])); }}
                          className={`flex-1 w-full rounded-xl flex items-center justify-center text-muted transition-opacity focus-visible:opacity-100 hover:bg-surface2 hover:text-ink ${list.length ? "min-h-[14px]" : "min-h-[46px]"} ${multi ? "opacity-100" : "opacity-0 group-hover/cell:opacity-100 [@media(hover:none)]:opacity-50"}`}>{multi ? <CheckSquare size={14} className={on ? "text-brand" : "opacity-40"} /> : <Plus size={list.length ? 12 : 16} />}</button> : null}
                      </div></td>); })}
                </tr>); })}
            </tbody>); })}
          {jobs.length ? <tfoot><tr data-guide="jobs-summary"><th scope="row" className="sticky left-0 bottom-0 z-[4] bg-surface text-left align-middle font-normal text-[12.5px] text-muted pl-4 sm:pl-6 pr-3 py-2.5 border-t border-line/70">{L("เสร็จ / ทั้งหมด", "Done / total", "完成 / 总数")}</th>
            {days.map((d, i) => { const js = jobs.filter((j) => j.date === d && j.phase !== "cancelled"), bare = js.filter((j) => !j.people.length && !isDone(j)).length; return <td key={d} className={`sticky bottom-0 z-[3] bg-surface border-t border-line/70 px-3 py-2.5 align-middle ${monday(d, i)}`}><div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] tnum text-muted">{TONES.map((t) => { const l = js.filter((j) => toneOf(j) === t); return l.length ? <div key={t} className="flex items-center gap-1.5" title={toneText(t, L)}><i aria-hidden className="w-[7px] h-[7px] rounded-full" style={{ background: `rgb(var(${TONE_VAR[t]}))` }} /><span className="sr-only">{toneText(t, L)}</span>{l.filter(isDone).length}/{l.length}</div> : null; })}{bare ? <div className="flex items-center gap-1" title={L("ยังไม่มีคนทำ", "No one assigned", "未分配人员")}><UserPlus size={12} aria-hidden /><span className="sr-only">{L("ยังไม่มีคนทำ", "No one assigned", "未分配人员")}</span>{bare}</div> : null}</div></td>; })}</tr></tfoot> : null}
        </table>
        {groups.length ? null : <p className="px-5 py-16 text-center text-[13.5px] text-muted">{L("ไม่มีงานตามตัวกรองนี้", "No tasks match these filters", "没有符合筛选的任务")}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 sm:px-6 py-3 border-t border-line/70 text-[12.5px] text-muted">
        {TONES.map((t) => <span key={t} className="inline-flex items-center gap-2"><i aria-hidden className="w-2 h-2 rounded-full" style={{ background: `rgb(var(${TONE_VAR[t]}))` }} />{toneText(t, L)}</span>)}
        <span className="sm:ml-auto flex flex-wrap items-center gap-x-3 gap-y-2 [&>*]:shrink-0">{canAdd ? <><span className="hidden lg:inline">{L("ลากคลุมเพื่อเลือกหลายช่องพร้อมกัน", "Drag across cells to select several", "拖动可同时选择多个格子")}</span><button type="button" data-guide="jobs-multi" aria-pressed={multi} onClick={() => { setMulti((v) => !v); setSel(new Set()); }} className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full transition-colors ${multi ? "bg-brand text-brandInk" : "hover:bg-surface2 text-ink"}`}><CheckSquare size={14} />{L("เลือกหลายช่อง", "Select several", "多选")}</button></> : null}{foot}</span>
      </div>
      {sel.size ? <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-6 z-40 flex items-center gap-2 rounded-full bg-surface ring-1 ring-line shadow-pop pl-5 pr-2 py-2 text-[13px]"><span className="tnum">{L(`เลือก ${sel.size} ช่อง`, `${sel.size} cells selected`, `已选 ${sel.size} 格`)}</span><Button size="sm" variant="primary" onClick={() => { const x = toInit(sel); setSel(new Set()); setMulti(false); assign(x); }}><Plus size={14} />{L("เพิ่มงานในช่องที่เลือก", "Add tasks here", "为所选添加任务")}</Button><Button size="icon" variant="ghost" aria-label={L("ยกเลิกการเลือก", "Clear selection", "取消选择")} onClick={() => setSel(new Set())}><X size={14} /></Button></div> : null}
    </div>
  );
}
