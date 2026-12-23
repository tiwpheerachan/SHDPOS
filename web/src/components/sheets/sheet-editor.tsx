"use client";
// =====================================================================
// ตัวแก้ชีตงาน (Excel ในแอป)
//   แถบเครื่องมือแบบ ribbon (หน้าแรก · แทรก · สูตร · ข้อมูล · มุมมอง) · แถบสูตร (ชื่อช่อง + fx + ช่วยเติมฟังก์ชัน/คำใบ้อาร์กิวเมนต์)
//   ตาราง (เรนเดอร์เฉพาะแถว/คอลัมน์ที่เห็น · ความสูงแถว/ซ่อน/กรอง/ตรึงแถว+คอลัมน์/ผสานเซลล์/รูปแบบ/จัดรูปแบบตามเงื่อนไข/ตรวจสอบข้อมูล)
//   แท็บชีต (ลากย้าย · สี · ซ่อน) · บันทึกอัตโนมัติ (กันชนกันด้วยเลขเวอร์ชัน) · ป้องกันชีต/โครงสร้างไฟล์ · แท็กคน @
//   คีย์ลัด: ลูกศร/Tab/Enter · Shift = ขยายช่วง · Ctrl+คลิก = เลือกหลายช่วง · Ctrl+ลูกศร = ไปสุดข้อมูล · F2/ดับเบิลคลิก/พิมพ์ = แก้
//            Ctrl+C/X/V · Ctrl+Alt+V วางแบบพิเศษ · Ctrl+Z/Y · Ctrl+D/R เติม · Ctrl+E Flash Fill · Ctrl+B/I/U/5 · Ctrl+1 จัดรูปแบบ
//            Ctrl+F/H ค้นหา/แทนที่ · Ctrl+G ไปที่ · Ctrl+Shift+L ตัวกรอง · Alt+= ผลรวม · Ctrl+` แสดงสูตร · Ctrl+; วันนี้ · Ctrl+9/0 ซ่อน
//            Ctrl+Enter ใส่ค่าทุกช่องที่เลือก · F4 สลับ $ ในสูตร · @ แท็กคน
// =====================================================================
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Download, Share2, Upload, History, Loader2, Check, AlertTriangle, Rows3, Columns3, Trash2, Plus, ClipboardCheck,
  ArrowDownAZ, ArrowUpZA, Lock, Copy, Scissors, ClipboardPaste, Eraser, ChevronDown, Pencil, CloudOff, FunctionSquare, EyeOff, Eye, Palette, Shield,
  Filter, Ruler, TableCellsMerge, ListChecks, Highlighter, Tags, AtSign, Group, ArrowLeft as MoveL, ArrowRight as MoveR, Paintbrush, ReceiptText, MessageCircle,
} from "lucide-react";
import type { BillRef } from "@/lib/sheets/table-types";
import { forgetPendingSheet, pendingSheet, type OpenData, type PendingSheet } from "@/lib/sheets-client";
import type { CollabInitial } from "@/lib/sheets/collab";
import { useSession } from "@/lib/store/session";
import { can as canPerm } from "@/lib/permissions";
import { openChat } from "@/lib/chat-store";
import { useI18n } from "@/lib/i18n/provider";
import { Button, EmptyState, Modal } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { ColumnMenu, ContextMenu, type CtxItem, type ColFilter } from "@/components/admin/xgrid";
import { Engine, FErr, FUNC_NAMES, displayCell, editText, shiftFormula, type Val } from "@/lib/sheets/formula";
import { addr, exampleRows, cellFromInput, colName, extent, parseAddr, parseRange, peopleText, rangeText, type Cell, type CellStyle, type CfRule, type NamedRange, type NumFmt, type Person, type Sheet, type Validation, type Workbook } from "@/lib/sheets/model";
import {
  addSheet, applyBorders, applyStyle, clearRects, deleteSheet, duplicateSheet, eachPos, expandToMerges, fill, findAll, flashFill, goSpecial, grab, group, merge, mergeRects, moveSheet, norm,
  pasteClip, pasteSpecial, patchStyle, removeDuplicates, renameSheet, replaceAll, replaceIn, setCells, setHidden, setNumFormat, setSheetProps, setSizes, shiftStructure, sortRange,
  textToColumns, toggleGroup, ungroup, unmerge, type BorderPreset, type ClipX, type FindOpts, type Hit, type PasteMode, type Rect, type SortKey,
} from "@/lib/sheets/ops";
import { exportXlsx, parseDelimited, safeFileName, saveBlob, tableStyler } from "@/lib/sheets/io";
import { FMT_CODE, adjustDecimals, fmtFromCode } from "@/lib/sheets/numfmt";
import { colTypeOf, filterStart, filterText as fText, manualHiddenCols, matchFilter } from "@/lib/sheets/filter";
import { checkValidation, describeValidation, listItems, makeCf, validationAt } from "@/lib/sheets/rules";
import { FN_DOCS, formulaContext } from "@/lib/sheets/funcdocs";
import dynamic from "next/dynamic";
import type { ShareState } from "@/components/sheets/share-dialog";
// ส่วนที่เปิดเมื่อกดเท่านั้น → แยกไฟล์ JS โหลดตอนใช้ (เปิดชีตเร็วขึ้น): แชร์/ประวัติ/นำไปใช้/ตรวจแม่แบบ/พรีวิว/AI/กฎช่อง
const lazy = <T,>(f: () => Promise<T>) => dynamic(f as never, { ssr: false }) as T;
const ShareDialog = lazy(() => import("@/components/sheets/share-dialog").then((m) => m.ShareDialog));
const HistoryDialog = lazy(() => import("@/components/sheets/share-dialog").then((m) => m.HistoryDialog));
const ApplyDialog = lazy(() => import("@/components/sheets/apply-dialog").then((m) => m.ApplyDialog));
const TemplateCheckDialog = lazy(() => import("@/components/sheets/template-check").then((m) => m.TemplateCheckDialog));
const TemplatePreview = lazy(() => import("@/components/sheets/template-preview").then((m) => m.TemplatePreview));
import type { Preview } from "@/lib/server/sheet-preview";
const SheetBillDrawer = lazy(() => import("@/components/sheets/sheet-bill-drawer").then((m) => m.SheetBillDrawer));
const HistoryPanel = lazy(() => import("@/components/sheets/history-panel").then((m) => m.HistoryPanel));
const AiPanel = lazy(() => import("@/components/sheets/ai-panel").then((m) => m.AiPanel));
import { useSheetCollab, type CollabPeer, type CollabStatus } from "@/lib/sheets/collab";
import { applyOps, diffToOps, isAxis, type CollabConflict, type Op } from "@/lib/sheets/collab-ops";
import { colExample, guardReasonText, readTplValue, resolveTemplate, serverApply, templateColumnMap, templateFingerprint, templateForSheet, templateGuard, templateRowCells, templateSheetsOf, templateTypeDefs, type T3 } from "@/lib/sheets/templates";
const SystemApplyDialog = lazy(() => import("@/components/sheets/system-apply-dialog").then((m) => m.SystemApplyDialog));
import { brandBranchToken, commissionBrandHint, suggestPlanCode } from "@/lib/commission/sheet";
import { CommissionGuideBar, TemplateExampleBar } from "@/components/sheets/commission-guide-bar";
import { kindExample, realizeRow, withoutExamples } from "@/lib/sheets/examples";
import { IssuesPanel, LookupPicker, PriceDiscPicker, ProductPicker, type IssueView, type LookupOpt } from "@/components/sheets/template-pickers";
import { registerPriceTypes } from "@/lib/pricing/rules";
import { Ribbon, ColorGrid, type RibbonTab } from "@/components/sheets/ribbon";
import {
  DedupeDialog, FindPanel, FormatDialog, FunctionsDialog, GotoDialog, GotoSpecialDialog, NamesDialog, PasteSpecialDialog, PeoplePicker, PeopleStack, PersonChip, ProtectDialog, SizeDialog, SortDialog,
  TableDialog, TextToColumnsDialog, ValidationAlert, type FindState, type FormatResult,
} from "@/components/sheets/sheet-dialogs";
const CfDialog = lazy(() => import("@/components/sheets/rule-dialogs").then((m) => m.CfDialog));
const ValidationDialog = lazy(() => import("@/components/sheets/rule-dialogs").then((m) => m.ValidationDialog));
import { ChartBox, DatePicker, isoToSerial, KIND_META, OptChip, PageSetupDialog, SelectPicker, TextPromptDialog, TimePicker, TypeDialog } from "@/components/sheets/typed-pickers";
import { PICKER_KINDS, TYPEAHEAD_KINDS, headerRowOf, nfOfKind, parseTyped, splitMulti, typeAt } from "@/lib/sheets/typed";
import { SourceBanner, useSheetSource, useSourceMarks } from "@/components/sheets/source-banner";
import type { TypeDef } from "@/lib/sheets/model";
import { SHEET_ADMIN_NAME, SHEET_HARD_CAP, SHEET_LIMIT_MIN, limitText, type LimitKind } from "@/lib/sheets/limits";

const ROW_H = 26, DEF_W = 104, OVER = 6;
type Pos = { r: number; c: number };
type Meta = { title: string; owner_name: string | null; mine: boolean; source: string | null; visibility: "private" | "team" | "people"; share_mode: "edit" | "view"; updated_by_name: string | null; updated_at: string; /** เพดานช่องของไฟล์ (0166 · lib/sheets/limits) */ limit?: { limit: number; kind: LimitKind } | null };
type Can = { edit: boolean; share: boolean; rename: boolean; delete: boolean; apply: boolean; limit_manage?: boolean };
/** จำนวนช่องต่ออ็อบเจกต์ช่อง (จำไว้ — ชีตที่ไม่ได้แก้ไม่ต้องนับใหม่) */
const cellsN = new WeakMap<object, number>();
const countCells = (w: Workbook) => w.sheets.reduce((a, x) => { let n = cellsN.get(x.cells); if (n == null) { n = Object.keys(x.cells).length; cellsN.set(x.cells, n); } return a + n; }, 0);
type Edit = { si: number; r: number; c: number; text: string; from: "cell" | "bar"; caret?: number };
type Dlg = "share" | "history" | "apply" | "tplcheck" | "preview" | "reconcile" | "funcs" | "format" | "sort" | "dedupe" | "t2c" | "goto" | "gotoSpecial" | "pasteSpecial" | "names" | "protect" | "protectWb" | "table" | "size" | "valid" | "cf" | "type" | "note" | "link" | "pageSetup" | "viewName";
type TPick = { kind: "date" | "time" | "datetime" | "select" | "multi" | "product" | "lookup" | "pricedisc"; r: number; c: number; x: number; y: number; q?: string };
/** ตัวเลือกจากระบบของชีตแม่แบบ (/api/admin/sheets/lookup) */
type Lookups = { commission_plans?: { code: string; name: string; brand: string | null; start: string; period: string; version: number; status: string }[]; commission_codes?: string[]; brand_groups?: { brand: string; codes: string[] }[]; branches: { code: string; name: string }[]; brands: string[]; categories: string[]; promos: string[]; price_types: { code: string; th: string; en: string; zh: string; color: string | null; builtin: boolean }[]; can_add_price_type: boolean; price_types_ready: boolean };
type LintState = { fp: string; issues: IssueView[]; counts: { error: number; warn: number; info: number }; sheet: string } | null;
type Mention = { r: number; c: number; x: number; y: number; q: string };

const CELL_STYLES: Record<string, CellStyle | null> = {
  normal: null, good: { bg: "#c6efce", fc: "#006100" }, bad: { bg: "#ffc7ce", fc: "#9c0006" }, neutral: { bg: "#ffeb9c", fc: "#9c5700" },
  title: { fs: 18, b: true, fc: "#1f3864" }, h1: { fs: 15, b: true, fc: "#1f3864", bb: { s: "thick", c: "#4472c4" } }, h2: { fs: 13, b: true, fc: "#1f3864", bb: { s: "medium", c: "#a9bce3" } },
  total: { b: true, bt: { s: "thin", c: "#4472c4" }, bb: { s: "double", c: "#4472c4" } }, input: { bg: "#ffcc99", fc: "#3f3f76", bt: { s: "thin", c: "#7f7f7f" }, bb: { s: "thin", c: "#7f7f7f" }, bl: { s: "thin", c: "#7f7f7f" }, br: { s: "thin", c: "#7f7f7f" } },
  output: { bg: "#f2f2f2", fc: "#3f3f3f", b: true, bt: { s: "thin", c: "#3f3f3f" }, bb: { s: "thin", c: "#3f3f3f" }, bl: { s: "thin", c: "#3f3f3f" }, br: { s: "thin", c: "#3f3f3f" } },
  note: { bg: "#ffffcc", bt: { s: "thin", c: "#b2b2b2" }, bb: { s: "thin", c: "#b2b2b2" }, bl: { s: "thin", c: "#b2b2b2" }, br: { s: "thin", c: "#b2b2b2" } }, warn: { fc: "#ff0000" },
};
const BORDER_CSS: Record<string, string> = { thin: "1px solid", medium: "2px solid", thick: "3px solid", dashed: "1px dashed", dotted: "1px dotted", double: "3px double" };
async function hashPw(pw: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`shd-sheet:${pw}`));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const inR = (g: Rect, r: number, c: number) => r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2;

export function SheetEditor({ id }: { id: string }) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const sp = useSearchParams();
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [can, setCan] = useState<Can>({ edit: false, share: false, rename: false, delete: false, apply: false });
  const [share, setShare] = useState<ShareState>({ visibility: "private", share_mode: "edit", shared: [], groups: [] });
  const [wb, setWb] = useState<Workbook | null>(null);
  const [si, setSi] = useState(0);
  const [sel, setSel] = useState<{ a: Pos; b: Pos }>({ a: { r: 0, c: 0 }, b: { r: 0, c: 0 } });
  const [extra, setExtra] = useState<Rect[]>([]);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [dirty, setDirty] = useState(false), [saving, setSaving] = useState(false), [savedAt, setSavedAt] = useState<Date | null>(null), [saveErr, setSaveErr] = useState("");
  const [conflict, setConflict] = useState<{ version: number; by: string | null; at: string } | null>(null);
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [dlgArg, setDlgArg] = useState<unknown>(null);
  const [colMenu, setColMenu] = useState<{ x: number; y: number; c: number } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; items: CtxItem[] } | null>(null);
  const [ctxReq, setCtxReq] = useState<{ x: number; y: number; kind: "cell" | "row" | "col"; c?: number } | null>(null);
  const [tabEdit, setTabEdit] = useState<{ i: number; name: string } | null>(null);
  const [tabColor, setTabColor] = useState<{ i: number; x: number; y: number } | null>(null);
  const [dragTab, setDragTab] = useState<number | null>(null);
  const [titleEdit, setTitleEdit] = useState<string | null>(null);
  const [fillTo, setFillTo] = useState<Pos | null>(null);
  const [scroll, setScroll] = useState({ top: 0, left: 0, h: 600, w: 1000 });
  const [rtab, setRtab] = useState<RibbonTab>("home");
  const [painter, setPainter] = useState<{ cells: (Cell | null)[][]; keep: boolean } | null>(null);
  const [showF, setShowF] = useState(false), [circles, setCircles] = useState(false), [recalc, setRecalc] = useState(0);
  const [find, setFind] = useState<{ mode: "find" | "replace"; hits: Hit[] | null; at: number } | null>(null);
  const [valErr, setValErr] = useState<{ style: "stop" | "warning" | "information"; title: string; msg: string; next: Workbook; move: Pos | null } | null>(null);
  const [mention, setMention] = useState<Mention | null>(null);
  // เปิดบิลจากช่องเลขบิล (ชีตที่สร้างจากรายงาน) — drawer ในหน้า ไม่ออกจากชีต
  const [billOpen, setBillOpen] = useState<{ no: string; ref: BillRef } | null>(null);
  const { employee: me } = useSession();
  // POS = ที่มาของบิล (sales.trace) · Lark = ยอดขาย (sales.view) · ไม่มีข้อมูลพนักงานในเครื่อง = ให้เซิร์ฟเวอร์ตัดสิน
  const canOpenBill = (ref: BillRef | undefined) => !!ref && (!me || canPerm(me, ref.s === "lark" ? "sales.view" : "sales.trace"));
  const [ac, setAc] = useState({ i: 0, hidden: false });
  const [tp, setTp] = useState<TPick | null>(null);
  const [showHead, setShowHead] = useState(true), [showBar, setShowBar] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const RN_W = showHead ? 48 : 0, HEAD_H = showHead ? 26 : 0;
  const [, bump] = useState(0);
  const versionRef = useRef(1), wbRef = useRef<Workbook | null>(null), savingRef = useRef(false), pendingRef = useRef(false);
  const undoRef = useRef<Workbook[]>([]), redoRef = useRef<Workbook[]>([]);
  const clipRef = useRef<{ tsv: string; clip: ClipX; cut?: { si: number; rect: Rect } } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null), dragRef = useRef<"sel" | "fill" | null>(null);
  const cellInputRef = useRef<HTMLInputElement>(null), barInputRef = useRef<HTMLInputElement>(null);
  wbRef.current = wb;
  // ── แก้พร้อมกันหลายคน (lib/sheets/collab) ──
  //   shownRef = ข้อมูลที่หน้าจอรอบนี้ใช้สร้างการแก้ (ฐานของส่วนต่าง — กันย้อนงานคนอื่นที่เพิ่งเข้ามาระหว่างรอบ)
  const shownRef = useRef<Workbook | null>(null); shownRef.current = wb;
  const [aiOpen, setAiOpen] = useState(false), [aiCells, setAiCells] = useState<Set<string> | null>(null), [structBusy, setStructBusy] = useState(false);
  const [lk, setLk] = useState<Lookups | null>(null);
  const [lint, setLint] = useState<LintState>(null), [lintBusy, setLintBusy] = useState(false), [lintErr, setLintErr] = useState(""), [issuesOpen, setIssuesOpen] = useState(false);

  // ── โหลด ────────────────────────────────────────────────────
  //   ข้อมูลเริ่มต้นของโหมดแก้พร้อมกัน (มากับ GET ?id หรือคำตอบตอนสร้าง) — ใช้ครั้งเดียว ไม่ต้องโหลดทั้งไฟล์ซ้ำ
  const seedRef = useRef<CollabInitial | null>(null);
  const applyLoaded = useCallback((j: OpenData) => {
    const s = j.sheet as Record<string, unknown> & Meta & { version: number; data?: unknown };
    setMeta({ title: s.title, owner_name: s.owner_name, mine: s.mine, source: s.source, visibility: s.visibility, share_mode: s.share_mode, updated_by_name: s.updated_by_name, updated_at: s.updated_at, limit: (s.limit as Meta["limit"]) ?? null });
    setCan(j.can as Can);
    setShare({ visibility: s.visibility, share_mode: s.share_mode, shared: j.shared ?? [], groups: j.groups ?? [] });
    const data = s.data as Workbook;
    const view = data?.sheets?.length ? data : { sheets: [{ name: "Sheet1", cells: {}, rows: 100, cols: 26 }] };
    setWb(view);
    seedRef.current = j.collab ? { data: view, seq: j.collab.seq, version: j.collab.version, template: j.collab.template as CollabInitial["template"], access: j.collab.access, can_ai: j.collab.can_ai } : null;
    versionRef.current = s.version; setSavedAt(new Date(s.updated_at)); setDirty(false); setConflict(null);
    undoRef.current = []; redoRef.current = [];
    setSi((x) => { const n = data?.sheets?.length ?? 1; const i = Math.min(x, Math.max(0, n - 1)); if (data?.sheets?.[i]?.hidden) { const v = data.sheets.findIndex((q) => !q.hidden); return v < 0 ? 0 : v; } return i; });
  }, []);
  const load = useCallback(async () => {
    setLoadErr(null);
    try {
      const r = await fetch(`/api/admin/sheets?id=${id}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || String(r.status));
      applyLoaded(j as OpenData);
    } catch (e) { setLoadErr(e instanceof Error ? e.message : String(e)); }
  }, [id, applyLoaded]);
  // ไฟล์ที่เพิ่งสร้างจากรายงาน (lib/sheets-client): แสดงข้อมูลในเครื่องทันที "กำลังบันทึก…" (ยังแก้ไม่ได้) → บันทึกเสร็จ = ใช้ชีตที่ตรวจลายนิ้วมือแล้ว
  //   (ไม่ตรง/ไม่มี = โหลดจากเซิร์ฟเวอร์) · ไม่สำเร็จ = ปุ่มลองอีกครั้ง · ระหว่างบันทึกปิดแท็บ = เบราว์เซอร์ถามก่อน
  const [pend, setPend] = useState<PendingSheet | null>(null), [pendErr, setPendErr] = useState<string | null>(null);
  const watchPending = useCallback((p: PendingSheet) => {
    setPend(p); setPendErr(null);
    const mine = p.promise;
    mine.then((res) => {
      if (p.promise !== mine) return;
      performance.mark("sheet-open:saved");
      forgetPendingSheet(p.id);
      if (res.open) applyLoaded(res.open); else void load();
      setPend(null);
    }, (e: unknown) => { if (p.promise === mine) setPendErr(e instanceof Error ? e.message : String(e)); });
  }, [applyLoaded, load]);
  useEffect(() => {
    const p = pendingSheet(id);
    if (!p) { void load(); return; }
    let dead = false;
    watchPending(p);
    void p.localReady.then((local) => {
      if (dead || !pendingSheet(id)) return; // บันทึกเสร็จก่อนแล้ว — ใช้ผลที่ตรวจแล้ว
      setMeta({ title: p.title, owner_name: null, mine: true, source: null, visibility: "private", share_mode: "edit", updated_by_name: null, updated_at: new Date(p.startedAt).toISOString() });
      setWb(local);
    });
    return () => { dead = true; };
  }, [id, load, watchPending]);
  useEffect(() => {
    if (!pend) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pend]);
  const collab = useSheetCollab(meta && !pend ? id : null, {
    initial: () => { const x = seedRef.current; seedRef.current = null; return x; },
    onChange: (view, info) => {
      // งานของคนอื่น → ปรับภาพใน undo/redo ให้มีงานนั้นด้วย (ย้อนแล้วไม่ลบงานคนอื่น)
      const others = (info.others ?? []).flatMap((e) => e.ops);
      if (others.length) { undoRef.current = undoRef.current.map((w) => applyOps(w, others)); redoRef.current = redoRef.current.map((w) => applyOps(w, others)); }
      if (info.reason === "resync") { undoRef.current = []; redoRef.current = []; }
      if (info.reason !== "remote") setStructBusy(false);
      wbRef.current = view; setWb(view); setDirty(false);
      setSi((x) => Math.min(x, Math.max(0, view.sheets.length - 1)));
    },
    onConflict: (items: CollabConflict[]) => {
      const cell = items.filter((x) => x.kind === "cell"), rej = items.filter((x) => x.kind === "rejected"), dropped = items.filter((x) => x.kind === "dropped");
      if (cell.length) toast.push({ tone: "warn", title: L(`ช่อง ${cell.slice(0, 3).map((x) => x.kind === "cell" ? x.a : "").join(", ")} มีคนแก้พร้อมกัน — ใช้ค่าของคุณ (ดูค่าเดิมในประวัติ)`, `${cell.length} cell(s) were edited by someone else at the same time — your value was kept (see history)`, `${cell.length} 个单元格被他人同时修改 — 保留了您的值（见历史）`) });
      if (rej.length) { const r = rej[0]; toast.push({ tone: "warn", title: r.kind === "rejected" ? L(guardReasonText(r.reason).th, guardReasonText(r.reason).en, guardReasonText(r.reason).zh) : "" }); }
      if (dropped.length) toast.push({ tone: "info", title: L(`การแก้ ${dropped.length} รายการถูกยกเลิก เพราะแถว/คอลัมน์/ชีตถูกลบโดยคนอื่น`, `${dropped.length} edit(s) were dropped because the row/column/sheet was deleted by someone else`, `${dropped.length} 项修改因行/列/表被他人删除而取消`) });
    },
    onError: (msg, data) => toast.push({ tone: "warn", title: limitMsg(data) ?? msg }),
  });
  // ใช้โหมดแก้พร้อมกันเมื่อเชื่อมได้ (0148) — ไม่ได้ → บันทึกทั้งไฟล์แบบเดิม
  const live = collab.ready && collab.status !== "error";
  const liveRef = useRef(false); liveRef.current = live;
  const tplDef = resolveTemplate(collab.template);
  const tplSi = collab.template && wb ? wb.sheets.findIndex((x) => x.name === collab.template!.sheet) : -1;
  const tplGuard = useMemo(() => { const b = collab.template, t = resolveTemplate(b); return t && b ? templateGuard(t, b) : null; }, [collab.template]);
  // พรีวิว "ปัจจุบัน vs หลังแก้": ลายนิ้วมือข้อมูลแม่แบบในเครื่อง (พรีวิวสด = ตรงกับที่เซิร์ฟเวอร์คำนวณ) · พรีวิวที่ใช้ตอนนำไปใช้ (ไว้เทียบหลังบันทึก)
  const tplFp = useMemo(() => (collab.template && tplDef && wb ? templateFingerprint(wb, tplDef, collab.template) : null), [wb, tplDef, collab.template]);
  const [appliedPv, setAppliedPv] = useState<Preview | null>(null);
  // ── ชนิดช่องของแม่แบบ (ซ้อนทับตอนเปิด — ไม่แก้ค่าในช่อง/ไม่บันทึกอะไร): ตัวเลือกสินค้า · ปฏิทิน · dropdown จากระบบ · ราคา/ส่วนลด · ระบบเติมให้ ──
  const tplLang = useMemo<"th" | "en" | "zh">(() => {
    const t = tplDef, s0 = collab.template && wb ? wb.sheets.find((x) => x.name === collab.template!.sheet) : null;
    if (!t || !s0) return "th";
    const h = String(s0.cells[addr(t.headerRow, 0)]?.v ?? ""), h1 = String(s0.cells[addr(t.headerRow, 1)]?.v ?? "");
    return t.columns[1] && h1 === t.columns[1].en ? "en" : t.columns[1] && h1 === t.columns[1].zh ? "zh" : (void h, "th");
  }, [tplDef, collab.template, wb]);
  const tplTypes = useMemo(() => (tplDef ? templateTypeDefs(tplDef, tplLang) : null), [tplDef, tplLang]);
  useEffect(() => {
    if (!collab.template) return;
    let dead = false;
    void fetch("/api/admin/sheets/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "lists", template: collab.template.id }) }).then((r) => r.json()).then((j) => {
      if (dead || !j || j.error) return;
      registerPriceTypes((j.price_types ?? []).filter((x: { builtin: boolean }) => !x.builtin).map((x: { code: string; th: string; en: string; zh: string; color: string | null }) => ({ code: x.code, th: x.th, en: x.en, zh: x.zh, color: x.color })));
      setLk(j as Lookups);
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [collab.template]);
  /** ตัวเลือกของ lookup ตามที่มา (สาขา = รหัส · ประเภทราคา = ป้ายภาษาของไฟล์ · กลุ่มของแถม = ค่าที่มีในคอลัมน์) */
  const lookupOpts = useCallback((d: TypeDef, c: number): LookupOpt[] => {
    if (!lk && d.src !== "gift_group") return [];
    switch (d.src) {
      // สาขา + “ทุกสาขา” + “<แบรนด์> ทุกสาขา” (ให้ค่าพวกนี้ไม่ถูกมองว่าผิดตัวเลือก)
      case "branch": return tplDef?.id !== "commission" ? lk!.branches.map((b) => ({ v: b.code, label: b.name })) : [{ v: "ทุกสาขา" }, ...(lk!.brand_groups ?? []).map((g) => ({ v: brandBranchToken(g.brand, tplLang), label: `${g.codes.length}` })), ...lk!.branches.map((b) => ({ v: b.code, label: b.name }))];
      case "brand": return lk!.brands.map((v) => ({ v }));
      case "category": return lk!.categories.map((v) => ({ v }));
      case "promo": return lk!.promos.map((v) => ({ v }));
      case "price_type": return lk!.price_types.map((x) => ({ v: x[tplLang] || x.th, label: x.builtin ? undefined : x.code, ...(x.color ? { c: x.color } : {}) }));
      case "plan_code": return (lk!.commission_plans ?? []).map((p) => ({ v: p.code, label: `${p.name} · ${p.brand ?? "—"} · ${p.start.slice(0, 7)} · v${p.version}` }));
      case "gift_group": { const s0 = wb?.sheets.find((x) => x.name === collab.template?.sheet); const set = new Set<string>(); for (const [k, cell] of Object.entries(s0?.cells ?? {})) { const p = parseAddr(k); if (p && p.c === c && p.r > (tplDef?.headerRow ?? 0) && typeof cell.v === "string" && cell.v.trim()) set.add(cell.v.trim()); } return [...set].sort().map((v) => ({ v })); }
    }
    return [];
  }, [lk, tplLang, wb, collab.template, tplDef]);
  /** ชนิดของช่อง: ชีตแม่แบบใช้ชนิดตามแม่แบบก่อน (ไฟล์เก่าก็ได้ตัวเลือกใหม่ทันที) · ชีตอื่นใช้ที่ตั้งเอง */
  const typeAtX = useCallback((s0: Sheet, r: number, c: number): TypeDef | undefined => {
    // แม่แบบหลายชีต (แผนค่าคอม): ชีตเพิ่มใช้ชนิดช่องของส่วนนั้น
    const part = tplDef?.parts?.length && collab.template && s0.name !== collab.template.sheet ? templateForSheet(wb, tplDef, collab.template, s0.name) : null;
    if (part && c < part.t.columns.length) {
      if (r <= part.t.headerRow) return undefined;
      const d = templateTypeDefs(part.t, tplLang)[c]; if (!d) return undefined;
      return d.t === "lookup" ? { ...d, opts: lookupOpts(d, c).map((o) => ({ v: o.v, ...(o.c ? { c: o.c } : {}) })) } : d;
    }
    if (tplTypes && tplDef && collab.template && s0.name === collab.template.sheet && c < tplDef.columns.length) {
      if (r <= tplDef.headerRow) return undefined;
      const d = tplTypes[c]; if (!d) return undefined;
      return d.t === "lookup" ? { ...d, opts: lookupOpts(d, c).map((o) => ({ v: o.v, ...(o.c ? { c: o.c } : {}) })) } : d;
    }
    return typeAt(s0, r, c);
  }, [tplTypes, tplDef, collab.template, lookupOpts, wb, tplLang]);
  // ── ตรวจปัญหา/คำผิด (เซิร์ฟเวอร์ · ตามสิทธิ์) หลังข้อมูลถูกบันทึก → เครื่องหมายแดง/เหลืองในช่อง + แผง "ปัญหา" ──
  const lintSeq = useRef(0), lintRetry = useRef(0);
  const runLint = useCallback(async (force = false) => {
    if (!collab.template || !tplFp) return;
    const my = ++lintSeq.current; setLintBusy(true); setLintErr("");
    try {
      const r = await fetch("/api/admin/sheets/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lint", id, lang: locale, fp: tplFp }) });
      const j = await r.json().catch(() => ({}));
      if (my !== lintSeq.current) return;
      if (r.status === 409 && j.stale) { if (lintRetry.current++ < 6) setTimeout(() => { if (my === lintSeq.current) void runLint(force); }, 1500); return; }
      if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
      lintRetry.current = 0;
      setLint({ fp: j.fp, issues: j.issues ?? [], counts: j.counts ?? { error: 0, warn: 0, info: 0 }, sheet: j.sheet });
    } catch (e) { if (my === lintSeq.current) setLintErr(e instanceof Error ? e.message : String(e)); }
    finally { if (my === lintSeq.current) setLintBusy(false); }
  }, [collab.template, tplFp, id, locale]);
  const lintPending = live ? collab.pending : dirty ? 1 : 0;
  useEffect(() => {
    if (!collab.template || !tplFp || lintPending || lint?.fp === tplFp) return;
    // ตรวจปัญหาตอนเบราว์เซอร์ว่าง (ไม่แย่งเวลาตอนเปิดไฟล์/พิมพ์)
    let idle = 0; const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void });
    const tm = setTimeout(() => { if (ric.requestIdleCallback) idle = ric.requestIdleCallback(() => void runLint(), { timeout: 2000 }); else void runLint(); }, 900);
    return () => { clearTimeout(tm); if (idle && ric.cancelIdleCallback) ric.cancelIdleCallback(idle); };
  }, [tplFp, lintPending, collab.template]); // eslint-disable-line react-hooks/exhaustive-deps
  const lintAt = useMemo(() => {
    const curName = wb?.sheets[si]?.name;
    if (!lint || !wb || !curName) return null;
    const mine = lint.issues.filter((i) => (i.sheet ?? lint.sheet) === curName);
    if (!mine.length && curName !== lint.sheet) return null;
    const tx = (t: T3) => (locale === "en" ? t.en : locale === "zh" ? t.zh : t.th);
    const rank = { error: 0, warn: 1, info: 2 } as const;
    const m = new Map<string, { level: IssueView["level"]; text: string }>();
    for (const i of mine) { const o = m.get(i.cell); if (!o) m.set(i.cell, { level: i.level, text: tx(i.msg) }); else m.set(i.cell, { level: rank[i.level] < rank[o.level] ? i.level : o.level, text: `${o.text}\n${tx(i.msg)}` }); }
    return m;
  }, [lint, wb, si, locale]);
  useEffect(() => { if (sp.get("truncated")) toast.push({ tone: "warn", title: L("เปิดเฉพาะแถวแรก — ข้อมูลเกินเพดานของชีต (ต้องการครบทุกแถว: ดาวน์โหลดไฟล์ Excel จากหน้ารายงาน)", "Only the first rows were opened — the data is over the sheet limit (download the Excel file from the report for every row)", "仅打开了前面的行 — 数据超出工作表上限（需要全部行请在报表页下载 Excel）") }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sh: Sheet | null = wb?.sheets[si] ?? null;
  const eng = useMemo(() => (wb ? new Engine(wb) : null), [wb, recalc]); // eslint-disable-line react-hooks/exhaustive-deps
  const ex = useMemo(() => (sh ? extent(sh) : { rows: 0, cols: 0 }), [sh]);
  const rows = Math.max(sh?.rows ?? 100, ex.rows + 1), cols = Math.max(sh?.cols ?? 26, ex.cols);
  const fr = Math.min(sh?.frozen ?? 0, rows), fcN = Math.min(sh?.frozenCols ?? 0, cols);
  const filters = sh?.filters ?? {};
  const filterOn = Object.keys(filters).length > 0;
  const af = sh?.autoFilter;
  const fStart = sh ? filterStart(sh) : 0;
  const hid = useMemo(() => (eng && sh ? eng.hiddenOf(si) : null), [eng, sh, si]);
  const hiddenR = useMemo(() => { const s = new Set<number>(); hid?.filtered.forEach((r) => s.add(r)); hid?.manual.forEach((r) => s.add(r)); return s; }, [hid]);
  const hiddenC = useMemo(() => (sh ? manualHiddenCols(sh) : new Set<number>()), [sh]);
  const rh = useCallback((r: number) => (hiddenR.has(r) ? 0 : sh?.rowHeights?.[r] ?? ROW_H), [hiddenR, sh]);
  const cw = useCallback((c: number) => (hiddenC.has(c) ? 0 : sh?.colWidths?.[c] ?? DEF_W), [sh, hiddenC]);
  const colLeft = useMemo(() => { const a = [0]; for (let c = 0; c < cols; c++) a.push(a[c] + cw(c)); return a; }, [cols, cw]);
  const frozenW = colLeft[fcN];
  const lay = useMemo(() => {
    const frozenRows: number[] = [], frozenTop: number[] = []; let fh = 0;
    for (let r = 0; r < fr; r++) { if (hiddenR.has(r)) continue; frozenRows.push(r); frozenTop.push(fh); fh += rh(r); }
    const vis: number[] = []; for (let r = fr; r < rows; r++) if (!hiddenR.has(r)) vis.push(r);
    const tops = new Float64Array(vis.length + 1); for (let i = 0; i < vis.length; i++) tops[i + 1] = tops[i] + rh(vis[i]);
    const posOf = new Int32Array(rows).fill(-1); vis.forEach((r, i) => { posOf[r] = i; });
    return { frozenRows, frozenTop, frozenH: fh, vis, tops, posOf };
  }, [fr, rows, hiddenR, rh]);
  const merges = useMemo(() => (sh ? mergeRects(sh) : []), [sh]);
  const coverMap = useMemo(() => { const m = new Map<number, Rect>(); for (const g of merges) { if ((g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 20_000) continue; for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) m.set(r * 256 + c, g); } return m; }, [merges]);
  const mergeAt = useCallback((r: number, c: number) => coverMap.get(r * 256 + c), [coverMap]);
  const cfAt = useMemo(() => (eng && sh ? makeCf(eng, si) : null), [eng, sh, si]);
  const tableAt = useMemo(() => (sh ? tableStyler(sh) : null), [sh]);
  const prot = sh?.protect, wbProt = !!wb?.protect?.structure;
  const Z = (sh?.zoom ?? 100) / 100;

  const cellText = useCallback((r: number, c: number): string => { if (!eng || !sh) return ""; return displayCell(eng.value(si, r, c), sh.cells[addr(r, c)]).text; }, [eng, sh, si]);
  const filterTextOf = useCallback((r: number, c: number) => (eng ? fText(eng, si, r, c) : ""), [eng, si]);
  const colType = useCallback((c: number) => (sh ? colTypeOf(sh, c, fStart) : "text"), [sh, fStart]);

  // ── ขนาดหน้าต่าง / เลื่อน ──────────────────────────────────────
  useLayoutEffect(() => {
    const el = gridRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setScroll((s) => ({ ...s, h: el.clientHeight, w: el.clientWidth })));
    ro.observe(el); setScroll({ top: el.scrollTop, left: el.scrollLeft, h: el.clientHeight, w: el.clientWidth });
    return () => ro.disconnect();
  }, [wb != null]); // eslint-disable-line react-hooks/exhaustive-deps
  const bsearch = (t: number) => { const a = lay.tops; let lo = 0, hi = lay.vis.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m + 1] <= t) lo = m + 1; else hi = m; } return lo; };
  const first = Math.max(0, bsearch(scroll.top / Z) - OVER), last = Math.min(lay.vis.length - 1, bsearch((scroll.top + scroll.h) / Z) + OVER);
  const visCols: number[] = [];
  for (let c = fcN; c < cols; c++) { if (!cw(c)) continue; if (colLeft[c + 1] < scroll.left / Z + frozenW - 60) continue; if (colLeft[c] > (scroll.left + scroll.w) / Z + 60) break; visCols.push(c); }
  const frozenCols: number[] = []; for (let c = 0; c < fcN; c++) if (cw(c)) frozenCols.push(c);

  const ensureVisible = useCallback((p: Pos) => {
    const el = gridRef.current; if (!el) return;
    const i = p.r < fr ? -1 : lay.posOf[p.r] ?? -1;
    const st = el.scrollTop / Z, sl = el.scrollLeft / Z;
    if (i >= 0) {
      const top = lay.tops[i], h = lay.tops[i + 1] - top, viewH = el.clientHeight / Z - HEAD_H - lay.frozenH;
      if (top < st) el.scrollTop = top * Z; else if (top + h > st + viewH) el.scrollTop = (top + h - viewH) * Z;
    }
    if (p.c >= fcN) {
      const l = colLeft[p.c] - frozenW, r = colLeft[p.c + 1], viewW = el.clientWidth / Z - RN_W;
      if (l < sl) el.scrollLeft = l * Z; else if (r > sl + viewW) el.scrollLeft = (r - viewW) * Z;
    }
  }, [lay, colLeft, fr, fcN, frozenW, Z, HEAD_H, RN_W]);

  // ── แก้ข้อมูล / undo ─────────────────────────────────────────
  /** ขั้นย้อนกลับสูงสุด — 100 ขั้น · ชีตใหญ่ลดลงให้หน่วยความจำรวมไม่เกินราว 3 ล้านช่อง (อย่างน้อย 5 ขั้น) */
  const undoMax = (w: Workbook) => { const n = w.sheets.reduce((a, x) => a + Object.keys(x.cells).length, 0); return Math.max(5, Math.min(100, Math.floor(3_000_000 / Math.max(1, n)))); };
  /** โหมดแก้พร้อมกัน: ตรวจแม่แบบ → ส่งคำสั่ง → แสดงผลจากสถานะ collab (ไม่ทับงานคนอื่นที่เพิ่งเข้ามา) · false = ถูกปฏิเสธ */
  const pushLive = (ops: Op[]): boolean => {
    if (!ops.length) return true;
    if (tplGuard) { const w = wbRef.current!; for (const o of ops) { const why = tplGuard(o, w); if (why) { const t = guardReasonText(why); toast.push({ tone: "warn", title: L(t.th, t.en, t.zh) }); return false; } } }
    const axis = ops.filter(isAxis), rest = ops.filter((o) => !isAxis(o));
    if (rest.length) collab.sendOps(rest);
    for (const o of axis) { collab.structural(o); setStructBusy(true); }
    const v = collab.view(); if (v) { wbRef.current = v; setWb(v); }
    return true;
  };
  /** op = คำสั่งโครงสร้างที่ตั้งใจ (แทรก/ลบแถว-คอลัมน์, เปลี่ยนชื่อชีต) — ในโหมดแก้พร้อมกันส่งคำสั่งนี้แทนส่วนต่าง */
  const commit = useCallback((next: Workbook, opts: { local?: boolean; op?: Op } = {}) => {
    const cur = wbRef.current; if (!cur || next === cur) return;
    if (!can.edit && !opts.local) return;
    if (liveRef.current && can.edit && !opts.local) {
      if (structBusyRef.current) { toast.push({ tone: "info", title: L("รอสักครู่ — กำลังแทรก/ลบแถวให้ทุกคน", "One moment — syncing the row/column change", "请稍候 — 正在同步行/列更改") }); return; }
      const ops = opts.op ? [opts.op] : diffToOps(shownRef.current ?? cur, next);
      if (!pushLiveRef.current(ops)) return;
      undoRef.current.push(cur); while (undoRef.current.length > undoMax(cur)) undoRef.current.shift();
      redoRef.current = [];
      return;
    }
    undoRef.current.push(cur); while (undoRef.current.length > undoMax(cur)) undoRef.current.shift();
    redoRef.current = [];
    wbRef.current = next; setWb(next);
    if (can.edit) { setDirty(true); setSaveErr(""); }
  }, [can.edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const structBusyRef = useRef(false); structBusyRef.current = structBusy;
  const pushLiveRef = useRef(pushLive); pushLiveRef.current = pushLive;
  const undo = () => { const p = undoRef.current.pop(); if (!p || !wb) return; redoRef.current.push(wb); if (live && can.edit) pushLive(diffToOps(wb, p)); else { setWb(p); if (can.edit) setDirty(true); } bump((x) => x + 1); };
  const redo = () => { const n = redoRef.current.pop(); if (!n || !wb) return; undoRef.current.push(wb); if (live && can.edit) pushLive(diffToOps(wb, n)); else { setWb(n); if (can.edit) setDirty(true); } bump((x) => x + 1); };

  // ── เพดานจำนวนช่อง (0166 · lib/sheets/limits) ──────────────────
  /** คำตอบ 413 {code:"cell_limit", msg} → ข้อความตามภาษา · ไม่ใช่ = null */
  function limitMsg(j: unknown): string | null {
    const x = j as { code?: unknown; msg?: { th: string; en: string; zh: string } } | null | undefined;
    return x && x.code === "cell_limit" && x.msg ? L(x.msg.th, x.msg.en, x.msg.zh) : null;
  }
  /** ผู้มีสิทธิ์ sheet.limit_manage: ขยาย/ตั้งเพดานของไฟล์นี้ (ว่าง = กลับไปใช้ค่าเริ่ม) */
  async function manageLimit() {
    if (!meta?.limit) return;
    const t = window.prompt(L(`เพดานจำนวนช่องของไฟล์นี้ (${SHEET_LIMIT_MIN.toLocaleString()} – ${SHEET_HARD_CAP.toLocaleString()} · เว้นว่าง = ค่าเริ่ม)`, `Cell limit for this file (${SHEET_LIMIT_MIN.toLocaleString()} – ${SHEET_HARD_CAP.toLocaleString()} · blank = default)`, `此文件的单元格上限（${SHEET_LIMIT_MIN.toLocaleString()} – ${SHEET_HARD_CAP.toLocaleString()} · 留空 = 默认）`), meta.limit.kind === "custom" ? String(meta.limit.limit) : "");
    if (t == null) return;
    const v = t.replace(/[,\s]/g, "");
    const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_limit", id, limit: v === "" ? null : Number(v) }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast.push({ tone: "danger", title: j.error ?? String(r.status) }); return; }
    setMeta((m) => (m ? { ...m, limit: j.limit } : m));
    toast.push({ tone: "ok", title: L(`ตั้งเพดานเป็น ${Number(j.limit?.limit ?? 0).toLocaleString()} ช่องแล้ว`, `Limit set to ${Number(j.limit?.limit ?? 0).toLocaleString()} cells`, `上限已设为 ${Number(j.limit?.limit ?? 0).toLocaleString()} 个单元格`) });
  }

  // ── บันทึกอัตโนมัติ ─────────────────────────────────────────
  const save = useCallback(async () => {
    if (savingRef.current) { pendingRef.current = true; return; }
    const snap = wbRef.current; if (!snap) return;
    savingRef.current = true; setSaving(true);
    try {
      const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", id, version: versionRef.current, data: snap }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409) { setConflict({ version: j.current?.version, by: j.current?.updated_by_name ?? null, at: j.current?.updated_at }); return; }
      if (!r.ok) throw Error(limitMsg(j) ?? (j.error || String(r.status)));
      versionRef.current = j.version; setSavedAt(new Date(j.saved_at)); setSaveErr("");
      if (wbRef.current === snap) setDirty(false);
    } catch (e) { setSaveErr(e instanceof Error ? e.message : String(e)); }
    finally {
      savingRef.current = false; setSaving(false);
      if (pendingRef.current) { pendingRef.current = false; setTimeout(() => void save(), 50); }
    }
  }, [id]);
  useEffect(() => {
    if (!dirty || conflict || !can.edit || live) return; // โหมดแก้พร้อมกัน: บันทึกเป็นคำสั่งย่อยผ่าน collab แทน
    const t = setTimeout(() => void save(), saveErr ? 5000 : 1200);
    return () => clearTimeout(t);
  }, [wb, dirty, conflict, can.edit, save, saveErr, live]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (live ? collab.pending > 0 : dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [dirty, live, collab.pending]);

  // ── การเลือก ────────────────────────────────────────────────
  const rect0 = norm(sel.a, sel.b);
  const rect = sh && merges.length ? expandToMerges(sh, rect0) : rect0;
  const active = sel.b;
  const allRects = (): Rect[] => [rect, ...extra];
  // ตำแหน่งของฉันให้คนอื่นเห็น (กรอบสี + "กำลังแก้ B5") — ส่งแบบหน่วงใน collab
  const curSheetName = wb?.sheets[si]?.name ?? null;
  useEffect(() => {
    if (!curSheetName) return;
    const one = rect.r1 === rect.r2 && rect.c1 === rect.c2;
    collab.setCursor({ sheet: curSheetName, cell: addr(active.r, active.c), range: one ? null : rangeText(rect), editing: !!edit });
  }, [curSheetName, active.r, active.c, rect.r1, rect.c1, rect.r2, rect.c2, !!edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const select = (p: Pos, extend = false) => { setSel((s) => (extend ? { a: s.a, b: p } : { a: p, b: p })); if (!extend) setExtra([]); ensureVisible(p); };

  // ── การป้องกัน ───────────────────────────────────────────────
  const deny = (msg: string) => { toast.push({ tone: "warn", title: msg }); return false; };
  const lockedMsg = L("ช่องนี้ถูกล็อก — ชีตถูกป้องกันอยู่ (มุมมอง → เลิกป้องกันชีต)", "This cell is locked — the sheet is protected (View → Unprotect sheet)", "单元格已锁定 — 工作表受保护（视图 → 撤销保护）");
  const canEditCells = (rs: Rect[]): boolean => {
    if (!can.edit) return false;
    if (!prot || !sh) return true;
    for (const g of rs) if ((g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 20_000) return deny(lockedMsg);
    let ok = true;
    eachPos(sh, rs, (r, c) => { if (ok && !sh.cells[addr(r, c)]?.st?.unlocked) ok = false; });
    return ok || deny(lockedMsg);
  };
  type AllowKey = keyof NonNullable<NonNullable<Sheet["protect"]>["allow"]>;
  const allowed = (k: AllowKey | "sheet"): boolean => {
    if (!can.edit) return false;
    if (!prot) return true;
    if (k !== "sheet" && prot.allow?.[k]) return true;
    return deny(L("ชีตถูกป้องกัน — ทำคำสั่งนี้ไม่ได้", "The sheet is protected — this command isn't allowed", "工作表受保护 — 不允许此操作"));
  };
  const wbAllowed = (): boolean => (!can.edit ? false : !wbProt || deny(L("โครงสร้างไฟล์ถูกป้องกัน — เพิ่ม/ลบ/ย้าย/ซ่อน/เปลี่ยนชื่อชีตไม่ได้", "Workbook structure is protected — sheets can't be added, deleted, moved, hidden or renamed", "工作簿结构受保护")));

  // ── แก้ช่อง ──────────────────────────────────────────────────
  const cellRectOnScreen = (p: Pos) => {
    const el = gridRef.current; if (!el) return { x: 200, y: 200, w: 100, h: ROW_H };
    const g = el.getBoundingClientRect();
    const x = g.left + (RN_W + (p.c < fcN ? colLeft[p.c] : colLeft[p.c] - el.scrollLeft / Z)) * Z;
    const i = lay.posOf[p.r] ?? -1;
    const y = g.top + (p.r < fr ? HEAD_H + (lay.frozenTop[lay.frozenRows.indexOf(p.r)] ?? 0) : HEAD_H + lay.frozenH + (i >= 0 ? lay.tops[i] : 0) - el.scrollTop / Z) * Z;
    return { x, y, w: cw(p.c) * Z, h: (rh(p.r) || ROW_H) * Z };
  };
  const openMention = (p: Pos, q = "") => {
    if (!sh || !canEditCells([{ r1: p.r, c1: p.c, r2: p.r, c2: p.c }])) return;
    const b = cellRectOnScreen(p);
    setEdit(null);
    setMention({ r: p.r, c: p.c, x: b.x, y: b.y + b.h + 2, q });
  };
  const saveMention = (ppl: Person[]) => {
    const m = mention; setMention(null);
    if (!m || !wb || !sh) return;
    const old = sh.cells[addr(m.r, m.c)];
    const cell: Cell | null = ppl.length ? { v: peopleText(ppl), ppl, ...(old?.st ? { st: old.st } : {}) } : old?.st ? { v: null, st: old.st } : null;
    commit(setCells(wb, si, { [addr(m.r, m.c)]: cell }));
    setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0);
  };
  const tAt = (r: number, c: number) => (sh ? typeAtX(sh, r, c) : undefined);
  /** แถวตัวอย่างของชีตนี้ (ป้าย “ตัวอย่าง” ที่หัวแถว · ตัวตรวจ/นำไปใช้ข้าม) */
  const exRowsSet = useMemo(() => exampleRows(sh), [sh]);
  // ที่มาของชีต (lib/sheets/source-policy): ภาพนิ่ง/แก้บางคอลัมน์/แม่แบบ — ป้ายหัวไฟล์ + 🔒/✎ ที่หัวคอลัมน์/หัวแถว
  const src = useSheetSource(id, !!wb && !pend);
  const srcMarks = useSourceMarks(src.info, sh, si, cols);
  // ตัวอย่างค่าในแถวข้อมูลแรก (ชีตแม่แบบที่แถวแรกยังว่างทั้งแถว) — ตัวเอียงสีเทา ไม่บันทึกเป็นข้อมูล
  const exRow = useMemo(() => {
    if (!sh || !wb) return null;
    const x = tplDef && collab.template ? templateForSheet(wb, tplDef, collab.template, sh.name) : null;
    const ex: Record<number, string> = {};
    let r: number, n: number;
    if (x) { r = x.t.headerRow + 1; n = x.t.columns.length; x.t.columns.forEach((col, c) => { const v = colExample(x.t, col, tplLang); if (v) ex[c] = v; }); }
    else {
      // ชีตทั่วไปที่ตั้งชนิดคอลัมน์: ตัวอย่างตามชนิด (วันที่ พ.ศ. · เงิน · คน · ติ๊ก …) ในแถวแรกใต้หัวตาราง
      const ct = (sh as { colTypes?: Record<string, TypeDef> }).colTypes; if (!ct || !Object.keys(ct).length) return null;
      r = Math.max(1, sh.frozen ?? 1); n = 0;
      for (const [c, d] of Object.entries(ct)) { const v = d.t === "select" || d.t === "multi" ? d.opts?.[0]?.v ?? null : kindExample(d.t, d.be, tplLang); if (v) { ex[Number(c)] = v; n = Math.max(n, Number(c) + 1); } }
    }
    for (let c = 0; c < n; c++) { const cc = sh.cells[addr(r, c)]; if (cc && (cc.f || (cc.v != null && cc.v !== ""))) return null; }
    return Object.keys(ex).length ? { r, ex } : null;
  }, [sh, tplDef, collab.template, wb, tplLang]);
  const isPersonCol = (c: number) => { const t = sh?.colTypes?.[c]; return t === "person" || (typeof t === "object" && t.t === "person"); };
  /** เปิดตัวเลือกในช่องตามชนิด (คืน true ถ้าเปิด) */
  const openPicker = (p: Pos, q0 = ""): boolean => {
    if (!sh || !can.edit) return false;
    const d = tAt(p.r, p.c); const v = validationAt(sh, p.r, p.c);
    const kind = d && (PICKER_KINDS as string[]).includes(d.t) ? d.t : v?.type === "list" && v.dropdown !== false ? "select" : null;
    if (!kind) return false;
    if (!canEditCells([{ r1: p.r, c1: p.c, r2: p.r, c2: p.c }])) return true;
    if (kind === "person") { openMention(p); return true; }
    const b = cellRectOnScreen(p);
    setEdit(null); setTp({ kind: kind as TPick["kind"], r: p.r, c: p.c, x: b.x, y: b.y + b.h + 2, q: q0 });
    return true;
  };
  const putCell = (p: Pos, cell: Cell | null) => { if (!wb) return; let next = setCells(wb, si, { [addr(p.r, p.c)]: cell }); if (exRowsSet.has(p.r)) next = realizeRow(next, si, p.r); commit(next); };
  /** พิมพ์ SKU เอง → หาให้ตรงตัวแล้วเติมชื่อสินค้า (ไม่พบ = ปล่อยไว้ ให้แผงปัญหาเสนอ SKU ที่ใกล้สุด) */
  const autofillName = async (sIdx: number, r: number, fillC: number, sku: string) => {
    try {
      const j = await (await fetch("/api/admin/sheets/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "product", q: sku, exact: true }) })).json();
      const hit = (j.items ?? []).find((x: { sku: string }) => x.sku.toUpperCase() === sku.trim().toUpperCase());
      const base = wbRef.current; if (!hit || !base) return;
      const a = addr(r, fillC), old = base.sheets[sIdx]?.cells[a];
      if (old?.v === hit.name) return;
      commit(setCells(base, sIdx, { [a]: { v: hit.name, st: { ...(old?.st ?? {}), fc: "#6b7280" } } }));
    } catch { /* ไม่มีเน็ต — ข้าม */ }
  };
  const typedErr = (e: string) => ({ date: L("ต้องเป็นวันที่ เช่น 31/12/2026 หรือ 2026-12-31", "Must be a date, e.g. 31/12/2026 or 2026-12-31", "必须是日期，如 31/12/2026"), time: L("ต้องเป็นเวลา เช่น 13:30", "Must be a time, e.g. 13:30", "必须是时间，如 13:30"), number: L("ต้องเป็นตัวเลข", "Must be a number", "必须是数字"), url: L("ต้องเป็นลิงก์ เช่น https://…", "Must be a link, e.g. https://…", "必须是链接"), email: L("ต้องเป็นอีเมล", "Must be an email address", "必须是邮箱"), phone: L("ต้องเป็นเบอร์โทร", "Must be a phone number", "必须是电话号码"), option: L("ต้องเลือกจากตัวเลือกของคอลัมน์", "Must be one of the column's options", "必须是该列的选项之一"), range: L("ค่าอยู่นอกช่วงที่ระบบรับ", "Value is outside the allowed range", "超出允许范围"), int: L("ต้องเป็นจำนวนเต็ม", "Must be a whole number", "必须为整数"), pricedisc: L("อ่านไม่ได้ — ใช้ 1490 (ตั้งราคา) · -100 (ลดบาท) · 15% (ลด %)", "Can't read — use 1490 (price) · -100 (baht off) · 15% (percent off)", "无法读取 — 用 1490 / -100 / 15%"), readonly: L("ช่องนี้ระบบเติมให้ (อ่านอย่างเดียว)", "System-filled (read-only)", "只读"), rating: L("ต้องเป็นตัวเลข 0–5", "Must be a number 0–5", "必须是 0–5") }[e] ?? e);
  const startEdit = (p: Pos, text?: string, from: Edit["from"] = "cell") => {
    if (!can.edit || !sh) return;
    const m = mergeAt(p.r, p.c); if (m) p = { r: m.r1, c: m.c1 };
    if (!canEditCells([{ r1: p.r, c1: p.c, r2: p.r, c2: p.c }])) return;
    const cur = sh.cells[addr(p.r, p.c)];
    const td = tAt(p.r, p.c);
    if (td && (td.ro || td.t === "info")) { toast.push({ tone: "info", title: td.hint ?? L("ช่องนี้ระบบเติมให้ (อ่านอย่างเดียว) — ระบบไม่อ่านค่าช่องนี้", "System-filled (read-only) — the system doesn't read this cell", "系统自动填写（只读）— 系统不读取此单元格") }); return; }
    if (from === "cell" && td && (TYPEAHEAD_KINDS as string[]).includes(td.t) && text !== undefined && text.length === 1) { openPicker(p, text); return; }
    if (from === "cell" && text === undefined && td && (PICKER_KINDS as string[]).includes(td.t) && td.t !== "person" && !(td.t === "product" && cur?.v)) { openPicker(p); return; }
    if (from === "cell" && td?.t === "check" && (text === undefined || text === " ")) { putCell(p, { ...(cur ?? { v: null }), v: !(cur?.v === true) }); return; }
    // ช่องคนที่ยังไม่จับคู่ (ข้อความจากรายงาน) → เปิดตัวเลือก @ พร้อมค้นชื่อเดิมให้
    if ((text === "@" || (text === undefined && cur?.ppl?.length) || (isPersonCol(p.c) && (text === undefined || text.length === 1))) && from === "cell") { openMention(p, text && text !== "@" ? text : !cur?.ppl?.length && typeof cur?.v === "string" && isPersonCol(p.c) ? cur.v.slice(0, 60) : ""); return; }
    const t = text ?? editText(cur);
    setEdit({ si, r: p.r, c: p.c, text: t, from, caret: t.length });
    setAc({ i: 0, hidden: false });
  };
  const finishEdit = (next: Workbook, move?: Pos | null) => {
    if (edit && exRowsSet.has(edit.r) && edit.si === si) { next = realizeRow(next, edit.si, edit.r); toast.push({ tone: "info", title: L(`แถว ${edit.r + 1} เป็นข้อมูลจริงแล้ว (ไม่ใช่ตัวอย่าง)`, `Row ${edit.r + 1} is now real data`, `第 ${edit.r + 1} 行已转为正式数据`) }); }
    commit(next);
    setEdit(null);
    if (move) select(move);
    setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0);
  };
  const buildCell = (text: string, old: Cell | undefined): Cell | null => {
    let cell = cellFromInput(text, old?.fmt);
    if (cell && old?.fmt === "percent" && typeof cell.v === "number" && !text.trim().endsWith("%") && !cell.f) cell = { ...cell, v: cell.v / 100 };
    if (cell && old) { if (old.st) cell.st = old.st; if (old.nf && (!cell.fmt || cell.fmt === old.fmt)) cell.nf = old.nf; }
    return cell ?? (old?.fmt || old?.nf || old?.st ? { v: null, ...(old.fmt ? { fmt: old.fmt } : {}), ...(old.nf ? { nf: old.nf } : {}), ...(old.st ? { st: old.st } : {}) } : null);
  };
  const commitEdit = (move?: Pos | null, fillAll = false) => {
    if (!edit || !wb) return;
    const s0 = wb.sheets[edit.si];
    const k = addr(edit.r, edit.c), old = s0.cells[k];
    if (fillAll) {
      const rs = allRects();
      if (!canEditCells(rs)) return;
      const up: Record<string, Cell | null> = {};
      eachPos(s0, rs, (r, c) => { const o = s0.cells[addr(r, c)]; let cell = buildCell(edit.text, o); if (cell?.f) cell = { ...cell, f: shiftFormula(cell.f, r - edit.r, c - edit.c) }; up[addr(r, c)] = cell; });
      finishEdit(setCells(wb, edit.si, up), null);
      return;
    }
    if (edit.text === editText(old)) { setEdit(null); if (move) select(move); setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0); return; }
    const td = typeAtX(s0, edit.r, edit.c);
    let typed: Cell | null | undefined;
    if (td && td.t !== "person") {
      const res = parseTyped(td, edit.text, old);
      if ("err" in res) { setValErr({ style: "stop", title: L("ชนิดข้อมูลไม่ถูกต้อง", "Wrong data type", "数据类型错误"), msg: typedErr(res.err), next: wb, move: null }); return; }
      typed = res.cell;
    }
    const next = setCells(wb, edit.si, { [k]: typed !== undefined ? typed : buildCell(edit.text, old) });
    if (td?.t === "product" && td.fill != null && typed && typeof typed.v === "string") void autofillName(edit.si, edit.r, td.fill, typed.v);
    const v = validationAt(s0, edit.r, edit.c);
    if (v) {
      const e2 = new Engine(next);
      if (!checkValidation(e2, edit.si, v, e2.value(edit.si, edit.r, edit.c), edit.r, edit.c)) {
        setValErr({ style: v.err?.style ?? "stop", title: v.err?.t || L("ข้อมูลไม่ถูกต้อง", "Invalid data", "数据无效"), msg: v.err?.m || describeValidation(v, L), next, move: move ?? null });
        return;
      }
    }
    finishEdit(next, move);
  };
  const cancelEdit = () => { setEdit(null); setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0); };

  const moveBy = (p: Pos, dr: number, dc: number): Pos => {
    let r = p.r, c = p.c;
    const m0 = mergeAt(p.r, p.c);
    if (dr) {
      const step = (x: number) => { if (x < fr) { let y = x + dr; while (y >= 0 && y < fr && hiddenR.has(y)) y += dr; if (y >= fr && dr > 0) return lay.vis[0] ?? x; return y < 0 ? x : y; } const i = lay.posOf[x]; if (i < 0) return x; const j = i + dr; if (j < 0) return lay.frozenRows.length ? lay.frozenRows[lay.frozenRows.length - 1] : x; return lay.vis[Math.min(lay.vis.length - 1, j)] ?? x; };
      r = step(r); if (m0) { while (r >= m0.r1 && r <= m0.r2) { const nr = step(r); if (nr === r) break; r = nr; } }
    }
    if (dc) {
      const step = (x: number) => { let y = x + dc; while (y >= 0 && y < cols && hiddenC.has(y)) y += dc; return y < 0 || y >= cols ? x : y; };
      c = step(c); if (m0) { while (c >= m0.c1 && c <= m0.c2) { const nc = step(c); if (nc === c) break; c = nc; } }
    }
    const m = mergeAt(r, c);
    return m ? { r: m.r1, c: m.c1 } : { r, c };
  };
  const jump = (p: Pos, dr: number, dc: number): Pos => {
    if (!sh) return p;
    const has = (y: number, x: number) => !!sh.cells[addr(y, x)];
    const inb = (y: number, x: number) => y >= 0 && x >= 0 && y < rows && x < cols;
    let y = p.r, x = p.c;
    if (inb(y + dr, x + dc) && has(y, x) && has(y + dr, x + dc)) { while (inb(y + dr, x + dc) && has(y + dr, x + dc)) { y += dr; x += dc; } }
    else { if (!inb(y + dr, x + dc)) return p; y += dr; x += dc; while (!has(y, x) && inb(y + dr, x + dc)) { y += dr; x += dc; } }
    return { r: y, c: x };
  };
  /** ช่วงข้อมูลต่อเนื่องรอบช่อง (Current region) */
  const region = (p: Pos): Rect => {
    if (!sh) return { r1: p.r, c1: p.c, r2: p.r, c2: p.c };
    const has = (y: number, x: number) => { if (y < 0 || x < 0) return false; const c = sh.cells[addr(y, x)]; return !!c && (c.v != null || !!c.f); };
    const g = { r1: p.r, c1: p.c, r2: p.r, c2: p.c };
    for (let it = 0; it < 400; it++) {
      let ch = false;
      const rowHas = (y: number) => { for (let x = g.c1 - 1; x <= g.c2 + 1; x++) if (has(y, x)) return true; return false; };
      const colHas = (x: number) => { for (let y = g.r1 - 1; y <= g.r2 + 1; y++) if (has(y, x)) return true; return false; };
      if (g.r1 > 0 && rowHas(g.r1 - 1)) { g.r1--; ch = true; }
      if (g.r2 < ex.rows && rowHas(g.r2 + 1)) { g.r2++; ch = true; }
      if (g.c1 > 0 && colHas(g.c1 - 1)) { g.c1--; ch = true; }
      if (g.c2 < ex.cols && colHas(g.c2 + 1)) { g.c2++; ch = true; }
      if (!ch) break;
    }
    return g;
  };
  const dataRange = (): Rect => (rect.r1 === rect.r2 && rect.c1 === rect.c2 ? region(active) : rect);

  // ── คลิปบอร์ด ────────────────────────────────────────────────
  const toTsv = (r: Rect) => {
    const lines: string[] = [];
    for (let y = r.r1; y <= r.r2; y++) {
      if (hid?.filtered.has(y)) continue;
      const row: string[] = [];
      for (let x = r.c1; x <= r.c2; x++) {
        const v = eng!.value(si, y, x), cell = sh!.cells[addr(y, x)], f = cell?.fmt;
        let s = v instanceof FErr ? v.code : typeof v === "number" && f !== "date" && f !== "datetime" && f !== "time" && !cell?.nf ? String(v) : displayCell(v, cell).text;
        if (/[\t\n"]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
        row.push(s);
      }
      lines.push(row.join("\t"));
    }
    return lines.join("\n");
  };
  const doCopy = (cut: boolean): string => {
    const tsv = toTsv(rect);
    const g = grab(sh!, rect);
    const vals: Val[][] = []; for (let y = rect.r1; y <= rect.r2; y++) { const row: Val[] = []; for (let x = rect.c1; x <= rect.c2; x++) row.push(eng!.value(si, y, x)); vals.push(row); }
    clipRef.current = { tsv, clip: { ...g, vals }, cut: cut ? { si, rect } : undefined };
    return tsv;
  };
  const doPaste = (text: string) => {
    if (!wb || !can.edit) return;
    const mine = clipRef.current && clipRef.current.tsv.replace(/\r/g, "") === text.replace(/\r/g, "").replace(/\n$/, "");
    const h = mine ? clipRef.current!.clip.cells.length : text.replace(/\n$/, "").split("\n").length, w = mine ? clipRef.current!.clip.cells[0]?.length ?? 1 : text.split("\n")[0].split("\t").length;
    const target: Rect = rect.r1 === rect.r2 && rect.c1 === rect.c2 ? { r1: rect.r1, c1: rect.c1, r2: rect.r1 + h - 1, c2: rect.c1 + w - 1 } : rect;
    if (!canEditCells([target])) return;
    let next: Workbook;
    if (mine) {
      const cp = clipRef.current!;
      next = wb;
      if (cp.cut) { next = clearRects(next, cp.cut.si, [cp.cut.rect], "all"); clipRef.current = null; }
      next = pasteClip(next, si, cp.clip, rect);
    } else {
      const grid = parseDelimited(text.replace(/\n$/, ""), "\t");
      if (!grid.length) return;
      const cells = grid.map((row) => row.map((s) => (s === "" ? null : cellFromInput(s))));
      next = pasteClip(wb, si, { cells, from: { r: rect.r1, c: rect.c1 } }, rect);
    }
    commit(next);
    if (rect.r1 === rect.r2 && rect.c1 === rect.c2 && (h > 1 || w > 1)) setSel({ a: { r: rect.r1, c: rect.c1 }, b: { r: rect.r1 + h - 1, c: rect.c1 + w - 1 } });
  };
  const doPasteSpecial = (mode: PasteMode, transpose = false, skip = false) => {
    const cp = clipRef.current;
    if (!wb || !cp) { toast.push({ tone: "info", title: L("คัดลอกช่องในชีตก่อน (Ctrl+C) แล้วค่อยวางแบบพิเศษ", "Copy cells in this sheet first (Ctrl+C), then paste special", "请先在表中复制 (Ctrl+C)") }); return; }
    const H = cp.clip.cells.length, W = cp.clip.cells[0]?.length ?? 0;
    const target: Rect = { r1: rect.r1, c1: rect.c1, r2: rect.r1 + (transpose ? W : H) - 1, c2: rect.c1 + (transpose ? H : W) - 1 };
    if (mode === "formats" ? !allowed("formatCells") : !canEditCells([target])) return;
    commit(pasteSpecial(wb, si, cp.clip, { r: rect.r1, c: rect.c1 }, mode, transpose, skip));
    setSel({ a: { r: target.r1, c: target.c1 }, b: { r: target.r2, c: target.c2 } });
  };

  // ── คำสั่ง ───────────────────────────────────────────────────
  const autoFit = (c: number) => {
    if (!wb) return;
    let w = 40; const n = Math.min(ex.rows, 2000);
    for (let r = 0; r < n; r++) { const t = cellText(r, c); const fs = sh?.cells[addr(r, c)]?.st?.fs; if (t) w = Math.max(w, Math.min(600, t.length * 7.6 * (fs ? fs / 10 : 1) + 18)); }
    commit(setSizes(wb, si, "col", [c], w), { local: !can.edit });
  };
  const autoFitRows = (r1: number, r2: number) => {
    if (!wb || !sh) return;
    let out = wb;
    for (let r = r1; r <= Math.min(r2, r1 + 2000); r++) {
      let h = ROW_H;
      for (let c = 0; c < Math.min(cols, ex.cols); c++) {
        const cell = sh.cells[addr(r, c)]; if (!cell) continue;
        const st = cell.st, fpx = st?.fs ? st.fs * 4 / 3 : 12.5;
        const t = cellText(r, c);
        const lines = st?.wrap ? Math.max(1, Math.ceil((t.length * fpx * 0.58) / Math.max(20, cw(c) - 10))) : 1;
        h = Math.max(h, Math.ceil(lines * fpx * 1.3 + 8));
      }
      out = setSizes(out, si, "row", [r], h === ROW_H ? null : h);
    }
    commit(out);
  };
  const sortBy = (keys: SortKey[], rg?: Rect, header?: boolean) => {
    if (!wb || !sh || !allowed("sort")) return;
    const g = rg ?? dataRange();
    let start = g.r1;
    const hasHeader = header ?? (af ? g.r1 <= af.r : fr > 0 ? g.r1 < fr : typeof sh.cells[addr(g.r1, keys[0].c)]?.v === "string" && g.r2 > g.r1 && colType(keys[0].c) !== "text");
    if (hasHeader) start = af && g.r1 <= af.r ? af.r + 1 : fr > 0 && g.r1 < fr ? fr : g.r1 + 1;
    commit(sortRange(wb, si, { ...g, r1: start }, keys));
  };
  const setFilter = (c: number, f: (ColFilter & { color?: string; ck?: "bg" | "fc" }) | null) => {
    if (!wb || !sh) return;
    if (can.edit && prot && !prot.allow?.autoFilter) { allowed("autoFilter"); return; }
    const nf = { ...(sh.filters ?? {}) }; if (f) nf[c] = f; else delete nf[c];
    let s: Sheet = { ...sh, filters: Object.keys(nf).length ? nf : undefined };
    if (f && !s.autoFilter && fr === 0) { const g = region({ r: active.r, c }); s = { ...s, autoFilter: { r: g.r1, c1: g.c1, c2: g.c2 } }; }
    commit({ ...wb, sheets: wb.sheets.map((x, j) => (j === si ? s : x)) }, { local: !can.edit });
  };
  const toggleFilter = () => {
    if (!wb || !sh) return;
    if (af || filterOn) { commit(setSheetProps(wb, si, { autoFilter: undefined, filters: undefined }), { local: !can.edit }); return; }
    if (can.edit && prot && !prot.allow?.autoFilter) { allowed("autoFilter"); return; }
    const g = dataRange();
    commit(setSheetProps(wb, si, { autoFilter: { r: g.r1, c1: g.c1, c2: Math.max(g.c2, g.c1) } }), { local: !can.edit });
  };
  const fillDir = (dir: "down" | "right" | "up" | "left") => {
    if (!wb || !canEditCells([rect])) return;
    if (dir === "down" && rect.r2 > rect.r1) commit(fill(wb, si, { ...rect, r2: rect.r1 }, rect, "copy"));
    if (dir === "right" && rect.c2 > rect.c1) commit(fill(wb, si, { ...rect, c2: rect.c1 }, rect, "copy"));
    if (dir === "up" && rect.r2 > rect.r1) commit(fill(wb, si, { ...rect, r1: rect.r2 }, rect, "copy"));
    if (dir === "left" && rect.c2 > rect.c1) commit(fill(wb, si, { ...rect, c1: rect.c2 }, rect, "copy"));
  };
  const autoSum = (fn: string) => {
    if (!sh || !can.edit) return;
    if (rect.r2 > rect.r1 && rect.c1 === rect.c2) { const k = { r: rect.r2 + 1, c: rect.c1 }; select(k); startEdit(k, `=${fn}(${addr(rect.r1, rect.c1)}:${addr(rect.r2, rect.c1)})`); return; }
    let top = active.r - 1; while (top >= 0 && typeof eng?.value(si, top, active.c) === "number") top--;
    startEdit(active, top + 1 <= active.r - 1 ? `=${fn}(${addr(top + 1, active.c)}:${addr(active.r - 1, active.c)})` : `=${fn}()`);
  };
  const doFlash = () => {
    if (!wb || !sh || !canEditCells([{ ...rect, c1: active.c, c2: active.c }])) return;
    const g = rect.r2 > rect.r1 ? { r1: rect.r1, r2: rect.r2 } : (() => { const reg = region({ r: active.r, c: Math.max(0, active.c - 1) }); return { r1: reg.r1, r2: reg.r2 }; })();
    const res = flashFill(wb, si, active.c, g.r1, g.r2);
    if (!res || !res.filled) { toast.push({ tone: "info", title: L("ยังเดารูปแบบไม่ได้ — พิมพ์ตัวอย่าง 1–2 แถวแรกในคอลัมน์นี้ก่อน", "Couldn't detect a pattern — type 1–2 examples at the top of this column first", "无法识别模式 — 请先在本列输入 1–2 个示例") }); return; }
    commit(res.wb);
    toast.push({ tone: "ok", title: L(`เติมให้ ${res.filled} ช่อง`, `Filled ${res.filled} cells`, `已填充 ${res.filled} 个单元格`) });
  };
  const gotoRef = (raw: string): boolean => {
    if (!wb || !eng) return false;
    const t = raw.trim(); if (!t) return false;
    const m = /^([A-Za-z]{1,3}\d{1,7})(?::([A-Za-z]{1,3}\d{1,7}))?$/.exec(t);
    if (m) { const a = parseAddr(m[1].toUpperCase()), b = m[2] ? parseAddr(m[2].toUpperCase()) : a; if (a && b) { setSel({ a, b }); setExtra([]); ensureVisible(b); setDlg(null); gridRef.current?.focus(); return true; } }
    const rg = eng.rangeOf(t, si);
    if (!rg) return false;
    if (wb.sheets[rg.si]?.hidden) return false;
    setSi(rg.si); setSel({ a: { r: rg.r1, c: rg.c1 }, b: { r: rg.r2, c: rg.c2 } }); setExtra([]); setDlg(null);
    setTimeout(() => { ensureVisible({ r: rg.r1, c: rg.c1 }); gridRef.current?.focus(); }, 0);
    return true;
  };
  const special = (kind: Parameters<typeof goSpecial>[3]) => {
    if (!wb || !eng) return;
    const g = rect.r1 === rect.r2 && rect.c1 === rect.c2 ? { r1: 0, c1: 0, r2: Math.max(0, ex.rows - 1), c2: Math.max(0, ex.cols - 1) } : rect;
    const rs = goSpecial(wb, si, g, kind, eng);
    setDlg(null);
    if (!rs.length) { toast.push({ tone: "info", title: L("ไม่พบช่องที่ตรงเงื่อนไข", "No cells were found", "未找到单元格") }); return; }
    const n = rs.reduce((k, x) => k + (x.c2 - x.c1 + 1), 0);
    setSel({ a: { r: rs[0].r1, c: rs[0].c1 }, b: { r: rs[0].r1, c: rs[0].c1 } });
    setExtra(rs);
    ensureVisible({ r: rs[0].r1, c: rs[0].c1 });
    toast.push({ tone: "ok", title: L(`เลือก ${n} ช่อง · พิมพ์ค่าแล้ว Ctrl+Enter เพื่อใส่ทุกช่อง`, `${n} cells selected · type and press Ctrl+Enter to fill all`, `已选择 ${n} 个单元格 · 输入后按 Ctrl+Enter 全部填充`) });
    gridRef.current?.focus();
  };
  const applyPainter = (target: Rect) => {
    if (!painter || !wb || !sh) return;
    if (!allowed("formatCells")) { setPainter(null); return; }
    const H = painter.cells.length, W = painter.cells[0]?.length ?? 1;
    const up: Record<string, Cell | null> = {};
    for (let r = target.r1; r <= target.r2; r++) for (let c = target.c1; c <= target.c2; c++) {
      const src = painter.cells[(r - target.r1) % H][(c - target.c1) % W], k = addr(r, c), dst = sh.cells[k];
      const o: Cell = { ...(dst ?? { v: null }) };
      if (src?.st) o.st = src.st; else delete o.st; if (src?.nf) o.nf = src.nf; else delete o.nf; if (src?.fmt) o.fmt = src.fmt; else delete o.fmt;
      up[k] = o;
    }
    commit(setCells(wb, si, up));
    if (!painter.keep) setPainter(null);
  };
  const setNum = (nf: string | undefined, fmt: NumFmt | undefined) => { if (wb && allowed("formatCells")) commit(setNumFormat(wb, si, allRects(), nf, fmt)); };
  const st0: CellStyle = sh?.cells[addr(active.r, active.c)]?.st ?? {};

  /** แก้รายการตัวเลือกของชนิดที่คลุมช่อง (ช่วงก่อน แล้วคอลัมน์) */
  const updateTypeOpts = (r: number, c: number, opts: { v: string; c?: string }[]): Workbook | null => {
    const w = wbRef.current; if (!w) return null; const s1 = w.sheets[si];
    const ri = (s1.rangeTypes ?? []).map((t, i) => ({ t, i })).reverse().find(({ t }) => { const g = parseRange(t.ref); return g && r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2; });
    if (ri) return setSheetProps(w, si, { rangeTypes: s1.rangeTypes!.map((t, i) => (i === ri.i ? { ...t, opts } : t)) });
    const ct = s1.colTypes?.[c]; if (!ct || ct === "person") return null;
    return setSheetProps(w, si, { colTypes: { ...s1.colTypes, [c]: { ...ct, opts } } });
  };
  const tabCmd = (k: "rename" | "dup" | "delete" | "hide" | "unhide" | "left" | "right", i: number) => {
    if (!wb) return;
    if (!wbAllowed()) return;
    const s = wb.sheets[i];
    switch (k) {
      case "rename": setTabEdit({ i, name: s.name }); return;
      case "dup": commit(duplicateSheet(wb, i)); return;
      case "delete":
        if (wb.sheets.length <= 1) return;
        if (window.confirm(L(`ลบชีต "${s.name}"? สูตรที่อ้างถึงจะกลายเป็น #REF!`, `Delete sheet "${s.name}"? Formulas pointing to it become #REF!`, `删除工作表"${s.name}"？引用它的公式将变为 #REF!`))) { const next = deleteSheet(wb, i); commit(next); const v = next.sheets.findIndex((q, j) => !q.hidden && j >= Math.min(i, next.sheets.length - 1)); setSi(v < 0 ? Math.max(0, next.sheets.findIndex((q) => !q.hidden)) : v); }
        return;
      case "hide": {
        if (wb.sheets.filter((q) => !q.hidden).length <= 1) { deny(L("ต้องมีชีตที่แสดงอย่างน้อย 1 ชีต", "At least one sheet must stay visible", "至少保留一个可见工作表")); return; }
        const next = setSheetProps(wb, i, { hidden: true }); commit(next);
        if (i === si) setSi(next.sheets.findIndex((q) => !q.hidden));
        return;
      }
      case "unhide": commit(setSheetProps(wb, i, { hidden: undefined })); setSi(i); return;
      case "left": if (i > 0) { commit(moveSheet(wb, i, i - 1)); if (si === i) setSi(i - 1); } return;
      case "right": if (i < wb.sheets.length - 1) { commit(moveSheet(wb, i, i + 1)); if (si === i) setSi(i + 1); } return;
    }
  };

  const run = (cmd: string, arg?: unknown): void => {
    if (!wb || !sh) return;
    const rs = allRects();
    const fmtOk = () => allowed("formatCells");
    switch (cmd) {
      case "undo": undo(); return;
      case "redo": redo(); return;
      case "copy": void navigator.clipboard?.writeText(doCopy(false)); return;
      case "cut": if (canEditCells([rect])) void navigator.clipboard?.writeText(doCopy(true)); bump((x) => x + 1); return;
      case "paste": void navigator.clipboard?.readText().then(doPaste).catch(() => toast.push({ tone: "info", title: L("กด Ctrl+V เพื่อวาง (เบราว์เซอร์ไม่ให้อ่านคลิปบอร์ดจากเมนู)", "Press Ctrl+V to paste", "请按 Ctrl+V 粘贴") })); return;
      case "pasteSpecial": if (arg === "transpose") doPasteSpecial("all", true); else doPasteSpecial(arg as PasteMode); return;
      case "pasteDialog": setDlg("pasteSpecial"); return;
      case "painter": if (painter) { setPainter(null); return; } setPainter({ cells: grab(sh, rect).cells, keep: !!arg }); return;
      case "font": if (fmtOk()) commit(patchStyle(wb, si, rs, { ff: (arg as string) || undefined })); return;
      case "fontSize": if (fmtOk()) commit(patchStyle(wb, si, rs, { fs: (arg as number) || undefined })); return;
      case "toggle": { if (!fmtOk()) return; const k = arg as "b" | "i" | "u" | "s" | "wrap"; const on = !st0[k]; commit(patchStyle(wb, si, rs, { [k]: on || undefined })); return; }
      case "fontColor": if (fmtOk()) commit(patchStyle(wb, si, rs, { fc: (arg as string) || undefined })); return;
      case "fill": if (fmtOk()) commit(patchStyle(wb, si, rs, { bg: (arg as string) || undefined })); return;
      case "border": if (fmtOk()) commit(applyBorders(wb, si, rs, arg as BorderPreset)); return;
      case "ha": if (fmtOk()) commit(patchStyle(wb, si, rs, { ha: st0.ha === arg ? undefined : (arg as CellStyle["ha"]) })); return;
      case "va": if (fmtOk()) commit(patchStyle(wb, si, rs, { va: st0.va === arg ? undefined : (arg as CellStyle["va"]) })); return;
      case "indent": if (fmtOk()) commit(applyStyle(wb, si, rs, (s) => ({ ...s, ind: Math.max(0, Math.min(15, (s.ind ?? 0) + (arg as number))) || undefined, ha: s.ha === "center" || s.ha === "right" ? s.ha : "left" }))); return;
      case "rotate": if (fmtOk()) commit(patchStyle(wb, si, rs, { rot: (arg as number) || undefined })); return;
      case "merge": {
        if (!allowed("sheet")) return;
        let n = 0; for (const [k, c] of Object.entries(sh.cells)) { const p = parseAddr(k)!; if (inR(rect, p.r, p.c) && (c.v != null || c.f)) n++; }
        if (n > 1 && arg !== "across" && !window.confirm(L("การผสานจะเก็บเฉพาะค่าช่องซ้ายบน ค่าอื่นจะหายไป — ดำเนินการต่อ?", "Merging keeps only the upper-left value and discards the others — continue?", "合并仅保留左上角的值，其他值将被丢弃 — 继续吗？"))) return;
        commit(merge(wb, si, rect, arg as "merge" | "center" | "across")); return;
      }
      case "unmerge": if (allowed("sheet")) commit(unmerge(wb, si, rs)); return;
      case "numFmt": { const f = arg as NumFmt; if (f === "general") setNum(undefined, undefined); else setNum(undefined, f); return; }
      case "numCode": setNum(arg as string, fmtFromCode(arg as string)); return;
      case "decimals": { const c = sh.cells[addr(active.r, active.c)]; const code = c?.nf ?? (c?.fmt ? FMT_CODE[c.fmt] : undefined); const v = eng?.value(si, active.r, active.c); const n = adjustDecimals(code, arg as number, typeof v === "number" ? v : undefined); setNum(n, fmtFromCode(n) ?? (c?.fmt === "date" || c?.fmt === "datetime" ? c.fmt : undefined)); return; }
      case "formatDialog": if (can.edit) { setDlgArg(arg ?? null); setDlg("format"); } return;
      case "cellStyle": { if (!fmtOk()) return; const p = CELL_STYLES[arg as string]; commit(applyStyle(wb, si, rs, (s) => (p ? { ...p, ...(s.unlocked ? { unlocked: true } : {}) } : (s.unlocked ? { unlocked: true } : {})))); return; }
      case "cfNew": if (allowed("sheet")) { setDlgArg({ newRule: { id: `cf${Date.now().toString(36)}`, ref: rangeText(rect), op: "gt", a: "", style: { bg: "#ffc7ce", fc: "#9c0006" }, ...(arg as object) } as CfRule }); setDlg("cf"); } return;
      case "cfQuick": if (allowed("sheet")) commit(setSheetProps(wb, si, { cf: [{ id: `cf${Date.now().toString(36)}`, ref: rangeText(rect), ...(arg as object) } as CfRule, ...(sh.cf ?? [])] })); return;
      case "cfManage": if (allowed("sheet")) { setDlgArg(null); setDlg("cf"); } return;
      case "cfClear": { if (!allowed("sheet")) return; const keep = arg === "sheet" ? [] : (sh.cf ?? []).filter((r) => { const g = parseRange(r.ref); return !g || !(g.r1 <= rect.r2 && rect.r1 <= g.r2 && g.c1 <= rect.c2 && rect.c1 <= g.c2); }); commit(setSheetProps(wb, si, { cf: keep.length ? keep : undefined })); return; }
      case "tableDialog": if (allowed("sheet")) setDlg("table"); return;
      case "insRows": if (allowed("insertRows")) { const at = arg ? rect.r2 + 1 : rect.r1, n = rect.r2 - rect.r1 + 1; commit(shiftStructure(wb, si, "row", at, n), { op: { t: "rows", s: sh.name, at, n } }); } return;
      case "insCols": if (allowed("insertColumns")) { const at = arg ? rect.c2 + 1 : rect.c1, n = rect.c2 - rect.c1 + 1; commit(shiftStructure(wb, si, "col", at, n), { op: { t: "cols", s: sh.name, at, n } }); } return;
      case "delRows": if (allowed("deleteRows")) { const n = -(rect.r2 - rect.r1 + 1); commit(shiftStructure(wb, si, "row", rect.r1, n), { op: { t: "rows", s: sh.name, at: rect.r1, n } }); } return;
      case "delCols": if (allowed("deleteColumns")) { const n = -(rect.c2 - rect.c1 + 1); commit(shiftStructure(wb, si, "col", rect.c1, n), { op: { t: "cols", s: sh.name, at: rect.c1, n } }); } return;
      case "aiPanel": setAiOpen((x) => !x); return;
      case "addSheet": if (wbAllowed()) { commit(addSheet(wb)); setSi(wb.sheets.length); setSel({ a: { r: 0, c: 0 }, b: { r: 0, c: 0 } }); } return;
      case "delSheet": tabCmd("delete", si); return;
      case "sizeDialog": if (allowed(arg === "row" ? "formatRows" : "formatColumns")) { setDlgArg(arg); setDlg("size"); } return;
      case "autofitRows": if (allowed("formatRows")) autoFitRows(rect.r1, rect.r2); return;
      case "autofitCols": if (allowed("formatColumns")) { let out = wb; for (let c = rect.c1; c <= rect.c2; c++) { let w = 40; for (let r = 0; r < Math.min(ex.rows, 2000); r++) { const t = cellText(r, c); if (t) w = Math.max(w, Math.min(600, t.length * 7.6 + 18)); } out = setSizes(out, si, "col", [c], w); } commit(out); } return;
      case "hideRows": if (allowed("formatRows")) commit(setHidden(wb, si, "row", rect.r1, rect.r2, true)); return;
      case "unhideRows": if (allowed("formatRows")) commit(setHidden(wb, si, "row", Math.max(0, rect.r1 - 1), rect.r2 + 1, false)); return;
      case "hideCols": if (allowed("formatColumns")) commit(setHidden(wb, si, "col", rect.c1, rect.c2, true)); return;
      case "unhideCols": if (allowed("formatColumns")) commit(setHidden(wb, si, "col", Math.max(0, rect.c1 - 1), rect.c2 + 1, false)); return;
      case "hideSheet": tabCmd("hide", si); return;
      case "unhideSheet": tabCmd("unhide", arg as number); return;
      case "protectSheet": if (can.edit) setDlg("protect"); return;
      case "protectWb": if (can.edit) setDlg("protectWb"); return;
      case "toggleLock": { if (!can.edit) return; if (prot) { deny(L("เลิกป้องกันชีตก่อนจึงจะเปลี่ยนการล็อกได้", "Unprotect the sheet first to change locking", "请先撤销工作表保护")); return; } const on = !st0.unlocked; commit(patchStyle(wb, si, rs, { unlocked: on || undefined })); toast.push({ tone: "ok", title: on ? L("ปลดล็อกช่องแล้ว — แก้ได้แม้ป้องกันชีต", "Cells unlocked — editable even when the sheet is protected", "已解锁单元格") : L("ล็อกช่องแล้ว", "Cells locked", "已锁定单元格") }); return; }
      case "autoSum": autoSum(arg as string); return;
      case "fillDir": fillDir(arg as "down"); return;
      case "fillSeries": { if (!canEditCells([rect])) return; const down = rect.r2 - rect.r1 >= rect.c2 - rect.c1; const n = down ? Math.min(2, rect.r2 - rect.r1) : Math.min(2, rect.c2 - rect.c1); const src = down ? { ...rect, r2: rect.r1 + Math.max(0, n - 1) } : { ...rect, c2: rect.c1 + Math.max(0, n - 1) }; commit(fill(wb, si, src, rect)); return; }
      case "flashFill": doFlash(); return;
      case "clear": { const what = arg as "all" | "formats" | "contents"; if (what === "formats" ? !fmtOk() : !canEditCells(rs)) return; commit(clearRects(wb, si, rs, what)); return; }
      case "sort": sortBy([{ c: active.c, dir: arg as 1 | -1 }]); return;
      case "sortDialog": if (allowed("sort")) setDlg("sort"); return;
      case "filter": toggleFilter(); return;
      case "clearFilter": commit(setSheetProps(wb, si, { filters: undefined }), { local: !can.edit }); return;
      case "find": setFind({ mode: "find", hits: null, at: -1 }); return;
      case "replace": if (can.edit) setFind({ mode: "replace", hits: null, at: -1 }); return;
      case "goto": setDlg("goto"); return;
      case "gotoSpecial": setDlg("gotoSpecial"); return;
      case "special": special(arg as "blanks"); return;
      case "stamp": { if (!canEditCells([{ r1: active.r, c1: active.c, r2: active.r, c2: active.c }])) return; const now = new Date(Date.now() + 7 * 3600_000); const t = arg === "time" ? now.toISOString().slice(11, 16) : now.toISOString().slice(0, 10); const old = sh.cells[addr(active.r, active.c)]; commit(setCells(wb, si, { [addr(active.r, active.c)]: { ...(cellFromInput(t) as Cell), ...(old?.st ? { st: old.st } : {}) } })); return; }
      case "names": setDlgArg(arg === "new" ? "new" : null); setDlg("names"); return;
      case "useName": if (edit) setEdit({ ...edit, text: edit.text + (arg as string), caret: (edit.text + (arg as string)).length }); else startEdit(active, `=${arg as string}`); return;
      case "insertFn": { const n = arg as string; if (edit && edit.text.startsWith("=")) { const t = edit.text + `${n}(`; setEdit({ ...edit, text: t, caret: t.length }); } else startEdit(active, `=${n}(`); setDlg(null); return; }
      case "fnDialog": setDlg("funcs"); return;
      case "showFormulas": setShowF((x) => !x); return;
      case "recalc": setRecalc((x) => x + 1); return;
      case "t2c": if (canEditCells([{ ...rect, c2: Math.min(cols - 1, rect.c1 + 10) }])) setDlg("t2c"); return;
      case "dedupe": if (allowed("deleteRows") && canEditCells([dataRange()])) setDlg("dedupe"); return;
      case "validation": if (allowed("sheet")) setDlg("valid"); return;
      case "circles": setCircles((x) => !x); return;
      case "group": { if (!allowed(arg === "row" ? "formatRows" : "formatColumns")) return; commit(arg === "row" ? group(wb, si, "row", rect.r1, rect.r2) : group(wb, si, "col", rect.c1, rect.c2)); return; }
      case "ungroup": { if (!allowed(arg === "row" ? "formatRows" : "formatColumns")) return; commit(arg === "row" ? ungroup(wb, si, "row", rect.r1, rect.r2) : ungroup(wb, si, "col", rect.c1, rect.c2)); return; }
      case "groupAll": { let out = wb; (sh.rowGroups ?? []).forEach((_, i) => { out = toggleGroup(out, si, "row", i, arg as boolean); }); (sh.colGroups ?? []).forEach((_, i) => { out = toggleGroup(out, si, "col", i, arg as boolean); }); commit(out, { local: !can.edit }); return; }
      case "freeze": {
        if (!can.edit) return;
        const v = arg as string;
        const p = v === "panes" ? { frozen: active.r || undefined, frozenCols: active.c || undefined } : v === "row" ? { frozen: 1, frozenCols: undefined } : v === "col" ? { frozen: undefined, frozenCols: 1 } : { frozen: undefined, frozenCols: undefined };
        commit(setSheetProps(wb, si, p)); return;
      }
      case "gridlines": commit(setSheetProps(wb, si, { noGrid: sh.noGrid ? undefined : true }), { local: !can.edit }); return;
      case "mention": openMention(active); return;
      case "typeDialog": if (allowed("sheet")) { setDlgArg(arg ?? "col"); setDlg("type"); } return;
      case "checkbox": if (allowed("sheet")) { commit(setSheetProps(wb, si, { rangeTypes: [...(sh.rangeTypes ?? []).filter((t) => t.ref !== rangeText(rect)), { ref: rangeText(rect), t: "check" }] })); } return;
      case "note": if (canEditCells([{ r1: active.r, c1: active.c, r2: active.r, c2: active.c }])) setDlg("note"); return;
      case "link": if (canEditCells([{ r1: active.r, c1: active.c, r2: active.r, c2: active.c }])) setDlg("link"); return;
      case "chart": { if (!allowed("sheet")) return; const g = dataRange(); if (g.r2 <= g.r1 && g.c2 <= g.c1) { toast.push({ tone: "info", title: L("เลือกช่วงข้อมูลก่อน (คอลัมน์แรก = ป้ายชื่อ)", "Select a data range first (first column = labels)", "请先选择数据区域（首列为标签）") }); return; } commit(setSheetProps(wb, si, { charts: [...(sh.charts ?? []), { id: `ch${Date.now().toString(36)}`, ref: rangeText(g), type: arg as "bar", title: cellText(g.r1, Math.min(g.c2, g.c1 + 1)) || undefined, r: g.r1, c: Math.min(cols - 1, g.c2 + 1), w: 420, h: 260 }] })); return; }
      case "zoom": { const z = Math.max(50, Math.min(200, Math.round(arg as number))); commit(setSheetProps(wb, si, { zoom: z === 100 ? undefined : z }), { local: true }); return; }
      case "headings": setShowHead((x) => !x); return;
      case "formulaBar": setShowBar((x) => !x); return;
      case "fullscreen": { const el = rootRef.current; if (!el) return; if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen?.(); return; }
      case "print": printSheet(); return;
      case "pageSetup": if (can.edit) setDlg("pageSetup"); return;
      case "printArea": if (can.edit) commit(setSheetProps(wb, si, { print: { ...(sh.print ?? {}), area: arg === "clear" ? undefined : rangeText(rect) } })); return;
      case "viewSave": setDlg("viewName"); return;
      case "viewApply": { const v = sh.views?.[arg as number]; if (!v) return; commit(setSheetProps(wb, si, { filters: v.filters, hiddenRows: v.hiddenRows, hiddenCols: v.hiddenCols, zoom: v.zoom, frozen: v.frozen, frozenCols: v.frozenCols }), { local: !can.edit }); toast.push({ tone: "ok", title: L(`ใช้มุมมอง "${v.name}"`, `Applied view "${v.name}"`, `已应用视图“${v.name}”`) }); return; }
      case "viewDelete": { const vs = (sh.views ?? []).filter((_, i) => i !== arg); commit(setSheetProps(wb, si, { views: vs.length ? vs : undefined })); return; }
      case "personCol": { if (!allowed("sheet")) return; const c = arg as number; const ct = { ...(sh.colTypes ?? {}) }; if (isPersonCol(c)) delete ct[c]; else ct[c] = { t: "person" }; commit(setSheetProps(wb, si, { colTypes: Object.keys(ct).length ? ct : undefined })); return; }
    }
  };

  // ── คีย์บอร์ด ────────────────────────────────────────────────
  const onKey = (e: React.KeyboardEvent) => {
    if (edit || !sh || mention) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key, K = k.length === 1 ? k.toLowerCase() : k;
    const nav = (dr: number, dc: number) => { e.preventDefault(); const p = mod ? jump(active, dr, dc) : moveBy(active, dr, dc); select(p, e.shiftKey); };
    if (e.altKey && k === "ArrowDown") { e.preventDefault(); openPicker(active); return; }
    if (k === "ArrowDown") return nav(1, 0);
    if (k === "ArrowUp") return nav(-1, 0);
    if (k === "ArrowRight") return nav(0, 1);
    if (k === "ArrowLeft") return nav(0, -1);
    if (k === "Tab") { e.preventDefault(); select(moveBy(active, 0, e.shiftKey ? -1 : 1)); return; }
    if ((e.altKey && k === "ArrowDown") || (k === "Enter" && !e.shiftKey && !mod && !e.altKey && (() => { const d = tAt(active.r, active.c); return !!d && (PICKER_KINDS as string[]).includes(d.t); })())) { e.preventDefault(); if (!openPicker(active)) select(moveBy(active, 1, 0)); return; }
    if (k === "Enter") { e.preventDefault(); if (mod || e.altKey) { startEdit(active); return; } select(moveBy(active, e.shiftKey ? -1 : 1, 0)); return; }
    if (k === "PageDown" || k === "PageUp") { e.preventDefault(); select(moveBy(active, (k === "PageDown" ? 1 : -1) * Math.max(1, Math.floor(scroll.h / ROW_H) - 2), 0), e.shiftKey); return; }
    if (k === "Home") { e.preventDefault(); select(mod ? { r: 0, c: 0 } : { r: active.r, c: 0 }, e.shiftKey); return; }
    if (k === "End") { e.preventDefault(); select(mod ? { r: Math.max(0, ex.rows - 1), c: Math.max(0, ex.cols - 1) } : { r: active.r, c: Math.max(0, ex.cols - 1) }, e.shiftKey); return; }
    if (k === "F2") { e.preventDefault(); startEdit(active); return; }
    if (k === "F5") { e.preventDefault(); run("goto"); return; }
    if (k === "Delete" || k === "Backspace") { e.preventDefault(); run("clear", "contents"); return; }
    if (k === "Escape") { clipRef.current = null; setPainter(null); setExtra([]); bump((x) => x + 1); return; }
    if (e.altKey && !mod && (k === "=" || e.code === "Equal")) { e.preventDefault(); autoSum("SUM"); return; }
    if (mod && e.altKey && (K === "v" || e.code === "KeyV")) { e.preventDefault(); setDlg("pasteSpecial"); return; }
    if (mod && e.shiftKey && (K === "l" || e.code === "KeyL")) { e.preventDefault(); toggleFilter(); return; }
    if (mod && (k === "`" || e.code === "Backquote")) { e.preventDefault(); setShowF((x) => !x); return; }
    if (mod && e.shiftKey && (k === ";" || k === ":")) { e.preventDefault(); run("stamp", "time"); return; }
    if (mod && k === ";") { e.preventDefault(); run("stamp", "date"); return; }
    if (mod && e.shiftKey && (k === "(" || e.code === "Digit9")) { e.preventDefault(); run("unhideRows"); return; }
    if (mod && e.shiftKey && (k === ")" || e.code === "Digit0")) { e.preventDefault(); run("unhideCols"); return; }
    if (mod && e.shiftKey && (k === "%" || e.code === "Digit5")) { e.preventDefault(); run("numCode", "0%"); return; }
    if (mod && e.shiftKey && (k === "!" || e.code === "Digit1")) { e.preventDefault(); run("numCode", "#,##0.00"); return; }
    if (mod && e.shiftKey && (k === "$" || e.code === "Digit4")) { e.preventDefault(); run("numFmt", "thb"); return; }
    if (mod && e.shiftKey && (k === "#" || e.code === "Digit3")) { e.preventDefault(); run("numCode", "dd/mm/yyyy"); return; }
    if (mod && k === "9") { e.preventDefault(); run("hideRows"); return; }
    if (mod && k === "0") { e.preventDefault(); run("hideCols"); return; }
    if (mod && k === "1") { e.preventDefault(); run("formatDialog"); return; }
    if (mod && k === "5") { e.preventDefault(); run("toggle", "s"); return; }
    if (mod && k === " ") { e.preventDefault(); setSel({ a: { r: 0, c: rect.c1 }, b: { r: rows - 1, c: rect.c2 } }); return; }
    if (e.shiftKey && !mod && k === " ") { e.preventDefault(); setSel({ a: { r: rect.r1, c: 0 }, b: { r: rect.r2, c: cols - 1 } }); return; }
    if (mod && k === "-") { e.preventDefault(); if (rect.r1 === 0 && rect.r2 === rows - 1) run("delCols"); else run("delRows"); return; }
    if (mod && (k === "+" || (e.shiftKey && k === "="))) { e.preventDefault(); if (rect.r1 === 0 && rect.r2 === rows - 1) run("insCols", false); else run("insRows", false); return; }
    if (mod) {
      switch (K) {
        case "z": e.preventDefault(); if (e.shiftKey) redo(); else undo(); return;
        case "y": e.preventDefault(); redo(); return;
        case "a": e.preventDefault(); setSel({ a: { r: 0, c: 0 }, b: { r: Math.max(rows - 1, 0), c: cols - 1 } }); return;
        case "d": e.preventDefault(); fillDir("down"); return;
        case "r": e.preventDefault(); fillDir("right"); return;
        case "b": e.preventDefault(); run("toggle", "b"); return;
        case "i": e.preventDefault(); run("toggle", "i"); return;
        case "u": e.preventDefault(); run("toggle", "u"); return;
        case "f": e.preventDefault(); run("find"); return;
        case "h": e.preventDefault(); run("replace"); return;
        case "g": e.preventDefault(); run("goto"); return;
        case "e": e.preventDefault(); doFlash(); return;
      }
    }
    if (!mod && !e.altKey && k.length === 1) { e.preventDefault(); startEdit(active, k); }
  };

  // ── Ctrl+ล้อเมาส์ = ซูม ──
  useEffect(() => {
    const el = gridRef.current; if (!el) return;
    const h = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const w = wbRef.current; if (!w) return; const cur = w.sheets[si]?.zoom ?? 100; const z = Math.max(50, Math.min(200, cur + (e.deltaY < 0 ? 10 : -10))); if (z !== cur) { const nw = setSheetProps(w, si, { zoom: z === 100 ? undefined : z }); wbRef.current = nw; setWb(nw); if (can.edit) setDirty(true); } };
    el.addEventListener("wheel", h, { passive: false }); return () => el.removeEventListener("wheel", h);
  }, [si, can.edit, wb != null]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── เมาส์ ───────────────────────────────────────────────────
  useEffect(() => {
    const up = () => {
      if (dragRef.current === "fill" && fillTo && wbRef.current) {
        const to = norm({ r: Math.min(rect.r1, fillTo.r), c: Math.min(rect.c1, fillTo.c) }, { r: Math.max(rect.r2, fillTo.r), c: Math.max(rect.c2, fillTo.c) });
        const vertical = Math.abs(fillTo.r - (fillTo.r > rect.r2 ? rect.r2 : rect.r1)) >= Math.abs(fillTo.c - (fillTo.c > rect.c2 ? rect.c2 : rect.c1));
        const target = vertical ? { ...rect, r1: to.r1, r2: to.r2 } : { ...rect, c1: to.c1, c2: to.c2 };
        if ((target.r1 !== rect.r1 || target.r2 !== rect.r2 || target.c1 !== rect.c1 || target.c2 !== rect.c2) && canEditCells([target])) { commit(fill(wbRef.current, si, rect, target)); setSel({ a: { r: target.r1, c: target.c1 }, b: { r: target.r2, c: target.c2 } }); }
      }
      if (dragRef.current === "sel" && painter) applyPainter(rect);
      dragRef.current = null; setFillTo(null);
    };
    window.addEventListener("mouseup", up); return () => window.removeEventListener("mouseup", up);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const refInsertable = (t: string) => t.startsWith("=") && /[=(,+\-*/^&<>:]\s*$/.test(t);
  const onCellDown = (e: React.MouseEvent, p: Pos) => {
    if (e.button !== 0) return;
    if (edit && edit.si === si && !(edit.r === p.r && edit.c === p.c) && refInsertable(edit.text)) { e.preventDefault(); const t = edit.text + addr(p.r, p.c); setEdit({ ...edit, text: t, caret: t.length }); return; }
    if (edit && !(edit.r === p.r && edit.c === p.c)) commitEdit();
    if (edit && edit.r === p.r && edit.c === p.c) return;
    dragRef.current = "sel";
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey) { setExtra((x) => [...x, rect]); setSel({ a: p, b: p }); }
    else { const m = mergeAt(p.r, p.c); if (m && !e.shiftKey) { setSel({ a: { r: m.r1, c: m.c1 }, b: { r: m.r1, c: m.c1 } }); setExtra([]); } else select(p, e.shiftKey); }
    gridRef.current?.focus({ preventScroll: true });
  };
  const onCellEnter = (p: Pos) => {
    if (dragRef.current === "sel") setSel((s) => ({ a: s.a, b: p }));
    else if (dragRef.current === "fill") setFillTo(p);
  };
  const overlapsMerge = () => merges.some((g) => g.r1 <= rect.r2 && rect.r1 <= g.r2 && g.c1 <= rect.c2 && rect.c1 <= g.c2);
  const cellCtx = (): CtxItem[] => {
    const cst = sh?.cells[addr(active.r, active.c)]?.st;
    return [...exCtx(active.r),
      { label: L("คัดลอก", "Copy", "复制"), icon: <Copy size={13} />, hint: "Ctrl+C", onClick: () => run("copy") },
      { label: L("ตัด", "Cut", "剪切"), icon: <Scissors size={13} />, hint: "Ctrl+X", disabled: !can.edit, onClick: () => run("cut") },
      { label: L("วาง", "Paste", "粘贴"), icon: <ClipboardPaste size={13} />, hint: "Ctrl+V", disabled: !can.edit, onClick: () => run("paste") },
      { label: L("วางเฉพาะค่า", "Paste values", "粘贴值"), disabled: !can.edit || !clipRef.current, onClick: () => run("pasteSpecial", "values") },
      { label: L("วางแบบพิเศษ…", "Paste special…", "选择性粘贴…"), hint: "Ctrl+Alt+V", disabled: !can.edit, onClick: () => run("pasteDialog") },
      { label: L("ล้างเนื้อหา", "Clear contents", "清除内容"), icon: <Eraser size={13} />, hint: "Delete", disabled: !can.edit, onClick: () => run("clear", "contents") },
      { label: L("ล้างรูปแบบ", "Clear formats", "清除格式"), disabled: !can.edit, onClick: () => run("clear", "formats") },
      "sep",
      { label: L("แท็กคน (@)", "Mention people (@)", "提及人员 (@)"), icon: <AtSign size={13} />, disabled: !can.edit, onClick: () => run("mention") },
      { label: L("ชนิดของช่อง (ช่วงที่เลือก)…", "Field type (selected range)…", "字段类型（所选区域）…"), icon: <ListChecks size={13} />, disabled: !can.edit, onClick: () => run("typeDialog", "range") },
      { label: sh?.cells[addr(active.r, active.c)]?.note ? L("แก้หมายเหตุ…", "Edit note…", "编辑注释…") : L("แทรกหมายเหตุ…", "Insert note…", "插入注释…"), icon: <Pencil size={13} />, disabled: !can.edit, onClick: () => run("note") },
      { label: L("แทรกลิงก์…", "Insert link…", "插入链接…"), icon: <Tags size={13} />, disabled: !can.edit, onClick: () => run("link") },
      { label: L("จัดรูปแบบเซลล์…", "Format cells…", "设置单元格格式…"), icon: <Palette size={13} />, hint: "Ctrl+1", disabled: !can.edit, onClick: () => run("formatDialog") },
      { label: L("คัดลอกรูปแบบ", "Format painter", "格式刷"), icon: <Paintbrush size={13} />, disabled: !can.edit, onClick: () => run("painter") },
      { label: overlapsMerge() ? L("ยกเลิกผสานเซลล์", "Unmerge cells", "取消合并") : L("ผสานและจัดกึ่งกลาง", "Merge & center", "合并后居中"), icon: <TableCellsMerge size={13} />, disabled: !can.edit, onClick: () => (overlapsMerge() ? run("unmerge") : run("merge", "center")) },
      "sep",
      { label: L("แทรกแถวด้านบน", "Insert row above", "上方插入行"), icon: <Rows3 size={13} />, disabled: !can.edit, onClick: () => run("insRows", false) },
      { label: L(`ลบแถว (${rect.r2 - rect.r1 + 1})`, `Delete row(s) (${rect.r2 - rect.r1 + 1})`, `删除行（${rect.r2 - rect.r1 + 1}）`), icon: <Trash2 size={13} />, danger: true, disabled: !can.edit, onClick: () => run("delRows") },
      { label: L("แทรกคอลัมน์ซ้าย", "Insert column left", "左侧插入列"), icon: <Columns3 size={13} />, disabled: !can.edit, onClick: () => run("insCols", false) },
      { label: L(`ลบคอลัมน์ (${rect.c2 - rect.c1 + 1})`, `Delete column(s) (${rect.c2 - rect.c1 + 1})`, `删除列（${rect.c2 - rect.c1 + 1}）`), icon: <Trash2 size={13} />, danger: true, disabled: !can.edit, onClick: () => run("delCols") },
      "sep",
      { label: L("เรียง น้อย → มาก", "Sort A → Z", "升序"), icon: <ArrowDownAZ size={13} />, disabled: !can.edit, onClick: () => run("sort", 1) },
      { label: L("เรียง มาก → น้อย", "Sort Z → A", "降序"), icon: <ArrowUpZA size={13} />, disabled: !can.edit, onClick: () => run("sort", -1) },
      { label: L("กรองเฉพาะค่านี้", "Filter by this value", "按此值筛选"), icon: <Filter size={13} />, onClick: () => setFilter(active.c, { values: [filterTextOf(active.r, active.c) || "(ว่าง)"] }) },
      { label: L("กรองตามสีพื้นของช่องนี้", "Filter by this cell's color", "按单元格颜色筛选"), icon: <Filter size={13} />, onClick: () => setFilter(active.c, { color: cst?.bg ?? "none", ck: "bg" }) },
      { label: L("กรองตามสีตัวอักษรของช่องนี้", "Filter by this font color", "按字体颜色筛选"), icon: <Filter size={13} />, onClick: () => setFilter(active.c, { color: cst?.fc ?? "none", ck: "fc" }) },
      "sep",
      { label: L("ตรวจสอบข้อมูล…", "Data validation…", "数据验证…"), icon: <ListChecks size={13} />, disabled: !can.edit, onClick: () => run("validation") },
      { label: L("จัดรูปแบบตามเงื่อนไข…", "Conditional formatting…", "条件格式…"), icon: <Highlighter size={13} />, disabled: !can.edit, onClick: () => run("cfManage") },
      { label: L("ตั้งชื่อช่วง…", "Define name…", "定义名称…"), icon: <Tags size={13} />, disabled: !can.edit, onClick: () => run("names", "new") },
    ];
  };
  /** ลบแถวตัวอย่าง (คลิกขวาที่แถวตัวอย่าง) */
  const exCtx = (r: number): CtxItem[] => (exRowsSet.has(r) && can.edit && wb ? [{ label: L("ลบแถวตัวอย่างทั้งหมด", "Remove all example rows", "删除全部示例行"), icon: <Trash2 size={13} />, danger: true, onClick: () => { commit(withoutExamples(wb)); toast.push({ tone: "ok", title: L("ลบแถวตัวอย่างแล้ว", "Example rows removed", "已删除示例行") }); } }] : []);
  const rowCtx = (): CtxItem[] => [...exCtx(rect.r1),
    { label: L("แทรกแถวด้านบน", "Insert rows above", "上方插入行"), icon: <Rows3 size={13} />, disabled: !can.edit, onClick: () => run("insRows", false) },
    { label: L("แทรกแถวด้านล่าง", "Insert rows below", "下方插入行"), icon: <Rows3 size={13} />, disabled: !can.edit, onClick: () => run("insRows", true) },
    { label: L("ลบแถว", "Delete rows", "删除行"), icon: <Trash2 size={13} />, danger: true, disabled: !can.edit, onClick: () => run("delRows") },
    "sep",
    { label: L("ความสูงแถว…", "Row height…", "行高…"), icon: <Ruler size={13} />, disabled: !can.edit, onClick: () => run("sizeDialog", "row") },
    { label: L("ปรับความสูงอัตโนมัติ", "AutoFit row height", "自动调整行高"), disabled: !can.edit, onClick: () => run("autofitRows") },
    { label: L("ซ่อนแถว", "Hide rows", "隐藏行"), icon: <EyeOff size={13} />, hint: "Ctrl+9", disabled: !can.edit, onClick: () => run("hideRows") },
    { label: L("แสดงแถว", "Unhide rows", "取消隐藏行"), icon: <Eye size={13} />, disabled: !can.edit, onClick: () => run("unhideRows") },
    { label: L("จัดกลุ่มแถว", "Group rows", "组合行"), icon: <Group size={13} />, disabled: !can.edit, onClick: () => run("group", "row") },
    { label: L("ยกเลิกกลุ่มแถว", "Ungroup rows", "取消组合行"), disabled: !can.edit, onClick: () => run("ungroup", "row") },
  ];
  const colCtx = (c: number, x: number, y: number): CtxItem[] => [
    { label: L("แทรกคอลัมน์ซ้าย", "Insert columns left", "左侧插入列"), icon: <Columns3 size={13} />, disabled: !can.edit, onClick: () => run("insCols", false) },
    { label: L("แทรกคอลัมน์ขวา", "Insert columns right", "右侧插入列"), icon: <Columns3 size={13} />, disabled: !can.edit, onClick: () => run("insCols", true) },
    { label: L("ลบคอลัมน์", "Delete columns", "删除列"), icon: <Trash2 size={13} />, danger: true, disabled: !can.edit, onClick: () => run("delCols") },
    "sep",
    { label: L("เรียง / กรองคอลัมน์นี้…", "Sort / filter this column…", "排序/筛选此列…"), icon: <Filter size={13} />, onClick: () => setColMenu({ x, y, c }) },
    { label: L("ความกว้างคอลัมน์…", "Column width…", "列宽…"), icon: <Ruler size={13} />, disabled: !can.edit, onClick: () => run("sizeDialog", "col") },
    { label: L("ปรับความกว้างอัตโนมัติ", "AutoFit column width", "自动调整列宽"), onClick: () => autoFit(c) },
    { label: L("ซ่อนคอลัมน์", "Hide columns", "隐藏列"), icon: <EyeOff size={13} />, hint: "Ctrl+0", disabled: !can.edit, onClick: () => run("hideCols") },
    { label: L("แสดงคอลัมน์", "Unhide columns", "取消隐藏列"), icon: <Eye size={13} />, disabled: !can.edit, onClick: () => run("unhideCols") },
    { label: L("จัดกลุ่มคอลัมน์", "Group columns", "组合列"), icon: <Group size={13} />, disabled: !can.edit, onClick: () => run("group", "col") },
    "sep",
    { label: (() => { const t = sh?.colTypes?.[c]; const k = t === "person" ? "person" : t?.t; const m = KIND_META.find((x) => x.t === k); return m ? L(`ชนิดคอลัมน์: ${m.th}…`, `Column type: ${m.en}…`, `列类型：${m.zh}…`) : L("ชนิดคอลัมน์…", "Column type…", "列类型…"); })(), icon: <ListChecks size={13} />, disabled: !can.edit, onClick: () => run("typeDialog", "col") },
    { label: isPersonCol(c) ? L("ชนิดคอลัมน์: บุคคล ✓ (กดเพื่อยกเลิก)", "Column type: Person ✓ (click to remove)", "列类型：人员 ✓（点击取消）") : L("ตั้งเป็นคอลัมน์บุคคล (@ เลือกคน)", "Set as Person column (@ picker)", "设为人员列（@ 选人）"), icon: <AtSign size={13} />, disabled: !can.edit, onClick: () => run("personCol", c) },
  ];

  // ── ช่วยพิมพ์สูตร ─────────────────────────────────────────────
  const fctx = edit && edit.text.startsWith("=") ? formulaContext(edit.text, edit.caret ?? edit.text.length) : null;
  const prefix = fctx?.prefix ?? null;
  const sugs = useMemo(() => {
    if (!prefix) return [] as { name: string; kind: "fn" | "name" }[];
    const p = prefix.toUpperCase();
    const fns = [...new Set([...FUNC_NAMES, ...Object.keys(FN_DOCS)])].filter((n) => n.startsWith(p) && n !== p).sort().slice(0, 8).map((name) => ({ name, kind: "fn" as const }));
    const nms = (wb?.names ?? []).filter((n) => n.name.toUpperCase().startsWith(p)).slice(0, 4).map((n) => ({ name: n.name, kind: "name" as const }));
    return [...nms, ...fns].slice(0, 9);
  }, [prefix, wb?.names]);
  const showSugs = !!edit && sugs.length > 0 && !ac.hidden;
  const acceptSug = (i: number) => {
    if (!edit || !fctx || !sugs[i]) return;
    const s = sugs[i], caret = edit.caret ?? edit.text.length;
    const ins = s.kind === "fn" ? `${s.name}(` : s.name;
    const text = edit.text.slice(0, fctx.prefixStart) + ins + edit.text.slice(caret);
    const pos = fctx.prefixStart + ins.length;
    setEdit({ ...edit, text, caret: pos });
    setAc({ i: 0, hidden: false });
    requestAnimationFrame(() => { const el = edit.from === "bar" ? barInputRef.current : cellInputRef.current; el?.focus(); el?.setSelectionRange(pos, pos); });
  };
  const toggleAbs = () => {
    if (!edit) return;
    const t = edit.text, caret = edit.caret ?? t.length;
    const re = /(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})/g; let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      if (caret < m.index || caret > m.index + m[0].length) continue;
      const st = (m[1] ? 2 : 0) + (m[3] ? 1 : 0); // 0 A1 · 3 $A$1 · 1 A$1 · 2 $A1
      const next = st === 0 ? 3 : st === 3 ? 1 : st === 1 ? 2 : 0;
      const rep = `${next & 2 ? "$" : ""}${m[2]}${next & 1 ? "$" : ""}${m[4]}`;
      const text = t.slice(0, m.index) + rep + t.slice(m.index + m[0].length);
      setEdit({ ...edit, text, caret: m.index + rep.length });
      return;
    }
  };
  const onEditKey = (e: React.KeyboardEvent<HTMLInputElement>, p: Pos) => {
    e.stopPropagation();
    if (showSugs) {
      if (e.key === "ArrowDown") { e.preventDefault(); setAc((a) => ({ ...a, i: (a.i + 1) % sugs.length })); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setAc((a) => ({ ...a, i: (a.i - 1 + sugs.length) % sugs.length })); return; }
      if (e.key === "Tab" || (e.key === "Enter" && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); acceptSug(Math.min(ac.i, sugs.length - 1)); return; }
      if (e.key === "Escape") { e.preventDefault(); setAc((a) => ({ ...a, hidden: true })); return; }
    }
    if (e.key === "F4") { e.preventDefault(); toggleAbs(); return; }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commitEdit(null, true); return; }
    if (e.key === "Enter") { e.preventDefault(); commitEdit(moveBy(p, e.shiftKey ? -1 : 1, 0)); return; }
    if (e.key === "Tab") { e.preventDefault(); commitEdit(moveBy(p, 0, e.shiftKey ? -1 : 1)); return; }
    if (e.key === "Escape") { e.preventDefault(); cancelEdit(); return; }
  };
  const onEditChange = (e: React.ChangeEvent<HTMLInputElement>, from: Edit["from"]) => {
    const text = e.target.value, caret = e.target.selectionStart ?? text.length;
    if (text === "@" && edit) { openMention({ r: edit.r, c: edit.c }); return; }
    setEdit((x) => (x ? { ...x, text, caret, from } : x));
    setAc({ i: 0, hidden: false });
  };
  const trackCaret = (e: React.SyntheticEvent<HTMLInputElement>) => { const c = e.currentTarget.selectionStart ?? 0; setEdit((x) => (x && x.caret !== c ? { ...x, caret: c } : x)); };

  // ── แสดงผล ─────────────────────────────────────────────────
  // เมนูคลิกขวาสร้างหลังเลือกช่วงใหม่แล้ว (เดิมสร้างด้วยการเลือกก่อนหน้า → "แทรกแถว" ไปแทรกผิดแถว)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ctxReq) return; setCtx({ x: ctxReq.x, y: ctxReq.y, items: ctxReq.kind === "row" ? rowCtx() : ctxReq.kind === "col" ? colCtx(ctxReq.c ?? 0, ctxReq.x, ctxReq.y) : cellCtx() }); setCtxReq(null); }, [ctxReq]);
  if (loadErr) return <div className="p-4 sm:p-6"><EmptyState icon={<CloudOff size={28} />} title={L("เปิดไฟล์ไม่ได้", "Couldn't open the file", "无法打开文件")} body={loadErr} /><div className="text-center"><Link href="/admin/sheets" className="text-brand text-sm">{L("← กลับไปรายการไฟล์", "← Back to files", "← 返回文件列表")}</Link></div></div>;
  if (!wb || !sh || !eng || !meta) return (
    // โครงหน้าระหว่างโหลด (เห็นรูปชีตทันที ไม่ใช่จอว่าง)
    <div className="p-4 sm:p-6 space-y-3" aria-busy="true" data-guide="sheet-loading">
      <div className="flex items-center gap-2 text-muted text-sm"><Loader2 size={16} className="animate-spin" />{pend ? L(`กำลังเตรียม ${pend.rows.toLocaleString()} แถว…`, `Preparing ${pend.rows.toLocaleString()} rows…`, `正在准备 ${pend.rows.toLocaleString()} 行…`) : L("กำลังเปิดไฟล์…", "Opening…", "正在打开…")}</div>
      {pend && pendErr ? <PendingChip p={pend} err={pendErr} onRetry={() => { setPendErr(null); void pend.retry().catch(() => undefined); watchPending(pend); }} L={L} /> : null}
      <div className="h-[86px] rounded-2xl bg-surface2/70 animate-pulse" />
      <div className="rounded-xl border border-line overflow-hidden">{Array.from({ length: 14 }, (_, i) => <div key={i} className="flex border-b border-line">{Array.from({ length: 8 }, (_, j) => <div key={j} className={`h-[26px] flex-1 border-r border-line ${i === 0 ? "bg-surface2" : ""}`}>{i && j < 4 ? <span className="block m-2 h-2 rounded bg-surface2 animate-pulse" style={{ width: `${40 + ((i * 7 + j * 13) % 50)}%` }} /> : null}</div>)}</div>)}</div>
    </div>
  );

  const activeCell = sh.cells[addr(active.r, active.c)];
  const barText = edit ? edit.text : editText(activeCell);
  const selLabel = rect.r1 === rect.r2 && rect.c1 === rect.c2 ? addr(active.r, active.c) : `${addr(rect.r1, rect.c1)}:${addr(rect.r2, rect.c2)}`;
  const hhmm = savedAt ? savedAt.toLocaleTimeString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
  const stats = (() => {
    if (rect.r1 === rect.r2 && rect.c1 === rect.c2) return null;
    let n = 0, s = 0, k = 0; const area = (rect.r2 - rect.r1 + 1) * (rect.c2 - rect.c1 + 1);
    if (area > 50_000) return null;
    // ไล่เฉพาะช่องในช่วงที่เลือก (≤ 50,000) แทนทุกช่องในชีต — ชีตใหญ่ไม่หน่วงทุกครั้งที่วาด
    for (let r = rect.r1; r <= rect.r2; r++) { if (hiddenR.has(r)) continue; for (let c = rect.c1; c <= rect.c2; c++) { if (!sh.cells[addr(r, c)]) continue; const v = eng.value(si, r, c); if (v != null && v !== "") k++; if (typeof v === "number") { n++; s += v; } } }
    return { n, s, k };
  })();
  const inSel = (r: number, c: number) => inR(rect, r, c) || extra.some((g) => inR(g, r, c));
  const inFill = (r: number, c: number) => !!fillTo && r >= Math.min(rect.r1, fillTo.r) && r <= Math.max(rect.r2, fillTo.r) && c >= Math.min(rect.c1, fillTo.c) && c <= Math.max(rect.c2, fillTo.c) && !inR(rect, r, c);
  const W = RN_W + colLeft[cols];
  const readonly = !can.edit || structBusy;
  // เคอร์เซอร์คนอื่นบนชีตนี้: ช่องหลัก (กรอบสี + ป้ายชื่อ) และช่วงที่เลือก (แต้มสีอ่อน)
  const peerAt = new Map<string, CollabPeer>(), peerRanges: { g: Rect; color: string }[] = [];
  for (const pr of collab.cursors[sh.name] ?? []) { if (pr.cell) peerAt.set(pr.cell, pr); const g = pr.range ? parseRange(pr.range) : null; if (g) peerRanges.push({ g, color: pr.color }); }
  const activeVal = validationAt(sh, active.r, active.c);
  const renderedRows = new Set<number>([...lay.frozenRows, ...lay.vis.slice(first, last + 1)]);
  const renderedCols = new Set<number>([...frozenCols, ...visCols]);
  const grid = sh.noGrid ? "" : "border-r border-b border-line/60";
  const fd = (fctx?.fn && FN_DOCS[fctx.fn]) || null;

  const renderCell = (r: number, c: number, inFrozenCols: boolean) => {
    const m = mergeAt(r, c);
    let w = cw(c), h = rh(r), top = 0, left = inFrozenCols ? colLeft[c] : RN_W + colLeft[c], er = r, ec = c;
    if (m) {
      let ar = m.r1; while (ar <= m.r2 && !renderedRows.has(ar)) ar++;
      let acn = m.c1; while (acn <= m.c2 && !renderedCols.has(acn)) acn++;
      if (ar !== r || acn !== c) return null;
      er = m.r1; ec = m.c1;
      w = colLeft[m.c2 + 1] - colLeft[m.c1]; left = inFrozenCols ? colLeft[m.c1] : RN_W + colLeft[m.c1];
      h = 0; for (let y = m.r1; y <= m.r2; y++) h += rh(y);
      for (let y = m.r1; y < r; y++) top -= rh(y);
    }
    const k = addr(er, ec), cell = sh.cells[k];
    const isEdit = !!edit && edit.si === si && edit.r === er && edit.c === ec && edit.from === "cell";
    const v: Val = cell ? eng.value(si, er, ec) : null;
    const disp: { text: string; color?: string } = showF && cell?.f ? { text: "=" + cell.f } : cell ? displayCell(v, cell) : { text: "" };
    const tst = tableAt?.(er, ec) ?? null;
    const cf = cfAt ? cfAt(er, ec) : null;
    const st: CellStyle | null = tst || cell?.st || cf?.st ? { ...(tst ?? {}), ...(cell?.st ?? {}), ...(cf?.st ?? {}) } : null;
    const num = typeof v === "number" && cell?.fmt !== "text" && !showF;
    const isActive = m ? inR(m, active.r, active.c) : active.r === r && active.c === c;
    const selected = m ? inR(rect, m.r1, m.c1) || extra.some((g) => inR(g, m.r1, m.c1)) : inSel(r, c);
    const cutMark = clipRef.current?.cut && clipRef.current.cut.si === si && inR(clipRef.current.cut.rect, er, ec);
    const vrule = circles && cell ? validationAt(sh, er, ec) : undefined;
    const invalid = vrule ? !checkValidation(eng, si, vrule, v, er, ec) : false;
    const css: React.CSSProperties = { position: "absolute", left, top, width: w, height: h };
    const ha = st?.ha ?? (num ? "right" : typeof v === "boolean" || v instanceof FErr ? "center" : "left");
    if (st) {
      if (st.bg) css.background = st.bg;
      const color = disp.color ?? st.fc ?? (st.bg ? "#111827" : undefined); if (color) css.color = color;
      if (st.b) css.fontWeight = 700; if (st.i) css.fontStyle = "italic";
      if (st.u || st.s) css.textDecoration = [st.u ? "underline" : "", st.s ? "line-through" : ""].join(" ").trim();
      if (st.ff) css.fontFamily = `"${st.ff}", sans-serif`;
      if (st.fs) css.fontSize = `${(st.fs * 4) / 3}px`;
    } else if (disp.color) css.color = disp.color;
    const wrap = !!st?.wrap;
    const inner: React.CSSProperties = { display: "flex", height: "100%", alignItems: st?.va === "top" ? "flex-start" : st?.va === "bottom" ? "flex-end" : "center", justifyContent: ha === "right" ? "flex-end" : ha === "center" ? "center" : "flex-start", paddingLeft: 6 + (st?.ind ?? 0) * 10, paddingRight: 6, textAlign: ha === "justify" ? "justify" : (ha as "left") };
    const bord = st && (st.bt || st.bb || st.bl || st.br) ? { borderTop: st.bt ? `${BORDER_CSS[st.bt.s]} ${st.bt.c ?? "#000"}` : undefined, borderBottom: st.bb ? `${BORDER_CSS[st.bb.s]} ${st.bb.c ?? "#000"}` : undefined, borderLeft: st.bl ? `${BORDER_CSS[st.bl.s]} ${st.bl.c ?? "#000"}` : undefined, borderRight: st.br ? `${BORDER_CSS[st.br.s]} ${st.br.c ?? "#000"}` : undefined } : null;
    const head = !!af && er === af.r && ec >= af.c1 && ec <= af.c2;
    const td = tAt(er, ec);
    const vl = !td ? validationAt(sh, er, ec) : undefined;
    const listV = isActive && !isEdit && can.edit && ((td && (PICKER_KINDS as string[]).includes(td.t)) || (vl?.type === "list" && vl.dropdown !== false));
    const linkOpen = (e: React.MouseEvent) => { if (cell?.link && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); window.open(cell.link, "_blank", "noopener"); } };
    const plain = <span className={wrap ? "whitespace-normal break-words leading-tight overflow-hidden max-h-full" : "whitespace-nowrap overflow-hidden text-ellipsis"} style={st?.rot ? { transform: `rotate(${-st.rot}deg)`, display: "inline-block" } : undefined}>{disp.text}</span>;
    let content: React.ReactNode = plain;
    if (showF) content = plain;
    else if (cell?.ppl?.length) content = <PeopleStack ppl={cell.ppl} width={w} />;
    else if (td?.t === "bill" && v != null && v !== "") content = (
      <span className="flex items-center gap-1 min-w-0 w-full">
        <span className="font-mono text-[12px] whitespace-nowrap overflow-hidden text-ellipsis" translate="no">{String(v)}</span>
        {cell?.bill && canOpenBill(cell.bill) ? <button type="button" data-guide="sheet-bill-open" aria-label={L(`เปิดบิล ${String(v)}`, `Open bill ${String(v)}`, `打开账单 ${String(v)}`)} title={L("ดูบิลนี้ (ไม่ออกจากชีต)", "View this bill (stays in the sheet)", "查看此账单（不离开表格）")}
          onMouseDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={() => setBillOpen({ no: String(v), ref: cell.bill! })}
          className="shrink-0 h-[18px] w-[18px] grid place-items-center rounded text-brand hover:bg-brand/10"><ReceiptText size={12} /></button> : null}
        {cell?.bill?.s === "lark" ? <span className="shrink-0 text-[9px] font-semibold px-1 rounded border border-[#C9B37E] text-[#7A5E22] bg-[#FBF6EA] dark:bg-[#2C2619] dark:text-[#E2C98F] dark:border-[#6B5A30]" translate="no">Lark</span> : null}
      </span>);
    else if (td?.t === "person" && typeof v === "string" && v) content = (
      <span className="flex items-center gap-1 min-w-0 w-full" title={L("ยังไม่จับคู่กับผู้ใช้ในระบบ — ดับเบิลคลิก/พิมพ์ @ เพื่อเลือกคนที่ถูกต้อง (เปลี่ยนเฉพาะช่องนี้)", "Not matched to a user — double-click or type @ to pick the right person (this cell only)", "尚未匹配用户 — 双击或输入 @ 选择正确人员（仅此单元格）")}>
        <span className="whitespace-nowrap overflow-hidden text-ellipsis">{v}</span>
        <span data-guide="sheet-person-unmatched" className="shrink-0 text-[9.5px] leading-[14px] px-1 rounded bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">{L("ยังไม่จับคู่", "unmatched", "未匹配")}</span>
      </span>);
    else if (td?.t === "check") content = <button type="button" role="checkbox" aria-checked={v === true} aria-label={addr(er, ec)} onMouseDown={(e) => { e.stopPropagation(); select({ r: er, c: ec }); gridRef.current?.focus({ preventScroll: true }); }} onClick={() => { if (can.edit && canEditCells([{ r1: er, c1: ec, r2: er, c2: ec }])) putCell({ r: er, c: ec }, { ...(cell ?? { v: null }), v: !(v === true) }); }} className={`mx-auto h-[15px] w-[15px] rounded-[4px] border grid place-items-center ${v === true ? "bg-brand border-brand text-white" : "border-muted/60 bg-surface"}`}>{v === true ? <Check size={11} /> : null}</button>;
    else if ((td?.t === "select" || td?.t === "multi" || td?.t === "lookup" || (vl?.type === "list")) && typeof v === "string" && v && !/^[-—–]$/.test(v.trim())) content = <span className="flex gap-1 overflow-hidden">{(td?.t === "multi" || td?.many ? splitMulti(v) : [v]).map((x, i) => <OptChip key={x} opts={td?.opts} v={x} i={i} />)}</span>;
    else if (td?.t === "product" && td.many && typeof v === "string" && v) content = <span className="flex gap-1 overflow-hidden">{splitMulti(v).map((x, i) => <span key={`${x}${i}`} className="shrink-0 h-[20px] px-1.5 rounded-full bg-brand/10 text-brand font-mono text-[11px] leading-[20px] max-w-[160px] truncate">{String(x)}</span>)}</span>;
    else if (td?.t === "product" && typeof v === "string" && v) content = <span className="font-mono text-[12px] whitespace-nowrap overflow-hidden text-ellipsis">{v}</span>;
    else if (td?.t === "rating") content = <span className="flex text-[13px] leading-none" aria-label={`${typeof v === "number" ? v : 0}/5`}>{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n}`} onMouseDown={(e) => { e.stopPropagation(); select({ r: er, c: ec }); }} onClick={() => { if (can.edit && canEditCells([{ r1: er, c1: ec, r2: er, c2: ec }])) putCell({ r: er, c: ec }, { ...(cell ?? { v: null }), v: v === n ? 0 : n }); }} className={typeof v === "number" && v >= n ? "text-amber-400" : "text-muted/40"}>★</button>)}</span>;
    else if (td?.t === "progress" && typeof v === "number") content = <span className="flex items-center gap-1.5 w-full"><span className="flex-1 h-[7px] rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /></span><span className="text-[11px] tnum">{Math.round(v * 100)}%</span></span>;
    else if (td?.t === "date" && typeof v === "string" && isoToSerial(v) != null) { const [yy, mo, dd] = v.trim().split("-"); content = <span title={L(`เก็บในไฟล์เป็น ${v} — แก้ช่องนี้แล้วระบบเก็บเป็นวันที่ให้`, `Stored as ${v} — editing converts it to a date`, `文件中为 ${v}`)} className="whitespace-nowrap">{`${dd}/${mo}/${td.be ? Number(yy) + 543 : yy}`}</span>; }
    else if (!cell && exRow && er === exRow.r && exRow.ex[ec]) content = <span data-guide="sheet-example-cell" className="whitespace-nowrap overflow-hidden text-ellipsis italic text-muted/70">{exRow.ex[ec]}</span>;
    else if (cell?.link) content = <span onMouseDown={linkOpen} title={L(`${cell.link} · Ctrl+คลิกเพื่อเปิด`, `${cell.link} · Ctrl+click to open`, `${cell.link} · Ctrl+单击打开`)} className="whitespace-nowrap overflow-hidden text-ellipsis text-blue-600 dark:text-blue-400 underline">{disp.text}</span>;
    return (
      <div key={c} data-cell={k} onMouseDown={(e) => onCellDown(e, { r: er, c: ec })} onMouseEnter={() => onCellEnter({ r, c })} onDoubleClick={() => startEdit({ r: er, c: ec })}
        onContextMenu={(e) => { e.preventDefault(); if (!inR(rect, er, ec)) select({ r: er, c: ec }); setCtxReq({ x: e.clientX, y: e.clientY, kind: "cell" }); }}
        title={lintAt?.has(k) ? lintAt.get(k)!.text : v instanceof FErr ? errHint(v.code, L) : cell?.f ? `=${cell.f}` : disp.text.length > 18 ? disp.text : undefined}
        style={css}
        className={`${grid} text-[12.5px] select-none ${m ? "z-[3]" : ""} ${v instanceof FErr ? "text-danger" : ""} ${!st?.bg ? (r < fr ? "font-semibold bg-surface2" : "bg-surface") : ""} ${painter ? "cursor-copy" : ""}`}>
        {cf?.bar ? <span className="pointer-events-none absolute left-[2px] top-[4px] bottom-[4px] rounded-sm opacity-60" style={{ width: Math.max(0, (w - 4) * cf.bar.pct), background: cf.bar.color }} /> : null}
        <div className="relative h-full w-full overflow-hidden" style={inner}>
          {cf?.icon ? <span className="mr-1 shrink-0 text-[11px]" style={{ color: cf.icon.color }}>{cf.icon.ch}</span> : null}
          {isEdit ? null : content}
        </div>
        {bord ? <span className="pointer-events-none absolute -left-px -top-px right-0 bottom-0" style={bord} /> : null}
        {selected ? <span className="pointer-events-none absolute inset-0 bg-brand/10" /> : null}
        {inFill(r, c) ? <span className="pointer-events-none absolute inset-0 bg-brand/5 outline-dashed outline-1 outline-brand/50 -outline-offset-1" /> : null}
        {cutMark ? <span className="pointer-events-none absolute inset-0 outline-dashed outline-1 outline-brand -outline-offset-2" /> : null}
        {invalid ? <span data-invalid="1" className="pointer-events-none absolute -inset-[3px] rounded-[50%] border-2 border-red-500" /> : null}
        {isEdit ? (
          <input ref={cellInputRef} autoFocus value={edit!.text} onChange={(e) => onEditChange(e, "cell")} onSelect={trackCaret} onKeyUp={trackCaret}
            onKeyDown={(e) => onEditKey(e, { r: er, c: ec })}
            onFocus={(e) => { const t = e.currentTarget; const p = edit!.caret ?? t.value.length; t.setSelectionRange(p, p); }}
            style={{ width: Math.max(w, edit!.text.length * 8 + 20), height: Math.max(h, ROW_H) }}
            className="absolute left-0 top-0 px-1.5 text-[12.5px] bg-surface text-ink outline outline-2 outline-brand z-20 text-left" />
        ) : null}
        {isActive && !isEdit ? <span className="pointer-events-none absolute inset-0 outline outline-2 outline-brand -outline-offset-1 z-[4]" /> : null}
        {peerRanges.map((x, i) => inR(x.g, er, ec) ? <span key={`pr${i}`} className="pointer-events-none absolute inset-0" style={{ background: `${x.color}1f` }} /> : null)}
        {peerAt.has(k) ? (() => { const pr = peerAt.get(k)!; return (
          <span data-guide="sheet-peer-cursor" className="pointer-events-none absolute inset-0 z-[6]" style={{ outline: `2px solid ${pr.color}`, outlineOffset: -1 }}>
            <span className="absolute left-[-2px] bottom-full mb-px px-1 rounded-sm text-[10px] leading-[14px] text-white whitespace-nowrap shadow-sm z-[25]" style={{ background: pr.color }}>
              {pr.name}{pr.editing ? L(` · กำลังแก้ ${k}`, ` · editing ${k}`, ` · 正在编辑 ${k}`) : ""}</span>
          </span>); })() : null}
        {aiCells?.has(k) ? <span className="pointer-events-none absolute inset-0 z-[5] bg-amber-300/25 outline-dashed outline-1 outline-amber-500 -outline-offset-1" /> : null}
        {lintAt?.has(k) ? (() => { const lv = lintAt.get(k)!; return <span data-lint={lv.level} className={`pointer-events-none absolute inset-0 z-[4] ${lv.level === "error" ? "bg-red-500/[0.07] shadow-[inset_0_-2px_0_0_rgb(239_68_68)]" : lv.level === "warn" ? "bg-amber-400/[0.08] shadow-[inset_0_-2px_0_0_rgb(245_158_11)]" : "shadow-[inset_0_-2px_0_0_rgb(56_189_248/0.6)]"}`} />; })() : null}
        {head && !isEdit ? <button type="button" aria-label={L("ตัวกรอง", "Filter", "筛选")} onMouseDown={(e) => e.stopPropagation()} onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setColMenu({ x: b.left, y: b.bottom, c: ec }); }}
          className={`absolute right-0.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] grid place-items-center rounded border z-[5] ${filters[ec] ? "bg-brand text-white border-brand" : "bg-surface border-line text-muted"}`}>{filters[ec] ? <Filter size={10} /> : <ChevronDown size={11} />}</button> : null}
        {cell?.note ? <span title={cell.note} className="absolute right-0 top-0 w-0 h-0 border-l-[7px] border-l-transparent border-t-[7px] border-t-red-500 z-[5]" /> : null}
        {listV ? <button type="button" data-guide="sheet-validation-list" aria-label={L("เลือกจากรายการ", "Pick from list", "从列表选择")} onMouseDown={(e) => e.stopPropagation()} onClick={() => openPicker({ r: er, c: ec })}
          className="absolute -right-[20px] top-0 h-full w-[18px] grid place-items-center bg-surface border border-line rounded-sm z-[6] text-muted hover:text-ink"><ChevronDown size={12} /></button> : null}
        {isActive && !isEdit && activeVal?.prompt && (activeVal.prompt.t || activeVal.prompt.m) ? (
          <span className="pointer-events-none absolute left-2 top-full mt-1 z-[30] w-56 rounded-lg border border-line bg-surface shadow-pop px-2.5 py-1.5 text-[11.5px] text-ink whitespace-normal">{activeVal.prompt.t ? <b className="block">{activeVal.prompt.t}</b> : null}{activeVal.prompt.m}</span>
        ) : null}
        {can.edit && ((m && inR(m, rect.r2, rect.c2)) || (!m && r === rect.r2 && c === rect.c2)) && !isEdit ? (
          <span data-guide="sheet-fill-handle" onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); dragRef.current = "fill"; setFillTo({ r, c }); }}
            className="absolute right-[-3px] bottom-[-3px] h-[7px] w-[7px] bg-brand border border-white cursor-crosshair z-10" />
        ) : null}
      </div>
    );
  };
  const groupBtn = (axis: "row" | "col", at: number) => {
    const gs = axis === "row" ? sh.rowGroups : sh.colGroups;
    const gi = (gs ?? []).findIndex((g) => g.b + 1 === at);
    if (gi < 0) return null;
    const g = gs![gi];
    return <button type="button" aria-label={g.collapsed ? L("ขยายกลุ่ม", "Expand group", "展开组") : L("ยุบกลุ่ม", "Collapse group", "折叠组")} onMouseDown={(e) => e.stopPropagation()} onClick={() => commit(toggleGroup(wb, si, axis, gi), { local: !can.edit })}
      className="absolute left-0.5 top-1/2 -translate-y-1/2 h-[13px] w-[13px] grid place-items-center rounded-sm border border-muted/60 text-[10px] leading-none bg-surface text-ink z-[2]">{g.collapsed ? "+" : "−"}</button>;
  };
  const renderRow = (r: number, top: number | null, sticky: boolean, frozenIdx = 0) => {
    const h = rh(r);
    return (
      <div key={r} style={sticky ? { position: "sticky", top: HEAD_H + lay.frozenTop[frozenIdx], height: h, width: W, zIndex: 15 } : { position: "absolute", top: top!, height: h, width: W }} className="flex">
        <div onMouseDown={(e) => { if (e.button !== 0 || (e.target as HTMLElement).dataset.resize) return; dragRef.current = "sel"; setExtra([]); setSel((s) => (e.shiftKey ? { a: { r: s.a.r, c: 0 }, b: { r, c: cols - 1 } } : { a: { r, c: 0 }, b: { r, c: cols - 1 } })); gridRef.current?.focus({ preventScroll: true }); }}
          onContextMenu={(e) => { e.preventDefault(); if (!(r >= rect.r1 && r <= rect.r2)) setSel({ a: { r, c: 0 }, b: { r, c: cols - 1 } }); setCtxReq({ x: e.clientX, y: e.clientY, kind: "row" }); }}
          style={{ position: "sticky", left: 0, width: RN_W, height: h, zIndex: 12 }}
          className={`relative shrink-0 border-r border-b border-line text-[10.5px] text-center tnum cursor-pointer select-none flex items-center justify-center ${r >= rect.r1 && r <= rect.r2 ? "bg-brand/15 text-brand font-semibold" : "bg-surface2 text-muted"} ${r > 0 && hiddenR.has(r - 1) && !hid?.filtered.has(r - 1) ? "border-t-2 border-t-brand/40" : ""}`}>
          {groupBtn("row", r)}{srcMarks.row(r)}{r + 1}{exRowsSet.has(r) ? <span data-guide="sheet-example-badge" title={L("แถวตัวอย่าง — ระบบไม่ตรวจ/ไม่นำไปใช้ · แก้ช่องในแถว = กลายเป็นข้อมูลจริง", "Example row — never checked/applied · editing makes it real", "示例行")} className="absolute left-0 right-0 bottom-0 text-[8.5px] leading-[10px] bg-amber-200 text-amber-900 dark:bg-amber-400/30 dark:text-amber-200">{L("ตัวอย่าง", "EX", "示例")}</span> : null}
          <span data-resize="1" onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); if (!can.edit) return; const y0 = e.clientY, h0 = h; const row = e.currentTarget.parentElement!.parentElement as HTMLElement; let nh = h0; const mv = (ev: MouseEvent) => { nh = Math.max(8, h0 + ev.clientY - y0); row.style.height = `${nh}px`; }; const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); if (nh !== h0 && allowed("formatRows")) commit(setSizes(wb, si, "row", rect.r1 <= r && r <= rect.r2 && rect.c1 === 0 && rect.c2 === cols - 1 ? Array.from({ length: rect.r2 - rect.r1 + 1 }, (_, i) => rect.r1 + i) : [r], nh)); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
            onDoubleClick={(e) => { e.stopPropagation(); autoFitRows(r, r); }} className="absolute left-0 right-0 bottom-0 h-1.5 cursor-row-resize hover:bg-brand/30" />
        </div>
        {frozenCols.length ? <div style={{ position: "sticky", left: RN_W, width: frozenW, height: h, zIndex: 11, flexShrink: 0 }} className="relative border-r-2 border-r-brand/30">{frozenCols.map((c) => renderCell(r, c, true))}</div> : null}
        {visCols.map((c) => renderCell(r, c, false))}
      </div>
    );
  };
  const colHead = (c: number, inFrozen: boolean) => {
    const on = c >= rect.c1 && c <= rect.c2, f = filters[c];
    return (
      <div key={c} style={{ position: "absolute", left: inFrozen ? colLeft[c] : RN_W + colLeft[c], width: cw(c), height: HEAD_H }}
        onMouseDown={(e) => { if (e.button !== 0 || (e.target as HTMLElement).dataset.resize) return; dragRef.current = "sel"; setExtra([]); setSel((s) => (e.shiftKey ? { a: { r: 0, c: s.a.c }, b: { r: rows - 1, c } } : { a: { r: 0, c }, b: { r: rows - 1, c } })); gridRef.current?.focus({ preventScroll: true }); }}
        onContextMenu={(e) => { e.preventDefault(); if (!(c >= rect.c1 && c <= rect.c2)) setSel({ a: { r: 0, c }, b: { r: rows - 1, c } }); setCtxReq({ x: e.clientX, y: e.clientY, kind: "col", c }); }}
        className={`group text-[11.5px] font-semibold text-center leading-[26px] border-r border-white/10 select-none cursor-pointer ${on ? "bg-brand text-white" : "bg-[#132436] text-white/85"} ${on ? "" : srcMarks.colTone(c)} ${c > 0 && hiddenC.has(c - 1) ? "border-l-2 border-l-white/60" : ""}`}>
        {srcMarks.col(c)}{groupBtn("col", c)}{colName(c)}{isPersonCol(c) ? " @" : ""}
        <button type="button" aria-label={L("เมนูคอลัมน์", "Column menu", "列菜单")} onMouseDown={(e) => e.stopPropagation()} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setColMenu({ x: r.left, y: r.bottom, c }); }} data-guide={c === 0 ? "sheet-col-menu" : undefined}
          title={f ? L("มีตัวกรอง · เปิดเมนูคอลัมน์", "Filtered · column menu", "已筛选 · 列菜单") : L("เมนูคอลัมน์ (เรียง/กรอง/ชนิดช่อง)", "Column menu (sort/filter/type)", "列菜单（排序/筛选/类型）")}
          className={`absolute right-1 top-[4px] h-[18px] min-w-[18px] px-0.5 grid place-items-center rounded border transition ${f ? "bg-amber-300 text-[#132436] border-amber-200 opacity-100" : "border-white/25 bg-white/10 opacity-70 group-hover:opacity-100 hover:bg-white/25"}`}>{f ? <Filter size={11} strokeWidth={2.5} /> : <ChevronDown size={12} />}</button>
        <span data-resize="1" onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); const x0 = e.clientX, w0 = cw(c); let w = w0; const mv = (ev: MouseEvent) => { w = Math.max(30, w0 + ev.clientX - x0); (e.target as HTMLElement).parentElement!.style.width = `${w}px`; }; const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); if (w !== w0 && (!can.edit || allowed("formatColumns"))) commit(setSizes(wb, si, "col", [c], w), { local: !can.edit }); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
          onDoubleClick={(e) => { e.stopPropagation(); autoFit(c); }}
          className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-white/30" />
      </div>
    );
  };

  return (
    <div ref={rootRef} className="p-4 sm:p-6 flex flex-col gap-2 h-[calc(100dvh-4.5rem)] min-h-[520px] bg-bg">
      {/* หัวไฟล์ */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/admin/sheets" className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted" title={L("ไฟล์ทั้งหมด", "All files", "所有文件")}><ArrowLeft size={16} /></Link>
        {titleEdit != null ? (
          <input autoFocus value={titleEdit} onChange={(e) => setTitleEdit(e.target.value)} onBlur={() => void renameTitle()} onKeyDown={(e) => { if (e.key === "Enter") void renameTitle(); if (e.key === "Escape") setTitleEdit(null); }} className="input !h-8 w-72 font-semibold" />
        ) : (
          <button onClick={() => can.rename && setTitleEdit(meta.title)} className="text-[16px] font-bold truncate max-w-[50vw] inline-flex items-center gap-1.5 group" title={can.rename ? L("เปลี่ยนชื่อ", "Rename", "重命名") : undefined}>
            {meta.title}{can.rename ? <Pencil size={12} className="opacity-0 group-hover:opacity-60" /> : null}</button>
        )}
        {pend ? <PendingChip p={pend} err={pendErr} onRetry={() => { setPendErr(null); void pend.retry().catch(() => undefined); watchPending(pend); }} L={L} />
          : readonly ? <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-surface2 text-[11px] text-muted"><Lock size={11} />{L("ดูอย่างเดียว", "View only", "仅查看")}</span> : null}
        {prot ? <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-warn/10 text-warn text-[11px]"><Shield size={11} />{L("ชีตถูกป้องกัน", "Sheet protected", "工作表受保护")}</span> : null}
        {painter ? <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-brand/10 text-brand text-[11px]"><Paintbrush size={11} />{L("คัดลอกรูปแบบ — ลากเลือกช่องปลายทาง (Esc เลิก)", "Format painter — drag over target cells (Esc to stop)", "格式刷 — 拖选目标单元格（Esc 退出）")}</span> : null}
        {!meta.mine ? <span className="text-[11.5px] text-muted">{L("เจ้าของ", "Owner", "所有者")}: {meta.owner_name ?? "?"}</span> : null}
        {meta.source ? <span className="text-[11px] text-muted truncate max-w-[220px]" title={meta.source}>· {meta.source}</span> : null}
        {meta.limit ? <LimitChip used={countCells(wb)} limit={meta.limit} canManage={!!can.limit_manage} onManage={() => void manageLimit()} L={L} /> : null}
        {live ? <span className="ml-auto" /> : null}
        {live ? <PeerStack peers={collab.peers} L={L} onJump={(pr) => { const i = wb.sheets.findIndex((x) => x.name === pr.sheet); const pos = pr.cell ? parseAddr(pr.cell) : null; if (i >= 0) setSi(i); if (pos) select(pos); }} /> : null}
        {live ? <CollabChip status={collab.status} pending={collab.pending} busy={structBusy} viewOnly={!can.edit} L={L} /> : null}
        {collab.template ? <span data-guide="sheet-template-badge" className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-brand/10 text-brand text-[11px]" title={L("ไฟล์ผูกแม่แบบ — หัวตาราง/คอลัมน์แม่แบบล็อก · เพิ่มคอลัมน์ช่วยทางขวาได้", "Bound to a template — header/template columns are locked · helper columns on the right are OK", "已绑定模板 — 标题/模板列锁定 · 可在右侧加辅助列")}><Lock size={11} />{L("แม่แบบ", "Template", "模板")}: {(() => { const t = tplDef; return t ? L(t.th, t.en, t.zh) : collab.template.id; })()}</span> : null}
        <span data-guide="sheet-save-status" className={`${live ? "" : "ml-auto"} text-[11.5px] inline-flex items-center gap-1 ${saveErr ? "text-danger" : "text-muted"}`}>
          {readonly || live ? null : saving ? <><Loader2 size={12} className="animate-spin" />{L("กำลังบันทึก…", "Saving…", "保存中…")}</>
            : saveErr ? <><AlertTriangle size={12} />{L("บันทึกไม่สำเร็จ — จะลองใหม่", "Save failed — retrying", "保存失败 — 将重试")}</>
              : dirty ? <>{L("ยังไม่บันทึก", "Unsaved", "未保存")}</>
                : savedAt ? <><Check size={12} className="text-ok" />{L(`บันทึกแล้ว ${hhmm}`, `Saved ${hhmm}`, `已保存 ${hhmm}`)}</> : null}
        </span>
      </div>
      <SourceBanner info={src.info} sheetId={id} canApply={can.apply && can.edit && !readonly} saveFirst={() => (dirty ? save() : undefined)} onApplied={() => void src.reload()} />
      {conflict ? (
        <div role="alert" className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-[12.5px] flex flex-wrap items-center gap-2">
          <AlertTriangle size={14} className="text-warn" />
          <span>{L(`มีคนบันทึกไฟล์นี้หลังคุณเปิด (${conflict.by ?? "?"}) — งานของคุณยังไม่ได้บันทึก`, `Someone else saved this file after you opened it (${conflict.by ?? "?"}) — your changes aren't saved`, `有人在您打开后保存了此文件（${conflict.by ?? "?"}）— 您的修改尚未保存`)}</span>
          <span className="ml-auto flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => void load()}>{L("โหลดฉบับล่าสุด (ทิ้งของฉัน)", "Load latest (discard mine)", "加载最新（放弃我的）")}</Button>
            <Button size="sm" variant="danger" onClick={() => { versionRef.current = conflict.version; setConflict(null); }}>{L("บันทึกทับด้วยของฉัน", "Overwrite with mine", "用我的覆盖")}</Button>
          </span>
        </div>
      ) : null}

      {/* แถบเครื่องมือ (ribbon) */}
      <Ribbon tab={rtab} setTab={setRtab} run={run}
        s={{ st: st0, fmt: activeCell?.fmt, nf: activeCell?.nf, readonly, canUndo: undoRef.current.length > 0, canRedo: redoRef.current.length > 0, filterOn: filterOn || !!af, frozen: sh.frozen ?? 0, frozenCols: sh.frozenCols ?? 0, showFormulas: showF, noGrid: !!sh.noGrid, sheetProtected: !!prot, wbProtected: wbProt, painter: !!painter, names: (wb.names ?? []).map((n) => n.name), hiddenSheets: wb.sheets.map((s, i) => ({ i, name: s.name, h: !!s.hidden })).filter((x) => x.h).map(({ i, name }) => ({ i, name })), circles, locked: !st0.unlocked, zoom: Math.round(Z * 100), showHead, showBar, views: (sh.views ?? []).map((v) => v.name), ai: collab.canAi, aiOpen }}
        right={
        <div className="ml-auto flex items-center gap-1">
          <Tb data-guide="sheet-history" icon={<History size={15} />} label={L("ประวัติไฟล์", "History", "历史")} onClick={() => setDlg("history")} />
          {collab.template ? <Tb data-guide="sheet-template-check" icon={<ClipboardCheck size={15} />} text={tplDef?.apply ? undefined : L("ตรวจทาน", "Review", "核对")} label={tplDef?.apply ? L("ตรวจตามแม่แบบ (ชนิดข้อมูล · ช่องที่ต้องกรอก · SKU)", "Check against the template (types · required · SKUs)", "按模板检查") : L("ตรวจทานตามแม่แบบ — ตรวจทานเท่านั้น ยังไม่นำเข้าระบบอัตโนมัติ", "Review against the template — review only, not imported automatically", "按模板核对 — 仅供核对，暂不自动导入")} onClick={() => { if (dirty) void save(); setDlg("tplcheck"); }} /> : null}
          {collab.template ? <Tb data-guide="sheet-issues-open" active={issuesOpen} icon={<AlertTriangle size={15} className={lint && lint.counts.error ? "text-danger" : lint && lint.counts.warn ? "text-warn" : undefined} />} text={L(`ปัญหา ${lint ? lint.counts.error + lint.counts.warn : "…"}`, `Issues ${lint ? lint.counts.error + lint.counts.warn : "…"}`, `问题 ${lint ? lint.counts.error + lint.counts.warn : "…"}`)} label={L("ปัญหา/คำผิดที่ตรวจพบ (SKU · วันที่ · ราคา · สาขา · ตัวเลือก) + คำแก้กดเดียว", "Detected issues/typos (SKU · dates · prices · branches · options) + one-click fixes", "检测到的问题/错别字 + 一键修正")} onClick={() => setIssuesOpen((x) => !x)} /> : null}
          {collab.template ? <Tb data-guide="sheet-preview-open" icon={<Eye size={15} />} text={L("พรีวิว", "Preview", "预览")} label={L("พรีวิว ปัจจุบัน vs หลังแก้ (จำลองด้วยตัวคิดของระบบ · ไม่บันทึก)", "Preview current vs after (simulated with the system's own rules · nothing saved)", "预览 当前 vs 修改后")} onClick={() => { if (dirty) void save(); setDlg("preview"); }} /> : null}
          {can.apply && (!collab.template || tplDef?.apply) && (!!collab.template || !src.info || src.info.generic.price || src.info.generic.cost) ? <Tb data-guide="sheet-apply" icon={<Upload size={15} />} text={L("นำไปใช้กับระบบ", "Apply to system", "应用到系统")} label={serverApply(tplDef) ? L("พรีวิว ปัจจุบัน vs หลังแก้ แล้วนำไปใช้ผ่านเส้นทางเดิมของระบบ", "Preview current vs after, then apply through the system's own route", "预览后通过系统原流程应用") : L("อัปเดตราคา/ต้นทุนจากชีตนี้ (ตรวจก่อนยืนยัน)", "Update prices/costs from this sheet (with review)", "用此表更新价格/成本（先审核）")} onClick={() => { if (dirty) void save(); setDlg(collab.template ? "preview" : "apply"); }} /> : null}
          {me && canPerm(me, "chat.use") ? <Tb data-guide="sheet-to-chat" icon={<MessageCircle size={15} />} label={L("ส่งเข้าแชท (ทั้งไฟล์ หรือเลือกคอลัมน์)", "Send to chat (file or columns)", "发送到聊天（文件或列）")} onClick={() => openChat({ sheetId: id, sheetTitle: meta?.title })} /> : null}
          {can.share ? <Tb data-guide="sheet-share" icon={<Share2 size={15} />} text={L("แชร์", "Share", "共享")} label={L("แชร์ให้ทีม/คน/กลุ่ม", "Share with team/people/groups", "共享")} onClick={() => setDlg("share")} /> : null}
          <button data-guide="sheet-download" onClick={() => void download()} className="h-8 px-2.5 rounded-lg bg-ink text-surface text-[12px] inline-flex items-center gap-1.5 hover:opacity-90"><Download size={14} />.xlsx</button>
        </div>} />

      {/* แม่แบบค่าคอม: แถบช่วยกรอก (แท็บ ① แผน ② ค่าคอมรายสินค้า ③ ส่วนแบ่ง · เพิ่มสินค้าหลายตัว) */}
      {tplDef && tplDef.id !== "commission" && collab.template ? <TemplateExampleBar wb={wb} tpl={tplDef} binding={collab.template} lang={tplLang} canEdit={can.edit && !readonly} onReplace={(next, msg) => { commit(next); toast.push({ tone: "ok", title: msg }); }} /> : null}
      {tplDef?.id === "commission" && collab.template ? <CommissionGuideBar wb={wb} tpl={tplDef} binding={collab.template} si={si} lang={tplLang} canEdit={can.edit && !readonly} lk={lk}
        onReplace={(next, msg) => { commit(next); toast.push({ tone: "ok", title: msg }); }}
        onSwitch={(i) => { if (i >= 0) { setSi(i); setSel({ a: { r: 1, c: 0 }, b: { r: 1, c: 0 } }); } }}
        onAddRows={(i, cells) => { const base = wbRef.current ?? wb; if (i >= 0) { commit(setCells(base, i, cells)); setSi(i); toast.push({ tone: "ok", title: L(`เพิ่ม ${Object.keys(cells).filter((k) => k.startsWith("A")).length} แถวแล้ว — แก้ค่าคอมรายแถวได้เลย`, "Rows added — edit each rate as needed", "已添加行") }); } }} /> : null}
      {/* แถบสูตร */}
      <div data-guide="sheet-formula-bar" className={`relative flex items-center gap-1.5 ${showBar ? "" : "hidden"}`}>
        <input defaultValue={selLabel} key={selLabel} list="sheet-names-list" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!gotoRef(e.currentTarget.value)) toast.push({ tone: "warn", title: L("ไม่พบช่องหรือชื่อช่วงนี้", "Cell or name not found", "找不到该单元格或名称") }); } }}
          className="h-8 w-32 rounded-lg border border-line bg-surface px-2 text-[12px] font-mono text-center" aria-label={L("ชื่อช่อง", "Cell name", "单元格名称")} />
        <datalist id="sheet-names-list">{(wb.names ?? []).map((n) => <option key={n.name} value={n.name} />)}</datalist>
        <button onClick={() => setDlg("funcs")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2" title={L("แทรกฟังก์ชัน", "Insert function", "插入函数")}><FunctionSquare size={16} /></button>
        <input ref={barInputRef} value={barText} readOnly={readonly || !!activeCell?.ppl?.length} aria-label={L("แถบสูตร", "Formula bar", "编辑栏")}
          onFocus={() => { if (!edit && can.edit && !activeCell?.ppl?.length) startEdit(active, undefined, "bar"); }}
          onChange={(e) => (edit ? onEditChange(e, "bar") : startEdit(active, e.target.value, "bar"))}
          onSelect={trackCaret} onKeyUp={trackCaret}
          onKeyDown={(e) => { if (edit) onEditKey(e, active); }}
          placeholder={readonly ? "" : L("พิมพ์ค่า หรือสูตรขึ้นต้นด้วย = เช่น =SUM(B2:B10) · @ แท็กคน", "Type a value or a formula starting with =, e.g. =SUM(B2:B10) · @ to mention", "输入值或以 = 开头的公式，如 =SUM(B2:B10) · @ 提及")}
          className="h-8 flex-1 min-w-0 rounded-lg border border-line bg-surface px-2 text-[12.5px] font-mono" />
        {edit && (showSugs || fd) ? (
          <div data-guide="sheet-fn-assist" className="absolute left-[168px] top-full mt-1 z-[40] w-[min(460px,calc(100vw-200px))] rounded-xl border border-line bg-surface shadow-pop text-[12px] overflow-hidden">
            {fd && fctx?.fn ? <div className="px-3 py-2 border-b border-line"><span className="font-mono">{fctx.fn}(</span>{fd.args.map((a, i) => <span key={i} className={`font-mono ${i === Math.min(fctx.argIndex, fd.args.length - 1) || (a.includes("…") && fctx.argIndex >= i) ? "font-bold text-brand underline" : "text-muted"}`}>{i ? ", " : ""}{a}</span>)}<span className="font-mono">)</span><p className="text-muted mt-0.5">{L(fd.th, fd.en, fd.zh)}</p></div> : null}
            {showSugs ? <div role="listbox">{sugs.map((s, i) => { const d = FN_DOCS[s.name]; return (
              <button type="button" role="option" aria-selected={i === ac.i} key={s.name} onMouseDown={(e) => { e.preventDefault(); acceptSug(i); }} className={`w-full flex items-baseline gap-2 px-3 py-1.5 text-left ${i === ac.i ? "bg-brand/10" : "hover:bg-surface2"}`}>
                <b className="font-mono text-[11.5px] w-24 shrink-0">{s.name}</b><span className="text-muted truncate">{s.kind === "name" ? L("ชื่อช่วง", "Named range", "名称") : d ? L(d.th, d.en, d.zh) : ""}</span></button>); })}
              <p className="px-3 py-1 text-[10.5px] text-muted border-t border-line">{L("↑↓ เลือก · Tab/Enter ใส่ · Esc ปิด · F4 สลับ $", "↑↓ choose · Tab/Enter insert · Esc close · F4 toggles $", "↑↓ 选择 · Tab/Enter 插入 · Esc 关闭 · F4 切换 $")}</p></div> : null}
          </div>
        ) : null}
      </div>

      {/* ตาราง + แผง AI ช่วยทำ */}
      <div className="flex-1 min-h-0 flex gap-2">
      <div data-guide="sheet-grid" ref={gridRef} tabIndex={0} onKeyDown={onKey}
        onScroll={(e) => { const t = e.currentTarget; setScroll((s) => ({ ...s, top: t.scrollTop, left: t.scrollLeft })); }}
        onCopy={(e) => { if (edit) return; e.preventDefault(); e.clipboardData.setData("text/plain", doCopy(false)); }}
        onCut={(e) => { if (edit || readonly) return; e.preventDefault(); if (!canEditCells([rect])) return; e.clipboardData.setData("text/plain", doCopy(true)); bump((x) => x + 1); }}
        onPaste={(e) => { if (edit || readonly) return; e.preventDefault(); doPaste(e.clipboardData.getData("text/plain")); }}
        className="relative flex-1 min-h-0 min-w-0 overflow-auto rounded-xl border border-line bg-surface outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
        <div style={{ width: W, height: HEAD_H + lay.frozenH + lay.tops[lay.vis.length], position: "relative", zoom: Z !== 1 ? Z : undefined }}>
          {/* หัวคอลัมน์ */}
          <div style={{ position: "sticky", top: 0, height: HEAD_H, width: W, zIndex: 20 }} className="flex">
            <div onClick={() => setSel({ a: { r: 0, c: 0 }, b: { r: rows - 1, c: cols - 1 } })} style={{ position: "sticky", left: 0, width: RN_W, height: HEAD_H, zIndex: 22 }} className="shrink-0 bg-[#132436] border-r border-white/10 cursor-pointer" title={L("เลือกทั้งหมด", "Select all", "全选")} />
            {frozenCols.length ? <div style={{ position: "sticky", left: RN_W, width: frozenW, height: HEAD_H, zIndex: 21, flexShrink: 0 }} className="relative bg-[#132436]">{frozenCols.map((c) => colHead(c, true))}</div> : null}
            {visCols.map((c) => colHead(c, false))}
          </div>
          {/* แถวตรึง */}
          {lay.frozenRows.map((r, i) => renderRow(r, null, true, i))}
          {/* เนื้อหา */}
          <div style={{ position: "relative", height: lay.tops[lay.vis.length], width: W }}>
            {Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => { const vi = first + i; const r = lay.vis[vi]; return r == null ? null : renderRow(r, lay.tops[vi], false); })}
          </div>
          {(sh.charts ?? []).map((ch) => { const i = lay.posOf[ch.r] ?? -1; const top = ch.r < fr ? HEAD_H : HEAD_H + lay.frozenH + (i >= 0 ? lay.tops[i] : 0); return (
            <div key={ch.id} style={{ position: "absolute", top, left: RN_W + colLeft[Math.min(ch.c, cols)], zIndex: 9 }}><ChartBox chart={ch} data={chartData(ch)} readonly={readonly} onRemove={() => commit(setSheetProps(wb, si, { charts: (sh.charts ?? []).filter((x) => x.id !== ch.id) }))} /></div>); })}
        </div>
        {filterOn && (hid?.filtered.size ?? 0) > 0 && (hid?.filtered.size ?? 0) >= Math.max(0, ex.rows - fStart) ? <p className="absolute left-1/2 top-24 -translate-x-1/2 text-sm text-muted">{L("ไม่มีแถวตรงตัวกรอง", "No rows match the filters", "没有符合筛选的行")}</p> : null}
      </div>
      {issuesOpen && collab.template ? (
        <IssuesPanel issues={lint?.issues ?? []} counts={lint?.counts ?? { error: 0, warn: 0, info: 0 }} busy={lintBusy} stale={!!lint && lint.fp !== tplFp} err={lintErr} canEdit={can.edit && live}
          onGoto={(cell) => { if (tplSi >= 0 && tplSi !== si) setSi(tplSi); setTimeout(() => gotoRef(cell), 0); }}
          onFix={(ops, label) => { if (!wb) return; if (tplGuard) { for (const o of ops) { const why = tplGuard(o, wb); if (why) { const t = guardReasonText(why); toast.push({ tone: "warn", title: L(t.th, t.en, t.zh) }); return; } } } undoRef.current.push(wb); redoRef.current = []; collab.applyAi(ops, `แก้: ${label}`.slice(0, 120)); toast.push({ tone: "ok", title: L(`แก้แล้ว: ${label}`, `Fixed: ${label}`, `已修正：${label}`) }); }}
          onRefresh={() => void runLint(true)} onClose={() => setIssuesOpen(false)} />
      ) : null}
      {aiOpen && collab.canAi ? (
        <AiPanel sheetId={id} sheet={sh.name} range={rangeText(rect)} activeCell={addr(active.r, active.c)} canEdit={can.edit && live} hasTemplate={!!collab.template} pending={collab.pending}
          onApplyOps={(ops, action) => { if (tplGuard) { for (const o of ops) { const why = tplGuard(o, wb); if (why) { const t = guardReasonText(why); toast.push({ tone: "warn", title: L(t.th, t.en, t.zh) }); return; } } } undoRef.current.push(wb); redoRef.current = []; collab.applyAi(ops, action); toast.push({ tone: "ok", title: L(`ใช้การแก้จาก AI แล้ว ${ops.length} รายการ`, `Applied ${ops.length} AI edit(s)`, `已应用 ${ops.length} 项 AI 修改`) }); }}
          onPreview={(cells) => setAiCells(cells ? new Set(cells.flatMap((x) => { const g = parseRange(x.includes(":") ? x : `${x}:${x}`); if (!g || (g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 5000) return []; const o: string[] = []; for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) o.push(addr(r, c)); return o; })) : null)}
          onGoto={(cell) => { const pos = parseAddr(cell); if (pos) select(pos); }}
          onClose={() => { setAiOpen(false); setAiCells(null); }} />
      ) : null}
      </div>

      {/* แท็บชีต + สรุปช่วงที่เลือก */}
      <div className="flex items-center gap-2">
        <div data-guide="sheet-tabs" className="flex items-center gap-1 overflow-x-auto min-w-0">
          {wb.sheets.map((s, i) => s.hidden ? null : tabEdit?.i === i ? (
            <input key={i} autoFocus value={tabEdit.name} onChange={(e) => setTabEdit({ i, name: e.target.value })} onBlur={() => { const nx = renameSheet(wb, i, tabEdit.name); if (nx !== wb) commit(nx, { op: { t: "sheet_rename", from: wb.sheets[i].name, to: nx.sheets[i].name } }); setTabEdit(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setTabEdit(null); }} className="h-8 w-36 rounded-lg border border-brand px-2 text-[12px]" />
          ) : (
            <button key={i} draggable={can.edit && !wbProt} onDragStart={(e) => { setDragTab(i); e.dataTransfer.effectAllowed = "move"; }} onDragOver={(e) => { if (dragTab != null) e.preventDefault(); }} onDragEnd={() => setDragTab(null)}
              onDrop={(e) => { e.preventDefault(); if (dragTab == null || dragTab === i) return; const cur = wb.sheets[si]; const next = moveSheet(wb, dragTab, i); commit(next); setSi(next.sheets.indexOf(cur)); setDragTab(null); }}
              onClick={() => { if (edit) commitEdit(); setSi(i); setSel({ a: { r: 0, c: 0 }, b: { r: 0, c: 0 } }); setExtra([]); }} onDoubleClick={() => { if (can.edit && wbAllowed()) setTabEdit({ i, name: s.name }); }}
              onContextMenu={(e) => { e.preventDefault(); const hiddenList = wb.sheets.map((q, j) => ({ q, j })).filter((x) => x.q.hidden); setCtx({ x: e.clientX, y: e.clientY, items: [
                { label: L("เปลี่ยนชื่อชีต", "Rename sheet", "重命名工作表"), icon: <Pencil size={13} />, disabled: readonly, onClick: () => tabCmd("rename", i) },
                { label: L("ทำสำเนาชีต", "Duplicate sheet", "复制工作表"), icon: <Copy size={13} />, disabled: readonly, onClick: () => tabCmd("dup", i) },
                { label: L("ย้ายไปซ้าย", "Move left", "左移"), icon: <MoveL size={13} />, disabled: readonly || i === 0, onClick: () => tabCmd("left", i) },
                { label: L("ย้ายไปขวา", "Move right", "右移"), icon: <MoveR size={13} />, disabled: readonly || i === wb.sheets.length - 1, onClick: () => tabCmd("right", i) },
                { label: L("สีแท็บ…", "Tab color…", "工作表标签颜色…"), icon: <Palette size={13} />, disabled: readonly, onClick: () => { if (wbAllowed()) setTabColor({ i, x: e.clientX, y: e.clientY }); } },
                { label: L("ซ่อนชีต", "Hide sheet", "隐藏工作表"), icon: <EyeOff size={13} />, disabled: readonly, onClick: () => tabCmd("hide", i) },
                ...hiddenList.map((x) => ({ label: L(`แสดงชีต "${x.q.name}"`, `Unhide "${x.q.name}"`, `取消隐藏 "${x.q.name}"`), icon: <Eye size={13} />, disabled: readonly, onClick: () => tabCmd("unhide", x.j) })),
                { label: s.protect ? L("เลิกป้องกันชีต…", "Unprotect sheet…", "撤销工作表保护…") : L("ป้องกันชีต…", "Protect sheet…", "保护工作表…"), icon: <Shield size={13} />, disabled: readonly, onClick: () => { setSi(i); setDlg("protect"); } },
                { label: L("ลบชีต", "Delete sheet", "删除工作表"), icon: <Trash2 size={13} />, danger: true, disabled: readonly || wb.sheets.length <= 1, onClick: () => tabCmd("delete", i) },
              ] }); }}
              style={s.tabColor ? { boxShadow: `inset 0 -3px 0 ${s.tabColor}` } : undefined}
              className={`h-8 px-3 rounded-lg text-[12px] whitespace-nowrap border inline-flex items-center gap-1 ${i === si ? "bg-surface border-brand text-brand font-semibold shadow-sm" : "border-transparent text-muted hover:bg-surface2"} ${dragTab === i ? "opacity-50" : ""}`}>{s.protect ? <Lock size={10} /> : null}{s.name}</button>
          ))}
          {can.edit ? <button onClick={() => run("addSheet")} className="h-8 w-8 shrink-0 grid place-items-center rounded-lg text-muted hover:bg-surface2" title={L("เพิ่มชีต", "Add sheet", "添加工作表")}><Plus size={15} /></button> : null}
        </div>
        <span className="ml-auto text-[11.5px] text-muted tnum whitespace-nowrap">
          {stats ? L(`ผลรวม ${fmtN(stats.s)} · เฉลี่ย ${stats.n ? fmtN(stats.s / stats.n) : "—"} · นับ ${stats.k}`, `Sum ${fmtN(stats.s)} · Avg ${stats.n ? fmtN(stats.s / stats.n) : "—"} · Count ${stats.k}`, `求和 ${fmtN(stats.s)} · 平均 ${stats.n ? fmtN(stats.s / stats.n) : "—"} · 计数 ${stats.k}`)
            : L(`${ex.rows.toLocaleString()} แถว · ${ex.cols} คอลัมน์`, `${ex.rows.toLocaleString()} rows · ${ex.cols} cols`, `${ex.rows.toLocaleString()} 行 · ${ex.cols} 列`)}
        </span>
      </div>

      {colMenu ? (() => {
        const c = colMenu.c, type = colType(c);
        const vals: string[] = [];
        for (let r = fStart; r < ex.rows; r++) {
          if (hid?.manual.has(r)) continue;
          let ok = true;
          for (const [k, f] of Object.entries(filters)) if (Number(k) !== c) { const cs = sh.cells[addr(r, Number(k))]?.st; if (!matchFilter(filterTextOf(r, Number(k)), f, colType(Number(k)), { bg: cs?.bg, fc: cs?.fc })) { ok = false; break; } }
          if (ok) vals.push(filterTextOf(r, c));
        }
        const head = fStart > 0 ? cellText(fStart - 1, c) : "";
        return <ColumnMenu x={colMenu.x} y={colMenu.y} label={`${colName(c)}${head ? ` · ${head}` : ""}`} type={type} values={vals} filter={filters[c] as ColFilter | undefined} sortDir={null}
          onSort={can.edit ? (d) => { if (d) sortBy([{ c, dir: d }], af ? { r1: af.r, c1: af.c1, r2: Math.max(af.r, ex.rows - 1), c2: af.c2 } : undefined, af ? true : undefined); } : undefined} onFilter={(f) => setFilter(c, f)} onAutoFit={() => autoFit(c)} onClose={() => setColMenu(null)} />;
      })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={ctx.items} onClose={() => setCtx(null)} /> : null}
      {tabColor ? <>
        <span className="fixed inset-0 z-[120]" onClick={() => setTabColor(null)} />
        <span className="fixed z-[121]" style={{ left: tabColor.x, top: Math.max(8, tabColor.y - 220) }}><ColorGrid noneLabel={L("ไม่มีสี", "No color", "无颜色")} onPick={(c) => { commit(setSheetProps(wb, tabColor.i, { tabColor: c ?? undefined })); setTabColor(null); }} /></span>
      </> : null}
      {tp ? (() => {
        const d = tAt(tp.r, tp.c), cell = sh.cells[addr(tp.r, tp.c)], val = eng.value(si, tp.r, tp.c);
        const close = () => { setTp(null); gridRef.current?.focus({ preventScroll: true }); };
        const put = (c: Cell | null) => { putCell({ r: tp.r, c: tp.c }, c); close(); };
        const keep = (o: Partial<Cell>): Cell => ({ ...(cell?.st ? { st: cell.st } : {}), ...(cell?.note ? { note: cell.note } : {}), v: null, ...o });
        if (tp.kind === "date" || tp.kind === "datetime") {
          // ช่องวันสิ้นสุดของแม่แบบ: วันเริ่มของแถวเดียวกัน = จุดอ้างอิง (วันก่อนหน้ากดไม่ได้ + ปุ่ม +7 วัน/+1 เดือน/สิ้นเดือนของวันเริ่ม)
          const tx = tplDef && collab.template ? templateForSheet(wb, tplDef, collab.template, sh.name) : null;
          const sc = tx && tx.t.columns[tp.c]?.key === "end" ? tx.t.columns.findIndex((q) => q.key === "start") : -1;
          const sv = sc >= 0 ? eng.value(si, tp.r, sc) : null;
          const pair = typeof sv === "number" ? sv : isoToSerial(sv);
          return <DatePicker x={tp.x} y={tp.y} value={typeof val === "number" ? val : isoToSerial(val)} pair={pair} withTime={tp.kind === "datetime"} be={d?.be} onClose={close} onPick={(n) => put(n == null ? (cell?.st ? { v: null, st: cell.st } : null) : keep({ v: n, ...nfOfKind(d ?? { t: tp.kind }) }))} />;
        }
        if (tp.kind === "time") return <TimePicker x={tp.x} y={tp.y} value={typeof val === "number" ? val : null} onClose={close} onPick={(n) => put(n == null ? (cell?.st ? { v: null, st: cell.st } : null) : keep({ v: n, ...nfOfKind({ t: "time" }) }))} />;
        if (tp.kind === "product" && d?.many) {
          // หลาย SKU ในช่องเดียว (แผนค่าคอม: เลือกสินค้าจริง · เฉพาะแบรนด์ของแผน) — เลือกต่อได้โดยไม่ปิด
          const cur = splitMulti(val).map(String).filter(Boolean);
          const brandHint = tplDef?.id === "commission" && collab.template && wb ? commissionBrandHint(wb, tplDef, collab.template, sh.name, tp.r) : null;
          // ชื่อสินค้า (ช่องระบบเติมให้ ถ้ามี) เรียงตาม SKU — ไว้ตรวจง่าย ระบบไม่อ่าน
          const nameCell = d?.fill != null ? sh.cells[addr(tp.r, d.fill)] : undefined;
          const curNames = d?.fill != null ? String(nameCell?.v ?? "").split(", ") : [];
          const save = (list: string[], names: string[]) => {
            const base = wbRef.current ?? wb;
            const up: Record<string, Cell | null> = { [addr(tp.r, tp.c)]: list.length ? keep({ v: list.join(", ") }) : (cell?.st ? { v: null, st: cell.st } : null) };
            if (d?.fill != null) up[addr(tp.r, d.fill)] = list.length ? { v: names.join(", "), st: { ...(nameCell?.st ?? {}), fc: "#6b7280" } } : null;
            commit(setCells(base, si, up));
          };
          return <ProductPicker x={tp.x} y={tp.y} q0={tp.q} onClose={close} chosen={cur} brand={brandHint}
            onUnpick={(sku) => { const i = cur.indexOf(sku); save(cur.filter((x) => x !== sku), curNames.filter((_, j) => j !== i)); }}
            onPick={(p) => { if (!cur.some((x) => x.toUpperCase() === p.sku.toUpperCase())) save([...cur, p.sku], [...cur.map((_, j) => curNames[j] ?? ""), p.name]); }} />;
        }
        if (tp.kind === "product") return <ProductPicker x={tp.x} y={tp.y} q0={tp.q} onClose={close} onPick={(p) => {
          const base = wbRef.current ?? wb; const up: Record<string, Cell | null> = { [addr(tp.r, tp.c)]: keep({ v: p.sku }) };
          if (d?.fill != null) { const a = addr(tp.r, d.fill), o = sh.cells[a]; up[a] = { v: p.name, st: { ...(o?.st ?? {}), fc: "#6b7280" } }; }
          commit(setCells(base, si, up)); close(); }} />;
        if (tp.kind === "pricedisc") {
          const list = (d?.base ?? []).map((bc) => eng.value(si, tp.r, bc)).find((v) => typeof v === "number" && v > 0) as number | undefined;
          return <PriceDiscPicker x={tp.x} y={tp.y} value={val == null ? "" : String(val)} list={list ?? null} onClose={close} onPick={(v) => put(v == null ? (cell?.st ? { v: null, st: cell.st } : null) : keep({ v }))} />;
        }
        if (tp.kind === "lookup" && d?.src === "plan_code" && tplDef && collab.template) {
          // รหัสแผน: เลือกแผนเดิม = แก้แผนนั้น (เติมแถวแผน + เป้าและขั้น + ส่วนแบ่ง · รุ่นในระบบกันทับ) · “+ แผนใหม่” = รหัสจากแบรนด์ + เดือน (ไม่ชนรหัสที่มี)
          const cm = templateColumnMap(tplDef);
          const colOf = (k: string) => tplDef.columns.find((x) => x.key === k)!;
          const brandTxt = cm.brand != null ? String(sh.cells[addr(tp.r, cm.brand)]?.v ?? "").trim() : "";
          const st = cm.start != null ? readTplValue(colOf("start"), sh.cells[addr(tp.r, cm.start)]) : null;
          const ymd = st && "value" in st && typeof st.value === "string" ? st.value : new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
          const inSheet = new Set<string>(); for (const [k2, c2] of Object.entries(sh.cells)) { const p2 = parseAddr(k2); if (p2 && p2.c === cm.code && p2.r > tplDef.headerRow && p2.r !== tp.r && typeof c2.v === "string") inSheet.add(c2.v.trim().toUpperCase()); }
          const taken = new Set([...(lk?.commission_codes ?? []).map((x) => x.toUpperCase()), ...inSheet]);
          const sug = suggestPlanCode(brandTxt || lk?.brands[0] || "PLAN", ymd, taken);
          const plans = lk?.commission_plans ?? [];
          const opts = [{ v: sug, label: L(`+ แผนใหม่ (แนะนำจาก ${brandTxt || "แบรนด์"} · ${ymd.slice(0, 7)})`, `+ New plan (from ${brandTxt || "brand"} · ${ymd.slice(0, 7)})`, `+ 新计划（${brandTxt || "品牌"} · ${ymd.slice(0, 7)}）`) }, ...lookupOpts(d, tp.c)];
          const fillPlan = async (code: string) => {
            const r = await fetch("/api/admin/sheets/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "commission_plan_rows", code, lang: tplLang }) });
            const j = await r.json(); if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
            let next = wbRef.current ?? wb;
            const parts = templateSheetsOf(next, tplDef, collab.template!);
            const mainCells: Record<string, Cell | null> = {}; tplDef.columns.forEach((_, ci) => { mainCells[addr(tp.r, ci)] = null; });
            Object.assign(mainCells, templateRowCells(tplDef, (j.P ?? [])[0] ?? { code }, tp.r, tplLang));
            next = setCells(next, si, mainCells);
            for (const [key, rows] of [["targets", j.T ?? []], ["splits", j.S ?? []]] as const) {
              const x = parts.find((q) => q.part === key); const pi = x ? next.sheets.findIndex((q) => q.name === x.b.sheet) : -1; if (!x || pi < 0 || !rows.length) continue;
              const ps = next.sheets[pi]; let last = x.t.headerRow, has = false;
              for (const [k2, c2] of Object.entries(ps.cells)) { const p2 = parseAddr(k2); if (!p2 || p2.r <= x.t.headerRow || p2.c >= x.t.columns.length || c2.v == null || c2.v === "") continue; last = Math.max(last, p2.r); if (p2.c === 0 && String(c2.v).trim().toUpperCase() === code.toUpperCase()) has = true; }
              if (has) continue; // มีแถวของแผนนี้อยู่แล้ว — ไม่ซ้ำ
              const cells: Record<string, Cell> = {}; rows.forEach((rec: Record<string, unknown>, i: number) => Object.assign(cells, templateRowCells(x.t, rec, last + 1 + i, tplLang)));
              next = setCells(next, pi, cells);
            }
            commit(next);
            toast.push({ tone: "ok", title: L(`เติมแผน ${code} แล้ว — แก้แล้วนำไปใช้ = รุ่นใหม่ (รุ่นเดิมเก็บไว้)`, `Plan ${code} loaded — edit and apply to create a new version`, `已载入计划 ${code}`) });
          };
          return <LookupPicker x={tp.x} y={tp.y} q0={tp.q} opts={opts} value={val == null || val === "" ? [] : [String(val)]} add="free" onClose={close}
            onPick={(vs) => { const code = String(vs[0] ?? "").trim(); if (!code) { put(cell?.st ? { v: null, st: cell.st } : null); return; }
              const existing = plans.some((p) => p.code.toUpperCase() === code.toUpperCase()) && String(val ?? "").toUpperCase() !== code.toUpperCase();
              close(); if (existing) void fillPlan(code).catch((e) => toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) })); else putCell({ r: tp.r, c: tp.c }, keep({ v: code })); }} />;
        }
        if (tp.kind === "lookup" && d) {
          const lo = lookupOpts(d, tp.c);
          const cur = d.many ? splitMulti(val) : val == null || val === "" ? [] : [String(val)];
          const isPT = d.src === "price_type";
          const add: "free" | "api" | "locked" = d.free ? "free" : isPT && lk?.can_add_price_type ? "api" : "locked";
          const reason = isPT ? (lk && !lk.price_types_ready ? L("ระบบยังไม่พร้อมเพิ่มประเภท (ต้องรัน migration 0150)", "Adding types needs migration 0150", "需要先运行迁移 0150") : L("ต้องมีสิทธิ์ \"เพิ่ม/ปิดประเภทราคา\" (price.type_manage)", "Needs the \"price.type_manage\" permission", "需要 price.type_manage 权限"))
            : d.src === "branch" ? L("ใช้ได้เฉพาะสาขาที่มีในระบบและอยู่ในสิทธิ์ของคุณ (เพิ่มสาขาที่หน้าสาขา)", "Only existing branches you manage (add branches on the Branches page)", "仅限系统中您负责的门店")
            : d.src === "brand" ? L("ต้องเป็นแบรนด์ที่มีในระบบ — แบรนด์ใหม่มาจากคลังกลาง", "Must be an existing brand — new brands come from the central catalog", "必须是系统中已有的品牌")
            : L("ต้องเป็นหมวดที่มีในระบบ", "Must be an existing category", "必须是系统中已有的类别");
          // สาขา: เลือกทั้งแบรนด์ได้ (“<แบรนด์> ทุกสาขา” — ระบบขยายเป็นสาขาที่คุณเห็นตอนตรวจ/นำไปใช้)
          const groups = d.src === "branch" && d.many && tplDef?.id === "commission" ? (lk?.brand_groups ?? []).map((g) => ({ v: brandBranchToken(g.brand, tplLang), label: L(`${g.brand} ทุกสาขา (${g.codes.length})`, `All ${g.brand} branches (${g.codes.length})`, `${g.brand} 全部门店（${g.codes.length}）`), members: g.codes })) : undefined;
          return <LookupPicker x={tp.x} y={tp.y} q0={tp.q} opts={lo} value={cur} many={d.many} allOpt={d.src === "branch" ? L("ทุกสาขา", "ทุกสาขา", "ทุกสาขา") : undefined} allLabel={d.src === "branch" && tplDef?.id === "commission" ? L("ทุกสาขา (ทุกแบรนด์ · ไม่จำกัด)", "All branches (every brand · no limit)", "全部门店（不限）") : undefined} groups={groups} add={add} lockReason={reason} onClose={close}
            onCreate={isPT ? async (label) => {
              const r = await fetch("/api/admin/price-types", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "add", th: label, ...(tplLang === "en" ? { en: label } : tplLang === "zh" ? { zh: label } : {}) }) });
              const j = await r.json(); if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
              const types = (j.types ?? []) as Lookups["price_types"];
              registerPriceTypes(types.filter((x) => !x.builtin).map((x) => ({ code: x.code, th: x.th, en: x.en, zh: x.zh, color: x.color })));
              setLk((o) => (o ? { ...o, price_types: types.filter((x) => (x as { active?: boolean }).active !== false).map((x) => ({ ...x, en: x.en || x.th, zh: x.zh || x.en || x.th })) } : o));
              toast.push({ tone: "ok", title: L(`เพิ่มประเภทราคา "${label}" แล้ว`, `Price type "${label}" added`, `已添加价格类型“${label}”`) });
              return label;
            } : undefined}
            onPick={(vs) => { const base = wbRef.current ?? wb; const c2: Cell | null = vs.length ? keep({ v: vs.join(", ") }) : cell?.st ? { v: null, st: cell.st } : null; commit(setCells(base, si, { [addr(tp.r, tp.c)]: c2 })); close(); }} />;
        }
        const vrule = validationAt(sh, tp.r, tp.c);
        const opts = d?.opts ?? (vrule?.type === "list" ? listItems(eng, si, vrule).map((x) => ({ v: x })) : []);
        return <SelectPicker lockReason={d?.lock ? L("ค่านี้ผูกกับการทำงานของระบบ (คิดราคา/ของแถม/สต๊อก) — เพิ่มเองไม่ได้ เลือกตัวที่ใกล้ที่สุด", "Tied to system logic (pricing/gifts/stock) — can't add; pick the closest option", "与系统逻辑绑定 — 不能新增") : undefined} x={tp.x} y={tp.y} q0={tp.q} opts={opts} multi={tp.kind === "multi"} value={d?.t === "multi" ? splitMulti(val) : val == null || val === "" ? [] : [String(val)]} canAdd={!!d && !prot && !d.lock && !d.ro} onClose={close}
          onAddOpt={(o) => { const nwb = updateTypeOpts(tp.r, tp.c, [...opts, o]); if (nwb) commit(nwb); }}
          onPick={(vs) => { const base = wbRef.current ?? wb; const c2: Cell | null = vs.length ? keep({ v: vs.join(", ") }) : cell?.st ? { v: null, st: cell.st } : null; commit(setCells(base, si, { [addr(tp.r, tp.c)]: c2 })); close(); }} />;
      })() : null}
      {billOpen ? <SheetBillDrawer no={billOpen.no} bref={billOpen.ref} onClose={() => setBillOpen(null)} /> : null}
      {mention ? <PeoplePicker x={mention.x} y={mention.y} q0={mention.q} initial={sh.cells[addr(mention.r, mention.c)]?.ppl ?? []} onSave={saveMention} onClose={() => { setMention(null); gridRef.current?.focus(); }} /> : null}
      {valErr ? <ValidationAlert style={valErr.style} title={valErr.title} msg={valErr.msg}
        onRetry={() => { setValErr(null); setTimeout(() => (edit?.from === "bar" ? barInputRef : cellInputRef).current?.focus(), 0); }}
        onAccept={() => { const v = valErr; setValErr(null); finishEdit(v.next, v.move); }}
        onCancel={() => { setValErr(null); cancelEdit(); }} /> : null}
      {find ? <FindPanel mode={find.mode} setMode={(m) => setFind({ ...find, mode: m === "replace" && !can.edit ? "find" : m })}
        hits={find.hits ? find.hits.map((h, i) => ({ i, label: `${wb.sheets[h.si]?.name}!${addr(h.r, h.c)}`, text: h.text })) : null}
        onSearch={(s) => setFind({ ...find, hits: findAll(wb, toFind(s), eng), at: -1 })}
        onNext={(s) => { const hits = findAll(wb, toFind(s), eng); if (!hits.length) { toast.push({ tone: "info", title: L("ไม่พบ", "Not found", "未找到") }); return; } const cur = hits.findIndex((h) => h.si > si || (h.si === si && (h.r > active.r || (h.r === active.r && h.c > active.c)))); const at = cur < 0 ? 0 : cur; jumpHit(hits[at]); setFind({ ...find, hits, at }); }}
        onReplace={(s) => { const o = toFind(s); const c = sh.cells[addr(active.r, active.c)]; if (c && canEditCells([{ r1: active.r, c1: active.c, r2: active.r, c2: active.c }])) { const n = replaceIn(c, { ...o, lookIn: "formulas" }, s.rep); if (n) commit(setCells(wb, si, { [addr(active.r, active.c)]: n })); } const hits = findAll(wb, o, eng).filter((h) => !(h.si === si && h.r === active.r && h.c === active.c)); if (hits.length) jumpHit(hits.find((h) => h.si > si || (h.si === si && (h.r > active.r || (h.r === active.r && h.c > active.c)))) ?? hits[0]); }}
        onReplaceAll={(s) => { const res = replaceAll(wb, toFind(s), s.rep, (i, r, c) => !wb.sheets[i].protect || !!wb.sheets[i].cells[addr(r, c)]?.st?.unlocked); if (res.count) commit(res.wb); toast.push({ tone: res.count ? "ok" : "info", title: L(`แทนที่ ${res.count} ช่อง`, `Replaced ${res.count} cell(s)`, `已替换 ${res.count} 个单元格`) }); setFind({ ...find, hits: null }); }}
        onPick={(i) => { const h = find.hits?.[i]; if (h) { jumpHit(h); setFind({ ...find, at: i }); } }} onClose={() => { setFind(null); gridRef.current?.focus(); }} /> : null}

      {dlg === "share" ? <ShareDialog sheetId={id} initial={share} onClose={() => setDlg(null)} onSaved={(s) => { setShare(s); setMeta({ ...meta, visibility: s.visibility, share_mode: s.share_mode }); toast.push({ tone: "ok", title: L("บันทึกการแชร์แล้ว", "Sharing saved", "共享已保存") }); }} /> : null}
      {dlg === "history" ? (can.edit ? <HistoryPanel sheetId={id} dirty={dirty} onClose={() => setDlg(null)} onReverted={() => void load()} /> : <HistoryDialog sheetId={id} onClose={() => setDlg(null)} />) : null}
      {dlg === "apply" && serverApply(tplDef) && appliedPv && tplDef ? <SystemApplyDialog sheetId={id} pv={appliedPv} templateName={L(tplDef.th, tplDef.en, tplDef.zh)} onClose={() => setDlg(null)}
        onApplied={(pv) => { setAppliedPv(pv); setDlg("reconcile"); }} /> : null}
      {dlg === "apply" && !serverApply(tplDef) ? <ApplyDialog wb={wb} si={tplSi >= 0 ? tplSi : si} sheetId={id} title={meta.title} initialTpl={tplDef?.apply?.target === "price" || tplDef?.apply?.target === "cost" ? tplDef.apply.target : undefined} binding={collab.template} onClose={() => setDlg(null)}
        onApplied={collab.template && appliedPv ? () => setDlg("reconcile") : undefined} /> : null}
      {(dlg === "preview" || dlg === "reconcile") && collab.template && tplDef ? (
        <Modal open size="xl" onClose={() => setDlg(null)} title={<span className="inline-flex items-center gap-2"><Eye size={16} />{dlg === "reconcile" ? L("ผลหลังนำไปใช้", "After applying", "应用后结果") : L("พรีวิว ปัจจุบัน vs หลังแก้", "Preview: current vs after", "预览：当前 vs 修改后")} · {L(tplDef.th, tplDef.en, tplDef.zh)}</span>}>
          <TemplatePreview key={dlg} sheetId={id} templateName={L(tplDef.th, tplDef.en, tplDef.zh)} mode="dialog" fp={tplFp} pending={live ? collab.pending : dirty ? 1 : 0}
            canApply={can.apply && !!tplDef.apply} canAi={collab.canAi} canEdit={can.edit && live} reconcileOf={dlg === "reconcile" ? appliedPv : null}
            onApply={(pv) => { setAppliedPv(pv); setDlg("apply"); }}
            onAcceptOps={(ops, action) => { if (tplGuard) { for (const o of ops) { const why = tplGuard(o, wb); if (why) { const t = guardReasonText(why); toast.push({ tone: "warn", title: L(t.th, t.en, t.zh) }); return; } } } undoRef.current.push(wb); redoRef.current = []; collab.applyAi(ops, action); toast.push({ tone: "ok", title: L(`ใช้คำแก้ ${ops.length} ช่องแล้ว — กดพรีวิวใหม่`, `Applied ${ops.length} fix(es) — refresh the preview`, `已应用 ${ops.length} 处修正`) }); }}
            onGoto={(cell) => { if (tplSi >= 0 && tplSi !== si) setSi(tplSi); setDlg(null); setTimeout(() => gotoRef(cell), 0); }} />
        </Modal>) : null}
      {dlg === "tplcheck" && collab.template ? <TemplateCheckDialog wb={wb} binding={collab.template} sheetId={id} onClose={() => setDlg(null)}
        onApply={can.apply && tplDef?.apply ? () => setDlg("preview") : undefined}
        onGoto={(name, cell) => { const i = wb.sheets.findIndex((x) => x.name === name); if (i >= 0 && i !== si) setSi(i); setTimeout(() => gotoRef(cell), 0); }} /> : null}
      {dlg === "funcs" ? <FunctionsDialog onClose={() => setDlg(null)} onPick={(n) => { if (can.edit) run("insertFn", n); else setDlg(null); }} /> : null}
      {dlg === "format" ? <FormatDialog init={(dlgArg as string) ?? undefined} st0={st0} nf0={activeCell?.nf} fmt0={activeCell?.fmt} sample={(() => { const v = eng.value(si, active.r, active.c); return typeof v === "number" || typeof v === "string" ? v : null; })()}
        onClose={() => setDlg(null)} onApply={(res: FormatResult) => {
          setDlg(null);
          const onlyLock = Object.keys(res.patch).length === 1 && "unlocked" in res.patch && !res.nfChanged && !res.border;
          if (onlyLock ? !!prot && !allowed("sheet") : !allowed("formatCells")) return;
          let out = wb; const rs = allRects();
          if (res.nfChanged) out = setNumFormat(out, si, rs, res.nf, res.fmt);
          if (Object.keys(res.patch).length) out = applyStyle(out, si, rs, (s) => ({ ...s, ...(res.patch as CellStyle) }));
          if (res.border) out = applyBorders(out, si, rs, res.border.preset, res.border.line);
          commit(out);
        }} /> : null}
      {dlg === "sort" ? (() => {
        const g = dataRange(); const hdr = fr > 0 || !!af || (typeof sh.cells[addr(g.r1, g.c1)]?.v === "string" && g.r2 > g.r1);
        const colsL = Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => { const c = g.c1 + i; const t = hdr ? cellText(af ? af.r : fr > 0 ? fr - 1 : g.r1, c) : ""; return { c, label: t ? `${colName(c)} · ${t}` : `${L("คอลัมน์", "Column", "列")} ${colName(c)}` }; });
        return <SortDialog cols={colsL} header0={hdr} onClose={() => setDlg(null)} onApply={(keys, header) => { setDlg(null); sortBy(keys, g, header); }} />;
      })() : null}
      {dlg === "dedupe" ? (() => {
        const g = dataRange(); const hdr = typeof sh.cells[addr(g.r1, g.c1)]?.v === "string";
        const colsL = Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => { const c = g.c1 + i; const t = cellText(g.r1, c); return { c, label: hdr && t ? `${colName(c)} · ${t}` : `${L("คอลัมน์", "Column", "列")} ${colName(c)}` }; });
        return <DedupeDialog cols={colsL} header0={hdr} rangeLabel={rangeText(g)} onClose={() => setDlg(null)} onApply={(cs, header) => { setDlg(null); const res = removeDuplicates(wb, si, g, cs, header); if (res.removed) commit(res.wb); toast.push({ tone: res.removed ? "ok" : "info", title: res.removed ? L(`ลบแถวซ้ำ ${res.removed} แถว · เหลือ ${res.kept} แถวไม่ซ้ำ`, `Removed ${res.removed} duplicate row(s) · ${res.kept} unique row(s) remain`, `已删除 ${res.removed} 个重复行 · 保留 ${res.kept} 个唯一行`) : L("ไม่พบแถวซ้ำ", "No duplicate rows found", "未发现重复行") }); }} />;
      })() : null}
      {dlg === "t2c" ? (() => {
        const r2 = rect.r2 > rect.r1 ? rect.r2 : region(active).r2;
        const samples: string[] = []; for (let r = rect.r1; r <= Math.min(r2, rect.r1 + 10); r++) { const c = sh.cells[addr(r, rect.c1)]; if (c?.v != null) samples.push(String(c.v)); }
        return <TextToColumnsDialog samples={samples} onClose={() => setDlg(null)} onApply={(o) => { setDlg(null); const res = textToColumns(wb, si, rect.c1, rect.r1, r2, o); commit(res.wb); }} />;
      })() : null}
      {dlg === "goto" ? <GotoDialog names={(wb.names ?? []).map((n) => n.name)} onGo={gotoRef} onSpecial={() => setDlg("gotoSpecial")} onClose={() => setDlg(null)} /> : null}
      {dlg === "gotoSpecial" ? <GotoSpecialDialog onApply={special} onClose={() => setDlg(null)} /> : null}
      {dlg === "pasteSpecial" ? <PasteSpecialDialog onClose={() => setDlg(null)} onApply={(m, t, s) => { setDlg(null); doPasteSpecial(m, t, s); }} /> : null}
      {dlg === "names" ? <NamesDialog names={wb.names ?? []} startNew={dlgArg === "new"} defRef={`${quoteName(sh.name)}!${absRef(rect)}`} isCellLike={(s) => /^[A-Za-z]{1,3}\d+$/.test(s) || /^(TRUE|FALSE)$/i.test(s)} onClose={() => setDlg(null)}
        onSave={(n: NamedRange[]) => { setDlg(null); if (can.edit) commit({ ...wb, names: n.length ? n : undefined }); }} /> : null}
      {dlg === "protect" ? <ProtectDialog kind="sheet" isOn={!!prot} hasPw={!!prot?.hash} onClose={() => setDlg(null)} onApply={async (r) => {
        if (r.on) { const hash = r.pw ? await hashPw(r.pw) : undefined; const allow = Object.fromEntries(Object.entries(r.allow ?? {}).filter(([, v]) => v)); commit(setSheetProps(wb, si, { protect: { ...(hash ? { hash } : {}), ...(Object.keys(allow).length ? { allow } : {}) } })); setDlg(null); toast.push({ tone: "ok", title: L("ป้องกันชีตแล้ว — แก้ได้เฉพาะช่องที่ปลดล็อก", "Sheet protected — only unlocked cells can be edited", "已保护工作表 — 仅未锁定单元格可编辑") }); return null; }
        if (prot?.hash && (await hashPw(r.pw)) !== prot.hash) return L("รหัสผ่านไม่ถูกต้อง", "Incorrect password", "密码错误");
        commit(setSheetProps(wb, si, { protect: undefined })); setDlg(null); return null;
      }} /> : null}
      {dlg === "protectWb" ? <ProtectDialog kind="workbook" isOn={wbProt} hasPw={!!wb.protect?.hash} onClose={() => setDlg(null)} onApply={async (r) => {
        if (r.on) { const hash = r.pw ? await hashPw(r.pw) : undefined; commit({ ...wb, protect: { structure: true, ...(hash ? { hash } : {}) } }); setDlg(null); return null; }
        if (wb.protect?.hash && (await hashPw(r.pw)) !== wb.protect.hash) return L("รหัสผ่านไม่ถูกต้อง", "Incorrect password", "密码错误");
        const rest: Workbook = { ...wb }; delete rest.protect; commit(rest); setDlg(null); return null;
      }} /> : null}
      {dlg === "table" ? <TableDialog ref0={rangeText(dataRange())} onClose={() => setDlg(null)} onApply={(ref, style, header, banded) => {
        setDlg(null); const g = parseRange(ref); if (!g) return;
        const tables = [...(sh.tables ?? []).filter((t) => { const x = parseRange(t.ref); return !x || !(x.r1 <= g.r2 && g.r1 <= x.r2 && x.c1 <= g.c2 && g.c1 <= x.c2); }), { ref: rangeText(g), style, ...(header ? {} : { header: false }), ...(banded ? {} : { banded: false }) }];
        commit(setSheetProps(wb, si, { tables, ...(header && !sh.autoFilter ? { autoFilter: { r: g.r1, c1: g.c1, c2: g.c2 } } : {}) }));
      }} /> : null}
      {dlg === "size" ? <SizeDialog axis={dlgArg as "row" | "col"} value={dlgArg === "row" ? rh(active.r) || ROW_H : cw(active.c) || DEF_W} onClose={() => setDlg(null)} onApply={(px) => {
        setDlg(null); const axis = dlgArg as "row" | "col"; const idx = axis === "row" ? Array.from({ length: rect.r2 - rect.r1 + 1 }, (_, i) => rect.r1 + i) : Array.from({ length: rect.c2 - rect.c1 + 1 }, (_, i) => rect.c1 + i); commit(setSizes(wb, si, axis, idx, px));
      }} /> : null}
      {dlg === "valid" ? <ValidationDialog ref0={rangeText(rect)} init={activeVal} onClose={() => setDlg(null)}
        onClear={() => { setDlg(null); const keep = (sh.validations ?? []).filter((v) => { const g = parseRange(v.ref); return !g || !(g.r1 <= rect.r2 && rect.r1 <= g.r2 && g.c1 <= rect.c2 && rect.c1 <= g.c2); }); commit(setSheetProps(wb, si, { validations: keep.length ? keep : undefined })); }}
        onApply={(v: Validation) => { setDlg(null); const g = parseRange(v.ref); if (!g) return; const keep = (sh.validations ?? []).filter((x) => x.ref !== rangeText(g)); commit(setSheetProps(wb, si, { validations: [...keep, { ...v, ref: rangeText(g) }] })); }} /> : null}
      {dlg === "cf" ? <CfDialog rules={(dlgArg as { newRule?: CfRule } | null)?.newRule ? [] : sh.cf ?? []} selRef={rangeText(rect)} newRule={(dlgArg as { newRule?: CfRule } | null)?.newRule} onClose={() => setDlg(null)}
        onSave={(rules) => { setDlg(null); const isNew = !!(dlgArg as { newRule?: CfRule } | null)?.newRule; const next = isNew ? [...rules, ...(sh.cf ?? [])] : rules; commit(setSheetProps(wb, si, { cf: next.length ? next : undefined })); }} /> : null}
      {dlg === "type" ? (() => {
        const byCol = dlgArg === "col";
        const scope = byCol ? (rect.c1 === rect.c2 ? `${L("คอลัมน์", "Column", "列")} ${colName(rect.c1)}` : `${L("คอลัมน์", "Columns", "列")} ${colName(rect.c1)}–${colName(rect.c2)}`) : rangeText(rect);
        const cur = byCol ? (() => { const t = sh.colTypes?.[rect.c1]; return t === "person" ? { t: "person" as const } : t; })() : sh.rangeTypes?.find((t) => t.ref === rangeText(rect));
        const apply = (d: import("@/lib/sheets/model").TypeDef | null) => {
          setDlg(null);
          let out = wb;
          if (byCol) { const ct = { ...(sh.colTypes ?? {}) }; for (let c = rect.c1; c <= rect.c2; c++) { if (d) ct[c] = d; else delete ct[c]; } out = setSheetProps(out, si, { colTypes: Object.keys(ct).length ? ct : undefined }); }
          else { const rt = (sh.rangeTypes ?? []).filter((t) => t.ref !== rangeText(rect)); if (d) rt.push({ ...d, ref: rangeText(rect) }); out = setSheetProps(out, si, { rangeTypes: rt.length ? rt : undefined }); }
          const f = d ? nfOfKind(d) : {};
          if (d && (f.nf || f.fmt)) { const hr = byCol ? headerRowOf(sh) + 1 : rect.r1; const g = byCol ? { r1: hr, c1: rect.c1, r2: Math.max(hr, ex.rows - 1), c2: rect.c2 } : rect; out = setNumFormat(out, si, [g], f.nf, f.fmt); }
          commit(out);
        };
        return <TypeDialog init={cur ? { ...cur } : undefined} scopeLabel={scope} onClose={() => setDlg(null)} onClear={() => apply(null)} onApply={apply} />;
      })() : null}
      {dlg === "note" ? <TextPromptDialog multiline title={L("หมายเหตุของช่อง", "Cell note", "单元格注释")} label={addr(active.r, active.c)} init={activeCell?.note ?? ""} onClose={() => setDlg(null)} onRemove={activeCell?.note ? () => { setDlg(null); const c = { ...activeCell }; delete c.note; putCell(active, c); } : undefined}
        onSave={(t) => { setDlg(null); const c: Cell = { ...(activeCell ?? { v: null }) }; if (t.trim()) c.note = t.trim().slice(0, 2000); else delete c.note; putCell(active, c.v == null && !c.f && !c.st && !c.note && !c.nf && !c.fmt ? null : c); }} /> : null}
      {dlg === "link" ? <TextPromptDialog title={L("ลิงก์ของช่อง", "Cell link", "单元格链接")} label="https://…" init={activeCell?.link ?? ""} onClose={() => setDlg(null)} onRemove={activeCell?.link ? () => { setDlg(null); const c = { ...activeCell }; delete c.link; putCell(active, c); } : undefined}
        onSave={(t) => { setDlg(null); const u = t.trim(); if (!u) return; const url = /^(https?:|mailto:|tel:)/i.test(u) ? u : `https://${u}`; putCell(active, { ...(activeCell ?? { v: null }), v: activeCell?.v ?? u, link: url }); }} /> : null}
      {dlg === "viewName" ? <TextPromptDialog title={L("บันทึกมุมมองนี้", "Save this view", "保存此视图")} label={L("ชื่อมุมมอง (ตัวกรอง แถว/คอลัมน์ที่ซ่อน ซูม การตรึง)", "View name (filters, hidden rows/columns, zoom, freeze)", "视图名称（筛选、隐藏行列、缩放、冻结）")} init="" onClose={() => setDlg(null)}
        onSave={(n) => { setDlg(null); if (!n.trim()) return; const v = { name: n.trim().slice(0, 60), ...(sh.filters ? { filters: sh.filters } : {}), ...(sh.hiddenRows ? { hiddenRows: sh.hiddenRows } : {}), ...(sh.hiddenCols ? { hiddenCols: sh.hiddenCols } : {}), ...(sh.zoom ? { zoom: sh.zoom } : {}), ...(sh.frozen ? { frozen: sh.frozen } : {}), ...(sh.frozenCols ? { frozenCols: sh.frozenCols } : {}) }; commit(setSheetProps(wb, si, { views: [...(sh.views ?? []).filter((x) => x.name !== v.name), v] })); }} /> : null}
      {dlg === "pageSetup" ? <PageSetupDialog init={sh.print ?? {}} selRef={rangeText(rect)} onClose={() => setDlg(null)} onApply={(pp) => { setDlg(null); const clean = Object.fromEntries(Object.entries(pp).filter(([, v]) => v !== undefined && v !== "" && v !== 0)); commit(setSheetProps(wb, si, { print: Object.keys(clean).length ? clean : undefined })); }} /> : null}
    </div>
  );

  function chartData(ch: import("@/lib/sheets/model").ChartDef) {
    const g = parseRange(ch.ref)!; const e = eng!;
    const headText = typeof e.value(si, g.r1, Math.min(g.c2, g.c1 + 1)) === "string";
    const r0 = headText ? g.r1 + 1 : g.r1;
    const labels: string[] = []; const series: { name: string; vals: number[] }[] = [];
    const c0 = g.c2 > g.c1 ? g.c1 + 1 : g.c1;
    for (let c = c0; c <= g.c2; c++) series.push({ name: headText ? cellText(g.r1, c) : colName(c), vals: [] });
    for (let r = r0; r <= Math.min(g.r2, r0 + 200); r++) { if (hiddenR.has(r)) continue; labels.push(g.c2 > g.c1 ? cellText(r, g.c1) : String(r + 1)); series.forEach((s2, i) => { const v = e.value(si, r, c0 + i); s2.vals.push(typeof v === "number" ? v : 0); }); }
    // ตัดคอลัมน์ที่ไม่ใช่ตัวเลขจริง (วันที่/ถูกผิด/ว่าง) ออกจากชุดข้อมูล
    const keep = series.filter((_, i) => { const c = c0 + i; let num = 0, other = 0; for (let r = r0; r <= Math.min(g.r2, r0 + 50); r++) { const cell = sh!.cells[addr(r, c)]; const v = e.value(si, r, c); if (cell?.fmt === "date" || cell?.fmt === "datetime" || cell?.fmt === "time") other++; else if (typeof v === "number") num++; else if (v != null && v !== "") other++; } return num > 0 && num >= other; });
    return { labels, series: keep.length ? keep : series.slice(0, 1) };
  }
  function printSheet() {
    if (!sh || !eng) return;
    const area = (sh.print?.area && parseRange(sh.print.area)) || { r1: 0, c1: 0, r2: Math.max(0, ex.rows - 1), c2: Math.max(0, ex.cols - 1) };
    const titles = sh.print?.titles ?? 0;
    const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
    const colsP = Array.from({ length: area.c2 - area.c1 + 1 }, (_, i) => area.c1 + i).filter((c) => !hiddenC.has(c));
    const rowHtml = (r: number) => `<tr>${colsP.map((c) => { const cell = sh.cells[addr(r, c)]; const st = cell?.st; const v = eng.value(si, r, c); const t = displayCell(v, cell).text; const css = [st?.b ? "font-weight:700" : "", st?.i ? "font-style:italic" : "", st?.bg ? `background:${st.bg}` : "", st?.fc ? `color:${st.fc}` : "", `text-align:${st?.ha ?? (typeof v === "number" ? "right" : "left")}`].filter(Boolean).join(";"); return `<td style="${css}">${esc(t)}</td>`; }).join("")}</tr>`;
    const head = Array.from({ length: titles }, (_, i) => i).filter((r) => !hiddenR.has(r)).map(rowHtml).join("");
    const body: string[] = []; for (let r = Math.max(area.r1, titles); r <= area.r2; r++) if (!hiddenR.has(r)) body.push(rowHtml(r));
    const w = window.open("", "_blank"); if (!w) { toast.push({ tone: "warn", title: L("เบราว์เซอร์บล็อกหน้าต่างพิมพ์", "The browser blocked the print window", "浏览器阻止了打印窗口") }); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(meta?.title ?? "")} — ${esc(sh.name)}</title><style>@page{size:${sh.print?.landscape ? "landscape" : "portrait"};margin:12mm}body{font-family:Sarabun,Tahoma,sans-serif;font-size:${sh.print?.fitWidth ? 9 : 11}px}table{border-collapse:collapse;${sh.print?.fitWidth ? "width:100%;table-layout:auto" : ""}}td{border:1px solid #ccc;padding:2px 5px;white-space:nowrap}thead td{font-weight:700;background:#f2f2f2}</style></head><body><table>${head ? `<thead>${head}</thead>` : ""}<tbody>${body.join("")}</tbody></table><script>window.onload=()=>{window.print()}<\/script></body></html>`);
    w.document.close();
  }
  function toFind(s: FindState): FindOpts { return { q: s.q, matchCase: s.matchCase, whole: s.whole, lookIn: s.lookIn, scope: s.scope, si }; }
  function jumpHit(h: Hit) { if (wb!.sheets[h.si]?.hidden) return; if (h.si !== si) setSi(h.si); setSel({ a: { r: h.r, c: h.c }, b: { r: h.r, c: h.c } }); setExtra([]); setTimeout(() => ensureVisible({ r: h.r, c: h.c }), 0); }
  async function renameTitle() {
    const t = (titleEdit ?? "").trim();
    setTitleEdit(null);
    if (!t || !meta || t === meta.title) return;
    const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "rename", id, title: t }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setMeta({ ...meta, title: j.title ?? t }); else toast.push({ tone: "danger", title: j.error ?? "error" });
  }
  async function download() {
    if (!wb || !meta) return;
    try {
      const blob = await exportXlsx(meta.title, wb);
      saveBlob(blob, `${safeFileName(meta.title)}.xlsx`);
      void fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "event", id, kind: "downloaded", detail: { sheets: wb.sheets.length } }) }).catch(() => undefined);
    } catch (e) { toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: e instanceof Error ? e.message : String(e) }); }
  }
  void router;
}

const fmtN = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
const quoteName = (n: string) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);
const absRef = (g: Rect) => { const a = `$${colName(g.c1)}$${g.r1 + 1}`; return g.r1 === g.r2 && g.c1 === g.c2 ? a : `${a}:$${colName(g.c2)}$${g.r2 + 1}`; };
function errHint(code: string, L: (a: string, b: string, c: string) => string): string {
  switch (code) {
    case "#REF!": return L("อ้างถึงช่อง/ชีตที่ไม่มีแล้ว", "Refers to a cell/sheet that no longer exists", "引用的单元格/工作表已不存在");
    case "#DIV/0!": return L("หารด้วยศูนย์", "Division by zero", "除以零");
    case "#VALUE!": return L("ชนิดค่าไม่ถูกต้อง (เช่น เอาข้อความไปบวก)", "Wrong value type (e.g. adding text)", "值类型错误");
    case "#NAME?": return L("ไม่รู้จักชื่อฟังก์ชันหรือชื่อช่วง — ดูรายการที่ปุ่ม fx", "Unknown function or name — see the fx list", "未知函数或名称 — 查看 fx 列表");
    case "#N/A": return L("ค้นหาไม่พบ", "Lookup value not found", "未找到");
    case "#CIRC!": return L("สูตรวนอ้างตัวเอง", "Circular reference", "循环引用");
    case "#NUM!": return L("ตัวเลขไม่ถูกต้อง", "Invalid number", "数字无效");
    default: return L("สูตรเขียนไม่ถูกต้อง", "Formula syntax error", "公式语法错误");
  }
}
function Tb({ icon, text, label, onClick, disabled, active, ...rest }: { icon: React.ReactNode; text?: string; label: string; onClick: () => void; disabled?: boolean; active?: boolean; "data-guide"?: string }) {
  return (
    <button {...rest} onClick={onClick} disabled={disabled} title={label} aria-label={label}
      className={`h-8 ${text ? "px-2" : "w-8"} rounded-lg inline-flex items-center justify-center gap-1 text-[12px] disabled:opacity-35 ${active ? "bg-brand/12 text-brand" : "text-ink/80 hover:bg-surface2"}`}>{icon}{text ? <span className="hidden md:inline">{text}</span> : null}</button>
  );
}
export type { Cell };


// ── แก้พร้อมกัน: รูปคนที่เปิดไฟล์อยู่ + สถานะการซิงก์ ──────────────────
type Lf = (th: string, en: string, zh: string) => string;
function PeerStack({ peers, onJump, L }: { peers: CollabPeer[]; onJump: (p: CollabPeer) => void; L: Lf }) {
  // คนเดียวกันหลายแท็บ → แสดงครั้งเดียว
  const uniq = [...new Map(peers.map((p) => [p.key, p])).values()];
  if (!uniq.length) return null;
  return (
    <div data-guide="sheet-collab-peers" className="flex items-center -space-x-1.5">
      {uniq.slice(0, 6).map((p) => (
        <button key={p.client_id} type="button" onClick={() => onJump(p)} title={`${p.name}${p.cell ? ` — ${p.editing ? L("กำลังแก้", "editing", "正在编辑") : L("อยู่ที่", "at", "位于")} ${p.sheet ?? ""}!${p.cell}` : ""}`}
          className="relative h-7 w-7 rounded-full grid place-items-center text-[10.5px] font-semibold text-white ring-2 ring-surface" style={{ background: p.color }}>
          {p.avatar_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.avatar_url} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" style={{ boxShadow: `0 0 0 2px ${p.color}` }} />
            : p.name.slice(0, 2).toUpperCase()}
          {p.editing ? <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface animate-pulse" style={{ background: p.color }} /> : null}
        </button>
      ))}
      {uniq.length > 6 ? <span className="h-7 px-1.5 rounded-full bg-surface2 text-[10.5px] grid place-items-center ring-2 ring-surface">+{uniq.length - 6}</span> : null}
    </div>
  );
}
/** ไฟล์ที่กำลังบันทึกครั้งแรก (สร้างจากรายงาน) — จำนวนแถว + เวลาที่ใช้ · ไม่สำเร็จ = ลองอีกครั้ง */
/** ป้ายการใช้ช่อง "ใช้ 180,000 / 200,000 ช่อง" — ใกล้เต็ม (≥ 90%) สีเตือน · เกิน สีแดง · ผู้มีสิทธิ์กดตั้งเพดานได้ */
function LimitChip({ used, limit, canManage, onManage, L }: { used: number; limit: { limit: number; kind: LimitKind }; canManage: boolean; onManage: () => void; L: (th: string, en: string, zh: string) => string }) {
  const pct = used / Math.max(1, limit.limit);
  const tone = pct > 1 ? "bg-danger/10 text-danger" : pct >= 0.9 ? "bg-warn/10 text-warn" : "bg-surface2 text-muted";
  const m = pct > 1 ? limitText(limit.limit, limit.kind, used) : null;
  const tip = [m ? L(m.th, m.en, m.zh) : "",
    limit.kind === "system" ? L("รายงานจากระบบ — เพดานสูงสุดของชีตในแอป", "System report — in-app maximum", "系统报表 — 应用表格上限")
      : limit.kind === "custom" ? L("เพดานที่ผู้ดูแลตั้งให้ไฟล์นี้", "Limit set by an admin for this file", "管理员为此文件设定的上限")
      : L(`เพดานปกติ — ต้องการมากกว่านี้ แจ้ง${SHEET_ADMIN_NAME} (ผู้ดูแลระบบ)`, `Default limit — ask ${SHEET_ADMIN_NAME} (system admin) for more`, `默认上限 — 需要更多请联系 ${SHEET_ADMIN_NAME}（系统管理员）`),
    canManage ? L("กดเพื่อตั้งเพดานของไฟล์นี้", "Click to set this file's limit", "点击设置此文件上限") : ""].filter(Boolean).join("\n");
  const text = L(`ใช้ ${used.toLocaleString()} / ${limit.limit.toLocaleString()} ช่อง`, `${used.toLocaleString()} / ${limit.limit.toLocaleString()} cells`, `已用 ${used.toLocaleString()} / ${limit.limit.toLocaleString()} 个单元格`);
  const cls = `inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] tabular-nums ${tone}`;
  return canManage
    ? <button type="button" data-guide="sheet-cell-limit" className={`${cls} hover:ring-1 hover:ring-line`} title={tip} onClick={onManage}>{text}</button>
    : <span data-guide="sheet-cell-limit" className={cls} title={tip}>{text}</span>;
}

function PendingChip({ p, err, onRetry, L }: { p: PendingSheet; err: string | null; onRetry: () => void; L: Lf }) {
  const [, tick] = useState(0);
  useEffect(() => { if (err) return; const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t); }, [err]);
  const sec = Math.max(0, (Date.now() - p.startedAt) / 1000);
  const rows = p.rows.toLocaleString(), total = p.total.toLocaleString();
  if (err) return (
    <span data-guide="sheet-pending-status" role="alert" className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-danger/10 text-danger text-[11.5px]">
      <AlertTriangle size={12} />{L(`บันทึกไม่สำเร็จ: ${err}`, `Save failed: ${err}`, `保存失败：${err}`)}
      <button onClick={onRetry} className="ml-1 underline font-semibold">{L("ลองอีกครั้ง", "Retry", "重试")}</button>
    </span>
  );
  return (
    <span data-guide="sheet-pending-status" role="status" className="inline-flex items-center gap-1.5 h-6 px-2 rounded-full bg-brand/10 text-brand text-[11px]" title={L("ข้อมูลแสดงจากเครื่องแล้ว — กำลังบันทึกไฟล์และผูกเลขบิล/พนักงาน เสร็จแล้วแก้ไขได้", "Showing your data now — saving the file and linking bills/people; editable when done", "已显示数据 — 正在保存并关联单据/人员，完成后可编辑")}>
      <Loader2 size={11} className="animate-spin" />
      {L(`กำลังบันทึก… ${rows} แถว${p.total > p.rows ? ` (จาก ${total})` : ""} · ${sec.toFixed(1)} วิ`, `Saving… ${rows} rows${p.total > p.rows ? ` (of ${total})` : ""} · ${sec.toFixed(1)}s`, `保存中… ${rows} 行${p.total > p.rows ? `（共 ${total}）` : ""} · ${sec.toFixed(1)} 秒`)}
    </span>
  );
}
function CollabChip({ status, pending, busy, viewOnly, L }: { status: CollabStatus; pending: number; busy: boolean; viewOnly: boolean; L: Lf }) {
  const off = status === "offline" || status === "reconnecting";
  const label = busy ? L("กำลังแทรก/ลบแถวให้ทุกคน…", "Syncing row/column change…", "正在同步行/列更改…")
    : status === "offline" ? L(`ออฟไลน์ — เก็บไว้ ${pending} การแก้ จะส่งเมื่อต่อเน็ต`, `Offline — ${pending} edit(s) queued`, `离线 — 已暂存 ${pending} 项修改`)
      : status === "reconnecting" ? L("กำลังเชื่อมต่อใหม่…", "Reconnecting…", "正在重新连接…")
        : status === "connecting" ? L("กำลังเชื่อมต่อ…", "Connecting…", "正在连接…")
          : pending ? L(`กำลังบันทึก ${pending}`, `Saving ${pending}`, `正在保存 ${pending}`)
            : viewOnly ? L("ดูสด", "Live view", "实时查看") : L("บันทึกแล้ว · แก้พร้อมกันได้", "Saved · live co-editing", "已保存 · 可协同编辑");
  return (
    <span data-guide="sheet-collab-status" role="status" className={`text-[11.5px] inline-flex items-center gap-1 ${off ? "text-warn" : "text-muted"} ${status === "error" ? "text-danger" : ""}`}>
      {busy || pending || status === "connecting" || status === "reconnecting" ? <Loader2 size={12} className="animate-spin" /> : off ? <CloudOff size={12} /> : <Check size={12} className="text-ok" />}
      {label}
    </span>
  );
}
