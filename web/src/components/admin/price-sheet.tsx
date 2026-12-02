"use client";
// =====================================================================
// มุมมอง "ตาราง Excel" — ตั้งราคาในเว็บแบบเดียวกับกรอกใน Excel (คนถนัด Excel ใช้ได้ทันที)
//   • คอลัมน์เหมือนเทมเพลต Excel ทุกตัว: ช่องเหลือง = กรอกได้ (ราคาหลักใหม่ · ราคาพิเศษ/ส่วนลด · เริ่ม · ถึง · สาขา · ประเภท · ชื่อโปร · ปัดเศษ)
//   • คีย์บอร์ดแบบ Excel: ลูกศร/Tab/Enter · พิมพ์ทับได้เลย · F2/ดับเบิลคลิกแก้ · Shift+ลูกศร/ลากเมาส์เลือกช่วง · Delete ล้าง
//     Ctrl/⌘+C คัดลอก · Ctrl/⌘+V วางจาก Excel (หลายแถวหลายคอลัมน์) · Ctrl/⌘+D เติมลง · Ctrl/⌘+Z ย้อน
//   • เห็นราคาสุดท้าย + ผลตรวจทันทีทุกแถว · ร่างเก็บในเครื่องอัตโนมัติ (ปิดหน้าแล้วกลับมาต่อได้)
//   • "ตรวจและบันทึก" = ส่งเข้าขั้นตอนนำเข้าเดียวกับไฟล์ Excel (ตรวจรายแถว + AI ตรวจโดยรู้ราคาที่เคยขายจริง → ยืนยัน → เป็น 1 ชุด ย้อนกลับได้)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Undo2, Eraser, ArrowDownToLine, ClipboardPaste, ShieldCheck, Info, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, ROUNDING, ruleValue } from "@/lib/pricing/rules";
import { parseBranches, parseDateCell, parsePriceValue, parseRounding, shortLabel } from "@/lib/pricing/import-parse";
import { MAP_HEAD, type PData, type PProd } from "@/components/admin/price-import";

type EK = "new_list" | "special" | "start" | "end" | "branches" | "type" | "promo" | "rounding";
const EDIT_KEYS: EK[] = ["new_list", "special", "start", "end", "branches", "type", "promo", "rounding"];
type Col = { key: string; label: string; w: number; edit?: EK; right?: boolean; sticky?: number };
type Edits = Record<string, Partial<Record<EK, string>>>;
type Stat = { ref: number | null; avg: number | null; units: number | null };
const DRAFT = "shd-price-sheet-draft-v1";
const RH = 32; // ความสูงแถว
const n = (x: unknown) => Number(x) || 0;
const baht = (x: number) => formatTHB(x, false);

export function PriceSheet({ data, initialIds, canEdit, onSubmit, doneSignal }: {
  data: PData; initialIds?: string[]; canEdit: boolean;
  /** ส่งเข้าขั้นตอนนำเข้า (ตรวจ + AI + ยืนยัน) */ onSubmit: (x: { grid: unknown[][]; name: string }) => void;
  /** เพิ่มขึ้นเมื่อบันทึกสำเร็จ → ล้างร่าง */ doneSignal: number;
}) {
  const { L } = useI18n();
  const [edits, setEdits] = useState<Edits>(() => { try { return JSON.parse(localStorage.getItem(DRAFT) ?? "{}") as Edits; } catch { return {}; } });
  const undo = useRef<Edits[]>([]);
  const commit = useCallback((fn: (e: Edits) => Edits) => setEdits((cur) => { undo.current = [...undo.current.slice(-49), cur]; return fn(cur); }), []);
  useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify(edits)); } catch { /* ไม่มีที่เก็บ — ข้าม */ } }, [edits]);
  const lastDone = useRef(doneSignal);
  useEffect(() => { if (doneSignal !== lastDone.current) { lastDone.current = doneSignal; undo.current = []; setEdits({}); } }, [doneSignal]);

  // ความรู้เพิ่ม: ราคาอ้างอิง + ราคาขายจริงเฉลี่ย 90 วัน
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  useEffect(() => {
    void (async () => {
      const m = new Map<string, Stat>();
      for (let off = 0; off < 3000; off += 200) {
        const r = await fetch(`/api/admin/catalog?pos=in&cond=&limit=200&offset=${off}`, { cache: "no-store" }); if (!r.ok) break;
        const j = await r.json() as { rows: { pos_id: string | null; ref_price: number | null; avg_price_90d: number | null; units_90d: number | null }[] };
        for (const x of j.rows) if (x.pos_id) m.set(x.pos_id, { ref: x.ref_price, avg: x.avg_price_90d, units: x.units_90d });
        if (j.rows.length < 200) break;
      }
      setStats(m);
    })().catch(() => {});
  }, []);

  // ตัวกรอง
  const [q, setQ] = useState(""), [brand, setBrand] = useState(""), [cat, setCat] = useState(""), [status, setStatus] = useState<"all" | "on" | "off">("all");
  const [priceState, setPriceState] = useState<"all" | "noprice" | "promo">("all"), [onlyChanged, setOnlyChanged] = useState(false);
  const [picked, setPicked] = useState<string[]>(initialIds ?? []);
  useEffect(() => { if (initialIds?.length) setPicked(initialIds); }, [initialIds]);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const bn = useMemo(() => new Map(data.brands.map((b) => [b.id, b.name])), [data.brands]);
  const cn = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);
  const changed = (id: string) => Object.values(edits[id] ?? {}).some((v) => (v ?? "").trim() !== "");

  const cols: Col[] = useMemo(() => [
    { key: "sku", label: "SKU", w: 170, sticky: 0 },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 240, sticky: 170 },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 100 },
    { key: "cat", label: L("หมวด", "Category", "类别"), w: 100 },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 70 },
    ...(data.perms.cost ? [{ key: "cost", label: L("ทุน", "Cost", "成本"), w: 90, right: true }] : []),
    { key: "list", label: L("ราคาหลักปัจจุบัน", "Current list", "当前标价"), w: 110, right: true },
    { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 110, right: true },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 100, right: true },
    { key: "avg", label: L("ขายจริงเฉลี่ย 90 วัน", "Avg sold 90d", "90天实售均价"), w: 120, right: true },
    { key: "new_list", label: L("ราคาหลักใหม่", "New list price", "新标价"), w: 110, edit: "new_list", right: true },
    { key: "special", label: L("ราคาพิเศษ / ส่วนลด", "Special / discount", "特价 / 折扣"), w: 130, edit: "special", right: true },
    { key: "start", label: L("เริ่ม", "Start", "开始"), w: 105, edit: "start" },
    { key: "end", label: L("ถึง", "End", "结束"), w: 105, edit: "end" },
    { key: "branches", label: L("สาขา (ว่าง = ทุกสาขา)", "Branches (blank = all)", "门店（空=全部）"), w: 150, edit: "branches" },
    { key: "type", label: L("ประเภทราคา", "Price type", "价格类型"), w: 120, edit: "type" },
    { key: "promo", label: L("ชื่อโปร", "Promo name", "促销名称"), w: 140, edit: "promo" },
    { key: "rounding", label: L("ปัดเศษ", "Rounding", "取整"), w: 110, edit: "rounding" },
    { key: "final", label: L("ราคาขายสุดท้าย", "Final price", "最终售价"), w: 115, right: true },
    { key: "check", label: L("ตรวจ", "Check", "检查"), w: 230 },
  ], [L, data.perms.cost]);

  // คำนวณ/ตรวจรายแถว (กฎเดียวกับตอนนำเข้า — ตรวจละเอียดอีกรอบตอนกดบันทึก)
  const evalRow = useCallback((p: PProd) => {
    const e = edits[p.id] ?? {}, msgs: string[] = []; let bad = false;
    let newList: number | null = null;
    if ((e.new_list ?? "").trim()) { const v = Number(String(e.new_list).replace(/[,\s฿]|บาท/g, "")); if (!(v > 0)) { bad = true; msgs.push(L("ราคาหลักไม่ถูกต้อง", "Invalid list price", "标价无效")); } else newList = v; }
    const list = newList ?? n(p.price);
    let final: number | null = newList;
    const sp = (e.special ?? "").trim() ? parsePriceValue(e.special) : null;
    if (sp && "error" in sp) { bad = true; msgs.push(sp.error); }
    else if (sp) {
      if (list <= 0) { bad = true; msgs.push(L("ยังไม่มีราคาหลัก — ใส่ราคาหลักใหม่ด้วย", "No list price — add a new list price", "无标价 — 请填新标价")); }
      final = ruleValue(sp.mode, sp.value, list, parseRounding(e.rounding) ?? "baht");
      if (final == null && list > 0) { bad = true; msgs.push(L("ราคาหลังลด ≤ 0", "Price ≤ 0", "价格 ≤ 0")); }
      if (final != null && sp.mode === "price" && sp.value > list && list > 0) msgs.push(L("ราคาพิเศษสูงกว่าราคาหลัก", "Special above list", "特价高于标价"));
      if (final != null && list > 0 && (list - final) / list > 0.5) msgs.push(L("ลดเกิน 50%", ">50% off", "折扣超50%"));
      for (const k of ["start", "end"] as const) { const d = parseDateCell(e[k]); if (d && typeof d === "object") { bad = true; msgs.push(d.error); } }
      const br = parseBranches(e.branches, data.branches); if (!Array.isArray(br)) { bad = true; msgs.push(br.error); }
    }
    if (final != null && data.perms.cost && p.cost != null && final / 1.07 < n(p.cost)) msgs.push(L("ต่ำกว่าทุน", "Below cost", "低于成本"));
    const st = stats.get(p.id);
    if (final != null && st?.avg && final < n(st.avg) * 0.8) msgs.push(L(`ต่ำกว่าที่เคยขายจริง ${Math.round((1 - final / n(st.avg)) * 100)}%`, `${Math.round((1 - final / n(st.avg)) * 100)}% below actual sold`, `低于实售 ${Math.round((1 - final / n(st.avg)) * 100)}%`));
    if (newList != null && newList === n(p.price)) msgs.push(L("ราคาหลักเท่าเดิม", "Same list price", "标价相同"));
    return { final, msgs, bad };
  }, [edits, L, data.branches, data.perms.cost, stats]);

  const cellText = useCallback((p: PProd, key: string): string => {
    const st = stats.get(p.id);
    switch (key) {
      case "sku": return p.sku; case "name": return p.name_th;
      case "brand": return bn.get(p.brand_id ?? "") ?? ""; case "cat": return cn.get(p.category_id ?? "") ?? "";
      case "status": return p.is_active ? L("เปิดขาย", "On", "在售") : L("ปิดขาย", "Off", "未上架");
      case "cost": return p.cost != null ? String(n(p.cost)) : "";
      case "list": return n(p.price) ? String(n(p.price)) : "";
      case "now": return n(p.current_price) ? String(n(p.current_price)) : "";
      case "ref": return st?.ref ? String(n(st.ref)) : "";
      case "avg": return st?.avg ? String(Math.round(n(st.avg))) : "";
      case "final": { const f = evalRow(p).final; return f != null ? String(f) : ""; }
      case "check": { const r = evalRow(p); return r.msgs.join(" · "); }
      default: return edits[p.id]?.[key as EK] ?? "";
    }
  }, [stats, bn, cn, L, evalRow, edits]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = data.products.filter((p) => (!picked.length || picked.includes(p.id)) && (!t || `${p.sku} ${p.name_th}`.toLowerCase().includes(t))
      && (!brand || p.brand_id === brand) && (!cat || p.category_id === cat) && (status === "all" || (status === "on") === p.is_active)
      && (priceState === "all" || (priceState === "noprice" ? n(p.price) <= 0 : n(p.current_price) !== n(p.price))) && (!onlyChanged || changed(p.id)));
    if (sort) {
      const numeric = ["cost", "list", "now", "ref", "avg", "final", "new_list"].includes(sort.key);
      r = [...r].sort((a, b) => { const x = cellText(a, sort.key), y = cellText(b, sort.key); return (numeric ? (Number(x) || 0) - (Number(y) || 0) : x.localeCompare(y)) * sort.dir; });
    }
    return r;
  }, [data.products, picked, q, brand, cat, status, priceState, onlyChanged, sort, cellText]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── การเลือกช่อง / แก้ไข ──
  const [sel, setSel] = useState({ r: 0, c: cols.findIndex((c) => c.edit) }), [anchor, setAnchor] = useState({ r: 0, c: cols.findIndex((c) => c.edit) });
  const [editing, setEditing] = useState<{ r: number; c: number; v: string } | null>(null);
  const dragging = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0), [viewH, setViewH] = useState(600);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setViewH(el.clientHeight)); ro.observe(el); return () => ro.disconnect(); }, []);
  const range = { r1: Math.min(sel.r, anchor.r), r2: Math.max(sel.r, anchor.r), c1: Math.min(sel.c, anchor.c), c2: Math.max(sel.c, anchor.c) };
  const inRange = (r: number, c: number) => r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;
  const clampR = (r: number) => Math.max(0, Math.min(rows.length - 1, r)), clampC = (c: number) => Math.max(0, Math.min(cols.length - 1, c));
  const move = (r: number, c: number, extend = false) => {
    const nr = clampR(r), nc = clampC(c);
    setSel({ r: nr, c: nc }); if (!extend) setAnchor({ r: nr, c: nc });
    const el = box.current; if (el) { const top = nr * RH, hdr = 36; if (top < el.scrollTop) el.scrollTop = top; else if (top + RH + hdr > el.scrollTop + el.clientHeight) el.scrollTop = top + RH + hdr - el.clientHeight; }
    requestAnimationFrame(() => document.querySelector(`[data-cell="${nr}-${nc}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };
  const setCells = (cells: { r: number; c: number; v: string }[]) => {
    const ok = cells.filter((x) => cols[x.c]?.edit && rows[x.r]);
    if (!ok.length || !canEdit) return;
    commit((cur) => { const next = { ...cur }; for (const x of ok) { const id = rows[x.r].id, k = cols[x.c].edit!; next[id] = { ...next[id], [k]: x.v }; if (!Object.values(next[id]).some((v) => (v ?? "").trim())) delete next[id]; } return next; });
  };
  const startEdit = (seed?: string) => { if (!canEdit || !cols[sel.c]?.edit || !rows[sel.r]) return; setEditing({ r: sel.r, c: sel.c, v: seed ?? cellText(rows[sel.r], cols[sel.c].key) }); };
  const finishEdit = (dr: number, dc: number) => { if (!editing) return; setCells([{ r: editing.r, c: editing.c, v: editing.v }]); setEditing(null); move(editing.r + dr, editing.c + dc); box.current?.focus(); };

  const copy = async () => {
    const lines: string[] = [];
    for (let r = range.r1; r <= range.r2; r++) { const cells: string[] = []; for (let c = range.c1; c <= range.c2; c++) cells.push(rows[r] ? cellText(rows[r], cols[c].key) : ""); lines.push(cells.join("\t")); }
    try { await navigator.clipboard.writeText(lines.join("\n")); } catch { /* ไม่มีสิทธิ์คลิปบอร์ด */ }
  };
  const paste = (text: string) => {
    const grid = text.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((l) => l.split("\t"));
    if (!grid.length) return;
    const cells: { r: number; c: number; v: string }[] = [];
    if (grid.length === 1 && grid[0].length === 1 && (range.r2 > range.r1 || range.c2 > range.c1)) {
      for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) cells.push({ r, c, v: grid[0][0].trim() });
    } else grid.forEach((line, i) => line.forEach((v, j) => cells.push({ r: range.r1 + i, c: range.c1 + j, v: v.trim() })));
    setCells(cells);
  };
  const fillDown = () => { const cells: { r: number; c: number; v: string }[] = []; for (let c = range.c1; c <= range.c2; c++) { const v = rows[range.r1] ? cellText(rows[range.r1], cols[c].key) : ""; for (let r = range.r1 + 1; r <= range.r2; r++) cells.push({ r, c, v }); } setCells(cells); };
  const clear = () => { const cells: { r: number; c: number; v: string }[] = []; for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) cells.push({ r, c, v: "" }); setCells(cells); };
  const onKey = (e: React.KeyboardEvent) => {
    if (editing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "c") { e.preventDefault(); void copy(); return; }
    if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); fillDown(); return; }
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); const prev = undo.current.pop(); if (prev) setEdits(prev); return; }
    if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); setSel({ r: rows.length - 1, c: cols.length - 1 }); return; }
    if (mod) return; // ⌘V → onPaste
    const k = e.key;
    if (k === "ArrowDown") { e.preventDefault(); move(sel.r + 1, sel.c, e.shiftKey); }
    else if (k === "ArrowUp") { e.preventDefault(); move(sel.r - 1, sel.c, e.shiftKey); }
    else if (k === "ArrowRight") { e.preventDefault(); move(sel.r, sel.c + 1, e.shiftKey); }
    else if (k === "ArrowLeft") { e.preventDefault(); move(sel.r, sel.c - 1, e.shiftKey); }
    else if (k === "Tab") { e.preventDefault(); move(sel.r, sel.c + (e.shiftKey ? -1 : 1)); }
    else if (k === "Enter" || k === "F2") { e.preventDefault(); if (k === "Enter" && !cols[sel.c]?.edit) move(sel.r + 1, sel.c); else startEdit(); }
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); clear(); }
    else if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
  };

  // เติมทั้งคอลัมน์ (ทุกแถวที่แสดง) + วาง "SKU ↹ ราคา"
  const [bulk, setBulk] = useState<{ k: EK; v: string }>({ k: "special", v: "" });
  const [pasteBox, setPasteBox] = useState<{ open: boolean; text: string; k: EK }>({ open: false, text: "", k: "new_list" });
  const applyColumn = () => { const c = cols.findIndex((x) => x.edit === bulk.k); setCells(rows.map((_, r) => ({ r, c, v: bulk.v }))); };
  const applyPasteBySku = () => {
    const bySku = new Map(data.products.map((p) => [p.sku.trim().toLowerCase(), p.id]));
    let hit = 0; const miss: string[] = [];
    commit((cur) => {
      const next = { ...cur };
      for (const line of pasteBox.text.replace(/\r/g, "").split("\n")) {
        const [sku, val] = line.split(/\t|,(?=[^,]*$)/).map((x) => (x ?? "").trim());
        if (!sku || !val) continue;
        const id = bySku.get(sku.toLowerCase());
        if (!id) { miss.push(sku); continue; }
        next[id] = { ...next[id], [pasteBox.k]: val }; hit++;
      }
      return next;
    });
    setPasteBox({ ...pasteBox, open: false, text: "" });
    setPasteMsg(L(`ใส่แล้ว ${hit} แถว${miss.length ? ` · ไม่พบ SKU ${miss.length}: ${miss.slice(0, 5).join(", ")}` : ""}`, `Filled ${hit} rows${miss.length ? ` · ${miss.length} SKU not found` : ""}`, `已填 ${hit} 行${miss.length ? ` · ${miss.length} 个 SKU 未找到` : ""}`));
  };
  const [pasteMsg, setPasteMsg] = useState("");

  const changedRows = data.products.filter((p) => changed(p.id));
  const badRows = changedRows.filter((p) => evalRow(p).bad);
  const submit = () => {
    const head = ["SKU", MAP_HEAD.name, ...EDIT_KEYS.map((k) => MAP_HEAD[k])];
    const body = changedRows.map((p) => [p.sku, p.name_th, ...EDIT_KEYS.map((k) => edits[p.id]?.[k] ?? "")]);
    onSubmit({ grid: [head, ...body], name: L(`ตั้งราคาในตาราง ${new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`, `Sheet pricing ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`, `表格定价 ${new Date().toLocaleDateString("zh-CN")}`) });
  };

  const start = Math.max(0, Math.floor(scrollTop / RH) - 8), end = Math.min(rows.length, Math.ceil((scrollTop + viewH) / RH) + 8);
  const totalW = cols.reduce((s, c) => s + c.w, 0) + 44;
  const typeOpts = Object.values(PRICE_TYPE()).map((t) => t.label), roundOpts = Object.values(ROUNDING()).map(shortLabel);
  const sel1 = "h-8 rounded-lg border border-line bg-surface px-2 text-[12px]";

  return (
    <div className="space-y-2">
      {/* ตัวกรอง */}
      <div className="card p-2.5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索名称 / SKU")} className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-[12.5px] outline-none focus:border-brand/50" /></div>
        <select value={brand} onChange={(e) => setBrand(e.target.value)} className={sel1}><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={sel1}><option value="">{L("ทุกหมวด", "All categories", "全部类别")}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={sel1}><option value="all">{L("ทุกสถานะ", "Any status", "全部状态")}</option><option value="on">{L("เปิดขาย", "On sale", "在售")}</option><option value="off">{L("ปิดขาย", "Off sale", "未上架")}</option></select>
        <select value={priceState} onChange={(e) => setPriceState(e.target.value as typeof priceState)} className={sel1}><option value="all">{L("ทุกราคา", "Any price", "全部价格")}</option><option value="noprice">{L("ยังไม่มีราคา", "No price", "无价格")}</option><option value="promo">{L("มีโปรอยู่", "On promo", "促销中")}</option></select>
        <label className="text-[12px] inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} className="accent-[rgb(var(--c-brand))]" />{L("เฉพาะแถวที่แก้", "Edited rows only", "仅已编辑")}</label>
        {picked.length ? <span className="text-[11.5px] rounded-lg bg-brand/[0.08] px-2 py-1 inline-flex items-center gap-1">{L(`จากตัวกรองสินค้า ${picked.length} รายการ`, `${picked.length} from product filter`, `来自商品筛选 ${picked.length} 项`)}<button onClick={() => setPicked([])}><X size={12} /></button></span> : null}
        <span className="ml-auto text-[11.5px] text-muted">{formatInt(rows.length)} {L("แถว", "rows", "行")}</span>
      </div>

      {/* เครื่องมือ */}
      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-muted">{L("ใส่ทั้งคอลัมน์ (ทุกแถวที่แสดง):", "Fill column (all shown rows):", "整列填充（所有显示行）：")}</span>
          <select value={bulk.k} onChange={(e) => setBulk({ ...bulk, k: e.target.value as EK })} className={sel1}>{EDIT_KEYS.map((k) => <option key={k} value={k}>{cols.find((c) => c.edit === k)?.label}</option>)}</select>
          <input value={bulk.v} onChange={(e) => setBulk({ ...bulk, v: e.target.value })} list={bulk.k === "type" ? "ps-type" : bulk.k === "rounding" ? "ps-round" : undefined} placeholder={bulk.k === "special" ? "10% / -500 / 4990" : bulk.k === "start" || bulk.k === "end" ? "1/12/2569" : ""} className="h-8 w-36 rounded-lg border border-line bg-surface px-2" />
          <button onClick={applyColumn} disabled={!rows.length} className="h-8 px-3 rounded-lg bg-ink text-surface disabled:opacity-40 inline-flex items-center gap-1"><ArrowDownToLine size={13} />{L("ใส่", "Fill", "填充")}</button>
          <span className="text-line">|</span>
          <button onClick={() => setPasteBox({ ...pasteBox, open: true })} className="h-8 px-3 rounded-lg border border-line inline-flex items-center gap-1"><ClipboardPaste size={13} />{L("วาง “SKU + ราคา” จาก Excel", "Paste “SKU + price” from Excel", "从 Excel 粘贴“SKU + 价格”")}</button>
          <button onClick={() => { const prev = undo.current.pop(); if (prev) setEdits(prev); }} className="h-8 px-3 rounded-lg border border-line inline-flex items-center gap-1"><Undo2 size={13} />{L("ย้อน", "Undo", "撤销")}</button>
          <button onClick={() => { if (confirm(L("ล้างทุกช่องที่กรอกในตาราง?", "Clear everything you've entered?", "清除所有已填内容？"))) commit(() => ({})); }} className="h-8 px-3 rounded-lg border border-line inline-flex items-center gap-1 text-muted"><Eraser size={13} />{L("ล้างทั้งหมด", "Clear all", "全部清除")}</button>
          {pasteMsg ? <span className="text-ok">{pasteMsg}</span> : null}
        </div>
      ) : <p className="text-[12px] text-warn">{L("ดูได้อย่างเดียว — เปิด “โหมดแก้ไข” เพื่อกรอกราคา", "Read-only — turn on “Enable editing” to enter prices", "只读 — 开启“编辑”后可填写")}</p>}
      <datalist id="ps-type">{typeOpts.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="ps-round">{roundOpts.map((t) => <option key={t} value={t} />)}</datalist>
      <datalist id="ps-branch">{data.branches.map((b) => <option key={b.id} value={b.code}>{b.name_th ?? b.name}</option>)}</datalist>

      {/* ตาราง */}
      <div ref={box} tabIndex={0} onKeyDown={onKey} onPaste={(e) => { if (editing) return; e.preventDefault(); paste(e.clipboardData.getData("text/plain")); }}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)} onMouseUp={() => { dragging.current = false; }}
        className="relative overflow-auto rounded-xl border border-line bg-surface h-[62vh] outline-none focus:ring-2 focus:ring-brand/20 select-none">
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ width: totalW, tableLayout: "fixed" }}>
          <colgroup><col style={{ width: 44 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
          <thead className="sticky top-0 z-20"><tr style={{ height: 36 }}>
            <th className="sticky left-0 z-30 bg-surface2 border-b border-r border-line text-[10.5px] text-muted font-medium" />
            {cols.map((c, ci) => (
              <th key={c.key} onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}
                style={c.sticky != null ? { left: 44 + c.sticky } : undefined}
                className={`${c.sticky != null ? "sticky z-30" : ""} border-b border-r border-line px-2 text-[11px] font-semibold cursor-pointer whitespace-nowrap overflow-hidden text-ellipsis ${c.edit ? "bg-[#7950D8] text-white" : "bg-[#132436] text-white"} ${range.c1 <= ci && ci <= range.c2 ? "brightness-125" : ""} ${c.right ? "text-right" : "text-left"}`}>
                {c.label}{sort?.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</th>
            ))}
          </tr></thead>
          <tbody>
            {start > 0 ? <tr style={{ height: start * RH }}><td colSpan={cols.length + 1} /></tr> : null}
            {rows.slice(start, end).map((p, i) => {
              const r = start + i, ev = evalRow(p), isChanged = changed(p.id);
              return (
                <tr key={p.id} style={{ height: RH }}>
                  <td className={`sticky left-0 z-10 border-b border-r border-line text-[10.5px] text-center tnum ${isChanged ? (ev.bad ? "bg-danger/15 text-danger" : "bg-brand/15 text-brand font-semibold") : "bg-surface2 text-muted"}`}>{r + 1}</td>
                  {cols.map((c, ci) => {
                    const on = inRange(r, ci), cur = sel.r === r && sel.c === ci, isEd = editing && editing.r === r && editing.c === ci;
                    const txt = cellText(p, c.key);
                    const numeric = c.right && txt !== "" && !Number.isNaN(Number(txt));
                    return (
                      <td key={c.key} data-cell={`${r}-${ci}`} style={c.sticky != null ? { left: 44 + c.sticky } : undefined}
                        onMouseDown={(e) => { if (isEd) return; box.current?.focus(); if (e.shiftKey) setSel({ r, c: ci }); else { setSel({ r, c: ci }); setAnchor({ r, c: ci }); } dragging.current = true; }}
                        onMouseEnter={() => { if (dragging.current) setSel({ r, c: ci }); }}
                        onDoubleClick={() => { setSel({ r, c: ci }); setAnchor({ r, c: ci }); if (canEdit && c.edit) setEditing({ r, c: ci, v: txt }); }}
                        title={c.key === "check" || c.key === "name" ? txt : undefined}
                        className={`${c.sticky != null ? "sticky z-10" : ""} relative border-b border-r border-line/70 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""}
                          ${c.edit ? (txt ? "bg-[#FFF3C4] dark:bg-amber-500/20 font-semibold" : "bg-[#FFFBEA] dark:bg-amber-500/[0.07]") : c.sticky != null ? "bg-surface" : ""}
                          ${c.key === "final" && txt ? "font-semibold text-danger" : ""} ${c.key === "check" ? (ev.bad ? "text-danger" : "text-warn") + " text-[11px]" : ""} ${c.key === "sku" ? "font-mono text-[11.5px]" : ""}
                          ${on ? "!bg-brand/[0.12]" : ""} ${cur ? "outline outline-2 -outline-offset-2 outline-brand" : ""}`}>
                        {isEd ? (
                          <input autoFocus value={editing.v} onChange={(e) => setEditing({ ...editing, v: e.target.value })}
                            list={c.edit === "type" ? "ps-type" : c.edit === "rounding" ? "ps-round" : c.edit === "branches" ? "ps-branch" : undefined}
                            onBlur={() => { if (editing) { setCells([{ r: editing.r, c: editing.c, v: editing.v }]); setEditing(null); } }}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finishEdit(1, 0); } else if (e.key === "Tab") { e.preventDefault(); finishEdit(0, e.shiftKey ? -1 : 1); } else if (e.key === "Escape") { e.preventDefault(); setEditing(null); box.current?.focus(); } }}
                            className={`absolute inset-0 w-full h-full px-2 bg-surface outline outline-2 outline-brand text-[12.5px] ${c.right ? "text-right" : ""}`} />
                        ) : numeric && c.key !== "special" ? baht(Number(txt)) : c.key === "check" && !txt && isChanged ? <span className="text-ok">✓</span> : <span translate={c.key === "name" || c.key === "sku" ? "no" : undefined}>{txt}</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {end < rows.length ? <tr style={{ height: (rows.length - end) * RH }}><td colSpan={cols.length + 1} /></tr> : null}
          </tbody>
        </table>
        {!rows.length ? <p className="absolute inset-x-0 top-24 text-center text-sm text-muted">{L("ไม่มีสินค้าตามตัวกรอง", "No products match", "无匹配商品")}</p> : null}
      </div>

      {/* แถบล่าง */}
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[11.5px] text-muted flex items-center gap-1.5 mr-auto"><Info size={12} />{L("ใช้เหมือน Excel: พิมพ์ทับ · Enter/Tab · Shift+ลูกศรหรือลากเลือกช่วง · ⌘/Ctrl+C, V (วางจาก Excel ได้หลายแถว), D (เติมลง), Z (ย้อน) · ช่องสีเหลือง = กรอกได้ · ร่างเก็บในเครื่องนี้อัตโนมัติ",
          "Works like Excel: type over · Enter/Tab · Shift+arrows or drag to select · ⌘/Ctrl+C, V (paste from Excel), D (fill down), Z (undo) · yellow = editable · draft auto-saved on this device",
          "操作同 Excel：直接输入 · Enter/Tab · Shift+方向键或拖动选择 · ⌘/Ctrl+C、V（可从 Excel 粘贴）、D（向下填充）、Z（撤销）· 黄色可编辑 · 草稿自动保存")}</p>
        <span className="text-[12.5px]">{L(`แก้ ${changedRows.length} สินค้า`, `${changedRows.length} edited`, `已编辑 ${changedRows.length}`)}{badRows.length ? <span className="text-danger"> · {L(`ผิด ${badRows.length}`, `${badRows.length} errors`, `${badRows.length} 错误`)}</span> : null}</span>
        <button disabled={!canEdit || !changedRows.length} onClick={submit} className="h-10 px-5 rounded-xl bg-ink text-surface text-[13.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"><ShieldCheck size={15} />{L("ตรวจ (กฎ + AI) แล้วบันทึก →", "Check (rules + AI) & save →", "检查（规则 + AI）并保存 →")}</button>
      </div>

      {pasteBox.open ? (
        <div className="fixed inset-0 z-[80] bg-black/40 grid place-items-center p-4" onClick={() => setPasteBox({ ...pasteBox, open: false })}>
          <div className="w-full max-w-lg rounded-2xl bg-surface border border-line shadow-pop p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <p className="font-semibold">{L("วาง SKU + ค่า จาก Excel", "Paste SKU + value from Excel", "从 Excel 粘贴 SKU + 值")}</p>
            <p className="text-[12px] text-muted">{L("คัดลอก 2 คอลัมน์จาก Excel (SKU และค่า) มาวาง — ระบบจับคู่ตาม SKU ไม่ต้องเรียงแถวให้ตรง", "Copy 2 columns (SKU, value) from Excel — matched by SKU, row order doesn't matter", "复制两列（SKU、值）— 按 SKU 匹配，无需对齐行")}</p>
            <select value={pasteBox.k} onChange={(e) => setPasteBox({ ...pasteBox, k: e.target.value as EK })} className={sel1}>{EDIT_KEYS.map((k) => <option key={k} value={k}>{L("ใส่ในคอลัมน์", "Into column", "填入列")}: {cols.find((c) => c.edit === k)?.label}</option>)}</select>
            <textarea value={pasteBox.text} onChange={(e) => setPasteBox({ ...pasteBox, text: e.target.value })} rows={8} placeholder={"SKU-001\t4990\nSKU-002\t10%"} className="w-full rounded-xl border border-line bg-surface p-2 font-mono text-[12px]" />
            <div className="flex justify-end gap-2"><button onClick={() => setPasteBox({ ...pasteBox, open: false })} className="h-9 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={applyPasteBySku} disabled={!pasteBox.text.trim()} className="h-9 px-4 rounded-xl bg-ink text-surface text-[13px] disabled:opacity-40">{L("ใส่ในตาราง", "Fill the sheet", "填入表格")}</button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
