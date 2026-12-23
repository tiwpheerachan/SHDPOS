// GET /api/share/transfer?token= — ใบโอนแบบอ่านอย่างเดียวของลิงก์สาธารณะ (0177) · ไม่ต้องล็อกอิน
//   ส่งเฉพาะที่หน้าแสดง: สาขา สถานะ คนทำ รายการ จำนวน SN ไฟล์แนบ (signed URL 1 ชม.) — ไม่มีค่าขนส่ง/ต้นทุน/ผลต่างภายใน
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openShareLink } from "@/lib/server/share-scope";
import { owConfig } from "@/lib/server/ow-gateway";
import type { Transfer } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "transfer");
  if ("error" in o) return reply({ error: o.error }, o.status);
  let source: string;
  try { source = owConfig().source; } catch { return reply({ error: "ระบบยังไม่พร้อม" }, 503); }
  const r = await sb.from("pos_ow_transfers").select("from_branch_id,to_branch_id,pos_snapshot").eq("source", source).eq("pos_transfer_id", o.link.target_id).maybeSingle();
  if (r.error) return reply({ error: "อ่านใบโอนไม่สำเร็จ ลองใหม่อีกครั้ง" }, 503);
  if (!r.data) return reply({ error: "ไม่พบใบโอนนี้แล้ว" }, 404);
  const { from_branch_id: f, to_branch_id: to } = r.data as { from_branch_id: string; to_branch_id: string };
  if (o.link.branches !== null && !o.link.branches.includes(f) && !o.link.branches.includes(to)) return reply({ error: "ผู้แชร์ไม่มีสิทธิ์ดูสาขานี้แล้ว ลิงก์นี้ปิดอัตโนมัติ" }, 410);
  const t = r.data.pos_snapshot as Transfer;
  const people = [t.requested_by, t.approved_by].filter(Boolean) as string[];
  const [bs, es, files] = await Promise.all([
    sb.from("branches").select("id,name,name_th").in("id", [f, to]),
    people.length ? sb.from("employees").select("id,first_name,nickname").in("id", people) : Promise.resolve({ data: [] as { id: string; first_name: string | null; nickname: string | null }[] }),
    sb.from("pos_transfer_files").select("id,name,mime,path").eq("pos_transfer_id", o.link.target_id).is("deleted_at", null).order("created_at").limit(100),
  ]);
  const signed = files.data?.length ? (await sb.storage.from("transfer-files").createSignedUrls(files.data.map((x) => x.path as string), 3600)).data ?? [] : [];
  const bn = (id: string) => { const b = (bs.data ?? []).find((x) => x.id === id); return b ? { th: b.name_th ?? b.name, en: b.name } : null; };
  const en = (id?: string | null) => { const e = (es.data ?? []).find((x) => x.id === id); return e ? e.nickname || e.first_name : null; };
  return reply({ transfer: {
    transfer_no: t.transfer_no, status: t.status, from_kind: t.from_kind ?? null, from: bn(f), to: bn(to), created_at: t.created_at, expected_date: t.expected_date ?? null,
    requested_by: en(t.requested_by), approved_by: en(t.approved_by), carrier: t.carrier ?? null, tracking: t.tracking ?? null, reference_no: t.reference_no ?? null, jst_allocation_no: t.jst_allocation_no ?? null,
    note: t.approval_note || t.note || null,
    items: (t.items ?? []).map((i) => ({ product_id: i.product_id, sku: i.sku, name: i.name, isSerialized: !!i.isSerialized, qty_requested: i.qty_requested, qty_shipped: i.qty_shipped, qty_received: i.qty_received, received_unknown: !!i.received_unknown, serials: (i.shippedSerials ?? []).map((s) => s.serialNo) })),
    attachments: (files.data ?? []).map((x, i) => ({ id: x.id, name: x.name, type: x.mime ?? "", url: signed[i]?.signedUrl ?? "" })).filter((x) => x.url),
  } });
}
