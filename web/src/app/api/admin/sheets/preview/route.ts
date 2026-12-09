// =====================================================================
// /api/admin/sheets/preview — พรีวิว "ปัจจุบัน vs หลังแก้" ของชีตแม่แบบ (จำลองด้วยตัวตรวจ/ตัวคิดของระบบจริง · ไม่เขียนอะไร)
//   POST (same-origin) {action:"preview", id, lang, fp?}   → Preview (lib/server/sheet-preview) · fp ไม่ตรงข้อมูลที่บันทึก = stale (ยังบันทึกไม่เสร็จ)
//        {action:"ai_review", id, lang}                    → AI ตรวจผลพรีวิว + คำสั่งแก้ (สิทธิ์ sheet.ai)
//        {action:"lint", id, fp?}                          → ปัญหา/คำผิดที่ตรวจด้วยกฎ + คำแก้กดเดียว (แผง "ปัญหา" + เครื่องหมายในช่อง)
//        {action:"reconcile", id, template, expect[]}      → หลังนำไปใช้: อ่านระบบอีกครั้ง "ตรงตามพรีวิว n/n"
//   สิทธิ์: sheet.use + เปิดไฟล์นี้ได้ + สิทธิ์ของระบบปลายทางตามแม่แบบ (TEMPLATES[].access) · ต้นทุน/กำไรเฉพาะ report.cost (+ แบรนด์)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { asWorkbook, collabCtx, loadRow, needAccess } from "@/lib/server/sheet-collab";
import { parseBinding, resolveTemplate, templateAllowed, templateFingerprint } from "@/lib/sheets/templates";
import { buildPreview, reconcile, type Lang, type PvExpect } from "@/lib/server/sheet-preview";
import { aiReviewPreview } from "@/lib/server/sheet-preview-ai";
import { lintContext, lintSheet } from "@/lib/server/sheet-lint";
import { loadPriceTypes } from "@/lib/server/price-types";
import { withCompression } from "@/lib/server/with-compression";
import type { PermissionKey } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export const POST = withCompression(postHandler);
async function postHandler(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const sb = supabaseAdmin();
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
    const authz = await resolveAuthz(profile);
    const c = await collabCtx(req, sb);
    const who = { email: profile.email, authz };
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const lang: Lang = b.lang === "en" || b.lang === "zh" ? b.lang : "th";
    const row = await loadRow(sb, String(b.id ?? ""), true);
    needAccess(c, row, "view");
    const bind = parseBinding(row.template), t = resolveTemplate(bind);
    if (!bind || !t) throw new PosError("ไฟล์นี้ไม่ได้ผูกแม่แบบ — พรีวิวได้เฉพาะชีตแม่แบบ");
    if (!templateAllowed(t, (k) => hasPerm(profile.email, authz, k as PermissionKey))) throw new PosError(`ไม่มีสิทธิ์ดูข้อมูลระบบของแม่แบบ “${t.th}” (ต้องมี ${t.access.perms.join(t.access.mode === "all" ? " + " : " หรือ ")})`, 403);
    const wb = asWorkbook(row.data);
    await loadPriceTypes(sb);

    if (b.action === "reconcile") {
      const expect = (Array.isArray(b.expect) ? b.expect : []).slice(0, 20_000) as PvExpect[];
      if (!expect.length) return reply({ total: 0, matched: 0, mismatches: [] });
      return reply(await reconcile(sb, who, t.id, expect));
    }
    const fp = templateFingerprint(wb, t, bind);
    if (typeof b.fp === "string" && b.fp && b.fp !== fp) return reply({ stale: true, fp, error: "ข้อมูลในชีตยังบันทึกไม่เสร็จ — รอสักครู่แล้วพรีวิวใหม่" }, 409);
    // AI ตรวจ = ลองคำแก้ที่อาจเพิ่ม SKU ใหม่ → บริบทเต็ม · นอกนั้นโหลดเฉพาะที่ชีตอ้าง (ค่าคอม)
    const lctx = await lintContext(sb, who, t, b.action === "ai_review" ? undefined : { wb, b: bind });
    const lint = await lintSheet(sb, who, t, bind, wb, lctx);
    if (b.action === "lint") return reply(lint);
    const pv = await buildPreview(sb, who, t, bind, wb, lang, Number(row.version));
    if (b.action === "ai_review") {
      if (!c.can.ai) throw new PosError("ไม่มีสิทธิ์ใช้ AI ช่วยทำในชีต (sheet.ai)", 403);
      return reply({ fp: pv.fp, ...(await aiReviewPreview(pv, t, bind, wb, lang, { ctx: lctx, issues: lint.issues })) });
    }
    // แผนนำไปใช้ใช้เฉพาะฝั่งเซิร์ฟเวอร์ (/api/admin/sheets/apply สร้างใหม่ทุกครั้ง) — ไม่ส่งออกหน้าเว็บ
    const { plan: _plan, ...pub } = pv; void _plan;
    return reply({ ...pub, lint });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "พรีวิวไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
  }
}
