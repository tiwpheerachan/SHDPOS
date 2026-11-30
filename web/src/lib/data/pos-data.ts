// เรียกข้อมูลผ่าน /api/pos/data (ตรวจล็อกอิน + สิทธิ์ + สาขา) แทนการอ่าน Supabase ตรงด้วย anon key (ปิดแล้วใน 0114)
//   คืนรูปแบบเดียวกับ supabase-js { data, error } เพื่อแก้โค้ดเดิมน้อยที่สุด
const RPC_OP: Record<string, string> = {
  pos_customer_search: "customer_search", pos_lookup_order: "lookup_order", pos_brand_wallet: "brand_wallet", pos_validate_coupon: "validate_coupon",
  pos_org_positions: "org_positions", pos_org_all: "org_all", pos_org_upsert: "org_upsert", pos_org_delete: "org_delete",
};
export async function posData<T = unknown>(op: string, args: Record<string, unknown> = {}): Promise<{ data: T | null; error: { message: string; status: number } | null }> {
  try {
    const r = await fetch("/api/pos/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, args }), cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { data: null, error: { message: j.error ?? `HTTP ${r.status}`, status: r.status } };
    return { data: (("data" in j ? j.data : j) as T) ?? null, error: null };
  } catch (e) {
    return { data: null, error: { message: e instanceof Error ? e.message : "network", status: 0 } };
  }
}
/** แทน sb.rpc(name, args) สำหรับ RPC ที่ย้ายมาฝั่งเซิร์ฟเวอร์ */
export const posRpc = <T = unknown>(name: keyof typeof RPC_OP | string, args: Record<string, unknown> = {}) => posData<T>(RPC_OP[name] ?? name, args);
