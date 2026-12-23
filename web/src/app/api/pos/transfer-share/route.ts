// /api/pos/transfer-share — ลิงก์สาธารณะของใบโอน (share_links.target_kind = 'transfer', 0177) · หน้าเปิด /share/transfer/<token>
//   POST { action:"link", id }     → ลิงก์ที่ฉันสร้างไว้และยังใช้ได้ หรือสร้างใหม่ (อายุ 30 วัน)
//   POST { action:"disable", id }  → ปิดลิงก์ทั้งหมดของใบนี้ที่ฉันสร้าง
//   สิทธิ์: report.share + เห็นสาขาต้นทาง/ปลายทางของใบ · ดู/ปิดได้ที่หน้า "ลิงก์ที่แชร์" ด้วย
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { isSameOrigin } from "@/lib/server/same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owConfig } from "@/lib/server/ow-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "report.share")) return reply({ error: "ไม่มีสิทธิ์สร้างลิงก์สาธารณะ (ต้องมีสิทธิ์แชร์รายงาน)" }, 403);
  const b = (await req.json().catch(() => null)) as { action?: string; id?: string } | null;
  if (!b?.id || !UUID.test(b.id)) return reply({ error: "ใบโอนนี้ยังไม่อยู่ในระบบกลาง จึงแชร์ไม่ได้" }, 400);
  const sb = supabaseAdmin(), me = authz.employee_id;
  let source: string;
  try { source = owConfig().source; } catch { return reply({ error: "ยังไม่ได้ตั้งค่าคลังกลาง" }, 503); }
  const t = await sb.from("pos_ow_transfers").select("transfer_no,from_branch_id,to_branch_id").eq("source", source).eq("pos_transfer_id", b.id).maybeSingle();
  if (t.error) return reply({ error: "อ่านใบโอนไม่สำเร็จ" }, 503);
  const branches = await visibleBranchIds(authz);
  if (!t.data || (branches !== null && ![t.data.from_branch_id, t.data.to_branch_id].some((x) => branches.includes(x as string)))) return reply({ error: "ไม่พบใบโอน หรืออยู่นอกสาขาที่ดูแล" }, 404);
  const log = (action: string, linkId: string | null, detail: unknown) => sb.from("share_events").insert({ target_kind: "transfer", target_id: b.id, actor_id: me, action, detail, link_id: linkId });
  const mine = () => sb.from("share_links").select("id,token,expires_at").eq("target_kind", "transfer").eq("target_id", b.id as string).eq("created_by", me).is("disabled_at", null).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

  if (b.action === "disable") {
    const l = await mine();
    if (l.error) return reply({ error: "ปิดลิงก์ไม่สำเร็จ" }, 503);
    for (const x of l.data ?? []) {
      const r = await sb.from("share_links").update({ disabled_at: new Date().toISOString() }).eq("id", x.id);
      if (r.error) return reply({ error: "ปิดลิงก์ไม่สำเร็จ" }, 503);
      await log("link_disabled", x.id as string, {});
    }
    return reply({ ok: true, closed: l.data?.length ?? 0 });
  }
  if (b.action !== "link") return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
  const cur = await mine().order("expires_at", { ascending: false }).limit(1).maybeSingle();
  if (cur.data) return reply({ url: `/share/transfer/${cur.data.token}`, expires_at: cur.data.expires_at });
  const row = { target_kind: "transfer", target_id: b.id, token: randomBytes(24).toString("base64url"), label: t.data.transfer_no, mode: "live", branches, expires_at: new Date(Date.now() + 30 * 86400_000).toISOString(), created_by: me };
  const r = await sb.from("share_links").insert(row).select("id").single();
  if (r.error) return reply({ error: "สร้างลิงก์ไม่สำเร็จ" }, 503);
  await log("link_created", r.data.id as string, { label: row.label, mode: "live", expires_at: row.expires_at });
  return reply({ url: `/share/transfer/${row.token}`, expires_at: row.expires_at });
}
