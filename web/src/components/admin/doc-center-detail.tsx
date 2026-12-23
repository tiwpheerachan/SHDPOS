"use client";
// =====================================================================
// ศูนย์เอกสาร — แผงรายละเอียดเอกสารใบเดียว (เปิดจากแถวในตาราง)
//   ใช้คอมโพเนนต์เดิมของระบบ: OrderDocsPanel (เอกสารทั้งหมดของบิล + ใบกำกับ/ใบลดหนี้) · DocViewer (ดู/พิมพ์/PDF)
//   TransferStepper / ItemJourney / TransferFiles (ใบโอน) · CountRunDetail (ผลรอบนับตามตาราง) · OrderTraceButton (ที่มาของบิล)
//   ข้อมูลจาก GET /api/admin/documents?detail=1&type=&id= (ตรวจสิทธิ์ + สาขา + ซ่อนต้นทุน/ข้อมูลลูกค้าตามสิทธิ์)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Copy, Check, FileText, Loader2, Download, Link2, Gift, Lock, Sheet as SheetIcon, LayoutDashboard, Share2, Eye } from "lucide-react";
import { Drawer } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { paymentLabel, channelLabel } from "@/lib/finance";
import { OrderDocsPanel } from "@/components/order-docs";
import { OrderTraceButton } from "@/components/order-trace";
import { DocViewer } from "@/components/doc-viewer";
import { TransferStepper, ItemJourney } from "@/components/admin/transfer-ui";
import { TransferFiles } from "@/components/transfer-files";
import { CountRunDetail } from "@/components/work/count-run-detail";
import type { CountRun } from "@/lib/server/count-runs";
import type { OrderDocItem } from "@/lib/doc-types";
import type { Transfer } from "@/lib/types";
import { downloadExcel, stampFilename, type ExcelCol } from "@/lib/export";
import { copyText } from "@/components/admin/xgrid";
import { DC_TINT, dcStatusLabel, dcStatusTone, dcTypeLabel, type DcRow } from "@/lib/doc-center";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const LINK_TYPES = new Set(["view", "ai_dashboard", "share_link", "sheet"]);

/** แปลงแถวเป็นรายการเอกสารสำหรับ DocViewer (เมื่อแถวมีแบบฟอร์มเอกสาร) */
export function rowDocItem(r: DcRow): OrderDocItem | null {
  if (!r.doc_url || !r.doc_kind) return null;
  return { kind: r.doc_kind as OrderDocItem["kind"], key: r.key, title: `${dcTypeLabel(r.type)} ${r.no}`, doc_no: r.no, stage: "all", available: true, url: r.doc_url, status: r.status, at: r.at };
}

/** ดึงรายละเอียด + แปลงเป็นแถวสำหรับ Excel รายการในเอกสาร */
export async function fetchDocDetail(r: DcRow): Promise<Any> {
  const res = await fetch(`/api/admin/documents?detail=1&type=${r.type}&id=${encodeURIComponent(r.id)}`, { cache: "no-store" });
  const j = await res.json();
  if (!res.ok) throw Error(j.error || res.statusText);
  return j;
}
export function detailLines(d: Any): { sku: string; name: string; qty: number | string; amount: number | string; note: string }[] {
  if (d.items) return (d.items as Any[]).map((i) => ({ sku: i.sku ?? "", name: i.name ?? "", qty: i.qty ?? "", amount: i.total ?? "", note: (i.serials ?? []).join(" ") }));
  if (d.return?.items) return (d.return.items as Any[]).map((i) => ({ sku: i.sku ?? "", name: i.name ?? "", qty: i.qty ?? "", amount: i.line_total ?? "", note: (i.serials ?? []).join(" ") }));
  if (d.deferred?.items) return (d.deferred.items as Any[]).map((i) => ({ sku: i.sku ?? "", name: i.name ?? "", qty: i.qty ?? "", amount: i.line_total ?? i.total ?? "", note: "" }));
  if (d.transfer?.items) return (d.transfer.items as Any[]).map((i) => ({ sku: i.sku ?? "", name: i.name ?? "", qty: i.qty_requested ?? "", amount: "", note: `${i.qty_shipped ?? 0}/${i.received_unknown ? "?" : i.qty_received ?? 0}` }));
  if (d.adjustment?.lines) return (d.adjustment.lines as Any[]).map((l) => ({ sku: l.sku ?? "", name: l.name ?? "", qty: l.delta ?? "", amount: "", note: (l.serials ?? []).join(" ") }));
  if (d.lines) return (d.lines as Any[]).map((l) => ({ sku: l.sku ?? "", name: l.name ?? "", qty: l.counted ?? "", amount: l.variance ?? "", note: l.skip_reason ?? "" }));
  return [];
}

export function DocCenterDetail({ row, onClose }: { row: DcRow; onClose: () => void }) {
  const { L, locale } = useI18n();
  const loc = locale as "th" | "en" | "zh";
  const [d, setD] = useState<Any | null>(null), [err, setErr] = useState(""), [copied, setCopied] = useState(""), [viewer, setViewer] = useState<{ docs: OrderDocItem[]; key: string } | null>(null);
  const isLink = LINK_TYPES.has(row.type);
  useEffect(() => {
    setD(null); setErr("");
    if (isLink) return;
    let alive = true;
    fetchDocDetail(row).then((j) => { if (alive) setD(j); }).catch((e) => { if (alive) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, [row.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const kv = (k: string, v: React.ReactNode) => (v === null || v === undefined || v === "" ? null : <div className="min-w-0"><p className="text-[11px] text-muted">{k}</p><p className="text-[13px] font-medium break-words">{v}</p></div>);
  const box = "rounded-2xl border border-line bg-surface p-4";
  const H = ({ children }: { children: React.ReactNode }) => <p className="text-[12px] font-semibold text-muted mb-2">{children}</p>;
  const copy = async (k: string, s: string) => { if (await copyText(s)) { setCopied(k); setTimeout(() => setCopied(""), 1600); } };
  const docItem = rowDocItem(row);
  const docUrl: string | null = d?.doc_url ?? row.doc_url;
  const openDoc = () => {
    const list: OrderDocItem[] = d?.docs?.length ? (d.docs as OrderDocItem[]) : docItem ? [docItem] : [];
    if (!list.length && docUrl) list.push({ ...(docItem ?? { kind: "receipt", key: row.key, title: row.no, doc_no: row.no, stage: "all", available: true }), url: docUrl });
    const first = list.find((x) => x.available && x.url && (x.doc_no === row.no || x.url === docUrl)) ?? list.find((x) => x.available && x.url);
    if (first) setViewer({ docs: list, key: first.key });
  };
  const lines = useMemo(() => (d ? detailLines(d) : []), [d]);
  const exportLines = () => {
    const cols: ExcelCol<(typeof lines)[number]>[] = [
      { key: "sku", label: "SKU" }, { key: "name", label: L("รายการ", "Item", "项目") }, { key: "qty", label: L("จำนวน", "Qty", "数量") },
      { key: "amount", label: L("ยอด / ผลต่าง", "Amount / variance", "金额/差异") }, { key: "note", label: L("หมายเหตุ / SN", "Note / SN", "备注/SN") },
    ];
    downloadExcel(stampFilename(`${row.no}`), cols, lines, `${dcTypeLabel(row.type)} ${row.no}`);
  };

  // ผลรอบนับตามตาราง → ใช้หน้ารายละเอียดรอบนับเดิมทั้งหน้า (มี Excel/แชร์/AI ของตัวเอง)
  if (row.type === "count" && d?.run) return <CountRunDetail run={d.run as CountRun} mode={d.mode === "admin" ? "admin" : "store"} onClose={onClose} />;

  const ICON = row.type === "sheet" ? SheetIcon : row.type === "ai_dashboard" ? LayoutDashboard : row.type === "share_link" ? Share2 : row.type === "view" ? Eye : FileText;
  return (
    <>
      <Drawer open onClose={onClose} width="xl"
        title={<span className="inline-flex items-center gap-2 min-w-0"><ICON size={17} className="text-brand shrink-0" /><span className="truncate">{dcTypeLabel(row.type)}</span> <span className="font-mono text-[13px] truncate" translate="no">{row.no}</span></span>}
        subtitle={[row.branch, when(row.at)].filter(Boolean).join(" · ")}>
        <div data-guide="docs-center-detail" className="p-5 space-y-4">
          {/* หัวเอกสาร + ปุ่มหลัก */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold ${DC_TINT[row.type]}`}>{dcTypeLabel(row.type)}</span>
            <span className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold ${dcStatusTone(row.status)}`}>{dcStatusLabel(row.status)}</span>
            {row.amount != null ? <span className="text-[22px] font-bold tnum ml-1">{formatTHB(row.amount)}</span> : null}
            <span className="ml-auto flex flex-wrap gap-1.5">
              {docUrl ? <button onClick={openDoc} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] inline-flex items-center gap-1.5"><FileText size={13} />{L("ดูเอกสาร / PDF / พิมพ์", "View / PDF / print", "查看 / PDF / 打印")}</button> : null}
              {row.href ? <a href={row.href} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:bg-surface2"><ExternalLink size={13} />{L("เปิดในหน้าต้นทาง", "Open source page", "打开来源页面")}</a> : null}
              <button onClick={() => void copy("no", row.no)} title={L("คัดลอกเลขเอกสาร", "Copy number", "复制单号")} className="h-9 px-2.5 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{copied === "no" ? <Check size={13} className="text-ok" /> : <Copy size={13} />}<span className="hidden sm:inline">{L("คัดลอกเลข", "Copy no.", "复制单号")}</span></button>
              {docUrl ? <button onClick={() => void copy("link", new URL(docUrl, window.location.origin).href)} title={L("คัดลอกลิงก์เอกสาร (แชร์)", "Copy document link (share)", "复制单据链接（分享）")} className="h-9 w-9 grid place-items-center rounded-xl border border-line">{copied === "link" ? <Check size={13} className="text-ok" /> : <Link2 size={13} />}</button> : null}
              {lines.length ? <button onClick={exportLines} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Download size={13} />Excel</button> : null}
            </span>
          </div>

          <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
            {kv(L("เลขเอกสาร", "Number", "单号"), <span className="font-mono" translate="no">{row.no}</span>)}
            {kv(L("วันเวลา", "Date / time", "日期时间"), when(row.at))}
            {kv(L("สาขา", "Branch", "门店"), row.branch)}
            {kv(L("แบรนด์", "Brand", "品牌"), row.brand)}
            {kv(L("ลูกค้า / คู่ค้า / ปลายทาง", "Customer / party", "客户 / 对方"), row.party)}
            {kv(L("อ้างอิง", "Reference", "参考"), row.ref ? <span className="font-mono" translate="no">{row.ref}</span> : null)}
            {kv(L("ผู้ทำรายการ", "Created by", "经办人"), row.by)}
            {kv(L("รายละเอียด", "Details", "详情"), row.sub)}
          </div>

          {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-4 py-3">{err}</p> : null}
          {!isLink && !d && !err ? <div className="py-12 grid place-items-center text-muted"><Loader2 className="animate-spin" size={20} /></div> : null}

          {isLink ? (
            <div className={`${box} text-[12.5px] space-y-2`}>
              <p className="text-muted">{row.type === "sheet" ? L("ชีตงาน (Excel ในแอป) — เปิดเพื่อแก้ไข ใส่สูตร แชร์ หรือดาวน์โหลดเป็นไฟล์ Excel", "In-app Excel sheet — open it to edit, add formulas, share or download as Excel", "应用内工作表 — 打开后可编辑、加公式、分享或下载 Excel")
                : row.type === "share_link" ? L("ลิงก์ที่แชร์ออกไป — จัดการวันหมดอายุ ปิด/เปิดใช้ และดูประวัติการเปิดได้ที่หน้า “ลิงก์ที่แชร์”", "A shared link — manage expiry, disable/enable and see open history on the Shared links page", "已分享的链接 — 在“分享链接”页面管理有效期、停用/启用并查看打开记录")
                : row.type === "ai_dashboard" ? L("แดชบอร์ดที่สร้างด้วยผู้ช่วย AI — เปิดเพื่อดูข้อมูลสด แชร์ หรือดาวน์โหลด", "An AI-built dashboard — open it for live data, sharing or download", "AI 生成的仪表板 — 打开查看实时数据、分享或下载")
                : L("มุมมองรายงานที่บันทึกไว้ (ตัวกรอง + คอลัมน์) — เปิดแล้วหน้ารายงานจะตั้งค่าตามมุมมองนี้ ดาวน์โหลด Excel ได้จากหน้านั้น", "A saved report view (filters + columns) — opening it applies the view; download Excel from that page", "已保存的报表视图（筛选+列）— 打开后按此视图显示，可在该页下载 Excel")}</p>
              {row.href ? <a href={row.href} className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] inline-flex items-center gap-1.5"><ExternalLink size={14} />{L("เปิด", "Open", "打开")} {row.no}</a> : null}
            </div>
          ) : null}

          {d ? <Body d={d} row={row} L={L} loc={loc} when={when} kv={kv} box={box} H={H} /> : null}
        </div>
      </Drawer>
      {viewer ? <DocViewer docs={viewer.docs} startKey={viewer.key} onClose={() => setViewer(null)} /> : null}
    </>
  );
}

type LFn = (th: string, en: string, zh: string) => string;
function Body({ d, row, L, loc, when, kv, box, H }: { d: Any; row: DcRow; L: LFn; loc: "th" | "en" | "zh"; when: (s?: string | null) => string; kv: (k: string, v: React.ReactNode) => React.ReactNode; box: string; H: (p: { children: React.ReactNode }) => JSX.Element }) {
  const money = (n: unknown) => (n === null || n === undefined || n === "" ? "—" : formatTHB(Number(n)));
  const th = "px-3 py-2 text-[11.5px] font-semibold text-left whitespace-nowrap";
  const td = "px-3 py-2 border-b border-line/60 align-top";
  const table = (heads: string[], rows: React.ReactNode[][], right: number[] = []) => (
    <div className="rounded-2xl border border-line bg-surface overflow-auto">
      <table className="w-full min-w-[520px] text-[12.5px] border-separate border-spacing-0">
        <thead className="bg-brand text-white"><tr>{heads.map((h, i) => <th key={i} className={`${th} ${right.includes(i) ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`${td} ${right.includes(j) ? "text-right tnum" : ""}`}>{c}</td>)}</tr>) : <tr><td colSpan={heads.length} className="px-3 py-6 text-center text-muted">—</td></tr>}</tbody>
      </table>
    </div>
  );

  // ── บิล และเอกสารที่อ้างบิล ──
  if (d.order !== undefined) {
    const o = d.order as Any | null;
    return (
      <div className="space-y-4">
        {d.tax_invoice ? (
          <div className={box}><H>{L("ใบกำกับภาษีเต็มรูป", "Full tax invoice", "完整增值税发票")}</H>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {kv(L("ผู้ซื้อ", "Buyer", "购买方"), d.tax_invoice.buyer?.name ?? (d.tax_invoice.buyer === null ? <span className="text-muted inline-flex items-center gap-1"><Lock size={11} />{L("ไม่มีสิทธิ์ดูข้อมูลลูกค้า", "No customer-data access", "无客户数据权限")}</span> : null))}
              {kv(L("เลขผู้เสียภาษี", "Tax ID", "税号"), d.tax_invoice.buyer?.tax_id)}
              {kv(L("ที่อยู่", "Address", "地址"), d.tax_invoice.buyer?.address)}
              {kv(L("ก่อน VAT", "Before VAT", "未税"), money(d.tax_invoice.amount_before_vat))}
              {kv("VAT", money(d.tax_invoice.amount_vat))}
              {kv(L("รวม", "Total", "合计"), money(d.tax_invoice.amount_total))}
              {kv(L("เหตุที่ยกเลิก", "Cancel reason", "作废原因"), d.tax_invoice.cancel_reason)}
            </div></div>) : null}
        {d.credit_note ? (
          <div className={box}><H>{L("ใบลดหนี้ภายใน (อ้างอิง) — ใบลดหนี้ทางการออกโดยฝ่ายบัญชี", "Internal credit note (reference) — the official CN is issued by accounting", "内部贷项单（参考）— 正式贷项单由会计开具")}</H>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {kv(L("ประเภท", "Kind", "类型"), d.credit_note.kind)}{kv(L("เหตุผล", "Reason", "原因"), d.credit_note.reason)}
              {kv(L("ยอดเดิม", "Original total", "原金额"), money(d.credit_note.original_total))}{kv(L("ลดหนี้ (รวม VAT)", "Credit (incl. VAT)", "减免（含税）"), money(d.credit_note.amount_total))}
              {kv(L("คืนเงินทาง", "Refund via", "退款方式"), d.credit_note.refund_method ? paymentLabel(d.credit_note.refund_method, loc) : null)}{kv(L("คืนเงิน", "Refunded", "退款"), money(d.credit_note.refund_amount))}
            </div></div>) : null}
        {d.return ? (
          <div className={box}><H>{L("ใบรับคืน / เปลี่ยน", "Return / exchange", "退换货单")}</H>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
              {kv(L("ประเภท", "Type", "类型"), [d.return.kind, d.return.type].filter(Boolean).join(" · "))}{kv(L("เหตุผล", "Reason", "原因"), [d.return.reason_code, d.return.reason_note].filter(Boolean).join(" — "))}
              {kv(L("คืนเงิน", "Refund", "退款"), `${money(d.return.refund_amount)}${d.return.refund_method ? ` · ${paymentLabel(d.return.refund_method, loc)}` : ""}`)}
              {kv(L("คืนเข้าสต๊อก", "Restocked", "退回库存"), d.return.restock ? L("ใช่", "Yes", "是") : L("ไม่", "No", "否"))}
              {kv(L("ผู้ขอ", "Requested by", "申请人"), d.return.requested_by)}{kv(L("ผู้อนุมัติ", "Approved by", "审批人"), d.return.approved_by)}
              {kv(L("ผ่านมา (วัน)", "Days since sale", "已过天数"), d.return.purchase_days != null ? `${d.return.purchase_days}${d.return.over_window ? ` · ${L("เกินนโยบาย", "over window", "超期")}` : ""}` : null)}
              {kv(L("เลข OA", "OA no.", "OA单号"), d.return.oa_no)}{kv(L("ใบลดหนี้ทางบัญชี", "Accounting CN", "会计贷项单"), d.return.ext_cn_no)}
            </div>
            {table([L("สินค้า", "Item", "商品"), L("จำนวน", "Qty", "数量"), L("สภาพ", "Condition", "状况"), L("ยอด", "Amount", "金额")],
              (d.return.items as Any[]).map((i) => [<span key="n"><b>{i.name}</b><span className="block text-[10.5px] font-mono text-muted">{i.sku}{(i.serials ?? []).length ? ` · ${(i.serials as string[]).join(", ")}` : ""}</span></span>, formatInt(Number(i.qty)), i.condition ?? "—", money(i.line_total)]), [1, 3])}
            {d.return.exchange ? (<div className="mt-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-2">
                {kv(L("สถานะเปลี่ยน", "Exchange", "换货状态"), ({ awaiting_sale: L("รอขายของใหม่", "Awaiting sale", "待售新品"), sold: L("ขายของใหม่แล้ว", "Replacement sold", "已售新品"), refunded: L("คืนเงินแทน", "Refunded instead", "改为退款"), cancelled: L("ยกเลิก", "Cancelled", "已取消") } as Record<string, string>)[d.return.exchange.state] ?? d.return.exchange.state)}
                {kv(L("บิลใหม่", "New bill", "新单"), d.return.exchange.new_order_no)}
                {kv(L("ใช้เครดิต", "Credit used", "已抵扣"), money(d.return.exchange.credit))}
                {kv(L("เก็บเพิ่ม / ทอน", "Collected / refunded", "补收/退还"), `${money(d.return.exchange.collect)} / ${money(d.return.exchange.refund)}`)}
              </div>
              {table([L("จาก", "From", "原"), L("เป็น", "To", "换为"), L("จำนวน", "Qty", "数量"), L("ส่วนต่าง", "Difference", "差价")],
                (d.return.exchange.lines as Any[]).map((l) => [<span key="f" className="font-mono text-[11px]">{l.from_sku ?? "—"}{l.from_serial ? ` · ${l.from_serial}` : ""}</span>, <span key="t"><b>{l.to_sku}</b><span className="block text-[10.5px] font-mono text-muted">{l.sold_serial ?? l.to_serial ?? ""}</span></span>, formatInt(Number(l.qty)), money(l.price_diff)]), [2, 3])}
            </div>) : null}
          </div>) : null}
        {d.pickup ? (
          <div className={box}><H>{L("รับของทีหลัง", "Later pickup", "延后取货")}</H>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
              {kv(L("ผู้มารับ", "Contact", "联系人"), d.pickup.contact_name)}{kv(L("โทร", "Phone", "电话"), d.pickup.contact_phone)}{kv(L("นัดรับ", "Due", "约定日期"), d.pickup.due_date)}
              {kv(L("รับครบเมื่อ", "Completed", "完成于"), d.pickup.completed_at ? when(d.pickup.completed_at) : null)}{kv(L("หมายเหตุ", "Note", "备注"), d.pickup.note)}
            </div>
            {table([L("สินค้า", "Item", "商品"), L("จำนวน", "Qty", "数量"), L("รับแล้ว", "Picked", "已取")], (d.pickup.items as Any[]).map((i) => [<span key="n"><b>{i.name}</b><span className="block text-[10.5px] font-mono text-muted">{i.sku}</span></span>, formatInt(Number(i.qty ?? 0)), formatInt(Number(i.picked_qty ?? 0))]), [1, 2])}
          </div>) : null}

        {o ? <>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13px] font-semibold">{L("บิลขาย", "Sales bill", "销售单")} <span className="font-mono" translate="no">{o.order_no}</span></p>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${dcStatusTone(o.status)}`}>{dcStatusLabel(o.status)}</span>
            {d.can_trace ? <span className="ml-auto"><OrderTraceButton clientUuid={o.client_uuid} orderNo={o.order_no} /></span> : null}
          </div>
          {o.voided_at ? <p className="rounded-xl bg-danger/8 text-danger text-[12.5px] px-3 py-2">{L("ยกเลิกเมื่อ", "Voided", "作废于")} {when(o.voided_at)}{o.void_reason ? ` — ${o.void_reason}` : ""}</p> : null}
          <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
            {kv(L("วันเวลาขาย", "Sold at", "销售时间"), when(o.created_at))}{kv(L("ช่องทาง", "Channel", "渠道"), o.channel ? channelLabel(o.channel, loc) : null)}
            {kv(L("พนักงานขาย", "Salesperson", "销售员"), o.salesperson)}{kv(L("แคชเชียร์", "Cashier", "收银员"), o.cashier)}
            {kv(L("ลูกค้า", "Customer", "客户"), o.customer_hidden ? <span className="text-muted inline-flex items-center gap-1"><Lock size={11} />{L("ไม่มีสิทธิ์ดูข้อมูลลูกค้า", "No customer-data access", "无客户数据权限")}</span> : o.customer ? `${o.customer}${o.customer_phone ? ` · ${o.customer_phone}` : ""}` : L("ลูกค้าทั่วไป", "Walk-in", "散客"))}
            {kv(L("เลขอ้างอิง", "Reference", "参考号"), o.reference_no)}{kv(L("หมายเหตุ", "Note", "备注"), o.note)}
          </div>
          {table([L("สินค้า", "Item", "商品"), L("จำนวน", "Qty", "数量"), L("ราคา/ชิ้น", "Unit", "单价"), L("ส่วนลด", "Discount", "折扣"), L("รวม", "Total", "合计")],
            ((d.items ?? []) as Any[]).map((it) => [
              <span key="n"><b translate="no">{it.gift ? <Gift size={12} className="inline mr-1 text-brand" /> : null}{it.name}</b>
                <span className="block text-[10.5px] font-mono text-muted">{it.sku}{it.returned ? <span className="ml-1.5 font-sans text-danger">{L(`คืนแล้ว ${it.returned}`, `${it.returned} returned`, `已退 ${it.returned}`)}</span> : null}</span>
                {(it.serials ?? []).length ? <span className="mt-1 flex flex-wrap gap-1">{(it.serials as string[]).map((sn) => <span key={sn} className="px-1.5 py-0.5 rounded-md bg-brand/10 text-brand font-mono text-[11px]">{sn}</span>)}</span> : null}</span>,
              formatInt(Number(it.qty)), money(it.unit_price), it.discount ? `−${money(it.discount)}` : "—", <b key="t">{money(it.total)}</b>]), [1, 2, 3, 4])}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className={`${box} space-y-1.5`}><H>{L("การชำระเงิน", "Payments", "付款")}</H>
              {(d.payments as Any[]).length ? (d.payments as Any[]).map((p, i) => <div key={i} className="flex justify-between gap-3 text-[12.5px]"><span>{paymentLabel(p.method, loc)}{p.detail ? <span className="text-muted text-[11px]"> · {p.detail}</span> : null}</span><b className="tnum">{money(p.amount)}</b></div>) : <p className="text-[12px] text-muted">—</p>}
              {o.change ? <div className="flex justify-between text-[12px] text-muted"><span>{L("เงินทอน", "Change", "找零")}</span><span className="tnum">{money(o.change)}</span></div> : null}
            </div>
            <div className={`${box} space-y-1.5 text-[12.5px]`}>
              <div className="flex justify-between"><span className="text-muted">{L("ยอดก่อนส่วนลด", "Subtotal", "小计")}</span><span className="tnum">{money(o.subtotal)}</span></div>
              {o.discount ? <div className="flex justify-between"><span className="text-muted">{L("ส่วนลด", "Discount", "折扣")}</span><span className="tnum">−{money(o.discount)}</span></div> : null}
              <div className="flex justify-between"><span className="text-muted">{L("VAT (รวมในราคา)", "VAT (incl.)", "增值税（含）")}</span><span className="tnum">{money(o.vat)}</span></div>
              <div className="flex justify-between text-[14px] font-bold border-t border-line pt-1.5"><span>{L("ยอดสุทธิ", "Total", "合计")}</span><span className="tnum">{money(o.total)}</span></div>
            </div>
          </div>
          <div className={box}><H>{L("เอกสารทั้งหมดของบิลนี้ (ใบเสร็จ · ใบกำกับภาษี · ใบลดหนี้ · ใบรับคืน · ใบรับประกัน)", "All documents of this bill (receipt · tax invoice · credit note · return · warranty)", "本单全部单据（小票 · 发票 · 贷项 · 退货 · 保修）")}</H>
            <OrderDocsPanel clientUuid={o.client_uuid} orderNo={o.order_no} />
          </div>
        </> : <p className="text-[12px] text-muted">{L("ไม่พบบิลต้นทางในระบบกลาง", "Source bill not found centrally", "中央系统未找到原销售单")}</p>}
      </div>
    );
  }

  if (d.deferred) {
    const x = d.deferred as Any;
    return (
      <div className="space-y-4">
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
          {kv(L("วันที่ขายจริง", "Sale occurred", "实际销售日"), when(x.occurred_at))}{kv(L("ลูกค้า", "Customer", "客户"), x.customer ? `${x.customer}${x.customer_phone ? ` · ${x.customer_phone}` : ""}` : null)}
          {kv(L("ยอดตกลง", "Agreed total", "约定金额"), money(x.agreed_total))}{kv(L("ส่งของแล้ว", "Delivered", "已交货"), x.delivered ? L("ใช่", "Yes", "是") : L("ยัง", "Not yet", "未"))}
          {kv(L("เหตุผล", "Reason", "原因"), x.reason)}{kv(L("ผู้บันทึก", "Recorded by", "记录人"), x.created_by)}
          {kv(L("ลงบัญชีโดย", "Posted by", "入账人"), x.posted_by)}{kv(L("ลงบัญชีเมื่อ", "Posted at", "入账时间"), x.posted_at ? when(x.posted_at) : null)}{kv(L("บิลที่ออก", "Bill issued", "生成单据"), x.order_no)}
        </div>
        {table([L("สินค้า", "Item", "商品"), L("จำนวน", "Qty", "数量"), L("ราคา/ชิ้น", "Unit", "单价"), L("รวม", "Total", "合计")],
          (x.items as Any[]).map((i) => [<span key="n"><b>{i.name}</b><span className="block text-[10.5px] font-mono text-muted">{i.sku}</span></span>, formatInt(Number(i.qty ?? 0)), money(i.unit_price ?? i.price), money(i.line_total ?? i.total)]), [1, 2, 3])}
      </div>
    );
  }

  if (d.transfer) {
    const t = d.transfer as Any; const nm = (id?: string | null) => (id ? d.names?.[id] ?? "—" : null);
    const pname = new Map(((t.items ?? []) as Any[]).map((i) => [i.product_id, i.name || i.sku]));
    const focus = d.focus as string | null;
    return (
      <div className="space-y-4">
        <div className={box}><TransferStepper status={t.status as Transfer["status"]} locale={loc} L={L} /></div>
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
          {kv(L("ต้นทาง", "From", "调出"), d.from)}{kv(L("ปลายทาง", "To", "调入"), d.to)}{kv(L("สร้างเมื่อ", "Created", "创建"), when(t.created_at))}
          {kv(L("ผู้ขอ", "Requested by", "申请人"), nm(t.requested_by))}{kv(L("ผู้อนุมัติ", "Approved by", "审批人"), nm(t.approved_by))}{kv(L("ผู้รับเข้า", "Received by", "收货人"), nm(t.received_by))}
          {kv(L("ขนส่ง", "Carrier", "承运商"), [t.carrier, t.tracking].filter(Boolean).join(" · "))}{kv("JST", t.jst_allocation_no)}{kv(L("หมายเหตุ", "Note", "备注"), t.note)}
        </div>
        {table([L("สินค้า", "Item", "商品"), L("ขอ", "Req.", "申请"), L("ส่ง", "Shipped", "发出"), L("รับ", "Received", "收到"), L("ความคืบหน้า", "Progress", "进度")],
          ((t.items ?? []) as Any[]).map((i) => [<span key="n"><b>{i.name}</b><span className="block text-[10.5px] font-mono text-muted">{i.sku}</span></span>, formatInt(Number(i.qty_requested ?? 0)), formatInt(Number(i.qty_shipped ?? 0)), i.received_unknown ? L("ยังไม่ทราบ", "Unknown", "未知") : formatInt(Number(i.qty_received ?? 0)),
            <ItemJourney key="j" req={Number(i.qty_requested ?? 0)} shipped={Number(i.qty_shipped ?? 0)} received={Number(i.qty_received ?? 0)} unknown={!!i.received_unknown} L={L} />]), [1, 2, 3])}
        {(t.receipts ?? []).length ? <div className={box}><H>{L("ใบรับเข้า (รอบรับของ)", "Goods receipts (receiving rounds)", "收货单（收货批次）")}</H>
          <div className="space-y-2">{((t.receipts ?? []) as Any[]).map((r, i) => (
            <div key={r.id ?? i} className={`rounded-xl border px-3 py-2 text-[12.5px] ${focus === String(i) ? "border-brand bg-brand/5" : "border-line"}`}>
              <p className="font-semibold"><span className="font-mono">{d.transfer_no}-R{i + 1}</span> · {when(r.at)} · {nm(r.by)}</p>
              <p className="text-muted">{((r.lines ?? []) as Any[]).map((l) => `${pname.get(l.product_id) ?? l.product_id} × ${l.qty}${(l.serials ?? []).length ? ` (${(l.serials as string[]).join(", ")})` : ""}`).join(" · ")}</p>
              {r.note ? <p className="text-muted">{r.note}</p> : null}
            </div>))}</div></div> : null}
        {(t.discrepancies ?? []).length ? <div className={box}><H>{L("ผลต่างการรับ", "Receiving discrepancies", "收货差异")}</H>
          {table([L("สินค้า", "Item", "商品"), L("ประเภท", "Kind", "类型"), L("จำนวน", "Qty", "数量"), "SN", L("สถานะ", "Status", "状态")],
            ((t.discrepancies ?? []) as Any[]).map((x) => [pname.get(x.product_id) ?? "—", x.kind, formatInt(Number(x.qty ?? 0)), x.serialNo ?? "—", dcStatusLabel(x.status ?? "")]), [2])}</div> : null}
        {(t.returns ?? []).length ? <div className={box}><H>{L("ใบส่งคืน", "Return shipments", "退回单")}</H>
          <div className="space-y-2">{((t.returns ?? []) as Any[]).map((r, i) => (
            <div key={r.id ?? i} className={`rounded-xl border px-3 py-2 text-[12.5px] ${focus === String(r.id ?? i) ? "border-brand bg-brand/5" : "border-line"}`}>
              <p className="font-semibold"><span className="font-mono">{r.return_no ?? `${d.transfer_no}-RT${i + 1}`}</span> · {dcStatusLabel(r.status ?? "")} · {when(r.created_at ?? r.requested_at)}</p>
              <p className="text-muted">{[r.reason_kind, r.reason, r.outcome, [r.carrier, r.tracking].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}</p>
              {(r.lines ?? []).length ? <p className="text-muted">{((r.lines ?? []) as Any[]).map((l) => `${pname.get(l.product_id) ?? l.product_id} × ${l.qty ?? 1}${l.serialNo ? ` (${l.serialNo})` : ""}`).join(" · ")}</p> : null}
            </div>))}</div></div> : null}
        <div className={box}><H>{L("ไฟล์แนบของใบโอน", "Transfer attachments", "调拨附件")}</H><TransferFiles transferId={String(t.id)} /></div>
        {(d.docs ?? []).length ? <TransferDocList docs={d.docs as OrderDocItem[]} L={L} box={box} H={H} /> : null}
      </div>
    );
  }

  if (d.adjustment) {
    const a = d.adjustment as Any;
    return (
      <div className="space-y-4">
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
          {kv(L("เหตุผล", "Reason", "原因"), a.reason_code)}{kv(L("หมายเหตุ", "Note", "备注"), a.note)}{kv(L("มูลค่า (ทุน)", "Value (cost)", "金额（成本）"), a.total_value != null ? money(a.total_value) : null)}
          {kv(L("ผู้ขอ", "Requested by", "申请人"), a.requested_by)}{kv(L("ผู้อนุมัติ/ไม่อนุมัติ", "Decided by", "审批人"), a.decided_by)}{kv(L("ตัดสินเมื่อ", "Decided at", "审批时间"), a.decided_at ? when(a.decided_at) : null)}
          {kv(L("ความเห็นผู้อนุมัติ", "Decision note", "审批意见"), a.decision_note)}
        </div>
        {table([L("สินค้า", "Item", "商品"), L("ปรับ", "Delta", "调整"), "SN"], ((a.lines ?? []) as Any[]).map((l) => [<span key="n"><b>{l.name}</b><span className="block text-[10.5px] font-mono text-muted">{l.sku}</span></span>, <b key="d" className={Number(l.delta) < 0 ? "text-danger" : "text-ok"}>{Number(l.delta) > 0 ? "+" : ""}{formatInt(Number(l.delta))}</b>, (l.serials ?? []).join(", ") || "—"]), [1])}
      </div>
    );
  }

  if (d.session) {
    const s = d.session as Any;
    return (
      <div className="space-y-4">
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
          {kv(L("ขอบเขต", "Scope", "范围"), [s.scope_type, s.count_kind, s.mode, s.blind ? "blind" : null].filter(Boolean).join(" · "))}
          {kv(L("ผู้เปิดรอบ", "Opened by", "开启人"), s.created_by)}{kv(L("ส่งตรวจ", "Submitted", "提交"), s.submitted_at ? `${when(s.submitted_at)} · ${s.submitted_by ?? ""}` : null)}
          {kv(L("อนุมัติ", "Approved", "审批"), s.approved_at ? `${when(s.approved_at)} · ${s.approved_by ?? ""}` : null)}{kv(L("ยกเลิก", "Cancelled", "取消"), s.cancelled_at ? `${when(s.cancelled_at)}${s.cancel_reason ? ` — ${s.cancel_reason}` : ""}` : null)}{kv(L("หมายเหตุ", "Note", "备注"), s.note)}
        </div>
        {table([L("สินค้า", "Item", "商品"), L("ระบบ", "System", "系统"), L("นับได้", "Counted", "实盘"), L("ต่าง", "Variance", "差异"), L("มูลค่าต่าง", "Variance value", "差异金额")],
          ((d.lines ?? []) as Any[]).map((l) => [<span key="n"><b>{l.name}</b><span className="block text-[10.5px] font-mono text-muted">{l.sku}{l.skipped ? ` · ${L("ข้าม", "skipped", "跳过")}${l.skip_reason ? `: ${l.skip_reason}` : ""}` : ""}</span></span>,
            l.sys == null ? <span key="s" className="text-muted">{L("ซ่อน", "hidden", "隐藏")}</span> : formatInt(l.sys), l.counted == null ? "—" : formatInt(l.counted),
            l.variance == null ? "—" : <b key="v" className={l.variance < 0 ? "text-danger" : l.variance > 0 ? "text-ok" : ""}>{l.variance > 0 ? "+" : ""}{formatInt(l.variance)}</b>, l.value == null ? "—" : money(l.value)]), [1, 2, 3, 4])}
      </div>
    );
  }

  if (d.period) {
    const p = d.period as Any; const s = (p.summary ?? {}) as Any;
    const sec = (title: string, rows: [string, React.ReactNode][]) => <div className={`${box} space-y-1.5 text-[12.5px]`}><H>{title}</H>{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span className="text-muted">{k}</span><b className="tnum">{v}</b></div>)}</div>;
    return (
      <div className="space-y-4">
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${box}`}>
          {kv(L("งวด", "Period", "期间"), `${p.period} (${s.from ?? ""} – ${s.to ?? ""})`)}{kv(L("ฉบับที่", "Version", "版本"), p.version)}{kv(L("ปิดโดย", "Closed by", "结账人"), p.closed_by)}{kv(L("หมายเหตุ", "Note", "备注"), p.note)}
        </div>
        {p.financial ? <div className="grid sm:grid-cols-2 gap-3">
          {sec(L("ยอดขาย", "Sales", "销售"), [[L("บิล", "Bills", "单数"), formatInt(Number(s.sales?.bills ?? 0))], [L("ยอดขายรวม", "Gross", "总额"), money(s.sales?.gross)], ["VAT", money(s.sales?.vat)], [L("ยอดขายสุทธิ", "Net sales", "净销售"), money(s.net_sales)], [L("VAT สุทธิ", "Net VAT", "净增值税"), money(s.net_vat)]])}
          {sec(L("คืน / ยกเลิก", "Returns / voids", "退货 / 作废"), [[L("คืน (ใบ)", "Returns", "退货"), formatInt(Number(s.returns?.count ?? 0))], [L("ยอดคืน", "Returned", "退货金额"), money(s.returns?.amount)], [L("ยกเลิก (บิล)", "Voided bills", "作废单"), formatInt(Number(s.voids?.bills ?? 0))], [L("ยอดยกเลิก", "Voided", "作废金额"), money(s.voids?.amount)]])}
          {sec(L("รับชำระตามวิธี", "Payments by method", "按方式收款"), Object.entries((s.payments ?? {}) as Record<string, unknown>).map(([k, v]) => [paymentLabel(k, loc), money(typeof v === "object" && v ? (v as Any).amount : v)] as [string, React.ReactNode]))}
          {sec(L("สต๊อก", "Stock", "库存"), [[L("ยอดยกมา", "Opening", "期初"), formatInt(Number(s.stock?.opening ?? 0))], [L("เคลื่อนไหว", "Movement", "变动"), formatInt(Number(s.stock?.movement ?? 0))], [L("ยอดยกไป", "Closing", "期末"), formatInt(Number(s.stock?.closing ?? 0))], [L("SKU ยอดไม่ลงตัว", "SKUs out of balance", "不平衡 SKU"), formatInt(Number(s.stock?.skus_out_of_balance ?? 0))]])}
        </div> : <p className="rounded-xl bg-surface2 text-muted text-[12.5px] px-3 py-2 inline-flex items-center gap-1.5"><Lock size={12} />{L("ยอดเงินของงวดต้องมีสิทธิ์ดูการเงิน", "Period amounts require finance access", "期间金额需财务查看权限")}</p>}
      </div>
    );
  }
  return null;
}

function TransferDocList({ docs, L, box, H }: { docs: OrderDocItem[]; L: LFn; box: string; H: (p: { children: React.ReactNode }) => JSX.Element }) {
  const [key, setKey] = useState<string | null>(null);
  return (
    <div className={box}><H>{L("เอกสารของใบโอน (ใบส่ง · ใบรับ · ผลต่าง)", "Transfer documents (delivery · receipt · discrepancy)", "调拨单据（发货 · 收货 · 差异）")}</H>
      <div className="flex flex-wrap gap-2">{docs.map((x) => (
        <button key={x.key} disabled={!x.available || !x.url} onClick={() => setKey(x.key)} title={x.reason ?? x.title}
          className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-left text-[12.5px] hover:border-brand/50 disabled:opacity-50 disabled:border-dashed">
          <FileText size={14} className="text-brand" /><span><b className="block">{x.title}</b><span className="text-[11px] text-muted">{x.reason ?? x.doc_no}</span></span>
        </button>))}</div>
      {key ? <DocViewer docs={docs} startKey={key} onClose={() => setKey(null)} /> : null}
    </div>
  );
}
