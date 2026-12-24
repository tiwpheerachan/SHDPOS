// /api/share/result/[token] — เปิดใบผลลัพธ์จากลิงก์แชร์ (ไม่ต้องล็อกอิน อ่านอย่างเดียว) · ตรวจลายเซ็น วันหมดอายุ และการปิดลิงก์
import { NextRequest, NextResponse } from "next/server";
import { verifyDocToken } from "@/lib/server/doc-token";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { FORM_BUCKET } from "@/lib/server/forms";
import type { SharedResult } from "@/lib/form-result";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  try {
    const t = verifyDocToken(params.token); if (!t || t.k !== "form_result") return reply({ error: "gone" }, 404);
    const sb = supabaseAdmin(), r = await sb.from("pos_report_snapshots").select("id,report,payload,created_at,expires_at,revoked_at,view_count").eq("id", t.id).maybeSingle();
    if (r.error) return reply({ error: "busy" }, 503);
    const x = r.data as { id: string; report: string; payload: SharedResult; created_at: string; expires_at: string; revoked_at: string | null; view_count: number | null } | null;
    if (!x || !x.report.startsWith("form:") || x.revoked_at || Date.parse(x.expires_at) < Date.now()) return reply({ error: "gone" }, 410);
    await sb.from("pos_report_snapshots").update({ view_count: (x.view_count ?? 0) + 1 }).eq("id", x.id);
    const p = x.payload;
    if (p.kind === "form") {
      // ภาพนิ่งเก็บแค่รหัสไฟล์ → ออกลิงก์รูปชั่วคราวตอนเปิด (รูปที่ถูกลบแล้วไม่แสดง)
      const ids = p.result.rows.flatMap((w) => w.photos ?? []), run = x.report.slice(5);
      if (ids.length) {
        const f = ((await sb.from("pos_form_files").select("id,path").eq("run_id", run).is("deleted_at", null).in("id", ids)).data ?? []) as { id: string; path: string }[], s = f.length ? (await sb.storage.from(FORM_BUCKET).createSignedUrls(f.map((y) => y.path), 3600)).data ?? [] : [];
        const url = new Map(f.map((y, i) => [y.id, s[i]?.signedUrl]));
        for (const w of p.result.rows) if (w.photos) { w.photos = w.photos.map((y) => url.get(y)).filter((y): y is string => !!y); if (!w.photos.length) delete w.photos; }
      }
    }
    return reply({ ...p, created_at: x.created_at, expires_at: x.expires_at });
  } catch { return reply({ error: "busy" }, 503); }
}
