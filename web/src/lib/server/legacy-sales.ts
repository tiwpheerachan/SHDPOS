// =====================================================================
// ยอดขายระบบเดิม (Lark) สำหรับหน้ายอดขาย — ฐานข้อมูลรวมบิล + บีบอัดให้ (RPC legacy_sales_compact, 0090)
//   ส่งต่อหน้าเว็บแบบบีบอัด แล้วค่อยกางเป็น Order ฝั่งเบราว์เซอร์ (lib/legacy-expand) — ช่วง 1 ปี ~6MB แทน ~50MB
//   กฎ (ทำใน SQL): อีเวนต์ระบบเดิมบันทึกติดลบ → ค่าบวก · ข้ามบรรทัดว่าง · ไม่นับตั้งแต่วันเริ่มใช้ POS ของสาขา
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LegacyCompact, LegacyDaily } from "@/lib/legacy-expand";

const bkkDate = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const NONE = ["00000000-0000-0000-0000-000000000000"];
const scope = (allowed: string[] | null) => (allowed === null ? null : allowed.length ? allowed : NONE);

// แคชสั้น ๆ ในโปรเซส (60 วิ) — ยอดระบบเดิมเปลี่ยนแค่ตอนดึงรอบใหม่ (ทุก 15 นาที) แต่หน้าแดชบอร์ด/ยอดขาย/การเงิน
//   ขอช่วงวันเดียวกันซ้ำบ่อย (หลายวิดเจ็ต/หลายคน/รีเฟรช 5 นาที) · คีย์ = อาร์กิวเมนต์ RPC ครบ (วันที่ + ขอบเขตสาขา + ACL)
//   เก็บเป็นข้อความ JSON แล้ว parse ใหม่ทุกครั้ง — ผู้เรียกแก้อ็อบเจกต์ได้ (เช่น ซ่อนชื่อลูกค้าตามสิทธิ์) โดยไม่กระทบคนอื่น
const TTL_MS = 60_000, MAX_ENTRIES = 8;
const cache = new Map<string, { at: number; text: Promise<string> }>();
/** ล้างแคช (เรียกหลังดึงยอดระบบเดิมรอบใหม่/แก้การจับคู่สาขา) */
export function clearLegacyCache() { cache.clear(); }
async function cachedRpc<T>(sb: SupabaseClient, fn: string, args: Record<string, unknown>, onError: (m: string) => string): Promise<T> {
  const key = `${fn}|${JSON.stringify(args)}`;
  const now = Date.now();
  for (const [k, v] of cache) if (now - v.at > TTL_MS) cache.delete(k);
  let hit = cache.get(key);
  if (!hit) {
    const text = Promise.resolve(sb.rpc(fn, args)).then((r) => { if (r.error) throw Error(onError(r.error.message)); return JSON.stringify(r.data ?? null); });
    hit = { at: now, text };
    cache.set(key, hit);
    text.catch(() => { if (cache.get(key) === hit) cache.delete(key); }); // ผิดพลาด = ไม่เก็บ ครั้งหน้าลองใหม่
    while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  }
  return JSON.parse(await hit.text) as T;
}

export async function legacyCompact(sb: SupabaseClient, fromIso: string, toIso: string, allowed: string[] | null, acl: unknown = null): Promise<LegacyCompact> {
  return cachedRpc<LegacyCompact>(sb, "legacy_sales_compact", { p_from: bkkDate(fromIso), p_to: bkkDate(toIso), p_branches: scope(allowed), p_acl: acl }, (m) => `อ่านยอดขายระบบเดิมไม่สำเร็จ: ${m}`);
}

export async function legacyDaily(sb: SupabaseClient, fromIso: string, toIso: string, allowed: string[] | null, acl: unknown = null): Promise<LegacyDaily> {
  return (await cachedRpc<LegacyDaily | null>(sb, "legacy_sales_daily", { p_from: bkkDate(fromIso), p_to: bkkDate(toIso), p_branches: scope(allowed), p_acl: acl }, (m) => m)) ?? ([] as unknown as LegacyDaily);
}
