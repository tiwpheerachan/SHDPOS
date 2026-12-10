"use client";
// =====================================================================
// คำเตือนจ่ายซ้ำ/ซ้อนของค่าคอม (lib/commission/overlaps) — รายการ · หน้าต่างยืนยันก่อนทำต่อ
//   ใช้: หน้ารวมค่าคอม (แผงคำเตือน) · นำชีตไปใช้ (CommissionApplyDialog) · เปิดใช้/ย้อนแผน (หน้าแผนทั้งหมด)
//   ยืนยัน = ติ๊ก “ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ” หรือเลือก “ให้แผนนี้แทนที่รายการที่ซ้ำ” (เซิร์ฟเวอร์ตรวจซ้ำและบันทึกการยืนยัน)
// =====================================================================
import { useState } from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import type { Overlap } from "@/lib/commission/overlaps";

export function OverlapList({ items, onPick, max = 50 }: { items: Overlap[]; onPick?: (o: Overlap) => void; max?: number }) {
  const { L } = useI18n();
  const kindL = (k: Overlap["kind"]) => ({ plan_overlap: L("แผนซ้อนกัน", "Plans overlap", "计划重叠"), cross_brand: L("ข้ามแบรนด์", "Cross-brand", "跨品牌"), legacy_overlap: L("ซ้อนกับกฎเดิม", "Legacy rule", "旧规则"), split_over_100: L("ส่วนแบ่งเกิน 100%", "Splits > 100%", "分配超 100%"), branch_dup: L("สาขาซ้ำ", "Branch twice", "门店重复"), brand_plus_sku: L("เจาะจงสุดชนะ", "Most specific wins", "最具体优先"), double_pay: L("จ่ายซ้ำ (ยอดจริง)", "Paid twice (actual)", "实际重复"), same_person_two_lines: L("คนเดียวได้ 2 ทาง", "Same person twice", "同人多重"), unassigned: L("ไม่มีผู้รับ", "Unassigned", "无人领取"), lark_unmapped: L("คนขาย Lark", "Lark sellers", "Lark 销售员") } as Record<string, string>)[k] ?? k;
  return (
    <ul className="divide-y divide-line" data-guide="commission-warnings-list">
      {items.slice(0, max).map((o) => (
        <li key={o.id} className="py-1.5 flex items-start gap-2 text-[12.5px]">
          {o.level === "error" ? <ShieldAlert size={14} className="mt-0.5 shrink-0 text-danger" /> : o.level === "warn" ? <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" /> : <Info size={14} className="mt-0.5 shrink-0 text-muted" />}
          <span className="min-w-0 flex-1">
            <span className={`mr-1.5 inline-flex h-5 px-1.5 rounded-full text-[10.5px] items-center ${o.level === "error" ? "bg-danger/15 text-danger" : o.level === "warn" ? "bg-warn/15 text-warn" : "bg-surface2 text-muted"}`}>{kindL(o.kind)}</span>
            {L(o.text.th, o.text.en, o.text.zh)}
            {o.plans.length ? <span className="ml-1 text-[11px] text-muted" translate="no">{o.plans.map((c) => (onPick ? <button key={c} type="button" onClick={() => onPick(o)} className="ml-1 underline hover:text-brand">{c}</button> : <span key={c} className="ml-1">{c}</span>))}</span> : null}
          </span>
          {o.amount != null ? <b className={`tnum shrink-0 ${o.kind === "double_pay" || o.kind === "plan_overlap" || o.kind === "cross_brand" ? "text-danger" : ""}`}>{o.kind === "plan_overlap" || o.kind === "cross_brand" ? L("จ่ายเกิน ~", "extra ~", "多付 ~") : ""}฿{formatTHB(o.amount, false)}</b> : null}
        </li>))}
      {items.length > max ? <li className="py-1.5 text-[11.5px] text-muted">{L(`และอีก ${items.length - max} ข้อ`, `and ${items.length - max} more`, `还有 ${items.length - max} 条`)}</li> : null}
    </ul>
  );
}

/** ยืนยันก่อนทำต่อเมื่อมีจ่ายซ้ำ — ติ๊กยืนยัน หรือ (ถ้ามี onExclusive) ให้แผนนี้แทนที่ */
export function OverlapConfirmModal({ items, title, onConfirm, onExclusive, onClose, busy }: { items: Overlap[]; title: string; onConfirm: () => void; onExclusive?: () => void; onClose: () => void; busy?: boolean }) {
  const { L } = useI18n();
  const [ack, setAck] = useState(false), [mode, setMode] = useState<"ack" | "exclusive">("ack");
  const extra = items.reduce((a, o) => a + (o.amount ?? 0), 0);
  return (
    <Modal open size="lg" onClose={onClose} title={<span className="inline-flex items-center gap-2"><AlertTriangle size={16} className="text-warn" />{title}</span>}
      footer={<div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        <Button variant="primary" data-guide="commission-overlap-continue" loading={busy} disabled={mode === "ack" && !ack} onClick={() => (mode === "exclusive" && onExclusive ? onExclusive() : onConfirm())}>{L("ทำต่อ", "Continue", "继续")}</Button></div>}>
      <div className="space-y-3 text-sm" data-guide="commission-overlap-confirm">
        <p className="text-[12.5px]">{L(`พบค่าคอมที่อาจจ่ายซ้ำ ${items.length} จุด${extra ? ` · ประเมินจากยอดจริงรอบเต็มล่าสุด จ่ายเกินราว ฿${formatTHB(extra, false)}` : ""}`, `${items.length} possible double payment(s)${extra ? ` · about ฿${formatTHB(extra, false)} extra on the last full period` : ""}`, `发现 ${items.length} 处可能重复计佣`)}</p>
        <div className="rounded-xl border border-warn/40 bg-warn/5 px-3"><OverlapList items={items} /></div>
        <label className="flex items-start gap-2 cursor-pointer"><input type="radio" checked={mode === "ack"} onChange={() => setMode("ack")} className="mt-1" />
          <span><label className="inline-flex items-center gap-2 font-medium"><input type="checkbox" data-guide="commission-overlap-ack" checked={ack} onChange={(e) => { setAck(e.target.checked); setMode("ack"); }} />{L("ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ", "I confirm the double payment is intended", "确认重复计佣是有意的")}</label>
            <span className="block text-[11.5px] text-muted">{L("บันทึกชื่อผู้ยืนยันและรายการที่ซ้ำไว้ในประวัติ", "Your confirmation and the overlaps are recorded in the history", "确认人和重叠项会记录在历史中")}</span></span></label>
        {onExclusive ? <label className="flex items-start gap-2 cursor-pointer"><input type="radio" data-guide="commission-overlap-exclusive" checked={mode === "exclusive"} onChange={() => setMode("exclusive")} className="mt-1" />
          <span><b className="font-medium">{L("ให้แผนนี้แทนที่รายการที่ซ้ำ", "Make this plan replace the overlapping ones", "让此计划替代重叠项")}</b><span className="block text-[11.5px] text-muted">{L("ปิดรอบแผนเดิมที่ซ้อน (เป็นรุ่นใหม่ ย้อนได้) · กฎแบบเดิมต้องปิดเองที่หน้ากฎเดิม", "Closes the overlapping existing plans (new version, revertible) · legacy rules must be turned off on their page", "关闭重叠的旧计划（新版本，可撤销）")}</span></span></label> : null}
      </div>
    </Modal>
  );
}
