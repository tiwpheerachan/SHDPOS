// /api/admin/report-views — มุมมองรายงานที่บันทึกไว้ (0079 + แชร์รายคน/ลิงก์สาธารณะ 0099)
//   GET ?report=sales_sheet → มุมมองของตัวเอง + ที่แชร์ให้ทีม + ที่แชร์ให้ฉันรายคน (พร้อม "ใครเห็นได้บ้าง")
//   GET ?people=1           → รายชื่อพนักงานที่เลือกแชร์ได้
//   POST {id?, name, state, shared, shared_with?}  สร้าง/แก้ (แก้ได้เฉพาะของตัวเอง)
//   ลิงก์สาธารณะ/ประวัติการแชร์ → /api/admin/share-links (ระบบแชร์กลาง)
//   DELETE ?id=  ลบ (ของตัวเอง)
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const sameOrigin = (req: NextRequest) => !req.headers.get("origin") || new URL(req.headers.get("origin")!).host === req.nextUrl.host;
const empName = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ");

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "sales.view")) return null;
  return { me: authz.employee_id, authz, canLink: hasPerm(profile.email, authz, "report.share") };
}

export async function GET(req: NextRequest) {
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  if (req.nextUrl.searchParams.get("people")) {
    const r = await sb.from("employees").select("id,first_name,last_name,nickname,photo_url,employee_code").eq("status", "active").order("first_name").limit(2000);
    return reply({ people: (r.data ?? []).filter((e) => e.id !== c.me).map((e) => ({ id: e.id, name: empName(e), photo: e.photo_url, code: e.employee_code })) });
  }
  const report = req.nextUrl.searchParams.get("report") ?? "sales";
  const r = await sb.from("pos_report_views").select("id,name,state,shared,owner_id,shared_with,link_token,link_expires_at,link_views,link_mode,link_snapshot_at,updated_at")
    .eq("report", report).or(`owner_id.eq.${c.me},shared.eq.true,shared_with.cs.{${c.me}}`).order("updated_at", { ascending: false }).limit(100);
  if (r.error) return reply({ error: "อ่านมุมมองไม่สำเร็จ — ตรวจ migration 0079/0099" }, 503);
  const ids = [...new Set((r.data ?? []).flatMap((v) => [v.owner_id, ...(v.shared_with ?? [])]))];
  const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname,photo_url").in("id", ids)).data ?? []) : [];
  const who = new Map(emps.map((e) => [e.id, { id: e.id, name: empName(e), photo: e.photo_url }]));
  // ลิงก์สาธารณะที่ยังใช้ได้ (ระบบแชร์กลาง share_links)
  const vIds = (r.data ?? []).map((v) => v.id);
  const allLinks = vIds.length ? ((await sb.from("share_links").select("target_id,label,expires_at,disabled_at,views,mode").in("target_kind", ["sheet_view", "page_view"]).in("target_id", vIds).order("created_at", { ascending: false })).data ?? []) : [];
  const activeLinks = new Map<string, number>();
  const linkList = new Map<string, { label: string | null; expires_at: string | null; status: string; views: number; mode: string }[]>();
  for (const l of allLinks) {
    const status = l.disabled_at ? "disabled" : l.expires_at && +new Date(l.expires_at) < Date.now() ? "expired" : "active";
    if (status === "active") activeLinks.set(l.target_id, (activeLinks.get(l.target_id) ?? 0) + 1);
    linkList.set(l.target_id, [...(linkList.get(l.target_id) ?? []), { label: l.label, expires_at: l.expires_at, status, views: l.views, mode: l.mode }]);
  }
  return reply({
    can_link: c.canLink,
    views: (r.data ?? []).map((v) => {
      const mine = v.owner_id === c.me;
      return {
        id: v.id, name: v.name, state: v.state, shared: v.shared, updated_at: v.updated_at, mine,
        owner: who.get(v.owner_id)?.name ?? "", owner_person: who.get(v.owner_id) ?? null,
        shared_with: (v.shared_with ?? []).map((id: string) => who.get(id) ?? { id, name: "?", photo: null }),
        // ลิงก์สาธารณะ — เจ้าของเท่านั้นที่เห็น token
        link: activeLinks.get(v.id) ? { active: true, count: activeLinks.get(v.id) } : null,
        // สรุปลิงก์ (ผู้ถือ/หมดอายุ/สถานะ) — เจ้าของเท่านั้น
        links: mine ? linkList.get(v.id) ?? [] : undefined,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const b = (await req.json().catch(() => null)) as { id?: string; name?: string; state?: unknown; shared?: boolean; shared_with?: unknown; report?: string; action?: string; days?: number | null;
    mode?: "live" | "snapshot"; snapshot?: { orders?: Record<string, unknown>[]; branches?: unknown[]; brands?: unknown[]; employees?: unknown[]; state?: unknown } } | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const sb = supabaseAdmin();

  const name = String(b.name ?? "").trim().slice(0, 80);
  if (!name || !b.state || typeof b.state !== "object" || JSON.stringify(b.state).length > 12000) return reply({ error: "ข้อมูลมุมมองไม่ถูกต้อง" }, 400);
  const sharedWith = Array.isArray(b.shared_with) ? [...new Set(b.shared_with.map(String).filter((x) => UUID.test(x) && x !== c.me))].slice(0, 200) : undefined;
  if (b.id && UUID.test(b.id)) {
    const r = await sb.from("pos_report_views").update({ name, state: b.state, shared: !!b.shared, ...(sharedWith ? { shared_with: sharedWith } : {}), updated_at: new Date().toISOString() })
      .eq("id", b.id).eq("owner_id", c.me).select("id").maybeSingle();
    if (!r.data) return reply({ error: "แก้ได้เฉพาะมุมมองของตัวเอง" }, 403);
    return reply({ id: r.data.id });
  }
  const r = await sb.from("pos_report_views").insert({ report: b.report ?? "sales", name, state: b.state, shared: !!b.shared, shared_with: sharedWith ?? [], owner_id: c.me }).select("id").single();
  if (r.error) return reply({ error: r.error.message }, 400);
  return reply({ id: r.data.id });
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return reply({ error: "id" }, 400);
  const r = await supabaseAdmin().from("pos_report_views").delete().eq("id", id).eq("owner_id", c.me).select("id");
  if (!r.data?.length) return reply({ error: "ลบได้เฉพาะมุมมองของตัวเอง" }, 403);
  // ลิงก์สาธารณะของรายการที่ลบ → ลบตามไปด้วย (ประวัติการแชร์ยังเก็บไว้)
  await supabaseAdmin().from("share_links").delete().in("target_kind", ["sheet_view", "page_view"]).eq("target_id", id);
  return reply({ ok: true });
}
