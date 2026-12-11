"use client";
// =====================================================================
// /admin/sheets — Excel / ชีตงาน: ตารางไฟล์ (มาตรฐาน xgrid: เมนูหัวคอลัมน์ เรียง/กรอง/ซ่อน/ปรับกว้าง + คลิกขวา)
//   ไฟล์ของฉัน + ที่แชร์ให้ · นำเข้าไฟล์ (ลากวาง .xlsx/.xls/.csv หลายไฟล์) · สร้างชีตใหม่ · เลือกหลายไฟล์ ดาวน์โหลด/ลบ
//   คอลัมน์ "กำลังเปิดอยู่" = ใครอยู่ในชีตนั้นตอนนี้ (/api/admin/sheets?kind=presence · ทุก 15 วิ ขณะเห็นหน้า)
//   แชร์รายไฟล์ = กล่องแชร์เดิมของชีต (เจ้าของ + sheet.share) · แชร์/ดาวน์โหลดรายการทั้งหน้า = ExportShareBar
//   สร้างจากแม่แบบ (TemplatePicker) — เฉพาะแม่แบบที่มีสิทธิ์ (templates จาก ?kind=list) · คอลัมน์ "แม่แบบ" = ไฟล์ผูกแม่แบบไหน
//   สิทธิ์ sheet.use (เมนู + API)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FilePlus2, LayoutTemplate, Upload, Search, Users, Lock, Eye, MoreHorizontal, Copy, Trash2, Pencil, Loader2, CloudOff, UserCheck, Download, Share2, PanelTop, ExternalLink, X, FilterX } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, EmptyState, Segmented } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { ExportShareBar } from "@/components/admin/export-share";
import { PeerStack, type Peer } from "@/components/admin/online-presence";
import { ShareDialog, type ShareState } from "@/components/sheets/share-dialog";
import { TemplatePicker } from "@/components/sheets/template-picker";
import { templateById } from "@/lib/sheets/templates";
import { importFile, exportXlsx, saveBlob, safeFileName } from "@/lib/sheets/io";
import { capWorkbook, cellCount, type Workbook } from "@/lib/sheets/model";
import { SHEET_CELL_CAP } from "@/lib/sheets/limits";
import { askSheetLimit } from "@/components/admin/sheet-limit-dialog";
import { useWorkspaceTabs } from "@/lib/store/workspace-tabs";
import { stampFilename, type ExcelCol } from "@/lib/export";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";

type Item = { id: string; title: string; owner_key: string; owner_name: string | null; source: string | null; visibility: "private" | "team" | "people"; share_mode: "edit" | "view"; cell_count: number; version: number; updated_at: string; updated_by_name: string | null; template: { id: string; sheet: string } | null; mine: boolean; access: "view" | "edit"; shared_count: number };
type Col = { key: string; label: string; type: ColType; w: number; right?: boolean };
const POLL_MS = 15_000;

export default function SheetsPage() {
  const { L, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { employee } = useSession();
  const openTab = useWorkspaceTabs((s) => s.open);
  const [items, setItems] = useState<Item[] | null>(null), [err, setErr] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [tplAllowed, setTplAllowed] = useState<string[]>([]), [tplOpen, setTplOpen] = useState(false);
  const [q, setQ] = useState(""), [scope, setScope] = useState<"all" | "mine" | "shared">("all");
  const [busy, setBusy] = useState<string | null>(null), [drag, setDrag] = useState(false);
  const [ctx, setCtx] = useState<{ x: number; y: number; it: Item } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [colFilters, setColFilters] = useState<ColFilters>({});
  const [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [viewers, setViewers] = useState<Record<string, Peer[]>>({});
  const [share, setShare] = useState<{ id: string; initial: ShareState } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const allowed = can(employee, "sheet.use");

  const load = useCallback(async () => {
    setErr("");
    try { const r = await fetch("/api/admin/sheets?kind=list", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setItems(j.items); setCanShare(!!j.can?.share); setTplAllowed(j.templates ?? []); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setItems([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // ใครกำลังเปิดชีตไหนอยู่ — ทุก 15 วิ ขณะเห็นหน้า
  useEffect(() => {
    if (employee && !allowed) return;
    let alive = true;
    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      try { const r = await fetch("/api/admin/sheets?kind=presence", { cache: "no-store" }); if (!r.ok) return; const j = await r.json(); if (alive) setViewers(j.viewers ?? {}); } catch { /* รอบหน้า */ }
    };
    void pull();
    const id = setInterval(pull, POLL_MS);
    document.addEventListener("visibilitychange", pull);
    return () => { alive = false; clearInterval(id); document.removeEventListener("visibilitychange", pull); };
  }, [employee, allowed]);

  const post = async (body: Record<string, unknown>) => { const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || String(r.status)); return j; };
  const fail = (title: string) => (e: unknown) => toast.push({ tone: "danger", title, body: e instanceof Error ? e.message : String(e) });

  async function createBlank() {
    setBusy("new");
    try { const j = await post({ action: "create", title: L("ชีตใหม่", "New sheet", "新工作表") }); router.push(`/admin/sheets/${j.id}`); }
    catch (e) { fail(L("สร้างไม่สำเร็จ", "Couldn't create", "创建失败"))(e); setBusy(null); }
  }
  async function importFiles(files: File[]) {
    if (!files.length) return;
    setBusy("import");
    const made: string[] = [];
    for (const f of files.slice(0, 10)) {
      try {
        const im = await importFile(f);
        // เกินเพดานไฟล์ทั่วไป (lib/sheets/limits) → ถามก่อน: เปิดเฉพาะแถวแรก / ยกเลิก (แจ้งผู้ดูแลเพื่อขยายเพดาน)
        const n = cellCount(im.wb);
        if (n > SHEET_CELL_CAP) {
          const cut = capWorkbook(im.wb, SHEET_CELL_CAP);
          const choice = await askSheetLimit({ total: cut.totalRows, max: cut.keptRows, cols: cut.cols, cells: n, canDownload: false, limit: SHEET_CELL_CAP, kind: "default" });
          if (choice !== "first") continue;
          im.wb = cut.wb;
          im.warnings.push(L(`เปิดเฉพาะ ${cut.keptRows.toLocaleString()} แถวแรก (เพดาน ${SHEET_CELL_CAP.toLocaleString()} ช่อง)`, `Only the first ${cut.keptRows.toLocaleString()} rows (limit ${SHEET_CELL_CAP.toLocaleString()} cells)`, `仅前 ${cut.keptRows.toLocaleString()} 行（上限 ${SHEET_CELL_CAP.toLocaleString()} 个单元格）`));
        }
        const j = await post({ action: "create", title: im.title, data: im.wb, source: f.name, imported: true });
        made.push(j.id);
        toast.push({ tone: im.warnings.length ? "warn" : "ok", title: L(`นำเข้า “${f.name}” แล้ว (${im.wb.sheets.length} ชีต)`, `Imported “${f.name}” (${im.wb.sheets.length} sheets)`, `已导入“${f.name}”（${im.wb.sheets.length} 个工作表）`), body: im.warnings.join(" · ") || undefined });
      } catch (e) { fail(L(`นำเข้า “${f.name}” ไม่สำเร็จ`, `Couldn't import “${f.name}”`, `导入“${f.name}”失败`))(e); }
    }
    setBusy(null);
    if (made.length === 1 && files.length === 1) router.push(`/admin/sheets/${made[0]}`); else void load();
  }

  // ── การกระทำรายไฟล์ ──
  const href = (it: Item) => `/admin/sheets/${it.id}`;
  const open = (it: Item) => router.push(href(it));
  const openInTab = (it: Item) => { openTab({ href: href(it), label: it.title, kind: "doc" }); router.push(href(it)); };
  const fetchSheet = async (id: string) => { const r = await fetch(`/api/admin/sheets?id=${id}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error || String(r.status)); return j; };
  async function download(it: Item) {
    const j = await fetchSheet(it.id);
    const data = j.sheet?.data as Workbook | undefined;
    const wb: Workbook = data?.sheets?.length ? data : { sheets: [{ name: "Sheet1", cells: {}, rows: 100, cols: 26 }] } as unknown as Workbook;
    saveBlob(await exportXlsx(it.title, wb), `${safeFileName(it.title)}.xlsx`);
    void post({ action: "event", id: it.id, kind: "downloaded", detail: { sheets: wb.sheets.length, from: "list" } }).catch(() => undefined);
  }
  async function openShare(it: Item) {
    try { const j = await fetchSheet(it.id); const s = j.sheet; setShare({ id: it.id, initial: { visibility: s.visibility, share_mode: s.share_mode, shared: j.shared ?? [], groups: j.groups ?? [] } }); }
    catch (e) { fail(L("เปิดการแชร์ไม่สำเร็จ", "Couldn't open sharing", "无法打开共享"))(e); }
  }
  const copyLink = (it: Item) => { void navigator.clipboard?.writeText(`${window.location.origin}${href(it)}`).then(() => toast.push({ tone: "ok", title: L("คัดลอกลิงก์แล้ว", "Link copied", "已复制链接") })).catch(() => undefined); };
  const rename = (it: Item) => { const t = window.prompt(L("ชื่อไฟล์ใหม่", "New file name", "新文件名"), it.title); if (t && t.trim()) void post({ action: "rename", id: it.id, title: t }).then(load).catch(fail(L("เปลี่ยนชื่อไม่สำเร็จ", "Couldn't rename", "重命名失败"))); };
  const remove = (it: Item) => { if (window.confirm(L(`ลบ “${it.title}”?`, `Delete “${it.title}”?`, `删除“${it.title}”？`))) void post({ action: "delete", id: it.id }).then(() => { void load(); toast.push({ tone: "ok", title: L("ลบแล้ว", "Deleted", "已删除") }); }).catch(fail(L("ลบไม่สำเร็จ", "Couldn't delete", "删除失败"))); };
  const actions = (it: Item): CtxItem[] => [
    { label: L("เปิด", "Open", "打开"), icon: <FileSpreadsheet size={13} />, onClick: () => open(it) },
    { label: L("เปิดในแท็บงาน", "Open in a workspace tab", "在工作标签中打开"), icon: <PanelTop size={13} />, onClick: () => openInTab(it) },
    { label: L("เปิดในแท็บใหม่ของเบราว์เซอร์", "Open in new browser tab", "在新浏览器标签打开"), icon: <ExternalLink size={13} />, onClick: () => window.open(href(it), "_blank", "noopener") },
    "sep",
    { label: L("ทำสำเนาเป็นของฉัน", "Make a copy", "复制为我的"), icon: <Copy size={13} />, onClick: () => void post({ action: "duplicate", id: it.id }).then((j) => router.push(`/admin/sheets/${j.id}`)).catch(fail(L("ทำสำเนาไม่สำเร็จ", "Couldn't copy", "复制失败"))) },
    { label: L("ดาวน์โหลด .xlsx", "Download .xlsx", "下载 .xlsx"), icon: <Download size={13} />, onClick: () => void download(it).catch(fail(L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"))) },
    it.mine && canShare
      ? { label: L("แชร์…", "Share…", "共享…"), icon: <Share2 size={13} />, onClick: () => void openShare(it) }
      : { label: L("คัดลอกลิงก์", "Copy link", "复制链接"), icon: <Share2 size={13} />, onClick: () => copyLink(it) },
    { label: L("เปลี่ยนชื่อ", "Rename", "重命名"), icon: <Pencil size={13} />, disabled: !it.mine, onClick: () => rename(it) },
    "sep",
    { label: L("ลบ", "Delete", "删除"), icon: <Trash2 size={13} />, danger: true, disabled: !it.mine, onClick: () => remove(it) },
  ];

  // ── ตาราง ──
  const when = (s: string) => new Date(s).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const shareLabel = (it: Item) => it.visibility === "private" ? L("ส่วนตัว", "Private", "私有") : it.visibility === "team" ? L("ทั้งทีม", "Whole team", "整个团队")
    : it.mine ? L(`แชร์ ${it.shared_count} คน/กลุ่ม`, `Shared · ${it.shared_count}`, `共享 ${it.shared_count}`) : L("แชร์ให้ฉัน", "Shared with me", "共享给我");
  const ownerLabel = (it: Item) => it.mine ? L("ฉัน", "Me", "我") : it.owner_name ?? "?";
  const COLS: Col[] = useMemo(() => [
    { key: "title", label: L("ชื่อไฟล์", "File name", "文件名"), type: "text", w: 250 },
    { key: "viewers", label: L("กำลังเปิดอยู่", "Open now", "正在查看"), type: "text", w: 112 },
    { key: "template", label: L("แม่แบบ", "Template", "模板"), type: "text", w: 150 },
    { key: "source", label: L("ที่มา", "Source", "来源"), type: "text", w: 140 },
    { key: "owner", label: L("เจ้าของ", "Owner", "所有者"), type: "text", w: 120 },
    { key: "share", label: L("การแชร์", "Sharing", "共享"), type: "text", w: 132 },
    { key: "cells", label: L("ขนาด (ช่อง)", "Size (cells)", "大小（单元格）"), type: "number", w: 92, right: true },
    { key: "updated", label: L("แก้ล่าสุด", "Last edited", "最近编辑"), type: "date", w: 196 },
  ], [L]);
  const tplName = (it: Item) => { const t = it.template ? templateById(it.template.id) : null; return t ? L(t.th, t.en, t.zh) : ""; };
  const text = (it: Item, k: string): string => k === "title" ? it.title : k === "template" ? tplName(it) : k === "source" ? it.source ?? "" : k === "owner" ? ownerLabel(it) : k === "share" ? shareLabel(it)
    : k === "cells" ? String(it.cell_count) : k === "updated" ? it.updated_at.slice(0, 10) : k === "viewers" ? (viewers[it.id] ?? []).map((p) => p.name).join(", ") : "";
  const shownCols = COLS.filter((c) => !hidden.includes(c.key));
  const W = (c: Col) => widths[c.key] ?? c.w;
  const totalW = 36 + 34 + 40 + shownCols.reduce((a, c) => a + W(c), 0);
  const base = useMemo(() => (items ?? []).filter((x) => (scope === "all" || (scope === "mine" ? x.mine : !x.mine)) && (!q.trim() || `${x.title} ${x.owner_name ?? ""} ${x.source ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))), [items, scope, q]);
  const rows = useMemo(() => {
    const f = applyColFilters(base, colFilters, text, (k) => COLS.find((c) => c.key === k)?.type ?? "text");
    if (!colSort) return f;
    const col = COLS.find((c) => c.key === colSort.key);
    const val = (it: Item) => colSort.key === "updated" ? it.updated_at : colSort.key === "viewers" ? String((viewers[it.id] ?? []).length).padStart(4, "0") : text(it, colSort.key);
    return [...f].sort((a, b) => { const x = val(a), y = val(b); return (col?.type === "number" ? Number(x || 0) - Number(y || 0) : x.localeCompare(y)) * colSort.dir; });
  }, [base, colFilters, colSort, COLS, viewers]); // eslint-disable-line react-hooks/exhaustive-deps
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((m) => { const n = { ...m }; if (f) n[k] = f; else delete n[k]; return n; });
  const allOn = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggleAll = () => setSel((s) => { const n = new Set(s); if (allOn) rows.forEach((r) => n.delete(r.id)); else rows.forEach((r) => n.add(r.id)); return n; });
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selItems = (items ?? []).filter((x) => sel.has(x.id));
  const openNow = Object.keys(viewers).filter((id) => (items ?? []).some((x) => x.id === id)).length;

  async function bulkDownload() {
    setBusy("bulk");
    for (const it of selItems.slice(0, 20)) { try { await download(it); } catch (e) { fail(L(`ดาวน์โหลด “${it.title}” ไม่สำเร็จ`, `Couldn't download “${it.title}”`, `下载“${it.title}”失败`))(e); } }
    setBusy(null);
  }
  async function bulkDelete() {
    const mine = selItems.filter((x) => x.mine);
    if (!mine.length) return;
    if (!window.confirm(L(`ลบ ${mine.length} ไฟล์ที่เป็นของคุณ?`, `Delete ${mine.length} of your files?`, `删除您的 ${mine.length} 个文件？`))) return;
    setBusy("bulk");
    let ok = 0;
    for (const it of mine) { try { await post({ action: "delete", id: it.id }); ok++; } catch (e) { fail(L(`ลบ “${it.title}” ไม่สำเร็จ`, `Couldn't delete “${it.title}”`, `删除“${it.title}”失败`))(e); } }
    setBusy(null); setSel(new Set()); void load();
    if (ok) toast.push({ tone: "ok", title: L(`ลบแล้ว ${ok} ไฟล์`, `Deleted ${ok} files`, `已删除 ${ok} 个文件`) });
  }

  const xcols: ExcelCol<Item>[] = [
    { key: "title", label: L("ชื่อไฟล์", "File name", "文件名") },
    { key: "template", label: L("แม่แบบ", "Template", "模板"), map: tplName },
    { key: "source", label: L("ที่มา", "Source", "来源"), map: (r) => r.source ?? "" },
    { key: "owner", label: L("เจ้าของ", "Owner", "所有者"), map: (r) => r.owner_name ?? "" },
    { key: "share", label: L("การแชร์", "Sharing", "共享"), map: shareLabel },
    { key: "access", label: L("สิทธิ์ของฉัน", "My access", "我的权限"), map: (r) => r.access === "view" ? L("ดูอย่างเดียว", "View only", "仅查看") : L("แก้ไขได้", "Can edit", "可编辑") },
    { key: "cells", label: L("จำนวนช่อง", "Cells", "单元格数"), map: (r) => r.cell_count },
    { key: "updated_at", label: L("แก้ล่าสุดเมื่อ", "Last edited at", "最近编辑时间"), map: (r) => when(r.updated_at) },
    { key: "updated_by", label: L("แก้ล่าสุดโดย", "Last edited by", "最近编辑人"), map: (r) => r.updated_by_name ?? "" },
    { key: "viewers", label: L("กำลังเปิดอยู่", "Open now", "正在查看"), map: (r) => (viewers[r.id] ?? []).map((p) => p.name).join(", ") },
    { key: "link", label: L("ลิงก์", "Link", "链接"), map: (r) => `${typeof window !== "undefined" ? window.location.origin : ""}${href(r)}` },
  ];

  if (employee && !allowed) return <div className="p-4 sm:p-6"><EmptyState icon={<Lock size={28} />} title={L("ไม่มีสิทธิ์ใช้ชีตงาน", "No access to sheets", "无工作表权限")} body={L("ขอสิทธิ์ “ใช้ชีตงาน” (sheet.use) จากผู้ดูแล", "Ask an admin for the “Use sheets” permission (sheet.use)", "请向管理员申请“使用工作表”权限")} /></div>;

  return (
    <div className="p-4 sm:p-6 space-y-3"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void importFiles([...e.dataTransfer.files]); }}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-xl font-bold inline-flex items-center gap-2"><FileSpreadsheet size={20} className="text-brand" />{L("Excel / ชีตงาน", "Excel / Sheets", "Excel / 工作表")}</h1>
          <p className="text-[12.5px] text-muted mt-0.5">{L("เปิดไฟล์ Excel จากที่ไหนก็ได้ แก้ ใส่สูตร บันทึกในระบบ แชร์ให้ทีม และดาวน์โหลดกลับเป็น .xlsx", "Open any Excel file, edit with formulas, save in the system, share with your team and download back as .xlsx", "打开任意 Excel 文件，编辑并使用公式，保存在系统中，与团队共享并下载为 .xlsx")}</p>
        </div>
        <input ref={fileRef} type="file" multiple accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt" className="hidden" onChange={(e) => { void importFiles([...(e.target.files ?? [])]); e.currentTarget.value = ""; }} />
        <div className="flex flex-wrap items-center gap-2">
          <ExportShareBar size="sm" className="flex-wrap [&>button]:whitespace-nowrap" filename={stampFilename("sheets")} title={L("รายการชีตงาน", "Sheet list", "工作表列表")} columns={xcols} rows={rows} />
          <Button data-guide="sheet-import" variant="soft" loading={busy === "import"} onClick={() => fileRef.current?.click()}><Upload size={15} />{L("นำเข้าไฟล์", "Import file", "导入文件")}</Button>
          <Button data-guide="sheet-template-new" variant="soft" onClick={() => setTplOpen(true)}><LayoutTemplate size={15} />{L("สร้างจากแม่แบบ", "New from template", "从模板创建")}</Button>
          <Button data-guide="sheet-new" variant="primary" loading={busy === "new"} onClick={() => void createBlank()}><FilePlus2 size={15} />{L("สร้างชีตใหม่", "New sheet", "新建工作表")}</Button>
        </div>
      </div>

      <div data-guide="sheet-dropzone" role="button" tabIndex={0} onClick={() => fileRef.current?.click()} onKeyDown={(e) => { if (e.key === "Enter") fileRef.current?.click(); }}
        className={`rounded-xl border border-dashed px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 cursor-pointer transition-colors ${drag ? "border-brand bg-brand/5" : "border-line hover:bg-surface2/60"}`}>
        {busy === "import" ? <span className="text-[12.5px] text-muted inline-flex items-center gap-2"><Loader2 size={14} className="animate-spin" />{L("กำลังอ่านไฟล์…", "Reading file…", "正在读取文件…")}</span> : <>
          <span className="text-[12.5px] font-medium inline-flex items-center gap-1.5"><Upload size={14} className="text-brand" />{L("ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือก", "Drop files here or click to choose", "拖放文件到此处或点击选择")}</span>
          <span className="text-[11px] text-muted">{L(`.xlsx · .xls · .csv — หลายชีตและสูตรติดมาด้วย · สูงสุด ${SHEET_CELL_CAP.toLocaleString()} ช่องต่อไฟล์`, `.xlsx · .xls · .csv — sheets and formulas come along · up to ${SHEET_CELL_CAP.toLocaleString()} cells per file`, `.xlsx · .xls · .csv — 保留多个工作表和公式 · 每个文件最多 ${SHEET_CELL_CAP.toLocaleString()} 个单元格`)}</span></>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72" data-guide="sheet-search">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อไฟล์ เจ้าของ หรือที่มา", "Search name, owner or source", "搜索文件名、所有者或来源")} className="input !h-9 pl-8 w-full" />
        </div>
        <Segmented size="sm" value={scope} onChange={setScope} options={[
          { value: "all", label: L(`ทั้งหมด ${items?.length ?? ""}`, `All ${items?.length ?? ""}`, `全部 ${items?.length ?? ""}`) },
          { value: "mine", label: L("ของฉัน", "Mine", "我的") },
          { value: "shared", label: L("แชร์ให้ฉัน", "Shared with me", "共享给我") },
        ]} />
        {openNow ? <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-ok/10 text-ok text-[11.5px] font-medium"><span className="w-1.5 h-1.5 rounded-full bg-ok" />{L(`มีคนเปิดอยู่ ${openNow} ไฟล์`, `${openNow} open by others`, `${openNow} 个文件有人在看`)}</span> : null}
        {hidden.length ? <button onClick={() => setHidden([])} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] text-muted hover:bg-surface2">{L(`แสดงคอลัมน์ที่ซ่อน (${hidden.length})`, `Show hidden columns (${hidden.length})`, `显示隐藏列（${hidden.length}）`)}</button> : null}
      </div>

      {sel.size ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-brand/5 px-3 py-1.5 text-[12.5px]">
          <span className="font-semibold">{L(`เลือก ${sel.size} ไฟล์`, `${sel.size} selected`, `已选 ${sel.size} 个`)}</span>
          <button disabled={busy === "bulk"} onClick={() => void bulkDownload()} className="h-8 px-3 rounded-lg border border-line bg-surface inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40">{busy === "bulk" ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}{L("ดาวน์โหลด .xlsx", "Download .xlsx", "下载 .xlsx")}</button>
          <button disabled={busy === "bulk" || !selItems.some((x) => x.mine)} onClick={() => void bulkDelete()} className="h-8 px-3 rounded-lg border border-danger/30 text-danger bg-surface inline-flex items-center gap-1.5 hover:bg-danger/5 disabled:opacity-40"><Trash2 size={13} />{L("ลบ (เฉพาะของฉัน)", "Delete (mine only)", "删除（仅我的）")}</button>
          <button onClick={() => setSel(new Set())} className="ml-auto h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2" aria-label={L("ล้างที่เลือก", "Clear selection", "清除选择")}><X size={14} /></button>
        </div>
      ) : null}

      <FilterChips filters={colFilters} label={(k) => COLS.find((c) => c.key === k)?.label ?? k} typeOf={(k) => COLS.find((c) => c.key === k)?.type ?? "text"} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={base.length} />

      {err ? <EmptyState icon={<CloudOff size={28} />} title={L("โหลดรายการไม่สำเร็จ", "Couldn't load files", "加载失败")} body={err} />
        : items != null && !items.length ? <EmptyState icon={<FileSpreadsheet size={28} />} title={L("ยังไม่มีชีตงาน", "No sheets yet", "暂无工作表")} body={L("นำเข้าไฟล์ Excel หรือกด “สร้างชีตใหม่” — หรือกด “เปิดใน Excel ของแอป” จากหน้ารายงานใดก็ได้", "Import an Excel file or create a new sheet — or use “Open in app Excel” on any report", "导入 Excel 文件或新建 — 也可在任意报表点击“在应用 Excel 中打开”")} />
          : (
            <div data-guide="sheet-list" className="overflow-auto rounded-xl border border-line bg-surface max-h-[72vh]">
              <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: totalW, minWidth: "100%" }}>
                <colgroup><col style={{ width: 36 }} /><col style={{ width: 34 }} /><col style={{ width: 40 }} />{shownCols.map((c) => <col key={c.key} style={{ width: W(c) }} />)}</colgroup>
                <thead className="sticky top-0 z-10"><tr style={{ height: 36 }}>
                  <th className="bg-brand border-b border-white/10 sticky left-0 z-20 text-white/70 text-[10.5px]">#</th>
                  <th className="bg-brand border-b border-white/10 sticky left-[36px] z-20"><input type="checkbox" aria-label={L("เลือกทั้งหมด", "Select all", "全选")} checked={allOn} onChange={toggleAll} /></th>
                  <th className="bg-brand border-b border-white/10" />
                  {shownCols.map((c) => <th key={c.key} data-guide={c.key === "viewers" ? "sheet-viewers" : undefined} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
                    className={`bg-brand text-white relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
                    {c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
                    <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                      onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-white/25" /></th>)}
                </tr></thead>
                <tbody>
                  {items == null ? Array.from({ length: 6 }).map((_, i) => <tr key={i} style={{ height: 38 }}><td colSpan={shownCols.length + 3} className="border-b border-line/40 px-3"><div className="h-3 rounded bg-surface2 animate-pulse" /></td></tr>) : null}
                  {rows.map((it, ri) => {
                    const v = viewers[it.id] ?? [];
                    return (
                      <tr key={it.id} role="link" tabIndex={0} onClick={() => open(it)} onKeyDown={(e) => { if (e.key === "Enter") open(it); }}
                        onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, it }); }}
                        className={`group cursor-pointer hover:bg-surface2/60 ${sel.has(it.id) ? "bg-brand/5" : ""}`} style={{ height: 38 }}>
                        <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{ri + 1}</td>
                        <td className="border-b border-r border-line/50 text-center sticky left-[36px] bg-surface group-hover:bg-surface2" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={it.title} checked={sel.has(it.id)} onChange={() => toggle(it.id)} /></td>
                        <td className="border-b border-r border-line/50 text-center" onClick={(e) => e.stopPropagation()}>
                          <button onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, it }); }} title={L("เมนู", "Actions", "操作")} aria-label={L("เมนู", "Actions", "操作")} className="h-7 w-7 grid place-items-center rounded-md text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={15} /></button></td>
                        {shownCols.map((c) => (
                          <td key={c.key} title={c.key === "viewers" ? undefined : text(it, c.key)} className={`border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""}`}>
                            {c.key === "title" ? <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                                <FileSpreadsheet size={14} className="text-emerald-600 shrink-0" />
                                <span className="font-semibold truncate">{it.title}</span>
                                {it.access === "view" ? <span className="shrink-0 inline-flex items-center gap-0.5 h-[18px] px-1.5 rounded-full bg-warn/10 text-warn text-[10.5px]"><Eye size={10} />{L("ดูอย่างเดียว", "View only", "仅查看")}</span> : null}
                              </span>
                              : c.key === "viewers" ? (v.length ? <span className="inline-flex items-center gap-1.5"><PeerStack peers={v} max={3} size={22} />{v.length > 1 ? <span className="text-[11px] text-muted tnum">{v.length}</span> : <span className="text-[11px] text-muted truncate max-w-[60px]" translate="no">{v[0].name.split(/\s+/)[0]}</span>}</span> : <span className="text-muted/50">—</span>)
                              : c.key === "template" ? (it.template ? <span data-guide="sheet-template-col" className={`inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[11px] max-w-full ${templateById(it.template.id)?.apply ? "bg-brand/10 text-brand" : "bg-warn/15 text-warn"}`} title={templateById(it.template.id)?.apply ? L("ผูกแม่แบบ — นำไปใช้กับระบบได้", "Template-bound — can apply", "已绑定模板 — 可应用") : L("ผูกแม่แบบ — ตรวจทานเท่านั้น", "Template-bound — review only", "已绑定模板 — 仅核对")}><Lock size={10} className="shrink-0" /><span className="truncate">{tplName(it)}</span></span> : <span className="text-muted/50">—</span>)
                              : c.key === "source" ? (it.source ? <span className="text-muted" translate="no">{it.source}</span> : <span className="text-muted/50">—</span>)
                              : c.key === "owner" ? <span translate="no" className={it.mine ? "font-medium" : ""}>{ownerLabel(it)}</span>
                              : c.key === "share" ? (it.visibility === "private" ? <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-surface2 text-muted text-[11px]"><Lock size={10} />{shareLabel(it)}</span>
                                : <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-brand/10 text-brand text-[11px]">{it.visibility === "team" ? <Users size={10} /> : <UserCheck size={10} />}{shareLabel(it)}{it.share_mode === "view" && it.mine ? ` · ${L("ดูอย่างเดียว", "view", "仅查看")}` : ""}</span>)
                              : c.key === "cells" ? it.cell_count.toLocaleString()
                              : c.key === "updated" ? <span className="text-[11.5px]"><span className="text-muted">{when(it.updated_at)}</span>{it.updated_by_name ? <span translate="no"> · {it.updated_by_name}</span> : null}</span>
                              : text(it, c.key)}
                          </td>))}
                      </tr>);
                  })}
                </tbody>
              </table>
              {items != null && !rows.length ? <p className="py-12 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่พบไฟล์ตามที่ค้นหา/กรอง", "No files match the search or filters", "没有符合搜索或筛选的文件")}</p> : null}
            </div>
          )}

      {menu ? (() => { const col = COLS.find((c) => c.key === menu.key)!; return (
        <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type} values={base.map((r) => text(r, col.key))} filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
          onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)} onHide={() => setHidden((h) => [...h, col.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.it)} onClose={() => setCtx(null)} /> : null}
      {tplOpen ? <TemplatePicker allowed={items == null ? null : tplAllowed} onClose={() => setTplOpen(false)} onCreated={(id) => { setTplOpen(false); router.push(`/admin/sheets/${id}`); }} /> : null}
      {share ? <ShareDialog sheetId={share.id} initial={share.initial} onClose={() => setShare(null)} onSaved={() => { toast.push({ tone: "ok", title: L("บันทึกการแชร์แล้ว", "Sharing saved", "共享已保存") }); void load(); }} /> : null}
    </div>
  );
}
