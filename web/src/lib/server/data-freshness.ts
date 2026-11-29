// ข้อมูลอัปเดตล่าสุดเมื่อไร (POS + Lark/Dataverse) — ใช้บนแดชบอร์ดและหน้าแชร์สาธารณะ
import type { SupabaseClient } from "@supabase/supabase-js";
import { dataverseReady } from "@/lib/server/dataverse";

export async function getFreshness(sb: SupabaseClient) {
  const since = new Date(Date.now() - 45 * 86400_000).toISOString().slice(0, 10);
  const [lastSale, upstream, runs, pos] = await Promise.all([
    sb.from("legacy_sales_lines").select("sale_date").order("sale_date", { ascending: false }).limit(1).maybeSingle(),
    sb.from("legacy_sales_lines").select("dv_updated_at").gte("sale_date", since).order("dv_updated_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
    sb.from("legacy_sync_runs").select("kind,status,error,fetched,started_at,finished_at").order("id", { ascending: false }).limit(30),
    sb.from("orders").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const list = runs.data ?? [];
  const okRun = list.find((r) => r.status === "ok");
  const autoRun = list.find((r) => r.kind === "auto");
  return {
    lark: {
      last_sale_date: lastSale.data?.sale_date ?? null,
      upstream_updated_at: upstream.data?.dv_updated_at ?? null,
      pulled_at: okRun?.finished_at ?? null,
      last_auto_at: autoRun?.finished_at ?? autoRun?.started_at ?? null,
      last_error: list[0]?.status === "error" ? list[0].error : null,
      auto_ready: dataverseReady() && process.env.LEGACY_SYNC !== "0" && process.env.DAILY_JOBS !== "0",
    },
    pos: { last_order_at: pos.data?.created_at ?? null },
    now: new Date().toISOString(),
  };
}
