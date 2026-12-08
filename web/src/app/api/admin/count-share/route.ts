// =====================================================================
// /api/admin/count-share — ลิงก์สาธารณะของผลรอบนับ (share_links.target_kind = 'count_run', 0146) ใช้ทั้งหลังบ้านและหน้าร้าน
//   GET  ?run_id=                         → ลิงก์ของรอบนี้ (token เห็นเฉพาะผู้สร้าง) + can_link
//   POST {action:"create", run_id, label, mode:"live"|"snapshot", days|null}   สิทธิ์ report.share + สาขาของรอบอยู่ในขอบเขต + รอบส่งตรวจแล้ว
//        {action:"update", link_id, label?, expires_at?, disabled?}            เฉพาะผู้สร้างลิงก์
//        {action:"delete", link_id}                                            เฉพาะผู้สร้างลิงก์
//   ต้องเห็นรอบนับได้ (inventory.count / count_plan / count_approve) · ทุกการเปลี่ยน → share_events
//   หน้าเปิดลิงก์: /share/count/<token> (ไม่มีต้นทุน/มูลค่า ฿ · ไม่มีข้อมูลลูกค้า)
// =====================================================================
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buildPublicCount } from "@/lib/server/count-share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const KIND = "count_run";

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) return null;
  const sees = ["inventory.count", "inventory.count_plan", "inventory.count_approve"].some((k) => hasPerm(profile.email, authz, k as never));
  if (!sees) return null;
  return { me: authz.employee_id, canLink: hasPerm(profile.email, authz, "report.share"), branches: await visibleBranchIds(authz) };
}
type C = NonNullable<Awaited<ReturnType<typeof ctx>>>;

async function runOf(c: C, runId: string) {
  if (!UUID.test(runId)) return null;
  const r = (await supabaseAdmin().from("pos_count_runs").select("id,branch_id,session_id").eq("id", runId).maybeSingle()).data;
  if (!r || (c.branches !== null && !c.branches.includes(r.branch_id as string))) return null;
  return r as { id: string; branch_id: string; session_id: string | null };
}
const log = (runId: string, actor: string, action: string, detail: unknown, linkId: string | null) =>
  supabaseAdmin().from("share_events").insert({ target_kind: KIND, target_id: runId, actor_id: actor, action, detail, link_id: linkId });

export async function GET(req: NextRequest) {
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const run = await runOf(c, req.nextUrl.searchParams.get("run_id") ?? "");
  if (!run) return reply({ error: "ไม่พบรอบนับ หรืออยู่นอกสาขาที่ดูแล" }, 404);
  const sb = supabaseAdmin();
  const links = (await sb.from("share_links").select("id,token,label,mode,snapshot_at,expires_at,disabled_at,created_by,created_at,views,last_opened_at").eq("target_kind", KIND).eq("target_id", run.id).order("created_at", { ascending: false })).data ?? [];
  const ids = [...new Set(links.map((l) => l.created_by as string))];
  const emps = ids.length ? (await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? [] : [];
  const who = new Map(emps.map((e) => [e.id as string, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  const now = Date.now();
  return reply({
    can_link: c.canLink,
    links: links.map((l) => ({ ...l, token: l.created_by === c.me ? l.token : undefined, mine: l.created_by === c.me, created_by_name: who.get(l.created_by as string) ?? "",
      status: l.disabled_at ? "disabled" : l.expires_at && Date.parse(l.expires_at as string) < now ? "expired" : "active" })),
  });
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const sb = supabaseAdmin();

  if (b.action === "create") {
    if (!c.canLink) return reply({ error: "ไม่มีสิทธิ์สร้างลิงก์สาธารณะ (ต้องมีสิทธิ์แชร์รายงาน)" }, 403);
    const run = await runOf(c, String(b.run_id ?? ""));
    if (!run) return reply({ error: "ไม่พบรอบนับ หรืออยู่นอกสาขาที่ดูแล" }, 404);
    const pub = await buildPublicCount(sb, run.id);
    if (!pub?.session) return reply({ error: "รอบนี้ยังไม่มีผลนับ" }, 400);
    if (pub.hidden || !["review", "recount", "approved"].includes(pub.session.status)) return reply({ error: "แชร์ได้หลังส่งตรวจแล้ว (ระหว่างนับยังเป็น Blind count)" }, 400);
    const mode = b.mode === "snapshot" ? "snapshot" : "live";
    // ภาพนิ่ง: เก็บข้อมูลที่ตัดแล้ว · รูปเก็บแค่ id (URL สร้างใหม่ตอนเปิด)
    const snapshot = mode === "snapshot" ? { ...pub, photos: pub.photos.map(({ url: _u, ...p }) => { void _u; return p; }) } : null;
    const days = b.days == null ? null : Math.min(3650, Math.max(1, Number(b.days) || 7));
    const row = {
      target_kind: KIND, target_id: run.id, token: randomBytes(24).toString("base64url"), label: String(b.label ?? "").trim().slice(0, 80) || null,
      mode, snapshot, snapshot_at: mode === "snapshot" ? new Date().toISOString() : null, branches: c.branches,
      expires_at: days ? new Date(Date.now() + days * 86400_000).toISOString() : null, created_by: c.me,
    };
    const r = await sb.from("share_links").insert(row).select("id,token").single();
    if (r.error) return reply({ error: r.error.message }, 400);
    await log(run.id, c.me, "link_created", { label: row.label, mode, expires_at: row.expires_at }, r.data.id as string);
    return reply({ ok: true, id: r.data.id, token: r.data.token, url: `/share/count/${r.data.token}` });
  }

  if (b.action === "update" || b.action === "delete") {
    const id = String(b.link_id ?? "");
    if (!UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const l = (await sb.from("share_links").select("id,target_id,label,expires_at,disabled_at,created_by").eq("id", id).eq("target_kind", KIND).maybeSingle()).data;
    if (!l || l.created_by !== c.me) return reply({ error: "แก้ได้เฉพาะลิงก์ที่ตัวเองสร้าง" }, 403);
    if (b.action === "delete") {
      await sb.from("share_links").delete().eq("id", id);
      await log(l.target_id as string, c.me, "link_deleted", { label: l.label }, id);
      return reply({ ok: true });
    }
    const patch: Record<string, unknown> = {};
    if (typeof b.label === "string") patch.label = b.label.trim().slice(0, 80) || null;
    if ("expires_at" in b) {
      const v = b.expires_at === null ? null : new Date(String(b.expires_at));
      if (v !== null && Number.isNaN(+v)) return reply({ error: "วันหมดอายุไม่ถูกต้อง" }, 400);
      patch.expires_at = v ? v.toISOString() : null;
    }
    if (typeof b.disabled === "boolean") patch.disabled_at = b.disabled ? new Date().toISOString() : null;
    if (!Object.keys(patch).length) return reply({ ok: true });
    const r = await sb.from("share_links").update(patch).eq("id", id);
    if (r.error) return reply({ error: r.error.message }, 500);
    await log(l.target_id as string, c.me, "disabled_at" in patch ? (patch.disabled_at ? "link_disabled" : "link_enabled") : "link_updated", patch, id);
    return reply({ ok: true });
  }
  return reply({ error: "action ไม่ถูกต้อง" }, 400);
}
