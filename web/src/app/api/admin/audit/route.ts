// =====================================================================
// GET /api/admin/audit — ประวัติการทำรายการจากระบบกลาง (audit_logs) ทุกเครื่องทุกคน
//   ?from=&to=&action=&q=&branch=&actor=&limit=&offset=   → บันทึกการตรวจสอบ (audit.view · เฉพาะสาขาที่เห็น)
//   ?view=config                                          → บันทึกการแก้ไขหลังบ้าน (ไม่มี audit.view = เห็นเฉพาะของตัวเอง)
//   รายการที่ไม่ผูกสาขา: ผู้ที่เห็นไม่ครบทุกสาขา เห็นเฉพาะของตัวเอง
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { AUDIT_ACTIONS, CONFIG_ACTIONS } from "@/lib/audit-labels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const SECRET = /pin|password|secret|token|api_?key/i;
/** ตัดค่าที่เป็นความลับออกก่อนส่ง (ทุกชั้น) */
function clean(v: unknown, depth = 0): unknown {
  if (!v || typeof v !== "object" || depth > 6) return v;
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => clean(x, depth + 1));
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k]) => !SECRET.test(k)).map(([k, x]) => [k, clean(x, depth + 1)]));
}

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sp = req.nextUrl.searchParams, config = sp.get("view") === "config";
  const all = hasPerm(profile.email, authz, "audit.view");
  if (!all && !(config && authz.employee_id)) return reply({ error: "ไม่มีสิทธิ์ดูประวัติการทำรายการ" }, 403);
  const allowed = await visibleBranchIds(authz), me = authz.employee_id;
  const sb = supabaseAdmin();
  const limit = Math.min(1000, Math.max(1, Number(sp.get("limit")) || 60)), offset = Math.max(0, Math.floor(Number(sp.get("offset")) || 0));
  let q = sb.from("audit_logs").select("id,action,actor_id,actor_name,branch_id,ref_table,ref_id,ref_no,amount,before_data,after_data,is_offline,occurred_at", { count: "exact" });
  const from = sp.get("from"), to = sp.get("to");
  if (from && !Number.isNaN(Date.parse(from))) q = q.gte("occurred_at", new Date(from).toISOString());
  if (to && !Number.isNaN(Date.parse(to))) q = q.lt("occurred_at", new Date(to).toISOString());
  const action = sp.get("action");
  if (config) q = q.in("action", CONFIG_ACTIONS);
  if (action && action !== "all") q = q.eq("action", action);
  const actor = sp.get("actor");
  if (!all) q = q.eq("actor_id", me as string);
  else if (actor && UUID.test(actor)) q = q.eq("actor_id", actor);
  const branch = sp.get("branch");
  if (branch) {
    if (!UUID.test(branch) || (allowed !== null && !allowed.includes(branch))) return reply({ error: "ไม่มีสิทธิ์สาขานี้" }, 403);
    q = q.eq("branch_id", branch);
  } else if (allowed !== null && all) {
    const own = me ? `and(branch_id.is.null,actor_id.eq.${me})` : "";
    const br = allowed.length ? `branch_id.in.(${allowed.join(",")})` : "";
    q = q.or([br, own].filter(Boolean).join(",") || "id.eq.-1");
  }
  // ค้นหา: เลขอ้างอิง / ชื่อคน / ชื่อเหตุการณ์ภาษาไทย-อังกฤษ-จีน
  const term = (sp.get("q") ?? "").trim().slice(0, 80);
  if (term) {
    const safe = term.replace(/[%_,()."\\*:]/g, " ").trim();
    if (safe) {
      const low = term.toLowerCase();
      const acts = Object.entries(AUDIT_ACTIONS).filter(([k, v]) => k.includes(low) || v.label.some((x) => x.toLowerCase().includes(low))).map(([k]) => k);
      const emps = await sb.from("employees").select("id").or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,nickname.ilike.%${safe}%`).limit(100);
      const ids = (emps.data ?? []).map((e) => e.id as string);
      q = q.or([`ref_no.ilike.%${safe}%`, `actor_name.ilike.%${safe}%`, acts.length ? `action.in.(${acts.join(",")})` : "", ids.length ? `actor_id.in.(${ids.join(",")})` : ""].filter(Boolean).join(","));
    }
  }
  const r = await q.order("occurred_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + limit - 1);
  if (r.error) return reply({ error: "อ่านประวัติไม่สำเร็จ ลองใหม่อีกครั้ง" }, 503);
  const rows = r.data ?? [];
  // ชื่อปัจจุบันของผู้ทำ (หลายฟีเจอร์บันทึกแค่ id)
  const ids = [...new Set(rows.map((x) => x.actor_id as string | null).filter(Boolean))] as string[];
  const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? []) : [];
  const who = new Map(emps.map((e) => [e.id as string, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  return reply({
    total: r.count ?? rows.length, all,
    rows: rows.map((x) => ({ ...x, id: String(x.id), actor_name: (x.actor_id && who.get(x.actor_id as string)) || x.actor_name || null, amount: x.amount === null ? null : Number(x.amount), before_data: clean(x.before_data), after_data: clean(x.after_data) })),
  });
}
