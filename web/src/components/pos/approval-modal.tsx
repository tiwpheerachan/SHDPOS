"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Modal, Numpad, Select, Field, Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { employeesAtBranch, createApproval, writeAudit } from "@/lib/data/repo";
import { ROLE_LABEL } from "@/lib/permissions";
import type { ApprovalKind, Employee, EmployeeRole } from "@/lib/types";
import { nanoid } from "nanoid";
import { isLiveMode } from "@/lib/supabase/client";

const ROLE_RANK: Record<EmployeeRole, number> = {
  staff: 0, auditor: 0, supervisor: 1, manager: 2, brand_admin: 3, hq: 4, owner: 5,
};

export interface ApprovalRequestInput {
  kind: ApprovalKind;
  /** ระดับต่ำสุดที่อนุมัติได้ */
  minRole: EmployeeRole;
  branchId: string;
  requestedBy: string;
  amount?: number;
  reason?: string;
  payload?: Record<string, unknown>;
}

/**
 * กล่องขออนุมัติด้วย PIN ของหัวหน้า
 * โหมดจริง: PIN ตรวจที่เซิร์ฟเวอร์ (/api/pos/approvals) แล้วบันทึกตาราง approvals + audit log ให้ · โหมดสาธิต: ตรวจในเครื่อง
 */
export function ApprovalModal({
  request,
  onClose,
  onApproved,
}: {
  request: ApprovalRequestInput | null;
  onClose: () => void;
  /** approvalId = หลักฐานจากเซิร์ฟเวอร์ (โหมดจริง) ส่งต่อให้ checkout ตรวจซ้ำ */
  onApproved: (approver: Employee, approvalId?: string) => void;
}) {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [candidates, setCandidates] = useState<Employee[]>([]);
  const [approverId, setApproverId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!request) return;
    void employeesAtBranch(request.branchId).then((list) => {
      const eligible = list.filter((e) => ROLE_RANK[e.role] >= ROLE_RANK[request.minRole] && e.id !== request.requestedBy);
      setCandidates(eligible);
      setApproverId(eligible[0]?.id ?? "");
      setPin("");
      setError(null);
    });
  }, [request]);

  async function confirm() {
    if (!request) return;
    const approver = candidates.find((c) => c.id === approverId);
    if (!approver) return;
    if (isLiveMode()) {
      if (busy) return;
      setBusy(true); setError(null);
      try {
        const pct = Number(request.payload?.percent);
        const r = await fetch("/api/pos/approvals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          branch_id: request.branchId, approver_id: approver.id, pin, kind: request.kind, percent: Number.isFinite(pct) ? pct : null,
          amount: request.amount ?? null, reason: request.reason ?? null, payload: request.payload ?? {},
        }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.id) { setError(j.error ?? L("อนุมัติไม่สำเร็จ ลองใหม่", "Approval failed, try again", "审批失败，请重试")); setPin(""); return; }
        onApproved(approver, j.id as string);
        onClose();
      } catch {
        setError(L("ต้องต่ออินเทอร์เน็ตเพื่อตรวจ PIN", "Internet is required to verify the PIN", "需要联网验证 PIN")); setPin("");
      } finally { setBusy(false); }
      return;
    }
    if (pin !== (approver.pin ?? "1234")) {
      setError(t.login.wrongPin);
      setPin("");
      return;
    }
    const id = nanoid();
    await createApproval({
      id,
      kind: request.kind,
      status: "approved",
      branch_id: request.branchId,
      requested_by: request.requestedBy,
      approved_by: approver.id,
      payload: request.payload ?? {},
      requested_amount: request.amount ?? null,
      reason: request.reason ?? null,
      created_at: new Date().toISOString(),
      decided_at: new Date().toISOString(),
    });
    await writeAudit({
      action: request.kind === "discount" ? "discount" : request.kind,
      actor_id: approver.id,
      branch_id: request.branchId,
      ref_table: "approvals",
      ref_no: id,
      amount: request.amount ?? null,
      after_data: { requested_by: request.requestedBy, ...request.payload },
      is_offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
    });
    onApproved(approver);
    onClose();
  }

  return (
    <Modal open={Boolean(request)} onClose={onClose} title={t.approval.title} size="sm">
      {request ? (
        <div data-guide="pos-approval" className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-warn/10 border border-warn/25 px-3.5 py-3">
            <ShieldCheck size={18} className="text-warn mt-0.5 shrink-0" />
            <div className="text-xs">
              <p className="font-medium text-ink">{t.approval.required}</p>
              {request.reason ? <p className="text-muted mt-0.5">{request.reason}</p> : null}
              <p className="text-muted mt-0.5">
                {L("ต้องเป็นระดับ", "Requires role", "需要级别")} {ROLE_LABEL[request.minRole][locale]} {L("ขึ้นไป", "or higher", "及以上")}
              </p>
            </div>
          </div>

          <Field label={t.approval.approvedBy}>
            <Select value={approverId} onChange={(e) => setApproverId(e.target.value)}>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nickname ?? c.first_name} · {ROLE_LABEL[c.role][locale]}
                </option>
              ))}
            </Select>
          </Field>

          {!candidates.length ? (
            <p className="text-xs text-danger">{L("ไม่มีผู้มีสิทธิ์อนุมัติอยู่ในสาขานี้ — ต้องติดต่อ HQ", "No eligible approver at this branch — contact HQ", "本店无有权审批人员 — 请联系总部")}</p>
          ) : (
            <>
              <div className="flex justify-center gap-2.5 py-1">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < pin.length ? "bg-brand" : "bg-line"}`} />
                ))}
              </div>
              {error ? <p className="text-xs text-danger text-center">{error}</p> : null}
              <Numpad
                onDigit={(d) => d !== "." && setPin((p) => (p.length < 6 ? p + d : p))}
                onBackspace={() => setPin((p) => p.slice(0, -1))}
                onClear={() => setPin("")}
                onEnter={() => void confirm()}
                enterLabel={t.common.approve}
              />
              <Button variant="primary" className="w-full" disabled={pin.length < 4} onClick={() => void confirm()}>
                {t.common.approve}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
