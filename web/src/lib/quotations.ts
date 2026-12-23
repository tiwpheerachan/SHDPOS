"use client";
// ใบเสนอราคา: โหมดจริงเก็บที่ระบบกลาง (ทุกเครื่องในสาขาเห็นตรงกัน) · เครื่องเก็บสำเนาไว้เปิดดูตอนเน็ตหลุด · โหมดสาธิตอยู่ในเครื่องเหมือนเดิม
//   ใบเก่าที่เคยอยู่ในเครื่อง → ส่งขึ้นให้อัตโนมัติครั้งแรกที่เปิดหน้า
import { uuidv4 } from "./uuid";
import { nanoid } from "nanoid";
import { db } from "./offline/db";
import { isLiveMode } from "./supabase/client";
import type { Quotation } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const newQuotationId = () => (isLiveMode() ? uuidv4() : nanoid());

async function send(body: unknown) {
  const r = await fetch("/api/pos/quotations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j as { id?: string };
}
const local = async (branchId: string) => (await db().quotations.reverse().sortBy("created_at")).filter((r) => r.branch_id === branchId);

/** รายการของสาขา · stale = อ่านระบบกลางไม่ได้ แสดงสำเนาในเครื่อง */
export async function listQuotations(branchId: string): Promise<{ rows: Quotation[]; stale: boolean }> {
  if (!isLiveMode()) return { rows: await local(branchId), stale: false };
  try {
    // รหัสเดิมของเครื่อง (nanoid) = ยังไม่เคยส่งขึ้น · ส่งสำเร็จแล้วค่อยลบตัวในเครื่อง
    for (const q of (await local(branchId)).filter((x) => !UUID.test(x.id))) {
      try { await send({ action: "save", branch_id: branchId, quotation: q }); await db().quotations.delete(q.id); } catch { /* คงไว้ในเครื่อง ลองใหม่ครั้งหน้า */ }
    }
    const r = await fetch(`/api/pos/quotations?branch_id=${branchId}`, { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const rows = ((await r.json()) as { quotations: Quotation[] }).quotations;
    const left = (await local(branchId)).filter((x) => !UUID.test(x.id));
    await db().transaction("rw", db().quotations, async () => {
      await db().quotations.where("branch_id").equals(branchId).filter((x) => UUID.test(x.id)).delete();
      await db().quotations.bulkPut(rows);
    });
    return { rows: [...left, ...rows], stale: false };
  } catch { return { rows: await local(branchId), stale: true }; }
}
export async function saveQuotation(q: Quotation): Promise<void> {
  if (isLiveMode()) await send({ action: "save", branch_id: q.branch_id, quotation: q });
  await db().quotations.put(q);
}
export async function setQuotationStatus(q: Quotation, status: Quotation["status"]): Promise<void> {
  if (isLiveMode()) await send({ action: "status", branch_id: q.branch_id, id: q.id, status });
  await db().quotations.update(q.id, { status });
}
