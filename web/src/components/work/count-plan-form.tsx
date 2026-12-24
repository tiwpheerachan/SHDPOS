"use client";
// =====================================================================
// ฟอร์มตั้งตารางนับสต๊อก (0144) — แบบ "ถามทีละข้อ" ภาษาคน บนลงล่าง
//   1) นับอะไร  2) สาขาไหน  3) บ่อยแค่ไหน  4) เวลาไหน  5) ตั้งชื่อ (ระบบเสนอให้จากคำตอบ แก้ได้)
//   ตั้งค่าเพิ่มเติม (พับไว้): ขอบเขตสินค้า · Cut-off/Freeze · Blind · เกณฑ์นับซ้ำ · บังคับรูป · วันสิ้นสุด · หมายเหตุ
//   ท้ายฟอร์ม: สรุปเป็นประโยคเดียว + 6 รอบถัดไป (กฎเดียวกับ pos_count_generate — lib/count-schedule)
// =====================================================================
import { useMemo, useState } from "react";
import { AlertTriangle, Boxes, ScanLine, Hand, Check, ChevronDown, Search, Lock, Clock, Camera, CalendarClock, X as XIcon } from "lucide-react";
import { CountModePicker } from "@/components/pos/count-guide";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Input, Select, Field, Drawer, Segmented } from "@/components/ui";
import { dayNum, describeSchedule, durationText, endClock, nextOccurrences, WD_EN, WD_TH, WD_ZH, type CountFreq, type SchedulePlan } from "@/lib/count-schedule";

export type Kind = "qty" | "sn" | "choose";
export type Plan = SchedulePlan & {
  id: string; name: string; branch_ids: string[]; branch_names: string[]; count_kind: Kind; scope_type: string; scope: Record<string, string>;
  mode: "freeze" | "cutoff"; blind: boolean; thr: { qty?: number; pct?: number; value?: number; recount_other?: boolean };
  require_photo: boolean; yield_to_sn?: boolean; active: boolean; note: string | null; version: number; editable: boolean;
  next: { starts_at: string; due_at: string } | null; created_by_name: string | null; updated_by_name: string | null; updated_at: string;
};
export type Meta = { branches: { id: string; code: string; name: string; active: boolean; brand_id?: string | null }[]; categories: { id: string; name: string }[]; brands: { id: string; name: string }[] };
type Lx = (th: string, en: string, zh: string) => string;

const BKK = 7 * 3600_000;
const hm = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(11, 16);
const bdate = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(0, 10);

export type Preset = "once" | "daily" | "weekly" | "biweekly" | "monthly" | "custom";
export type Form = {
  id: string | null; version: number | null; name: string; nameTouched: boolean; branch_ids: string[]; count_kind: Kind; scope_type: "full" | "category" | "brand";
  category_id: string; brand_id: string; mode: "freeze" | "cutoff"; blind: boolean; thr_qty: string; thr_pct: string; thr_value: string; recount_other: boolean;
  preset: Preset; freq: CountFreq; every: string; weekdays: number[]; monthdays: number[]; start_date: string; end_date: string; start_time: string; window_min: number;
  require_photo: boolean; yield_to_sn: boolean; note: string;
};
export const blankForm = (today: string): Form => ({
  id: null, version: null, name: "", nameTouched: false, branch_ids: [], count_kind: "qty", scope_type: "full", category_id: "", brand_id: "", mode: "cutoff", blind: true,
  thr_qty: "0", thr_pct: "", thr_value: "", recount_other: true, preset: "daily", freq: "daily", every: "1", weekdays: [1], monthdays: [0], start_date: today, end_date: "",
  start_time: "20:00", window_min: 120, require_photo: false, yield_to_sn: false, note: "",
});
export const presetOf = (freq: CountFreq, every: number): Preset =>
  freq === "daily" && every === 1 ? "daily" : freq === "weekly" && every === 1 ? "weekly" : freq === "weekly" && every === 2 ? "biweekly" : freq === "monthly" && every === 1 ? "monthly" : "custom";
export const planToForm = (p: Plan, copy = false): Form => ({
  id: copy ? null : p.id, version: copy ? null : p.version, name: copy ? `${p.name} (copy)`.slice(0, 120) : p.name, nameTouched: true, branch_ids: [...p.branch_ids], count_kind: p.count_kind,
  scope_type: (["full", "category", "brand"].includes(p.scope_type) ? p.scope_type : "full") as Form["scope_type"], category_id: p.scope?.category_id ?? "", brand_id: p.scope?.brand_id ?? "",
  mode: p.mode, blind: p.blind, thr_qty: String(p.thr?.qty ?? 0), thr_pct: p.thr?.pct ? String(p.thr.pct) : "", thr_value: p.thr?.value ? String(p.thr.value) : "",
  recount_other: p.thr?.recount_other !== false, preset: presetOf(p.freq, p.every), freq: p.freq, every: String(p.every), weekdays: [...p.weekdays], monthdays: [...p.monthdays],
  start_date: p.start_date, end_date: p.end_date ?? "", start_time: p.start_time.slice(0, 5), window_min: p.window_min, require_photo: p.require_photo, yield_to_sn: !!p.yield_to_sn, note: p.note ?? "",
});
export const formSchedule = (f: Form): SchedulePlan => ({
  freq: f.freq, every: Math.max(1, Math.min(52, Number(f.every) || 1)), weekdays: f.weekdays, monthdays: f.monthdays,
  start_date: f.start_date, end_date: f.end_date || null, start_time: f.start_time || "00:00", window_min: f.window_min,
});

export function validate(f: Form, L: Lx): string | null {
  if (!f.branch_ids.length) return L("เลือกสาขาอย่างน้อย 1 สาขา (ข้อ 2)", "Choose at least one branch (question 2)", "请选择门店（第 2 题）");
  const ev = Number(f.every);
  if (!Number.isInteger(ev) || ev < 1 || ev > 52) return L("“ทุกกี่รอบ” ต้องเป็น 1–52", "Repeat every must be 1–52", "间隔须为 1–52");
  if (f.freq === "weekly" && !f.weekdays.length) return L("เลือกวันในสัปดาห์อย่างน้อย 1 วัน (ข้อ 3)", "Pick at least one weekday (question 3)", "请选择星期（第 3 题）");
  if (f.freq === "monthly" && !f.monthdays.length) return L("เลือกวันที่ของเดือนอย่างน้อย 1 วัน (ข้อ 3)", "Pick at least one day of month (question 3)", "请选择日期（第 3 题）");
  if (!f.start_date) return L("กรุณาเลือกวันเริ่มใช้", "Choose a start date", "请选择开始日期");
  if (f.end_date && f.end_date < f.start_date) return L("วันสิ้นสุดต้องไม่ก่อนวันเริ่มใช้", "End date must be after start", "结束日期须晚于开始");
  if (!/^\d{2}:\d{2}$/.test(f.start_time)) return L("กรุณาระบุเวลาเริ่ม (ข้อ 4)", "Enter a start time (question 4)", "请输入开始时间（第 4 题）");
  if (f.window_min < 15 || f.window_min > 10080) return L("ช่วงเวลาที่ต้องเสร็จต้องเป็น 15 นาที – 7 วัน", "Window must be 15 min – 7 days", "时间窗须为 15 分钟–7 天");
  if (f.scope_type === "category" && !f.category_id) return L("กรุณาเลือกหมวดหมู่ (ตั้งค่าเพิ่มเติม)", "Choose a category (more settings)", "请选择品类（更多设置）");
  if (f.scope_type === "brand" && !f.brand_id) return L("กรุณาเลือกแบรนด์ (ตั้งค่าเพิ่มเติม)", "Choose a brand (more settings)", "请选择品牌（更多设置）");
  if (f.name.trim().length < 2) return L("กรุณาตั้งชื่อ (อย่างน้อย 2 ตัวอักษร)", "Enter a name (min 2 chars)", "请输入名称");
  return null;
}

/** ชื่อสั้นของแบบนับ */
export const kindLabel = (k: Kind, L: Lx) => (k === "qty" ? L("นับกล่อง", "Box count", "按箱盘点") : k === "sn" ? L("นับ SN", "SN count", "SN 盘点") : L("ให้พนักงานเลือก", "Staff choose", "员工选择"));
export const KindIcon = ({ k, size = 15 }: { k: Kind | "qty" | "sn"; size?: number }) => (k === "qty" ? <Boxes size={size} /> : k === "sn" ? <ScanLine size={size} /> : <Hand size={size} />);

/** สาขาเป็นคำ: "ทุกสาขา (30)" / "3 สาขา" */
export function branchText(ids: string[], meta: Meta, L: Lx) {
  const act = meta.branches.filter((b) => b.active);
  if (act.length && act.every((b) => ids.includes(b.id))) return L(`ทุกสาขา (${ids.length})`, `All branches (${ids.length})`, `全部门店（${ids.length}）`);
  if (ids.length === 1) return meta.branches.find((b) => b.id === ids[0])?.name ?? L("1 สาขา", "1 branch", "1 个门店");
  return L(`${ids.length} สาขา`, `${ids.length} branches`, `${ids.length} 个门店`);
}

/** ประโยคเดียวของตาราง เช่น "นับกล่อง · ทุกวัน 20:00–22:00 · ทุกสาขา (30)" */
export function planSentence(p: { count_kind: Kind; branch_ids: string[] } & SchedulePlan, meta: Meta, L: Lx) {
  return `${kindLabel(p.count_kind, L)} · ${describeSchedule(p, L)} · ${branchText(p.branch_ids, meta, L)}`;
}

function suggestName(f: Form, meta: Meta, L: Lx) {
  const every = Math.max(1, Number(f.every) || 1);
  const fq = f.preset === "daily" ? L("ประจำวัน", "daily", "每日") : f.preset === "weekly" ? L("ประจำสัปดาห์", "weekly", "每周")
    : f.preset === "biweekly" ? L("ทุก 2 สัปดาห์", "every 2 weeks", "每 2 周") : f.preset === "monthly" ? L("ประจำเดือน", "monthly", "每月")
    : f.freq === "daily" ? L(`ทุก ${every} วัน`, `every ${every} days`, `每 ${every} 天`) : f.freq === "weekly" ? L(`ทุก ${every} สัปดาห์`, `every ${every} weeks`, `每 ${every} 周`) : L(`ทุก ${every} เดือน`, `every ${every} months`, `每 ${every} 个月`);
  const k = f.count_kind === "qty" ? L("นับกล่อง", "Box count", "按箱盘点") : f.count_kind === "sn" ? L("นับ SN", "SN count", "SN 盘点") : L("นับสต๊อก", "Stock count", "盘点");
  const br = f.branch_ids.length ? ` (${branchText(f.branch_ids, meta, L).replace(/\s*\(\d+\)$/, "").replace(/（\d+）$/, "")})` : "";
  return `${k} ${fq}${br}`.slice(0, 120);
}

export function Q({ n, t, sub, done, last, children, "data-guide": guide }: { n: number; t: string; sub?: string; done?: boolean; last?: boolean; children: React.ReactNode; "data-guide"?: string }) {
  return (
    <section data-guide={guide} className="relative space-y-2.5">
      {!last ? <span aria-hidden className={`hidden sm:block absolute left-[15px] top-10 -bottom-7 w-[2px] rounded-full ${done ? "bg-brand/30" : "bg-line"}`} /> : null}
      <div className="flex items-start gap-2.5">
        <span className={`relative w-8 h-8 shrink-0 rounded-full grid place-items-center text-[13px] font-bold transition-colors ${done ? "bg-brand text-brandInk" : "bg-surface border-2 border-line text-muted"}`}>
          {done ? <Check size={15} strokeWidth={3} /> : n}
        </span>
        <div className="min-w-0 pt-1"><h3 className="text-[15px] font-semibold leading-tight">{t}</h3>{sub ? <p className="text-[12px] text-muted mt-0.5">{sub}</p> : null}</div>
      </div>
      <div className="sm:pl-[42px]">{children}</div>
    </section>
  );
}

/** ส่วนที่ตารางทุกชนิดใช้ร่วม (นับสต๊อก · แบบฟอร์มสาขา): สาขาไหน · บ่อยแค่ไหน · เวลาไหน — once = มีตัวเลือก "ครั้งเดียว" */
export type SchedForm = Pick<Form, "branch_ids" | "preset" | "freq" | "every" | "weekdays" | "monthdays" | "start_date" | "end_date" | "start_time" | "window_min">;
export function ScheduleSteps({ f, set, meta, done: d3, once }: { f: SchedForm; set: (p: Partial<SchedForm>) => void; meta: Meta; done: boolean[]; once?: boolean }) {
  const { L } = useI18n();
  const [q, setQ] = useState("");
  const wd = (i: number) => L(WD_TH[i], WD_EN[i], WD_ZH[i]);
  const toggle = (arr: number[], v: number) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].sort((a, b) => a - b));
  // ── สาขา ──
  const active = meta.branches.filter((b) => b.active);
  const allOn = active.length > 0 && active.every((b) => f.branch_ids.includes(b.id));
  const groups = useMemo(() => {
    const bn = new Map(meta.brands.map((b) => [b.id, b.name]));
    const m = new Map<string, { key: string; name: string; ids: string[] }>();
    for (const b of active) {
      const key = b.brand_id && bn.has(b.brand_id) ? b.brand_id : "_";
      const g = m.get(key) ?? { key, name: key === "_" ? L("อื่น ๆ", "Other", "其他") : bn.get(key)!, ids: [] };
      g.ids.push(b.id); m.set(key, g);
    }
    return [...m.values()].sort((a, b) => (a.key === "_" ? 1 : b.key === "_" ? -1 : a.name.localeCompare(b.name)));
  }, [meta]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = meta.branches.filter((b) => (b.active || f.branch_ids.includes(b.id)) && (!q.trim() || `${b.name} ${b.code}`.toLowerCase().includes(q.trim().toLowerCase())));
  const setBranches = (ids: string[]) => set({ branch_ids: [...new Set(ids)] });

  // ── ความถี่ ──
  const PRESETS: { k: Preset; t: string }[] = [
    ...(once ? [{ k: "once" as const, t: L("ครั้งเดียว", "Once", "仅一次") }] : []),
    { k: "daily", t: L("ทุกวัน", "Every day", "每天") }, { k: "weekly", t: L("ทุกสัปดาห์", "Every week", "每周") }, { k: "biweekly", t: L("ทุก 2 สัปดาห์", "Every 2 weeks", "每 2 周") },
    { k: "monthly", t: L("ทุกเดือน", "Every month", "每月") }, { k: "custom", t: L("กำหนดเอง", "Custom", "自定义") },
  ];
  const pickPreset = (k: Preset) => {
    const end = f.preset === "once" ? { end_date: "" } : {}, wds = f.weekdays.length ? f.weekdays : [1], mds = f.monthdays.length ? f.monthdays : [0];
    if (k === "once") set({ preset: k, freq: "daily", every: "1", end_date: f.start_date });
    else if (k === "daily") set({ preset: k, freq: "daily", every: "1", ...end });
    else if (k === "weekly") set({ preset: k, freq: "weekly", every: "1", weekdays: wds, ...end });
    else if (k === "biweekly") set({ preset: k, freq: "weekly", every: "2", weekdays: wds, ...end });
    else if (k === "monthly") set({ preset: k, freq: "monthly", every: "1", monthdays: mds, ...end });
    else set({ preset: k, weekdays: wds, monthdays: mds, ...end });
  };
  const unit = f.freq === "daily" ? L("วัน", "day(s)", "天") : f.freq === "weekly" ? L("สัปดาห์", "week(s)", "周") : L("เดือน", "month(s)", "月");

  // ── เวลา ──
  const untilEnd = (() => { const [h, m] = f.start_time.split(":").map(Number); const left = 1440 - ((h || 0) * 60 + (m || 0)); return left >= 15 ? left : 1440; })();
  const DUR: [number, string][] = [[30, L("30 นาที", "30 min", "30 分钟")], [60, L("1 ชม.", "1 h", "1 小时")], [120, L("2 ชม.", "2 h", "2 小时")], [180, L("3 ชม.", "3 h", "3 小时")],
    [240, L("4 ชม.", "4 h", "4 小时")], [untilEnd, L("ถึงสิ้นวัน", "Until end of day", "至当日结束")], [1440, L("24 ชม.", "24 h", "24 小时")]];
  const TIMES = ["09:00", "10:00", "12:00", "18:00", "20:00", "21:00"];
  const end = endClock(f.start_time, f.window_min || 0);

  const chip = (on: boolean) => `h-10 px-3.5 rounded-xl border text-[13px] font-medium transition-colors ${on ? "bg-brand text-brandInk border-brand" : "border-line bg-surface hover:bg-surface2"}`;
  const pick = (on: boolean) => on ? "bg-brand text-brandInk border-brand" : "border-line hover:bg-surface2";
  return (
    <>
        {/* 2) สาขาไหน */}
        <Q n={2} done={d3[0]} t={L("สาขาไหน", "Which branches", "哪些门店")} sub={L("แต่ละสาขาได้รอบของตัวเอง", "Each branch gets its own rounds", "每个门店独立轮次")} data-guide="count-plan-branches">
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={allOn} onClick={() => setBranches(allOn ? [] : active.map((b) => b.id))} className={chip(allOn)}>
                {allOn ? <Check size={14} className="inline mr-1 -mt-0.5" /> : null}{L(`ทุกสาขา (${active.length})`, `All branches (${active.length})`, `全部门店（${active.length}）`)}
              </button>
              {groups.length > 1 ? groups.map((g) => {
                const n = g.ids.filter((id) => f.branch_ids.includes(id)).length, full = n === g.ids.length;
                return (
                  <button key={g.key} type="button" aria-pressed={full} onClick={() => setBranches(full ? f.branch_ids.filter((id) => !g.ids.includes(id)) : [...f.branch_ids, ...g.ids])}
                    className={`h-10 px-3 rounded-xl border text-[12.5px] transition-colors ${full ? "border-brand bg-brand/10 text-brand font-medium" : n ? "border-brand/50 bg-brand/[0.04]" : "border-line hover:bg-surface2"}`}>
                    {g.name} <span className="text-muted tnum">{n ? `${n}/` : ""}{g.ids.length}</span>
                  </button>
                );
              }) : null}
            </div>
            <div className="rounded-xl border border-line overflow-hidden">
              <div className="flex items-center gap-2 px-3 h-10 border-b border-line bg-surface2/50">
                <Search size={14} className="text-muted shrink-0" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา…", "Search branches…", "搜索门店…")} className="flex-1 min-w-0 bg-transparent outline-none text-[13px]" />
                <span className="text-[12px] text-muted shrink-0 tnum">{L(`เลือก ${f.branch_ids.length}`, `${f.branch_ids.length} picked`, `已选 ${f.branch_ids.length}`)}</span>
                {f.branch_ids.length ? <button type="button" onClick={() => setBranches([])} className="text-[12px] text-brand shrink-0 hover:underline">{L("ล้าง", "Clear", "清空")}</button> : null}
              </div>
              <ul className="max-h-52 overflow-y-auto divide-y divide-line/60">
                {shown.map((b) => {
                  const on = f.branch_ids.includes(b.id);
                  return (
                    <li key={b.id}>
                      <label className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${on ? "bg-brand/[0.04]" : "hover:bg-surface2/60"}`}>
                        <input type="checkbox" checked={on} onChange={() => setBranches(on ? f.branch_ids.filter((x) => x !== b.id) : [...f.branch_ids, b.id])} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />
                        <span className="text-[13px] truncate">{b.name}</span>
                        <span className="ml-auto text-[11px] text-muted shrink-0">{b.code}{b.active ? "" : ` · ${L("ปิดแล้ว", "inactive", "停用")}`}</span>
                      </label>
                    </li>
                  );
                })}
                {!shown.length ? <li className="px-3 py-3 text-[12px] text-muted">{L("ไม่พบสาขา", "No branches found", "未找到门店")}</li> : null}
              </ul>
            </div>
          </div>
        </Q>

        {/* 3) บ่อยแค่ไหน */}
        <Q n={3} done={d3[1]} t={L("บ่อยแค่ไหน", "How often", "多久一次")} data-guide="count-plan-freq">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">{PRESETS.map((p) => <button key={p.k} type="button" aria-pressed={f.preset === p.k} onClick={() => pickPreset(p.k)} className={chip(f.preset === p.k)}>{p.t}</button>)}</div>
            {f.preset === "once" ? <label className="inline-flex items-center gap-2 text-[13px]">{L("ทำวันที่", "On", "日期")}<Input type="date" value={f.start_date} onChange={(e) => set({ start_date: e.target.value, end_date: e.target.value })} className="h-10 w-[170px]" /></label> : null}
            {f.preset === "custom" ? (
              <div className="flex flex-wrap items-center gap-2">
                <Segmented size="sm" value={f.freq} onChange={(v) => set({ freq: v })}
                  options={[{ value: "daily", label: L("รายวัน", "Daily", "每天") }, { value: "weekly", label: L("รายสัปดาห์", "Weekly", "每周") }, { value: "monthly", label: L("รายเดือน", "Monthly", "每月") }]} />
                <span className="text-[13px]">{L("ทุก", "Every", "每")}</span>
                <Input inputMode="numeric" value={f.every} onChange={(e) => set({ every: e.target.value.replace(/\D/g, "").slice(0, 2) })} className="h-9 w-16 text-center" />
                <span className="text-[13px]">{unit}</span>
              </div>
            ) : null}
            {f.freq === "weekly" ? (
              <div className="space-y-1.5">
                <p className="text-[12px] text-muted">{L("วันไหนบ้าง (กดได้หลายวัน)", "Which days (pick several)", "哪几天（可多选）")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} type="button" aria-pressed={f.weekdays.includes(d)} onClick={() => set({ weekdays: toggle(f.weekdays, d) })}
                    className={`transition-colors h-10 min-w-[48px] px-2 rounded-xl border text-[13px] ${pick(f.weekdays.includes(d))}`}>{wd(d)}</button>)}
                  <button type="button" onClick={() => set({ weekdays: [1, 2, 3, 4, 5] })} className="h-10 px-2.5 rounded-xl text-[12px] text-brand hover:bg-surface2">{L("จ.–ศ.", "Mon–Fri", "周一至五")}</button>
                </div>
              </div>
            ) : null}
            {f.freq === "monthly" ? (
              <div className="space-y-1.5">
                <p className="text-[12px] text-muted">{L("วันที่เท่าไร — สิ้นเดือนให้กด “วันสุดท้าย”", "Which date — for month-end use “Last day”", "哪一天 — 月末请选「最后一天」")}</p>
                <div className="grid grid-cols-7 sm:grid-cols-[repeat(11,minmax(0,1fr))] gap-1">
                  <button type="button" aria-pressed={f.monthdays.includes(0)} onClick={() => set({ monthdays: toggle(f.monthdays, 0) })}
                    className={`h-9 col-span-3 sm:col-span-2 rounded-lg border text-[12px] transition-colors ${pick(f.monthdays.includes(0))}`}>{L("วันสุดท้าย", "Last day", "最后一天")}</button>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <button key={d} type="button" aria-pressed={f.monthdays.includes(d)} onClick={() => set({ monthdays: toggle(f.monthdays, d) })}
                    className={`h-9 rounded-lg border text-[12px] tnum transition-colors ${pick(f.monthdays.includes(d))}`}>{d}</button>)}
                </div>
                {f.monthdays.some((d) => d > 28) ? <p className="text-[11px] text-muted">{L("เดือนที่ไม่มีวันที่เลือก (เช่น 31) จะข้ามไป", "Months without that date (e.g. 31) are skipped", "没有该日期的月份将跳过")}</p> : null}
              </div>
            ) : null}
          </div>
        </Q>

        {/* 4) เวลาไหน */}
        <Q n={4} done={d3[2]} t={L("เวลาไหน", "What time", "什么时间")} sub={L("พนักงานเริ่มได้ก่อนเวลาสูงสุด 12 ชม. เริ่มช้าได้แต่ระบบบันทึกว่าช้า", "Staff can start up to 12 h early; starting late is flagged", "员工最多可提前 12 小时开始，迟开始会被标记")} data-guide="count-plan-time">
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block"><span className="block text-[12px] text-muted mb-1">{L("เริ่ม", "Starts", "开始")}</span>
                <Input type="time" value={f.start_time} onChange={(e) => set({ start_time: e.target.value })} className="h-11 w-[130px] text-[15px] font-semibold" /></label>
              <div className="flex flex-wrap gap-1.5 pb-0.5">{TIMES.map((t) => <button key={t} type="button" onClick={() => set({ start_time: t })} className={`transition-colors h-9 px-2.5 rounded-lg border text-[12px] tnum ${pick(f.start_time === t)}`}>{t}</button>)}</div>
            </div>
            <div>
              <p className="text-[12px] text-muted mb-1">{L("ให้เวลาทำนานเท่าไร", "How long to finish", "多长时间内完成")}</p>
              <div className="flex flex-wrap gap-1.5">
                {DUR.map(([m, t], i) => <button key={i} type="button" onClick={() => set({ window_min: m })} className={`transition-colors h-9 px-3 rounded-lg border text-[12.5px] ${pick(f.window_min === m)}`}>{t}</button>)}
              </div>
              <p className="text-[12.5px] mt-2"><Clock size={13} className="inline -mt-0.5 mr-1 text-muted" />{L("ต้องเสร็จภายใน", "Due by", "截止")} <b className="tnum">{end.clock}{end.days ? ` (+${end.days} ${L("วัน", "d", "天")})` : ""}</b> <span className="text-muted">· {durationText(f.window_min || 0, L)}</span></p>
            </div>
            {f.preset !== "once" ? <label className="inline-flex items-center gap-2 text-[12.5px]"><span className="text-muted">{L("เริ่มใช้ตั้งแต่", "Starting from", "开始日期")}</span>
              <Input type="date" value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} className="h-9 w-[160px]" /></label> : null}
          </div>
        </Q>
    </>
  );
}
export function RoundPreview({ preview }: { preview: { date: string; starts_at: string; due_at: string }[] }) {
  const { L } = useI18n();
  return (
    <>
          <p className="text-[11px] text-muted mt-2">{L("6 รอบถัดไป", "Next 6 rounds", "接下来 6 轮")}</p>
          {preview.length ? <ul className="mt-1 flex flex-wrap gap-1.5">
            {preview.map((o) => { const past = Date.parse(o.due_at) < Date.now(); return (
              <li key={`${o.date}|${o.starts_at}|${o.due_at}`} className={`h-8 px-2.5 rounded-lg border text-[12px] tnum inline-flex items-center gap-1.5 ${past ? "text-muted line-through border-line" : "bg-surface border-line"}`}>
                {!past ? <span className="w-1.5 h-1.5 rounded-full bg-brand" /> : null}
                {L(WD_TH[new Date(dayNum(o.date) * 86400_000).getUTCDay()], WD_EN[new Date(dayNum(o.date) * 86400_000).getUTCDay()], WD_ZH[new Date(dayNum(o.date) * 86400_000).getUTCDay()])} {o.date.slice(8, 10)}/{o.date.slice(5, 7)} · {hm(o.starts_at)}–{bdate(o.due_at) !== o.date ? `${bdate(o.due_at).slice(8, 10)}/${bdate(o.due_at).slice(5, 7)} ` : ""}{hm(o.due_at)}
              </li>
            ); })}
          </ul> : <p className="text-[12px] text-muted mt-1">{L("ไม่มีรอบในช่วงที่ตั้ง", "No rounds in this range", "该范围内无轮次")}</p>}
          {preview.some((o) => Date.parse(o.due_at) < Date.now()) ? <p className="text-[11px] text-muted mt-1.5">{L("รอบที่ขีดฆ่าเลยเวลาไปแล้ว ระบบข้ามให้", "Struck-out rounds are already past and will be skipped", "已过时的轮次将被跳过")}</p> : null}
    </>
  );
}

// ════════════════════════════════════════════════════════════════
export function PlanDrawer({ form: f, setForm, meta, today, err, busy, onClose, onSave }: {
  form: Form; setForm: (f: Form | null) => void; meta: Meta; today: string; err: string | null; busy: boolean; onClose: () => void; onSave: () => void;
}) {
  const { L } = useI18n();
  const [more, setMore] = useState(false);
  const set = (p: Partial<Form>) => {
    const n = { ...f, ...p };
    if (!n.nameTouched) n.name = suggestName(n, meta, L);
    setForm(n);
  };
  const sched = formSchedule(f);
  const preview = useMemo(() => (!f.start_date || (f.freq === "weekly" && !f.weekdays.length) || (f.freq === "monthly" && !f.monthdays.length) || !f.window_min) ? [] : nextOccurrences(sched, today > f.start_date ? today : f.start_date, 6),
    [f.freq, f.every, f.weekdays.join(), f.monthdays.join(), f.start_date, f.end_date, f.start_time, f.window_min, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const KINDS: { k: Kind; t: string; d: string }[] = [
    { k: "qty", t: L("นับกล่อง", "Box count", "按箱盘点"), d: L("นับว่าเหลือกี่ชิ้น ไม่ต้องสแกน — เร็ว เหมาะนับทุกวัน", "Count how many are left, no scanning — fast, good for daily checks", "清点剩余数量，无需扫描 — 快速，适合每日") },
    { k: "sn", t: L("นับ SN", "SN count", "SN 盘点"), d: L("สแกน SN ทุกเครื่อง รู้ว่าเครื่องไหนหาย — ละเอียดที่สุด", "Scan every serial to see exactly which unit is missing — most detailed", "逐台扫描 SN，精确到每台 — 最详细") },
    { k: "choose", t: L("ให้พนักงานเลือก", "Let staff choose", "员工选择"), d: L("พนักงานเลือกเองตอนกดเริ่ม ว่าจะนับกล่องหรือ SN", "Staff pick box or SN when they start", "员工开始时自行选择按箱或 SN") },
  ];

  const adv: string[] = [];
  if (f.scope_type !== "full") adv.push(f.scope_type === "category" ? L("เฉพาะหมวด", "One category", "单品类") : L("เฉพาะแบรนด์", "One brand", "单品牌"));
  if (f.mode === "freeze") adv.push(L("ล็อกสต๊อก", "Freeze", "冻结"));
  if (!f.blind) adv.push(L("มีรายการให้ตรวจ", "Guided", "引导盘点"));
  if (f.require_photo) adv.push(L("บังคับรูป", "Photo required", "需拍照"));
  if ((Number(f.thr_qty) || 0) > 0 || f.thr_pct || f.thr_value) adv.push(L("เกณฑ์นับซ้ำ", "Recount rule", "复盘阈值"));
  if (f.end_date) adv.push(L(`ถึง ${f.end_date}`, `until ${f.end_date}`, `至 ${f.end_date}`));
  if (f.note.trim()) adv.push(L("มีหมายเหตุ", "Has note", "有备注"));

  const problem = validate({ ...f, name: f.name || "xx", branch_ids: f.branch_ids.length ? f.branch_ids : ["x"] }, L);
  const doneQ = [true, f.branch_ids.length > 0, !(f.freq === "weekly" && !f.weekdays.length) && !(f.freq === "monthly" && !f.monthdays.length), /^\d{2}:\d{2}$/.test(f.start_time) && f.window_min >= 15, f.name.trim().length >= 2];
  const doneN = doneQ.filter(Boolean).length;

  return (
    <Drawer open onClose={onClose} width="lg" title={f.id ? L("แก้ไขตารางนับ", "Edit count schedule", "编辑盘点计划") : L("ตั้งตารางนับ", "New count schedule", "新建盘点计划")}
      subtitle={L("ตอบ 5 ข้อด้านล่าง แล้วกดบันทึก — รอบที่ยังไม่มีคนเริ่มจะปรับตามทันที", "Answer the 5 questions below and save — unstarted rounds follow right away", "回答以下 5 题后保存 — 未开始的轮次立即更新")}
      footer={<div className="flex items-center gap-2 w-full">
        {err ? <p role="alert" className="text-[12px] text-danger flex items-center gap-1.5 min-w-0"><AlertTriangle size={14} className="shrink-0" /><span className="truncate">{err}</span></p> : null}
        <span className="ml-auto" /><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        <Button variant="primary" loading={busy} onClick={onSave}>{L("บันทึก", "Save", "保存")}</Button>
      </div>}>
      <div className="p-5 space-y-7" data-guide="count-plan-form">
        <div className="rounded-xl border border-line bg-surface2/50 px-3.5 py-2.5 flex items-center gap-3">
          <span className="text-[12px] font-semibold shrink-0">{L(`ตอบแล้ว ${doneN}/5 ข้อ`, `${doneN} of 5 answered`, `已答 ${doneN}/5`)}</span>
          <span className="flex-1 flex gap-1">{doneQ.map((d, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${d ? "bg-brand" : "bg-line"}`} />)}</span>
          {doneN === 5 ? <Check size={16} className="text-ok shrink-0" strokeWidth={3} /> : null}
        </div>
        {/* 1) นับอะไร */}
        <Q n={1} done={doneQ[0]} t={L("นับอะไร", "What to count", "盘点什么")} data-guide="count-plan-kind">
          <div className="grid sm:grid-cols-3 gap-2">
            {KINDS.map((k) => {
              const on = f.count_kind === k.k;
              return (
                <button key={k.k} type="button" aria-pressed={on} onClick={() => set({ count_kind: k.k })}
                  className={`relative text-left rounded-2xl border p-3.5 transition-colors ${on ? "border-brand bg-brand/[0.05] ring-1 ring-brand/30" : "border-line hover:bg-surface2"}`}>
                  <span className={`w-9 h-9 rounded-xl grid place-items-center mb-2 ${k.k === "qty" ? "bg-mint/80" : k.k === "sn" ? "bg-lavender" : "bg-peach/70"} text-ink`}><KindIcon k={k.k} size={18} /></span>
                  {on ? <span className="absolute top-3 right-3 w-5 h-5 rounded-full grid place-items-center bg-brand text-brandInk"><Check size={12} strokeWidth={3} /></span> : null}
                  <p className="text-[14px] font-semibold">{k.t}</p>
                  <p className="text-[11.5px] text-muted mt-0.5 leading-snug">{k.d}</p>
                </button>
              );
            })}
          </div>
          {f.count_kind === "qty" ? <p className="text-[11.5px] text-muted mt-2">{L("สินค้ามี SN ที่นับแบบกล่อง จะเห็นผลต่างแต่ไม่ปรับยอด — ถ้าต่าง ให้ตามด้วยนับ SN", "Serial items in a box count show variance but aren't posted — follow up with an SN count", "按箱盘点的 SN 商品只显示差异不调整 — 有差异请再做 SN 盘点")}</p> : null}
        </Q>

        <ScheduleSteps f={f} set={set} meta={meta} done={doneQ.slice(1, 4)} />

        {/* 5) ตั้งชื่อ */}
        <Q n={5} last done={doneQ[4]} t={L("ตั้งชื่อ", "Name it", "命名")} sub={L("ระบบตั้งให้จากคำตอบด้านบน แก้ได้ — ชื่อนี้ขึ้นบนการ์ดรอบนับที่หน้าร้าน", "Suggested from your answers, editable — shown on the store's round card", "根据上方答案自动生成，可修改 — 显示在门店轮次卡片上")} data-guide="count-plan-name">
          <div className="flex items-center gap-2">
            <Input value={f.name} maxLength={120} onChange={(e) => setForm({ ...f, name: e.target.value, nameTouched: true })} placeholder={L("เช่น นับกล่องประจำวัน", "e.g. Daily box count", "例如 每日按箱盘点")} className="h-11" />
            {f.nameTouched ? <button type="button" onClick={() => setForm({ ...f, nameTouched: false, name: suggestName(f, meta, L) })} className="h-11 px-3 rounded-xl border border-line text-[12px] whitespace-nowrap hover:bg-surface2">{L("ใช้ชื่อแนะนำ", "Use suggestion", "使用建议")}</button> : null}
          </div>
        </Q>

        {/* ตั้งค่าเพิ่มเติม */}
        <div className="rounded-2xl border border-line">
          <button type="button" data-guide="count-plan-more" aria-expanded={more} onClick={() => setMore(!more)} className="w-full flex items-center gap-2 px-4 h-12 text-left">
            <span className="text-[13.5px] font-medium">{L("ตั้งค่าเพิ่มเติม", "More settings", "更多设置")}</span>
            <span className="text-[11.5px] text-muted truncate">{adv.length ? adv.join(" · ") : L("ค่าแนะนำ: ทั้งสาขา · ขายต่อได้ · ไม่เห็นยอด (Blind) · ไม่บังคับรูป", "Defaults: whole branch · cut-off · blind · no photo", "默认：全店 · 不冻结 · 盲盘 · 不强制拍照")}</span>
            <ChevronDown size={16} className={`ml-auto shrink-0 transition ${more ? "rotate-180" : ""}`} />
          </button>
          {more ? (
            <div className="px-4 pb-4 space-y-4 border-t border-line pt-4">
              <div data-guide="count-plan-scope" className="grid sm:grid-cols-2 gap-3">
                <Field label={L("ขอบเขตสินค้า", "Product scope", "商品范围")}>
                  <Segmented size="sm" value={f.scope_type} onChange={(v) => set({ scope_type: v })} options={[{ value: "full", label: L("ทั้งสาขา", "Whole branch", "全店") }, { value: "category", label: L("หมวด", "Category", "品类") }, { value: "brand", label: L("แบรนด์", "Brand", "品牌") }]} />
                </Field>
                {f.scope_type === "category" ? <Field label={L("หมวดหมู่", "Category", "品类")}><Select value={f.category_id} onChange={(e) => set({ category_id: e.target.value })}><option value="">—</option>{meta.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
                  : f.scope_type === "brand" ? <Field label={L("แบรนด์", "Brand", "品牌")}><Select value={f.brand_id} onChange={(e) => set({ brand_id: e.target.value })}><option value="">—</option>{meta.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
                  : <p className="text-[11px] text-muted self-end pb-2">{L("ทั้งสาขา = ทุกสินค้าที่สาขานี้มีสต๊อก/SN", "Whole branch = every product the branch has stock/SN for", "全店 = 该店有库存/SN 的所有商品")}</p>}
              </div>
              <div data-guide="count-plan-mode">
                <p className="text-xs font-medium mb-1.5">{L("ระหว่างนับ ขาย/รับ/โอนได้ไหม", "Sales and movements during the count", "盘点期间能否销售/收货/调拨")}</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {([["cutoff", L("ขายต่อได้ (Cut-off) — แนะนำ", "Cut-off (keep selling) — recommended", "不冻结（Cut-off）— 推荐"), L("ระบบจำยอด ณ วินาทีที่นับแต่ละรายการ ปรับเฉพาะส่วนต่าง", "Qty is captured as each line is counted; only the variance is posted", "按每行盘点时刻截取，只调整差异")],
                    ["freeze", L("ล็อกสต๊อก (Freeze)", "Freeze", "冻结"), L("สินค้าในรอบห้ามขาย/รับ/โอนจนกว่าจะอนุมัติ — แม่นที่สุด", "Items are blocked until approved — most accurate", "审批前禁止销售/收货/调拨 — 最准确")]] as const).map(([k, t, d]) => (
                    <button key={k} type="button" onClick={() => set({ mode: k })} className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${f.mode === k ? "border-brand bg-brand/[0.06] ring-1 ring-brand/30" : "border-line hover:bg-surface2"}`}>
                      <p className="text-[13px] font-medium flex items-center gap-1.5">{k === "freeze" ? <Lock size={14} /> : <Clock size={14} />}{t}</p>
                      <p className="text-[11px] text-muted mt-0.5">{d}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium mb-1.5">{L("โหมดการนับ", "Counting mode", "盘点模式")}</p>
                <div data-guide="count-plan-countmode"><CountModePicker blind={f.blind} onChange={(b) => set({ blind: b })} L={L} /></div>
                <p className="text-[11px] text-muted mt-1">{L("ไม่เห็นยอด = กันนับตามตัวเลข (ตรวจสอบ) · มีรายการให้ตรวจ = เห็นยอดที่ควรมี + SN ที่ต้องเจอ (นับเร็ว ไม่พลาด) · หัวหน้าที่มีสิทธิ์อนุมัติสลับโหมดของรอบได้ระหว่างนับ", "Blind avoids bias (audits) · Guided shows the expected qty and SN checklist (fast, fewer misses) · approvers can switch a round's mode while counting", "盲盘避免偏差 · 引导显示应有数与 SN 清单 · 审批人可在盘点中切换")}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <label data-guide="count-plan-photo" className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 cursor-pointer">
                  <input type="checkbox" checked={f.require_photo} onChange={(e) => set({ require_photo: e.target.checked })} className="mt-0.5 accent-[rgb(var(--c-brand))]" />
                  <span><span className="text-[13px] font-medium flex items-center gap-1.5"><Camera size={14} />{L("ต้องถ่ายรูปหลักฐาน", "Require photo evidence", "需拍照取证")}</span><span className="block text-[11px] text-muted">{L("ต้องแนบรูปอย่างน้อย 1 รูปก่อนส่งตรวจ", "At least 1 photo before submitting", "提交前至少 1 张照片")}</span></span>
                </label>
              </div>
              {f.count_kind === "qty" ? (
                <label data-guide="count-plan-yield" className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 cursor-pointer">
                  <input type="checkbox" checked={f.yield_to_sn} onChange={(e) => set({ yield_to_sn: e.target.checked })} className="mt-0.5 accent-[rgb(var(--c-brand))]" />
                  <span><span className="text-[13px] font-medium">{L("ข้ามรอบนี้ในวันที่มีรอบนับ SN", "Skip on days with an SN round", "有 SN 盘点的日子跳过")}</span><span className="block text-[11px] text-muted">{L("สาขาเดียวกันวันเดียวกันมีรอบนับ SN อยู่แล้ว → ไม่ต้องนับกล่องซ้ำ", "Same branch already has an SN round that day → no separate box count", "同一门店当天已有 SN 盘点 → 不再按箱盘点")}</span></span>
                </label>
              ) : null}
              <div data-guide="count-plan-thr" className="rounded-xl border border-line p-3 space-y-2">
                <p className="text-xs font-medium">{L("ต้องนับซ้ำเมื่อผลต่างเกิน", "Recount when variance exceeds", "差异超过时复盘")}</p>
                <div className="grid grid-cols-3 gap-2">
                  <Field label={L("จำนวน (ชิ้น)", "Qty", "数量")}><Input inputMode="decimal" value={f.thr_qty} onChange={(e) => set({ thr_qty: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
                  <Field label="%"><Input inputMode="decimal" value={f.thr_pct} placeholder={L("ไม่ใช้", "off", "关")} onChange={(e) => set({ thr_pct: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
                  <Field label={L("มูลค่า (บาท)", "Value (฿)", "金额")}><Input inputMode="decimal" value={f.thr_value} placeholder={L("ไม่ใช้", "off", "关")} onChange={(e) => set({ thr_value: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
                </div>
                <p className="text-[11px] text-muted">{L("0 ชิ้น = ต่างแม้ชิ้นเดียวก็นับซ้ำ · SN ไม่ตรงต้องนับซ้ำเสมอ", "0 = any difference triggers a recount · SN mismatches always recount", "0 = 任何差异都复盘 · SN 不符必复盘")}</p>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={f.recount_other} onChange={(e) => set({ recount_other: e.target.checked })} className="accent-[rgb(var(--c-brand))]" />{L("รอบนับซ้ำต้องเป็นพนักงานคนละคน", "Recount by a different person", "复盘须由他人执行")}</label>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label={L("ใช้ถึงวันที่ (ไม่บังคับ)", "Until (optional)", "结束日期（可选）")}><Input type="date" value={f.end_date} min={f.start_date} onChange={(e) => set({ end_date: e.target.value })} /></Field>
                <Field label={L("หมายเหตุถึงพนักงาน (ไม่บังคับ)", "Note to staff (optional)", "给员工的备注")}><Input value={f.note} maxLength={500} onChange={(e) => set({ note: e.target.value })} placeholder={L("เช่น นับห้องสต๊อกก่อน", "e.g. count the stock room first", "例如 先盘仓库")} /></Field>
              </div>
            </div>
          ) : null}
        </div>

        {/* สรุป + 6 รอบถัดไป */}
        <div data-guide="count-plan-preview" className="rounded-2xl bg-surface2/60 border border-line px-4 py-3">
          <p className="text-[11px] font-medium text-brand flex items-center gap-1.5"><CalendarClock size={13} />{L("สรุป", "Summary", "摘要")}</p>
          <p className="text-[14px] font-semibold mt-0.5">{problem && !f.branch_ids.length ? `${kindLabel(f.count_kind, L)} · ${describeSchedule(sched, L)} · ${L("ยังไม่เลือกสาขา", "no branches yet", "未选门店")}` : problem ?? planSentence({ ...sched, count_kind: f.count_kind, branch_ids: f.branch_ids }, meta, L)}</p>
          <RoundPreview preview={preview} />
        </div>
        {err ? <p role="alert" className="text-[12.5px] text-danger flex items-center gap-1.5"><XIcon size={14} />{err}</p> : null}
      </div>
    </Drawer>
  );
}
