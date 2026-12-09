"use client";
// =====================================================================
// ชีตงาน — หน้าต่างเครื่องมือ: จัดรูปแบบเซลล์ (Ctrl+1) · เรียงหลายระดับ · ค้นหา/แทนที่ · ลบรายการซ้ำ · แยกข้อความเป็นคอลัมน์
//   ไปที่ / ไปที่แบบพิเศษ · วางแบบพิเศษ · ชื่อช่วง · ป้องกันชีต/ไฟล์ · จัดรูปแบบเป็นตาราง · แทรกฟังก์ชัน · ขนาดแถว/คอลัมน์ · แท็กคน (@)
//   หน้าต่างไม่แก้ข้อมูลเอง — ส่งผลลัพธ์ให้ตัวแก้ (ตัวแก้ตรวจสิทธิ์/การป้องกันชีตก่อนบันทึก)
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { X, ArrowUp, ArrowDown, Trash2, Plus, Search, Loader2, UserRound } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import type { BorderSide, CellStyle, NumFmt, NamedRange, Person } from "@/lib/sheets/model";
import { NAME_RE } from "@/lib/sheets/model";
import { CUSTOM_EXAMPLES, DATE_CODES, FRACTION_CODES, SPECIAL_CODES, TIME_CODES, buildCode, categoryOf, fmtFromCode, formatCode, FMT_CODE, type NfCategory } from "@/lib/sheets/numfmt";
import type { BorderPreset, PasteMode, SortKey, SpecialKind, SplitOpts } from "@/lib/sheets/ops";
import { splitText } from "@/lib/sheets/ops";
import { TABLE_STYLES } from "@/lib/sheets/io";
import { FN_CATS, FN_DOCS, type FnCat } from "@/lib/sheets/funcdocs";
import { ColorGrid, FONTS, SIZES } from "./ribbon";

type Lf = (th: string, en: string, zh: string) => string;
const Lbl = ({ children }: { children: React.ReactNode }) => <span className="block text-[11.5px] text-muted mb-1">{children}</span>;
const Chk = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <label className="flex items-center gap-2 text-[12.5px] cursor-pointer select-none"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--c-brand))]" />{children}</label>
);
const inputCls = "h-8 w-full rounded-lg border border-line bg-surface px-2 text-[12.5px]";
function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return <div role="tablist" className="flex flex-wrap gap-1 border-b border-line mb-3">{items.map(([k, t]) => <button type="button" role="tab" aria-selected={value === k} key={k} onClick={() => onChange(k)} className={`h-8 px-3 text-[12.5px] border-b-2 -mb-px ${value === k ? "border-brand text-brand font-semibold" : "border-transparent text-muted"}`}>{t}</button>)}</div>;
}
/** แผงลอย (ไม่บังตาราง) — ใช้กับค้นหา/แทนที่ */
export function FloatPanel({ title, onClose, children, guide }: { title: string; onClose: () => void; children: React.ReactNode; guide?: string }) {
  return (
    <div data-guide={guide} role="dialog" aria-label={title} className="fixed right-4 top-24 z-[70] w-[min(420px,calc(100vw-32px))] rounded-2xl border border-line bg-surface shadow-pop">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-line"><h3 className="text-[13px] font-semibold">{title}</h3><button type="button" aria-label="close" onClick={onClose} className="p-1 rounded-md hover:bg-surface2 text-muted"><X size={16} /></button></div>
      <div className="p-4 max-h-[70vh] overflow-y-auto">{children}</div>
    </div>
  );
}

// ═══ จัดรูปแบบเซลล์ ═══
export type FormatResult = { nfChanged: boolean; nf?: string; fmt?: NumFmt; patch: Partial<Record<keyof CellStyle, unknown>>; border?: { preset: BorderPreset; line: BorderSide } };
export function FormatDialog({ init, st0, nf0, fmt0, sample, onApply, onClose }: { init?: string; st0: CellStyle; nf0?: string; fmt0?: NumFmt; sample: number | string | null; onApply: (r: FormatResult) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [tab, setTab] = useState<string>(init ?? "number");
  const code0 = nf0 ?? (fmt0 ? FMT_CODE[fmt0] : undefined);
  const [cat, setCat] = useState<NfCategory>(categoryOf(code0));
  const decOf = (c?: string) => { const m = /\.(0+)/.exec(c ?? ""); return m ? m[1].length : c ? 0 : 2; };
  const [dec, setDec] = useState(decOf(code0)), [thou, setThou] = useState(!code0 || /#,##0/.test(code0)), [neg, setNeg] = useState<0 | 1 | 2 | 3>(/\[Red\]\(/.test(code0 ?? "") ? 3 : /\(/.test(code0 ?? "") ? 2 : /\[Red\]/.test(code0 ?? "") ? 1 : 0);
  const [sym, setSym] = useState(/"\$"/.test(code0 ?? "") ? "$" : "฿");
  const [pick, setPick] = useState(code0 ?? ""), [custom, setCustom] = useState(code0 ?? "General");
  const [d, setD] = useState<CellStyle>({ ...st0 });
  const [border, setBorder] = useState<BorderPreset | null>(null), [line, setLine] = useState<BorderSide>({ s: "thin" });
  const code = cat === "custom" ? (custom.trim() && custom.trim() !== "General" ? custom.trim() : undefined) : ["date", "time", "fraction", "special"].includes(cat) ? pick || undefined : buildCode(cat, { dec, thou, neg, sym });
  const sampleNum = typeof sample === "number" ? sample : cat === "date" || cat === "time" ? 46364.5625 : 1234.5678;
  const preview = code ? formatCode(cat === "text" && typeof sample === "string" ? sample : sampleNum, code) : { text: String(sample ?? sampleNum) };
  const set = (k: keyof CellStyle, v: unknown) => setD((x) => ({ ...x, [k]: v === "" || v === false || v == null ? undefined : v }));
  const cats: [NfCategory, string][] = [["general", L("ทั่วไป", "General", "常规")], ["number", L("ตัวเลข", "Number", "数值")], ["currency", L("สกุลเงิน", "Currency", "货币")], ["accounting", L("บัญชี", "Accounting", "会计专用")], ["date", L("วันที่", "Date", "日期")], ["time", L("เวลา", "Time", "时间")], ["percent", L("ร้อยละ", "Percentage", "百分比")], ["fraction", L("เศษส่วน", "Fraction", "分数")], ["scientific", L("วิทยาศาสตร์", "Scientific", "科学记数")], ["text", L("ข้อความ", "Text", "文本")], ["special", L("พิเศษ (เลขนำหน้า 0)", "Special (leading zeros)", "特殊")], ["custom", L("กำหนดเอง", "Custom", "自定义")]];
  const listFor = cat === "date" ? DATE_CODES : cat === "time" ? TIME_CODES : cat === "fraction" ? FRACTION_CODES : cat === "special" ? SPECIAL_CODES : [];
  const apply = () => {
    const patch: FormatResult["patch"] = {};
    for (const k of new Set([...Object.keys(st0), ...Object.keys(d)]) as Set<keyof CellStyle>) if (JSON.stringify(st0[k]) !== JSON.stringify(d[k])) patch[k] = d[k];
    const nfChanged = code !== code0;
    onApply({ nfChanged, nf: code, fmt: cat === "general" ? undefined : fmtFromCode(code), patch, border: border ? { preset: border, line } : undefined });
  };
  const borderBtns: [BorderPreset, string][] = [["none", L("ไม่มี", "None", "无")], ["outer", L("เส้นนอก", "Outline", "外边框")], ["inner", L("เส้นใน", "Inside", "内部")], ["all", L("ทั้งหมด", "All", "全部")], ["top", L("บน", "Top", "上")], ["bottom", L("ล่าง", "Bottom", "下")], ["left", L("ซ้าย", "Left", "左")], ["right", L("ขวา", "Right", "右")]];
  return (
    <Modal open onClose={onClose} size="lg" title={L("จัดรูปแบบเซลล์", "Format cells", "设置单元格格式")}
      footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" data-guide="sheet-format-ok" onClick={apply}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <Tabs value={tab} onChange={setTab} items={[["number", L("ตัวเลข", "Number", "数字")], ["align", L("การจัดแนว", "Alignment", "对齐")], ["font", L("แบบอักษร", "Font", "字体")], ["border", L("เส้นขอบ", "Border", "边框")], ["fill", L("สีพื้น", "Fill", "填充")], ["protect", L("การป้องกัน", "Protection", "保护")]]} />
      {tab === "number" ? (
        <div className="grid sm:grid-cols-[170px_1fr] gap-3">
          <div role="listbox" aria-label={L("หมวด", "Category", "分类")} className="flex sm:flex-col flex-wrap gap-0.5">
            {cats.map(([k, t]) => <button type="button" role="option" aria-selected={cat === k} key={k} onClick={() => { setCat(k); if (["date", "time", "fraction", "special"].includes(k)) setPick((k === "date" ? DATE_CODES : k === "time" ? TIME_CODES : k === "fraction" ? FRACTION_CODES : SPECIAL_CODES)[0]); if (k === "custom") setCustom(code ?? "General"); }} className={`text-left px-2.5 py-1.5 rounded-lg text-[12.5px] ${cat === k ? "bg-brand/12 text-brand font-semibold" : "hover:bg-surface2"}`}>{t}</button>)}
          </div>
          <div className="space-y-3 min-w-0">
            <div className="rounded-lg border border-line bg-surface2 px-3 py-2"><Lbl>{L("ตัวอย่าง", "Sample", "示例")}</Lbl><span className="font-mono text-[13px]" style={{ color: preview.color }}>{preview.text || " "}</span></div>
            {["number", "currency", "accounting", "percent", "scientific"].includes(cat) ? (
              <div className="grid grid-cols-2 gap-3">
                <label><Lbl>{L("ทศนิยม (ตำแหน่ง)", "Decimal places", "小数位数")}</Lbl><input type="number" min={0} max={10} value={dec} onChange={(e) => setDec(Math.max(0, Math.min(10, Number(e.target.value) || 0)))} className={inputCls} /></label>
                {cat === "currency" || cat === "accounting" ? <label><Lbl>{L("สัญลักษณ์", "Symbol", "符号")}</Lbl><select value={sym} onChange={(e) => setSym(e.target.value)} className={inputCls}><option value="฿">฿</option><option value="$">$</option><option value="€">€</option><option value="¥">¥</option><option value="">{L("ไม่มี", "None", "无")}</option></select></label> : null}
                {cat === "number" ? <div className="flex items-end pb-1.5"><Chk checked={thou} onChange={setThou}>{L("ใช้ตัวคั่นหลักพัน (,)", "Use 1000 separator (,)", "使用千位分隔符")}</Chk></div> : null}
                {cat === "number" || cat === "currency" ? <label className="col-span-2"><Lbl>{L("จำนวนติดลบ", "Negative numbers", "负数")}</Lbl><select value={neg} onChange={(e) => setNeg(Number(e.target.value) as 0)} className={inputCls}><option value={0}>-1,234.10</option><option value={1}>-1,234.10 ({L("สีแดง", "red", "红色")})</option><option value={2}>(1,234.10)</option><option value={3}>(1,234.10) ({L("สีแดง", "red", "红色")})</option></select></label> : null}
              </div>
            ) : null}
            {listFor.length ? <div><Lbl>{L("ชนิด", "Type", "类型")}</Lbl><div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">{listFor.map((c) => <button type="button" key={c} onClick={() => setPick(c)} className={`text-left px-2.5 py-1 rounded-md text-[12.5px] flex justify-between gap-2 ${pick === c ? "bg-brand/12 text-brand" : "hover:bg-surface2"}`}><span className="font-mono">{c}</span><span className="text-muted">{formatCode(cat === "special" ? 42 : sampleNum, c).text}</span></button>)}</div></div> : null}
            {cat === "custom" ? <div><Lbl>{L("รหัสรูปแบบ (แบบ Excel)", "Format code (Excel style)", "格式代码（Excel）")}</Lbl><input aria-label={L("รหัสรูปแบบ", "Format code", "格式代码")} value={custom} onChange={(e) => setCustom(e.target.value)} className={`${inputCls} font-mono`} />
              <div className="mt-2 flex flex-wrap gap-1">{CUSTOM_EXAMPLES.map((c) => <button type="button" key={c} onClick={() => setCustom(c)} className="px-1.5 py-0.5 rounded bg-surface2 text-[11px] font-mono hover:bg-brand/10">{c}</button>)}</div>
              <p className="mt-2 text-[11.5px] text-muted">{L("0 = หลักบังคับ · # = หลักถ้ามี · , = คั่นพัน · \"ข้อความ\" · [Red] สีแดง · ; แยก บวก;ลบ;ศูนย์;ข้อความ · dd/mm/yyyy · bbbb = ปี พ.ศ.", "0 = required digit · # = optional digit · , = thousands · \"text\" · [Red] colour · ; separates pos;neg;zero;text · dd/mm/yyyy · bbbb = Buddhist year", "0 = 必需位 · # = 可选位 · , = 千位 · \"文本\" · [Red] 红色 · ; 分隔 正;负;零;文本 · dd/mm/yyyy · bbbb = 佛历年")}</p></div> : null}
            {cat === "text" ? <p className="text-[12px] text-muted">{L("ช่องจะเก็บสิ่งที่พิมพ์เป็นข้อความทั้งหมด (เช่น รหัส 00123 ไม่หายเลข 0)", "Cells keep exactly what you type as text (e.g. 00123 keeps its zeros)", "单元格将输入内容按文本保存（如 00123 保留前导零）")}</p> : null}
          </div>
        </div>
      ) : null}
      {tab === "align" ? (
        <div className="grid sm:grid-cols-2 gap-3">
          <label><Lbl>{L("แนวนอน", "Horizontal", "水平对齐")}</Lbl><select value={d.ha ?? ""} onChange={(e) => set("ha", e.target.value)} className={inputCls}><option value="">{L("ทั่วไป", "General", "常规")}</option><option value="left">{L("ชิดซ้าย", "Left", "靠左")}</option><option value="center">{L("กึ่งกลาง", "Center", "居中")}</option><option value="right">{L("ชิดขวา", "Right", "靠右")}</option><option value="justify">{L("กระจาย", "Justify", "两端对齐")}</option></select></label>
          <label><Lbl>{L("แนวตั้ง", "Vertical", "垂直对齐")}</Lbl><select value={d.va ?? ""} onChange={(e) => set("va", e.target.value)} className={inputCls}><option value="">{L("ค่าเริ่มต้น", "Default", "默认")}</option><option value="top">{L("บน", "Top", "靠上")}</option><option value="middle">{L("กึ่งกลาง", "Middle", "居中")}</option><option value="bottom">{L("ล่าง", "Bottom", "靠下")}</option></select></label>
          <label><Lbl>{L("เยื้อง", "Indent", "缩进")}</Lbl><input type="number" min={0} max={15} value={d.ind ?? 0} onChange={(e) => set("ind", Number(e.target.value) || undefined)} className={inputCls} /></label>
          <label><Lbl>{L("หมุนข้อความ (องศา −90 ถึง 90)", "Rotation (degrees −90 to 90)", "旋转角度（−90 至 90）")}</Lbl><input type="number" min={-90} max={90} value={d.rot ?? 0} onChange={(e) => set("rot", Math.max(-90, Math.min(90, Number(e.target.value) || 0)) || undefined)} className={inputCls} /></label>
          <Chk checked={!!d.wrap} onChange={(v) => set("wrap", v)}>{L("ตัดข้อความขึ้นบรรทัดใหม่", "Wrap text", "自动换行")}</Chk>
        </div>
      ) : null}
      {tab === "font" ? (
        <div className="grid sm:grid-cols-2 gap-3">
          <label><Lbl>{L("แบบอักษร", "Font", "字体")}</Lbl><select value={d.ff ?? ""} onChange={(e) => set("ff", e.target.value)} className={inputCls}><option value="">{L("ค่าเริ่มต้น", "Default", "默认")}</option>{FONTS.map((f) => <option key={f} value={f}>{f}</option>)}</select></label>
          <label><Lbl>{L("ขนาด", "Size", "字号")}</Lbl><select value={d.fs ?? ""} onChange={(e) => set("fs", e.target.value ? Number(e.target.value) : undefined)} className={inputCls}><option value="">10</option>{SIZES.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <div className="flex flex-wrap gap-4 sm:col-span-2"><Chk checked={!!d.b} onChange={(v) => set("b", v)}>{L("ตัวหนา", "Bold", "加粗")}</Chk><Chk checked={!!d.i} onChange={(v) => set("i", v)}>{L("ตัวเอียง", "Italic", "倾斜")}</Chk><Chk checked={!!d.u} onChange={(v) => set("u", v)}>{L("ขีดเส้นใต้", "Underline", "下划线")}</Chk><Chk checked={!!d.s} onChange={(v) => set("s", v)}>{L("ขีดฆ่า", "Strikethrough", "删除线")}</Chk></div>
          <div className="sm:col-span-2"><Lbl>{L("สีตัวอักษร", "Color", "颜色")}</Lbl><ColorGrid noneLabel={L("อัตโนมัติ", "Automatic", "自动")} onPick={(c) => set("fc", c)} /></div>
          <div className="sm:col-span-2 rounded-lg border border-line px-3 py-2" style={{ fontFamily: d.ff, fontSize: d.fs ? d.fs * 4 / 3 : undefined, fontWeight: d.b ? 700 : undefined, fontStyle: d.i ? "italic" : undefined, textDecoration: [d.u ? "underline" : "", d.s ? "line-through" : ""].join(" ").trim() || undefined, color: d.fc }}>AaBbCc กขค 123</div>
        </div>
      ) : null}
      {tab === "border" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">{borderBtns.map(([k, t]) => <button type="button" key={k} onClick={() => setBorder(k)} className={`h-8 px-3 rounded-lg border text-[12.5px] ${border === k ? "border-brand bg-brand/10 text-brand" : "border-line hover:bg-surface2"}`}>{t}</button>)}</div>
          <div className="grid sm:grid-cols-2 gap-3">
            <label><Lbl>{L("แบบเส้น", "Line style", "线条样式")}</Lbl><select value={line.s} onChange={(e) => setLine({ ...line, s: e.target.value as BorderSide["s"] })} className={inputCls}>{(["thin", "medium", "thick", "dashed", "dotted", "double"] as const).map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
            <div><Lbl>{L("สีเส้น", "Line color", "线条颜色")}</Lbl><ColorGrid noneLabel={L("อัตโนมัติ (ดำ)", "Automatic (black)", "自动（黑）")} onPick={(c) => setLine({ ...line, c: c ?? undefined })} /></div>
          </div>
          <p className="text-[11.5px] text-muted">{L("เลือกแบบเส้น/สีก่อน แล้วกดตำแหน่งเส้น — ใช้กับทุกช่องที่เลือกเมื่อกดตกลง", "Pick a style/colour, then a position — applied to the whole selection on OK", "先选样式/颜色，再选位置 — 确定后应用于整个选区")}</p>
        </div>
      ) : null}
      {tab === "fill" ? <div className="space-y-2"><ColorGrid noneLabel={L("ไม่มีสีพื้น", "No color", "无颜色")} onPick={(c) => set("bg", c)} /><div className="h-10 rounded-lg border border-line" style={{ background: d.bg }} /></div> : null}
      {tab === "protect" ? <div className="space-y-2"><Chk checked={!d.unlocked} onChange={(v) => set("unlocked", !v)}>{L("ล็อกช่อง", "Locked", "锁定")}</Chk><p className="text-[12px] text-muted">{L("การล็อกมีผลเมื่อ \"ป้องกันชีต\" (แท็บมุมมอง) — ช่องที่ไม่ล็อกยังพิมพ์ได้", "Locking takes effect only after \"Protect sheet\" (View tab) — unlocked cells stay editable", "锁定仅在“保护工作表”（视图选项卡）后生效 — 未锁定单元格仍可编辑")}</p></div> : null}
    </Modal>
  );
}

// ═══ เรียงหลายระดับ ═══
export function SortDialog({ cols, header0, onApply, onClose }: { cols: { c: number; label: string }[]; header0: boolean; onApply: (keys: SortKey[], header: boolean) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [header, setHeader] = useState(header0);
  const [keys, setKeys] = useState<SortKey[]>([{ c: cols[0]?.c ?? 0, dir: 1, by: "value" }]);
  const up = (i: number, k: Partial<SortKey>) => setKeys((ks) => ks.map((x, j) => (j === i ? { ...x, ...k } : x)));
  const mv = (i: number, d: number) => setKeys((ks) => { const o = [...ks]; const j = i + d; if (j < 0 || j >= o.length) return ks; [o[i], o[j]] = [o[j], o[i]]; return o; });
  return (
    <Modal open onClose={onClose} size="lg" title={L("เรียงข้อมูล (หลายระดับ)", "Sort (multi-level)", "排序（多级）")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(keys, header)}>{L("เรียง", "Sort", "排序")}</Button></>}>
      <div className="flex items-center justify-between mb-3"><Button size="sm" variant="soft" onClick={() => setKeys([...keys, { c: cols[0]?.c ?? 0, dir: 1, by: "value" }])}><Plus size={13} />{L("เพิ่มระดับ", "Add level", "添加条件")}</Button><Chk checked={header} onChange={setHeader}>{L("ข้อมูลมีแถวหัว", "My data has headers", "数据包含标题")}</Chk></div>
      <div className="space-y-2">
        {keys.map((k, i) => (
          <div key={i} className="grid grid-cols-[60px_1fr_1fr_1fr_auto] gap-2 items-center text-[12.5px]">
            <span className="text-muted">{i === 0 ? L("เรียงตาม", "Sort by", "主要") : L("แล้วตาม", "Then by", "次要")}</span>
            <select aria-label={L("คอลัมน์", "Column", "列")} value={k.c} onChange={(e) => up(i, { c: Number(e.target.value) })} className={inputCls}>{cols.map((c) => <option key={c.c} value={c.c}>{c.label}</option>)}</select>
            <select aria-label={L("เรียงจาก", "Sort on", "排序依据")} value={k.by ?? "value"} onChange={(e) => up(i, { by: e.target.value as SortKey["by"], color: k.color ?? "#ffff00" })} className={inputCls}><option value="value">{L("ค่าในช่อง", "Cell values", "单元格值")}</option><option value="bg">{L("สีพื้น", "Cell color", "单元格颜色")}</option><option value="fc">{L("สีตัวอักษร", "Font color", "字体颜色")}</option></select>
            {k.by === "bg" || k.by === "fc" ? <span className="flex items-center gap-2"><input type="color" aria-label={L("สี", "Color", "颜色")} value={k.color ?? "#ffff00"} onChange={(e) => up(i, { color: e.target.value })} className="h-8 w-10" /><select value={k.dir} onChange={(e) => up(i, { dir: Number(e.target.value) as 1 })} className={inputCls}><option value={1}>{L("ไว้บนสุด", "On top", "在顶端")}</option><option value={-1}>{L("ไว้ล่างสุด", "On bottom", "在底端")}</option></select></span>
              : <select aria-label={L("ลำดับ", "Order", "次序")} value={k.dir} onChange={(e) => up(i, { dir: Number(e.target.value) as 1 })} className={inputCls}><option value={1}>{L("น้อย → มาก (ก → ฮ)", "Smallest → largest (A → Z)", "升序")}</option><option value={-1}>{L("มาก → น้อย (ฮ → ก)", "Largest → smallest (Z → A)", "降序")}</option></select>}
            <span className="flex gap-0.5"><button type="button" aria-label="up" onClick={() => mv(i, -1)} className="p-1 rounded hover:bg-surface2"><ArrowUp size={13} /></button><button type="button" aria-label="down" onClick={() => mv(i, 1)} className="p-1 rounded hover:bg-surface2"><ArrowDown size={13} /></button><button type="button" aria-label="delete" disabled={keys.length <= 1} onClick={() => setKeys(keys.filter((_, j) => j !== i))} className="p-1 rounded hover:bg-surface2 text-danger disabled:opacity-30"><Trash2 size={13} /></button></span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ═══ ค้นหา / แทนที่ ═══
export type FindState = { q: string; rep: string; matchCase: boolean; whole: boolean; lookIn: "formulas" | "values"; scope: "sheet" | "workbook" };
export function FindPanel({ mode, hits, onSearch, onNext, onReplace, onReplaceAll, onPick, onClose, setMode }: {
  mode: "find" | "replace"; setMode: (m: "find" | "replace") => void; hits: { label: string; text: string; i: number }[] | null;
  onSearch: (s: FindState) => void; onNext: (s: FindState) => void; onReplace: (s: FindState) => void; onReplaceAll: (s: FindState) => void; onPick: (i: number) => void; onClose: () => void;
}) {
  const { L } = useI18n();
  const [s, setS] = useState<FindState>({ q: "", rep: "", matchCase: false, whole: false, lookIn: "formulas", scope: "sheet" });
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, [mode]);
  return (
    <FloatPanel guide="sheet-find-panel" title={mode === "find" ? L("ค้นหา", "Find", "查找") : L("ค้นหาและแทนที่", "Find & replace", "查找和替换")} onClose={onClose}>
      <Tabs value={mode} onChange={setMode} items={[["find", L("ค้นหา", "Find", "查找")], ["replace", L("แทนที่", "Replace", "替换")]]} />
      <div className="space-y-2">
        <label className="block"><Lbl>{L("ค้นหาคำ (ใช้ * ? ได้)", "Find what (* ? wildcards)", "查找内容（支持 * ?）")}</Lbl><input ref={ref} aria-label={L("ค้นหาคำ", "Find what", "查找内容")} value={s.q} onChange={(e) => setS({ ...s, q: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onNext(s); } }} className={inputCls} /></label>
        {mode === "replace" ? <label className="block"><Lbl>{L("แทนที่ด้วย", "Replace with", "替换为")}</Lbl><input aria-label={L("แทนที่ด้วย", "Replace with", "替换为")} value={s.rep} onChange={(e) => setS({ ...s, rep: e.target.value })} className={inputCls} /></label> : null}
        <div className="grid grid-cols-2 gap-2">
          <select aria-label={L("ขอบเขต", "Within", "范围")} value={s.scope} onChange={(e) => setS({ ...s, scope: e.target.value as "sheet" })} className={inputCls}><option value="sheet">{L("ชีตนี้", "This sheet", "工作表")}</option><option value="workbook">{L("ทั้งไฟล์", "Workbook", "工作簿")}</option></select>
          <select aria-label={L("ค้นใน", "Look in", "查找范围")} value={s.lookIn} disabled={mode === "replace"} onChange={(e) => setS({ ...s, lookIn: e.target.value as "values" })} className={inputCls}><option value="formulas">{L("สูตร/ค่าที่พิมพ์", "Formulas", "公式")}</option><option value="values">{L("ค่าที่แสดง", "Values", "值")}</option></select>
        </div>
        <div className="flex flex-wrap gap-4"><Chk checked={s.matchCase} onChange={(v) => setS({ ...s, matchCase: v })}>{L("ตรงตัวพิมพ์", "Match case", "区分大小写")}</Chk><Chk checked={s.whole} onChange={(v) => setS({ ...s, whole: v })}>{L("ตรงทั้งช่อง", "Match entire cell", "单元格匹配")}</Chk></div>
        <div className="flex flex-wrap gap-2 pt-1">
          {mode === "replace" ? <><Button size="sm" variant="primary" disabled={!s.q} onClick={() => onReplaceAll(s)}>{L("แทนที่ทั้งหมด", "Replace all", "全部替换")}</Button><Button size="sm" variant="soft" disabled={!s.q} onClick={() => onReplace(s)}>{L("แทนที่", "Replace", "替换")}</Button></> : null}
          <Button size="sm" variant="soft" disabled={!s.q} onClick={() => onSearch(s)}>{L("ค้นหาทั้งหมด", "Find all", "查找全部")}</Button>
          <Button size="sm" variant={mode === "find" ? "primary" : "soft"} disabled={!s.q} onClick={() => onNext(s)}>{L("ถัดไป", "Find next", "查找下一个")}</Button>
        </div>
        {hits ? <div className="mt-2 border-t border-line pt-2"><p className="text-[11.5px] text-muted mb-1">{L(`พบ ${hits.length} ช่อง`, `${hits.length} cell(s) found`, `找到 ${hits.length} 个单元格`)}</p>
          <div className="max-h-52 overflow-y-auto flex flex-col">{hits.slice(0, 500).map((h) => <button type="button" key={h.i} onClick={() => onPick(h.i)} className="text-left px-2 py-1 rounded hover:bg-surface2 text-[12px] flex gap-2"><span className="font-mono text-muted shrink-0 w-28 truncate">{h.label}</span><span className="truncate">{h.text}</span></button>)}</div></div> : null}
      </div>
    </FloatPanel>
  );
}

// ═══ ลบรายการซ้ำ ═══
export function DedupeDialog({ cols, header0, rangeLabel, onApply, onClose }: { cols: { c: number; label: string }[]; header0: boolean; rangeLabel: string; onApply: (cols: number[], header: boolean) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [header, setHeader] = useState(header0), [sel, setSel] = useState<number[]>(cols.map((c) => c.c));
  return (
    <Modal open onClose={onClose} title={L("ลบรายการที่ซ้ำกัน", "Remove duplicates", "删除重复项")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" disabled={!sel.length} onClick={() => onApply(sel, header)}>{L("ลบรายการซ้ำ", "Remove", "删除")}</Button></>}>
      <p className="text-[12.5px] text-muted mb-2">{L(`ช่วง ${rangeLabel} · แถวที่ค่าในคอลัมน์ที่ติ๊กเหมือนกันทั้งหมดจะเหลือแถวแรกแถวเดียว`, `Range ${rangeLabel} · rows whose ticked columns all match keep only the first one`, `区域 ${rangeLabel} · 所选列完全相同的行仅保留第一行`)}</p>
      <div className="flex gap-2 mb-2"><Button size="sm" variant="ghost" onClick={() => setSel(cols.map((c) => c.c))}>{L("เลือกทั้งหมด", "Select all", "全选")}</Button><Button size="sm" variant="ghost" onClick={() => setSel([])}>{L("ไม่เลือก", "Unselect all", "取消全选")}</Button><span className="ml-auto"><Chk checked={header} onChange={setHeader}>{L("ข้อมูลมีแถวหัว", "My data has headers", "数据包含标题")}</Chk></span></div>
      <div className="max-h-64 overflow-y-auto space-y-1 rounded-lg border border-line p-2">{cols.map((c) => <Chk key={c.c} checked={sel.includes(c.c)} onChange={(v) => setSel(v ? [...sel, c.c] : sel.filter((x) => x !== c.c))}>{c.label}</Chk>)}</div>
    </Modal>
  );
}

// ═══ แยกข้อความเป็นคอลัมน์ ═══
export function TextToColumnsDialog({ samples, onApply, onClose }: { samples: string[]; onApply: (o: SplitOpts) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [mode, setMode] = useState<"delim" | "fixed">("delim");
  const [ds, setDs] = useState<Record<string, boolean>>({ "\t": true, ",": true, ";": false, " ": false }), [other, setOther] = useState(""), [cons, setCons] = useState(false);
  const [breaks, setBreaks] = useState("");
  const opts: SplitOpts = mode === "delim" ? { mode, delims: [...Object.entries(ds).filter(([, v]) => v).map(([k]) => k), ...(other ? [other] : [])], consecutive: cons } : { mode, breaks: breaks.split(/[,\s]+/).map(Number).filter((n) => n > 0) };
  const rows = samples.slice(0, 6).map((s) => splitText(s, opts));
  const w = Math.max(1, ...rows.map((r) => r.length));
  return (
    <Modal open onClose={onClose} size="lg" title={L("แยกข้อความเป็นคอลัมน์", "Text to columns", "分列")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(opts)}>{L("แยก", "Split", "完成")}</Button></>}>
      <Tabs value={mode} onChange={setMode} items={[["delim", L("ตัวคั่น", "Delimited", "分隔符号")], ["fixed", L("ความกว้างคงที่", "Fixed width", "固定宽度")]]} />
      {mode === "delim" ? <div className="flex flex-wrap gap-4 items-center"><Chk checked={ds["\t"]} onChange={(v) => setDs({ ...ds, "\t": v })}>Tab</Chk><Chk checked={ds[","]} onChange={(v) => setDs({ ...ds, ",": v })}>{L("จุลภาค ,", "Comma ,", "逗号 ,")}</Chk><Chk checked={ds[";"]} onChange={(v) => setDs({ ...ds, ";": v })}>{L("อัฒภาค ;", "Semicolon ;", "分号 ;")}</Chk><Chk checked={ds[" "]} onChange={(v) => setDs({ ...ds, " ": v })}>{L("เว้นวรรค", "Space", "空格")}</Chk>
        <label className="flex items-center gap-2 text-[12.5px]">{L("อื่น ๆ", "Other", "其他")}<input aria-label={L("ตัวคั่นอื่น", "Other delimiter", "其他分隔符")} value={other} maxLength={3} onChange={(e) => setOther(e.target.value)} className="h-7 w-12 rounded-md border border-line bg-surface px-1" /></label><Chk checked={cons} onChange={setCons}>{L("ตัวคั่นติดกันนับเป็นอันเดียว", "Treat consecutive as one", "连续分隔符视为单个")}</Chk></div>
        : <label className="block"><Lbl>{L("ตำแหน่งตัด (นับตัวอักษร คั่นด้วย ,) เช่น 3,8", "Break positions (characters, comma separated), e.g. 3,8", "分列位置（字符数，逗号分隔）如 3,8")}</Lbl><input value={breaks} onChange={(e) => setBreaks(e.target.value)} className={inputCls} /></label>}
      <div className="mt-3 overflow-x-auto rounded-lg border border-line"><table className="text-[12px] w-full"><tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{Array.from({ length: w }, (_, j) => <td key={j} className="px-2 py-1 border-r border-line last:border-0 whitespace-nowrap">{r[j] ?? ""}</td>)}</tr>)}</tbody></table></div>
      <p className="mt-2 text-[11.5px] text-muted">{L("ผลลัพธ์จะเขียนทับคอลัมน์ทางขวาของคอลัมน์ที่เลือก", "Results overwrite the columns to the right", "结果将覆盖右侧的列")}</p>
    </Modal>
  );
}

// ═══ ไปที่ / ไปที่แบบพิเศษ ═══
export function GotoDialog({ names, onGo, onSpecial, onClose }: { names: string[]; onGo: (ref: string) => boolean; onSpecial: () => void; onClose: () => void }) {
  const { L } = useI18n();
  const [ref, setRef] = useState(""), [err, setErr] = useState(false);
  return (
    <Modal open onClose={onClose} size="sm" title={L("ไปที่", "Go to", "定位")} footer={<><Button variant="ghost" onClick={onSpecial}>{L("แบบพิเศษ…", "Special…", "定位条件…")}</Button><Button variant="primary" onClick={() => { if (!onGo(ref)) setErr(true); }}>{L("ไป", "Go", "确定")}</Button></>}>
      {names.length ? <div className="mb-2 max-h-40 overflow-y-auto flex flex-col">{names.map((n) => <button type="button" key={n} onClick={() => setRef(n)} onDoubleClick={() => onGo(n)} className="text-left px-2 py-1 rounded hover:bg-surface2 text-[12.5px]">{n}</button>)}</div> : null}
      <label className="block"><Lbl>{L("อ้างอิง (เช่น B5, A1:C9, Sheet2!A1 หรือชื่อช่วง)", "Reference (e.g. B5, A1:C9, Sheet2!A1 or a name)", "引用（如 B5、A1:C9、Sheet2!A1 或名称）")}</Lbl><input autoFocus value={ref} onChange={(e) => { setRef(e.target.value); setErr(false); }} onKeyDown={(e) => { if (e.key === "Enter" && !onGo(ref)) setErr(true); }} className={inputCls} /></label>
      {err ? <p className="text-danger text-[12px] mt-1">{L("ไม่พบอ้างอิงนี้", "Reference not found", "找不到该引用")}</p> : null}
    </Modal>
  );
}
export function GotoSpecialDialog({ onApply, onClose }: { onApply: (k: SpecialKind) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [k, setK] = useState<SpecialKind>("blanks");
  const opts: [SpecialKind, string][] = [["blanks", L("ช่องว่าง", "Blanks", "空值")], ["formulas", L("สูตร", "Formulas", "公式")], ["constants", L("ค่าคงที่", "Constants", "常量")], ["errors", L("ช่องผิดพลาด (#N/A ฯลฯ)", "Errors (#N/A etc.)", "错误")], ["numbers", L("ตัวเลข (ค่าคงที่)", "Numbers (constants)", "数字")], ["text", L("ข้อความ (ค่าคงที่)", "Text (constants)", "文本")]];
  return (
    <Modal open onClose={onClose} size="sm" title={L("ไปที่แบบพิเศษ", "Go to special", "定位条件")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(k)}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <div role="radiogroup" className="space-y-1.5">{opts.map(([v, t]) => <label key={v} className="flex items-center gap-2 text-[12.5px] cursor-pointer"><input type="radio" name="gs" checked={k === v} onChange={() => setK(v)} />{t}</label>)}</div>
      <p className="mt-3 text-[11.5px] text-muted">{L("ค้นในช่วงที่เลือก (ถ้าเลือกช่องเดียว = ทั้งข้อมูล) · เลือกแล้วพิมพ์ค่า + Ctrl+Enter เพื่อใส่ทุกช่องพร้อมกัน", "Searches the selection (single cell = whole data) · then type a value + Ctrl+Enter to fill them all", "在选区中查找（单个单元格 = 全部数据）· 然后输入值并按 Ctrl+Enter 全部填充")}</p>
    </Modal>
  );
}

// ═══ วางแบบพิเศษ ═══
export function PasteSpecialDialog({ onApply, onClose }: { onApply: (m: PasteMode, transpose: boolean, skipBlanks: boolean) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [m, setM] = useState<PasteMode>("values"), [tr, setTr] = useState(false), [skip, setSkip] = useState(false);
  const opts: [PasteMode, string][] = [["all", L("ทั้งหมด", "All", "全部")], ["values", L("ค่าเท่านั้น", "Values", "数值")], ["formulas", L("สูตรเท่านั้น", "Formulas", "公式")], ["formats", L("รูปแบบเท่านั้น", "Formats", "格式")], ["valuesFormats", L("ค่าและรูปแบบ", "Values and number formats", "值和数字格式")], ["noBorders", L("ทั้งหมดยกเว้นเส้นขอบ", "All except borders", "边框除外")]];
  return (
    <Modal open onClose={onClose} size="sm" title={L("วางแบบพิเศษ", "Paste special", "选择性粘贴")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(m, tr, skip)}>{L("วาง", "Paste", "粘贴")}</Button></>}>
      <div role="radiogroup" className="space-y-1.5">{opts.map(([v, t]) => <label key={v} className="flex items-center gap-2 text-[12.5px] cursor-pointer"><input type="radio" name="ps" checked={m === v} onChange={() => setM(v)} />{t}</label>)}</div>
      <div className="mt-3 flex flex-col gap-2"><Chk checked={tr} onChange={setTr}>{L("สลับแถว/คอลัมน์ (Transpose)", "Transpose", "转置")}</Chk><Chk checked={skip} onChange={setSkip}>{L("ข้ามช่องว่าง", "Skip blanks", "跳过空单元")}</Chk></div>
      <p className="mt-3 text-[11.5px] text-muted">{L("ใช้กับสิ่งที่คัดลอกในชีตนี้ (Ctrl+C) — ข้อมูลจากโปรแกรมอื่นวางได้เฉพาะค่า", "Works with what you copied in this app (Ctrl+C) — data from other apps pastes as values", "适用于在本应用中复制的内容 — 其他程序的数据仅能粘贴值")}</p>
    </Modal>
  );
}

// ═══ ชื่อช่วง ═══
export function NamesDialog({ names, defRef, startNew, onSave, onClose, isCellLike }: { names: NamedRange[]; defRef: string; startNew?: boolean; onSave: (n: NamedRange[]) => void; onClose: () => void; isCellLike: (s: string) => boolean }) {
  const { L } = useI18n();
  const [list, setList] = useState<NamedRange[]>(names);
  const [form, setForm] = useState<{ i: number | null; name: string; ref: string; note: string } | null>(startNew ? { i: null, name: "", ref: defRef, note: "" } : null);
  const err = form ? (!NAME_RE.test(form.name) || isCellLike(form.name) ? L("ชื่อต้องขึ้นต้นด้วยตัวอักษร ไม่มีเว้นวรรค และไม่ซ้ำชื่อช่อง (เช่น A1)", "Names must start with a letter, have no spaces and not look like a cell (e.g. A1)", "名称须以字母开头、不含空格且不能像单元格（如 A1）")
    : list.some((x, j) => j !== form.i && x.name.toLowerCase() === form.name.toLowerCase()) ? L("ชื่อนี้มีอยู่แล้ว", "That name already exists", "名称已存在") : !form.ref.trim() ? L("ต้องระบุช่วง", "Enter a reference", "请输入引用") : "") : "";
  return (
    <Modal open onClose={onClose} size="lg" title={L("จัดการชื่อช่วง", "Name manager", "名称管理器")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" disabled={!!form} onClick={() => onSave(list)}>{L("บันทึก", "Save", "保存")}</Button></>}>
      <div className="flex justify-between items-center mb-2"><p className="text-[12px] text-muted">{L("ใช้ชื่อแทนช่วงในสูตรได้ เช่น =SUM(ยอดขาย) · =ราคา*TaxRate", "Use names in formulas, e.g. =SUM(Sales) · =Price*TaxRate", "可在公式中使用名称，如 =SUM(Sales)")}</p><Button size="sm" variant="soft" onClick={() => setForm({ i: null, name: "", ref: defRef, note: "" })}><Plus size={13} />{L("ชื่อใหม่", "New", "新建")}</Button></div>
      <div className="rounded-lg border border-line divide-y divide-line">
        {list.length ? list.map((n, i) => <div key={n.name} className="flex items-center gap-2 px-3 py-1.5 text-[12.5px]"><b className="w-40 truncate">{n.name}</b><span className="font-mono text-muted flex-1 truncate">{n.ref}</span><span className="text-muted truncate max-w-[140px]">{n.note}</span><button type="button" onClick={() => setForm({ i, name: n.name, ref: n.ref, note: n.note ?? "" })} className="text-brand text-[12px]">{L("แก้", "Edit", "编辑")}</button><button type="button" aria-label="delete" onClick={() => setList(list.filter((_, j) => j !== i))} className="p-1 text-danger"><Trash2 size={13} /></button></div>)
          : <p className="px-3 py-3 text-[12.5px] text-muted">{L("ยังไม่มีชื่อช่วง", "No names yet", "暂无名称")}</p>}
      </div>
      {form ? <div className="mt-3 rounded-lg border border-brand/40 p-3 space-y-2">
        <div className="grid sm:grid-cols-2 gap-2"><label><Lbl>{L("ชื่อ", "Name", "名称")}</Lbl><input autoFocus aria-label={L("ชื่อ", "Name", "名称")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.trim() })} className={inputCls} /></label><label><Lbl>{L("อ้างอิงถึง", "Refers to", "引用位置")}</Lbl><input aria-label={L("อ้างอิงถึง", "Refers to", "引用位置")} value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} className={`${inputCls} font-mono`} /></label></div>
        <label className="block"><Lbl>{L("หมายเหตุ", "Comment", "备注")}</Lbl><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputCls} /></label>
        {err && form.name ? <p className="text-danger text-[12px]">{err}</p> : null}
        <div className="flex gap-2 justify-end"><Button size="sm" variant="ghost" onClick={() => setForm(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button size="sm" variant="primary" disabled={!!err} onClick={() => { const x: NamedRange = { name: form.name, ref: form.ref.trim().replace(/^=/, ""), ...(form.note ? { note: form.note } : {}) }; setList(form.i == null ? [...list, x] : list.map((y, j) => (j === form.i ? x : y))); setForm(null); }}>{L("ตกลง", "OK", "确定")}</Button></div>
      </div> : null}
    </Modal>
  );
}

// ═══ ป้องกัน ═══
export type ProtectResult = { on: boolean; pw: string; allow?: Record<string, boolean> };
export function ProtectDialog({ kind, isOn, hasPw, onApply, onClose }: { kind: "sheet" | "workbook"; isOn: boolean; hasPw: boolean; onApply: (r: ProtectResult) => Promise<string | null>; onClose: () => void }) {
  const { L } = useI18n();
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [err, setErr] = useState("");
  const [allow, setAllow] = useState<Record<string, boolean>>({ formatCells: false, formatColumns: false, formatRows: false, insertRows: false, insertColumns: false, deleteRows: false, deleteColumns: false, sort: false, autoFilter: true });
  const labels: Record<string, string> = { formatCells: L("จัดรูปแบบเซลล์", "Format cells", "设置单元格格式"), formatColumns: L("จัดรูปแบบคอลัมน์", "Format columns", "设置列格式"), formatRows: L("จัดรูปแบบแถว", "Format rows", "设置行格式"), insertRows: L("แทรกแถว", "Insert rows", "插入行"), insertColumns: L("แทรกคอลัมน์", "Insert columns", "插入列"), deleteRows: L("ลบแถว", "Delete rows", "删除行"), deleteColumns: L("ลบคอลัมน์", "Delete columns", "删除列"), sort: L("เรียงข้อมูล", "Sort", "排序"), autoFilter: L("ใช้ตัวกรอง", "Use filter", "使用自动筛选") };
  const title = kind === "sheet" ? (isOn ? L("ยกเลิกการป้องกันชีต", "Unprotect sheet", "撤销工作表保护") : L("ป้องกันชีต", "Protect sheet", "保护工作表")) : isOn ? L("ยกเลิกการป้องกันโครงสร้างไฟล์", "Unprotect workbook", "撤销工作簿保护") : L("ป้องกันโครงสร้างไฟล์", "Protect workbook structure", "保护工作簿结构");
  const go = async () => {
    if (!isOn && pw !== pw2) { setErr(L("รหัสผ่านสองช่องไม่ตรงกัน", "Passwords don't match", "两次密码不一致")); return; }
    const e = await onApply({ on: !isOn, pw, allow: kind === "sheet" ? allow : undefined });
    if (e) setErr(e);
  };
  return (
    <Modal open onClose={onClose} size="sm" title={title} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" data-guide="sheet-protect-ok" onClick={() => void go()}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <div className="space-y-2">
        {!isOn || hasPw ? <label className="block"><Lbl>{isOn ? L("รหัสผ่าน", "Password", "密码") : L("รหัสผ่าน (ไม่ใส่ก็ได้)", "Password (optional)", "密码（可选）")}</Lbl><input type="password" autoFocus aria-label={L("รหัสผ่าน", "Password", "密码")} value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") void go(); }} className={inputCls} /></label> : null}
        {!isOn ? <label className="block"><Lbl>{L("ยืนยันรหัสผ่าน", "Confirm password", "确认密码")}</Lbl><input type="password" aria-label={L("ยืนยันรหัสผ่าน", "Confirm password", "确认密码")} value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(""); }} className={inputCls} /></label> : null}
        {!isOn && kind === "sheet" ? <div className="pt-1"><Lbl>{L("อนุญาตให้ทุกคน:", "Allow everyone to:", "允许所有用户：")}</Lbl><div className="grid grid-cols-2 gap-1.5">{Object.keys(allow).map((k) => <Chk key={k} checked={allow[k]} onChange={(v) => setAllow({ ...allow, [k]: v })}>{labels[k]}</Chk>)}</div></div> : null}
        {!isOn ? <p className="text-[11.5px] text-muted">{kind === "sheet" ? L("ช่องที่ \"ปลดล็อก\" (จัดรูปแบบ → การป้องกัน) ยังพิมพ์ได้ · ไฟล์ .xlsx ที่ดาวน์โหลดถูกป้องกันด้วย (ไม่มีรหัสในไฟล์)", "Unlocked cells (Format → Protection) stay editable · downloaded .xlsx is protected too (without the password)", "未锁定单元格仍可编辑 · 下载的 .xlsx 也受保护（不含密码）") : L("ห้ามเพิ่ม ลบ ย้าย ซ่อน แสดง หรือเปลี่ยนชื่อชีต", "Prevents adding, deleting, moving, hiding, unhiding or renaming sheets", "禁止添加、删除、移动、隐藏、取消隐藏或重命名工作表")}</p> : null}
        {err ? <p className="text-danger text-[12px]">{err}</p> : null}
      </div>
    </Modal>
  );
}

// ═══ จัดรูปแบบเป็นตาราง ═══
export function TableDialog({ ref0, onApply, onClose }: { ref0: string; onApply: (ref: string, style: string, header: boolean, banded: boolean) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [ref, setRef] = useState(ref0), [style, setStyle] = useState("blue"), [header, setHeader] = useState(true), [banded, setBanded] = useState(true);
  return (
    <Modal open onClose={onClose} title={L("จัดรูปแบบเป็นตาราง", "Format as table", "套用表格格式")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(ref, style, header, banded)}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <label className="block mb-3"><Lbl>{L("ช่วงข้อมูล", "Table range", "表数据来源")}</Lbl><input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} className={`${inputCls} font-mono`} /></label>
      <div className="grid grid-cols-3 gap-2 mb-3">{Object.entries(TABLE_STYLES).map(([k, p]) => (
        <button type="button" key={k} aria-label={k} onClick={() => setStyle(k)} className={`rounded-lg border p-1.5 ${style === k ? "border-brand ring-2 ring-brand/30" : "border-line"}`}>
          <span className="block h-3 rounded-sm" style={{ background: p.head }} />{[0, 1, 2].map((i) => <span key={i} className="block h-2.5 mt-0.5 rounded-sm" style={{ background: i % 2 === 0 ? p.band : "transparent", border: `1px solid ${p.line}` }} />)}
        </button>))}</div>
      <div className="flex gap-4"><Chk checked={header} onChange={setHeader}>{L("มีแถวหัว (เปิดตัวกรอง)", "Has headers (adds filter)", "包含标题（添加筛选）")}</Chk><Chk checked={banded} onChange={setBanded}>{L("แถวสลับสี", "Banded rows", "镶边行")}</Chk></div>
    </Modal>
  );
}

// ═══ แทรกฟังก์ชัน ═══
export function FunctionsDialog({ onPick, onClose }: { onPick: (name: string) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [q, setQ] = useState(""), [cat, setCat] = useState<FnCat | "all">("all"), [cur, setCur] = useState("SUM");
  const list = useMemo(() => Object.entries(FN_DOCS).filter(([n, d]) => (cat === "all" || d.cat === cat) && (!q || `${n} ${d.th} ${d.en} ${d.zh}`.toLowerCase().includes(q.toLowerCase()))).map(([n]) => n).sort(), [q, cat]);
  const d = FN_DOCS[cur];
  return (
    <Modal open onClose={onClose} size="lg" title={L("แทรกฟังก์ชัน", "Insert function", "插入函数")} footer={<><Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button><Button variant="primary" disabled={!d} onClick={() => onPick(cur)}>{L("ใส่ในช่อง", "Insert", "插入")}</Button></>}>
      <div className="grid sm:grid-cols-2 gap-2 mb-2">
        <label className="relative"><Search size={14} className="absolute left-2 top-2 text-muted" /><input autoFocus aria-label={L("ค้นหาฟังก์ชัน", "Search functions", "搜索函数")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("เช่น รวม, วันที่, ค้นหา", "e.g. sum, date, lookup", "如 求和、日期、查找")} className={`${inputCls} pl-7`} /></label>
        <select aria-label={L("หมวด", "Category", "类别")} value={cat} onChange={(e) => setCat(e.target.value as FnCat)} className={inputCls}><option value="all">{L("ทุกหมวด", "All", "全部")}</option>{FN_CATS.map((c) => <option key={c.id} value={c.id}>{L(c.th, c.en, c.zh)}</option>)}</select>
      </div>
      <div className="grid sm:grid-cols-[180px_1fr] gap-3">
        <div className="max-h-72 overflow-y-auto rounded-lg border border-line p-1 flex flex-col">{list.map((n) => <button type="button" key={n} onClick={() => setCur(n)} onDoubleClick={() => onPick(n)} className={`text-left px-2 py-1 rounded text-[12.5px] font-mono ${cur === n ? "bg-brand/12 text-brand" : "hover:bg-surface2"}`}>{n}</button>)}</div>
        {d ? <div className="text-[12.5px] space-y-2"><p className="font-mono font-semibold">{cur}({d.args.join(", ")})</p><p>{L(d.th, d.en, d.zh)}</p>{d.ex ? <p className="text-muted">{L("ตัวอย่าง", "Example", "示例")}: <code className="bg-surface2 px-1 rounded">{d.ex}</code></p> : null}
          <p className="text-[11.5px] text-muted">{L("ระหว่างพิมพ์สูตรในช่อง ระบบจะแนะนำชื่อฟังก์ชันและบอกลำดับอาร์กิวเมนต์ให้ (Tab/Enter เพื่อเลือก)", "While typing a formula, names are suggested with argument hints (Tab/Enter to accept)", "输入公式时会提示函数名和参数（Tab/Enter 选择）")}</p></div> : null}
      </div>
    </Modal>
  );
}

// ═══ ขนาดแถว/คอลัมน์ ═══
export function SizeDialog({ axis, value, onApply, onClose }: { axis: "row" | "col"; value: number; onApply: (px: number) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [v, setV] = useState(String(value));
  return (
    <Modal open onClose={onClose} size="sm" title={axis === "row" ? L("ความสูงแถว (px)", "Row height (px)", "行高 (px)") : L("ความกว้างคอลัมน์ (px)", "Column width (px)", "列宽 (px)")} footer={<><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={() => onApply(Number(v) || value)}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <input autoFocus type="number" min={axis === "row" ? 8 : 30} max={axis === "row" ? 400 : 800} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onApply(Number(v) || value); }} className={inputCls} />
    </Modal>
  );
}

// ═══ ตรวจสอบข้อมูลไม่ผ่าน ═══
export function ValidationAlert({ style, title, msg, onRetry, onAccept, onCancel }: { style: "stop" | "warning" | "information"; title: string; msg: string; onRetry: () => void; onAccept: () => void; onCancel: () => void }) {
  const { L } = useI18n();
  return (
    <Modal open onClose={onCancel} size="sm" title={title}
      footer={style === "stop" ? <><Button variant="ghost" onClick={onCancel}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={onRetry}>{L("ลองใหม่", "Retry", "重试")}</Button></>
        : style === "warning" ? <><Button variant="ghost" onClick={onCancel}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="soft" onClick={onRetry}>{L("ไม่ (แก้ต่อ)", "No (edit)", "否（编辑）")}</Button><Button variant="primary" onClick={onAccept}>{L("ใช่ (บันทึก)", "Yes (keep)", "是（保留）")}</Button></>
          : <><Button variant="ghost" onClick={onCancel}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={onAccept}>{L("ตกลง", "OK", "确定")}</Button></>}>
      <p className={`text-[13px] ${style === "stop" ? "text-danger" : style === "warning" ? "text-warn" : ""}`}>{msg}</p>
      {style === "warning" ? <p className="mt-2 text-[12px] text-muted">{L("ต้องการใช้ค่านี้ต่อไหม", "Continue with this value?", "继续使用此值吗？")}</p> : null}
    </Modal>
  );
}

// ═══ แท็กคน (@) — ค้นหาคนในระบบ + ระบบกลาง SSO/Lark ═══
type PersonHit = { key: string; name: string; email: string | null; avatar: string | null; title: string | null; branch: string };
export function Avatar({ p, size = 18 }: { p: { n: string; a?: string }; size?: number }) {
  return p.a ? <img src={p.a} alt="" width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
    : <span className="rounded-full bg-brand/15 text-brand grid place-items-center shrink-0 font-semibold" style={{ width: size, height: size, fontSize: size * 0.5 }}>{(p.n.trim()[0] ?? "?").toUpperCase()}</span>;
}
export function PersonChip({ p, onRemove }: { p: Person; onRemove?: () => void }) {
  return <span className="inline-flex items-center gap-1 h-[20px] max-w-full pl-0.5 pr-2 rounded-full bg-brand/10 text-brand dark:text-[rgb(var(--c-ink))] text-[11.5px] leading-none whitespace-nowrap" title={p.k}><Avatar p={p} size={16} /><span className="truncate">{p.n}</span>{onRemove ? <button type="button" aria-label="remove" onMouseDown={(e) => e.preventDefault()} onClick={onRemove} className="-mr-1 ml-0.5 opacity-60 hover:opacity-100"><X size={11} /></button> : null}</span>;
}
/** หลายคนในช่อง: คนเดียว = ป้ายชื่อ · หลายคน = รูปซ้อนกันแบบ Lark (+n ถ้าไม่พอ) — ชี้ดูรายชื่อทั้งหมด */
export function PeopleStack({ ppl, width }: { ppl: Person[]; width: number }) {
  if (ppl.length === 1) return <span className="flex overflow-hidden"><PersonChip p={ppl[0]} /></span>;
  const size = 20, step = 13, room = Math.max(1, Math.floor((width - 14 - size) / step) + 1);
  const shown = ppl.length > room ? ppl.slice(0, Math.max(1, room - 1)) : ppl, more = ppl.length - shown.length;
  return (
    <span className="flex items-center" title={ppl.map((p) => p.n).join("\n")} aria-label={ppl.map((p) => p.n).join(", ")}>
      {shown.map((p, i) => <span key={p.k} className="rounded-full ring-2 ring-surface shrink-0" style={{ marginLeft: i ? -(size - step) : 0, zIndex: shown.length - i }}><Avatar p={p} size={size} /></span>)}
      {more > 0 ? <span className="rounded-full ring-2 ring-surface bg-surface2 text-muted grid place-items-center shrink-0 font-semibold" style={{ width: size, height: size, marginLeft: -(size - step), fontSize: 9.5 }}>+{more}</span> : null}
    </span>
  );
}
/** ตัวเลือกคนแบบ Lark: พิมพ์ชื่อ/ชื่อเล่น/อีเมล/รหัส → ↑↓ Enter เลือก · Esc ปิด · หลายคนต่อช่องได้ */
export function PeoplePicker({ x, y, initial, q0, onSave, onClose }: { x: number; y: number; initial: Person[]; q0: string; onSave: (ppl: Person[]) => void; onClose: () => void }) {
  const { L } = useI18n();
  const [ppl, setPpl] = useState<Person[]>(initial), [q, setQ] = useState(q0), [res, setRes] = useState<PersonHit[]>([]), [busy, setBusy] = useState(false), [hi, setHi] = useState(0);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setRes([]); return; }
    setBusy(true);
    const h = setTimeout(() => { void fetch(`/api/admin/sheets?kind=people&q=${encodeURIComponent(t)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => { setRes(j.items ?? []); setHi(0); }).catch(() => setRes([])).finally(() => setBusy(false)); }, 250);
    return () => clearTimeout(h);
  }, [q]);
  const add = (p: PersonHit) => { if (!ppl.some((x) => x.k === p.key)) setPpl([...ppl, { k: p.key, n: p.name, ...(p.avatar ? { a: p.avatar } : {}) }]); setQ(""); setRes([]); };
  const left = Math.max(8, Math.min(x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 340)), top = Math.max(8, Math.min(y, (typeof window !== "undefined" ? window.innerHeight : 800) - 360));
  return (
    <>
      <div className="fixed inset-0 z-[90]" onMouseDown={() => onSave(ppl)} />
      <div data-guide="sheet-mention" role="dialog" aria-label={L("แท็กคน", "Mention people", "提及人员")} style={{ left, top }} className="fixed z-[91] w-[320px] rounded-xl border border-line bg-surface shadow-pop p-2">
        <div className="flex flex-wrap gap-1 mb-1.5 min-h-[22px]">{ppl.map((p) => <PersonChip key={p.k} p={p} onRemove={() => setPpl(ppl.filter((x) => x.k !== p.k))} />)}</div>
        <div className="relative"><span className="absolute left-2 top-1.5 text-muted text-[13px]">@</span>
          <input autoFocus aria-label={L("ค้นหาคน", "Search people", "搜索人员")} value={q} onChange={(e) => setQ(e.target.value.replace(/^@/, ""))}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(res.length - 1, h + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); if (res[hi]) add(res[hi]); else onSave(ppl); }
              else if (e.key === "Escape") { e.preventDefault(); onClose(); }
              else if (e.key === "Backspace" && !q && ppl.length) setPpl(ppl.slice(0, -1));
            }}
            placeholder={L("พิมพ์ชื่อ ชื่อเล่น อีเมล หรือรหัสพนักงาน", "Type a name, nickname, email or employee code", "输入姓名、昵称、邮箱或工号")} className="h-8 w-full rounded-lg border border-line bg-surface pl-6 pr-7 text-[12.5px]" />
          {busy ? <Loader2 size={13} className="absolute right-2 top-2.5 animate-spin text-muted" /> : null}
        </div>
        <div role="listbox" className="mt-1 max-h-60 overflow-y-auto">
          {res.map((p, i) => <button type="button" role="option" aria-selected={i === hi} key={p.key} onMouseEnter={() => setHi(i)} onClick={() => add(p)} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left ${i === hi ? "bg-brand/10" : ""}`}>
            <Avatar p={{ n: p.name, a: p.avatar ?? undefined }} size={28} /><span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{p.name}</span><span className="block text-[11px] text-muted truncate">{[p.title, p.branch, p.email].filter(Boolean).join(" · ")}</span></span></button>)}
          {q.trim().length >= 2 && !busy && !res.length ? <p className="px-2 py-2 text-[12px] text-muted">{L("ไม่พบคน", "No people found", "未找到人员")}</p> : null}
          {q.trim().length < 2 ? <p className="px-2 py-2 text-[11.5px] text-muted flex items-center gap-1.5"><UserRound size={13} />{L("พิมพ์อย่างน้อย 2 ตัวอักษร · Enter เลือก · Esc ปิด", "Type at least 2 characters · Enter to pick · Esc to close", "至少输入 2 个字符 · Enter 选择 · Esc 关闭")}</p> : null}
        </div>
        <div className="flex justify-end gap-2 pt-1.5 border-t border-line mt-1"><Button size="sm" variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button size="sm" variant="primary" onClick={() => onSave(ppl)}>{L("เสร็จ", "Done", "完成")}</Button></div>
      </div>
    </>
  );
}
export type { Lf };
