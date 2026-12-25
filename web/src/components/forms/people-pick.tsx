"use client";
// เลือกพนักงานหลายคนจากคนที่เข้าถึงสาขา — ใช้ทั้งมอบงานและเลือกคนรับผล
import { useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { worksAt, type StaffRow } from "@/lib/jobs";
import { roleName } from "./access-editor";

/** เลือกคนทำ: คนประจำสาขาก่อน แล้วคนที่ดูแลหลายสาขา แล้วส่วนกลาง */
export function PeoplePick({ staff, branches, value, onChange, blocked, id, prompt }: { staff: StaffRow[]; branches: string[]; value: string[]; onChange: (v: string[]) => void; /** เหตุผลที่เลือกคนนี้ไม่ได้ */ blocked?: (p: StaffRow) => string | null; id?: string; /** ข้อความบนปุ่มตอนยังไม่เลือกใคร */ prompt?: string }) {
  const L = useL(), [open, setOpen] = useState(false), [q, setQ] = useState(""), one = branches.length === 1;
  const list = useMemo(() => staff.filter((p) => branches.some((b) => worksAt(p, b))).map((p) => ({ p, rank: p.everywhere ? 2 : p.home && branches.includes(p.home) ? 0 : 1 })).sort((a, b) => a.rank - b.rank || a.p.name.localeCompare(b.p.name)), [staff, branches]);
  const find = q.trim().toLowerCase(), shown = list.filter((x) => !find || x.p.name.toLowerCase().includes(find)).slice(0, 80), heads = [one ? L("ประจำสาขานี้", "This branch", "本门店") : L("ประจำสาขาที่เลือก", "Selected branches", "所选门店"), L("ดูแลหลายสาขา", "Covers several branches", "负责多家门店"), L("ส่วนกลาง", "Head office", "总部")];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((v) => { const p = staff.find((x) => x.id === v); return <span key={v} className="inline-flex items-center gap-1.5 h-8 rounded-full border border-line bg-surface pl-1 text-[12.5px]"><Avatar name={p?.name ?? "?"} src={p?.photo} size={24} /><span translate="no">{p?.name ?? "—"}</span><button type="button" aria-label={L(`เอา ${p?.name ?? ""} ออก`, `Remove ${p?.name ?? ""}`, `移除 ${p?.name ?? ""}`)} onClick={() => onChange(value.filter((x) => x !== v))} className="h-8 w-7 grid place-items-center text-muted hover:text-ink"><X size={12} /></button></span>; })}
        <button type="button" id={id} aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`inline-flex items-center gap-1 h-8 rounded-full border px-3 text-[12.5px] ${open ? "border-brand text-brand" : value.length ? "border-line text-muted hover:text-ink" : "border-dashed border-brand/60 text-brand"}`}>{open ? <Check size={13} /> : <Plus size={13} />}{open ? L("เลือกเสร็จแล้ว", "Done", "完成") : value.length ? L("เพิ่มคน", "Add", "添加") : prompt ?? L("เลือกคนทำ", "Choose people", "选择人员")}</button>
      </div>
      {open ? <div className="mt-2 rounded-xl border border-line overflow-hidden">
        {list.length > 6 ? <label className="flex items-center gap-2 px-3 h-9 border-b border-line text-muted"><Search size={13} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ", "Search name", "搜索姓名")} aria-label={L("ค้นหาชื่อ", "Search name", "搜索姓名")} className="flex-1 bg-transparent outline-none text-[13px] text-ink" /></label> : null}
        <ul className="max-h-[230px] overflow-y-auto py-1">{shown.map((x, i) => { const why = blocked?.(x.p) ?? null, on = value.includes(x.p.id); return <li key={x.p.id}>{i === 0 || shown[i - 1].rank !== x.rank ? <p className="px-3 pt-2 pb-1 text-[11.5px] text-muted">{heads[x.rank]}</p> : null}
          <button type="button" disabled={!!why} aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== x.p.id) : [...value, x.p.id])} className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left disabled:opacity-50 ${on ? "bg-brand/10" : "hover:bg-surface2"}`}><Avatar name={x.p.name} src={x.p.photo} size={26} /><span className="flex-1 min-w-0"><span className="block truncate text-[13px]" translate="no">{x.p.name}</span><span className="block truncate text-[11.5px] text-muted">{why ?? roleName(x.p.role, L)}</span></span>{on ? <Check size={15} className="text-brand" /> : null}</button></li>; })}
          {shown.length ? null : <li className="px-3 py-4 text-center text-[12.5px] text-muted">{list.length ? L("ไม่พบชื่อนี้", "No match", "未找到") : L("ยังไม่มีพนักงานในสาขานี้", "No staff in this branch yet", "该门店暂无员工")}</li>}</ul></div> : null}
    </div>
  );
}
