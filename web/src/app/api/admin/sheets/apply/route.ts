// =====================================================================
// /api/admin/sheets/apply — นำชีตแม่แบบไปใช้กับระบบฝั่งเซิร์ฟเวอร์ (ผลนับสต๊อก · สินค้าในแคมเปญ · ข้อมูลสินค้าหลายรายการ)
//   POST (same-origin) {action:"apply", id, fp, submit?, confirm_remove?, reason?, lang?}
//        1) สิทธิ์ sheet.use + sheet.apply + แก้ไฟล์นี้ได้ + สิทธิ์ของแม่แบบ
//        2) fp ต้องตรงข้อมูลที่บันทึก (ไม่งั้น 409 stale) → ตรวจด้วยกฎ (lint) + พรีวิวใหม่ทั้งหมด → ต้องไม่มีข้อผิด และ applyable
//        3) เรียกเส้นทางเดิมของระบบ (lib/server/internal-route · คุกกี้เดิม) ตามแผนจากพรีวิวสด — ไม่เขียนตารางระบบเอง
//        4) บันทึก app_sheet_apply_log (ค่าก่อน/หลังไว้ย้อน) + app_sheet_events "applied" + audit_logs "sheet_apply"
//        → { result, preview } (preview = พรีวิวที่ใช้จริง ไว้ "ตรงตามพรีวิว n/n")
//        {action:"revert", id, apply_id, reason}  → ย้อนผ่านเส้นทางเดิม (sheet.revert/เจ้าของไฟล์ + สิทธิ์ของระบบนั้น) · ผลนับย้อนอัตโนมัติไม่ได้
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { asWorkbook, collabCtx, loadRow, needAccess } from "@/lib/server/sheet-collab";
import { canRevert } from "@/lib/sheets/access";
import { parseBinding, resolveTemplate, serverApply, templateAllowed, templateFingerprint } from "@/lib/sheets/templates";
import { buildPreview, type Lang } from "@/lib/server/sheet-preview";
import { lintContext, lintSheet } from "@/lib/server/sheet-lint";
import { loadPriceTypes } from "@/lib/server/price-types";
import { internalCaller } from "@/lib/server/internal-route";
import { applyPlan, revertApply } from "@/lib/server/sheet-apply";
import type { PermissionKey } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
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
    const bind = parseBinding(row.template), t = resolveTemplate(bind);
    if (!bind || !t || !serverApply(t)) throw new PosError("ไฟล์นี้ไม่ได้ผูกแม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์ได้");
    const call = internalCaller(req);
    const audit = (action: string, before: unknown, after: unknown) => sb.from("audit_logs").insert({ action, actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), before_data: before ?? null, after_data: after ?? null });

    if (b.action === "revert") {
      needAccess(c, row, "edit");
      if (!canRevert({ key: c.key, groups: c.groups, can: { history: c.can.history, revert: c.can.revert, revertDenied: c.can.revertDenied } }, row)) throw new PosError("ไม่มีสิทธิ์ย้อนการนำไปใช้ (sheet.revert)", 403);
      const a = await sb.from("app_sheet_apply_log").select("id,template,target_id,snapshot,reverted_at").eq("sheet_id", row.id).eq("id", Number(b.apply_id)).maybeSingle();
      if (a.error) throw Error(a.error.message);
      if (!a.data) throw new PosError("ไม่พบรายการนำไปใช้", 404);
      if (a.data.reverted_at) throw new PosError("รายการนี้ย้อนไปแล้ว", 409);
      const out = await revertApply(sb, call, { template: a.data.template as string, target_id: (a.data.target_id as string | null) ?? null, snapshot: (a.data.snapshot as Record<string, unknown> | null) ?? null }, String(b.reason ?? ""));
      if (out.restored > 0 || out.ok) {
        await sb.from("app_sheet_apply_log").update({ reverted_by: c.key, reverted_by_name: c.name, reverted_at: new Date().toISOString(), revert_result: { message: out.message, conflicts: out.conflicts, errors: out.errors, ...out.result } }).eq("id", a.data.id);
        await audit("sheet_apply_revert", { apply_id: a.data.id, template: a.data.template }, { message: out.message, conflicts: out.conflicts.length, errors: out.errors.length });
      }
      return reply(out, out.ok ? 200 : 409);
    }

    if (b.action !== "apply") throw new PosError("ไม่รู้จักคำสั่ง");
    needAccess(c, row, "edit");
    if (!hasPerm(profile.email, authz, "sheet.apply")) throw new PosError("ไม่มีสิทธิ์นำชีตไปใช้กับระบบ (sheet.apply)", 403);
    if (!templateAllowed(t, (k) => hasPerm(profile.email, authz, k as PermissionKey))) throw new PosError(`ไม่มีสิทธิ์ของระบบปลายทางของแม่แบบ “${t.th}”`, 403);
    const wb = asWorkbook(row.data);
    const fp = templateFingerprint(wb, t, bind);
    if (typeof b.fp !== "string" || b.fp !== fp) return reply({ stale: true, fp, error: "ข้อมูลในชีตเปลี่ยนหลังพรีวิว — กดพรีวิวใหม่ก่อนนำไปใช้" }, 409);
    await loadPriceTypes(sb);
    const lint = await lintSheet(sb, who, t, bind, wb, await lintContext(sb, who, t, { wb, b: bind }));
    if (lint.counts.error) throw new PosError(`ยังมีข้อผิด ${lint.counts.error} จุดในแผง “ปัญหา” — แก้ก่อนนำไปใช้`, 409);
    const pv = await buildPreview(sb, who, t, bind, wb, lang, Number(row.version));
    if (!pv.plan) throw new PosError("พรีวิวไม่มีแผนนำไปใช้", 409);
    if (!pv.applyable) throw new PosError(pv.blocking ? `ยังมี ${pv.blocking} แถว/จุดที่ผิด — แก้ก่อนนำไปใช้` : (pv.apply_opts?.blockers?.[0] ?? (pv.stats.changed ? "นำไปใช้ไม่ได้" : "ไม่มีอะไรเปลี่ยน")), 409);
    if (b.submit === true && pv.apply_opts?.submit && !pv.apply_opts.submit.available) throw new PosError(`ส่งตรวจไม่ได้: ${pv.apply_opts.submit.blockers.join(" · ")}`, 409);
    const result = await applyPlan(sb, call, pv.plan, { submit: b.submit === true, confirm_remove: b.confirm_remove === true, reason: typeof b.reason === "string" ? b.reason : undefined });
    // ประวัติ: ค่าก่อน/หลัง (ย้อน) + กิจกรรมของไฟล์ + audit
    const detail = { template: t.id, rows: result.rows_applied, ok: result.ok, partial: result.partial, message: result.message, target_id: result.target_id, batch_id: result.batch_id, sheet: bind.sheet, fp };
    const log = await sb.from("app_sheet_apply_log").insert({
      sheet_id: row.id, template: t.id, batch_id: result.batch_id, sheet_version: row.version, sheet_name: bind.sheet, rows_applied: result.rows_applied,
      items: result.items.length ? result.items.slice(0, 5000) : null, summary: { ...result.summary, message: result.message, failed: result.rows.filter((r) => !r.ok).slice(0, 500) }, by_key: c.key, by_name: c.name,
      target_id: result.target_id, snapshot: result.snapshot,
    }).select("id").single();
    await sb.from("app_sheet_events").insert({ sheet_id: row.id, kind: "applied", actor_key: c.key, actor_name: c.name, detail });
    await audit("sheet_apply", null, detail);
    const { plan: _plan, ...pub } = pv; void _plan;
    return reply({ result: { ...result, snapshot: undefined, apply_id: log.data?.id ?? null }, preview: { ...pub, lint: undefined } });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "นำไปใช้ไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
  }
}
