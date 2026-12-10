// =====================================================================
// ที่มาของชีต — ฝั่งเซิร์ฟเวอร์ (บังคับใช้ทะเบียน lib/sheets/source-policy · ไม่ไว้ใจหน้าเว็บ)
//   bindAtOpen      : ตอนเปิดจากรายงาน (POST /api/admin/sheets create) — ถ้าเป็นยอดขายที่มีคอลัมน์เพิ่มเอง (cf:<id>)
//                     ผูก "คอลัมน์ ↔ ฟิลด์ระบบ" + "เลขบิล ↔ บิลจริง (orders)" ลง app_sheets.source_meta (0159) — หน้าเว็บแก้ค่านี้ไม่ได้
//   sourceInfo      : ป้ายที่มา + โหมด + คอลัมน์ที่แก้ได้ + เหตุผลล็อกรายบิลของ "ผู้ใช้คนนี้" (หน้าแก้คำนวณตำแหน่งคอลัมน์/แถวเองจากหัวตาราง)
//   previewFields   : เทียบค่าในชีต vs ค่าในระบบ ทีละบิล — ตรวจ: บิลต้องอยู่ในชุดตอนเปิด (แถวแทรกเพิ่ม = ผิด) · สิทธิ์รายบิล
//                     (sales.annotate = ทุกบิลที่เห็นตามสาขา/แบรนด์ · sales.annotate_own = เฉพาะบิลที่ตัวเองขาย/เป็นแคชเชียร์) · ชนิดค่า
//   applyFields     : พรีวิวสดซ้ำ (fp ต้องตรง) → ไม่มีข้อผิด → เขียน sales_field_values (ตัวเขียนเดียวกับ /api/admin/sales-fields)
//                     + app_sheet_apply_log (ค่าก่อน/หลัง) + app_sheet_events "applied" + audit_logs — ไม่แตะข้อมูลบิลจริงเลย
//   assertGenericApply / assertBind : ภาพนิ่งนำไปใช้แบบจับคู่คอลัมน์ (ราคา/ต้นทุน) หรือผูกแม่แบบไม่ได้
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppAuthz } from "@/lib/sso/types";
import type { PermissionKey } from "@/lib/permissions";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclOk } from "@/lib/sso/access";
import { PosError } from "@/lib/server/pos-context";
import { addr, type Workbook, type TableColumn } from "@/lib/sheets/model";
import { bindAllowed, billLock, genericApplyAllowed, policyOf, sourceDef, type BillFacts, type FieldAuthz, type LockCode, type SourceKind } from "@/lib/sheets/source-policy";
import { cleanFieldValue, type FieldOpt, type FieldType } from "@/lib/server/sales-field-values";

export type Who = { email: string; authz: AppAuthz };
type Lang = "th" | "en" | "zh";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CF = /^cf:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const MAX_BILLS = 20_000;

/** บิลในชุดตอนเปิด: id = orders.id (= order_key ของ sales_field_values) · b = สาขา · br = แบรนด์หลักของสาขา · p = คนในบิล (ขาย/แคชเชียร์/ขายรายบรรทัด) */
export type MetaBill = { id: string; b: string | null; br: string | null; p: string[] };
export type MetaField = { field_id: string; label: string; type: FieldType };
export type SourceMeta = { v: 1; kind: "sales_fields"; opened_at: string; sheet: string; bill: { label: string }; fields: MetaField[]; bills: Record<string, MetaBill>; n: number; truncated?: boolean };

export function parseMeta(x: unknown): SourceMeta | null {
  if (!x || typeof x !== "object") return null;
  const m = x as SourceMeta;
  return m.v === 1 && m.kind === "sales_fields" && Array.isArray(m.fields) && m.bills && typeof m.bills === "object" ? m : null;
}

// ═════════════════════ ผูกตอนเปิด ═════════════════════
/** ต้องผูกไหม (เช็กถูก ๆ ก่อนถามฐานข้อมูล) — เฉพาะที่มาแบบ editable-fields ที่มีคอลัมน์ cf:<id> + คอลัมน์เลขบิล */
export const needsBinding = (source: string | null | undefined, cols: TableColumn[]) =>
  sourceDef(source).kind === "editable-fields" && cols.some((c) => CF.test(c.key)) && cols.some((c) => c.key === "order_no");

export async function bindAtOpen(sb: SupabaseClient, sheetId: string, source: string | null, sheetName: string, tbl: { cols: TableColumn[]; rows: Record<string, unknown>[]; refs: Record<string, unknown[]> }): Promise<SourceMeta | null> {
  if (!needsBinding(source, tbl.cols)) return null;
  const cfCols = tbl.cols.filter((c) => CF.test(c.key)).map((c) => ({ c, id: CF.exec(c.key)![1].toLowerCase() }));
  const f = await sb.from("sales_fields").select("id,name,type").in("id", cfCols.map((x) => x.id));
  if (f.error) throw Error(f.error.message);
  const byId = new Map((f.data ?? []).map((x) => [String(x.id), x]));
  const fields: MetaField[] = cfCols.filter((x) => byId.has(x.id)).map((x) => ({ field_id: x.id, label: String(x.c.label || byId.get(x.id)!.name).slice(0, 200), type: byId.get(x.id)!.type as FieldType }));
  if (!fields.length) return null;
  const billCol = tbl.cols.find((c) => c.key === "order_no")!;
  const refCol = tbl.refs.order_no ?? [];
  // เลขบิล → client_uuid จาก ref ที่หน้ารายงานส่งมา (เป็นแค่คำใบ้ — ยืนยันกับ orders ทั้งเลขบิล + uuid)
  const want = new Map<string, string>();
  for (let i = 0; i < tbl.rows.length && want.size < MAX_BILLS; i++) {
    const no = String(tbl.rows[i]?.order_no ?? "").trim(), ref = refCol[i] as { s?: string; u?: string } | null | undefined;
    if (!no || ref?.s !== "pos" || !UUID.test(String(ref?.u ?? ""))) continue;
    if (!want.has(no)) want.set(no, String(ref!.u).toLowerCase());
  }
  const uuids = [...new Set(want.values())];
  const orders: { id: string; order_no: string; client_uuid: string; branch_id: string | null; salesperson_id: string | null; cashier_id: string | null }[] = [];
  for (let i = 0; i < uuids.length; i += 500) {
    const r = await sb.from("orders").select("id,order_no,client_uuid,branch_id,salesperson_id,cashier_id").in("client_uuid", uuids.slice(i, i + 500));
    if (r.error) throw Error(r.error.message);
    orders.push(...((r.data ?? []) as typeof orders));
  }
  const byUuid = new Map(orders.map((o) => [String(o.client_uuid).toLowerCase(), o]));
  const ids = orders.map((o) => o.id);
  const people = new Map<string, Set<string>>();
  for (let i = 0; i < ids.length; i += 500) {
    const r = await sb.from("order_items").select("order_id,salesperson_id").in("order_id", ids.slice(i, i + 500)).not("salesperson_id", "is", null);
    for (const x of r.data ?? []) { const s = people.get(x.order_id as string) ?? new Set<string>(); s.add(x.salesperson_id as string); people.set(x.order_id as string, s); }
  }
  const brIds = [...new Set(orders.map((o) => o.branch_id).filter(Boolean))] as string[];
  const brand = new Map<string, string | null>();
  if (brIds.length) { const r = await sb.from("branches").select("id,brand_id").in("id", brIds); for (const x of r.data ?? []) brand.set(x.id as string, (x.brand_id as string | null) ?? null); }
  const bills: Record<string, MetaBill> = {};
  for (const [no, u] of want) {
    const o = byUuid.get(u);
    if (!o || o.order_no !== no) continue; // เลขบิลกับ uuid ต้องตรงกัน (กันแอบอ้าง ref)
    const p = new Set<string>([o.salesperson_id, o.cashier_id].filter(Boolean) as string[]);
    for (const s of people.get(o.id) ?? []) p.add(s);
    bills[no] = { id: o.id, b: o.branch_id, br: o.branch_id ? brand.get(o.branch_id) ?? null : null, p: [...p] };
  }
  const meta: SourceMeta = { v: 1, kind: "sales_fields", opened_at: new Date().toISOString(), sheet: sheetName, bill: { label: billCol.label }, fields, bills, n: Object.keys(bills).length, ...(want.size >= MAX_BILLS ? { truncated: true } : {}) };
  const up = await sb.from("app_sheets").update({ source_meta: meta }).eq("id", sheetId);
  if (up.error) throw Error(up.error.message);
  return meta;
}

// ═════════════════════ สิทธิ์ของผู้ใช้ ═════════════════════
export async function fieldAuthz(w: Who): Promise<FieldAuthz> {
  const annotate = hasPerm(w.email, w.authz, "sales.annotate");
  const annotateOwn = hasPerm(w.email, w.authz, "sales.annotate_own" as PermissionKey);
  const [vb, acl] = await Promise.all([visibleBranchIds(w.authz), aclFor(w.email, w.authz, "sales.view")]);
  return {
    annotate, annotateOwn, employeeId: w.authz.employee_id ?? null,
    branchOk: (b) => vb === null || (!!b && vb.includes(b)),
    brandOk: (br, b) => aclOk(acl, br, b),
  };
}
export const factsOf = (b: MetaBill): BillFacts => ({ src: "pos", branch_id: b.b, brand_id: b.br, people: b.p });

// ═════════════════════ ข้อมูลที่มา (ป้าย + ล็อก) ═════════════════════
export type SheetSrcRow = { id: string; title: string; source: string | null; template: unknown; source_meta: unknown; created_at: string; data?: unknown };
export type SourceInfo = {
  kind: SourceKind; def: string; label: { th: string; en: string; zh: string }; why: { th: string; en: string; zh: string }; hint?: { th: string; en: string; zh: string };
  source: string | null; opened_at: string; title: string; template: string | null;
  /** โหมดนำไปใช้แบบจับคู่คอลัมน์ (ราคา/ต้นทุน) */
  generic: { price: boolean; cost: boolean };
  /** editable-fields */
  fields?: { sheet: string; bill_label: string; fields: MetaField[]; bills: Record<string, LockCode | null>; n: number; truncated?: boolean; can_any: boolean };
};
export async function sourceInfo(w: Who, row: SheetSrcRow): Promise<SourceInfo> {
  const tpl = row.template && typeof row.template === "object" ? (row.template as { id?: unknown }) : null;
  const meta = parseMeta(row.source_meta);
  const p = policyOf({ source: row.source, template: tpl, source_meta: meta });
  const out: SourceInfo = {
    kind: p.kind, def: p.def.id, label: p.def.label, why: p.def.why, ...(p.def.hint ? { hint: p.def.hint } : {}),
    source: row.source, opened_at: meta?.opened_at ?? row.created_at, title: row.title, template: p.template,
    generic: { price: genericApplyAllowed(p, "price"), cost: genericApplyAllowed(p, "cost") },
  };
  if (p.kind === "editable-fields" && meta) {
    const a = await fieldAuthz(w);
    const bills: Record<string, LockCode | null> = {};
    let any = false;
    for (const [no, b] of Object.entries(meta.bills)) { const l = billLock(a, factsOf(b)); bills[no] = l; if (!l) any = true; }
    out.fields = { sheet: meta.sheet, bill_label: meta.bill.label, fields: meta.fields, bills, n: meta.n, ...(meta.truncated ? { truncated: true } : {}), can_any: any };
  }
  return out;
}

// ═════════════════════ พรีวิว / นำไปใช้ ═════════════════════
const norm = (s: unknown) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
/** หาตำแหน่งคอลัมน์จากหัวตาราง (ผู้ใช้ย้าย/แทรกคอลัมน์ได้) — ชื่อซ้ำ = ไม่รู้ว่าคอลัมน์ไหน (null) */
export function locateCols(sheet: { cells: Record<string, { v: unknown }> }, labels: string[]): (number | null)[] {
  const head = new Map<string, number[]>();
  for (const [a, c] of Object.entries(sheet.cells)) { const m = /^([A-Z]+)1$/.exec(a); if (!m) continue; let n = 0; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64); const k = norm(c.v); if (k) head.set(k, [...(head.get(k) ?? []), n - 1]); }
  return labels.map((l) => { const x = head.get(norm(l)); return x && x.length === 1 ? x[0] : null; });
}
export type FieldChange = { r: number; bill: string; field_id: string; field: string; cur: unknown; next: unknown; status: "change" | "same" | "error" | "locked"; msg?: string; lock?: LockCode };
export type FieldsPreview = { fp: string; rows: FieldChange[]; counts: { change: number; same: number; error: number; locked: number; added_rows: number }; applyable: boolean; notes: string[]; missing_cols: string[] };

const cellText = (c: { v: unknown } | undefined) => (c == null || c.v == null ? "" : typeof c.v === "string" ? c.v.trim() : String(c.v));
/** ค่าในชีต → ค่าที่ระบบเก็บ (ตามชนิดฟิลด์) — ตัวเลือก: พิมพ์ป้ายหรือ id ได้ · ติ๊ก: ✓/true/ใช่/1 · วันที่: เลขลำดับ Excel หรือ YYYY-MM-DD / d/m/yyyy (พ.ศ. ได้) */
export function sheetValue(type: FieldType, opts: FieldOpt[], c: { v: unknown; fmt?: string } | undefined): unknown {
  if (!c || c.v == null || c.v === "") return null;
  const v = c.v;
  if (type === "checkbox") { if (typeof v === "boolean") return v || null; const s = norm(v); return ["✓", "true", "yes", "y", "1", "ใช่", "x", "☑"].includes(s) ? true : ["false", "no", "0", "ไม่", ""].includes(s) ? null : s; }
  if (type === "number") return typeof v === "number" ? v : Number(String(v).replace(/[,฿\s]/g, ""));
  if (type === "date") {
    if (typeof v === "number") { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000); return d.toISOString().slice(0, 10); }
    const s = String(v).trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (m) { let y = +m[3]; if (y > 2400) y -= 543; return `${y}-${String(+m[2]).padStart(2, "0")}-${String(+m[1]).padStart(2, "0")}`; }
    return s;
  }
  if (type === "select") { const s = String(v).trim(); const o = opts.find((x) => x.id === s) ?? opts.find((x) => norm(x.label) === norm(s)); return o ? o.id : s; }
  return String(v);
}
const show = (type: FieldType, opts: FieldOpt[], v: unknown) => (v == null ? null : type === "select" ? opts.find((o) => o.id === v)?.label ?? String(v) : type === "checkbox" ? (v ? "✓" : null) : v);
const same = (a: unknown, b: unknown) => (a == null && b == null) || (a != null && b != null && String(a) === String(b));

export async function previewFields(sb: SupabaseClient, w: Who, row: SheetSrcRow, wb: Workbook, lang: Lang): Promise<{ pv: FieldsPreview; plan: { order_key: string; field_id: string; value: unknown; before: unknown; bill: string }[] }> {
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  const meta = parseMeta(row.source_meta);
  const p = policyOf({ source: row.source, template: row.template as { id?: unknown } | null, source_meta: meta });
  if (p.kind !== "editable-fields" || !meta) throw new PosError(L("ชีตนี้ไม่มีคอลัมน์ที่นำกลับเข้าระบบได้ (ภาพนิ่ง)", "This sheet has no columns that can be applied (snapshot)", "此表无可应用的列（快照）"), 409);
  const sh = wb.sheets.find((s) => s.name === meta.sheet) ?? wb.sheets[0];
  if (!sh) throw new PosError(L("ไม่พบชีตข้อมูล", "Data sheet not found", "未找到数据表"), 409);
  const [billCol, ...fcols] = locateCols(sh, [meta.bill.label, ...meta.fields.map((f) => f.label)]);
  if (billCol == null) throw new PosError(L(`ไม่พบคอลัมน์ “${meta.bill.label}” (เลขบิล) — ห้ามลบ/เปลี่ยนชื่อหัวคอลัมน์เลขบิล`, `Bill column “${meta.bill.label}” not found — don't rename/remove it`, `未找到单号列“${meta.bill.label}”`), 409);
  const f = await sb.from("sales_fields").select("id,name,type,options").in("id", meta.fields.map((x) => x.field_id));
  if (f.error) throw Error(f.error.message);
  const live = new Map((f.data ?? []).map((x) => [String(x.id), x]));
  const a = await fieldAuthz(w);
  const cols = meta.fields.map((mf, i) => ({ mf, c: fcols[i], live: live.get(mf.field_id) })).filter((x) => x.c != null && x.live);
  const missing = meta.fields.filter((mf, i) => fcols[i] == null || !live.has(mf.field_id)).map((mf) => mf.label);
  // ค่าปัจจุบันในระบบของบิลในชุด
  const keys = [...new Set(Object.values(meta.bills).map((b) => b.id))];
  const cur = new Map<string, unknown>();
  for (let i = 0; i < keys.length; i += 500) {
    const r = await sb.from("sales_field_values").select("order_key,field_id,value").in("order_key", keys.slice(i, i + 500)).in("field_id", cols.map((x) => x.mf.field_id));
    if (r.error) throw Error(r.error.message);
    for (const v of r.data ?? []) cur.set(`${v.order_key}|${v.field_id}`, v.value);
  }
  const rows: FieldChange[] = [], plan: { order_key: string; field_id: string; value: unknown; before: unknown; bill: string }[] = [];
  const counts = { change: 0, same: 0, error: 0, locked: 0, added_rows: 0 };
  const seen = new Map<string, { r: number; v: unknown }>();
  let maxR = 0; for (const k of Object.keys(sh.cells)) { const m = /^[A-Z]+(\d+)$/.exec(k); if (m) maxR = Math.max(maxR, Number(m[1]) - 1); }
  for (let r = 1; r <= maxR; r++) {
    const no = cellText(sh.cells[addr(r, billCol)]);
    const vals = cols.map((x) => ({ x, cell: sh.cells[addr(r, x.c!)] as { v: unknown; fmt?: string; ex?: boolean } | undefined }));
    if (vals.some((v) => v.cell?.ex)) continue; // แถวตัวอย่าง
    const filled = vals.some((v) => v.cell && v.cell.v != null && v.cell.v !== "");
    if (!no) { if (filled) { counts.added_rows++; counts.error++; rows.push({ r, bill: "", field_id: "", field: "", cur: null, next: null, status: "error", lock: "not_in_snapshot", msg: L("แถวไม่มีเลขบิล แต่มีค่าในคอลัมน์ที่นำไปใช้ — ลบค่าหรือลบแถว", "Row has values but no bill number — clear it or delete the row", "行有值但无单号") }); } continue; }
    const bill = meta.bills[no];
    if (!bill) { if (filled) { counts.added_rows++; counts.error++; rows.push({ r, bill: no, field_id: "", field: "", cur: null, next: null, status: "error", lock: "not_in_snapshot", msg: L("บิลนี้ไม่ได้อยู่ในข้อมูลที่เปิด (แทรก/แก้เลขบิล) — นำไปใช้ไม่ได้", "This bill isn't in the opened data (inserted/edited) — can't apply", "此账单不在打开的数据中") }); } continue; }
    const lock = billLock(a, factsOf(bill));
    for (const { x, cell } of vals) {
      const opts = ((x.live!.options ?? []) as FieldOpt[]);
      const type = x.live!.type as FieldType;
      const before = cur.get(`${bill.id}|${x.mf.field_id}`) ?? null;
      let next: unknown;
      try { next = cleanFieldValue(type, sheetValue(type, opts, cell), opts); } catch (e) {
        counts.error++; rows.push({ r, bill: no, field_id: x.mf.field_id, field: x.mf.label, cur: show(type, opts, before), next: cell?.v ?? null, status: "error", msg: e instanceof Error ? e.message : String(e) }); continue;
      }
      const k = `${no}|${x.mf.field_id}`, dup = seen.get(k);
      if (dup && !same(dup.v, next)) { counts.error++; rows.push({ r, bill: no, field_id: x.mf.field_id, field: x.mf.label, cur: show(type, opts, before), next: show(type, opts, next), status: "error", msg: L(`ค่าไม่ตรงกับแถว ${dup.r + 1} ของบิลเดียวกัน`, `Differs from row ${dup.r + 1} of the same bill`, `与同一账单第 ${dup.r + 1} 行不一致`) }); continue; }
      if (dup) continue;
      seen.set(k, { r, v: next });
      if (same(before, next)) { counts.same++; continue; }
      if (lock) { counts.locked++; counts.error++; rows.push({ r, bill: no, field_id: x.mf.field_id, field: x.mf.label, cur: show(type, opts, before), next: show(type, opts, next), status: "locked", lock, msg: L("แก้บิลนี้ไม่ได้", "Can't edit this bill", "无法修改此账单") }); continue; }
      counts.change++;
      rows.push({ r, bill: no, field_id: x.mf.field_id, field: x.mf.label, cur: show(type, opts, before), next: show(type, opts, next), status: "change" });
      plan.push({ order_key: bill.id, field_id: x.mf.field_id, value: next, before, bill: no });
    }
  }
  const notes: string[] = [];
  if (missing.length) notes.push(L(`ไม่พบคอลัมน์ ${missing.join(", ")} (เปลี่ยนชื่อ/ลบ/ฟิลด์ถูกลบในระบบ) — ข้ามคอลัมน์นี้`, `Columns not found: ${missing.join(", ")} — skipped`, `未找到列：${missing.join(", ")}`));
  if (meta.truncated) notes.push(L("ชุดข้อมูลตอนเปิดใหญ่เกิน — ผูกได้เฉพาะ 20,000 บิลแรก", "Opened data was large — only the first 20,000 bills are bound", "仅绑定前 20,000 张账单"));
  notes.push(L("นำไปใช้ = เขียนเฉพาะคอลัมน์ที่เพิ่มเอง (sales_fields) · ข้อมูลบิลจริงไม่ถูกแตะ", "Applying writes custom columns only (sales_fields) · real bill data is never touched", "仅写入自定义列 · 不触碰真实账单"));
  const fp = fpOf(plan, counts);
  return { pv: { fp, rows: rows.slice(0, 5000), counts, applyable: counts.error === 0 && counts.change > 0, notes, missing_cols: missing }, plan };
}
function fpOf(plan: { order_key: string; field_id: string; value: unknown }[], counts: object): string {
  const s = JSON.stringify([plan.map((x) => [x.order_key, x.field_id, x.value]), counts]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return `${s.length.toString(36)}-${h.toString(36)}`;
}

export async function applyFields(sb: SupabaseClient, w: Who, actor: { key: string; name: string; employee: string | null }, row: SheetSrcRow & { version?: number }, wb: Workbook, fp: string, lang: Lang) {
  const { pv, plan } = await previewFields(sb, w, row, wb, lang);
  if (pv.fp !== fp) return { stale: true as const, pv };
  if (!pv.applyable) throw new PosError(pv.counts.error ? `ยังมี ${pv.counts.error} จุดที่ผิด/ไม่มีสิทธิ์ — แก้ก่อนนำไปใช้` : "ไม่มีอะไรเปลี่ยน", 409);
  const by = w.email, at = new Date().toISOString();
  const ups = plan.filter((x) => x.value != null).map((x) => ({ order_key: x.order_key, field_id: x.field_id, value: x.value, updated_by: by, updated_at: at }));
  const dels = plan.filter((x) => x.value == null);
  for (let i = 0; i < ups.length; i += 500) { const r = await sb.from("sales_field_values").upsert(ups.slice(i, i + 500), { onConflict: "order_key,field_id" }); if (r.error) throw Error(r.error.message); }
  for (const d of dels) { const r = await sb.from("sales_field_values").delete().eq("order_key", d.order_key).eq("field_id", d.field_id); if (r.error) throw Error(r.error.message); }
  const items = plan.map((x) => ({ sku: x.bill, field: x.field_id, old: x.before, new: x.value }));
  const detail = { template: "sales_fields", rows: plan.length, source: row.source };
  const log = await sb.from("app_sheet_apply_log").insert({ sheet_id: row.id, template: "sales_fields", sheet_version: row.version ?? null, sheet_name: parseMeta(row.source_meta)?.sheet ?? null, rows_applied: plan.length, items: items.slice(0, 5000), summary: { counts: pv.counts }, by_key: actor.key, by_name: actor.name, snapshot: { before: plan.map((x) => [x.order_key, x.field_id, x.before]) } }).select("id").single();
  await sb.from("app_sheet_events").insert({ sheet_id: row.id, kind: "applied", actor_key: actor.key, actor_name: actor.name, detail });
  await sb.from("audit_logs").insert({ action: "sheet_apply", actor_id: actor.employee, actor_name: actor.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), before_data: null, after_data: { ...detail, apply_id: log.data?.id ?? null } });
  return { ok: true as const, applied: plan.length, apply_id: log.data?.id ?? null, pv };
}

// ═════════════════════ ตัวกั้นของเส้นทางเดิม ═════════════════════
/** บันทึก "applied" ของการนำไปใช้แบบจับคู่คอลัมน์ (ราคา/ต้นทุน) — ภาพนิ่ง/แก้บางคอลัมน์ไม่อนุญาต */
export function assertGenericApply(row: { source: string | null; template?: unknown }, target: unknown) {
  const p = policyOf({ source: row.source, template: row.template as { id?: unknown } | null });
  if (p.kind === "template" && p.template) return; // แม่แบบผูกไว้แล้ว — เส้นทางของแม่แบบตรวจเอง
  const t = target === "cost" ? "cost" : "price";
  if (!genericApplyAllowed(p, t)) throw new PosError(`ชีตนี้เปิดมาจาก “${p.def.label.th}” (ภาพนิ่ง) — นำไปใช้กับระบบไม่ได้ · ${p.def.why.th}`, 403);
}
/** ผูกแม่แบบกับไฟล์ — ต้องเป็นไฟล์ของผู้ใช้/ข้อมูลหลักที่ประกาศแม่แบบนั้น · เป้าหมาย (src) ผูกได้เฉพาะตอนเซิร์ฟเวอร์สร้างเท่านั้น */
export function assertBind(row: { source: string | null; template: unknown }, bind: { id: string; src?: unknown }) {
  if (!bindAllowed(row.source, bind.id)) { const d = sourceDef(row.source); throw new PosError(`ชีตนี้เปิดมาจาก “${d.label.th}” — ผูกแม่แบบ “${bind.id}” ไม่ได้ (${d.why.th})`, 403); }
  const cur = row.template && typeof row.template === "object" ? (row.template as { id?: unknown; src?: unknown }) : null;
  if (bind.src && !(cur && cur.id === bind.id && JSON.stringify(cur.src ?? null) === JSON.stringify(bind.src))) throw new PosError("เป้าหมายของแม่แบบ (แคมเปญ/รอบนับ) ผูกได้ตอนสร้างจากระบบเท่านั้น — สร้างชีตใหม่จากแม่แบบ", 403);
}
