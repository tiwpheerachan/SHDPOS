// /api/forms/preview?branch_id=&day=[&form_id=] — ดูแบบฟอร์มในมุมของสาขาหนึ่งก่อนส่ง (อ่านอย่างเดียว ไม่สร้างงาน)
//   ไม่ใส่ form_id = ใช้กับร่างที่กำลังแก้ในหน้าสร้างฟอร์ม (ได้เฉพาะตัวเลขของสาขา) · สิทธิ์ form.manage / form.plan / form.review
//   ใส่ form_id = ได้ตัวฟอร์มฉบับของสาขานั้นด้วย · คนที่กรอกได้ดูของสาขาตัวเองได้
//   ยอดขายและเป้าเห็นตามสิทธิ์ดูยอดขายของคนเปิด
import { NextRequest, NextResponse } from "next/server";
import { PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { bkkToday, dayNum } from "@/lib/count-schedule";
import { cleanAccess } from "@/lib/form-access";
import { forBranch } from "@/lib/form-calc";
import { REPORT_METRICS, type FormField } from "@/lib/forms";
import type { BranchLook } from "@/lib/form-look";
import { dailyReports, prefillOf, reportReady } from "@/lib/server/daily-sales";
import { staffOf } from "@/lib/server/job-people";
import { formAccess, formMetrics, formsReady, needBranch, resultTo, seesTpl, storeCtx } from "@/lib/server/forms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
type Row = { id: string; brand_id: string | null; name: string; description: string; fields: FormField[]; pass_pct: number; layout?: "standard" | "daily_sales"; style?: "form" | "sheet"; cover?: string | null; visibility?: string; created_by?: string | null; access?: unknown };

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams, lead = c.can.manage || c.can.plan || c.can.review, form = sp.get("form_id"), branch = sp.get("branch_id") ?? "", today = bkkToday(), day = sp.get("day") || today;
    if (!lead && !(form && c.can.fill)) throw new PosError("ไม่มีสิทธิ์ดูตัวอย่างแบบฟอร์ม", 403);
    if (!UUID.test(branch) || (form && !UUID.test(form))) throw new PosError("เลือกสาขาก่อน"); needBranch(c, branch);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(dayNum(day)) || day > today || dayNum(today) - dayNum(day) > 92) throw new PosError("เลือกวันได้ถึงวันนี้ ย้อนหลังไม่เกิน 92 วัน");
    if (!(await formsReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้แบบฟอร์มสาขา (0181)", 503);
    const [f, b] = await Promise.all([form ? sb.from("pos_forms").select("*").eq("id", form).maybeSingle().then((r) => r.data as unknown as Row | null) : null, sb.from("branches").select("id,name,name_th").eq("id", branch).maybeSingle().then((r) => r.data as { id: string; name: string; name_th: string | null } | null)]);
    if (!b) throw new PosError("ไม่พบสาขา", 404);
    if (form && (!f || !seesTpl(c, f) || (!lead && !formAccess(c, f).fill))) throw new PosError("ไม่พบแบบฟอร์ม", 404);
    // ตัวเลขจากระบบครบทุกตัว (ร่างยังเปลี่ยนสูตรได้โดยไม่ต้องโหลดใหม่) · ถ้ามีฟอร์มแล้วคิดเท่าที่ฟอร์มใช้
    const fields = f ? forBranch(f.fields, branch) : ([{ id: "a", type: "auto", label: "", metric: REPORT_METRICS[0] }] as FormField[]), want = (["visits", "looking", "lost"] as const).map((k) => ({ id: k, type: "number", label: "", prefill: k }) as FormField);
    const send = f ? cleanAccess(f.access).send : null;
    const [metrics, R, pre, people, to] = await Promise.all([formMetrics(sb, c, fields, branch, day), !f || f.layout === "daily_sales" ? reportReady(sb).then((ok) => (ok ? dailyReports(sb, c, { branches: [branch], from: day, to: day, blank: true }) : [])) : [], prefillOf(sb, want, branch, day).catch(() => ({})), staffOf(sb, [branch]).catch(() => []), f ? resultTo(sb, f.access, branch, []).catch(() => []) : []]);
    const look: BranchLook = { branch: { id: branch, name: b.name_th || b.name }, day, metrics, report: R[0] ?? null, prefill: pre, money: metrics.sales !== null && R[0]?.sales !== null, people: people.map((p) => ({ id: p.id, name: p.name })),
      to: f && send ? { names: to.map((p) => p.name), assigner: send.assigner } : null,
      form: f ? { id: f.id, name: f.name, description: f.description, fields, pass_pct: f.pass_pct, layout: f.layout ?? "standard", style: f.style ?? "form", cover: f.cover ?? null, visibility: (f.visibility ?? "team") as "team", brand_id: f.brand_id } : null };
    return reply(look);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "โหลดตัวอย่างไม่สำเร็จ" }, e instanceof PosError ? e.status : 400); }
}
export const GET = withCompression(getHandler);
