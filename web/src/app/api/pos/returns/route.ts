// /api/pos/returns — คืนสินค้า / ยกเลิกบิล (โหมดจริง) · เซิร์ฟเวอร์คิดยอดคืนเงินจากบิลจริงและตัดสินทุกอย่าง (0062)
//   GET  ?branch_id=            → คำขอที่รออนุมัติ + ประวัติ 30 วันของสาขา
//   POST {action:"request", ...} → ขอคืน/ยกเลิก (ผู้มีสิทธิ์อนุมัติเอง = อนุมัติทันที)
//   POST {action:"decide", return_id, approve, note} → อนุมัติ/ปฏิเสธ (return.approve)
//   POST {action:"jst_done", return_id}              → บันทึกว่าทำรับคืนใน JST แล้ว (return.approve / integration.manage)
//   GET  ?find=&branch_id=        → หาบิลเดิมจาก เลขบิล · SN ที่ขายไป · เบอร์โทร (สาขาที่เห็นได้ · 365 วัน)
//   GET  ?replacement=&branch_id= → สแกนของใหม่ที่จะเปลี่ยนให้ (SN หรือ SKU) → สินค้า + ขายได้ไหม (0156 pos_exchange_check)
//   POST {action:"check", branch_id, lines}          → ตรวจของใหม่หลายบรรทัด (มีในสาขา · ไม่ถูกระงับ/จอง · SN อยู่สาขานี้)
//   POST {action:"settle", return_id, method, note}  → ลูกค้าไม่รับของใหม่ → คืนเงินแทน (return.approve)
//   เปลี่ยนสินค้า (0156): คำขอแนบแผน {exchange:{lines:[{from_item, from_serial, to_product_id, to_serial, qty, to_unit_price}]}}
//     อนุมัติแล้ว = เครดิตรอใช้ · ขายของใหม่ที่หน้าขาย (Checkout กลาง) ระบบใส่ "เครดิตจากการคืน RT-…" ให้เอง ลูกค้าจ่ายแค่ส่วนต่าง
//   สาขาผูกคลังกลาง + บิลถึง JST แล้ว: ไม่คืนสต๊อก POS · สร้างงาน "ทำรับคืนใน JST" (OW ยังไม่มี API ยกเลิก/คืนบิล)
import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/server/same-origin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { withEffectivePrices } from "@/lib/server/effective-prices";
import { verifyDocToken } from "@/lib/server/doc-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const ERR: Record<string, string> = {
  return_order_not_found: "ไม่พบบิลในระบบกลาง", return_order_not_returnable: "บิลนี้ถูกยกเลิกหรือคืนครบแล้ว",
  return_branch_forbidden: "ไม่มีสิทธิ์ในสาขาของบิลนี้", void_has_returns: "บิลนี้มีการคืนสินค้าแล้ว ยกเลิกทั้งบิลไม่ได้ — ใช้การคืนรายการแทน",
  return_qty_exceeds: "จำนวนคืนเกินที่ขาย (รวมคำขอที่รออนุมัติ)", return_serials_required: "กรุณาสแกน/เลือก SN ที่คืนให้ครบตามจำนวน",
  return_serial_not_in_bill: "SN นี้ไม่ได้อยู่ในบิลนี้", return_invalid_condition: "สภาพสินค้าไม่ถูกต้อง", return_no_items: "ยังไม่ได้เลือกสินค้าที่คืน",
  return_not_found: "ไม่พบคำขอคืน", return_invalid_kind: "ประเภทรายการไม่ถูกต้อง",
  return_serial_already_returned: "SN นี้อยู่ในคำขอคืนอื่นแล้ว", void_has_credit_notes: "บิลนี้มีใบลดหนี้ส่วนลด ยกเลิกทั้งบิลไม่ได้",
  exchange_lines_required: "กรุณาเลือกสินค้าใหม่ที่จะเปลี่ยนให้อย่างน้อย 1 รายการ", exchange_too_many_lines: "รายการเปลี่ยนมากเกินไป",
  exchange_client_uuid_used: "รหัสบิลเปลี่ยนถูกใช้แล้ว — เริ่มใหม่", exchange_from_not_returned: "สินค้าเดิมที่จับคู่ไม่ได้อยู่ในรายการคืน",
  exchange_from_serial_invalid: "SN เดิมที่จับคู่ไม่ได้อยู่ในรายการคืน", exchange_duplicate_serial: "สแกน SN ของใหม่ซ้ำ",
  exchange_pending_approval: "ใบเปลี่ยนนี้ยังรออนุมัติ — ขายของใหม่ได้หลังอนุมัติ", exchange_not_approved: "ใบเปลี่ยนนี้ไม่ได้รับอนุมัติ",
  exchange_already_settled: "ใบเปลี่ยนนี้ปิดไปแล้ว (ขายของใหม่/คืนเงินแล้ว)", exchange_not_settleable: "ใบนี้คืนเงินแทนไม่ได้ (ยังไม่อนุมัติ หรือปิดแล้ว)",
  exchange_other_checkout_has_payment: "มีการรับเงินค้างในการจองเดิมของใบเปลี่ยนนี้ — ตรวจที่ศูนย์ตรวจสอบรายการก่อน",
  exchange_refund_method: "ช่องทางคืนเงินไม่ถูกต้อง", exchange_branch_mismatch: "ต้องขายของใหม่ที่สาขาเดียวกับใบคืน",
};
const CHECK_MSG: Record<string, string> = {
  product_not_found: "ไม่พบสินค้า", product_inactive: "สินค้าปิดขาย", bundle_not_supported: "สินค้าชุดยังเปลี่ยนไม่ได้", product_sale_blocked: "ถูกระงับขายที่สาขานี้",
  insufficient_stock: "สต๊อกที่ขายได้ไม่พอ", invalid_qty: "จำนวนไม่ถูกต้อง", unexpected_serial: "สินค้านี้ไม่มี SN", serial_not_found: "ไม่พบ SN นี้",
  serial_other_branch: "SN นี้อยู่สาขาอื่น", serial_not_in_stock: "SN นี้ไม่ได้อยู่ในสต๊อก (ขายแล้ว/ชำรุด/โอน)", serial_reserved: "SN นี้ถูกจองอยู่",
};
const msg = (m: string) => {
  const ow = /^return_over_window_(blocked|reason_required): (\d+)\/(\d+)/.exec(m);
  if (ow) return ow[1] === "blocked"
    ? `เกินระยะเวลารับคืนตามนโยบายแบรนด์ (ซื้อมา ${ow[2]} วัน · รับได้ ${ow[3]} วัน) — ทำรายการนี้ไม่ได้`
    : `เกินระยะเวลารับคืน (ซื้อมา ${ow[2]} วัน · นโยบาย ${ow[3]} วัน) — ต้องระบุเหตุผล และต้องให้หัวหน้าอนุมัติ`;
  if (m.startsWith("exchange_replacement_unavailable:")) {
    const bad = m.slice(33).trim().split(",").map((x) => { const [i, c] = x.split(":"); return `รายการที่ ${Number(i) + 1}: ${CHECK_MSG[c] ?? c}`; });
    return `ของใหม่ยังเปลี่ยนให้ไม่ได้ — ${bad.join(" · ")}`;
  }
  return ERR[m] ?? m;
};
const REFUND_METHODS = ["cash", "credit_card", "debit_card", "qr_promptpay", "bank_transfer", "edc", "gift"];

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) return null;
  return { profile, authz, actor: authz.employee_id, allowed: await visibleBranchIds(authz) };
}

async function jstTask(sb: ReturnType<typeof supabaseAdmin>, returnId: string) {
  const r = await sb.from("returns").select("id,return_no,branch_id,kind,refund_amount,jst_state,requested_by,orders!returns_order_id_fkey(order_no),return_items(sku,qty,condition,serials)").eq("id", returnId).single();
  if (r.error || !r.data || r.data.jst_state !== "pending") return;
  const d = r.data as unknown as { id: string; return_no: string; branch_id: string; kind: string; refund_amount: number; requested_by: string | null; orders: { order_no: string } | null; return_items: { sku: string; qty: number; condition: string; serials: string[] }[] };
  const lines = d.return_items.map((i) => `• ${i.sku} × ${Number(i.qty)} (${i.condition === "defective" ? "ชำรุด" : "ขายได้"})${i.serials?.length ? ` SN ${i.serials.join(", ")}` : ""}`).join("\n");
  await sb.rpc("pos_ow_issue_upsert", {
    p_kind: "ow_return", p_source: d.id, p_branch: d.branch_id,
    p_title: `${d.kind === "void" ? "ยกเลิกบิล" : "คืนสินค้า"} ${d.return_no}: ทำรับคืนใน JST (บิล ${d.orders?.order_no ?? ""})`,
    p_desc: `บิลนี้ถูกส่งเข้า JST แล้ว แต่ OneWarehouse ยังไม่มี API ยกเลิก/คืนบิล — ให้ทีมคลังกลางทำรับคืน (after-sale) ใน JST:\n${lines}\nยอดคืนเงิน ${d.refund_amount} บาท\n\nเสร็จแล้วกด "ทำใน JST แล้ว" ที่หน้า คืน/เปลี่ยนสินค้า แล้ว "ปรับยอดจาก OW" เพื่อดึงสต๊อกกลับ`,
    p_priority: "high", p_sig: `pending:${d.id}`, p_hint: d.requested_by,
  });
}

export async function GET(req: NextRequest) {
  const c = await ctx(req);
  if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  // ?status_of=uuid,uuid → สถานะบิลในระบบกลาง (ยกเลิก/คืน จากเครื่องอื่นหรือหัวหน้าอนุมัติภายหลัง) ให้เครื่องอัปเดตสำเนาในเครื่อง
  const statusOf = req.nextUrl.searchParams.get("status_of");
  if (statusOf !== null) {
    const ids = statusOf.split(",").filter((x) => UUID.test(x)).slice(0, 300);
    if (!ids.length) return reply({ statuses: {} });
    const o = await supabaseAdmin().from("orders").select("client_uuid,status,branch_id").in("client_uuid", ids);
    if (o.error) return reply({ error: "อ่านสถานะบิลไม่สำเร็จ" }, 503);
    const statuses: Record<string, string> = {};
    for (const r of o.data ?? []) if (c.allowed === null || c.allowed.includes(r.branch_id as string)) statuses[r.client_uuid as string] = r.status as string;
    return reply({ statuses });
  }
  const branch = req.nextUrl.searchParams.get("branch_id") ?? "";
  if (!UUID.test(branch)) return reply({ error: "สาขาไม่ถูกต้อง" }, 400);
  if (c.allowed !== null && !c.allowed.includes(branch)) return reply({ error: "ไม่มีสิทธิ์ในสาขานี้" }, 403);
  const sb = supabaseAdmin();
  const find = req.nextUrl.searchParams.get("find");
  if (find !== null) return reply(await findBills(sb, find, c.allowed));
  // นโยบายรับคืนของบิล (0157): วันที่ซื้อ · ผ่านมากี่วัน · นโยบายรายบรรทัด
  const polOrder = req.nextUrl.searchParams.get("policy_order");
  if (polOrder !== null) {
    if (!UUID.test(polOrder)) return reply({ error: "บิลไม่ถูกต้อง" }, 400);
    const o = await sb.from("orders").select("branch_id").eq("id", polOrder).maybeSingle();
    if (!o.data || (c.allowed !== null && !c.allowed.includes(o.data.branch_id as string))) return reply({ error: ERR.return_order_not_found }, 404);
    const r = await sb.rpc("pos_return_policy_for_order", { p_order: polOrder });
    if (r.error) return reply({ error: "อ่านนโยบายรับคืนไม่สำเร็จ — ตรวจ migration 0157" }, 503);
    return reply(r.data);
  }
  const repl = req.nextUrl.searchParams.get("replacement");
  if (repl !== null) return reply(await replacementLookup(sb, repl, branch));
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const r = await sb.from("returns")
    .select("id,return_no,kind,type,status,reason_code,reason_note,refund_method,refund_amount,requested_by,approved_by,approved_at,created_at,ow_linked,jst_state,points_reversed,decided_note,exchange_state,exchange_planned_total,exchange_credit,exchange_collect,exchange_refund,exchange_client_uuid,purchase_days,over_window,over_window_limit,over_window_reason,needs_approval,paperwork_state,oa_no,ext_cn_no,orders!returns_order_id_fkey(order_no,client_uuid,customer_id,customer_name,customer_phone,created_at,sale_occurred_at),new_order:orders!returns_exchange_order_id_fkey(order_no,client_uuid),return_items(order_item_id,sku,name,qty,line_total,condition,serials),return_exchange_lines(seq,from_order_item_id,from_sku,from_name,from_serial,from_amount,to_product_id,to_sku,to_name,to_serial,to_unit_price,to_amount,qty,sold_serial,sold_amount,price_diff)")
    .eq("branch_id", branch).or(`status.eq.pending_approval,exchange_state.eq.awaiting_sale,created_at.gte.${since}`).order("created_at", { ascending: false }).limit(200);
  if (r.error) return reply({ error: "อ่านรายการคืนไม่สำเร็จ — ตรวจ migration 0156" }, 503);
  return reply({ items: r.data ?? [], can_approve: hasPerm(c.profile.email, c.authz, "return.approve") });
}

type Sb = ReturnType<typeof supabaseAdmin>;
/** หาบิลเดิม: เลขบิลตรงตัว → SN ที่ขายไป (order_item_serials / IMEI) → เบอร์โทร (≥ 9 หลัก) · เฉพาะสาขาที่เห็นได้ · ไม่เกิน 10 บิล */
async function findBills(sb: Sb, raw: string, allowed: string[] | null) {
  const q = raw.trim().slice(0, 80);
  if (q.length < 3) return { bills: [], matched: null };
  const ok = (b: string) => allowed === null || allowed.includes(b);
  const load = async (orderNos: string[], matched: string) => {
    const out = [];
    for (const no of [...new Set(orderNos)].slice(0, 10)) {
      const r = await sb.rpc("pos_lookup_order", { p_order_no: no });
      const d = r.data as { branch_id?: string; items?: { unit_cost?: number }[] } | null;
      if (!r.error && d && ok(String(d.branch_id))) { for (const it of d.items ?? []) it.unit_cost = 0; out.push(d); }
    }
    return { bills: out, matched };
  };
  // QR บนใบเสร็จ = ลิงก์ /doc/<token> (ใบเสร็จของบิล) → หาบิลจาก client_uuid ในโทเคน
  const tok = raw.match(/\/doc\/([A-Za-z0-9._-]+)/)?.[1];
  if (tok) {
    const t = verifyDocToken(tok);
    if (t && UUID.test(t.id)) { const o = await sb.from("orders").select("order_no").eq("client_uuid", t.id).maybeSingle(); if (o.data) return load([o.data.order_no as string], "bill"); }
  }
  const byNo = await sb.from("orders").select("order_no").eq("order_no", q).limit(1);
  if (byNo.data?.length) return load([byNo.data[0].order_no as string], "bill");
  const variants = [...new Set([q, q.toUpperCase(), q.toLowerCase()])];
  const sn = await sb.from("order_item_serials").select("order_item_id,serial_no").in("serial_no", variants).limit(20);
  let itemIds = (sn.data ?? []).map((x) => x.order_item_id as string);
  if (!itemIds.length) {
    const im = await sb.from("serials").select("serial_no").in("imei", variants).limit(5);
    if (im.data?.length) { const s2 = await sb.from("order_item_serials").select("order_item_id").in("serial_no", im.data.map((x) => x.serial_no as string)).limit(20); itemIds = (s2.data ?? []).map((x) => x.order_item_id as string); }
  }
  if (itemIds.length) {
    const its = await sb.from("order_items").select("orders!inner(order_no,status,created_at)").in("id", itemIds);
    const nos = ((its.data ?? []) as unknown as { orders: { order_no: string; status: string; created_at: string } }[])
      .map((x) => x.orders).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((o) => o.order_no);
    if (nos.length) return load(nos, "sn");
  }
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 9) {
    const since = new Date(Date.now() - 365 * 86400_000).toISOString();
    let oq = sb.from("orders").select("order_no").ilike("customer_phone", `%${digits.slice(-9)}`).gte("created_at", since).order("created_at", { ascending: false }).limit(10);
    if (allowed !== null) oq = oq.in("branch_id", allowed);
    const ph = await oq;
    if (ph.data?.length) return load(ph.data.map((x) => x.order_no as string), "phone");
  }
  return { bills: [], matched: null };
}

/** สแกนของใหม่: SN (ตรงตัว/IMEI) หรือ SKU → สินค้า + ราคาขาย ณ สาขา + ผลตรวจขายได้ */
async function replacementLookup(sb: Sb, raw: string, branch: string) {
  const code = raw.trim().slice(0, 80);
  if (code.length < 2) return { found: false };
  const variants = [...new Set([code, code.toUpperCase(), code.toLowerCase()])];
  let productId: string | null = null, serial: string | null = null;
  let s = await sb.from("serials").select("serial_no,product_id").in("serial_no", variants).limit(3);
  if (!s.data?.length) s = await sb.from("serials").select("serial_no,product_id").in("imei", variants).limit(3);
  const atBranch = s.data?.length ? (await sb.from("serials").select("serial_no,product_id,branch_id").in("serial_no", s.data.map((x) => x.serial_no as string))).data?.find((x) => x.branch_id === branch) ?? s.data[0] : null;
  if (atBranch) { productId = atBranch.product_id as string; serial = String(atBranch.serial_no).toUpperCase(); }
  else {
    const p = await sb.from("products").select("id").in("sku", variants).limit(1);
    if (p.data?.length) productId = p.data[0].id as string;
    else { const bc = await sb.from("product_barcodes").select("product_id").in("barcode", variants).limit(1); if (bc.data?.length) productId = bc.data[0].product_id as string; }
  }
  if (!productId) return { found: false };
  const p = await sb.from("products").select("id,sku,name_th,price,track_serial,image_url,is_active").eq("id", productId).maybeSingle();
  if (!p.data) return { found: false };
  const prod = p.data;
  const [priced] = await withEffectivePrices(sb, branch, [prod]).catch(() => [{ ...prod, price: Number(prod.price) }]);
  const chk = await sb.rpc("pos_exchange_check", { p_branch: branch, p_lines: [{ to_product_id: productId, to_serial: serial, qty: 1 }] });
  const r0 = (chk.data as { ok: boolean; code: string | null; sellable: number | null }[] | null)?.[0];
  return { found: true, product: { id: p.data.id, sku: p.data.sku, name: p.data.name_th, price: Number(priced.price), track_serial: !!p.data.track_serial, image_url: p.data.image_url },
    serial, ok: !!r0?.ok, code: r0?.code ?? null, message: r0?.code ? CHECK_MSG[r0.code] ?? r0.code : null, sellable: r0?.sellable ?? null };
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req);
  if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const sb = supabaseAdmin();
  const canApprove = hasPerm(c.profile.email, c.authz, "return.approve");
  try {
    if (b?.action === "request") {
      if (!hasPerm(c.profile.email, c.authz, "return.create") && !canApprove) {
        // return.create = approval → ขอได้ แต่ต้องรอผู้อนุมัติ (ไม่ใช่ deny)
        if (c.authz.permission_overrides?.["return.create"] === "deny") return reply({ error: "ไม่มีสิทธิ์รับคืนสินค้า" }, 403);
      }
      const p = (b.payload ?? {}) as Record<string, unknown>;
      if (!UUID.test(String(p.client_uuid)) || !UUID.test(String(p.order_client_uuid))) return reply({ error: "ข้อมูลคำขอไม่ถูกต้อง" }, 400);
      // ช่องทางคืนเงินต้องตรง enum payment_method (ไม่มี store_credit) · ยกเลิกบิล DB ใช้วิธีชำระเดิมของบิลเอง
      if (p.kind === "void") p.refund_method = null;
      else if (p.refund_method != null && !REFUND_METHODS.includes(String(p.refund_method))) return reply({ error: "ช่องทางคืนเงินนี้ยังไม่รองรับในระบบกลาง" }, 400);
      // บรรทัดบิล: เครื่องส่ง sku+occurrence (รหัสบรรทัดในเครื่อง ≠ ในระบบกลาง) → แปลงเป็น order_item_id ที่นี่ (ตรวจ sku ตรงกัน)
      if (Array.isArray(p.items)) {
        const ord = await sb.from("orders").select("id").eq("client_uuid", String(p.order_client_uuid)).maybeSingle();
        if (ord.error || !ord.data) return reply({ error: ERR.return_order_not_found }, 404);
        const rows = await sb.from("order_items").select("id,sku,sort_order").eq("order_id", ord.data.id).order("sort_order", { ascending: true }).order("id");
        if (rows.error) return reply({ error: "อ่านรายการในบิลไม่สำเร็จ" }, 503);
        const list = rows.data ?? [];
        const mapped: Record<string, unknown>[] = [];
        for (const raw of p.items as Record<string, unknown>[]) {
          if (UUID.test(String(raw.order_item_id))) { mapped.push(raw); continue; }
          // จับคู่ด้วย SKU + ลำดับที่ของ SKU นั้นในบิล (ของแถมแคมเปญถูกต่อท้ายบิลฝั่งกลาง ลำดับรวมจึงอาจไม่ตรงเครื่อง)
          const row = list.filter((x) => x.sku === raw.sku)[Number(raw.occurrence) || 0];
          if (!row) return reply({ error: `รายการ ${String(raw.sku)} ไม่ตรงกับบิลในระบบกลาง กรุณาค้นบิลใหม่` }, 409);
          mapped.push({ order_item_id: row.id, qty: raw.qty, condition: ["sellable", "opened_box"].includes(String(raw.condition)) ? raw.condition : "defective", serials: raw.serials ?? [] });
        }
        p.items = mapped;
        // แผนเปลี่ยน: from_item = ลำดับในรายการคืนที่ส่งมา → order_item_id จริง
        const ex = p.exchange as { client_uuid?: unknown; lines?: Record<string, unknown>[] } | undefined;
        if (p.type === "exchange" && ex && Array.isArray(ex.lines)) {
          if (ex.client_uuid != null && !UUID.test(String(ex.client_uuid))) return reply({ error: "ข้อมูลคำขอไม่ถูกต้อง" }, 400);
          ex.lines = ex.lines.slice(0, 50).map((l) => {
            const fi = Number.isInteger(l.from_item) ? (mapped[l.from_item as number] as { order_item_id?: string } | undefined) : undefined;
            return { from_order_item_id: fi?.order_item_id ?? null, from_serial: typeof l.from_serial === "string" ? l.from_serial.slice(0, 80) : null,
              to_product_id: String(l.to_product_id ?? ""), to_serial: typeof l.to_serial === "string" && l.to_serial.trim() ? l.to_serial.trim().slice(0, 80) : null,
              qty: Number(l.qty) > 0 ? Number(l.qty) : 1, to_unit_price: Number.isFinite(Number(l.to_unit_price)) ? Number(l.to_unit_price) : null };
          });
        }
      }
      const req1 = await sb.rpc("pos_return_request", { p_actor: c.actor, p_payload: p });
      if (req1.error) return reply({ error: msg(req1.error.message) }, 409);
      const out = req1.data as { return_id: string; status: string; refund_amount: number; needs_approval?: boolean };
      // อนุมัติทันที: ผู้ทำมีสิทธิ์อนุมัติ หรือ นโยบายแบรนด์ไม่ต้องอนุมัติ (เช่น เปลี่ยนสินค้า — สแกนของใหม่ออกได้เลย หลังบ้านตามเอกสาร OA/CN ทีหลัง)
      if (out.status === "pending_approval" && (canApprove || out.needs_approval === false)) {
        const d = await sb.rpc("pos_return_decide", { p_return: out.return_id, p_actor: c.actor, p_approve: true,
          p_note: canApprove ? "อนุมัติโดยผู้ทำรายการ (มีสิทธิ์อนุมัติ)" : "อนุมัติอัตโนมัติตามนโยบายแบรนด์ (ไม่ต้องอนุมัติ)" });
        if (d.error) return reply({ error: msg(d.error.message) }, 409);
        await jstTask(sb, out.return_id);
        return reply({ ...out, ...(d.data as object), approved_now: true });
      }
      return reply(out);
    }
    if (b?.action === "decide") {
      if (!canApprove) return reply({ error: "ต้องให้ผู้มีสิทธิ์อนุมัติคืนสินค้าเป็นผู้กด" }, 403);
      if (!UUID.test(String(b.return_id))) return reply({ error: "รหัสคำขอไม่ถูกต้อง" }, 400);
      const d = await sb.rpc("pos_return_decide", { p_return: b.return_id, p_actor: c.actor, p_approve: b.approve === true, p_note: String(b.note ?? "").slice(0, 1000) || null });
      if (d.error) return reply({ error: msg(d.error.message) }, 409);
      if (b.approve === true) await jstTask(sb, String(b.return_id));
      return reply(d.data);
    }
    if (b?.action === "check") {
      const branch = String(b.branch_id ?? "");
      if (!UUID.test(branch) || (c.allowed !== null && !c.allowed.includes(branch))) return reply({ error: "ไม่มีสิทธิ์ในสาขานี้" }, 403);
      const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 50).map((l: Record<string, unknown>) => ({ to_product_id: String(l.to_product_id ?? ""), to_serial: l.to_serial ?? null, qty: Number(l.qty) || 1 }));
      const r = await sb.rpc("pos_exchange_check", { p_branch: branch, p_lines: lines });
      if (r.error) return reply({ error: "ตรวจของใหม่ไม่สำเร็จ" }, 503);
      return reply({ results: ((r.data ?? []) as { code: string | null }[]).map((x) => ({ ...x, message: x.code ? CHECK_MSG[x.code] ?? x.code : null })) });
    }
    if (b?.action === "settle") {
      if (!canApprove) return reply({ error: "ต้องให้ผู้มีสิทธิ์อนุมัติคืนสินค้าเป็นผู้กดคืนเงินแทน" }, 403);
      if (!UUID.test(String(b.return_id))) return reply({ error: "รหัสคำขอไม่ถูกต้อง" }, 400);
      const own = await sb.from("returns").select("branch_id").eq("id", String(b.return_id)).maybeSingle();
      if (!own.data || (c.allowed !== null && !c.allowed.includes(own.data.branch_id as string))) return reply({ error: ERR.return_not_found }, 404);
      const d = await sb.rpc("pos_exchange_settle", { p_actor: c.actor, p_return: b.return_id, p_method: String(b.method ?? ""), p_note: String(b.note ?? "").slice(0, 500) || null });
      if (d.error) return reply({ error: msg(d.error.message) }, 409);
      return reply(d.data);
    }
    if (b?.action === "paperwork") {
      if (!hasPerm(c.profile.email, c.authz, "return.paperwork")) return reply({ error: "ไม่มีสิทธิ์บันทึกงานเอกสารคืน/เปลี่ยน" }, 403);
      if (!UUID.test(String(b.return_id))) return reply({ error: "รหัสคำขอไม่ถูกต้อง" }, 400);
      const own = await sb.from("returns").select("branch_id").eq("id", String(b.return_id)).maybeSingle();
      if (!own.data || (c.allowed !== null && !c.allowed.includes(own.data.branch_id as string))) return reply({ error: ERR.return_not_found }, 404);
      const d = await sb.rpc("pos_return_paperwork", { p_actor: c.actor, p_return: b.return_id, p_oa: String(b.oa_no ?? "").slice(0, 80) || null, p_ext_cn: String(b.ext_cn_no ?? "").slice(0, 80) || null, p_done: b.done === true });
      if (d.error) return reply({ error: msg(d.error.message) }, 409);
      return reply(d.data);
    }
    if (b?.action === "jst_done") {
      if (!canApprove && !hasPerm(c.profile.email, c.authz, "integration.manage")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
      if (!UUID.test(String(b.return_id))) return reply({ error: "รหัสคำขอไม่ถูกต้อง" }, 400);
      const u = await sb.from("returns").update({ jst_state: "done" }).eq("id", b.return_id).eq("jst_state", "pending").select("id,branch_id");
      if (u.error) return reply({ error: "บันทึกไม่สำเร็จ" }, 503);
      if (!u.data?.length) return reply({ error: "รายการนี้ไม่ได้รอทำใน JST" }, 409);
      await sb.rpc("pos_ow_issue_resolve", { p_kind: "ow_return", p_source: b.return_id, p_note: "ทีมคลังกลางทำรับคืนใน JST แล้ว" });
      await sb.from("audit_logs").insert({ action: "return_jst_done", actor_id: c.actor, branch_id: u.data[0].branch_id, ref_table: "returns", ref_id: b.return_id });
      return reply({ ok: true });
    }
    return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 500);
  }
}
