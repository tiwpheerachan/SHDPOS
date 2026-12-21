// =====================================================================
// ค่าในคอลัมน์ที่เพิ่มเองของตารางยอดขาย (sales_fields · 0093) — ตัวตรวจค่าเดียว ใช้ทั้ง /api/admin/sales-fields และชีต (นำไปใช้คอลัมน์)
//   + สิทธิ์รายบิล: sales.annotate = ทุกบิลในสาขา/แบรนด์ที่เห็น · sales.annotate_own = เฉพาะบิลที่ตัวเองขาย/เป็นแคชเชียร์
//     (ตัวตัดสินเดียวกับชีต: billLock ใน lib/sheets/source-policy)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { billLock, LOCK_TEXT, type FieldAuthz } from "@/lib/sheets/source-policy";

export type FieldType = "text" | "number" | "select" | "checkbox" | "date" | "file";
export type FileItem = { path: string; thumb?: string | null; name: string; type: string; size: number; w?: number | null; h?: number | null };
export const SALES_FILE_BUCKET = "sales-attachments";
const FILE_PATH = /^sales\/[0-9a-f-]{36}\/[0-9a-f-]{36}(-t)?\.(png|jpg|webp|gif|heic|pdf)$/;
export type FieldOpt = { id: string; label: string; color: number };

export function cleanFieldValue(type: FieldType, v: unknown, opts: FieldOpt[]): unknown {
  if (v === null || v === undefined || v === "") return null;
  switch (type) {
    case "text": return String(v).slice(0, 2000);
    case "number": { const n = Number(v); if (!Number.isFinite(n)) throw Error("ต้องเป็นตัวเลข"); return n; }
    case "checkbox": return v === true || v === "true" ? true : null;
    case "date": { const s = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("วันที่ไม่ถูกต้อง"); return s; }
    case "select": { const s = String(v); if (!opts.some((o) => o.id === s)) throw Error("ไม่มีตัวเลือกนี้"); return s; }
    case "file": {
      // รายการไฟล์ที่อัปโหลดผ่าน /api/admin/sales-fields/upload เท่านั้น (path รูปแบบตายตัว) · ไม่เก็บ URL
      if (!Array.isArray(v)) throw Error("รูปแบบไฟล์ไม่ถูกต้อง");
      const out: FileItem[] = v.slice(0, 30).map((x) => {
        const o = (x ?? {}) as Partial<FileItem>;
        const path = String(o.path ?? ""), thumb = o.thumb ? String(o.thumb) : null;
        if (!FILE_PATH.test(path) || (thumb && !FILE_PATH.test(thumb))) throw Error("ไฟล์ไม่ถูกต้อง");
        return { path, thumb, name: String(o.name ?? "file").slice(0, 200), type: String(o.type ?? "").slice(0, 60), size: Math.max(0, Math.round(Number(o.size) || 0)),
          w: o.w ? Math.round(Number(o.w)) : null, h: o.h ? Math.round(Number(o.h)) : null };
      });
      return out.length ? out : null;
    }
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

/** บิลไหนผู้ใช้ "เห็น" ได้ (ตามสาขาที่มีสิทธิ์) — ใช้ก่อนเซ็นลิงก์ไฟล์หลักฐาน · allowed=null = เห็นทุกสาขา */
export async function visibleOrderKeys(sb: SupabaseClient, allowed: string[] | null, keys: string[]): Promise<Set<string>> {
  if (allowed === null) return new Set(keys);
  const ok = new Set<string>(), allow = new Set(allowed);
  const pos = keys.filter((k) => /^[0-9a-f-]{36}$/i.test(k));
  for (let i = 0; i < pos.length; i += 300) {
    const r = await sb.from("orders").select("id,branch_id").in("id", pos.slice(i, i + 300));
    for (const o of r.data ?? []) if (o.branch_id && allow.has(o.branch_id as string)) ok.add(o.id as string);
  }
  const lark = keys.filter((k) => k.startsWith("lark:"));
  const places = [...new Set(lark.map((k) => k.slice(5).split("|")[0]))];
  const placeBranch = new Map<string, string | null>();
  for (const pk of places) {
    const r = await sb.from("legacy_sales_lines").select("branch_id").eq("place_key", pk).not("branch_id", "is", null).limit(1);
    placeBranch.set(pk, (r.data?.[0]?.branch_id as string | undefined) ?? null);
  }
  for (const k of lark) { const b = placeBranch.get(k.slice(5).split("|")[0]); if (b && allow.has(b)) ok.add(k); }
  return ok;
}

/** เติม signed URL ให้ไฟล์ (เฉพาะบิลที่เห็นได้) — ลิงก์อายุ 6 ชม. */
export async function signFileValues(sb: SupabaseClient, items: { key: string; list: FileItem[] }[]): Promise<Map<string, string>> {
  const paths = [...new Set(items.flatMap((x) => x.list.flatMap((f) => [f.path, f.thumb].filter(Boolean) as string[])))];
  const urls = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 500) {
    const r = await sb.storage.from(SALES_FILE_BUCKET).createSignedUrls(paths.slice(i, i + 500), 6 * 3600);
    for (const x of r.data ?? []) if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl);
  }
  return urls;
}
