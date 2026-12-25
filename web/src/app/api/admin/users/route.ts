import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PERMISSION_KEYS } from "@/lib/permissions";
import { BRAND_KEYS } from "@/lib/sso/access";
import { cleanFieldAccess } from "@/lib/field-access";
import { centralProfile, ownPhoto } from "@/lib/server/person-photo";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface UpsertBody {
  id?: string;
  email?: string;
  display_name?: string;
  nickname?: string;
  role?: string;
  data_scope?: string;
  branch_ids?: string[];
  /** แบรนด์ของขอบเขต "แบรนด์ที่ระบุ" (employee_brands) — ไม่ส่ง = คงเดิม */
  brand_ids?: string[];
  max_discount_percent?: number;
  permission_overrides?: Record<string, string>;
  brand_access?: Record<string, { visible?: boolean; branches?: string[] | null; perms?: Record<string, string> }>;
  field_access?: Record<string, string[]>;
  pin?: string;
  photo_url?: string | null;
  is_active?: boolean;
}

// รายชื่อผู้ใช้ทั้งหมด (จาก employees) + PIN + สิทธิ์ละเอียด + สาขา
async function getHandler(req: NextRequest) {
  const ctx = await requireAdmin(req);
  if (!ctx) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sb = supabaseAdmin();
  const [{ data: emps, error }, { data: ebs }, { data: ebrs }] = await Promise.all([
    sb.from("employees").select(
      "id,employee_code,email,first_name,last_name,nickname,role,data_scope,home_branch_id,status,pin_plain,permission_overrides,brand_access,field_access,photo_url,max_discount_percent,can_open_drawer"
    ),
    sb.from("employee_branches").select("employee_id,branch_id"),
    sb.from("employee_brands").select("employee_id,brand_id"),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const byEmp: Record<string, string[]> = {};
  for (const r of ebs ?? []) (byEmp[r.employee_id] ??= []).push(r.branch_id);
  const brandsOf: Record<string, string[]> = {};
  for (const r of ebrs ?? []) (brandsOf[r.employee_id] ??= []).push(r.brand_id);
  const users = (emps ?? []).map((e) => ({
    id: e.id,
    employee_code: e.employee_code,
    email: e.email,
    display_name: [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname || e.email,
    nickname: e.nickname,
    role: e.role,
    data_scope: e.data_scope,
    home_branch_id: e.home_branch_id,
    branch_ids: byEmp[e.id] ?? [],
    brand_ids: brandsOf[e.id] ?? [],
    status: e.status,
    pin: e.pin_plain ?? null,
    permission_overrides: e.permission_overrides ?? {},
    brand_access: e.brand_access ?? {},
    field_access: e.field_access ?? {},
    photo_url: e.photo_url,
    max_discount_percent: Number(e.max_discount_percent ?? 0),
    can_open_drawer: !!e.can_open_drawer,
  }));
  // สำหรับตารางสิทธิ์รายแบรนด์: แบรนด์ทั้งหมด + สาขาที่ขายแต่ละแบรนด์ (แบรนด์หลัก ∪ branch_brands)
  const [{ data: brands }, { data: brs }, { data: bb }] = await Promise.all([
    sb.from("brands").select("id,name").order("name"),
    sb.from("branches").select("id,name,name_th,brand_id,branch_type").eq("is_active", true).order("code"),
    sb.from("branch_brands").select("branch_id,brand_id"),
  ]);
  const extra: Record<string, string[]> = {};
  for (const r of bb ?? []) (extra[r.branch_id as string] ??= []).push(r.brand_id as string);
  const branchList = (brs ?? []).filter((b) => b.branch_type !== "warehouse").map((b) => ({ id: b.id, name: (b.name_th as string) || (b.name as string), brand_ids: [...new Set([b.brand_id as string, ...(extra[b.id as string] ?? [])].filter(Boolean))] }));
  return NextResponse.json({ users, brands: brands ?? [], branches: branchList });
}

// เพิ่ม/แก้ไขผู้ใช้ (employee) — ตั้ง role + สิทธิ์ + PIN + สาขา ในที่เดียว
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin(req);
  if (!ctx) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = (await req.json().catch(() => null)) as UpsertBody | null;
  if (!b) return NextResponse.json({ error: "bad body" }, { status: 400 });
  const email = b.email?.trim().toLowerCase() || null;
  if (!b.id && !email) return NextResponse.json({ error: "email required" }, { status: 400 });
  if (b.pin !== undefined && b.pin !== "" && !/^\d{4,6}$/.test(b.pin))
    return NextResponse.json({ error: "PIN ต้องเป็นตัวเลข 4-6 หลัก" }, { status: 400 });

  const sb = supabaseAdmin();

  // หา employee เดิม (ด้วย id หรือ email)
  let existing: any = null;
  if (b.id) {
    existing = (await sb.from("employees").select("*").eq("id", b.id).maybeSingle()).data;
  } else if (email) {
    existing = (await sb.from("employees").select("*").ilike("email", email).maybeSingle()).data;
  }

  const branchIds = b.branch_ids ?? [];
  // แบรนด์ที่เลือก: uuid ที่มีจริงเท่านั้น · ขอบเขตแบรนด์ต้องมีอย่างน้อย 1 แบรนด์
  let brandIds: string[] | null = null, brandsBefore: string[] = [];
  if (Array.isArray(b.brand_ids)) {
    const want = [...new Set(b.brand_ids.filter((x) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))];
    const r = want.length ? await sb.from("brands").select("id").in("id", want) : { data: [], error: null };
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    brandIds = (r.data ?? []).map((x) => x.id as string);
    if ((b.data_scope ?? existing?.data_scope) === "brand" && !brandIds.length) return NextResponse.json({ error: "ขอบเขตแบรนด์ต้องเลือกอย่างน้อย 1 แบรนด์" }, { status: 400 });
    if (existing) {
      const cur = await sb.from("employee_brands").select("brand_id").eq("employee_id", existing.id);
      if (cur.error) return NextResponse.json({ error: cur.error.message }, { status: 500 });
      brandsBefore = (cur.data ?? []).map((x) => x.brand_id as string);
    }
  }
  const row: Record<string, any> = {
    employee_code: existing?.employee_code ?? email ?? `emp-${Date.now()}`,
    first_name: b.display_name ?? existing?.first_name ?? email ?? "ผู้ใช้",
    // หน้ากำหนดสิทธิ์ไม่ได้ส่งชื่อเล่นมา → คงชื่อเล่นที่เจ้าตัวตั้งไว้
    nickname: b.nickname ?? existing?.nickname ?? b.display_name ?? null,
    email: email ?? existing?.email ?? null,
    role: b.role ?? existing?.role ?? "staff",
    data_scope: b.data_scope ?? existing?.data_scope ?? "branch",
    home_branch_id: branchIds[0] ?? existing?.home_branch_id ?? null,
    max_discount_percent: b.max_discount_percent ?? existing?.max_discount_percent ?? 0,
    permission_overrides: b.permission_overrides ? cleanOverrides(b.permission_overrides) : existing?.permission_overrides ?? {},
    brand_access: b.brand_access ? cleanBrandAccess(b.brand_access) : existing?.brand_access ?? {},
    field_access: b.field_access ? cleanFieldAccess(b.field_access) : existing?.field_access ?? {},
    // ไม่มีรูปทั้งจากหน้าจอและในระบบ → ดึงจากระบบกลางให้เลย
    photo_url: (ownPhoto(existing?.photo_url) ? existing.photo_url : b.photo_url || existing?.photo_url) || (await centralProfile(email ?? existing?.email))?.avatar_url || null,
    status: b.is_active === false ? "suspended" : "active",
    updated_at: new Date().toISOString(),
  };

  let empId: string;
  if (existing) {
    const { error } = await sb.from("employees").update(row).eq("id", existing.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    empId = existing.id;
  } else {
    const { data, error } = await sb.from("employees").insert(row).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    empId = data.id;
  }

  // แบรนด์ของขอบเขต: เพิ่มของใหม่ก่อน แล้วค่อยเอาที่เลิกเลือกออก (พลาดกลางทาง = ไม่มีช่วงที่ไม่มีแบรนด์เลย)
  if (brandIds) {
    const add = brandIds.filter((x) => !brandsBefore.includes(x)), del = brandsBefore.filter((x) => !brandIds!.includes(x));
    const r1 = add.length ? await sb.from("employee_brands").insert(add.map((x) => ({ employee_id: empId, brand_id: x }))) : null;
    const r2 = !r1?.error && del.length ? await sb.from("employee_brands").delete().eq("employee_id", empId).in("brand_id", del) : null;
    const e = r1?.error ?? r2?.error;
    if (e) return NextResponse.json({ error: e.message }, { status: 500 });
  }

  // ประวัติการแก้สิทธิ์ (ใคร แก้ของใคร ก่อน/หลัง) — ดูได้ที่ /admin/activity
  const pick = (r: Record<string, unknown> | null) => r && { role: r.role, data_scope: r.data_scope, permission_overrides: r.permission_overrides, brand_access: r.brand_access, field_access: r.field_access, max_discount_percent: r.max_discount_percent, status: r.status };
  const before = pick(existing), after = pick(row);
  if (JSON.stringify(before) !== JSON.stringify(after) || Array.isArray(b.branch_ids) || brandIds) {
    await sb.from("audit_logs").insert({ action: existing ? "permission_update" : "user_create", actor_id: ctx.authz.employee_id ?? null, actor_name: ctx.profile.email ?? null,
      ref_table: "employees", ref_id: empId, ref_no: row.email ?? null, before_data: brandIds ? { ...before, brand_ids: brandsBefore } : before, after_data: { ...after, brand_ids: brandIds ?? undefined, branch_ids: Array.isArray(b.branch_ids) ? branchIds : undefined } });
  }

  // แทนที่รายการสาขา เฉพาะเมื่อส่ง branch_ids มา (อัปเดตบางส่วน เช่น toggle สถานะ จะไม่ล้างสาขา)
  if (Array.isArray(b.branch_ids)) {
    await sb.from("employee_branches").delete().eq("employee_id", empId);
    if (branchIds.length) {
      await sb.from("employee_branches").insert(branchIds.map((bid, i) => ({ employee_id: empId, branch_id: bid, is_primary: i === 0 })));
    }
  }

  // ตั้ง PIN (ถ้าส่งมา) — set ทั้งเลขที่ดูได้ + hash
  if (b.pin) {
    const { error } = await sb.rpc("admin_set_employee_pin", { p_id: empId, p_pin: b.pin });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: empId });
}

// ปิดใช้งาน (ไม่ลบจริง เพื่อคงประวัติขาย/audit)
export async function DELETE(req: NextRequest) {
  const ctx = await requireAdmin(req);
  if (!ctx) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const { error } = await supabaseAdmin().from("employees").update({ status: "suspended" }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// สิทธิ์รายแบรนด์: รับเฉพาะ uuid แบรนด์/สาขา + คีย์ใน BRAND_KEYS + allow/deny (ตัดค่าว่างทิ้ง)
function cleanBrandAccess(input: Record<string, { visible?: boolean; branches?: string[] | null; perms?: Record<string, string> }>) {
  const U = /^[0-9a-f-]{36}$/i, keys = new Set<string>(BRAND_KEYS);
  const out: Record<string, { visible?: boolean; branches?: string[]; perms?: Record<string, "allow" | "deny"> }> = {};
  for (const [bid, v] of Object.entries(input ?? {})) {
    if (!U.test(bid) || !v || typeof v !== "object") continue;
    const e: { visible?: boolean; branches?: string[]; perms?: Record<string, "allow" | "deny"> } = {};
    if (v.visible === true || v.visible === false) e.visible = v.visible;
    const br = (Array.isArray(v.branches) ? v.branches : []).filter((x) => typeof x === "string" && U.test(x));
    if (br.length) e.branches = [...new Set(br)];
    const perms: Record<string, "allow" | "deny"> = {};
    for (const [k, x] of Object.entries(v.perms ?? {})) if (keys.has(k) && (x === "allow" || x === "deny")) perms[k] = x;
    if (Object.keys(perms).length) e.perms = perms;
    if (Object.keys(e).length) out[bid] = e;
  }
  return out;
}

// รับเฉพาะคีย์สิทธิ์ที่มีจริง + ค่าที่ถูกต้อง (กันพิมพ์ผิด/คีย์เก่าค้างใน DB)
function cleanOverrides(input: Record<string, string>): Record<string, string> {
  const valid = new Set<string>(PERMISSION_KEYS);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input ?? {})) if (valid.has(k) && (v === "allow" || v === "deny" || v === "approval")) out[k] = v;
  return out;
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
