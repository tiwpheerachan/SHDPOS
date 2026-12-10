"use client";
// =====================================================================
// ชีตงาน — ตัวเลือกในช่องแบบมีชนิด (ปฏิทิน · เวลา · ตัวเลือกสีแบบ Lark) · หน้าต่างตั้งชนิดคอลัมน์ · หมายเหตุ/ลิงก์
//   แผนภูมิจากช่วงที่เลือก (แท่ง/เส้น/วงกลม) · ตั้งค่าหน้ากระดาษ/พิมพ์ · มุมมองที่บันทึกไว้
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, X, Check, Calendar, Clock, CheckSquare, List, ListChecks, UserRound, Hash, Banknote, Percent, Link2, Star, Gauge, Mail, Phone, CalendarClock } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { dateFromSerial, serialFromDate, type ChartDef, type ColKind, type SelectOpt, type TypeDef } from "@/lib/sheets/model";
import { OPT_COLORS, optStyle, parseTyped } from "@/lib/sheets/typed";
import { editDist } from "@/lib/sheets/template-lint";

const inputCls = "h-8 w-full rounded-lg border border-line bg-surface px-2 text-[12.5px]";
const MON_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const MON_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function Pop({ x, y, w = 280, onClose, children, guide }: { x: number; y: number; w?: number; onClose: () => void; children: React.ReactNode; guide?: string }) {
  // Esc ปิดได้แม้โฟกัสไม่อยู่ในกล่อง (เช่น ปฏิทินที่ไม่มีช่องพิมพ์)
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  const left = Math.max(8, Math.min(x, (typeof window !== "undefined" ? window.innerWidth : 1200) - w - 8)), top = Math.max(8, Math.min(y, (typeof window !== "undefined" ? window.innerHeight : 800) - 360));
  return <><div className="fixed inset-0 z-[90]" onMouseDown={onClose} /><div data-guide={guide} role="dialog" style={{ left, top, width: w }} className="fixed z-[91] rounded-xl border border-line bg-surface shadow-pop p-2 text-[12.5px]" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>{children}</div></>;
}

/** ISO/ข้อความวันที่ (เช่น "2026-12-01" ที่อยู่ในไฟล์เก่า) → serial — ใช้เปิดปฏิทินที่วันเดิม + แสดงผลแบบ วว/ดด/ปปปป */
export function isoToSerial(v: unknown): number | null {
  const m = typeof v === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim()) : null;
  return m ? Math.floor(serialFromDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])))) : null;
}
const WD_TH = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."], MON_S_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** ปฏิทิน (ช่องวันที่ทุกชีต): พิมพ์วันที่ได้ (31/12/2569 · 31/12/2026 · 31 ธ.ค. 69 · ISO · เลขไทย) + ตัวอย่างผล · กดชื่อเดือน/ปี → ตารางเดือน / ตารางปี (พ.ศ.) · ปุ่มลัด
 *  PageUp/PageDown = เดือน · Shift+PageUp/PageDown = ปี · pair = วันเริ่มของแถว (ช่องวันสิ้นสุด: วันก่อนวันเริ่มกดไม่ได้ + ปุ่ม +7 วัน/+1 เดือน/สิ้นเดือนของวันเริ่ม) */
export function DatePicker({ x, y, value, withTime, be, pair, onPick, onClose }: { x: number; y: number; value: number | null; withTime?: boolean; be?: boolean; pair?: number | null; onPick: (v: number | null) => void; onClose: () => void }) {
  const { L, locale } = useI18n();
  const showBE = !!be || locale === "th";
  const d0 = value != null && Number.isFinite(value) ? dateFromSerial(value) : pair != null ? dateFromSerial(pair) : new Date(Date.now() + 7 * 3600_000);
  const [ym, setYm] = useState({ y: d0.getUTCFullYear(), m: d0.getUTCMonth() });
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const [decade, setDecade] = useState(Math.floor(d0.getUTCFullYear() / 12) * 12);
  const [txt, setTxt] = useState("");
  const [time, setTime] = useState(value != null ? `${String(d0.getUTCHours()).padStart(2, "0")}:${String(d0.getUTCMinutes()).padStart(2, "0")}` : "09:00");
  const first = new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay(), days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const sel = value != null ? Math.floor(value) : null, todayD = new Date(Date.now() + 7 * 3600_000), today = Math.floor(serialFromDate(todayD));
  const ser = (y0: number, m0: number, d: number) => Math.floor(serialFromDate(new Date(Date.UTC(y0, m0, d))));
  const withT = (s: number) => { if (!withTime) return s; const [h, mi] = time.split(":").map(Number); return s + ((h || 0) * 60 + (mi || 0)) / 1440; };
  const pickS = (s: number) => onPick(withT(s));
  const wk = locale === "th" ? ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"] : locale === "zh" ? ["日", "一", "二", "三", "四", "五", "六"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const monS = (m: number) => (locale === "th" ? MON_S_TH[m] : MON_EN[m].slice(0, 3));
  const yl = (y0: number) => (showBE ? y0 + 543 : y0);
  const mv = (k: number) => setYm((p) => { const t = p.m + k; return { y: p.y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; });
  const long = (s: number) => { const d = dateFromSerial(s); return locale === "th" ? `${WD_TH[d.getUTCDay()]} ${d.getUTCDate()} ${MON_S_TH[d.getUTCMonth()]} ${yl(d.getUTCFullYear())}` : `${d.getUTCDate()} ${MON_EN[d.getUTCMonth()].slice(0, 3)} ${yl(d.getUTCFullYear())}`; };
  // พิมพ์วันที่ → ตัวอ่านเดียวกับช่อง (parseTyped)
  const typed = useMemo(() => { if (!txt.trim()) return null; const r = parseTyped({ t: "date", be }, txt); return "cell" in r && r.cell && typeof r.cell.v === "number" ? Math.floor(r.cell.v) : "bad"; }, [txt, be]);
  const before = (s: number) => pair != null && s < Math.floor(pair);
  const tY = todayD.getUTCFullYear(), tM = todayD.getUTCMonth();
  const chips: [string, number][] = [
    [L("วันนี้", "Today", "今天"), today], [L("ต้นเดือนนี้", "1st this month", "本月初"), ser(tY, tM, 1)], [L("สิ้นเดือนนี้", "End of month", "本月末"), ser(tY, tM + 1, 0)],
    [L("ต้นเดือนหน้า", "1st next month", "下月初"), ser(tY, tM + 1, 1)], [L("สิ้นเดือนหน้า", "End next month", "下月末"), ser(tY, tM + 2, 0)],
  ];
  if (pair != null) { const p = dateFromSerial(pair), py = p.getUTCFullYear(), pm = p.getUTCMonth(), pd = p.getUTCDate(); chips.unshift([L("+7 วัน", "+7 days", "+7天"), Math.floor(pair) + 7], [L("+1 เดือน", "+1 month", "+1个月"), ser(py, pm + 1, pd) - 1], [L("สิ้นเดือนของวันเริ่ม", "End of start's month", "开始月末"), ser(py, pm + 1, 0)]); }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); const k = e.key === "PageUp" ? -1 : 1; mv(e.shiftKey ? 12 * k : k); setView("days"); }
  };
  const yearsOpts = Array.from({ length: 21 }, (_, i) => ym.y - 10 + i);
  return (
    <Pop x={x} y={y} w={292} onClose={onClose} guide="sheet-date-picker">
      <div onKeyDown={key}>
        <input autoFocus data-guide="sheet-date-typed" aria-label={L("พิมพ์วันที่", "Type a date", "输入日期")} value={txt} onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && typeof typed === "number" && !before(typed)) { e.preventDefault(); pickS(typed); } else if (e.key === "Escape") onClose(); else if (e.key !== "PageUp" && e.key !== "PageDown") e.stopPropagation(); }}
          placeholder={showBE ? L("พิมพ์ เช่น 31/12/2569 · 31 ธ.ค. 69", "Type e.g. 31/12/2569", "输入如 31/12/2569") : "31/12/2026"} className={inputCls} />
        {txt.trim() ? <p className={`mt-0.5 text-[11.5px] ${typed === "bad" || (typeof typed === "number" && before(typed)) ? "text-danger" : "text-ok"}`}>{typed === "bad" ? L("อ่านไม่ได้ — ลอง 31/12/2569", "Can't read — try 31/12/2569", "无法识别") : typeof typed === "number" ? `= ${long(typed)}${before(typed) ? L(" (ก่อนวันเริ่ม)", " (before start)", "（早于开始）") : L(" · Enter เพื่อเลือก", " · Enter to pick", " · 回车选择")}` : ""}</p> : null}
        <div className="flex items-center gap-1 my-1">
          <button type="button" aria-label="prev" onClick={() => (view === "years" ? setDecade((d) => d - 12) : view === "months" ? setYm((p) => ({ ...p, y: p.y - 1 })) : mv(-1))} className="p-1 rounded hover:bg-surface2"><ChevronLeft size={14} /></button>
          <button type="button" data-guide="sheet-date-title" onClick={() => setView((v) => (v === "days" ? "months" : v === "months" ? "years" : "days"))} className="flex-1 h-7 rounded-md hover:bg-surface2 font-semibold text-[13px]">
            {view === "years" ? `${yl(decade)} – ${yl(decade + 11)}` : view === "months" ? `${yl(ym.y)}` : `${locale === "th" ? MON_TH[ym.m] : MON_EN[ym.m]} ${yl(ym.y)}`}</button>
          <select aria-label={L("ปี", "Year", "年")} value={ym.y} onChange={(e) => setYm((p) => ({ ...p, y: Number(e.target.value) }))} className="h-7 rounded-md border border-line bg-surface px-1 text-[12px]">
            {yearsOpts.map((y0) => <option key={y0} value={y0}>{yl(y0)}</option>)}</select>
          <button type="button" aria-label="next" onClick={() => (view === "years" ? setDecade((d) => d + 12) : view === "months" ? setYm((p) => ({ ...p, y: p.y + 1 })) : mv(1))} className="p-1 rounded hover:bg-surface2"><ChevronRight size={14} /></button>
        </div>
        {view === "months" ? <div data-guide="sheet-date-months" className="grid grid-cols-3 gap-1">{Array.from({ length: 12 }, (_, m) => <button type="button" key={m} onClick={() => { setYm((p) => ({ ...p, m })); setView("days"); }} className={`h-9 rounded-md text-[12.5px] ${m === ym.m ? "bg-brand text-white" : m === tM && ym.y === tY ? "ring-1 ring-brand text-brand" : "hover:bg-surface2"}`}>{monS(m)}</button>)}</div>
          : view === "years" ? <div data-guide="sheet-date-years" className="grid grid-cols-3 gap-1">{Array.from({ length: 12 }, (_, i) => decade + i).map((y0) => <button type="button" key={y0} onClick={() => { setYm((p) => ({ ...p, y: y0 })); setView("months"); }} className={`h-9 rounded-md text-[12.5px] ${y0 === ym.y ? "bg-brand text-white" : y0 === tY ? "ring-1 ring-brand text-brand" : "hover:bg-surface2"}`}>{yl(y0)}{showBE ? <span className="block text-[9.5px] opacity-60 leading-none">{y0}</span> : null}</button>)}</div>
          : <div className="grid grid-cols-7 gap-0.5 text-center">
            {wk.map((w) => <span key={w} className="text-[10.5px] text-muted py-0.5">{w}</span>)}
            {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
            {Array.from({ length: days }, (_, i) => { const s = ser(ym.y, ym.m, i + 1); const off = before(s); return <button type="button" key={i} disabled={off} title={off ? L("ก่อนวันเริ่ม", "Before the start date", "早于开始日期") : long(s)} onClick={() => pickS(s)} className={`h-7 rounded-md text-[12px] ${s === sel ? "bg-brand text-white" : s === today ? "ring-1 ring-brand text-brand" : off ? "text-muted/40 line-through cursor-not-allowed" : pair != null && s === Math.floor(pair) ? "bg-brand/15" : "hover:bg-surface2"}`}>{i + 1}</button>; })}
          </div>}
        <div data-guide="sheet-date-chips" className="mt-2 flex flex-wrap gap-1">{chips.map(([lab, s]) => <button type="button" key={lab} disabled={before(s)} onClick={() => pickS(s)} title={long(s)} className="h-6 px-2 rounded-full border border-line text-[11px] hover:border-brand/50 hover:text-brand disabled:opacity-40">{lab}</button>)}</div>
        {withTime ? <label className="mt-2 flex items-center gap-2"><Clock size={13} className="text-muted" /><input type="time" aria-label={L("เวลา", "Time", "时间")} value={time} onChange={(e) => setTime(e.target.value)} className="h-7 flex-1 rounded-md border border-line bg-surface px-1" /></label> : null}
        <div className="mt-2 flex justify-between items-center"><Button size="sm" variant="ghost" onClick={() => onPick(null)}>{L("ล้าง", "Clear", "清除")}</Button><span className="text-[10.5px] text-muted">{L("PgUp/PgDn = เดือน · Shift = ปี", "PgUp/PgDn = month · Shift = year", "PgUp/PgDn=月 · Shift=年")}</span></div>
      </div>
    </Pop>
  );
}
/** เลือกเวลา (ทุก 15 นาที + พิมพ์เอง) */
export function TimePicker({ x, y, value, onPick, onClose }: { x: number; y: number; value: number | null; onPick: (v: number | null) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [t, setT] = useState(value != null ? (() => { const m = Math.round((value - Math.floor(value)) * 1440); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; })() : "");
  const slots = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);
  const go = (s: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim()); if (!m) return; onPick((+m[1] * 60 + +m[2]) / 1440); };
  return (
    <Pop x={x} y={y} w={180} onClose={onClose} guide="sheet-time-picker">
      <input autoFocus aria-label={L("เวลา", "Time", "时间")} value={t} placeholder="13:30" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(t); }} className={inputCls} />
      <div className="mt-1 max-h-56 overflow-y-auto flex flex-col">{slots.filter((s) => !t || s.startsWith(t.slice(0, 2))).map((s) => <button type="button" key={s} onClick={() => go(s)} className={`text-left px-2 py-1 rounded font-mono ${s === t ? "bg-brand/12 text-brand" : "hover:bg-surface2"}`}>{s}</button>)}</div>
      <Button size="sm" variant="ghost" onClick={() => onPick(null)}>{L("ล้าง", "Clear", "清除")}</Button>
    </Pop>
  );
}
export function OptChip({ opts, v, i = 0 }: { opts?: SelectOpt[]; v: string; i?: number }) {
  const s = optStyle(opts, v, i);
  return <span className="inline-flex items-center h-[19px] px-2 rounded-full text-[11.5px] leading-none whitespace-nowrap max-w-full truncate" style={{ background: s.bg, color: s.fg }}>{v}</span>;
}
/** ตัวเลือกเดียว/หลายตัวเลือก แบบ Lark (ใช้ร่วมกับรายการของ \"ตรวจสอบข้อมูล\") */
export function SelectPicker({ x, y, q0, opts, value, multi, canAdd, lockReason, onPick, onAddOpt, onClose }: { x: number; y: number; q0?: string; opts: SelectOpt[]; value: string[]; multi: boolean; canAdd: boolean; lockReason?: string; onPick: (v: string[]) => void; onAddOpt?: (o: SelectOpt) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [q, setQ] = useState(q0 ?? ""), [cur, setCur] = useState<string[]>(value), [hi, setHi] = useState(0);
  const list0 = opts.filter((o) => !q || o.v.toLowerCase().includes(q.toLowerCase()));
  // ไม่พบ → เสนอตัวเลือกที่สะกดใกล้ที่สุด (เช่น "ของแถท" → "ของแถม")
  const list = list0.length || !q.trim() ? list0 : opts.map((o) => ({ o, d: editDist(q.trim().toLowerCase(), o.v.toLowerCase(), 4) })).filter((x) => x.d <= Math.max(2, Math.floor(q.trim().length / 3))).sort((a, z) => a.d - z.d).slice(0, 3).map((x) => x.o);
  const toggle = (v: string) => { if (!multi) { onPick([v]); return; } setCur((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v])); };
  const exact = opts.some((o) => o.v.toLowerCase() === q.trim().toLowerCase());
  return (
    <Pop x={x} y={y} w={260} onClose={() => (multi ? onPick(cur) : onClose())} guide="sheet-select-picker">
      {multi && cur.length ? <div className="flex flex-wrap gap-1 mb-1.5">{cur.map((v) => <span key={v} className="inline-flex items-center gap-0.5"><OptChip opts={opts} v={v} /><button type="button" aria-label="remove" onClick={() => toggle(v)} className="text-muted"><X size={11} /></button></span>)}</div> : null}
      <input autoFocus aria-label={L("ค้นหาตัวเลือก", "Search options", "搜索选项")} value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder={L("ค้นหา หรือพิมพ์ตัวเลือกใหม่", "Search or type a new option", "搜索或输入新选项")}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(list.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } else if (e.key === "Enter") { e.preventDefault(); if (list[hi]) toggle(list[hi].v); else if (canAdd && q.trim() && onAddOpt) { const o = { v: q.trim(), c: OPT_COLORS[opts.length % OPT_COLORS.length] }; onAddOpt(o); toggle(o.v); setQ(""); } } else if (e.key === "Escape") { e.preventDefault(); if (multi) onPick(cur); else onClose(); } }}
        className={inputCls} />
      <div role="listbox" className="mt-1 max-h-56 overflow-y-auto flex flex-col">
        {list.map((o, i) => <button type="button" role="option" aria-selected={cur.includes(o.v)} key={o.v} onMouseEnter={() => setHi(i)} onClick={() => toggle(o.v)} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-left ${i === hi ? "bg-surface2" : ""}`}>
          {multi ? <span className={`h-3.5 w-3.5 rounded border grid place-items-center ${cur.includes(o.v) ? "bg-brand border-brand text-white" : "border-line"}`}>{cur.includes(o.v) ? <Check size={10} /> : null}</span> : null}<OptChip opts={opts} v={o.v} i={i} /></button>)}
        {canAdd && q.trim() && !exact && onAddOpt ? <button type="button" onClick={() => { const o = { v: q.trim(), c: OPT_COLORS[opts.length % OPT_COLORS.length] }; onAddOpt(o); toggle(o.v); setQ(""); }} className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-brand hover:bg-surface2"><Plus size={12} />{L(`เพิ่มตัวเลือก "${q.trim()}"`, `Add option "${q.trim()}"`, `添加选项“${q.trim()}”`)}</button> : null}
        {!canAdd && lockReason && q.trim() && !exact ? <span title={lockReason} aria-disabled="true" className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg text-muted opacity-70 cursor-not-allowed"><Plus size={12} className="mt-0.5 shrink-0" /><span><b className="font-medium">{L(`เพิ่ม "${q.trim()}" ไม่ได้`, `Can't add "${q.trim()}"`, `无法添加“${q.trim()}”`)}</b><span className="block text-[11px]">{lockReason}</span></span></span> : null}
        {!list.length && !(canAdd && q.trim()) && !lockReason ? <p className="px-2 py-1.5 text-muted">{L("ไม่มีตัวเลือก", "No options", "无选项")}</p> : null}
      </div>
      <div className="flex justify-between pt-1.5 mt-1 border-t border-line"><Button size="sm" variant="ghost" onClick={() => onPick([])}>{L("ล้าง", "Clear", "清除")}</Button>{multi ? <Button size="sm" variant="primary" onClick={() => onPick(cur)}>{L("เสร็จ", "Done", "完成")}</Button> : null}</div>
    </Pop>
  );
}

// ═══ ตั้งชนิดคอลัมน์ / ช่วง ═══
export const KIND_META: { t: ColKind; icon: React.ReactNode; th: string; en: string; zh: string }[] = [
  { t: "date", icon: <Calendar size={15} />, th: "วันที่", en: "Date", zh: "日期" }, { t: "time", icon: <Clock size={15} />, th: "เวลา", en: "Time", zh: "时间" }, { t: "datetime", icon: <CalendarClock size={15} />, th: "วันที่ + เวลา", en: "Date & time", zh: "日期时间" },
  { t: "check", icon: <CheckSquare size={15} />, th: "ถูก/ผิด (ช่องติ๊ก)", en: "Checkbox", zh: "复选框" }, { t: "select", icon: <List size={15} />, th: "ตัวเลือกเดียว", en: "Single select", zh: "单选" }, { t: "multi", icon: <ListChecks size={15} />, th: "หลายตัวเลือก", en: "Multiple select", zh: "多选" },
  { t: "person", icon: <UserRound size={15} />, th: "บุคคล", en: "Person", zh: "人员" }, { t: "number", icon: <Hash size={15} />, th: "ตัวเลข", en: "Number", zh: "数字" }, { t: "money", icon: <Banknote size={15} />, th: "เงิน (฿)", en: "Currency (฿)", zh: "货币 (฿)" },
  { t: "percent", icon: <Percent size={15} />, th: "เปอร์เซ็นต์", en: "Percent", zh: "百分比" }, { t: "progress", icon: <Gauge size={15} />, th: "ความคืบหน้า", en: "Progress", zh: "进度" }, { t: "rating", icon: <Star size={15} />, th: "คะแนนดาว 1–5", en: "Rating 1–5", zh: "评分 1–5" },
  { t: "url", icon: <Link2 size={15} />, th: "ลิงก์ URL", en: "URL", zh: "链接" }, { t: "email", icon: <Mail size={15} />, th: "อีเมล", en: "Email", zh: "邮箱" }, { t: "phone", icon: <Phone size={15} />, th: "เบอร์โทร", en: "Phone", zh: "电话" },
];
export function TypeDialog({ init, scopeLabel, onApply, onClear, onClose }: { init?: TypeDef; scopeLabel: string; onApply: (d: TypeDef) => void; onClear: () => void; onClose: () => void }) {
  const { L } = useI18n();
  const [d, setD] = useState<TypeDef>(init ?? { t: "select", opts: [{ v: "ยังไม่เริ่ม", c: OPT_COLORS[8] }, { v: "กำลังทำ", c: OPT_COLORS[2] }, { v: "เสร็จแล้ว", c: OPT_COLORS[1] }] });
  const opts = d.opts ?? [];
  const setOpts = (o: SelectOpt[]) => setD({ ...d, opts: o });
  return (
    <Modal open onClose={onClose} size="lg" title={L("ชนิดของช่อง", "Field type", "字段类型")}
      footer={<><Button variant="ghost" onClick={onClear}>{L("เอาชนิดออก", "Remove type", "移除类型")}</Button><span className="flex-1" /><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" data-guide="sheet-type-ok" onClick={() => onApply(d.t === "select" || d.t === "multi" ? { ...d, opts: opts.filter((o) => o.v.trim()) } : { t: d.t, ...(d.be ? { be: true } : {}) })}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <p className="text-[12px] text-muted mb-2">{L(`ใช้กับ: ${scopeLabel} · แถวหัวตารางไม่ถูกบังคับ · ค่าเดิมยังอยู่`, `Applies to: ${scopeLabel} · header rows are left alone · existing values are kept`, `应用于：${scopeLabel} · 标题行不受影响 · 原值保留`)}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-3">{KIND_META.map((k) => <button type="button" key={k.t} onClick={() => setD({ ...d, t: k.t })} className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-[12.5px] ${d.t === k.t ? "border-brand bg-brand/10 text-brand" : "border-line hover:bg-surface2"}`}>{k.icon}{L(k.th, k.en, k.zh)}</button>)}</div>
      {d.t === "select" || d.t === "multi" ? <div className="space-y-1.5">
        <span className="block text-[11.5px] text-muted">{L("ตัวเลือก (กดสีเพื่อเปลี่ยน)", "Options (click a colour to change)", "选项（点击颜色更改）")}</span>
        {opts.map((o, i) => <div key={i} className="flex items-center gap-2">
          <span className="flex gap-0.5">{OPT_COLORS.map((c) => <button type="button" key={c} aria-label={c} onClick={() => setOpts(opts.map((x, j) => (j === i ? { ...x, c } : x)))} className={`h-4 w-4 rounded-full border ${o.c === c ? "border-ink" : "border-transparent"}`} style={{ background: c }} />)}</span>
          <input aria-label={L("ตัวเลือก", "Option", "选项")} value={o.v} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} className={inputCls} />
          <button type="button" aria-label="delete" onClick={() => setOpts(opts.filter((_, j) => j !== i))} className="p-1 text-danger"><Trash2 size={13} /></button>
        </div>)}
        <Button size="sm" variant="soft" onClick={() => setOpts([...opts, { v: "", c: OPT_COLORS[opts.length % OPT_COLORS.length] }])}><Plus size={13} />{L("เพิ่มตัวเลือก", "Add option", "添加选项")}</Button>
      </div> : null}
      {d.t === "date" || d.t === "datetime" ? <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={!!d.be} onChange={(e) => setD({ ...d, be: e.target.checked || undefined })} />{L("แสดงปี พ.ศ. (ค่าจริงยังเป็นวันที่สากล ใช้กับสูตรวันที่ได้)", "Show Buddhist-era year (values stay standard dates for formulas)", "显示佛历年份（值仍为标准日期）")}</label> : null}
    </Modal>
  );
}

/** หมายเหตุ / ลิงก์ ของช่อง */
export function TextPromptDialog({ title, label, init, multiline, onSave, onClose, onRemove }: { title: string; label: string; init: string; multiline?: boolean; onSave: (v: string) => void; onClose: () => void; onRemove?: () => void }) {
  const { L } = useI18n();
  const [v, setV] = useState(init);
  return (
    <Modal open onClose={onClose} size="sm" title={title} footer={<>{onRemove ? <Button variant="ghost" onClick={onRemove}>{L("ลบ", "Remove", "删除")}</Button> : null}<span className="flex-1" /><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onSave(v)}>{L("บันทึก", "Save", "保存")}</Button></>}>
      <label className="block"><span className="block text-[11.5px] text-muted mb-1">{label}</span>{multiline ? <textarea autoFocus aria-label={label} value={v} onChange={(e) => setV(e.target.value)} className="w-full min-h-[100px] rounded-lg border border-line bg-surface p-2 text-[12.5px]" /> : <input autoFocus aria-label={label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onSave(v); }} className={inputCls} />}</label>
    </Modal>
  );
}

// ═══ แผนภูมิ (SVG ล้วน) ═══
const SERIES = ["#4472c4", "#ed7d31", "#a5a5a5", "#ffc000", "#5b9bd5", "#70ad47", "#7950d8"];
export function ChartBox({ chart, data, onRemove, readonly }: { chart: ChartDef; data: { labels: string[]; series: { name: string; vals: number[] }[] }; onRemove?: () => void; readonly?: boolean }) {
  const { L } = useI18n();
  const W = chart.w, H = chart.h, pad = { l: 40, r: 12, t: 28, b: 34 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const all = data.series.flatMap((s) => s.vals), max = Math.max(0, ...all), min = Math.min(0, ...all), span = max - min || 1;
  const y = (v: number) => pad.t + ih - ((v - min) / span) * ih;
  const n = data.labels.length || 1;
  const pie = useMemo(() => { if (chart.type !== "pie") return []; const vals = data.series[0]?.vals.map((v) => Math.max(0, v)) ?? []; const tot = vals.reduce((a, b) => a + b, 0) || 1; let a0 = -Math.PI / 2; return vals.map((v, i) => { const a1 = a0 + (v / tot) * Math.PI * 2; const r = Math.min(iw, ih) / 2, cx = pad.l + iw / 2 - 40, cy = pad.t + ih / 2; const p = `M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z`; a0 = a1; return { p, c: SERIES[i % SERIES.length], label: data.labels[i], v, pct: v / tot }; }); }, [chart.type, data, iw, ih, pad.l, pad.t]);
  return (
    <div data-guide="sheet-chart" className="relative rounded-lg border border-line bg-surface shadow-sm overflow-hidden" style={{ width: W, height: H }}>
      <svg width={W} height={H} role="img" aria-label={chart.title ?? L("แผนภูมิ", "Chart", "图表")} className="text-ink">
        <text x={W / 2} y={18} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="currentColor">{chart.title ?? L("แผนภูมิ", "Chart", "图表")}</text>
        {chart.type === "pie" ? <>
          {pie.map((s, i) => <path key={i} d={s.p} fill={s.c} stroke="rgb(var(--c-surface))" strokeWidth={1}><title>{`${s.label}: ${s.v} (${Math.round(s.pct * 100)}%)`}</title></path>)}
          {pie.slice(0, 10).map((s, i) => <g key={i} transform={`translate(${W - 110},${pad.t + i * 16})`}><rect width={10} height={10} fill={s.c} rx={2} /><text x={14} y={9} fontSize={10.5} fill="currentColor">{String(s.label).slice(0, 14)}</text></g>)}
        </> : <>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => { const v = min + span * t; return <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity={0.1} /><text x={pad.l - 4} y={y(v) + 3} fontSize={9.5} textAnchor="end" fill="currentColor" fillOpacity={0.6}>{Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : Math.round(v * 10) / 10}</text></g>; })}
          {data.labels.map((lb, i) => <text key={i} x={pad.l + (i + 0.5) * (iw / n)} y={H - pad.b + 13} fontSize={9.5} textAnchor="middle" fill="currentColor" fillOpacity={0.7}>{String(lb).slice(0, 10)}</text>)}
          {data.series.map((s, si) => chart.type === "bar"
            ? s.vals.map((v, i) => { const bw = (iw / n) * 0.8 / data.series.length; const x = pad.l + i * (iw / n) + (iw / n) * 0.1 + si * bw; return <rect key={`${si}-${i}`} x={x} y={Math.min(y(v), y(0))} width={Math.max(1, bw - 1)} height={Math.abs(y(v) - y(0))} fill={SERIES[si % SERIES.length]} rx={2}><title>{`${s.name} · ${data.labels[i]}: ${v}`}</title></rect>; })
            : <polyline key={si} fill="none" stroke={SERIES[si % SERIES.length]} strokeWidth={2} points={s.vals.map((v, i) => `${pad.l + (i + 0.5) * (iw / n)},${y(v)}`).join(" ")} />)}
          {data.series.length > 1 ? data.series.map((s, si) => <g key={si} transform={`translate(${pad.l + si * 90},${H - 10})`}><rect width={9} height={9} y={-8} fill={SERIES[si % SERIES.length]} rx={2} /><text x={12} fontSize={10} fill="currentColor">{s.name.slice(0, 12)}</text></g>) : null}
        </>}
      </svg>
      {!readonly && onRemove ? <button type="button" aria-label={L("ลบแผนภูมิ", "Delete chart", "删除图表")} onClick={onRemove} className="absolute right-1 top-1 h-6 w-6 grid place-items-center rounded-md bg-surface/80 hover:bg-danger/10 text-muted hover:text-danger"><X size={13} /></button> : null}
    </div>
  );
}

// ═══ ตั้งค่าหน้ากระดาษ ═══
export function PageSetupDialog({ init, selRef, onApply, onClose }: { init: { area?: string; titles?: number; landscape?: boolean; fitWidth?: boolean }; selRef: string; onApply: (p: { area?: string; titles?: number; landscape?: boolean; fitWidth?: boolean }) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [p, setP] = useState(init);
  return (
    <Modal open onClose={onClose} size="sm" title={L("ตั้งค่าหน้ากระดาษ / พิมพ์", "Page setup / print", "页面设置 / 打印")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(p)}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <div className="space-y-3 text-[12.5px]">
        <div className="flex gap-2"><Button size="sm" variant={!p.landscape ? "primary" : "soft"} onClick={() => setP({ ...p, landscape: undefined })}>{L("แนวตั้ง", "Portrait", "纵向")}</Button><Button size="sm" variant={p.landscape ? "primary" : "soft"} onClick={() => setP({ ...p, landscape: true })}>{L("แนวนอน", "Landscape", "横向")}</Button></div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!p.fitWidth} onChange={(e) => setP({ ...p, fitWidth: e.target.checked || undefined })} />{L("ย่อให้พอดีความกว้าง 1 หน้า", "Fit all columns on one page", "将所有列调整为一页")}</label>
        <label className="block"><span className="block text-[11.5px] text-muted mb-1">{L("พื้นที่พิมพ์ (ว่าง = ทั้งข้อมูล)", "Print area (blank = all data)", "打印区域（空 = 全部）")}</span><span className="flex gap-2"><input value={p.area ?? ""} onChange={(e) => setP({ ...p, area: e.target.value.toUpperCase() || undefined })} className={inputCls} /><Button size="sm" variant="soft" onClick={() => setP({ ...p, area: selRef })}>{L("ใช้ช่วงที่เลือก", "Use selection", "使用选区")}</Button></span></label>
        <label className="block"><span className="block text-[11.5px] text-muted mb-1">{L("แถวหัวที่พิมพ์ซ้ำทุกหน้า (จำนวนแถวบน)", "Rows to repeat at top (count)", "顶端标题行（行数）")}</span><input type="number" min={0} max={20} value={p.titles ?? 0} onChange={(e) => setP({ ...p, titles: Number(e.target.value) || undefined })} className={inputCls} /></label>
      </div>
    </Modal>
  );
}
