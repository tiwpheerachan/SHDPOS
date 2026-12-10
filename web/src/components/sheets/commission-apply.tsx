"use client";
// =====================================================================
// นำชีตแม่แบบ "แผนค่าคอมมิชชัน" ไปใช้ — เซิร์ฟเวอร์อ่านไฟล์ที่บันทึกแล้วเอง ตรวจซ้ำทั้งหมด (สิทธิ์ commission.manage + แบรนด์) แล้วสร้างแผนรุ่นใหม่ (0154)
//   แสดง: แผนที่จะสร้าง/อัปเดต/เท่าเดิม · เหตุผล (บันทึกในประวัติ) · ผลลัพธ์ + ลิงก์ไปหน้าค่าคอม · ย้อนได้ทั้งชุดที่หน้าค่าคอม
// =====================================================================
import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { OverlapList } from "@/components/admin/commission-overlap";
import type { Overlap } from "@/lib/commission/overlaps";

type Check = { overlaps?: Overlap[]; needs_ack?: string[]; plans: { code: string; name: string; action: "create" | "update" | "same"; from_version: number | null; brand: string | null; owner: string; lines: number; splits: number }[]; errors: number; warnings: number; messages: { level: string; text: string }[] };
type Result = { batch_id: string | null; items: { code: string; name: string; from_version: number | null; to_version: number }[]; unchanged: string[] };

export function CommissionApplyDialog({ sheetId, onClose }: { sheetId: string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const [chk, setChk] = useState<Check | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(""), [res, setRes] = useState<Result | null>(null);
  // จ่ายซ้ำ/ซ้อน: ต้องติ๊กยืนยัน หรือเลือกให้แผนนี้แทนที่ (เซิร์ฟเวอร์ตรวจซ้ำ + บันทึก)
  const [ack, setAck] = useState(false), [exclusive, setExclusive] = useState(false), [needAck, setNeedAck] = useState<Overlap[]>([]);
  useEffect(() => {
    let alive = true;
    void fetch("/api/admin/commission/plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check_sheet", id: sheetId, lang: locale }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) { setChk(j); setNeedAck(((j as Check).overlaps ?? []).filter((o) => (j as Check).needs_ack?.includes(o.id))); } }).catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [sheetId, locale]);
  async function apply() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/admin/commission/plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "apply_sheet", id: sheetId, reason, lang: locale, ack_overlap: ack, exclusive }) });
      const j = await r.json();
      if (r.status === 409 && j.needs_ack) { setNeedAck(j.overlaps ?? []); throw Error(j.error); }
      if (!r.ok) throw Error(j.error);
      setRes(j as Result);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const changes = chk?.plans.filter((p) => p.action !== "same").length ?? 0;
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2"><Upload size={16} />{L("นำแผนค่าคอมไปใช้", "Apply commission plans", "应用佣金计划")}</span>}
      footer={<div className="flex w-full items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">{L("เซิร์ฟเวอร์ตรวจซ้ำทุกครั้ง · เก็บรุ่นเดิมไว้ ย้อนได้ที่หน้าค่าคอม", "Re-checked on the server · previous versions kept, revert on the commission page", "服务器再次校验 · 保留旧版本，可在佣金页撤销")}</span>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
          {!res ? <Button variant="primary" data-guide="commission-apply-confirm" loading={busy} disabled={!chk || chk.errors > 0 || !changes || reason.trim().length < 3 || (needAck.length > 0 && !ack && !exclusive)} onClick={() => void apply()}>{L(`ยืนยันนำไปใช้ ${changes} แผน`, `Apply ${changes} plan(s)`, `确认应用 ${changes} 个计划`)}</Button> : null}
        </div></div>}>
      <div className="space-y-3 text-sm">
        {!chk && !err ? <p className="text-muted inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("กำลังตรวจ…", "Checking…", "检查中…")}</p> : null}
        {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
        {chk && !res ? <>
          {chk.errors ? <p className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger inline-flex gap-1.5"><XCircle size={14} className="mt-0.5 shrink-0" />{L(`มีข้อผิด ${chk.errors} จุด — แก้ในชีตก่อน (ดูแผง “ปัญหา”)`, `${chk.errors} error(s) — fix them in the sheet first (Issues panel)`, `有 ${chk.errors} 个错误 — 请先在表中修正`)}</p> : null}
          <div className="rounded-xl border border-line divide-y divide-line">
            {chk.plans.map((p) => (
              <div key={p.code} className="px-3 py-2 flex flex-wrap items-center gap-2">
                <span className={`h-5 px-1.5 rounded-full text-[10.5px] font-semibold inline-flex items-center ${p.action === "create" ? "bg-ok/15 text-ok" : p.action === "update" ? "bg-brand/15 text-brand" : "bg-surface2 text-muted"}`}>
                  {p.action === "create" ? L("แผนใหม่", "New", "新建") : p.action === "update" ? L(`รุ่น ${p.from_version} → ${(p.from_version ?? 0) + 1}`, `v${p.from_version} → v${(p.from_version ?? 0) + 1}`, `v${p.from_version} → v${(p.from_version ?? 0) + 1}`) : L("เท่าเดิม", "Unchanged", "不变")}</span>
                <b className="font-mono text-[12px]" translate="no">{p.code}</b><span className="truncate">{p.name}</span>
                <span className="ml-auto text-[11.5px] text-muted">{p.brand ?? "—"} · {L("ผู้รับผิดชอบ", "Owner", "负责人")} {p.owner} · {p.lines} {L("รายการ", "lines", "条目")} · {p.splits} {L("ส่วนแบ่ง", "splits", "分配")}</span>
              </div>))}
            {!chk.plans.length ? <p className="px-3 py-3 text-muted">{L("ยังไม่มีแผนที่สมบูรณ์ในชีต", "No complete plan in the sheet yet", "表中暂无完整计划")}</p> : null}
          </div>
          {chk.overlaps?.length ? <div className={`rounded-xl border px-3 py-1 ${needAck.length ? "border-warn/50 bg-warn/5" : "border-line"}`} data-guide="commission-apply-overlaps">
            <p className="text-[12.5px] font-semibold pt-1">{needAck.length ? L(`ค่าคอมที่อาจจ่ายซ้ำ ${needAck.length} จุด — ต้องยืนยันก่อนนำไปใช้`, `${needAck.length} possible double payment(s) — confirm before applying`, `${needAck.length} 处可能重复计佣 — 需确认`) : L("ข้อสังเกตเรื่องการซ้อน (ไม่ต้องยืนยัน)", "Overlap notes (no confirmation needed)", "重叠提示")}</p>
            <OverlapList items={chk.overlaps} />
            {needAck.length ? <div className="py-2 space-y-1.5 border-t border-line">
              <label className="flex items-center gap-2 text-[12.5px] font-medium"><input type="checkbox" data-guide="commission-overlap-ack" checked={ack} onChange={(e) => { setAck(e.target.checked); if (e.target.checked) setExclusive(false); }} />{L("ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ", "I confirm the double payment is intended", "确认重复计佣是有意的")}</label>
              <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" data-guide="commission-overlap-exclusive" checked={exclusive} onChange={(e) => { setExclusive(e.target.checked); if (e.target.checked) setAck(false); }} />{L("ให้แผนนี้แทนที่รายการที่ซ้ำ (ปิดรอบแผนเดิมที่ซ้อน · ย้อนได้)", "Make these plans replace the overlapping ones (close them · revertible)", "让此计划替代重叠项")}</label>
            </div> : null}
          </div> : null}
          {chk.warnings ? <p className="text-[12px] text-warn">{L(`มีคำเตือน ${chk.warnings} ข้อ — ตรวจในพรีวิว/แผงปัญหาแล้ว`, `${chk.warnings} warning(s) — reviewed in preview/issues`, `${chk.warnings} 条警告`)}</p> : null}
          <label className="block"><span className="text-[12px] text-muted">{L("เหตุผล / ที่มาของการเปลี่ยน (บันทึกในประวัติแผน)", "Reason / source of the change (kept in plan history)", "变更原因（记录在计划历史）")} *</span>
            <input data-guide="commission-apply-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="input w-full" placeholder={L("เช่น เป้า ธ.ค. ตามประชุมทีมขาย 8/12", "e.g. December targets per sales meeting 8/12", "如：12月目标（销售会议）")} /></label>
        </> : null}
        {res ? <div className="space-y-2">
          <p className="rounded-xl border border-ok/30 bg-ok/5 px-3 py-2 text-[12.5px] text-ok inline-flex gap-1.5 w-full"><CheckCircle2 size={14} className="mt-0.5 shrink-0" />{L(`นำไปใช้แล้ว ${res.items.length} แผน${res.unchanged.length ? ` · เท่าเดิม ${res.unchanged.length}` : ""}`, `Applied ${res.items.length} plan(s)${res.unchanged.length ? ` · ${res.unchanged.length} unchanged` : ""}`, `已应用 ${res.items.length} 个计划`)}</p>
          {res.items.map((x) => <a key={x.code} href={`/admin/commission?plan=${encodeURIComponent(x.code)}`} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 hover:bg-surface2"><b className="font-mono text-[12px]">{x.code}</b><span className="truncate">{x.name}</span><span className="ml-auto text-[11.5px] text-muted">{x.from_version ? `v${x.from_version} → ` : ""}v{x.to_version}</span><ExternalLink size={12} /></a>)}
        </div> : null}
      </div>
    </Modal>
  );
}
