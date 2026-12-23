// /api/admin/tax-requests — คิว "คำขอใบกำกับภาษี" (ฝ่ายบัญชีออกใบจริงนอกระบบ แล้วบันทึกกลับ · 0168) · สิทธิ์ taxinv.manage
//   GET                      → { requests, holidays, late_mode, pii }  (สาขาที่เห็น · ปิดข้อมูลส่วนบุคคลตาม field_access.customers)
//   GET ?history=<id>        → ประวัติการแก้/เปลี่ยนสถานะ
//   GET ?file=<id>           → ลิงก์ไฟล์ใบกำกับ (signed 10 นาที)
//   POST { action:"start"|"issue"|"cancel", id, invoice_no?, issued_date?, sent_to_email?, reason? }
//   POST { action:"holiday_add", date, name_th, name_en? } · { action:"holiday_remove", date } · { action:"policy", late_mode }
import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { visibleOrders } from "@/lib/server/brand-limit";
import { taxCtx, canManage, billOk, piiHidden, maskTail, maskEmail, loadHolidays, loadLateMode, errText } from "@/lib/server/tax-requests";
import { todayBkk } from "@/lib/tax-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function guard(req: NextRequest) {
  const c = await taxCtx(req);
  if (!c) return { err: reply({ error: "กรุณาเข้าสู่ระบบ" }, 401) };
  if (!canManage(c)) return { err: reply({ error: "ไม่มีสิทธิ์จัดการคำขอใบกำกับภาษี (taxinv.manage)" }, 403) };
  return { c };
}

async function loadReq(id: string) {
  const r = await supabaseAdmin().from("tax_invoice_requests").select("id,branch_id,file_path,file_name,order_id").eq("id", id).maybeSingle();
  return r.data as Row | null;
}

export async function GET(req: NextRequest) {
  const g = await guard(req);
  if (g.err) return g.err;
  const c = g.c, sb = supabaseAdmin(), sp = req.nextUrl.searchParams;
  try {
    const hid = sp.get("history"), fid = sp.get("file");
    if (hid || fid) {
      const id = (hid ?? fid)!;
      if (!UUID.test(id)) return reply({ error: "ระบุคำขอไม่ถูกต้อง" }, 400);
      const r = await loadReq(id);
      if (!r || !(await billOk(c, r.order_id, r.branch_id))) return reply({ error: "ไม่พบคำขอ" }, 404);
      if (fid) {
        if (!r.file_path) return reply({ error: "ยังไม่มีไฟล์" }, 404);
        const s = await sb.storage.from("tax-invoice-files").createSignedUrl(r.file_path, 600, { download: r.file_name ?? true });
        if (s.error) return reply({ error: "เปิดไฟล์ไม่สำเร็จ" }, 503);
        return reply({ url: s.data.signedUrl, name: r.file_name });
      }
      const h = await sb.from("tax_invoice_request_history").select("id,action,actor_id,note,created_at,before_data,after_data").eq("request_id", id).order("created_at");
      const actors = [...new Set((h.data ?? []).map((x) => x.actor_id).filter(Boolean))] as string[];
      const names = actors.length ? (await sb.from("employees").select("id,first_name,nickname,employee_code").in("id", actors)).data ?? [] : [];
      const nm = new Map(names.map((e) => [e.id, `${e.nickname ?? e.first_name}${e.employee_code ? ` · ${e.employee_code}` : ""}`]));
      const hide = piiHidden(c);
      // สรุปช่องที่เปลี่ยน (ไม่ส่งข้อมูลดิบ)
      const FIELDS = ["status", "email", "order_date", "store_name", "platform", "note", "late_reason", "external_invoice_no", "issued_date", "sent_to_email", "cancel_reason"];
      const BUYER = ["name", "tax_id", "branch_no", "address", "phone"];
      return reply({
        history: (h.data ?? []).map((x) => {
          const b = (x.before_data ?? {}) as Row, a = (x.after_data ?? {}) as Row;
          const changed = x.before_data ? [...FIELDS.filter((k) => JSON.stringify(b[k] ?? null) !== JSON.stringify(a[k] ?? null)), ...BUYER.filter((k) => JSON.stringify(b.buyer?.[k] ?? null) !== JSON.stringify(a.buyer?.[k] ?? null)).map((k) => `buyer.${k}`)] : [];
          const diff = changed.map((k) => {
            const get = (o: Row) => (k.startsWith("buyer.") ? o.buyer?.[k.slice(6)] : o[k]) ?? null;
            const pii = (hide.tax && /tax_id|address|buyer\.name/.test(k)) || (hide.email && /email/.test(k)) || (hide.phone && /phone/.test(k));
            return { field: k, from: pii ? "•••" : get(b), to: pii ? "•••" : get(a) };
          });
          return { id: x.id, action: x.action, actor: x.actor_id ? nm.get(x.actor_id) ?? null : null, note: x.note, created_at: x.created_at, diff };
        }),
      });
    }
    let q = sb.from("tax_invoice_requests")
      .select("id,order_id,status,source,buyer,email,contact,order_date,bill_date,request_deadline,due_date,is_late,late_reason,store_name,platform,note,amount_total,amount_vat,requested_by,started_at,external_invoice_no,issued_date,sent_to_email,issued_at,file_name,cancel_reason,cancelled_at,created_at,updated_at,version,branch_id,orders(order_no,client_uuid,grand_total,vat_amount,customer_name),branches(name,name_th)")
      .order("created_at", { ascending: false }).limit(2000);
    if (c.allowed !== null) q = q.in("branch_id", c.allowed.length ? c.allowed : ["00000000-0000-0000-0000-000000000000"]);
    const [r, holidays, lateMode] = await Promise.all([q, loadHolidays(), loadLateMode()]);
    if (r.error) return reply({ error: "อ่านคำขอไม่สำเร็จ — ตรวจ migration 0168" }, 503);
    const all = (r.data ?? []) as Row[], seen = await visibleOrders(sb, c.acl, all.map((x) => ({ id: x.order_id, branch_id: x.branch_id ?? null })));
    const rows = all.filter((x) => seen.has(x.order_id));
    const emps = [...new Set(rows.map((x) => x.requested_by).filter(Boolean))] as string[];
    const names = emps.length ? (await sb.from("employees").select("id,first_name,nickname,employee_code").in("id", emps)).data ?? [] : [];
    const nm = new Map(names.map((e) => [e.id, `${e.nickname ?? e.first_name}${e.employee_code ? ` · ${e.employee_code}` : ""}`]));
    const hide = piiHidden(c);
    const requests = rows.map((x) => {
      const b = (x.buyer ?? {}) as Row;
      return {
        id: x.id, status: x.status, source: x.source, order_no: x.orders?.order_no ?? "", client_uuid: x.orders?.client_uuid ?? null,
        branch_name: x.branches?.name_th ?? x.branches?.name ?? "", store_name: x.store_name ?? x.branches?.name_th ?? x.branches?.name ?? "", platform: x.platform ?? "",
        buyer: {
          name: b.name ?? "", buyer_type: b.buyer_type ?? null, tax_id: hide.tax ? maskTail(b.tax_id, 4) : b.tax_id ?? "", branch_no: b.branch_no ?? "00000",
          address: hide.tax ? "•••" : b.address ?? "", phone: hide.phone ? maskTail(b.phone) : b.phone ?? null,
        },
        email: hide.email ? maskEmail(x.email ?? x.contact) : x.email ?? (x.contact?.includes("@") ? x.contact : null),
        order_date: x.order_date, bill_date: x.bill_date, request_deadline: x.request_deadline, due_date: x.due_date, is_late: x.is_late, late_reason: x.late_reason,
        note: x.note, amount_total: x.amount_total != null ? Number(x.amount_total) : Number(x.orders?.grand_total ?? 0), amount_vat: x.amount_vat != null ? Number(x.amount_vat) : Number(x.orders?.vat_amount ?? 0),
        requested_by: x.requested_by ? nm.get(x.requested_by) ?? null : x.source === "customer_link" ? "ลูกค้า (ลิงก์ใบเสร็จ)" : null,
        external_invoice_no: x.external_invoice_no, issued_date: x.issued_date, sent_to_email: hide.email ? maskEmail(x.sent_to_email) : x.sent_to_email,
        has_file: !!x.file_name, file_name: x.file_name, cancel_reason: x.cancel_reason, created_at: x.created_at, updated_at: x.updated_at, version: x.version,
      };
    });
    return reply({ requests, holidays, late_mode: lateMode, today: todayBkk(), pii: hide });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 503); }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const g = await guard(req);
  if (g.err) return g.err;
  const c = g.c, sb = supabaseAdmin();
  if (!c.actor) return reply({ error: "บัญชีนี้ยังไม่ผูกพนักงาน" }, 403);
  const b = (await req.json().catch(() => null)) as Row | null;
  const action = String(b?.action ?? "");
  if (action === "holiday_add") {
    if (!YMD.test(String(b?.date)) || !String(b?.name_th ?? "").trim()) return reply({ error: "ระบุวันที่และชื่อวันหยุด" }, 400);
    const r = await sb.from("pos_holidays").upsert({ holiday_date: b!.date, name_th: String(b!.name_th).trim().slice(0, 120), name_en: b?.name_en ? String(b.name_en).slice(0, 120) : null, is_active: true, created_by: c.actor, updated_at: new Date().toISOString() });
    if (r.error) return reply({ error: "บันทึกวันหยุดไม่สำเร็จ" }, 503);
    await sb.from("audit_logs").insert({ action: "holiday_add", actor_id: c.actor, ref_table: "pos_holidays", ref_no: b!.date, after_data: { name_th: b!.name_th } });
    return reply({ ok: true });
  }
  if (action === "holiday_remove") {
    if (!YMD.test(String(b?.date))) return reply({ error: "ระบุวันที่" }, 400);
    const r = await sb.from("pos_holidays").delete().eq("holiday_date", b!.date);
    if (r.error) return reply({ error: "ลบวันหยุดไม่สำเร็จ" }, 503);
    await sb.from("audit_logs").insert({ action: "holiday_remove", actor_id: c.actor, ref_table: "pos_holidays", ref_no: b!.date });
    return reply({ ok: true });
  }
  if (action === "policy") {
    const mode = b?.late_mode === "block" ? "block" : "warn";
    const r = await sb.from("settings").upsert({ key: "taxinv.policy", scope: "global", value: { late_mode: mode }, updated_by: c.actor, updated_at: new Date().toISOString() });
    if (r.error) return reply({ error: "บันทึกนโยบายไม่สำเร็จ" }, 503);
    await sb.from("audit_logs").insert({ action: "settings_update", actor_id: c.actor, ref_table: "settings", ref_no: "taxinv.policy", after_data: { late_mode: mode } });
    return reply({ ok: true, late_mode: mode });
  }
  if (!["start", "issue", "cancel"].includes(action)) return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
  const id = String(b?.id ?? "");
  if (!UUID.test(id)) return reply({ error: "ระบุคำขอไม่ถูกต้อง" }, 400);
  const cur = await loadReq(id);
  if (!cur || !(await billOk(c, cur.order_id, cur.branch_id))) return reply({ error: "ไม่พบคำขอ" }, 404);
  const data = action === "issue" ? { invoice_no: String(b?.invoice_no ?? "").slice(0, 60), issued_date: String(b?.issued_date ?? ""), sent_to_email: String(b?.sent_to_email ?? "").slice(0, 200) }
    : action === "cancel" ? { reason: String(b?.reason ?? "").slice(0, 500) } : {};
  const r = await sb.rpc("pos_taxinv_action", { p_actor: c.actor, p_id: id, p_action: action, p_data: data });
  if (r.error) return reply({ error: errText(r.error.message) }, 409);
  return reply(r.data);
}
