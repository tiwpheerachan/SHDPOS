"use client";
// =====================================================================
// ใบโอนย้าย → Excel (ดาวน์โหลด .xlsx) และ "เปิดใน Excel ของแอป" — ชุดข้อมูลเดียวกันทั้งสองทาง (ซ่อนต้นทุนเหมือนกัน)
//   แท็บ ① รายการ    : 1 แถว / บรรทัดสินค้าในใบ — เอกสาร · ประเภท · สถานะ + ขั้นขนส่ง · ต้นทาง→ปลายทาง · คน (ผู้ขอ/อนุมัติ/แพ็ก/ส่ง/รับ = ป้าย @)
//                       · เวลาแต่ละขั้น · ขนส่ง/เลขพัสดุ/ค่าส่ง · เลข OneWarehouse/JST + ซิงก์ · SKU/ชื่อ/แบรนด์/หมวด · ขอ/ส่ง/รับ/ขาด/ชำรุด/ส่งคืน
//                       · SN ที่ส่ง/รับ/นอกใบ/ขาด (แยกคอลัมน์) · ผลต่าง · ใบส่งคืน · ต้นทุน/มูลค่า (เฉพาะ report.cost) · หมายเหตุ · ไฟล์แนบ · อายุ/ระยะเวลา · ลิงก์ใบโอน
//   แท็บ ② SN        : 1 แถว / SN พร้อมสถานะการเดินทาง (ส่งแล้วรอรับ · รับแล้ว · ขาด · นอกใบโอน · ส่งคืน)
//   แท็บ ③ ผลต่าง    : 1 แถว / เคสผลต่าง + การปิดเคส
//   แท็บ ④ ใบส่งคืน  : 1 แถว / ใบส่งคืน (RT) + ขั้นตอน/คน/SN
//   ข้อมูลจากใบโอนจริงในเครื่อง (ไม่มีอะไรถูกเขียนกลับ) — ชีตที่เปิดเป็น "ภาพนิ่ง" (lib/sheets/source-policy: /admin/transfers)
// =====================================================================
import { unknownText } from "@/lib/transfer/received";
import { sanitizeWorkbook, sheetFromTable, LIMITS, type Person, type Workbook } from "@/lib/sheets/model";
import { addr } from "@/lib/sheets/model";
import type { SheetHint } from "@/lib/sheets/table-types";
import type { Branch, Employee, Product, Transfer, TransferItem } from "@/lib/types";

type L3 = (th: string, en: string, zh: string) => string;
export type TfCtx = {
  L: L3;
  branches: Branch[]; employees: Employee[]; products: Product[];
  brandName: (id: string | null | undefined) => string; categoryName: (id: string | null | undefined) => string;
  statusLabel: (t: Transfer) => string;
  /** ดูต้นทุนได้ (report.cost) — ไม่ได้ = ไม่มีคอลัมน์ต้นทุน/มูลค่าทั้งในไฟล์ดาวน์โหลดและในชีต */
  canCost: boolean;
  carrierName?: (id: string | null | undefined) => string;
  origin: string;
};
type Col<R> = { key: string; label: string; type?: SheetHint; get: (r: R) => unknown; person?: (r: R) => string | null | undefined };

const ymdhm = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16).replace("T", " ") : "");
const days = (a?: string | null, b?: string | null) => (a && b ? Math.round(((Date.parse(b) - Date.parse(a)) / 86_400_000) * 10) / 10 : "");
const sns = (x?: { serialNo: string }[]) => (x ?? []).map((s) => s.serialNo).join(", ");

export function transferTables(list: Transfer[], c: TfCtx) {
  const { L } = c;
  const br = new Map(c.branches.map((b) => [b.id, b])), pr = new Map(c.products.map((p) => [p.id, p])), em = new Map(c.employees.map((e) => [e.id, e]));
  const bName = (id: string) => { const b = br.get(id); return b ? `${b.code} · ${b.name_th || b.name}` : id; };
  const eName = (id?: string | null) => { if (!id) return ""; const e = em.get(id); return e ? (e.nickname?.trim() || [e.first_name, e.last_name].filter(Boolean).join(" ")) : id.slice(0, 8); };
  const url = (t: Transfer) => `${c.origin}/admin/transfers?doc=${encodeURIComponent(t.transfer_no)}`;
  const kind = (t: Transfer) => (t.replacement_of ? L(`ส่งทดแทน (${t.replacement_of.transfer_no})`, `Replacement (${t.replacement_of.transfer_no})`, `补发 (${t.replacement_of.transfer_no})`) : t.from_kind === "warehouse" ? L("จากคลังกลาง", "From warehouse", "从仓库") : L("โอนระหว่างสาขา", "Branch transfer", "门店调拨"));
  const shipStage = (t: Transfer) => ({ requested: L("เรียกรถแล้ว", "Pickup requested", "已叫车"), picked_up: L("รถรับของแล้ว", "Picked up", "已取货"), in_delivery: L("กำลังจัดส่ง", "In delivery", "配送中"), arrived: L("ถึงปลายทาง", "Arrived", "已到达") } as Record<string, string>)[t.ship_stage ?? ""] ?? ({ called: L("เรียกรถแล้ว", "Pickup called", "已叫车"), arrived: L("รถมารับ", "Truck arrived", "车已到") } as Record<string, string>)[t.pickup_stage ?? ""] ?? "";
  const discKind: Record<string, string> = { short: L("ขาด", "Short", "短缺"), over: L("เกิน", "Over", "多出"), damaged: L("ชำรุด", "Damaged", "损坏"), lost: L("สูญหาย", "Lost", "丢失"), wrong_sn: L("SN ผิด", "Wrong SN", "SN 错误"), unexpected_sn: L("SN นอกใบโอน", "Unexpected SN", "单外 SN") };
  const discSt: Record<string, string> = { open: L("รอตรวจสอบ", "Open", "待查"), handling: L("กำลังจัดการ", "Handling", "处理中"), pending_approval: L("รออนุมัติปิด", "Awaiting close approval", "待批准关闭"), resolved: L("ปิดแล้ว", "Resolved", "已解决") };
  const rtSt: Record<string, string> = { draft: L("ร่าง", "Draft", "草稿"), pending_approval: L("รออนุมัติ", "Pending approval", "待审批"), approved: L("อนุมัติแล้ว", "Approved", "已批准"), preparing: L("กำลังแพ็ก", "Preparing", "备货中"), returning: L("กำลังส่งคืน", "Returning", "退回中"), partial_received: L("รับคืนบางส่วน", "Partly received", "部分收回"), received: L("รับคืนแล้ว", "Received", "已收回"), closed: L("ปิดแล้ว", "Closed", "已关闭"), cancelled: L("ยกเลิก", "Cancelled", "已取消"), rejected: L("ปฏิเสธ", "Rejected", "拒绝") };
  const owOf = (t: Transfer, sku: string) => { const s = t.ow_state?.[sku]; return { id: t.ow_ids?.[sku] ?? s?.ow_id ?? "", no: s?.orderNo ?? "", st: s?.status ?? "", jst: s?.jstAllocationNo ?? t.jst_allocation_no ?? "", sync: s?.syncState ?? t.sync_state ?? "" }; };
  const now = new Date().toISOString();

  // ① รายการ
  type LR = { t: Transfer; it: TransferItem };
  const lineRows: LR[] = list.flatMap((t) => t.items.map((it) => ({ t, it })));
  const missing = (it: TransferItem) => { const got = new Set((it.receivedSerials ?? []).map((s) => s.serialNo)); return (it.shippedSerials ?? []).filter((s) => !got.has(s.serialNo)); };
  const discOf = (t: Transfer, pid: string) => (t.discrepancies ?? []).filter((d) => d.product_id === pid);
  const retQty = (t: Transfer, pid: string) => (t.returns ?? []).reduce((s, r) => s + (r.lines ?? []).filter((l) => l.product_id === pid).reduce((a, l) => a + l.qty, 0) + (r.product_id === pid ? r.qty ?? 0 : 0), 0);
  const done = (t: Transfer) => ["completed", "received", "cancelled", "rejected"].includes(t.status);
  const lineCols: Col<LR>[] = [
    { key: "no", label: L("เลขที่ใบโอน", "Transfer no.", "调拨单号"), get: (r) => r.t.transfer_no },
    { key: "kind", label: L("ประเภท", "Type", "类型"), get: (r) => kind(r.t) },
    { key: "prio", label: L("ความเร่งด่วน", "Priority", "优先级"), get: (r) => (r.t.priority === "high" ? L("ด่วน", "High", "紧急") : L("ปกติ", "Normal", "普通")) },
    { key: "status", label: L("สถานะ", "Status", "状态"), get: (r) => c.statusLabel(r.t) },
    { key: "ship_stage", label: L("ขั้นขนส่ง", "Shipping stage", "运输阶段"), get: (r) => shipStage(r.t) },
    { key: "from", label: L("จากสาขา/คลัง", "From branch/warehouse", "调出门店/仓"), type: "branch", get: (r) => bName(r.t.from_branch_id) },
    { key: "to", label: L("ไปสาขา", "To branch", "调入门店"), type: "branch", get: (r) => bName(r.t.to_branch_id) },
    { key: "req_by", label: L("ผู้สร้างคำขอ", "Requested by", "申请人"), type: "person", get: (r) => eName(r.t.requested_by), person: (r) => r.t.requested_by },
    { key: "created", label: L("สร้างเมื่อ", "Created", "创建时间"), type: "datetime", get: (r) => ymdhm(r.t.created_at) },
    { key: "appr_by", label: L("ผู้อนุมัติ", "Approver", "审批人"), type: "person", get: (r) => eName(r.t.approved_by), person: (r) => r.t.approved_by },
    { key: "appr_note", label: L("หมายเหตุอนุมัติ/ปฏิเสธ", "Approval note", "审批备注"), get: (r) => r.t.approval_note ?? "" },
    { key: "packed_by", label: L("ผู้แพ็ก (สแกนออก)", "Packed by", "打包人"), type: "person", get: (r) => eName(r.t.packed_by), person: (r) => r.t.packed_by },
    { key: "packed_at", label: L("แพ็กเมื่อ", "Packed at", "打包时间"), type: "datetime", get: (r) => ymdhm(r.t.packed_at) },
    { key: "shipped_by", label: L("ผู้ส่งมอบ", "Shipped by", "发货人"), type: "person", get: (r) => eName(r.t.shipped_by), person: (r) => r.t.shipped_by },
    { key: "shipped_at", label: L("ส่งออกเมื่อ", "Shipped at", "发货时间"), type: "datetime", get: (r) => ymdhm(r.t.shipped_at) },
    { key: "recv_by", label: L("ผู้รับเข้า", "Received by", "收货人"), type: "person", get: (r) => eName(r.t.received_by), person: (r) => r.t.received_by },
    { key: "recv_at", label: L("รับครบเมื่อ", "Received at", "收货时间"), type: "datetime", get: (r) => ymdhm(r.t.received_at) },
    { key: "receipts", label: L("รอบรับ", "Receipts", "收货次数"), type: "number", get: (r) => (r.t.receipts ?? []).length },
    { key: "expected", label: L("คาดว่าถึง", "Expected", "预计到达"), type: "date", get: (r) => r.t.expected_date ?? "" },
    { key: "carrier", label: L("ขนส่ง", "Carrier", "承运商"), get: (r) => (c.carrierName ? c.carrierName(r.t.carrier) : r.t.carrier) || "" },
    { key: "tracking", label: L("เลขพัสดุ", "Tracking no.", "运单号"), get: (r) => r.t.tracking ?? "" },
    { key: "ship_cost", label: L("ค่าขนส่ง", "Shipping cost", "运费"), type: "money", get: (r) => r.t.shipping_cost ?? "" },
    { key: "ref", label: L("เลขอ้างอิง", "Reference", "参考号"), get: (r) => r.t.reference_no ?? "" },
    { key: "ow", label: L("ใบ OneWarehouse", "OneWarehouse doc", "OneWarehouse 单"), get: (r) => { const o = owOf(r.t, r.it.sku); return [o.no || o.id, o.st].filter(Boolean).join(" · "); } },
    { key: "jst", label: L("เลข JST", "JST allocation", "JST 单号"), get: (r) => owOf(r.t, r.it.sku).jst },
    { key: "sync", label: L("ซิงก์", "Sync", "同步"), get: (r) => owOf(r.t, r.it.sku).sync },
    { key: "ow_link", label: L("การเชื่อม OW", "OW link", "OW 连接"), get: (r) => [r.t.ow_link_state, r.t.ow_error].filter(Boolean).join(" · ") },
    { key: "sku", label: "SKU", get: (r) => r.it.sku },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品"), get: (r) => r.it.name },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), type: "brand", get: (r) => c.brandName(pr.get(r.it.product_id)?.brand_id) },
    { key: "cat", label: L("หมวด", "Category", "类别"), get: (r) => c.categoryName(pr.get(r.it.product_id)?.category_id) },
    { key: "serial", label: L("มี SN", "Serialized", "序列号"), get: (r) => (r.it.isSerialized ? "✓" : "") },
    { key: "q_req", label: L("ขอ", "Requested", "申请"), type: "number", get: (r) => r.it.qty_requested || 0 },
    { key: "q_ship", label: L("ส่ง", "Shipped", "已发"), type: "number", get: (r) => r.it.qty_shipped || 0 },
    { key: "q_recv", label: L("รับ", "Received", "已收"), type: "number", get: (r) => (r.it.received_unknown ? unknownText(L) : r.it.qty_received || 0) },
    { key: "q_out", label: L("ค้างรับ", "Outstanding", "待收"), type: "number", get: (r) => (done(r.t) ? 0 : Math.max(0, (r.it.qty_shipped || 0) - (r.it.qty_received || 0))) },
    { key: "q_short", label: L("ขาด", "Short", "短缺"), type: "number", get: (r) => discOf(r.t, r.it.product_id).filter((d) => d.kind === "short" || d.kind === "lost").reduce((s, d) => s + d.qty, 0) || (done(r.t) && !r.it.received_unknown ? Math.max(0, (r.it.qty_shipped || r.it.qty_requested || 0) - (r.it.qty_received || 0)) : 0) },
    { key: "q_dmg", label: L("ชำรุด", "Damaged", "损坏"), type: "number", get: (r) => discOf(r.t, r.it.product_id).filter((d) => d.kind === "damaged").reduce((s, d) => s + d.qty, 0) },
    { key: "q_ret", label: L("ส่งคืน", "Returned", "退回"), type: "number", get: (r) => retQty(r.t, r.it.product_id) },
    { key: "sn_out", label: L("SN ที่ส่ง", "SNs shipped", "已发 SN"), get: (r) => sns(r.it.shippedSerials) },
    { key: "sn_in", label: L("SN ที่รับ", "SNs received", "已收 SN"), get: (r) => sns(r.it.receivedSerials) },
    { key: "sn_unexp", label: L("SN นอกใบโอน", "Unexpected SNs", "单外 SN"), get: (r) => sns(r.it.quarantinedSerials) },
    { key: "sn_miss", label: L("SN ขาด (ส่งแต่ยังไม่รับ)", "Missing SNs", "缺失 SN"), get: (r) => (r.t.status === "in_transit" ? "" : sns(missing(r.it))) },
    { key: "disc", label: L("ผลต่าง", "Discrepancies", "差异"), get: (r) => discOf(r.t, r.it.product_id).map((d) => `${discKind[d.kind] ?? d.kind} ${d.qty}${d.serialNo ? ` (${d.serialNo})` : ""} · ${discSt[d.status] ?? d.status}`).join(" / ") },
    { key: "returns", label: L("ใบส่งคืน", "Return docs", "退回单"), get: (r) => (r.t.returns ?? []).filter((x) => (x.lines ?? []).some((l) => l.product_id === r.it.product_id) || x.product_id === r.it.product_id).map((x) => `${x.return_no ?? x.id.slice(0, 8)} · ${rtSt[x.status] ?? x.status}`).join(" / ") },
    ...(c.canCost ? [
      { key: "cost", label: L("ต้นทุน/หน่วย", "Unit cost", "单位成本"), type: "money" as const, get: (r: LR) => pr.get(r.it.product_id)?.cost ?? "" },
      { key: "value", label: L("มูลค่าที่ส่ง (ต้นทุน)", "Shipped value (cost)", "发货价值（成本）"), type: "money" as const, get: (r: LR) => { const k = pr.get(r.it.product_id)?.cost; return k != null ? Math.round(k * (r.it.qty_shipped || r.it.qty_requested || 0) * 100) / 100 : ""; } },
    ] : []),
    { key: "note", label: L("หมายเหตุใบ", "Transfer note", "单据备注"), get: (r) => r.t.note ?? "" },
    { key: "line_note", label: L("หมายเหตุบรรทัด", "Line note", "行备注"), get: (r) => r.it.note ?? "" },
    { key: "files", label: L("ไฟล์แนบ", "Attachments", "附件"), type: "number", get: (r) => (r.t.attachments ?? []).length },
    { key: "age", label: L("อายุใบ (วัน)", "Age (days)", "单龄（天）"), type: "number", get: (r) => days(r.t.created_at, done(r.t) ? r.t.received_at ?? now : now) },
    { key: "lead", label: L("สร้าง→รับครบ (วัน)", "Lead time (days)", "创建→收齐（天）"), type: "number", get: (r) => days(r.t.created_at, r.t.received_at) },
    { key: "transit", label: L("ส่ง→รับ (วัน)", "In transit (days)", "发→收（天）"), type: "number", get: (r) => days(r.t.shipped_at, r.t.received_at) },
    { key: "link", label: L("ลิงก์ใบโอน", "Transfer link", "调拨单链接"), type: "url", get: (r) => url(r.t) },
  ];

  // ② SN
  type SR = { t: Transfer; it: TransferItem; sn: string; state: string; outAt?: string; outBy?: string | null; inAt?: string; inBy?: string | null };
  const snRows: SR[] = [];
  for (const t of list) for (const it of t.items) {
    const recv = new Map((it.receivedSerials ?? []).map((s) => [s.serialNo, s]));
    const retSn = new Set((t.returns ?? []).flatMap((r) => (r.lines ?? []).flatMap((l) => [...(l.sns_found ?? []), ...(l.sns_expected ?? [])]).concat(r.serials ?? [])));
    for (const s of it.shippedSerials ?? []) {
      const g = recv.get(s.serialNo);
      const state = retSn.has(s.serialNo) ? L("ส่งคืนต้นทาง", "Returned to source", "退回调出方") : g ? L("รับแล้ว", "Received", "已收") : ["in_transit", "shipped", "partial_received", "packed", "picking", "approved"].includes(t.status) ? L("ส่งแล้ว รอรับ", "Shipped, awaiting receipt", "已发待收") : L("ขาด (ส่งแต่ไม่ได้รับ)", "Missing", "缺失");
      snRows.push({ t, it, sn: s.serialNo, state, outAt: s.at, outBy: s.by, inAt: g?.at, inBy: g?.by });
    }
    for (const s of it.quarantinedSerials ?? []) snRows.push({ t, it, sn: s.serialNo, state: L("นอกใบโอน (พักตรวจ)", "Unexpected (quarantined)", "单外（隔离）"), inAt: s.at, inBy: s.by });
  }
  const snCase = (r: SR) => (r.t.discrepancies ?? []).find((d) => d.serialNo === r.sn);
  const snCols: Col<SR>[] = [
    { key: "no", label: L("เลขที่ใบโอน", "Transfer no.", "调拨单号"), get: (r) => r.t.transfer_no },
    { key: "sku", label: "SKU", get: (r) => r.it.sku },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品"), get: (r) => r.it.name },
    { key: "sn", label: "SN", get: (r) => r.sn },
    { key: "state", label: L("สถานะการเดินทาง", "Journey state", "流转状态"), get: (r) => r.state },
    { key: "from", label: L("จาก", "From", "调出"), type: "branch", get: (r) => bName(r.t.from_branch_id) },
    { key: "to", label: L("ไป", "To", "调入"), type: "branch", get: (r) => bName(r.t.to_branch_id) },
    { key: "out_at", label: L("สแกนออกเมื่อ", "Scanned out", "出库扫描"), type: "datetime", get: (r) => ymdhm(r.outAt) },
    { key: "out_by", label: L("ผู้สแกนออก", "Scanned out by", "出库扫描人"), type: "person", get: (r) => eName(r.outBy), person: (r) => r.outBy },
    { key: "in_at", label: L("สแกนรับเมื่อ", "Scanned in", "入库扫描"), type: "datetime", get: (r) => ymdhm(r.inAt) },
    { key: "in_by", label: L("ผู้สแกนรับ", "Scanned in by", "入库扫描人"), type: "person", get: (r) => eName(r.inBy), person: (r) => r.inBy },
    { key: "case", label: L("เคสผลต่าง", "Discrepancy case", "差异案例"), get: (r) => { const d = snCase(r); return d ? `${discKind[d.kind] ?? d.kind} · ${discSt[d.status] ?? d.status}` : ""; } },
    { key: "outcome", label: L("ผลปิดเคส", "Case outcome", "结案结果"), get: (r) => snCase(r)?.sn_outcome ?? "" },
    { key: "status", label: L("สถานะใบ", "Transfer status", "单据状态"), get: (r) => c.statusLabel(r.t) },
    { key: "link", label: L("ลิงก์ใบโอน", "Transfer link", "调拨单链接"), type: "url", get: (r) => url(r.t) },
  ];

  // ③ ผลต่าง
  type DR = { t: Transfer; d: NonNullable<Transfer["discrepancies"]>[number] };
  const discRows: DR[] = list.flatMap((t) => (t.discrepancies ?? []).map((d) => ({ t, d })));
  const discCols: Col<DR>[] = [
    { key: "no", label: L("เลขที่ใบโอน", "Transfer no.", "调拨单号"), get: (r) => r.t.transfer_no },
    { key: "sku", label: "SKU", get: (r) => pr.get(r.d.product_id)?.sku ?? r.t.items.find((i) => i.product_id === r.d.product_id)?.sku ?? "" },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品"), get: (r) => r.t.items.find((i) => i.product_id === r.d.product_id)?.name ?? pr.get(r.d.product_id)?.name_th ?? "" },
    { key: "kind", label: L("ประเภท", "Kind", "类型"), get: (r) => discKind[r.d.kind] ?? r.d.kind },
    { key: "qty", label: L("จำนวน", "Qty", "数量"), type: "number", get: (r) => r.d.qty },
    { key: "sn", label: "SN", get: (r) => r.d.serialNo ?? "" },
    { key: "located", label: L("SN อยู่ที่ (ตอนตรวจ)", "SN located at", "SN 所在"), get: (r) => (r.d.located ? [r.d.located.where, r.d.located.branchId ? bName(r.d.located.branchId) : "", r.d.located.refNo ?? ""].filter(Boolean).join(" · ") : "") },
    { key: "status", label: L("สถานะเคส", "Case status", "案例状态"), get: (r) => discSt[r.d.status] ?? r.d.status },
    { key: "outcome", label: L("ผลปิดเคส SN", "SN outcome", "SN 结果"), get: (r) => r.d.sn_outcome ?? "" },
    { key: "by", label: L("ผู้บันทึก", "Recorded by", "记录人"), type: "person", get: (r) => eName(r.d.by), person: (r) => r.d.by },
    { key: "at", label: L("บันทึกเมื่อ", "Recorded at", "记录时间"), type: "datetime", get: (r) => ymdhm(r.d.at) },
    { key: "resp", label: L("ผู้รับผิดชอบ", "Responsible", "负责人"), type: "person", get: (r) => eName(r.d.responsible_by), person: (r) => r.d.responsible_by },
    { key: "req_by", label: L("ขอปิดโดย", "Close requested by", "申请关闭人"), type: "person", get: (r) => eName(r.d.requested_by), person: (r) => r.d.requested_by },
    { key: "req_at", label: L("ขอปิดเมื่อ", "Close requested at", "申请关闭时间"), type: "datetime", get: (r) => ymdhm(r.d.requested_at) },
    { key: "resolution", label: L("วิธีจัดการ", "Resolution", "处理方式"), get: (r) => r.d.resolution_note ?? "" },
    { key: "res_by", label: L("ปิดโดย", "Resolved by", "关闭人"), type: "person", get: (r) => eName(r.d.resolved_by), person: (r) => r.d.resolved_by },
    { key: "res_at", label: L("ปิดเมื่อ", "Resolved at", "关闭时间"), type: "datetime", get: (r) => ymdhm(r.d.resolved_at) },
    { key: "repl", label: L("ใบส่งทดแทน", "Replacement doc", "补发单"), get: (r) => r.d.replacement_no ?? "" },
    { key: "ret", label: L("ใบส่งคืนที่จัดการ", "Handled by return", "处理退回单"), get: (r) => r.d.handled_by_return ?? "" },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), get: (r) => r.d.note ?? "" },
    { key: "link", label: L("ลิงก์ใบโอน", "Transfer link", "调拨单链接"), type: "url", get: (r) => url(r.t) },
  ];

  // ④ ใบส่งคืน
  type RR = { t: Transfer; x: NonNullable<Transfer["returns"]>[number] };
  const retRows: RR[] = list.flatMap((t) => (t.returns ?? []).map((x) => ({ t, x })));
  const rLines = (x: RR["x"]) => (x.lines?.length ? x.lines : x.product_id ? [{ product_id: x.product_id, qty: x.qty ?? 0, sns_expected: x.serials ?? [] }] : []);
  const retCols: Col<RR>[] = [
    { key: "rt", label: L("เลขใบส่งคืน", "Return no.", "退回单号"), get: (r) => r.x.return_no ?? r.x.id.slice(0, 8) },
    { key: "no", label: L("ใบโอนต้นเรื่อง", "Transfer no.", "原调拨单"), get: (r) => r.t.transfer_no },
    { key: "status", label: L("สถานะ", "Status", "状态"), get: (r) => rtSt[r.x.status] ?? r.x.status },
    { key: "reason", label: L("เหตุผล", "Reason", "原因"), get: (r) => [r.x.reason_kind, r.x.reason].filter(Boolean).join(" · ") },
    { key: "outcome", label: L("ส่งคืน/ซ่อม", "Outcome", "去向"), get: (r) => (r.x.outcome === "repair" ? L("ส่งซ่อม", "Repair", "维修") : r.x.outcome ? L("ส่งคืนต้นทาง", "Return to source", "退回调出方") : "") },
    { key: "items", label: L("สินค้า × จำนวน", "Items × qty", "商品 × 数量"), get: (r) => rLines(r.x).map((l) => `${pr.get(l.product_id)?.sku ?? l.product_id.slice(0, 8)} ×${l.qty}`).join(", ") },
    { key: "sn_exp", label: L("SN ที่ต้องคืน", "SNs expected", "应退 SN"), get: (r) => rLines(r.x).flatMap((l) => l.sns_expected ?? []).join(", ") },
    { key: "sn_found", label: L("SN ที่แพ็กส่งคืน", "SNs packed", "已打包 SN"), get: (r) => (r.x.lines ?? []).flatMap((l) => l.sns_found ?? []).join(", ") },
    { key: "sn_back", label: L("SN ที่ต้นทางรับคืน", "SNs received back", "已收回 SN"), get: (r) => (r.x.lines ?? []).flatMap((l) => l.sns_received_back ?? []).join(", ") },
    { key: "carrier", label: L("ขนส่ง", "Carrier", "承运商"), get: (r) => (c.carrierName ? c.carrierName(r.x.carrier) : r.x.carrier) || "" },
    { key: "tracking", label: L("เลขพัสดุ", "Tracking no.", "运单号"), get: (r) => r.x.tracking ?? "" },
    { key: "created_by", label: L("ผู้เปิดใบ", "Created by", "创建人"), type: "person", get: (r) => eName(r.x.created_by ?? r.x.by), person: (r) => r.x.created_by ?? r.x.by },
    { key: "created_at", label: L("เปิดเมื่อ", "Created at", "创建时间"), type: "datetime", get: (r) => ymdhm(r.x.created_at ?? r.x.at) },
    { key: "appr_by", label: L("ผู้อนุมัติ", "Approver", "审批人"), type: "person", get: (r) => eName(r.x.approved_by), person: (r) => r.x.approved_by },
    { key: "appr_at", label: L("อนุมัติเมื่อ", "Approved at", "审批时间"), type: "datetime", get: (r) => ymdhm(r.x.approved_at) },
    { key: "ship_by", label: L("ผู้ส่งคืน", "Shipped by", "发货人"), type: "person", get: (r) => eName(r.x.shipped_by ?? r.x.returned_by), person: (r) => r.x.shipped_by ?? r.x.returned_by },
    { key: "ship_at", label: L("ส่งคืนเมื่อ", "Shipped at", "发货时间"), type: "datetime", get: (r) => ymdhm(r.x.shipped_at ?? r.x.returned_at) },
    { key: "closed_by", label: L("ผู้ปิดใบ", "Closed by", "关闭人"), type: "person", get: (r) => eName(r.x.closed_by ?? r.x.received_by), person: (r) => r.x.closed_by ?? r.x.received_by },
    { key: "closed_at", label: L("ปิดเมื่อ", "Closed at", "关闭时间"), type: "datetime", get: (r) => ymdhm(r.x.closed_at ?? r.x.received_at) },
    { key: "link", label: L("ลิงก์ใบโอน", "Transfer link", "调拨单链接"), type: "url", get: (r) => url(r.t) },
  ];

  const personKey = (id: string | null | undefined): Person | null => { if (!id) return null; const e = em.get(id); if (!e) return null; const n = eName(id); return { k: e.email ? e.email.toLowerCase() : `emp:${id}`, n, ...(e.photo_url && /^https?:\/\//.test(e.photo_url) ? { a: e.photo_url } : {}) }; };
  return {
    tabs: [
      { name: L("รายการ", "Lines", "明细"), cols: lineCols as Col<unknown>[], rows: lineRows as unknown[] },
      { name: "SN", cols: snCols as Col<unknown>[], rows: snRows as unknown[] },
      { name: L("ผลต่าง", "Discrepancies", "差异"), cols: discCols as Col<unknown>[], rows: discRows as unknown[] },
      { name: L("ใบส่งคืน", "Returns", "退回单"), cols: retCols as Col<unknown>[], rows: retRows as unknown[] },
    ],
    personKey,
  };
}

/** สร้างไฟล์หลายแท็บ (ใช้ทั้งดาวน์โหลด .xlsx และเปิดในชีต) — ตัดแถวตามเพดานทางเทคนิคของชีต (LIMITS.cells · รายงานระบบ — lib/sheets/limits) */
export function transferWorkbook(list: Transfer[], c: TfCtx): { wb: Workbook; truncated: boolean; counts: Record<string, number> } {
  const { tabs, personKey } = transferTables(list, c);
  let budget = LIMITS.cells, truncated = false;
  const counts: Record<string, number> = {};
  const sheets = tabs.map((tab) => {
    const cols = tab.cols.map((x) => ({ key: x.key, label: x.label, ...(x.type ? { type: x.type } : {}) }));
    const fit = Math.max(0, Math.min(tab.rows.length, Math.floor(budget / Math.max(1, cols.length)) - 1));
    if (fit < tab.rows.length) truncated = true;
    const rows = tab.rows.slice(0, fit);
    budget -= (rows.length + 1) * cols.length;
    counts[tab.name] = rows.length;
    const objs = rows.map((r) => Object.fromEntries(tab.cols.map((x) => { const v = x.get(r); return [x.key, v == null ? "" : v]; })));
    const sh = sheetFromTable(tab.name.slice(0, 31), cols, objs);
    // ป้ายคน @ (รหัสพนักงาน → คีย์คนของระบบ) — ไม่พบ = ข้อความเดิม
    tab.cols.forEach((x, ci) => { if (!x.person) return; rows.forEach((r, ri) => { const p = personKey(x.person!(r)); const a = addr(ri + 1, ci); if (p && sh.cells[a]) sh.cells[a] = { ...sh.cells[a], v: p.n, ppl: [p] }; }); });
    return sh;
  });
  const { wb } = sanitizeWorkbook({ sheets });
  return { wb, truncated, counts };
}
