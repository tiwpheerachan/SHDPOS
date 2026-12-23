// /api/admin/tax-requests/file — แนบ PDF ใบกำกับภาษีที่ฝ่ายบัญชีออกแล้ว (bucket ส่วนตัว tax-invoice-files · 0168)
//   POST multipart: id, file (PDF ≤ 15MB) · สิทธิ์ taxinv.manage + เห็นสาขาของคำขอ
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { taxCtx, canManage, billOk, errText } from "@/lib/server/tax-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const MAX = 15 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await taxCtx(req);
  if (!c || !c.actor) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!canManage(c)) return reply({ error: "ไม่มีสิทธิ์จัดการคำขอใบกำกับภาษี" }, 403);
  const form = await req.formData().catch(() => null);
  const id = String(form?.get("id") ?? "");
  const f = form?.get("file");
  if (!UUID.test(id) || !f || typeof f !== "object" || !("arrayBuffer" in f)) return reply({ error: "ข้อมูลอัปโหลดไม่ถูกต้อง" }, 400);
  const file = f as File;
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return reply({ error: "รองรับเฉพาะไฟล์ PDF" }, 400);
  if (file.size > MAX) return reply({ error: "ไฟล์ใหญ่เกิน 15MB" }, 400);
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 4).toString() !== "%PDF") return reply({ error: "ไฟล์ไม่ใช่ PDF" }, 400);
  const sb = supabaseAdmin();
  const cur = (await sb.from("tax_invoice_requests").select("id,branch_id,order_id").eq("id", id).maybeSingle()).data;
  if (!cur || !(await billOk(c, cur.order_id as string, cur.branch_id as string))) return reply({ error: "ไม่พบคำขอ" }, 404);
  const path = `${id}/${randomUUID()}.pdf`;
  const up = await sb.storage.from("tax-invoice-files").upload(path, buf, { contentType: "application/pdf", upsert: false });
  if (up.error) return reply({ error: `อัปโหลดไม่สำเร็จ: ${up.error.message}` }, 503);
  const r = await sb.rpc("pos_taxinv_action", { p_actor: c.actor, p_id: id, p_action: "attach", p_data: { file_path: path, file_name: file.name.slice(0, 200) || "tax-invoice.pdf" } });
  if (r.error) { await sb.storage.from("tax-invoice-files").remove([path]); return reply({ error: errText(r.error.message) }, 409); }
  return reply({ ok: true, file_name: file.name });
}
