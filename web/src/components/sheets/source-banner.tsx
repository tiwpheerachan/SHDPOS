"use client";
// =====================================================================
// แถบ "มาจากไหน" ของชีต + โหมดนำไปใช้ (lib/sheets/source-policy) — ใช้ในหน้าแก้ชีต (sheet-editor)
//   มาจาก: ยอดขาย · <ชื่อไฟล์> · ภาพนิ่ง ณ 10/12 14:05   [นำไปใช้กับระบบได้ | แก้ได้บางคอลัมน์ | ภาพนิ่ง ดูอย่างเดียว · แก้ในชีตได้แต่ไม่กระทบระบบ]
//   useSheetSource(id)   → ข้อมูลที่มาจากเซิร์ฟเวอร์ (GET /api/admin/sheets/source) — สิทธิ์รายบิลคำนวณที่เซิร์ฟเวอร์
//   useSourceMarks(...)  → ไอคอนบนหัวคอลัมน์ (✎ แก้ได้ · 🔒 ล็อก + เหตุผล) และหัวแถว (🔒 บิลที่คุณแก้ไม่ได้ + เหตุผล)
//                          ตำแหน่งคอลัมน์/แถวหาจากหัวตารางในชีตตอนนี้ (ย้าย/เรียงแล้วยังถูก)
//   FieldsApplyDialog    → พรีวิว ค่าในระบบ → ค่าในชีต ทีละบิล แล้วนำไปใช้ (POST /api/admin/sheets/source)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Camera, Check, CheckCircle2, Info, Loader2, Lock, PencilLine, ShieldCheck, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { formatInt } from "@/lib/money";
import { addr, type Sheet } from "@/lib/sheets/model";
import { LOCK_TEXT, MODE_TEXT, type LockCode, type SourceKind, type T3 } from "@/lib/sheets/source-policy";

export type SourceInfo = {
  kind: SourceKind; def: string; label: T3; why: T3; hint?: T3; source: string | null; opened_at: string; title: string; template: string | null;
  generic: { price: boolean; cost: boolean };
  fields?: { sheet: string; bill_label: string; fields: { field_id: string; label: string; type: string }[]; bills: Record<string, LockCode | null>; n: number; truncated?: boolean; can_any: boolean };
};

/** ข้อมูลที่มาของไฟล์ (โหลดหลังไฟล์บันทึกเสร็จ — enabled=false ระหว่างเปิดแบบเร็ว) */
export function useSheetSource(id: string, enabled: boolean) {
  const [info, setInfo] = useState<SourceInfo | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/sheets/source?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (r.ok) setInfo((await r.json()) as SourceInfo);
    } catch { /* ไม่มีแถบที่มา = ใช้ได้ตามเดิม */ }
  }, [id]);
  useEffect(() => { if (enabled) void load(); }, [enabled, load]);
  return { info, reload: load };
}

const norm = (s: unknown) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const txt = (c: { v: unknown } | undefined) => (c == null || c.v == null ? "" : String(c.v).trim());

/** ไอคอนหัวคอลัมน์/หัวแถวตามที่มา — ชีตแรก (ข้อมูลที่เปิด) เท่านั้น · แม่แบบ/ไฟล์ของผู้ใช้ไม่มีไอคอน (ระบบแม่แบบล็อกเอง) */
export function useSourceMarks(info: SourceInfo | null, sh: Sheet | null, si: number, cols: number) {
  const { L } = useI18n();
  const T = (t: T3) => L(t.th, t.en, t.zh);
  const on = !!info && !!sh && (info.kind === "snapshot" || info.kind === "editable-fields") && (info.kind === "editable-fields" ? sh.name === info.fields?.sheet : si === 0);
  const map = useMemo(() => {
    if (!on || !sh || !info) return null;
    const head = new Map<string, number[]>();
    const n = Math.min(cols, 400);
    const hasHead = new Set<number>();
    for (let c = 0; c < n; c++) { const t = txt(sh.cells[addr(0, c)]); if (!t) continue; hasHead.add(c); const k = norm(t); head.set(k, [...(head.get(k) ?? []), c]); }
    const one = (label: string) => { const x = head.get(norm(label)); return x && x.length === 1 ? x[0] : null; };
    const editable = new Map<number, string>();
    let billCol: number | null = null;
    if (info.kind === "editable-fields" && info.fields) {
      billCol = one(info.fields.bill_label);
      for (const f of info.fields.fields) { const c = one(f.label); if (c != null) editable.set(c, f.label); }
    }
    return { hasHead, editable, billCol };
  }, [on, sh?.cells, info, cols]); // eslint-disable-line react-hooks/exhaustive-deps

  const col = (c: number): React.ReactNode => {
    if (!map || !info || !map.hasHead.has(c)) return null;
    if (map.editable.has(c)) return <span data-guide="sheet-src-col-edit" title={L("คอลัมน์นี้นำกลับเข้าระบบได้ (ตามสิทธิ์รายบิล)", "This column can be applied back (per-bill rights)", "此列可应用回系统（按账单权限）")} className="absolute left-1 top-[5px] text-emerald-300"><PencilLine size={11} strokeWidth={2.5} /></span>;
    const why = info.kind === "editable-fields" ? LOCK_TEXT.core : info.why;
    return <span data-guide={c === 0 ? "sheet-src-col-lock" : undefined} title={`${T(why)}${info.kind === "snapshot" ? ` · ${L("แก้ในชีตได้ แต่ไม่กระทบระบบ", "edits stay in this sheet", "修改仅在表内")}` : ""}`} className="absolute left-1 top-[5px] text-white/55"><Lock size={10} strokeWidth={2.5} /></span>;
  };
  const colTone = (c: number): string => (map?.editable.has(c) ? "!bg-emerald-700" : "");
  const row = (r: number): React.ReactNode => {
    if (!map || !info || info.kind !== "editable-fields" || !info.fields || r < 1 || map.billCol == null || !sh) return null;
    const no = txt(sh.cells[addr(r, map.billCol)]);
    let code: LockCode | null;
    if (!no) return null;
    if (!(no in info.fields.bills)) { const any = [...map.editable.keys()].some((c) => txt(sh.cells[addr(r, c)])); if (!any) return null; code = "not_in_snapshot"; }
    else code = info.fields.bills[no];
    if (!code) return null;
    return <span data-guide="sheet-src-row-lock" title={T(LOCK_TEXT[code])} className={`absolute left-0.5 top-1/2 -translate-y-1/2 ${code === "not_in_snapshot" ? "text-danger" : "text-amber-600 dark:text-amber-400"}`}><Lock size={9} strokeWidth={2.5} /></span>;
  };
  return { col, colTone, row, active: !!map };
}

const fmtAt = (iso: string, locale: string) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; };

/** แถบที่มา + โหมด (ใต้หัวไฟล์) */
export function SourceBanner({ info, sheetId, canApply, onApplied, saveFirst }: { info: SourceInfo | null; sheetId: string; canApply: boolean; onApplied?: () => void; saveFirst?: () => Promise<unknown> | void }) {
  const { L, locale } = useI18n();
  const T = (t: T3) => L(t.th, t.en, t.zh);
  const [open, setOpen] = useState(false);
  if (!info || info.kind === "free") return null;
  const tone = info.kind === "template" ? "border-emerald-500/30 bg-emerald-500/[0.07]" : info.kind === "editable-fields" ? "border-sky-500/30 bg-sky-500/[0.07]" : "border-amber-500/30 bg-amber-500/[0.08]";
  const badge = info.kind === "template" ? "bg-emerald-600 text-white" : info.kind === "editable-fields" ? "bg-sky-600 text-white" : "bg-amber-500 text-[#3b2a00]";
  const Icon = info.kind === "template" ? ShieldCheck : info.kind === "editable-fields" ? PencilLine : Camera;
  const f = info.fields;
  const locked = f ? Object.values(f.bills).filter(Boolean).length : 0;
  return (
    <div data-guide="sheet-source-banner" className={`rounded-xl border px-3 py-1.5 text-[12px] flex flex-wrap items-center gap-x-2 gap-y-1 ${tone}`}>
      <Icon size={14} className="shrink-0 opacity-80" />
      <span className="text-muted">{L("มาจาก", "From", "来自")}:</span>
      <b className="font-semibold">{T(info.label)}</b>
      <span className="text-muted truncate max-w-[40vw]">· {info.title}</span>
      {info.kind !== "template" ? <span className="text-muted">· {L(`ภาพนิ่ง ณ ${fmtAt(info.opened_at, locale)}`, `snapshot at ${fmtAt(info.opened_at, locale)}`, `快照于 ${fmtAt(info.opened_at, locale)}`)}</span> : null}
      <span data-guide="sheet-source-mode" className={`inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold ${badge}`}>{T(MODE_TEXT[info.kind])}</span>
      {info.kind === "editable-fields" && f ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {f.fields.map((x) => <span key={x.field_id} className="inline-flex items-center gap-0.5 h-5 px-1.5 rounded-md bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-[11px]"><PencilLine size={10} />{x.label}</span>)}
          <span className="text-muted">{L(`· บิล ${formatInt(f.n)} ใบ${locked ? ` · แก้ไม่ได้ ${formatInt(locked)} ใบ (ดู 🔒 ที่หัวแถว)` : ""}`, `· ${formatInt(f.n)} bills${locked ? ` · ${formatInt(locked)} locked for you (see 🔒)` : ""}`, `· ${formatInt(f.n)} 张账单${locked ? ` · ${formatInt(locked)} 张不可改` : ""}`)}</span>
        </span>
      ) : null}
      {info.kind === "snapshot" ? <span className="text-muted inline-flex items-center gap-1"><Lock size={11} />{T(info.why)}</span> : null}
      {info.hint ? <span className="text-muted inline-flex items-center gap-1"><Info size={11} />{T(info.hint)}</span> : null}
      {info.kind === "editable-fields" && f && canApply ? (
        <Button data-guide="sheet-src-apply" size="sm" variant="primary" className="ml-auto !h-7" disabled={!f.can_any} onClick={async () => { await saveFirst?.(); setOpen(true); }}>
          <Upload size={13} />{L("นำคอลัมน์ไปใช้กับระบบ", "Apply columns to system", "将列应用到系统")}
        </Button>
      ) : null}
      {open ? <FieldsApplyDialog sheetId={sheetId} onClose={() => setOpen(false)} onApplied={() => { setOpen(false); onApplied?.(); }} /> : null}
    </div>
  );
}

type Pv = { fp: string; rows: { r: number; bill: string; field: string; cur: unknown; next: unknown; status: "change" | "same" | "error" | "locked"; msg?: string; lock?: LockCode }[]; counts: { change: number; same: number; error: number; locked: number; added_rows: number }; applyable: boolean; notes: string[] };
/** พรีวิว → นำไปใช้ (คอลัมน์ที่เพิ่มเองของยอดขาย) */
export function FieldsApplyDialog({ sheetId, onClose, onApplied }: { sheetId: string; onClose: () => void; onApplied: () => void }) {
  const { L, locale } = useI18n();
  const T = (t: T3) => L(t.th, t.en, t.zh);
  const toast = useToast();
  const [pv, setPv] = useState<Pv | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const post = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/admin/sheets/source", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, id: sheetId, lang: locale }) });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok) throw Object.assign(new Error(String(j.error ?? `HTTP ${r.status}`)), { body: j });
    return j;
  };
  const preview = useCallback(async () => { setErr(""); try { setPv((await post({ action: "preview" })) as unknown as Pv); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void preview(); }, [preview]);
  async function apply() {
    if (!pv) return;
    setBusy(true); setErr("");
    try {
      const j = await post({ action: "apply", fp: pv.fp });
      toast.push({ tone: "ok", title: L(`นำไปใช้แล้ว ${formatInt(Number(j.applied ?? 0))} ช่อง`, `Applied ${formatInt(Number(j.applied ?? 0))} cells`, `已应用 ${formatInt(Number(j.applied ?? 0))} 个单元格`) });
      onApplied();
    } catch (e) {
      const b = (e as { body?: { preview?: Pv } }).body;
      if (b?.preview) setPv(b.preview);
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }
  const show = (v: unknown) => (v == null || v === "" ? <span className="text-muted">—</span> : String(v));
  return (
    <Modal open size="lg" onClose={onClose} title={<span className="inline-flex items-center gap-2"><Upload size={16} />{L("นำคอลัมน์ที่แก้ไปใช้กับระบบ", "Apply edited columns to the system", "将已改列应用到系统")}</span>}>
      <div data-guide="sheet-src-preview" className="p-5 space-y-3 text-[13px]">
        {!pv && !err ? <div className="flex items-center gap-2 text-muted"><Loader2 size={14} className="animate-spin" />{L("กำลังเทียบกับระบบ…", "Comparing with the system…", "正在与系统比对…")}</div> : null}
        {err ? <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 text-danger px-3 py-2 flex gap-2"><XCircle size={14} className="mt-0.5 shrink-0" />{err}</div> : null}
        {pv ? (
          <>
            <div className="flex flex-wrap gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"><Check size={12} />{L(`เปลี่ยน ${pv.counts.change}`, `${pv.counts.change} changes`, `变更 ${pv.counts.change}`)}</span>
              <span className="inline-flex items-center h-6 px-2 rounded-full bg-surface2 text-muted">{L(`เหมือนเดิม ${pv.counts.same}`, `${pv.counts.same} unchanged`, `未变 ${pv.counts.same}`)}</span>
              {pv.counts.locked ? <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300"><Lock size={11} />{L(`ไม่มีสิทธิ์ ${pv.counts.locked}`, `${pv.counts.locked} not allowed`, `无权限 ${pv.counts.locked}`)}</span> : null}
              {pv.counts.added_rows ? <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-danger/15 text-danger"><AlertTriangle size={11} />{L(`แถวที่ไม่ได้มาจากข้อมูลที่เปิด ${pv.counts.added_rows}`, `${pv.counts.added_rows} rows not from the opened data`, `非来源数据行 ${pv.counts.added_rows}`)}</span> : null}
            </div>
            <div className="max-h-[46vh] overflow-auto rounded-lg border border-line">
              <table className="w-full text-[12px]">
                <thead className="sticky top-0 bg-brand text-white"><tr><th className="px-2 py-1.5 text-left">{L("แถว", "Row", "行")}</th><th className="px-2 py-1.5 text-left">{L("เลขบิล", "Bill", "单号")}</th><th className="px-2 py-1.5 text-left">{L("คอลัมน์", "Column", "列")}</th><th className="px-2 py-1.5 text-left">{L("ในระบบ", "System", "系统")}</th><th className="px-2 py-1.5 text-left">{L("ในชีต", "Sheet", "表格")}</th><th className="px-2 py-1.5 text-left">{L("ผล", "Result", "结果")}</th></tr></thead>
                <tbody>
                  {pv.rows.length ? pv.rows.map((x, i) => (
                    <tr key={i} className={`border-t border-line ${x.status === "change" ? "" : x.status === "locked" ? "bg-amber-500/[0.06]" : "bg-danger/[0.05]"}`}>
                      <td className="px-2 py-1 tnum text-muted">{x.r + 1}</td><td className="px-2 py-1 font-mono">{x.bill || "—"}</td><td className="px-2 py-1">{x.field || "—"}</td>
                      <td className="px-2 py-1">{show(x.cur)}</td><td className="px-2 py-1 font-medium">{show(x.next)}</td>
                      <td className="px-2 py-1">{x.status === "change" ? <span className="text-ok inline-flex items-center gap-1"><CheckCircle2 size={12} />{L("จะเปลี่ยน", "Will change", "将变更")}</span> : <span className={x.status === "locked" ? "text-amber-700 dark:text-amber-300" : "text-danger"}>{x.lock ? T(LOCK_TEXT[x.lock]) : x.msg}</span>}</td>
                    </tr>
                  )) : <tr><td colSpan={6} className="px-2 py-4 text-center text-muted">{L("ไม่มีอะไรเปลี่ยน", "Nothing changed", "没有变更")}</td></tr>}
                </tbody>
              </table>
            </div>
            <ul className="text-[11.5px] text-muted space-y-0.5">{pv.notes.map((n, i) => <li key={i} className="flex gap-1.5"><Info size={11} className="mt-0.5 shrink-0" />{n}</li>)}</ul>
          </>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
          <Button variant="ghost" onClick={() => { setPv(null); void preview(); }}>{L("พรีวิวใหม่", "Re-preview", "重新预览")}</Button>
          <Button data-guide="sheet-src-apply-confirm" variant="primary" disabled={!pv?.applyable || busy} onClick={() => void apply()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}{L("ยืนยันนำไปใช้", "Confirm apply", "确认应用")}</Button>
        </div>
      </div>
    </Modal>
  );
}
