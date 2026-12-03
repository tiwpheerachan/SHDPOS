// แคชข้อมูลฝั่งเบราว์เซอร์ (ในหน้าเดียวกัน) — กันโหลดซ้ำตอนสลับแท็บ · รวมคำขอที่ซ้ำกันขณะกำลังโหลดให้เป็นครั้งเดียว
//   ใช้กับข้อมูลใหญ่ที่หลายแท็บใช้ร่วม (แคตตาล็อกทั้งชุด ~4MB · ภาพรวมระบบราคา) · ล้างเมื่อมีการบันทึก (invalidate)
type Entry = { at: number; p: Promise<unknown> };
const store = new Map<string, Entry>();

export function cachedJson<T>(url: string, ttlMs = 120_000): Promise<T> {
  const hit = store.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p as Promise<T>;
  const p = fetch(url, { cache: "no-store" }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { store.delete(url); throw Object.assign(Error((j as { error?: string }).error ?? `HTTP ${r.status}`), { status: r.status }); }
    return j as T;
  });
  store.set(url, { at: Date.now(), p });
  p.catch(() => store.delete(url));
  return p;
}
/** ล้างแคชที่ URL ขึ้นต้นด้วย prefix (ไม่ระบุ = ล้างทั้งหมด) */
export function invalidateCache(prefix?: string) { for (const k of [...store.keys()]) if (!prefix || k.startsWith(prefix)) store.delete(k); }

/** ราคาอ้างอิง/ขายจริงของสินค้าที่อยู่ใน POS ทั้งหมด (ดึงทั้งชุดทีละ 5,000 · แคชร่วมทุกแท็บ) → Map ตาม pos_id */
export type PosCatalogRow = { pos_id: string | null; sku_id: string | null; ref_price: number | null; avg_price_90d: number | null; units_90d: number | null; revenue_90d: number | null; image_url: string | null } & Record<string, unknown>;
export async function posCatalogStats(): Promise<Map<string, PosCatalogRow>> {
  const m = new Map<string, PosCatalogRow>();
  for (let off = 0; off < 60000; off += 5000) {
    const j = await cachedJson<{ rows: PosCatalogRow[] }>(`/api/admin/catalog?pos=in&limit=5000&offset=${off}&bulk=1`);
    for (const x of j.rows) if (x.pos_id) m.set(x.pos_id, x);
    if (j.rows.length < 5000) break;
  }
  return m;
}
