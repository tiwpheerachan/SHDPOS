// =====================================================================
// จำผลภายในคำขอเดียว (request-scoped memo) — ผูกกับออบเจกต์ที่สร้างใหม่ทุกคำขอ (เช่น authz จาก resolveAuthz / who ของ route)
//   คำขอเดียวกันเรียกซ้ำ (ตัวตรวจชีต + พรีวิว · หลายฟีเจอร์ถาม ACL คนเดิม) = คำนวณครั้งเดียว · คำขอใหม่ = ออบเจกต์ใหม่ = คำนวณใหม่ (ไม่ค้างข้ามคำขอ)
//   WeakMap → ออบเจกต์หมดอายุแล้วผลถูกเก็บกวาดเอง · ผลที่ error ไม่ถูกจำ
// =====================================================================
const store = new WeakMap<object, Map<string, Promise<unknown>>>();

export function reqMemo<T>(owner: object | null | undefined, key: string, f: () => Promise<T>): Promise<T> {
  if (!owner) return f();
  let m = store.get(owner);
  if (!m) { m = new Map(); store.set(owner, m); }
  const hit = m.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const p = f();
  m.set(key, p);
  p.catch(() => { if (m!.get(key) === p) m!.delete(key); });
  return p;
}
