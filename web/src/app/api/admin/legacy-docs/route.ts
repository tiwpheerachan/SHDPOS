// /api/admin/legacy-docs?bill=<id บิล Lark> — เอกสารแนบของบิลขายออฟไลน์ระบบเดิม (Dataverse scope commerce.offline_sales.documents)
//   สลิปโอน · ใบกำกับ · ใบเสร็จ · PO · ใบกำกับภาษี — ลิงก์ชั่วคราว ~15 นาที
//   ⚠ ทีม Dataverse: สลิป/ใบเสร็จมีข้อมูลบัญชีธนาคาร — ห้ามเก็บลิงก์หรือไฟล์ ห้ามส่งต่อ · ทุกการเรียกถูกบันทึกฝั่งเขา
//   ฝั่งเรา: ต้องมีสิทธิ์ "ดูการเงิน" + เห็นบิลนั้นตามสิทธิ์รายแบรนด์/สาขา (ยอดขาย ∩ การเงิน) · ไม่ cache · บันทึก audit_logs ทุกครั้ง
//   id บิล = lark:{place_key}|{วันที่}|{เลขบิล}|{คืน 0/1} (ตาม lib/legacy-expand)
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { aclFor, aclAnd, aclOk } from "@/lib/sso/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store, private" } });
const BASE = () => (process.env.DATAVERSE_API_BASE || "https://api.dataverse.shd-technology.co.th/v1").replace(/\/$/, "");
const TYPES = new Set(["transfer_slip", "invoice", "receipt", "po", "tax_invoice"]);

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "finance.view")) return reply({ error: "ดูเอกสารแนบได้เฉพาะผู้มีสิทธิ์ดูการเงิน" }, 403);
  if (!process.env.DATAVERSE_API_KEY) return reply({ error: "ยังไม่ได้ตั้งค่า DATAVERSE_API_KEY" }, 503);
  const bill = req.nextUrl.searchParams.get("bill") ?? "";
  const m = /^lark:(.+)\|(\d{4}-\d{2}-\d{2})\|(.+)\|(0|1|true|false)$/.exec(bill);
  if (!m) return reply({ error: "รหัสบิลไม่ถูกต้อง" }, 400);
  const [, place, date, billNo] = m;
  const docType = req.nextUrl.searchParams.get("doc_type");
  const sb = supabaseAdmin();
  // เลขบิล = order_no (หรือ line_id ถ้าบรรทัดไม่มีเลขบิล) — ใช้ .eq ไม่ประกอบตัวกรองจากข้อความผู้ใช้
  const q = (col: "order_no" | "line_id") => sb.from("legacy_sales_lines").select("line_id,order_no,brand_id,branch_id").eq("sale_date", date).eq("place_key", place).eq(col, billNo).limit(60);
  let lines = await q("order_no");
  if (!lines.error && !(lines.data ?? []).length) lines = await q("line_id");
  if (lines.error) return reply({ error: lines.error.message }, 503);
  const acl = aclAnd(await aclFor(profile.email, authz, "sales.view"), await aclFor(profile.email, authz, "finance.view"));
  const visible = (lines.data ?? []).filter((l) => aclOk(acl, l.brand_id, l.branch_id));
  if (!visible.length) return reply({ error: (lines.data ?? []).length ? "ไม่มีสิทธิ์ดูบิลนี้" : "ไม่พบบรรทัดของบิลนี้" }, (lines.data ?? []).length ? 403 : 404);

  type Doc = { doc_type: string; mime: string | null; size_bytes: number | null; url: string; expires_at: string | null };
  const out: (Doc & { line_id: string })[] = [];
  const reqIds: string[] = [];
  let failed = 0;
  for (let i = 0; i < visible.length; i += 5) {
    await Promise.all(visible.slice(i, i + 5).map(async (l) => {
      const qs = docType && TYPES.has(docType) ? `?doc_type=${docType}` : "";
      try {
        const r = await fetch(`${BASE()}/commerce/offline-sales/${encodeURIComponent(l.line_id)}/documents${qs}`, { headers: { "X-API-Key": process.env.DATAVERSE_API_KEY!, Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
        const j = (await r.json().catch(() => ({}))) as { data?: { documents?: Doc[] }; meta?: { request_id?: string } };
        if (j.meta?.request_id) reqIds.push(j.meta.request_id);
        if (!r.ok) { failed++; return; }
        for (const d of j.data?.documents ?? []) if (d.url) out.push({ ...d, line_id: l.line_id });
      } catch { failed++; }
    }));
  }
  // เอกสารเดียวกันแนบซ้ำทุกบรรทัดของบิล → เหลือชุดเดียว (ชนิด + ขนาดไฟล์)
  const seen = new Set<string>();
  const docs = out.filter((d) => { const k = `${d.doc_type}|${d.size_bytes}|${d.mime}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const au = await sb.from("audit_logs").insert({ action: "legacy_doc_view", actor_id: authz.employee_id ?? null, actor_name: profile.email, ref_table: "legacy_sales_lines", ref_no: billNo,
    after_data: { bill, lines: visible.length, docs: docs.map((d) => d.doc_type), dv_request_ids: reqIds.slice(0, 10) } });
  if (au.error) console.error("[legacy-docs:audit]", au.error.message);
  return reply({ docs: docs.map(({ doc_type, mime, size_bytes, url, expires_at }) => ({ doc_type, mime, size_bytes, url, expires_at })), lines: visible.length, failed, request_id: reqIds[0] ?? null });
}
