// =====================================================================
// /api/admin/price-sheets — ร่างตารางตั้งราคา (มุมมอง Excel) เก็บบนเซิร์ฟเวอร์
//   GET               → ร่างที่ฉันเห็น (ของฉัน · แชร์ทีม · แชร์ให้ฉัน)
//   GET ?id=          → ร่าง 1 ชุด + เวอร์ชัน + ประวัติ (ใคร ทำอะไร เมื่อไร)
//   POST create {name, edits, filters, col_widths, product_ids}
//        save   {id, version, edits, filters?, col_widths?, product_ids?, name?}  (กันทับกัน: version ต้องตรง)
//        rename {id, name} · delete {id} · restore {id, version_no} · submitted {id, rows}
//   แก้ได้: เจ้าของ หรือคนที่ถูกแชร์ให้ (ต้องมีสิทธิ์ตั้งราคา) · ทุกการกระทำบันทึกลง price_sheet_events
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SHEET_EDIT_KEYS } from "@/lib/server/price-sheet-share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const sameOrigin = (req: NextRequest) => !req.headers.get("origin") || new URL(req.headers.get("origin")!).host === req.nextUrl.host;
const empName = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ");
type Draft = { id: string; name: string; owner_id: string; edits: Record<string, Record<string, string>>; filters: unknown; col_widths: unknown; product_ids: string[]; status: string; version: number; shared: boolean; shared_with: string[]; created_at: string; updated_at: string; updated_by: string | null; submitted_at: string | null };

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) return null;
  const canPrice = hasPerm(profile.email, authz, "price.list") || hasPerm(profile.email, authz, "price.period");
  return { me: authz.employee_id, canView: hasPerm(profile.email, authz, "product.view"), canPrice };
}
/** ล้างค่าที่ส่งมา: เฉพาะ product id ที่เป็น UUID · เฉพาะช่องที่กรอกได้ · ตัดความยาว */
function cleanEdits(x: unknown): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  if (!x || typeof x !== "object") return out;
  for (const [id, row] of Object.entries(x as Record<string, unknown>).slice(0, 5000)) {
    if (!UUID.test(id) || !row || typeof row !== "object") continue;
    const r: Record<string, string> = {};
    for (const k of SHEET_EDIT_KEYS) { const v = (row as Record<string, unknown>)[k]; if (v != null && String(v).trim()) r[k] = String(v).slice(0, 300); }
    if (Object.keys(r).length) out[id] = r;
  }
  return out;
}
const small = (x: unknown) => (x && typeof x === "object" && JSON.stringify(x).length < 20_000 ? x : {});

export async function GET(req: NextRequest) {
  const c = await ctx(req); if (!c) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!c.canView) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    if (!UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const d = (await sb.from("price_sheet_drafts").select("*").eq("id", id).maybeSingle()).data as Draft | null;
    if (!d || d.status === "archived") return reply({ error: "ไม่พบร่างนี้ (อาจถูกลบแล้ว)" }, 404);
    const mine = d.owner_id === c.me, sharedToMe = d.shared || d.shared_with.includes(c.me);
    if (!mine && !sharedToMe) return reply({ error: "ไม่มีสิทธิ์ดูร่างนี้" }, 403);
    const [vers, evs] = await Promise.all([
      sb.from("price_sheet_versions").select("version,rows_changed,saved_by,saved_at").eq("draft_id", id).order("version", { ascending: false }).limit(50),
      sb.from("price_sheet_events").select("id,action,detail,actor_id,at").eq("draft_id", id).order("at", { ascending: false }).limit(200),
    ]);
    const ids = [...new Set([d.owner_id, d.updated_by, ...(vers.data ?? []).map((v) => v.saved_by), ...(evs.data ?? []).map((e) => e.actor_id)].filter(Boolean))] as string[];
    const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? []) : [];
    const who = Object.fromEntries(emps.map((e) => [e.id, empName(e)]));
    return reply({ draft: d, mine, can_edit: c.canPrice && (mine || sharedToMe), versions: vers.data ?? [], events: evs.data ?? [], names: who });
  }
  const { data, error } = await sb.from("price_sheet_drafts").select("id,name,owner_id,status,version,shared,shared_with,updated_at,updated_by,submitted_at,edits")
    .neq("status", "archived").or(`owner_id.eq.${c.me},shared.eq.true,shared_with.cs.{${c.me}}`).order("updated_at", { ascending: false }).limit(100);
  if (error) return reply({ error: "อ่านร่างไม่สำเร็จ — ตรวจ migration 0127" }, 500);
  const ids = [...new Set((data ?? []).flatMap((d) => [d.owner_id, d.updated_by]).filter(Boolean))] as string[];
  const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? []) : [];
  const who = Object.fromEntries(emps.map((e) => [e.id, empName(e)]));
  return reply({ drafts: (data ?? []).map(({ edits, ...d }) => ({ ...d, rows: Object.keys(edits ?? {}).length, mine: d.owner_id === c.me, owner_name: who[d.owner_id] ?? "", updated_by_name: d.updated_by ? who[d.updated_by] ?? "" : "" })) });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if (!c) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!c.canPrice) return reply({ error: "ไม่มีสิทธิ์ตั้งราคา" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const sb = supabaseAdmin();
  const log = (draft: string, action: string, detail?: unknown) => sb.from("price_sheet_events").insert({ draft_id: draft, actor_id: c.me, action, detail: detail ?? null });
  const now = new Date().toISOString();

  if (b.action === "create") {
    const name = String(b.name ?? "").trim().slice(0, 120); if (!name) return reply({ error: "ตั้งชื่อร่าง" }, 400);
    const edits = cleanEdits(b.edits);
    const pids = Array.isArray(b.product_ids) ? (b.product_ids as unknown[]).map(String).filter((x) => UUID.test(x)).slice(0, 5000) : [];
    const r = await sb.from("price_sheet_drafts").insert({ name, owner_id: c.me, edits, filters: small(b.filters), col_widths: small(b.col_widths), product_ids: pids, updated_by: c.me }).select("id,version,updated_at").single();
    if (r.error) return reply({ error: r.error.message }, 400);
    await sb.from("price_sheet_versions").insert({ draft_id: r.data.id, version: 1, edits, rows_changed: Object.keys(edits).length, saved_by: c.me });
    await log(r.data.id, "created", { name, rows: Object.keys(edits).length });
    return reply({ id: r.data.id, version: r.data.version, updated_at: r.data.updated_at });
  }

  const id = String(b.id ?? "");
  if (!UUID.test(id)) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  const d = (await sb.from("price_sheet_drafts").select("*").eq("id", id).maybeSingle()).data as Draft | null;
  if (!d || d.status === "archived") return reply({ error: "ไม่พบร่างนี้ (อาจถูกลบแล้ว)" }, 404);
  const mine = d.owner_id === c.me;
  if (!mine && !d.shared && !d.shared_with.includes(c.me)) return reply({ error: "ไม่มีสิทธิ์แก้ร่างนี้" }, 403);

  if (b.action === "save") {
    if (Number(b.version) !== d.version) return reply({ error: "มีคนบันทึกร่างนี้ไปก่อนแล้ว — โหลดล่าสุดก่อน (ค่าที่คุณกรอกยังอยู่ในเครื่อง)", conflict: true, version: d.version, updated_by: d.updated_by }, 409);
    const edits = cleanEdits(b.edits);
    const patch: Record<string, unknown> = { edits, version: d.version + 1, updated_at: now, updated_by: c.me, status: "draft" };
    if ("filters" in b) patch.filters = small(b.filters);
    if ("col_widths" in b) patch.col_widths = small(b.col_widths);
    if (Array.isArray(b.product_ids)) patch.product_ids = (b.product_ids as unknown[]).map(String).filter((x) => UUID.test(x)).slice(0, 5000);
    if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
    const r = await sb.from("price_sheet_drafts").update(patch).eq("id", id).eq("version", d.version).select("version,updated_at").maybeSingle();
    if (!r.data) return reply({ error: "มีคนบันทึกร่างนี้ไปก่อนแล้ว — โหลดล่าสุดก่อน", conflict: true }, 409);
    // บันทึกอัตโนมัติ (ระหว่างพิมพ์) ไม่สร้างเวอร์ชัน — เวอร์ชันเกิดเมื่อกด "บันทึกร่าง" เท่านั้น
    if (b.auto !== true) await sb.from("price_sheet_versions").insert({ draft_id: id, version: r.data.version, edits, rows_changed: Object.keys(edits).length, saved_by: c.me });
    // เก็บ 50 เวอร์ชันล่าสุด
    const old = (await sb.from("price_sheet_versions").select("id").eq("draft_id", id).order("version", { ascending: false }).range(50, 500)).data ?? [];
    if (old.length) await sb.from("price_sheet_versions").delete().in("id", old.map((x) => x.id));
    const before = Object.keys(d.edits ?? {}).length, after = Object.keys(edits).length;
    if (b.auto !== true) await log(id, "saved", { version: r.data.version, rows: after, delta: after - before });
    return reply({ version: r.data.version, updated_at: r.data.updated_at });
  }
  if (b.action === "rename") {
    const name = String(b.name ?? "").trim().slice(0, 120); if (!name) return reply({ error: "ตั้งชื่อร่าง" }, 400);
    await sb.from("price_sheet_drafts").update({ name, updated_at: now, updated_by: c.me }).eq("id", id);
    await log(id, "renamed", { from: d.name, to: name });
    return reply({ ok: true });
  }
  if (b.action === "delete") {
    if (!mine) return reply({ error: "ลบได้เฉพาะร่างของตัวเอง" }, 403);
    await sb.from("price_sheet_drafts").update({ status: "archived", updated_at: now, updated_by: c.me }).eq("id", id);
    await sb.from("share_links").update({ disabled_at: now }).eq("target_kind", "price_sheet").eq("target_id", id).is("disabled_at", null);
    await log(id, "deleted", { name: d.name });
    return reply({ ok: true });
  }
  if (b.action === "restore") {
    const v = (await sb.from("price_sheet_versions").select("version,edits").eq("draft_id", id).eq("version", Number(b.version_no)).maybeSingle()).data;
    if (!v) return reply({ error: "ไม่พบเวอร์ชันนี้" }, 404);
    const nv = d.version + 1;
    const r = await sb.from("price_sheet_drafts").update({ edits: v.edits, version: nv, updated_at: now, updated_by: c.me, status: "draft" }).eq("id", id).eq("version", d.version).select("version").maybeSingle();
    if (!r.data) return reply({ error: "มีคนบันทึกร่างนี้ไปก่อนแล้ว — โหลดล่าสุดก่อน", conflict: true }, 409);
    await sb.from("price_sheet_versions").insert({ draft_id: id, version: nv, edits: v.edits, rows_changed: Object.keys(v.edits ?? {}).length, saved_by: c.me });
    await log(id, "restored", { from_version: v.version, version: nv });
    return reply({ version: nv, edits: v.edits });
  }
  if (b.action === "submitted") {
    await sb.from("price_sheet_drafts").update({ status: "submitted", submitted_at: now, submitted_by: c.me, updated_at: now, updated_by: c.me }).eq("id", id);
    await log(id, "submitted", { rows: Number(b.rows) || 0 });
    return reply({ ok: true });
  }
  if (b.action === "downloaded") { await log(id, "downloaded", { rows: Number(b.rows) || 0 }); return reply({ ok: true }); }
  return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
}
