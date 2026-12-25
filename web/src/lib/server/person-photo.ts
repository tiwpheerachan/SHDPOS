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

/** รูปที่พนักงานตั้งเองในแอป (เก็บใน bucket สาธารณะ ชื่อไฟล์สุ่ม) → คืนตำแหน่งไฟล์ · รูปจากระบบกลาง = null */
export const OWN_BUCKET = "display-media";
export const ownPhoto = (url: string | null | undefined): string | null => /\/display-media\/(staff-photos\/[0-9a-f-]{36}\.jpg)$/.exec(url ?? "")?.[1] ?? null;

/** ให้รูปของพนักงานอีเมลนี้ตรงกับระบบกลาง — เขียนเฉพาะเมื่อยังไม่มีรูปหรือรูปเปลี่ยน ไม่ทับรูปที่ตั้งเอง (เรียกตอนล็อกอิน) */
export async function fillPhoto(sb: SupabaseClient, email: string | null | undefined, url: string | null | undefined) {
  const k = email?.trim().toLowerCase(); if (!k || !url) return;
  try {
    const r = await sb.from("employees").select("id,photo_url").ilike("email", k.replace(/[\\%_]/g, "\\$&"));
    const ids = (r.data ?? []).filter((e) => e.photo_url !== url && !ownPhoto(e.photo_url as string | null)).map((e) => e.id as string);
    if (ids.length) await sb.from("employees").update({ photo_url: url }).in("id", ids);
  } catch { /* ไม่มีรูปก็เข้าใช้งานได้ */ }
}

/** แถว "ใครออนไลน์" → ใช้รูปจากทะเบียนพนักงานก่อน (รูปในคุกกี้ล็อกอินอาจว่างหรือเก่า) */
export async function withStaffPhotos<T extends { email: string; avatar_url: string | null }>(sb: SupabaseClient, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const mails = [...new Set(rows.flatMap((r) => [r.email, r.email.toLowerCase()]))];
  const e = await sb.from("employees").select("email,photo_url").in("email", mails).not("photo_url", "is", null);
  const by = new Map((e.data ?? []).map((x) => [String(x.email).toLowerCase(), x.photo_url as string]));
  return rows.map((r) => ({ ...r, avatar_url: by.get(r.email.toLowerCase()) ?? r.avatar_url }));
}
