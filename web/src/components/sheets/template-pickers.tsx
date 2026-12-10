"use client";
// =====================================================================
// ชีตแม่แบบ — ตัวเลือกในช่องที่ผูกกับข้อมูลระบบ
//   ProductPicker  : ค้น SKU/ชื่อ/บาร์โค้ด (ตามสิทธิ์) → เห็นชื่อ + ราคาปัจจุบัน → เลือกแล้วเติมชื่อสินค้าให้
//   LookupPicker   : สาขา (หลายสาขา + "ทุกสาขา") · แบรนด์/หมวด · ประเภทราคา (+ เพิ่มประเภทใหม่เมื่อมีสิทธิ์) · ชื่อโปร/กลุ่มของแถม (พิมพ์ใหม่ได้)
//   PriceDiscPicker: ตั้งราคาขาย / ลดบาท / ลด % → เขียนเป็นรูปแบบเดียวกับหน้านำเข้าราคา ("1490" · "-100" · "15%") + ราคาหลังลด
//   IssuesPanel    : แผง "ปัญหา n" — ผิด/เตือน/ข้อมูล · กดไปที่ช่อง · กดใช้คำแก้ (ไม่แก้เองอัตโนมัติ)
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Info, Loader2, Lock, Plus, RefreshCw, Search, X, XCircle, Wand2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import { parsePriceValue } from "@/lib/pricing/import-parse";
import { ruleValue } from "@/lib/pricing/rules";
import type { Op } from "@/lib/sheets/collab-ops";
import type { T3 } from "@/lib/sheets/templates";
import { OPT_COLORS } from "@/lib/sheets/typed";
import { editDist } from "@/lib/sheets/template-lint";
import { Pop } from "./typed-pickers";

const inputCls = "h-8 w-full rounded-lg border border-line bg-surface px-2 text-[12.5px]";
export type ProductHit = { sku: string; name: string; price: number | null; active: boolean; barcode?: string };
export type LookupOpt = { v: string; label?: string; c?: string };

/** ค้นสินค้าแบบพิมพ์แล้วขึ้น (SKU · ชื่อ · บาร์โค้ด) */
/** เลือกสินค้า · chosen = เลือกหลายตัว (ชิปด้านบน กด × เอาออก · เลือกต่อได้โดยไม่ปิด) · brand = ค้นเฉพาะแบรนด์นี้ (เช่น แบรนด์ของแผนค่าคอม) */
export function ProductPicker({ x, y, q0, onPick, onClose, chosen, onUnpick, brand }: { x: number; y: number; q0?: string; onPick: (p: ProductHit) => void; onClose: () => void; chosen?: string[]; onUnpick?: (sku: string) => void; brand?: string | null }) {
  const { L } = useI18n();
  const [q, setQ] = useState(q0 ?? ""), [items, setItems] = useState<ProductHit[]>([]), [busy, setBusy] = useState(false), [hi, setHi] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    const s = q.trim(); if (!s) { setItems([]); return; }
    const my = ++seq.current; setBusy(true);
    const tm = setTimeout(async () => {
      try { const r = await fetch("/api/admin/sheets/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "product", q: s, ...(brand ? { brand } : {}) }) }); const j = await r.json(); if (my === seq.current) { setItems(Array.isArray(j.items) ? j.items : []); setHi(0); } }
      catch { if (my === seq.current) setItems([]); } finally { if (my === seq.current) setBusy(false); }
    }, 180);
    return () => clearTimeout(tm);
  }, [q, brand]);
  return (
    <Pop x={x} y={y} w={340} onClose={onClose} guide="sheet-product-picker">
      {chosen ? <div className="mb-1.5 flex flex-wrap gap-1" data-guide="sheet-product-chosen">{chosen.map((s) => <span key={s} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full bg-brand/10 text-brand text-[11px] font-mono max-w-full"><span className="truncate">{s}</span>{onUnpick ? <button type="button" aria-label="remove" onClick={() => onUnpick(s)} className="h-4 w-4 grid place-items-center rounded-full hover:bg-brand/20">×</button> : null}</span>)}
        {brand ? <span className="text-[10.5px] text-muted self-center">{L(`เฉพาะแบรนด์ ${brand}`, `${brand} only`, `仅 ${brand}`)}</span> : null}</div> : null}
      <label className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2"><Search size={13} className="text-muted shrink-0" />
        <input autoFocus aria-label={L("ค้นหาสินค้า", "Search products", "搜索商品")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ SKU ชื่อ หรือสแกนบาร์โค้ด", "Type SKU, name or scan a barcode", "输入 SKU、名称或扫码")}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(items.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } else if (e.key === "Enter") { e.preventDefault(); if (items[hi]) onPick(items[hi]); } else if (e.key === "Escape") { e.preventDefault(); onClose(); } }}
          className="h-8 flex-1 bg-transparent text-[12.5px] outline-none" />{busy ? <Loader2 size={13} className="animate-spin text-muted" /> : null}</label>
      <div role="listbox" className="mt-1 max-h-64 overflow-y-auto flex flex-col">
        {items.map((p, i) => <button type="button" role="option" aria-selected={i === hi} key={`${p.sku}${i}`} onMouseEnter={() => setHi(i)} onClick={() => onPick(p)} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left ${i === hi ? "bg-surface2" : ""}`}>
          <span className="min-w-0 flex-1"><span className="block font-mono text-[12px] text-ink truncate">{p.sku}{p.barcode ? <span className="ml-1 text-[10.5px] text-muted">({L("บาร์โค้ด", "barcode", "条码")} {p.barcode})</span> : null}</span><span className="block text-[11.5px] text-muted truncate">{p.name}</span></span>
          <span className="shrink-0 text-right"><span className="block text-[12px] tnum">{p.price != null && p.price > 0 ? formatTHB(p.price, false) : "—"}</span>{!p.active ? <span className="block text-[10px] text-warn">{L("ปิดขาย", "inactive", "未上架")}</span> : null}</span>
        </button>)}
        {q.trim() && !busy && !items.length ? <p className="px-2 py-2 text-muted">{L("ไม่พบสินค้า (หรืออยู่นอกแบรนด์ที่คุณดูแล)", "No products found (or outside your brands)", "未找到商品")}</p> : null}
        {!q.trim() ? <p className="px-2 py-2 text-[11.5px] text-muted">{L("เลือกแล้วระบบเติมชื่อสินค้าให้อัตโนมัติ", "Picking fills the product name automatically", "选择后自动填写商品名称")}</p> : null}
      </div>
    </Pop>
  );
}

/** ตัวเลือกจากรายการของระบบ (หลายค่าได้) · add: free = พิมพ์ใหม่ได้ · api = สร้างในระบบ (มีสิทธิ์) · locked = เพิ่มไม่ได้ (บอกเหตุผล) */
export function LookupPicker({ x, y, q0, opts, value, many, allOpt, allLabel, groups, add, lockReason, onPick, onCreate, onClose }: {
  x: number; y: number; q0?: string; opts: LookupOpt[]; value: string[]; many?: boolean; allOpt?: string;
  /** ป้ายของตัวเลือก “ทั้งหมด” · groups = เลือกทั้งกลุ่ม (เช่น “Anker ทุกสาขา (11)”) — เก็บเป็นค่าเดียว ระบบขยายทีหลัง · ติ๊กกลุ่ม = เอาสมาชิกที่เลือกแยกออก */
  allLabel?: string; groups?: { v: string; label: string; members: string[] }[];
  add: "free" | "api" | "locked"; lockReason?: string; onPick: (v: string[]) => void; onCreate?: (label: string) => Promise<string | null>; onClose: () => void;
}) {
  const { L } = useI18n();
  const [q, setQ] = useState(q0 ?? ""), [cur, setCur] = useState<string[]>(value), [hi, setHi] = useState(0), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const low = q.trim().toLowerCase();
  const all = useMemo(() => [...(allOpt ? [{ v: allOpt, label: allLabel ?? allOpt }] : []), ...(groups ?? []).map((g) => ({ v: g.v, label: g.label })), ...opts].filter((o, i, a) => a.findIndex((z) => z.v === o.v) === i), [opts, allOpt, allLabel, groups]);
  const list = all.filter((o) => !low || o.v.toLowerCase().includes(low) || (o.label ?? "").toLowerCase().includes(low));
  // ไม่พบ → เสนอตัวที่ใกล้ที่สุด (สะกดผิด)
  const near = !list.length && low.length >= 2 ? all.map((o) => ({ o, d: Math.min(editDist(low, o.v.toLowerCase(), 4), editDist(low, (o.label ?? o.v).toLowerCase(), 4)) })).filter((s) => s.d <= Math.max(2, Math.floor(low.length / 3))).sort((a, z) => a.d - z.d).slice(0, 3).map((s) => s.o) : [];
  const shown = list.length ? list : near;
  const exact = all.some((o) => o.v.toLowerCase() === low || (o.label ?? "").toLowerCase() === low);
  const toggle = (v: string) => {
    if (!many) { onPick([v]); return; }
    const g = groups?.find((x) => x.v === v);
    setCur((c) => (v === allOpt ? (c.includes(v) ? [] : [v]) : c.includes(v) ? c.filter((y) => y !== v) : [...c.filter((y) => y !== allOpt && !(g && g.members.includes(y))), v]));
  };
  const create = async () => {
    const label = q.trim(); if (!label) return;
    if (add === "free") { toggle(label); setQ(""); return; }
    if (add === "api" && onCreate) { setBusy(true); setErr(""); try { const v = await onCreate(label); if (v) { toggle(v); setQ(""); } } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } }
  };
  const lab = (v: string) => all.find((o) => o.v === v)?.label ?? v;
  return (
    <Pop x={x} y={y} w={300} onClose={() => (many ? onPick(cur) : onClose())} guide="sheet-lookup-picker">
      {many && cur.length ? <div className="flex flex-wrap gap-1 mb-1.5">{cur.map((v) => <span key={v} className="inline-flex items-center gap-0.5 h-[20px] pl-2 pr-1 rounded-full bg-brand/12 text-brand text-[11.5px]">{groups?.find((g) => g.v === v)?.label ?? v}<button type="button" aria-label="remove" onClick={() => toggle(v)}><X size={11} /></button></span>)}</div> : null}
      <input autoFocus aria-label={L("ค้นหาตัวเลือก", "Search options", "搜索选项")} value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }}
        placeholder={add === "locked" ? L("ค้นหา (เลือกจากรายการเท่านั้น)", "Search (pick from the list)", "搜索（仅可从列表选择）") : L("ค้นหา หรือพิมพ์ค่าใหม่", "Search or type a new value", "搜索或输入新值")}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } else if (e.key === "Enter") { e.preventDefault(); if (shown[hi]) toggle(shown[hi].v); else if (add !== "locked" && q.trim()) void create(); } else if (e.key === "Escape") { e.preventDefault(); if (many) onPick(cur); else onClose(); } }}
        className={inputCls} />
      <div role="listbox" className="mt-1 max-h-60 overflow-y-auto flex flex-col">
        {!list.length && near.length ? <p className="px-2 pt-1 text-[11px] text-warn">{L("ไม่พบ — หมายถึง…", "Not found — did you mean…", "未找到 — 是否指…")}</p> : null}
        {shown.map((o, i) => <button type="button" role="option" aria-selected={cur.includes(o.v)} key={o.v} onMouseEnter={() => setHi(i)} onClick={() => toggle(o.v)} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-left ${i === hi ? "bg-surface2" : ""}`}>
          {many ? <span className={`h-3.5 w-3.5 shrink-0 rounded border grid place-items-center ${cur.includes(o.v) ? "bg-brand border-brand text-white" : "border-line"}`}>{cur.includes(o.v) ? <Check size={10} /> : null}</span> : null}
          {groups?.some((g) => g.v === o.v) || (allOpt && o.v === allOpt) ? <span data-guide={allOpt && o.v === allOpt ? undefined : "sheet-lookup-group"} className="inline-flex items-center h-[19px] px-2 rounded-full text-[11.5px] font-medium whitespace-nowrap max-w-full truncate bg-brand/12 text-brand">{o.label}</span> : <>
          <span className="inline-flex items-center h-[19px] px-2 rounded-full text-[11.5px] whitespace-nowrap max-w-full truncate" style={{ background: o.c ?? OPT_COLORS[i % OPT_COLORS.length], color: "#1f2937" }}>{o.v}</span>
          {o.label && o.label !== o.v ? <span className="text-[11.5px] text-muted truncate">{o.label}</span> : null}</>}
        </button>)}
        {q.trim() && !exact ? (add === "locked"
          ? <span title={lockReason} className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg text-muted cursor-not-allowed opacity-70" aria-disabled="true"><Lock size={12} className="mt-0.5 shrink-0" /><span><b className="font-medium">{L(`เพิ่ม "${q.trim()}" ไม่ได้`, `Can't add "${q.trim()}"`, `无法添加“${q.trim()}”`)}</b>{lockReason ? <span className="block text-[11px]">{lockReason}</span> : null}</span></span>
          : <button type="button" data-guide="sheet-lookup-add" disabled={busy} onClick={() => void create()} className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-brand hover:bg-surface2 disabled:opacity-60">{busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}{add === "api" ? L(`เพิ่มประเภทใหม่ "${q.trim()}" ในระบบ`, `Add new type "${q.trim()}" to the system`, `在系统中新增类型“${q.trim()}”`) : L(`ใช้ค่าใหม่ "${q.trim()}"`, `Use new value "${q.trim()}"`, `使用新值“${q.trim()}”`)}</button>) : null}
        {err ? <p className="px-2 py-1 text-[11.5px] text-danger">{err}</p> : null}
        {!shown.length && !q.trim() ? <p className="px-2 py-1.5 text-muted">{L("ไม่มีตัวเลือก", "No options", "无选项")}</p> : null}
      </div>
      <div className="flex justify-between pt-1.5 mt-1 border-t border-line"><Button size="sm" variant="ghost" onClick={() => onPick([])}>{L("ล้าง", "Clear", "清除")}</Button>{many ? <Button size="sm" variant="primary" onClick={() => onPick(cur)}>{L("เสร็จ", "Done", "完成")} {cur.length ? `(${cur.length})` : ""}</Button> : null}</div>
      {many && cur.length ? <p className="sr-only">{cur.map(lab).join(", ")}</p> : null}
    </Pop>
  );
}

/** ราคาพิเศษ / ส่วนลด — เลือกแบบ แล้วใส่ตัวเลข → ได้รูปแบบเดียวกับหน้านำเข้าราคา */
export function PriceDiscPicker({ x, y, value, list, onPick, onClose }: { x: number; y: number; value: string; list: number | null; onPick: (v: string | null) => void; onClose: () => void }) {
  const { L } = useI18n();
  const p0 = parsePriceValue(value);
  const init = p0 && !("error" in p0) ? p0 : null;
  const [mode, setMode] = useState<"price" | "amount" | "percent">(init?.mode ?? "percent");
  const [n, setN] = useState(init ? String(init.value) : "");
  const v = Number(n.replace(/[,\s฿%]/g, ""));
  const ok = Number.isFinite(v) && v > 0 && (mode !== "percent" || v < 100);
  const out = !ok ? "" : mode === "price" ? String(v) : mode === "amount" ? `-${v}` : `${v}%`;
  const fin = ok && list && list > 0 ? ruleValue(mode, v, list, "baht") : null;
  const warn = !ok ? null : mode === "percent" && v > 90 ? L("ลดเกิน 90%", "Over 90% off", "折扣超过 90%") : mode === "amount" && list && v >= list ? L("ลดมากกว่าราคาหลัก", "More than the list price", "超过标价") : mode === "price" && list && v >= list ? L("ไม่ต่ำกว่าราคาหลัก", "Not below the list price", "不低于标价") : mode === "price" && list && list >= 300 && v < 100 ? L(`ตั้งราคา ฿${v}? ถ้าหมายถึงลด ${v}% ให้เลือก "ลด %"`, `Price ฿${v}? For ${v}% off choose "% off"`, `如为折扣请选择“%”`) : null;
  const MODES: { k: typeof mode; th: string; en: string; zh: string; ex: string }[] = [
    { k: "price", th: "ตั้งราคาขาย", en: "Set price", zh: "设定售价", ex: "1490" }, { k: "amount", th: "ลดเป็นบาท", en: "Baht off", zh: "减额", ex: "-100" }, { k: "percent", th: "ลดเป็น %", en: "% off", zh: "折扣 %", ex: "15%" },
  ];
  return (
    <Pop x={x} y={y} w={290} onClose={onClose} guide="sheet-pricedisc-picker">
      <div role="radiogroup" aria-label={L("ชนิดราคาพิเศษ", "Special price kind", "特价类型")} className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-surface2">
        {MODES.map((m) => <button type="button" role="radio" aria-checked={mode === m.k} key={m.k} onClick={() => setMode(m.k)} className={`h-7 rounded-md text-[11.5px] ${mode === m.k ? "bg-surface shadow-sm text-brand font-medium" : "text-muted hover:text-ink"}`}>{L(m.th, m.en, m.zh)}</button>)}
      </div>
      <label className="mt-2 flex items-center gap-1.5">
        {mode === "amount" ? <span className="text-muted">−฿</span> : mode === "price" ? <span className="text-muted">฿</span> : null}
        <input autoFocus inputMode="decimal" aria-label={L("ตัวเลข", "Number", "数字")} value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && ok) onPick(out); if (e.key === "Escape") onClose(); }} placeholder={MODES.find((m) => m.k === mode)!.ex} className={inputCls} />
        {mode === "percent" ? <span className="text-muted">%</span> : null}
      </label>
      <div className="mt-2 rounded-lg bg-surface2 px-2 py-1.5 text-[11.5px] leading-relaxed">
        <div className="flex justify-between"><span className="text-muted">{L("จะบันทึกในช่องเป็น", "Saved in the cell as", "单元格内保存为")}</span><b className="font-mono">{out || "—"}</b></div>
        {list && list > 0 ? <div className="flex justify-between"><span className="text-muted">{L("ราคาหลัก → หลังลด", "List → after", "标价 → 折后")}</span><span className="tnum">{formatTHB(list, false)} → <b>{fin != null ? formatTHB(fin, false) : "—"}</b>{fin != null ? <span className="text-muted"> (−{Math.round(((list - fin) / list) * 1000) / 10}%)</span> : null}</span></div> : <div className="text-muted">{L("ยังไม่รู้ราคาหลักของแถวนี้", "List price unknown for this row", "未知标价")}</div>}
        {warn ? <div className="flex items-center gap-1 text-warn"><AlertTriangle size={11} />{warn}</div> : null}
      </div>
      <div className="flex justify-between pt-1.5 mt-1.5 border-t border-line"><Button size="sm" variant="ghost" onClick={() => onPick(null)}>{L("ล้าง", "Clear", "清除")}</Button><Button size="sm" variant="primary" disabled={!ok} onClick={() => onPick(out)}>{L("ใช้", "Apply", "应用")}</Button></div>
    </Pop>
  );
}

// ═══ แผง "ปัญหา" ═══
export type IssueView = { cell: string; r: number; col: string | null; level: "error" | "warn" | "info"; code: string; msg: T3; src?: string; fixes?: { label: T3; ops: Op[] }[]; /** แม่แบบหลายชีต: ชีตของปัญหา */ sheet?: string };
export function IssuesPanel({ issues, counts, busy, stale, err, canEdit, onGoto, onFix, onRefresh, onClose }: {
  issues: IssueView[]; counts: { error: number; warn: number; info: number }; busy: boolean; stale: boolean; err?: string; canEdit: boolean;
  onGoto: (cell: string) => void; onFix: (ops: Op[], label: string) => void; onRefresh: () => void; onClose: () => void;
}) {
  const { L, locale } = useI18n();
  const [lv, setLv] = useState<"all" | "error" | "warn" | "info">("all");
  const tx = (t: T3) => (locale === "en" ? t.en : locale === "zh" ? t.zh : t.th);
  const list = issues.filter((i) => lv === "all" || i.level === lv);
  const icon = (l: IssueView["level"]) => (l === "error" ? <XCircle size={14} className="text-danger shrink-0 mt-0.5" /> : l === "warn" ? <AlertTriangle size={14} className="text-warn shrink-0 mt-0.5" /> : <Info size={14} className="text-sky-500 shrink-0 mt-0.5" />);
  return (
    <aside data-guide="sheet-issues-panel" aria-label={L("ปัญหาในชีต", "Sheet issues", "表格问题")} className="w-[min(360px,100vw-2rem)] shrink-0 flex flex-col rounded-xl border border-line bg-surface shadow-pop overflow-hidden">
      <header className="flex items-center gap-2 px-3 py-2.5 border-b border-line">
        <b className="text-[13.5px]">{L("ปัญหา", "Issues", "问题")} {counts.error + counts.warn + counts.info}</b>
        {stale ? <span className="text-[11px] text-muted">{L("· ข้อมูลเปลี่ยน กำลังตรวจใหม่…", "· data changed, re-checking…", "· 数据已变更，重新检查…")}</span> : null}
        <span className="flex-1" />
        <button type="button" aria-label={L("ตรวจใหม่", "Re-check", "重新检查")} onClick={onRefresh} className="p-1 rounded hover:bg-surface2 text-muted">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}</button>
        <button type="button" aria-label={L("ปิด", "Close", "关闭")} onClick={onClose} className="p-1 rounded hover:bg-surface2 text-muted"><X size={15} /></button>
      </header>
      <div className="flex gap-1 px-3 py-2 border-b border-line text-[11.5px]">
        {([["all", L("ทั้งหมด", "All", "全部"), counts.error + counts.warn + counts.info], ["error", L("ผิด", "Errors", "错误"), counts.error], ["warn", L("เตือน", "Warnings", "警告"), counts.warn], ["info", L("ข้อมูล", "Info", "信息"), counts.info]] as const).map(([k, lb, n]) => (
          <button type="button" key={k} onClick={() => setLv(k)} className={`h-6 px-2 rounded-full border ${lv === k ? "border-brand bg-brand/10 text-brand" : "border-line text-muted hover:text-ink"}`}>{lb} {n}</button>))}
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {err ? <p className="px-2 py-2 text-[12px] text-danger">{err}</p> : null}
        {!list.length && !busy && !err ? <p className="px-2 py-6 text-center text-[12.5px] text-muted"><Check size={16} className="inline mr-1 text-ok" />{L("ไม่พบปัญหา", "No issues found", "未发现问题")}</p> : null}
        {list.slice(0, 400).map((i, k) => (
          <div key={`${i.cell}${i.code}${k}`} data-guide={k === 0 ? "sheet-issue-item" : undefined} className={`rounded-xl border px-2.5 py-2 text-[12px] ${i.level === "error" ? "border-danger/30 bg-danger/[0.04]" : i.level === "warn" ? "border-warn/30 bg-warn/[0.05]" : "border-line"}`}>
            <div className="flex items-start gap-1.5">{icon(i.level)}
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => onGoto(i.sheet ? `'${i.sheet}'!${i.cell}` : i.cell)} className="font-mono text-[11px] text-brand hover:underline mr-1">{i.sheet ? `${i.sheet}!${i.cell}` : i.cell}</button>
                <span className="text-ink">{tx(i.msg)}</span>
              </div>
            </div>
            {i.fixes?.length && canEdit ? <div className="mt-1.5 flex flex-wrap gap-1 pl-5">{i.fixes.slice(0, 3).map((f, j) => (
              <button type="button" key={j} data-guide={k === 0 && j === 0 ? "sheet-issue-fix" : undefined} onClick={() => onFix(f.ops, tx(f.label))} className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-brand/10 text-brand text-[11px] hover:bg-brand/20 max-w-full"><Wand2 size={11} className="shrink-0" /><span className="truncate">{tx(f.label)}</span></button>))}</div> : null}
          </div>))}
        {list.length > 400 ? <p className="px-2 text-[11.5px] text-muted">{L(`แสดง 400 จาก ${list.length}`, `Showing 400 of ${list.length}`, `显示 400 / ${list.length}`)}</p> : null}
      </div>
      <footer className="px-3 py-2 border-t border-line text-[11px] text-muted">{L("ตรวจด้วยกฎของระบบ · คำแก้ไม่ถูกใช้เอง ต้องกดเลือก · AI ตรวจเพิ่มได้ที่ \"พรีวิว\"", "Checked by system rules · fixes never auto-apply · run AI review from Preview", "按系统规则检查 · 修正不会自动应用")}</footer>
    </aside>
  );
}
