// ลิงก์แชร์คะแนนสอบ (สาธารณะ ไม่ต้องล็อกอิน) — แสดงชื่อผู้สอบ บท คะแนน ผ่าน/ไม่ผ่าน วันที่ · ไม่แสดงคำตอบรายข้อ
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { topicById } from "@/lib/guide/registry";

export const dynamic = "force-dynamic";
export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const no = { "Cache-Control": "no-store" };
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(params.token)) return NextResponse.json({ error: "ลิงก์ไม่ถูกต้อง" }, { status: 404, headers: no });
  const r = await supabaseAdmin().from("guide_attempts").select("person_name,topic_id,score,total,pct,pass_pct,passed,created_at").eq("share_token", params.token).maybeSingle();
  if (!r.data) return NextResponse.json({ error: "ไม่พบผลสอบนี้ หรือลิงก์ถูกยกเลิก" }, { status: 404, headers: no });
  const t = topicById(r.data.topic_id as string);
  // ชื่อ: แสดงชื่อแรก (ไม่แสดงอีเมล)
  const raw = String(r.data.person_name ?? ""); const name = raw.includes("@") ? raw.split("@")[0] : raw.split(" · ")[0];
  return NextResponse.json({ ...r.data, person_name: name, topic_title: t?.title ?? [r.data.topic_id, r.data.topic_id, r.data.topic_id], topic_id: r.data.topic_id }, { headers: no });
}
