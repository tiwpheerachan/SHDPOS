"use client";
// =====================================================================
// มุมมอง "ตาราง Excel" — ตั้งราคาในเว็บแบบเดียวกับกรอกใน Excel
//   หน้าตา: แถบร่าง (เมนูไฟล์) · แถบสูตร (ชื่อช่อง + ค่า) · หัวคอลัมน์ A B C · เลขแถว · ตรึงคอลัมน์ SKU/ชื่อ · แถบสรุป (จำนวน/ผลรวม/เฉลี่ย/ต่ำสุด/สูงสุด)
//   ช่องเหลือง = กรอกได้: ราคาหลักใหม่ · ราคาพิเศษ/ส่วนลด · เริ่ม/ถึง (ปฏิทิน) · สาขา (เลือกหลายสาขา) · ประเภทราคา/ปัดเศษ (dropdown) · ชื่อโปร
//   คีย์บอร์ด: ลูกศร/Tab/Enter · พิมพ์ทับ · F2/ดับเบิลคลิก · Shift+ลูกศร/ลาก = เลือกช่วง · Delete · ⌘C/⌘V (วางจาก Excel) · ⌘D เติมลง · ⌘Z ย้อน · ⌘S บันทึกร่าง
//   ร่าง: เก็บบนเซิร์ฟเวอร์ หลายร่าง · บันทึกอัตโนมัติ · เวอร์ชัน (ย้อนกลับได้) · ประวัติ · แชร์คน/ลิงก์ (ระบบแชร์กลาง มีประวัติการแชร์) · ดาวน์โหลด .xlsx
//   ปรับความกว้างคอลัมน์ได้ (ลากขอบหัวคอลัมน์ · ดับเบิลคลิกขอบ = คืนค่าเดิม) เก็บไปกับร่าง
//   "ตรวจแล้วบันทึก" = ขั้นตอนนำเข้าเดียวกับไฟล์ Excel (ตรวจกฎ + AI → ยืนยัน → 1 ชุด ย้อนกลับได้)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Undo2, Eraser, ArrowDownToLine, ClipboardPaste, ShieldCheck, X, Save, FilePlus2, FolderOpen, Share2, Download, History, Pencil, Trash2, Loader2, Cloud, CloudOff, ChevronDown, Check, RotateCcw, Filter, Columns3, ListChecks, Copy, Scissors, ClipboardPaste as PasteIcon, FilterX, ArrowDownAZ, ArrowUpZA, EyeOff, Hash, Rows3, PencilLine } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { hiddenCols } from "@/lib/field-access";
import { useI18n } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, ROUNDING, ruleValue } from "@/lib/pricing/rules";
import { parseBranches, parseDateCell, parsePriceValue, parseRounding, shortLabel } from "@/lib/pricing/import-parse";
import { MAP_HEAD, type PData, type PProd } from "@/components/admin/price-import";
import { ShareCenter } from "@/components/admin/share-center";
import { SheetViewTabs } from "@/components/admin/sheet-view-tabs";
import { downloadSheetXlsx, safeFile } from "@/lib/price-sheet-xlsx";
import { posCatalogStats } from "@/lib/client-cache";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, copyText, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { openTemplateSheet } from "@/lib/sheets/template-client";
import { can as canPerm } from "@/lib/permissions";
import { LayoutTemplate } from "lucide-react";

type EK = "new_list" | "special" | "start" | "end" | "branches" | "type" | "promo" | "rounding";
const EDIT_KEYS: EK[] = ["new_list", "special", "start", "end", "branches", "type", "promo", "rounding"];
type Col = { key: string; label: string; w: number; edit?: EK; right?: boolean; sticky?: boolean; kind?: "select" | "date" | "branches" };
type Edits = Record<string, Partial<Record<EK, string>>>;
type Stat = { ref: number | null; avg: number | null };
type DraftMeta = { id: string; name: string; version: number; mine: boolean; owner_name: string; updated_at: string; updated_by_name: string; rows: number; status: string; shared: boolean; shared_with: string[] };
type Ev = { id: number; action: string; detail: Record<string, unknown> | null; actor_id: string | null; at: string };
type Ver = { version: number; rows_changed: number; saved_by: string | null; saved_at: string };
const LOCAL = "shd-price-sheet-draft-v1", WIDTHS = "shd-price-sheet-widths-v1", HIDDEN = "shd-price-sheet-hidden-v1";
const RH = 32, HDR = 40, ROWNUM = 40;
const n = (x: unknown) => Number(x) || 0;
const baht = (x: number) => formatTHB(x, false);
const letter = (i: number) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const store = { get: <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } }, set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ไม่มีที่เก็บ */ } } };
async function api(body: unknown) {
  const r = await fetch("/api/admin/price-sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(r.status === 401 ? tr("เซสชันหมดอายุ — รีเฟรชหน้าแล้วล็อกอินใหม่ (ค่าที่กรอกยังอยู่ในเครื่อง)", "Session expired — refresh and sign in again (your entries are kept on this device)", "会话已过期 — 请刷新后重新登录（已填内容保留在本机）") : j.error ?? `HTTP ${r.status}`), { conflict: !!j.conflict });
  return j;
}

/** คอลัมน์ราคาที่เน้นทั้งคอลัมน์ (พื้นฟ้า · ตัวหนังสือดำ) */
const HL = new Set(["list", "now"]);
type Group = "product" | "price" | "edit" | "result";
const groupOf = (c: Col): Group => (c.edit ? "edit" : ["final", "check"].includes(c.key) ? "result" : ["cost", "list", "now", "ref", "avg"].includes(c.key) ? "price" : "product");
// สีกลุ่มตามธีมแอป: กรมท่า (brand) · ฟ้าอ่อน (aqua) · ม่วง (coral/lavender) · เขียวมินต์ (mint)
const GROUP: Record<Group, { label: () => string; icon: React.ReactNode; band: string; head: string; letter: string; cellBorder: string; body: string; bodyFilled: string }> = {
  product: { label: () => tr("ข้อมูลสินค้า", "Product", "商品信息"), icon: null, band: "bg-brand text-white", head: "bg-brand text-white", letter: "text-white/55", cellBorder: "border-white/10", body: "", bodyFilled: "" },
  price: { label: () => tr("ราคาปัจจุบัน / อ้างอิง", "Current / reference price", "当前 / 参考价"), icon: null, band: "bg-[#7FCFD8] text-brand", head: "bg-aqua text-brand", letter: "text-brand/45", cellBorder: "border-brand/10", body: "bg-aqua/[0.12]", bodyFilled: "bg-aqua/[0.12]" },
  edit: { label: () => tr("ตั้งราคาใหม่ — กรอกได้", "New prices — editable", "新价格 — 可编辑"), icon: <Pencil size={10} />, band: "bg-coral text-white", head: "bg-lavender text-[#4B3FB8]", letter: "text-[#4B3FB8]/50", cellBorder: "border-[#4B3FB8]/10", body: "bg-lavender/30", bodyFilled: "bg-lavender/80 font-semibold text-ink" },
  result: { label: () => tr("ผลลัพธ์", "Result", "结果"), icon: null, band: "bg-[#5FC9A0] text-white", head: "bg-mint text-[#1F5E46]", letter: "text-[#1F5E46]/50", cellBorder: "border-[#1F5E46]/10", body: "bg-mint/[0.18]", bodyFilled: "bg-mint/[0.18]" },
};

export function PriceSheet({ data, initialIds, initialDraft, canEdit, onSubmit, doneSignal }: {
  data: PData; initialIds?: string[]; initialDraft?: string | null; canEdit: boolean;
  /** ส่งเข้าขั้นตอนนำเข้า (ตรวจ + AI + ยืนยัน) */ onSubmit: (x: { grid: unknown[][]; name: string; draftId?: string | null }) => void;
  /** เพิ่มขึ้นเมื่อบันทึกราคาสำเร็จ → ร่างถูกทำเครื่องหมาย "ใช้แล้ว" + ล้างตาราง */ doneSignal: number;
}) {
  const { L, locale } = useI18n();
  const toast = useToast();
  // ── ข้อมูลที่กรอก + ร่าง ──
  const [edits, setEditsRaw] = useState<Edits>(() => store.get<Edits>(LOCAL, {}));
  const undo = useRef<Edits[]>([]);
  const [draft, setDraft] = useState<{ id: string; name: string; version: number; can_edit: boolean; mine: boolean } | null>(null);
  const [dirty, setDirty] = useState(false), [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle"), [savedAt, setSavedAt] = useState<string | null>(null);
  const commit = useCallback((fn: (e: Edits) => Edits) => setEditsRaw((cur) => { undo.current = [...undo.current.slice(-49), cur]; setDirty(true); return fn(cur); }), []);
  useEffect(() => { if (!draft) store.set(LOCAL, edits); }, [edits, draft]);
  const [widths, setWidths] = useState<Record<string, number>>(() => store.get<Record<string, number>>(WIDTHS, {}));
  useEffect(() => { store.set(WIDTHS, widths); }, [widths]);

  // ความรู้เพิ่ม: ราคาอ้างอิง + ราคาขายจริงเฉลี่ย 90 วัน
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  useEffect(() => {
    void (async () => {
      // แคชร่วมกับแท็บอื่น (เดิมดึงทีละ 200 สูงสุด 3,000 → สินค้าเกินนั้นไม่มีราคาอ้างอิง)
      const all = await posCatalogStats();
      setStats(new Map([...all].map(([k, x]) => [k, { ref: x.ref_price, avg: x.avg_price_90d }])));
    })().catch(() => {});
  }, []);

  // ── ตัวกรอง ──
  const [q, setQ] = useState(""), [brand, setBrand] = useState(""), [cat, setCat] = useState(""), [status, setStatus] = useState<"all" | "on" | "off">("all");
  const [priceState, setPriceState] = useState<"all" | "noprice" | "promo">("all"), [onlyChanged, setOnlyChanged] = useState(false);
  const [picked, setPicked] = useState<string[]>(initialIds ?? []);
  useEffect(() => { if (initialIds?.length) { setPicked(initialIds); setScopeOpen(false); } }, [initialIds]);
  // ขั้นแรก: เลือกสินค้าที่จะตั้งราคา (แบรนด์/หมวด/สถานะ/ราคา/ค้นหา/ติ๊กรายตัว) — เปิดเองเมื่อเริ่มตารางใหม่
  const [scopeOpen, setScopeOpen] = useState(() => !initialIds?.length && !initialDraft && !Object.keys(store.get<Edits>(LOCAL, {})).length);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const bn = useMemo(() => new Map(data.brands.map((b) => [b.id, b.name])), [data.brands]);
  const cn = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);
  const changed = (id: string) => Object.values(edits[id] ?? {}).some((v) => (v ?? "").trim() !== "");

  const baseCols: Col[] = useMemo(() => [
    { key: "sku", label: "SKU", w: 170, sticky: true },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 240, sticky: true },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 100 },
    { key: "cat", label: L("หมวด", "Category", "类别"), w: 100 },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 72 },
    ...(data.perms.cost ? [{ key: "cost", label: L("ทุน", "Cost", "成本"), w: 90, right: true }] : []),
    { key: "list", label: L("ราคาหลักปัจจุบัน", "Current list", "当前标价"), w: 110, right: true },
    { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 110, right: true },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 100, right: true },
    { key: "avg", label: L("ขายจริงเฉลี่ย 90 วัน", "Avg sold 90d", "90天实售均价"), w: 120, right: true },
    { key: "new_list", label: L("ราคาหลักใหม่", "New list price", "新标价"), w: 110, edit: "new_list", right: true },
    { key: "special", label: L("ราคาพิเศษ / ส่วนลด", "Special / discount", "特价 / 折扣"), w: 130, edit: "special", right: true },
    { key: "start", label: L("เริ่ม", "Start", "开始"), w: 112, edit: "start", kind: "date" },
    { key: "end", label: L("ถึง", "End", "结束"), w: 112, edit: "end", kind: "date" },
    { key: "branches", label: L("สาขา (ว่าง = ทุกสาขา)", "Branches (blank = all)", "门店（空=全部）"), w: 160, edit: "branches", kind: "branches" },
    { key: "type", label: L("ประเภทราคา", "Price type", "价格类型"), w: 125, edit: "type", kind: "select" },
    { key: "promo", label: L("ชื่อโปร", "Promo name", "促销名称"), w: 140, edit: "promo" },
    { key: "rounding", label: L("ปัดเศษ", "Rounding", "取整"), w: 120, edit: "rounding", kind: "select" },
    { key: "final", label: L("ราคาขายสุดท้าย", "Final price", "最终售价"), w: 115, right: true },
    { key: "check", label: L("ตรวจ", "Check", "检查"), w: 230 },
  ], [L, data.perms.cost]);
  // คอลัมน์ที่ซ่อน (เลือกแสดงได้ที่ปุ่ม "คอลัมน์") — ค่าเริ่มต้นซ่อนที่ไม่ค่อยใช้ ให้ตารางโล่ง
  const [hidden, setHidden] = useState<string[]>(() => store.get<string[]>(HIDDEN, ["cat", "cost", "type", "rounding"]));
  useEffect(() => { store.set(HIDDEN, hidden); }, [hidden]);
  const { employee } = useSession();
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "pricing"), [employee?.field_access]); // สิทธิ์รายคอลัมน์ (คอลัมน์ที่กรอกได้ไม่ถูกซ่อน)
  const cols = useMemo(() => baseCols.filter((c) => (!hidden.includes(c.key) || c.key === "sku") && (c.edit || !noCols.has(c.key))).map((c) => ({ ...c, w: widths[c.key] ?? c.w })), [baseCols, widths, hidden, noCols]);
  const stickyLeft = useMemo(() => { const m: Record<string, number> = {}; let x = ROWNUM; for (const c of cols) if (c.sticky) { m[c.key] = x; x += c.w; } return m; }, [cols]);
  const typeOpts = useMemo(() => Object.values(PRICE_TYPE()).map((t) => t.label), []), roundOpts = useMemo(() => Object.values(ROUNDING()).map(shortLabel), []);

  // ── คำนวณ/ตรวจรายแถว ──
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
      const f = parseDateCell(e.start), t = parseDateCell(e.end);
      if (typeof f === "string" && typeof t === "string" && t < f) { bad = true; msgs.push(L("วันสิ้นสุดก่อนวันเริ่ม", "End before start", "结束早于开始")); }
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
      case "cost": return n(p.cost) > 0 ? String(n(p.cost)) : "";
      case "list": return n(p.price) ? String(n(p.price)) : "";
      case "now": return n(p.current_price) ? String(n(p.current_price)) : "";
      case "ref": return st?.ref ? String(n(st.ref)) : "";
      case "avg": return st?.avg ? String(Math.round(n(st.avg))) : "";
      case "final": { const f = evalRow(p).final; return f != null ? String(f) : ""; }
      case "check": return evalRow(p).msgs.join(" · ");
      default: return edits[p.id]?.[key as EK] ?? "";
    }
  }, [stats, bn, cn, L, evalRow, edits]);

  // ตัวกรองรายคอลัมน์ (มาตรฐานเดียวกับแท็บสินค้า — components/admin/xgrid)
  const [colFilters, setColFilters] = useState<ColFilters>({});
  const NUMK = ["cost", "list", "now", "ref", "avg", "final", "new_list"];
  const colType = useCallback((k: string): ColType => (NUMK.includes(k) ? "number" : "text"), []); // eslint-disable-line react-hooks/exhaustive-deps
  const setColFilter = (k: string, f: ColFilter | null) => { setColFilters((x) => { const n2 = { ...x }; if (f) n2[k] = f; else delete n2[k]; return n2; }); };
  // แถวตามตัวกรองหลัก (ยังไม่ใช้ตัวกรองรายคอลัมน์) — ใช้หาค่าในเมนูกรองแบบ Excel
  const baseRows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.products.filter((p) => (!picked.length || picked.includes(p.id) || changed(p.id)) && (!t || `${p.sku} ${p.name_th}`.toLowerCase().includes(t))
      && (!brand || p.brand_id === brand) && (!cat || p.category_id === cat) && (status === "all" || (status === "on") === p.is_active)
      && (priceState === "all" || (priceState === "noprice" ? n(p.price) <= 0 : n(p.current_price) !== n(p.price))) && (!onlyChanged || changed(p.id)));
  }, [data.products, picked, q, brand, cat, status, priceState, onlyChanged, edits]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    let r = applyColFilters(baseRows, colFilters, cellText, colType);
    if (sort) {
      const numeric = ["cost", "list", "now", "ref", "avg", "final", "new_list"].includes(sort.key);
      r = [...r].sort((a, b) => { const x = cellText(a, sort.key), y = cellText(b, sort.key); return (numeric ? (Number(x) || 0) - (Number(y) || 0) : x.localeCompare(y)) * sort.dir; });
    }
    return r;
  }, [baseRows, sort, cellText, colFilters, colType]);

  // ── ร่างบนเซิร์ฟเวอร์ ──
  const [drafts, setDrafts] = useState<DraftMeta[] | null>(null), [menu, setMenu] = useState<null | "open" | "filter" | "fill" | "cols">(null), [panel, setPanel] = useState<null | "history" | "share">(null);
  const [hist, setHist] = useState<{ versions: Ver[]; events: Ev[]; names: Record<string, string> } | null>(null);
  const loadList = useCallback(async () => { try { const r = await fetch("/api/admin/price-sheets", { cache: "no-store" }); const j = await r.json(); if (r.ok) setDrafts(j.drafts); } catch { /* ออฟไลน์ */ } }, []);
  useEffect(() => { void loadList(); }, [loadList]);
  const filtersNow = () => ({ q, brand, cat, status, priceState, onlyChanged, sort, colFilters });
  const openDraft = useCallback(async (id: string) => {
    try {
      const r = await fetch(`/api/admin/price-sheets?id=${id}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error);
      const d = j.draft;
      undo.current = []; setEditsRaw(d.edits ?? {}); setDirty(false); setSaving("saved"); setSavedAt(d.updated_at);
      setDraft({ id: d.id, name: d.name, version: d.version, can_edit: j.can_edit, mine: j.mine });
      if (d.col_widths && Object.keys(d.col_widths).length) setWidths(d.col_widths);
      const f = d.filters ?? {}; setQ(f.q ?? ""); setBrand(f.brand ?? ""); setCat(f.cat ?? ""); setStatus(f.status ?? "all"); setPriceState(f.priceState ?? "all"); setOnlyChanged(!!f.onlyChanged); setSort(f.sort ?? null); setColFilters(f.colFilters ?? {});
      setPicked(d.product_ids ?? []); setScopeOpen(false); setHist({ versions: j.versions, events: j.events, names: j.names }); setMenu(null);
      const u = new URL(window.location.href); u.searchParams.set("draft", d.id); window.history.replaceState(null, "", u);
    } catch (e) { toast.push({ tone: "danger", title: L("เปิดร่างไม่สำเร็จ", "Couldn't open draft", "打开草稿失败"), body: e instanceof Error ? e.message : String(e) }); }
  }, [L, toast]);
  useEffect(() => { if (initialDraft) void openDraft(initialDraft); }, [initialDraft]); // eslint-disable-line react-hooks/exhaustive-deps
  const refreshHist = useCallback(async () => { if (!draft) return; const r = await fetch(`/api/admin/price-sheets?id=${draft.id}`, { cache: "no-store" }); const j = await r.json(); if (r.ok) setHist({ versions: j.versions, events: j.events, names: j.names }); }, [draft]);
  const saveDraft = useCallback(async (auto = false) => {
    if (!draft) return;
    if (!draft.can_edit) { if (!auto) toast.push({ tone: "danger", title: L("ร่างนี้ดูได้อย่างเดียว — “บันทึกเป็นร่างใหม่” เพื่อแก้ต่อ", "View-only draft — “Save as new” to continue", "只读草稿 — 请另存为") }); return; }
    setSaving("saving");
    try {
      const j = await api({ action: "save", id: draft.id, version: draft.version, edits, filters: filtersNow(), col_widths: widths, product_ids: picked, auto });
      setDraft({ ...draft, version: j.version }); setDirty(false); setSaving("saved"); setSavedAt(j.updated_at);
      if (!auto) { toast.push({ tone: "ok", title: L(`บันทึกร่าง “${draft.name}” แล้ว (เวอร์ชัน ${j.version})`, `Draft “${draft.name}” saved (v${j.version})`, `已保存草稿（v${j.version}）`) }); void loadList(); void refreshHist(); }
    } catch (e) {
      setSaving("error");
      toast.push({ tone: "danger", title: (e as { conflict?: boolean }).conflict ? L("มีคนแก้ร่างนี้ไปก่อน", "Someone else saved this draft first", "他人已先保存") : L("บันทึกร่างไม่สำเร็จ", "Couldn't save draft", "保存草稿失败"), body: e instanceof Error ? e.message : String(e) });
    }
  }, [draft, edits, widths, picked, L, toast, loadList, refreshHist]); // eslint-disable-line react-hooks/exhaustive-deps
  // บันทึกอัตโนมัติ 3 วินาทีหลังหยุดพิมพ์ (ร่างที่เปิดอยู่)
  useEffect(() => { if (!draft || !dirty || !draft.can_edit) return; const t = setTimeout(() => void saveDraft(true), 3000); return () => clearTimeout(t); }, [edits, dirty, draft, saveDraft]);
  const saveAs = async () => {
    const name = prompt(L("ตั้งชื่อร่าง เช่น “โปร Payday ธ.ค. — Dreame”", "Draft name, e.g. “December Payday — Dreame”", "草稿名称"), draft ? `${draft.name} (${L("สำเนา", "copy", "副本")})` : "");
    if (!name?.trim()) return;
    try {
      const j = await api({ action: "create", name, edits, filters: filtersNow(), col_widths: widths, product_ids: picked });
      if (!draft) store.set(LOCAL, {});
      toast.push({ tone: "ok", title: L(`สร้างร่าง “${name}” แล้ว — บันทึกอัตโนมัติระหว่างแก้`, `Draft “${name}” created — autosaves as you edit`, `已创建草稿 — 自动保存`) });
      await loadList(); await openDraft(j.id);
    } catch (e) { toast.push({ tone: "danger", title: L("สร้างร่างไม่สำเร็จ", "Couldn't create draft", "创建草稿失败"), body: e instanceof Error ? e.message : String(e) }); }
  };
  const newBlank = () => { if (dirty && draft && !confirm(L("ร่างนี้ยังไม่ได้บันทึกบางส่วน — เปิดตารางใหม่?", "Unsaved changes — start a new sheet?", "有未保存内容 — 新建？"))) return; setDraft(null); undo.current = []; setEditsRaw({}); setDirty(false); setSaving("idle"); setHist(null); setPicked([]); setScopeOpen(true); const u = new URL(window.location.href); u.searchParams.delete("draft"); window.history.replaceState(null, "", u); };
  const rename = async () => { if (!draft) return; const name = prompt(L("ชื่อร่างใหม่", "New name", "新名称"), draft.name); if (!name?.trim() || name === draft.name) return; try { await api({ action: "rename", id: draft.id, name }); setDraft({ ...draft, name }); void loadList(); void refreshHist(); } catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); } };
  const remove = async () => { if (!draft || !confirm(L(`ลบร่าง “${draft.name}”? ลิงก์แชร์ของร่างนี้จะถูกปิดด้วย`, `Delete “${draft.name}”? Its share links will be disabled.`, `删除草稿？分享链接将被关闭`))) return; try { await api({ action: "delete", id: draft.id }); newBlank(); void loadList(); toast.push({ tone: "ok", title: L("ลบร่างแล้ว", "Draft deleted", "已删除") }); } catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); } };
  const restore = async (v: number) => { if (!draft || !confirm(L(`ย้อนตารางกลับไปเวอร์ชัน ${v}? (เวอร์ชันปัจจุบันยังเก็บไว้ ย้อนกลับมาได้)`, `Restore version ${v}? (current version is kept)`, `恢复到版本 ${v}？`))) return; try { const j = await api({ action: "restore", id: draft.id, version_no: v }); undo.current = []; setEditsRaw(j.edits ?? {}); setDraft({ ...draft, version: j.version }); setDirty(false); void refreshHist(); toast.push({ tone: "ok", title: L(`ย้อนกลับเป็นเวอร์ชัน ${v} แล้ว`, `Restored version ${v}`, `已恢复版本 ${v}`) }); } catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); } };
  const lastDone = useRef(doneSignal);
  useEffect(() => {
    if (doneSignal === lastDone.current) return; lastDone.current = doneSignal;
    if (draft) void api({ action: "submitted", id: draft.id, rows: Object.keys(edits).length }).then(() => { void loadList(); void refreshHist(); }).catch(() => {});
    else { undo.current = []; setEditsRaw({}); setDirty(false); }
  }, [doneSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── การเลือกช่อง / แก้ไข ──
  const firstEdit = Math.max(0, cols.findIndex((c) => c.edit));
  const [sel, setSel] = useState({ r: 0, c: firstEdit }), [anchor, setAnchor] = useState({ r: 0, c: firstEdit });
  const [editing, setEditing] = useState<{ r: number; c: number; v: string } | null>(null);
  const dragging = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0), [viewH, setViewH] = useState(600);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setViewH(el.clientHeight)); ro.observe(el); return () => ro.disconnect(); }, []);
  const range = { r1: Math.min(sel.r, anchor.r), r2: Math.max(sel.r, anchor.r), c1: Math.min(sel.c, anchor.c), c2: Math.max(sel.c, anchor.c) };
  const inRange = (r: number, c: number) => r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;
  const clampR = (r: number) => Math.max(0, Math.min(rows.length - 1, r)), clampC = (c: number) => Math.max(0, Math.min(cols.length - 1, c));
  const editable = canEdit && (!draft || draft.can_edit);
  const move = (r: number, c: number, extend = false) => {
    const nr = clampR(r), nc = clampC(c);
    setSel({ r: nr, c: nc }); if (!extend) setAnchor({ r: nr, c: nc });
    const el = box.current; if (el) { const top = nr * RH; if (top < el.scrollTop) el.scrollTop = top; else if (top + RH + HDR > el.scrollTop + el.clientHeight) el.scrollTop = top + RH + HDR - el.clientHeight; }
    requestAnimationFrame(() => document.querySelector(`[data-cell="${nr}-${nc}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  };
  const setCells = (cells: { r: number; c: number; v: string }[]) => {
    const ok = cells.filter((x) => cols[x.c]?.edit && rows[x.r]);
    if (!ok.length || !editable) return;
    commit((cur) => { const next = { ...cur }; for (const x of ok) { const id = rows[x.r].id, k = cols[x.c].edit!; next[id] = { ...next[id], [k]: x.v }; if (!Object.values(next[id]).some((v) => (v ?? "").trim())) delete next[id]; } return next; });
  };
  const startEdit = (seed?: string) => {
    const c = cols[sel.c];
    if (!editable || !c?.edit || !rows[sel.r]) return;
    const cur = cellText(rows[sel.r], c.key);
    setEditing({ r: sel.r, c: sel.c, v: c.kind ? cur : seed ?? cur });
  };
  const finishEdit = (dr: number, dc: number, v?: string) => { if (!editing) return; setCells([{ r: editing.r, c: editing.c, v: v ?? editing.v }]); setEditing(null); move(editing.r + dr, editing.c + dc); box.current?.focus(); };
  const cancelEdit = () => { setEditing(null); box.current?.focus(); };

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
  const doUndo = () => { const prev = undo.current.pop(); if (prev) { setEditsRaw(prev); setDirty(true); } };
  const onKey = (e: React.KeyboardEvent) => {
    if (editing) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (mod && k.toLowerCase() === "s") { e.preventDefault(); if (draft) void saveDraft(); else void saveAs(); return; }
    if (mod && k.toLowerCase() === "c") { e.preventDefault(); void copy(); return; }
    if (mod && k.toLowerCase() === "x") { e.preventDefault(); void copy().then(() => clear()); return; }
    if (mod && k.toLowerCase() === "d") { e.preventDefault(); fillDown(); return; }
    if (mod && k.toLowerCase() === "z") { e.preventDefault(); doUndo(); return; }
    if (mod && k.toLowerCase() === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); setSel({ r: rows.length - 1, c: cols.length - 1 }); return; }
    if (mod) return; // ⌘V → onPaste
    if (k === "ArrowDown") { e.preventDefault(); move(sel.r + 1, sel.c, e.shiftKey); }
    else if (k === "ArrowUp") { e.preventDefault(); move(sel.r - 1, sel.c, e.shiftKey); }
    else if (k === "ArrowRight") { e.preventDefault(); move(sel.r, sel.c + 1, e.shiftKey); }
    else if (k === "ArrowLeft") { e.preventDefault(); move(sel.r, sel.c - 1, e.shiftKey); }
    else if (k === "Tab") { e.preventDefault(); move(sel.r, sel.c + (e.shiftKey ? -1 : 1)); }
    else if (k === "Enter" || k === "F2" || (k === " " && cols[sel.c]?.kind)) { e.preventDefault(); if (k === "Enter" && !cols[sel.c]?.edit) move(sel.r + 1, sel.c); else startEdit(); }
    else if (k === "Delete" || k === "Backspace") { e.preventDefault(); clear(); }
    else if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
  };

  // ── เมนูหัวคอลัมน์ + คลิกขวา (มาตรฐานเดียวกับแท็บสินค้า) ──
  const [hmenu, setHmenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [cmenu, setCmenu] = useState<{ x: number; y: number; r: number; c: number } | null>(null);
  const openHead = (e: React.MouseEvent, key: string) => { e.preventDefault(); e.stopPropagation(); const rc = (e.currentTarget as HTMLElement).closest("th")!.getBoundingClientRect(); setHmenu({ x: rc.left, y: rc.bottom + 2, key }); };
  const valuesFor = (k: string) => { const { [k]: _o, ...rest } = colFilters; void _o; return applyColFilters(baseRows, rest, cellText, colType).map((p) => cellText(p, k)); };
  const [flashMsg, setFlashMsg] = useState("");
  const flash = (m: string) => { setFlashMsg(m); setTimeout(() => setFlashMsg(""), 1600); };
  const ctxItems = (r: number, c: number): CtxItem[] => {
    const p = rows[r], col = cols[c]; if (!p || !col) return [];
    const v = cellText(p, col.key), multi = range.r2 > range.r1 || range.c2 > range.c1, canEditCol = editable && !!col.edit;
    const show = v === "" ? L("(ว่าง)", "(blank)", "（空白）") : v.length > 24 ? `${v.slice(0, 24)}…` : v, key = v.trim() === "" ? "(ว่าง)" : v.trim();
    const rangeHasEdit = cols.slice(range.c1, range.c2 + 1).some((x) => x.edit) && editable;
    return [
      { header: `${p.sku} · ${col.label}` },
      { label: multi ? L(`คัดลอก (${(range.r2 - range.r1 + 1) * (range.c2 - range.c1 + 1)} ช่อง)`, "Copy selection", "复制选区") : L("คัดลอก", "Copy", "复制"), icon: <Copy size={13} />, hint: "⌘C", onClick: () => { void copy().then(() => flash(L("คัดลอกแล้ว", "Copied", "已复制"))); } },
      { label: L("ตัด", "Cut", "剪切"), icon: <Scissors size={13} />, hint: "⌘X", disabled: !rangeHasEdit, onClick: () => { void copy().then(() => clear()); } },
      { label: L("วาง", "Paste", "粘贴"), icon: <PasteIcon size={13} />, hint: "⌘V", disabled: !rangeHasEdit, onClick: () => { void navigator.clipboard.readText().then((t) => paste(t)).catch(() => flash(L("เบราว์เซอร์ไม่อนุญาต — ใช้ ⌘V แทน", "Browser blocked — use ⌘V", "浏览器禁止 — 请用 ⌘V"))); } },
      { label: L("ล้างค่า", "Clear contents", "清除内容"), icon: <Eraser size={13} />, hint: "Del", disabled: !rangeHasEdit, onClick: clear },
      ...(canEditCol ? [{ label: col.kind ? L("เลือกค่า…", "Choose…", "选择…") : L("แก้ไขช่อง", "Edit cell", "编辑单元格"), icon: <PencilLine size={13} />, hint: "F2", onClick: () => startEdit() },
        { label: L("เติมลง (ค่าบนสุดของช่วง)", "Fill down", "向下填充"), icon: <ArrowDownToLine size={13} />, hint: "⌘D", disabled: !multi, onClick: fillDown },
        { label: L(`ใส่ “${show}” ทั้งคอลัมน์ (${formatInt(rows.length)} แถวที่แสดง)`, `Fill “${show}” down the column`, `整列填入“${show}”`), icon: <ArrowDownToLine size={13} />, disabled: v === "", onClick: () => setCells(rows.map((_, rr) => ({ r: rr, c, v }))) },
        { label: L("ล้างทุกช่องที่กรอกในแถวนี้", "Clear all entries in this row", "清除本行所有填写"), icon: <Eraser size={13} />, danger: true, disabled: !changed(p.id), onClick: () => commit((cur) => { const x = { ...cur }; delete x[p.id]; return x; }) }] : []),
      "sep",
      { label: L("คัดลอก SKU", "Copy SKU", "复制 SKU"), icon: <Hash size={13} />, onClick: () => { void copyText(p.sku).then(() => flash(L("คัดลอก SKU แล้ว", "SKU copied", "已复制 SKU"))); } },
      { label: L("คัดลอกทั้งแถว (พร้อมหัวคอลัมน์)", "Copy whole row (with headers)", "复制整行"), icon: <Rows3 size={13} />, onClick: () => { void copyText(`${cols.map((x) => x.label).join("\t")}\n${cols.map((x) => cellText(p, x.key)).join("\t")}`).then(() => flash(L("คัดลอกแถวแล้ว", "Row copied", "已复制行"))); } },
      { label: L(`คัดลอกทั้งคอลัมน์ “${col.label}”`, `Copy column “${col.label}”`, "复制整列"), icon: <Columns3 size={13} />, onClick: () => { void copyText([col.label, ...rows.map((x) => cellText(x, col.key))].join("\n")).then(() => flash(L("คัดลอกคอลัมน์แล้ว", "Column copied", "已复制列"))); } },
      "sep",
      { label: L(`กรองเฉพาะ “${show}”`, `Filter to “${show}”`, `仅筛选“${show}”`), icon: <Filter size={13} />, onClick: () => setColFilter(col.key, { ...(colFilters[col.key] ?? {}), values: [key] }) },
      { label: L(`ไม่เอา “${show}”`, `Exclude “${show}”`, `排除“${show}”`), icon: <FilterX size={13} />, onClick: () => { const d = [...new Set(valuesFor(col.key).map((x) => (x.trim() === "" ? "(ว่าง)" : x.trim())))]; setColFilter(col.key, { ...(colFilters[col.key] ?? {}), values: (colFilters[col.key]?.values ?? d).filter((x) => x !== key) }); } },
      ...(isActive(colFilters[col.key]) ? [{ label: L(`ล้างตัวกรอง “${col.label}”`, `Clear filter on “${col.label}”`, "清除筛选"), icon: <X size={13} />, onClick: () => setColFilter(col.key, null) }] : []),
      { label: colType(col.key) === "number" ? L("เรียงน้อย → มาก", "Sort ascending", "升序") : L("เรียง ก → ฮ / A → Z", "Sort A → Z", "升序"), icon: <ArrowDownAZ size={13} />, onClick: () => setSort({ key: col.key, dir: 1 }) },
      { label: colType(col.key) === "number" ? L("เรียงมาก → น้อย", "Sort descending", "降序") : L("เรียง ฮ → ก / Z → A", "Sort Z → A", "降序"), icon: <ArrowUpZA size={13} />, onClick: () => setSort({ key: col.key, dir: -1 }) },
      ...(col.key !== "sku" ? ["sep" as const, { label: L(`ซ่อนคอลัมน์ “${col.label}”`, `Hide column “${col.label}”`, "隐藏列"), icon: <EyeOff size={13} />, onClick: () => setHidden((h) => [...h, col.key]) }] : []),
    ];
  };

  // ── ปรับความกว้างคอลัมน์ ──
  const resizing = useRef<{ key: string; x: number; w: number } | null>(null);
  useEffect(() => {
    const mv = (e: MouseEvent) => { const r = resizing.current; if (!r) return; setWidths((w) => ({ ...w, [r.key]: Math.max(50, Math.min(600, r.w + e.clientX - r.x)) })); };
    const up = () => { if (resizing.current) { resizing.current = null; document.body.style.cursor = ""; if (draft) setDirty(true); } };
    window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
  }, [draft]);

  // ── เติมทั้งคอลัมน์ + วาง SKU ↹ ค่า ──
  const [bulk, setBulk] = useState<{ k: EK; v: string }>({ k: "special", v: "" });
  const [pasteBox, setPasteBox] = useState<{ open: boolean; text: string; k: EK }>({ open: false, text: "", k: "new_list" }), [pasteMsg, setPasteMsg] = useState("");
  const applyColumn = () => { const c = cols.findIndex((x) => x.edit === bulk.k); setCells(rows.map((_, r) => ({ r, c, v: bulk.v }))); };
  const applyPasteBySku = () => {
    const bySku = new Map(data.products.map((p) => [p.sku.trim().toLowerCase(), p.id]));
    let hit = 0; const miss: string[] = [];
    const lines = pasteBox.text.replace(/\r/g, "").split("\n");
    commit((cur) => {
      const next = { ...cur };
      for (const line of lines) {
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

  // ── ส่งตรวจ/บันทึกราคา + ดาวน์โหลด ──
  const changedRows = data.products.filter((p) => changed(p.id));
  const badRows = changedRows.filter((p) => evalRow(p).bad);
  const submit = () => {
    const head = ["SKU", MAP_HEAD.name, ...EDIT_KEYS.map((k) => MAP_HEAD[k])];
    const body = changedRows.map((p) => [p.sku, p.name_th, ...EDIT_KEYS.map((k) => edits[p.id]?.[k] ?? "")]);
    onSubmit({ grid: [head, ...body], name: draft?.name ?? L(`ตั้งราคาในตาราง ${new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`, `Sheet pricing ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`, `表格定价 ${new Date().toLocaleDateString("zh-CN")}`), draftId: draft?.id ?? null });
  };
  const xlsData = (scope: "shown" | "edited") => {
    const list = scope === "edited" ? rows.filter((p) => changed(p.id)) : rows;
    const xc = cols.filter((c) => c.key !== "check").map((c) => ({ label: c.edit ? MAP_HEAD[c.edit] : c.label, w: c.w, edit: !!c.edit, num: !!c.right && c.key !== "special" }));
    const name = draft?.name ?? L("ตารางตั้งราคา", "Pricing sheet", "定价表");
    return { list, xc, name, cells: list.map((p) => cols.filter((c) => c.key !== "check").map((c) => cellText(p, c.key))) };
  };
  // ชุดเดียวกับไฟล์ .xlsx (แถวที่แสดง · คอลัมน์ที่แสดง) — สำหรับเปิดใน Excel ของแอป
  const sheetData = () => { const x = xlsData("shown"); return { title: x.name, columns: x.xc.map((c, i) => ({ key: `c${i}`, label: c.label })), rows: x.cells.map((r) => Object.fromEntries(r.map((v, i) => [`c${i}`, v]))) }; };
  // เปิดเป็น "ชีตแม่แบบตั้งราคา" — หัวตาราง/คอลัมน์ล็อก ตรวจค่า แก้พร้อมกันหลายคน แล้ว "นำไปใช้กับระบบ" ผ่านเส้นทางนำเข้าราคาเดิม
  const [tplOpening, setTplOpening] = useState(false);
  const openPriceTemplate = async () => {
    if (tplOpening || !rows.length) return;
    setTplOpening(true);
    try {
      const keys = ["sku", "name", "new_list", "special", "start", "end", "branches", "type", "promo", "rounding"];
      await openTemplateSheet("price", rows.map((p) => Object.fromEntries(keys.map((k) => [k, cellText(p, k)]))), { title: `${draft?.name ?? L("ตารางตั้งราคา", "Pricing sheet", "定价表")} · ${L("แม่แบบ", "template", "模板")}`, source: "/admin/products?tab=prices", lang: locale as "th" });
    } catch (e) { toast.push({ tone: "danger", title: L("เปิดชีตแม่แบบไม่สำเร็จ", "Couldn't open the template sheet", "无法打开模板表"), body: e instanceof Error ? e.message : String(e) }); setTplOpening(false); }
  };
  const download = async (scope: "shown" | "edited") => {
    const { list, xc, name, cells } = xlsData(scope);
    await downloadSheetXlsx(`${safeFile(name)}_${new Date().toISOString().slice(0, 10)}.xlsx`, name, `${name} · ${formatInt(list.length)} ${L("สินค้า", "products", "商品")} · ${new Date().toLocaleString("th-TH")}`, xc,
      cells);
    if (draft) void api({ action: "downloaded", id: draft.id, rows: list.length }).then(() => refreshHist()).catch(() => {});
  };

  // ── แถบสรุปของช่วงที่เลือก ──
  const selStats = useMemo(() => {
    let cnt = 0, nums = 0, sum = 0, min = Infinity, max = -Infinity;
    if ((range.r2 - range.r1 + 1) * (range.c2 - range.c1 + 1) > 20000) return null;
    for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) {
      const p = rows[r]; if (!p) continue; const v = cellText(p, cols[c].key); if (v === "") continue; cnt++;
      const x = Number(v); if (!Number.isNaN(x) && cols[c].key !== "sku") { nums++; sum += x; min = Math.min(min, x); max = Math.max(max, x); }
    }
    return { cnt, nums, sum, avg: nums ? sum / nums : 0, min, max };
  }, [range.r1, range.r2, range.c1, range.c2, rows, cols, cellText]);

  const start = Math.max(0, Math.floor(scrollTop / RH) - 8), end = Math.min(rows.length, Math.ceil((scrollTop + viewH) / RH) + 8);
  const totalW = cols.reduce((s, c) => s + c.w, 0) + ROWNUM;
  const sel1 = "h-8 rounded-lg border border-line bg-surface px-2 text-[12px]";
  const active = rows[sel.r] ? { addr: `${letter(sel.c)}${sel.r + 1}`, col: cols[sel.c], text: cellText(rows[sel.r], cols[sel.c].key) } : null;
  const dt = (s?: string | null) => (s ? new Date(s).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const EV: Record<string, string> = { created: L("สร้างร่าง", "Created", "创建"), saved: L("บันทึกร่าง", "Saved", "保存"), renamed: L("เปลี่ยนชื่อ", "Renamed", "重命名"), restored: L("ย้อนเวอร์ชัน", "Restored version", "恢复版本"), submitted: L("ส่งตั้งราคาจริงแล้ว", "Prices applied", "已应用价格"), downloaded: L("ดาวน์โหลด .xlsx", "Downloaded .xlsx", "下载"), deleted: L("ลบร่าง", "Deleted", "删除") };

  // ตัวแก้ช่องแบบ dropdown / ปฏิทิน / สาขา
  const editorFor = (c: Col, p: PProd) => {
    if (!editing) return null;
    if (c.kind === "select") {
      const opts = c.edit === "type" ? typeOpts : roundOpts;
      return <select autoFocus defaultValue={opts.includes(editing.v) ? editing.v : ""} onChange={(e) => finishEdit(1, 0, e.target.value)} onBlur={cancelEdit}
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); cancelEdit(); } else if (e.key === "Enter") { e.preventDefault(); finishEdit(1, 0, (e.target as HTMLSelectElement).value); } }}
        className="absolute inset-0 w-full h-full px-1 bg-surface outline outline-2 outline-brand text-[12.5px]"><option value="">{L("— ไม่ระบุ —", "— none —", "— 无 —")}</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
    }
    if (c.kind === "date") {
      const d = parseDateCell(editing.v), iso = typeof d === "string" ? d : "";
      return <input type="date" autoFocus defaultValue={iso} onBlur={(e) => finishEdit(0, 0, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finishEdit(1, 0, (e.target as HTMLInputElement).value); } else if (e.key === "Escape") { e.preventDefault(); cancelEdit(); } }}
        className="absolute inset-0 w-full h-full px-1 bg-surface outline outline-2 outline-brand text-[12.5px]" />;
    }
    if (c.kind === "branches") return <BranchPicker value={editing.v} branches={data.branches} brandId={p.brand_id} L={L} onDone={(v) => finishEdit(1, 0, v)} onCancel={cancelEdit} />;
    return <input autoFocus value={editing.v} onChange={(e) => setEditing({ ...editing, v: e.target.value })}
      onBlur={() => { if (editing) { setCells([{ r: editing.r, c: editing.c, v: editing.v }]); setEditing(null); } }}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finishEdit(1, 0); } else if (e.key === "Tab") { e.preventDefault(); finishEdit(0, e.shiftKey ? -1 : 1); } else if (e.key === "Escape") { e.preventDefault(); cancelEdit(); } }}
      className={`absolute inset-0 w-full h-full px-2 bg-surface outline outline-2 outline-brand text-[12.5px] ${c.right ? "text-right" : ""}`} />;
  };

  return (
    <div className="space-y-1.5">
      {/* แถบเครื่องมือแถวเดียว (ประหยัดพื้นที่): ไฟล์/ร่าง · ค้นหา · ตัวกรอง · เครื่องมือ · ดาวน์โหลด/แชร์/ประวัติ */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface px-1.5 py-1">
        <div className="relative">
          <button data-guide="prod-sheet-drafts" onClick={() => { setMenu(menu === "open" ? null : "open"); void loadList(); }} title={L("เปิด/สร้างร่าง", "Open / new draft", "打开/新建草稿")} className="h-8 pl-2 pr-1.5 rounded-md hover:bg-surface2 inline-flex items-center gap-1.5 text-[12.5px] max-w-[240px]">
            <FolderOpen size={15} className="text-brand shrink-0" /><span className="font-semibold truncate" translate="no">{draft?.name ?? L("ตารางใหม่", "New sheet", "新表格")}</span><ChevronDown size={13} className="text-muted shrink-0" />
          </button>
          {menu === "open" ? (
            <div className="absolute z-50 mt-1 w-[360px] rounded-xl border border-line bg-surface shadow-pop p-1.5 max-h-[60vh] overflow-auto">
              <div className="flex gap-1 pb-1 mb-1 border-b border-line">
                <button onClick={() => { setMenu(null); newBlank(); }} className="flex-1 px-2 py-1.5 rounded-lg hover:bg-surface2 text-[12px] inline-flex items-center gap-1.5"><FilePlus2 size={13} />{L("ตารางใหม่", "New sheet", "新建")}</button>
                {draft && canEdit ? <button onClick={() => { setMenu(null); void saveAs(); }} className="flex-1 px-2 py-1.5 rounded-lg hover:bg-surface2 text-[12px] inline-flex items-center gap-1.5"><FilePlus2 size={13} />{L("บันทึกเป็นร่างใหม่", "Save as new", "另存为")}</button> : null}
                {draft?.mine ? <><button onClick={() => { setMenu(null); void rename(); }} title={L("เปลี่ยนชื่อ", "Rename", "重命名")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2"><Pencil size={13} /></button>
                  <button onClick={() => { setMenu(null); void remove(); }} title={L("ลบร่าง", "Delete draft", "删除草稿")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 hover:text-danger"><Trash2 size={13} /></button></> : null}
              </div>
              <p className="px-2.5 pt-1 pb-1 text-[10.5px] text-muted">{L("ร่างที่เห็นได้", "Drafts you can see", "可见草稿")}</p>
              {drafts === null ? <p className="px-2.5 py-2 text-[12px] text-muted"><Loader2 size={13} className="inline animate-spin" /></p> : !drafts.length ? <p className="px-2.5 py-2 text-[12px] text-muted">{L("ยังไม่มีร่าง", "No drafts yet", "暂无草稿")}</p> : drafts.map((d) => (
                <button key={d.id} onClick={() => void openDraft(d.id)} className={`w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface2 ${draft?.id === d.id ? "bg-brand/[0.06]" : ""}`}>
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium"><span className="truncate" translate="no">{d.name}</span>{d.status === "submitted" ? <span className="text-[10px] px-1.5 rounded bg-ok/15 text-ok shrink-0">{L("ใช้แล้ว", "applied", "已应用")}</span> : null}{!d.mine ? <span className="text-[10px] px-1.5 rounded bg-sky-500/15 text-sky-600 shrink-0">{L("แชร์ให้ฉัน", "shared", "共享")}</span> : null}</span>
                  <span className="block text-[11px] text-muted">{d.rows} {L("สินค้า", "products", "商品")} · v{d.version} · {dt(d.updated_at)}{d.updated_by_name ? ` · ${d.updated_by_name}` : ""}{!d.mine ? ` · ${L("เจ้าของ", "owner", "所有者")} ${d.owner_name}` : ""}</span>
                </button>))}
            </div>
          ) : null}
        </div>
        {editable ? <button onClick={() => (draft ? void saveDraft() : void saveAs())} title={`${draft ? L("บันทึกร่าง", "Save draft", "保存草稿") : L("บันทึกเป็นร่าง (เปิดจากเครื่องอื่น/แชร์ได้)", "Save as draft (open elsewhere / share)", "保存为草稿")} ⌘S`} className="h-8 px-2.5 rounded-md bg-brand text-white text-[12px] inline-flex items-center gap-1 shadow-sm"><Save size={13} /><span className="hidden lg:inline">{draft ? L("บันทึก", "Save", "保存") : L("บันทึกร่าง", "Save draft", "存草稿")}</span></button> : null}
        <span className="px-1 text-[11px] text-muted inline-flex items-center gap-1 whitespace-nowrap" title={!draft ? L("เก็บชั่วคราวในเครื่องนี้ — บันทึกเป็นร่างเพื่อเปิดจากเครื่องอื่น/แชร์ได้", "Kept on this device only — save as a draft to share or open elsewhere", "仅保存在本机") : undefined}>
          {!draft ? <><CloudOff size={12} />{L("ในเครื่อง", "Local", "本机")}</>
            : saving === "saving" ? <Loader2 size={12} className="animate-spin" />
            : saving === "error" ? <span className="text-danger inline-flex items-center gap-1"><CloudOff size={12} />{L("ไม่สำเร็จ", "Failed", "失败")}</span>
            : dirty ? <><Cloud size={12} />…</>
            : <><Check size={12} className="text-ok" />{dt(savedAt)} · v{draft.version}{!draft.can_edit ? ` · ${L("ดูอย่างเดียว", "view only", "只读")}` : ""}</>}
        </span>
        <span className="w-px h-5 bg-line mx-0.5" />
        <div data-guide="prod-sheet-search" className="relative"><Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา", "Search", "搜索")} className="w-36 focus:w-52 transition-all h-8 pl-7 pr-2 rounded-md border border-line bg-surface text-[12px] outline-none focus:border-brand/50" /></div>
        <button data-guide="prod-sheet-scope" onClick={() => setScopeOpen(true)} title={L("เลือกแบรนด์/สินค้าที่จะตั้งราคา", "Choose brands/products to price", "选择要定价的品牌/商品")} className={`h-8 px-2 rounded-md text-[12px] inline-flex items-center gap-1 ${picked.length ? "bg-coral/15 text-[#4B3FB8] font-semibold" : "hover:bg-surface2 text-muted"}`}><ListChecks size={13} />{picked.length ? L(`${formatInt(picked.length)} สินค้า`, `${formatInt(picked.length)} products`, `${formatInt(picked.length)} 个商品`) : L("ทุกสินค้า", "All products", "全部商品")}</button>
        {(() => { const nf = [brand, cat, status !== "all", priceState !== "all", onlyChanged].filter(Boolean).length; return (
          <div className="relative">
            <button onClick={() => setMenu(menu === "filter" ? null : "filter")} className={`h-8 px-2 rounded-md text-[12px] inline-flex items-center gap-1 ${nf ? "bg-brand/10 text-brand font-semibold" : "hover:bg-surface2 text-muted"}`}><Filter size={13} />{L("ตัวกรอง", "Filter", "筛选")}{nf ? ` (${nf})` : ""}</button>
            {menu === "filter" ? (
              <div className="absolute z-50 mt-1 w-[280px] rounded-xl border border-line bg-surface shadow-pop p-2.5 space-y-2 text-[12px]">
                <select value={brand} onChange={(e) => setBrand(e.target.value)} className={`${sel1} w-full`}><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${sel1} w-full`}><option value="">{L("ทุกหมวด", "All categories", "全部类别")}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={sel1}><option value="all">{L("ทุกสถานะ", "Any status", "全部状态")}</option><option value="on">{L("เปิดขาย", "On sale", "在售")}</option><option value="off">{L("ปิดขาย", "Off sale", "未上架")}</option></select>
                  <select value={priceState} onChange={(e) => setPriceState(e.target.value as typeof priceState)} className={sel1}><option value="all">{L("ทุกราคา", "Any price", "全部价格")}</option><option value="noprice">{L("ยังไม่มีราคา", "No price", "无价格")}</option><option value="promo">{L("มีโปรอยู่", "On promo", "促销中")}</option></select>
                </div>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} className="accent-[rgb(var(--c-brand))]" />{L("เฉพาะแถวที่แก้", "Edited rows only", "仅已编辑")}</label>
                {picked.length ? <p className="flex items-center gap-1.5 rounded-md bg-brand/[0.08] px-2 py-1">{L(`ขอบเขต ${picked.length} สินค้า (จากตารางสินค้า)`, `Scope: ${picked.length} products`, `范围 ${picked.length} 个商品`)}<button onClick={() => setPicked([])} className="ml-auto text-brand underline">{L("ล้าง", "Clear", "清除")}</button></p> : null}
                <div className="flex items-center gap-2 pt-1 border-t border-line">
                  {nf ? <button onClick={() => { setBrand(""); setCat(""); setStatus("all"); setPriceState("all"); setOnlyChanged(false); setPicked([]); }} className="text-muted underline">{L("ล้างตัวกรองทั้งหมด", "Clear all filters", "清除全部")}</button> : null}
                  {Object.keys(widths).length ? <button onClick={() => setWidths({})} className="text-muted underline">{L("คืนความกว้างคอลัมน์", "Reset widths", "重置列宽")}</button> : null}
                  <button onClick={() => setMenu(null)} className="ml-auto h-7 px-2.5 rounded-md bg-ink text-surface">{L("ปิด", "Close", "关闭")}</button>
                </div>
              </div>
            ) : null}
          </div>); })()}
        <div className="relative">
          <button onClick={() => setMenu(menu === "cols" ? null : "cols")} title={L("เลือกคอลัมน์ที่แสดง", "Choose columns", "选择列")} className={`h-8 px-2 rounded-md text-[12px] inline-flex items-center gap-1 ${menu === "cols" ? "bg-surface2" : "hover:bg-surface2 text-muted"}`}><Columns3 size={13} /><span className="hidden xl:inline">{L("คอลัมน์", "Columns", "列")}</span></button>
          {menu === "cols" ? (
            <div className="absolute z-50 mt-1 w-[240px] rounded-xl border border-line bg-surface shadow-pop p-2 text-[12px] max-h-[60vh] overflow-auto">
              {baseCols.filter((c) => c.key !== "sku").map((c) => (
                <label key={c.key} className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-surface2 cursor-pointer">
                  <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => setHidden((h) => (h.includes(c.key) ? h.filter((x) => x !== c.key) : [...h, c.key]))} className="accent-[rgb(var(--c-brand))]" />
                  <span className={c.edit ? "text-brand" : ""}>{c.label}</span>
                </label>))}
              <button onClick={() => setHidden(["cat", "cost", "type", "rounding"])} className="mt-1 w-full text-left px-1.5 py-1 text-muted underline">{L("ค่าเริ่มต้น", "Defaults", "默认")}</button>
            </div>
          ) : null}
        </div>
        {editable ? <>
          <span className="w-px h-5 bg-line mx-0.5" />
          <div className="relative">
            <button onClick={() => setMenu(menu === "fill" ? null : "fill")} title={L("ใส่ค่าเดียวกันทั้งคอลัมน์ (ทุกแถวที่แสดง)", "Fill a column for all shown rows", "整列填充")} className={`h-8 px-2 rounded-md text-[12px] inline-flex items-center gap-1 ${menu === "fill" ? "bg-surface2" : "hover:bg-surface2 text-muted"}`}><ArrowDownToLine size={13} /><span className="hidden xl:inline">{L("ใส่ทั้งคอลัมน์", "Fill column", "整列填充")}</span></button>
            {menu === "fill" ? (
              <div className="absolute z-50 mt-1 w-[300px] rounded-xl border border-line bg-surface shadow-pop p-2.5 space-y-2 text-[12px]">
                <p className="text-muted">{L(`ใส่ให้ทุกแถวที่แสดง (${formatInt(rows.length)} แถว)`, `Fill all ${formatInt(rows.length)} shown rows`, `填充 ${formatInt(rows.length)} 行`)}</p>
                <select value={bulk.k} onChange={(e) => setBulk({ k: e.target.value as EK, v: "" })} className={`${sel1} w-full`}>{EDIT_KEYS.map((k) => <option key={k} value={k}>{cols.find((c) => c.edit === k)?.label}</option>)}</select>
                {bulk.k === "type" || bulk.k === "rounding" ? <select value={bulk.v} onChange={(e) => setBulk({ ...bulk, v: e.target.value })} className={`${sel1} w-full`}><option value="">{L("— เลือก —", "— choose —", "— 选择 —")}</option>{(bulk.k === "type" ? typeOpts : roundOpts).map((o) => <option key={o} value={o}>{o}</option>)}</select>
                  : bulk.k === "start" || bulk.k === "end" ? <input type="date" value={bulk.v} onChange={(e) => setBulk({ ...bulk, v: e.target.value })} className={`${sel1} w-full`} />
                  : bulk.k === "branches" ? <BranchInline value={bulk.v} branches={data.branches} L={L} onChange={(v) => setBulk({ ...bulk, v })} />
                  : <input value={bulk.v} onChange={(e) => setBulk({ ...bulk, v: e.target.value })} placeholder={bulk.k === "special" ? "10% / -500 / 4990" : ""} className={`${sel1} w-full`} />}
                <div className="flex justify-end gap-2"><button onClick={() => setMenu(null)} className="h-7 px-2.5 rounded-md border border-line">{L("ปิด", "Close", "关闭")}</button><button onClick={() => { applyColumn(); setMenu(null); }} disabled={!rows.length} className="h-7 px-2.5 rounded-md bg-brand text-white disabled:opacity-40">{L("ใส่", "Fill", "填充")}</button></div>
              </div>
            ) : null}
          </div>
          <button data-guide="prod-sheet-paste" onClick={() => setPasteBox({ ...pasteBox, open: true })} title={L("วาง “SKU + ราคา” จาก Excel (จับคู่ตาม SKU)", "Paste “SKU + price” from Excel (matched by SKU)", "粘贴“SKU + 价格”")} className="h-8 w-8 grid place-items-center rounded-md hover:bg-surface2 text-muted hover:text-ink"><ClipboardPaste size={14} /></button>
          <button onClick={doUndo} title={L("ย้อน (⌘Z)", "Undo (⌘Z)", "撤销")} className="h-8 w-8 grid place-items-center rounded-md hover:bg-surface2 text-muted hover:text-ink"><Undo2 size={14} /></button>
          <button onClick={() => { if (confirm(L("ล้างทุกช่องที่กรอกในตาราง?", "Clear everything you've entered?", "清除所有已填内容？"))) commit(() => ({})); }} title={L("ล้างทั้งหมด", "Clear all", "全部清除")} className="h-8 w-8 grid place-items-center rounded-md hover:bg-surface2 text-muted hover:text-danger"><Eraser size={14} /></button>
          {pasteMsg ? <span className="text-[11px] text-ok px-1">{pasteMsg}</span> : null}
        </> : <span className="text-[11px] text-warn px-1">{!canEdit ? L("ดูอย่างเดียว — เปิดโหมดแก้ไข", "Read-only — enable editing", "只读") : L("ร่างนี้ดูอย่างเดียว — บันทึกเป็นร่างใหม่เพื่อแก้", "View-only draft — save as new to edit", "只读草稿")}</span>}
        <div className="ml-auto flex items-center gap-0.5">
          <button onClick={() => void download("shown")} title={L("ดาวน์โหลด .xlsx (แถวที่แสดง)", "Download .xlsx (shown rows)", "下载 .xlsx")} className="h-8 px-2 rounded-md hover:bg-surface2 text-muted hover:text-ink text-[12px] inline-flex items-center gap-1"><Download size={14} /><span className="hidden lg:inline">.xlsx</span></button>
          <OpenInSheetButton iconOnly className="h-8 px-2 rounded-md hover:bg-surface2 text-muted hover:text-ink text-[12px] inline-flex items-center gap-1 disabled:opacity-40" build={sheetData} disabled={!rows.length} />
          {canPerm(employee, "sheet.use") ? <button data-guide="prod-price-template-sheet" onClick={() => void openPriceTemplate()} disabled={!rows.length || tplOpening} title={L("เปิดเป็นชีตแม่แบบตั้งราคา — ทีมแก้พร้อมกันได้ คอลัมน์ล็อก ตรวจค่าก่อนนำไปใช้", "Open as a price template sheet — co-edit with your team, locked columns, validated before applying", "以定价模板表打开 — 团队协同编辑、列锁定、应用前校验")} className="h-8 px-2 rounded-md hover:bg-surface2 text-muted hover:text-ink text-[12px] inline-flex items-center gap-1 disabled:opacity-40"><LayoutTemplate size={14} /></button> : null}
          <button onClick={() => { if (!draft) { toast.push({ tone: "warn", title: L("บันทึกเป็นร่างก่อนจึงแชร์ได้", "Save as a draft first to share", "请先保存为草稿") }); void saveAs(); return; } setPanel("share"); }} title={L("แชร์ (คน/ทีม/ลิงก์)", "Share (people/team/link)", "共享")} className="h-8 px-2 rounded-md hover:bg-surface2 text-muted hover:text-ink text-[12px] inline-flex items-center gap-1"><Share2 size={14} /><span className="hidden lg:inline">{L("แชร์", "Share", "共享")}</span></button>
          <button onClick={() => { if (draft) { void refreshHist(); setPanel(panel === "history" ? null : "history"); } }} disabled={!draft} title={L("ประวัติร่าง / เวอร์ชัน", "Draft history / versions", "历史 / 版本")} className={`h-8 w-8 grid place-items-center rounded-md disabled:opacity-30 ${panel === "history" ? "bg-surface2 text-ink" : "hover:bg-surface2 text-muted hover:text-ink"}`}><History size={14} /></button>
        </div>
      </div>
      {menu ? <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} /> : null}

      <FilterChips filters={colFilters} label={(k) => baseCols.find((c) => c.key === k)?.label ?? k} typeOf={colType} onClear={(k) => setColFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={baseRows.length} />
      {/* แถบสูตร */}
      <div className="flex items-stretch rounded-lg border border-line bg-surface text-[12.5px] overflow-hidden">
        <span className="w-16 shrink-0 px-2 py-1 border-r border-line font-mono text-center bg-surface2/60">{active?.addr ?? ""}</span>
        <span className="px-2 py-1 border-r border-line text-muted italic">fx</span>
        <input value={active ? (editing && editing.r === sel.r && editing.c === sel.c ? editing.v : active.text) : ""} readOnly={!editable || !active?.col.edit || !!active?.col.kind}
          onFocus={() => { if (editable && active?.col.edit && !active.col.kind) setEditing({ r: sel.r, c: sel.c, v: active.text }); }}
          onChange={(e) => editing && setEditing({ ...editing, v: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); finishEdit(1, 0); } else if (e.key === "Escape") { e.preventDefault(); cancelEdit(); } }}
          onBlur={() => { if (editing) { setCells([{ r: editing.r, c: editing.c, v: editing.v }]); setEditing(null); } }}
          className="flex-1 px-2 py-1 outline-none bg-transparent" translate="no" placeholder={active?.col.edit ? (active.col.kind ? L("กด Enter ที่ช่องเพื่อเลือก", "Press Enter on the cell to choose", "在单元格按 Enter 选择") : "") : L("ช่องนี้ดูอย่างเดียว", "Read-only cell", "只读单元格")} />
        <span className="px-2 py-1 text-[11px] text-muted border-l border-line whitespace-nowrap hidden md:block">{active?.col.label}</span>
      </div>

      {scopeOpen ? <ScopePicker data={data} initial={picked} edited={Object.keys(edits)} L={L} onCancel={picked.length || draft || Object.keys(edits).length ? () => setScopeOpen(false) : undefined}
        onApply={(ids) => { setPicked(ids); setScopeOpen(false); setSel({ r: 0, c: firstEdit }); setAnchor({ r: 0, c: firstEdit }); if (draft) setDirty(true); }} /> : null}
      {/* แถบมุมมองแบบหน้ายอดขาย (ติดหัวตาราง) — แต่ละแท็บ = ตัวกรอง + คอลัมน์ที่แสดง + ความกว้าง + การเรียง ที่บันทึกไว้ (สร้าง/เปลี่ยนชื่อ/ทำสำเนา/แชร์ทีม/ลบ) */}
      <div className="-mb-1.5 rounded-t-xl border border-b-0 border-line bg-surface"><SheetViewTabs report="price_sheet" shareKind="page_view"
        capture={() => ({ q, brand, cat, status, priceState, onlyChanged, sort, colFilters, hidden, widths })}
        apply={(st) => { const v = (st ?? {}) as Record<string, unknown>; setQ((v.q as string) ?? ""); setBrand((v.brand as string) ?? ""); setCat((v.cat as string) ?? ""); setStatus((v.status as typeof status) ?? "all"); setPriceState((v.priceState as typeof priceState) ?? "all"); setOnlyChanged(!!v.onlyChanged); setSort((v.sort as typeof sort) ?? null); setColFilters((v.colFilters as ColFilters) ?? {}); if (st) { if (Array.isArray(v.hidden)) setHidden(v.hidden as string[]); if (v.widths && typeof v.widths === "object") setWidths(v.widths as Record<string, number>); } }} /></div>
      {/* ตาราง */}
      <div className={`flex gap-3 ${scopeOpen ? "hidden" : ""}`}>
        <div data-guide="prod-sheet-grid" ref={box} tabIndex={0} onKeyDown={onKey} onPaste={(e) => { if (editing) return; e.preventDefault(); paste(e.clipboardData.getData("text/plain")); }}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)} onMouseUp={() => { dragging.current = false; }}
          style={{ height: `min(calc(100vh - 250px), ${Math.max(6, rows.length) * RH + HDR + 6}px)` }}
          className="relative flex-1 min-w-0 overflow-auto rounded-b-xl rounded-t-none border border-t-0 border-line bg-surface outline-none focus:ring-2 focus:ring-brand/20 select-none">
          <table className="border-separate border-spacing-0 text-[12.5px]" style={{ width: totalW, tableLayout: "fixed" }}>
            <colgroup><col style={{ width: ROWNUM }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
            <thead className="sticky top-0 z-20">
              <tr style={{ height: HDR }}>
                <th className="sticky left-0 z-30 bg-brand border-b border-r border-white/10 cursor-pointer" onClick={() => { setAnchor({ r: 0, c: 0 }); setSel({ r: rows.length - 1, c: cols.length - 1 }); }} title={L("เลือกทั้งหมด", "Select all", "全选")} />
                {cols.map((c, ci) => {
                  const colSel = range.c1 <= ci && ci <= range.c2, g = GROUP[groupOf(c)];
                  return (
                    <th key={c.key} style={c.sticky ? { left: stickyLeft[c.key] } : undefined} onContextMenu={(e) => openHead(e, c.key)}
                      className={`${c.sticky ? "sticky z-30" : ""} group/h relative border-b border-r ${g.cellBorder} pl-2 pr-5 py-1 align-bottom font-normal ${HL.has(c.key) ? "bg-sky-300 text-ink" : g.head} ${colSel ? "ring-2 ring-inset ring-coral" : ""} ${c.right ? "text-right" : "text-left"}`}>
                      <span onClick={() => { setAnchor({ r: 0, c: ci }); setSel({ r: rows.length - 1, c: ci }); }} className={`block text-[9.5px] leading-none mb-1 cursor-pointer ${colSel ? "font-bold" : ""} ${g.letter}`}>{letter(ci)}</span>
                      <span onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))} title={L("คลิกเพื่อเรียง", "Click to sort", "点击排序")}
                        className="block cursor-pointer whitespace-nowrap overflow-hidden text-ellipsis text-[11.5px] font-semibold">
                        {c.edit ? <Pencil size={9} className="inline mr-1 -mt-0.5 opacity-80" /> : null}{c.label}{c.kind ? <ChevronDown size={10} className="inline ml-0.5 opacity-70" /> : null}{sort?.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</span>
                      <button onClick={(e) => openHead(e, c.key)} title={L("เรียง / กรอง", "Sort / filter", "排序 / 筛选")}
                        className={`absolute right-1 bottom-1.5 h-4 w-4 grid place-items-center rounded ${isActive(colFilters[c.key]) ? "bg-coral text-white" : "opacity-60 group-hover/h:opacity-100 hover:bg-black/10"}`}>{isActive(colFilters[c.key]) ? <Filter size={9} /> : <ChevronDown size={11} />}</button>
                      <span onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); resizing.current = { key: c.key, x: e.clientX, w: c.w }; document.body.style.cursor = "col-resize"; }}
                        onDoubleClick={() => setWidths((w) => ({ ...w, [c.key]: fitWidth(rows.map((r) => cellText(r, c.key)), c.label) }))}
                        title={L("ลากเพื่อปรับ · ดับเบิลคลิก = พอดีเนื้อหา", "Drag to resize · double-click to auto-fit", "拖动调整 · 双击自适应")}
                        className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-coral/60" />
                    </th>);
                })}
              </tr>
            </thead>
            <tbody>
              {start > 0 ? <tr style={{ height: start * RH }}><td colSpan={cols.length + 1} /></tr> : null}
              {rows.slice(start, end).map((p, i) => {
                const r = start + i, ev = evalRow(p), isChanged = changed(p.id), rowSel = range.r1 <= r && r <= range.r2;
                return (
                  <tr key={p.id} style={{ height: RH }}>
                    <td onClick={() => { setAnchor({ r, c: 0 }); setSel({ r, c: cols.length - 1 }); }} className={`sticky left-0 z-10 border-b border-r border-line/60 text-[10.5px] text-center tnum cursor-pointer bg-surface2 ${rowSel ? "shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.22)] text-brand font-semibold" : "text-muted/80"}`}>{isChanged ? <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle ${ev.bad ? "bg-danger" : "bg-coral"}`} /> : null}{r + 1}</td>
                    {cols.map((c, ci) => {
                      const on = inRange(r, ci), cur = sel.r === r && sel.c === ci, isEd = editing && editing.r === r && editing.c === ci;
                      const txt = cellText(p, c.key);
                      const numeric = c.right && txt !== "" && !Number.isNaN(Number(txt));
                      return (
                        <td key={c.key} data-cell={`${r}-${ci}`} style={c.sticky ? { left: stickyLeft[c.key] } : undefined}
                          onContextMenu={(e) => { e.preventDefault(); if (isEd) return; box.current?.focus(); if (!on) { setSel({ r, c: ci }); setAnchor({ r, c: ci }); } setCmenu({ x: e.clientX, y: e.clientY, r, c: ci }); }}
                          onMouseDown={(e) => { if (isEd || e.button === 2) return; box.current?.focus(); if (e.shiftKey) setSel({ r, c: ci }); else { setSel({ r, c: ci }); setAnchor({ r, c: ci }); } dragging.current = true; }}
                          onMouseEnter={() => { if (dragging.current) setSel({ r, c: ci }); }}
                          onDoubleClick={() => { setSel({ r, c: ci }); setAnchor({ r, c: ci }); if (editable && c.edit) setEditing({ r, c: ci, v: txt }); }}
                          title={c.key === "check" || c.key === "name" || c.key === "branches" ? txt : undefined}
                          className={`${c.sticky ? "sticky z-10" : ""} relative border-b border-r border-line/40 px-2 whitespace-nowrap ${isEd && c.kind === "branches" ? "overflow-visible" : "overflow-hidden"} text-ellipsis ${c.right ? "text-right tnum" : ""}
                            ${c.edit ? (txt ? GROUP.edit.bodyFilled : GROUP.edit.body) : c.sticky ? "bg-surface" : HL.has(c.key) ? "bg-sky-200/50 dark:bg-sky-500/20 text-ink font-semibold" : `${GROUP[groupOf(c)].body} text-ink/85`}
                            ${c.key === "final" && txt ? "font-bold text-[#1F5E46]" : ""} ${c.key === "check" ? (ev.bad ? "text-danger" : "text-warn") + " text-[11px]" : ""} ${c.key === "sku" ? "font-mono text-[11.5px]" : ""}
                            ${on ? "shadow-[inset_0_0_0_9999px_rgb(var(--c-coral)/0.22)]" : ""} ${cur ? "outline outline-2 -outline-offset-2 outline-coral" : ""}`}>
                          {isEd ? editorFor(c, p)
                            : numeric && c.key !== "special" ? baht(Number(txt))
                            : c.key === "check" && !txt && isChanged ? <span className="text-ok">✓</span>
                            : <span translate={c.key === "name" || c.key === "sku" ? "no" : undefined}>{txt}{c.kind && cur && editable ? <ChevronDown size={11} className="absolute right-1 top-1/2 -translate-y-1/2 text-muted" /> : null}</span>}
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

        {/* ประวัติร่าง */}
        {panel === "history" && draft && hist ? (
          <aside className="w-[300px] shrink-0 rounded-xl border border-line bg-surface max-h-[calc(100vh-250px)] min-h-[300px] flex flex-col">
            <div className="flex items-center px-3 py-2 border-b border-line"><p className="text-[13px] font-semibold mr-auto">{L("ประวัติร่าง", "Draft history", "草稿历史")}</p><button onClick={() => setPanel(null)} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2"><X size={14} /></button></div>
            <div className="flex-1 overflow-auto p-3 space-y-3 text-[12px]">
              <section>
                <p className="text-[11px] text-muted mb-1">{L("เวอร์ชัน (กดย้อนกลับได้)", "Versions (restore any)", "版本（可恢复）")}</p>
                {hist.versions.map((v) => (
                  <div key={v.version} className="flex items-center gap-2 py-1">
                    <span className="font-mono text-[11px] w-8">v{v.version}</span><span className="flex-1 text-muted truncate">{v.rows_changed} {L("สินค้า", "products", "商品")} · {dt(v.saved_at)}{v.saved_by ? ` · ${hist.names[v.saved_by] ?? ""}` : ""}</span>
                    {draft.can_edit && v.version !== draft.version ? <button onClick={() => void restore(v.version)} title={L("ย้อนเป็นเวอร์ชันนี้", "Restore this version", "恢复此版本")} className="text-brand"><RotateCcw size={13} /></button> : v.version === draft.version ? <span className="text-[10px] text-ok">{L("ปัจจุบัน", "current", "当前")}</span> : null}
                  </div>))}
              </section>
              <section>
                <p className="text-[11px] text-muted mb-1">{L("ใคร ทำอะไร เมื่อไร", "Who did what, when", "操作记录")}</p>
                {hist.events.map((e) => (
                  <div key={e.id} className="py-1 border-b border-line/50">
                    <p><b className="font-medium">{EV[e.action] ?? e.action}</b>{e.detail?.version ? ` v${e.detail.version}` : ""}{e.detail?.rows != null ? ` · ${e.detail.rows} ${L("สินค้า", "products", "商品")}` : ""}{e.detail?.to ? ` → “${e.detail.to}”` : ""}</p>
                    <p className="text-[11px] text-muted">{dt(e.at)}{e.actor_id ? ` · ${hist.names[e.actor_id] ?? ""}` : ""}</p>
                  </div>))}
                <p className="text-[11px] text-muted mt-2">{L("ประวัติการแชร์/ลิงก์ ดูที่ปุ่ม “แชร์” › ประวัติการแชร์", "Share/link history: “Share” › Share history", "共享记录：“共享” › 共享记录")}</p>
              </section>
            </div>
          </aside>
        ) : null}
      </div>

      {/* แถบสถานะ (เหมือน Excel) + ปุ่มตั้งราคาจริง — แถวเดียว */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-gradient-to-r from-brand to-[#2B3F7A] text-white/85 pl-3 pr-1 py-1 text-[11.5px]">
        <span>{formatInt(rows.length)} {L("แถว", "rows", "行")} · {L(`แก้ ${changedRows.length}`, `${changedRows.length} edited`, `已编辑 ${changedRows.length}`)}{badRows.length ? <b className="text-[#FFC2CB]"> · {L(`ผิด ${badRows.length}`, `${badRows.length} errors`, `${badRows.length} 错误`)}</b> : null}</span>
        {selStats && selStats.cnt > 1 ? <span className="tnum">{L("จำนวน", "Count", "计数")}: {formatInt(selStats.cnt)}{selStats.nums ? <> · {L("ผลรวม", "Sum", "求和")}: {baht(selStats.sum)} · {L("เฉลี่ย", "Avg", "平均")}: {baht(selStats.avg)} · {L("ต่ำสุด", "Min", "最小")}: {baht(selStats.min)} · {L("สูงสุด", "Max", "最大")}: {baht(selStats.max)}</> : null}</span>
          : <span className="hidden md:inline">{L("⌘C/V คัดลอก/วาง · ⌘D เติมลง · ⌘Z ย้อน · ⌘S บันทึก · Enter เปิด dropdown", "⌘C/V copy/paste · ⌘D fill down · ⌘Z undo · ⌘S save · Enter opens dropdowns", "⌘C/V 复制粘贴 · ⌘D 向下填充 · ⌘Z 撤销 · ⌘S 保存")}</span>}
        <span className="ml-auto flex items-center gap-1">
          <button onClick={() => void download("edited")} disabled={!changedRows.length} title={L("ดาวน์โหลดเฉพาะแถวที่แก้ (นำเข้ากลับได้)", "Download edited rows (re-importable)", "下载已编辑行")} className="h-7 w-7 grid place-items-center rounded-md hover:bg-white/15 disabled:opacity-40"><Download size={13} /></button>
          <button data-guide="prod-sheet-submit" disabled={!editable || !changedRows.length} onClick={submit} className="h-7 px-3 rounded-md bg-coral text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-40"><ShieldCheck size={13} />{L(`ตรวจ (กฎ + AI) แล้วตั้งราคาจริง ${changedRows.length ? `(${changedRows.length})` : ""} →`, `Check (rules + AI) & apply ${changedRows.length ? `(${changedRows.length})` : ""} →`, `检查并应用 ${changedRows.length ? `(${changedRows.length})` : ""} →`)}</button>
        </span>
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
      {hmenu ? (() => { const hc = baseCols.find((x) => x.key === hmenu.key); return hc ? <ColumnMenu x={hmenu.x} y={hmenu.y} label={hc.label} type={colType(hc.key)} values={valuesFor(hc.key)} filter={colFilters[hc.key]} sortDir={sort?.key === hc.key ? sort.dir : null}
        onSort={(d) => setSort(d ? { key: hc.key, dir: d } : null)} onFilter={(f) => setColFilter(hc.key, f)} onClose={() => setHmenu(null)}
        onHide={hc.key === "sku" ? undefined : () => setHidden((h) => [...h, hc.key])} onAutoFit={() => setWidths((w) => ({ ...w, [hc.key]: fitWidth(rows.map((r) => cellText(r, hc.key)), hc.label) }))} /> : null; })() : null}
      {cmenu ? <ContextMenu x={cmenu.x} y={cmenu.y} items={ctxItems(cmenu.r, cmenu.c)} onClose={() => setCmenu(null)} /> : null}
      {flashMsg ? <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[130] rounded-lg bg-ink text-surface text-[12px] px-3 py-1.5 shadow-pop">{flashMsg}</div> : null}
      {panel === "share" && draft ? <ShareCenter kind="price_sheet" id={draft.id} publicPath="/share/price-sheet/" snapshot={() => ({ server: true })} onClose={() => setPanel(null)} onChanged={() => void loadList()} /> : null}
    </div>
  );
}

/** ขั้นเลือกสินค้าที่จะตั้งราคา — กรองละเอียด แล้วติ๊กเลือก/ไม่เลือกรายตัว */
function ScopePicker({ data, initial, edited, L, onApply, onCancel }: { data: PData; initial: string[]; edited: string[]; L: (a: string, b: string, c: string) => string; onApply: (ids: string[]) => void; onCancel?: () => void }) {
  const [brands, setBrands] = useState<string[]>([]), [cats, setCats] = useState<string[]>([]), [status, setStatus] = useState<"all" | "on" | "off">("all");
  const [price, setPrice] = useState<"all" | "noprice" | "priced" | "promo" | "nopromo">("all"), [q, setQ] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(initial.length ? initial : []));
  const [touched, setTouched] = useState(initial.length > 0);
  const count = (pred: (p: PProd) => boolean) => data.products.filter(pred).length;
  const match = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.products.filter((p) => (!brands.length || brands.includes(p.brand_id ?? "")) && (!cats.length || cats.includes(p.category_id ?? ""))
      && (status === "all" || (status === "on") === p.is_active)
      && (price === "all" || (price === "noprice" ? n(p.price) <= 0 : price === "priced" ? n(p.price) > 0 : price === "promo" ? n(p.current_price) !== n(p.price) : n(p.current_price) === n(p.price)))
      && (!t || `${p.sku} ${p.name_th}`.toLowerCase().includes(t)));
  }, [data.products, brands, cats, status, price, q]);
  // ยังไม่แตะรายตัว = เลือกทุกตัวที่ตรงตัวกรอง
  const picked = touched ? data.products.filter((p) => chosen.has(p.id)) : match;
  const toggle = (id: string) => { const base = touched ? new Set(chosen) : new Set(match.map((p) => p.id)); if (base.has(id)) base.delete(id); else base.add(id); setChosen(base); setTouched(true); };
  const setAllMatch = (on: boolean) => { const base = touched ? new Set(chosen) : new Set(match.map((p) => p.id)); for (const p of match) { if (on) base.add(p.id); else base.delete(p.id); } setChosen(base); setTouched(true); };
  const chip = (on: boolean) => `h-7 px-2.5 rounded-full border text-[11.5px] inline-flex items-center gap-1 ${on ? "border-coral bg-coral/15 text-[#4B3FB8] font-semibold" : "border-line hover:border-coral/50"}`;
  const brandIds = [...new Set(data.products.map((p) => p.brand_id).filter(Boolean))] as string[];
  const catIds = [...new Set(data.products.filter((p) => !brands.length || brands.includes(p.brand_id ?? "")).map((p) => p.category_id).filter(Boolean))] as string[];
  const allSelected = !touched && !brands.length && !cats.length && status === "all" && price === "all" && !q.trim();
  return (
    <div className="rounded-2xl border border-line bg-surface overflow-hidden">
      <div className="px-4 py-3 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-3">
        <ListChecks size={18} />
        <div className="mr-auto"><p className="font-semibold text-[14px]">{L("เลือกสินค้าที่จะตั้งราคา", "Choose products to price", "选择要定价的商品")}</p>
          <p className="text-[11.5px] text-white/75">{L("กรองแบรนด์ หมวด สถานะ ราคา แล้วติ๊กเอาออก/เพิ่มรายตัวได้ — ตารางจะแสดงเฉพาะสินค้าที่เลือก", "Filter by brand, category, status, price, then tick items in/out — the sheet shows only these", "按品牌/类别/状态/价格筛选，可逐个勾选")}</p></div>
        {onCancel ? <button onClick={onCancel} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={16} /></button> : null}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] divide-y lg:divide-y-0 lg:divide-x divide-line">
        <div className="p-4 space-y-3 text-[12px]">
          <div><p className="text-muted mb-1.5">{L("แบรนด์", "Brands", "品牌")}</p>
            <div className="flex flex-wrap gap-1.5">{brandIds.map((id) => { const on = brands.includes(id); return <button key={id} onClick={() => { setBrands((x) => (on ? x.filter((y) => y !== id) : [...x, id])); setCats([]); }} className={chip(on)} translate="no">{on ? <Check size={11} /> : null}{data.brands.find((b) => b.id === id)?.name ?? "—"}<span className="text-muted tnum">{count((p) => p.brand_id === id)}</span></button>; })}</div></div>
          {catIds.length ? <div><p className="text-muted mb-1.5">{L("หมวด", "Categories", "类别")}</p>
            <div className="flex flex-wrap gap-1.5">{catIds.map((id) => { const on = cats.includes(id); return <button key={id} onClick={() => setCats((x) => (on ? x.filter((y) => y !== id) : [...x, id]))} className={chip(on)}>{on ? <Check size={11} /> : null}{data.categories.find((c) => c.id === id)?.name ?? "—"}<span className="text-muted tnum">{count((p) => p.category_id === id && (!brands.length || brands.includes(p.brand_id ?? "")))}</span></button>; })}</div></div> : null}
          <div><p className="text-muted mb-1.5">{L("สถานะขาย", "Sale status", "销售状态")}</p>
            <div className="flex flex-wrap gap-1.5">{([["all", L("ทั้งหมด", "All", "全部")], ["on", L("เปิดขาย", "On sale", "在售")], ["off", L("ปิดขาย", "Off sale", "未上架")]] as const).map(([v, t]) => <button key={v} onClick={() => setStatus(v)} className={chip(status === v)}>{t}</button>)}</div></div>
          <div><p className="text-muted mb-1.5">{L("สถานะราคา", "Price status", "价格状态")}</p>
            <div className="flex flex-wrap gap-1.5">{([["all", L("ทั้งหมด", "All", "全部")], ["noprice", L("ยังไม่มีราคา", "No price", "无价格")], ["priced", L("มีราคาแล้ว", "Priced", "已定价")], ["promo", L("มีโปรอยู่", "On promo", "促销中")], ["nopromo", L("ไม่มีโปร", "No promo", "无促销")]] as const).map(([v, t]) => <button key={v} onClick={() => setPrice(v)} className={chip(price === v)}>{t}</button>)}</div></div>
          <p className="rounded-lg bg-surface2 px-2.5 py-1.5 text-[11.5px] text-muted">{L(`รายการนี้คือสินค้าที่อยู่ใน POS แล้ว ${formatInt(data.products.length)} รายการ — สินค้าคลังกลางที่ยังไม่อยู่ใน POS ให้เลือกที่แท็บ “สินค้า” › ตั้งราคาหลายรายการ › ติ๊ก “สร้างสินค้าใน POS ให้ด้วย” ระบบจะพามาที่ตารางนี้พร้อมครบทุกรายการ`, `This list shows the ${formatInt(data.products.length)} products already in POS — for catalog items not yet in POS, use Products › Bulk pricing › “also create in POS”`, `此处为已在 POS 的 ${formatInt(data.products.length)} 个商品 — 未导入的请在“商品”›批量定价中创建`)}</p>
          {edited.length ? <p className="rounded-lg bg-coral/10 px-2.5 py-1.5 text-[11.5px]">{L(`สินค้าที่กรอกค่าไว้แล้ว ${edited.length} รายการ จะอยู่ในตารางเสมอ`, `${edited.length} products with entries always stay in the sheet`, `已填写的 ${edited.length} 个商品始终保留`)}</p> : null}
        </div>
        <div className="p-4 flex flex-col min-h-[340px]">
          <div className="flex items-center gap-2 mb-2">
            <div className="relative flex-1"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索名称 / SKU")} className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-[12.5px]" /></div>
            <button onClick={() => setAllMatch(true)} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("เลือกทั้งหมดที่แสดง", "Select shown", "全选显示")}</button>
            <button onClick={() => setAllMatch(false)} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("ไม่เลือก", "None", "全不选")}</button>
          </div>
          <div className="flex-1 overflow-auto max-h-[44vh] rounded-lg border border-line divide-y divide-line/60">
            {match.slice(0, 500).map((p) => { const on = touched ? chosen.has(p.id) : true; return (
              <label key={p.id} className={`flex items-center gap-2 px-2.5 py-1.5 text-[12px] cursor-pointer hover:bg-surface2 ${on ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(p.id)} className="accent-[rgb(var(--c-coral))]" />
                <span className="font-mono text-[11px] text-muted w-36 truncate" translate="no">{p.sku}</span>
                <span className="flex-1 truncate" translate="no">{p.name_th}</span>
                <span className="text-[10.5px] text-muted truncate max-w-[90px]" translate="no">{data.brands.find((b) => b.id === p.brand_id)?.name ?? ""}</span>
                <span className="tnum w-20 text-right">{n(p.price) > 0 ? baht(n(p.price)) : <span className="text-warn text-[11px]">{L("ไม่มีราคา", "no price", "无价格")}</span>}</span>
              </label>); })}
            {!match.length ? <p className="text-center text-muted py-8 text-[12px]">{L("ไม่มีสินค้าตามตัวกรอง", "No products match", "无匹配商品")}</p> : null}
            {match.length > 500 ? <p className="text-center text-muted py-2 text-[11px]">{L(`แสดง 500 จาก ${formatInt(match.length)} — ใช้ตัวกรองให้แคบลงเพื่อติ๊กรายตัว`, `Showing 500 of ${formatInt(match.length)}`, `显示 500 / ${formatInt(match.length)}`)}</p> : null}
          </div>
        </div>
      </div>
      <div className="px-4 py-3 border-t border-line bg-surface2/50 flex flex-wrap items-center gap-2">
        <span className="text-[12.5px]">{L(`เลือก ${formatInt(picked.length)} จาก ${formatInt(data.products.length)} สินค้า`, `${formatInt(picked.length)} of ${formatInt(data.products.length)} selected`, `已选 ${formatInt(picked.length)} / ${formatInt(data.products.length)}`)}</span>
        <button onClick={() => onApply([])} className="h-9 px-3 rounded-xl border border-line text-[12.5px]">{L("ใช้ทุกสินค้า", "Use all products", "使用全部商品")}</button>
        <button disabled={!picked.length} onClick={() => onApply(allSelected ? [] : picked.map((p) => p.id))} className="ml-auto h-9 px-4 rounded-xl bg-coral text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{L(`เปิดตารางตั้งราคา ${formatInt(picked.length)} สินค้า →`, `Open sheet with ${formatInt(picked.length)} products →`, `打开 ${formatInt(picked.length)} 个商品的表格 →`)}</button>
      </div>
    </div>
  );
}

type BranchLite = PData["branches"][number];
const codesOf = (v: string, branches: BranchLite[]) => { const r = parseBranches(v, branches); return Array.isArray(r) ? branches.filter((b) => r.includes(b.id)).map((b) => b.code) : []; };
/** เลือกหลายสาขาในช่อง (dropdown) — ว่าง = ทุกสาขา */
function BranchPicker({ value, branches, brandId, L, onDone, onCancel }: { value: string; branches: BranchLite[]; brandId: string | null; L: (a: string, b: string, c: string) => string; onDone: (v: string) => void; onCancel: () => void }) {
  const [picked, setPicked] = useState<string[]>(() => codesOf(value, branches)), [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector("input")?.focus(); }, []);
  const list = branches.filter((b) => !q || `${b.code} ${b.name_th ?? ""} ${b.name}`.toLowerCase().includes(q.toLowerCase()));
  const sells = (b: BranchLite) => !!brandId && (b.brand_ids?.length ? b.brand_ids : b.brand_id ? [b.brand_id] : []).includes(brandId);
  return (
    <div ref={ref} onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onCancel(); } }}
      className="absolute left-0 top-full z-50 mt-0.5 w-[300px] rounded-xl border border-line bg-surface shadow-pop p-2 space-y-1.5 text-[12px] font-normal">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="w-full h-8 rounded-lg border border-line bg-surface px-2" />
      <div className="flex flex-wrap gap-1">
        <button onClick={() => setPicked([])} className={`h-7 px-2 rounded-md border ${!picked.length ? "border-brand bg-brand/10 text-brand" : "border-line"}`}>{L("ทุกสาขา", "All branches", "所有门店")}</button>
        {brandId ? <button onClick={() => setPicked(branches.filter(sells).map((b) => b.code))} className="h-7 px-2 rounded-md border border-line">{L("สาขาที่ขายแบรนด์นี้", "Branches selling this brand", "售此品牌的门店")}</button> : null}
      </div>
      <div className="max-h-52 overflow-auto">{list.map((b) => (
        <label key={b.id} className="flex items-center gap-2 py-1 px-1 rounded hover:bg-surface2 cursor-pointer">
          <input type="checkbox" checked={picked.includes(b.code)} onChange={() => setPicked((x) => (x.includes(b.code) ? x.filter((y) => y !== b.code) : [...x, b.code]))} />
          <span className="font-mono text-[11px] text-muted">{b.code}</span><span className="truncate" translate="no">{b.name_th ?? b.name}</span>{sells(b) ? <span className="text-[10px] text-ok">●</span> : null}
        </label>))}</div>
      <div className="flex items-center gap-2 pt-1 border-t border-line">
        <span className="text-muted mr-auto">{picked.length ? L(`${picked.length} สาขา`, `${picked.length} branches`, `${picked.length} 家`) : L("ทุกสาขา", "All branches", "所有门店")}</span>
        <button onClick={onCancel} className="h-7 px-2.5 rounded-md border border-line">{L("ยกเลิก", "Cancel", "取消")}</button>
        <button onClick={() => onDone(picked.join(", "))} className="h-7 px-2.5 rounded-md bg-brand text-white">{L("ตกลง", "OK", "确定")}</button>
      </div>
    </div>
  );
}
/** เลือกสาขาสำหรับ "ใส่ทั้งคอลัมน์" */
function BranchInline({ value, branches, L, onChange }: { value: string; branches: BranchLite[]; L: (a: string, b: string, c: string) => string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const n = codesOf(value, branches).length;
  return (
    <span className="relative">
      <button onClick={() => setOpen(!open)} className="h-8 px-2 rounded-lg border border-line bg-surface inline-flex items-center gap-1">{n ? L(`${n} สาขา`, `${n} branches`, `${n} 家`) : L("ทุกสาขา", "All branches", "所有门店")}<ChevronDown size={12} /></button>
      {open ? <BranchPicker value={value} branches={branches} brandId={null} L={L} onDone={(v) => { onChange(v); setOpen(false); }} onCancel={() => setOpen(false)} /> : null}
    </span>
  );
}
