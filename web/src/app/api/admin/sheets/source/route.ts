// =====================================================================
// /api/admin/sheets/source — ที่มาของชีต + นำคอลัมน์ที่แก้ได้กลับเข้าระบบ (lib/sheets/source-policy · lib/server/sheet-source-policy)
//   GET  ?id=                                  → SourceInfo (ป้ายที่มา · โหมด · คอลัมน์ที่แก้ได้ · เหตุผลล็อกรายบิลของผู้ใช้คนนี้)   (เปิดไฟล์นี้ได้)
//   POST (same-origin) {action:"preview", id, lang}        → พรีวิวค่าในชีต vs ระบบ (ไม่เขียนอะไร)
//        {action:"apply", id, fp, lang}                      → พรีวิวสดซ้ำ (fp ต้องตรง) → เขียน sales_field_values   (แก้ไฟล์นี้ได้ + sheet.apply)
//   ภาพนิ่ง (snapshot) = 409 เสมอ · ข้อมูลบิลจริงไม่ถูกแตะ · สิทธิ์รายบิล: sales.annotate (ทุกบิลที่เห็น) / sales.annotate_own (เฉพาะบิลตัวเอง)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { loadBlocks } from "@/lib/server/sheet-blocks";
import { asWorkbook, collabCtx, loadRow, needAccess } from "@/lib/server/sheet-collab";
import { applyFields, previewFields, sourceInfo, type SheetSrcRow } from "@/lib/server/sheet-source-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  const sb = supabaseAdmin();
  const c = await collabCtx(req, sb);
  return { sb, c, who: { email: profile.email, authz } };
}
async function srcRow(sb: ReturnType<typeof supabaseAdmin>, id: string, withData: boolean): Promise<SheetSrcRow & { version: number }> {
  const r = await sb.from("app_sheets").select(`id,title,source,template,source_meta,created_at,version,storage${withData ? ",data" : ""}`).eq("id", id).maybeSingle();
  if (r.error) throw Error(r.error.message);
  if (!r.data) throw new PosError("ไม่พบไฟล์", 404);
  const row = r.data as unknown as SheetSrcRow & { version: number; storage?: string; data?: unknown };
  // ไฟล์ใหญ่แบบก้อนแถว (0167): ประกอบช่องจากก้อน
  if (withData && row.storage === "blocks") row.data = await loadBlocks(sb, row.id, row.data);
  return row;
}

export async function GET(req: NextRequest) {
  try {
    const { sb, c, who } = await ctx(req);
    const id = String(req.nextUrl.searchParams.get("id") ?? "");
    const row = await loadRow(sb, id);
    needAccess(c, row, "view");
    return reply(await sourceInfo(who, await srcRow(sb, row.id, false)));
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const { sb, c, who } = await ctx(req);
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const lang = b.lang === "en" || b.lang === "zh" ? b.lang : "th";
    const row0 = await loadRow(sb, String(b.id ?? ""));
    if (b.action === "preview") {
      needAccess(c, row0, "view");
      const row = await srcRow(sb, row0.id, true);
      const { pv } = await previewFields(sb, who, row, asWorkbook(row.data), lang);
      return reply(pv);
    }
    if (b.action === "apply") {
      needAccess(c, row0, "edit");
      if (!hasPerm(who.email, who.authz, "sheet.apply")) throw new PosError("ไม่มีสิทธิ์นำชีตไปใช้กับระบบ (sheet.apply)", 403);
      if (typeof b.fp !== "string" || !b.fp) throw new PosError("กดพรีวิวก่อนนำไปใช้");
      const row = await srcRow(sb, row0.id, true);
      const out = await applyFields(sb, who, { key: c.key, name: c.name, employee: c.actor }, row, asWorkbook(row.data), b.fp, lang);
      if ("stale" in out) return reply({ stale: true, error: "ข้อมูลในชีตหรือในระบบเปลี่ยนหลังพรีวิว — พรีวิวใหม่ก่อนนำไปใช้", preview: out.pv }, 409);
      return reply(out);
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
