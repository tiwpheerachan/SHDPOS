"use client";
// =====================================================================
// ประวัติชีตงานแบบละเอียด — ใครแก้ช่องไหน เดิม → ใหม่ (ค่า + สูตร) · ย้อนรายช่อง / ย้อนทั้งครั้ง / กู้คืนเวอร์ชัน
//   แท็บ: การแก้ไข · นำไปใช้กับระบบ (ย้อนผ่านเส้นทางเดิมของระบบ) · กิจกรรมอื่น (แชร์/เปลี่ยนชื่อ/ดาวน์โหลด)
//   ทุกการย้อน = เวอร์ชันใหม่ "ย้อน/กู้คืนโดย <ชื่อ> (จากเวอร์ชัน n)" — ไม่ลบอะไร · ชนกัน → เลือก บังคับ/ข้าม
//   สิทธิ์: ดู = sheet.history + แก้ไฟล์นี้ได้ · ย้อน = เจ้าของไฟล์ หรือ sheet.revert (เซิร์ฟเวอร์ตรวจซ้ำทุกครั้ง)
// =====================================================================
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, ChevronDown, ChevronRight, ExternalLink, History, Loader2, RotateCcw, Search, Undo2, Upload } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Badge, Button, Modal, Segmented } from "@/components/ui";
import { useToast } from "@/components/toast-host";

type Ver = { id: number; version: number; reason: string; detail: Record<string, unknown> | null; cells_changed: number; saved_by: string | null; saved_by_name: string | null; saved_at: string };
type Ev = { id: number; kind: string; actor_name: string | null; detail: Record<string, unknown> | null; created_at: string };
type Change = { id: number; version: number; kind: string; sheet_name: string | null; cell: string | null; old_value: string | null; old_formula: string | null; new_value: string | null; new_formula: string | null; detail: Record<string, unknown> | null; changed_after: { version: number; by_name: string | null } | null };
type Perms = { history: boolean; revert: boolean; price_revert: boolean; cost_revert: boolean };
type Apply = { id: number; template: "price" | "cost" | "stock_count" | "campaign_sku" | "product_bulk" | "transfer_request" | "sales_fields"; server?: boolean; summary?: { message?: string } | null; batch_id: string | null; sheet_name: string | null; rows_applied: number; by_name: string | null; at: string; reverted_by_name: string | null; reverted_at: string | null; batch: { title?: string; status?: string; reverted_at?: string | null } | null; revertible: boolean; not_revertible_reason: string | null };
type ConflictT = { kind: string; sheet: string; cell?: string; expected: string | null; current: string | null; to: string | null; reason?: string };
type Pending = { title: string; body: string; action: Record<string, unknown>; conflicts?: ConflictT[]; count?: number };

const post = async (body: Record<string, unknown>) => {
  const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
};

export function HistoryPanel({ sheetId, dirty, onClose, onReverted }: { sheetId: string; dirty?: boolean; onClose: () => void; onReverted: () => void }) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const fmt = useCallback((s: string, time = true) => new Date(s).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }), [locale]);
  const hm = (s: string) => new Date(s).toLocaleTimeString(locale === "th" ? "th-TH" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const [tab, setTab] = useState<"edits" | "applies" | "activity">("edits");
  const [data, setData] = useState<{ versions: Ver[]; events: Ev[]; current_version: number; sheets: string[]; people: { key: string; name: string }[]; can: Perms } | null>(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ person: "", sheet: "", from: "", to: "", q: "" });
  const [qDeb, setQDeb] = useState("");
  useEffect(() => { const h = setTimeout(() => setQDeb(f.q.trim()), 350); return () => clearTimeout(h); }, [f.q]);
  const [openG, setOpenG] = useState<Set<string>>(new Set());
  const [openV, setOpenV] = useState<number | null>(null);
  const [changes, setChanges] = useState<Record<number, Change[] | "loading" | string>>({});
  const [applies, setApplies] = useState<Apply[] | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [applyReason, setApplyReason] = useState("");
  const [revertApply, setRevertApply] = useState<Apply | null>(null);

  const load = useCallback(async () => {
    setErr("");
    const u = new URLSearchParams({ kind: "history", id: sheetId });
    if (f.person) u.set("person", f.person); if (f.sheet) u.set("sheet", f.sheet); if (qDeb) u.set("q", qDeb);
    if (f.from) u.set("from", `${f.from}T00:00:00+07:00`); if (f.to) u.set("to", `${f.to}T23:59:59+07:00`);
    try {
      const r = await fetch(`/api/admin/sheets?${u}`, { cache: "no-store" }); const j = await r.json();
      if (!r.ok) throw Error(j.error); setData(j); setChanges({});
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [sheetId, f.person, f.sheet, f.from, f.to, qDeb]);
  useEffect(() => { void load(); }, [load]);
  const loadApplies = useCallback(async () => {
    try { const r = await fetch(`/api/admin/sheets?kind=applies&id=${sheetId}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setApplies(j.applies); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [sheetId]);
  useEffect(() => { if (tab === "applies" && !applies) void loadApplies(); }, [tab, applies, loadApplies]);

  async function openVersion(v: number) {
    if (openV === v) { setOpenV(null); return; }
    setOpenV(v);
    if (changes[v] && changes[v] !== "loading" && typeof changes[v] !== "string") return;
    setChanges((x) => ({ ...x, [v]: "loading" }));
    try { const r = await fetch(`/api/admin/sheets?kind=changes&id=${sheetId}&version=${v}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setChanges((x) => ({ ...x, [v]: j.changes })); }
    catch (e) { setChanges((x) => ({ ...x, [v]: e instanceof Error ? e.message : String(e) })); }
  }

  // เวอร์ชัน → กลุ่ม (คนเดียวกัน · ห่างกันไม่เกิน 30 นาที · เป็นการบันทึกปกติ) — การย้อน/กู้คืน/นำเข้า แยกเป็นรายการเดี่ยวเสมอ
  const groups = useMemo(() => {
    const out: { key: string; by: string; versions: Ver[]; cells: number; special: boolean }[] = [];
    for (const v of data?.versions ?? []) {
      const last = out[out.length - 1];
      const special = v.reason !== "save";
      if (last && !special && !last.special && last.by === (v.saved_by ?? "") && new Date(last.versions[last.versions.length - 1].saved_at).getTime() - new Date(v.saved_at).getTime() < 30 * 60_000) { last.versions.push(v); last.cells += v.cells_changed; }
      else out.push({ key: `g${v.version}`, by: v.saved_by ?? "", versions: [v], cells: v.cells_changed, special });
    }
    return out;
  }, [data]);

  const reasonText = (v: Ver) => {
    const n = v.saved_by_name ?? "?", from = v.detail?.from_version;
    switch (v.reason) {
      case "restore": return L(`กู้คืนโดย ${n} (จากเวอร์ชัน ${from})`, `Restored by ${n} (from version ${from})`, `由 ${n} 恢复（自版本 ${from}）`);
      case "revert_save": return L(`ย้อนการแก้โดย ${n} (จากเวอร์ชัน ${from})`, `Edit reverted by ${n} (version ${from})`, `由 ${n} 撤销修改（版本 ${from}）`);
      case "revert_cell": return L(`ย้อนช่อง ${String(v.detail?.sheet ?? "")}!${String(v.detail?.cell ?? "")} โดย ${n} (จากเวอร์ชัน ${from})`, `Cell ${String(v.detail?.sheet ?? "")}!${String(v.detail?.cell ?? "")} reverted by ${n} (version ${from})`, `由 ${n} 撤销单元格（版本 ${from}）`);
      case "import": return L(`นำเข้าไฟล์โดย ${n}`, `Imported by ${n}`, `由 ${n} 导入`);
      case "create": return L(`สร้างไฟล์โดย ${n}`, `Created by ${n}`, `由 ${n} 创建`);
      case "duplicate": return L(`ทำสำเนาโดย ${n}`, `Duplicated by ${n}`, `由 ${n} 复制`);
      case "baseline": return L("จุดเริ่มเก็บประวัติ (ข้อมูลก่อนเปิดระบบประวัติ)", "History start (data before history was enabled)", "历史起点");
      default: return L(`${n} แก้ ${v.cells_changed} ช่อง`, `${n} edited ${v.cells_changed} cells`, `${n} 修改了 ${v.cells_changed} 个单元格`);
    }
  };
  const structText = (c: Change) => {
    const d = c.detail ?? {};
    switch (c.kind) {
      case "sheet_add": return L(`เพิ่มชีต “${c.sheet_name}” (${d.cells ?? 0} ช่อง)`, `Added sheet “${c.sheet_name}” (${d.cells ?? 0} cells)`, `新增工作表“${c.sheet_name}”`);
      case "sheet_delete": return L(`ลบชีต “${c.sheet_name}” (${d.cells ?? 0} ช่อง)`, `Deleted sheet “${c.sheet_name}” (${d.cells ?? 0} cells)`, `删除工作表“${c.sheet_name}”`);
      case "sheet_rename": return L(`เปลี่ยนชื่อชีต “${String(d.from)}” → “${c.sheet_name}”`, `Renamed sheet “${String(d.from)}” → “${c.sheet_name}”`, `重命名工作表“${String(d.from)}”→“${c.sheet_name}”`);
      case "sheet_props": return L(`ปรับชีต “${c.sheet_name}”: ${(d.keys as string[] | undefined)?.join(", ") ?? ""}`, `Sheet “${c.sheet_name}” settings: ${(d.keys as string[] | undefined)?.join(", ") ?? ""}`, `工作表设置：${(d.keys as string[] | undefined)?.join(", ") ?? ""}`);
      case "rows_insert": return L(`แทรก ${d.count} แถวที่แถว ${d.at} (${c.sheet_name})`, `Inserted ${d.count} row(s) at row ${d.at} (${c.sheet_name})`, `在第 ${d.at} 行插入 ${d.count} 行`);
      case "rows_delete": return L(`ลบ ${d.count} แถวที่แถว ${d.at} (${c.sheet_name})`, `Deleted ${d.count} row(s) at row ${d.at} (${c.sheet_name})`, `在第 ${d.at} 行删除 ${d.count} 行`);
      case "cols_insert": return L(`แทรก ${d.count} คอลัมน์ที่ ${d.at} (${c.sheet_name})`, `Inserted ${d.count} column(s) at ${d.at} (${c.sheet_name})`, `在 ${d.at} 列插入 ${d.count} 列`);
      case "cols_delete": return L(`ลบ ${d.count} คอลัมน์ที่ ${d.at} (${c.sheet_name})`, `Deleted ${d.count} column(s) at ${d.at} (${c.sheet_name})`, `在 ${d.at} 列删除 ${d.count} 列`);
      case "bulk": return L(`แก้จำนวนมาก ${d.cells} ช่อง — ไม่แสดงรายช่อง (ย้อนทั้งครั้ง/กู้คืนได้)`, `Bulk edit of ${d.cells} cells — not itemised (revert whole save / restore available)`, `批量修改 ${d.cells} 个单元格`);
      default: return c.kind;
    }
  };

  async function run(action: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    try {
      const { ok, status, j } = await post({ id: sheetId, ...action });
      if (status === 409 && Array.isArray(j.conflicts)) { setPending((p) => ({ ...(p ?? { title: okMsg, body: "" }), action, conflicts: j.conflicts, count: j.conflict_count })); return; }
      if (!ok) throw Error(j.error);
      setPending(null);
      if (j.noop) toast.push({ tone: "info", title: j.skipped ? L(`ข้าม ${j.skipped} รายการที่ชน — ไม่มีอะไรเปลี่ยน`, `Skipped ${j.skipped} conflicting item(s) — nothing changed`, `跳过 ${j.skipped} 项冲突 — 无变化`) : L("ไม่มีอะไรต้องย้อน — เป็นค่าเดิมอยู่แล้ว", "Nothing to revert — already the old value", "无需撤销") });
      else { toast.push({ tone: "ok", title: okMsg, body: L(`เวอร์ชันใหม่ ${j.version}${j.skipped ? ` · ข้าม ${j.skipped}` : ""}${j.forced ? ` · บังคับ ${j.forced}` : ""}`, `New version ${j.version}${j.skipped ? ` · skipped ${j.skipped}` : ""}${j.forced ? ` · forced ${j.forced}` : ""}`, `新版本 ${j.version}`) }); onReverted(); }
      await load();
    } catch (e) { toast.push({ tone: "danger", title: L("ย้อนไม่สำเร็จ", "Revert failed", "撤销失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  const ask = (p: Pending) => setPending(p);

  async function doRevertApply() {
    const a = revertApply; if (!a) return;
    setBusy(true);
    try {
      // แม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์ (แคมเปญ/ข้อมูลสินค้า): เซิร์ฟเวอร์ย้อนผ่านเส้นทางเดิมของระบบ + บันทึกประวัติเอง
      if (a.server) {
        const rr = await fetch("/api/admin/sheets/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revert", id: sheetId, apply_id: a.id, reason: applyReason.trim() }) });
        const jj = await rr.json().catch(() => ({}));
        if (!rr.ok && !(jj.restored > 0)) throw Error(jj.error || jj.message || `HTTP ${rr.status}`);
        toast.push({ tone: jj.ok ? "ok" : "warn", title: L("ย้อนการนำไปใช้แล้ว", "Apply undone", "已撤销应用"), body: jj.message });
        setRevertApply(null); setApplyReason(""); await loadApplies();
        return;
      }
      // เส้นทางย้อนเดิมของระบบ (ตรวจสิทธิ์ราคา/ต้นทุน + แบรนด์ + บันทึก audit เอง)
      const r = a.template === "price"
        ? await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revert_batch", batch_id: a.batch_id, reason: applyReason.trim() }) })
        : await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revert", batch_id: a.batch_id, reason: applyReason.trim() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error);
      const rec = await post({ action: "apply_reverted", id: sheetId, apply_id: a.id });
      if (!rec.ok) throw Error(rec.j.error);
      const conflicts = (j.conflicts ?? j.result?.conflicts ?? []) as unknown[];
      toast.push({ tone: conflicts.length ? "warn" : "ok", title: L("ย้อนการนำไปใช้แล้ว", "Apply undone", "已撤销应用"), body: conflicts.length ? L(`${conflicts.length} รายการถูกแก้ต่อในระบบแล้ว — ไม่ทับ`, `${conflicts.length} items were changed later in the system — not overwritten`, `${conflicts.length} 项已被后续修改 — 未覆盖`) : undefined });
      setRevertApply(null); setApplyReason(""); await loadApplies();
    } catch (e) { toast.push({ tone: "danger", title: L("ย้อนไม่สำเร็จ", "Undo failed", "撤销失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  const can = data?.can;
  const lock = !!dirty || busy;
  const whyNot = (w: string | null) => ({
    no_batch: L("ไม่มีเลขชุดของระบบ (นำไปใช้ก่อนมีระบบประวัติ) — ย้อนที่หน้าเดิมของระบบ", "No system batch id (applied before history existed) — undo from the original page", "无系统批次号 — 请在原页面撤销"),
    batch_missing: L("ไม่พบชุดนี้ในระบบ", "Batch not found in the system", "系统中未找到该批次"),
    already_reverted: L("ย้อนแล้วในระบบ", "Already undone in the system", "系统中已撤销"),
    no_sheet_revert: L("ต้องมีสิทธิ์ย้อนชีตงาน (sheet.revert)", "Needs sheet revert permission (sheet.revert)", "需要 sheet.revert 权限"),
    count_no_revert: L("ผลนับย้อนอัตโนมัติไม่ได้ — แก้ผลนับใหม่แล้วนำไปใช้อีกครั้ง (ก่อนส่งตรวจ) หรือให้หัวหน้าสั่งนับซ้ำ", "Counts can't be auto-undone — re-enter and apply again (before submitting) or ask for a recount", "盘点结果无法自动撤销 — 请重新录入或要求复盘"),
    no_system_perm: L("ต้องมีสิทธิ์ของระบบด้วย (ราคา: price.list/price.period · ต้นทุน: report.cost + product.cost_manage)", "Also needs the system permission (price.list/price.period or report.cost + product.cost_manage)", "还需系统权限"),
  } as Record<string, string>)[w ?? ""] ?? "";
  const cellVal = (v: string | null, fm: string | null) => (
    <span className="min-w-0">
      {v == null && fm == null ? <span className="text-muted italic">{L("(ว่าง)", "(blank)", "（空）")}</span> : <span className="break-all">{v ?? ""}</span>}
      {fm ? <span className="block font-mono text-[10.5px] text-brand break-all" translate="no">{fm}</span> : null}
    </span>
  );

  return (
    <Modal open onClose={onClose} size="xl" title={<span className="inline-flex items-center gap-2"><History size={16} />{L("ประวัติการแก้ไข", "Change history", "修改历史")}</span>}>
      <div className="space-y-3 text-[12.5px]" data-guide="sheet-history-panel">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <Segmented size="sm" value={tab} onChange={setTab} options={[
            { value: "edits", label: L("การแก้ไข", "Edits", "修改") },
            { value: "applies", label: <span data-guide="sheet-history-applies">{L("นำไปใช้กับระบบ", "Applied to system", "应用到系统")}</span> },
            { value: "activity", label: L("กิจกรรมอื่น", "Other activity", "其他活动") },
          ]} />
          {data ? <span className="text-muted">{L(`เวอร์ชันปัจจุบัน ${data.current_version}`, `Current version ${data.current_version}`, `当前版本 ${data.current_version}`)}{can && !can.revert ? ` · ${L("ดูได้อย่างเดียว (ไม่มีสิทธิ์ย้อน)", "view only (no revert permission)", "仅查看")}` : ""}</span> : null}
        </div>
        {dirty ? <p className="rounded-lg border border-warn/40 bg-warn/5 px-3 py-1.5 text-warn inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("มีการแก้ที่ยังไม่บันทึก — รอบันทึกอัตโนมัติก่อนจึงย้อนได้", "Unsaved changes — wait for autosave before reverting", "有未保存的修改 — 请等待自动保存")}</p> : null}
        {err ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-danger">{err}</p> : null}

        {tab === "edits" ? (
          <>
            <div className="grid gap-2 sm:grid-cols-5" data-guide="sheet-history-filters">
              <label className="relative sm:col-span-2"><Search size={13} className="absolute left-2.5 top-2.5 text-muted" />
                <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className="input w-full !h-9 pl-8" placeholder={L("ค้นช่อง (B3) / ค่า / สูตร", "Find cell (B3) / value / formula", "查找单元格/值/公式")} /></label>
              <select value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} className="input !h-9"><option value="">{L("ทุกคน", "Everyone", "所有人")}</option>{data?.people.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}</select>
              <select value={f.sheet} onChange={(e) => setF({ ...f, sheet: e.target.value })} className="input !h-9"><option value="">{L("ทุกชีต", "All sheets", "所有工作表")}</option>{data?.sheets.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              <div className="flex gap-1"><input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} className="input !h-9 w-full" aria-label={L("ตั้งแต่", "From", "从")} /><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className="input !h-9 w-full" aria-label={L("ถึง", "To", "到")} /></div>
            </div>
            {!data ? <Loader2 className="animate-spin text-muted" size={16} /> : !groups.length ? <p className="text-muted py-6 text-center">{L("ยังไม่มีประวัติที่ตรงเงื่อนไข — ประวัติละเอียดเริ่มเก็บตั้งแต่การบันทึกครั้งถัดไป", "No matching history — detailed history starts from the next save", "暂无匹配的历史")}</p> : (
              <ol className="space-y-1.5 max-h-[58vh] overflow-y-auto pr-1" data-guide="sheet-history-timeline">
                {groups.map((g) => {
                  const first = g.versions[g.versions.length - 1], last = g.versions[0];
                  const open = openG.has(g.key) || g.versions.length === 1;
                  const tone = last.reason === "restore" || last.reason.startsWith("revert") ? "border-brand/40 bg-brand/5" : last.reason === "baseline" ? "border-line bg-surface2/60" : "border-line";
                  return (
                    <li key={g.key} className={`rounded-xl border ${tone}`}>
                      {g.versions.length > 1 ? (
                        <button className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface2/60 rounded-xl" onClick={() => setOpenG((s) => { const n = new Set(s); if (n.has(g.key)) n.delete(g.key); else n.add(g.key); return n; })}>
                          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          <b>{L(`${last.saved_by_name ?? "?"} แก้ ${g.cells} ช่อง`, `${last.saved_by_name ?? "?"} edited ${g.cells} cells`, `${last.saved_by_name ?? "?"} 修改 ${g.cells} 个单元格`)}</b>
                          <span className="text-muted">· {fmt(first.saved_at)}–{hm(last.saved_at)} · {L(`${g.versions.length} ครั้ง (v${first.version}–v${last.version})`, `${g.versions.length} saves (v${first.version}–v${last.version})`, `${g.versions.length} 次保存`)}</span>
                        </button>) : null}
                      {open ? g.versions.map((v) => (
                        <div key={v.version} className={g.versions.length > 1 ? "border-t border-line/60 ml-6" : ""}>
                          <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                            <button className="inline-flex items-center gap-1.5 text-left min-w-0 flex-1" onClick={() => void openVersion(v.version)} disabled={v.reason === "baseline"}>
                              {v.reason === "baseline" ? <span className="w-3.5" /> : openV === v.version ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              <Badge tone={v.reason === "save" ? "neutral" : v.reason === "baseline" ? "neutral" : "brand"}>v{v.version}</Badge>
                              <span className="font-medium truncate">{reasonText(v)}</span>
                              <span className="text-muted shrink-0">· {fmt(v.saved_at)}{v.reason !== "save" && v.cells_changed ? ` · ${L(`${v.cells_changed} ช่อง`, `${v.cells_changed} cells`, `${v.cells_changed} 格`)}` : ""}</span>
                              {v.version === data.current_version ? <Badge tone="ok">{L("ปัจจุบัน", "current", "当前")}</Badge> : null}
                            </button>
                            {can?.revert && v.version !== data.current_version ? (
                              <span className="flex gap-1 shrink-0">
                                {!["baseline", "create", "import", "duplicate"].includes(v.reason) ? <Button size="sm" variant="ghost" disabled={lock} data-guide="sheet-history-revert-save" onClick={() => ask({ title: L(`ย้อนการแก้ครั้งนี้ (v${v.version})`, `Revert this save (v${v.version})`, `撤销此次修改`), body: L("คืนทุกช่องที่การบันทึกครั้งนี้เปลี่ยน กลับเป็นค่าก่อนหน้า — การแก้อื่นหลังจากนั้นยังอยู่ครบ · สร้างเป็นเวอร์ชันใหม่", "Puts every cell this save changed back to its previous value — later edits stay · creates a new version", "将此次修改的单元格恢复为之前的值 — 之后的修改保留 · 生成新版本"), action: { action: "revert_version", version: v.version, mode: "check" } })}><Undo2 size={13} />{L("ย้อนการแก้ครั้งนี้", "Revert this save", "撤销此次修改")}</Button> : null}
                                <Button size="sm" variant="ghost" disabled={lock} data-guide="sheet-history-restore" onClick={() => ask({ title: L(`กู้คืนเป็นเวอร์ชัน ${v.version}`, `Restore version ${v.version}`, `恢复到版本 ${v.version}`), body: L(`ทั้งไฟล์จะกลับเป็นเหมือนเวอร์ชัน ${v.version} (${fmt(v.saved_at)}) — เวอร์ชันปัจจุบันยังเก็บไว้ในประวัติ กู้กลับได้`, `The whole file becomes version ${v.version} (${fmt(v.saved_at)}) — the current version stays in history and can be restored`, `整个文件恢复为版本 ${v.version} — 当前版本保留在历史中`), action: { action: "restore_version", version: v.version } })}><RotateCcw size={13} />{L("กู้คืนเป็นเวอร์ชันนี้", "Restore this version", "恢复为此版本")}</Button>
                              </span>) : null}
                          </div>
                          {openV === v.version ? (() => {
                            const ch = changes[v.version];
                            if (ch === "loading" || ch == null) return <p className="px-9 pb-2 text-muted"><Loader2 size={13} className="inline animate-spin" /></p>;
                            if (typeof ch === "string") return <p className="px-9 pb-2 text-danger">{ch}</p>;
                            if (!ch.length) return <p className="px-9 pb-2 text-muted">{L("ไม่มีรายการช่อง", "No cell changes", "无单元格修改")}</p>;
                            const q = f.q.trim().toLowerCase();
                            const rows = q ? ch.filter((c) => `${c.sheet_name}!${c.cell} ${c.old_value ?? ""} ${c.new_value ?? ""} ${c.old_formula ?? ""} ${c.new_formula ?? ""}`.toLowerCase().includes(q) || c.kind !== "cell") : ch;
                            return (
                              <div className="px-3 pb-2.5 sm:pl-9">
                                <div className="rounded-lg border border-line overflow-auto max-h-[40vh]" data-guide="sheet-history-cells">
                                  <table className="w-full text-[12px]"><thead className="sticky top-0 bg-surface2 text-muted text-[11px]"><tr><th className="text-left px-2 py-1 font-medium">{L("ช่อง", "Cell", "单元格")}</th><th className="text-left px-2 py-1 font-medium">{L("เดิม", "Old", "原")}</th><th /><th className="text-left px-2 py-1 font-medium">{L("ใหม่", "New", "新")}</th><th /></tr></thead>
                                    <tbody className="divide-y divide-line/60">{rows.map((c) => c.kind !== "cell" ? (
                                      <tr key={c.id}><td colSpan={5} className="px-2 py-1.5 text-[11.5px]"><Badge tone="info">{L("โครงสร้าง", "Structure", "结构")}</Badge> {structText(c)}</td></tr>
                                    ) : (
                                      <tr key={c.id} className="align-top">
                                        <td className="px-2 py-1 font-mono whitespace-nowrap" translate="no">{c.sheet_name}!{c.cell}</td>
                                        <td className="px-2 py-1 text-muted max-w-[220px]">{cellVal(c.old_value, c.old_formula)}</td>
                                        <td className="py-1 text-muted"><ArrowRight size={11} className="mt-0.5" /></td>
                                        <td className="px-2 py-1 max-w-[220px]">{cellVal(c.new_value, c.new_formula)}
                                          {c.changed_after ? <span className="mt-0.5 flex items-center gap-1 text-[10.5px] text-warn"><AlertTriangle size={11} />{L(`ถูกแก้ต่อใน v${c.changed_after.version} โดย ${c.changed_after.by_name ?? "?"}`, `changed again in v${c.changed_after.version} by ${c.changed_after.by_name ?? "?"}`, `之后在 v${c.changed_after.version} 被修改`)}</span> : null}</td>
                                        <td className="px-2 py-1 text-right">{can?.revert ? <Button size="sm" variant="ghost" disabled={lock} data-guide="sheet-history-revert-cell" onClick={() => ask({ title: L(`ย้อนช่อง ${c.sheet_name}!${c.cell}`, `Revert cell ${c.sheet_name}!${c.cell}`, `撤销单元格`), body: L(`ตั้งช่องนี้กลับเป็น “${c.old_formula ?? c.old_value ?? "(ว่าง)"}”`, `Set this cell back to “${c.old_formula ?? c.old_value ?? "(blank)"}”`, `将此单元格恢复为“${c.old_formula ?? c.old_value ?? ""}”`), action: { action: "revert_cell", change_id: c.id, mode: "check" } })}><Undo2 size={12} />{L("ย้อนช่องนี้", "Revert cell", "撤销")}</Button> : null}</td>
                                      </tr>))}</tbody></table>
                                </div>
                              </div>);
                          })() : null}
                        </div>)) : null}
                    </li>);
                })}
              </ol>)}
          </>
        ) : tab === "applies" ? (
          !applies ? <Loader2 className="animate-spin text-muted" size={16} /> : !applies.length ? <p className="text-muted py-6 text-center">{L("ยังไม่เคยนำชีตนี้ไปใช้กับระบบ", "This sheet hasn't been applied to the system yet", "尚未应用到系统")}</p> : (
            <ol className="space-y-1.5 max-h-[60vh] overflow-y-auto">{applies.map((a) => (
              <li key={a.id} className="rounded-xl border border-line px-3 py-2 flex flex-wrap items-center gap-2">
                <Upload size={14} className="text-warn" />
                <span className="flex-1 min-w-0">
                  <b>{({ price: L("ราคาสินค้า", "Prices", "价格"), cost: L("ต้นทุนสินค้า", "Costs", "成本"), stock_count: L("ผลนับสต๊อก", "Stock counts", "盘点结果"), campaign_sku: L("สินค้าในแคมเปญ", "Campaign SKUs", "活动商品"), transfer_request: L("คำขอโอนสินค้า", "Transfer requests", "调拨申请"), sales_fields: L("คอลัมน์ยอดขาย", "Sales columns", "销售列"), product_bulk: L("ข้อมูลสินค้า", "Product fields", "商品字段") } as Record<string, string>)[a.template] ?? a.template}</b> · {L(`${a.rows_applied} รายการ`, `${a.rows_applied} rows`, `${a.rows_applied} 项`)}{a.sheet_name ? ` · ${L("ชีต", "sheet", "工作表")} ${a.sheet_name}` : ""}
                  <span className="block text-[11px] text-muted">{a.by_name ?? "?"} · {fmt(a.at)}{a.batch?.title ? ` · ${a.batch.title}` : ""}
                    {a.server && a.summary?.message ? <span className="block">{a.summary.message}</span> : null}
                    {a.batch_id ? <a className="ml-1 inline-flex items-center gap-0.5 text-brand hover:underline" href={a.template === "price" || a.template === "product_bulk" ? "/admin/products?tab=pricing&sub=history" : "/admin/products"} target="_blank" rel="noreferrer">{L("ดูชุดในระบบ", "View system batch", "查看系统批次")}<ExternalLink size={10} /></a> : null}</span>
                  {a.reverted_at || a.batch?.status === "reverted" ? <span className="block text-[11px] text-brand">{L(`ย้อนแล้ว${a.reverted_by_name ? ` โดย ${a.reverted_by_name}` : " (ในระบบ)"} · ${fmt(a.reverted_at ?? a.batch?.reverted_at ?? a.at)}`, `Undone${a.reverted_by_name ? ` by ${a.reverted_by_name}` : " (in system)"} · ${fmt(a.reverted_at ?? a.batch?.reverted_at ?? a.at)}`, `已撤销`)}</span> : null}
                </span>
                {a.revertible ? <Button size="sm" variant="danger" disabled={busy} data-guide="sheet-history-apply-revert" onClick={() => { setApplyReason(""); setRevertApply(a); }}><Undo2 size={13} />{L("ย้อนการนำไปใช้", "Undo apply", "撤销应用")}</Button>
                  : a.not_revertible_reason && a.not_revertible_reason !== "already_reverted" ? <span className="text-[11px] text-muted max-w-[260px]">{whyNot(a.not_revertible_reason)}</span> : null}
              </li>))}</ol>)
        ) : (
          !data ? <Loader2 className="animate-spin text-muted" size={16} /> : (
            <ol className="space-y-1 max-h-[60vh] overflow-y-auto">{data.events.map((e) => (
              <li key={e.id} className="flex items-start gap-2 rounded-lg px-2.5 py-1.5 hover:bg-surface2">
                <span className="mt-1 h-2 w-2 rounded-full shrink-0 bg-muted/50" />
                <span><b>{({ created: L("สร้างไฟล์", "Created", "创建"), imported: L("นำเข้าไฟล์", "Imported", "导入"), shared: L("เปลี่ยนการแชร์", "Sharing changed", "更改共享"), renamed: L("เปลี่ยนชื่อ", "Renamed", "重命名"), duplicated: L("ทำสำเนา", "Duplicated", "复制"), deleted: L("ลบ", "Deleted", "删除"), restored: L("กู้คืนไฟล์ที่ลบ", "Undeleted", "恢复"), applied: L("นำไปใช้กับระบบ", "Applied to system", "应用到系统"), downloaded: L("ดาวน์โหลด .xlsx", "Downloaded .xlsx", "下载") } as Record<string, string>)[e.kind] ?? e.kind}</b>
                  {e.kind === "renamed" ? <span className="text-muted"> {String(e.detail?.from ?? "")} → {String(e.detail?.to ?? "")}</span> : e.kind === "shared" ? <span className="text-muted"> {String(e.detail?.visibility ?? "")} · {String(e.detail?.share_mode ?? "")}</span> : null}
                  <span className="block text-[11px] text-muted">{e.actor_name ?? "?"} · {fmt(e.created_at)}</span></span>
              </li>))}</ol>)
        )}
      </div>

      {pending ? (
        <Modal open onClose={() => !busy && setPending(null)} size={pending.conflicts ? "lg" : "sm"} title={pending.title}
          footer={<div className="flex w-full justify-end gap-2">
            <Button variant="ghost" disabled={busy} onClick={() => setPending(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button>
            {pending.conflicts ? (<>
              <Button variant="ghost" loading={busy} onClick={() => void run({ ...pending.action, mode: "skip" }, pending.title)}>{L("ข้ามรายการที่ชน", "Skip conflicts", "跳过冲突")}</Button>
              <Button variant="danger" loading={busy} onClick={() => void run({ ...pending.action, mode: "force" }, pending.title)}>{L("บังคับย้อนทั้งหมด", "Force revert all", "强制全部撤销")}</Button>
            </>) : <Button variant="primary" loading={busy} onClick={() => void run(pending.action, pending.title)}>{L("ยืนยัน", "Confirm", "确认")}</Button>}
          </div>}>
          <div className="space-y-2 text-[12.5px]">
            <p>{pending.body}</p>
            {pending.conflicts ? (<>
              <p className="rounded-lg border border-warn/40 bg-warn/5 px-3 py-2 text-warn inline-flex gap-1.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{L(`${pending.count ?? pending.conflicts.length} รายการถูกแก้ต่อหลังจากนั้น — “ข้าม” = ย้อนเฉพาะที่ไม่ชน · “บังคับ” = ทับค่าล่าสุดด้วยค่าเดิม`, `${pending.count ?? pending.conflicts.length} items changed again later — “Skip” reverts only the rest · “Force” overwrites the latest values`, `${pending.count ?? pending.conflicts.length} 项之后被修改`)}</p>
              <div className="rounded-lg border border-line overflow-auto max-h-[36vh]"><table className="w-full text-[12px]"><thead className="bg-surface2 text-muted text-[11px]"><tr><th className="text-left px-2 py-1 font-medium">{L("ช่อง", "Cell", "单元格")}</th><th className="text-left px-2 py-1 font-medium">{L("ตอนนั้นตั้งเป็น", "That save set", "当时设为")}</th><th className="text-left px-2 py-1 font-medium">{L("ตอนนี้", "Now", "当前")}</th><th className="text-left px-2 py-1 font-medium">{L("จะย้อนเป็น", "Revert to", "撤销为")}</th></tr></thead>
                <tbody className="divide-y divide-line/60">{pending.conflicts.map((x, i) => (
                  <Fragment key={i}><tr><td className="px-2 py-1 font-mono" translate="no">{x.sheet}{x.cell ? `!${x.cell}` : ""}{x.reason ? <span className="block text-[10.5px] text-muted font-sans">{x.reason === "sheet_missing" ? L("ชีตถูกลบ/เปลี่ยนชื่อ", "sheet deleted/renamed", "工作表已删除/重命名") : x.reason === "name_taken" ? L("ชื่อชีตซ้ำ", "name taken", "名称重复") : L("ชีตถูกแก้ต่อ", "sheet changed since", "工作表之后被修改")}</span> : null}</td>
                    <td className="px-2 py-1 text-muted break-all">{x.expected ?? L("(ว่าง)", "(blank)", "（空）")}</td><td className="px-2 py-1 font-semibold break-all">{x.current ?? L("(ว่าง)", "(blank)", "（空）")}</td><td className="px-2 py-1 break-all">{x.to ?? L("(ว่าง)", "(blank)", "（空）")}</td></tr></Fragment>))}</tbody></table></div>
            </>) : null}
          </div>
        </Modal>) : null}

      {revertApply ? (
        <Modal open onClose={() => !busy && setRevertApply(null)} size="sm" title={L("ย้อนการนำไปใช้กับระบบ", "Undo apply to system", "撤销应用到系统")}
          footer={<div className="flex w-full justify-end gap-2"><Button variant="ghost" disabled={busy} onClick={() => setRevertApply(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button>
            <Button variant="danger" loading={busy} disabled={applyReason.trim().length < 3} onClick={() => void doRevertApply()}>{L("ยืนยันย้อน", "Confirm undo", "确认撤销")}</Button></div>}>
          <div className="space-y-2 text-[12.5px]">
            <p>{revertApply.template === "campaign_sku" ? L("คืนรายการสินค้าร่วมรายการ/ของแถมเดิมของแคมเปญ (ผ่านตัวบันทึกแคมเปญเดิม · ถ้ารายการถูกแก้ต่อแล้วจะไม่ทับ)", "Restores the campaign's previous eligible/gift list (via the campaign save · won't overwrite later edits)", "恢复活动原商品列表") : revertApply.template === "product_bulk" ? L("ย้อนชุดราคา + คืนแบรนด์/หมวด/SN/เปิดขายเดิม (ผ่านหน้าตรวจสินค้าเดิม · ช่องที่ถูกแก้ต่อแล้วจะข้าม)", "Reverts the price batch + restores brand/category/SN/on-sale (via product review · fields edited later are skipped)", "撤销价格批次并恢复原字段") : revertApply.template === "price" ? L("คืนราคาหลักเดิม + ยกเลิกราคาช่วงเวลาที่ชุดนี้สร้าง (ผ่านการย้อนชุดของหน้าราคา)", "Restores old list prices + cancels period prices this batch created (via the price page's batch undo)", "恢复原标价并取消该批次的时段价") : L("คืนต้นทุนเดิมของทุกรายการในชุดนี้ (ผ่านการย้อนชุดของหน้านำเข้าต้นทุน)", "Restores the old cost of every item in this batch (via the cost import undo)", "恢复该批次所有商品的原成本")}</p>
            <p className="text-muted">{L("รายการที่ถูกแก้ต่อในระบบแล้วจะไม่ถูกทับ (ระบบแจ้งเป็นรายการชน)", "Items changed later in the system are not overwritten (reported as conflicts)", "之后被修改的项目不会被覆盖")}</p>
            <label className="block"><span className="text-muted">{L("เหตุผล *", "Reason *", "原因 *")}</span>
              <input autoFocus value={applyReason} onChange={(e) => setApplyReason(e.target.value)} className="input w-full" placeholder={L("เช่น ใส่ราคาผิดคอลัมน์", "e.g. wrong column mapped", "如：映射了错误的列")} /></label>
          </div>
        </Modal>) : null}
    </Modal>
  );
}
