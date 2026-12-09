"use client";
// =====================================================================
// ตรวจตามแม่แบบ — ไฟล์ที่ผูกแม่แบบ: หัวตาราง · ชนิดข้อมูล · ช่องที่ต้องกรอก · กฎในแถว · SKU ซ้ำ · SKU ไม่พบในระบบ
//   แม่แบบที่ไม่มีปลายทาง "นำไปใช้" → "ตรวจทานเท่านั้น ยังไม่นำเข้าระบบอัตโนมัติ" (ตอนนี้ทุกแม่แบบนำไปใช้ได้ — นับสต๊อก/แคมเปญ/ข้อมูลสินค้าผ่าน /api/admin/sheets/apply)
//   คลิกรายการ → ไปที่ช่องนั้น · SKU ไม่พบ ตรวจที่เซิร์ฟเวอร์ (POST sku_check · คืนเฉพาะ SKU ที่ไม่พบ)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Info, Loader2, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { resolveTemplate, templateKeys, validateAgainstTemplate, type TemplateBinding } from "@/lib/sheets/templates";
import { addr, parseAddr, type Workbook } from "@/lib/sheets/model";
import { formatInt } from "@/lib/money";

export function TemplateCheckDialog({ wb, binding, sheetId, onGoto, onApply, onClose }: { wb: Workbook; binding: TemplateBinding; sheetId: string; onGoto: (sheet: string, cell: string) => void; onApply?: () => void; onClose: () => void }) {
  const { L } = useI18n();
  const t = resolveTemplate(binding);
  const [unknown, setUnknown] = useState<Set<string> | null>(null), [skuErr, setSkuErr] = useState("");
  const keys = useMemo(() => (t ? templateKeys(wb, t, binding) : []), [wb, t, binding]);
  useEffect(() => {
    if (!keys.length) { setUnknown(new Set()); return; }
    let alive = true;
    void fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sku_check", id: sheetId, skus: keys }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setUnknown(new Set((j.unknown as string[]).map((x) => x.toUpperCase()))); })
      .catch((e) => { if (alive) { setSkuErr(e instanceof Error ? e.message : String(e)); setUnknown(new Set()); } });
    return () => { alive = false; };
  }, [keys, sheetId]);
  const res = useMemo(() => (t ? validateAgainstTemplate(wb, t, binding, { skuExists: unknown ? (s) => !unknown.has(s.toUpperCase()) : undefined }) : null), [wb, t, binding, unknown]);
  // สรุปเฉพาะแม่แบบผลนับ: แถวที่นับแล้ว / ผลต่าง (คอลัมน์ ยอดในระบบ × นับได้)
  const countStats = useMemo(() => {
    if (!t || t.id !== "stock_count") return null;
    const sh = wb.sheets.find((s) => s.name === binding.sheet); if (!sh) return null;
    const ci = t.columns.findIndex((c) => c.key === "counted"), si = t.columns.findIndex((c) => c.key === "system");
    let counted = 0, diff = 0, plus = 0, minus = 0;
    for (const [k, c] of Object.entries(sh.cells)) {
      const p = parseAddr(k); if (!p || p.c !== ci || p.r <= t.headerRow || c.v == null || c.v === "") continue;
      counted++;
      const d = Number(c.v) - Number(sh.cells[addr(p.r, si)]?.v ?? NaN);
      if (Number.isFinite(d) && d !== 0) { diff++; if (d > 0) plus += d; else minus += d; }
    }
    return { counted, diff, plus, minus };
  }, [t, wb, binding.sheet]);
  if (!t || !res) return null;
  const errors = res.issues.filter((i) => i.level === "error"), warns = res.issues.filter((i) => i.level === "warn");
  const reviewOnly = !t.apply;

  const ok = res.structureOk && !errors.length;
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2"><ClipboardCheck size={16} />{L("ตรวจตามแม่แบบ", "Check against template", "按模板检查")} · {L(t.th, t.en, t.zh)}</span>}
      footer={<div className="flex w-full items-center justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
        {onApply && !reviewOnly ? <Button variant="primary" disabled={!ok} onClick={onApply}><Upload size={14} />{L("ไปขั้นนำไปใช้กับระบบ", "Continue to apply", "继续应用")}</Button> : null}
      </div>}>
      <div className="space-y-3 text-sm" data-guide="sheet-template-check">
        {reviewOnly ? (
          <p data-guide="sheet-template-review-only" className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-[12.5px] text-ink inline-flex items-start gap-2 w-full">
            <Info size={15} className="mt-0.5 shrink-0 text-warn" />
            <span><b>{L("ตรวจทานเท่านั้น ยังไม่นำเข้าระบบอัตโนมัติ", "Review only — not imported into the system automatically", "仅供核对 — 暂不自动导入系统")}</b><br />
              <span className="text-muted">{L(t.desc.th, t.desc.en, t.desc.zh)}</span></span>
          </p>) : (
          <p className="rounded-xl border border-line bg-surface2/60 px-3 py-2 text-[12.5px] text-muted">{L("ผ่านการตรวจแล้วกด “ไปขั้นนำไปใช้กับระบบ” — เปิดพรีวิว ปัจจุบัน vs หลังแก้ และระบบตรวจซ้ำด้วยเส้นทางเดิม (เดิม → ใหม่) ก่อนยืนยันเสมอ", "When clean, continue to apply — opens the current vs after preview, and the system's own route re-checks old → new before you confirm", "通过后继续应用 — 打开预览，系统原流程在确认前复核")}</p>)}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[[L("แถวข้อมูล", "Data rows", "数据行"), res.rows, "text-ink"], [L("ผิด (ต้องแก้)", "Errors", "错误"), errors.length, errors.length ? "text-danger" : "text-ok"], [L("เตือน", "Warnings", "警告"), warns.length, warns.length ? "text-warn" : "text-muted"], [L("SKU ไม่พบ", "Unknown SKU", "未知 SKU"), unknown ? unknown.size : "…", unknown?.size ? "text-warn" : "text-muted"]].map(([a, n, cls]) => (
            <div key={String(a)} className="rounded-xl border border-line py-2"><b className={`block text-[18px] tnum ${cls}`}>{typeof n === "number" ? formatInt(n) : n}</b><span className="text-[11px] text-muted">{a}</span></div>))}
        </div>
        {countStats ? <p className="text-[12.5px] text-muted">{L(`นับแล้ว ${formatInt(countStats.counted)} รายการ · มีผลต่าง ${formatInt(countStats.diff)} รายการ (เกิน +${formatInt(countStats.plus)} / ขาด ${formatInt(countStats.minus)})`, `Counted ${formatInt(countStats.counted)} · ${formatInt(countStats.diff)} with variance (+${formatInt(countStats.plus)} / ${formatInt(countStats.minus)})`, `已盘 ${formatInt(countStats.counted)} · 差异 ${formatInt(countStats.diff)} 项`)}</p> : null}
        {skuErr ? <p className="text-[12px] text-warn">{L("ตรวจ SKU กับระบบไม่สำเร็จ", "Couldn't check SKUs", "无法检查 SKU")}: {skuErr}</p> : null}
        {unknown == null ? <p className="text-[12px] text-muted inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{L("กำลังตรวจ SKU กับระบบ…", "Checking SKUs…", "正在检查 SKU…")}</p> : null}
        {ok && !warns.length && unknown != null ? <p className="rounded-xl bg-ok/10 text-ok px-3 py-2 text-[12.5px] inline-flex items-center gap-1.5"><CheckCircle2 size={14} />{L("ข้อมูลตรงแม่แบบทั้งหมด", "Everything matches the template", "全部符合模板")}</p> : null}
        {res.issues.length ? (
          <div className="rounded-xl border border-line max-h-[44vh] overflow-auto divide-y divide-line/60">
            {res.issues.slice(0, 400).map((i, k) => (
              <button key={k} onClick={() => i.cell && onGoto(i.sheet, i.cell)} className="w-full text-left px-3 py-1.5 text-[12px] flex items-center gap-2 hover:bg-surface2">
                {i.level === "error" ? <XCircle size={12} className="text-danger shrink-0" /> : <AlertTriangle size={12} className="text-warn shrink-0" />}
                <span className="font-mono text-muted w-14 shrink-0" translate="no">{i.cell || "—"}</span>
                <span className="min-w-0 truncate">{L(i.msg.th, i.msg.en, i.msg.zh)}</span>
              </button>))}
            {res.issues.length > 400 ? <p className="px-3 py-1.5 text-[11.5px] text-muted">{L(`…และอีก ${res.issues.length - 400} รายการ`, `…and ${res.issues.length - 400} more`, `…还有 ${res.issues.length - 400} 项`)}</p> : null}
          </div>) : null}
      </div>
    </Modal>
  );
}
