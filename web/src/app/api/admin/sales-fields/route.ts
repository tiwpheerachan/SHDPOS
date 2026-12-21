// =====================================================================
// /api/admin/sales-fields — ฟิลด์เพิ่มเองในตารางยอดขาย (แบบ Lark Base)
//   GET                                         → { fields, values: { [order_key]: { [field_id]: value } }, can_edit }  (sales.view)
//   POST { action: "field_create", name, type, options }                                                          (sales.annotate)
//        { action: "field_update", id, name?, options?, position? } · { action: "field_delete", id }
//        { action: "set", order_key, field_id, value }   ค่า null/"" = ลบ
//   ไม่แตะข้อมูลบิลจริง (ยอด/สินค้า/สาขา) — เก็บแยกตาราง sales_fields / sales_field_values
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cleanFieldValue as cleanValue, orderKeyLock, visibleOrderKeys, signFileValues, type FileItem } from "@/lib/server/sales-field-values";
import { visibleBranchIds } from "@/lib/sso/scope";
import { fieldAuthz } from "@/lib/server/sheet-source-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const TYPES = ["text", "number", "select", "checkbox", "date", "file"] as const;
type FieldType = (typeof TYPES)[number];
type Opt = { id: string; label: string; color: number };

async function who(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return null;
  const edit = hasPerm(profile.email, authz, "sales.annotate");
  // sales.annotate_own = กรอกค่าได้เฉพาะบิลที่ตัวเองขาย/เป็นแคชเชียร์ (ตรวจรายบิลตอน set) · สร้าง/แก้/ลบคอลัมน์ต้องมี sales.annotate
  return { profile, authz, view: hasPerm(profile.email, authz, "sales.view"), edit, own: !edit && hasPerm(profile.email, authz, "sales.annotate_own") };
}

function cleanOptions(raw: unknown): Opt[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.slice(0, 100).flatMap((o) => {
    const label = String((o as Opt)?.label ?? "").trim().slice(0, 40);
    const id = String((o as Opt)?.id ?? "").slice(0, 40) || Math.random().toString(36).slice(2, 10);
    if (!label || seen.has(label)) return [];
    seen.add(label);
    return [{ id, label, color: Math.max(0, Math.min(8, Math.round(Number((o as Opt)?.color) || 0))) }];
  });
}

export async function GET(req: NextRequest) {
  const w = await who(req);
  if (!w?.view) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  const f = await sb.from("sales_fields").select("id,name,type,options,position").order("position").order("created_at");
  if (f.error) return reply({ error: f.error.message }, 503);
  const values: Record<string, Record<string, unknown>> = {};
  for (let i = 0; ; i += 1000) {
    const r = await sb.from("sales_field_values").select("order_key,field_id,value").range(i, i + 999);
    if (r.error) return reply({ error: r.error.message }, 503);
    for (const v of r.data ?? []) (values[v.order_key] ??= {})[v.field_id] = v.value;
    if ((r.data ?? []).length < 1000 || i > 200_000) break;
  }
  // คอลัมน์ไฟล์: เซ็นลิงก์เฉพาะบิลที่ผู้ใช้เห็นได้ตามสาขา · บิลอื่นส่งแค่จำนวน (ไม่มีลิงก์)
  const fileFields = new Set((f.data ?? []).filter((x) => x.type === "file").map((x) => x.id as string));
  if (fileFields.size) {
    const hits: { key: string; fid: string; list: FileItem[] }[] = [];
    for (const [key, row] of Object.entries(values)) for (const fid of Object.keys(row)) if (fileFields.has(fid) && Array.isArray(row[fid])) hits.push({ key, fid, list: row[fid] as FileItem[] });
    const vis = await visibleOrderKeys(sb, await visibleBranchIds(w.authz), [...new Set(hits.map((h) => h.key))]);
    const urls = await signFileValues(sb, hits.filter((h) => vis.has(h.key)));
    for (const h of hits) values[h.key][h.fid] = vis.has(h.key)
      ? h.list.map((x) => ({ ...x, url: urls.get(x.path) ?? null, thumb_url: x.thumb ? urls.get(x.thumb) ?? null : null }))
      : h.list.map((x) => ({ name: x.name, type: x.type, size: x.size, locked: true }));
  }
  return reply({ fields: f.data ?? [], values, can_edit: w.edit || w.own, own_only: w.own });
}

export async function POST(req: NextRequest) {
  const w = await who(req);
  if (!w?.edit && !w?.own) return reply({ error: "ไม่มีสิทธิ์แก้ไข (ต้องมีสิทธิ์ เพิ่มคอลัมน์/กรอกข้อมูลในตารางยอดขาย)" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  if (!w.edit && b.action !== "set") return reply({ error: "สร้าง/แก้/ลบคอลัมน์ต้องมีสิทธิ์ sales.annotate" }, 403);
  const sb = supabaseAdmin();
  const by = w.profile.email;
  try {
    if (b.action === "field_create") {
      const name = String(b.name ?? "").trim().slice(0, 60);
      const type = String(b.type) as FieldType;
      if (!name || !TYPES.includes(type)) return reply({ error: "ชื่อหรือประเภทไม่ถูกต้อง" }, 400);
      const max = await sb.from("sales_fields").select("position").order("position", { ascending: false }).limit(1);
      const r = await sb.from("sales_fields").insert({ name, type, options: type === "select" ? cleanOptions(b.options) : [], position: (max.data?.[0]?.position ?? 0) + 1, created_by: by }).select("id,name,type,options,position").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, field: r.data });
    }
    if (b.action === "field_update") {
      const patch: Record<string, unknown> = {};
      if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim().slice(0, 60);
      if (b.options !== undefined) patch.options = cleanOptions(b.options);
      if (typeof b.position === "number") patch.position = Math.round(b.position);
      const r = await sb.from("sales_fields").update(patch).eq("id", String(b.id)).select("id,name,type,options,position").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, field: r.data });
    }
    if (b.action === "field_delete") {
      const r = await sb.from("sales_fields").delete().eq("id", String(b.id));
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    if (b.action === "set") {
      const key = String(b.order_key ?? "").slice(0, 300);
      const f = await sb.from("sales_fields").select("id,type,options").eq("id", String(b.field_id)).maybeSingle();
      if (!key || !f.data) return reply({ error: "ไม่พบคอลัมน์" }, 404);
      // สิทธิ์รายบิล (สาขา/แบรนด์ที่เห็น · เฉพาะบิลของตัวเอง) — ตัวตัดสินเดียวกับชีต (lib/sheets/source-policy billLock)
      const lock = await orderKeyLock(sb, await fieldAuthz({ email: w.profile.email, authz: w.authz }), key);
      if (lock) return reply({ error: lock }, 403);
      const value = cleanValue(f.data.type as FieldType, b.value, (f.data.options ?? []) as Opt[]);
      const r = value === null
        ? await sb.from("sales_field_values").delete().eq("order_key", key).eq("field_id", f.data.id)
        : await sb.from("sales_field_values").upsert({ order_key: key, field_id: f.data.id, value, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: "order_key,field_id" });
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, value });
    }
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }, 400); }
  return reply({ error: "action ไม่ถูกต้อง" }, 400);
}
