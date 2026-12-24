// แบบฟอร์มที่เปิดเป็นลิงก์สาธารณะ (0185) — ใช้ร่วม /api/share/form และรูปประกอบ · ส่งออกเฉพาะสิ่งที่คนตอบต้องเห็น
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { bkkToday } from "@/lib/count-schedule";
import { cleanPublicOpts, type FormField, type PublicOpts } from "@/lib/forms";
export type PublicForm = { id: string; name: string; description: string; fields: FormField[]; pass_pct: number; version: number; cover: string | null; opts: PublicOpts };
export async function publicForm(sb: SupabaseClient, token: string): Promise<PublicForm> {
  const f = /^[A-Za-z0-9_-]{20,64}$/.test(token) ? ((await sb.from("pos_forms").select("*").eq("public_token", token).maybeSingle()).data as unknown as (PublicForm & { active: boolean; visibility: string; public_opts: unknown }) | null) : null;
  if (!f || !f.active || f.visibility !== "public") throw new PosError("ไม่พบแบบฟอร์มนี้ หรือเจ้าของปิดลิงก์แล้ว", 404);
  return { id: f.id, name: f.name, description: f.description, fields: f.fields, pass_pct: f.pass_pct, version: f.version, cover: f.cover ?? null, opts: cleanPublicOpts(f.public_opts) };
}
/** ปิดรับแล้วเพราะอะไร (null = ยังรับอยู่) */
export async function closedWhy(sb: SupabaseClient, f: PublicForm): Promise<"until" | "limit" | null> {
  if (f.opts.until && bkkToday() > f.opts.until) return "until";
  if (!f.opts.limit) return null;
  const r = await sb.from("pos_form_responses").select("id", { count: "exact", head: true }).eq("form_id", f.id).eq("source", "public").is("deleted_at", null);
  if (r.error) throw new PosError("ตรวจจำนวนคำตอบไม่สำเร็จ ลองอีกครั้ง", 503);
  return (r.count ?? 0) >= f.opts.limit ? "limit" : null;
}
// กันส่งรัว (ต่อเครื่องเซิร์ฟเวอร์): ต่อผู้ส่ง 40 ครั้ง และต่อฟอร์ม 600 ครั้ง ใน 10 นาที
const hits = new Map<string, number[]>();
export function tooFast(form: string, ip: string): boolean {
  const now = Date.now(), over = (k: string, max: number) => { const l = (hits.get(k) ?? []).filter((t) => now - t < 600_000); if (l.length >= max) { hits.set(k, l); return true; } l.push(now); hits.set(k, l); return false; };
  if (hits.size > 5000) for (const [k, l] of hits) if (now - (l[l.length - 1] ?? 0) > 600_000) hits.delete(k);
  return over(`${form}|${ip}`, 40) || over(form, 600);
}
