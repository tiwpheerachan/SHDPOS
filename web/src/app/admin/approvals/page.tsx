"use client";
// =====================================================================
// ศูนย์อนุมัติ — โหมดจริง: งานที่รอตัดสิน (ลิงก์ไปหน้าที่ตัดสินจริง) + ประวัติอนุมัติด้วย PIN จากทุกเครื่อง (/api/admin/approvals)
//   โหมดสาธิต: คำขอในเครื่อง กดอนุมัติ/ปฏิเสธได้ในหน้านี้
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Check, X, RotateCcw, ClipboardCheck, ArrowLeftRight, ArrowRight, RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listApprovals, decideApproval, listBranches, listEmployees } from "@/lib/data/repo";
import type { ApprovalKind, ApprovalRequest, Branch, Employee } from "@/lib/types";
import { Card, CardHeader, Table, Th, Td, Badge, EmptyState, Button, Segmented } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import { visibleBranchIds } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { auditLabel } from "@/lib/audit-labels";

type LiveRow = { id: string; kind: ApprovalKind; status: ApprovalRequest["status"]; requested_amount: number | null; reason: string | null; payload: { percent?: number } | null; created_at: string; requester: string | null; approver: string | null; branch: { th: string; en: string } | null; order_no: string | null };
type Live = { waiting: { returns: number | null; counts: number | null; transfers: number | null }; rows: LiveRow[] };

export default function AdminApprovalsPage() {
  return isLiveMode() ? <LiveApprovals /> : <DemoApprovals />;
}

function LiveApprovals() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [d, setD] = useState<Live | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [days, setDays] = useState<"7" | "30" | "90">("30");
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/approvals?days=${days}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setD(j); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }, [days]);
  useEffect(() => { void load(); }, [load]);
  // null = ไม่มีสิทธิ์ตัดสินเรื่องนั้น → ไม่แสดง
  const wait = d ? [
    { n: d.waiting.returns, href: "/admin/returns", icon: <RotateCcw size={17} />, label: L("คืน/ยกเลิกบิล รออนุมัติ", "Returns / voids to approve", "待审批退货/作废") },
    { n: d.waiting.counts, href: "/admin/work?view=counts", icon: <ClipboardCheck size={17} />, label: L("ผลนับสต๊อก รอตรวจ", "Stock counts to review", "待复核盘点") },
    { n: d.waiting.transfers, href: "/admin/transfers", icon: <ArrowLeftRight size={17} />, label: L("ใบโอน รอต้นทางอนุมัติ", "Transfers to approve", "待审批调拨") },
  ].filter((x) => x.n !== null) : [];
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold flex items-center gap-2"><ShieldCheck size={18} className="text-muted" /> {t.admin.approvals}</h1>
        <Button variant="ghost" className="ml-auto !h-9" disabled={busy} onClick={() => void load()}><RefreshCw size={14} className={busy ? "animate-spin" : ""} /> {L("โหลดใหม่", "Refresh", "刷新")}</Button>
      </div>
      {err ? <p role="alert" className="rounded-xl bg-danger/10 text-danger text-sm px-3 py-2">{err}</p> : null}
      <div data-guide="ops-appr-actions" className="grid gap-3 sm:grid-cols-3">
        {wait.map((w) => (
          <Link key={w.href} href={w.href} className={`rounded-2xl border bg-surface p-4 flex items-center gap-3 hover:border-brand ${w.n ? "border-warn/40" : "border-line"}`}>
            <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${w.n ? "bg-warn/10 text-warn" : "bg-surface2 text-muted"}`}>{w.icon}</span>
            <span className="min-w-0 flex-1"><span className="block text-2xl font-semibold tnum leading-none">{w.n}</span><span className="block text-xs text-muted mt-1">{w.label}</span></span>
            <ArrowRight size={16} className="text-muted" />
          </Link>
        ))}
      </div>
      <Card>
        <CardHeader title={L("อนุมัติด้วย PIN ที่หน้าร้าน", "PIN approvals at the till", "门店 PIN 审批")}
          subtitle={L("ส่วนลดเกินสิทธิ์ · ขายสินค้าที่ยังไม่มี SKU — จากทุกเครื่อง", "Over-limit discounts · no-SKU sales — from every device", "超权限折扣 · 无 SKU 销售 — 来自所有设备")}
          right={<span data-guide="ops-appr-view" className="inline-flex"><Segmented size="sm" value={days} onChange={setDays} options={[{ value: "7" as const, label: "7D" }, { value: "30" as const, label: "30D" }, { value: "90" as const, label: "90D" }]} /></span>} />
        {d?.rows.length ? (
          <Table>
            <thead><tr>
              <Th>{t.common.date}</Th><Th>{L("ประเภท", "Type", "类型")}</Th><Th>{t.common.branch}</Th><Th>{L("ผู้ขอ", "Requested by", "申请人")}</Th><Th>{t.approval.approvedBy}</Th><Th align="right">{t.common.amount}</Th><Th>{L("ใช้กับบิล", "Used on bill", "使用单据")}</Th>
            </tr></thead>
            <tbody>{d.rows.map((r) => (
              <tr data-guide="ops-appr-row" key={r.id} className="hover:bg-surface2/60">
                <Td className="text-xs text-muted whitespace-nowrap">{new Date(r.created_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</Td>
                <Td><span className="text-xs font-medium">{auditLabel(r.kind, L)}{r.payload?.percent ? ` ${Number(r.payload.percent)}%` : ""}</span>{r.reason ? <p className="text-[10.5px] text-muted truncate max-w-[260px]" title={r.reason}>{r.reason}</p> : null}</Td>
                <Td className="text-xs truncate max-w-[160px]">{r.branch ? (locale === "th" ? r.branch.th : r.branch.en) : "—"}</Td>
                <Td className="text-xs">{r.requester ?? "—"}</Td>
                <Td className="text-xs">{r.approver ?? "—"}</Td>
                <Td align="right" className="text-xs">{r.requested_amount ? formatTHB(r.requested_amount, false) : "—"}</Td>
                <Td className="text-[11px] font-mono text-muted" >{r.order_no ?? L("ยังไม่ปิดบิล", "Not closed yet", "尚未结单")}</Td>
              </tr>))}</tbody>
          </Table>
        ) : <EmptyState icon={<ShieldCheck size={26} />} title={d ? t.common.empty : L("กำลังโหลด…", "Loading…", "加载中…")} body={L("เมื่อหัวหน้าใส่ PIN อนุมัติที่หน้าร้าน รายการจะขึ้นที่นี่", "When a supervisor approves with a PIN at the till, it shows here", "主管在门店用 PIN 审批后会显示在此")} />}
      </Card>
    </div>
  );
}

function DemoApprovals() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const { employee } = useSession();
  const [rows, setRows] = useState<ApprovalRequest[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [view, setView] = useState<"pending" | "all">("all");

  async function reload() {
    const [a, b, e] = await Promise.all([listApprovals(), listBranches(), listEmployees()]);
    setRows(a);
    setBranches(b);
    setEmployees(e);
  }

  useEffect(() => {
    void reload();
  }, []);

  const allowed = useMemo(() => visibleBranchIds(employee, branches.map((b) => b.id)), [employee, branches]);
  const visible = useMemo(
    () => rows.filter((r) => allowed.includes(r.branch_id)).filter((r) => (view === "pending" ? r.status === "pending" : true)),
    [rows, allowed, view]
  );

  const nameOf = (id?: string | null) => {
    const e = employees.find((x) => x.id === id);
    return e ? e.nickname ?? e.first_name : "—";
  };

  async function decide(id: string, ok: boolean) {
    if (!employee) return;
    await decideApproval(id, employee.id, ok);
    await reload();
    toast.push({ tone: ok ? "ok" : "warn", title: ok ? t.approval.approved : t.approval.rejected });
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <Card>
        <CardHeader
          title={t.admin.approvals}
          subtitle={L(
            "ส่วนลดเกินสิทธิ์ · ยกเลิกบิล · คืนสินค้า · ปรับสต๊อก · โอนย้าย",
            "Over-limit discount · Void order · Return · Stock adjust · Transfer",
            "超权限折扣 · 作废订单 · 退货 · 库存调整 · 调拨"
          )}
          right={
            <span data-guide="ops-appr-view" className="inline-flex"><Segmented
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "all" as const, label: t.common.all },
                { value: "pending" as const, label: t.approval.pending },
              ]}
            /></span>
          }
        />
        {visible.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t.common.date}</Th>
                <Th>{L("ประเภท", "Type", "类型")}</Th>
                <Th>{t.common.branch}</Th>
                <Th>{L("ผู้ขอ", "Requested by", "申请人")}</Th>
                <Th>{t.approval.approvedBy}</Th>
                <Th align="right">{t.common.amount}</Th>
                <Th align="center">{t.common.status}</Th>
                <Th align="right">{t.common.action}</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const b = branches.find((x) => x.id === r.branch_id);
                return (
                  <tr data-guide="ops-appr-row" key={r.id} className="hover:bg-surface2/60">
                    <Td className="text-xs text-muted">
                      {new Date(r.created_at).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </Td>
                    <Td>
                      <span className="text-xs font-medium">{r.kind}</span>
                      {r.reason ? <p className="text-[10px] text-muted truncate max-w-[220px]">{r.reason}</p> : null}
                    </Td>
                    <Td className="text-xs truncate max-w-[150px]">{b ? (locale === "th" ? b.name_th ?? b.name : b.name) : "—"}</Td>
                    <Td className="text-xs">{nameOf(r.requested_by)}</Td>
                    <Td className="text-xs">{nameOf(r.approved_by)}</Td>
                    <Td align="right" className="text-xs">{r.requested_amount ? formatTHB(r.requested_amount, false) : "—"}</Td>
                    <Td align="center">
                      <Badge tone={r.status === "approved" ? "ok" : r.status === "rejected" ? "danger" : "warn"}>
                        {r.status === "approved" ? t.approval.approved : r.status === "rejected" ? t.approval.rejected : t.approval.pending}
                      </Badge>
                    </Td>
                    <Td align="right">
                      {r.status === "pending" ? (
                        <div data-guide="ops-appr-actions" className="flex gap-1 justify-end">
                          <button onClick={() => void decide(r.id, true)} className="p-1.5 rounded-lg hover:bg-ok/10 text-ok">
                            <Check size={14} />
                          </button>
                          <button onClick={() => void decide(r.id, false)} className="p-1.5 rounded-lg hover:bg-danger/10 text-danger">
                            <X size={14} />
                          </button>
                        </div>
                      ) : null}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <EmptyState icon={<ShieldCheck size={26} />} title={t.common.empty} body={L("คำขออนุมัติจากหน้าร้านจะมาแสดงที่นี่", "Approval requests from the store will appear here", "门店的审批请求将显示在此处")} />
        )}
      </Card>
    </div>
  );
}
