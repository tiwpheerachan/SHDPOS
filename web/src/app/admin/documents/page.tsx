"use client";
// =====================================================================
// ศูนย์เอกสาร /admin/documents — แหล่งรวมเอกสารทุกหมวดของระบบ (ดู · ดาวน์โหลด · พิมพ์ · แชร์ ได้ในที่เดียว)
//   ข้อมูล: GET /api/admin/documents (ตัวกรองฝั่งเซิร์ฟเวอร์ + แบ่งหน้า + จำนวนรายประเภท · สิทธิ์รายประเภท/แบรนด์/สาขา)
//   ซ้าย: หมวด (ชิปพร้อมจำนวน) · บน: ช่วงวันที่ + สาขา + สถานะ + ค้นหา (เลขเอกสาร/ลูกค้า/SKU) · KPI รายประเภท
//   ตาราง: เลขแถว · ติ๊กเลือก · เมนูหัวคอลัมน์ (เรียง/กรอง/ซ่อน/ปรับกว้าง) · คลิกขวา (เปิด/PDF/Excel/คัดลอก/แชร์/หน้าต้นทาง)
//   กดแถว → แผงรายละเอียดจริง (DocCenterDetail) · ติ๊กหลายแถว → Excel ดัชนี / พิมพ์ / เปิด PDF
//   หมวด "รายงานทั้งหมด" → การ์ดทุกรายงานที่ดาวน์โหลดได้ (DocCenterReports)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, Search, Download, RefreshCw, MoreHorizontal, ExternalLink, Copy, Link2, Printer, FileSpreadsheet, Eye, X, Loader2, FilterX, Columns3, CheckSquare, Sheet as SheetIcon, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { formatTHB, formatInt } from "@/lib/money";
import { downloadExcel, stampFilename, type ExcelCol } from "@/lib/export";
import { printReport } from "@/lib/pdf";
import { OpenInSheetButton, useOpenInSheet } from "@/components/admin/open-in-sheet-button";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, copyText, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { DocViewer } from "@/components/doc-viewer";
import { DocCenterDetail, detailLines, fetchDocDetail, rowDocItem } from "@/components/admin/doc-center-detail";
import { DocCenterReports } from "@/components/admin/doc-center-reports";
import { useToast } from "@/components/toast-host";
import { DC_GROUPS, DC_TINT, dcGroupLabel, dcStatusLabel, dcStatusTone, dcTypeLabel, type DcListResponse, type DcRow, type DcType } from "@/lib/doc-center";
import type { OrderDocItem } from "@/lib/doc-types";

type Col = { key: string; label: string; type: ColType; w: number; right?: boolean };
const PAGE_SIZE = 50;
const bkk = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
const daysAgo = (n: number) => bkk(new Date(Date.now() - n * 86400000));

export default function DocumentCenterPage() {
  const { L, locale } = useI18n();
  const { employee } = useSession();
  const sp = useSearchParams();
  const toast = useToast();
  const sheet = useOpenInSheet();

  const [group, setGroup] = useState<string>(() => (DC_GROUPS.some((g) => g.key === sp.get("group")) ? sp.get("group")! : "all"));
  const [preset, setPreset] = useState<string>("90");
  const [from, setFrom] = useState(daysAgo(89)), [to, setTo] = useState(daysAgo(0));
  const [branch, setBranch] = useState(""), [status, setStatus] = useState("");
  const [qInput, setQInput] = useState(sp.get("q") ?? ""), [q, setQ] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<DcListResponse | null>(null), [loading, setLoading] = useState(true), [err, setErr] = useState("");
  const [sel, setSel] = useState<Map<string, DcRow>>(new Map());
  const [detail, setDetail] = useState<DcRow | null>(null);
  const [viewer, setViewer] = useState<{ docs: OrderDocItem[]; key: string } | null>(null);
  const [hidden, setHidden] = useState<string[]>(["brand", "sub"]), [widths, setWidths] = useState<Record<string, number>>({});
  const [colFilters, setColFilters] = useState<ColFilters>({}), [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null), [ctx, setCtx] = useState<{ x: number; y: number; r: DcRow } | null>(null);
  const [colsOpen, setColsOpen] = useState(false), [busyAll, setBusyAll] = useState(false);

  useEffect(() => { const t = setTimeout(() => setQ(qInput.trim()), 350); return () => clearTimeout(t); }, [qInput]);
  useEffect(() => { setPage(0); }, [group, from, to, branch, status, q]);
  useEffect(() => { setStatus(""); }, [group]);
  const types = DC_GROUPS.find((g) => g.key === group)?.types ?? null;
  const params = useCallback((extra: Record<string, string> = {}) => {
    const p = new URLSearchParams({ from, to, page: String(page), size: String(PAGE_SIZE), ...extra });
    if (types?.length) p.set("types", types.join(","));
    if (branch) p.set("branch", branch); if (status) p.set("status", status); if (q) p.set("q", q);
    return p.toString();
  }, [from, to, page, types, branch, status, q]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (group === "reports") { setLoading(false); return; }
    let alive = true; setLoading(true); setErr("");
    fetch(`/api/admin/documents?${params()}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!alive) return; if (!r.ok) throw Error(j.error || r.statusText); setData(j); })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [params, group, tick]);

  const when = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  const COLS: Col[] = useMemo(() => [
    { key: "type", label: L("ประเภท", "Type", "类型"), type: "text", w: 130 },
    { key: "no", label: L("เลขเอกสาร", "Document no.", "单号"), type: "text", w: 190 },
    { key: "at", label: L("วันเวลา", "Date / time", "日期时间"), type: "date", w: 140 },
    { key: "branch", label: L("สาขา", "Branch", "门店"), type: "text", w: 190 },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), type: "text", w: 110 },
    { key: "party", label: L("ลูกค้า / คู่ค้า", "Customer / party", "客户 / 对方"), type: "text", w: 170 },
    { key: "ref", label: L("อ้างอิง", "Reference", "参考"), type: "text", w: 160 },
    { key: "amount", label: L("ยอดเงิน", "Amount", "金额"), type: "number", w: 110, right: true },
    { key: "status", label: L("สถานะ", "Status", "状态"), type: "text", w: 120 },
    { key: "by", label: L("ผู้ทำรายการ", "Created by", "经办人"), type: "text", w: 150 },
    { key: "sub", label: L("รายละเอียด", "Details", "详情"), type: "text", w: 220 },
  ], [L]);
  const text = (r: DcRow, k: string): string => k === "type" ? dcTypeLabel(r.type) : k === "at" ? r.at.slice(0, 10) : k === "status" ? dcStatusLabel(r.status) : k === "amount" ? (r.amount == null ? "" : String(r.amount)) : String((r as Record<string, unknown>)[k] ?? "");
  const shown = COLS.filter((c) => !hidden.includes(c.key));
  const W = (c: Col) => widths[c.key] ?? c.w;
  const base = data?.rows ?? [];
  const rows = useMemo(() => {
    const f = applyColFilters(base, colFilters, text, (k) => COLS.find((c) => c.key === k)?.type ?? "text");
    if (!colSort) return f;
    const col = COLS.find((c) => c.key === colSort.key);
    return [...f].sort((a, b) => { const x = text(a, colSort.key), y = text(b, colSort.key); return (col?.type === "number" ? Number(x || 0) - Number(y || 0) : x.localeCompare(y)) * colSort.dir; });
  }, [base, colFilters, colSort, COLS]); // eslint-disable-line react-hooks/exhaustive-deps
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((m) => { const n = { ...m }; if (f) n[k] = f; else delete n[k]; return n; });

  // ── Excel / พิมพ์ ──
  const xcols: ExcelCol<DcRow>[] = [
    { key: "type", label: L("ประเภท", "Type", "类型"), map: (r) => dcTypeLabel(r.type) }, { key: "no", label: L("เลขเอกสาร", "Document no.", "单号") },
    { key: "date", label: L("วันที่", "Date", "日期"), map: (r) => bkk(new Date(r.at)) }, { key: "time", label: L("เวลา", "Time", "时间"), map: (r) => new Date(r.at).toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r) => r.branch ?? "" }, { key: "brand", label: L("แบรนด์", "Brand", "品牌"), map: (r) => r.brand ?? "" },
    { key: "party", label: L("ลูกค้า / คู่ค้า", "Customer / party", "客户 / 对方"), map: (r) => r.party ?? "" }, { key: "ref", label: L("อ้างอิง", "Reference", "参考"), map: (r) => r.ref ?? "" },
    { key: "amount", label: L("ยอดเงิน", "Amount", "金额"), map: (r) => (r.amount == null ? "" : r.amount) }, { key: "status", label: L("สถานะ", "Status", "状态"), map: (r) => dcStatusLabel(r.status) },
    { key: "by", label: L("ผู้ทำรายการ", "Created by", "经办人"), map: (r) => r.by ?? "" }, { key: "sub", label: L("รายละเอียด", "Details", "详情"), map: (r) => r.sub ?? "" },
    { key: "link", label: L("ลิงก์", "Link", "链接"), map: (r) => (r.doc_url ? new URL(r.doc_url, window.location.origin).href : r.href ? new URL(r.href, window.location.origin).href : "") },
  ];
  const title = `${L("ศูนย์เอกสาร", "Document Center", "单据中心")} · ${dcGroupLabel(group)} · ${from} – ${to}`;
  const selRows = [...sel.values()];
  const exportSelected = () => downloadExcel(stampFilename("documents-selected"), xcols, selRows, title);
  const exportPage = () => downloadExcel(stampFilename("documents"), xcols, rows, title);
  async function fetchAll(): Promise<DcRow[]> {
    const r = await fetch(`/api/admin/documents?${params({ all: "1", page: "0" })}`, { cache: "no-store" }); const j = await r.json();
    if (!r.ok) throw Error(j.error || r.statusText); return j.rows as DcRow[];
  }
  async function exportAll(toSheet: boolean) {
    setBusyAll(true);
    try { const all = await fetchAll(); if (toSheet) await sheet.open(title, xcols, all, "/admin/documents"); else downloadExcel(stampFilename("documents-all"), xcols, all, title); }
    catch (e) { toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusyAll(false); }
  }
  const printRows = (list: DcRow[]) => printReport(title, xcols.slice(0, 12).map((c) => c.label), list.map((r) => xcols.slice(0, 12).map((c) => (c.map ? c.map(r) : "") as string | number)), `${formatInt(list.length)} ${L("รายการ", "items", "条")}`);
  const openPdfs = (list: DcRow[]) => { const withDoc = list.filter((r) => r.doc_url).slice(0, 10); for (const r of withDoc) window.open(r.doc_url!, "_blank", "noopener"); if (!withDoc.length) toast.push({ tone: "warn", title: L("รายการที่เลือกไม่มีแบบฟอร์มเอกสาร (PDF)", "Selected items have no printable form (PDF)", "所选项目没有可打印单据（PDF）") }); };
  async function exportLines(r: DcRow) {
    try {
      const d = await fetchDocDetail(r); const ls = detailLines(d);
      if (!ls.length) { downloadExcel(stampFilename(r.no), xcols, [r], `${dcTypeLabel(r.type)} ${r.no}`); return; }
      downloadExcel(stampFilename(r.no), [{ key: "sku", label: "SKU" }, { key: "name", label: L("รายการ", "Item", "项目") }, { key: "qty", label: L("จำนวน", "Qty", "数量") }, { key: "amount", label: L("ยอด / ผลต่าง", "Amount / variance", "金额/差异") }, { key: "note", label: L("หมายเหตุ / SN", "Note / SN", "备注/SN") }], ls, `${dcTypeLabel(r.type)} ${r.no}`);
    } catch (e) { toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: e instanceof Error ? e.message : String(e) }); }
  }
  const viewDoc = (r: DcRow) => { const it = rowDocItem(r); if (it) setViewer({ docs: [it], key: it.key }); };
  const copy = async (s: string, msg: string) => { if (await copyText(s)) toast.push({ tone: "ok", title: msg }); };
  const actions = (r: DcRow): CtxItem[] => [
    { header: `${dcTypeLabel(r.type)} · ${r.no}` },
    { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <Eye size={13} />, onClick: () => setDetail(r) },
    { label: L("ดูเอกสาร / ดาวน์โหลด PDF / พิมพ์", "View / download PDF / print", "查看 / 下载 PDF / 打印"), icon: <Printer size={13} />, onClick: () => viewDoc(r), disabled: !r.doc_url },
    { label: L("ดาวน์โหลด Excel (รายการในเอกสาร)", "Download Excel (document lines)", "下载 Excel（单据明细）"), icon: <FileSpreadsheet size={13} />, onClick: () => void exportLines(r) },
    "sep",
    { label: L("คัดลอกเลขเอกสาร", "Copy document number", "复制单号"), icon: <Copy size={13} />, onClick: () => void copy(r.no, L("คัดลอกแล้ว", "Copied", "已复制")) },
    { label: L("คัดลอกลิงก์แชร์เอกสาร", "Copy document share link", "复制单据分享链接"), icon: <Link2 size={13} />, disabled: !r.doc_url, onClick: () => void copy(new URL(r.doc_url!, window.location.origin).href, L("คัดลอกลิงก์แล้ว", "Link copied", "已复制链接")) },
    { label: L("เปิดในหน้าต้นทาง", "Open source page", "打开来源页面"), icon: <ExternalLink size={13} />, disabled: !r.href, onClick: () => { if (r.href) window.location.href = r.href; } },
  ];
  const toggle = (r: DcRow) => setSel((m) => { const n = new Map(m); if (n.has(r.key)) n.delete(r.key); else n.set(r.key, r); return n; });
  const allOnPage = rows.length > 0 && rows.every((r) => sel.has(r.key));
  const togglePage = () => setSel((m) => { const n = new Map(m); if (allOnPage) rows.forEach((r) => n.delete(r.key)); else rows.forEach((r) => n.set(r.key, r)); return n; });

  const allowed = new Set(data?.allowed ?? []);
  const groupCount = (g: (typeof DC_GROUPS)[number]) => g.types === null ? Object.values(data?.counts ?? {}).reduce((s, n) => s + (n ?? 0), 0) : g.types.reduce((s, t) => s + (data?.counts?.[t] ?? 0), 0);
  const visibleGroups = DC_GROUPS.filter((g) => g.key === "all" || g.key === "reports" || !data || (g.types ?? []).some((t) => allowed.has(t)));
  const kpiTypes = (types ?? (data?.allowed ?? [])).filter((t) => allowed.has(t) && (types !== null || (data?.counts?.[t] ?? 0) > 0));
  const setRange = (p: string) => { setPreset(p); if (p === "all") { setFrom("2020-01-01"); setTo(daysAgo(0)); } else if (p !== "custom") { setFrom(daysAgo(Number(p) - 1)); setTo(daysAgo(0)); } };
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 36 + 34 + 38;

  if (!employee) return null;
  return (
    <div className="p-4 sm:p-6 space-y-4 w-full">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-lg font-semibold flex items-center gap-2"><FileText size={18} className="text-muted" /> {L("ศูนย์เอกสาร", "Document Center", "单据中心")}</h1>
          <p className="text-[12px] text-muted">{L("เอกสารทุกหมวดของระบบในที่เดียว — กดแถวเพื่อดูรายละเอียดจริง ดาวน์โหลด PDF/Excel พิมพ์ หรือแชร์", "Every document in the system in one place — click a row for full details, PDF/Excel, print or share", "系统全部单据集中一处 — 点击行查看详情、下载 PDF/Excel、打印或分享")}</p>
        </div>
        <button onClick={() => setTick((x) => x + 1)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><RefreshCw size={13} className={loading ? "animate-spin" : ""} />{L("รีเฟรช", "Refresh", "刷新")}</button>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* หมวด */}
        <nav data-guide="ops-doc-types" className="w-full lg:w-60 shrink-0 lg:sticky lg:top-2">
          <div data-guide="docs-center-types" className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 rounded-2xl lg:border lg:border-line lg:bg-surface lg:p-1.5">
            {visibleGroups.map((g) => {
              const on = group === g.key; const n = g.key === "reports" ? null : groupCount(g);
              return (
                <button key={g.key} onClick={() => setGroup(g.key)}
                  className={`shrink-0 h-9 px-3 rounded-xl text-[12.5px] inline-flex items-center gap-2 whitespace-nowrap transition ${on ? "bg-brand text-white font-semibold" : "border border-line lg:border-0 bg-surface lg:bg-transparent hover:bg-surface2"}`}>
                  <span className="lg:flex-1 text-left">{dcGroupLabel(g.key)}</span>
                  {n !== null && data ? <span className={`text-[11px] tnum ${on ? "text-white/85" : "text-muted"}`}>{formatInt(n)}</span> : null}
                </button>);
            })}
          </div>
        </nav>

        <div className="flex-1 min-w-0 w-full space-y-3">
          {group === "reports" ? <DocCenterReports /> : <>
            {/* ตัวกรอง */}
            <div className="flex flex-wrap items-center gap-2">
              <select value={preset} onChange={(e) => setRange(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]" aria-label={L("ช่วงวันที่", "Date range", "日期范围")}>
                <option value="1">{L("วันนี้", "Today", "今天")}</option><option value="7">{L("7 วัน", "7 days", "7 天")}</option><option value="30">{L("30 วัน", "30 days", "30 天")}</option>
                <option value="90">{L("90 วัน", "90 days", "90 天")}</option><option value="365">{L("1 ปี", "1 year", "1 年")}</option><option value="all">{L("ทั้งหมด", "All time", "全部")}</option><option value="custom">{L("กำหนดเอง", "Custom", "自定义")}</option>
              </select>
              <span className="inline-flex items-center gap-1"><input type="date" value={from} max={to} onChange={(e) => { setPreset("custom"); setFrom(e.target.value); }} className="h-9 w-[132px] rounded-xl border border-line bg-surface px-2 text-[12px]" /><span className="text-muted">–</span><input type="date" value={to} min={from} onChange={(e) => { setPreset("custom"); setTo(e.target.value); }} className="h-9 w-[132px] rounded-xl border border-line bg-surface px-2 text-[12px]" /></span>
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="h-9 max-w-[220px] rounded-xl border border-line bg-surface px-2 text-[12.5px]" aria-label={L("สาขา", "Branch", "门店")}>
                <option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>
                {(data?.branches ?? []).map((b) => <option key={b.id} value={b.id}>{b.code ? `${b.code} · ` : ""}{b.name}</option>)}
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]" aria-label={L("สถานะ", "Status", "状态")}>
                <option value="">{L("ทุกสถานะ", "Any status", "全部状态")}</option>
                {(data?.statuses ?? []).map((s) => <option key={s.status} value={s.status}>{dcStatusLabel(s.status)} ({s.n})</option>)}
                {status && !(data?.statuses ?? []).some((s) => s.status === status) ? <option value={status}>{dcStatusLabel(status)}</option> : null}
              </select>
              <div data-guide="ops-doc-search" className="relative flex-1 min-w-[200px] max-w-sm">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder={L("ค้นเลขเอกสาร / ลูกค้า / SKU", "Search number / customer / SKU", "搜索单号 / 客户 / SKU")} className="w-full h-9 pl-8 pr-7 rounded-xl border border-line bg-surface text-[12.5px]" />
                {qInput ? <button onClick={() => setQInput("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 grid place-items-center text-muted"><X size={12} /></button> : null}
              </div>
            </div>

            {/* KPI รายประเภท */}
            {kpiTypes.length ? (
              <div className="flex sm:grid overflow-x-auto sm:overflow-visible sm:grid-cols-4 xl:grid-cols-7 gap-2 pb-1 sm:pb-0">
                {kpiTypes.map((t) => {
                  const n = data?.counts?.[t] ?? 0, amt = data?.amounts?.[t];
                  const g = DC_GROUPS.find((x) => x.types?.length === 1 && x.types[0] === t);
                  return (
                    <button key={t} onClick={() => g && setGroup(group === g.key ? "all" : g.key)} className={`shrink-0 min-w-[118px] sm:min-w-0 rounded-2xl border bg-surface px-3 py-2 text-left hover:border-brand/50 ${group !== "all" && types?.length === 1 && types[0] === t ? "border-brand ring-2 ring-brand/20" : "border-line"}`}>
                      <span className={`inline-block px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold ${DC_TINT[t]}`}>{dcTypeLabel(t)}</span>
                      <span className="block text-[18px] font-bold tnum leading-tight mt-0.5">{loading && !data ? "…" : formatInt(n)}</span>
                      <span className="block text-[11px] text-muted tnum truncate">{amt != null ? formatTHB(amt, false) : L("ใบ", "documents", "份")}</span>
                    </button>);
                })}
              </div>) : null}

            {/* แถบเครื่องมือ */}
            <div data-guide="ops-doc-export" className="flex flex-wrap items-center gap-1.5">
              {sel.size ? <>
                <span className="h-9 px-3 rounded-xl bg-brand/10 text-brand text-[12.5px] font-semibold inline-flex items-center gap-1.5"><CheckSquare size={13} />{L(`เลือก ${sel.size} รายการ`, `${sel.size} selected`, `已选 ${sel.size} 项`)}</span>
                <button onClick={exportSelected} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Download size={13} />{L("Excel ดัชนีที่เลือก", "Excel index of selected", "所选索引 Excel")}</button>
                <OpenInSheetButton size="sm" from={exportSelected} title={L("เอกสารที่เลือก", "Selected documents", "所选单据")} source="/admin/documents" />
                <button onClick={() => printRows(selRows)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Printer size={13} />{L("พิมพ์รายการที่เลือก", "Print selected", "打印所选")}</button>
                <button onClick={() => openPdfs(selRows)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><FileText size={13} />{L("เปิด PDF ที่เลือก (สูงสุด 10)", "Open selected PDFs (max 10)", "打开所选 PDF（最多 10）")}</button>
                <button onClick={() => setSel(new Map())} className="h-9 px-2.5 rounded-xl text-[12.5px] text-muted inline-flex items-center gap-1"><X size={13} />{L("ล้าง", "Clear", "清除")}</button>
              </> : <span className="text-[12px] text-muted">{data ? L(`${formatInt(data.total)} เอกสาร · ${data.range.from} – ${data.range.to}`, `${formatInt(data.total)} documents · ${data.range.from} – ${data.range.to}`, `${formatInt(data.total)} 份单据 · ${data.range.from} – ${data.range.to}`) : ""}</span>}
              <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
                <span className="relative"><button onClick={() => setColsOpen((x) => !x)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Columns3 size={13} />{L("คอลัมน์", "Columns", "列")}</button>
                  {colsOpen ? <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-line bg-surface shadow-xl p-1.5" onMouseLeave={() => setColsOpen(false)}>
                    {COLS.map((c) => <label key={c.key} className="flex items-center gap-2 px-2 py-1 text-[12px] rounded-md hover:bg-surface2"><input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => setHidden((h) => (h.includes(c.key) ? h.filter((x) => x !== c.key) : [...h, c.key]))} />{c.label}</label>)}
                  </div> : null}</span>
                <button onClick={exportPage} disabled={!rows.length} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />{L("Excel หน้านี้", "Excel (this page)", "Excel（本页）")}</button>
                <OpenInSheetButton size="sm" from={exportPage} disabled={!rows.length} title={L("เอกสาร", "Documents", "单据")} source="/admin/documents" />
                <button onClick={() => void exportAll(false)} disabled={!data?.total || busyAll} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40">{busyAll ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}{L("Excel ทั้งหมดตามตัวกรอง", "Excel (all filtered)", "Excel（全部筛选结果）")}</button>
                {sheet.can ? <button onClick={() => void exportAll(true)} disabled={!data?.total || busyAll || sheet.opening} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><SheetIcon size={13} />{L("ทั้งหมดใน Excel ของแอป", "All in app Excel", "全部在应用 Excel 中")}</button> : null}
                <button onClick={() => printRows(rows)} disabled={!rows.length} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><Printer size={13} />PDF</button>
              </span>
            </div>

            {data?.truncated?.length ? <p className="rounded-xl bg-warn/10 text-warn text-[12px] px-3 py-2 inline-flex items-center gap-1.5"><AlertTriangle size={13} />{L("บางประเภทมีเอกสารมากเกิน 3,000 ใบในช่วงนี้ — ย่อช่วงวันที่หรือเลือกสาขาเพื่อให้ครบ", "Some types exceed 3,000 documents in this range — narrow the dates or pick a branch", "部分类型在此范围超过 3,000 份 — 请缩小日期或选择门店")}: {data.truncated.map(dcTypeLabel).join(", ")}</p> : null}
            <FilterChips filters={colFilters} label={(k) => COLS.find((c) => c.key === k)?.label ?? k} typeOf={(k) => COLS.find((c) => c.key === k)?.type ?? "text"} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={base.length} />

            {/* ตาราง */}
            <div data-guide="ops-doc-table">
              <div data-guide="docs-center-grid" className="overflow-auto rounded-xl border border-line bg-surface max-h-[68vh]">
                {err ? <p className="m-3 rounded-xl bg-danger/8 text-danger text-sm px-4 py-3">{err}</p> : null}
                <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: totalW, minWidth: "100%" }}>
                  <colgroup><col style={{ width: 36 }} /><col style={{ width: 34 }} /><col style={{ width: 38 }} />{shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}</colgroup>
                  <thead className="sticky top-0 z-10"><tr style={{ height: 36 }}>
                    <th className="bg-brand border-b border-white/10 sticky left-0 z-20 text-white/70 text-[10.5px]">#</th>
                    <th className="bg-brand border-b border-white/10 sticky left-[36px] z-20"><input type="checkbox" aria-label={L("เลือกทั้งหน้า", "Select page", "全选本页")} checked={allOnPage} onChange={togglePage} /></th>
                    <th className="bg-brand border-b border-white/10" />
                    {shown.map((c) => <th key={c.key} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
                      className={`bg-brand text-white relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
                      {c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
                      <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                        onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-white/25" /></th>)}
                  </tr></thead>
                  <tbody>
                    {loading && !data ? Array.from({ length: 8 }).map((_, i) => <tr key={i} style={{ height: 36 }}><td colSpan={shown.length + 3} className="border-b border-line/40 px-3"><div className="h-3 rounded bg-surface2 animate-pulse" /></td></tr>) : null}
                    {rows.map((r, ri) => (
                      <tr key={r.key} onClick={() => setDetail(r)} onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, r }); }} className={`group cursor-pointer hover:bg-surface2/60 ${sel.has(r.key) ? "bg-brand/5" : ""} ${loading ? "opacity-60" : ""}`} style={{ height: 36 }}>
                        <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{page * PAGE_SIZE + ri + 1}</td>
                        <td className="border-b border-r border-line/50 text-center sticky left-[36px] bg-surface group-hover:bg-surface2" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={r.no} checked={sel.has(r.key)} onChange={() => toggle(r)} /></td>
                        <td className="border-b border-r border-line/50 text-center" onClick={(e) => e.stopPropagation()}>
                          <button onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, r }); }} title={L("เมนู", "Actions", "操作")} className="h-7 w-7 grid place-items-center rounded-md text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={15} /></button></td>
                        {shown.map((c) => (
                          <td key={c.key} title={text(r, c.key)} className={`border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""}`}>
                            {c.key === "type" ? <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${DC_TINT[r.type]}`}>{dcTypeLabel(r.type)}</span>
                              : c.key === "no" ? <span className="font-mono text-[11.5px] font-medium inline-flex items-center gap-1" translate="no">{r.doc_url ? <FileText size={11} className="text-brand shrink-0" /> : null}{r.no}</span>
                              : c.key === "at" ? <span className="text-muted text-[11.5px]">{when(r.at)}</span>
                              : c.key === "amount" ? (r.amount == null ? <span className="text-muted">—</span> : formatTHB(r.amount, false))
                              : c.key === "status" ? <span className={`px-2 py-0.5 rounded-full text-[11px] ${dcStatusTone(r.status)}`}>{dcStatusLabel(r.status)}</span>
                              : c.key === "ref" ? <span className="font-mono text-[11px]" translate="no">{r.ref ?? ""}</span>
                              : text(r, c.key) || <span className="text-muted/60">—</span>}
                          </td>))}
                      </tr>))}
                  </tbody>
                </table>
                {!loading && !err && !rows.length ? <p className="py-12 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่มีเอกสารตามตัวกรอง — ลองขยายช่วงวันที่ หรือเลือกหมวด “ทั้งหมด”", "No documents match — widen the dates or pick “All”", "没有匹配的单据 — 请扩大日期或选择“全部”")}</p> : null}
              </div>
            </div>
            {data && data.total > PAGE_SIZE ? (
              <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
                <span>{L(`แสดง ${page * PAGE_SIZE + 1}–${Math.min(data.total, (page + 1) * PAGE_SIZE)} จาก ${formatInt(data.total)}`, `Showing ${page * PAGE_SIZE + 1}–${Math.min(data.total, (page + 1) * PAGE_SIZE)} of ${formatInt(data.total)}`, `显示 ${page * PAGE_SIZE + 1}–${Math.min(data.total, (page + 1) * PAGE_SIZE)} / ${formatInt(data.total)}`)}</span>
                <span className="inline-flex gap-1.5">
                  <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="h-8 px-3 rounded-lg border border-line disabled:opacity-40">{L("ก่อนหน้า", "Prev", "上一页")}</button>
                  <button disabled={(page + 1) * PAGE_SIZE >= data.total} onClick={() => setPage((p) => p + 1)} className="h-8 px-3 rounded-lg border border-line disabled:opacity-40">{L("ถัดไป", "Next", "下一页")}</button>
                </span>
              </div>) : null}
          </>}
        </div>
      </div>

      {menu ? (() => { const col = COLS.find((c) => c.key === menu.key)!; return (
        <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type} values={base.map((r) => text(r, col.key))} filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
          onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)} onHide={() => setHidden((h) => [...h, col.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.r)} onClose={() => setCtx(null)} /> : null}
      {detail ? <DocCenterDetail row={detail} onClose={() => setDetail(null)} /> : null}
      {viewer ? <DocViewer docs={viewer.docs} startKey={viewer.key} onClose={() => setViewer(null)} /> : null}
    </div>
  );
}
