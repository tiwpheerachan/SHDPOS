"use client";
// =====================================================================
// ขอใบกำกับภาษี (หน้าร้าน) — เลือกบิล → กรอกข้อมูลผู้ขอ → ส่งคำขอให้ฝ่ายบัญชี (ออกใบจริงนอกระบบ · 0168)
//   TaxRequestButton   ปุ่มเปิดฟอร์มของบิล (ลิ้นชักบิล · หน้าหลังชำระเงิน · บิลหลังบ้าน)
//   TaxRequestModal    ฟอร์ม (ไม่ส่ง bill = เริ่มจากค้นบิล: เลขบิล/เบอร์/วันที่/SN)
//   TaxReqBadge + useTaxReqStatus   ป้าย "ขอใบกำกับแล้ว / ออกแล้ว" รายบิล
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { FileText, Search, Loader2, AlertTriangle, CheckCircle2, Clock, Info, CalendarDays, ChevronLeft } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { Modal, Button, Input, Select, Badge, Segmented, EmptyState } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import {
  PLATFORMS, PROVINCES_TH, deadlineState, deliveryDue, fmtDmy, fmtTaxId, isBangkok, parseDmy, postcodeMatchesProvince,
  taxIdValid, validateForm, type LateMode, type TaxBuyerForm,
} from "@/lib/tax-request";

type ReqStatus = "pending" | "in_progress" | "issued" | "cancelled" | "rejected";
type Bill = {
  order_no: string; client_uuid: string; status: string; bill_date: string; created_at: string; grand_total: number; vat_amount: number;
  branch_name: string; store_name: string; platform: string; customer_name: string | null; has_customer: boolean; eligible: boolean; in_system_invoice: string | null;
};
type ActiveReq = {
  id: string; status: ReqStatus; source: string; buyer: Record<string, string | null>; email: string | null; contact: string | null; order_date: string | null;
  request_deadline: string | null; due_date: string | null; is_late: boolean; late_reason: string | null; store_name: string | null; platform: string | null; note: string | null;
  external_invoice_no: string | null; issued_date: string | null; created_at: string;
};
type Info = {
  bill: Bill; request: ActiveReq | null; prefill: Record<string, string> | null; can_save_customer: boolean;
  holidays: string[]; late_mode: LateMode; today: string; history: { id: string; status: string; created_at: string; cancel_reason: string | null }[];
};
type Hit = { order_no: string; client_uuid: string; grand_total: number; customer_name: string | null; customer_phone: string | null; date: string; branch: string; request: { status: string } | null };

export const TAX_RULES = {
  delivery: ["*โปรดตรวจสอบข้อมูลให้ถูกต้องครบถ้วนก่อนแจ้งขอใบกำกับภาษี เอกสารใบกำกับภาษีจะจัดส่งภายใน 15 วันทำการหลังจากวันที่สั่งซื้อ (ไม่นับรวมวันเสาร์–อาทิตย์ และวันหยุดนักขัตฤกษ์)",
    "*Please verify all details before requesting a tax invoice. The tax invoice will be delivered within 15 business days after the order date (excluding Saturdays, Sundays and public holidays).",
    "*申请税票前请核对信息完整准确。税票将在下单日后15个工作日内寄出（不含周六、周日及法定节假日）。"],
  window: ["ลูกค้าต้องแจ้งขอใบกำกับภาษีภายใน 7 วันนับจากวันที่สั่งซื้อ รวมวันสั่งซื้อเป็นวันแรกและนับรวมวันเสาร์–อาทิตย์",
    "Customers must request a tax invoice within 7 days of the order date, counting the order date as day 1 and including Saturdays–Sundays.",
    "客户须在下单日起7天内申请税票，下单当天计为第1天，含周六、周日。"],
} as const;

export function useTaxReqLabel() {
  const { L } = useI18n();
  return (s: string) => ({
    pending: L("ขอใบกำกับแล้ว · ใหม่", "Tax invoice requested", "已申请税票"),
    in_progress: L("ขอใบกำกับ · กำลังดำเนินการ", "Tax invoice in progress", "税票处理中"),
    issued: L("ออกใบกำกับแล้ว", "Tax invoice issued", "税票已开具"),
    cancelled: L("คำขอใบกำกับถูกยกเลิก", "Tax invoice request cancelled", "税票申请已取消"),
  } as Record<string, string>)[s] ?? s;
}
export function TaxReqBadge({ status, invoiceNo }: { status?: string | null; invoiceNo?: string | null }) {
  const label = useTaxReqLabel();
  if (!status || status === "rejected") return null;
  const tone = status === "issued" ? "ok" : status === "cancelled" ? "neutral" : status === "in_progress" ? "info" : "warn";
  return <Badge tone={tone}><span data-guide="taxinv-badge" className="inline-flex items-center gap-1"><FileText size={11} />{label(status)}{invoiceNo ? ` · ${invoiceNo}` : ""}</span></Badge>;
}

/** สถานะคำขอรายบิล (client_uuid → {status, invoice_no}) — โหมดจริงเท่านั้น */
export function useTaxReqStatus(clientUuids: (string | null | undefined)[], nonce = 0) {
  const key = [...new Set(clientUuids.filter((x): x is string => !!x && /^[0-9a-f-]{36}$/i.test(x)))].sort().join(",");
  const [map, setMap] = useState<Record<string, { status: string; invoice_no: string | null }>>({});
  useEffect(() => {
    if (!isLiveMode() || !key) return;
    let alive = true;
    void (async () => {
      try {
        const ids = key.split(","), out: Record<string, { status: string; invoice_no: string | null }> = {};
        for (let i = 0; i < ids.length; i += 200) {
          const r = await fetch(`/api/pos/tax-requests?status_for=${ids.slice(i, i + 200).join(",")}`, { cache: "no-store" });
          if (!r.ok) return;
          Object.assign(out, (await r.json()).status ?? {});
        }
        if (alive) setMap(out);
      } catch { /* ออฟไลน์ */ }
    })();
    return () => { alive = false; };
  }, [key, nonce]);
  return map;
}

export function TaxRequestButton({ clientUuid, orderNo, className, label, onDone }: { clientUuid?: string | null; orderNo?: string | null; className?: string; label?: string; onDone?: () => void }) {
  const { L } = useI18n();
  const { employee } = useSession();
  const [open, setOpen] = useState(false);
  if (!clientUuid && !orderNo) return null;
  if (!isLiveMode()) return null;
  if (employee && !can(employee, "taxinv.request") && !can(employee, "taxinv.manage")) return null;
  return (
    <>
      <button type="button" data-guide="taxinv-open" onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className={className ?? "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line text-xs font-medium hover:border-brand/50 hover:bg-brand/5"}>
        <FileText size={13} className="text-brand" />{label ?? L("ขอใบกำกับภาษี", "Request tax invoice", "申请税票")}
      </button>
      {open ? <TaxRequestModal open bill={clientUuid ?? orderNo ?? undefined} onClose={() => setOpen(false)} onDone={onDone} /> : null}
    </>
  );
}

const blankForm = (o: Partial<TaxBuyerForm> = {}): TaxBuyerForm => ({
  buyer_type: "person", name: "", tax_id: "", head_office: true, branch_no: "", address_line: "", subdistrict: "", district: "", province: "", postcode: "",
  email: "", phone: "", note: "", order_date: "", store_name: "", platform: "", late_reason: "", ...o,
});

export function TaxRequestModal({ open, onClose, bill, onDone }: { open: boolean; onClose: () => void; bill?: string; onDone?: () => void }) {
  const { L } = useI18n();
  const [sel, setSel] = useState<string | undefined>(bill);
  useEffect(() => { if (open) setSel(bill); }, [open, bill]);
  return (
    <Modal open={open} onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2"><FileText size={16} className="text-brand" />{L("ขอใบกำกับภาษี", "Request a tax invoice", "申请税票")}</span>}>
      {sel ? <TaxRequestForm key={sel} bill={sel} onBack={bill ? undefined : () => setSel(undefined)} onDone={() => { onDone?.(); }} onClose={onClose} />
        : <BillSearch onPick={setSel} />}
    </Modal>
  );
}

function BillSearch({ onPick }: { onPick: (uuid: string) => void }) {
  const { L } = useI18n();
  const label = useTaxReqLabel();
  const [q, setQ] = useState(""), [date, setDate] = useState(""), [rows, setRows] = useState<Hit[] | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function run() {
    setBusy(true); setErr("");
    try {
      const d = date ? parseDmy(date) : null;
      if (date && !d) throw new Error(L("วันที่ต้องเป็น วว/ดด/ปปปป (ค.ศ.)", "Date must be dd/mm/yyyy", "日期格式 dd/mm/yyyy"));
      const r = await fetch(`/api/pos/tax-requests?q=${encodeURIComponent(q.trim())}${d ? `&date=${d}` : ""}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRows(j.bills);
    } catch (e) { setErr(e instanceof Error ? e.message : "error"); } finally { setBusy(false); }
  }
  useEffect(() => { void run(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3" data-guide="taxinv-search">
      <p className="text-xs text-muted">{L("เลือกบิลที่ลูกค้าต้องการใบกำกับภาษี — ค้นด้วยเลขบิล เบอร์โทร วันที่ หรือ SN", "Pick the bill — search by bill no., phone, date or SN", "选择账单 — 按单号、电话、日期或SN搜索")}</p>
      <form onSubmit={(e) => { e.preventDefault(); void run(); }} className="grid grid-cols-1 sm:grid-cols-[1fr_150px_auto] gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("เลขบิล / เบอร์ / SN", "Bill no. / phone / SN", "单号/电话/SN")} autoFocus />
        <Input value={date} onChange={(e) => setDate(e.target.value)} placeholder={L("วว/ดด/ปปปป (ค.ศ.)", "dd/mm/yyyy", "日/月/年")} inputMode="numeric" />
        <Button variant="primary" type="submit" loading={busy}><Search size={14} />{L("ค้นหา", "Search", "搜索")}</Button>
      </form>
      {err ? <p className="text-xs text-danger">{err}</p> : null}
      {rows === null ? <p className="text-xs text-muted inline-flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p>
        : !rows.length ? <EmptyState icon={<Search size={24} />} title={L("ไม่พบบิล", "No bills found", "未找到账单")} body={L("ค่าเริ่มต้นแสดงบิล 14 วันล่าสุด", "Default shows the last 14 days", "默认显示近14天")} />
        : <ul className="divide-y divide-line rounded-xl border border-line max-h-[52vh] overflow-auto">
          {rows.map((b) => (
            <li key={b.client_uuid}>
              <button type="button" onClick={() => onPick(b.client_uuid)} className="w-full text-left px-3 py-2.5 hover:bg-surface2 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-mono font-medium truncate">{b.order_no}</p>
                  <p className="text-[11px] text-muted truncate">{fmtDmy(b.date)} · {b.branch}{b.customer_name ? ` · ${b.customer_name}` : ""}{b.customer_phone ? ` · ${b.customer_phone}` : ""}</p>
                </div>
                {b.request ? <Badge tone={b.request.status === "issued" ? "ok" : b.request.status === "cancelled" ? "neutral" : "warn"}>{label(b.request.status)}</Badge> : null}
                <span className="text-sm font-semibold tnum shrink-0">{formatTHB(b.grand_total, false)}</span>
              </button>
            </li>))}
        </ul>}
    </div>
  );
}

function TaxRequestForm({ bill, onBack, onDone, onClose }: { bill: string; onBack?: () => void; onDone: () => void; onClose: () => void }) {
  const { L } = useI18n();
  const label = useTaxReqLabel();
  const [info, setInfo] = useState<Info | null>(null), [err, setErr] = useState("");
  const [f, setF] = useState<TaxBuyerForm>(blankForm()), [dateText, setDateText] = useState("");
  const [saveCust, setSaveCust] = useState(false), [busy, setBusy] = useState(false), [touched, setTouched] = useState(false);
  const [result, setResult] = useState<{ corrected: boolean; due_date: string; is_late: boolean; saved_customer?: boolean } | null>(null), [submitErr, setSubmitErr] = useState("");

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const r = await fetch(`/api/pos/tax-requests?bill=${encodeURIComponent(bill)}`, { cache: "no-store" });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        if (!alive) return;
        const d = j as Info;
        setInfo(d);
        const rq = d.request, p = d.prefill;
        const base = blankForm({ order_date: d.bill.bill_date, store_name: d.bill.store_name, platform: d.bill.platform });
        if (rq) {
          const b = rq.buyer;
          const bno = (b.branch_no ?? "00000") as string;
          setF({ ...base, buyer_type: b.buyer_type === "company" ? "company" : "person", name: b.name ?? "", tax_id: b.tax_id ?? "", head_office: bno === "00000", branch_no: bno === "00000" ? "" : bno,
            address_line: (b.address_line ?? b.address ?? "") as string, subdistrict: b.subdistrict ?? "", district: b.district ?? "", province: b.province ?? "", postcode: b.postcode ?? "",
            email: rq.email ?? (rq.contact?.includes("@") ? rq.contact : "") ?? "", phone: b.phone ?? "", note: rq.note ?? "", order_date: rq.order_date ?? base.order_date,
            store_name: rq.store_name ?? base.store_name, platform: rq.platform ?? base.platform, late_reason: rq.late_reason ?? "" });
        } else if (p) {
          const bno = (p.branch_no || "00000").padStart(5, "0");
          setF({ ...base, name: p.name, tax_id: p.tax_id, buyer_type: /บริษัท|ห้างหุ้นส่วน|จำกัด|co\.|ltd/i.test(p.name) ? "company" : "person", head_office: bno === "00000", branch_no: bno === "00000" ? "" : bno,
            address_line: p.address, email: p.email, phone: p.phone });
        } else setF(base);
        setDateText(fmtDmy(rq?.order_date ?? d.bill.bill_date));
      } catch (e) { if (alive) setErr(e instanceof Error ? e.message : "error"); }
    })();
    return () => { alive = false; };
  }, [bill]);

  const set = <K extends keyof TaxBuyerForm>(k: K, v: TaxBuyerForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const dl = useMemo(() => (info && f.order_date ? deadlineState(f.order_date, info.today) : null), [info, f.order_date]);
  const due = useMemo(() => (info && f.order_date ? deliveryDue(f.order_date, info.holidays) : null), [info, f.order_date]);
  const correcting = !!info?.request && info.request.status !== "issued";
  const late = !!dl && dl.state === "late" && !(correcting && info?.request?.is_late === false);
  const errors = info ? validateForm(f, { today: info.today, late, lateMode: info.late_mode, correcting: correcting && !!info.request?.late_reason }) : {};
  const E = (k: string) => (touched && errors[k] ? <p className="text-[11px] text-danger mt-1">{L(...errors[k])}</p> : null);
  const pcMatch = postcodeMatchesProvince(f.postcode, f.province);
  const bkk = isBangkok(f.province);
  const platformOptions = useMemo(() => [...new Set([info?.bill.platform, f.platform, ...PLATFORMS.map((p) => p.v)].filter(Boolean) as string[])], [info, f.platform]);

  async function submit() {
    setTouched(true); setSubmitErr("");
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      const r = await fetch("/api/pos/tax-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_uuid: info!.bill.client_uuid, form: f, save_customer: saveCust }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setResult(j); onDone();
    } catch (e) { setSubmitErr(e instanceof Error ? e.message : "error"); } finally { setBusy(false); }
  }

  if (err) return <div className="space-y-3"><p className="text-sm text-danger inline-flex items-center gap-1.5"><AlertTriangle size={14} />{err}</p>{onBack ? <Button onClick={onBack}><ChevronLeft size={14} />{L("เลือกบิลอื่น", "Pick another bill", "选择其他账单")}</Button> : null}</div>;
  if (!info) return <p className="text-sm text-muted inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" />{L("กำลังโหลดบิล…", "Loading bill…", "加载账单…")}</p>;
  const b = info.bill, rq = info.request;

  if (result) return (
    <div className="space-y-3 text-center py-4" data-guide="taxinv-done">
      <CheckCircle2 size={40} className="mx-auto text-ok" />
      <p className="font-semibold">{result.corrected ? L("แก้ไขคำขอแล้ว (เก็บประวัติไว้)", "Request updated (history kept)", "申请已更新（保留历史）") : L("ส่งคำขอใบกำกับภาษีแล้ว", "Tax invoice request submitted", "税票申请已提交")}</p>
      <p className="text-sm text-muted">{L("ฝ่ายบัญชีจะส่งใบกำกับทางอีเมลภายใน", "Accounting will email the invoice by", "会计将在此日期前邮件寄出")} <b className="text-ink">{fmtDmy(result.due_date)}</b> {L("(15 วันทำการ)", "(15 business days)", "（15个工作日）")}</p>
      {result.is_late ? <Badge tone="warn">{L("ติดธง: เกินกำหนดขอ 7 วัน", "Flagged: past the 7-day window", "标记：超过7天")}</Badge> : null}
      {result.saved_customer ? <p className="text-xs text-ok">{L("บันทึกข้อมูลภาษีไว้ที่ลูกค้าแล้ว", "Tax info saved to the customer", "税务信息已保存到客户")}</p> : null}
      <Button variant="primary" onClick={onClose}>{L("เสร็จสิ้น", "Done", "完成")}</Button>
    </div>
  );

  const tone = !dl ? "" : dl.state === "late" ? "border-danger/30 bg-danger/10 text-danger" : dl.state === "ok" ? "border-line bg-surface2 text-ink" : "border-warn/30 bg-warn/10 text-warn";
  return (
    <div className="space-y-4" data-guide="taxinv-form">
      {onBack ? <button type="button" onClick={onBack} className="text-xs text-brand inline-flex items-center gap-1"><ChevronLeft size={13} />{L("เลือกบิลอื่น", "Pick another bill", "选择其他账单")}</button> : null}
      {/* บิล */}
      <div className="rounded-xl border border-line px-3 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 text-xs" data-guide="taxinv-bill">
        <div><p className="text-muted text-[10.5px]">{L("เลขบิล", "Bill no.", "单号")}</p><p className="font-mono font-semibold truncate">{b.order_no}</p></div>
        <div><p className="text-muted text-[10.5px]">{L("วันที่บิล", "Bill date", "账单日期")}</p><p className="tnum">{fmtDmy(b.bill_date)}</p></div>
        <div><p className="text-muted text-[10.5px]">{L("ยอดรวม", "Total", "合计")}</p><p className="tnum font-semibold">{formatTHB(b.grand_total)}</p></div>
        <div><p className="text-muted text-[10.5px]">VAT</p><p className="tnum">{formatTHB(b.vat_amount)}</p></div>
      </div>
      {!b.eligible ? <p className="text-xs text-danger">{L("บิลถูกยกเลิก/คืนครบแล้ว ขอใบกำกับไม่ได้", "Bill voided/fully refunded — cannot request", "账单已作废/全额退款")}</p> : null}
      {b.in_system_invoice ? <p className="text-xs text-warn">{L(`บิลนี้มีใบกำกับเต็มรูปในระบบแล้ว (${b.in_system_invoice})`, `This bill already has an in-system tax invoice (${b.in_system_invoice})`, `该账单已有系统税票 (${b.in_system_invoice})`)}</p> : null}
      {rq ? (
        <div className={`rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center gap-2 ${rq.status === "issued" ? "border-ok/30 bg-ok/10" : "border-brand/30 bg-brand/5"}`}>
          <TaxReqBadge status={rq.status} invoiceNo={rq.external_invoice_no} />
          <span className="text-muted">{L("ส่งคำขอเมื่อ", "Requested", "申请于")} {fmtDmy(rq.created_at.slice(0, 10))}</span>
          {rq.status === "issued" ? <span>{L("ออกใบแล้ว — แก้ไขไม่ได้ ติดต่อฝ่ายบัญชี", "Already issued — contact accounting to change", "已开具 — 请联系会计")}</span>
            : <span>{L("บิลนี้มีคำขออยู่แล้ว — บันทึกอีกครั้ง = แก้ไขคำขอเดิม (เก็บประวัติ)", "This bill already has a request — saving corrects it (history kept)", "已有申请 — 保存即更正（保留历史）")}</span>}
        </div>
      ) : null}

      {/* กำหนด 7 วัน + กำหนดส่ง */}
      {dl ? (
        <div className={`rounded-xl border px-3 py-2.5 text-xs space-y-1 ${tone}`} data-guide="taxinv-deadline">
          <p className="font-semibold flex items-center gap-1.5">
            {dl.state === "late" ? <AlertTriangle size={14} /> : dl.state === "ok" ? <Clock size={14} /> : <AlertTriangle size={14} />}
            {dl.state === "late" ? L(`เกินกำหนดขอแล้ว ${-dl.daysLeft} วัน (ขอได้ถึง ${fmtDmy(dl.deadline)})`, `Past the request window by ${-dl.daysLeft} day(s) (deadline ${fmtDmy(dl.deadline)})`, `已超期 ${-dl.daysLeft} 天（截止 ${fmtDmy(dl.deadline)}）`)
              : dl.state === "last" ? L(`วันนี้วันสุดท้ายที่ขอได้ (${fmtDmy(dl.deadline)})`, `Today is the last day to request (${fmtDmy(dl.deadline)})`, `今天是最后申请日 (${fmtDmy(dl.deadline)})`)
              : dl.state === "near" ? L(`ใกล้ครบกำหนด — ขอได้ถึง ${fmtDmy(dl.deadline)} (เหลือ ${dl.daysLeft + 1} วันรวมวันนี้)`, `Almost due — request by ${fmtDmy(dl.deadline)}`, `即将截止 — 请在 ${fmtDmy(dl.deadline)} 前申请`)
              : L(`ขอได้ถึง ${fmtDmy(dl.deadline)} (วันที่ ${dl.dayNo} จาก 7)`, `Request by ${fmtDmy(dl.deadline)} (day ${dl.dayNo} of 7)`, `截止 ${fmtDmy(dl.deadline)}（第 ${dl.dayNo}/7 天）`)}
          </p>
          {due ? <p className="text-ink/80 flex items-center gap-1.5"><CalendarDays size={13} />{L("กำหนดส่งใบกำกับ (15 วันทำการ):", "Invoice due (15 business days):", "税票寄出期限（15个工作日）：")} <b className="tnum">{fmtDmy(due)}</b></p> : null}
          {late && info.late_mode === "block" && !correcting ? <p className="font-semibold">{L("ระบบตั้งไม่ให้รับคำขอที่เกินกำหนด — แจ้งลูกค้าติดต่อฝ่ายบัญชี", "Policy blocks late requests — refer the customer to accounting", "政策禁止超期申请 — 请客户联系会计")}</p> : null}
        </div>
      ) : null}

      {/* ผู้ขอ */}
      <section className="space-y-2.5">
        <p className="eyebrow">{L("ข้อมูลผู้ขอใบกำกับ", "Invoice recipient", "开票信息")}</p>
        <Segmented size="sm" value={f.buyer_type} onChange={(v) => set("buyer_type", v)} options={[{ value: "person", label: L("บุคคลธรรมดา", "Individual", "个人") }, { value: "company", label: L("นิติบุคคล", "Company", "法人") }]} />
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="sm:col-span-2"><label className="label">{f.buyer_type === "company" ? L("ชื่อนิติบุคคล *", "Company name *", "公司名称 *") : L("ชื่อ-นามสกุล *", "Full name *", "姓名 *")}</label>
            <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={f.buyer_type === "company" ? L("บริษัท … จำกัด", "Company Co., Ltd.", "公司名") : ""} />{E("name")}</div>
          <div><label className="label">{L("เลขประจำตัวผู้เสียภาษี (13 หลัก) *", "Tax ID (13 digits) *", "纳税人识别号（13位）*")}</label>
            <Input value={f.tax_id} onChange={(e) => set("tax_id", e.target.value.replace(/[^\d-]/g, "").slice(0, 17))} inputMode="numeric" className="font-mono" />
            {f.tax_id.replace(/\D/g, "").length === 13 ? (taxIdValid(f.tax_id)
              ? <p className="text-[11px] text-ok mt-1 inline-flex items-center gap-1"><CheckCircle2 size={11} />{fmtTaxId(f.tax_id)}</p>
              : <p className="text-[11px] text-danger mt-1">{L("หลักตรวจสอบไม่ตรง — ตรวจเลขอีกครั้ง", "Checksum mismatch — re-check", "校验位不符")}</p>) : E("tax_id")}</div>
          <div><label className="label">{L("สำนักงานใหญ่ / สาขาที่", "Head office / branch no.", "总部/分支")}</label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-sm shrink-0"><input type="checkbox" checked={f.head_office} onChange={(e) => set("head_office", e.target.checked)} />{L("สำนักงานใหญ่", "Head office", "总部")}</label>
              {!f.head_office ? <Input value={f.branch_no} onChange={(e) => set("branch_no", e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder={L("สาขาที่ 00001", "Branch 00001", "分支 00001")} inputMode="numeric" className="font-mono" /> : null}
            </div>{E("branch_no")}</div>
        </div>
      </section>

      {/* ที่อยู่ */}
      <section className="space-y-2.5" data-guide="taxinv-address">
        <p className="eyebrow">{L("ที่อยู่ตามใบกำกับ", "Invoice address", "开票地址")}</p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="sm:col-span-2"><label className="label">{L("ที่อยู่ (เลขที่ อาคาร หมู่ ซอย ถนน) *", "Address line *", "地址 *")}</label><Input value={f.address_line} onChange={(e) => set("address_line", e.target.value)} />{E("address_line")}</div>
          <div><label className="label">{bkk ? L("แขวง", "Subdistrict (Khwaeng)", "街道") : L("ตำบล", "Subdistrict (Tambon)", "分区")}</label><Input value={f.subdistrict} onChange={(e) => set("subdistrict", e.target.value)} /></div>
          <div><label className="label">{bkk ? L("เขต *", "District (Khet) *", "区 *") : L("อำเภอ *", "District (Amphoe) *", "县 *")}</label><Input value={f.district} onChange={(e) => set("district", e.target.value)} />{E("district")}</div>
          <div><label className="label">{L("จังหวัด *", "Province *", "府 *")}</label>
            <Input list="taxinv-provinces" value={f.province} onChange={(e) => set("province", e.target.value)} />
            <datalist id="taxinv-provinces">{PROVINCES_TH.map((p) => <option key={p} value={p} />)}</datalist>{E("province")}</div>
          <div><label className="label">{L("รหัสไปรษณีย์ *", "Postal code *", "邮编 *")}</label>
            <Input value={f.postcode} onChange={(e) => set("postcode", e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" className="font-mono" />
            {E("postcode") ?? (pcMatch === false ? <p className="text-[11px] text-warn mt-1">{L("รหัสไปรษณีย์ไม่ตรงกับจังหวัด — ตรวจอีกครั้ง", "Postal code doesn't match the province — please check", "邮编与府不符")}</p> : null)}</div>
        </div>
      </section>

      {/* ติดต่อ */}
      <section className="space-y-2.5">
        <p className="eyebrow">{L("การจัดส่ง / ติดต่อ", "Delivery / contact", "寄送/联系")}</p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div><label className="label">{L("อีเมล (สำหรับจัดส่งใบกำกับ) *", "Email (for delivery) *", "邮箱（寄送用）*")}</label><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} inputMode="email" />{E("email")}</div>
          <div><label className="label">{L("เบอร์โทร", "Phone", "电话")}</label><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" />{E("phone")}</div>
          <div className="sm:col-span-2"><label className="label">{L("หมายเหตุ", "Note", "备注")}</label><Input value={f.note} onChange={(e) => set("note", e.target.value)} /></div>
        </div>
      </section>

      {/* คำสั่งซื้อ */}
      <section className="space-y-2.5" data-guide="taxinv-order">
        <p className="eyebrow">{L("ข้อมูลคำสั่งซื้อ", "Order details", "订单信息")}</p>
        <div className="grid sm:grid-cols-3 gap-2.5">
          <div><label className="label">{L("วันที่สั่งซื้อ (วว/ดด/ปปปป ค.ศ.) *", "Order date (dd/mm/yyyy) *", "下单日期（日/月/年）*")}</label>
            <Input value={dateText} inputMode="numeric" placeholder={L("กรุณาเลือกวัน/เดือน/ปี (ค.ศ.)", "dd/mm/yyyy", "日/月/年")}
              onChange={(e) => { setDateText(e.target.value); const d = parseDmy(e.target.value); set("order_date", d ?? ""); }} />
            {E("order_date")}{f.order_date && f.order_date !== b.bill_date ? <p className="text-[11px] text-warn mt-1">{L(`ต่างจากวันที่บิล ${fmtDmy(b.bill_date)} (บันทึกในประวัติ)`, `Differs from bill date ${fmtDmy(b.bill_date)} (logged)`, `与账单日期 ${fmtDmy(b.bill_date)} 不同`)}</p> : null}</div>
          <div><label className="label">{L("ร้านค้า", "Store", "店铺")}</label><Input value={f.store_name} onChange={(e) => set("store_name", e.target.value)} /></div>
          <div><label className="label">{L("แพลตฟอร์ม / ช่องทาง", "Platform / channel", "平台/渠道")}</label>
            <Select value={f.platform} onChange={(e) => set("platform", e.target.value)}>{platformOptions.map((p) => <option key={p} value={p}>{PLATFORMS.find((x) => x.v === p) ? L(PLATFORMS.find((x) => x.v === p)!.th, PLATFORMS.find((x) => x.v === p)!.en, PLATFORMS.find((x) => x.v === p)!.zh) : p}</option>)}</Select></div>
        </div>
        {late && !(info.late_mode === "block" && !correcting) ? (
          <div><label className="label">{L("เหตุผลที่ขอเกินกำหนด *", "Reason for late request *", "超期原因 *")}</label><Input value={f.late_reason} onChange={(e) => set("late_reason", e.target.value)} />{E("late_reason")}</div>
        ) : null}
        {touched && errors.late ? <p className="text-xs text-danger">{L(...errors.late)}</p> : null}
      </section>

      {/* กติกา */}
      <div className="rounded-xl bg-surface2 px-3 py-2.5 text-[11.5px] leading-relaxed space-y-1.5" data-guide="taxinv-rules">
        <p className="inline-flex gap-1.5"><Info size={13} className="text-brand shrink-0 mt-0.5" /><span>{L(...TAX_RULES.delivery)}</span></p>
        <p className="inline-flex gap-1.5"><Info size={13} className="text-brand shrink-0 mt-0.5" /><span>{L(...TAX_RULES.window)}</span></p>
      </div>
      {info.can_save_customer ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveCust} onChange={(e) => setSaveCust(e.target.checked)} />{L("บันทึกข้อมูลภาษีไว้ที่โปรไฟล์ลูกค้า (ใช้ครั้งหน้า)", "Save tax info to the customer profile", "保存税务信息到客户档案")}</label> : null}
      {submitErr ? <p className="text-sm text-danger inline-flex items-center gap-1.5"><AlertTriangle size={14} />{submitErr}</p> : null}
      {touched && Object.keys(errors).length ? <p className="text-xs text-danger">{L("กรอกข้อมูลให้ครบ/ถูกต้องก่อนส่ง", "Fix the highlighted fields", "请修正标记的字段")}</p> : null}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <Button onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        <Button data-guide="taxinv-submit" variant="primary" loading={busy} disabled={!b.eligible || rq?.status === "issued" || (late && info.late_mode === "block" && !correcting)} onClick={() => void submit()}>
          <FileText size={14} />{rq && rq.status !== "issued" ? L("บันทึกการแก้ไขคำขอ", "Save correction", "保存更正") : L("แจ้งขอใบกำกับภาษี", "Submit request", "提交申请")}</Button>
      </div>
      {rq ? null : <p className="text-[10.5px] text-muted text-right">{label("pending")} → {L("ฝ่ายบัญชีรับเรื่อง", "accounting picks it up", "会计受理")}</p>}
    </div>
  );
}
