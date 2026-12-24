"use client";
// จัดช่องบนใบ Daily Sales Report (0186) — กดช่องไหน เลือกว่าค่ามาจากไหน: ระบบเติม · หัวหน้าตั้งไว้ · คำนวณ · พนักงานกรอก
import { useMemo, useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { lazyView } from "@/components/ui/lazy-view";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { CELL_METRIC, COUNT_SLOTS, LIST_SLOTS, PCT_CELLS, type SheetCell, type Slot } from "@/lib/daily-report";
import { fmtCell, type Cell } from "@/lib/daily-sheet";
import { unset } from "@/lib/form-calc";
import { sampleDaily } from "@/lib/form-result";
import { CONTENT, asks, given, type FormField, type Metric } from "@/lib/forms";
import { DailySheet } from "./daily-sheet-view";
import { fieldOf } from "./daily-fill";
import { slotText } from "./daily-text";
import type { Draft } from "./form-draft";
import { FixedEditor, FormulaEditor, type BranchRef } from "./formula-editor";
import { metricText, newField, type Lx } from "./form-text";

const SalesTargets = lazyView(() => import("./sales-targets").then((m) => m.SalesTargets));
export type Owner = "staff" | "boss" | "calc" | "system" | "none";
export const OWNERS = ["staff", "boss", "calc", "system"] as const;
const TINT: Record<Owner, string> = { staff: "#dfeaff", boss: "#ffe7b8", calc: "#e4dcfa", system: "#eeeef1", none: "#ffffff" };
export const ownerText = (o: Owner, L: Lx) => ({ staff: L("พนักงานกรอก", "Staff fill in", "员工填写"), boss: L("หัวหน้าตั้งไว้", "Set by manager", "主管设置"), calc: L("คำนวณตามสูตร", "Calculated", "按公式计算"), system: L("ระบบเติมให้", "Filled by system", "系统填写"), none: L("ไม่ใช้", "Not used", "不使用") })[o];
export const ownerOf = (f: FormField | undefined, k = ""): Owner => (f ? (f.type === "fixed" ? "boss" : f.type === "calc" ? "calc" : f.type === "auto" ? "system" : "staff") : k === "c:target" ? "boss" : k[0] === "c" ? "system" : "none");
export const Swatch = ({ o }: { o: Owner }) => <i aria-hidden className="inline-block w-4 h-4 shrink-0 rounded-[4px] border border-black/15" style={{ background: TINT[o] }} />;
/** สูตรตั้งต้น = วิธีคิดเดิมของใบ แก้ต่อได้เลย */
const START: Partial<Record<SheetCell, string>> = { ach: "{@mtd} / {@target}", gap: "{@target} - {@mtd}", avg: "{@mtd} / {@day}", today_target: "( {@target} - {@mtd} + {@sales} ) / {@days_left}", today: "{@walkin_sales} + {@col_sales}", today_ach: "{@sales} / {@today_target}", today_gap: "{@today_target} - {@sales}", forecast: "{@avg} * {@days}", forecast_ach: "{@forecast} / {@target}" };
/** ค่าปกติของช่องยอดขาย คิดอย่างไร */
const how = (c: SheetCell, L: Lx) => ({
  target: "", mtd: L("ยอดขายตั้งแต่วันที่ 1 ถึงวันนี้", "Sales from the 1st to today", "1 号至今日的销售额"), ach: L("ยอดสะสม ÷ เป้าเดือน", "Month to date ÷ monthly target", "本月累计 ÷ 月目标"), gap: L("เป้าเดือน − ยอดสะสม", "Monthly target − month to date", "月目标 − 本月累计"), avg: L("ยอดสะสม ÷ จำนวนวันที่ผ่านมา", "Month to date ÷ days so far", "本月累计 ÷ 已过天数"),
  today_target: L("(เป้าเดือน − ยอดก่อนวันนี้) ÷ วันที่เหลือ", "(Monthly target − sales before today) ÷ days left", "（月目标 − 今日前销售）÷ 剩余天数"), today: L("Walk-in + COL", "Walk-in + COL", "Walk-in + COL"), walkin: L("บิลหน้าร้านของวันนี้", "Today's in-store bills", "今日门店单据"), col: L("บิลออนไลน์ของวันนี้", "Today's online bills", "今日线上单据"), today_ach: L("ยอดวันนี้ ÷ เป้าวันนี้", "Today's sales ÷ today's target", "今日销售 ÷ 今日目标"), today_gap: L("เป้าวันนี้ − ยอดวันนี้", "Today's target − today's sales", "今日目标 − 今日销售"),
  forecast: L("เฉลี่ยต่อวัน × จำนวนวันในเดือน", "Daily average × days in the month", "日均 × 当月天数"), forecast_ach: L("คาดการณ์สิ้นเดือน ÷ เป้าเดือน", "Forecast ÷ monthly target", "月末预测 ÷ 月目标"), purchased: L("จำนวนบิลของวันนี้", "Number of bills today", "今日单数"), rate: L("คนซื้อ ÷ ลูกค้าเข้าร้าน", "Buyers ÷ visitors", "购买 ÷ 进店") })[c];

export function CellSetup({ d, set, brand, branches, openQuestion }: { d: Draft; set: (d: Draft) => void; brand: string; branches: BranchRef[]; openQuestion: (id: string) => void }) {
  const L = useL(), [on, setOn] = useState<string>("c:target"), day = bkkToday(), fields = d.fields, r = useMemo(() => sampleDaily({ fields, answers: {}, day, brand, L }), [fields, day, brand, L]);
  const f = fieldOf(fields, on), kind = on[0], key = on.slice(2), own = ownerOf(f, on), put = (list: FormField[]) => set({ ...d, fields: list }), edit = (p: Partial<FormField>) => put(fields.map((x) => (x.id === f?.id ? { ...x, ...p } : x)));
  const nameOf = (k: string) => (k[0] === "c" ? metricText(CELL_METRIC[k.slice(2) as SheetCell] as Metric, L) : k[0] === "s" ? slotText(k.slice(2) as Slot, L) : fields.find((x) => x.id === k.slice(2))?.label || L("ข้อเพิ่มเติม", "Extra item", "附加项"));
  /** เปลี่ยนที่มาของช่อง: ใช้ข้อเดิมต่อ (รหัสเดิม) สูตรอื่นที่อ้างถึงจึงไม่หลุด */
  const change = (to: Owner) => {
    if (to === own) return; const cell = kind === "c" ? (key as SheetCell) : undefined, slot = kind === "s" ? (key as Slot) : undefined, auto = cell ? fields.find((x) => x.type === "auto" && x.metric === CELL_METRIC[cell]) : undefined, old = f ?? auto;
    if (to === "none") { if (f) put(fields.filter((x) => x.id !== f.id).map((x) => (x.show_if?.id === f.id || x.show_if_fail === f.id ? { ...x, show_if: undefined, show_if_fail: undefined } : x))); return; }
    const type: FormField["type"] = to === "boss" ? (cell === "target" ? "auto" : "fixed") : to === "calc" ? "calc" : to === "system" ? "auto" : cell || (slot && COUNT_SLOTS.includes(slot)) ? "number" : slot && LIST_SLOTS.includes(slot) ? "list" : f && asks(f) ? f.type : "text";
    const n: FormField = { ...newField(type), ...(old ? { id: old.id, help: old.help, w: old.w } : {}), label: old?.label || nameOf(on), ...(type === "auto" ? { metric: CELL_METRIC[cell!] as Metric } : { cell, slot }), ...(cell && PCT_CELLS.includes(cell) && type !== "auto" ? { pct: true } : {}), ...(type === "fixed" && ((slot && !COUNT_SLOTS.includes(slot)) || (!slot && !cell)) ? { words: true } : {}), ...(type === "calc" && cell ? { formula: START[cell] ?? "" } : {}), ...(type === "number" && slot ? { unit: L("กลุ่ม", "groups", "组") } : {}), ...(slot === "walkins" && type === "number" ? { prefill: "visits" as const } : {}) };
    if (old) put(fields.map((x) => (x.id === old.id ? n : x))); else { const i = cell ? fields.findIndex((x, k) => k > 0 && x.type === "section") : -1, a = [...fields]; a.splice(i < 0 ? a.length : i, 0, n); put(a); }
  };
  const addExtra = () => { const n: FormField = { ...newField("text"), format: "short", label: L("ข้อใหม่", "New item", "新项目"), required: false }; put([...fields, n]); setOn(`f:${n.id}`); };
  const choices: Owner[] = kind === "c" ? (key === "target" ? ["boss", "calc", "staff"] : ["system", "boss", "calc", "staff"]) : kind === "s" ? [...(["staff", "boss"] as Owner[]), ...(COUNT_SLOTS.includes(key as Slot) ? ["calc" as Owner] : []), ...(key === "walkins" ? [] : ["none" as Owner])] : ["staff", "boss", "calc", "none"];
  const cells = new Map<string, Owner>(); const paint = (x: Cell) => {
    if (!x.k) return null; const g = fieldOf(fields, x.k), o = ownerOf(g, x.k), sel = on === x.k; cells.set(x.k, o); const lack = g && unset(g);
    return { bg: TINT[o], node: <button type="button" tabIndex={x.i ? -1 : 0} aria-pressed={sel} aria-label={`${nameOf(x.k)}: ${ownerText(o, L)}`} onClick={() => setOn(x.k!)} className={`relative block w-full h-full min-h-[24px] px-1.5 py-0.5 outline-none hover:brightness-95 focus-visible:shadow-[inset_0_0_0_2px_#2f6fed] ${sel ? "shadow-[inset_0_0_0_2.5px_#2f6fed]" : ""} ${x.al === "c" ? "text-center" : x.al === "r" ? "text-right" : "text-left"}`} style={{ font: "inherit", color: o === "none" ? "#999" : "inherit", background: "inherit" }}>{lack ? <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#a35b00]"><AlertTriangle size={12} />{L("ยังไม่ได้ใส่ค่า", "No value yet", "尚未设置")}</span> : o === "none" ? (x.i ? "" : L("ไม่ใช้", "Not used", "不使用")) : fmtCell(x)}</button> };
  };
  const all = [...fields.filter((x) => !CONTENT.includes(x.type) && x.type !== "auto").map((x) => ownerOf(x))], n = (o: Owner) => all.filter((x) => x === o).length + (o === "boss" && !fields.some((x) => x.cell === "target") ? 1 : 0), sys = 15 - fields.filter((x) => x.cell).length - (fields.some((x) => x.cell === "target") ? 0 : 1);
  const only = useMemo(() => branches.filter((b) => !d.brand_id || b.brands.includes(d.brand_id)).map((b) => b.id), [branches, d.brand_id]);
  const about = (o: Owner) => (o === "system" && kind === "c" ? how(key as SheetCell, L) : o === "boss" ? (on === "c:target" ? L("ใส่เป้าของแต่ละสาขาทุกเดือน ใช้ร่วมกับหน้าเป้ายอดขาย", "One target per branch each month, shared with the sales target page", "每月按门店设置目标，与销售目标页共用") : L("คุณใส่ค่าไว้ พนักงานเห็นแต่แก้ไม่ได้", "You enter it; staff can see it but not change it", "由您填写，员工可见但不可修改")) : o === "calc" ? L("คิดจากช่องอื่นตามสูตรที่คุณเขียน", "Worked out from other cells by your formula", "按您编写的公式计算") : o === "staff" ? L("พนักงานพิมพ์ลงช่องนี้เอง", "Staff type into this cell", "员工自行填写") : o === "none" ? L("ช่องนี้จะว่างไว้", "The cell stays empty", "该单元格留空") : "");
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
      <div className="min-w-0 space-y-3">
        <p className="text-[13.5px]">{L("กดช่องบนใบเพื่อเลือกว่าค่ามาจากไหน", "Press a cell to choose where its value comes from", "点击单元格选择数值来源")}</p>
        <ul data-guide="cell-legend" className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px]">{OWNERS.map((o) => <li key={o} className="inline-flex items-center gap-2"><Swatch o={o} />{ownerText(o, L)} <span className="tnum text-muted">{o === "system" ? sys : n(o)}</span></li>)}</ul>
        <div data-guide="cell-sheet" className="overflow-x-auto rounded-xl border border-line bg-white p-2 sm:p-3"><DailySheet r={r} edit put={paint} /></div>
        <Button size="sm" onClick={addExtra}><Plus size={14} />{L("เพิ่มแถวท้ายใบ", "Add a row at the end", "在末尾添加一行")}</Button>
      </div>
      <aside data-guide="cell-source" aria-label={L("ที่มาของช่อง", "Where the value comes from", "数值来源")} className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto rounded-[22px] bg-surface p-5 space-y-4">
        <div><p className="text-[12.5px] text-muted">{L("ช่องที่เลือก", "Selected cell", "所选单元格")}</p><h3 className="text-[17px] font-semibold leading-snug">{nameOf(on)}</h3></div>
        <div role="radiogroup" aria-label={L("ค่ามาจากไหน", "Where the value comes from", "数值来源")} className="-mx-2">{choices.map((o) => <button key={o} type="button" role="radio" aria-checked={own === o} onClick={() => change(o)} className={`w-full flex items-start gap-3 rounded-xl px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand ${own === o ? "bg-brand/[.07]" : "hover:bg-surface2/60"}`}><span className="pt-0.5"><Swatch o={o} /></span><span className="min-w-0"><span className={`block text-[14px] ${own === o ? "font-semibold" : ""}`}>{ownerText(o, L)}</span>{about(o) ? <span className="block text-[12.5px] text-muted leading-snug">{about(o)}</span> : null}</span></button>)}</div>
        {on === "c:target" && own === "boss" && !f ? <div className="border-t border-line pt-4 space-y-2"><p className="text-[12.5px] text-muted">{L("เป้าบันทึกแยกจากฟอร์ม กดบันทึกในกล่องนี้", "Targets save separately; use the Save button here", "目标单独保存，请使用此处的保存按钮")}</p><SalesTargets brands={[]} slim only={only} /></div> : null}
        {f && own === "boss" ? <div className="border-t border-line pt-4"><FixedEditor key={f.id} f={f} set={edit} branches={branches} brand={d.brand_id} /></div> : null}
        {f && own === "calc" ? <div className="border-t border-line pt-4"><FormulaEditor key={f.id} f={f} fields={fields} set={edit} /></div> : null}
        {f && kind === "f" ? <label className="block text-[13px]"><span className="block mb-1">{L("ชื่อแถว", "Row name", "行名称")}</span><input value={f.label} maxLength={200} onChange={(e) => edit({ label: e.target.value })} className="input h-10 w-full" /></label> : null}
        {f && asks(f) ? <div className="border-t border-line pt-4 space-y-3 text-[13px]"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={!!f.required} onChange={(e) => edit({ required: e.target.checked })} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("ต้องกรอก", "Required", "必填")}</label>
          <button type="button" onClick={() => openQuestion(f.id)} className="text-brand hover:underline">{L("ตั้งค่าเพิ่ม เช่น คำอธิบาย รูปถ่าย เงื่อนไข", "More settings: help text, photos, conditions", "更多设置：说明、照片、条件")}</button></div> : null}
        {f && kind === "f" && given(f) ? <button type="button" onClick={() => change("none")} className="inline-flex items-center gap-1.5 text-[13px] text-danger"><Trash2 size={14} />{L("ลบแถวนี้", "Delete this row", "删除此行")}</button> : null}
      </aside>
    </div>
  );
}
