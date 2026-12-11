"use client";
// =====================================================================
// /admin/tax-requests — คิว "คำขอใบกำกับภาษี" (0168) · สิทธิ์ taxinv.manage
//   หน้าร้านรับคำขอ → ฝ่ายบัญชีออกใบจริงในระบบบัญชี (นอก POS) → บันทึกเลขที่/วันที่/อีเมลที่ส่ง + แนบ PDF กลับมาที่นี่
//   สถานะ: ใหม่ → กำลังดำเนินการ → ออกแล้ว/ส่งแล้ว · ยกเลิก (ต้องมีเหตุผล) · ทุกการเปลี่ยนเก็บประวัติ
//   กำหนดส่ง 15 วันทำการ (ไม่นับ ส-อา + วันหยุดในแท็บ "วันหยุด") · คัดลอก/ส่งออก Excel ตามแบบฟอร์มบัญชี
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, RefreshCw, Copy, Download, PlayCircle, CheckCircle2, XCircle, Paperclip, ExternalLink, CalendarDays, Trash2, Plus, Settings2, History, AlertTriangle, Clock } from "lucide-react";
import { Badge, Button, Card, Drawer, DetailRow, EmptyState, Input, Segmented } from "@/components/ui";
import { XTable, type XCol } from "@/components/admin/xtable";
import type { CtxItem } from "@/components/admin/xgrid";
import { OrderTraceButton } from "@/components/order-trace";
import { TAX_RULES } from "@/components/tax-request";
import { useL } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatTHB } from "@/lib/money";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { useToast } from "@/components/toast-host";
import { accountingText, businessDaysBetween, fmtDmy, parseDmy, slaState, type SlaState, type TaxReqStatus } from "@/lib/tax-request";

type Req = {
  id: string; status: TaxReqStatus; source: string; order_no: string; client_uuid: string | null; branch_name: string; store_name: string; platform: string;
  buyer: { name: string; buyer_type: string | null; tax_id: string; branch_no: string; address: string; phone: string | null };
  email: string | null; order_date: string | null; bill_date: string | null; request_deadline: string | null; due_date: string | null; is_late: boolean; late_reason: string | null;
  note: string | null; amount_total: number; amount_vat: number; requested_by: string | null; external_invoice_no: string | null; issued_date: string | null;
  sent_to_email: string | null; has_file: boolean; file_name: string | null; cancel_reason: string | null; created_at: string; updated_at: string; version: number;
};
type Holiday = { date: string; name_th: string; name_en: string | null; is_active: boolean };
type Data = { requests: Req[]; holidays: Holiday[]; late_mode: "warn" | "block"; today: string; pii: { tax: boolean; phone: boolean; email: boolean } };
type Hist = { id: string; action: string; actor: string | null; note: string | null; created_at: string; diff: { field: string; from: unknown; to: unknown }[] };

const ACTIVE = new Set(["pending", "in_progress"]);

export default function TaxRequestsPage() {
  const L = useL();
  const { employee } = useSession();
  const toast = useToast();
  const allowed = can(employee, "taxinv.manage");
  const [data, setData] = useState<Data | null>(null), [err, setErr] = useState(""), [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"queue" | "holidays" | "settings">("queue");
  const [show, setShow] = useState<"active" | "issued" | "cancelled" | "all">("active");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const r = await fetch("/api/admin/tax-requests", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setData(j);
    } catch (e) { setErr(e instanceof Error ? e.message : "error"); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (allowed) void load(); }, [allowed, load]);

  const hol = useMemo(() => new Set((data?.holidays ?? []).filter((h) => h.is_active).map((h) => h.date)), [data]);
  const sla = useCallback((r: Req): SlaState => slaState(r.status, r.due_date, data?.today ?? "", hol, r.issued_date), [data, hol]);
  const rows = useMemo(() => (data?.requests ?? []).filter((r) => show === "all" || (show === "active" ? ACTIVE.has(r.status) : show === "issued" ? r.status === "issued" : r.status === "cancelled" || r.status === "rejected")), [data, show]);
  const counts = useMemo(() => {
    const all = data?.requests ?? [];
    return {
      pending: all.filter((r) => r.status === "pending").length, in_progress: all.filter((r) => r.status === "in_progress").length,
      near: all.filter((r) => ACTIVE.has(r.status) && sla(r) === "near").length, overdue: all.filter((r) => ACTIVE.has(r.status) && sla(r) === "overdue").length,
      issued: all.filter((r) => r.status === "issued").length,
    };
  }, [data, sla]);

  const act = useCallback(async (body: Record<string, unknown>, okMsg: string) => {
    const r = await fetch("/api/admin/tax-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast.push({ tone: "danger", title: j.error ?? "error" }); return false; }
    toast.push({ tone: "ok", title: okMsg }); await load(); return true;
  }, [load, toast]);

  const statusLabel = (s: string) => ({ pending: L("ใหม่", "New", "新"), in_progress: L("กำลังดำเนินการ", "In progress", "处理中"), issued: L("ออกแล้ว / ส่งแล้ว", "Issued / sent", "已开具/已寄出"), cancelled: L("ยกเลิก", "Cancelled", "已取消"), rejected: L("ยกเลิก", "Cancelled", "已取消") } as Record<string, string>)[s] ?? s;
  const statusTone = (s: string) => (s === "issued" ? "ok" : s === "in_progress" ? "info" : s === "pending" ? "warn" : "neutral") as "ok" | "info" | "warn" | "neutral";
  const slaLabel = (s: SlaState) => ({ ontime: L("ทันกำหนด", "On time", "按时"), near: L("ใกล้ครบ 15 วันทำการ", "Near 15-day SLA", "临近15个工作日"), overdue: L("เกินกำหนด", "Overdue", "已逾期"), done: L("ส่งทันกำหนด", "Delivered on time", "按时寄出"), cancelled: "—" })[s];
  const slaTone = (s: SlaState) => (s === "overdue" ? "danger" : s === "near" ? "warn" : s === "cancelled" ? "neutral" : "ok") as "danger" | "warn" | "neutral" | "ok";

  const copyFor = async (r: Req) => {
    try { await navigator.clipboard.writeText(accountingText(r)); toast.push({ tone: "ok", title: L("คัดลอกข้อมูลสำหรับฝ่ายบัญชีแล้ว", "Copied for accounting", "已复制给会计") }); }
    catch { toast.push({ tone: "danger", title: L("คัดลอกไม่สำเร็จ", "Copy failed", "复制失败") }); }
  };
  const xcols: ExcelCol<Req>[] = [
    { key: "order_no", label: "เลขที่คำสั่งซื้อ/บิล", type: "bill" }, { key: "order_date", label: "วันที่สั่งซื้อ (ค.ศ.)", map: (r) => fmtDmy(r.order_date) },
    { key: "store_name", label: "ร้านค้า" }, { key: "platform", label: "แพลตฟอร์ม" },
    { key: "name", label: "ชื่อบุคคล/นิติบุคคล", map: (r) => r.buyer.name }, { key: "tax_id", label: "เลขประจำตัวผู้เสียภาษี", map: (r) => r.buyer.tax_id },
    { key: "branch", label: "สำนักงานใหญ่/สาขา", map: (r) => (r.buyer.branch_no === "00000" ? "สำนักงานใหญ่" : `สาขาที่ ${r.buyer.branch_no}`) },
    { key: "address", label: "ที่อยู่", map: (r) => r.buyer.address }, { key: "email", label: "อีเมล", map: (r) => r.email ?? "" }, { key: "phone", label: "เบอร์โทร", map: (r) => r.buyer.phone ?? "" },
    { key: "amount_total", label: "ยอดรวม", type: "money" }, { key: "amount_vat", label: "VAT", type: "money" }, { key: "note", label: "หมายเหตุ", map: (r) => r.note ?? "" },
    { key: "created_at", label: "วันที่ขอ", map: (r) => fmtDmy(r.created_at.slice(0, 10)) }, { key: "due_date", label: "กำหนดส่ง (15 วันทำการ)", map: (r) => fmtDmy(r.due_date) },
    { key: "status", label: "สถานะ", map: (r) => statusLabel(r.status) }, { key: "external_invoice_no", label: "เลขที่ใบกำกับ", map: (r) => r.external_invoice_no ?? "" },
    { key: "issued_date", label: "วันที่ออก", map: (r) => fmtDmy(r.issued_date) }, { key: "late", label: "เกินกำหนดขอ 7 วัน", map: (r) => (r.is_late ? `ใช่ — ${r.late_reason ?? ""}` : "") },
  ];

  const cols: XCol<Req>[] = [
    { key: "status", label: L("สถานะ", "Status", "状态"), width: 130, text: (r) => statusLabel(r.status), render: (r) => <Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge> },
    { key: "sla", label: L("กำหนดส่ง", "Due status", "期限状态"), width: 150, text: (r) => slaLabel(sla(r)), render: (r) => { const s = sla(r); return <span className="inline-flex items-center gap-1.5"><Badge tone={slaTone(s)}>{slaLabel(s)}</Badge>{r.is_late ? <span title={r.late_reason ?? ""} className="text-[10px] text-danger font-semibold">7d!</span> : null}</span>; } },
    { key: "order_no", label: L("บิล", "Bill", "账单"), width: 170, text: (r) => r.order_no, render: (r) => <span className="font-mono">{r.order_no}</span> },
    { key: "name", label: L("ชื่อผู้ขอ", "Name", "名称"), width: 190, text: (r) => r.buyer.name },
    { key: "tax_id", label: L("เลขผู้เสียภาษี", "Tax ID", "税号"), width: 130, text: (r) => r.buyer.tax_id, render: (r) => <span className="font-mono">{r.buyer.tax_id}</span> },
    { key: "order_date", label: L("วันสั่งซื้อ", "Order date", "下单日"), type: "date", width: 100, text: (r) => r.order_date ?? "", render: (r) => fmtDmy(r.order_date) },
    { key: "created", label: L("วันที่ขอ", "Requested", "申请日"), type: "date", width: 100, text: (r) => r.created_at.slice(0, 10), render: (r) => fmtDmy(r.created_at.slice(0, 10)) },
    { key: "due", label: L("ส่งภายใน", "Due by", "截止"), type: "date", width: 100, text: (r) => r.due_date ?? "", render: (r) => <span className="tnum">{fmtDmy(r.due_date)}</span> },
    { key: "amount", label: L("ยอดรวม", "Total", "合计"), type: "number", right: true, width: 110, text: (r) => String(r.amount_total), render: (r) => formatTHB(r.amount_total, false) },
    { key: "store", label: L("ร้านค้า", "Store", "店铺"), width: 150, text: (r) => r.store_name },
    { key: "platform", label: L("แพลตฟอร์ม", "Platform", "平台"), width: 150, text: (r) => r.platform },
    { key: "email", label: L("อีเมล", "Email", "邮箱"), width: 180, text: (r) => r.email ?? "" },
    { key: "by", label: L("ผู้รับคำขอ", "Requested by", "受理人"), width: 140, text: (r) => r.requested_by ?? "" },
    { key: "inv", label: L("เลขที่ใบกำกับ", "Invoice no.", "税票号"), width: 130, text: (r) => r.external_invoice_no ?? "", render: (r) => r.external_invoice_no ? <span className="font-mono inline-flex items-center gap-1">{r.has_file ? <Paperclip size={11} /> : null}{r.external_invoice_no}</span> : <span className="text-muted">—</span> },
  ];
  const ctx = (r: Req): CtxItem[] => [
    { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <FileText size={13} />, onClick: () => setOpenId(r.id) },
    { label: L("คัดลอกข้อมูลให้ฝ่ายบัญชี", "Copy for accounting", "复制给会计"), icon: <Copy size={13} />, onClick: () => void copyFor(r) },
    ...(r.status === "pending" ? [{ label: L("เริ่มดำเนินการ", "Mark in progress", "开始处理"), icon: <PlayCircle size={13} />, onClick: () => void act({ action: "start", id: r.id }, L("เปลี่ยนเป็นกำลังดำเนินการ", "Marked in progress", "已开始处理")) }] : []),
  ];

  if (!allowed) return <div className="p-4 sm:p-6"><EmptyState title={L("ไม่มีสิทธิ์จัดการคำขอใบกำกับภาษี", "No permission to manage tax invoice requests", "无权管理税票申请")} body={L("ขอสิทธิ์ “จัดการคิวคำขอใบกำกับภาษี” จากผู้ดูแล", "Ask an admin for “Manage tax invoice request queue”", "请向管理员申请权限")} /></div>;
  const open = data?.requests.find((r) => r.id === openId) ?? null;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold inline-flex items-center gap-2"><FileText size={18} className="text-brand" />{L("คำขอใบกำกับภาษี", "Tax invoice requests", "税票申请")}</h1>
          <p className="text-xs text-muted">{L("หน้าร้านรับคำขอ → ฝ่ายบัญชีออกใบในระบบบัญชี → บันทึกเลขที่/ไฟล์ที่นี่ · ส่งภายใน 15 วันทำการหลังวันสั่งซื้อ", "Stores take requests → accounting issues in its own system → record number/file here · deliver within 15 business days", "门店受理 → 会计在其系统开具 → 在此登记号码/文件 · 15个工作日内寄出")}</p>
        </div>
        <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "queue", label: L("คิวคำขอ", "Queue", "队列") }, { value: "holidays", label: L("วันหยุด", "Holidays", "节假日") }, { value: "settings", label: L("ตั้งค่า", "Settings", "设置") }]} />
        <Button onClick={() => void load()} loading={loading}><RefreshCw size={14} />{L("รีเฟรช", "Refresh", "刷新")}</Button>
      </div>
      {err ? <p role="alert" className="rounded-xl bg-danger/10 text-danger text-sm px-4 py-3">{err}</p> : null}
      {!data && !err ? <Card className="p-6 text-sm text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</Card> : null}

      {data && tab === "queue" ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" data-guide="taxinv-kpis">
            {([["pending", L("ใหม่", "New", "新"), counts.pending, "text-warn"], ["in_progress", L("กำลังดำเนินการ", "In progress", "处理中"), counts.in_progress, "text-info"], ["near", L("ใกล้ครบ 15 วันทำการ", "Near SLA", "临近期限"), counts.near, "text-warn"], ["overdue", L("เกินกำหนด", "Overdue", "逾期"), counts.overdue, "text-danger"], ["issued", L("ออกแล้ว", "Issued", "已开具"), counts.issued, "text-ok"]] as const).map(([k, label, n, c]) => (
              <button key={k} type="button" onClick={() => setShow(k === "issued" ? "issued" : "active")} className="rounded-xl border border-line bg-surface px-3 py-2 text-left hover:border-brand/40">
                <p className="text-[11px] text-muted">{label}</p><p className={`text-xl font-semibold tnum ${c}`}>{n}</p>
              </button>))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" value={show} onChange={setShow} options={[{ value: "active", label: L("ค้างดำเนินการ", "Open", "待处理") }, { value: "issued", label: L("ออกแล้ว", "Issued", "已开具") }, { value: "cancelled", label: L("ยกเลิก", "Cancelled", "已取消") }, { value: "all", label: L("ทั้งหมด", "All", "全部") }]} />
            <span className="ml-auto" />
            <Button data-guide="taxinv-export" onClick={() => downloadExcel(`tax-invoice-requests-${data.today}`, xcols, rows, "คำขอใบกำกับภาษี")} disabled={!rows.length}><Download size={14} />Excel</Button>
          </div>
          {data.pii.tax || data.pii.email || data.pii.phone ? <p className="text-[11px] text-muted">{L("บางช่องถูกซ่อนตามสิทธิ์ข้อมูลลูกค้าของคุณ (เลขภาษี/ที่อยู่/อีเมล/เบอร์)", "Some fields are masked by your customer-data access", "部分字段按您的客户数据权限隐藏")}</p> : null}
          <div data-guide="taxinv-queue"><XTable<Req> rows={rows} cols={cols} rowKey={(r) => r.id} onRow={(r) => setOpenId(r.id)} ctx={ctx} pageSize={200}
            actions={(r) => <>
              <button title={L("คัดลอกให้ฝ่ายบัญชี", "Copy for accounting", "复制")} onClick={() => void copyFor(r)} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><Copy size={13} /></button>
              {r.status === "pending" ? <button title={L("เริ่มดำเนินการ", "Mark in progress", "开始处理")} onClick={() => void act({ action: "start", id: r.id }, L("เปลี่ยนเป็นกำลังดำเนินการ", "Marked in progress", "已开始处理"))} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-info"><PlayCircle size={14} /></button> : null}
              {ACTIVE.has(r.status) ? <button title={L("บันทึกออกแล้ว", "Record issued", "登记已开具")} onClick={() => setOpenId(r.id)} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-ok"><CheckCircle2 size={14} /></button> : null}
            </>}
            empty={<EmptyState icon={<FileText size={28} />} title={show === "active" ? L("ไม่มีคำขอค้าง", "No open requests", "无待处理申请") : L("ไม่มีรายการ", "Nothing here", "暂无")} body={L("หน้าร้านส่งคำขอได้จาก ลิ้นชักบิล / หน้ารายการบิล / หลังชำระเงิน → “ขอใบกำกับภาษี”", "Stores submit from the bill drawer / orders list / after payment → “Request tax invoice”", "门店可在账单抽屉/订单列表/付款后提交")} />} /></div>
        </>
      ) : null}

      {data && tab === "holidays" ? <HolidaysPanel holidays={data.holidays} today={data.today} onAct={act} /> : null}
      {data && tab === "settings" ? (
        <Card className="p-4 space-y-3 max-w-2xl" data-guide="taxinv-settings">
          <p className="font-semibold inline-flex items-center gap-2"><Settings2 size={15} />{L("เมื่อลูกค้าขอเกิน 7 วัน", "When a request is past 7 days", "超过7天时")}</p>
          <Segmented value={data.late_mode} onChange={(v) => void act({ action: "policy", late_mode: v }, L("บันทึกนโยบายแล้ว", "Policy saved", "已保存"))}
            options={[{ value: "warn", label: L("เตือน + ติดธง (ต้องระบุเหตุผล)", "Warn + flag (reason required)", "提醒+标记") }, { value: "block", label: L("ไม่รับคำขอ", "Block", "禁止") }]} />
          <div className="rounded-xl bg-surface2 px-3 py-2 text-xs space-y-1"><p>{L(...TAX_RULES.delivery)}</p><p>{L(...TAX_RULES.window)}</p></div>
        </Card>
      ) : null}

      {open && data ? <RequestDrawer key={open.id + open.version} r={open} today={data.today} hol={hol} statusLabel={statusLabel} statusTone={statusTone} slaLabel={slaLabel} slaTone={slaTone} sla={sla(open)} onClose={() => setOpenId(null)} onAct={act} onCopy={() => void copyFor(open)} onReload={load} />
        : null}
    </div>
  );
}

function RequestDrawer({ r, today, hol, statusLabel, statusTone, slaLabel, slaTone, sla, onClose, onAct, onCopy, onReload }: {
  r: Req; today: string; hol: Set<string>; statusLabel: (s: string) => string; statusTone: (s: string) => "ok" | "info" | "warn" | "neutral";
  slaLabel: (s: SlaState) => string; slaTone: (s: SlaState) => "danger" | "warn" | "neutral" | "ok"; sla: SlaState;
  onClose: () => void; onAct: (b: Record<string, unknown>, ok: string) => Promise<boolean>; onCopy: () => void; onReload: () => Promise<void>;
}) {
  const L = useL();
  const toast = useToast();
  const [inv, setInv] = useState(r.external_invoice_no ?? ""), [idate, setIdate] = useState(fmtDmy(r.issued_date ?? today)), [mail, setMail] = useState(r.sent_to_email ?? r.email ?? "");
  const [reason, setReason] = useState(""), [busy, setBusy] = useState(false), [hist, setHist] = useState<Hist[] | null>(null);
  useEffect(() => { void fetch(`/api/admin/tax-requests?history=${r.id}`, { cache: "no-store" }).then((x) => x.json()).then((j) => setHist(j.history ?? [])).catch(() => setHist([])); }, [r.id, r.version]);
  const left = r.due_date ? businessDaysBetween(today, r.due_date, hol) : null;
  const cancelled = r.status === "cancelled" || r.status === "rejected";

  async function upload(file: File) {
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("id", r.id); fd.append("file", file);
      const x = await fetch("/api/admin/tax-requests/file", { method: "POST", body: fd });
      const j = await x.json();
      if (!x.ok) throw new Error(j.error);
      toast.push({ tone: "ok", title: L("แนบไฟล์แล้ว", "File attached", "已附加文件") }); await onReload();
    } catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : "error" }); } finally { setBusy(false); }
  }
  async function openFile() {
    const x = await fetch(`/api/admin/tax-requests?file=${r.id}`, { cache: "no-store" });
    const j = await x.json();
    if (x.ok) window.open(j.url, "_blank", "noopener"); else toast.push({ tone: "danger", title: j.error });
  }
  const ACTION: Record<string, string> = { created: L("สร้างคำขอ", "Created", "创建"), corrected: L("แก้ไขข้อมูล", "Corrected", "更正"), start: L("เริ่มดำเนินการ", "Started", "开始处理"), issue: L("บันทึกออกแล้ว", "Recorded issued", "登记开具"), attach: L("แนบไฟล์", "Attached file", "附加文件"), cancel: L("ยกเลิก", "Cancelled", "取消") };

  return (
    <Drawer open onClose={onClose} width="lg" title={<span className="font-mono">{r.order_no}</span>} subtitle={r.buyer.name}
      badge={<span className="inline-flex gap-1.5"><Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge><Badge tone={slaTone(sla)}>{slaLabel(sla)}</Badge></span>}
      footer={<>
        <Button onClick={onCopy}><Copy size={14} />{L("คัดลอกให้ฝ่ายบัญชี", "Copy for accounting", "复制给会计")}</Button>
        <OrderTraceButton clientUuid={r.client_uuid} orderNo={r.order_no} className="btn-soft" />
      </>}>
      <div className="p-5 space-y-4" data-guide="taxinv-detail">
        {r.is_late ? <p className="rounded-xl border border-danger/30 bg-danger/10 text-danger text-xs px-3 py-2 inline-flex gap-1.5 w-full"><AlertTriangle size={14} className="shrink-0" />{L("ขอเกินกำหนด 7 วัน", "Requested after the 7-day window", "超过7天申请")}{r.late_reason ? ` — ${r.late_reason}` : ""}</p> : null}
        {ACTIVE.has(r.status) && left !== null ? <p className={`text-xs inline-flex items-center gap-1.5 ${left < 0 ? "text-danger" : left <= 3 ? "text-warn" : "text-muted"}`}><Clock size={13} />{left < 0 ? L(`เกินกำหนดส่ง ${-left} วันทำการ`, `${-left} business day(s) overdue`, `逾期 ${-left} 个工作日`) : L(`เหลือ ${left} วันทำการ (ส่งภายใน ${fmtDmy(r.due_date)})`, `${left} business day(s) left (due ${fmtDmy(r.due_date)})`, `剩余 ${left} 个工作日`)}</p> : null}
        <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
          <DetailRow label={L("ชื่อ", "Name", "名称")}>{r.buyer.name}{r.buyer.buyer_type ? <span className="text-muted text-[11px]"> · {r.buyer.buyer_type === "company" ? L("นิติบุคคล", "Company", "法人") : L("บุคคล", "Individual", "个人")}</span> : null}</DetailRow>
          <DetailRow label={L("เลขผู้เสียภาษี", "Tax ID", "税号")}><span className="font-mono">{r.buyer.tax_id}</span></DetailRow>
          <DetailRow label={L("สำนักงานใหญ่/สาขา", "HQ / branch", "总部/分支")}>{r.buyer.branch_no === "00000" ? L("สำนักงานใหญ่", "Head office", "总部") : `${L("สาขาที่", "Branch", "分支")} ${r.buyer.branch_no}`}</DetailRow>
          <DetailRow label={L("ที่อยู่", "Address", "地址")}><span className="text-right">{r.buyer.address}</span></DetailRow>
          <DetailRow label={L("อีเมล", "Email", "邮箱")}>{r.email ?? "—"}</DetailRow>
          <DetailRow label={L("เบอร์โทร", "Phone", "电话")}>{r.buyer.phone ?? "—"}</DetailRow>
          <DetailRow label={L("วันสั่งซื้อ / วันที่บิล", "Order / bill date", "下单/账单日")}>{fmtDmy(r.order_date)}{r.bill_date && r.bill_date !== r.order_date ? <span className="text-warn text-[11px]"> · {L("บิล", "bill", "账单")} {fmtDmy(r.bill_date)}</span> : null}</DetailRow>
          <DetailRow label={L("ยอดรวม / VAT", "Total / VAT", "合计/增值税")}>{formatTHB(r.amount_total)} · {formatTHB(r.amount_vat)}</DetailRow>
          <DetailRow label={L("ร้านค้า / แพลตฟอร์ม", "Store / platform", "店铺/平台")}>{[r.store_name, r.platform].filter(Boolean).join(" · ") || "—"}</DetailRow>
          <DetailRow label={L("ผู้รับคำขอ", "Requested by", "受理人")}>{r.requested_by ?? "—"} · {fmtDmy(r.created_at.slice(0, 10))}</DetailRow>
          {r.note ? <DetailRow label={L("หมายเหตุ", "Note", "备注")}>{r.note}</DetailRow> : null}
          {r.cancel_reason ? <DetailRow label={L("เหตุผลยกเลิก", "Cancel reason", "取消原因")}>{r.cancel_reason}</DetailRow> : null}
        </div>

        {!cancelled ? (
          <section className="rounded-2xl border border-line p-4 space-y-3" data-guide="taxinv-issue">
            <p className="font-semibold text-sm">{L("ใบกำกับที่ฝ่ายบัญชีออก", "Invoice issued by accounting", "会计开具的税票")}</p>
            {r.status === "pending" ? <Button variant="soft" onClick={() => void onAct({ action: "start", id: r.id }, L("เปลี่ยนเป็นกำลังดำเนินการ", "Marked in progress", "已开始处理"))}><PlayCircle size={14} />{L("เริ่มดำเนินการ", "Mark in progress", "开始处理")}</Button> : null}
            <div className="grid sm:grid-cols-3 gap-2">
              <div><label className="label">{L("เลขที่ใบกำกับ *", "Invoice no. *", "税票号 *")}</label><Input value={inv} onChange={(e) => setInv(e.target.value)} className="font-mono" /></div>
              <div><label className="label">{L("วันที่ออก (วว/ดด/ปปปป)", "Issued (dd/mm/yyyy)", "开具日期")}</label><Input value={idate} onChange={(e) => setIdate(e.target.value)} inputMode="numeric" /></div>
              <div><label className="label">{L("ส่งถึงอีเมล", "Sent to email", "寄送邮箱")}</label><Input value={mail} onChange={(e) => setMail(e.target.value)} /></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" loading={busy} onClick={async () => {
                const d = parseDmy(idate);
                if (!inv.trim()) { toast.push({ tone: "danger", title: L("กรอกเลขที่ใบกำกับ", "Enter the invoice no.", "请输入税票号") }); return; }
                if (!d) { toast.push({ tone: "danger", title: L("วันที่ต้องเป็น วว/ดด/ปปปป (ค.ศ.)", "Date must be dd/mm/yyyy", "日期格式 dd/mm/yyyy") }); return; }
                setBusy(true); await onAct({ action: "issue", id: r.id, invoice_no: inv.trim(), issued_date: d, sent_to_email: mail.includes("•") ? "" : mail.trim() }, L("บันทึกออกใบกำกับแล้ว", "Recorded as issued", "已登记开具")); setBusy(false);
              }}><CheckCircle2 size={14} />{r.status === "issued" ? L("แก้ข้อมูลที่ออก", "Update issued info", "更新开具信息") : L("บันทึกออกแล้ว/ส่งแล้ว", "Mark issued / sent", "登记已开具/寄出")}</Button>
              <label className={`btn-soft cursor-pointer ${busy ? "opacity-50 pointer-events-none" : ""}`}>
                <Paperclip size={14} />{r.has_file ? L("แทนที่ไฟล์ PDF", "Replace PDF", "替换 PDF") : L("แนบไฟล์ PDF", "Attach PDF", "附加 PDF")}
                <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
              </label>
              {r.has_file ? <Button onClick={() => void openFile()}><ExternalLink size={14} />{r.file_name ?? "PDF"}</Button> : null}
            </div>
          </section>
        ) : null}

        {!cancelled ? (
          <section className="rounded-2xl border border-danger/25 p-4 space-y-2">
            <p className="font-semibold text-sm text-danger">{L("ยกเลิกคำขอ", "Cancel request", "取消申请")}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เหตุผล (จำเป็น)", "Reason (required)", "原因（必填）")} />
              <Button variant="danger" disabled={reason.trim().length < 3} onClick={() => void onAct({ action: "cancel", id: r.id, reason: reason.trim() }, L("ยกเลิกคำขอแล้ว", "Request cancelled", "已取消"))}><XCircle size={14} />{L("ยกเลิก", "Cancel", "取消")}</Button>
            </div>
            <p className="text-[11px] text-muted">{L("ยกเลิกแล้วหน้าร้านส่งคำขอใหม่ของบิลนี้ได้ (ข้อมูลที่ถูกต้อง)", "After cancelling, the store can submit a fresh request for this bill", "取消后门店可重新提交")}</p>
          </section>
        ) : null}

        <section className="space-y-2">
          <p className="eyebrow inline-flex items-center gap-1.5"><History size={13} />{L("ประวัติ", "History", "历史")}</p>
          {hist === null ? <p className="text-xs text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : !hist.length ? <p className="text-xs text-muted">—</p> : (
            <ol className="relative border-l border-line ml-2 space-y-3">
              {hist.map((h) => (
                <li key={h.id} className="ml-4">
                  <span className="absolute -left-[5px] w-2.5 h-2.5 rounded-full bg-brand" />
                  <p className="text-xs font-medium">{ACTION[h.action] ?? h.action} <span className="text-muted font-normal">· {h.actor ?? L("ลูกค้า/ระบบ", "Customer/system", "客户/系统")} · {new Date(h.created_at).toLocaleString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></p>
                  {h.note ? <p className="text-[11px] text-muted">{h.note}</p> : null}
                  {h.diff.length ? <ul className="text-[11px] text-muted mt-0.5">{h.diff.map((d) => <li key={d.field}><span className="font-mono">{d.field}</span>: {String(d.from ?? "—")} → <span className="text-ink">{String(d.to ?? "—")}</span></li>)}</ul> : null}
                </li>))}
            </ol>)}
        </section>
      </div>
    </Drawer>
  );
}

function HolidaysPanel({ holidays, today, onAct }: { holidays: Holiday[]; today: string; onAct: (b: Record<string, unknown>, ok: string) => Promise<boolean> }) {
  const L = useL();
  const [date, setDate] = useState(""), [name, setName] = useState("");
  const [year, setYear] = useState(today.slice(0, 4));
  const years = [...new Set(holidays.map((h) => h.date.slice(0, 4)).concat(today.slice(0, 4)))].sort();
  const list = holidays.filter((h) => h.date.startsWith(year));
  return (
    <Card className="p-4 space-y-3 max-w-3xl" data-guide="taxinv-holidays">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold inline-flex items-center gap-2"><CalendarDays size={15} />{L("วันหยุดนักขัตฤกษ์ (ไม่นับเป็นวันทำการ)", "Public holidays (not business days)", "法定节假日（不计工作日）")}</p>
        <span className="ml-auto" />
        <Segmented size="sm" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />
      </div>
      <form className="grid grid-cols-1 sm:grid-cols-[150px_1fr_auto] gap-2" onSubmit={async (e) => {
        e.preventDefault(); const d = parseDmy(date);
        if (!d || !name.trim()) return;
        if (await onAct({ action: "holiday_add", date: d, name_th: name.trim() }, L("เพิ่มวันหยุดแล้ว", "Holiday added", "已添加"))) { setDate(""); setName(""); }
      }}>
        <Input value={date} onChange={(e) => setDate(e.target.value)} placeholder={L("วว/ดด/ปปปป (ค.ศ.)", "dd/mm/yyyy", "日/月/年")} inputMode="numeric" />
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("ชื่อวันหยุด", "Holiday name", "节日名称")} />
        <Button variant="primary" type="submit" disabled={!parseDmy(date) || !name.trim()}><Plus size={14} />{L("เพิ่ม", "Add", "添加")}</Button>
      </form>
      {!list.length ? <EmptyState icon={<CalendarDays size={24} />} title={L("ยังไม่มีวันหยุดของปีนี้", "No holidays for this year", "本年暂无节假日")} body={L("เพิ่มวันหยุดตามประกาศ — ระบบใช้คิดกำหนดส่ง 15 วันทำการ", "Add official holidays — used for the 15-business-day due date", "添加官方假日 — 用于计算15个工作日期限")} /> : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {list.map((h) => (
            <li key={h.date} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="tnum font-mono w-24 shrink-0">{fmtDmy(h.date)}</span>
              <span className="text-[11px] text-muted w-10 shrink-0">{new Date(`${h.date}T00:00:00Z`).toLocaleDateString("th-TH", { weekday: "short", timeZone: "UTC" })}</span>
              <span className="min-w-0 flex-1 truncate">{L(h.name_th, h.name_en ?? h.name_th, h.name_en ?? h.name_th)}</span>
              <button title={L("ลบ", "Remove", "删除")} onClick={() => void onAct({ action: "holiday_remove", date: h.date }, L("ลบวันหยุดแล้ว", "Holiday removed", "已删除"))} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-danger/10 text-danger"><Trash2 size={13} /></button>
            </li>))}
        </ul>)}
      <p className="text-[11px] text-muted">{L("วันหยุดที่ตั้งไว้ล่วงหน้า 2569–2570 ตามประกาศราชการ/ธปท. — ตรวจสอบและแก้ไขเมื่อมีประกาศวันหยุดพิเศษ", "Seeded 2026–2027 holidays — verify and add special holidays when announced", "已预置2026–2027年假日 — 有特别假日时请补充")}</p>
    </Card>
  );
}
