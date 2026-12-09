import { db, kvGet, kvSet } from "./db";
import { isLiveMode } from "../supabase/client";
import { useSession } from "../store/session";
import type { Product } from "../types";
import { tr } from "../i18n/tr";
import { fromColumnar, isColumnar, type Columnar } from "../catalog-wire";
let running = false;
// ส่วนต่าง (delta): ดึงเฉพาะสินค้าที่ updated_at เปลี่ยนตั้งแต่ครั้งก่อน · ดึงทั้งชุดใหม่ทุก 6 ชม./เปลี่ยนผู้ใช้/สั่ง force/สิทธิ์เปลี่ยน
const FULL_EVERY_MS = 6 * 60 * 60_000;
type DeltaCheckpoint = { actor: string; scope: string; since: string; full_at: number };
type Page = {
  actor_id: string;
  items: Product[] | Columnar;
  has_more: boolean;
  next_cursor: string | null;
  scope_key?: string;
  full?: boolean;
  max_updated_at?: string | null;
  error?: string;
};
const transient = (status: number) => status === 0 || status === 408 || status === 429 || status >= 500;
async function getPage(url: string): Promise<{ r: Response | null; data: Page | null; status: number }> {
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    try {
      const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
      status = r.status;
      const data = (await r.json()) as Page;
      if (r.ok || !transient(status) || attempt >= 2) return { r, data, status };
    } catch {
      if (attempt >= 2) return { r: null, data: null, status };
    }
    await new Promise((res) => setTimeout(res, 600 * 3 ** attempt));
  }
}
const later = (a: string | null | undefined, b: string | null | undefined) =>
  !a ? b ?? null : !b ? a : Date.parse(b) > Date.parse(a) ? b : a;
/** Stage the complete response before touching the cache. Never change inventory or delete absent products. */
export async function refreshCatalogCache(force = false) {
  const employee = useSession.getState().employee;
  if (running || !isLiveMode() || !employee || !navigator.onLine) return;
  running = true; // จองก่อน await — ตัวจับเวลา/เปลี่ยนสาขา/กลับมาที่แท็บ เรียกพร้อมกันได้ (เคยยิงซ้ำ 2 รอบ)
  try {
  const stamp = await kvGet<{ actor: string; at: number } | null>(
    "catalog_last_refresh",
    null,
  );
  if (!force && stamp?.actor === employee.id && Date.now() - stamp.at < 300_000)
    return;
    const ck = await kvGet<DeltaCheckpoint | null>("catalog_delta_ck", null);
    const useDelta =
      !force && !!ck && ck.actor === employee.id && !!ck.since && !!ck.scope && Date.now() - ck.full_at < FULL_EVERY_MS;
    const rows: Product[] = [];
    let cursor: string | null = null;
    const seen = new Set<string>();
    let full = !useDelta;
    let scope = "";
    let maxUpdated: string | null = useDelta ? ck!.since : null;
    for (;;) {
      const qs = new URLSearchParams({ fmt: "c" });
      if (useDelta) { qs.set("since", ck!.since); qs.set("scope", ck!.scope); }
      if (cursor) qs.set("cursor", cursor);
      const { r, data } = await getPage(`/api/pos/catalog?${qs}`);
      if (!r || !data) throw Error(tr("อ่านแคตตาล็อกไม่สำเร็จ", "Failed to load catalog", "读取商品目录失败"));
      if (!r.ok) throw Error(data.error || tr("อ่านแคตตาล็อกไม่สำเร็จ", "Failed to load catalog", "读取商品目录失败"));
      if (
        data.actor_id !== employee.id ||
        useSession.getState().employee?.id !== employee.id
      )
        return;
      const items = isColumnar(data.items) ? fromColumnar<Product>(data.items) : data.items;
      if (!Array.isArray(items) || typeof data.has_more !== "boolean")
        throw Error(tr("รูปแบบแคตตาล็อกไม่ถูกต้อง", "Invalid catalog format", "商品目录格式无效"));
      if (data.full !== false) full = true; // เซิร์ฟเวอร์ไม่รับส่วนต่าง (สิทธิ์/แบรนด์เปลี่ยน) → ได้ทั้งชุด
      scope = data.scope_key ?? scope;
      maxUpdated = later(maxUpdated, data.max_updated_at);
      rows.push(...items);
      if (!data.has_more) break;
      if (
        typeof data.next_cursor !== "string" ||
        !data.next_cursor ||
        seen.has(data.next_cursor)
      )
        throw Error(tr("cursor แคตตาล็อกซ้ำ", "Duplicate catalog cursor", "商品目录游标重复"));
      seen.add(data.next_cursor);
      cursor = data.next_cursor;
    }
    await db().transaction("rw", db().products, db().kv, async () => {
      if(useSession.getState().employee?.id!==employee.id)return;
      if (rows.length) await db().products.bulkPut(rows);
      await kvSet("catalog_last_refresh", {
        actor: employee.id,
        at: Date.now(),
      });
      if (scope && maxUpdated)
        await kvSet("catalog_delta_ck", {
          actor: employee.id,
          scope,
          since: maxUpdated,
          full_at: full ? Date.now() : ck!.full_at,
        } satisfies DeltaCheckpoint);
    });
    if (rows.length) window.dispatchEvent(new Event("pos-catalog-refreshed"));
  } finally {
    running = false;
  }
}
