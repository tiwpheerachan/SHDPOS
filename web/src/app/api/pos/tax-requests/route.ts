// /api/pos/tax-requests — หน้าร้านรับ "คำขอใบกำกับภาษี" (ใบจริงฝ่ายบัญชีออกนอกระบบ · 0168)
//   GET ?bill=<client_uuid|order_no>          → ข้อมูลตั้งต้นจากบิล + คำขอเดิม + ข้อมูลภาษีของลูกค้า + วันหยุด + นโยบาย  (taxinv.request)
//   GET ?q=<เลขบิล|เบอร์|SN>&date=YYYY-MM-DD   → ค้นบิลในสาขาที่เห็น (≤ 30)                                       (taxinv.request)
//   GET ?status_for=uuid,uuid                  → ป้ายสถานะคำขอรายบิล (ผู้ใช้ที่เห็นสาขาของบิล)
//   POST { client_uuid, form, save_customer }  → สร้าง/แก้คำขอ (บิลละ 1 คำขอ · แก้ = เก็บประวัติ)                 (taxinv.request)
import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { visibleOrders } from "@/lib/server/brand-limit";
import { loadOrder } from "@/lib/server/order-trace";
import { taxCtx, canRequest, branchOk, billOk, piiHidden, loadHolidays, loadLateMode, errText, type TaxCtx } from "@/lib/server/tax-requests";
import { CHANNEL_PLATFORM, addDays, todayBkk, ymdBkk } from "@/lib/tax-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const REQ_COLS = "id,status,source,buyer,email,contact,order_date,bill_date,request_deadline,due_date,is_late,late_reason,store_name,platform,note,external_invoice_no,issued_date,sent_to_email,cancel_reason,created_at,updated_at,version";

export async function GET(req: NextRequest) {
  const c = await taxCtx(req);
  if (!c) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const sp = req.nextUrl.searchParams;
  try {
    if (sp.has("status_for")) return reply({ status: await statusFor(c, sp.get("status_for") ?? "") });
    if (!canRequest(c)) return reply({ error: "ไม่มีสิทธิ์รับคำขอใบกำกับภาษี" }, 403);
    if (sp.has("bill")) return await billInfo(c, sp.get("bill") ?? "");
    return reply({ bills: await search(c, (sp.get("q") ?? "").trim(), sp.get("date") ?? "") });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 503); }
}

async function statusFor(c: TaxCtx, raw: string) {
  const ids = [...new Set(raw.split(",").filter((x) => UUID.test(x)))].slice(0, 300);
  if (!ids.length) return {};
  const sb = supabaseAdmin();
  const os = await sb.from("orders").select("id,client_uuid,branch_id").in("client_uuid", ids);
  const inBranch = (os.data ?? []).filter((o) => branchOk(c, o.branch_id));
  const seen = await visibleOrders(sb, c.acl, inBranch as { id: string; branch_id: string }[]);
  const vis = inBranch.filter((o) => seen.has(o.id));
  if (!vis.length) return {};
  const rs = await sb.from("tax_invoice_requests").select("order_id,status,external_invoice_no,created_at").in("order_id", vis.map((o) => o.id)).order("created_at", { ascending: false });
  const byOrder = new Map<string, Row>();
  const ACTIVE = new Set(["pending", "in_progress", "issued"]);
  for (const r of (rs.data ?? []) as Row[]) { const cur = byOrder.get(r.order_id); if (!cur || (!ACTIVE.has(cur.status) && ACTIVE.has(r.status))) byOrder.set(r.order_id, r); }
  const out: Record<string, { status: string; invoice_no: string | null }> = {};
  for (const o of vis) { const r = byOrder.get(o.id); if (r && r.status !== "rejected") out[o.client_uuid] = { status: r.status, invoice_no: r.external_invoice_no ?? null }; }
  return out;
}

async function search(c: TaxCtx, q: string, date: string) {
  const sb = supabaseAdmin();
  let ids: string[] | null = null;
  if (q.length >= 4 && !/^[0-9+\-\s]{9,}$/.test(q)) {
    // ค้นจาก SN
    const sn = await sb.from("order_item_serials").select("order_items!inner(order_id)").ilike("serial_no", `%${q.replace(/[%_,()]/g, "")}%`).limit(30);
    ids = [...new Set(((sn.data ?? []) as Row[]).map((r) => r.order_items?.order_id).filter(Boolean))];
  }
  let query = sb.from("orders").select("id,order_no,client_uuid,branch_id,status,grand_total,customer_name,customer_phone,created_at,sale_occurred_at,branches(name,name_th)")
    .in("status", ["completed", "partially_refunded"]).order("created_at", { ascending: false }).limit(30);
  if (c.allowed !== null) query = query.in("branch_id", c.allowed.length ? c.allowed : ["00000000-0000-0000-0000-000000000000"]);
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) query = query.gte("created_at", `${date}T00:00:00+07:00`).lt("created_at", `${addDays(date, 1)}T00:00:00+07:00`);
  if (q) {
    const safe = q.replace(/[%_,()]/g, "");
    const digits = q.replace(/\D/g, "");
    const ors = [`order_no.ilike.%${safe}%`];
    if (digits.length >= 6) ors.push(`customer_phone.ilike.%${digits}%`);
    if (ids?.length) ors.push(`id.in.(${ids.join(",")})`);
    query = query.or(ors.join(","));
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    query = query.gte("created_at", `${addDays(todayBkk(), -14)}T00:00:00+07:00`);
  }
  const r = await query;
  if (r.error) throw new Error("ค้นบิลไม่สำเร็จ");
  const found = (r.data ?? []) as Row[], seen = await visibleOrders(sb, c.acl, found as never);
  const rows = found.filter((o) => seen.has(o.id));
  const st = await statusFor(c, rows.map((o) => o.client_uuid).filter(Boolean).join(","));
  const hide = piiHidden(c);
  return rows.map((o) => ({
    order_no: o.order_no, client_uuid: o.client_uuid, status: o.status, grand_total: Number(o.grand_total),
    customer_name: o.customer_name, customer_phone: hide.phone && o.customer_phone ? `•••${String(o.customer_phone).slice(-3)}` : o.customer_phone,
    date: ymdBkk(o.sale_occurred_at ?? o.created_at), created_at: o.created_at, branch: o.branches?.name_th ?? o.branches?.name ?? "",
    request: st[o.client_uuid] ?? null,
  }));
}

async function billInfo(c: TaxCtx, bill: string) {
  if (!bill || bill.length > 60) return reply({ error: "ระบุบิลไม่ถูกต้อง" }, 400);
  const o = await loadOrder(UUID.test(bill) ? { client_uuid: bill } : { order_no: bill });
  if (!o) return reply({ error: "ยังไม่พบบิลนี้ในระบบกลาง (บิลออฟไลน์ต้องซิงก์ก่อน)" }, 404);
  if (!(await billOk(c, o.id, o.branch_id))) return reply({ error: "ไม่มีสิทธิ์ในสาขาของบิลนี้" }, 403);
  const sb = supabaseAdmin();
  const today = todayBkk();
  const [br, reqs, cust, holidays, lateMode, tiIssued] = await Promise.all([
    sb.from("branches").select("name,name_th,store_id,stores(name,name_th)").eq("id", o.branch_id).maybeSingle(),
    sb.from("tax_invoice_requests").select(REQ_COLS).eq("order_id", o.id).order("created_at", { ascending: false }).limit(5),
    o.customer_id ? sb.from("customers").select("name,phone,email,tax_id,tax_name,tax_address,tax_branch_no").eq("id", o.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    loadHolidays(addDays(today, -400)),
    loadLateMode(),
    sb.from("tax_invoices").select("invoice_no").eq("order_id", o.id).eq("status", "issued").maybeSingle(),
  ]);
  const b = br.data as Row | null;
  const branchName = b?.name_th ?? b?.name ?? "";
  const storeName = b?.stores?.name_th ?? b?.stores?.name ?? branchName;
  const list = (reqs.data ?? []) as Row[];
  const active = list.find((r) => ["pending", "in_progress", "issued"].includes(r.status)) ?? null;
  const hide = piiHidden(c);
  const cu = cust.data as Row | null;
  return reply({
    bill: {
      order_no: o.order_no, client_uuid: o.client_uuid, status: o.status, bill_date: ymdBkk(o.sale_occurred_at ?? o.created_at), created_at: o.created_at,
      grand_total: Number(o.grand_total), vat_amount: Number(o.vat_amount), branch_name: branchName, store_name: storeName,
      platform: `${CHANNEL_PLATFORM[o.channel as string] ?? "หน้าร้าน"}${(o.channel ?? "offline") === "offline" ? ` · ${branchName}` : ""}`,
      customer_name: o.customer_name, has_customer: !!o.customer_id, eligible: ["completed", "partially_refunded"].includes(o.status),
      in_system_invoice: tiIssued.data?.invoice_no ?? null,
    },
    request: active, history: list.filter((r) => r !== active).slice(0, 3).map((r) => ({ id: r.id, status: r.status, created_at: r.created_at, cancel_reason: r.cancel_reason })),
    // ข้อมูลภาษีที่ลูกค้าเคยให้ไว้ — เติมเฉพาะเมื่อผู้ใช้เห็นช่องนั้นได้
    prefill: cu ? {
      name: hide.tax ? "" : cu.tax_name || cu.name || "", tax_id: hide.tax ? "" : cu.tax_id ?? "", branch_no: hide.tax ? "" : cu.tax_branch_no ?? "",
      address: hide.tax ? "" : cu.tax_address ?? "", email: hide.email ? "" : cu.email ?? "", phone: hide.phone ? "" : cu.phone ?? "",
    } : null,
    can_save_customer: !!o.customer_id && !hide.tax,
    holidays: holidays.filter((h) => h.is_active).map((h) => h.date), late_mode: lateMode, today,
  });
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await taxCtx(req);
  if (!c || !c.actor) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!canRequest(c)) return reply({ error: "ไม่มีสิทธิ์รับคำขอใบกำกับภาษี" }, 403);
  const b = (await req.json().catch(() => null)) as { client_uuid?: string; form?: Row; save_customer?: boolean } | null;
  if (!b || !UUID.test(String(b.client_uuid)) || !b.form || typeof b.form !== "object") return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const o = await loadOrder({ client_uuid: String(b.client_uuid) });
  if (!o) return reply({ error: "ไม่พบบิล" }, 404);
  if (!(await billOk(c, o.id, o.branch_id))) return reply({ error: "ไม่มีสิทธิ์ในสาขาของบิลนี้" }, 403);
  const f = b.form;
  const s = (k: string, max = 300) => String(f[k] ?? "").slice(0, max);
  const data = {
    name: s("name", 200), buyer_type: f.buyer_type === "company" ? "company" : "person", tax_id: s("tax_id", 30),
    branch_no: f.head_office ? "00000" : s("branch_no", 10), address_line: s("address_line"), subdistrict: s("subdistrict", 100), district: s("district", 100),
    province: s("province", 100), postcode: s("postcode", 10), email: s("email", 200), phone: s("phone", 30), note: s("note", 1000),
    order_date: s("order_date", 10), store_name: s("store_name", 200), platform: s("platform", 200), late_reason: s("late_reason", 500),
  };
  const sb = supabaseAdmin();
  const r = await sb.rpc("pos_taxinv_upsert", { p_actor: c.actor, p_order: o.id, p_data: data });
  if (r.error) return reply({ error: errText(r.error.message) }, 409);
  // เก็บข้อมูลภาษีไว้ที่โปรไฟล์ลูกค้า (เลือกเอง · เฉพาะผู้ที่เห็นช่องข้อมูลภาษีได้)
  let saved = false;
  if (b.save_customer && o.customer_id && !piiHidden(c).tax) {
    const addr = [data.address_line, data.subdistrict, data.district, data.province, data.postcode].filter(Boolean).join(" ");
    const patch: Row = { tax_id: data.tax_id.replace(/\D/g, ""), tax_name: data.name.trim(), tax_address: addr, tax_branch_no: data.branch_no.replace(/\D/g, "").padStart(5, "0") || "00000", updated_at: new Date().toISOString() };
    if (!piiHidden(c).email) {
      const cur = await sb.from("customers").select("email").eq("id", o.customer_id).maybeSingle();
      if (!cur.data?.email && data.email) patch.email = data.email.trim().toLowerCase();
    }
    const u = await sb.from("customers").update(patch).eq("id", o.customer_id);
    saved = !u.error;
  }
  return reply({ ...(r.data as Row), saved_customer: saved });
}
