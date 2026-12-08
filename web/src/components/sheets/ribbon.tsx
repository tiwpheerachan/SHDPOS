"use client";
// =====================================================================
// แถบเครื่องมือแบบ Excel (ribbon ย่อ) — แท็บ หน้าแรก · แทรก · สูตร · ข้อมูล · มุมมอง
//   ทุกปุ่มเรียก run("คำสั่ง", ค่า) ของตัวแก้ชีต (ตัวแก้เป็นคนตรวจสิทธิ์/การป้องกันชีต)
// =====================================================================
import { Children, isValidElement, useState } from "react";
import {
  Undo2, Redo2, ClipboardPaste, Scissors, Copy, Paintbrush, Bold, Italic, Underline, Strikethrough, Baseline, PaintBucket, Grid3x3, ChevronDown,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, WrapText, TableCellsMerge,
  IndentIncrease, IndentDecrease, RotateCcw, Percent, Banknote, Hash, Highlighter, Table2, Palette, Rows3, Columns3, Trash2, Ruler, Sigma, ArrowDown, Eraser,
  ArrowDownAZ, ArrowUpZA, ArrowUpDown, Filter, FilterX, Search, Replace, LocateFixed, Plus, FunctionSquare, CalendarDays, Clock, Tags, Eye, Braces,
  ListChecks, CopyX, Columns2, Wand2, Group, Ungroup, Snowflake, Grid2x2, Shield, ShieldCheck, Lock, Unlock, EyeOff, Calculator, CircleAlert, FileSpreadsheet,
  BarChart3, LineChart, PieChart, StickyNote, Link2, CheckSquare, Shapes, ZoomIn, ZoomOut, Maximize2, Printer, FileCog, PanelTop, Heading, Bookmark, Minus,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { CellStyle, NumFmt } from "@/lib/sheets/model";
import { FN_CATS, FN_DOCS, type FnCat } from "@/lib/sheets/funcdocs";

// จุดอ้างอิงคู่มือที่สร้างแบบไดนามิกในไฟล์นี้ (ให้ scripts/check-guide.cjs เห็น):
//   data-guide="sheet-tab-home" data-guide="sheet-tab-insert" data-guide="sheet-tab-formulas" data-guide="sheet-tab-data" data-guide="sheet-tab-view"
//   data-guide="sheet-format" data-guide="sheet-font-group" data-guide="sheet-numfmt-group" data-guide="sheet-cf" data-guide="sheet-table" data-guide="sheet-cell-styles"
//   data-guide="sheet-insert" data-guide="sheet-autosum" data-guide="sheet-sort-filter" data-guide="sheet-find" data-guide="sheet-painter" data-guide="sheet-merge" data-guide="sheet-borders"
//   data-guide="sheet-zoom" data-guide="sheet-print" data-guide="sheet-views" data-guide="sheet-insert-chart" data-guide="sheet-col-type"
//   data-guide="sheet-ai"
//   data-guide="sheet-names" data-guide="sheet-text-to-columns" data-guide="sheet-dedupe" data-guide="sheet-validation" data-guide="sheet-freeze" data-guide="sheet-protect"
export type RibbonTab = "home" | "insert" | "formulas" | "data" | "view";
export type RibbonState = {
  st: CellStyle; fmt?: NumFmt; nf?: string; readonly: boolean; canUndo: boolean; canRedo: boolean; filterOn: boolean; frozen: number; frozenCols: number;
  showFormulas: boolean; noGrid: boolean; sheetProtected: boolean; wbProtected: boolean; painter: boolean; names: string[]; hiddenSheets: { i: number; name: string }[];
  circles: boolean; locked: boolean; zoom: number; showHead: boolean; showBar: boolean; views: string[];
  /** มีสิทธิ์ AI ช่วยทำ (sheet.ai) · แผงเปิดอยู่ */
  ai?: boolean; aiOpen?: boolean;
};
export type Run = (cmd: string, arg?: unknown) => void;

export const FONTS = ["Sarabun", "Noto Sans Thai", "Tahoma", "Leelawadee UI", "Kanit", "Prompt", "Arial", "Calibri", "Times New Roman", "Courier New", "Consolas"];
export const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48];
export const PALETTE = [
  "#000000", "#404040", "#7f7f7f", "#bfbfbf", "#d9d9d9", "#ffffff",
  "#c00000", "#ff0000", "#ffc000", "#ffff00", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0",
  "#f2dcdb", "#fde9d9", "#fff2cc", "#ffffcc", "#e2efda", "#ddebf7", "#d9e1f2", "#e4dfec", "#fce4d6", "#ededed",
  "#e6b8b7", "#f4b084", "#ffd966", "#a9d08e", "#9bc2e6", "#8ea9db", "#b4a7d6", "#7950d8", "#0f766e", "#132436",
];

const Sep = () => <span className="mx-1 h-12 w-px bg-line self-center hidden sm:block" />;
/** ขึ้นบรรทัดใหม่ในกลุ่ม */
const Br = () => null;
function Grp({ label, children, guide }: { label: string; children: React.ReactNode; guide?: string }) {
  const rows: React.ReactNode[][] = [[]];
  Children.toArray(children).forEach((ch) => { if (isValidElement(ch) && ch.type === Br) rows.push([]); else rows[rows.length - 1].push(ch); });
  return (
    <div data-guide={guide} className="flex flex-col items-center justify-between gap-0.5 px-0.5">
      <div className="flex flex-col items-start justify-center gap-0.5 flex-1">{rows.map((r, i) => <div key={i} className="flex items-center gap-0.5">{r}</div>)}</div>
      <span className="text-[10px] text-muted leading-none whitespace-nowrap hidden lg:block">{label}</span>
    </div>
  );
}
export function RBtn({ icon, text, label, onClick, disabled, active, big, guide }: { icon: React.ReactNode; text?: string; label: string; onClick: () => void; disabled?: boolean; active?: boolean; big?: boolean; guide?: string }) {
  return (
    <button data-guide={guide} type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={active}
      className={`${big ? "h-[52px] min-w-[52px] flex-col px-1.5 text-[10.5px] leading-tight" : `h-7 ${text ? "px-1.5" : "w-7"} text-[11.5px]`} rounded-md inline-flex items-center justify-center gap-1 disabled:opacity-35 ${active ? "bg-brand/12 text-brand ring-1 ring-brand/25" : "text-ink/85 hover:bg-surface2"}`}>
      {icon}{text ? <span className={big ? "max-w-[64px] text-center" : "hidden md:inline whitespace-nowrap"}>{text}</span> : null}
    </button>
  );
}
type MItem = { label: string; icon?: React.ReactNode; hint?: string; onClick: () => void; disabled?: boolean; active?: boolean } | "sep" | { header: string };
export function Drop({ icon, text, label, items, disabled, big, guide, active, width = 230 }: { icon: React.ReactNode; text?: string; label: string; items: MItem[] | (() => MItem[]); disabled?: boolean; big?: boolean; guide?: string; active?: boolean; width?: number }) {
  const [open, setOpen] = useState(false);
  const list = open ? (typeof items === "function" ? items() : items) : [];
  return (
    <span className="relative inline-flex" data-guide={guide}>
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} title={label} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className={`${big ? "h-[52px] min-w-[52px] flex-col px-1.5 text-[10.5px] leading-tight" : "h-7 px-1 text-[11.5px]"} rounded-md inline-flex items-center justify-center gap-0.5 disabled:opacity-35 ${active ? "bg-brand/12 text-brand" : "text-ink/85 hover:bg-surface2"}`}>
        {icon}{text ? <span className={big ? "max-w-[70px] text-center" : "hidden md:inline whitespace-nowrap"}>{text}</span> : null}<ChevronDown size={10} className="opacity-60" />
      </button>
      {open ? <>
        <span className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
        <span role="menu" style={{ width }} className="absolute left-0 top-full mt-1 z-[61] max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-surface shadow-pop p-1 flex flex-col text-[12.5px]">
          {list.map((it, i) => it === "sep" ? <span key={i} className="my-1 h-px bg-line" />
            : "header" in it ? <span key={i} className="px-2.5 pt-1.5 pb-0.5 text-[10.5px] text-muted">{it.header}</span>
            : <button type="button" role="menuitem" key={i} disabled={it.disabled} onClick={() => { setOpen(false); it.onClick(); }} className={`flex items-center gap-2 text-left px-2.5 py-1.5 rounded-lg hover:bg-surface2 disabled:opacity-35 ${it.active ? "text-brand font-semibold" : ""}`}>
                <span className="w-4 shrink-0 grid place-items-center text-muted">{it.icon}</span><span className="flex-1 truncate">{it.label}</span>{it.hint ? <kbd className="text-[10.5px] text-muted font-sans">{it.hint}</kbd> : null}</button>)}
        </span>
      </> : null}
    </span>
  );
}
/** ปุ่มสี: กดส่วนหลัก = ใช้สีล่าสุด · ลูกศร = เลือกสี */
export function ColorBtn({ icon, label, color, onPick, disabled, noneLabel, guide }: { icon: React.ReactNode; label: string; color: string; onPick: (c: string | null) => void; disabled?: boolean; noneLabel: string; guide?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center" data-guide={guide}>
      <button type="button" disabled={disabled} onClick={() => onPick(color)} title={label} aria-label={label} className="h-7 w-7 rounded-l-md inline-flex flex-col items-center justify-center hover:bg-surface2 disabled:opacity-35">
        {icon}<span className="h-[3px] w-4 rounded-sm -mt-0.5" style={{ background: color }} />
      </button>
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} aria-label={label} className="h-7 w-3.5 rounded-r-md grid place-items-center hover:bg-surface2 disabled:opacity-35"><ChevronDown size={10} /></button>
      {open ? <>
        <span className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
        <ColorGrid onPick={(c) => { setOpen(false); onPick(c); }} noneLabel={noneLabel} className="absolute left-0 top-full mt-1 z-[61]" />
      </> : null}
    </span>
  );
}
export function ColorGrid({ onPick, noneLabel, className = "" }: { onPick: (c: string | null) => void; noneLabel: string; className?: string }) {
  return (
    <span className={`w-[232px] rounded-xl border border-line bg-surface shadow-pop p-2 flex flex-col gap-2 ${className}`}>
      <button type="button" onClick={() => onPick(null)} className="text-left text-[12px] px-2 py-1 rounded-md hover:bg-surface2">{noneLabel}</button>
      <span className="grid grid-cols-10 gap-1">
        {PALETTE.map((c) => <button type="button" key={c} title={c} aria-label={c} onClick={() => onPick(c)} className="h-[18px] w-[18px] rounded-sm border border-black/10 hover:scale-110 transition" style={{ background: c }} />)}
      </span>
      <label className="flex items-center gap-2 text-[11.5px] text-muted px-1">
        <input type="color" className="h-6 w-8 cursor-pointer bg-transparent" onChange={(e) => onPick(e.target.value)} />#rrggbb
      </label>
    </span>
  );
}

export function Ribbon({ tab, setTab, s, run, right }: { tab: RibbonTab; setTab: (t: RibbonTab) => void; s: RibbonState; run: Run; right?: React.ReactNode }) {
  const { L } = useI18n();
  const [fc, setFc] = useState("#c00000"), [bg, setBg] = useState("#ffff00");
  const ro = s.readonly;
  const tabs: [RibbonTab, string][] = [["home", L("หน้าแรก", "Home", "开始")], ["insert", L("แทรก", "Insert", "插入")], ["formulas", L("สูตร", "Formulas", "公式")], ["data", L("ข้อมูล", "Data", "数据")], ["view", L("มุมมอง", "View", "视图")]];
  const fnMenu = (cat: FnCat): MItem[] => Object.entries(FN_DOCS).filter(([, d]) => d.cat === cat).map(([n, d]) => ({ label: n, hint: L(d.th, d.en, d.zh).slice(0, 22), onClick: () => run("insertFn", n) }));
  const numFormats: MItem[] = [
    { label: L("ทั่วไป", "General", "常规"), onClick: () => run("numFmt", "general") },
    { label: L("ตัวเลข 1,234.00", "Number 1,234.00", "数字 1,234.00"), onClick: () => run("numFmt", "number") },
    { label: L("จำนวนเต็ม 1,234", "Integer 1,234", "整数 1,234"), onClick: () => run("numFmt", "int") },
    { label: L("สกุลเงิน ฿1,234.00", "Currency ฿1,234.00", "货币 ฿1,234.00"), onClick: () => run("numFmt", "thb") },
    { label: L("บัญชี ฿ 1,234.00", "Accounting ฿ 1,234.00", "会计 ฿ 1,234.00"), onClick: () => run("numCode", '_-"฿"* #,##0.00_-;-"฿"* #,##0.00_-;_-"฿"* "-"??_-;_-@_-') },
    { label: L("ร้อยละ 12.50%", "Percent 12.50%", "百分比 12.50%"), onClick: () => run("numFmt", "percent") },
    { label: L("วันที่ 31/12/2026", "Date 31/12/2026", "日期 31/12/2026"), onClick: () => run("numCode", "dd/mm/yyyy") },
    { label: L("วันที่ไทย 31 ธันวาคม 2569", "Thai date 31 ธันวาคม 2569", "泰历日期"), onClick: () => run("numCode", "[$-th-TH]d mmmm bbbb") },
    { label: L("เวลา 13:30", "Time 13:30", "时间 13:30"), onClick: () => run("numCode", "hh:mm") },
    { label: L("เศษส่วน 1 1/4", "Fraction 1 1/4", "分数 1 1/4"), onClick: () => run("numCode", "# ?/?") },
    { label: L("วิทยาศาสตร์ 1.23E+04", "Scientific 1.23E+04", "科学计数 1.23E+04"), onClick: () => run("numCode", "0.00E+00") },
    { label: L("ข้อความ", "Text", "文本"), onClick: () => run("numFmt", "text") },
    "sep",
    { label: L("รูปแบบอื่น ๆ…", "More number formats…", "其他数字格式…"), hint: "Ctrl+1", onClick: () => run("formatDialog", "number") },
  ];
  const cfItems: MItem[] = [
    { header: L("เน้นช่องตามกฎ", "Highlight cell rules", "突出显示规则") },
    { label: L("มากกว่า…", "Greater than…", "大于…"), onClick: () => run("cfNew", { type: "cell", op: "gt" }) },
    { label: L("น้อยกว่า…", "Less than…", "小于…"), onClick: () => run("cfNew", { type: "cell", op: "lt" }) },
    { label: L("ระหว่าง…", "Between…", "介于…"), onClick: () => run("cfNew", { type: "cell", op: "between" }) },
    { label: L("เท่ากับ…", "Equal to…", "等于…"), onClick: () => run("cfNew", { type: "cell", op: "eq" }) },
    { label: L("ข้อความที่มีคำว่า…", "Text that contains…", "文本包含…"), onClick: () => run("cfNew", { type: "text", textOp: "contains" }) },
    { label: L("ค่าซ้ำ / ค่าไม่ซ้ำ…", "Duplicate / unique values…", "重复值 / 唯一值…"), onClick: () => run("cfNew", { type: "dup" }) },
    { header: L("อันดับบน/ล่าง", "Top/bottom rules", "最前/最后规则") },
    { label: L("มากสุด 10 อันดับ…", "Top 10 items…", "前 10 项…"), onClick: () => run("cfNew", { type: "top", n: 10 }) },
    { label: L("น้อยสุด 10%…", "Bottom 10%…", "最后 10%…"), onClick: () => run("cfNew", { type: "bottom", n: 10, pct: true }) },
    { label: L("สูงกว่าค่าเฉลี่ย", "Above average", "高于平均值"), onClick: () => run("cfNew", { type: "aboveAvg" }) },
    { label: L("ต่ำกว่าค่าเฉลี่ย", "Below average", "低于平均值"), onClick: () => run("cfNew", { type: "belowAvg" }) },
    "sep",
    { label: L("แถบข้อมูล", "Data bars", "数据条"), onClick: () => run("cfQuick", { type: "bar", color: "#638ec6" }) },
    { label: L("ระดับสี (แดง–เหลือง–เขียว)", "Color scale (red–yellow–green)", "色阶（红-黄-绿）"), onClick: () => run("cfQuick", { type: "scale", colors: ["#f8696b", "#ffeb84", "#63be7b"] }) },
    { label: L("ระดับสี (ขาว–เขียว)", "Color scale (white–green)", "色阶（白-绿）"), onClick: () => run("cfQuick", { type: "scale", colors: ["#ffffff", "#63be7b"] }) },
    { label: L("ชุดไอคอน ลูกศร", "Icon set: arrows", "图标集：箭头"), onClick: () => run("cfQuick", { type: "icons", icons: "arrows3" }) },
    { label: L("ชุดไอคอน ไฟจราจร", "Icon set: traffic lights", "图标集：红绿灯"), onClick: () => run("cfQuick", { type: "icons", icons: "traffic3" }) },
    { label: L("ชุดไอคอน ✔ ! ✖", "Icon set: symbols", "图标集：符号"), onClick: () => run("cfQuick", { type: "icons", icons: "symbols3" }) },
    "sep",
    { label: L("กฎใหม่ (ใช้สูตร)…", "New rule (formula)…", "新建规则（公式）…"), onClick: () => run("cfNew", { type: "formula" }) },
    { label: L("ล้างกฎในช่องที่เลือก", "Clear rules from selection", "清除所选单元格规则"), onClick: () => run("cfClear", "sel") },
    { label: L("ล้างกฎทั้งชีต", "Clear rules from sheet", "清除整个工作表规则"), onClick: () => run("cfClear", "sheet") },
    { label: L("จัดการกฎ…", "Manage rules…", "管理规则…"), onClick: () => run("cfManage") },
  ];
  const cellStyles: MItem[] = [
    { label: L("ปกติ (ล้างสไตล์)", "Normal", "常规"), onClick: () => run("cellStyle", "normal") },
    { label: L("ดี (เขียว)", "Good", "好"), onClick: () => run("cellStyle", "good") },
    { label: L("ไม่ดี (แดง)", "Bad", "差"), onClick: () => run("cellStyle", "bad") },
    { label: L("กลาง ๆ (เหลือง)", "Neutral", "适中"), onClick: () => run("cellStyle", "neutral") },
    { label: L("หัวเรื่อง", "Title", "标题"), onClick: () => run("cellStyle", "title") },
    { label: L("หัวข้อ 1", "Heading 1", "标题 1"), onClick: () => run("cellStyle", "h1") },
    { label: L("หัวข้อ 2", "Heading 2", "标题 2"), onClick: () => run("cellStyle", "h2") },
    { label: L("ผลรวม", "Total", "汇总"), onClick: () => run("cellStyle", "total") },
    { label: L("ช่องกรอก (Input)", "Input", "输入"), onClick: () => run("cellStyle", "input") },
    { label: L("ผลลัพธ์ (Output)", "Output", "输出"), onClick: () => run("cellStyle", "output") },
    { label: L("หมายเหตุ", "Note", "注释"), onClick: () => run("cellStyle", "note") },
    { label: L("ช่องเตือน", "Warning text", "警告文本"), onClick: () => run("cellStyle", "warn") },
  ];
  const clearItems: MItem[] = [
    { label: L("ล้างทั้งหมด", "Clear all", "全部清除"), icon: <Eraser size={13} />, onClick: () => run("clear", "all") },
    { label: L("ล้างรูปแบบ", "Clear formats", "清除格式"), onClick: () => run("clear", "formats") },
    { label: L("ล้างเนื้อหา", "Clear contents", "清除内容"), hint: "Delete", onClick: () => run("clear", "contents") },
  ];
  const sortFilter: MItem[] = [
    { label: L("เรียง น้อย → มาก", "Sort A → Z", "升序"), icon: <ArrowDownAZ size={13} />, onClick: () => run("sort", 1) },
    { label: L("เรียง มาก → น้อย", "Sort Z → A", "降序"), icon: <ArrowUpZA size={13} />, onClick: () => run("sort", -1) },
    { label: L("เรียงแบบกำหนดเอง…", "Custom sort…", "自定义排序…"), icon: <ArrowUpDown size={13} />, onClick: () => run("sortDialog") },
    "sep",
    { label: L("ตัวกรอง", "Filter", "筛选"), icon: <Filter size={13} />, hint: "Ctrl+Shift+L", active: s.filterOn, onClick: () => run("filter") },
    { label: L("ล้างตัวกรอง", "Clear filters", "清除筛选"), icon: <FilterX size={13} />, onClick: () => run("clearFilter") },
  ];
  const findItems: MItem[] = [
    { label: L("ค้นหา…", "Find…", "查找…"), icon: <Search size={13} />, hint: "Ctrl+F", onClick: () => run("find") },
    { label: L("แทนที่…", "Replace…", "替换…"), icon: <Replace size={13} />, hint: "Ctrl+H", onClick: () => run("replace") },
    { label: L("ไปที่…", "Go to…", "定位…"), icon: <LocateFixed size={13} />, hint: "Ctrl+G", onClick: () => run("goto") },
    { label: L("ไปที่แบบพิเศษ…", "Go to special…", "定位条件…"), onClick: () => run("gotoSpecial") },
    "sep",
    { label: L("เลือกช่องว่าง", "Select blanks", "选择空值"), onClick: () => run("special", "blanks") },
    { label: L("เลือกช่องสูตร", "Select formulas", "选择公式"), onClick: () => run("special", "formulas") },
    { label: L("เลือกช่องค่าคงที่", "Select constants", "选择常量"), onClick: () => run("special", "constants") },
    { label: L("เลือกช่องผิดพลาด", "Select errors", "选择错误"), onClick: () => run("special", "errors") },
  ];
  const insertItems: MItem[] = [
    { label: L("แทรกแถวด้านบน", "Insert rows above", "上方插入行"), icon: <Rows3 size={13} />, onClick: () => run("insRows", false) },
    { label: L("แทรกแถวด้านล่าง", "Insert rows below", "下方插入行"), icon: <Rows3 size={13} />, onClick: () => run("insRows", true) },
    { label: L("แทรกคอลัมน์ซ้าย", "Insert columns left", "左侧插入列"), icon: <Columns3 size={13} />, onClick: () => run("insCols", false) },
    { label: L("แทรกคอลัมน์ขวา", "Insert columns right", "右侧插入列"), icon: <Columns3 size={13} />, onClick: () => run("insCols", true) },
    { label: L("แทรกชีต", "Insert sheet", "插入工作表"), icon: <Plus size={13} />, onClick: () => run("addSheet") },
  ];
  const deleteItems: MItem[] = [
    { label: L("ลบแถว", "Delete rows", "删除行"), icon: <Trash2 size={13} />, onClick: () => run("delRows") },
    { label: L("ลบคอลัมน์", "Delete columns", "删除列"), icon: <Trash2 size={13} />, onClick: () => run("delCols") },
    { label: L("ลบชีต", "Delete sheet", "删除工作表"), icon: <Trash2 size={13} />, onClick: () => run("delSheet") },
  ];
  const formatItems: MItem[] = [
    { header: L("ขนาด", "Size", "大小") },
    { label: L("ความสูงแถว…", "Row height…", "行高…"), icon: <Ruler size={13} />, onClick: () => run("sizeDialog", "row") },
    { label: L("ปรับความสูงแถวอัตโนมัติ", "AutoFit row height", "自动调整行高"), onClick: () => run("autofitRows") },
    { label: L("ความกว้างคอลัมน์…", "Column width…", "列宽…"), icon: <Ruler size={13} />, onClick: () => run("sizeDialog", "col") },
    { label: L("ปรับความกว้างอัตโนมัติ", "AutoFit column width", "自动调整列宽"), onClick: () => run("autofitCols") },
    { header: L("ซ่อน/แสดง", "Hide & unhide", "隐藏和取消隐藏") },
    { label: L("ซ่อนแถว", "Hide rows", "隐藏行"), hint: "Ctrl+9", onClick: () => run("hideRows") },
    { label: L("แสดงแถว", "Unhide rows", "取消隐藏行"), hint: "Ctrl+Shift+9", onClick: () => run("unhideRows") },
    { label: L("ซ่อนคอลัมน์", "Hide columns", "隐藏列"), hint: "Ctrl+0", onClick: () => run("hideCols") },
    { label: L("แสดงคอลัมน์", "Unhide columns", "取消隐藏列"), hint: "Ctrl+Shift+0", onClick: () => run("unhideCols") },
    { label: L("ซ่อนชีต", "Hide sheet", "隐藏工作表"), onClick: () => run("hideSheet") },
    ...s.hiddenSheets.map((h) => ({ label: L(`แสดงชีต "${h.name}"`, `Unhide sheet "${h.name}"`, `取消隐藏 "${h.name}"`), onClick: () => run("unhideSheet", h.i) })),
    { header: L("ป้องกัน", "Protection", "保护") },
    { label: s.locked ? L("ปลดล็อกช่องที่เลือก", "Unlock selected cells", "解锁所选单元格") : L("ล็อกช่องที่เลือก", "Lock selected cells", "锁定所选单元格"), icon: s.locked ? <Unlock size={13} /> : <Lock size={13} />, onClick: () => run("toggleLock") },
    { label: s.sheetProtected ? L("ยกเลิกป้องกันชีต…", "Unprotect sheet…", "撤销工作表保护…") : L("ป้องกันชีต…", "Protect sheet…", "保护工作表…"), icon: <Shield size={13} />, onClick: () => run("protectSheet") },
    { label: L("จัดรูปแบบเซลล์…", "Format cells…", "设置单元格格式…"), hint: "Ctrl+1", onClick: () => run("formatDialog") },
  ];
  const borderItems: MItem[] = [
    { label: L("เส้นล่าง", "Bottom border", "下框线"), onClick: () => run("border", "bottom") },
    { label: L("เส้นบน", "Top border", "上框线"), onClick: () => run("border", "top") },
    { label: L("เส้นซ้าย", "Left border", "左框线"), onClick: () => run("border", "left") },
    { label: L("เส้นขวา", "Right border", "右框线"), onClick: () => run("border", "right") },
    "sep",
    { label: L("ไม่มีเส้นขอบ", "No border", "无框线"), onClick: () => run("border", "none") },
    { label: L("เส้นขอบทั้งหมด", "All borders", "所有框线"), onClick: () => run("border", "all") },
    { label: L("เส้นขอบนอก", "Outside borders", "外侧框线"), onClick: () => run("border", "outer") },
    { label: L("เส้นขอบในเท่านั้น", "Inside borders", "内部框线"), onClick: () => run("border", "inner") },
    { label: L("เส้นขอบนอกหนา", "Thick outside borders", "粗外侧框线"), onClick: () => run("border", "thickOuter") },
    { label: L("เส้นล่างคู่", "Bottom double border", "双底框线"), onClick: () => run("border", "doubleBottom") },
    { label: L("เส้นล่างหนา", "Thick bottom border", "粗底框线"), onClick: () => run("border", "thickBottom") },
    "sep",
    { label: L("เส้นขอบเพิ่มเติม…", "More borders…", "其他边框…"), onClick: () => run("formatDialog", "border") },
  ];
  const mergeItems: MItem[] = [
    { label: L("ผสานและจัดกึ่งกลาง", "Merge & center", "合并后居中"), onClick: () => run("merge", "center") },
    { label: L("ผสานแนวนอน (ทีละแถว)", "Merge across", "跨越合并"), onClick: () => run("merge", "across") },
    { label: L("ผสานเซลล์", "Merge cells", "合并单元格"), onClick: () => run("merge", "merge") },
    { label: L("ยกเลิกผสาน", "Unmerge cells", "取消合并"), onClick: () => run("unmerge") },
  ];
  const rotItems: MItem[] = [
    { label: L("ไม่หมุน", "No rotation", "不旋转"), onClick: () => run("rotate", 0) },
    { label: L("ทวนเข็ม 45°", "Angle counterclockwise", "逆时针 45°"), onClick: () => run("rotate", 45) },
    { label: L("ตามเข็ม 45°", "Angle clockwise", "顺时针 45°"), onClick: () => run("rotate", -45) },
    { label: L("หมุนขึ้น 90°", "Rotate text up", "向上旋转文字"), onClick: () => run("rotate", 90) },
    { label: L("หมุนลง 90°", "Rotate text down", "向下旋转文字"), onClick: () => run("rotate", -90) },
  ];
  const fillItems: MItem[] = [
    { label: L("เติมลง", "Fill down", "向下填充"), hint: "Ctrl+D", onClick: () => run("fillDir", "down") },
    { label: L("เติมขวา", "Fill right", "向右填充"), hint: "Ctrl+R", onClick: () => run("fillDir", "right") },
    { label: L("เติมขึ้น", "Fill up", "向上填充"), onClick: () => run("fillDir", "up") },
    { label: L("เติมซ้าย", "Fill left", "向左填充"), onClick: () => run("fillDir", "left") },
    { label: L("เติมเป็นลำดับ (ต่อจากค่าแรก)", "Series (continue from first cells)", "序列（从首个值延续）"), onClick: () => run("fillSeries") },
    { label: L("เติมแบบเดาตัวอย่าง (Flash Fill)", "Flash Fill", "快速填充"), hint: "Ctrl+E", onClick: () => run("flashFill") },
  ];
  const autosum: MItem[] = [["SUM", L("ผลรวม", "Sum", "求和")], ["AVERAGE", L("ค่าเฉลี่ย", "Average", "平均")], ["COUNT", L("นับตัวเลข", "Count numbers", "计数")], ["MIN", L("ต่ำสุด", "Min", "最小")], ["MAX", L("สูงสุด", "Max", "最大")]].map(([f, t]) => ({ label: `${f} · ${t}`, hint: f === "SUM" ? "Alt+=" : undefined, onClick: () => run("autoSum", f) }));
  const pasteItems: MItem[] = [
    { label: L("วาง", "Paste", "粘贴"), hint: "Ctrl+V", onClick: () => run("paste") },
    { label: L("วางเฉพาะค่า", "Paste values", "粘贴值"), onClick: () => run("pasteSpecial", "values") },
    { label: L("วางเฉพาะสูตร", "Paste formulas", "粘贴公式"), onClick: () => run("pasteSpecial", "formulas") },
    { label: L("วางเฉพาะรูปแบบ", "Paste formatting", "粘贴格式"), onClick: () => run("pasteSpecial", "formats") },
    { label: L("วางสลับแถว/คอลัมน์", "Transpose", "转置"), onClick: () => run("pasteSpecial", "transpose") },
    { label: L("วางแบบพิเศษ…", "Paste special…", "选择性粘贴…"), hint: "Ctrl+Alt+V", onClick: () => run("pasteDialog") },
  ];
  const freezeItems: MItem[] = [
    { label: L("ตรึงแนวที่ช่องที่เลือก", "Freeze panes at selection", "冻结至所选单元格"), onClick: () => run("freeze", "panes") },
    { label: L("ตรึงแถวบนสุด", "Freeze top row", "冻结首行"), onClick: () => run("freeze", "row") },
    { label: L("ตรึงคอลัมน์แรก", "Freeze first column", "冻结首列"), onClick: () => run("freeze", "col") },
    { label: L("ยกเลิกการตรึง", "Unfreeze panes", "取消冻结"), disabled: !s.frozen && !s.frozenCols, onClick: () => run("freeze", "none") },
  ];
  const validItems: MItem[] = [
    { label: L("ตรวจสอบข้อมูล…", "Data validation…", "数据验证…"), icon: <ListChecks size={13} />, onClick: () => run("validation") },
    { label: s.circles ? L("ซ่อนวงกลมข้อมูลไม่ถูกต้อง", "Clear validation circles", "清除无效数据标识圈") : L("วงกลมข้อมูลที่ไม่ถูกต้อง", "Circle invalid data", "圈释无效数据"), icon: <CircleAlert size={13} />, onClick: () => run("circles") },
  ];
  const groupItems: MItem[] = [
    { label: L("จัดกลุ่มแถว", "Group rows", "组合行"), onClick: () => run("group", "row") },
    { label: L("จัดกลุ่มคอลัมน์", "Group columns", "组合列"), onClick: () => run("group", "col") },
    { label: L("ยุบกลุ่มทั้งหมด", "Collapse all groups", "折叠所有组"), onClick: () => run("groupAll", true) },
    { label: L("ขยายกลุ่มทั้งหมด", "Expand all groups", "展开所有组"), onClick: () => run("groupAll", false) },
  ];
  const ungroupItems: MItem[] = [
    { label: L("ยกเลิกกลุ่มแถว", "Ungroup rows", "取消组合行"), onClick: () => run("ungroup", "row") },
    { label: L("ยกเลิกกลุ่มคอลัมน์", "Ungroup columns", "取消组合列"), onClick: () => run("ungroup", "col") },
  ];
  const nameItems = (): MItem[] => s.names.length ? s.names.map((n) => ({ label: n, onClick: () => run("useName", n) })) : [{ header: L("ยังไม่มีชื่อช่วง", "No names yet", "暂无名称") }];

  return (
    <div data-guide="sheet-toolbar" className="rounded-xl border border-line bg-surface">
      {/* แถบแท็บ */}
      <div data-guide="sheet-ribbon" role="tablist" className="flex items-center gap-0.5 border-b border-line px-1.5 pt-1 overflow-x-auto">
        <RBtn icon={<Undo2 size={14} />} label={L("เลิกทำ (Ctrl+Z)", "Undo (Ctrl+Z)", "撤销 (Ctrl+Z)")} disabled={ro || !s.canUndo} onClick={() => run("undo")} />
        <RBtn icon={<Redo2 size={14} />} label={L("ทำซ้ำ (Ctrl+Y)", "Redo (Ctrl+Y)", "重做 (Ctrl+Y)")} disabled={ro || !s.canRedo} onClick={() => run("redo")} />
        <span className="mx-1 h-4 w-px bg-line" />
        {tabs.map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} data-guide={`sheet-tab-${k}`} onClick={() => setTab(k)}
            className={`h-8 px-3 text-[12.5px] whitespace-nowrap border-b-2 -mb-px ${tab === k ? "border-brand text-brand font-semibold" : "border-transparent text-muted hover:text-ink"}`}>{t}</button>
        ))}
        <div className="ml-auto flex items-center gap-1 pb-1 pl-2">{right}</div>
      </div>
      {/* แผงคำสั่ง */}
      <div role="tabpanel" className="flex flex-wrap items-stretch gap-y-1 px-1.5 py-1.5 min-h-[64px]">
        {tab === "home" ? <>
          <Grp label={L("คลิปบอร์ด", "Clipboard", "剪贴板")}>
            <Drop big icon={<ClipboardPaste size={18} />} text={L("วาง", "Paste", "粘贴")} label={L("วาง", "Paste", "粘贴")} disabled={ro} items={pasteItems} width={240} />
            <div className="flex flex-col gap-0.5">
              <RBtn icon={<Scissors size={13} />} label={L("ตัด (Ctrl+X)", "Cut (Ctrl+X)", "剪切 (Ctrl+X)")} disabled={ro} onClick={() => run("cut")} />
              <RBtn icon={<Copy size={13} />} label={L("คัดลอก (Ctrl+C)", "Copy (Ctrl+C)", "复制 (Ctrl+C)")} onClick={() => run("copy")} />
            </div>
            <RBtn guide="sheet-painter" icon={<Paintbrush size={15} />} active={s.painter} label={L("คัดลอกรูปแบบ (กด 2 ครั้ง = ใช้ซ้ำหลายที่ · Esc เลิก)", "Format painter (double-click to keep · Esc to stop)", "格式刷（双击连续使用 · Esc 退出）")} disabled={ro} onClick={() => run("painter", false)} />
          </Grp>
          <Sep />
          <Grp label={L("แบบอักษร", "Font", "字体")} guide="sheet-font-group">
            <select aria-label={L("แบบอักษร", "Font", "字体")} disabled={ro} value={s.st.ff ?? ""} onChange={(e) => run("font", e.target.value || null)} className="h-7 w-[118px] rounded-md border border-line bg-surface px-1 text-[11.5px]">
              <option value="">{L("ค่าเริ่มต้น", "Default", "默认")}</option>
              {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
            </select>
            <select aria-label={L("ขนาดตัวอักษร", "Font size", "字号")} disabled={ro} value={s.st.fs ?? ""} onChange={(e) => run("fontSize", e.target.value ? Number(e.target.value) : null)} className="h-7 w-[52px] rounded-md border border-line bg-surface px-1 text-[11.5px]">
              <option value="">10</option>
              {SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <Br />
            <RBtn icon={<Bold size={14} />} active={!!s.st.b} label={L("ตัวหนา (Ctrl+B)", "Bold (Ctrl+B)", "加粗 (Ctrl+B)")} disabled={ro} onClick={() => run("toggle", "b")} />
            <RBtn icon={<Italic size={14} />} active={!!s.st.i} label={L("ตัวเอียง (Ctrl+I)", "Italic (Ctrl+I)", "倾斜 (Ctrl+I)")} disabled={ro} onClick={() => run("toggle", "i")} />
            <RBtn icon={<Underline size={14} />} active={!!s.st.u} label={L("ขีดเส้นใต้ (Ctrl+U)", "Underline (Ctrl+U)", "下划线 (Ctrl+U)")} disabled={ro} onClick={() => run("toggle", "u")} />
            <RBtn icon={<Strikethrough size={14} />} active={!!s.st.s} label={L("ขีดฆ่า (Ctrl+5)", "Strikethrough (Ctrl+5)", "删除线 (Ctrl+5)")} disabled={ro} onClick={() => run("toggle", "s")} />
            <Drop guide="sheet-borders" icon={<Grid3x3 size={14} />} label={L("เส้นขอบ", "Borders", "边框")} disabled={ro} items={borderItems} />
            <ColorBtn icon={<PaintBucket size={13} />} label={L("สีพื้น", "Fill color", "填充颜色")} color={bg} disabled={ro} noneLabel={L("ไม่มีสีพื้น", "No fill", "无填充")} onPick={(c) => { if (c) setBg(c); run("fill", c); }} />
            <ColorBtn icon={<Baseline size={13} />} label={L("สีตัวอักษร", "Font color", "字体颜色")} color={fc} disabled={ro} noneLabel={L("อัตโนมัติ", "Automatic", "自动")} onPick={(c) => { if (c) setFc(c); run("fontColor", c); }} />
          </Grp>
          <Sep />
          <Grp label={L("การจัดแนว", "Alignment", "对齐方式")}>
            <RBtn icon={<AlignVerticalJustifyStart size={14} />} active={s.st.va === "top"} label={L("ชิดบน", "Top align", "顶端对齐")} disabled={ro} onClick={() => run("va", "top")} />
            <RBtn icon={<AlignVerticalJustifyCenter size={14} />} active={s.st.va === "middle"} label={L("กึ่งกลางแนวตั้ง", "Middle align", "垂直居中")} disabled={ro} onClick={() => run("va", "middle")} />
            <RBtn icon={<AlignVerticalJustifyEnd size={14} />} active={s.st.va === "bottom"} label={L("ชิดล่าง", "Bottom align", "底端对齐")} disabled={ro} onClick={() => run("va", "bottom")} />
            <Drop icon={<RotateCcw size={14} />} label={L("การวางแนวข้อความ (หมุน)", "Orientation", "方向")} disabled={ro} items={rotItems} />
            <RBtn icon={<WrapText size={14} />} active={!!s.st.wrap} text={L("ตัดบรรทัด", "Wrap", "换行")} label={L("ตัดข้อความขึ้นบรรทัดใหม่", "Wrap text", "自动换行")} disabled={ro} onClick={() => run("toggle", "wrap")} />
            <Br />
            <RBtn icon={<AlignLeft size={14} />} active={s.st.ha === "left"} label={L("ชิดซ้าย", "Align left", "左对齐")} disabled={ro} onClick={() => run("ha", "left")} />
            <RBtn icon={<AlignCenter size={14} />} active={s.st.ha === "center"} label={L("กึ่งกลาง", "Center", "居中")} disabled={ro} onClick={() => run("ha", "center")} />
            <RBtn icon={<AlignRight size={14} />} active={s.st.ha === "right"} label={L("ชิดขวา", "Align right", "右对齐")} disabled={ro} onClick={() => run("ha", "right")} />
            <RBtn icon={<AlignJustify size={14} />} active={s.st.ha === "justify"} label={L("กระจายเต็มช่อง", "Justify", "两端对齐")} disabled={ro} onClick={() => run("ha", "justify")} />
            <RBtn icon={<IndentDecrease size={14} />} label={L("ลดการเยื้อง", "Decrease indent", "减少缩进")} disabled={ro} onClick={() => run("indent", -1)} />
            <RBtn icon={<IndentIncrease size={14} />} label={L("เพิ่มการเยื้อง", "Increase indent", "增加缩进")} disabled={ro} onClick={() => run("indent", 1)} />
            <Drop guide="sheet-merge" icon={<TableCellsMerge size={14} />} text={L("ผสาน", "Merge", "合并")} label={L("ผสานเซลล์", "Merge cells", "合并单元格")} disabled={ro} items={mergeItems} />
          </Grp>
          <Sep />
          <Grp label={L("ตัวเลข", "Number", "数字")} guide="sheet-numfmt-group">
            <Drop guide="sheet-format" icon={<Hash size={14} />} text={fmtLabel(s, L)} label={L("รูปแบบตัวเลข", "Number format", "数字格式")} disabled={ro} items={numFormats} width={260} />
            <Br />
            <RBtn icon={<Banknote size={14} />} label={L("สกุลเงินบาท", "Baht currency", "泰铢货币")} disabled={ro} onClick={() => run("numFmt", "thb")} />
            <RBtn icon={<Percent size={14} />} label={L("ร้อยละ (Ctrl+Shift+%)", "Percent (Ctrl+Shift+%)", "百分比")} disabled={ro} onClick={() => run("numCode", "0%")} />
            <RBtn icon={<span className="text-[12px] font-bold">,</span>} label={L("คั่นหลักพัน", "Comma style", "千位分隔")} disabled={ro} onClick={() => run("numCode", "#,##0.00")} />
            <RBtn icon={<span className="text-[10px] font-mono leading-none">.0<b>+</b></span>} label={L("เพิ่มทศนิยม", "Increase decimal", "增加小数位数")} disabled={ro} onClick={() => run("decimals", 1)} />
            <RBtn icon={<span className="text-[10px] font-mono leading-none">.0<b>−</b></span>} label={L("ลดทศนิยม", "Decrease decimal", "减少小数位数")} disabled={ro} onClick={() => run("decimals", -1)} />
          </Grp>
          <Sep />
          <Grp label={L("สไตล์", "Styles", "样式")}>
            <Drop big guide="sheet-cf" icon={<Highlighter size={18} />} text={L("ตามเงื่อนไข", "Conditional", "条件格式")} label={L("จัดรูปแบบตามเงื่อนไข", "Conditional formatting", "条件格式")} disabled={ro} items={cfItems} width={260} />
            <RBtn big guide="sheet-table" icon={<Table2 size={18} />} text={L("แบบตาราง", "As table", "套用表格")} label={L("จัดรูปแบบเป็นตาราง", "Format as table", "套用表格格式")} disabled={ro} onClick={() => run("tableDialog")} />
            <Drop big guide="sheet-cell-styles" icon={<Palette size={18} />} text={L("สไตล์ช่อง", "Cell styles", "单元格样式")} label={L("สไตล์ช่อง", "Cell styles", "单元格样式")} disabled={ro} items={cellStyles} />
          </Grp>
          <Sep />
          <Grp label={L("เซลล์", "Cells", "单元格")} guide="sheet-insert">
            <Drop big icon={<Plus size={18} />} text={L("แทรก", "Insert", "插入")} label={L("แทรก", "Insert", "插入")} disabled={ro} items={insertItems} />
            <Drop big icon={<Trash2 size={18} />} text={L("ลบ", "Delete", "删除")} label={L("ลบ", "Delete", "删除")} disabled={ro} items={deleteItems} />
            <Drop big icon={<Ruler size={18} />} text={L("รูปแบบ", "Format", "格式")} label={L("รูปแบบแถว/คอลัมน์/ชีต", "Format rows/columns/sheet", "格式")} disabled={ro} items={formatItems} width={250} />
          </Grp>
          <Sep />
          <Grp label={L("การแก้ไข", "Editing", "编辑")}>
            <Drop guide="sheet-autosum" icon={<Sigma size={15} />} label={L("ผลรวมอัตโนมัติ (Alt+=)", "AutoSum (Alt+=)", "自动求和 (Alt+=)")} disabled={ro} items={autosum} />
            <Drop icon={<ArrowDown size={14} />} text={L("เติม", "Fill", "填充")} label={L("เติม", "Fill", "填充")} disabled={ro} items={fillItems} width={250} />
            <Drop icon={<Eraser size={14} />} text={L("ล้าง", "Clear", "清除")} label={L("ล้าง", "Clear", "清除")} disabled={ro} items={clearItems} />
            <Br />
            <Drop guide="sheet-sort-filter" icon={<ArrowUpDown size={14} />} text={L("เรียง/กรอง", "Sort & filter", "排序和筛选")} label={L("เรียงและกรอง", "Sort & filter", "排序和筛选")} items={sortFilter} active={s.filterOn} />
            <Drop guide="sheet-find" icon={<Search size={14} />} text={L("ค้นหา", "Find", "查找")} label={L("ค้นหาและเลือก", "Find & select", "查找和选择")} items={findItems} />
          </Grp>
          {s.ai ? <><Sep />
          <Grp label={L("AI", "AI", "AI")}>
            <RBtn big guide="sheet-ai" icon={<Wand2 size={18} />} text={L("AI ช่วยทำ", "AI assist", "AI 助手")} active={s.aiOpen} label={L("AI ช่วยทำ — เขียนสูตร จัดข้อมูล ตรวจข้อผิดพลาด สรุป (ดูตัวอย่างก่อนกดใช้)", "AI assist — formulas, cleaning, checks, summaries (preview before applying)", "AI 助手 — 公式、清理、检查、汇总（应用前预览）")} onClick={() => run("aiPanel")} />
          </Grp></> : null}
        </> : null}

        {tab === "insert" ? <>
          <Grp label={L("แถว/คอลัมน์", "Rows & columns", "行和列")}>
            <RBtn big icon={<Rows3 size={18} />} text={L("แถวด้านบน", "Rows above", "上方插入行")} label={L("แทรกแถวด้านบน", "Insert rows above", "上方插入行")} disabled={ro} onClick={() => run("insRows", false)} />
            <RBtn big icon={<Rows3 size={18} />} text={L("แถวด้านล่าง", "Rows below", "下方插入行")} label={L("แทรกแถวด้านล่าง", "Insert rows below", "下方插入行")} disabled={ro} onClick={() => run("insRows", true)} />
            <RBtn big icon={<Columns3 size={18} />} text={L("คอลัมน์ซ้าย", "Column left", "左侧插入列")} label={L("แทรกคอลัมน์ซ้าย", "Insert columns left", "左侧插入列")} disabled={ro} onClick={() => run("insCols", false)} />
            <RBtn big icon={<Columns3 size={18} />} text={L("คอลัมน์ขวา", "Column right", "右侧插入列")} label={L("แทรกคอลัมน์ขวา", "Insert columns right", "右侧插入列")} disabled={ro} onClick={() => run("insCols", true)} />
          </Grp>
          <Sep />
          <Grp label={L("ตารางและชีต", "Tables & sheets", "表格和工作表")}>
            <RBtn big icon={<Table2 size={18} />} text={L("ตาราง", "Table", "表格")} label={L("จัดรูปแบบเป็นตาราง", "Format as table", "套用表格格式")} disabled={ro} onClick={() => run("tableDialog")} />
            <RBtn big icon={<FileSpreadsheet size={18} />} text={L("ชีตใหม่", "New sheet", "新工作表")} label={L("แทรกชีต", "Insert sheet", "插入工作表")} disabled={ro} onClick={() => run("addSheet")} />
          </Grp>
          <Sep />
          <Grp label={L("ค่า", "Values", "值")}>
            <RBtn big icon={<FunctionSquare size={18} />} text={L("ฟังก์ชัน", "Function", "函数")} label={L("แทรกฟังก์ชัน", "Insert function", "插入函数")} disabled={ro} onClick={() => run("fnDialog")} />
            <RBtn big icon={<CalendarDays size={18} />} text={L("วันนี้", "Today", "今天")} label={L("ใส่วันที่วันนี้ (Ctrl+;)", "Insert today's date (Ctrl+;)", "插入今天日期 (Ctrl+;)")} disabled={ro} onClick={() => run("stamp", "date")} />
            <RBtn big icon={<Clock size={18} />} text={L("เวลานี้", "Now", "现在")} label={L("ใส่เวลาปัจจุบัน (Ctrl+Shift+;)", "Insert current time (Ctrl+Shift+;)", "插入当前时间")} disabled={ro} onClick={() => run("stamp", "time")} />
            <RBtn big icon={<Tags size={18} />} text={L("ตั้งชื่อช่วง", "Define name", "定义名称")} label={L("ตั้งชื่อให้ช่วงที่เลือก", "Define a name for the selection", "为所选区域定义名称")} disabled={ro} onClick={() => run("names", "new")} />
          </Grp>
          <Sep />
          <Grp label={L("แผนภูมิ", "Charts", "图表")}>
            <Drop big guide="sheet-insert-chart" icon={<BarChart3 size={18} />} text={L("แผนภูมิ", "Chart", "图表")} label={L("แผนภูมิจากช่วงที่เลือก", "Chart from selection", "由所选区域创建图表")} disabled={ro} items={[
              { label: L("แท่ง", "Bar", "柱形"), icon: <BarChart3 size={13} />, onClick: () => run("chart", "bar") },
              { label: L("เส้น", "Line", "折线"), icon: <LineChart size={13} />, onClick: () => run("chart", "line") },
              { label: L("วงกลม", "Pie", "饼图"), icon: <PieChart size={13} />, onClick: () => run("chart", "pie") },
            ]} />
          </Grp>
          <Sep />
          <Grp label={L("ในช่อง", "In cell", "单元格内")}>
            <RBtn big icon={<StickyNote size={18} />} text={L("หมายเหตุ", "Note", "注释")} label={L("แทรกหมายเหตุให้ช่อง", "Insert a note on the cell", "插入单元格注释")} disabled={ro} onClick={() => run("note")} />
            <RBtn big icon={<Link2 size={18} />} text={L("ลิงก์", "Link", "链接")} label={L("แทรกลิงก์ (Ctrl+คลิกเพื่อเปิด)", "Insert a link (Ctrl+click to open)", "插入链接")} disabled={ro} onClick={() => run("link")} />
            <RBtn big icon={<CheckSquare size={18} />} text={L("ช่องติ๊ก", "Checkbox", "复选框")} label={L("ทำช่วงที่เลือกเป็นช่องติ๊ก ถูก/ผิด", "Turn the selection into TRUE/FALSE checkboxes", "将所选区域设为复选框")} disabled={ro} onClick={() => run("checkbox")} />
            <RBtn big guide="sheet-col-type" icon={<Shapes size={18} />} text={L("ชนิดของช่อง", "Field type", "字段类型")} label={L("ตั้งชนิดช่อง: วันที่ ตัวเลือก บุคคล ดาว ฯลฯ", "Set a field type: date, select, person, rating…", "设置字段类型")} disabled={ro} onClick={() => run("typeDialog", "range")} />
          </Grp>
        </> : null}

        {tab === "formulas" ? <>
          <Grp label={L("คลังฟังก์ชัน", "Function library", "函数库")}>
            <RBtn big icon={<FunctionSquare size={18} />} text={L("แทรกฟังก์ชัน", "Insert function", "插入函数")} label={L("แทรกฟังก์ชัน (ค้นหา + คำอธิบาย)", "Insert function (search + help)", "插入函数")} onClick={() => run("fnDialog")} />
            <Drop big icon={<Sigma size={18} />} text={L("ผลรวมอัตโนมัติ", "AutoSum", "自动求和")} label={L("ผลรวมอัตโนมัติ", "AutoSum", "自动求和")} disabled={ro} items={autosum} />
            {FN_CATS.map((c) => <Drop key={c.id} big icon={<Calculator size={18} />} text={L(c.th, c.en, c.zh)} label={L(c.th, c.en, c.zh)} disabled={ro} items={() => fnMenu(c.id)} width={300} />)}
          </Grp>
          <Sep />
          <Grp label={L("ชื่อที่กำหนด", "Defined names", "定义的名称")} guide="sheet-names">
            <RBtn big icon={<Tags size={18} />} text={L("จัดการชื่อ", "Name manager", "名称管理器")} label={L("จัดการชื่อช่วง", "Name manager", "名称管理器")} onClick={() => run("names")} />
            <RBtn big icon={<Plus size={18} />} text={L("ตั้งชื่อ", "Define name", "定义名称")} label={L("ตั้งชื่อให้ช่วงที่เลือก", "Define a name for the selection", "定义名称")} disabled={ro} onClick={() => run("names", "new")} />
            <Drop big icon={<Braces size={18} />} text={L("ใช้ในสูตร", "Use in formula", "用于公式")} label={L("ใส่ชื่อช่วงในสูตร", "Use a name in a formula", "用于公式")} disabled={ro} items={nameItems} />
          </Grp>
          <Sep />
          <Grp label={L("ตรวจสูตร", "Auditing", "公式审核")}>
            <RBtn big icon={<Eye size={18} />} active={s.showFormulas} text={L("แสดงสูตร", "Show formulas", "显示公式")} label={L("แสดงสูตรแทนผลลัพธ์ (Ctrl+`)", "Show formulas (Ctrl+`)", "显示公式 (Ctrl+`)")} onClick={() => run("showFormulas")} />
            <RBtn big icon={<Calculator size={18} />} text={L("คำนวณใหม่", "Calculate now", "开始计算")} label={L("คำนวณใหม่ (TODAY/NOW/RAND)", "Recalculate (TODAY/NOW/RAND)", "重新计算")} onClick={() => run("recalc")} />
            <RBtn big icon={<LocateFixed size={18} />} text={L("หาช่องผิดพลาด", "Find errors", "查找错误")} label={L("เลือกช่องที่สูตรผิดพลาด", "Select cells with errors", "选择错误单元格")} onClick={() => run("special", "errors")} />
          </Grp>
        </> : null}

        {tab === "data" ? <>
          <Grp label={L("เรียงและกรอง", "Sort & filter", "排序和筛选")}>
            <RBtn icon={<ArrowDownAZ size={15} />} label={L("เรียงน้อย→มาก", "Sort ascending", "升序")} disabled={ro} onClick={() => run("sort", 1)} />
            <RBtn icon={<ArrowUpZA size={15} />} label={L("เรียงมาก→น้อย", "Sort descending", "降序")} disabled={ro} onClick={() => run("sort", -1)} />
            <RBtn big icon={<ArrowUpDown size={18} />} text={L("เรียงหลายระดับ", "Custom sort", "自定义排序")} label={L("เรียงหลายระดับ / ตามสี", "Multi-level sort / by color", "多级排序")} disabled={ro} onClick={() => run("sortDialog")} />
            <RBtn big icon={<Filter size={18} />} active={s.filterOn} text={L("ตัวกรอง", "Filter", "筛选")} label={L("เปิด/ปิดตัวกรอง (Ctrl+Shift+L)", "Toggle filter (Ctrl+Shift+L)", "筛选 (Ctrl+Shift+L)")} onClick={() => run("filter")} />
            <RBtn big icon={<FilterX size={18} />} text={L("ล้างตัวกรอง", "Clear", "清除")} label={L("ล้างตัวกรองทุกคอลัมน์", "Clear all filters", "清除所有筛选")} disabled={!s.filterOn} onClick={() => run("clearFilter")} />
          </Grp>
          <Sep />
          <Grp label={L("เครื่องมือข้อมูล", "Data tools", "数据工具")}>
            <RBtn big guide="sheet-text-to-columns" icon={<Columns2 size={18} />} text={L("แยกข้อความ", "Text to columns", "分列")} label={L("แยกข้อความเป็นคอลัมน์", "Text to columns", "分列")} disabled={ro} onClick={() => run("t2c")} />
            <RBtn big icon={<Wand2 size={18} />} text="Flash Fill" label={L("เติมแบบเดาตัวอย่าง (Ctrl+E)", "Flash Fill (Ctrl+E)", "快速填充 (Ctrl+E)")} disabled={ro} onClick={() => run("flashFill")} />
            <RBtn big guide="sheet-dedupe" icon={<CopyX size={18} />} text={L("ลบรายการซ้ำ", "Remove duplicates", "删除重复项")} label={L("ลบแถวที่ซ้ำกัน", "Remove duplicate rows", "删除重复项")} disabled={ro} onClick={() => run("dedupe")} />
            <RBtn big icon={<Shapes size={18} />} text={L("ชนิดคอลัมน์", "Column type", "列类型")} label={L("ตั้งชนิดคอลัมน์แบบ Lark (วันที่ ตัวเลือกสี บุคคล ช่องติ๊ก ดาว ความคืบหน้า…)", "Lark-style column type (date, coloured options, person, checkbox, rating, progress…)", "设置列类型")} disabled={ro} onClick={() => run("typeDialog", "col")} />
            <Drop big guide="sheet-validation" icon={<ListChecks size={18} />} text={L("ตรวจสอบข้อมูล", "Validation", "数据验证")} label={L("ตรวจสอบข้อมูล", "Data validation", "数据验证")} disabled={ro && !s.circles} items={validItems} width={250} />
          </Grp>
          <Sep />
          <Grp label={L("เค้าร่าง", "Outline", "分级显示")}>
            <Drop big icon={<Group size={18} />} text={L("จัดกลุ่ม", "Group", "组合")} label={L("จัดกลุ่ม", "Group", "组合")} disabled={ro} items={groupItems} />
            <Drop big icon={<Ungroup size={18} />} text={L("ยกเลิกกลุ่ม", "Ungroup", "取消组合")} label={L("ยกเลิกกลุ่ม", "Ungroup", "取消组合")} disabled={ro} items={ungroupItems} />
          </Grp>
          <Sep />
          <Grp label={L("เลือก", "Select", "选择")}>
            <RBtn big icon={<LocateFixed size={18} />} text={L("ไปที่แบบพิเศษ", "Go to special", "定位条件")} label={L("ไปที่แบบพิเศษ (ช่องว่าง/สูตร/ค่าคงที่/ผิดพลาด)", "Go to special (blanks/formulas/constants/errors)", "定位条件")} onClick={() => run("gotoSpecial")} />
          </Grp>
        </> : null}

        {tab === "view" ? <>
          <Grp label={L("ตรึงแนว", "Freeze", "冻结")}>
            <Drop big guide="sheet-freeze" icon={<Snowflake size={18} />} active={!!(s.frozen || s.frozenCols)} text={L("ตรึงแนว", "Freeze panes", "冻结窗格")} label={L("ตรึงแถว/คอลัมน์", "Freeze rows/columns", "冻结行/列")} disabled={ro} items={freezeItems} width={240} />
          </Grp>
          <Sep />
          <Grp label={L("ซูม", "Zoom", "缩放")} guide="sheet-zoom">
            <RBtn icon={<ZoomOut size={15} />} label={L("ซูมออก", "Zoom out", "缩小")} onClick={() => run("zoom", s.zoom - 10)} />
            <select aria-label={L("ซูม", "Zoom", "缩放")} value={s.zoom} onChange={(e) => run("zoom", Number(e.target.value))} className="h-7 w-[70px] rounded-md border border-line bg-surface px-1 text-[11.5px]">{[50, 75, 90, 100, 110, 125, 150, 175, 200].concat([s.zoom]).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map((z) => <option key={z} value={z}>{z}%</option>)}</select>
            <RBtn icon={<ZoomIn size={15} />} label={L("ซูมเข้า (Ctrl+ล้อเมาส์)", "Zoom in (Ctrl+wheel)", "放大 (Ctrl+滚轮)")} onClick={() => run("zoom", s.zoom + 10)} />
            <Br />
            <RBtn icon={<Minus size={13} />} text="100%" label="100%" onClick={() => run("zoom", 100)} />
          </Grp>
          <Sep />
          <Grp label={L("หน้าต่าง", "Window", "窗口")}>
            <RBtn big icon={<Heading size={18} />} active={s.showHead} text={L("หัวแถว/คอลัมน์", "Headings", "标题")} label={L("แสดง/ซ่อนหัวแถวและหัวคอลัมน์", "Show/hide row and column headings", "显示/隐藏行列标题")} onClick={() => run("headings")} />
            <RBtn big icon={<PanelTop size={18} />} active={s.showBar} text={L("แถบสูตร", "Formula bar", "编辑栏")} label={L("แสดง/ซ่อนแถบสูตร", "Show/hide the formula bar", "显示/隐藏编辑栏")} onClick={() => run("formulaBar")} />
            <RBtn big icon={<Maximize2 size={18} />} text={L("เต็มจอ", "Full screen", "全屏")} label={L("เต็มจอ (Esc ออก)", "Full screen (Esc to exit)", "全屏（Esc 退出）")} onClick={() => run("fullscreen")} />
          </Grp>
          <Sep />
          <Grp label={L("หน้ากระดาษ", "Page layout", "页面布局")} guide="sheet-print">
            <RBtn big icon={<Printer size={18} />} text={L("พิมพ์", "Print", "打印")} label={L("ตัวอย่างก่อนพิมพ์ / พิมพ์ (ตามพื้นที่พิมพ์และแถวหัวที่ตั้งไว้)", "Print preview / print (uses the print area and title rows)", "打印预览/打印")} onClick={() => run("print")} />
            <RBtn big icon={<FileCog size={18} />} text={L("ตั้งค่าหน้า", "Page setup", "页面设置")} label={L("แนวกระดาษ ย่อพอดี พื้นที่พิมพ์ แถวหัวซ้ำ", "Orientation, fit to width, print area, title rows", "方向、适合宽度、打印区域、标题行")} disabled={ro} onClick={() => run("pageSetup")} />
            <Drop big icon={<Printer size={18} />} text={L("พื้นที่พิมพ์", "Print area", "打印区域")} label={L("พื้นที่พิมพ์", "Print area", "打印区域")} disabled={ro} items={[{ label: L("ตั้งเป็นช่วงที่เลือก", "Set to selection", "设为所选区域"), onClick: () => run("printArea", "set") }, { label: L("ล้างพื้นที่พิมพ์", "Clear print area", "清除打印区域"), onClick: () => run("printArea", "clear") }]} />
          </Grp>
          <Sep />
          <Grp label={L("มุมมองที่บันทึก", "Custom views", "自定义视图")} guide="sheet-views">
            <Drop big icon={<Bookmark size={18} />} text={L("มุมมอง", "Views", "视图")} label={L("บันทึก/ใช้มุมมอง (ตัวกรอง ซ่อน ซูม ตรึง)", "Save/apply views (filters, hidden, zoom, freeze)", "保存/应用视图")} items={() => [
              { label: L("บันทึกมุมมองปัจจุบัน…", "Save current view…", "保存当前视图…"), onClick: () => run("viewSave") },
              ...(s.views.length ? ["sep" as const, { header: L("ใช้มุมมอง", "Apply view", "应用视图") }, ...s.views.map((n, i) => ({ label: n, onClick: () => run("viewApply", i) })), { header: L("ลบ", "Delete", "删除") }, ...s.views.map((n, i) => ({ label: `× ${n}`, onClick: () => run("viewDelete", i) }))] : []),
            ]} />
          </Grp>
          <Sep />
          <Grp label={L("แสดง", "Show", "显示")}>
            <RBtn big icon={<Grid2x2 size={18} />} active={!s.noGrid} text={L("เส้นตาราง", "Gridlines", "网格线")} label={L("แสดง/ซ่อนเส้นตาราง", "Show/hide gridlines", "显示/隐藏网格线")} onClick={() => run("gridlines")} />
            <RBtn big icon={<Eye size={18} />} active={s.showFormulas} text={L("แสดงสูตร", "Formulas", "公式")} label={L("แสดงสูตรแทนผลลัพธ์ (Ctrl+`)", "Show formulas (Ctrl+`)", "显示公式")} onClick={() => run("showFormulas")} />
            <Drop big icon={<EyeOff size={18} />} text={L("ซ่อนชีต", "Hide sheet", "隐藏工作表")} label={L("ซ่อน/แสดงชีต", "Hide/unhide sheets", "隐藏/取消隐藏工作表")} disabled={ro} items={() => [{ label: L("ซ่อนชีตนี้", "Hide this sheet", "隐藏此工作表"), onClick: () => run("hideSheet") }, ...s.hiddenSheets.map((h) => ({ label: L(`แสดง "${h.name}"`, `Unhide "${h.name}"`, `取消隐藏 "${h.name}"`), onClick: () => run("unhideSheet", h.i) }))]} />
          </Grp>
          <Sep />
          <Grp label={L("ป้องกัน", "Protect", "保护")} guide="sheet-protect">
            <RBtn big icon={s.sheetProtected ? <ShieldCheck size={18} /> : <Shield size={18} />} active={s.sheetProtected} text={s.sheetProtected ? L("เลิกป้องกันชีต", "Unprotect sheet", "撤销保护") : L("ป้องกันชีต", "Protect sheet", "保护工作表")} label={L("ล็อกช่อง (ช่องที่ปลดล็อกยังแก้ได้)", "Lock cells (unlocked cells stay editable)", "锁定单元格")} disabled={ro} onClick={() => run("protectSheet")} />
            <RBtn big icon={<FileSpreadsheet size={18} />} active={s.wbProtected} text={s.wbProtected ? L("เลิกป้องกันไฟล์", "Unprotect workbook", "撤销工作簿保护") : L("ป้องกันโครงสร้าง", "Protect workbook", "保护工作簿")} label={L("ห้ามเพิ่ม/ลบ/ย้าย/ซ่อน/เปลี่ยนชื่อชีต", "Prevent adding/deleting/moving/hiding/renaming sheets", "禁止增删/移动/隐藏/重命名工作表")} disabled={ro} onClick={() => run("protectWb")} />
            <RBtn big icon={s.locked ? <Unlock size={18} /> : <Lock size={18} />} text={s.locked ? L("ปลดล็อกช่อง", "Unlock cells", "解锁单元格") : L("ล็อกช่อง", "Lock cells", "锁定单元格")} label={L("สลับล็อก/ปลดล็อกช่องที่เลือก (มีผลเมื่อป้องกันชีต)", "Toggle lock on selected cells (applies when the sheet is protected)", "切换所选单元格锁定")} disabled={ro} onClick={() => run("toggleLock")} />
          </Grp>
        </> : null}
      </div>
    </div>
  );
}

function fmtLabel(s: RibbonState, L: (a: string, b: string, c: string) => string): string {
  if (s.nf) return s.nf.length > 12 ? s.nf.slice(0, 11) + "…" : s.nf;
  switch (s.fmt) {
    case "number": return "1,234.00"; case "int": return "1,234"; case "percent": return "%"; case "thb": return "฿";
    case "date": return L("วันที่", "Date", "日期"); case "datetime": return L("วันเวลา", "Date time", "日期时间"); case "time": return L("เวลา", "Time", "时间"); case "text": return L("ข้อความ", "Text", "文本");
    default: return L("ทั่วไป", "General", "常规");
  }
}
