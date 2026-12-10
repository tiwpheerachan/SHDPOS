// =====================================================================
// "เปิดใน Excel ของแอป" — ผูกเลขบิล/คนในชีตที่สร้างจากรายงาน (เซิร์ฟเวอร์เท่านั้น · ไม่แก้ข้อมูลระบบ)
//   บิล: หาในบิล POS (orders.order_no) ก่อน แล้วระบบเดิม Lark (legacy_sales_lines) → ผูก ref เมื่อผู้สร้างมีสิทธิ์ + เห็นสาขานั้น
//        POS ต้องมี sales.trace · Lark ต้องมี sales.view · ไม่ผ่าน/ไม่พบ = เลขบิลอย่างเดียว (ไม่มีปุ่มเปิด)
//   คน:  รหัสพนักงาน → อีเมล/คีย์คน · คีย์ Lark → dv_salesperson_map (ที่จับคู่แล้ว) · ไม่มีรหัส → ชื่อตรงตัวกับรายชื่อคน (ต้องตรงคนเดียว)
//        ไม่พบ = ข้อความเดิม (หน้าชีตแสดง "ยังไม่จับคู่" ให้ผู้ใช้เลือกเองด้วย @ — เป็นแค่ค่าในช่อง ไม่แตะการจับคู่ของระบบ)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppAuthz } from "@/lib/sso/types";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { listPeople } from "@/lib/server/guide";
import { addr, type Person, type Sheet, type TableColumn } from "@/lib/sheets/model";
import { isUuid, sanitizeRef, type TableRef } from "@/lib/sheets/table-types";

type Who = { email: string; authz: AppAuthz };
const bkkDay = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const chunks = <T,>(a: T[], n: number) => { const out: T[][] = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };
const normName = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

export type RefStats = { bills: number; bills_linked: number; people: number; people_matched: number };

export async function resolveTableRefs(sb: SupabaseClient, who: Who, sheet: Sheet, columns: TableColumn[], refs: Record<string, unknown[]> | undefined): Promise<RefStats> {
  const stats: RefStats = { bills: 0, bills_linked: 0, people: 0, people_matched: 0 };
  const ct = sheet.colTypes ?? {};
  const billCols: number[] = [], personCols: number[] = [];
  for (const [k, d] of Object.entries(ct)) { const t = typeof d === "string" ? d : d.t; if (t === "bill") billCols.push(Number(k)); else if (t === "person") personCols.push(Number(k)); }
  if (!billCols.length && !personCols.length) return stats;
  const cellsOf = (ci: number) => { const out: { a: string; i: number; v: string }[] = []; for (let i = 0; ; i++) { const a = addr(i + 1, ci); const c = sheet.cells[a]; if (!c && i > (sheet.rows ?? 0)) break; if (c && typeof c.v === "string" && c.v.trim() && c.v !== "—") out.push({ a, i, v: c.v.trim() }); } return out; };

  // ── บิล ──
  if (billCols.length) {
    const all = billCols.flatMap((ci) => cellsOf(ci));
    for (const x of all) delete sheet.cells[x.a].bill; // ref จากหน้าเว็บเป็นแค่คำใบ้ — ผูกใหม่จากฐานข้อมูลเสมอ
    stats.bills = all.length;
    const canPos = hasPerm(who.email, who.authz, "sales.trace"), canLark = hasPerm(who.email, who.authz, "sales.view");
    if ((canPos || canLark) && all.length) {
      const allowed = await visibleBranchIds(who.authz);
      const okBranch = (b: string | null) => allowed === null || (!!b && allowed.includes(b));
      const nos = [...new Set(all.map((x) => x.v))].filter((n) => n.length <= 60);
      const pos = new Map<string, { u: string; d: string; b: string }>();
      if (canPos) for (const part of chunks(nos, 400)) {
        const r = await sb.from("orders").select("order_no,client_uuid,branch_id,created_at").in("order_no", part);
        if (r.error) throw Error(r.error.message);
        for (const o of r.data ?? []) pos.set(o.order_no as string, { u: String(o.client_uuid ?? ""), d: bkkDay(o.created_at as string), b: o.branch_id as string });
      }
      const lark = new Map<string, { d: string; b: string | null }>();
      const rest = nos.filter((n) => !pos.has(n) && /^\d{5,20}$/.test(n));
      if (canLark && rest.length) for (const part of chunks(rest, 400)) {
        const r = await sb.from("legacy_sales_lines").select("order_no,sale_date,branch_id").eq("source", "lark").in("order_no", part).limit(5000);
        if (r.error) throw Error(r.error.message);
        for (const l of r.data ?? []) if (!lark.has(l.order_no as string)) lark.set(l.order_no as string, { d: String(l.sale_date).slice(0, 10), b: (l.branch_id as string | null) ?? null });
      }
      for (const x of all) {
        const p = pos.get(x.v), l = lark.get(x.v);
        if (p && okBranch(p.b)) { sheet.cells[x.a].bill = { s: "pos", ...(isUuid(p.u) ? { u: p.u.toLowerCase() } : {}), d: p.d }; stats.bills_linked++; }
        else if (!p && l && okBranch(l.b)) { sheet.cells[x.a].bill = { s: "lark", d: l.d }; stats.bills_linked++; }
      }
    }
  }

  // ── คน ──
  if (personCols.length) {
    const items = personCols.flatMap((ci) => { const key = columns[ci]?.key; return cellsOf(ci).map((x) => ({ ...x, ref: key ? sanitizeRef(refs?.[key]?.[x.i]) : null })); });
    stats.people = items.length;
    if (!items.length) return stats;
    const people = await listPeople(sb);
    const byKey = new Map(people.map((p) => [p.key, p]));
    const empIds = [...new Set(items.map((x) => x.ref?.emp).filter(isUuid))];
    const larkKeys = [...new Set(items.map((x) => x.ref?.lark).filter((x): x is string => !!x))];
    const empKey = new Map<string, string>();
    const larkEmp = new Map<string, string>();
    for (const part of chunks(larkKeys, 300)) {
      const r = await sb.from("dv_salesperson_map").select("name_key,employee_id").in("name_key", part).not("employee_id", "is", null);
      if (!r.error) for (const m of r.data ?? []) { larkEmp.set(m.name_key as string, m.employee_id as string); if (!empIds.includes(m.employee_id as string)) empIds.push(m.employee_id as string); }
    }
    for (const part of chunks(empIds, 300)) {
      const r = await sb.from("employees").select("id,email").in("id", part);
      if (!r.error) for (const e of r.data ?? []) empKey.set(e.id as string, e.email ? String(e.email).toLowerCase() : `emp:${e.id}`);
    }
    // ชื่อตรงตัว: ชื่อที่แสดงทั้งหมด · ชื่อเล่น · ชื่อเต็ม (แยกจาก "เล่น · เต็ม") — ซ้ำหลายคน = ไม่จับคู่
    const byName = new Map<string, string | null>();
    const addName = (n: string, k: string) => { const t = normName(n); if (!t) return; const cur = byName.get(t); byName.set(t, cur === undefined || cur === k ? k : null); };
    for (const p of people) { if (!p.active) continue; addName(p.name, p.key); for (const part of p.name.split(" · ")) addName(part, p.key); }
    const pick = (ref: TableRef | null, text: string): string | null => {
      if (ref?.k && byKey.has(ref.k)) return ref.k;
      if (ref?.emp && empKey.has(ref.emp)) return empKey.get(ref.emp)!;
      if (ref?.lark && larkEmp.has(ref.lark)) { const k = empKey.get(larkEmp.get(ref.lark)!); if (k) return k; }
      return byName.get(normName(text)) ?? null;
    };
    for (const x of items) {
      if (/[,;]/.test(x.v)) continue; // หลายชื่อในช่อง — ปล่อยเป็นข้อความ
      const k = pick(x.ref, x.v);
      if (!k) continue;
      const p = byKey.get(k);
      const person: Person = { k, n: x.v.slice(0, 120), ...(p?.avatar && /^https?:\/\//.test(p.avatar) ? { a: p.avatar.slice(0, 500) } : {}) };
      sheet.cells[x.a] = { ...sheet.cells[x.a], v: person.n, ppl: [person] };
      stats.people_matched++;
    }
  }
  return stats;
}
