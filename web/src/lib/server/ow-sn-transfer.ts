// =====================================================================
// POS ↔ OneWarehouse: เช็ก SN ตอนสแกน + ขอโอนเข้าสาขา (ตามเอกสาร OW 21 ธ.ค. 2026)
//   1) GET  /v1/sales/serial-check?branchId=&sku=&serialNo=  → ขายที่สาขานี้ได้ไหม (อ่านอย่างเดียว ~0.1–2 วิ)
//   2) POST /v1/transfers (draft) จากคลังที่ SN อยู่ → คลังของสาขา · opKey คงที่ต่อคำขอ (ส่งซ้ำได้ใบเดิม)
//   3) GET  /v1/transfers/<id> ติดตามสถานะ · POST /v1/transfers/<id>/cancel (เฉพาะ draft)
//   หลักการ: OW ยังไม่เปิด API / เชื่อมไม่ได้ = "ข้าม" (ใช้การตรวจของ POS เดิม) ไม่ขวางการขาย — JST ยังตรวจซ้ำตอนส่งบิลเสมอ
// =====================================================================
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owCall, opKey } from "./ow-write";
import { owWarehouseOf } from "./ow-branch";

export type SerialCheckCode = "serial_bad_format" | "serial_wrong_warehouse" | "serial_unknown" | "serial_not_in_ow" | "serial_wrong_sku" | "serial_not_in_stock" | "serial_not_sellable" | "serial_on_other_sale";
export type SerialCheck = {
  serialNo: string; sku: string; branchId: string; warehouseId: string | null;
  ok: boolean; code: SerialCheckCode | null; message: string | null; serialTracked?: boolean; jstChecked?: boolean;
  found: { sku: string; warehouseId: string; warehouseName?: string | null; status?: string | null; source?: "ow" | "jst" } | null;
};
/** ผลที่หน้าร้านใช้: checked = OW ตอบแล้ว (เชื่อ OW) · skipped = ไม่ได้เช็ก (สาขาไม่ผูก/OW ยังไม่เปิด API/ล่ม) → ใช้การตรวจของ POS */
export type SerialVerdict =
  | { mode: "checked"; result: SerialCheck; toWarehouseId: string | null; canRequest: boolean }
  | { mode: "skipped"; reason: "not_linked" | "unavailable" | "error"; message?: string };

async function owSaleBranchOf(branchId: string): Promise<string | null> {
  const r = await supabaseAdmin().from("pos_ow_sale_branches").select("ow_branch_id").eq("branch_id", branchId).order("source").limit(1).maybeSingle();
  return (r.data?.ow_branch_id as string | undefined) ?? null;
}

export async function checkSerialAtBranch(branchId: string, sku: string, serialNo: string, excludeSaleId?: string | null): Promise<SerialVerdict> {
  const owBranch = await owSaleBranchOf(branchId);
  if (!owBranch) return { mode: "skipped", reason: "not_linked" };
  const qs = new URLSearchParams({ branchId: owBranch, sku, serialNo });
  if (excludeSaleId) qs.set("excludeSaleId", excludeSaleId);
  const r = await owCall<SerialCheck>("GET", `sales/serial-check?${qs}`, undefined, 8_000);
  if (!r.ok) {
    // OW ยังไม่ deploy endpoint นี้ (PR ยังไม่ merge) → เส้นทางเดิมตีความเป็น sale id → sale_not_found
    if (r.status === 404 && r.error?.code === "sale_not_found") return { mode: "skipped", reason: "unavailable" };
    return { mode: "skipped", reason: "error", message: r.error?.message };
  }
  const result = r.data!;
  const toWarehouseId = await owWarehouseOf(branchId);
  return { mode: "checked", result, toWarehouseId, canRequest: result.code === "serial_wrong_warehouse" && !!result.found?.warehouseId && !!toWarehouseId && result.found.warehouseId !== toWarehouseId };
}

// ── คำขอโอน ──
export type SnRequestRow = {
  id: string; branch_id: string; sku: string; serial_no: string; from_warehouse_id: string; from_warehouse_name: string | null; to_warehouse_id: string;
  priority: "normal" | "urgent"; note: string | null; op_key: string; ow_transfer_id: string | null; order_no: string | null; status: string;
  approvers: unknown; last_error: string | null; created_by: string | null; created_at: string; updated_at: string; checked_at: string | null;
};
type OwTransfer = { id: string; orderNo?: string; status?: string; version?: number; approval?: { approvers?: unknown } };
const OPEN = ["sending", "draft", "submitted", "reviewed", "picklist_created", "shipped", "in_transit", "dispatch_partial"];
const KNOWN = new Set(["draft", "submitted", "reviewed", "picklist_created", "shipped", "in_transit", "dispatch_partial", "closed", "cancelled", "rejected"]);

export class SnTransferError extends Error { constructor(message: string, public status = 400) { super(message); } }

/** สร้างคำขอโอน (หรือคืนคำขอที่ยังเปิดอยู่ของ SN เดิม) แล้วส่งเข้า OW */
export async function requestSnTransfer(input: { branchId: string; actorId: string; sku: string; serialNo: string; productId?: string | null; fromWarehouseId: string; fromWarehouseName?: string | null; priority: "normal" | "urgent"; note?: string | null; excludeSaleId?: string | null }): Promise<SnRequestRow> {
  const sb = supabaseAdmin();
  const sn = input.serialNo.trim().toUpperCase();
  const to = await owWarehouseOf(input.branchId);
  if (!to) throw new SnTransferError("สาขานี้ยังไม่ผูกคลัง OneWarehouse — ขอโอนผ่านระบบไม่ได้", 409);
  if (to === input.fromWarehouseId) throw new SnTransferError("SN นี้อยู่คลังของสาขาอยู่แล้ว ไม่ต้องขอโอน", 409);
  // ตรวจซ้ำกับ OW ว่า SN อยู่คลังต้นทางที่ส่งมาจริง (กันส่งคลังต้นทางผิดจากหน้าจอ)
  const v = await checkSerialAtBranch(input.branchId, input.sku, sn, input.excludeSaleId);
  if (v.mode === "checked" && (v.result.code !== "serial_wrong_warehouse" || v.result.found?.warehouseId !== input.fromWarehouseId))
    throw new SnTransferError(v.result.ok ? "SN นี้ขายที่สาขาได้แล้ว ไม่ต้องขอโอน" : v.result.message || "สถานะ SN เปลี่ยนไป — สแกนใหม่อีกครั้ง", 409);
  // คำขอเปิดอยู่ของ SN นี้ = คืนใบเดิม (ไม่สร้างซ้ำ)
  const open = await sb.from("pos_ow_sn_transfer_requests").select("*").eq("branch_id", input.branchId).eq("serial_no", sn).in("status", OPEN).maybeSingle();
  let row = open.data as SnRequestRow | null;
  if (!row) {
    const id = crypto.randomUUID();
    const ins = await sb.from("pos_ow_sn_transfer_requests").insert({
      id, branch_id: input.branchId, product_id: input.productId ?? null, sku: input.sku, serial_no: sn, from_warehouse_id: input.fromWarehouseId, from_warehouse_name: input.fromWarehouseName ?? null,
      to_warehouse_id: to, priority: input.priority, note: input.note?.slice(0, 500) || null, op_key: opKey("sn-transfer", input.branchId, sn, id), status: "sending", created_by: input.actorId,
    }).select("*").single();
    if (ins.error) {
      if (/pos_ow_sn_tr_open/.test(ins.error.message)) throw new SnTransferError("มีคำขอโอน SN นี้ค้างอยู่แล้ว — ดูที่หน้าโอนย้าย", 409);
      throw new SnTransferError(ins.error.message, 500);
    }
    row = ins.data as SnRequestRow;
  }
  if (row.ow_transfer_id) return row; // ส่งสำเร็จไปแล้ว
  return sendToOw(row);
}

async function sendToOw(row: SnRequestRow): Promise<SnRequestRow> {
  const sb = supabaseAdmin();
  const noteLine = [`SN ${row.serial_no}`, row.note].filter(Boolean).join(" — ");
  const r = await owCall<OwTransfer>("POST", "transfers", {
    opKey: row.op_key, fromWarehouseId: row.from_warehouse_id, toWarehouseId: row.to_warehouse_id,
    lines: [{ sku: row.sku, qty: 1, note: noteLine.slice(0, 300) }],
    remark: `ขอโอนจาก POS — SN ${row.serial_no}${row.note ? ` — ${row.note}` : ""}`.slice(0, 300), priority: row.priority,
  });
  const patch = r.ok && r.data?.id
    ? { ow_transfer_id: r.data.id, order_no: r.data.orderNo ?? null, status: KNOWN.has(String(r.data.status)) ? String(r.data.status) : "draft", approvers: r.data.approval?.approvers ?? null, last_error: null, updated_at: new Date().toISOString(), checked_at: new Date().toISOString() }
    : { status: "failed", last_error: r.error?.message ?? "ส่งคำขอโอนไม่สำเร็จ", updated_at: new Date().toISOString() };
  const u = await sb.from("pos_ow_sn_transfer_requests").update(patch).eq("id", row.id).select("*").single();
  if (u.error) throw new SnTransferError(u.error.message, 500);
  if (!r.ok) throw new SnTransferError(`${r.error?.message ?? "ส่งคำขอโอนไม่สำเร็จ"}${r.status === 403 ? " (สิทธิ์ใน OneWarehouse ไม่พอ — ต้องมี branch_staff ที่คลังสาขา)" : ""}`, r.status === 0 ? 503 : 409);
  return u.data as SnRequestRow;
}

/** ลองส่งคำขอที่ล้มเหลวอีกครั้ง (opKey เดิม → ถ้า OW รับไปแล้วจะได้ใบเดิม) */
export async function retrySnTransfer(id: string, branchId: string): Promise<SnRequestRow> {
  const r = await supabaseAdmin().from("pos_ow_sn_transfer_requests").select("*").eq("id", id).eq("branch_id", branchId).maybeSingle();
  if (!r.data) throw new SnTransferError("ไม่พบคำขอนี้", 404);
  const row = r.data as SnRequestRow;
  if (row.status !== "failed") throw new SnTransferError("คำขอนี้ไม่ได้อยู่ในสถานะส่งไม่สำเร็จ", 409);
  const re = await supabaseAdmin().from("pos_ow_sn_transfer_requests").update({ status: "sending" }).eq("id", id).select("*").single();
  if (re.error) throw new SnTransferError(/pos_ow_sn_tr_open/.test(re.error.message) ? "มีคำขอโอน SN นี้ค้างอยู่แล้ว" : re.error.message, 409);
  return sendToOw(re.data as SnRequestRow);
}

/** อัปเดตสถานะคำขอที่ยังเปิดอยู่จาก OW (ทีละไม่เกิน 15 ใบ · อ่านอย่างเดียว) */
export async function refreshSnTransfers(branchId: string): Promise<void> {
  const sb = supabaseAdmin();
  let closedNow = false;
  const r = await sb.from("pos_ow_sn_transfer_requests").select("id,ow_transfer_id").eq("branch_id", branchId).in("status", OPEN.filter((s) => s !== "sending")).not("ow_transfer_id", "is", null).order("checked_at", { ascending: true, nullsFirst: true }).limit(15);
  await Promise.all((r.data ?? []).map(async (x) => {
    const g = await owCall<OwTransfer>("GET", `transfers/${encodeURIComponent(x.ow_transfer_id as string)}`, undefined, 8_000);
    const now = new Date().toISOString();
    if (!g.ok) { await sb.from("pos_ow_sn_transfer_requests").update({ checked_at: now, last_error: g.error?.message ?? null }).eq("id", x.id); return; }
    const st = String(g.data?.status ?? "");
    if (st === "closed") closedNow = true;
    await sb.from("pos_ow_sn_transfer_requests").update({ status: KNOWN.has(st) ? st : "draft", order_no: g.data?.orderNo ?? undefined, approvers: g.data?.approval?.approvers ?? null, last_error: null, checked_at: now, updated_at: now }).eq("id", x.id);
  }));
  // ของเข้าสาขาแล้ว → ตรวจบิลรอแก้ SN ของสาขานี้ทันที (ไม่รอรอบ worker)
  if (closedNow) {
    const { autoHealSnPending } = await import("./ow-sn-pending");
    const { owConfig } = await import("./ow-gateway");
    await autoHealSnPending(owConfig().source, { force: true, branchId }).catch(() => {});
  }
}

export async function listSnTransfers(branchId: string): Promise<SnRequestRow[]> {
  const r = await supabaseAdmin().from("pos_ow_sn_transfer_requests").select("*").eq("branch_id", branchId).order("created_at", { ascending: false }).limit(50);
  if (r.error) throw new SnTransferError(r.error.message, 500);
  return (r.data ?? []) as SnRequestRow[];
}

/** ยกเลิกคำขอ (OW อนุญาตเฉพาะ draft) */
export async function cancelSnTransfer(id: string, branchId: string, reason: string): Promise<SnRequestRow> {
  const sb = supabaseAdmin();
  const r = await sb.from("pos_ow_sn_transfer_requests").select("*").eq("id", id).eq("branch_id", branchId).maybeSingle();
  if (!r.data) throw new SnTransferError("ไม่พบคำขอนี้", 404);
  const row = r.data as SnRequestRow;
  if (row.status === "failed" || !row.ow_transfer_id) {
    const u = await sb.from("pos_ow_sn_transfer_requests").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
    return u.data as SnRequestRow;
  }
  if (row.status !== "draft") throw new SnTransferError("ยกเลิกได้เฉพาะคำขอที่คลังต้นทางยังไม่ส่งเข้าอนุมัติ (draft) — ติดต่อคลังต้นทาง", 409);
  const c = await owCall("POST", `transfers/${encodeURIComponent(row.ow_transfer_id)}/cancel`, { opKey: opKey("sn-transfer-cancel", row.id), reason: reason.slice(0, 200) || "ยกเลิกจาก POS" });
  if (!c.ok) throw new SnTransferError(c.error?.message ?? "ยกเลิกไม่สำเร็จ", 409);
  const u = await sb.from("pos_ow_sn_transfer_requests").update({ status: "cancelled", last_error: null, updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  return u.data as SnRequestRow;
}
