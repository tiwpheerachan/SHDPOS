import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolveAuthz } from "@/lib/sso/grants";
import { SSO_COOKIE, readSession, signSession } from "@/lib/sso/session-cookie";
import type { SsoSessionProfile } from "@/lib/sso/types";
import { ownerMaySwitch } from "@/lib/sso/pin-switch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  // Only the same-origin JSON login form may create a browser session.
  const origin = req.headers.get("origin");
  if (!origin || !isSameOrigin(req, { required: true }) || !req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "invalid_origin" }, 403);
  let body;
  try { body = await req.json(); } catch { return reply({ error: "invalid_request" }, 400); }
  if (!body || typeof body.pin !== "string" || !/^\d{4,6}$/.test(body.pin) ||
      (body.employee_id != null && (typeof body.employee_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.employee_id))))
    return reply({ error: "invalid_request" }, 400);
  // ต้องมี session ของเจ้าของกิจการอยู่ก่อน (cookie ที่เซ็นแล้ว) — ไม่มี/ไม่ใช่เจ้าของ = ปฏิเสธ ไม่แตะตัวนับ PIN
  let actor: SsoSessionProfile | null = null;
  try { actor = readSession(req.cookies?.get(SSO_COOKIE)?.value); } catch { actor = null; }
  if (!actor) return reply({ error: "owner_session_required" }, 401);
  try {
    const actorAuthz = await resolveAuthz(actor);
    if (!ownerMaySwitch(actorAuthz)) return reply({ error: "owner_only" }, 403);
  } catch {
    return reply({ error: "login_unavailable" }, 503);
  }
  try {
    const sb = supabaseAdmin();
    // กันเดา PIN: ผิดเกิน 8 ครั้ง/15 นาที ต่อ IP หรือผิดรวมทั้งระบบเกิน 60 ครั้ง/นาที → พักก่อน (ตาราง 0114)
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
    const since15 = new Date(Date.now() - 15 * 60_000).toISOString(), since1 = new Date(Date.now() - 60_000).toISOString();
    let byIp: { count: number | null; error: unknown } = { count: 0, error: true }, global: { count: number | null; error: unknown } = { count: 0, error: true };
    try {
      [byIp, global] = await Promise.all([
        sb.from("pos_login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).eq("ok", false).gte("at", since15),
        sb.from("pos_login_attempts").select("id", { count: "exact", head: true }).eq("ok", false).gte("at", since1),
      ]);
    } catch { /* ตัวนับใช้ไม่ได้ → ข้าม ไม่ทำให้ล็อกอินล่ม */ }
    const limiterOn = !byIp.error && !global.error; // ยังไม่ได้สร้างตาราง = ข้าม (ไม่ล็อกทุกคนออก)
    if (limiterOn && ((byIp.count ?? 0) >= 8 || (global.count ?? 0) >= 60)) return reply({ error: "too_many_attempts", retry_after_sec: 900 }, 429);
    const note = async (ok: boolean, employee_id?: string) => { if (!limiterOn) return; try { await sb.from("pos_login_attempts").insert({ ip, ok, employee_id: employee_id ?? null }); } catch { /* ไม่ขวางการล็อกอิน */ } };
    const { data, error } = await sb.rpc("pos_login_by_pin", { p_branch_id: null, p_pin: body.pin });
    if (error) throw error;
    const profiles = Array.isArray(data) ? data : [];
    if (!profiles.length) { await note(false); return reply({ error: "invalid_credentials" }, 401); }
    // Recheck application access: old PIN RPC versions only filter employee status.
    const access = await sb.from("employees").select("id,email,status,app_access").in("id", profiles.map(p => p.id));
    if (access.error) throw access.error;
    const active = (access.data ?? []).filter(p => p.status === "active" && p.app_access !== false);
    const matches = profiles.filter(p => active.some(e => e.id === p.id));
    if (!body.employee_id) { if (!matches.length) await note(false); return matches.length ? reply({ matches }) : reply({ error: "invalid_credentials" }, 401); }
    const employee = matches.find(p => p.id === body.employee_id);
    const account = active.find(p => p.id === body.employee_id);
    if (!employee || !account) { await note(false); return reply({ error: "invalid_credentials" }, 401); }
    const profile: SsoSessionProfile = {
      email: account.email ?? "", union_id: `pos-pin:${account.id}`, pin_employee_id: account.id,
      pin_switched_by: actor.pin_employee_id ? `pin:${actor.pin_employee_id}` : actor.email || actor.union_id,
      name: employee.nickname || [employee.first_name, employee.last_name].filter(Boolean).join(" "),
    };
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || authz.employee_id !== account.id) return reply({ error: "access_denied" }, 403);
    await note(true, account.id);
    const { value, maxAge } = signSession(profile);
    const response = reply({ employee, authz });
    response.cookies.set(SSO_COOKIE, value, { httpOnly: true, sameSite: "lax", path: "/", maxAge,
      secure: (req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? req.nextUrl.protocol.replace(":", "")) === "https" }); // หลัง proxy nextUrl เป็น http เสมอ
    return response;
  } catch {
    return reply({ error: "login_unavailable" }, 503);
  }
}
