"use client";
// กล่องสูตร และกล่องค่าที่หัวหน้าตั้งไว้ (0186) — ใช้ทั้งในการ์ดคำถามและหน้าจัดช่องบนใบ
import { useMemo, useRef, useState } from "react";
import { ChevronDown, Delete } from "lucide-react";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { DAY_REFS, checkFormulas, compute, joinTokens, tokens, type Token } from "@/lib/form-calc";
import { sampleAnswers, sampleBase, sampleFields } from "@/lib/form-result";
import { METRICS, type FormField, type Metric } from "@/lib/forms";
import { errText, metricText, type Lx } from "./form-text";
import { givenText } from "./form-body";

export type BranchRef = { id: string; name: string; brands: string[]; active: boolean };
const dayRef = (k: string, L: Lx) => ({ day: L("วันนี้วันที่เท่าไร", "Day of the month", "当月第几天"), days: L("จำนวนวันในเดือน", "Days in the month", "当月天数"), days_left: L("วันที่เหลือหลังวันนี้", "Days left after today", "今天之后剩余天数") })[k] ?? k;
export const refName = (s: string, fields: FormField[], L: Lx) => (s[0] !== "@" ? fields.find((f) => f.id === s)?.label || L("(ข้อที่ถูกลบ)", "(deleted item)", "（已删除）") : METRICS.includes(s.slice(1) as Metric) ? metricText(s.slice(1) as Metric, L) : dayRef(s.slice(1), L));
const OP: Record<string, string> = { "*": "×", "/": "÷", "-": "−" }, KEYS = ["+", "-", "*", "/", "(", ")", "%"];
const numeric = (f: FormField) => ["number", "score", "fixed", "calc"].includes(f.type) && !f.words;

export function FormulaEditor({ f, fields, set }: { f: FormField; fields: FormField[]; set: (p: Partial<FormField>) => void }) {
  const L = useL(), list = useMemo<Token[]>(() => { try { return tokens(f.formula ?? ""); } catch { return []; } }, [f.formula]), [at0, setAt] = useState(list.length), at = Math.min(at0, list.length), [typing, setTyping] = useState(""), [more, setMore] = useState(false), [open, setOpen] = useState(false), pick = useRef<HTMLButtonElement>(null), box = useRef<HTMLInputElement>(null);
  const save = (l: Token[], pos: number) => { set({ formula: joinTokens(l) }); setAt(pos); setTyping(""); };
  const commit = (extra: Token[] = [], text = typing) => { let mid: Token[] = []; try { mid = text.trim() ? tokens(text) : []; } catch { mid = []; } const ins = [...mid, ...extra]; if (ins.length) save([...list.slice(0, at), ...ins, ...list.slice(at)], at + ins.length); else setTyping(""); };
  const drop = () => { if (at) save(list.filter((_, i) => i !== at - 1), at - 1); }, day = bkkToday();
  const check = useMemo(() => {
    if (!list.length) return { err: "", v: null as string | null };
    try { const all = sampleFields(fields.map((x) => (x.type === "calc" && x.id !== f.id && !x.formula ? { ...x, formula: "0" } : x))); checkFormulas(all, METRICS); const v = compute(all, sampleAnswers(all, {}, day, L), sampleBase(day)).out[f.id]; return { err: "", v: v === null ? null : givenText(f, v, L) }; }
    catch (e) { return { err: errText(e).replace(/^ข้อ \d+ “.*?”: /, ""), v: null }; }
  }, [list, fields, f, day, L]);
  const mine = fields.filter((x) => x.id !== f.id && numeric(x)), item = (k: string, t: string) => <button key={k} type="button" onClick={() => { setOpen(false); commit([{ t: "ref", s: k }]); box.current?.focus(); }} className="block w-full rounded-lg px-2.5 py-2 text-left text-[13.5px] hover:bg-surface2">{t}</button>, head = (t: string) => <p className="px-2.5 pt-2 pb-1 text-[11.5px] text-muted">{t}</p>;
  const caret = <input ref={box} key="caret" aria-label={L("พิมพ์ตัวเลขหรือเครื่องหมาย", "Type a number or sign", "输入数字或符号")} value={typing} inputMode="decimal" placeholder={list.length ? "" : L("เลือกช่อง แล้วใส่เครื่องหมาย", "Pick a cell, then a sign", "选择单元格并输入符号")} style={{ width: list.length ? `${Math.max(1.2, typing.length + 0.6)}ch` : "100%" }}
    onChange={(e) => { const v = e.target.value.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"); if (/[-+*/()%,<>=\s]$/.test(v) && !/[<>]$/.test(v)) commit([], v); else setTyping(v.replace(/[^\d.a-z<>=]/gi, "")); }} onBlur={() => { if (typing) commit(); }}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } else if (!typing && e.key === "Backspace") { e.preventDefault(); drop(); } else if (!typing && e.key === "ArrowLeft") { e.preventDefault(); setAt(Math.max(0, at - 1)); } else if (!typing && e.key === "ArrowRight") { e.preventDefault(); setAt(Math.min(list.length, at + 1)); } }} className="h-8 min-w-[1.2ch] bg-transparent outline-none text-[14px] tnum border-l-2 border-brand pl-0.5" />;
  const btn = "h-9 min-w-9 px-2.5 rounded-lg bg-surface2/70 hover:bg-surface2 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-brand";
  return (
    <div data-guide="form-formula" className="space-y-2.5">
      <div onClick={(e) => { if (e.target === e.currentTarget) { setAt(list.length); box.current?.focus(); } }} className={`flex flex-wrap items-center gap-1 min-h-[52px] rounded-xl border px-2.5 py-2 cursor-text ${check.err ? "border-danger/50" : "border-line"} bg-surface`}>
        {list.map((x, i) => <span key={i} className="contents">{i === at ? caret : null}<button type="button" onClick={() => { commit(); setAt(i + 1); box.current?.focus(); }} title={L("วางเคอร์เซอร์หลังชิ้นนี้", "Put the cursor after this", "将光标置于其后")} className={x.t === "ref" ? "max-w-full truncate rounded-lg bg-brand/10 px-2 h-8 text-[13px]" : "px-0.5 h-8 text-[15px] tnum"}>{x.t === "ref" ? refName(x.s, fields, L) : OP[x.s] ?? x.s}</button></span>)}{at >= list.length ? caret : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button ref={pick} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${btn} inline-flex items-center gap-1.5 !bg-brand/10 text-[13px] font-medium`}>{L("เลือกช่อง", "Pick a cell", "选择单元格")}<ChevronDown size={14} /></button>
        {KEYS.map((k) => <button key={k} type="button" aria-label={k} onClick={() => { commit([{ t: "op", s: k }]); box.current?.focus(); }} className={btn}>{OP[k] ?? k}</button>)}
        <button type="button" aria-label={L("ลบชิ้นก่อนเคอร์เซอร์", "Delete before the cursor", "删除光标前一项")} disabled={!at} onClick={drop} className={`${btn} disabled:opacity-40`}><Delete size={16} /></button>
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="h-9 px-1.5 text-[12.5px] text-muted hover:text-ink">{L("ฟังก์ชัน", "Functions", "函数")}</button>
      </div>
      {more ? <div className="flex flex-wrap gap-1.5">{([["MAX", L("ค่ามากสุด", "Largest", "最大值")], ["MIN", L("ค่าน้อยสุด", "Smallest", "最小值")], ["AVG", L("เฉลี่ย", "Average", "平均")], ["SUM", L("รวม", "Sum", "求和")], ["ROUND", L("ปัดเศษ", "Round", "四舍五入")], ["IF", L("ถ้า, ใช่, ไม่ใช่", "If, then, else", "如果,是,否")]] as const).map(([k, t]) => <button key={k} type="button" onClick={() => { commit([{ t: "fn", s: k }, { t: "op", s: "(" }]); box.current?.focus(); }} className={`${btn} text-[12.5px]`}><b className="font-medium">{k}</b> <span className="text-muted">{t}</span></button>)}<button type="button" onClick={() => commit([{ t: "op", s: "," }])} className={btn}>,</button><button type="button" onClick={() => commit([{ t: "op", s: ">" }])} className={btn}>&gt;</button><button type="button" onClick={() => commit([{ t: "op", s: "<" }])} className={btn}>&lt;</button></div> : null}
      <AnchoredPopover open={open} anchor={pick} onClose={() => setOpen(false)} width={320} label={L("เลือกช่อง", "Pick a cell", "选择单元格")}><div className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
        {mine.length ? head(L("ช่องในฟอร์มนี้", "Cells in this form", "本表单的单元格")) : null}{mine.map((x) => item(x.id, x.label || "—"))}
        {head(L("ตัวเลขจากระบบ", "System numbers", "系统数据"))}{METRICS.map((m) => item(`@${m}`, metricText(m, L)))}{head(L("วันที่", "Dates", "日期"))}{DAY_REFS.map((m) => item(`@${m}`, dayRef(m, L)))}</div></AnchoredPopover>
      {check.err ? <p role="alert" className="text-[12.5px] text-danger">{check.err}</p> : list.length ? <p className="text-[12.5px] text-muted">{L("ตัวอย่างด้วยข้อมูลสมมติ", "With sample data", "以示例数据计算")}: <b className="tnum text-ink">{check.v ?? L("คิดไม่ได้ (ช่องว่างหรือหารด้วยศูนย์)", "No result (blank or divided by zero)", "无结果（空值或除以零）")}</b></p> : null}
      {f.cell ? null : <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!f.pct} onChange={(e) => set({ pct: e.target.checked || undefined })} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("แสดงเป็นเปอร์เซ็นต์", "Show as a percentage", "显示为百分比")}</label>
        {f.pct ? null : <label className="flex items-center gap-2">{L("หน่วย", "Unit", "单位")}<input value={f.unit ?? ""} maxLength={20} onChange={(e) => set({ unit: e.target.value })} className="input h-9 w-24" /></label>}</div>}
    </div>
  );
}

/** ค่าที่หัวหน้าตั้งไว้: ค่าเดียวทุกสาขา หรือใส่แยกรายสาขา (วางจาก Excel ได้) */
export function FixedEditor({ f, set, branches, brand }: { f: FormField; set: (p: Partial<FormField>) => void; branches: BranchRef[]; brand: string }) {
  const L = useL(), [each, setEach] = useState(!!Object.keys(f.values ?? {}).length), [q, setQ] = useState(""), rows = branches.filter((b) => b.active && (!brand || b.brands.includes(brand)) && (!q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase())));
  // เก็บตามที่พิมพ์ ตรวจและแปลงเป็นตัวเลขตอนบันทึก (cleanFields)
  const read = (s: string) => (f.words ? s : s.replace(/[^\d.-]/g, "")), one = (id: string, s: string, v = { ...(f.values ?? {}) }) => { const x = read(s); if (x === "") delete v[id]; else v[id] = x; return v; };
  const unit = f.pct ? "%" : f.unit, show = (v: string | number | undefined) => (v === undefined ? "" : !f.words && /^\d{4,}$/.test(String(v)) ? Number(v).toLocaleString("en-US") : String(v));
  return (
    <div data-guide="form-fixed" className="space-y-3">
      {f.cell ? null : <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]"><select aria-label={L("ชนิดของค่า", "Kind of value", "值类型")} value={f.words ? "words" : f.pct ? "pct" : "num"} onChange={(e) => { const k = e.target.value; set({ words: k === "words" || undefined, pct: k === "pct" || undefined, ...(k === "words" || f.words ? { value: undefined, values: undefined } : {}) }); }} className="input h-9 w-auto"><option value="num">{L("ตัวเลข", "Number", "数字")}</option><option value="pct">{L("เปอร์เซ็นต์", "Percentage", "百分比")}</option><option value="words">{L("ข้อความ", "Text", "文字")}</option></select>
        {f.words || f.pct ? null : <label className="flex items-center gap-2">{L("หน่วย", "Unit", "单位")}<input value={f.unit ?? ""} maxLength={20} onChange={(e) => set({ unit: e.target.value })} className="input h-9 w-24" /></label>}</div>}
      <label className="block text-[13px]"><span className="block mb-1">{each ? L("สาขาที่ไม่ได้ใส่แยก ใช้ค่านี้", "Used by branches without their own value", "未单独设置的门店使用此值") : L("ค่าที่ใช้ทุกสาขา", "Value for every branch", "所有门店使用的值")}</span>
        <span className="flex items-center gap-2"><input value={show(f.value)} maxLength={500} inputMode={f.words ? "text" : "decimal"} onChange={(e) => { const x = read(e.target.value); set({ value: x === "" ? undefined : x }); }} className={`input h-11 text-[15px] ${f.words ? "w-full" : "w-48 tnum"}`} />{unit ? <span className="text-muted">{unit}</span> : null}</span></label>
      <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={each} onChange={(e) => { setEach(e.target.checked); if (!e.target.checked) set({ values: undefined }); }} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("ใส่ค่าต่างกันแต่ละสาขา", "Different value for each branch", "各门店使用不同的值")}</label>
      {each ? <div className="space-y-2">{branches.length > 8 ? <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branches", "搜索门店")} aria-label={L("ค้นหาสาขา", "Search branches", "搜索门店")} className="input h-9 w-full text-[13px]" /> : null}
        <ul className="max-h-[280px] overflow-y-auto rounded-xl border border-line divide-y divide-line">{rows.map((b, i) => <li key={b.id} className="flex items-center gap-3 px-3 py-1.5"><span className="flex-1 min-w-0 truncate text-[13px]">{b.name}</span><input aria-label={b.name} value={show(f.values?.[b.id])} placeholder={show(f.value) || "–"} inputMode={f.words ? "text" : "decimal"} maxLength={500} onChange={(e) => set({ values: one(b.id, e.target.value) })}
          onPaste={(e) => { const t = e.clipboardData.getData("text").split(/\r?\n/).map((x) => x.split("\t")[0].trim()); while (t.length && !t[t.length - 1]) t.pop(); if (t.length < 2) return; e.preventDefault(); let v = { ...(f.values ?? {}) }; rows.slice(i, i + t.length).forEach((r, k) => { v = one(r.id, t[k], v); }); set({ values: v }); }} className={`input h-9 text-[13.5px] ${f.words ? "w-1/2" : "w-32 text-right tnum"}`} /></li>)}{rows.length ? null : <li className="px-3 py-3 text-[12.5px] text-muted">{L("ไม่พบสาขา", "No branches found", "未找到门店")}</li>}</ul>
        <p className="text-[12px] text-muted">{L("วางหลายแถวจาก Excel ได้ พนักงานเห็นเฉพาะค่าของสาขาตัวเอง", "You can paste rows from Excel. Staff only see their own branch's value.", "可从 Excel 粘贴多行，员工仅能看到本店的值")}</p></div> : null}
    </div>
  );
}
