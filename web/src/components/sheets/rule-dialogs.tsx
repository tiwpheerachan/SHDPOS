"use client";
// =====================================================================
// ชีตงาน — หน้าต่างกฎ: ตรวจสอบข้อมูล (Data validation) · จัดรูปแบบตามเงื่อนไข (ตัวจัดการกฎ + ตัวแก้กฎ)
// =====================================================================
import { useState } from "react";
import { ArrowUp, ArrowDown, Trash2, Pencil, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import type { CfRule, CfStyle, CfType, Validation, ValidationOp } from "@/lib/sheets/model";
import { ICON_SETS } from "@/lib/sheets/rules";

const Lbl = ({ children }: { children: React.ReactNode }) => <span className="block text-[11.5px] text-muted mb-1">{children}</span>;
const inputCls = "h-8 w-full rounded-lg border border-line bg-surface px-2 text-[12.5px]";
const Chk = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer select-none"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />{children}</label>
);
function useOps() {
  const { L } = useI18n();
  const ops: [ValidationOp, string][] = [["between", L("ระหว่าง", "between", "介于")], ["notBetween", L("ไม่อยู่ระหว่าง", "not between", "未介于")], ["eq", L("เท่ากับ", "equal to", "等于")], ["neq", L("ไม่เท่ากับ", "not equal to", "不等于")], ["gt", L("มากกว่า", "greater than", "大于")], ["lt", L("น้อยกว่า", "less than", "小于")], ["gte", L("มากกว่าหรือเท่ากับ", "greater than or equal to", "大于或等于")], ["lte", L("น้อยกว่าหรือเท่ากับ", "less than or equal to", "小于或等于")]];
  return ops;
}

// ═══ ตรวจสอบข้อมูล ═══
export function ValidationDialog({ ref0, init, onApply, onClear, onClose }: { ref0: string; init?: Validation; onApply: (v: Validation) => void; onClear: () => void; onClose: () => void }) {
  const { L } = useI18n();
  const ops = useOps();
  const [tab, setTab] = useState<"set" | "msg" | "err">("set");
  const [v, setV] = useState<Validation>(init ? { ...init, ref: ref0 } : { ref: ref0, type: "list", op: "between", list: "", err: { style: "stop" } });
  const set = (p: Partial<Validation>) => setV((x) => ({ ...x, ...p }));
  const needsOp = !["list", "custom"].includes(v.type);
  const two = needsOp && (v.op === "between" || v.op === "notBetween" || !v.op);
  const ph = v.type === "date" ? "2026-01-31" : v.type === "time" ? "09:00" : "0";
  return (
    <Modal open onClose={onClose} size="lg" title={L("ตรวจสอบข้อมูล", "Data validation", "数据验证")}
      footer={<><Button variant="ghost" onClick={onClear}>{L("ล้างทั้งหมด", "Clear all", "全部清除")}</Button><span className="flex-1" /><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" data-guide="sheet-validation-ok" onClick={() => onApply(v)}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <div role="tablist" className="flex gap-1 border-b border-line mb-3">{([["set", L("การตั้งค่า", "Settings", "设置")], ["msg", L("ข้อความแนะนำ", "Input message", "输入信息")], ["err", L("การแจ้งเตือน", "Error alert", "出错警告")]] as const).map(([k, t]) => <button type="button" role="tab" aria-selected={tab === k} key={k} onClick={() => setTab(k)} className={`h-8 px-3 text-[12.5px] border-b-2 -mb-px ${tab === k ? "border-brand text-brand font-semibold" : "border-transparent text-muted"}`}>{t}</button>)}</div>
      {tab === "set" ? <div className="space-y-3">
        <label className="block"><Lbl>{L("ช่วง", "Range", "区域")}</Lbl><input value={v.ref} onChange={(e) => set({ ref: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} /></label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label><Lbl>{L("อนุญาต", "Allow", "允许")}</Lbl><select aria-label={L("อนุญาต", "Allow", "允许")} value={v.type} onChange={(e) => set({ type: e.target.value as Validation["type"] })} className={inputCls}>
            <option value="list">{L("รายการ (ดรอปดาวน์)", "List (dropdown)", "序列（下拉）")}</option><option value="whole">{L("จำนวนเต็ม", "Whole number", "整数")}</option><option value="decimal">{L("ทศนิยม", "Decimal", "小数")}</option><option value="date">{L("วันที่", "Date", "日期")}</option><option value="time">{L("เวลา", "Time", "时间")}</option><option value="textLength">{L("ความยาวข้อความ", "Text length", "文本长度")}</option><option value="custom">{L("กำหนดเอง (สูตร)", "Custom (formula)", "自定义（公式）")}</option></select></label>
          {needsOp ? <label><Lbl>{L("ข้อมูล", "Data", "数据")}</Lbl><select aria-label={L("ข้อมูล", "Data", "数据")} value={v.op ?? "between"} onChange={(e) => set({ op: e.target.value as ValidationOp })} className={inputCls}>{ops.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label> : null}
        </div>
        {v.type === "list" ? <label className="block"><Lbl>{L("แหล่งที่มา: พิมพ์รายการคั่นด้วย , หรืออ้างช่วง เช่น =$H$2:$H$20 หรือ =ชื่อช่วง", "Source: items separated by , or a range like =$H$2:$H$20 or =Name", "来源：用逗号分隔，或引用区域 =$H$2:$H$20 或 =名称")}</Lbl><input aria-label={L("แหล่งที่มา", "Source", "来源")} value={v.list ?? ""} onChange={(e) => set({ list: e.target.value })} placeholder={L("สาขา A,สาขา B,สาขา C", "Branch A,Branch B,Branch C", "门店A,门店B")} className={inputCls} /></label> : null}
        {v.type === "custom" ? <label className="block"><Lbl>{L("สูตร (ต้องได้ TRUE) — อ้างช่องซ้ายบนของช่วง เช่น =LEN(A2)=10", "Formula (must be TRUE) — relative to the top-left cell, e.g. =LEN(A2)=10", "公式（须为 TRUE）— 相对左上角单元格")}</Lbl><input value={v.a ?? ""} onChange={(e) => set({ a: e.target.value })} className={`${inputCls} font-mono`} /></label> : null}
        {needsOp ? <div className="grid sm:grid-cols-2 gap-3">
          <label><Lbl>{two ? L("ต่ำสุด", "Minimum", "最小值") : L("ค่า", "Value", "值")}</Lbl><input aria-label={two ? L("ต่ำสุด", "Minimum", "最小值") : L("ค่า", "Value", "值")} value={v.a ?? ""} placeholder={ph} onChange={(e) => set({ a: e.target.value })} className={inputCls} /></label>
          {two ? <label><Lbl>{L("สูงสุด", "Maximum", "最大值")}</Lbl><input aria-label={L("สูงสุด", "Maximum", "最大值")} value={v.b ?? ""} placeholder={ph} onChange={(e) => set({ b: e.target.value })} className={inputCls} /></label> : null}
        </div> : null}
        <div className="flex flex-wrap gap-4"><Chk checked={v.blank !== false} onChange={(x) => set({ blank: x ? undefined : false })}>{L("ปล่อยว่างได้", "Ignore blank", "忽略空值")}</Chk>{v.type === "list" ? <Chk checked={v.dropdown !== false} onChange={(x) => set({ dropdown: x ? undefined : false })}>{L("แสดงดรอปดาวน์ในช่อง", "In-cell dropdown", "提供下拉箭头")}</Chk> : null}</div>
      </div> : null}
      {tab === "msg" ? <div className="space-y-3">
        <p className="text-[12px] text-muted">{L("ข้อความนี้จะขึ้นเมื่อเลือกช่อง (บอกว่าควรกรอกอะไร)", "Shown when the cell is selected (what to enter)", "选中单元格时显示")}</p>
        <label className="block"><Lbl>{L("หัวเรื่อง", "Title", "标题")}</Lbl><input value={v.prompt?.t ?? ""} onChange={(e) => set({ prompt: { ...v.prompt, t: e.target.value } })} className={inputCls} /></label>
        <label className="block"><Lbl>{L("ข้อความ", "Message", "信息")}</Lbl><textarea value={v.prompt?.m ?? ""} onChange={(e) => set({ prompt: { ...v.prompt, m: e.target.value } })} className="w-full min-h-[80px] rounded-lg border border-line bg-surface p-2 text-[12.5px]" /></label>
      </div> : null}
      {tab === "err" ? <div className="space-y-3">
        <label className="block"><Lbl>{L("ลักษณะ", "Style", "样式")}</Lbl><select aria-label={L("ลักษณะ", "Style", "样式")} value={v.err?.style ?? "stop"} onChange={(e) => set({ err: { ...v.err, style: e.target.value as "stop" } })} className={inputCls}><option value="stop">{L("หยุด (ห้ามบันทึก)", "Stop (reject)", "停止")}</option><option value="warning">{L("คำเตือน (ถามก่อน)", "Warning (ask)", "警告")}</option><option value="information">{L("ข้อมูล (แจ้งแล้วบันทึก)", "Information (notify)", "信息")}</option></select></label>
        <label className="block"><Lbl>{L("หัวเรื่อง", "Title", "标题")}</Lbl><input value={v.err?.t ?? ""} onChange={(e) => set({ err: { style: v.err?.style ?? "stop", ...v.err, t: e.target.value } })} className={inputCls} /></label>
        <label className="block"><Lbl>{L("ข้อความแจ้งเตือน", "Error message", "错误信息")}</Lbl><textarea value={v.err?.m ?? ""} onChange={(e) => set({ err: { style: v.err?.style ?? "stop", ...v.err, m: e.target.value } })} className="w-full min-h-[80px] rounded-lg border border-line bg-surface p-2 text-[12.5px]" /></label>
      </div> : null}
    </Modal>
  );
}

// ═══ จัดรูปแบบตามเงื่อนไข ═══
export const CF_PRESETS: { k: string; th: string; en: string; zh: string; style: CfStyle }[] = [
  { k: "red", th: "พื้นแดงอ่อน อักษรแดงเข้ม", en: "Light red fill, dark red text", zh: "浅红填充深红色文本", style: { bg: "#ffc7ce", fc: "#9c0006" } },
  { k: "yellow", th: "พื้นเหลือง อักษรเหลืองเข้ม", en: "Yellow fill, dark yellow text", zh: "黄填充深黄色文本", style: { bg: "#ffeb9c", fc: "#9c5700" } },
  { k: "green", th: "พื้นเขียว อักษรเขียวเข้ม", en: "Green fill, dark green text", zh: "绿填充深绿色文本", style: { bg: "#c6efce", fc: "#006100" } },
  { k: "redtext", th: "อักษรแดง", en: "Red text", zh: "红色文本", style: { fc: "#c00000" } },
  { k: "bold", th: "ตัวหนา พื้นฟ้า", en: "Bold, blue fill", zh: "加粗蓝色填充", style: { bg: "#ddebf7", b: true } },
];
export function describeCf(r: CfRule, L: (a: string, b: string, c: string) => string): string {
  const op: Record<string, string> = { between: L("ระหว่าง", "between", "介于"), notBetween: L("ไม่อยู่ระหว่าง", "not between", "未介于"), eq: "=", neq: "≠", gt: ">", lt: "<", gte: "≥", lte: "≤" };
  switch (r.type) {
    case "cell": return `${L("ค่า", "Value", "值")} ${op[r.op ?? "gt"]} ${r.a ?? ""}${r.op === "between" || r.op === "notBetween" ? ` – ${r.b ?? ""}` : ""}`;
    case "text": return `${r.textOp === "notContains" ? L("ไม่มีคำว่า", "Does not contain", "不包含") : r.textOp === "begins" ? L("ขึ้นต้นด้วย", "Begins with", "开头是") : r.textOp === "ends" ? L("ลงท้ายด้วย", "Ends with", "结尾是") : L("มีคำว่า", "Contains", "包含")} "${r.text ?? ""}"`;
    case "blank": return L("ช่องว่าง", "Blank", "空值"); case "noblank": return L("ไม่ว่าง", "Not blank", "非空");
    case "dup": return L("ค่าซ้ำ", "Duplicate values", "重复值"); case "unique": return L("ค่าไม่ซ้ำ", "Unique values", "唯一值");
    case "top": return L(`มากสุด ${r.n ?? 10}${r.pct ? "%" : " อันดับ"}`, `Top ${r.n ?? 10}${r.pct ? "%" : ""}`, `前 ${r.n ?? 10}${r.pct ? "%" : ""}`);
    case "bottom": return L(`น้อยสุด ${r.n ?? 10}${r.pct ? "%" : " อันดับ"}`, `Bottom ${r.n ?? 10}${r.pct ? "%" : ""}`, `后 ${r.n ?? 10}${r.pct ? "%" : ""}`);
    case "aboveAvg": return L("สูงกว่าค่าเฉลี่ย", "Above average", "高于平均值"); case "belowAvg": return L("ต่ำกว่าค่าเฉลี่ย", "Below average", "低于平均值");
    case "bar": return L("แถบข้อมูล", "Data bar", "数据条"); case "scale": return L("ระดับสี", "Color scale", "色阶"); case "icons": return L("ชุดไอคอน", "Icon set", "图标集");
    case "formula": return `${L("สูตร", "Formula", "公式")}: ${r.f ?? ""}`;
  }
}
function Swatch({ r }: { r: CfRule }) {
  if (r.type === "bar") return <span className="inline-block h-4 w-14 rounded-sm" style={{ background: `linear-gradient(90deg, ${r.color ?? "#638ec6"} 60%, transparent 60%)` }} />;
  if (r.type === "scale") return <span className="inline-block h-4 w-14 rounded-sm" style={{ background: `linear-gradient(90deg, ${(r.colors ?? ["#f8696b", "#ffeb84", "#63be7b"]).join(",")})` }} />;
  if (r.type === "icons") return <span className="text-[13px]">{ICON_SETS[r.icons ?? "arrows3"].map((x, i) => <span key={i} style={{ color: x.color }}>{x.ch}</span>)}</span>;
  return <span className="inline-block px-2 rounded-sm text-[11.5px]" style={{ background: r.style?.bg, color: r.style?.fc, fontWeight: r.style?.b ? 700 : undefined }}>AaBb 123</span>;
}
export function CfEditor({ init, onSave, onCancel }: { init: CfRule; onSave: (r: CfRule) => void; onCancel: () => void }) {
  const { L } = useI18n();
  const ops = useOps();
  const [r, setR] = useState<CfRule>(init);
  const set = (p: Partial<CfRule>) => setR((x) => ({ ...x, ...p }));
  const types: [CfType, string][] = [["cell", L("ค่าในช่อง (มากกว่า/น้อยกว่า/ระหว่าง/เท่ากับ)", "Cell value (>, <, between, =)", "单元格值")], ["text", L("ข้อความที่มีคำว่า", "Text that contains", "文本包含")], ["blank", L("ช่องว่าง", "Blanks", "空值")], ["noblank", L("ไม่ว่าง", "No blanks", "非空值")], ["dup", L("ค่าซ้ำ", "Duplicate values", "重复值")], ["unique", L("ค่าไม่ซ้ำ", "Unique values", "唯一值")], ["top", L("มากสุด N", "Top N", "前 N")], ["bottom", L("น้อยสุด N", "Bottom N", "后 N")], ["aboveAvg", L("สูงกว่าค่าเฉลี่ย", "Above average", "高于平均")], ["belowAvg", L("ต่ำกว่าค่าเฉลี่ย", "Below average", "低于平均")], ["bar", L("แถบข้อมูล", "Data bar", "数据条")], ["scale", L("ระดับสี", "Color scale", "色阶")], ["icons", L("ชุดไอคอน", "Icon set", "图标集")], ["formula", L("ใช้สูตรกำหนด", "Use a formula", "使用公式")]];
  const styled = !["bar", "scale", "icons"].includes(r.type);
  return (
    <div className="space-y-3 rounded-xl border border-brand/40 p-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <label><Lbl>{L("ชนิดกฎ", "Rule type", "规则类型")}</Lbl><select aria-label={L("ชนิดกฎ", "Rule type", "规则类型")} value={r.type} onChange={(e) => set({ type: e.target.value as CfType })} className={inputCls}>{types.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label><Lbl>{L("ใช้กับช่วง", "Applies to", "应用于")}</Lbl><input aria-label={L("ใช้กับช่วง", "Applies to", "应用于")} value={r.ref} onChange={(e) => set({ ref: e.target.value.toUpperCase() })} className={`${inputCls} font-mono`} /></label>
      </div>
      {r.type === "cell" ? <div className="grid sm:grid-cols-3 gap-2">
        <select aria-label={L("เงื่อนไข", "Condition", "条件")} value={r.op ?? "gt"} onChange={(e) => set({ op: e.target.value as ValidationOp })} className={inputCls}>{ops.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <input aria-label={L("ค่า", "Value", "值")} value={r.a ?? ""} onChange={(e) => set({ a: e.target.value })} placeholder={L("ค่า หรือ =สูตร", "value or =formula", "值或 =公式")} className={inputCls} />
        {r.op === "between" || r.op === "notBetween" ? <input aria-label={L("ถึง", "and", "到")} value={r.b ?? ""} onChange={(e) => set({ b: e.target.value })} className={inputCls} /> : null}
      </div> : null}
      {r.type === "text" ? <div className="grid sm:grid-cols-2 gap-2"><select value={r.textOp ?? "contains"} onChange={(e) => set({ textOp: e.target.value as CfRule["textOp"] })} className={inputCls}><option value="contains">{L("มีคำว่า", "contains", "包含")}</option><option value="notContains">{L("ไม่มีคำว่า", "does not contain", "不包含")}</option><option value="begins">{L("ขึ้นต้นด้วย", "begins with", "开头是")}</option><option value="ends">{L("ลงท้ายด้วย", "ends with", "结尾是")}</option></select><input aria-label={L("ข้อความ", "Text", "文本")} value={r.text ?? ""} onChange={(e) => set({ text: e.target.value })} className={inputCls} /></div> : null}
      {r.type === "top" || r.type === "bottom" ? <div className="flex gap-3 items-center"><input aria-label="N" type="number" min={1} max={1000} value={r.n ?? 10} onChange={(e) => set({ n: Number(e.target.value) || 10 })} className={`${inputCls} w-24`} /><Chk checked={!!r.pct} onChange={(x) => set({ pct: x || undefined })}>{L("เป็นร้อยละ (%)", "As percent (%)", "百分比")}</Chk></div> : null}
      {r.type === "formula" ? <label className="block"><Lbl>{L("สูตร (เทียบกับช่องซ้ายบนของช่วง) เช่น =$D2>1000 หรือ =MOD(ROW(),2)=0", "Formula (relative to the top-left cell), e.g. =$D2>1000 or =MOD(ROW(),2)=0", "公式（相对左上角）如 =$D2>1000")}</Lbl><input aria-label={L("สูตร", "Formula", "公式")} value={r.f ?? ""} onChange={(e) => set({ f: e.target.value })} className={`${inputCls} font-mono`} /></label> : null}
      {r.type === "bar" ? <label className="flex items-center gap-2 text-[12.5px]">{L("สีแถบ", "Bar color", "条形颜色")}<input type="color" value={r.color ?? "#638ec6"} onChange={(e) => set({ color: e.target.value })} className="h-7 w-10" /></label> : null}
      {r.type === "scale" ? <div className="flex items-center gap-2 text-[12.5px]">{(r.colors ?? ["#f8696b", "#ffeb84", "#63be7b"]).map((c, i) => <input key={i} type="color" aria-label={`color ${i + 1}`} value={c} onChange={(e) => { const cs = [...(r.colors ?? ["#f8696b", "#ffeb84", "#63be7b"])]; cs[i] = e.target.value; set({ colors: cs }); }} className="h-7 w-10" />)}
        <Button size="sm" variant="ghost" onClick={() => set({ colors: (r.colors ?? ["#f8696b", "#ffeb84", "#63be7b"]).length === 3 ? ["#ffffff", "#63be7b"] : ["#f8696b", "#ffeb84", "#63be7b"] })}>{(r.colors?.length ?? 3) === 3 ? L("2 สี", "2 colors", "双色") : L("3 สี", "3 colors", "三色")}</Button></div> : null}
      {r.type === "icons" ? <div className="flex gap-2">{(Object.keys(ICON_SETS) as NonNullable<CfRule["icons"]>[]).map((k) => <button type="button" key={k} onClick={() => set({ icons: k })} className={`px-2 py-1 rounded-lg border ${r.icons === k ? "border-brand bg-brand/10" : "border-line"}`}>{ICON_SETS[k].map((x, i) => <span key={i} style={{ color: x.color }}>{x.ch}</span>)}</button>)}</div> : null}
      {styled ? <div><Lbl>{L("รูปแบบเมื่อตรงเงื่อนไข", "Format when true", "满足条件时的格式")}</Lbl>
        <div className="flex flex-wrap gap-1.5">{CF_PRESETS.map((p) => <button type="button" key={p.k} onClick={() => set({ style: p.style })} className={`px-2 py-1 rounded-md border text-[11.5px] ${JSON.stringify(r.style) === JSON.stringify(p.style) ? "border-brand ring-1 ring-brand/30" : "border-line"}`} style={{ background: p.style.bg, color: p.style.fc, fontWeight: p.style.b ? 700 : undefined }}>{L(p.th, p.en, p.zh)}</button>)}</div>
        <div className="flex flex-wrap items-center gap-3 mt-2 text-[12.5px]"><label className="flex items-center gap-1.5">{L("สีพื้น", "Fill", "填充")}<input type="color" value={r.style?.bg ?? "#ffffff"} onChange={(e) => set({ style: { ...r.style, bg: e.target.value } })} className="h-7 w-10" /></label><label className="flex items-center gap-1.5">{L("สีอักษร", "Font", "字体")}<input type="color" value={r.style?.fc ?? "#000000"} onChange={(e) => set({ style: { ...r.style, fc: e.target.value } })} className="h-7 w-10" /></label><Chk checked={!!r.style?.b} onChange={(x) => set({ style: { ...r.style, b: x || undefined } })}>{L("หนา", "Bold", "加粗")}</Chk><Chk checked={!!r.stop} onChange={(x) => set({ stop: x || undefined })}>{L("หยุดถ้าตรง", "Stop if true", "如果为真则停止")}</Chk></div>
      </div> : null}
      <div className="flex items-center justify-between"><span className="text-[11.5px] text-muted flex items-center gap-2">{L("ตัวอย่าง", "Preview", "预览")} <Swatch r={r} /></span><span className="flex gap-2"><Button size="sm" variant="ghost" onClick={onCancel}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button size="sm" variant="primary" data-guide="sheet-cf-save" onClick={() => onSave(r)}>{L("บันทึกกฎ", "Save rule", "保存规则")}</Button></span></div>
    </div>
  );
}
export function CfDialog({ rules, selRef, newRule, onSave, onClose }: { rules: CfRule[]; selRef: string; newRule?: CfRule; onSave: (rules: CfRule[]) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [list, setList] = useState<CfRule[]>(rules);
  const [ed, setEd] = useState<{ i: number | null; r: CfRule } | null>(newRule ? { i: null, r: newRule } : null);
  const mv = (i: number, d: number) => setList((ls) => { const o = [...ls]; const j = i + d; if (j < 0 || j >= o.length) return ls; [o[i], o[j]] = [o[j], o[i]]; return o; });
  const quickOnly = !!newRule && !rules.length;
  return (
    <Modal open onClose={onClose} size="lg" title={L("จัดรูปแบบตามเงื่อนไข — จัดการกฎ", "Conditional formatting — rules manager", "条件格式 — 规则管理器")}
      footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" disabled={!!ed} onClick={() => onSave(list)}>{L("ใช้", "Apply", "应用")}</Button></>}>
      {!quickOnly ? <div className="flex justify-between items-center mb-2"><p className="text-[12px] text-muted">{L("กฎบนสุดมีลำดับสำคัญสูงสุด", "Rules higher in the list take precedence", "列表靠上的规则优先")}</p><Button size="sm" variant="soft" onClick={() => setEd({ i: null, r: { id: `cf${Date.now().toString(36)}`, ref: selRef, type: "cell", op: "gt", a: "0", style: CF_PRESETS[0].style } })}><Plus size={13} />{L("กฎใหม่", "New rule", "新建规则")}</Button></div> : null}
      {!quickOnly ? <div className="rounded-lg border border-line divide-y divide-line mb-3">
        {list.length ? list.map((r, i) => <div key={r.id} className="flex items-center gap-2 px-3 py-1.5 text-[12.5px]"><span className="flex-1 truncate">{describeCf(r, L)}</span><Swatch r={r} /><span className="font-mono text-muted w-24 truncate">{r.ref}</span>
          <button type="button" aria-label="up" onClick={() => mv(i, -1)} className="p-1 rounded hover:bg-surface2"><ArrowUp size={13} /></button><button type="button" aria-label="down" onClick={() => mv(i, 1)} className="p-1 rounded hover:bg-surface2"><ArrowDown size={13} /></button>
          <button type="button" aria-label="edit" onClick={() => setEd({ i, r })} className="p-1 rounded hover:bg-surface2"><Pencil size={13} /></button><button type="button" aria-label="delete" onClick={() => setList(list.filter((_, j) => j !== i))} className="p-1 rounded hover:bg-surface2 text-danger"><Trash2 size={13} /></button></div>)
          : <p className="px-3 py-3 text-[12.5px] text-muted">{L("ยังไม่มีกฎในชีตนี้", "No rules on this sheet yet", "此工作表暂无规则")}</p>}
      </div> : null}
      {ed ? <CfEditor init={ed.r} onCancel={() => (quickOnly ? onClose() : setEd(null))} onSave={(r) => { const next = ed.i == null ? [r, ...list] : list.map((x, j) => (j === ed.i ? r : x)); if (quickOnly) onSave(next); else { setList(next); setEd(null); } }} /> : null}
    </Modal>
  );
}
