// =====================================================================
// ศูนย์เอกสาร (Document Center) — ชนิดข้อมูล + ป้ายกำกับ ใช้ร่วมฝั่งเซิร์ฟเวอร์ (/api/admin/documents) และหน้า /admin/documents
//   เอกสารทุกประเภทที่ระบบออกจริง: บิลขาย · ใบกำกับภาษี · ใบลดหนี้ · คืน/เปลี่ยน · รับของทีหลัง · บิลขายย้อนหลัง/ค้างส่ง
//   ใบโอน · ใบรับเข้า (รอบรับของใบโอน) · ใบส่งคืน (จากการรับโอน) · ใบปรับสต๊อก · ผลนับสต๊อก · ปิดงวด
//   มุมมองรายงานที่บันทึก · แดชบอร์ด AI · ลิงก์ที่แชร์ · ชีตงาน
//   แต่ละประเภทเปิดได้ตามสิทธิ์ของประเภทนั้นเท่านั้น (ตรวจที่เซิร์ฟเวอร์ — ดู TYPE_PERMS ใน route)
// =====================================================================
import { tr } from "@/lib/i18n/tr";

export const DC_TYPES = [
  "bill", "tax_invoice", "credit_note", "return", "pickup", "deferred",
  "transfer", "goods_receipt", "transfer_return", "adjustment", "count", "period",
  "view", "ai_dashboard", "share_link", "sheet",
] as const;
export type DcType = (typeof DC_TYPES)[number];

/** หนึ่งแถวในศูนย์เอกสาร */
export type DcRow = {
  key: string;              // `${type}:${id}` ไม่ซ้ำ
  type: DcType;
  id: string;               // รหัสสำหรับเปิดรายละเอียด
  no: string;               // เลขเอกสาร / ชื่อ
  at: string;               // วันเวลา (ISO)
  branch_id: string | null;
  branch: string | null;
  brand: string | null;
  party: string | null;     // ลูกค้า / ผู้ซื้อ / ปลายทาง (ว่างเมื่อไม่มีสิทธิ์ดูข้อมูลลูกค้า)
  amount: number | null;    // null = ไม่มียอด หรือไม่มีสิทธิ์ดู
  status: string;
  by: string | null;        // ผู้สร้าง/ผู้ออก
  ref: string | null;       // เอกสารอ้างอิง (เช่น เลขบิลต้นทาง)
  sub: string | null;       // รายละเอียดสั้น
  href: string | null;      // หน้าต้นทาง
  doc_url: string | null;   // หน้าเอกสาร /doc/[token] (ดู/พิมพ์/PDF) — มีเฉพาะประเภทที่มีแบบฟอร์มเอกสาร
  doc_kind: string | null;  // ชนิดเอกสารสำหรับ DocViewer
  client_uuid?: string | null;
};

export type DcListResponse = {
  rows: DcRow[]; total: number; page: number; size: number;
  counts: Partial<Record<DcType, number>>;
  amounts: Partial<Record<DcType, number>>;
  statuses: { status: string; n: number }[];
  allowed: DcType[];
  branches: { id: string; code: string | null; name: string }[];
  truncated: DcType[];
  range: { from: string; to: string };
};

/** กลุ่มหมวด (ชิปด้านซ้าย) */
export type DcGroup = { key: string; types: DcType[] | null };
export const DC_GROUPS: DcGroup[] = [
  { key: "all", types: null },
  { key: "bill", types: ["bill"] },
  { key: "tax_invoice", types: ["tax_invoice"] },
  { key: "credit_note", types: ["credit_note"] },
  { key: "return", types: ["return"] },
  { key: "pickup", types: ["pickup"] },
  { key: "deferred", types: ["deferred"] },
  { key: "transfer", types: ["transfer"] },
  { key: "goods_receipt", types: ["goods_receipt"] },
  { key: "transfer_return", types: ["transfer_return"] },
  { key: "adjustment", types: ["adjustment"] },
  { key: "count", types: ["count"] },
  { key: "period", types: ["period"] },
  { key: "saved", types: ["view", "ai_dashboard", "share_link"] },
  { key: "sheet", types: ["sheet"] },
  { key: "reports", types: [] },
];

export function dcTypeLabel(t: DcType | string): string {
  switch (t) {
    case "bill": return tr("บิลขาย", "Sales bill", "销售单");
    case "tax_invoice": return tr("ใบกำกับภาษี", "Tax invoice", "增值税发票");
    case "credit_note": return tr("ใบลดหนี้ภายใน (อ้างอิง)", "Internal credit note (ref.)", "内部贷项单（参考）");
    case "return": return tr("คืน / เปลี่ยน", "Return / exchange", "退换货");
    case "pickup": return tr("รับของทีหลัง", "Later pickup", "延后取货");
    case "deferred": return tr("บิลขายย้อนหลัง", "Deferred sale", "补录销售");
    case "transfer": return tr("ใบโอน", "Transfer", "调拨单");
    case "goods_receipt": return tr("ใบรับเข้า", "Goods receipt", "收货单");
    case "transfer_return": return tr("ใบส่งคืน", "Return shipment", "退回单");
    case "adjustment": return tr("ปรับสต๊อก", "Stock adjustment", "库存调整");
    case "count": return tr("ผลนับสต๊อก", "Stock count", "盘点结果");
    case "period": return tr("ปิดงวด", "Period close", "期间结账");
    case "view": return tr("มุมมองรายงาน", "Saved report view", "已存报表视图");
    case "ai_dashboard": return tr("แดชบอร์ด AI", "AI dashboard", "AI 仪表板");
    case "share_link": return tr("ลิงก์ที่แชร์", "Shared link", "分享链接");
    case "sheet": return tr("ชีตงาน", "Work sheet", "工作表");
    default: return t;
  }
}

export function dcGroupLabel(k: string): string {
  if (k === "all") return tr("ทั้งหมด", "All", "全部");
  if (k === "saved") return tr("รายงาน / มุมมองที่บันทึก", "Saved reports & views", "已存报表与视图");
  if (k === "reports") return tr("รายงานทั้งหมด", "All reports", "全部报表");
  return dcTypeLabel(k);
}

/** โทนสีของประเภท (ป้ายในตาราง) */
export const DC_TINT: Record<DcType, string> = {
  bill: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  tax_invoice: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  credit_note: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
  return: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  pickup: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
  deferred: "bg-lime-500/14 text-lime-700 dark:text-lime-300",
  transfer: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  goods_receipt: "bg-green-500/12 text-green-700 dark:text-green-300",
  transfer_return: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  adjustment: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300",
  count: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  period: "bg-slate-500/14 text-slate-700 dark:text-slate-300",
  view: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
  ai_dashboard: "bg-purple-500/12 text-purple-700 dark:text-purple-300",
  share_link: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  sheet: "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300",
};

/** ป้ายสถานะ (สถานะดิบจากแต่ละตาราง → ข้อความ 3 ภาษา) */
export function dcStatusLabel(s: string): string {
  const m: Record<string, [string, string, string]> = {
    completed: ["สำเร็จ", "Completed", "已完成"], paid: ["ชำระแล้ว", "Paid", "已付款"], voided: ["ยกเลิกแล้ว", "Voided", "已作废"],
    refunded: ["คืนเงินแล้ว", "Refunded", "已退款"], partially_refunded: ["คืนบางส่วน", "Partly refunded", "部分退款"], held: ["พักบิล", "Held", "挂单"],
    issued: ["ออกแล้ว", "Issued", "已开具"], cancelled: ["ยกเลิก", "Cancelled", "已取消"], pending: ["รอดำเนินการ", "Pending", "待处理"],
    approved: ["อนุมัติแล้ว", "Approved", "已审批"], rejected: ["ไม่อนุมัติ", "Rejected", "已拒绝"], requested: ["รออนุมัติ", "Requested", "待审批"],
    waiting: ["รอรับของ", "Waiting", "待取货"], ready: ["พร้อมรับ", "Ready", "可取货"], picked_up: ["รับแล้ว", "Picked up", "已取货"], done: ["เสร็จ", "Done", "完成"],
    draft: ["ร่าง", "Draft", "草稿"], pending_approval: ["รออนุมัติ", "Awaiting approval", "待审批"], picking: ["กำลังจัด", "Picking", "拣货中"],
    packed: ["แพ็กแล้ว", "Packed", "已打包"], shipped: ["จัดส่งแล้ว", "Shipped", "已发货"], in_transit: ["ระหว่างทาง", "In transit", "运输中"],
    partial_received: ["รับบางส่วน", "Partly received", "部分收货"], received: ["รับครบ", "Received", "已收货"],
    open: ["เปิดอยู่", "Open", "进行中"], counting: ["กำลังนับ", "Counting", "盘点中"], review: ["รอตรวจ", "In review", "待审核"], recount: ["นับซ้ำ", "Recount", "复盘"],
    scheduled: ["ตามตาราง", "Scheduled", "已排程"], closed: ["ปิดงวดแล้ว", "Closed", "已结账"], reopened: ["เปิดงวดใหม่", "Reopened", "已重开"], superseded: ["ฉบับเก่า", "Superseded", "旧版本"],
    active: ["ใช้งานอยู่", "Active", "有效"], expired: ["หมดอายุ", "Expired", "已过期"], disabled: ["ปิดใช้", "Disabled", "已停用"],
    private: ["ส่วนตัว", "Private", "私人"], shared: ["แชร์แล้ว", "Shared", "已分享"], team: ["แชร์ทีม", "Team", "团队"], people: ["แชร์รายคน", "People", "指定人员"],
    partial: ["รับไปบางส่วน", "Partly picked up", "部分取货"],
    handling: ["กำลังจัดการ", "Handling", "处理中"], closed_case: ["ปิดเคส", "Closed", "已结案"], posted: ["ลงบัญชีแล้ว", "Posted", "已入账"],
  };
  const v = m[s];
  return v ? tr(v[0], v[1], v[2]) : s;
}

export function dcStatusTone(s: string): string {
  if (["voided", "cancelled", "rejected", "refunded", "expired", "disabled"].includes(s)) return "bg-danger/12 text-danger";
  if (["pending", "pending_approval", "requested", "partially_refunded", "partial", "partial_received", "review", "recount", "waiting", "handling", "reopened", "draft"].includes(s)) return "bg-warn/15 text-warn";
  if (["in_transit", "shipped", "picking", "packed", "counting", "open", "ready", "scheduled", "superseded"].includes(s)) return "bg-sky-500/12 text-sky-700 dark:text-sky-300";
  return "bg-ok/12 text-ok";
}
