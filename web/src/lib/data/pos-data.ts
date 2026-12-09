// เรียกข้อมูลผ่าน /api/pos/data (ตรวจล็อกอิน + สิทธิ์ + สาขา) แทนการอ่าน Supabase ตรงด้วย anon key (ปิดแล้วใน 0114)
//   คืนรูปแบบเดียวกับ supabase-js { data, error } เพื่อแก้โค้ดเดิมน้อยที่สุด
const RPC_OP: Record<string, string> = {
  pos_customer_search: "customer_search", pos_lookup_order: "lookup_order", pos_brand_wallet: "brand_wallet", pos_validate_coupon: "validate_coupon",
  pos_org_positions: "org_positions", pos_org_all: "org_all", pos_org_upsert: "org_upsert", pos_org_delete: "org_delete",
};
// op ที่เขียนข้อมูล — ไม่ตั้งเวลาหมด/ไม่รวมคำขอ (ห้ามเดาผลของการเขียน)
const WRITE_OPS = new Set(["org_upsert", "org_delete"]);
const READ_TIMEOUT_MS = 45_000;
type PosDataResult<T> = { data: T | null; error: { message: string; status: number } | null };
// คำขออ่านที่เหมือนกันและยังรอผลอยู่ = ใช้ผลเดียวกัน (เปิดหน้า/สลับสาขาพร้อมกันหลายจุดเคยยิงซ้ำ)
const inflight = new Map<string, Promise<PosDataResult<unknown>>>();

async function posDataOnce<T>(op: string, args: Record<string, unknown>): Promise<PosDataResult<T>> {
  const write = WRITE_OPS.has(op);
  // อ่าน: ตั้งเวลาหมด 45 วิ → คืน error 408 (posDataRetry ลองใหม่ได้) แทนการค้าง "กำลังโหลด" ไม่จบ
  const ctl = write || typeof AbortController === "undefined" ? null : new AbortController();
  const timer = ctl ? setTimeout(() => ctl.abort(), READ_TIMEOUT_MS) : null;
  try {
    const r = await fetch("/api/pos/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, args }), cache: "no-store", signal: ctl?.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { data: null, error: { message: j.error ?? `HTTP ${r.status}`, status: r.status } };
    return { data: (("data" in j ? j.data : j) as T) ?? null, error: null };
  } catch (e) {
    if (ctl?.signal.aborted) return { data: null, error: { message: "timeout", status: 408 } };
    return { data: null, error: { message: e instanceof Error ? e.message : "network", status: 0 } };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function posData<T = unknown>(op: string, args: Record<string, unknown> = {}): Promise<PosDataResult<T>> {
  if (WRITE_OPS.has(op)) return posDataOnce<T>(op, args);
  let key: string;
  try { key = `${op}|${JSON.stringify(args)}`; } catch { return posDataOnce<T>(op, args); }
  const hit = inflight.get(key);
  if (hit) return hit as Promise<PosDataResult<T>>;
  const p = posDataOnce<T>(op, args).finally(() => inflight.delete(key));
  inflight.set(key, p as Promise<PosDataResult<unknown>>);
  return p;
}
/** แทน sb.rpc(name, args) สำหรับ RPC ที่ย้ายมาฝั่งเซิร์ฟเวอร์ */
export const posRpc = <T = unknown>(name: keyof typeof RPC_OP | string, args: Record<string, unknown> = {}) => posData<T>(RPC_OP[name] ?? name, args);
/** posData + ลองใหม่เมื่อเน็ตหลุด/เซิร์ฟเวอร์ล่ม (status 0, 408, 429, ≥500) — ไม่ลองใหม่เมื่อ 401/403/400 */
export async function posDataRetry<T = unknown>(op: string, args: Record<string, unknown> = {}, attempts = 3): Promise<{ data: T | null; error: { message: string; status: number } | null }> {
  let last = await posData<T>(op, args);
  for (let i = 1; i < attempts && last.error && (last.error.status === 0 || last.error.status === 408 || last.error.status === 429 || last.error.status >= 500); i++) {
    await new Promise((r) => setTimeout(r, 600 * 3 ** (i - 1)));
    last = await posData<T>(op, args);
  }
  return last;
}
