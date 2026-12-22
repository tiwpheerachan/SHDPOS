// =====================================================================
// ตามรอยสต๊อก (ฝั่งเซิร์ฟเวอร์) — สาขา / สินค้า / SN รายชิ้น
//   อายุสต๊อก: สินค้ามี SN = นับจากวันรับเข้าของ SN · ไม่มี SN = เข้าก่อน-ออกก่อน (FIFO) จากสมุดเข้า-ออก (v_stock_history)
//   เส้นทาง SN: การเคลื่อนไหวคลังกลาง (รับ/ส่งโอน/ปรับ) + ขาย + คืน + สถานะปัจจุบัน
// =====================================================================
import { supabaseAdmin } from "@/lib/supabase/admin";

type SB = ReturnType<typeof supabaseAdmin>;
export type Hist = { branch_id: string; product_id: string; type: string; qty_delta: number; ref_no: string | null; note: string | null; occurred_at: string };
export type Layer = { at: string; qty: number; type: string; ref_no: string | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; ; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

/** ล็อตที่ยังเหลือ (FIFO): ทุกการเข้าเป็นล็อต การออกตัดล็อตเก่าก่อน */
export function fifoLayers(rows: Hist[]): Layer[] {
  const layers: Layer[] = [];
  for (const r of [...rows].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))) {
    const q = Number(r.qty_delta);
    if (q > 0) layers.push({ at: r.occurred_at, qty: q, type: r.type, ref_no: r.ref_no });
    else { let need = -q; while (need > 0 && layers.length) { const l = layers[0]; const take = Math.min(l.qty, need); l.qty -= take; need -= take; if (l.qty <= 0.0005) layers.shift(); } }
  }
  return layers.filter((l) => l.qty > 0.0005);
}
const days = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86400_000)) : null);

function summarize(rows: Hist[], since: string) {
  const ins = rows.filter((r) => r.qty_delta > 0), outs = rows.filter((r) => r.qty_delta < 0);
  const sum = (xs: Hist[], f?: (r: Hist) => boolean) => xs.filter((r) => !f || f(r)).reduce((s, r) => s + Math.abs(Number(r.qty_delta)), 0);
  const first = ins.reduce<string | null>((m, r) => (!m || r.occurred_at < m ? r.occurred_at : m), null);
  const lastIn = ins.reduce<string | null>((m, r) => (!m || r.occurred_at > m ? r.occurred_at : m), null);
  const lastOut = outs.reduce<string | null>((m, r) => (!m || r.occurred_at > m ? r.occurred_at : m), null);
  return { first_in: first, last_in: lastIn, last_out: lastOut, qty_in: sum(ins), qty_out: sum(outs), sold: sum(outs, (r) => r.type === "sale") - sum(ins, (r) => r.type === "return"),
    transferred_out: sum(outs, (r) => r.type === "transfer_out"), received: sum(ins, (r) => ["transfer_in", "receive"].includes(r.type)), sold_recent: sum(outs, (r) => r.type === "sale" && r.occurred_at >= since) };
}

/** รายละเอียดสาขา: สินค้าทุกตัวที่เคยมี/มีอยู่ · จำนวน · SN · อายุ · รับเข้าเมื่อไร */
export async function branchDetail(sb: SB, branch: string, cost: boolean) {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [levels, hist, sers, br] = await Promise.all([
    pageAll<{ product_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number }>((f, t) => sb.from("stock_levels").select("product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held").eq("branch_id", branch).order("product_id").range(f, t)),
    pageAll<Hist>((f, t) => sb.from("v_stock_history").select("branch_id,product_id,type,qty_delta,ref_no,note,occurred_at").eq("branch_id", branch).order("occurred_at").range(f, t)),
    pageAll<{ product_id: string; serial_no: string; status: string; received_at: string | null; updated_at: string }>((f, t) => sb.from("serials").select("product_id,serial_no,status,received_at,updated_at").eq("branch_id", branch).order("serial_no").range(f, t)),
    sb.from("branches").select("id,code,name,name_th").eq("id", branch).maybeSingle(),
  ]);
  const pids = [...new Set([...levels.map((l) => l.product_id), ...hist.map((h) => h.product_id)])];
  const prods = pids.length ? await pageAll<{ id: string; sku: string; name_th: string; image_url: string | null; track_serial: boolean; cost: number | null; brand_id: string | null }>((f, t) => sb.from("products").select("id,sku,name_th,image_url,track_serial,cost,brand_id").in("id", pids.slice(0, 2000)).order("id").range(f, t)) : [];
  const P = new Map(prods.map((p) => [p.id, p]));
  const LV = new Map(levels.map((l) => [l.product_id, l]));
  const HG = new Map<string, Hist[]>(); for (const h of hist) { const a = HG.get(h.product_id); if (a) a.push(h); else HG.set(h.product_id, [h]); }
  const SG = new Map<string, typeof sers>(); for (const x of sers) { const a = SG.get(x.product_id); if (a) a.push(x); else SG.set(x.product_id, [x]); }
  const rows = pids.map((pid) => {
    const l = LV.get(pid), H = HG.get(pid) ?? [], p = P.get(pid);
    const onHand = Number(l?.qty_on_hand ?? 0);
    const avail = l ? onHand + Number(l.qty_otwo || 0) - Number(l.qty_reserved || 0) - Number(l.qty_reserved_order || 0) - Number(l.qty_quarantine || 0) - Number(l.qty_held || 0) : 0;
    const S = (SG.get(pid) ?? []).filter((s) => ["in_stock", "defective", "reserved"].includes(s.status));
    const layers = p?.track_serial && S.length ? S.filter((s) => s.received_at).map((s) => ({ at: s.received_at!, qty: 1, type: "serial", ref_no: s.serial_no })).sort((a, b) => a.at.localeCompare(b.at)) : fifoLayers(H);
    const oldest = layers[0]?.at ?? null;
    const avgAge = layers.length ? Math.round(layers.reduce((s, x) => s + (days(x.at) ?? 0) * x.qty, 0) / Math.max(1, layers.reduce((s, x) => s + x.qty, 0))) : null;
    return { product_id: pid, sku: p?.sku ?? "", name: p?.name_th ?? "", image_url: p?.image_url ?? null, brand_id: p?.brand_id ?? null, track_serial: !!p?.track_serial,
      on_hand: onHand, available: Math.max(0, avail), reserved: Number(l?.qty_reserved ?? 0) + Number(l?.qty_reserved_order ?? 0), quarantine: Number(l?.qty_quarantine ?? 0), held: Number(l?.qty_held ?? 0), transit: Number(l?.qty_otwo ?? 0),
      value: cost ? onHand * Number(p?.cost ?? 0) : null, ...summarize(H, since), oldest_at: oldest, oldest_days: days(oldest), avg_age_days: avgAge,
      serials: S.map((s) => ({ serial_no: s.serial_no, status: s.status, received_at: s.received_at, age_days: days(s.received_at) })),
      layers: layers.slice(0, 50).map((x) => ({ ...x, age_days: days(x.at) })) };
  }).sort((a, b) => b.on_hand - a.on_hand || (b.last_out ?? "").localeCompare(a.last_out ?? ""));
  return { branch: br.data, rows };
}

/** รายละเอียดสินค้า: อยู่สาขาไหน (ทั้งที่มีอยู่และเคยมี) · ล็อต/อายุ · SN ทุกตัว (รวมขายแล้ว/โอนออก) */
export async function productDetail(sb: SB, product: string, scope: string[] | null, cost: boolean) {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [p, levels, hist, sers] = await Promise.all([
    sb.from("products").select("id,sku,name_th,image_url,track_serial,cost,price,brand_id").eq("id", product).maybeSingle(),
    pageAll<{ branch_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number }>((f, t) => { let q = sb.from("stock_levels").select("branch_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held").eq("product_id", product).order("branch_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<Hist>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,product_id,type,qty_delta,ref_no,note,occurred_at").eq("product_id", product).order("occurred_at").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<{ serial_no: string; status: string; branch_id: string | null; received_at: string | null; sold_at: string | null; sold_order_id: string | null; updated_at: string; note: string | null }>((f, t) => sb.from("serials").select("serial_no,status,branch_id,received_at,sold_at,sold_order_id,updated_at,note").eq("product_id", product).order("serial_no").range(f, t)),
  ]);
  const bids = [...new Set([...levels.map((l) => l.branch_id), ...hist.map((h) => h.branch_id), ...sers.map((s) => s.branch_id).filter(Boolean) as string[]])].filter((b) => !scope || scope.includes(b));
  const brs = bids.length ? (await sb.from("branches").select("id,code,name,name_th").in("id", bids)).data ?? [] : [];
  const orderIds = [...new Set(sers.map((s) => s.sold_order_id).filter(Boolean) as string[])];
  const orders = orderIds.length ? (await sb.from("orders").select("id,order_no,status").in("id", orderIds)).data ?? [] : [];
  const branches = bids.map((bid) => {
    const l = levels.find((x) => x.branch_id === bid), H = hist.filter((h) => h.branch_id === bid), b = brs.find((x) => x.id === bid);
    const onHand = Number(l?.qty_on_hand ?? 0);
    const S = sers.filter((s) => s.branch_id === bid && ["in_stock", "defective", "reserved"].includes(s.status));
    const layers = p.data?.track_serial && S.length ? S.filter((s) => s.received_at).map((s) => ({ at: s.received_at!, qty: 1, type: "serial", ref_no: s.serial_no })).sort((a, c) => a.at.localeCompare(c.at)) : fifoLayers(H);
    return { branch_id: bid, code: b?.code ?? "", name: b?.name_th || b?.name || "", on_hand: onHand, present: onHand > 0,
      available: l ? Math.max(0, onHand + Number(l.qty_otwo || 0) - Number(l.qty_reserved || 0) - Number(l.qty_reserved_order || 0) - Number(l.qty_quarantine || 0) - Number(l.qty_held || 0)) : 0,
      quarantine: Number(l?.qty_quarantine ?? 0), reserved: Number(l?.qty_reserved ?? 0) + Number(l?.qty_reserved_order ?? 0),
      ...summarize(H, since), oldest_at: layers[0]?.at ?? null, oldest_days: days(layers[0]?.at ?? null), layers: layers.slice(0, 50).map((x) => ({ ...x, age_days: days(x.at) })),
      serials_here: S.length };
  }).filter((b) => b.on_hand !== 0 || b.qty_in > 0 || b.qty_out > 0 || b.serials_here > 0)
    .sort((a, b) => Number(b.present) - Number(a.present) || b.on_hand - a.on_hand || (b.last_out ?? "").localeCompare(a.last_out ?? ""));
  const brName = (id: string | null) => { const b = brs.find((x) => x.id === id); return b ? b.code : ""; };
  return {
    product: p.data ? { ...p.data, cost: cost ? p.data.cost : null } : null, branches,
    serials: sers.filter((s) => !s.branch_id || !scope || scope.includes(s.branch_id)).map((s) => ({ ...s, branch_code: brName(s.branch_id), age_days: ["in_stock", "defective", "reserved"].includes(s.status) ? days(s.received_at) : null,
      order_no: orders.find((o) => o.id === s.sold_order_id)?.order_no ?? null })),
    totals: { on_hand: branches.reduce((s, b) => s + b.on_hand, 0), branches_present: branches.filter((b) => b.present).length, branches_ever: branches.length },
  };
}

/** เส้นทาง SN รายชิ้น */
export async function serialJourney(sb: SB, sn: string, scope: string[] | null) {
  const s = await sb.from("serials").select("id,serial_no,status,branch_id,received_at,sold_at,sold_order_id,product_id,note,updated_at,products(sku,name_th)").eq("serial_no", sn).limit(5);
  if (s.error) throw Error(s.error.message);
  const ser = (s.data ?? [])[0] as unknown as { id: string; serial_no: string; status: string; branch_id: string | null; received_at: string | null; sold_at: string | null; sold_order_id: string | null; product_id: string; updated_at: string; products: { sku: string; name_th: string } | null } | undefined;
  if (!ser) return { serial: null, events: [] };
  if (scope && ser.branch_id && !scope.includes(ser.branch_id)) return { serial: null, events: [] };
  const [ow, ois, rets] = await Promise.all([
    sb.from("pos_ow_movements").select("branch_id,qty_on_hand,qty_quarantine,serial_status,ref,applied_at,move_key").contains("serials", [sn]).order("applied_at"),
    sb.from("order_item_serials").select("order_item_id,order_items(order_id,orders(order_no,status,branch_id,created_at))").eq("serial_no", sn),
    sb.from("return_items").select("return_id,condition,returns(return_no,kind,status,branch_id,created_at)").or(`serial_id.eq.${ser.id},serials.cs.{${sn}}`),
  ]);
  type Ev = { at: string; kind: string; branch_id: string | null; ref: string | null; detail: string };
  const ev: Ev[] = [];
  for (const m of ow.data ?? []) {
    const k = String(m.move_key).startsWith("reconcile") ? "sync" : Number(m.qty_on_hand) > 0 || m.serial_status === "in_stock" ? "in" : Number(m.qty_on_hand) < 0 || m.serial_status === "transferred" ? "out" : "status";
    ev.push({ at: m.applied_at as string, kind: k, branch_id: m.branch_id as string, ref: String(m.ref ?? "").split(" ")[0] || null, detail: `${m.serial_status ?? ""}${Number(m.qty_quarantine) ? " · quarantine" : ""} · ${m.ref ?? ""}` });
  }
  for (const x of (ois.data ?? []) as unknown as { order_items: { order_id: string; orders: { order_no: string; status: string; branch_id: string; created_at: string } | null } | null }[]) {
    const o = x.order_items?.orders; if (o) ev.push({ at: o.created_at, kind: "sale", branch_id: o.branch_id, ref: o.order_no, detail: o.status });
  }
  for (const x of (rets.data ?? []) as unknown as { condition: string; returns: { return_no: string; kind: string; status: string; branch_id: string; created_at: string } | null }[]) {
    const r = x.returns; if (r) ev.push({ at: r.created_at, kind: r.kind === "void" ? "void" : "return", branch_id: r.branch_id, ref: r.return_no, detail: `${r.status} · ${x.condition}` });
  }
  if (ser.received_at && !ev.some((e) => e.kind === "in")) ev.push({ at: ser.received_at, kind: "in", branch_id: ser.branch_id, ref: null, detail: "received" });
  ev.sort((a, b) => a.at.localeCompare(b.at));
  const bids = [...new Set([ser.branch_id, ...ev.map((e) => e.branch_id)].filter(Boolean) as string[])];
  const brs = bids.length ? (await sb.from("branches").select("id,code,name,name_th").in("id", bids)).data ?? [] : [];
  const code = (id: string | null) => brs.find((b) => b.id === id)?.code ?? "";
  return { serial: { ...ser, branch_code: code(ser.branch_id), age_days: ["in_stock", "defective", "reserved"].includes(ser.status) ? days(ser.received_at) : null },
    events: ev.filter((e) => !scope || !e.branch_id || scope.includes(e.branch_id)).map((e) => ({ ...e, branch_code: code(e.branch_id) })) };
}

/** คำแนะนำ & ความผิดปกติ: เติมของ (พอขายกี่วัน) · โอนของค้าง · ยอดไม่ระบุที่มา · SN ไม่เท่ายอด · ยอดติดลบ */
export async function stockAdvice(sb: SB, scope: string[] | null, opt: { coverDays: number; targetDays: number; ageDays: number }) {
  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
  // ทุกสาขาที่เห็น (ใช้หาต้นทาง/ปลายทาง)
  const [levels, hist, sers, unknown] = await Promise.all([
    pageAll<{ branch_id: string; product_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number }>((f, t) => { let q = sb.from("stock_levels").select("branch_id,product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held").order("branch_id").order("product_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<Hist>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,product_id,type,qty_delta,ref_no,note,occurred_at").order("occurred_at").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<{ branch_id: string; product_id: string }>((f, t) => { let q = sb.from("serials").select("branch_id,product_id").in("status", ["in_stock", "reserved", "defective"]).order("serial_no").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }), // รวมชำรุด/พักตรวจ เพราะยอดคงเหลือนับรวมอยู่ (กฎเดียวกับหน้าภาพรวม)
    (() => { let q = sb.from("stock_movements").select("id,branch_id,product_id,qty_delta,qty_after,occurred_at,note").eq("type", "manual_adjust").like("note", "ปรับยอดโดยระบบ (ไม่ระบุที่มา)%").order("occurred_at", { ascending: false }).limit(100); if (scope) q = q.in("branch_id", scope); return q; })(),
  ]);
  const key = (b: string, p: string) => `${b}|${p}`;
  const H = new Map<string, Hist[]>(); for (const h of hist) { const k = key(h.branch_id, h.product_id); const a = H.get(k); if (a) a.push(h); else H.set(k, [h]); }
  const snCount = new Map<string, number>(); for (const s of sers) snCount.set(key(s.branch_id, s.product_id), (snCount.get(key(s.branch_id, s.product_id)) ?? 0) + 1);
  const pids = [...new Set([...levels.map((l) => l.product_id), ...(unknown.data ?? []).map((u) => u.product_id as string)])];
  const prods = pids.length ? await pageAll<{ id: string; sku: string; name_th: string; image_url: string | null; track_serial: boolean; is_active: boolean; is_stocked: boolean }>((f, t) => sb.from("products").select("id,sku,name_th,image_url,track_serial,is_active,is_stocked").in("id", pids.slice(0, 3000)).order("id").range(f, t)) : [];
  const P = new Map(prods.map((p) => [p.id, p]));
  const bids = [...new Set(levels.map((l) => l.branch_id))];
  const brs = bids.length ? (await sb.from("branches").select("id,code,name,name_th,is_active").in("id", bids)).data ?? [] : [];
  const B = new Map(brs.map((b) => [b.id, b]));
  type Row = { branch_id: string; product_id: string; on_hand: number; avail: number; v: number; cover: number | null; oldest_days: number | null; sold30: number };
  const rows: Row[] = levels.map((l) => {
    const h = H.get(key(l.branch_id, l.product_id)) ?? [];
    const sold30 = h.filter((x) => x.occurred_at >= since30 && (x.type === "sale" || x.type === "return")).reduce((s, x) => s - Number(x.qty_delta), 0);
    const v = Math.max(0, sold30) / 30;
    const avail = Number(l.qty_on_hand) + Number(l.qty_otwo || 0) - Number(l.qty_reserved || 0) - Number(l.qty_reserved_order || 0) - Number(l.qty_quarantine || 0) - Number(l.qty_held || 0);
    const layers = fifoLayers(h);
    return { branch_id: l.branch_id, product_id: l.product_id, on_hand: Number(l.qty_on_hand), avail, v, cover: v > 0 ? avail / v : null, oldest_days: days(layers[0]?.at ?? null), sold30: Math.max(0, sold30) };
  });
  const byProduct = new Map<string, Row[]>(); for (const r of rows) { const a = byProduct.get(r.product_id); if (a) a.push(r); else byProduct.set(r.product_id, [r]); }
  const pinfo = (id: string) => { const p = P.get(id); return { product_id: id, sku: p?.sku ?? "", name: p?.name_th ?? "", image_url: p?.image_url ?? null }; };
  const binfo = (id: string) => { const b = B.get(id); return { id, code: b?.code ?? "", name: b?.name_th || b?.name || "" }; };
  const surplus = (r: Row) => Math.floor(r.avail - r.v * opt.targetDays);
  // เติมของ: ขายได้อีกไม่ถึง coverDays วัน
  const reorder = rows.filter((r) => r.v > 0 && (r.cover ?? 0) < opt.coverDays && P.get(r.product_id)?.is_stocked !== false).map((r) => {
    const need = Math.max(1, Math.ceil(r.v * opt.targetDays - Math.max(0, r.avail)));
    const src = (byProduct.get(r.product_id) ?? []).filter((x) => x.branch_id !== r.branch_id && surplus(x) > 0).sort((a, b) => surplus(b) - surplus(a))[0];
    return { ...pinfo(r.product_id), to: binfo(r.branch_id), avail: r.avail, per_day: Math.round(r.v * 100) / 100, cover_days: r.cover != null ? Math.round(r.cover * 10) / 10 : null, need,
      from: src ? { ...binfo(src.branch_id), surplus: surplus(src) } : null, qty: src ? Math.min(need, surplus(src)) : need };
  }).sort((a, b) => (a.cover_days ?? 0) - (b.cover_days ?? 0)).slice(0, 200);
  // ของค้าง: อายุ ≥ ageDays และขายช้า → โอนไปสาขาที่ขายดีกว่า
  const aged = rows.filter((r) => r.on_hand > 0 && (r.oldest_days ?? 0) >= opt.ageDays && r.v * 30 < r.on_hand * 0.25).map((r) => {
    const tgt = (byProduct.get(r.product_id) ?? []).filter((x) => x.branch_id !== r.branch_id && x.v > r.v && (x.cover ?? 0) < opt.targetDays).sort((a, b) => b.v - a.v)[0];
    const qty = tgt ? Math.max(1, Math.min(r.on_hand, Math.ceil(tgt.v * opt.targetDays - Math.max(0, tgt.avail)))) : 0;
    return { ...pinfo(r.product_id), from: binfo(r.branch_id), on_hand: r.on_hand, oldest_days: r.oldest_days, per_day_here: Math.round(r.v * 100) / 100,
      to: tgt ? { ...binfo(tgt.branch_id), per_day: Math.round(tgt.v * 100) / 100 } : null, qty };
  }).sort((a, b) => (b.oldest_days ?? 0) - (a.oldest_days ?? 0)).slice(0, 200);
  // ความผิดปกติ
  const snMismatch = rows.filter((r) => P.get(r.product_id)?.track_serial && (snCount.get(key(r.branch_id, r.product_id)) ?? 0) !== r.on_hand && r.on_hand >= 0)
    .map((r) => ({ ...pinfo(r.product_id), branch: binfo(r.branch_id), on_hand: r.on_hand, serials: snCount.get(key(r.branch_id, r.product_id)) ?? 0 })).slice(0, 200);
  const negative = rows.filter((r) => r.on_hand < 0).map((r) => ({ ...pinfo(r.product_id), branch: binfo(r.branch_id), on_hand: r.on_hand }));
  const unknownRows = (unknown.data ?? []).map((u) => ({ ...pinfo(u.product_id as string), branch: binfo(u.branch_id as string), qty_delta: Number(u.qty_delta), qty_after: Number(u.qty_after), at: u.occurred_at as string }));
  return { opt, reorder, aged, anomalies: { sn_mismatch: snMismatch, negative, unknown: unknownRows } };
}

/** ภาพรวม/รายสาขา (ใช้ทั้งหน้าสต๊อกและลิงก์แชร์) */
export async function stockReport(sb: SB, kind: "overview" | "branches", scope: string[] | null, days: number, cost: boolean) {
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const from = new Date(Date.now() + 7 * 3600_000 - (days - 1) * 86400_000).toISOString().slice(0, 10);
  const reply = (d: unknown) => d;
    // ยอดปัจจุบันรายแถว (ตามขอบเขต)
    type SL = { branch_id: string; product_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number; reorder_point: number | null; products: { sku: string; name_th: string; cost: number | null; is_stocked: boolean; reorder_point?: number | null } | null };
    // ทุกคำถามยิงพร้อมกัน (เดิมรอทีละตัว ~6-8 รอบ × ระยะทางถึงฐานข้อมูล = 3-4 วิ)
    const levelsP = pageAll<SL>((f, t) => { let q = sb.from("stock_levels").select("branch_id,product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held,reorder_point,products(sku,name_th,cost,is_stocked)").order("branch_id").order("product_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const avail = (x: SL) => Number(x.qty_on_hand) + Number(x.qty_otwo || 0) - Number(x.qty_reserved || 0) - Number(x.qty_reserved_order || 0) - Number(x.qty_quarantine || 0) - Number(x.qty_held || 0);
    const dailyP = sb.rpc("pos_stock_daily", { p_branches: scope, p_from: from, p_to: today, p_product: null });
    // ความตรงของสมุด: ผลรวมสมุด = ยอดคงเหลือ
    const ledgerSumP = pageAll<{ branch_id: string; product_id: string; qty_delta: number }>((f, t) => { let q = sb.from("stock_movements").select("branch_id,product_id,qty_delta").order("id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const unknownP = sb.from("stock_movements").select("id", { count: "exact", head: true }).eq("type", "manual_adjust").like("note", "ปรับยอดโดยระบบ (ไม่ระบุที่มา)%");
    const histP = pageAll<{ branch_id: string; product_id: string; qty_delta: number; occurred_at: string; type: string }>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,product_id,qty_delta,occurred_at,type").gte("occurred_at", `${from}T00:00:00+07:00`).order("occurred_at").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const brsP = kind === "branches" ? (() => { let q = sb.from("branches").select("id,code,name,name_th,is_active"); if (scope) q = q.in("id", scope); return q; })() : null;
    const lastP = kind === "branches" ? pageAll<{ branch_id: string; occurred_at: string }>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,occurred_at").order("occurred_at", { ascending: false }).range(f, t); if (scope) q = q.in("branch_id", scope); return q.limit(5000); }) : null;
    const [levels, daily, ledgerSum, unknown, hist, brsAll, last] = await Promise.all([levelsP, dailyP, ledgerSumP, unknownP, histP, brsP, lastP]);
    if (daily.error) throw Error(daily.error.message);
    const sums = new Map<string, number>(); for (const m of ledgerSum) sums.set(`${m.branch_id}|${m.product_id}`, (sums.get(`${m.branch_id}|${m.product_id}`) ?? 0) + Number(m.qty_delta));
    const mismatch = levels.filter((x) => Math.abs((sums.get(`${x.branch_id}|${x.product_id}`) ?? 0) - Number(x.qty_on_hand)) > 0.0005);

    if (kind === "branches") {
      const has = new Set(levels.map((x) => x.branch_id));
      const rows = (brsAll?.data ?? []).filter((b) => has.has(b.id as string)).map((b) => {
        const L = levels.filter((x) => x.branch_id === b.id), H = hist.filter((x) => x.branch_id === b.id);
        return { id: b.id, code: b.code, name: b.name_th || b.name, skus: L.filter((x) => Number(x.qty_on_hand) > 0).length, on_hand: L.reduce((s, x) => s + Number(x.qty_on_hand), 0), available: L.reduce((s, x) => s + Math.max(0, avail(x)), 0),
          value: cost ? L.reduce((s, x) => s + Number(x.qty_on_hand) * Number(x.products?.cost ?? 0), 0) : null,
          low: L.filter((x) => x.products?.is_stocked && avail(x) > 0 && avail(x) <= Number(x.reorder_point ?? 0)).length, out: L.filter((x) => x.products?.is_stocked && avail(x) <= 0 && Number(x.qty_on_hand) >= 0).length,
          qty_in: H.filter((x) => x.qty_delta > 0).reduce((s, x) => s + Number(x.qty_delta), 0), qty_out: -H.filter((x) => x.qty_delta < 0).reduce((s, x) => s + Number(x.qty_delta), 0),
          sold: -H.filter((x) => x.type === "sale").reduce((s, x) => s + Number(x.qty_delta), 0), last_move: (last ?? []).find((x) => x.branch_id === b.id)?.occurred_at ?? null,
          mismatch: mismatch.filter((x) => x.branch_id === b.id).length, rows: L.length };
      }).sort((a, b) => b.on_hand - a.on_hand);
      return reply({ rows, cost, days });
    }

    // overview
    const tot = { on_hand: 0, available: 0, transit: 0, reserved: 0, quarantine: 0, held: 0, value: 0, skus: 0, low: 0, out: 0 };
    for (const x of levels) {
      const a = avail(x); tot.on_hand += Number(x.qty_on_hand); tot.available += Math.max(0, a); tot.transit += Number(x.qty_otwo || 0); tot.reserved += Number(x.qty_reserved || 0) + Number(x.qty_reserved_order || 0);
      tot.quarantine += Number(x.qty_quarantine || 0); tot.held += Number(x.qty_held || 0); tot.value += Number(x.qty_on_hand) * Number(x.products?.cost ?? 0);
      if (Number(x.qty_on_hand) > 0) tot.skus++;
      if (x.products?.is_stocked && a > 0 && a <= Number(x.reorder_point ?? 0)) tot.low++;
      if (x.products?.is_stocked && a <= 0) tot.out++;
    }
    if (!cost) tot.value = 0;
    const outBy = new Map<string, number>(), inBy = new Map<string, number>();
    for (const h of hist) { if (h.qty_delta < 0) outBy.set(h.product_id, (outBy.get(h.product_id) ?? 0) - Number(h.qty_delta)); else inBy.set(h.product_id, (inBy.get(h.product_id) ?? 0) + Number(h.qty_delta)); }
    const name = new Map(levels.map((x) => [x.product_id, x.products]));
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, q]) => ({ product_id: id, sku: name.get(id)?.sku ?? "", name: name.get(id)?.name_th ?? "", qty: q,
      on_hand: levels.filter((x) => x.product_id === id).reduce((s, x) => s + Number(x.qty_on_hand), 0) }));
    const byType: Record<string, number> = {}; for (const h of hist) byType[h.type] = (byType[h.type] ?? 0) + Number(h.qty_delta);
    return reply({ cost, days, kpi: tot, daily: daily.data ?? [], byType, topOut: top(outBy), topIn: top(inBy), integrity: { rows: levels.length, mismatch: mismatch.length, unknown: unknown.count ?? 0 } });
}

/** ทะเบียน SN รายตัว (ใช้นับสต๊อกราย SN): สาขา × สินค้า × SN พร้อมสถานะ/วันรับ/อายุ + เทียบจำนวน SN กับยอดคงเหลือ */
export type SerialGroup = { product_id: string; branch_id: string | null; branch_code: string; sku: string; name: string; image_url: string | null; on_hand: number; in_stock: number; serials: { serial_no: string; status: string; received_at: string | null; age_days: number | null; sold_at: string | null; order_no: string | null; updated_at: string; note: string | null }[] };
export async function serialRegister(sb: SB, scope: string[] | null, opt: { statuses: string[] | null; q: string; product: string | null }): Promise<{ groups: SerialGroup[] }> {
  const sers = await pageAll<{ serial_no: string; status: string; branch_id: string | null; product_id: string; received_at: string | null; sold_at: string | null; sold_order_id: string | null; updated_at: string; note: string | null }>((f, t) => {
    let q = sb.from("serials").select("serial_no,status,branch_id,product_id,received_at,sold_at,sold_order_id,updated_at,note").order("product_id").order("serial_no").range(f, t);
    if (scope) q = q.in("branch_id", scope);
    if (opt.statuses?.length) q = q.in("status", opt.statuses);
    if (opt.product) q = q.eq("product_id", opt.product);
    if (opt.q) q = q.ilike("serial_no", `%${opt.q}%`);
    return q;
  });
  let list = sers.slice(0, 20000);
  const pids = [...new Set(list.map((s) => s.product_id))];
  // ค้นด้วย SKU/ชื่อสินค้าด้วย (ถ้าไม่เจอ SN ตรง)
  if (opt.q && !list.length) {
    const pr = await sb.from("products").select("id").or(`sku.ilike.%${opt.q}%,name_th.ilike.%${opt.q}%`).limit(200);
    const ids = (pr.data ?? []).map((p) => p.id as string);
    if (ids.length) return serialRegister(sb, scope, { ...opt, q: "", product: null }).then((r) => ({ ...r, groups: r.groups.filter((g) => ids.includes(g.product_id)) }));
  }
  const prods = pids.length ? await pageAll<{ id: string; sku: string; name_th: string; image_url: string | null; track_serial: boolean }>((f, t) => sb.from("products").select("id,sku,name_th,image_url,track_serial").in("id", pids.slice(0, 3000)).order("id").range(f, t)) : [];
  const P = new Map(prods.map((p) => [p.id, p]));
  const bids = [...new Set(list.map((s) => s.branch_id).filter(Boolean) as string[])];
  const brs = bids.length ? (await sb.from("branches").select("id,code").in("id", bids)).data ?? [] : [];
  const code = new Map(brs.map((b) => [b.id as string, b.code as string]));
  const levels = pids.length ? await pageAll<{ branch_id: string; product_id: string; qty_on_hand: number }>((f, t) => { let q = sb.from("stock_levels").select("branch_id,product_id,qty_on_hand").in("product_id", pids.slice(0, 3000)).order("product_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }) : [];
  const orderIds = [...new Set(list.map((s) => s.sold_order_id).filter(Boolean) as string[])].slice(0, 2000);
  const orders = orderIds.length ? (await sb.from("orders").select("id,order_no").in("id", orderIds)).data ?? [] : [];
  const ord = new Map(orders.map((o) => [o.id as string, o.order_no as string]));
  // กลุ่ม = สินค้า × สาขา
  const groups = new Map<string, SerialGroup>();
  for (const s of list) {
    const k = `${s.product_id}|${s.branch_id ?? ""}`; let g = groups.get(k);
    if (!g) { const p = P.get(s.product_id); g = { product_id: s.product_id, branch_id: s.branch_id, branch_code: s.branch_id ? code.get(s.branch_id) ?? "" : "", sku: p?.sku ?? "", name: p?.name_th ?? "", image_url: p?.image_url ?? null,
      on_hand: Number(levels.find((l) => l.product_id === s.product_id && l.branch_id === s.branch_id)?.qty_on_hand ?? 0), in_stock: 0, serials: [] }; groups.set(k, g); }
    if (["in_stock", "reserved", "defective"].includes(s.status)) g.in_stock++;
    g.serials.push({ serial_no: s.serial_no, status: s.status, received_at: s.received_at, age_days: ["in_stock", "reserved", "defective"].includes(s.status) ? days(s.received_at) : null, sold_at: s.sold_at, order_no: s.sold_order_id ? ord.get(s.sold_order_id) ?? null : null, updated_at: s.updated_at, note: s.note });
  }
  list = [];
  return { groups: [...groups.values()].sort((a, b) => a.branch_code.localeCompare(b.branch_code) || a.sku.localeCompare(b.sku)) };
}

/** สินค้า & SN ชั้นที่ 1: ทุกสินค้าที่มีสต๊อก/เคยมี SN — คงเหลือ · พร้อมขาย · รายสาขา · SN แยกสถานะ · ต่าง */
export async function snProducts(sb: SB, scope: string[] | null) {
  const [sers, levels] = await Promise.all([
    pageAll<{ product_id: string; status: string; branch_id: string | null; updated_at: string }>((f, t) => { let q = sb.from("serials").select("product_id,status,branch_id,updated_at").order("product_id").order("serial_no").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<{ product_id: string; branch_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number; updated_at: string }>((f, t) => { let q = sb.from("stock_levels").select("product_id,branch_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held,updated_at").neq("qty_on_hand", 0).order("product_id").order("branch_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
  ]);
  const pids = [...new Set([...sers.map((s) => s.product_id), ...levels.map((l) => l.product_id)])];
  const bids = [...new Set([...sers.map((s) => s.branch_id), ...levels.map((l) => l.branch_id)].filter(Boolean) as string[])];
  const [prods, brR, bcR] = await Promise.all([
    pids.length ? pageAll<{ id: string; sku: string; name_th: string; image_url: string | null; brand_id: string | null; track_serial: boolean }>((f, t) => sb.from("products").select("id,sku,name_th,image_url,brand_id,track_serial").in("id", pids.slice(0, 5000)).order("id").range(f, t)) : Promise.resolve([]),
    sb.from("brands").select("id,name"),
    bids.length ? sb.from("branches").select("id,code").in("id", bids) : Promise.resolve({ data: [] as { id: string; code: string }[] }),
  ]);
  const brands = new Map((brR.data ?? []).map((b) => [b.id as string, b.name as string]));
  const code = new Map((bcR.data ?? []).map((b) => [b.id as string, b.code as string]));
  const P = new Map(prods.map((p) => [p.id, p]));
  const SG = new Map<string, typeof sers>(); for (const x of sers) { const a = SG.get(x.product_id); if (a) a.push(x); else SG.set(x.product_id, [x]); }
  const LG = new Map<string, typeof levels>(); for (const x of levels) { const a = LG.get(x.product_id); if (a) a.push(x); else LG.set(x.product_id, [x]); }
  const HERE = ["in_stock", "reserved", "defective"];
  const rows = pids.map((pid) => {
    const S = SG.get(pid) ?? [], Lv = LG.get(pid) ?? [], p = P.get(pid);
    const cnt = (st: string) => S.filter((s) => s.status === st).length;
    const here = S.filter((s) => HERE.includes(s.status)).length;
    const onHand = Lv.reduce((s, l) => s + Number(l.qty_on_hand), 0);
    const avail = Lv.reduce((s, l) => s + Math.max(0, Number(l.qty_on_hand) + Number(l.qty_otwo || 0) - Number(l.qty_reserved || 0) - Number(l.qty_reserved_order || 0) - Number(l.qty_quarantine || 0) - Number(l.qty_held || 0)), 0);
    const track = !!p?.track_serial || S.length > 0;
    const times = [...S.map((s) => s.updated_at), ...Lv.map((l) => l.updated_at)];
    return { product_id: pid, sku: p?.sku ?? "", name: p?.name_th ?? "", image_url: p?.image_url ?? null, brand: p?.brand_id ? brands.get(p.brand_id) ?? "" : "", track_serial: track,
      on_hand: onHand, available: avail, quarantine: Lv.reduce((s, l) => s + Number(l.qty_quarantine || 0), 0), stock_branches: Lv.map((l) => ({ id: l.branch_id, code: code.get(l.branch_id) ?? "", qty: Number(l.qty_on_hand) })).sort((a, b) => b.qty - a.qty),
      total: S.length, in_stock: cnt("in_stock"), reserved: cnt("reserved"), defective: cnt("defective"), sold: cnt("sold"), transferred: cnt("transferred"), returned: cnt("returned"),
      here, diff: track ? onHand - here : 0, branches: [...new Set(Lv.filter((l) => Number(l.qty_on_hand) > 0).map((l) => code.get(l.branch_id) ?? ""))].filter(Boolean).sort(),
      last_move: times.reduce<string | null>((m, t) => (!m || t > m ? t : m), null) };
  }).sort((a, b) => b.on_hand - a.on_hand || a.sku.localeCompare(b.sku));
  return { rows };
}

/** รายละเอียดบิล (กดจากเลขบิลในหน้าสต๊อก): หัวบิล · รายการ + SN · การชำระ · ยอด — เคารพขอบเขตสาขา, ทุน/กำไรเฉพาะผู้มีสิทธิ์ */
export async function billDetail(sb: SB, no: string, scope: string[] | null, showCost: boolean) {
  const o = (await sb.from("orders").select("id,order_no,branch_id,cashier_id,salesperson_id,customer_id,customer_name,customer_phone,status,channel,subtotal,discount_total,vat_amount,grand_total,paid_total,change_amount,cost_total,gross_profit,note,reference_no,created_at,sale_occurred_at,voided_at,void_reason,promo_snapshot").eq("order_no", no).maybeSingle()).data;
  if (!o) return { error: "ไม่พบบิล" };
  if (scope && !scope.includes(o.branch_id as string)) return { error: "ไม่มีสิทธิ์ดูบิลของสาขานี้" };
  const [items, pays, sns, br, emps] = await Promise.all([
    sb.from("order_items").select("id,product_id,sku,name,kind,qty,unit_price,discount_amount,line_total,cost_total,gross_profit,returned_qty,is_gift,gift_of_sku,sort_order").eq("order_id", o.id).order("sort_order"),
    sb.from("order_payments").select("method,amount,card_brand,card_last4,acquirer_bank,installment_months,reference_no,received_at").eq("order_id", o.id),
    sb.from("serials").select("serial_no,product_id,status").eq("sold_order_id", o.id),
    sb.from("branches").select("code,name_th,name").eq("id", o.branch_id).maybeSingle(),
    sb.from("employees").select("id,nickname,first_name").in("id", [o.cashier_id, o.salesperson_id].filter(Boolean) as string[]),
  ]);
  const E = new Map((emps.data ?? []).map((e) => [e.id as string, (e.nickname || e.first_name || "") as string]));
  const phone = (o.customer_phone as string | null) ?? "";
  const snBy = new Map<string, string[]>(); for (const s of sns.data ?? []) { const a = snBy.get(s.product_id as string) ?? []; a.push(s.serial_no as string); snBy.set(s.product_id as string, a); }
  return {
    order: { order_no: o.order_no, status: o.status, channel: o.channel, created_at: o.sale_occurred_at ?? o.created_at, branch: br.data ? `${br.data.code} · ${br.data.name_th || br.data.name}` : "", branch_id: o.branch_id,
      cashier: o.cashier_id ? E.get(o.cashier_id) ?? "" : "", salesperson: o.salesperson_id ? E.get(o.salesperson_id) ?? "" : "",
      customer: o.customer_name ?? "", customer_phone: phone ? phone.replace(/\d(?=\d{4})/g, "•") : "", customer_id: o.customer_id,
      subtotal: Number(o.subtotal), discount: Number(o.discount_total), vat: Number(o.vat_amount), total: Number(o.grand_total), paid: Number(o.paid_total), change: Number(o.change_amount),
      cost: showCost ? Number(o.cost_total) : null, profit: showCost ? Number(o.gross_profit) : null, note: o.note, reference_no: o.reference_no, voided_at: o.voided_at, void_reason: o.void_reason,
      coupons: ((o.promo_snapshot as { coupons?: { code?: string }[] } | null)?.coupons ?? []).map((c) => c.code).filter(Boolean) },
    items: (items.data ?? []).map((i) => ({ product_id: i.product_id, sku: i.sku, name: i.name, qty: Number(i.qty), unit_price: Number(i.unit_price), discount: Number(i.discount_amount), total: Number(i.line_total), returned: Number(i.returned_qty || 0), gift: !!i.is_gift, gift_of: i.gift_of_sku,
      cost: showCost ? Number(i.cost_total) : null, profit: showCost ? Number(i.gross_profit) : null, serials: i.product_id ? snBy.get(i.product_id as string) ?? [] : [] })),
    payments: (pays.data ?? []).map((p) => ({ method: p.method, amount: Number(p.amount), detail: [p.card_brand, p.card_last4 ? `••${p.card_last4}` : "", p.acquirer_bank, p.installment_months ? `ผ่อน ${p.installment_months} ด.` : "", p.reference_no].filter(Boolean).join(" · ") })),
  };
}
