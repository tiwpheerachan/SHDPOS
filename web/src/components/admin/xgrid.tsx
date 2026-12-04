"use client";
// =====================================================================
// ชุดเครื่องมือตารางแบบ Excel ที่ใช้ร่วมกันทุกตาราง (แท็บสินค้า · ตาราง Excel ตั้งราคา) — มาตรฐานเดียวกัน
//   • ColumnMenu: เมนูหัวคอลัมน์ (กด ▾ หรือคลิกขวาที่หัว) — เรียง · กรองตามเงื่อนไข (ข้อความ/ตัวเลข/วันที่) · กรองตามค่า (ติ๊ก + ค้นหา + จำนวน) · ซ่อนคอลัมน์ · พอดีเนื้อหา
//   • ContextMenu: เมนูคลิกขวา/คลิกสองนิ้วที่ช่อง — แต่ละตารางส่งรายการเอง (คัดลอก/วาง/กรองค่านี้/...)
//   • applyColFilters / matchCol: ตัวกรองเดียวกันทุกตาราง · FilterChips: แถบตัวกรองที่ใช้อยู่ (ลบทีละอัน/ทั้งหมด)
// =====================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownAZ, ArrowUpZA, ArrowDown01, ArrowUp10, FilterX, EyeOff, Search, Check, X, MoveHorizontal } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { formatInt } from "@/lib/money";

export type ColType = "text" | "number" | "date";
export type FilterOp = "contains" | "ncontains" | "eq" | "neq" | "starts" | "ends" | "empty" | "notempty" | "gt" | "gte" | "lt" | "lte" | "between";
export type ColFilter = { values?: string[]; op?: FilterOp; a?: string; b?: string };
export type ColFilters = Record<string, ColFilter>;
export const BLANK = "(ว่าง)";

const num = (s: string) => Number(String(s).replace(/[,\s฿%]/g, ""));
/** ค่า 1 ช่องผ่านตัวกรองของคอลัมน์ไหม — text = ค่าที่แสดง (ตัวเลขเป็นตัวเลขดิบ · วันที่เป็น YYYY-MM-DD) */
export function matchCol(text: string, f: ColFilter, type: ColType): boolean {
  const t = (text ?? "").trim();
  if (f.values && !f.values.includes(t === "" ? BLANK : t)) return false;
  if (!f.op) return true;
  if (f.op === "empty") return t === "";
  if (f.op === "notempty") return t !== "";
  const a = f.a ?? "", b = f.b ?? "";
  if (type === "number") {
    if (t === "") return false;
    const x = num(t), A = num(a), B = num(b);
    switch (f.op) { case "eq": return x === A; case "neq": return x !== A; case "gt": return x > A; case "gte": return x >= A; case "lt": return x < A; case "lte": return x <= A; case "between": return x >= Math.min(A, B) && x <= Math.max(A, B); default: break; }
  }
  if (type === "date" && ["gt", "gte", "lt", "lte", "between", "eq", "neq"].includes(f.op)) {
    if (t === "") return false;
    switch (f.op) { case "eq": return t === a; case "neq": return t !== a; case "gt": return t > a; case "gte": return t >= a; case "lt": return t < a; case "lte": return t <= a; case "between": return t >= (a < b ? a : b) && t <= (a < b ? b : a); default: break; }
  }
  const x = t.toLowerCase(), y = a.toLowerCase();
  switch (f.op) {
    case "contains": return x.includes(y); case "ncontains": return !x.includes(y); case "eq": return x === y; case "neq": return x !== y;
    case "starts": return x.startsWith(y); case "ends": return x.endsWith(y); default: return true;
  }
}
export function applyColFilters<T>(rows: T[], filters: ColFilters, text: (r: T, key: string) => string, typeOf: (key: string) => ColType): T[] {
  const keys = Object.keys(filters).filter((k) => filters[k] && (filters[k].values || filters[k].op));
  if (!keys.length) return rows;
  return rows.filter((r) => keys.every((k) => matchCol(text(r, k), filters[k], typeOf(k))));
}
export const isActive = (f?: ColFilter) => !!f && (!!f.values || !!f.op);
export function describeFilter(f: ColFilter, type: ColType): string {
  const parts: string[] = [];
  if (f.values) parts.push(f.values.length === 1 ? `= ${f.values[0]}` : tr(`${f.values.length} ค่า`, `${f.values.length} values`, `${f.values.length} 个值`));
  if (f.op) { const o = OPS(type).find((x) => x[0] === f.op)?.[1] ?? f.op; parts.push(["empty", "notempty"].includes(f.op) ? o : f.op === "between" ? `${o} ${f.a ?? ""}–${f.b ?? ""}` : `${o} ${f.a ?? ""}`); }
  return parts.join(" · ");
}
const OPS = (type: ColType): [FilterOp, string][] => type === "text" ? [
  ["contains", tr("มีคำว่า", "contains", "包含")], ["ncontains", tr("ไม่มีคำว่า", "does not contain", "不包含")], ["eq", tr("เท่ากับ", "equals", "等于")], ["neq", tr("ไม่เท่ากับ", "not equal", "不等于")],
  ["starts", tr("ขึ้นต้นด้วย", "starts with", "开头是")], ["ends", tr("ลงท้ายด้วย", "ends with", "结尾是")], ["empty", tr("ว่าง", "is empty", "为空")], ["notempty", tr("ไม่ว่าง", "is not empty", "不为空")],
] : [
  ["eq", "="], ["neq", "≠"], ["gt", ">"], ["gte", "≥"], ["lt", "<"], ["lte", "≤"], ["between", tr("ระหว่าง", "between", "介于")], ["empty", tr("ว่าง", "is empty", "为空")], ["notempty", tr("ไม่ว่าง", "is not empty", "不为空")],
];

function useFloating(x: number, y: number, w: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    setPos({ left: Math.max(8, Math.min(x, vw - w - 8)), top: y + h > vh - 8 ? Math.max(8, vh - h - 8) : y });
  }, [x, y, w]);
  return { ref, pos };
}
function useDismiss(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const s = () => onClose();
    document.addEventListener("keydown", k); window.addEventListener("resize", s);
    return () => { document.removeEventListener("keydown", k); window.removeEventListener("resize", s); };
  }, [onClose]);
}

// ── เมนูหัวคอลัมน์ ──
export function ColumnMenu({ x, y, label, type, values, filter, sortDir, onSort, onFilter, onHide, onAutoFit, onClose }: {
  x: number; y: number; label: string; type: ColType;
  /** ค่าทั้งหมดของคอลัมน์ (ตามตัวกรองคอลัมน์อื่น) — นับให้อัตโนมัติ */ values: string[];
  filter?: ColFilter; sortDir?: 1 | -1 | null; onSort?: (dir: 1 | -1 | null) => void; onFilter: (f: ColFilter | null) => void; onHide?: () => void; onAutoFit?: () => void; onClose: () => void;
}) {
  useDismiss(onClose);
  const { ref, pos } = useFloating(x, y, 300);
  const counts = useMemo(() => { const m = new Map<string, number>(); for (const v of values) { const k = (v ?? "").trim() || BLANK; m.set(k, (m.get(k) ?? 0) + 1); } return m; }, [values]);
  const distinct = useMemo(() => [...counts.keys()].sort((a, b) => (a === BLANK ? 1 : b === BLANK ? -1 : type === "number" ? num(a) - num(b) : a.localeCompare(b))), [counts, type]);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(filter?.values ?? distinct));
  const [op, setOp] = useState<FilterOp | "">(filter?.op ?? ""), [a, setA] = useState(filter?.a ?? ""), [b, setB] = useState(filter?.b ?? "");
  const shown = distinct.filter((v) => !q || v.toLowerCase().includes(q.toLowerCase()));
  const allOn = shown.every((v) => picked.has(v));
  const apply = () => {
    const values = picked.size === distinct.length ? undefined : [...picked];
    const f: ColFilter = { ...(values ? { values } : {}), ...(op ? { op, a, b } : {}) };
    onFilter(values || op ? f : null); onClose();
  };
  const inputType = type === "number" ? "number" : type === "date" ? "date" : "text";
  const item = "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-surface2 text-left";
  return createPortal(
    <>
      <div className="fixed inset-0 z-[120]" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={ref} data-guide="xgrid-column-menu" style={{ left: pos.left, top: pos.top }} className="fixed z-[121] w-[300px] rounded-xl border border-line bg-surface shadow-pop text-[12.5px] overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
        <p className="px-3 py-2 border-b border-line font-semibold truncate bg-surface2/60">{label}</p>
        <div className="p-1">
          {onSort ? <>
            <button onClick={() => { onSort(1); onClose(); }} className={`${item} ${sortDir === 1 ? "text-brand font-semibold" : ""}`}>{type === "number" ? <ArrowDown01 size={14} /> : <ArrowDownAZ size={14} />}{type === "number" ? tr("เรียงน้อย → มาก", "Sort smallest → largest", "从小到大") : type === "date" ? tr("เรียงเก่า → ใหม่", "Sort oldest → newest", "从旧到新") : tr("เรียง ก → ฮ / A → Z", "Sort A → Z", "升序")}</button>
            <button onClick={() => { onSort(-1); onClose(); }} className={`${item} ${sortDir === -1 ? "text-brand font-semibold" : ""}`}>{type === "number" ? <ArrowUp10 size={14} /> : <ArrowUpZA size={14} />}{type === "number" ? tr("เรียงมาก → น้อย", "Sort largest → smallest", "从大到小") : type === "date" ? tr("เรียงใหม่ → เก่า", "Sort newest → oldest", "从新到旧") : tr("เรียง ฮ → ก / Z → A", "Sort Z → A", "降序")}</button>
            {sortDir ? <button onClick={() => { onSort(null); onClose(); }} className={`${item} text-muted`}><X size={14} />{tr("ยกเลิกการเรียง", "Clear sort", "取消排序")}</button> : null}
          </> : null}
          {isActive(filter) ? <button onClick={() => { onFilter(null); onClose(); }} className={`${item} text-danger`}><FilterX size={14} />{tr(`ล้างตัวกรอง “${label}”`, `Clear filter on “${label}”`, `清除“${label}”筛选`)}</button> : null}
          {onAutoFit ? <button onClick={() => { onAutoFit(); onClose(); }} className={item}><MoveHorizontal size={14} />{tr("ความกว้างพอดีเนื้อหา", "Auto-fit width", "自动调整列宽")}</button> : null}
          {onHide ? <button onClick={() => { onHide(); onClose(); }} className={item}><EyeOff size={14} />{tr("ซ่อนคอลัมน์นี้", "Hide this column", "隐藏此列")}</button> : null}
        </div>
        <div className="border-t border-line p-2.5 space-y-1.5">
          <p className="text-[11px] text-muted">{tr("กรองตามเงื่อนไข", "Filter by condition", "按条件筛选")}</p>
          <select value={op} onChange={(e) => setOp(e.target.value as FilterOp | "")} className="w-full h-8 rounded-lg border border-line bg-surface px-2">
            <option value="">{tr("— ไม่ใช้ —", "— none —", "— 无 —")}</option>{OPS(type).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
          {op && !["empty", "notempty"].includes(op) ? <div className="flex items-center gap-1.5">
            <input type={inputType} value={a} onChange={(e) => setA(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") apply(); }} autoFocus placeholder={tr("ค่า", "value", "值")} className="flex-1 min-w-0 h-8 rounded-lg border border-line bg-surface px-2" />
            {op === "between" ? <><span className="text-muted">–</span><input type={inputType} value={b} onChange={(e) => setB(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") apply(); }} className="flex-1 min-w-0 h-8 rounded-lg border border-line bg-surface px-2" /></> : null}
          </div> : null}
        </div>
        <div className="border-t border-line p-2.5 space-y-1.5">
          <p className="text-[11px] text-muted">{tr("กรองตามค่า", "Filter by values", "按值筛选")}</p>
          <div className="relative"><Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาค่า", "Search values", "搜索值")} className="w-full h-8 pl-7 pr-2 rounded-lg border border-line bg-surface" /></div>
          <div className="max-h-48 overflow-auto rounded-lg border border-line">
            <label className="flex items-center gap-2 px-2 py-1 border-b border-line/60 font-medium cursor-pointer hover:bg-surface2">
              <input type="checkbox" checked={allOn} onChange={() => { const n = new Set(picked); for (const v of shown) { if (allOn) n.delete(v); else n.add(v); } setPicked(n); }} />{q ? tr("(เลือกทั้งหมดที่ค้นเจอ)", "(Select all found)", "（全选搜索结果）") : tr("(เลือกทั้งหมด)", "(Select all)", "（全选）")}</label>
            {shown.slice(0, 1000).map((v) => (
              <label key={v} className="flex items-center gap-2 px-2 py-1 cursor-pointer hover:bg-surface2">
                <input type="checkbox" checked={picked.has(v)} onChange={() => { const n = new Set(picked); if (n.has(v)) n.delete(v); else n.add(v); setPicked(n); }} />
                <span className={`flex-1 truncate ${v === BLANK ? "text-muted italic" : ""}`} translate="no">{v === BLANK ? tr("(ว่าง)", "(Blanks)", "（空白）") : v}</span><span className="text-[10.5px] text-muted tnum">{formatInt(counts.get(v) ?? 0)}</span>
              </label>))}
            {shown.length > 1000 ? <p className="px-2 py-1 text-[11px] text-muted">{tr(`+${formatInt(shown.length - 1000)} ค่า — ค้นหาให้แคบลง`, `+${formatInt(shown.length - 1000)} more — refine search`, `+${formatInt(shown.length - 1000)} 个`)}</p> : null}
          </div>
        </div>
        <div className="flex items-center gap-2 px-2.5 py-2 border-t border-line bg-surface2/50">
          <button onClick={() => { setPicked(new Set(distinct)); setOp(""); setA(""); setB(""); }} className="text-[12px] text-muted underline">{tr("รีเซ็ต", "Reset", "重置")}</button>
          <button onClick={onClose} className="ml-auto h-8 px-3 rounded-lg border border-line">{tr("ยกเลิก", "Cancel", "取消")}</button>
          <button onClick={apply} disabled={!picked.size} className="h-8 px-3 rounded-lg bg-brand text-white inline-flex items-center gap-1 disabled:opacity-40"><Check size={13} />{tr("ตกลง", "OK", "确定")}</button>
        </div>
      </div>
    </>,
    document.body,
  );
}

// ── เมนูคลิกขวา ──
export type CtxItem = { label: string; icon?: React.ReactNode; hint?: string; onClick: () => void; disabled?: boolean; danger?: boolean } | "sep" | { header: string };
export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: CtxItem[]; onClose: () => void }) {
  useDismiss(onClose);
  const { ref, pos } = useFloating(x, y, 260);
  return createPortal(
    <>
      <div className="fixed inset-0 z-[120]" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={ref} style={{ left: pos.left, top: pos.top }} onContextMenu={(e) => e.preventDefault()} className="fixed z-[121] w-[260px] rounded-xl border border-line bg-surface shadow-pop p-1 text-[12.5px]">
        {items.map((it, i) => it === "sep" ? <div key={i} className="my-1 h-px bg-line" />
          : "header" in it ? <p key={i} className="px-2.5 pt-1.5 pb-0.5 text-[10.5px] text-muted truncate">{it.header}</p>
          : <button key={i} disabled={it.disabled} onClick={() => { it.onClick(); onClose(); }} className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left hover:bg-surface2 disabled:opacity-35 disabled:hover:bg-transparent ${it.danger ? "text-danger" : ""}`}>
              <span className="w-4 shrink-0 grid place-items-center text-muted">{it.icon}</span><span className="flex-1 truncate">{it.label}</span>{it.hint ? <kbd className="text-[10.5px] text-muted font-sans">{it.hint}</kbd> : null}</button>)}
      </div>
    </>,
    document.body,
  );
}

// ── แถบตัวกรองที่ใช้อยู่ ──
export function FilterChips({ filters, label, typeOf, onClear, onClearAll, count, total }: { filters: ColFilters; label: (k: string) => string; typeOf: (k: string) => ColType; onClear: (k: string) => void; onClearAll: () => void; count: number; total: number }) {
  const keys = Object.keys(filters).filter((k) => isActive(filters[k]));
  if (!keys.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
      <span className="text-muted">{tr(`กรองแล้ว ${formatInt(count)} จาก ${formatInt(total)} แถว:`, `Filtered ${formatInt(count)} of ${formatInt(total)} rows:`, `已筛选 ${formatInt(count)} / ${formatInt(total)} 行：`)}</span>
      {keys.map((k) => <span key={k} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full bg-coral/15 text-[#4B3FB8]"><b className="font-semibold">{label(k)}</b> <span translate="no">{describeFilter(filters[k], typeOf(k))}</span><button onClick={() => onClear(k)} className="h-4 w-4 grid place-items-center rounded-full hover:bg-coral/30"><X size={10} /></button></span>)}
      <button onClick={onClearAll} className="text-muted underline">{tr("ล้างตัวกรองทั้งหมด", "Clear all filters", "清除全部筛选")}</button>
    </div>
  );
}

export async function copyText(s: string) { try { await navigator.clipboard.writeText(s); return true; } catch { return false; } }
/** ความกว้างพอดีเนื้อหา (ประมาณจากความยาวตัวอักษร) */
export const fitWidth = (texts: string[], label: string) => Math.max(60, Math.min(520, Math.round(Math.max(label.length * 7.5 + 34, ...texts.slice(0, 2000).map((t) => (t ?? "").length * 7.2 + 22)))));
