// =====================================================================
// ทดสอบ "ที่มาของชีต" (source policy) + นำคอลัมน์ที่แก้ได้กลับเข้าระบบ + แม่แบบขอโอนสินค้า — ข้อมูลจริงไม่เปลี่ยน
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-sheet-source-policy.ts
//   ① ทะเบียนที่มา: ทุกที่ที่เปิดชีตได้ (source ในโค้ด + ทุกหน้า /admin /pos) ประกาศชนิดไว้ · ไม่รู้จัก = ภาพนิ่ง
//   ② ภาพนิ่งอ่านอย่างเดียว: นำไปใช้แบบจับคู่คอลัมน์/ผูกแม่แบบไม่ได้ (assertGenericApply/assertBind) · ข้อมูลหลักได้
//   ③ ผูกเป้าหมายแคมเปญ: เปลี่ยน campaign_id ด้วย bind_template = ถูกปฏิเสธ (เป้าหมายผูกตอนสร้างเท่านั้น)
//   ④ สิทธิ์รายบิล (ผู้ใช้สมมติ): ทุกบิล · นอกสาขา · ACL แบรนด์ · เฉพาะบิลตัวเอง · ไม่มีสิทธิ์ · บิลระบบเดิม
//   ⑤ พรีวิว/นำไปใช้คอลัมน์ยอดขาย (ฐานข้อมูลจำลองในหน่วยความจำ — จับคำสั่งเขียน ไม่เขียนจริง): แก้/ไม่มีสิทธิ์/แถวแทรก/ค่าขัดกัน/หัวคอลัมน์ถูกเปลี่ยน · fp
//   ⑥ แม่แบบขอโอน: แนะนำสาขาใกล้สุด · ของไม่พอ · สิทธิ์ต้นทาง · ยังไม่ผูก OW · รวมบรรทัด · แผน → /api/pos/ow-transfers create (auto_approve:false · ไม่มี approve/dispatch)
//      + พรีวิวกับฐานข้อมูลจริง (อ่านอย่างเดียว) — ไม่มีใบโอนถูกสร้าง
// =====================================================================
import fs from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SOURCE_POLICIES, billLock, bindAllowed, genericApplyAllowed, policyOf, sourceDef, type FieldAuthz } from "../src/lib/sheets/source-policy";
import { assertBind, assertGenericApply, previewFields, applyFields, sourceInfo, needsBinding, type SourceMeta, type SheetSrcRow } from "../src/lib/server/sheet-source-policy";
import { previewTransferRequest, type TrDeps } from "../src/lib/server/transfer-request-sheet";
import { applyPlan } from "../src/lib/server/sheet-apply";
import { buildPreview } from "../src/lib/server/sheet-preview";
import { newBinding, templateById, templateSheetWithRows, serverApply, templateAllowed } from "../src/lib/sheets/templates";
import { addr, sheetFromTable, type Workbook } from "../src/lib/sheets/model";
import type { Caller } from "../src/lib/server/internal-route";
import type { AppAuthz } from "../src/lib/sso/types";
import type { Who } from "../src/lib/server/sheet-templates";
import { transferTables, transferWorkbook } from "../src/lib/transfer/sheet-export";
import type { Transfer } from "../src/lib/types";

let fails = 0, passes = 0;
const ok = (c: unknown, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 900) : ""); } };
const throws = (fn: () => unknown, m: string, re?: RegExp) => { try { fn(); ok(false, m, "ไม่ throw"); } catch (e) { ok(!re || re.test(e instanceof Error ? e.message : String(e)), m, e instanceof Error ? e.message : e); } };
const U = (n: number) => `cccccccc-0000-4000-8000-${String(n).padStart(12, "0")}`;
function who(name: string, allow: string[], o: { employee?: string | null; scope?: string; branches?: string[]; brand_access?: AppAuthz["brand_access"] } = {}): Who {
  const ov: Record<string, string> = {};
  for (const k of allow) ov[k] = "allow";
  return { email: `zz-src-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: o.employee === undefined ? U(900) : o.employee, role: "staff", data_scope: o.scope ?? "company", branch_ids: o.branches ?? [], brand_ids: [], max_discount_percent: 0, permission_overrides: ov, ...(o.brand_access ? { brand_access: o.brand_access } : {}) } as AppAuthz };
}

// ── ฐานข้อมูลจำลอง (chain .select/.in/.eq/.not → await {data,error}) + จับคำสั่งเขียน ──
function fakeSb(tables: Record<string, Record<string, unknown>[]>) {
  const writes: { table: string; op: string; payload: unknown }[] = [];
  const q = (table: string) => {
    let rows = [...(tables[table] ?? [])];
    const api: Record<string, unknown> = {
      select: () => api,
      in: (col: string, vals: unknown[]) => { rows = rows.filter((r) => vals.includes(r[col] as never)); return api; },
      eq: (col: string, v: unknown) => { rows = rows.filter((r) => r[col] === v); return api; },
      not: () => api, order: () => api, limit: () => api, range: () => api,
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      single: () => Promise.resolve({ data: { id: 777 }, error: null }),
      upsert: (p: unknown) => { writes.push({ table, op: "upsert", payload: p }); return Promise.resolve({ error: null }); },
      insert: (p: unknown) => { writes.push({ table, op: "insert", payload: p }); return api; },
      update: (p: unknown) => { writes.push({ table, op: "update", payload: p }); return api; },
      delete: () => { writes.push({ table, op: "delete", payload: null }); return api; },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(res, rej),
    };
    return api;
  };
  return { sb: { from: q } as unknown as SupabaseClient, writes };
}

async function main() {
  // ═════════ ① ทะเบียนที่มา ═════════
  console.log("① ทะเบียนที่มา");
  const root = path.join(__dirname, "../src");
  const files: string[] = []; const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name)) files.push(p); } }; walk(root);
  const literal = new Set<string>();
  for (const f of files) { const t = fs.readFileSync(f, "utf8"); if (!/OpenInSheetButton|openInSheet\(|openExcelInSheet|useOpenInSheet|createFromTemplate|openTemplateSheet|ExportShareBar/.test(t)) continue; for (const m of t.matchAll(/source(?:=|:\s*)\{?"((?:\/|count-)[^"]*)"/g)) literal.add(m[1]); }
  ok(literal.size >= 6, `พบ source ที่เขียนตรงในโค้ด ${literal.size} ค่า`, [...literal]);
  for (const s of literal) ok(sourceDef(s).id !== "report", `source "${s}" ประกาศในทะเบียน → ${sourceDef(s).id}/${sourceDef(s).kind}`);
  const pages: string[] = [];
  for (const area of ["admin", "pos"]) for (const d of fs.readdirSync(path.join(root, "app", area), { withFileTypes: true })) if (d.isDirectory() && fs.existsSync(path.join(root, "app", area, d.name, "page.tsx"))) pages.push(`/${area}/${d.name}`);
  const unknown = pages.filter((p) => sourceDef(p).id === "report");
  ok(sourceDef("/pos/sell").id === "pos_orders" && sourceDef("/pos/dashboard").id === "reports", "หน้าขาย/แดชบอร์ดหน้าร้าน = ภาพนิ่ง");
  ok(!unknown.length, `ทุกหน้า /admin /pos (${pages.length}) จับคู่นิยามในทะเบียนได้`, unknown);
  const expect: [string | null, string, string][] = [
    [null, "sheets", "free"], ["/admin/sheets", "sheets", "free"], ["/admin/sales", "sales", "editable-fields"], ["/admin/sales?tab=bills", "sales", "editable-fields"],
    ["/admin/finance", "finance", "snapshot"], ["/admin/payments", "finance", "snapshot"], ["/admin/returns", "returns", "snapshot"], ["/admin/coupons", "coupons", "snapshot"],
    ["/admin/movement", "stock", "snapshot"], ["count-day", "stock", "snapshot"], ["/admin/commission", "commission", "snapshot"], ["/admin/documents", "documents", "snapshot"],
    ["/admin/products", "products", "template"], ["/admin/products?tab=pricing", "products", "template"], ["/admin/products#stock", "products_stock", "snapshot"], ["/admin/products#commission", "products_commission", "snapshot"],
    ["/admin/campaigns", "campaigns", "snapshot"], ["/admin/transfers", "transfers", "snapshot"], ["/pos/transfers", "transfers", "snapshot"], ["/admin/whatever-new", "reports", "snapshot"], ["https://evil/x", "report", "snapshot"],
  ];
  for (const [s, id, kind] of expect) { const d = sourceDef(s); ok(d.id === id && d.kind === kind, `sourceDef(${s}) = ${id}/${kind}`, { got: [d.id, d.kind] }); }
  ok(SOURCE_POLICIES.every((d) => d.label.th && d.label.en && d.label.zh && d.why.th && d.why.en && d.why.zh), "ทุกนิยามมีป้าย/เหตุผล 3 ภาษา");

  // ═════════ ② ภาพนิ่งอ่านอย่างเดียว ═════════
  console.log("② ภาพนิ่ง vs ข้อมูลหลัก");
  const snapRow = { source: "/admin/finance", template: null };
  ok(!genericApplyAllowed(policyOf(snapRow), "price") && !genericApplyAllowed(policyOf(snapRow), "cost"), "การเงิน: นำไปใช้ราคา/ต้นทุนไม่ได้");
  throws(() => assertGenericApply(snapRow, "price"), "การเงิน: บันทึก applied (ราคา) ถูกปฏิเสธ", /ภาพนิ่ง/);
  throws(() => assertGenericApply({ source: "/admin/sales", template: null }, "cost"), "ยอดขาย: นำไปใช้ต้นทุนแบบจับคู่คอลัมน์ไม่ได้");
  ok((() => { try { assertGenericApply({ source: "/admin/products", template: null }, "price"); assertGenericApply({ source: "/admin/sheets", template: null }, "cost"); return true; } catch { return false; } })(), "ข้อมูลหลัก/ไฟล์ของผู้ใช้: นำไปใช้ราคา/ต้นทุนได้");
  ok((() => { try { assertGenericApply({ source: "/admin/finance", template: { id: "price" } }, "price"); return true; } catch { return false; } })(), "ไฟล์ผูกแม่แบบแล้ว (ไม่ว่าจากที่ไหน) = เส้นทางของแม่แบบตรวจเอง");
  throws(() => assertBind({ source: "/admin/finance", template: null }, { id: "price" }), "ภาพนิ่งการเงินผูกแม่แบบราคาไม่ได้", /ผูกแม่แบบ/);
  throws(() => assertBind({ source: "/admin/sales", template: null }, { id: "product_bulk" }), "ภาพนิ่งยอดขายผูกแม่แบบข้อมูลสินค้าไม่ได้");
  throws(() => assertBind({ source: "/admin/campaigns", template: null }, { id: "campaign_sku" }), "รายการแคมเปญ (ภาพนิ่ง) ผูกแม่แบบสินค้าในแคมเปญไม่ได้");
  ok(bindAllowed("/admin/products", "price") && bindAllowed("/admin/sheets", "transfer_request") && bindAllowed(null, "stock_count"), "ข้อมูลหลัก/ไฟล์ของผู้ใช้ผูกแม่แบบได้");
  ok(!bindAllowed("/admin/products", "stock_count"), "หน้าสินค้าผูกแม่แบบผลนับไม่ได้ (ไม่ได้ประกาศ)");

  // ═════════ ③ ผูกเป้าหมายแคมเปญ ═════════
  console.log("③ เป้าหมายแคมเปญผูกตอนสร้าง");
  const CX = U(11), CY = U(12);
  const bound = { source: "/admin/sheets", template: { id: "campaign_sku", sheet: "S", v: 2, src: { campaign_id: CX } } };
  ok((() => { try { assertBind(bound, { id: "campaign_sku", src: { campaign_id: CX } }); return true; } catch { return false; } })(), "ผูกซ้ำเป้าหมายเดิม (แคมเปญ X) ได้");
  throws(() => assertBind(bound, { id: "campaign_sku", src: { campaign_id: CY } }), "เปลี่ยนเป้าหมายเป็นแคมเปญ Y ผ่าน bind_template = ถูกปฏิเสธ", /ตอนสร้าง/);
  throws(() => assertBind({ source: "/admin/sheets", template: null }, { id: "campaign_sku", src: { campaign_id: CY } }), "ไฟล์ไม่มีแม่แบบ แล้วผูกพร้อมเป้าหมายเอง = ถูกปฏิเสธ");
  const ctpl = templateById("campaign_sku")!;
  ok(serverApply(ctpl) && newBinding(ctpl, "S", { campaign_id: CX }).src?.campaign_id === CX, "แม่แบบแคมเปญ: เป้าหมายอยู่ใน binding (เซิร์ฟเวอร์เป็นคนตั้งตอน create_from_template)");

  // ═════════ ④ สิทธิ์รายบิล ═════════
  console.log("④ สิทธิ์รายบิล");
  const B1 = U(21), B2 = U(22), BR1 = U(31), BR2 = U(32), ME = U(900), OTHER = U(901);
  const fa = (o: Partial<FieldAuthz>): FieldAuthz => ({ annotate: true, annotateOwn: false, employeeId: ME, branchOk: () => true, brandOk: () => true, ...o });
  const bill = (o: Partial<Parameters<typeof billLock>[1]> = {}) => ({ src: "pos" as const, branch_id: B1, brand_id: BR1, people: [OTHER], ...o });
  ok(billLock(fa({}), bill()) === null, "sales.annotate: แก้บิลคนอื่นในสาขาที่เห็นได้");
  ok(billLock(fa({ branchOk: (b) => b === B2 }), bill()) === "branch_scope", "บิลนอกสาขาที่เห็น = branch_scope");
  ok(billLock(fa({ brandOk: (br) => br !== BR1 }), bill()) === "brand_scope", "ACL แบรนด์ปิดยอดขายแบรนด์นี้ = brand_scope");
  ok(billLock(fa({ annotate: false, annotateOwn: true }), bill({ people: [ME] })) === null, "เฉพาะบิลตัวเอง: บิลที่ฉันขาย = แก้ได้");
  ok(billLock(fa({ annotate: false, annotateOwn: true }), bill()) === "not_own", "เฉพาะบิลตัวเอง: บิลคนอื่น = not_own");
  ok(billLock(fa({ annotate: false, annotateOwn: true, employeeId: null }), bill({ people: [ME] })) === "not_own", "เฉพาะบิลตัวเอง แต่บัญชีไม่ผูกพนักงาน = not_own");
  ok(billLock(fa({ annotate: false, annotateOwn: true, branchOk: () => false }), bill({ people: [ME] })) === "branch_scope", "เฉพาะบิลตัวเอง ยังต้องอยู่ในสาขาที่เห็น");
  ok(billLock(fa({ annotate: false }), bill({ people: [ME] })) === "no_perm", "ไม่มีทั้งสองสิทธิ์ = no_perm");
  ok(billLock(fa({}), bill({ src: "lark" })) === "legacy", "บิลระบบเดิม Lark = legacy (กรอกที่ตารางยอดขาย)");

  // ═════════ ⑤ พรีวิว/นำไปใช้คอลัมน์ยอดขาย ═════════
  console.log("⑤ คอลัมน์ยอดขาย (ฐานข้อมูลจำลอง)");
  const F1 = U(41), F2 = U(42), O1 = U(51), O2 = U(52), O3 = U(53);
  const cols = [{ key: "order_no", label: "เลขบิล", type: "bill" as const }, { key: "total", label: "ยอดสุทธิ", type: "money" as const }, { key: `cf:${F1}`, label: "สถานะติดตาม" }, { key: `cf:${F2}`, label: "โทรแล้ว" }];
  ok(needsBinding("/admin/sales", cols) && !needsBinding("/admin/finance", cols) && !needsBinding("/admin/sales", cols.slice(0, 2)), "ผูกตอนเปิดเฉพาะยอดขายที่มีคอลัมน์เพิ่มเอง");
  const meta: SourceMeta = { v: 1, kind: "sales_fields", opened_at: "2026-12-10T07:05:00Z", sheet: "ยอดขาย", bill: { label: "เลขบิล" }, n: 3,
    fields: [{ field_id: F1, label: "สถานะติดตาม", type: "select" }, { field_id: F2, label: "โทรแล้ว", type: "checkbox" }],
    bills: { "B-001": { id: O1, b: B1, br: BR1, p: [ME] }, "B-002": { id: O2, b: B1, br: BR1, p: [OTHER] }, "B-003": { id: O3, b: B2, br: BR2, p: [ME] } } };
  const rows = [
    { order_no: "B-001", total: 1000, [`cf:${F1}`]: "โทรกลับ", [`cf:${F2}`]: "✓" },
    { order_no: "B-002", total: 999999, [`cf:${F1}`]: "ปิดการขาย", [`cf:${F2}`]: "" },
    { order_no: "B-003", total: 300, [`cf:${F1}`]: "รอ", [`cf:${F2}`]: "" },
  ];
  const sh = sheetFromTable("ยอดขาย", cols, rows);
  const wb: Workbook = { sheets: [sh] };
  const db = { sales_fields: [{ id: F1, name: "สถานะติดตาม", type: "select", options: [{ id: "o1", label: "โทรกลับ", color: 1 }, { id: "o2", label: "ปิดการขาย", color: 2 }, { id: "o3", label: "รอ", color: 3 }] }, { id: F2, name: "โทรแล้ว", type: "checkbox", options: [] }],
    sales_field_values: [{ order_key: O3, field_id: F1, value: "o3" }] };
  const row: SheetSrcRow = { id: U(60), title: "ยอดขาย · ธ.ค.", source: "/admin/sales", template: null, source_meta: meta, created_at: "2026-12-10T07:05:00Z" };
  const full = who("full", ["sheet.use", "sheet.apply", "sales.view", "sales.annotate"]);
  const own = who("own", ["sheet.use", "sheet.apply", "sales.view", "sales.annotate_own"], { employee: ME });
  const none = who("none", ["sheet.use", "sales.view"]);
  {
    const { sb } = fakeSb(db);
    const r = await previewFields(sb, full, row, wb, "th");
    ok(r.pv.counts.change === 3 && r.pv.counts.same === 3 && r.pv.applyable, "สิทธิ์เต็ม: เปลี่ยน 3 ช่อง (B-003 สถานะเดิม + ช่องติ๊กว่าง = เหมือนเดิม) · นำไปใช้ได้", r.pv.counts);
    ok(r.plan.every((p) => [O1, O2, O3].includes(p.order_key)) && !r.plan.some((p) => String(p.field_id).includes("total")), "แผนเขียนเฉพาะคอลัมน์ที่เพิ่มเอง (ยอดสุทธิ 999,999 ไม่ถูกแตะ)", r.plan);
    ok(r.plan.find((p) => p.order_key === O1 && p.field_id === F1)?.value === "o1", "ตัวเลือกแปลงป้าย → id ของระบบ");
    const info = await sourceInfo(full, row);
    ok(info.kind === "editable-fields" && info.fields?.fields.length === 2 && Object.values(info.fields.bills).every((x) => x === null), "sourceInfo: แก้ได้บางคอลัมน์ · ทุกบิลแก้ได้สำหรับสิทธิ์เต็ม");
  }
  {
    const { sb } = fakeSb(db);
    const r = await previewFields(sb, own, row, wb, "th");
    ok(r.pv.counts.locked >= 1 && !r.pv.applyable && r.pv.rows.some((x) => x.bill === "B-002" && x.lock === "not_own"), "เฉพาะบิลตัวเอง: แก้บิล B-002 ของคนอื่น = ล็อก not_own → นำไปใช้ไม่ได้", r.pv.rows);
    const info = await sourceInfo(own, row);
    ok(info.fields?.bills["B-002"] === "not_own" && info.fields?.bills["B-001"] === null, "sourceInfo: หัวแถว 🔒 เฉพาะบิลคนอื่น");
  }
  {
    const { sb } = fakeSb(db);
    const r = await previewFields(sb, none, row, wb, "th");
    ok(!r.pv.applyable && r.pv.rows.every((x) => x.lock === "no_perm" || x.status !== "change"), "ไม่มีสิทธิ์กรอก = ทุกการเปลี่ยนถูกล็อก no_perm");
  }
  {
    // แถวแทรก (เลขบิลไม่อยู่ในชุดตอนเปิด) + เลขบิลซ้ำค่าขัดกัน
    const wb2: Workbook = JSON.parse(JSON.stringify(wb));
    const s2 = wb2.sheets[0];
    s2.cells[addr(4, 0)] = { v: "B-999" }; s2.cells[addr(4, 2)] = { v: "โทรกลับ" };
    s2.cells[addr(5, 0)] = { v: "B-001" }; s2.cells[addr(5, 2)] = { v: "รอ" };
    s2.rows = Math.max(s2.rows ?? 0, 7);
    const { sb } = fakeSb(db);
    const r = await previewFields(sb, full, row, wb2, "th");
    ok(r.pv.counts.added_rows === 1 && r.pv.rows.some((x) => x.bill === "B-999" && x.lock === "not_in_snapshot"), "แถวที่แทรกบิลอื่นเข้ามา = ผิด not_in_snapshot (ตรวจจับการแอบเพิ่มเป้าหมาย)", r.pv.rows);
    ok(r.pv.rows.some((x) => x.bill === "B-001" && x.status === "error" && /ไม่ตรงกับแถว/.test(x.msg ?? "")), "บิลเดียวกันหลายแถวแต่ค่าไม่ตรงกัน = ผิด");
    ok(!r.pv.applyable, "มีข้อผิด = นำไปใช้ไม่ได้");
  }
  {
    // เปลี่ยนชื่อหัวคอลัมน์ที่ผูกไว้ → คอลัมน์นั้นถูกข้าม (ไม่เดา) · ลบหัวเลขบิล = ผิดทั้งชีต
    const wb3: Workbook = JSON.parse(JSON.stringify(wb));
    wb3.sheets[0].cells[addr(0, 2)] = { v: "สถานะ (แก้ชื่อ)" };
    const { sb } = fakeSb(db);
    const r = await previewFields(sb, full, row, wb3, "th");
    ok(r.pv.missing_cols.includes("สถานะติดตาม") && !r.plan.some((p) => p.field_id === F1), "หัวคอลัมน์ถูกแก้ชื่อ = ข้ามคอลัมน์นั้น", r.pv.missing_cols);
    wb3.sheets[0].cells[addr(0, 0)] = { v: "อื่น" };
    let threw = false; try { await previewFields(sb, full, row, wb3, "th"); } catch { threw = true; }
    ok(threw, "หัวคอลัมน์เลขบิลหาย = พรีวิวไม่ได้");
  }
  {
    // นำไปใช้: fp ต้องตรง · เขียนเฉพาะ sales_field_values + ประวัติ
    const { sb, writes } = fakeSb(db);
    const { pv } = await previewFields(sb, full, row, wb, "th");
    const stale = await applyFields(sb, full, { key: "zz@test.invalid", name: "ZZ", employee: null }, row, wb, "x-wrong", "th");
    ok("stale" in stale && writes.length === 0, "fp ไม่ตรง (ข้อมูลเปลี่ยนหลังพรีวิว) = ไม่เขียนอะไร");
    const done = await applyFields(sb, full, { key: "zz@test.invalid", name: "ZZ", employee: null }, row, wb, pv.fp, "th");
    const tables = [...new Set(writes.map((w) => w.table))].sort();
    ok("ok" in done && done.applied === 3, "นำไปใช้ 3 ช่อง", done);
    ok(JSON.stringify(tables) === JSON.stringify(["app_sheet_apply_log", "app_sheet_events", "audit_logs", "sales_field_values"]), "เขียนเฉพาะ sales_field_values + ประวัติ/audit (ไม่แตะ orders)", tables);
    const { sb: sb2, writes: w2 } = fakeSb(db);
    const { pv: pvOwn } = await previewFields(sb2, own, row, wb, "th");
    let threw = false; try { await applyFields(sb2, own, { key: "o", name: "O", employee: ME }, row, wb, pvOwn.fp, "th"); } catch { threw = true; }
    ok(threw && !w2.some((w) => w.table === "sales_field_values"), "เฉพาะบิลตัวเอง + มีบิลคนอื่นในชีต = นำไปใช้ถูกปฏิเสธทั้งชุด (ไม่ข้ามเงียบ)");
  }
  {
    const snap: SheetSrcRow = { ...row, source: "/admin/finance", source_meta: null };
    const info = await sourceInfo(full, snap);
    ok(info.kind === "snapshot" && !info.generic.price && !info.generic.cost && !info.fields, "sourceInfo การเงิน = ภาพนิ่ง ไม่มีนำไปใช้");
    let threw = false; try { await previewFields(fakeSb(db).sb, full, snap, wb, "th"); } catch { threw = true; }
    ok(threw, "ภาพนิ่ง: พรีวิว/นำไปใช้คอลัมน์ = 409");
    const unbound = await sourceInfo(full, { ...row, source_meta: null });
    ok(unbound.kind === "snapshot", "ยอดขายที่ไม่มีคอลัมน์เพิ่มเองผูกไว้ = ภาพนิ่ง");
  }

  // ═════════ ⑥ แม่แบบขอโอนสินค้า ═════════
  console.log("⑥ แม่แบบขอโอนสินค้า");
  const tr = templateById("transfer_request")!;
  ok(tr && serverApply(tr) && tr.apply && "server" in tr.apply, "แม่แบบ transfer_request นำไปใช้ผ่านเซิร์ฟเวอร์");
  const has = (w: Who) => (k: string) => w.authz.permission_overrides[k] === "allow";
  ok(templateAllowed(tr, has(who("r", ["transfer.request"]))) && !templateAllowed(tr, has(who("n", ["sales.view"]))), "สร้างแม่แบบได้เมื่อมี transfer.request");
  const BX = { rat: U(71), ran: U(72), kan: U(73), wh: U(74), off: U(75) };
  const branches = [
    { id: BX.rat, code: "70MAI-RATCHA", name: "Ratcha", name_th: "รัชดา", is_active: true, branch_type: "branch" },
    { id: BX.ran, code: "70MAI-RANGSIT", name: "Rangsit", name_th: "รังสิต", is_active: true, branch_type: "branch" },
    { id: BX.kan, code: "70MAI-KANJANA", name: "Kanjana", name_th: "กาญจนา", is_active: true, branch_type: "branch" },
    { id: BX.wh, code: "HQ-WAREHOUSE", name: "HQ", name_th: "คลังกลาง", is_active: true, branch_type: "warehouse" },
    { id: BX.off, code: "70MAI-OFF", name: "Off", name_th: "ปิด", is_active: false, branch_type: "branch" },
  ];
  const P1 = U(81), P2 = U(82);
  const deps: TrDeps = {
    branches, products: [{ id: P1, sku: "SKU-A", name_th: "สินค้า A", is_active: true, track_serial: false }, { id: P2, sku: "SKU-SN", name_th: "สินค้ามี SN", is_active: true, track_serial: true }], barcodes: [{ product_id: P1, barcode: "8850000000001" }],
    stock: [{ branch_id: BX.ran, product_id: P1, qty_on_hand: 10, qty_reserved: 2 }, { branch_id: BX.kan, product_id: P1, qty_on_hand: 4 }, { branch_id: BX.kan, product_id: P2, qty_on_hand: 3 }],
    owLinked: new Set([BX.rat, BX.ran, BX.kan]), visible: null,
  };
  const mk = (recs: Record<string, unknown>[]) => { const { sheet } = templateSheetWithRows(tr, recs, "th"); return { wb: { sheets: [sheet] } as unknown as Workbook, b: newBinding(tr, sheet.name) }; };
  const req = who("req", ["sheet.use", "sheet.apply", "transfer.request"]);
  {
    const { wb: w, b } = mk([
      { sku: "SKU-A", qty: 5, to: "70MAI-RATCHA", note: "ของหมด" },                 // ว่าง → กาญจนาใกล้สุดแต่มีแค่ 4 → แนะนำรังสิต (8 พร้อมโอน)
      { sku: "8850000000001", qty: 2, from: "70MAI-KANJANA", to: "70MAI-RATCHA", need_by: "2026-12-20" }, // บาร์โค้ด → SKU-A
      { sku: "SKU-A", qty: 2, from: "70MAI-KANJANA", to: "70MAI-RATCHA" },              // รวมกับแถวบน
      { sku: "SKU-SN", qty: 9, from: "70MAI-KANJANA", to: "70MAI-RATCHA" },             // พร้อม 3 < 9
      { sku: "SKU-A", qty: 1, from: "HQ-WAREHOUSE", to: "70MAI-RATCHA" },               // คลังกลาง → หน้าโอนย้าย
      { sku: "NOPE", qty: 1, from: "70MAI-KANJANA", to: "70MAI-RATCHA" },
      { sku: "SKU-A", qty: 1, from: "70MAI-RATCHA", to: "70MAI-RATCHA" },
    ]);
    const pv = await previewTransferRequest(null as unknown as SupabaseClient, req, tr, b, w, "th", 1, deps);
    const r = (i: number) => pv.rows[i];
    ok(r(0).status !== "error" && String(r(0).cells.from.next).startsWith("70MAI-RANGSIT") && r(0).msgs.some((m) => m.code === "suggested"), "ต้นทางว่าง = แนะนำสาขาใกล้สุดที่มีของพอ (กาญจนาใกล้กว่าแต่ของไม่พอ → รังสิต)", r(0));
    ok(r(0).cells.avail.cur === 8 && r(0).cells.avail.next === 3, "ของพร้อมโอน = มีในคลัง − จอง (10−2=8) → หลังขอ 3");
    ok(r(1).status !== "error" && r(1).sku === "SKU-A", "บาร์โค้ดจับคู่เป็น SKU");
    ok(r(2).msgs.some((m) => m.code === "merged"), "สินค้าซ้ำในคำขอเดียวกัน = รวมบรรทัด");
    ok(r(3).status === "error" && r(3).msgs.some((m) => m.code === "short"), "ของพร้อมโอนไม่พอ = ผิด");
    ok(r(4).msgs.some((m) => m.code === "from_warehouse"), "ขอจากคลังกลาง = ให้ใช้หน้าโอนย้าย");
    ok(r(5).msgs.some((m) => m.code === "unknown_sku") && r(6).msgs.some((m) => m.code === "same_branch"), "SKU ไม่พบ / ต้นทาง=ปลายทาง = ผิด");
    ok(!pv.applyable, "มีแถวผิด = นำไปใช้ไม่ได้");
  }
  {
    const { wb: w, b } = mk([
      { sku: "SKU-A", qty: 5, to: "70MAI-RATCHA", note: "ของหมด" },
      { sku: "SKU-A", qty: 2, from: "70MAI-KANJANA", to: "70MAI-RATCHA", need_by: "2026-12-20" },
      { sku: "SKU-A", qty: 2, from: "70MAI-KANJANA", to: "70MAI-RATCHA" },
      { sku: "SKU-SN", qty: 2, from: "70MAI-KANJANA", to: "70MAI-RANGSIT" },
    ]);
    const pv = await previewTransferRequest(null as unknown as SupabaseClient, req, tr, b, w, "th", 1, deps);
    ok(pv.applyable && pv.plan?.kind === "transfer_request", "พรีวิวผ่าน = มีแผนคำขอโอน", pv.rows.map((x) => x.msgs));
    const groups = pv.plan?.kind === "transfer_request" ? pv.plan.groups : [];
    ok(groups.length === 3, "แบ่งใบตาม ต้นทาง → ปลายทาง (รังสิต→รัชดา · กาญจนา→รัชดา · กาญจนา→รังสิต)", groups);
    const kr = groups.find((g) => g.from === BX.kan && g.to === BX.rat);
    ok(kr?.lines.length === 1 && kr.lines[0].qty === 4 && /ต้องการภายใน 2026-12-20/.test(kr.note), "รวมจำนวนสินค้าเดียวกัน (2+2) + หมายเหตุ ต้องการภายใน", kr);
    const calls: { k: string; m: string; b: Record<string, unknown> }[] = [];
    const call: Caller = async (k, m, body) => { calls.push({ k, m, b: body as Record<string, unknown> }); return { status: 200, json: { transfer: { id: U(500 + calls.length), transfer_no: `TF-TEST-${calls.length}`, status: "pending_approval" } } }; };
    const res = await applyPlan(null as unknown as SupabaseClient, call, pv.plan!, {});
    ok(calls.length === 3 && calls.every((c) => c.k === "ow_transfers" && c.b.action === "create" && c.b.auto_approve === false), "นำไปใช้ = POST /api/pos/ow-transfers create · auto_approve:false ทุกใบ", calls.map((c) => c.b));
    ok(!calls.some((c) => ["approve", "dispatch", "scan-out", "scan-in"].includes(String(c.b.action))), "ไม่มีอนุมัติ/สแกน/ส่งของจากชีต");
    ok(res.ok && res.rows_applied === 3 && /รออนุมัติ/.test(res.message), "ผลรายแถว + ข้อความ “รออนุมัติจากต้นทาง”", res.message);
    const failCall: Caller = async () => ({ status: 403, json: { error: "ไม่มีสิทธิ์ทำรายการในสาขานี้" } });
    const res2 = await applyPlan(null as unknown as SupabaseClient, failCall, pv.plan!, {});
    ok(!res2.ok && res2.rows.every((x) => !x.ok && /สิทธิ์/.test(x.error ?? "")), "เส้นทางเดิมปฏิเสธ (สิทธิ์ต้นทาง) = ผลรายแถวไม่สำเร็จ ไม่มีอะไรถูกสร้าง");
  }
  {
    const { wb: w, b } = mk([{ sku: "SKU-A", qty: 1, from: "70MAI-KANJANA", to: "70MAI-RATCHA" }]);
    const scoped = who("sc", ["transfer.request"], { scope: "branch", branches: [BX.rat] });
    const pv = await previewTransferRequest(null as unknown as SupabaseClient, scoped, tr, b, w, "th", 1, { ...deps, visible: [BX.rat] });
    ok(pv.rows[0].msgs.some((m) => m.code === "from_scope") && !pv.applyable, "ไม่มีสิทธิ์ที่สาขาต้นทาง = ผิด (ตรงกับ posContext ของเส้นทางเดิม)");
    const pv2 = await previewTransferRequest(null as unknown as SupabaseClient, req, tr, b, w, "th", 1, { ...deps, owLinked: new Set([BX.rat]) });
    ok(pv2.rows[0].msgs.some((m) => m.code === "not_mapped"), "ต้นทางยังไม่ผูกคลัง OneWarehouse = ผิด (ให้ขอที่หน้าโอนย้าย)");
    const pv3 = await previewTransferRequest(null as unknown as SupabaseClient, who("np", ["sheet.use"]), tr, b, w, "th", 1, deps);
    ok(!pv3.applyable && pv3.apply_opts?.blockers?.length, "ไม่มี transfer.request = นำไปใช้ไม่ได้");
  }
  {
    // ฐานข้อมูลจริง (อ่านอย่างเดียว): SKU จริง + สาขา UAT ที่ผูก OW → พรีวิวผ่าน buildPreview (ไม่สร้างใบโอน)
    const { createClient } = await import("@supabase/supabase-js");
    const sbr = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const st = await sbr.from("stock_levels").select("branch_id,product_id,qty_on_hand").gt("qty_on_hand", 0).limit(1).maybeSingle();
    const p = st.data ? (await sbr.from("products").select("sku").eq("id", st.data.product_id).maybeSingle()).data : null;
    const brs = (await sbr.from("branches").select("id,code").eq("is_active", true).limit(3)).data ?? [];
    const from = brs.find((x) => x.id === st.data?.branch_id) ?? null, to = brs.find((x) => x.id !== st.data?.branch_id);
    if (p && to) {
      const { wb: w, b } = mk([{ sku: p.sku, qty: 1, ...(from ? { from: from.code } : {}), to: to.code }]);
      const before = (await sbr.from("pos_ow_transfers").select("pos_transfer_id", { count: "exact", head: true })).count;
      const pv = await buildPreview(sbr, who("real", ["sheet.use", "transfer.request"]), tr, b, w, "th", 1);
      const after = (await sbr.from("pos_ow_transfers").select("pos_transfer_id", { count: "exact", head: true })).count;
      ok(pv.rows.length === 1 && pv.rows[0].product_id && before === after, `พรีวิวกับข้อมูลจริง (${p.sku} → ${to.code}) อ่านอย่างเดียว · ใบโอนในระบบเท่าเดิม (${before})`, pv.rows[0]?.msgs);
    } else ok(true, "ข้อมูลจริงไม่มีสต๊อก — ข้ามพรีวิวจริง");
  }

  // ═════════ ⑦ Excel ใบโอน (ครบทุกรายละเอียด · ซ่อนต้นทุนเหมือนกันทั้งดาวน์โหลด/ชีต) ═════════
  console.log("⑦ Excel ใบโอนย้าย");
  {
    const E1 = U(950), E2 = U(951), PA = U(960), PB = U(961), B_A = U(970), B_B = U(971);
    const t: Transfer = { id: U(980), transfer_no: "TF-261210-ABCD", from_branch_id: B_A, to_branch_id: B_B, status: "completed", requested_by: E1, approved_by: E2, approval_note: "ok", created_at: "2026-12-01T03:00:00Z",
      shipped_by: E1, shipped_at: "2026-12-02T03:00:00Z", received_by: E2, received_at: "2026-12-03T03:00:00Z", carrier: "c1", tracking: "TH123", shipping_cost: 80, sync_state: "synced", jst_allocation_no: "JST-9", ow_ids: { "SKU-SN": "ow-1" },
      items: [
        { product_id: PA, sku: "SKU-SN", name: "มี SN", qty_requested: 2, qty_shipped: 2, qty_received: 1, isSerialized: true, shippedSerials: [{ serialNo: "S1", at: "2026-12-02T03:00:00Z", by: E1 }, { serialNo: "S2", at: "2026-12-02T03:00:00Z", by: E1 }], receivedSerials: [{ serialNo: "S1", at: "2026-12-03T03:00:00Z", by: E2 }], quarantinedSerials: [{ serialNo: "X9", at: "2026-12-03T03:00:00Z", by: E2 }] },
        { product_id: PB, sku: "SKU-Q", name: "นับจำนวน", qty_requested: 5, qty_shipped: 5, qty_received: 5, isSerialized: false },
      ],
      discrepancies: [{ id: "d1", product_id: PA, kind: "short", qty: 1, serialNo: "S2", status: "open", at: "2026-12-03T03:00:00Z", by: E2 }],
      returns: [{ id: "r1", return_no: "RT-261204-0001", status: "returning", lines: [{ product_id: PA, qty: 1, sns_expected: ["X9"], sns_found: ["X9"] }], created_by: E2, created_at: "2026-12-04T03:00:00Z" }],
      attachments: [{ id: "a1", name: "p.jpg", type: "image/jpeg", url: "https://x/p.jpg", size: 1, at: "2026-12-02T03:00:00Z" }] } as Transfer;
    const ctx = (canCost: boolean) => ({ L: (th: string) => th, branches: [{ id: B_A, code: "A1", name: "A", name_th: "สาขาเอ" }, { id: B_B, code: "B1", name: "B", name_th: "สาขาบี" }] as never, employees: [{ id: E1, first_name: "สมชาย", nickname: "ชาย", email: "chai@x.co" }, { id: E2, first_name: "สมหญิง", email: "ying@x.co" }] as never,
      products: [{ id: PA, sku: "SKU-SN", brand_id: "br", category_id: "cat", cost: 100 }, { id: PB, sku: "SKU-Q", brand_id: "br", category_id: "cat", cost: 10 }] as never, brandName: () => "แบรนด์", categoryName: () => "หมวด", statusLabel: () => "เสร็จสิ้น", canCost, carrierName: () => "Kerry", origin: "https://pos.test" });
    const full = transferTables([t], ctx(true)), noCost = transferTables([t], ctx(false));
    const keys = full.tabs[0].cols.map((c) => c.key);
    const need = ["no", "kind", "status", "from", "to", "req_by", "appr_by", "shipped_at", "recv_at", "carrier", "tracking", "ow", "jst", "sync", "sku", "brand", "cat", "q_req", "q_ship", "q_recv", "q_short", "q_dmg", "q_ret", "sn_out", "sn_in", "sn_unexp", "sn_miss", "disc", "returns", "files", "lead", "link"];
    ok(need.every((k) => keys.includes(k)), `แท็บรายการมีคอลัมน์ครบ (${keys.length} คอลัมน์)`, need.filter((k) => !keys.includes(k)));
    ok(full.tabs.map((x) => x.rows.length).join(",") === "2,3,1,1", "4 แท็บ: รายการ 2 · SN 3 (S1 รับ · S2 ขาด · X9 นอกใบ) · ผลต่าง 1 · ใบส่งคืน 1", full.tabs.map((x) => x.rows.length));
    const row0 = Object.fromEntries(full.tabs[0].cols.map((c) => [c.key, c.get(full.tabs[0].rows[0])]));
    ok(row0.sn_miss === "S2" && row0.sn_unexp === "X9" && row0.q_short === 1 && row0.q_ret === 1 && String(row0.returns).includes("RT-261204-0001") && row0.jst === "JST-9" && row0.value === 200, "ค่าแถวแรก: SN ขาด/นอกใบ · ขาด 1 · ส่งคืน 1 · RT · JST · มูลค่า 200", row0);
    ok(!noCost.tabs[0].cols.some((c) => c.key === "cost" || c.key === "value") && full.tabs[0].cols.some((c) => c.key === "cost"), "ไม่มี report.cost = ไม่มีคอลัมน์ต้นทุน/มูลค่า (ไฟล์และชีตใช้ชุดเดียวกัน)");
    const { wb } = transferWorkbook([t], ctx(false));
    ok(wb.sheets.length === 4, "ไฟล์มี 4 แท็บ");
    const cells = Object.values(wb.sheets[0].cells);
    ok(cells.some((x) => x.ppl?.[0]?.k === "chai@x.co") && cells.some((x) => typeof x.link === "string" && x.link.includes("doc=TF-261210-ABCD")), "คนเป็นป้าย @ (อีเมล) · ลิงก์ใบโอนกดเปิดได้");
  }

  console.log(`\n${fails ? "✕" : "✓"} ${passes} ผ่าน · ${fails} ไม่ผ่าน`);
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
