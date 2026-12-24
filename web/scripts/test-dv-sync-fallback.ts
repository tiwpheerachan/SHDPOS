// รอบดึงแคตตาล็อก Dataverse: ยังไม่ลง 0182 = ทำงานแบบเดิม · ลงแล้ว = มีโลโก้/สาขา/หมวดเมนู · มีรอบอื่นอยู่ = ไม่เขียนอะไร (ต้นทางและฐานจำลอง)
import type { SupabaseClient } from "@supabase/supabase-js";
process.env.DATAVERSE_API_KEY = "fake"; process.env.DATAVERSE_API_BASE = "http://fake.local/v1";
globalThis.fetch = (async (u: string) => {
  const p = new URL(String(u)).pathname, data = p.endsWith("/skus") ? [{ sku_id: "s1", sku_code: "A", condition: "normal", category_path_ids: ["1", "2"] }] : p.endsWith("/products") ? [{ product_id: "p1", name: "ใหม่" }] : p.endsWith("/categories") ? [{ category_id: "1", level: 1 }] : p.endsWith("/brands") ? [{ brand_id: "b", logo_url: null }] : [{ dv_place_id: "x" }];
  return new Response(JSON.stringify({ data, page: { next_cursor: null } }), { status: 200 });
}) as typeof fetch;
let n = 0; const eq = (m: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${m}: ได้ ${JSON.stringify(a)}`); n++; };
function fake(begin: { data: unknown; error: unknown }) {
  const log: string[] = [];
  const chain = (v: unknown) => new Proxy({}, { get: (_t, k) => (k === "then" ? (f: (x: unknown) => unknown) => Promise.resolve(f(v)) : () => chain(v)) });
  const sb = { rpc: (f: string) => { log.push("rpc " + f); return Promise.resolve(f === "dv_sync_begin" ? begin : { data: 1, error: null }); },
    from: (t: string) => ({ upsert: () => { log.push("upsert " + t); return Promise.resolve({ error: null }); }, insert: () => { log.push("insert " + t); return chain({ data: { id: "r" }, error: null }); }, update: (x: { status?: string }) => { log.push(`update ${t} ${x.status}`); return chain({ error: null }); }, delete: () => chain({ error: null }), select: () => chain({ data: [], error: null }) }) };
  return { sb: sb as unknown as SupabaseClient, log };
}
async function main() {
  const { syncDvCatalog, SYNC_BUSY } = await import("../src/lib/server/dv-catalog");
  const a = fake({ data: null, error: { code: "PGRST202", message: "no fn" } }); eq("แบบเดิม", (await syncDvCatalog(a.sb)).skus, 1);
  eq("แบบเดิมไม่แตะของ 0182", a.log.filter((x) => /dv_brands|dv_places|dv_menu/.test(x)), []); eq("แบบเดิมปิดรอบ", a.log.includes("update dv_catalog_runs ok"), true);
  const b = fake({ data: "r", error: null }); eq("แบบใหม่", (await syncDvCatalog(b.sb)).places, 1); eq("แบบใหม่ครบ", ["upsert dv_brands", "upsert dv_places", "rpc pos_apply_dv_menu"].every((x) => b.log.includes(x)), true);
  eq("เครื่องทดสอบไม่เขียนโลโก้", b.log.includes("rpc pos_apply_dv_logos"), false);
  const c = fake({ data: null, error: null }); let m = ""; await syncDvCatalog(c.sb).catch((e) => { m = e.message; }); eq("ชนกัน", m, SYNC_BUSY); eq("ชนกันไม่เขียนอะไร", c.log, ["rpc dv_sync_begin"]);
  console.log(`PASS ${n} ข้อ`);
}
void main().catch((e) => { console.error(e); process.exit(1); });
