// เหตุการณ์จาก OneWarehouse (Webhook) → อัปเดตใบโอน / ยอดจอง / สต๊อก / SN ของสาขาที่ผูกไว้
//   ใช้ event เป็น "สัญญาณให้ไปอ่านค่าล่าสุด" ไม่เชื่อตัวเลขในตัว event → มาซ้ำ มาสลับลำดับ หรือมาจากคนละสภาพแวดล้อม ก็ไม่ทำให้ยอดเพี้ยน
//   transfer.status_changed: ใบโอน + ยอดจองต้นทาง + คำขอโอน SN · received/closed → อ่าน SN ของสาขาใหม่
//   stock.changed: เข้าคิวอ่านยอดใหม่เฉพาะ SKU ที่เปลี่ยน (ow-stock-sync)
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owConfig } from "./ow-gateway";
import { warehouseLinks, owSyncInbound, owRefreshTransfer, owActiveInvalidate } from "./ow-transfers";
import { owSyncReservations } from "./ow-reconcile";
import { refreshSnTransfers } from "./ow-sn-transfer";
import { queueRecheck, processRechecks } from "./ow-stock-sync";

export type OwEvent = { id: string; type: string; occurredAt: string | null; data: Record<string, unknown> };
export type OwTransferChange = { id?: string; orderNo?: string; status?: string; fromWarehouseId?: string | null; toWarehouseId?: string | null };

/** ซองตาม Standard Webhooks = {type, timestamp, data} · ใช้ webhook-id เป็นตัวกันซ้ำ */
export function parseOwEvent(raw: string, id: string): OwEvent | null {
  let b: Record<string, unknown>;
  try { b = JSON.parse(raw); } catch { return null; }
  if (!b || typeof b !== "object" || typeof b.type !== "string" || !b.type) return null;
  if (!b.data || typeof b.data !== "object" || Array.isArray(b.data)) return null;
  const at = typeof b.timestamp === "string" && Number.isFinite(Date.parse(b.timestamp)) ? new Date(b.timestamp).toISOString() : null;
  return { id, type: b.type.slice(0, 60), occurredAt: at, data: b.data as Record<string, unknown> };
}

/** บันทึกลงกล่อง · false = เคยได้รับแล้ว */
export async function storeOwEvent(e: OwEvent): Promise<boolean> {
  const agg = e.data.id ?? e.data.warehouseId;
  const { error } = await supabaseAdmin().from("pos_ow_event_inbox").insert({ id: e.id, event_type: e.type, aggregate_id: agg == null ? null : String(agg).slice(0, 200), occurred_at: e.occurredAt, payload: e.data });
  if (error?.code === "23505") return false;
  if (error) throw new Error("inbox_write: " + error.message);
  return true;
}

/** ใบโอนเปลี่ยนสถานะ — ใช้ร่วมกันทั้งจาก event และรอบดึงสำรอง */
export async function applyTransferChange(d: OwTransferChange): Promise<string | null> {
  const source = owConfig().source, byWh = new Map([...(await warehouseLinks())].map(([b, w]) => [w, b]));
  const to = d.toWarehouseId ? byWh.get(String(d.toWarehouseId)) : undefined, from = d.fromWarehouseId ? byWh.get(String(d.fromWarehouseId)) : undefined;
  if (!to && !from) return null;
  const parts: string[] = [];
  for (const w of [d.toWarehouseId, d.fromWarehouseId]) if (w) owActiveInvalidate(String(w));
  if (to) { const n = await owSyncInbound(to, null); if (n) parts.push(`new ${n}`); }
  if (d.id && await owRefreshTransfer(d.id)) parts.push("refreshed");
  if (from) { await owSyncReservations(from, { fresh: true }); parts.push("reserved"); }
  if (d.id) {
    const rq = await supabaseAdmin().from("pos_ow_sn_transfer_requests").select("branch_id").eq("ow_transfer_id", d.id).limit(1);
    if (rq.data?.[0]) { await refreshSnTransfers(rq.data[0].branch_id as string); parts.push("sn-request"); }
  }
  if (d.status === "received" || d.status === "closed")
    for (const b of [to, from]) if (b) { await queueRecheck(source, b, "serials", ["*"], 0, `transfer ${d.orderNo ?? d.id ?? ""}`); parts.push("serials"); }
  return parts.join(" · ");
}

async function applyEvent(type: string, data: Record<string, unknown>): Promise<string> {
  if (type.startsWith("transfer.")) {
    const d = data as OwTransferChange, r = await applyTransferChange(d);
    return r == null ? "ignored: warehouse not linked" : `${d.orderNo ?? d.id ?? ""} ${d.status ?? ""} · ${r}`.trim();
  }
  if (type === "stock.changed") {
    const wh = String(data.warehouseId ?? ""), branch = [...(await warehouseLinks())].find(([, w]) => w === wh)?.[0];
    if (!branch) return "ignored: warehouse not linked";
    const skus = (Array.isArray(data.items) ? data.items : []).map((i) => (i as { sku?: unknown })?.sku).filter((s): s is string => typeof s === "string" && !!s).slice(0, 1000);
    return `queued ${skus.length ? await queueRecheck(owConfig().source, branch, "stock", skus, 0, "stock.changed") : 0} sku`;
  }
  return "ignored: event type";
}

/** ประมวลผล event ที่ค้าง · ล้ม = ลองใหม่แบบเว้นช่วง (สูงสุด 10 ครั้ง)
 *  ใบโอนเดียวกันทำทีละตัว (0178) → วนหยิบต่อจนหมด เผื่อมีตัวใหม่เข้ามาระหว่างที่ถือใบอยู่ */
export async function drainOwEvents(limit = 10): Promise<number> {
  let total = 0;
  for (let i = 0; i < 5; i++) { const n = await drainOnce(limit); total += n; if (!n) break; }
  if (total) await processRechecks(owConfig().source);
  return total;
}
async function drainOnce(limit: number): Promise<number> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.rpc("pos_ow_claim_events", { p_limit: limit });
  if (error) throw new Error("inbox_claim: " + error.message);
  const rows = ((data ?? []) as { id: string; event_type: string; payload: Record<string, unknown> | null; attempts: number; received_at: string }[]).sort((a, b) => a.received_at.localeCompare(b.received_at));
  for (const r of rows) {
    try {
      const result = await applyEvent(r.event_type, r.payload ?? {});
      await sb.from("pos_ow_event_inbox").update({ processed_at: new Date().toISOString(), leased_until: null, result: result.slice(0, 500) }).eq("id", r.id);
    } catch (e) {
      await sb.from("pos_ow_event_inbox").update({ leased_until: null, result: `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500), next_attempt_at: new Date(Date.now() + Math.min(30, 2 ** (r.attempts - 1)) * 60_000).toISOString() }).eq("id", r.id);
    }
  }
  return rows.length;
}

/** Webhook ใช้งานได้จริงไหม (ตั้ง secret แล้ว และได้ event ใน 24 ชม.) → รอบดึงสำรองช้าลงได้ */
export async function owWebhookAlive(): Promise<boolean> {
  if (!process.env.OW_WEBHOOK_SECRET) return false;
  const r = await supabaseAdmin().from("pos_ow_event_inbox").select("id").gt("received_at", new Date(Date.now() - 86400_000).toISOString()).limit(1);
  return !r.error && !!r.data?.length;
}

/** สรุปสำหรับหน้าเชื่อม OneWarehouse */
export async function owWebhookStatus() {
  const sb = supabaseAdmin(), day = new Date(Date.now() - 86400_000).toISOString();
  const [last, n, stuck, queue] = await Promise.all([
    sb.from("pos_ow_event_inbox").select("event_type,received_at,processed_at,result").order("received_at", { ascending: false }).limit(1),
    sb.from("pos_ow_event_inbox").select("id", { count: "exact", head: true }).gt("received_at", day),
    sb.from("pos_ow_event_inbox").select("id", { count: "exact", head: true }).is("processed_at", null).gte("attempts", 3),
    sb.from("pos_ow_recheck").select("key", { count: "exact", head: true }).eq("source", owConfig().source),
  ]);
  return { configured: !!process.env.OW_WEBHOOK_SECRET, last: last.data?.[0] ?? null, last24h: n.count ?? 0, stuck: stuck.count ?? 0, queue: queue.count ?? 0 };
}
