// ลิงก์แชร์รายงานความคืบหน้าการเรียน (เว็บ · ไม่ต้องล็อกอิน · ข้อมูลสด) — ชื่อ ตำแหน่ง สาขา บทที่ต้องเรียน สถานะ คะแนน (ไม่มีอีเมล/คำตอบ)
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { groupReport } from "@/lib/server/guide";

export const dynamic = "force-dynamic";
export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const no = { "Cache-Control": "no-store" };
  if (!/^[A-Za-z0-9_-]{12,40}$/.test(params.token)) return NextResponse.json({ error: "ลิงก์ไม่ถูกต้อง" }, { status: 404, headers: no });
  const sb = supabaseAdmin();
  const s = await sb.from("guide_report_shares").select("group_id,scope,title,expires_at,revoked_at,created_at").eq("token", params.token).maybeSingle();
  if (!s.data || s.data.revoked_at) return NextResponse.json({ error: "ลิงก์ถูกปิดแล้ว หรือไม่มีอยู่" }, { status: 404, headers: no });
  if (s.data.expires_at && Date.parse(s.data.expires_at as string) < Date.now()) return NextResponse.json({ error: "ลิงก์หมดอายุแล้ว" }, { status: 410, headers: no });
  const groups = ((s.data.scope as { groups?: string[] })?.groups ?? []).filter(Boolean);
  const rep = await groupReport(sb, groups, { publicView: true });
  return NextResponse.json({ title: s.data.title, created_at: s.data.created_at, expires_at: s.data.expires_at, generated_at: new Date().toISOString(), ...rep }, { headers: no });
}
