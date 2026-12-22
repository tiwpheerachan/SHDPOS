// เส้นทาง SN รายชิ้น (แผงตามรอยสต๊อก) — รวมจากทุกเอกสารที่เอ่ยถึง SN นี้: ปรับยอดกับคลังกลาง · ใบโอน · บิล · คืน/ยกเลิก · ใบนับ · แก้ SN ในบิล · คำขอโอน
//   อ่านอย่างเดียว · เห็นเฉพาะสาขาในขอบเขต · เอกสารแนบเฉพาะแบรนด์/สาขาที่มีสิทธิ์ (acl) และตามสิทธิ์เอกสาร (can)
import type { SupabaseClient } from "@supabase/supabase-js";
import { aclOk, type Acl } from "@/lib/sso/access";
import { owConfig } from "@/lib/server/ow-gateway";
import { listOrderDocs } from "@/lib/server/order-docs";
import { loadOrder, type Row } from "@/lib/server/order-trace";
import { listTransferDocs } from "@/lib/server/transfer-docs";
import type { OrderDocItem } from "@/lib/doc-types";
import { serialFindings, tidyEvents, type JEvent } from "@/lib/serial-journey";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw Error(r.error.message); return (r.data ?? []) as T; };

export async function serialJourney(sb: SupabaseClient, sn: string, scope: string[] | null, acl: Acl, can: { transferDocs: boolean; traceDocs: boolean }) {
  const none = { serial: null, events: [], findings: [], docs: [] };
  const s = await sb.from("serials").select("id,serial_no,status,branch_id,received_at,sold_at,sold_order_id,product_id,note,warranty_start,warranty_end,created_at,products(sku,name_th,brand_id,warranty_months,brands(name))").eq("serial_no", sn).limit(1);
  const ser = (must(s) as unknown as Row[])[0];
  if (!ser || (scope && ser.branch_id && !scope.includes(ser.branch_id))) return none;
  const see = (b: string | null | undefined) => !scope || !b || scope.includes(b);
  let source = ""; try { source = owConfig().source; } catch { /* ยังไม่ตั้งค่าคลังกลาง → ไม่มีใบโอน */ }

  const [mv, ois, rets, cnts, fixes, reqs] = await Promise.all([
    sb.from("pos_ow_movements").select("branch_id,qty_on_hand,qty_quarantine,serial_status,ref,applied_at,move_key").eq("product_id", ser.product_id).contains("serials", [sn]).order("applied_at"),
    sb.from("order_item_serials").select("order_items(order_id,line_total,qty)").eq("serial_no", sn),
    sb.from("return_items").select("condition,serial_id,serials,returns(return_no,order_id,kind,type,status,branch_id,created_at,reason_code,reason_note,jst_state,requested_by,approved_by)").eq("product_id", ser.product_id).or(`serial_id.eq.${ser.id},serials.neq.{}`),
    sb.from("pos_count_lines").select("session_id,count1_sns,count2_sns,missing_sns,extra_sns,count1_at,count1_by,count2_at,count2_by,pos_count_sessions(count_no,status,branch_id,created_at)").eq("product_id", ser.product_id).or("count1_sns.neq.{},count2_sns.neq.{},missing_sns.neq.{},extra_sns.neq.{}"),
    sb.from("pos_serial_corrections").select("order_id,old_serials,new_serials,reason,actor_id,created_at"),
    sb.from("pos_ow_sn_transfer_requests").select("branch_id,order_no,from_warehouse_name,status,note,created_by,created_at").eq("serial_no", sn),
  ]);
  const M = must(mv) as Row[];
  const has = (a: unknown) => Array.isArray(a) && a.includes(sn);
  const R = (must(rets) as unknown as Row[]).filter((x) => x.serial_id === ser.id || has(x.serials));
  const C = (must(cnts) as unknown as Row[]).filter((x) => has(x.count1_sns) || has(x.count2_sns) || has(x.missing_sns) || has(x.extra_sns));
  const F = (must(fixes) as Row[]).filter((x) => has(x.old_serials) || has(x.new_serials));
  const lines = (must(ois) as unknown as Row[]).map((x) => x.order_items).filter(Boolean) as Row[];
  const orderIds = [...new Set([ser.sold_order_id, ...lines.map((l) => l.order_id), ...R.map((x) => x.returns?.order_id), ...F.map((x) => x.order_id)].filter(Boolean))] as string[];
  const tfNos = [...new Set(M.map((m) => String(m.ref ?? "").split(" ")[0]).filter((x) => /^TF-/i.test(x)))];
  const [ords, tfs] = await Promise.all([
    Promise.all(orderIds.map((id) => loadOrder({ id }))),
    source && tfNos.length ? sb.from("pos_ow_transfers").select("transfer_no,from_branch_id,to_branch_id,status,pos_snapshot").eq("source", source).in("transfer_no", tfNos) : Promise.resolve({ data: [], error: null }),
  ]);
  const O = new Map((ords.filter(Boolean) as Row[]).map((o) => [o.id as string, o]));
  const T = new Map((must(tfs as { data: Row[]; error: null }) as Row[]).map((t) => [t.transfer_no as string, t]));

  const ev: JEvent[] = [];
  for (const m of M) {
    const ref = String(m.ref ?? ""), first = ref.split(" ")[0], sync = String(m.move_key).startsWith("reconcile");
    if (sync) { ev.push({ at: m.applied_at, kind: "sync", branch_id: m.branch_id, ref: null, status: m.serial_status, by: ref.split(" by ")[1]?.trim() || null }); continue; }
    const t = T.get(first), snap = (t?.pos_snapshot ?? {}) as Row;
    const kind = Number(m.qty_on_hand) > 0 || m.serial_status === "in_stock" ? "in" : Number(m.qty_on_hand) < 0 || m.serial_status === "transferred" ? "out" : "status";
    ev.push({ at: m.applied_at, kind, branch_id: m.branch_id, ref: first || null, status: m.serial_status, condition: Number(m.qty_quarantine) ? "quarantine" : null, from: t?.from_branch_id ?? null, to: t?.to_branch_id ?? null, transfer_status: t?.status ?? null,
      carrier: snap.carrier ?? null, tracking: snap.tracking ?? null, jst_no: snap.jst_allocation_no ?? (Object.values((snap.ow_state ?? {}) as Record<string, Row>).map((o) => o.jstAllocationNo).filter(Boolean).join(", ") || null), by: kind === "out" ? snap.shipped_by ?? null : kind === "in" ? snap.received_by ?? null : null });
  }
  const soldIn = new Set([...lines.map((l) => l.order_id), ...(ser.sold_order_id ? [ser.sold_order_id] : [])] as string[]);
  for (const id of soldIn) {
    const o = O.get(id); if (!o) continue; const l = lines.find((x) => x.order_id === id);
    ev.push({ at: o.sale_occurred_at ?? o.created_at, kind: "sale", branch_id: o.branch_id, ref: o.order_no, status: o.status, amount: l ? Number(l.line_total) / Math.max(1, Number(l.qty)) : null, customer: o.customer_name ?? null, seller: o.salesperson_id ?? o.cashier_id ?? null });
  }
  for (const x of R) { const r = x.returns as Row | null; if (r) ev.push({ at: r.created_at, kind: r.kind === "void" ? "void" : "return", branch_id: r.branch_id, ref: r.return_no, status: r.status, condition: x.condition, reason: r.reason_code, note: r.reason_note, jst_state: r.jst_state, by: r.requested_by, approved_by: r.approved_by, other: O.get(r.order_id)?.order_no ?? null }); }
  for (const x of C) { const c = x.pos_count_sessions as Row | null; if (c) ev.push({ at: x.count2_at ?? x.count1_at ?? c.created_at, kind: "count", branch_id: c.branch_id, ref: c.count_no, status: c.status, found: has(x.missing_sns) ? "missing" : has(x.extra_sns) ? "extra" : "found", by: x.count2_by ?? x.count1_by, link: `/admin/work/count/${x.session_id}` }); }
  for (const x of F) { const o = O.get(x.order_id), rm = has(x.old_serials); ev.push({ at: x.created_at, kind: "fix", branch_id: o?.branch_id ?? null, ref: o?.order_no ?? null, side: rm ? "removed" : "added", other: ((rm ? x.new_serials : x.old_serials) as string[]).join(", "), reason: x.reason, by: x.actor_id }); }
  for (const x of must(reqs) as Row[]) ev.push({ at: x.created_at, kind: "request", branch_id: x.branch_id, ref: x.order_no, status: x.status, from: x.from_warehouse_name, note: x.note, by: x.created_by });
  // วันรับเข้าที่ไม่ได้มาจากใบใด: ถ้าตรงกับรอบปรับยอด = คลังกลางเป็นผู้ใส่ ไม่ใช่การรับของ จึงไม่สร้างเหตุการณ์ "รับเข้า" ขึ้นมาเอง
  if (ser.received_at && !ev.some((e) => e.kind === "in") && !ev.some((e) => e.kind === "sync" && Math.abs(Date.parse(e.at) - Date.parse(ser.received_at)) < 60_000)) ev.push({ at: ser.received_at, kind: "in", branch_id: ser.branch_id, ref: null });

  const mine = tidyEvents(ev.filter((e) => see(e.branch_id)));
  const isId = (x: unknown): x is string => typeof x === "string" && UUID.test(x);
  const bids = [...new Set([ser.branch_id, ...mine.flatMap((e) => [e.branch_id, e.from, e.to])].filter(isId))], pids = [...new Set(mine.flatMap((e) => [e.by, e.approved_by, e.seller]).filter(isId))];
  const [brs, emps] = await Promise.all([
    bids.length ? sb.from("branches").select("id,code,name,name_th").in("id", bids) : Promise.resolve({ data: [], error: null }),
    pids.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", pids) : Promise.resolve({ data: [], error: null }),
  ]);
  const B = new Map((must(brs) as Row[]).map((b) => [b.id as string, b])), P = new Map((must(emps) as Row[]).map((e) => [e.id as string, (e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ")).replace(/\s*\([^)]*\)\s*$/, "") as string])); // ตัดตำแหน่งในวงเล็บท้ายชื่อ
  const code = (x?: string | null) => (isId(x) ? (B.get(x)?.code as string) ?? "" : x ?? null), who = (x?: string | null) => (isId(x) ? P.get(x) ?? null : null);
  const age = ["in_stock", "defective", "reserved"].includes(ser.status) && ser.received_at ? Math.max(0, Math.floor((Date.now() - Date.parse(ser.received_at)) / 86400_000)) : null;

  // เอกสารเปิดดู/พิมพ์ได้: เฉพาะแบรนด์×สาขาที่มีสิทธิ์ · ใบโอนต้องมี transfer.request · รายงานภายในต้องมี sales.trace (ตรวจซ้ำที่ /api/doc)
  const p = ser.products as Row | null, brand = p?.brand_id as string | null;
  const okDoc = (b: string | null | undefined) => see(b) && aclOk(acl, brand, b);
  const seenOrders = [...O.values()].filter((o) => okDoc(o.branch_id));
  const docs: { ref: string; type: "order" | "transfer"; at: string; status: string; list: OrderDocItem[] }[] = [
    ...(await Promise.all(seenOrders.map(async (o) => ({ ref: o.order_no as string, type: "order" as const, at: o.sale_occurred_at ?? o.created_at, status: o.status as string, list: (await listOrderDocs(o)).filter((d) => !d.internal || can.traceDocs) })))),
    ...(can.transferDocs ? [...T.values()].filter((t) => okDoc(t.from_branch_id) || okDoc(t.to_branch_id)).map((t) => ({ ref: t.transfer_no as string, type: "transfer" as const, at: (t.pos_snapshot as Row)?.created_at ?? "", status: t.status as string, list: listTransferDocs(t.pos_snapshot as Row) })) : []),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const base = { serial_no: ser.serial_no, status: ser.status, branch_id: ser.branch_id, received_at: ser.received_at, sold_at: ser.sold_at, product_id: ser.product_id, warranty_start: ser.warranty_start, warranty_end: ser.warranty_end, age_days: age };
  const note = String(ser.note ?? "");
  return {
    serial: { ...base, branch_code: code(ser.branch_id) ?? "", branch_name: ser.branch_id ? B.get(ser.branch_id)?.name_th || B.get(ser.branch_id)?.name || "" : "", first_seen: mine[0]?.at ?? ser.created_at, note: /^(reconcile |TF-)/i.test(note) ? null : note || null,
      products: p ? { sku: p.sku, name_th: p.name_th, brand: p.brands?.name ?? "", warranty_months: p.warranty_months } : null },
    events: mine.map((e) => ({ ...e, branch_code: code(e.branch_id) ?? "", from: code(e.from), to: code(e.to), by: who(e.by), approved_by: who(e.approved_by), seller: who(e.seller), ...(e.kind === "sale" && !okDoc(e.branch_id) ? { customer: null, amount: null } : {}) })),
    findings: serialFindings(base, mine), docs,
  };
}
