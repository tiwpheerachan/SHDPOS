"use client";
// =====================================================================
// ยืนยัน "นำไปใช้กับระบบ" ของแม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์ (ผลนับสต๊อก · สินค้าในแคมเปญ · ข้อมูลสินค้าหลายรายการ)
//   เปิดจากพรีวิวที่สด + ไม่มีข้อผิดเท่านั้น → POST /api/admin/sheets/apply (เซิร์ฟเวอร์พรีวิวซ้ำ แล้วเรียกเส้นทางเดิมของระบบ)
//   ตัวเลือก: ส่งตรวจรอบนับ (ไม่อนุมัติ) · ยืนยันการเอาสินค้าออกจากแคมเปญ · เหตุผล (ข้อมูลสินค้า)
//   ผลรายแถว (สำเร็จ/ไม่สำเร็จ + เหตุผล) → "ตรวจผลเทียบพรีวิว" (อ่านระบบอีกครั้ง ตรงตามพรีวิว n/n)
// =====================================================================
import { useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Info, ShieldCheck, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { formatInt } from "@/lib/money";
import { useToast } from "@/components/toast-host";
import type { Preview } from "@/lib/server/sheet-preview";

type Result = { ok: boolean; partial: boolean; message: string; rows_applied: number; rows: { sku: string; ok: boolean; error?: string }[]; apply_id: number | null };

export function SystemApplyDialog({ sheetId, pv, templateName, onClose, onApplied }: { sheetId: string; pv: Preview; templateName: string; onClose: () => void; onApplied: (pv: Preview) => void }) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const o = pv.apply_opts ?? {};
  const [submit, setSubmit] = useState(false), [confirmRm, setConfirmRm] = useState(false), [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [res, setRes] = useState<{ result: Result; preview: Preview } | null>(null);
  const removeN = o.confirm_remove ?? 0;
  const ready = (!removeN || confirmRm) && (!o.needs_reason || reason.trim().length >= 3);

  async function go() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/admin/sheets/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "apply", id: sheetId, fp: pv.fp, lang: locale, submit, confirm_remove: confirmRm, reason: reason.trim() || undefined }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
      setRes(j);
      toast.push({ tone: j.result.ok ? "ok" : "warn", title: j.result.message });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  const failed = res?.result.rows.filter((x) => !x.ok) ?? [];
  return (
    <Modal open onClose={() => !busy && onClose()} size="lg" title={<span className="inline-flex items-center gap-2"><Upload size={16} />{L("นำไปใช้กับระบบ", "Apply to system", "应用到系统")} · {templateName}</span>}
      footer={<div className="flex w-full items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">{L("ผ่านสิทธิ์ ตัวตรวจ และประวัติของระบบปลายทางเดิมทุกครั้ง", "Always goes through the target system's own permissions, checks and audit", "始终经过目标系统的权限、校验与审计")}</span>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>{res ? L("ปิด", "Close", "关闭") : L("ยกเลิก", "Cancel", "取消")}</Button>
          {res ? <Button variant="primary" data-guide="sheet-sysapply-reconcile" onClick={() => onApplied(res.preview)}><ShieldCheck size={14} />{L("ตรวจผลเทียบพรีวิว", "Check against preview", "与预览核对")}</Button>
            : <Button variant="primary" loading={busy} disabled={!ready} data-guide="sheet-sysapply-confirm" onClick={() => void go()}><Check size={14} />{L(`ยืนยันนำไปใช้ ${formatInt(pv.stats.changed)} รายการ`, `Confirm ${formatInt(pv.stats.changed)} change(s)`, `确认应用 ${formatInt(pv.stats.changed)} 项`)}</Button>}
        </div></div>}>
      <div className="space-y-3 text-sm" data-guide="sheet-sysapply-dialog">
        {!res ? <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[[L("จะเปลี่ยน", "Will change", "将变更"), pv.stats.changed - pv.stats.remove, "text-ok"], [L("เอาออก", "Removed", "移除"), pv.stats.remove, pv.stats.remove ? "text-danger" : "text-muted"], [L("ไม่เปลี่ยน", "Unchanged", "不变"), pv.stats.rows - pv.stats.changed - pv.stats.error, "text-muted"]].map(([a, n, cls]) => (
              <div key={String(a)} className="rounded-xl border border-line py-2"><b className={`block text-[18px] tnum ${cls}`}>{formatInt(Math.max(0, Number(n)))}</b><span className="text-[11px] text-muted">{a}</span></div>))}
          </div>
          {pv.template === "stock_count" ? (
            <div className="rounded-xl border border-line p-3 space-y-2" data-guide="sheet-sysapply-count">
              <p className="text-[12.5px] inline-flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0 text-brand" />{L("บันทึกผลนับเข้ารอบนับ — ผู้นับในระบบจะเป็นชื่อคุณ · รูปหลักฐานยังแนบที่หน้านับ · การอนุมัติและปรับสต๊อกทำที่หน้านับสต๊อกโดยผู้มีสิทธิ์อนุมัติเท่านั้น", "Saves counts into the count session — you are recorded as the counter · photos stay in the count screen · approval and stock adjustment only in the count screen by an approver", "保存到盘点 — 盘点人记录为您 · 照片在盘点页 · 审批与调整仅在盘点页")}</p>
              <label className={`flex items-start gap-2 text-[12.5px] ${o.submit?.available ? "" : "opacity-60"}`}>
                <input type="checkbox" className="mt-0.5" checked={submit} disabled={!o.submit?.available} onChange={(e) => setSubmit(e.target.checked)} />
                <span><b>{L("ส่งตรวจหลังบันทึก", "Submit for review after saving", "保存后提交审核")}</b><span className="block text-muted text-[11.5px]">{L("ระบบคิดผลต่างและสั่งนับซ้ำตามเกณฑ์ของตารางนับ · ส่งแล้วแก้ผลนับไม่ได้", "The system computes variances and may require a recount per the plan's thresholds · counts lock after submitting", "系统计算差异并按阈值要求复盘 · 提交后不可修改")}</span>
                  {o.submit && !o.submit.available ? o.submit.blockers.map((x) => <span key={x} className="block text-warn text-[11.5px]">{x}</span>) : null}</span>
              </label>
            </div>) : null}
          {removeN ? (
            <label className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/5 p-3 text-[12.5px]" data-guide="sheet-sysapply-remove">
              <input type="checkbox" className="mt-0.5" checked={confirmRm} onChange={(e) => setConfirmRm(e.target.checked)} />
              <span><b className="text-danger">{L(`ยืนยันเอาสินค้าออกจากแคมเปญ ${removeN} รายการ`, `Confirm removing ${removeN} product(s) from the campaign`, `确认从活动移除 ${removeN} 项`)}</b><span className="block text-muted text-[11.5px]">{L("รายการที่อยู่ในแคมเปญแต่ไม่อยู่ในชีต · ย้อนได้ที่ประวัติ › การนำไปใช้", "Items in the campaign but not in the sheet · undo from History › Applies", "活动中有但表格中没有 · 可在历史中撤销")}</span></span>
            </label>) : null}
          {o.needs_reason ? (
            <label className="block" data-guide="sheet-sysapply-reason"><span className="text-[12px] text-muted">{L("เหตุผล (บันทึกในประวัติของสินค้า) *", "Reason (kept in the product history) *", "原因（记录在商品历史）*")}</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="input w-full" placeholder={L("เช่น เปิดขายสินค้าล็อตใหม่ ธ.ค.", "e.g. activate the December lot", "如：上架12月新批次")} /></label>) : null}
          {pv.stats.warn ? <p className="text-[12px] text-warn inline-flex items-center gap-1.5"><AlertTriangle size={13} />{L(`มีคำเตือน ${pv.stats.warn} แถว (ยืนยันแล้วในหน้าพรีวิว)`, `${pv.stats.warn} warning row(s) (acknowledged in the preview)`, `${pv.stats.warn} 行警告（已确认）`)}</p> : null}
          <p className="text-[11.5px] text-muted">{L("เซิร์ฟเวอร์จะพรีวิวซ้ำจากข้อมูลล่าสุดก่อนทำจริง — ถ้าชีตหรือระบบเปลี่ยนจนผลไม่ตรง จะหยุดและให้พรีวิวใหม่", "The server re-runs the preview on the latest data first — if anything changed, it stops and asks you to refresh", "服务器会先用最新数据重新预览 — 若有变化将停止")}</p>
        </> : (
          <div className="space-y-2" data-guide="sheet-sysapply-result">
            <p className={`rounded-xl border px-3 py-2 text-[13px] inline-flex items-start gap-2 w-full ${res.result.ok ? "border-ok/40 bg-ok/10" : "border-warn/40 bg-warn/10"}`}>{res.result.ok ? <CheckCircle2 size={15} className="text-ok mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="text-warn mt-0.5 shrink-0" />}{res.result.message}</p>
            {failed.length ? <div className="rounded-xl border border-line max-h-[40vh] overflow-auto">
              <table className="w-full text-[12px]"><thead className="sticky top-0 bg-surface2 text-muted text-[11px]"><tr><th className="text-left px-2 py-1.5 font-medium">SKU</th><th className="text-left px-2 py-1.5 font-medium">{L("เหตุผลที่ไม่สำเร็จ", "Why it failed", "失败原因")}</th></tr></thead>
                <tbody className="divide-y divide-line/60">{failed.slice(0, 300).map((x, i) => <tr key={i}><td className="px-2 py-1 font-mono" translate="no"><XCircle size={11} className="inline text-danger mr-1" />{x.sku}</td><td className="px-2 py-1 text-danger">{x.error}</td></tr>)}</tbody></table>
            </div> : null}
            <p className="text-[11.5px] text-muted">{L("กด “ตรวจผลเทียบพรีวิว” เพื่ออ่านระบบอีกครั้ง · ประวัติอยู่ที่ ประวัติ › การนำไปใช้", "Press “Check against preview” to re-read the system · history is under History › Applies", "点击“与预览核对”重新读取系统")}</p>
          </div>)}
        {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      </div>
    </Modal>
  );
}
