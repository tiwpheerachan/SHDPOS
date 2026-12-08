// =====================================================================
// /api/share/count?token= — ลิงก์สาธารณะของผลรอบนับ (ไม่ต้องล็อกอิน · ดูอย่างเดียว) — 0146
//   share_links: ปิดใช้/หมดอายุ/ผู้แชร์ถูกปิดบัญชี = เปิดไม่ได้ · สด = ข้อมูลล่าสุดของรอบ · ภาพนิ่ง = ณ ตอนแชร์
//   สาขาของรอบต้องอยู่ในสิทธิ์ "ปัจจุบัน" ของผู้แชร์ · ไม่มีต้นทุน/มูลค่า ฿/ข้อมูลลูกค้า (ตัดใน buildPublicCount)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openShareLink } from "@/lib/server/share-scope";
import { buildPublicCount, signPhotos, type PublicCount } from "@/lib/server/count-share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "count_run");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const run = (await sb.from("pos_count_runs").select("id,branch_id").eq("id", link.target_id).maybeSingle()).data;
  if (!run) return reply({ error: "รอบนับนี้ถูกลบแล้ว" }, 404);
  if (link.branches !== null && !link.branches.includes(run.branch_id as string)) return reply({ error: "ผู้แชร์ไม่มีสิทธิ์ดูสาขานี้แล้ว ลิงก์นี้ปิดอัตโนมัติ" }, 410);
  try {
    if (link.mode === "snapshot" && link.snapshot) {
      const snap = link.snapshot as PublicCount;
      return reply({ mode: "snapshot", snapshot_at: link.snapshot_at, data: { ...snap, photos: await signPhotos(sb, snap.photos.map((p) => p.id), snap.photos) } });
    }
    const data = await buildPublicCount(sb, run.id as string);
    if (!data) return reply({ error: "ไม่พบรอบนับ" }, 404);
    return reply({ mode: "live", data });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}
