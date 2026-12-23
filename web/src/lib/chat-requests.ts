// คำขออนุมัติในแชท — ชนิดข้อมูลร่วมหน้าเว็บ/เซิร์ฟเวอร์ + ส่งคำตัดสินไปเส้นทางอนุมัติเดิมของแต่ละเรื่อง
//   แชทไม่มีทางอนุมัติของตัวเอง: สิทธิ์ ขอบเขตสาขา ผู้ขอ≠ผู้อนุมัติ และการปรับสต๊อก ตรวจ/ทำที่ API เดิมทุกครั้ง
export const REQ_KINDS = ["transfer", "return", "adjust", "count"] as const;
export type ReqKind = (typeof REQ_KINDS)[number];
export type ReqStatus = "pending" | "approved" | "rejected" | "cancelled";
export type ReqRef = { kind: ReqKind; id: string };
export type ReqCard = ReqRef & {
  no: string; status: ReqStatus; branch: string; to?: string; by: string | null; mine: boolean; at: string;
  /** รหัสเหตุผล/ประเภท (หน้าเว็บแปลเอง) */ reason?: string; note?: string; amount?: number;
  lines: { sku: string; name: string; qty: number }[]; more: number;
  /** ผลนับ: จำนวนรายการที่นับ / ที่ต่าง */ counted?: number;
  /** คนที่ดูอยู่ตัดสินได้ไหม · self = เรื่องของตัวเอง */ can: boolean; self?: boolean;
  /** ใครตัดสินได้ (ให้ผู้ขอรู้ว่าต้องตามใคร) */ approvers: { pid: string; name: string }[]; approversMore: number;
  decidedBy?: string | null; decidedAt?: string | null; decidedNote?: string | null; href: string;
};
/** null = คนดูไม่มีสิทธิ์เห็นคำขอนี้ */
export type ReqCards = Record<string, ReqCard | null>;
export const reqKey = (r: ReqRef) => `${r.kind}:${r.id}`;
export const isReqKind = (x: unknown): x is ReqKind => REQ_KINDS.includes(x as ReqKind);

/** ปฏิเสธต้องมีเหตุผลเสมอ (ฐานข้อมูลบางเรื่องบังคับอยู่แล้ว) */
export const REJECT_MIN = 3;
export function decideRequest(r: ReqRef, approve: boolean, note: string): { url: string; body: Record<string, unknown> } {
  const n = note.trim().slice(0, 500);
  if (r.kind === "transfer") return { url: "/api/pos/ow-transfers", body: approve ? { action: "approve", pos_transfer_id: r.id, note: n || undefined } : { action: "reject", pos_transfer_id: r.id, reason: n } };
  if (r.kind === "return") return { url: "/api/pos/returns", body: { action: "decide", return_id: r.id, approve, note: n } };
  if (r.kind === "adjust") return { url: "/api/pos/adjustments", body: { action: approve ? "approve" : "reject", id: r.id, note: n || null } };
  return { url: "/api/admin/count-review", body: { action: approve ? "approve" : "reject", id: r.id, note: n } };
}
