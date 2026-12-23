// =====================================================================
// /api/admin/share-links — ระบบแชร์กลางของ "มุมมองตาราง" และ "แดชบอร์ด AI"
//   GET ?kind=sheet_view|ai_dashboard&id=  → ลิงก์ทั้งหมด (token เห็นเฉพาะเจ้าของ) · คนที่แชร์ให้ · ประวัติการแชร์
//   POST {action:"create", kind, id, label, mode, days|null, snapshot?}   สร้างลิงก์ (สิทธิ์ report.share)
//        {action:"update", link_id, label?, expires_at?(ISO|null), disabled?}  แก้ชื่อผู้ถือ/วันหมดอายุ/ปิด-เปิดใช้
//        {action:"delete", link_id}                                     ลบลิงก์
//        {action:"people", kind, id, shared, shared_with[]}             แชร์ทีม/รายคน
//   ทุกการเปลี่ยนแปลงบันทึกลง share_events (ใคร ทำอะไร เมื่อไร)
// =====================================================================
import { randomBytes } from "crypto";
import { isSameOrigin } from "@/lib/server/same-origin";
import { NextRequest, NextResponse } from "next/server";
import { anonCustomers } from "@/lib/server/customer-anon";
import { aclFor, aclAnd } from "@/lib/sso/access";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { aclBrands } from "@/lib/sso/access";
import { buildSharedSheet, type SheetDraft } from "@/lib/server/price-sheet-share";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const sameOrigin = (req: NextRequest) => isSameOrigin(req);
const TABLE = { sheet_view: "pos_report_views", ai_dashboard: "ai_dashboards", page_view: "pos_report_views", price_sheet: "price_sheet_drafts" } as const;
type Kind = keyof typeof TABLE;
const empName = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ");

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) return null;
  return { me: authz.employee_id, authz, canLink: hasPerm(profile.email, authz, "report.share"), email: profile.email };
}
async function target(kind: Kind, id: string) {
  const r = await supabaseAdmin().from(TABLE[kind]).select("id,name,owner_id,shared,shared_with").eq("id", id).maybeSingle();
  return r.data as { id: string; name: string; owner_id: string; shared: boolean; shared_with: string[] } | null;
}
async function log(kind: Kind, id: string, actor: string, action: string, detail?: unknown, linkId?: string | null) {
  await supabaseAdmin().from("share_events").insert({ target_kind: kind, target_id: id, actor_id: actor, action, detail: detail ?? null, link_id: linkId ?? null });
}

// ภาพรวม "ลิงก์ที่แชร์ทั้งหมด": ของฉัน (ที่ฉันสร้าง/รายการของฉัน) · ผู้มีสิทธิ์ audit.view เห็นของทุกคน
const ROUTE: Record<string, string> = { dashboard: "/admin", finance: "/admin/finance", insights_classic: "/admin/insights/classic", inventory: "/admin/inventory", customers: "/admin/customers", transfers: "/admin/transfers", activity: "/admin/activity", movement: "/admin/movement", payments: "/admin/payments", loyalty: "/admin/loyalty", compare: "/admin/compare" };
const PAGE_NAME: Record<string, string> = { sales_sheet: "ยอดขาย (ตาราง)", dashboard: "แดชบอร์ด", finance: "การเงิน", insights_classic: "AI เครื่องมือเดิม", inventory: "สต๊อก", customers: "ลูกค้า", transfers: "โอนย้าย", activity: "บันทึกการแก้ไข", movement: "ความเคลื่อนไหวสต๊อก", payments: "รับชำระ/EDC", loyalty: "แต้มสะสม", compare: "เปรียบเทียบ" };
const PUBLIC: Record<string, string> = { sheet_view: "/share/sheet/", ai_dashboard: "/share/dashboard/", page_view: "/share/page/", price_sheet: "/share/price-sheet/", count_run: "/share/count/", transfer: "/share/transfer/" };
async function overview(c: NonNullable<Awaited<ReturnType<typeof ctx>>>) {
  const sb = supabaseAdmin();
  const all = hasPerm(c.email, c.authz, "audit.view");
  const [views, dashes, sheets] = await Promise.all([
    sb.from("pos_report_views").select("id,name,report,owner_id").limit(2000),
    sb.from("ai_dashboards").select("id,name,owner_id").limit(2000),
    sb.from("price_sheet_drafts").select("id,name,owner_id").neq("status", "archived").limit(2000),
  ]);
  const item = new Map<string, { name: string; owner: string; href: string; page: string }>();
  for (const v of views.data ?? []) item.set(v.id, { name: v.name, owner: v.owner_id, href: v.report === "sales_sheet" ? `/admin/sales?view=${v.id}` : `${ROUTE[v.report] ?? "/admin"}?view=${v.id}`, page: PAGE_NAME[v.report] ?? v.report });
  for (const d of dashes.data ?? []) item.set(d.id, { name: d.name, owner: d.owner_id, href: `/admin/insights?dash=${d.id}`, page: "แดชบอร์ด AI" });
  for (const d of sheets.data ?? []) item.set(d.id, { name: d.name, owner: d.owner_id, href: `/admin/products?tab=pricing&sub=sheet&draft=${d.id}`, page: "ตารางตั้งราคา" });
  let q = sb.from("share_links").select("id,target_kind,target_id,token,label,mode,snapshot_at,expires_at,disabled_at,created_by,created_at,views,last_opened_at").order("created_at", { ascending: false }).limit(1000);
  if (!all) q = q.eq("created_by", c.me);
  const links = (await q).data ?? [];
  // ผลรอบนับ (0146): ลิงก์สร้างจาก /api/admin/count-share — เจ้าของ = ผู้สร้างลิงก์
  const runIds = [...new Set(links.filter((l) => l.target_kind === "count_run").map((l) => l.target_id as string))];
  if (runIds.length) {
    const rs = (await sb.from("pos_count_runs").select("id,branch_id,plan_id,run_date").in("id", runIds)).data ?? [];
    const [bs, ps] = await Promise.all([
      sb.from("branches").select("id,name,name_th").in("id", [...new Set(rs.map((r) => r.branch_id as string))]),
      sb.from("pos_count_plans").select("id,name").in("id", [...new Set(rs.map((r) => r.plan_id as string))]),
    ]);
    const B = new Map((bs.data ?? []).map((b) => [b.id as string, (b.name_th as string) || (b.name as string)]));
    const PN = new Map((ps.data ?? []).map((p) => [p.id as string, p.name as string]));
    for (const r of rs) {
      const owner = links.find((l) => l.target_id === r.id)?.created_by as string;
      item.set(r.id as string, { name: `${B.get(r.branch_id as string) ?? ""} · ${PN.get(r.plan_id as string) ?? ""} · ${r.run_date}`, owner, href: `/admin/work?view=counts&run=${r.id}`, page: "ผลรอบนับสต๊อก" });
    }
  }
  // ใบโอน (0177): ลิงก์สร้างจาก /api/pos/transfer-share
  const trIds = [...new Set(links.filter((l) => l.target_kind === "transfer").map((l) => l.target_id as string))];
  if (trIds.length) for (const t of (await sb.from("pos_ow_transfers").select("pos_transfer_id,transfer_no").in("pos_transfer_id", trIds)).data ?? []) {
    item.set(t.pos_transfer_id as string, { name: t.transfer_no as string, owner: links.find((l) => l.target_id === t.pos_transfer_id)?.created_by as string, href: `/admin/transfers?doc=${encodeURIComponent(t.transfer_no as string)}`, page: "ใบโอนย้าย" });
  }
  const mineIds = [...item].filter(([, x]) => x.owner === c.me).map(([id]) => id);
  const evq = sb.from("share_events").select("id,target_kind,target_id,action,detail,actor_id,at").order("at", { ascending: false }).limit(150);
  const events = (await (all ? evq : mineIds.length ? evq.in("target_id", mineIds) : evq.eq("actor_id", c.me))).data ?? [];
  const ids = [...new Set([...links.map((l) => l.created_by), ...events.map((e) => e.actor_id).filter(Boolean), ...links.map((l) => item.get(l.target_id)?.owner).filter(Boolean)])] as string[];
  const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname,photo_url").in("id", ids)).data ?? []) : [];
  const who = new Map(emps.map((e) => [e.id, empName(e)]));
  const now = Date.now();
  return {
    all,
    links: links.map((l) => {
      const it = item.get(l.target_id);
      const canEdit = l.created_by === c.me || it?.owner === c.me;
      return { id: l.id, kind: l.target_kind, target_id: l.target_id, item: it?.name ?? "(ถูกลบแล้ว)", page: it?.page ?? "", href: it?.href ?? null, label: l.label, mode: l.mode, expires_at: l.expires_at, created_at: l.created_at,
        views: l.views, last_opened_at: l.last_opened_at, created_by_name: who.get(l.created_by) ?? "", can_edit: canEdit, url: canEdit ? `${PUBLIC[l.target_kind as Kind]}${l.token}` : null,
        status: l.disabled_at ? "disabled" : l.expires_at && +new Date(l.expires_at) < now ? "expired" : "active" };
    }),
    events: events.map((e) => ({ ...e, item: item.get(e.target_id)?.name ?? "(ถูกลบแล้ว)", actor: e.actor_id ? who.get(e.actor_id) ?? "" : "" })),
  };
}

export async function GET(req: NextRequest) {
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  if (req.nextUrl.searchParams.get("all")) return reply(await overview(c));
  const kind = req.nextUrl.searchParams.get("kind") as Kind, id = req.nextUrl.searchParams.get("id") ?? "";
  if (!(kind in TABLE) || !UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const t = await target(kind, id);
  if (!t) return reply({ error: "ไม่พบรายการ" }, 404);
  const mine = t.owner_id === c.me;
  if (!mine && !t.shared && !(t.shared_with ?? []).includes(c.me)) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  const [links, events] = await Promise.all([
    sb.from("share_links").select("id,token,label,mode,snapshot_at,expires_at,disabled_at,created_by,created_at,views,last_opened_at").eq("target_kind", kind).eq("target_id", id).order("created_at", { ascending: false }),
    sb.from("share_events").select("id,action,detail,actor_id,link_id,at").eq("target_kind", kind).eq("target_id", id).order("at", { ascending: false }).limit(200),
  ]);
  const ids = [...new Set([t.owner_id, ...(t.shared_with ?? []), ...(links.data ?? []).map((l) => l.created_by), ...(events.data ?? []).map((e) => e.actor_id).filter(Boolean)])];
  const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname,photo_url").in("id", ids)).data ?? []) : [];
  const who = new Map(emps.map((e) => [e.id, { id: e.id, name: empName(e), photo: e.photo_url }]));
  const now = Date.now();
  return reply({
    mine, can_link: c.canLink && mine, name: t.name, owner: who.get(t.owner_id) ?? null, shared: t.shared,
    shared_with: (t.shared_with ?? []).map((x) => who.get(x) ?? { id: x, name: "?", photo: null }),
    links: (links.data ?? []).map((l) => ({
      ...l, token: mine ? l.token : undefined, created_by_name: who.get(l.created_by)?.name ?? "",
      status: l.disabled_at ? "disabled" : l.expires_at && +new Date(l.expires_at) < now ? "expired" : "active",
    })),
    events: (events.data ?? []).map((e) => ({ ...e, actor: e.actor_id ? who.get(e.actor_id)?.name ?? "" : "" })),
  });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if (!c) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const sb = supabaseAdmin();

  // ลิงก์ที่มีอยู่: ตรวจว่าเป็นของเจ้าของรายการ
  const ownLink = async (linkId: string) => {
    if (!UUID.test(linkId)) return null;
    const l = (await sb.from("share_links").select("id,target_kind,target_id,label,expires_at,disabled_at").eq("id", linkId).maybeSingle()).data;
    if (!l) return null;
    if (l.target_kind === "count_run" || l.target_kind === "transfer") return (await sb.from("share_links").select("created_by").eq("id", l.id).single()).data?.created_by === c.me ? l : null;
    const t = await target(l.target_kind as Kind, l.target_id);
    return t && t.owner_id === c.me ? l : null;
  };

  if (b.action === "create") {
    const kind = b.kind as Kind, id = String(b.id ?? "");
    if (!(kind in TABLE) || !UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const t = await target(kind, id);
    if (!t || t.owner_id !== c.me) return reply({ error: "สร้างลิงก์ได้เฉพาะรายการของตัวเอง" }, 403);
    if (!c.canLink) return reply({ error: "ไม่มีสิทธิ์สร้างลิงก์สาธารณะ (ต้องมีสิทธิ์แชร์รายงาน)" }, 403);
    const mode = b.mode === "snapshot" ? "snapshot" : "live";
    let snapshot: unknown = null;
    if (mode === "snapshot" && kind === "price_sheet") {
      // ตารางตั้งราคา: เซิร์ฟเวอร์สร้างภาพนิ่งเอง (ไม่รับจากเบราว์เซอร์) · ไม่มีต้นทุน · เฉพาะแบรนด์ที่ผู้แชร์เห็น
      const dr = (await sb.from("price_sheet_drafts").select("id,name,edits,product_ids,updated_at,version,owner_id").eq("id", id).maybeSingle()).data as SheetDraft | null;
      if (!dr) return reply({ error: "ไม่พบร่าง" }, 404);
      const a = aclBrands(await aclFor(c.email, c.authz, "sales.view")), s = visibleBrandIds(c.authz);
      snapshot = await buildSharedSheet(sb, dr, a === null ? s : s === null ? a : a.filter((x) => s.includes(x)), b.only_edited === true, c.authz.isSuperadmin ? [] : c.authz.field_access?.pricing ?? []);
    } else if (mode === "snapshot") {
      snapshot = b.snapshot;
      if (!snapshot || typeof snapshot !== "object") return reply({ error: "ไม่มีข้อมูลภาพนิ่ง" }, 400);
      // ภาพนิ่ง: ทุกอาร์เรย์ "orders" (ทุกระดับ) ตัดข้อมูลลูกค้า/ต้นทุนซ้ำฝั่งเซิร์ฟเวอร์
      let bills = 0;
      const strip = (v: unknown, depth = 0): void => {
        if (!v || typeof v !== "object" || depth > 4) return;
        for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
          if (k === "orders" && Array.isArray(x)) {
            bills += x.length;
            for (const o of x as Record<string, unknown>[]) { Object.assign(o, { customer_id: null, customer_name: null, customer_phone: null, cost_total: 0, gross_profit: 0, client_uuid: null }); for (const it of (o.items as Record<string, unknown>[] | undefined) ?? []) Object.assign(it, { unit_cost: 0, cost_total: 0, gross_profit: 0, serials: [] }); }
          } else if (x && typeof x === "object" && !Array.isArray(x)) strip(x, depth + 1);
        }
      };
      strip(snapshot);
      if (kind === "page_view") { const rep = (await sb.from("pos_report_views").select("report").eq("id", id).maybeSingle()).data?.report; if (rep === "customers") anonCustomers(snapshot); }
      if (bills > 60000) return reply({ error: "ภาพนิ่งใหญ่เกิน 60,000 บิล — เลือกช่วงวันที่สั้นลง" }, 400);
      if (JSON.stringify(snapshot).length > 12_000_000) return reply({ error: "ภาพนิ่งใหญ่เกินไป" }, 400);
    }
    const days = b.days == null ? null : Math.min(3650, Math.max(1, Number(b.days)));
    const row = {
      target_kind: kind, target_id: id, token: randomBytes(24).toString("base64url"), label: String(b.label ?? "").trim().slice(0, 80) || null,
      mode, snapshot, snapshot_at: mode === "snapshot" ? new Date().toISOString() : null, branches: await visibleBranchIds(c.authz),
      // สิทธิ์รายแบรนด์ของผู้แชร์ ณ ตอนสร้าง — ลิงก์สดเห็นไม่เกินนี้ (ยอดขาย/ลูกค้า/วิเคราะห์ CRM)
      access: { sales: await aclFor(c.email, c.authz, "sales.view"), customer: await aclFor(c.email, c.authz, "customer.view"), insights: aclAnd(await aclFor(c.email, c.authz, "customer.view"), await aclFor(c.email, c.authz, "customer.insights")), fields: c.authz.isSuperadmin ? {} : c.authz.field_access ?? {} },
      expires_at: days ? new Date(Date.now() + days * 86400_000).toISOString() : null, created_by: c.me,
    };
    const r = await sb.from("share_links").insert(row).select("id,token").single();
    if (r.error) return reply({ error: r.error.message }, 400);
    await log(kind, id, c.me, "link_created", { label: row.label, mode, expires_at: row.expires_at }, r.data.id);
    return reply({ ok: true, id: r.data.id, token: r.data.token });
  }

  if (b.action === "update") {
    const l = await ownLink(String(b.link_id ?? ""));
    if (!l) return reply({ error: "แก้ได้เฉพาะลิงก์ของรายการตัวเอง" }, 403);
    const patch: Record<string, unknown> = {};
    const changes: Record<string, unknown> = {};
    if (typeof b.label === "string" && b.label.trim() !== (l.label ?? "")) { patch.label = b.label.trim().slice(0, 80) || null; changes.label = patch.label; }
    if ("expires_at" in b) {
      const v = b.expires_at === null ? null : new Date(String(b.expires_at));
      if (v !== null && Number.isNaN(+v)) return reply({ error: "วันหมดอายุไม่ถูกต้อง" }, 400);
      patch.expires_at = v ? v.toISOString() : null; changes.expires_at = patch.expires_at;
    }
    if (typeof b.disabled === "boolean" && b.disabled !== !!l.disabled_at) patch.disabled_at = b.disabled ? new Date().toISOString() : null;
    if (!Object.keys(patch).length) return reply({ ok: true });
    const r = await sb.from("share_links").update(patch).eq("id", l.id);
    if (r.error) return reply({ error: r.error.message }, 500);
    const kind = l.target_kind as Kind;
    if ("disabled_at" in patch) await log(kind, l.target_id, c.me, patch.disabled_at ? "link_disabled" : "link_enabled", { label: l.label }, l.id);
    if ("expires_at" in changes) await log(kind, l.target_id, c.me, "link_expiry_changed", { label: l.label, expires_at: changes.expires_at }, l.id);
    if ("label" in changes) await log(kind, l.target_id, c.me, "link_renamed", { from: l.label, to: changes.label }, l.id);
    return reply({ ok: true });
  }

  if (b.action === "delete") {
    const l = await ownLink(String(b.link_id ?? ""));
    if (!l) return reply({ error: "ลบได้เฉพาะลิงก์ของรายการตัวเอง" }, 403);
    await sb.from("share_links").delete().eq("id", l.id);
    await log(l.target_kind as Kind, l.target_id, c.me, "link_deleted", { label: l.label }, l.id);
    return reply({ ok: true });
  }

  if (b.action === "people") {
    const kind = b.kind as Kind, id = String(b.id ?? "");
    if (!(kind in TABLE) || !UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const t = await target(kind, id);
    if (!t || t.owner_id !== c.me) return reply({ error: "แชร์ได้เฉพาะรายการของตัวเอง" }, 403);
    const next = Array.isArray(b.shared_with) ? [...new Set(b.shared_with.map(String).filter((x) => UUID.test(x) && x !== c.me))].slice(0, 200) : t.shared_with ?? [];
    const shared = typeof b.shared === "boolean" ? b.shared : t.shared;
    const r = await sb.from(TABLE[kind]).update({ shared, shared_with: next }).eq("id", id);
    if (r.error) return reply({ error: r.error.message }, 500);
    const added = next.filter((x) => !(t.shared_with ?? []).includes(x)), removed = (t.shared_with ?? []).filter((x) => !next.includes(x));
    const names = async (xs: string[]) => (xs.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", xs)).data ?? []).map(empName) : []);
    if (shared !== t.shared) await log(kind, id, c.me, shared ? "shared_team_on" : "shared_team_off");
    if (added.length) await log(kind, id, c.me, "people_added", { names: await names(added) });
    if (removed.length) await log(kind, id, c.me, "people_removed", { names: await names(removed) });
    return reply({ ok: true });
  }
  return reply({ error: "action ไม่ถูกต้อง" }, 400);
}
