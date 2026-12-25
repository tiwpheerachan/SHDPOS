// =====================================================================
// /api/admin/presence — ใครออนไลน์อยู่หน้าไหน (หลังบ้าน + หน้าร้านที่ล็อกอิน SSO)
//   POST { path, label }  ส่งสัญญาณว่ายังอยู่ (ทุกคนที่เข้าแอปได้) — เก็บแค่ชื่อ/รูป/หน้า ไม่เก็บอย่างอื่น
//                         ตอบกลับ { here } = คนอื่นที่อยู่ "หน้าเดียวกัน" (path + ?doc=/?person=/… ดู lib/presence-key)
//                         + { people } รายชื่อทั้งหมด เฉพาะผู้มีสิทธิ์ presence.view (รวมเป็นคำขอเดียว ไม่ต้องยิงซ้ำ)
//   GET                   รายชื่อที่ออนไลน์ใน 2 นาทีล่าสุด (สิทธิ์ presence.view)
//   GET ?path=<path>      เฉพาะคนที่อยู่หน้าเดียวกับ path นั้น — ต้องเป็นหน้าที่ผู้ขออยู่เองตอนนี้ (ส่งสัญญาณแล้ว)
//                         = เห็นได้ทุกคนที่เปิดหน้านั้นได้ · ส่งแค่ชื่อ/รูป/เวลา ไม่บอกหน้าอื่น
// =====================================================================
import { withStaffPhotos } from "@/lib/server/person-photo";
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { presenceKey, presencePathname } from "@/lib/presence-key";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const ONLINE_MS = 2 * 60_000;
const since = () => new Date(Date.now() - ONLINE_MS).toISOString();
const short = (email: string) => email.split("@")[0];
// อักขระพิเศษของ LIKE
const likeEsc = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

type Row = { email: string; name: string; avatar_url: string | null; path: string; page_label: string | null; updated_at: string };

/** คนอื่นที่อยู่หน้าเดียวกัน (ไม่รวมตัวเอง) — ชื่อ/รูป/เวลาเท่านั้น */
async function peersOn(sb: SupabaseClient, key: string, myEmail: string) {
  const r = await sb.from("admin_presence").select("email,name,avatar_url,path,updated_at")
    .like("path", `${likeEsc(presencePathname(key))}%`).neq("email", myEmail).gte("updated_at", since())
    .order("updated_at", { ascending: false }).limit(50);
  if (r.error) throw Error(r.error.message);
  return (await withStaffPhotos(sb, (r.data ?? []) as Row[])).filter((p) => presenceKey(p.path) === key)
    .map((p) => ({ key: short(p.email), name: p.name, avatar_url: p.avatar_url, at: p.updated_at }));
}
async function everyone(sb: SupabaseClient, myEmail: string) {
  const r = await sb.from("admin_presence").select("email,name,avatar_url,path,page_label,updated_at")
    .gte("updated_at", since()).order("updated_at", { ascending: false }).limit(100);
  if (r.error) throw Error(r.error.message);
  // ไม่ส่งอีเมลคนอื่นออกไป — ใช้ key แบบย่อแทน (ระบุตัวเองด้วย me)
  return (await withStaffPhotos(sb, (r.data ?? []) as Row[])).map((p) => ({ key: p.email === myEmail ? "me" : short(p.email), me: p.email === myEmail, name: p.name, avatar_url: p.avatar_url, path: p.path, label: p.page_label, at: p.updated_at }));
}

export async function POST(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "unauthenticated" }, 401);
  const b = (await req.json().catch(() => null)) as { path?: unknown; label?: unknown; leave?: unknown } | null;
  const path = typeof b?.path === "string" && b.path.startsWith("/") ? b.path.slice(0, 200) : null;
  if (!path) return reply({ error: "bad path" }, 400);
  const sb = supabaseAdmin();
  if (b?.leave) { await sb.from("admin_presence").delete().eq("email", profile.email); return reply({ ok: true }); }
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "forbidden" }, 403);
  const r = await sb.from("admin_presence").upsert({
    email: profile.email, name: profile.name || short(profile.email), avatar_url: profile.avatar_url ?? null,
    path, page_label: typeof b?.label === "string" ? b.label.slice(0, 80) : null, updated_at: new Date().toISOString(),
  }, { onConflict: "email" });
  if (r.error) return reply({ error: r.error.message }, 500);
  try {
    const key = presenceKey(path);
    const [here, people] = await Promise.all([peersOn(sb, key, profile.email), hasPerm(profile.email, authz, "presence.view") ? everyone(sb, profile.email) : Promise.resolve(undefined)]);
    return reply({ ok: true, key, here, ...(people ? { people } : {}) });
  } catch { return reply({ ok: true, here: [] }); }
}

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "unauthenticated" }, 401);
  const authz = await resolveAuthz(profile);
  const sb = supabaseAdmin();
  const asked = req.nextUrl.searchParams.get("path");
  if (asked != null) {
    if (!authz.allowed || !asked.startsWith("/")) return reply({ error: "forbidden" }, 403);
    const key = presenceKey(asked.slice(0, 200));
    // ต้องอยู่หน้านั้นเองตอนนี้ — กันการส่องหน้าที่ตัวเองเปิดไม่ได้
    const mine = await sb.from("admin_presence").select("path,updated_at").eq("email", profile.email).gte("updated_at", since()).maybeSingle();
    if (!mine.data || presenceKey(mine.data.path) !== key) return reply({ here: [], key });
    try { return reply({ key, here: await peersOn(sb, key, profile.email) }); } catch (e) { return reply({ error: e instanceof Error ? e.message : "error" }, 500); }
  }
  if (!hasPerm(profile.email, authz, "presence.view")) return reply({ error: "forbidden" }, 403);
  try { return reply({ people: await everyone(sb, profile.email) }); } catch (e) { return reply({ error: e instanceof Error ? e.message : "error" }, 500); }
}
