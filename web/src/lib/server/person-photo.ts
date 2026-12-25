// รูปโปรไฟล์จากระบบกลาง (Lark/SSO) — เติมให้พนักงานที่ยังไม่มีรูป และอัปเดตตามรูปล่าสุดตอนล็อกอิน · ระบบกลางช้า/ล่ม = ข้ามไป ไม่ทำให้งานหลักพัง
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDirectoryUser } from "@/lib/sso/central";
import type { CentralPerson } from "@/lib/sso/types";

const seen = new Map<string, { at: number; p: CentralPerson | null }>();
const KEEP = 10 * 60_000, WAIT = 3000;

/** โปรไฟล์จากระบบกลางด้วยอีเมล (จำไว้ 10 นาที · รอไม่เกิน 3 วินาที) */
export async function centralProfile(email: string | null | undefined): Promise<CentralPerson | null> {
  const k = email?.trim().toLowerCase(); if (!k?.includes("@")) return null;
  const hit = seen.get(k); if (hit && Date.now() - hit.at < KEEP) return hit.p;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const p = await Promise.race([getDirectoryUser({ email: k }), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })]);
    if (seen.size > 500) seen.clear();
    seen.set(k, { at: Date.now(), p });
    return p;
  } catch { return null; } finally { clearTimeout(timer); }
}

/** ให้รูปของพนักงานอีเมลนี้ตรงกับระบบกลาง — เขียนเฉพาะเมื่อยังไม่มีรูปหรือรูปเปลี่ยน (เรียกตอนล็อกอิน) */
export async function fillPhoto(sb: SupabaseClient, email: string | null | undefined, url: string | null | undefined) {
  const k = email?.trim().toLowerCase(); if (!k || !url) return;
  try {
    const r = await sb.from("employees").select("id,photo_url").ilike("email", k.replace(/[\\%_]/g, "\\$&"));
    const ids = (r.data ?? []).filter((e) => e.photo_url !== url).map((e) => e.id as string);
    if (ids.length) await sb.from("employees").update({ photo_url: url }).in("id", ids);
  } catch { /* ไม่มีรูปก็เข้าใช้งานได้ */ }
}
