// =====================================================================
// "แบรนด์นี้ใครตั้งค่าคอม/ราคาได้" — คำนวณจากสิทธิ์จริงชุดเดียวกับที่ API บังคับ (resolveAuthz + aclFor · 0112 brand_access)
//   ไม่มีตารางสิทธิ์แยก: ตั้งผู้ตั้งค่ารายแบรนด์ที่ ผู้ใช้ & สิทธิ์ › สิทธิ์รายแบรนด์ (commission.view/manage · price.list/period)
//   ที่มาของสิทธิ์: role = สิทธิ์ตามตำแหน่ง/สิทธิ์หลัก · brand = เปิดให้เฉพาะแบรนด์นี้ · superadmin
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { SUPERADMIN_EMAILS } from "@/lib/permissions";
import type { AppAuthz } from "@/lib/sso/types";

export const SETTER_KEYS = ["commission.manage", "commission.view", "price.list", "price.period"] as const;
export type SetterKey = (typeof SETTER_KEYS)[number];
export type Setter = { email: string; name: string; role: string; keys: Partial<Record<SetterKey, "role" | "brand" | "superadmin">> };

/** สิทธิ์ k ของแบรนด์ b สำหรับผู้ใช้คนนี้ (ตัวเดียวกับที่ API ใช้) + ได้มาจากไหน */
export async function setterVia(email: string, authz: AppAuthz, brand: string, k: SetterKey): Promise<"role" | "brand" | "superadmin" | null> {
  if (authz.isSuperadmin) return "superadmin";
  if (!authz.allowed) return null;
  const [kb, sv] = await Promise.all([aclFor(email, authz, k), aclFor(email, authz, "sales.view")]);
  const a = aclBrands(kb), s = aclBrands(sv);
  if (!((a === null || a.includes(brand)) && (s === null || s.includes(brand)))) return null;
  return authz.brand_access?.[brand]?.perms?.[k] === "allow" && !hasPerm(email, authz, k) ? "brand" : "role";
}

const cache = new Map<string, { at: number; v: Setter[] }>();
/** ทุกคนที่ตั้งค่าคอม/ราคาของแบรนด์นี้ได้ (พนักงานที่ใช้งาน + ผู้ดูแลสูงสุด) */
export async function brandSetters(sb: SupabaseClient, brand: string): Promise<Setter[]> {
  const hit = cache.get(brand); if (hit && Date.now() - hit.at < 60_000) return hit.v;
  const r = await sb.from("employees").select("email,first_name,last_name,nickname,role,status,app_access").not("email", "is", null).eq("status", "active").limit(2000);
  const rows = (r.data ?? []).filter((e) => e.app_access !== false && e.email);
  const emails = new Map<string, { name: string; role: string }>();
  for (const e of rows) emails.set(String(e.email).toLowerCase(), { name: String(e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") || e.email), role: String(e.role) });
  for (const s of SUPERADMIN_EMAILS) if (!emails.has(s)) emails.set(s, { name: s, role: "superadmin" });
  const out: Setter[] = [];
  const list = [...emails];
  for (let i = 0; i < list.length; i += 8) {
    await Promise.all(list.slice(i, i + 8).map(async ([email, info]) => {
      const authz = await resolveAuthz({ email, union_id: "", name: info.name }).catch(() => null);
      if (!authz?.allowed) return;
      const keys: Setter["keys"] = {};
      for (const k of SETTER_KEYS) { const v = await setterVia(email, authz, brand, k); if (v) keys[k] = v; }
      if (Object.keys(keys).length) out.push({ email, name: info.name, role: authz.isSuperadmin ? "superadmin" : info.role, keys });
    }));
  }
  out.sort((a, z) => Number(!!z.keys["commission.manage"] || !!z.keys["price.list"]) - Number(!!a.keys["commission.manage"] || !!a.keys["price.list"]) || a.name.localeCompare(z.name));
  cache.set(brand, { at: Date.now(), v: out });
  return out;
}
