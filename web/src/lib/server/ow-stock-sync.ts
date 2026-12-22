// อัปเดตยอด/SN ของสาขาเฉพาะส่วนที่ OneWarehouse บอกว่าเปลี่ยน (แทนการไล่ปรับทั้งสาขา)
//   คิว pos_ow_recheck → อ่าน /v1/stock ล่าสุด → ตั้งยอด · ยังตัดสินไม่ได้ก็เลื่อนไปเช็กใหม่:
//     เพิ่งโอนของ (JST ตามไม่ทัน) 5 นาที · มีบิลขายแทรกตอนกำลังอ่าน 5 วิ · มีบิลที่ JST ยังไม่ตัด 5→60 นาที จนบิลจบ
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { pool } from "@/lib/ow-sync/model";
import { owStockTarget } from "@/lib/ow/stock-target";
import { owCall } from "./ow-write";
import { warehouseLinks } from "./ow-transfers";
import { pendingSaleQty } from "./ow-reconcile";

const SETTLE_MIN = 10, chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
type Kind = "stock" | "serials";
type Item = { branch_id: string; kind: Kind; key: string; stamp: string; tries: number };
/** null = เสร็จ · ตัวเลข = เช็กใหม่ในอีกกี่วินาที */
type Outcome = number | null;

export async function queueRecheck(source: string, branchId: string, kind: Kind, keys: string[], delaySec: number, reason: string): Promise<number> {
  const { data, error } = await supabaseAdmin().rpc("pos_ow_recheck_add", { p_source: source, p_branch: branchId, p_kind: kind, p_keys: keys, p_delay: delaySec, p_reason: reason.slice(0, 200) });
  if (error) throw new Error("recheck_add: " + error.message);
  return Number(data ?? 0);
}

async function settling(source: string, branchId: string): Promise<Set<string>> {
  const r = await supabaseAdmin().from("pos_ow_movements").select("product_id,move_key").eq("source", source).eq("branch_id", branchId).not("move_key", "like", "reconcile%").gt("applied_at", new Date(Date.now() - SETTLE_MIN * 60_000).toISOString()).limit(1000);
  if (r.error) throw new Error("movements_read: " + r.error.message);
  return new Set((r.data ?? []).map((m) => m.product_id as string));
}

export async function syncStockSkus(source: string, branchId: string, warehouseId: string, items: { key: string; tries: number }[]): Promise<Map<string, Outcome>> {
  const sb = supabaseAdmin(), out = new Map<string, Outcome>(), run = randomUUID();
  for (const part of chunk(items, 50)) {
    const skus = part.map((i) => i.key).filter((k) => !k.includes(",")); // API คั่น SKU ด้วย ,
    for (const i of part) out.set(i.key, null);
    if (!skus.length) continue;
    const pr = await sb.from("products").select("id,sku").in("sku", skus);
    if (pr.error) throw new Error("products_read: " + pr.error.message);
    const ids = (pr.data ?? []).map((p) => p.id as string);
    if (!ids.length) continue; // ไม่มีสินค้านี้ใน POS
    // ลำดับสำคัญ: อ่านยอด POS ก่อน แล้วค่อยอ่านบิลค้าง+ยอด OW — มีขายแทรกหลังจากนี้ ยอด POS จะไม่เท่าเดิม ฐานข้อมูลจะไม่ยอมทับ
    const lv = await sb.from("stock_levels").select("product_id,qty_on_hand,qty_reserved").eq("branch_id", branchId).in("product_id", ids);
    if (lv.error) throw new Error("stock_read: " + lv.error.message);
    const cur = new Map((lv.data ?? []).map((x) => [x.product_id as string, { h: Number(x.qty_on_hand), r: Number(x.qty_reserved) }]));
    const [pending, moving] = await Promise.all([pendingSaleQty(branchId, source), settling(source, branchId)]);
    const res = await owCall<{ sku: string; warehouseId: string; qty: number }[]>("GET", `stock?${new URLSearchParams({ warehouseId, skus: skus.join(",") })}`);
    const tries = new Map(part.map((i) => [i.key, i.tries]));
    if (!res.ok || !Array.isArray(res.data)) { for (const s of skus) out.set(s, Math.min(1800, 60 * 2 ** Math.min(5, tries.get(s) ?? 0))); continue; }
    const ow = new Map(res.data.filter((x) => String(x.warehouseId) === warehouseId && Number.isFinite(x.qty)).map((x) => [x.sku, x]));
    await pool(pr.data ?? [], async (p) => {
      const sku = p.sku as string, id = p.id as string, o = ow.get(sku);
      if (!o) return; // OW ไม่มี SKU นี้ = ไม่แตะยอด
      if (moving.has(id)) { out.set(sku, 300); return; }
      const c = cur.get(id) ?? { h: 0, r: 0 }, pend = pending.get(id) ?? 0;
      const target = owStockTarget(o.qty, pend);
      if (target !== c.h) {
        const { data, error } = await sb.rpc("pos_ow_reconcile_stock_if", { p_source: source, p_key: `reconcile:${run}:${branchId}:${id}`, p_branch: branchId, p_product: id, p_target: target, p_ref: `webhook ${run.slice(0, 8)}`, p_onhand: c.h, p_reserved: c.r });
        if (error) { out.set(sku, 60); return; }
        if (!(data as { applied?: boolean })?.applied) { out.set(sku, 5); return; }
      }
      out.set(sku, pend > 0 ? Math.min(3600, 300 * 2 ** Math.min(4, tries.get(sku) ?? 0)) : null);
    }, 6);
  }
  return out;
}

type OwSn = { serialNo: string; sku: string; warehouseId: string | null; status: string; stockType?: string | null };
const GONE: Record<string, string> = { sold: "sold", in_transit: "transferred", transferred: "transferred", scrapped: "scrapped" };
/** สิ่งที่ต้องทำกับ SN หนึ่งตัว — แตะเฉพาะที่ชัดเจน: ของใหม่เข้าสาขา หรือของที่ POS คิดว่ายังอยู่แต่ออกไปแล้ว */
export function serialAction(o: { status: string; stockType?: string | null }, pos: { branch_id: string | null; status: string } | undefined, branchId: string): string | null {
  if (o.status === "in_stock" || o.status === "received") {
    if (o.stockType && !["sellable", "damaged"].includes(o.stockType)) return null; // ยังไม่ขึ้นชั้น / รอตรวจรับคืน = ยังขายไม่ได้
    if (pos && (pos.branch_id === branchId || pos.status === "sold")) return null;
    return o.stockType === "damaged" ? "defective" : "in_stock";
  }
  return pos && pos.branch_id === branchId && pos.status === "in_stock" ? GONE[o.status] ?? null : null;
}

export async function syncBranchSerials(source: string, branchId: string, warehouseId: string): Promise<{ changed: number; wait: Outcome }> {
  const sb = supabaseAdmin(), list: OwSn[] = [];
  let cursor = "";
  for (let page = 0; page < 50; page++) {
    const r = await owCall<{ items?: OwSn[]; nextCursor?: string | null }>("GET", `serials?${new URLSearchParams({ warehouseId, limit: "1000", ...(cursor ? { cursor } : {}) })}`);
    if (!r.ok || !r.data) return { changed: 0, wait: 120 };
    list.push(...(r.data.items ?? []).filter((x) => x.serialNo && String(x.warehouseId) === warehouseId));
    cursor = r.data.nextCursor ?? "";
    if (!cursor) break;
  }
  // รายการจาก OW มีเฉพาะ SN ที่ยังอยู่ในคลัง → ตัวที่ POS คิดว่ายังอยู่แต่ไม่มีในรายการ ถามทีละตัวว่าออกไปแล้วหรือยัง (ไม่รู้จัก = ไม่แตะ)
  const listed = new Set(list.map((x) => x.serialNo)), mine: string[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const r = await sb.from("serials").select("serial_no").eq("branch_id", branchId).eq("status", "in_stock").order("id").range(from, from + 999);
    if (r.error) throw new Error("serials_read: " + r.error.message);
    mine.push(...(r.data ?? []).map((x) => x.serial_no as string));
    if ((r.data ?? []).length < 1000) break;
  }
  await pool(mine.filter((x) => !listed.has(x)).slice(0, 300), async (sn) => {
    const r = await owCall<OwSn>("GET", `serials/${encodeURIComponent(sn)}`);
    if (r.ok && r.data && GONE[r.data.status]) list.push({ ...r.data, serialNo: sn });
  }, 5);
  const prod = new Map<string, string>(), pos = new Map<string, { branch_id: string | null; status: string }>();
  for (const c of chunk([...new Set(list.map((x) => x.sku))], 100)) {
    const r = await sb.from("products").select("id,sku").in("sku", c);
    if (r.error) throw new Error("products_read: " + r.error.message);
    for (const p of r.data ?? []) prod.set(p.sku as string, p.id as string);
  }
  for (const c of chunk(list.map((x) => x.serialNo), 200)) {
    const r = await sb.from("serials").select("product_id,serial_no,branch_id,status").in("serial_no", c);
    if (r.error) throw new Error("serials_read: " + r.error.message);
    for (const s of r.data ?? []) pos.set(`${s.product_id}|${s.serial_no}`, { branch_id: s.branch_id as string | null, status: s.status as string });
  }
  const moving = await settling(source, branchId), run = randomUUID();
  let changed = 0, wait: Outcome = null;
  await pool(list, async (x) => {
    const pid = prod.get(x.sku);
    const st = pid ? serialAction(x, pos.get(`${pid}|${x.serialNo}`), branchId) : null;
    if (!pid || !st) return;
    if (moving.has(pid)) { wait = 300; return; } // POS เพิ่งรับ/ส่งสินค้านี้เอง — รอให้นิ่งก่อน
    const { data, error } = await sb.rpc("pos_ow_apply_movement", { p_source: source, p_key: `reconcile-sn:${run}:${x.serialNo}`, p_branch: branchId, p_product: pid, p_onhand: 0, p_quarantine: 0, p_serials: [x.serialNo], p_serial_status: st, p_ref: `webhook ${run.slice(0, 8)}` });
    if (error) { wait = 120; return; }
    if (data) changed++;
  }, 5);
  return { changed, wait };
}

const g = globalThis as unknown as { __owRecheckBusy?: boolean; __owRecheckAgain?: boolean };
/** ทำคิวที่ถึงเวลา — เรียกหลังได้ event และจากวงรอบทุก 30 วิ */
export async function processRechecks(source: string): Promise<number> {
  if (g.__owRecheckBusy) { g.__owRecheckAgain = true; return 0; } // กำลังทำอยู่ในโปรเซสนี้ — ให้ตัวที่ทำอยู่วนมาหยิบงานใหม่ต่อ
  g.__owRecheckBusy = true;
  try {
    let n = 0;
    do { g.__owRecheckAgain = false; n += await runRechecks(source, 300); } while (g.__owRecheckAgain);
    return n;
  } finally { g.__owRecheckBusy = false; }
}
async function runRechecks(source: string, limit: number): Promise<number> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.rpc("pos_ow_recheck_claim", { p_source: source, p_limit: limit });
  if (error) throw new Error("recheck_claim: " + error.message);
  const rows = (data ?? []) as Item[], links = await warehouseLinks(), groups = new Map<string, Item[]>();
  for (const r of rows) groups.set(`${r.kind}|${r.branch_id}`, [...(groups.get(`${r.kind}|${r.branch_id}`) ?? []), r]);
  for (const items of groups.values()) {
    const { branch_id, kind } = items[0], wh = links.get(branch_id);
    let res = new Map<string, Outcome>();
    try {
      if (wh && kind === "stock") res = await syncStockSkus(source, branch_id, wh, items);
      else if (wh) { const r = await syncBranchSerials(source, branch_id, wh); res = new Map(items.map((i) => [i.key, r.wait])); }
    } catch (e) { console.error("[ow-recheck]", kind, branch_id, e instanceof Error ? e.message : e); res = new Map(items.map((i) => [i.key, 120])); }
    const f = await sb.rpc("pos_ow_recheck_finish", { p_source: source, p_branch: branch_id, p_kind: kind, p_items: items.map((i) => ({ key: i.key, stamp: i.stamp, wait: res.get(i.key) ?? null })) });
    if (f.error) console.error("[ow-recheck:finish]", f.error.message);
  }
  return rows.length;
}

/** รอบสำรอง: ถามเฉพาะที่เปลี่ยนตั้งแต่รอบก่อน เผื่อ webhook หลุด · API ที่ OW ยังไม่เปิด (404) = ข้าม */
export async function sweepOwChanges(source: string, onTransfer: (d: { id: string; orderNo?: string; status?: string; fromWarehouseId?: string; toWarehouseId?: string }) => Promise<unknown>): Promise<void> {
  const sb = supabaseAdmin();
  for (const [branch, wh] of await warehouseLinks()) {
    for (const kind of ["stock", "transfers"] as const) {
      const c = await sb.from("pos_ow_sync_cursor").select("since").eq("source", source).eq("kind", kind).eq("warehouse_id", wh).maybeSingle();
      if (c.error) throw new Error("cursor_read: " + c.error.message);
      const since = new Date((c.data ? Date.parse(c.data.since as string) : Date.now() - 3600_000) - 2 * 60_000).toISOString(), started = new Date().toISOString();
      let ok = true, cursor = "";
      for (let page = 1; page <= 50; page++) {
        if (kind === "stock") {
          const r = await owCall<{ items?: { sku?: string }[]; nextCursor?: string | null; hasMore?: boolean }>("GET", `stock/changes?${new URLSearchParams({ warehouseId: wh, limit: "1000", ...(cursor ? { cursor } : { since }) })}`);
          if (!r.ok) { ok = false; break; }
          const skus = (r.data?.items ?? []).map((x) => x.sku ?? "").filter(Boolean);
          if (skus.length) await queueRecheck(source, branch, "stock", skus, 0, "sweep");
          const next = r.data?.nextCursor ?? "";
          if (!skus.length || !next || next === cursor || r.data?.hasMore === false) break;
          cursor = next;
        } else {
          type Row = { id: string; docNo?: string; status?: string; updatedAt?: string | null; from?: { id?: string }; to?: { id?: string } };
          const r = await owCall<{ items?: Row[]; total?: number; pageSize?: number }>("GET", `transfers?${new URLSearchParams({ warehouseId: wh, updatedSince: since, pageSize: "200", page: String(page) })}`);
          if (!r.ok) { ok = false; break; }
          const rows = r.data?.items ?? [];
          // OW รุ่นเก่า (UAT ตัวเดิม) ไม่กรอง updatedSince ให้ → กรองเอง และไม่ไล่หน้าถัดไป ไม่งั้นอ่านใบเก่าทั้งหมดทุกรอบ
          const recent = rows.filter((t) => t.updatedAt && Date.parse(t.updatedAt) >= Date.parse(since));
          for (const t of recent) await onTransfer({ id: t.id, orderNo: t.docNo, status: t.status, fromWarehouseId: t.from?.id, toWarehouseId: t.to?.id });
          if (!rows.length || recent.length < rows.length || page * (r.data?.pageSize ?? 20) >= (r.data?.total ?? 0)) break;
        }
      }
      // อ่านไม่ครบ = ไม่เลื่อนจุดเริ่ม รอบหน้าถามช่วงเดิมซ้ำ
      if (ok) await sb.from("pos_ow_sync_cursor").upsert({ source, kind, warehouse_id: wh, since: started }, { onConflict: "source,kind,warehouse_id" });
    }
  }
}
