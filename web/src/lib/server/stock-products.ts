// สต๊อกรายสินค้า (หน้าสต๊อก › ภาพรวม) — รวมยอดทุกสาขา + ยอดขาย + อายุ FIFO + SN + ความตรงของสมุด แล้วตัดสินสถานะด้วย lib/stock-status
//   กรองตามสิทธิ์รายแบรนด์×สาขาทุกแถว · ต้นทุนเฉพาะแบรนด์ที่เห็นต้นทุนได้
import { supabaseAdmin } from "@/lib/supabase/admin";
import { aclOk, type Acl } from "@/lib/sso/access";
import { fifoLayers, type Hist } from "@/lib/server/stock-trace";
import { evaluateProduct, RULES, type BranchIn } from "@/lib/stock-status";

type SB = ReturnType<typeof supabaseAdmin>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; ; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) return out; }
}
const BUCKETS = 10;

export async function stockProducts(sb: SB, scope: string[] | null, acl: Acl, costAcl: Acl | false, days: number) {
  type P = { sku: string; name_th: string; image_url: string | null; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; is_stocked: boolean; track_serial: boolean; unit_condition: string | null };
  type SL = { branch_id: string; product_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number; reorder_point: number | null; max_level: number | null; updated_at: string; last_counted_at: string | null; products: P | null };
  const now = Date.now(), start = Date.parse(new Date(now + 7 * 3600_000 - (days - 1) * 86400_000).toISOString().slice(0, 10) + "T00:00:00+07:00");
  const [levelsAll, hist, sers, ledger, brandsR, catsR, branchesR] = await Promise.all([
    pageAll<SL>((f, t) => { let q = sb.from("stock_levels").select("branch_id,product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held,reorder_point,max_level,updated_at,last_counted_at,products(sku,name_th,image_url,brand_id,category_id,price,cost,is_active,is_stocked,track_serial,unit_condition)").order("branch_id").order("product_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<Hist>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,product_id,type,qty_delta,ref_no,note,occurred_at").order("occurred_at").order("product_id").order("branch_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<{ branch_id: string; product_id: string }>((f, t) => { let q = sb.from("serials").select("branch_id,product_id").in("status", ["in_stock", "reserved", "defective"]).order("id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    pageAll<{ branch_id: string; product_id: string; qty_delta: number }>((f, t) => { let q = sb.from("stock_movements").select("branch_id,product_id,qty_delta").order("id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; }),
    sb.from("brands").select("id,name"), sb.from("categories").select("id,name_th"), sb.from("branches").select("id,code,name,name_th"),
  ]);
  for (const r of [brandsR, catsR, branchesR]) if (r.error) throw Error(r.error.message);
  const levels = levelsAll.filter((l) => l.products && aclOk(acl, l.products.brand_id, l.branch_id));
  const k = (b: string, p: string) => `${b}|${p}`;
  const H = new Map<string, Hist[]>(), sn = new Map<string, number>(), led = new Map<string, number>();
  for (const h of hist) { const a = H.get(k(h.branch_id, h.product_id)); if (a) a.push(h); else H.set(k(h.branch_id, h.product_id), [h]); }
  for (const s of sers) sn.set(k(s.branch_id, s.product_id), (sn.get(k(s.branch_id, s.product_id)) ?? 0) + 1);
  for (const m of ledger) led.set(k(m.branch_id, m.product_id), (led.get(k(m.branch_id, m.product_id)) ?? 0) + Number(m.qty_delta));
  const brand = new Map((brandsR.data ?? []).map((b) => [b.id as string, b.name as string])), cat = new Map((catsR.data ?? []).map((c) => [c.id as string, c.name_th as string]));
  const G = new Map<string, SL[]>(); for (const l of levels) { const a = G.get(l.product_id); if (a) a.push(l); else G.set(l.product_id, [l]); }

  const rows = [...G].map(([pid, ls]) => {
    const p = ls[0].products!, spark = Array<number>(BUCKETS).fill(0);
    let qty_in = 0, qty_out = 0, last_move: string | null = null, last_sale: string | null = null;
    const input: BranchIn[] = ls.map((l) => {
      const h = H.get(k(l.branch_id, pid)) ?? []; let sold = 0;
      for (const x of h) {
        const at = Date.parse(x.occurred_at), d = Number(x.qty_delta), sale = x.type === "sale" || x.type === "return";
        if (!last_move || x.occurred_at > last_move) last_move = x.occurred_at;
        if (x.type === "sale" && (!last_sale || x.occurred_at > last_sale)) last_sale = x.occurred_at;
        if (at < start) continue;
        if (d > 0) qty_in += d; else qty_out -= d;
        if (sale) { sold -= d; spark[Math.min(BUCKETS - 1, Math.max(0, Math.floor(((at - start) / (days * 86400_000)) * BUCKETS)))] -= d; }
      }
      const oldest = fifoLayers(h)[0]?.at ?? null;
      return { branch_id: l.branch_id, on_hand: Number(l.qty_on_hand), otwo: Number(l.qty_otwo || 0), reserved: Number(l.qty_reserved || 0), reserved_order: Number(l.qty_reserved_order || 0), quarantine: Number(l.qty_quarantine || 0), held: Number(l.qty_held || 0),
        reorder_point: Number(l.reorder_point || 0), max_level: l.max_level, sold, oldest_days: oldest ? Math.max(0, Math.floor((now - Date.parse(oldest)) / 86400_000)) : null, serials: p.track_serial ? sn.get(k(l.branch_id, pid)) ?? 0 : null, ledger: led.get(k(l.branch_id, pid)) ?? 0 };
    });
    const showCost = costAcl !== false && ls.every((l) => aclOk(costAcl, p.brand_id, l.branch_id)), cost = Number(p.cost ?? 0), e = evaluateProduct(p, input, days);
    return { product_id: pid, sku: p.sku, name: p.name_th, image_url: p.image_url, brand: p.brand_id ? brand.get(p.brand_id) ?? "" : "", category: p.category_id ? cat.get(p.category_id) ?? "" : "", price: Number(p.price || 0), is_active: p.is_active, track_serial: p.track_serial, condition: p.unit_condition,
      ...e, qty_in, qty_out, last_move, last_sale, spark: spark.map((x) => Math.max(0, x)), value: showCost && cost > 0 ? cost * e.on_hand : null, no_cost: showCost && cost <= 0 && e.on_hand > 0 };
  });
  const used = new Set(levels.map((l) => l.branch_id));
  return { days, rules: RULES, cost: costAcl !== false, rows, branches: (branchesR.data ?? []).filter((b) => used.has(b.id as string)).map((b) => ({ id: b.id as string, code: b.code as string, name: (b.name_th || b.name) as string })), at: new Date(now).toISOString() };
}
export type StockProducts = Awaited<ReturnType<typeof stockProducts>>;
