// Webhook จาก Dataverse MDM → ดึงข้อมูลใหม่จาก API เบื้องหลัง
//   ข้อความมีแค่รหัสกับฟิลด์ที่เปลี่ยน จึงใช้เป็น "สัญญาณให้ไปอ่านใหม่" เท่านั้น · API ไม่มีการอ่านทีละ SKU → รวมหลายข้อความเป็นการดึงครั้งเดียว
//   product.updated → ดึงทั้งชุด (เว้นอย่างน้อย 5 นาที) · category/brand/place.updated → ดึงเฉพาะส่วนนั้น
import { supabaseAdmin } from "@/lib/supabase/admin";
import { dataverseReady } from "./dataverse";
import { SYNC_BUSY, syncDvCatalog, syncDvMaster, type MasterPart } from "./dv-catalog";

export type DvEvent = { id: string; type: string; payload: Record<string, unknown> };
export const DV_EVENTS = ["product.updated", "category.updated", "brand.updated", "place.updated"] as const;
const FULL_GAP_MS = 5 * 60_000;

/** รับซองที่มี type เป็นข้อความก็พอ (ข้อความทดสอบอาจไม่มี data) */
export function parseDvEvent(raw: string, id: string): DvEvent | null {
  let b: unknown;
  try { b = JSON.parse(raw); } catch { return null; }
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  const o = b as Record<string, unknown>;
  return typeof o.type === "string" && o.type ? { id, type: o.type.slice(0, 60), payload: o } : null;
}

/** ข้อความชุดนี้ต้องดึงอะไรบ้าง */
export function planDvEvents(types: string[]): { full: boolean; parts: MasterPart[] } {
  const has = (p: string) => types.some((t) => t.startsWith(p + "."));
  const full = has("product") || has("sku");
  const parts: MasterPart[] = [];
  if (has("category")) parts.push("categories");
  if (has("brand")) parts.push("brands");
  if (has("place")) parts.push("places");
  return { full, parts: full ? [] : parts };
}

/** บันทึกลงกล่อง · false = เคยได้รับแล้ว */
export async function storeDvEvent(e: DvEvent): Promise<boolean> {
  const { error } = await supabaseAdmin().from("dv_webhook_inbox").insert({ id: e.id, event_type: e.type, payload: e.payload });
  if (error?.code === "23505") return false;
  if (error) throw new Error("dv_inbox_write: " + error.message);
  return true;
}

let running = false;
export async function drainDvEvents(): Promise<number> {
  if (running || !dataverseReady()) return 0;
  running = true;
  try {
    const sb = supabaseAdmin();
    const { data, error } = await sb.rpc("dv_webhook_claim", { p_limit: 500 });
    if (error) throw new Error("dv_inbox_claim: " + error.message);
    const rows = (data ?? []) as { id: string; event_type: string; attempts: number }[];
    if (!rows.length) return 0;
    const finish = async (ids: string[], patch: Record<string, unknown>) => {
      for (let i = 0; i < ids.length; i += 100) { const r = await sb.from("dv_webhook_inbox").update(patch).in("id", ids.slice(i, i + 100)); if (r.error) throw new Error("dv_inbox_done: " + r.error.message); }
    };
    // เลื่อนรอบ = ไม่นับเป็นครั้งที่ล้ม (attempts คืนค่าเดิม) ไม่งั้นช่วงที่มีข้อความถี่ ๆ จะหมดสิทธิ์ลองก่อนได้ดึงจริง
    const postpone = async (ms: number, note: string) => {
      const at = new Date(Date.now() + ms).toISOString(), byTry = new Map<number, string[]>();
      for (const r of rows) byTry.set(r.attempts, [...(byTry.get(r.attempts) ?? []), r.id]);
      for (const [n, ids] of byTry) await finish(ids, { attempts: Math.max(0, n - 1), next_attempt_at: at, result: note });
    };
    const plan = planDvEvents(rows.map((r) => r.event_type));
    try {
      let result = "ignored: event type";
      if (plan.full) {
        const last = await sb.from("dv_catalog_runs").select("started_at").eq("status", "ok").order("started_at", { ascending: false }).limit(1);
        const wait = last.data?.[0] ? Date.parse(last.data[0].started_at as string) + FULL_GAP_MS - Date.now() : 0;
        if (wait > 0) { await postpone(wait, "รอรวมรอบ"); return 0; }
        const r = await syncDvCatalog(sb, { kind: "auto", actor: "webhook" });
        result = `synced ${r.skus} sku`;
      } else if (plan.parts.length) {
        const r = await syncDvMaster(sb, plan.parts);
        result = "synced " + Object.entries(r).map(([k, v]) => `${k} ${v}`).join(" · ");
      }
      await finish(rows.map((r) => r.id), { processed_at: new Date().toISOString(), result });
      return rows.length;
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m === SYNC_BUSY) { await postpone(60_000, "มีรอบอื่นกำลังดึง"); return 0; }
      await finish(rows.map((r) => r.id), { result: `error: ${m}`.slice(0, 500), next_attempt_at: new Date(Date.now() + 5 * 60_000).toISOString() });
      throw e;
    }
  } finally { running = false; }
}

/** รอสั้น ๆ ให้ข้อความที่มาติดกันรวมเป็นชุดเดียว แล้วค่อยทำ */
let timer: ReturnType<typeof setTimeout> | null = null;
export function scheduleDvDrain(ms = 15_000) {
  if (timer) return;
  timer = setTimeout(() => { timer = null; void drainDvEvents().catch((e) => console.error("[dv-webhook]", e instanceof Error ? e.message : e)); }, ms);
}

export async function dvWebhookStatus() {
  const sb = supabaseAdmin(), day = new Date(Date.now() - 86400_000).toISOString();
  const [last, n, todo, stuck] = await Promise.all([
    sb.from("dv_webhook_inbox").select("event_type,received_at,processed_at,result").order("received_at", { ascending: false }).limit(1),
    sb.from("dv_webhook_inbox").select("id", { count: "exact", head: true }).gt("received_at", day),
    sb.from("dv_webhook_inbox").select("id", { count: "exact", head: true }).is("processed_at", null),
    sb.from("dv_webhook_inbox").select("id", { count: "exact", head: true }).is("processed_at", null).gte("attempts", 3),
  ]);
  return { configured: !!process.env.DATAVERSE_WEBHOOK_SECRET, ready: !last.error, last: last.data?.[0] ?? null, last24h: n.count ?? 0, waiting: todo.count ?? 0, stuck: stuck.count ?? 0 };
}
