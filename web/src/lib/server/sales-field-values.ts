// =====================================================================
// ค่าในคอลัมน์ที่เพิ่มเองของตารางยอดขาย (sales_fields · 0093) — ตัวตรวจค่าเดียว ใช้ทั้ง /api/admin/sales-fields และชีต (นำไปใช้คอลัมน์)
//   + สิทธิ์รายบิล: sales.annotate = ทุกบิลในสาขา/แบรนด์ที่เห็น · sales.annotate_own = เฉพาะบิลที่ตัวเองขาย/เป็นแคชเชียร์
//     (ตัวตัดสินเดียวกับชีต: billLock ใน lib/sheets/source-policy)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { billLock, LOCK_TEXT, type FieldAuthz } from "@/lib/sheets/source-policy";

export type FieldType = "text" | "number" | "select" | "checkbox" | "date";
export type FieldOpt = { id: string; label: string; color: number };

export function cleanFieldValue(type: FieldType, v: unknown, opts: FieldOpt[]): unknown {
  if (v === null || v === undefined || v === "") return null;
  switch (type) {
    case "text": return String(v).slice(0, 2000);
    case "number": { const n = Number(v); if (!Number.isFinite(n)) throw Error("ต้องเป็นตัวเลข"); return n; }
    case "checkbox": return v === true || v === "true" ? true : null;
    case "date": { const s = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("วันที่ไม่ถูกต้อง"); return s; }
    case "select": { const s = String(v); if (!opts.some((o) => o.id === s)) throw Error("ไม่มีตัวเลือกนี้"); return s; }
  }
  return null;
}

/** ตรวจว่าผู้ใช้กรอกค่าของบิลนี้ได้ไหม (order_key = orders.id ของบิล POS · "lark:..." = บิลระบบเดิม) → null = ได้ · ข้อความ = เหตุผล */
export async function orderKeyLock(sb: SupabaseClient, a: FieldAuthz, orderKey: string): Promise<string | null> {
  if (orderKey.startsWith("lark:")) return a.annotate ? null : LOCK_TEXT.not_own.th; // บิลระบบเดิม: ไม่มีผู้บันทึกในระบบนี้ → ต้องมีสิทธิ์เต็ม
  if (!/^[0-9a-f-]{36}$/i.test(orderKey)) return "รหัสบิลไม่ถูกต้อง";
  const o = await sb.from("orders").select("id,branch_id,salesperson_id,cashier_id").eq("id", orderKey).maybeSingle();
  if (!o.data) return a.annotate ? null : "ไม่พบบิล";
  const [br, it] = await Promise.all([
    o.data.branch_id ? sb.from("branches").select("brand_id").eq("id", o.data.branch_id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from("order_items").select("salesperson_id").eq("order_id", orderKey).not("salesperson_id", "is", null),
  ]);
  const people = [o.data.salesperson_id, o.data.cashier_id, ...((it.data ?? []) as { salesperson_id: string }[]).map((x) => x.salesperson_id)].filter(Boolean) as string[];
  const code = billLock(a, { src: "pos", branch_id: o.data.branch_id ?? null, brand_id: ((br.data as { brand_id?: string | null } | null)?.brand_id) ?? null, people });
  return code ? LOCK_TEXT[code].th : null;
}
