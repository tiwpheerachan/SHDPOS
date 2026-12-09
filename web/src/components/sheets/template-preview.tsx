"use client";
// =====================================================================
// พรีวิวชีตแม่แบบ "ปัจจุบัน vs หลังแก้" — ใช้ทั้งในหน้าต่างของตัวแก้ชีต และหน้าเต็ม /admin/sheets/<id>/preview (เปิดแท็บที่สองวางเทียบได้)
//   แท็บ: ปัจจุบัน · หลังแก้ · เฉพาะที่เปลี่ยน  · ไอคอนตา: สลับทั้งคอลัมน์ (หัวคอลัมน์) / รายช่อง (กดช่องที่เปลี่ยน) ระหว่าง ปัจจุบัน ↔ หลังแก้
//   ช่องที่เปลี่ยนไฮไลต์ + ลูกศร + % · ผิด/เตือน/ข้อมูลรายแถว · ข้อสังเกตทั้งชีต · AI ตรวจ (เสนอคำแก้ → รับแบบเดียวกับ AI ช่วยทำ)
//   "นำไปใช้" เปิดได้เมื่อพรีวิวสด (ข้อมูลชีตไม่เปลี่ยนหลังพรีวิว) + ไม่มีข้อผิด + ยืนยันว่าดูเตือนแล้ว → เส้นทางนำเข้าเดิมของระบบ
//   หลังนำไปใช้: อ่านระบบอีกครั้ง "ตรงตามพรีวิว n/n"
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Check, CheckCircle2, ExternalLink, Eye, EyeOff, Info, Loader2, RefreshCw, ShieldCheck, Sparkles, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Segmented } from "@/components/ui";
import { formatInt, formatTHB } from "@/lib/money";
import type { Op } from "@/lib/sheets/collab-ops";
import type { Preview, PvCell, PvCol, PvRow } from "@/lib/server/sheet-preview";
import type { AiReview } from "@/lib/server/sheet-preview-ai";

export type PreviewTab = "current" | "after" | "diff";
type Props = {
  sheetId: string; templateName: string; mode: "dialog" | "page";
  /** ลายนิ้วมือข้อมูลแม่แบบตอนนี้ (ในเครื่อง) — ใช้ตัดสินว่าพรีวิว "สด" */
  fp: string | null; pending?: number; initialTab?: PreviewTab;
  canApply?: boolean; canAi?: boolean; canEdit?: boolean;
  onApply?: (pv: Preview) => void; onAcceptOps?: (ops: Op[], title: string) => void; onGoto?: (cell: string) => void;
  /** แสดงผลเทียบหลังนำไปใช้ (ส่งพรีวิวที่ใช้ตอนนำไปใช้) */
  reconcileOf?: Preview | null;
};

const fmtVal = (v: unknown, col: PvCol, L: (a: string, b: string, c: string) => string): string => {
  if (v == null || v === "") return "—";
  if (col.fmt === "money") return formatTHB(Number(v), false);
  if (col.fmt === "int" || col.fmt === "num") return Number(v).toLocaleString();
  if (col.fmt === "pct") return `${Number(v).toFixed(1)}%`;
  if (col.fmt === "bool") return v === true ? L("ใช่", "Yes", "是") : v === false ? L("ไม่", "No", "否") : String(v);
  return String(v);
};
const STATUS_CLS: Record<PvRow["status"], string> = { ok: "text-ok", warn: "text-warn", error: "text-danger", skip: "text-muted", remove: "text-danger" };

export function TemplatePreview(p: Props) {
  const { L, locale } = useI18n();
  const [pv, setPv] = useState<Preview | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [tab, setTab] = useState<PreviewTab>(p.initialTab ?? "diff");
  const [flipCols, setFlipCols] = useState<Set<string>>(new Set()), [flipCells, setFlipCells] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "error" | "warn">("all"), [q, setQ] = useState(""), [limit, setLimit] = useState(300);
  const [ack, setAck] = useState(false);
  const [ai, setAi] = useState<(AiReview & { state: "done" }) | { state: "idle" | "loading" } | { state: "error"; msg: string }>({ state: "idle" });
  const [pickFix, setPickFix] = useState<Set<string>>(new Set());
  const [rec, setRec] = useState<{ total: number; matched: number; mismatches: { sku: string; field: string; expected: unknown; actual: unknown }[] } | null>(null);

  const run = useCallback(async () => {
    setBusy(true); setErr(""); setAi({ state: "idle" }); setAck(false);
    try {
      const r = await fetch("/api/admin/sheets/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", id: p.sheetId, lang: locale, fp: p.fp ?? undefined }) });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
      setPv(j as Preview);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }, [p.sheetId, p.fp, locale]);
  // พรีวิวครั้งแรก (รอให้การแก้ในเครื่องส่งขึ้นเซิร์ฟเวอร์ก่อน)
  useEffect(() => { if (!pv && !busy && !err && !(p.pending ?? 0) && !p.reconcileOf) void run(); }, [p.pending, pv, busy, err, run, p.reconcileOf]);
  // หลังนำไปใช้ → อ่านระบบอีกครั้ง
  useEffect(() => {
    if (!p.reconcileOf) return;
    setPv(p.reconcileOf);
    void fetch("/api/admin/sheets/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reconcile", id: p.sheetId, expect: p.reconcileOf.expect ?? [] }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setRec(j); }).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [p.reconcileOf, p.sheetId]);

  const fresh = !!pv && (p.fp == null || pv.fp === p.fp) && !(p.pending ?? 0);
  // ซ่อนคอลัมน์ที่ไม่มีข้อมูลเลย (เช่น "ราคาขายตอนนี้" เมื่อทุกแถวมีผลทันทีทุกสาขา) — ตารางแคบลง เห็นผลตรวจได้ทันที
  const cols = useMemo(() => (pv?.columns ?? []).filter((c) => pv!.rows.some((r) => { const x = r.cells[c.key]; return !!x && (x.cur != null || x.next != null) && (c.key !== "when" || x.cur !== x.next || String(x.cur) !== L("ตอนนี้", "now", "现在")); })), [pv, L]);
  const rows = useMemo(() => {
    if (!pv) return [];
    const t = q.trim().toLowerCase();
    return pv.rows.filter((r) => (tab !== "diff" || r.status === "remove" || r.status === "error" || Object.values(r.cells).some((c) => c.changed))
      && (filter === "all" || r.status === filter || (filter === "warn" && r.msgs.some((m) => m.level === "warn")))
      && (!t || `${r.sku} ${r.name ?? ""}`.toLowerCase().includes(t)));
  }, [pv, tab, filter, q]);
  const warnCount = pv?.rows.filter((r) => r.status === "warn").length ?? 0;
  const lintErrors = pv?.lint?.counts.error ?? 0;
  const needAck = warnCount > 0 || (pv?.lint?.counts.warn ?? 0) > 0 || (pv?.findings.some((f) => f.severity !== "info") ?? false) || (ai.state === "done" && ai.verdict !== "ok");
  const canApplyNow = !!p.canApply && !!pv && pv.applyable && lintErrors === 0 && fresh && (!needAck || ack) && !p.reconcileOf;

  const side = (r: PvRow, col: PvCol): "cur" | "next" => {
    const base = tab === "current" ? "cur" : "next";
    const flip = flipCols.has(col.key) !== flipCells.has(`${r.sku}|${r.r}|${col.key}`);
    return flip ? (base === "cur" ? "next" : "cur") : base;
  };
  const cellView = (r: PvRow, col: PvCol) => {
    const c: PvCell | undefined = r.cells[col.key];
    if (!c) return <span className="text-muted">—</span>;
    const s = side(r, col);
    if (tab === "diff" && c.changed) return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <span className="text-muted line-through decoration-muted/50">{fmtVal(c.cur, col, L)}</span><ArrowRight size={11} className="text-muted shrink-0" />
        <b className="text-ink">{fmtVal(c.next, col, L)}</b>{pctBadge(c)}
      </span>);
    return (
      <span className={`inline-flex items-center gap-1 whitespace-nowrap ${c.changed && s === "next" ? "font-semibold text-ink" : ""} ${c.changed && s === "cur" ? "text-muted" : ""}`}>
        {fmtVal(s === "cur" ? c.cur : c.next, col, L)}{c.changed && s === "next" ? pctBadge(c) : null}
      </span>);
  };
  const pctBadge = (c: PvCell) => c.pct == null || !Number.isFinite(c.pct) ? null : (
    <span className={`inline-flex items-center text-[10.5px] font-semibold ${c.pct < 0 ? "text-danger" : "text-ok"}`}>{c.pct < 0 ? <ArrowDownRight size={11} /> : <ArrowUpRight size={11} />}{c.pct > 0 ? "+" : ""}{c.pct}%</span>);

  async function runAi() {
    setAi({ state: "loading" }); setPickFix(new Set());
    try {
      const r = await fetch("/api/admin/sheets/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "ai_review", id: p.sheetId, lang: locale }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setAi({ ...(j as AiReview), state: "done" }); setPickFix(new Set((j as AiReview).fixes.map((f) => f.cell)));
    } catch (e) { setAi({ state: "error", msg: e instanceof Error ? e.message : String(e) }); }
  }
  const openTab = (t: PreviewTab) => window.open(`/admin/sheets/${p.sheetId}/preview?tab=${t}`, `_blank`, "noopener");

  const stats = pv?.stats;
  return (
    <div className="space-y-3 text-sm" data-guide="sheet-preview">
      {/* ── หัว: สรุป + ปุ่ม ── */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented size="sm" value={tab} onChange={(v) => { setTab(v); setFlipCells(new Set()); }} options={[
          { value: "current", label: <span data-guide="sheet-preview-tab-current">{L("ปัจจุบัน", "Current", "当前")}</span> },
          { value: "after", label: <span data-guide="sheet-preview-tab-after">{L("หลังแก้", "After", "修改后")}</span> },
          { value: "diff", label: <span data-guide="sheet-preview-tab-diff">{L("เฉพาะที่เปลี่ยน", "Changes only", "仅变更")}</span> },
        ]} />
        {stats ? <div className="flex flex-wrap gap-1.5 text-[11.5px]">
          <span className="h-6 px-2 rounded-full bg-brand/10 text-brand inline-flex items-center">{L(`เปลี่ยน ${formatInt(stats.changed)}`, `${formatInt(stats.changed)} changing`, `变更 ${formatInt(stats.changed)}`)}</span>
          <button type="button" onClick={() => setFilter(filter === "error" ? "all" : "error")} className={`h-6 px-2 rounded-full inline-flex items-center ${filter === "error" ? "ring-2 ring-danger/40" : ""} ${stats.error ? "bg-danger/10 text-danger" : "bg-surface2 text-muted"}`}>{L(`ผิด ${stats.error}`, `${stats.error} errors`, `错误 ${stats.error}`)}</button>
          <button type="button" onClick={() => setFilter(filter === "warn" ? "all" : "warn")} className={`h-6 px-2 rounded-full inline-flex items-center ${filter === "warn" ? "ring-2 ring-warn/40" : ""} ${stats.warn ? "bg-warn/15 text-warn" : "bg-surface2 text-muted"}`}>{L(`เตือน ${stats.warn}`, `${stats.warn} warnings`, `警告 ${stats.warn}`)}</button>
          <span className="h-6 px-2 rounded-full bg-surface2 text-muted inline-flex items-center">{L(`ไม่เปลี่ยน ${formatInt(stats.skip)}`, `${formatInt(stats.skip)} unchanged`, `不变 ${formatInt(stats.skip)}`)}</span>
          {stats.remove ? <span className="h-6 px-2 rounded-full bg-danger/10 text-danger inline-flex items-center">{L(`จะเอาออก ${stats.remove}`, `${stats.remove} removed`, `移除 ${stats.remove}`)}</span> : null}
        </div> : null}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ", "Search SKU / name", "搜索 SKU / 名称")} className="input !h-8 w-40 text-[12px]" />
          <Button size="sm" variant="ghost" onClick={() => void run()} disabled={busy || !!p.reconcileOf} title={L("พรีวิวใหม่", "Re-run preview", "重新预览")}><RefreshCw size={13} className={busy ? "animate-spin" : ""} />{L("พรีวิวใหม่", "Refresh", "刷新")}</Button>
          {p.mode === "dialog" ? <Button size="sm" variant="soft" data-guide="sheet-preview-newtab" onClick={() => { openTab("current"); openTab("after"); }} title={L("เปิด 2 แท็บ (ปัจจุบัน / หลังแก้) วางเทียบกัน", "Open two tabs (current / after) side by side", "打开两个标签页对比")}><ExternalLink size={13} />{L("เปิด 2 แท็บเทียบ", "Open 2 tabs", "打开两个标签页")}</Button> : null}
          {p.canAi && pv && !p.reconcileOf ? <Button size="sm" variant="soft" data-guide="sheet-preview-ai" loading={ai.state === "loading"} onClick={() => void runAi()}><Sparkles size={13} />{L("AI ตรวจ", "AI check", "AI 检查")}</Button> : null}
        </div>
      </div>

      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      {(p.pending ?? 0) > 0 ? <p className="text-[12px] text-muted inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{L("กำลังบันทึกการแก้ล่าสุด… พรีวิวจะใช้ข้อมูลหลังบันทึก", "Saving your latest edits… the preview uses saved data", "正在保存最新修改…")}</p> : null}
      {pv && !fresh && !p.reconcileOf ? <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-[12.5px] inline-flex items-center gap-2 w-full"><AlertTriangle size={14} className="text-warn shrink-0" />{L("ข้อมูลในชีตเปลี่ยนหลังพรีวิว — กด “พรีวิวใหม่” ก่อนนำไปใช้", "The sheet changed after this preview — refresh before applying", "预览后表格已更改 — 请刷新")}<Button size="sm" variant="primary" className="ml-auto" onClick={() => void run()}><RefreshCw size={12} />{L("พรีวิวใหม่", "Refresh", "刷新")}</Button></p> : null}

      {rec ? (
        <div data-guide="sheet-preview-reconcile" className={`rounded-xl border px-3 py-2 text-[13px] ${rec.matched === rec.total ? "border-ok/40 bg-ok/10" : "border-danger/40 bg-danger/5"}`}>
          <p className="font-semibold inline-flex items-center gap-1.5">{rec.matched === rec.total ? <ShieldCheck size={15} className="text-ok" /> : <AlertTriangle size={15} className="text-danger" />}{L(`ตรงตามพรีวิว ${rec.matched}/${rec.total}`, `Matches the preview ${rec.matched}/${rec.total}`, `与预览一致 ${rec.matched}/${rec.total}`)}</p>
          <p className="text-[11.5px] text-muted">{L("อ่านข้อมูลจากระบบจริงอีกครั้งหลังนำไปใช้ (ราคา/ต้นทุน/ผลนับ/รายการแคมเปญ/ข้อมูลสินค้า) แล้วเทียบกับค่าที่พรีวิวคาดไว้", "Re-read the live system after applying (prices/costs/counts/campaign items/product fields) and compared with the preview", "应用后重新读取系统并与预览对比")}</p>
          {rec.mismatches.slice(0, 20).map((m, i) => <p key={i} className="text-[12px]"><span className="font-mono" translate="no">{m.sku}</span> · {m.field}: {L("คาด", "expected", "预期")} {m.expected == null ? "—" : String(m.expected)} · {L("ระบบ", "system", "系统")} {m.actual == null ? "—" : String(m.actual)}</p>)}
        </div>) : p.reconcileOf ? <p className="text-[12px] text-muted inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{L("กำลังตรวจระบบหลังนำไปใช้…", "Checking the system after applying…", "正在核对…")}</p> : null}

      {pv?.notes.length ? <ul className="text-[12px] text-muted space-y-0.5">{pv.notes.map((n) => <li key={n} className="flex items-start gap-1.5"><Info size={12} className="mt-0.5 shrink-0" />{n}</li>)}</ul> : null}
      {pv?.findings.length ? (
        <div className="rounded-xl border border-line p-2.5 space-y-1">
          <p className="text-[12px] font-semibold">{L("ข้อสังเกตทั้งชีต (ตรวจด้วยกฎ)", "Sheet-wide findings (rules)", "全表发现（规则）")}</p>
          {pv.findings.map((f) => <p key={f.id} className="text-[12px] flex items-start gap-1.5">{f.severity === "high" ? <XCircle size={12} className="text-danger mt-0.5 shrink-0" /> : f.severity === "medium" ? <AlertTriangle size={12} className="text-warn mt-0.5 shrink-0" /> : <Info size={12} className="text-muted mt-0.5 shrink-0" />}<span><b>{f.title}</b>{f.detail ? <span className="text-muted"> — {f.detail}</span> : null}</span></p>)}
        </div>) : null}

      {pv?.lint && pv.lint.issues.length ? (
        <details data-guide="sheet-preview-issues" open={pv.lint.counts.error > 0} className={`rounded-xl border p-2.5 ${pv.lint.counts.error ? "border-danger/40 bg-danger/[0.03]" : "border-warn/30 bg-warn/[0.03]"}`}>
          <summary className="cursor-pointer text-[12.5px] font-semibold">{L(`ปัญหา ${pv.lint.counts.error + pv.lint.counts.warn} (ผิด ${pv.lint.counts.error} · เตือน ${pv.lint.counts.warn} · ข้อมูล ${pv.lint.counts.info})`, `Issues ${pv.lint.counts.error + pv.lint.counts.warn} (errors ${pv.lint.counts.error} · warnings ${pv.lint.counts.warn} · info ${pv.lint.counts.info})`, `问题 ${pv.lint.counts.error + pv.lint.counts.warn}（错误 ${pv.lint.counts.error} · 警告 ${pv.lint.counts.warn}）`)}{pv.lint.counts.error ? <span className="ml-2 text-[11.5px] font-normal text-danger">{L("แก้ข้อผิดก่อนจึงนำไปใช้ได้", "Fix errors before applying", "请先修正错误")}</span> : null}</summary>
          <ul className="mt-1.5 max-h-56 overflow-y-auto space-y-1">
            {pv.lint.issues.filter((i) => i.level !== "info").slice(0, 200).map((i, k) => (
              <li key={`${i.cell}${i.code}${k}`} className="text-[12px] flex items-start gap-1.5">
                {i.level === "error" ? <XCircle size={12} className="text-danger mt-0.5 shrink-0" /> : <AlertTriangle size={12} className="text-warn mt-0.5 shrink-0" />}
                <span className="min-w-0">{p.onGoto ? <button type="button" onClick={() => p.onGoto!(i.cell)} className="font-mono text-[11px] text-brand hover:underline mr-1">{i.cell}</button> : <span className="font-mono text-[11px] mr-1">{i.cell}</span>}
                  {L(i.msg.th, i.msg.en, i.msg.zh)}
                  {i.fixes?.length && p.onAcceptOps && p.canEdit ? <span className="ml-1 inline-flex flex-wrap gap-1">{i.fixes.slice(0, 2).map((f, j) => <button type="button" key={j} onClick={() => p.onAcceptOps!(f.ops, L(f.label.th, f.label.en, f.label.zh))} className="h-5 px-1.5 rounded-full bg-brand/10 text-brand text-[10.5px] hover:bg-brand/20">{L(f.label.th, f.label.en, f.label.zh)}</button>)}</span> : null}
                </span>
              </li>))}
          </ul>
        </details>) : null}

      {ai.state === "done" ? (
        <div data-guide="sheet-preview-ai-result" className={`rounded-xl border p-2.5 space-y-1.5 ${ai.verdict === "stop" ? "border-danger/40 bg-danger/[0.04]" : ai.verdict === "review" ? "border-warn/40 bg-warn/[0.05]" : "border-ok/40 bg-ok/[0.05]"}`}>
          <p className="text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Sparkles size={13} className="text-brand" />{ai.source === "rules" ? L("ตรวจด้วยกฎ", "Rule check", "规则检查") : L(`AI ตรวจ (${ai.model})`, `AI check (${ai.model})`, `AI 检查（${ai.model}）`)} · {ai.verdict === "ok" ? L("ไม่พบความเสี่ยง", "no risks", "无风险") : ai.verdict === "review" ? L("ควรตรวจก่อน", "review first", "建议复核") : L("แนะนำให้หยุดแก้ก่อน", "stop and fix", "建议先修正")}</p>
          {ai.summary ? <p className="text-[12px]">{ai.summary}</p> : null}
          {ai.findings.map((f) => (
            <div key={f.id} className="text-[12px]">
              <p className="flex items-start gap-1.5">{f.severity === "high" ? <XCircle size={12} className="text-danger mt-0.5 shrink-0" /> : f.severity === "medium" ? <AlertTriangle size={12} className="text-warn mt-0.5 shrink-0" /> : <Info size={12} className="text-muted mt-0.5 shrink-0" />}<span><b>{f.title}</b>{f.detail ? <span className="text-muted"> — {f.detail}</span> : null}{f.skus.length ? <span className="font-mono text-muted" translate="no"> · {f.skus.slice(0, 6).join(", ")}</span> : null}</span></p>
              {f.fix?.map((x) => <label key={x.cell} className="ml-5 flex items-center gap-1.5 text-[11.5px]"><input type="checkbox" checked={pickFix.has(x.cell)} onChange={(e) => { const s = new Set(pickFix); if (e.target.checked) s.add(x.cell); else s.delete(x.cell); setPickFix(s); }} />{L("แก้", "Fix", "修正")} <span className="font-mono" translate="no">{x.cell}</span> ({x.sku}) → <b>{String(x.value)}</b>{x.reason ? <span className="text-muted"> · {x.reason}</span> : null}</label>)}
            </div>))}
          {ai.fixes.length && p.onAcceptOps ? <Button size="sm" variant="primary" data-guide="sheet-preview-ai-accept" disabled={!pickFix.size || !p.canEdit} onClick={() => { p.onAcceptOps!(ai.fixes.filter((f) => pickFix.has(f.cell)).map((f) => f.op), L("AI ตรวจพรีวิว: แก้ค่า", "AI preview check: fixes", "AI 预览修正")); setAi({ state: "idle" }); }}><Check size={13} />{L(`ใช้คำแก้ ${pickFix.size} ช่อง (แล้วพรีวิวใหม่)`, `Apply ${pickFix.size} fix(es) (then refresh)`, `应用 ${pickFix.size} 处修正`)}</Button> : null}
        </div>) : ai.state === "error" ? <p className="text-[12px] text-danger">{ai.msg}</p> : null}

      {/* ── ตาราง ── */}
      {!pv ? <p className="py-10 text-center text-muted inline-flex w-full justify-center items-center gap-2">{busy ? <><Loader2 size={15} className="animate-spin" />{L("กำลังจำลองด้วยตัวคิดของระบบ…", "Simulating with the system's own rules…", "正在用系统规则模拟…")}</> : null}</p> : (
        <div className="rounded-xl border border-line overflow-auto max-h-[60vh]" data-guide="sheet-preview-table">
          <table className="w-full text-[12px]">
            <thead className="sticky top-0 z-10 bg-surface2 text-[11px] text-muted">
              <tr>
                <th className="text-left px-2 py-1.5 font-medium w-7" />
                <th className="text-left px-2 py-1.5 font-medium">SKU</th>
                <th className="text-left px-2 py-1.5 font-medium">{L("สินค้า", "Product", "商品")}</th>
                {cols.map((c) => (
                  <th key={c.key} className="text-right px-2 py-1.5 font-medium whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">{L(c.th, c.en, c.zh)}
                      {tab !== "diff" ? <button type="button" data-guide="sheet-preview-eye" className={`h-5 w-5 grid place-items-center rounded ${flipCols.has(c.key) ? "bg-brand text-white" : "hover:bg-line/60"}`} title={L("สลับคอลัมน์นี้ ปัจจุบัน ↔ หลังแก้", "Flip this column current ↔ after", "切换此列 当前 ↔ 修改后")}
                        onClick={() => { const s = new Set(flipCols); if (s.has(c.key)) s.delete(c.key); else s.add(c.key); setFlipCols(s); }}>{flipCols.has(c.key) ? <EyeOff size={11} /> : <Eye size={11} />}</button> : null}
                    </span>
                  </th>))}
                <th className="text-left px-2 py-1.5 font-medium min-w-[220px]">{L("ผลตรวจ", "Checks", "检查")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {rows.slice(0, limit).map((r, i) => (
                <tr key={`${r.sku}|${r.r}|${i}`} className={`${r.status === "error" ? "bg-danger/[0.04]" : r.status === "remove" ? "bg-danger/[0.03]" : ""} hover:bg-surface2/60`}>
                  <td className="px-2 py-1 align-top"><span className={STATUS_CLS[r.status]}>{r.status === "error" ? <XCircle size={13} /> : r.status === "warn" ? <AlertTriangle size={13} /> : r.status === "remove" ? <XCircle size={13} /> : r.status === "skip" ? <span className="text-[10px]">—</span> : <CheckCircle2 size={13} />}</span></td>
                  <td className="px-2 py-1 align-top font-mono whitespace-nowrap" translate="no">{r.cell && p.onGoto ? <button type="button" className="hover:underline text-left" onClick={() => p.onGoto!(r.cell!)}>{r.sku}</button> : r.sku}{r.cell ? <span className="block text-[10px] text-muted">{r.cell}</span> : null}</td>
                  <td className="px-2 py-1 align-top max-w-[220px] truncate" translate="no" title={r.name ?? ""}>{r.name ?? "—"}</td>
                  {cols.map((c) => { const cell = r.cells[c.key]; const k = `${r.sku}|${r.r}|${c.key}`; return (
                    <td key={c.key} className={`px-2 py-1 align-top text-right tnum ${cell?.changed ? (side(r, c) === "next" || tab === "diff" ? "bg-brand/[0.08]" : "bg-surface2") : ""}`}>
                      {cell?.changed && tab !== "diff" ? <button type="button" className="group inline-flex items-center gap-1" title={L("กดเพื่อสลับ ปัจจุบัน ↔ หลังแก้", "Click to flip current ↔ after", "点击切换")} onClick={() => { const s = new Set(flipCells); if (s.has(k)) s.delete(k); else s.add(k); setFlipCells(s); }}>
                        <Eye size={10} className="opacity-30 group-hover:opacity-100 text-brand" />{cellView(r, c)}</button> : cellView(r, c)}
                    </td>); })}
                  <td className="px-2 py-1 align-top text-[11.5px]">{r.msgs.filter((m) => m.level !== "info" || r.msgs.length <= 2).slice(0, 4).map((m, j) => <p key={j} className={m.level === "error" ? "text-danger" : m.level === "warn" ? "text-warn" : "text-muted"}>{m.text}</p>)}</td>
                </tr>))}
              {!rows.length ? <tr><td colSpan={cols.length + 4} className="py-8 text-center text-muted">{tab === "diff" ? L("ไม่มีรายการที่เปลี่ยน", "Nothing changes", "无变更") : L("ไม่มีรายการ", "No rows", "无数据")}</td></tr> : null}
            </tbody>
          </table>
          {rows.length > limit ? <button type="button" className="w-full py-2 text-[12px] text-brand hover:bg-surface2" onClick={() => setLimit(limit + 500)}>{L(`แสดงเพิ่ม (${formatInt(rows.length - limit)})`, `Show more (${formatInt(rows.length - limit)})`, `显示更多（${formatInt(rows.length - limit)}）`)}</button> : null}
        </div>)}

      {/* ── นำไปใช้ ── */}
      {pv && p.onApply && !p.reconcileOf ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3" data-guide="sheet-preview-apply-bar">
          {pv.review_only ? <span className="text-[12px] text-muted inline-flex items-center gap-1.5"><Info size={13} />{L("แม่แบบนี้ตรวจทานเท่านั้น — ทำรายการจริงที่หน้าของระบบนั้น", "Review-only template — act in that system's own page", "仅核对模板")}</span> : (<>
            {needAck ? <label className="text-[12px] inline-flex items-center gap-1.5"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />{L("ดูรายการเตือนแล้ว ยืนยันว่าถูกต้อง", "I reviewed the warnings", "我已查看警告")}</label> : null}
            <span className="text-[11.5px] text-muted">{!fresh ? L("ต้องพรีวิวใหม่ก่อน", "Refresh the preview first", "请先刷新预览") : pv.blocking ? L(`แก้ ${pv.blocking} แถวที่ผิดก่อน`, `Fix ${pv.blocking} error row(s) first`, `请先修正 ${pv.blocking} 行`) : !pv.stats.changed ? L("ไม่มีอะไรเปลี่ยน", "Nothing to apply", "无变更") : pv.apply_opts?.blockers?.length ? pv.apply_opts.blockers[0] : ""}</span>
            <Button className="ml-auto" variant="primary" data-guide="sheet-preview-apply" disabled={!canApplyNow} onClick={() => p.onApply!(pv)}><Upload size={14} />{L(`นำไปใช้ ${formatInt(pv.stats.changed)} รายการ`, `Apply ${formatInt(pv.stats.changed)} change(s)`, `应用 ${formatInt(pv.stats.changed)} 项`)}</Button>
          </>)}
        </div>) : null}
      {pv ? <p className="text-[10.5px] text-muted">{L(`พรีวิว ${p.templateName} · ${new Date(pv.generated_at).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB")} · คำนวณด้วยตัวตรวจ/ตัวคิดราคาเดียวกับระบบ (ไม่บันทึกอะไร)`, `Preview of ${p.templateName} · ${new Date(pv.generated_at).toLocaleString("en-GB")} · computed with the system's own validators/price engine (nothing saved)`, `${p.templateName} 预览 · 使用系统相同的校验与计价（不保存）`)}</p> : null}
    </div>
  );
}
