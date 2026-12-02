// =====================================================================
// รูปสินค้าต่อ SKU จาก Dataverse (POST /master/skus/images, source=best: JST → Feishu → Shopee → TikTok → Lazada)
//   ⚠ ลิงก์เป็น signed URL อายุ ~15 นาที — ห้ามเก็บถาวร (ไม่ลงฐานข้อมูล/ไม่ลงเครื่อง) · cache ในหน่วยความจำไม่เกิน 9 นาที แล้วเรียกใหม่
//   รวบคำขอที่เข้ามาใกล้กัน (30ms) เป็นครั้งเดียว สูงสุด 200 SKU ต่อครั้ง · SKU ที่ไม่มีรูปจำไว้ 10 นาที (ไม่ยิงซ้ำ)
// =====================================================================
const BASE = () => (process.env.DATAVERSE_API_BASE || "https://api.dataverse.shd-technology.co.th/v1").replace(/\/$/, "");
export type DvImage = { url: string; source: string; is_main?: boolean; position?: number; expires_at?: string | null };
type Entry = { at: number; until: number; images: DvImage[] };

const g = globalThis as unknown as { __dvImg?: Map<string, Entry>; __dvImgQ?: Map<string, ((v: DvImage[]) => void)[]>; __dvImgT?: ReturnType<typeof setTimeout> | null };
const cache = (g.__dvImg ??= new Map());
const queue = (g.__dvImgQ ??= new Map());
const MAX_MS = 9 * 60_000, MISS_MS = 10 * 60_000;
const key = (sku: string) => sku.trim().toUpperCase();

export const dvImagesReady = () => !!process.env.DATAVERSE_API_KEY;

function fresh(k: string): DvImage[] | null {
  const e = cache.get(k);
  if (!e || Date.now() > e.until) { if (e) cache.delete(k); return null; }
  return e.images;
}

async function flush() {
  g.__dvImgT = null;
  const batch = [...queue.entries()];
  queue.clear();
  for (let i = 0; i < batch.length; i += 200) {
    const part = batch.slice(i, i + 200);
    let got = new Map<string, DvImage[]>();
    try {
      const r = await fetch(`${BASE()}/master/skus/images`, {
        method: "POST", headers: { "X-API-Key": process.env.DATAVERSE_API_KEY ?? "", "content-type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ skus: part.map(([k]) => k), source: "best" }), cache: "no-store", signal: AbortSignal.timeout(20_000),
      });
      if (r.ok) {
        const j = (await r.json()) as { data?: { sku: string; images?: DvImage[] }[] };
        got = new Map((j.data ?? []).map((d) => [key(d.sku), (d.images ?? []).filter((x) => x.url)]));
      } else console.error("[dv-images]", r.status, r.headers.get("x-request-id"));
    } catch (e) { console.error("[dv-images]", e instanceof Error ? e.message : e); }
    const now = Date.now();
    for (const [k, waiters] of part) {
      const imgs = got.get(k) ?? [];
      // อายุ cache = น้อยกว่า 9 นาที หรือ 1 นาทีก่อนลิงก์แรกหมดอายุ
      const exp = imgs.map((x) => (x.expires_at ? +new Date(x.expires_at) - 60_000 : Infinity)).reduce((a, b) => Math.min(a, b), Infinity);
      cache.set(k, { at: now, until: imgs.length ? Math.min(now + MAX_MS, exp) : now + MISS_MS, images: imgs });
      for (const w of waiters) w(imgs);
    }
  }
  if (cache.size > 20_000) for (const [k, e] of cache) if (Date.now() > e.until) cache.delete(k);
}

/** รูปของ SKU เดียว (ใช้คิวรวม) */
export function imagesOf(sku: string): Promise<DvImage[]> {
  const k = key(sku);
  if (!k || !dvImagesReady()) return Promise.resolve([]);
  const hit = fresh(k);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const list = queue.get(k) ?? [];
    list.push(resolve); queue.set(k, list);
    if (!g.__dvImgT) g.__dvImgT = setTimeout(() => void flush(), 30);
  });
}

/** หลาย SKU พร้อมกัน */
export async function imagesOfMany(skus: string[]): Promise<Record<string, DvImage[]>> {
  const uniq = [...new Set(skus.map(key).filter(Boolean))].slice(0, 400);
  const res = await Promise.all(uniq.map(async (k) => [k, await imagesOf(k)] as const));
  return Object.fromEntries(res);
}

/** รูปหลัก: is_main ก่อน แล้วตามลำดับ position */
export const mainImage = (imgs: DvImage[]) => [...imgs].sort((a, b) => Number(!!b.is_main) - Number(!!a.is_main) || (a.position ?? 99) - (b.position ?? 99))[0] ?? null;
