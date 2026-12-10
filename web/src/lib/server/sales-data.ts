// =====================================================================
// โหลดข้อมูลหน้ายอดขาย (บิล POS + ยอดขายระบบเดิม Lark แบบบีบอัด) — ใช้ร่วม: /api/admin/sales-data และลิงก์แชร์มุมมองสาธารณะ
//   allowed = สาขาที่เห็นได้ (null = ทุกสาขา) · own = data_scope own · showCost = เห็นต้นทุน · publicView = ตัดข้อมูลลูกค้าออก
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { legacyCompact, legacyDaily } from "@/lib/server/legacy-sales";
import { aclOk, aclBrands, type Acl } from "@/lib/sso/access";
import { maskNo } from "@/lib/server/edc";

const MAX = 100000, PAGE = 1000; // บิล POS ต่อการโหลด (ยอด Lark ไม่จำกัด) — เกินนี้แสดงคำเตือนในหน้า
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * สิทธิ์รายแบรนด์ (lib/sso/access): acl = ยอดขายที่เห็น · costAcl = ต้นทุน/กำไรที่เห็น · custAcl = ชื่อ/เบอร์ลูกค้าที่เห็น (undefined = ตาม showCost/ไม่จำกัด)
 *   บิลหลายแบรนด์ที่เห็นได้บางส่วน → เหลือเฉพาะรายการที่เห็น และปรับยอดบิล/ส่วนลด/VAT/การชำระตามสัดส่วน (ไม่รั่วยอดแบรนด์อื่น)
 */
export async function loadSalesData(sb: SupabaseClient, opts: { from: Date; to: Date; allowed: string[] | null; showCost: boolean; own: string | null; legacy?: boolean; publicView?: boolean; acl?: Acl; costAcl?: Acl; custAcl?: Acl; hidden?: string[]; financeDetail?: boolean; edcFull?: boolean }) {
  const { from, to, allowed, own } = opts;
  const acl: Acl = opts.acl ?? null;
  const costAcl: Acl = (opts.hidden ?? []).some((k) => k === "cost" || k === "amounts") ? { pairs: [], nb: "none" } : opts.costAcl !== undefined ? opts.costAcl : opts.showCost ? null : { pairs: [], nb: "none" };
  const custAcl: Acl = opts.custAcl ?? null;
  const H = new Set(opts.hidden ?? []); // สิทธิ์รายคอลัมน์ (lib/field-access) — ช่องที่ห้ามเห็น
  const showCost = costAcl === null || costAcl.pairs.length > 0 || costAcl.nb !== "none";
  // ยอดขายระบบเดิม (Lark): ยิงคู่ขนานกับการอ่านบิล POS — ร้านที่ยังไม่จับคู่/อีเวนต์ เห็นเฉพาะผู้ดูทั้งบริษัท · data_scope=own ไม่มี (ระบบเดิมไม่มีผู้ขาย)
  const len = +to - +from, pFrom = new Date(+from - len), pTo = new Date(+from - 1);
  const wantLegacy = opts.legacy !== false && !own;
  const soft = <T,>(p: Promise<T>) => p.catch((e) => { console.error("[sales-data:legacy]", e instanceof Error ? e.message : e); return null; });
  const legacyP = wantLegacy ? soft(legacyCompact(sb, from.toISOString(), to.toISOString(), allowed, acl)) : Promise.resolve(null);
  const legacyPrevP = wantLegacy ? soft(legacyDaily(sb, pFrom.toISOString(), pTo.toISOString(), allowed, acl)) : Promise.resolve(null);

  // คำถามที่ไม่ขึ้นกับบิล — ยิงพร้อมกันตั้งแต่ต้น (เดิมรอทีละตัวหลังโหลดบิลเสร็จ)
  let bq = sb.from("branches").select("id,code,name,name_th,brand_id,province,branch_type,is_active").eq("is_active", true).order("code");
  if (allowed !== null) bq = bq.in("id", allowed.length ? allowed : ["00000000-0000-0000-0000-000000000000"]);
  let posQ = sb.from("org_positions").select("branch_id,employee_id,title").limit(5000);
  if (allowed !== null) posQ = posQ.in("branch_id", allowed.length ? allowed : ["00000000-0000-0000-0000-000000000000"]);
  if (own) posQ = posQ.eq("employee_id", own);
  const scopeIn = <T extends { in: (c: string, v: string[]) => T }>(q: T) => (allowed !== null ? q.in("branch_id", allowed.length ? allowed : ["00000000-0000-0000-0000-000000000000"]) : q);
  const adjP = Promise.all([
    scopeIn(sb.from("returns").select("branch_id,refund_amount,kind,type,exchange_state,exchange_refund,completed_at").eq("status", "completed").gte("completed_at", from.toISOString()).lte("completed_at", to.toISOString()).limit(5000)),
    scopeIn(sb.from("credit_notes").select("branch_id,amount_total,kind,issued_at").eq("kind", "discount").gte("issued_at", from.toISOString()).lte("issued_at", to.toISOString()).limit(5000)),
  ]);
  let pq = sb.from("orders").select(`branch_id,grand_total,status,channel,created_at,sale_occurred_at,cashier_id,salesperson_id${acl !== null ? ",order_items(line_total,products(brand_id))" : ""}`).gte("created_at", pFrom.toISOString()).lte("created_at", pTo.toISOString()).limit(20000);
  if (allowed !== null) pq = pq.in("branch_id", allowed.length ? allowed : ["00000000-0000-0000-0000-000000000000"]);
  if (own) pq = pq.or(`cashier_id.eq.${own},salesperson_id.eq.${own}`);
  const branchesP = Promise.resolve(bq), posP = Promise.resolve(posQ), prevP = Promise.resolve(pq);
  // บิลในช่วง (เวลาขายจริง = sale_occurred_at ถ้ามี) — ทีละหน้า
  const rows: Row[] = [];
  let truncated = false;
  for (let page = 0; ; page++) {
    let q = sb.from("orders")
      .select(`id,client_uuid,order_no,branch_id,terminal_id,shift_id,cashier_id,salesperson_id,customer_id,customer_name,customer_phone,status,channel,subtotal,discount_total,vat_amount,grand_total,paid_total,change_amount,cost_total,gross_profit,created_at,sale_occurred_at,void_reason,order_items(id,product_id,sku,name,kind,qty,unit_price,discount_amount,line_total,unit_cost,cost_total,gross_profit,salesperson_id,returned_qty,is_gift,products(brand_id)),order_payments(method,amount,acquirer_bank,reference_no,fee_amount${opts.financeDetail ? ",card_brand,card_last4,approval_code,installment_months,edc_terminal_id,tid,received_at" : ""})`)
      .gte("created_at", new Date(+from - 31 * 86400_000).toISOString()).lte("created_at", to.toISOString())
      .order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (allowed !== null) q = q.in("branch_id", allowed.length ? allowed : ["00000000-0000-0000-0000-000000000000"]);
    if (own) q = q.or(`cashier_id.eq.${own},salesperson_id.eq.${own}`);
    const r = await q;
    if (r.error) throw Error(`อ่านบิลไม่สำเร็จ: ${r.error.message}`);
    rows.push(...(r.data ?? []));
    if ((r.data ?? []).length < PAGE) break;
    if (rows.length >= MAX) { truncated = true; break; }
  }
  const inRange = rows.filter((o) => { const t = new Date(o.sale_occurred_at ?? o.created_at); return t >= from && t <= to; });
  const ordersAll = inRange.map((o) => ({
    id: o.id, client_uuid: o.client_uuid, order_no: o.order_no, branch_id: o.branch_id, terminal_id: o.terminal_id, shift_id: o.shift_id,
    cashier_id: o.cashier_id, salesperson_id: o.salesperson_id, customer_id: o.customer_id, customer_name: o.customer_name, customer_phone: o.customer_phone,
    status: o.status, channel: o.channel, subtotal: +o.subtotal, discount_total: +o.discount_total, vat_amount: +o.vat_amount, grand_total: +o.grand_total,
    paid_total: +o.paid_total, change_amount: +o.change_amount, cost_total: showCost ? +o.cost_total : 0, gross_profit: showCost ? +o.gross_profit : 0,
    created_at: o.sale_occurred_at ?? o.created_at, void_reason: o.void_reason, is_offline_origin: false, synced: true, source: "pos" as const,
    items: (o.order_items ?? []).map((i: Row) => ({ id: i.id, product_id: i.product_id, sku: i.sku, name: i.name, kind: i.kind, qty: +i.qty, unit_price: +i.unit_price,
      discount_amount: +i.discount_amount, line_total: +i.line_total, unit_cost: showCost ? +i.unit_cost : 0, cost_total: showCost ? +i.cost_total : 0,
      gross_profit: showCost ? +i.gross_profit : 0, serials: [], salesperson_id: i.salesperson_id, returned_qty: +(i.returned_qty ?? 0), is_gift: !!i.is_gift, brand_id: (i.products as { brand_id?: string | null } | null)?.brand_id ?? null })),
    // ธนาคาร/เลขอ้างอิง/ค่าธรรมเนียม: เฉพาะเรียกจากหน้าการเงิน (สิทธิ์การเงินแล้ว)
    payments: (o.order_payments ?? []).map((p: Row) => (opts.financeDetail ? { method: p.method, amount: +p.amount, acquirer_bank: p.acquirer_bank ?? null, reference_no: p.reference_no ?? null, fee_amount: p.fee_amount == null ? null : +p.fee_amount,
      // ตารางรายการรับเงิน: ประเภทบัตร/4 ตัวท้าย/เลขอนุมัติ/เครื่อง EDC — TID เต็มเฉพาะ edc.manage (อื่น ๆ มาสก์เหมือนหน้าทะเบียน EDC)
      card_brand: p.card_brand ?? null, card_last4: p.card_last4 ?? null, approval_code: p.approval_code ?? null, installment_months: p.installment_months ?? null,
      edc_terminal_id: p.edc_terminal_id ?? null, tid: opts.edcFull ? p.tid ?? null : maskNo(p.tid as string | null), received_at: p.received_at ?? null } : { method: p.method, amount: +p.amount })),
  }));
  // ── บังคับสิทธิ์รายแบรนด์ทีละรายการ ──
  type It = { brand_id: string | null; line_total: number; unit_cost: number; cost_total: number; gross_profit: number };
  const orders = ordersAll.flatMap((o) => {
    const its = o.items as It[];
    const vis = acl === null ? its : its.filter((i) => aclOk(acl, i.brand_id, o.branch_id));
    if (acl !== null && !vis.length && !(its.length === 0 && aclOk(acl, null, o.branch_id))) return [];
    if (costAcl !== null) for (const i of vis) if (!aclOk(costAcl, i.brand_id, o.branch_id)) { i.unit_cost = 0; i.cost_total = 0; i.gross_profit = 0; }
    const out = { ...o, items: vis, partial: false };
    if (vis.length !== its.length) {
      const all = its.reduce((s, i) => s + i.line_total, 0), part = vis.reduce((s, i) => s + i.line_total, 0);
      const k = all ? part / all : 0;
      Object.assign(out, { partial: true, subtotal: o.subtotal * k, discount_total: o.discount_total * k, vat_amount: o.vat_amount * k, grand_total: o.grand_total * k, paid_total: o.paid_total * k, change_amount: 0,
        payments: o.payments.map((p: { method: string; amount: number; fee_amount?: number | null }) => ({ ...p, amount: p.amount * k, fee_amount: p.fee_amount == null ? null : p.fee_amount * k })) });
    }
    if (costAcl !== null) { out.cost_total = vis.reduce((s, i) => s + i.cost_total, 0); out.gross_profit = vis.reduce((s, i) => s + i.gross_profit, 0); }
    if (custAcl !== null && !vis.some((i) => aclOk(custAcl, i.brand_id, o.branch_id))) { out.customer_id = null; out.customer_name = null; out.customer_phone = null; }
    return [out];
  });

  const legacy = await legacyP;

  const branches = ((await branchesP).data ?? []).filter((b) => b.branch_type !== "warehouse");
  // แบรนด์ = ของสาขา + ของสินค้าที่ขายจริง (สาขาคลัง/ร้านรวมหลายแบรนด์ไม่มี brand_id ที่สาขา)
  const brandOk = aclBrands(acl);
  const brandIds = [...new Set([...branches.map((b) => b.brand_id), ...orders.flatMap((o) => o.items.map((i: { brand_id: string | null }) => i.brand_id)), ...(legacy?.skus ?? []).map((k) => k[3])].filter(Boolean))].filter((b) => !brandOk || brandOk.includes(b as string)) as string[];
  // แบรนด์ + พนักงาน อ่านพร้อมกัน (เดิมรอทีละคำถาม)
  const brandsP = brandIds.length ? Promise.resolve(sb.from("brands").select("id,code,name,name_th,name_zh,logo_url").in("id", brandIds)).then((r) => r.data ?? []) : Promise.resolve([]);
  // ตำแหน่งในผังองค์กร (ข้อมูลจริง ตามสาขาที่เห็นได้) — ใช้เทียบผลงานตามตำแหน่ง รวมคนที่ยังไม่มียอดขาย
  const positions = ((await posP).data ?? []).filter((r) => r.title && (acl === null || aclOk(acl, null, r.branch_id as string)));
  const people = [...new Set([...orders.flatMap((o) => [o.cashier_id, o.salesperson_id, ...o.items.map((i: Row) => i.salesperson_id)]), ...positions.map((r) => r.employee_id), ...(legacy?.persons ?? []).map((p) => p[2])].filter(Boolean))] as string[];
  const [brands, employees] = await Promise.all([
    brandsP,
    people.length ? Promise.resolve(sb.from("employees").select("id,employee_code,first_name,last_name,nickname,role,home_branch_id,photo_url,status").in("id", people.slice(0, 1000))).then((r) => r.data ?? []) : Promise.resolve([]),
  ]);
  // ยอดหักออก (ลงตามวันที่เกิด): คืนเงินจากรับคืน · ยกเลิกบิล · ใบลดหนี้ส่วนลด → ยอดสุทธิ
  const [rets, cns] = await adjP;
  const adjustmentsAll = [
    // เปลี่ยนสินค้า (0156): เงินที่คืนจริง = ส่วนต่างที่ทอน (exchange_refund) ไม่ใช่มูลค่าคืนทั้งหมด (ส่วนนั้นเป็นเครดิตจ่ายบิลใหม่ ไม่ได้ออกจากร้าน)
    ...(rets.data ?? []).map((r) => ({ branch_id: r.branch_id, kind: r.kind === "void" ? "void" : "return",
      amount: r.kind === "return" && r.type === "exchange" ? +(r.exchange_refund ?? 0) : +r.refund_amount, at: r.completed_at })).filter((a) => a.amount > 0 || a.kind === "void"),
    ...(cns.data ?? []).map((c) => ({ branch_id: c.branch_id, kind: "credit_note", amount: +c.amount_total, at: c.issued_at })),
  ];
  // ยอดคืน/ใบลดหนี้ระดับสาขา: ผู้ถูกจำกัดแบรนด์เห็นเฉพาะสาขาที่แบรนด์หลักอยู่ในสิทธิ์ (หรือร้านรวมที่สิทธิ์หลักอนุญาต)
  const adjustments = acl === null ? adjustmentsAll : adjustmentsAll.filter((a) => aclOk(acl, null, a.branch_id as string));
  // ช่วงก่อนหน้า (ยาวเท่ากัน) — แถวย่อสำหรับเทียบ % (หน้าเว็บกรองสาขา/แบรนด์/ช่องทางเหมือนช่วงปัจจุบัน)
  const prev = ((await prevP).data ?? [] as Row[]).flatMap((o: Row) => {
    let gt = +o.grand_total;
    if (acl !== null) {
      const its = (o.order_items ?? []) as Row[];
      const all = its.reduce((s, i) => s + +i.line_total, 0), part = its.filter((i) => aclOk(acl, i.products?.brand_id ?? null, o.branch_id)).reduce((s, i) => s + +i.line_total, 0);
      if (its.length ? part === 0 && !its.some((i) => aclOk(acl, i.products?.brand_id ?? null, o.branch_id)) : !aclOk(acl, null, o.branch_id)) return [];
      gt = all ? gt * (part / all) : gt;
    }
    return [{ branch_id: o.branch_id, grand_total: gt, status: o.status, channel: o.channel, created_at: o.sale_occurred_at ?? o.created_at }];
  });
  const legacyPrev = await legacyPrevP;
  // ชื่อ/เบอร์ลูกค้าในยอด Lark: เห็นเฉพาะบิลที่มีสิทธิ์ดูลูกค้า (แบรนด์ของสินค้าในบิล × สาขา)
  if (legacy && custAcl !== null && !opts.publicView) {
    for (const b of legacy.bills as unknown[][]) {
      if (b.length <= 10) continue;
      const br = String(b[0]); const branch = br.startsWith("lark:") ? null : br;
      const items = (b[5] ?? []) as number[][];
      const ok = items.some((it) => aclOk(custAcl, (legacy.skus[it[0]]?.[3] as string | null) ?? null, branch));
      if (!ok) { b[10] = null; b[11] = null; b[12] = null; }
    }
  }
  if (opts.publicView) {
    // ลิงก์สาธารณะ: ไม่ส่งชื่อ/เบอร์ลูกค้า
    for (const o of orders) { o.customer_name = null; o.customer_phone = null; o.customer_id = null; }
    if (legacy) for (const b of legacy.bills) { if (b.length > 10) { b[10] = null; b[11] = null; b[12] = null; } }
  }
  // ── สิทธิ์รายคอลัมน์: ตัดช่องที่ห้ามเห็นออกก่อนส่ง (ทั้งบิล POS และยอด Lark แบบบีบอัด) ──
  if (H.size) {
    type O = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const o of orders as O[]) {
      if (H.has("customer_name")) { o.customer_name = null; o.customer_id = null; }
      if (H.has("customer_phone")) o.customer_phone = null;
      if (H.has("salesperson")) { o.salesperson_id = null; for (const i of o.items) i.salesperson_id = null; }
      if (H.has("cashier")) o.cashier_id = null;
      if (H.has("void_reason")) o.void_reason = null;
      if (H.has("discount")) { o.subtotal = o.subtotal - o.discount_total; o.discount_total = 0; for (const i of o.items) i.discount_amount = 0; }
      if (H.has("vat")) o.vat_amount = 0;
      if (H.has("unit_price")) for (const i of o.items) i.unit_price = 0;
      if (H.has("payment")) o.payments = o.payments.map((p: O) => ({ ...p, method: "hidden" }));
      if (H.has("payment_ref")) o.payments = o.payments.map((p: O) => ({ ...p, acquirer_bank: null, reference_no: null, card_last4: null, approval_code: null, tid: null }));
      if (H.has("amounts")) {
        Object.assign(o, { subtotal: 0, discount_total: 0, vat_amount: 0, grand_total: 0, paid_total: 0, change_amount: 0, cost_total: 0, gross_profit: 0 });
        o.payments = o.payments.map((p: O) => ({ ...p, amount: 0, fee_amount: null }));
        for (const i of o.items) Object.assign(i, { unit_price: 0, discount_amount: 0, line_total: 0, unit_cost: 0, cost_total: 0, gross_profit: 0 });
      }
    }
    if (H.has("amounts")) { for (const p of prev) p.grand_total = 0; for (const a of adjustments) a.amount = 0; if (legacyPrev) for (const d of legacyPrev as unknown as unknown[][]) d[4] = 0; }
    if (legacy) {
      const L = legacy as unknown as { bills: unknown[][]; persons: unknown[]; pays: unknown[] };
      if (H.has("payment")) L.pays = L.pays.map(() => "hidden");
      if (H.has("salesperson")) L.persons = [];
      for (const b of L.bills) {
        if (H.has("customer_name")) { b[10] = null; b[11] = null; }
        if (H.has("customer_phone")) b[12] = null;
        if (H.has("payment_ref")) { b[8] = null; b[9] = null; }
        for (const it of (b[5] ?? []) as number[][]) {
          if (H.has("unit_price") || H.has("amounts")) it[2] = 0;
          if (H.has("discount") || H.has("amounts")) it[3] = 0;
          if (H.has("amounts")) it[4] = 0;
          if ((H.has("discount") || H.has("amounts")) && it.length > 9) it[9] = 0; // ส่วนลดแฝง (0119)
          if (H.has("salesperson")) it[6] = -1;
        }
      }
    }
  }
  return { orders, branches, brands, employees, positions, truncated, show_cost: showCost, adjustments, prev, prev_range: { from: pFrom, to: pTo }, legacy, legacy_prev: legacyPrev, hidden: [...H] };
}
