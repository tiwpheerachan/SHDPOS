// =====================================================================
// "เปิดใน Excel ของแอป" — ผูกเลขบิล/คนในชีตที่สร้างจากรายงาน (เซิร์ฟเวอร์เท่านั้น · ไม่แก้ข้อมูลระบบ)
//   บิล: หาในบิล POS (orders.order_no) ก่อน แล้วระบบเดิม Lark (legacy_sales_lines) → ผูก ref เมื่อผู้สร้างมีสิทธิ์ + เห็นสาขานั้น
//        POS ต้องมี sales.trace · Lark ต้องมี sales.view · ไม่ผ่าน/ไม่พบ = เลขบิลอย่างเดียว (ไม่มีปุ่มเปิด)
//   คน:  รหัสพนักงาน → อีเมล/คีย์คน · คีย์ Lark → dv_salesperson_map (ที่จับคู่แล้ว) · ไม่มีรหัส → ชื่อตรงตัวกับรายชื่อคน (ต้องตรงคนเดียว)
//        ไม่พบ = ข้อความเดิม (หน้าชีตแสดง "ยังไม่จับคู่" ให้ผู้ใช้เลือกเองด้วย @ — เป็นแค่ค่าในช่อง ไม่แตะการจับคู่ของระบบ)
//   ความเร็ว (0158): ถามฐานข้อมูลครั้งเดียวต่อชนิด พร้อมกันทั้งหมด — บิล = pos_sheet_bill_lookup (POS + Lark · ดัชนี order_no)
//        คน = pos_sheet_person_lookup (รหัสพนักงาน + คีย์ Lark → อีเมล) + รายชื่อคน · ผลเป็น RefLinks → applyRefLinks (หน้าเว็บใช้ตัวเดียวกัน)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppAuthz } from "@/lib/sso/types";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { listPeople } from "@/lib/server/guide";
import { addr, type Person, type Sheet, type TableColumn } from "@/lib/sheets/model";
import { isUuid, sanitizeRef, type BillRef, type TableRef } from "@/lib/sheets/table-types";
import { applyRefLinks, type RefLinks } from "@/lib/sheets/table-payload";

type Who = { email: string; authz: AppAuthz };
const bkkDay = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const normName = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

export type RefStats = { bills: number; bills_linked: number; people: number; people_matched: number };

/** ผูกเลขบิล/คนในชีต (แก้ sheet ในที่) — คืนสถิติ + RefLinks (ส่งให้หน้าเว็บใช้ applyRefLinks ได้ผลเดียวกัน) */
export async function resolveTableRefs(sb: SupabaseClient, who: Who, sheet: Sheet, columns: TableColumn[], refs: Record<string, unknown[]> | undefined): Promise<{ stats: RefStats; links: RefLinks }> {
  const stats: RefStats = { bills: 0, bills_linked: 0, people: 0, people_matched: 0 };
  const links: RefLinks = { billCols: [], bills: [], people: [] };
  const ct = sheet.colTypes ?? {};
  const billCols: number[] = [], personCols: number[] = [];
  for (const [k, d] of Object.entries(ct)) { const t = typeof d === "string" ? d : d.t; if (t === "bill") billCols.push(Number(k)); else if (t === "person") personCols.push(Number(k)); }
  if (!billCols.length && !personCols.length) return { stats, links };
  const cellsOf = (ci: number) => { const out: { a: string; i: number; v: string }[] = []; for (let i = 0; ; i++) { const a = addr(i + 1, ci); const c = sheet.cells[a]; if (!c && i > (sheet.rows ?? 0)) break; if (c && typeof c.v === "string" && c.v.trim() && c.v !== "—") out.push({ a, i, v: c.v.trim() }); } return out; };

  // ── เตรียมคำถาม (บิล + คน) แล้วถามพร้อมกันทั้งหมด ──
  const billItems = billCols.flatMap((ci) => cellsOf(ci));
  links.billCols = billCols; // ref จากหน้าเว็บเป็นแค่คำใบ้ — ล้างทั้งคอลัมน์แล้วผูกใหม่จากฐานข้อมูลเสมอ
  stats.bills = billItems.length;
  const canPos = hasPerm(who.email, who.authz, "sales.trace"), canLark = hasPerm(who.email, who.authz, "sales.view");
  const wantBills = (canPos || canLark) && billItems.length > 0;
  const nos = wantBills ? [...new Set(billItems.map((x) => x.v))].filter((n) => n.length <= 60) : [];
  const posNos = canPos ? nos : [], larkNos = canLark ? nos.filter((n) => /^\d{5,20}$/.test(n)) : [];

  const personItems = personCols.flatMap((ci) => { const key = columns[ci]?.key; return cellsOf(ci).map((x) => ({ ...x, ref: key ? sanitizeRef(refs?.[key]?.[x.i]) : null })); });
  stats.people = personItems.length;
  const empIds = [...new Set(personItems.map((x) => x.ref?.emp).filter(isUuid))];
  const larkKeys = [...new Set(personItems.map((x) => x.ref?.lark).filter((x): x is string => !!x))];

  // ถามไม่สำเร็จ → ล้าง ref บิลจากหน้าเว็บก่อน (ไม่เก็บ ref ที่ยังไม่ตรวจ) แล้วโยนต่อ — ผู้เรียกสร้างไฟล์ต่อได้แบบไม่ผูก
  const fail = (e: unknown): never => { applyRefLinks(sheet, { billCols, bills: [], people: [] }); throw e; };
  const [allowed, billRows, people, personRows] = await Promise.all([
    wantBills ? visibleBranchIds(who.authz) : Promise.resolve(null),
    nos.length && (posNos.length || larkNos.length)
      ? sb.rpc("pos_sheet_bill_lookup", { p_pos_nos: posNos, p_lark_nos: larkNos }).then((r) => { if (r.error) throw Error(r.error.message); return (r.data ?? []) as { src: string; order_no: string; client_uuid: string | null; created_at: string | null; sale_date: string | null; branch_id: string | null }[]; })
      : Promise.resolve([]),
    personItems.length ? listPeople(sb) : Promise.resolve([]),
    personItems.length && (empIds.length || larkKeys.length)
      ? sb.rpc("pos_sheet_person_lookup", { p_emp_ids: empIds, p_lark_keys: larkKeys }).then((r) => (r.error ? [] : ((r.data ?? []) as { name_key: string | null; employee_id: string; email: string | null; found: boolean }[])))
      : Promise.resolve([]),
  ]).catch(fail);

  // ── บิล: POS ก่อน แล้ว Lark (เฉพาะเลขที่ไม่ใช่บิล POS) · ต้องเห็นสาขานั้น ──
  if (wantBills) {
    const okBranch = (b: string | null) => allowed === null || (!!b && allowed.includes(b));
    const pos = new Map<string, { u: string; d: string; b: string }>();
    const lark = new Map<string, { d: string; b: string | null }>();
    for (const o of billRows) {
      if (o.src === "pos") pos.set(o.order_no, { u: String(o.client_uuid ?? ""), d: bkkDay(o.created_at as string), b: o.branch_id as string });
      else if (!lark.has(o.order_no)) lark.set(o.order_no, { d: String(o.sale_date).slice(0, 10), b: o.branch_id ?? null });
    }
    for (const x of billItems) {
      const p = pos.get(x.v), l = lark.get(x.v);
      let ref: BillRef | null = null;
      if (p && okBranch(p.b)) ref = { s: "pos", ...(isUuid(p.u) ? { u: p.u.toLowerCase() } : {}), d: p.d };
      else if (!p && l && okBranch(l.b)) ref = { s: "lark", d: l.d };
      if (ref) { links.bills.push([x.a, ref]); stats.bills_linked++; }
    }
  }

  // ── คน ──
  if (personItems.length) {
    const byKey = new Map(people.map((p) => [p.key, p]));
    const empKey = new Map<string, string>();
    const larkEmp = new Map<string, string>();
    for (const m of personRows) {
      if (m.name_key != null) larkEmp.set(m.name_key, m.employee_id);
      if (m.found) empKey.set(m.employee_id, m.email ? String(m.email).toLowerCase() : `emp:${m.employee_id}`);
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
    for (const x of personItems) {
      if (/[,;]/.test(x.v)) continue; // หลายชื่อในช่อง — ปล่อยเป็นข้อความ
      const k = pick(x.ref, x.v);
      if (!k) continue;
      const p = byKey.get(k);
      const person: Person = { k, n: x.v.slice(0, 120), ...(p?.avatar && /^https?:\/\//.test(p.avatar) ? { a: p.avatar.slice(0, 500) } : {}) };
      links.people.push([x.a, person]);
      stats.people_matched++;
    }
  }
  applyRefLinks(sheet, links);
  return { stats, links };
}
