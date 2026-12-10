// =====================================================================
// ทดสอบแผนค่าคอม (0154) — รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-commission-plans.ts [--no-real]
//   ① ตัวคิด (ฟังก์ชันล้วน): ขั้นย้อนหลัง · % ของเป้า · บาท/ชิ้น · เงินก้อน · ส่วนแบ่งคนขาย/ทีม/ผู้จัดการ/บุคคล · % ยอด · ไม่มีผู้รับ · ปัดเศษ
//   ② ฐานข้อมูลแยก (PGlite · migrations ทั้งหมด): กฎเดิม 0082/0083 → ตัวคิดใหม่ "ได้เท่ากันทุกบาท" · เงื่อนไข (ราคาขั้นต่ำ/ไม่นับส่วนลด/ช่องทาง/
//      ลูกค้าใหม่/ไม่หักคืน) · ยอด Lark + จับคู่คนขาย · เจาะจงสุดชนะในแผนเดียว/ต่างแผนซ้อน · นำไปใช้/รุ่น/เท่าเดิม/ชนกัน/ย้อนรุ่น/ย้อนชุด/สถานะ · ปิดจาก anon
//   ③ ชีต: ตัวตรวจ (ส่วนแบ่ง >100/<100 · ขั้นไม่เรียง · % > 50 · ผู้รับผิดชอบหาย · แผนซ้อน · ปี พ.ศ. · คนนอกสาขา · แบรนด์นอกสิทธิ์ · อ้างแผนไม่มี)
//      + แผน → ชีต → แผน (ไปกลับได้ค่าเดิม) + ตัวกันแก้หัวตาราง 3 ชีต
//   ④ ระบบจริง (อ่านอย่างเดียว): พรีวิวจำลองยอดจริงรอบเต็มล่าสุด · ผู้ใช้สมมติไม่มีสิทธิ์ต้นทุน/ถูกจำกัดแบรนด์ (ไม่สร้างพนักงาน · ไม่เขียนอะไร)
// =====================================================================
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { fuzzystrmatch } from "@electric-sql/pglite/contrib/fuzzystrmatch";
import { computePlan, factLinesOf, legacyRulesToPlan, parseFacts, pickTier, type Facts, type Plan, type PlanLine, type Staff } from "../src/lib/commission/engine";
import { analyzeCommission, applicablePlans, planToRows, suggestPlanCode, type CommissionCtx } from "../src/lib/commission/sheet";
import { colExample, newBinding, resolveTemplate, roHintOf, templateById, templateGuard, templatePartSheets, templateSheetWithRows, templateTypeDefs, TEMPLATES, validateAgainstTemplate } from "../src/lib/sheets/templates";
import type { Workbook } from "../src/lib/sheets/model";

let fails = 0, passes = 0;
const ok = (c: unknown, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ""); } };
const near = (a: number, b: number, e = 0.005) => Math.abs(a - b) <= e;
const line = (o: Partial<PlanLine>): PlanLine => ({ key: "l1", name: "L1", scope: "brand", brand_id: "B", category_id: null, product_ids: [], branch_ids: [], metric: "sales", target: null, credit: "seller", tier_on: "abs", pay: "percent", tiers: [{ min: 0, rate: 1 }], min_price: null, no_discount: false, deduct_returns: true, channel: "all", new_cust: false, ...o });
const plan = (o: Partial<Plan>): Plan => ({ code: "P1", name: "Plan", brand_id: "B", period_type: "monthly", starts_at: "2026-11-01T00:00:00+07:00", ends_at: "2026-12-01T00:00:00+07:00", status: "active", owner_key: "o@x", owner_name: "O", approvers: [], branch_ids: [], include_legacy: false, lines: [line({})], splits: [], ...o });
const facts = (rows: [string, string, string | null, number, number, number?][]): Facts => ({ rows: rows.map(([l, s, b, units, sales, bills]) => ({ line: `P1|${l}`, seller: s, branch: b, units, sales, bills: bills ?? 1, margin: null, legacy: 0 })), billsBranch: new Map(), billsLine: new Map() });
const ectx = (staff: Staff[] = []) => ({ staff, sellerName: (k: string) => k, sellerPerson: (k: string) => k, branchName: (id: string | null) => id ?? "—" });
const pay = (r: ReturnType<typeof computePlan>, person: string) => r.payouts.filter((p) => p.person === person).reduce((a, p) => a + p.amount, 0);

async function engineTests() {
  console.log("① ตัวคิด (ฟังก์ชันล้วน)");
  // % ของเป้า: 100% → 3% · 120% → 4% (ย้อนทั้งยอด)
  const p1 = plan({ lines: [line({ target: 100000, tier_on: "pct", tiers: [{ min: 100, rate: 3 }, { min: 120, rate: 4 }] })] });
  let r = computePlan(p1, facts([["l1", "A", "X", 5, 110000], ["l1", "B", "X", 6, 130000], ["l1", "C", "Y", 2, 50000]]), ectx());
  ok(near(pay(r, "A"), 3300) && near(pay(r, "B"), 5200) && pay(r, "C") === 0, "ขั้นจาก % ของเป้า: 110% → 3% · 130% → 4% · 50% → 0", r.payouts);
  const ua = r.lines[0].units.find((u) => u.seller === "A")!;
  ok(ua.next === 120000 && near(ua.gap!, 10000) && ua.pct === 110, "ขั้นถัดไป/ยังขาดอีก/เปอร์เซ็นต์เป้า", ua);
  ok(pickTier({ tiers: [{ min: 1, rate: 50 }, { min: 5, rate: 80 }], tier_on: "abs", target: null }, 4).rate === 50 && pickTier({ tiers: [{ min: 1, rate: 50 }, { min: 5, rate: 80 }], tier_on: "abs", target: null }, 0).tier === -1, "ขั้นยอดจริง + ยังไม่ถึงขั้นแรก");
  // ส่วนแบ่ง: คนขาย 90% + ผู้จัดการสาขา 10% (ผู้จัดการตามสาขาที่ขาย)
  const staff: Staff[] = [{ key: "M", name: "Mgr X", role: "manager", branches: ["X"] }];
  r = computePlan({ ...p1, splits: [{ line: null, role: "seller", person: null, share: "pool_pct", value: 90 }, { line: null, role: "manager", person: null, share: "pool_pct", value: 10 }] }, facts([["l1", "A", "X", 5, 110000], ["l1", "B", "X", 6, 130000], ["l1", "C", "Y", 2, 150000]]), ectx(staff));
  ok(near(pay(r, "A"), 2970) && near(pay(r, "B"), 4680) && near(pay(r, "M"), 330 + 520), "คนขาย 90% · ผู้จัดการสาขา X ได้ 10% ของก้อนที่ขายในสาขา X", r.payouts);
  ok(near(r.unassigned, 600) && near(pay(r, "C"), 5400), "สาขา Y ไม่มีผู้จัดการ → 10% (600) เข้า “ยังไม่มีผู้รับ” ไม่หายเงียบ", r.unassigned);
  // ทั้งสาขา (credit=branch) + ทีมหารเท่ากัน + หัวหน้าระบุชื่อได้ % ของยอด + บุคคลรับเงินก้อน
  const p2 = plan({ lines: [line({ credit: "branch", target: 200000, tier_on: "pct", tiers: [{ min: 100, rate: 2 }] })], splits: [
    { line: null, role: "seller", person: null, share: "pool_pct", value: 50 }, { line: null, role: "team", person: null, share: "pool_pct", value: 50 },
    { line: null, role: "supervisor", person: { k: "S9", n: "Sup" }, share: "sales_pct", value: 0.5 }, { line: null, role: "person", person: { k: "Z", n: "Zed" }, share: "fixed", value: 1000 }] });
  r = computePlan(p2, facts([["l1", "A", "X", 1, 150000], ["l1", "B", "X", 1, 50000], ["l1", "C", "Y", 1, 100000]]), ectx(staff));
  ok(near(pay(r, "A"), 1500 + 1000) && near(pay(r, "B"), 500 + 1000) && pay(r, "C") === 0, "รวมสาขา X 200,000 ถึงเป้า → ก้อน 4,000: คนขาย 50% ตามยอด + ทีม 50% หารเท่า · สาขา Y ไม่ถึง", r.payouts);
  ok(near(pay(r, "S9"), 1000) && near(pay(r, "Z"), 1000), "หัวหน้าที่ระบุชื่อ 0.5% ของยอดสาขาที่ถึงเป้า · บุคคลได้เงินก้อน 1,000 ครั้งเดียว", r.payouts);
  // บาท/ชิ้น และ เงินก้อนต่อคน · ส่วนแบ่งเฉพาะรายการ
  const p3 = plan({ lines: [line({ key: "a", name: "A", pay: "per_unit", metric: "units", tiers: [{ min: 1, rate: 50 }, { min: 10, rate: 80 }] }), line({ key: "b", name: "B", pay: "fixed", metric: "bills", tiers: [{ min: 3, rate: 500 }] })],
    splits: [{ line: "b", role: "seller", person: null, share: "pool_pct", value: 100 }, { line: "b", role: "person", person: { k: "Lead", n: "Lead" }, share: "fixed", value: 200 }] });
  r = computePlan(p3, { rows: [{ line: "P1|a", seller: "A", branch: "X", units: 12, sales: 1, bills: 2, margin: null, legacy: 0 }, { line: "P1|b", seller: "A", branch: "X", units: 3, sales: 9, bills: 3, margin: null, legacy: 0 }, { line: "P1|b", seller: "B", branch: "X", units: 1, sales: 2, bills: 1, margin: null, legacy: 0 }], billsBranch: new Map(), billsLine: new Map() }, ectx());
  ok(near(pay(r, "A"), 12 * 80 + 500) && pay(r, "B") === 0 && near(pay(r, "Lead"), 200), "บาท/ชิ้นย้อนทั้งหมด (12×80) · เงินก้อนเมื่อถึง 3 บิล · ส่วนแบ่งเฉพาะรายการ B", r.payouts);
  // ไม่มีส่วนแบ่งแบบ % ของก้อน = คนขายได้ก้อนเต็ม (เงินก้อน/% ยอดเป็นของเพิ่ม)
  r = computePlan(plan({ splits: [{ line: null, role: "person", person: { k: "Z", n: "Z" }, share: "fixed", value: 300 }] }), facts([["l1", "A", "X", 1, 1000]]), ectx());
  ok(near(pay(r, "A"), 10) && near(pay(r, "Z"), 300), "มีแค่โบนัสบุคคล → คนขายยังได้ก้อน 100%", r.payouts);
  // ปัดเศษ 2 ตำแหน่งต่อแถว
  r = computePlan(plan({ lines: [line({ tiers: [{ min: 0, rate: 3.333 }] })] }), facts([["l1", "A", "X", 1, 1000.005]]), ectx());
  ok(r.payouts[0].amount === 33.33, "ปัดเศษ 2 ตำแหน่ง", r.payouts);
}

async function dbTests() {
  console.log("② ฐานข้อมูลแยก (PGlite)");
  const t0 = Date.now();
  const db = new PGlite({ extensions: { pgcrypto, "uuid-ossp": uuid_ossp, pg_trgm, fuzzystrmatch } });
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create function auth.uid() returns uuid language sql as 'select null::uuid';create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create schema extensions;`);
  await db.exec("create extension pgcrypto with schema extensions");
  const dir = "../supabase/migrations";
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    if (f.startsWith("0033_")) await db.exec("alter type employee_role add value if not exists 'owner'");
    // 0151 เรียก procedure ที่ commit เอง (ใช้ได้เฉพาะนอก transaction) — ข้ามในฐานข้อมูลทดสอบ
    try { await db.exec(fs.readFileSync(`${dir}/${f}`, "utf8").replace(/^call public\.legacy_crm_bills_backfill\(\);$/m, "")); } catch (e) { ok(false, `migration ${f}`, (e as Error).message); return; }
  }
  console.log(`  (migrations ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  const U = (n: number) => `00000000-0000-4000-8000-${String(9700 + n).padStart(12, "0")}`;
  const BRAND = U(1), CAT = U(2), B1 = U(3), B2 = U(4), PC1 = U(5), PC2 = U(6), MGR = U(7), PA = U(10), PB = U(11), PS = U(12), CUST = U(13), ACT = U(8);
  await db.query("insert into brands(id,code,name) values($1,'CMP','CMP Brand')", [BRAND]);
  await db.query("insert into categories(id,name_th) values($1,'หมวดทดสอบ')", [CAT]);
  await db.query("insert into branches(id,code,name,name_th,brand_id) values($1,'CP1','CP1','CP1',$3),($2,'CP2','CP2','CP2',$3)", [B1, B2, BRAND]);
  await db.query("insert into employees(id,employee_code,first_name,role,home_branch_id,email) values($1,'CP1','PC1','staff',$4,'pc1@test.invalid'),($2,'CP2','PC2','staff',$4,'pc2@test.invalid'),($3,'CPM','MGR','manager',$4,'mgr@test.invalid'),($5,'CPA','Actor','manager',$4,null)", [PC1, PC2, MGR, B1, ACT]);
  await db.query("insert into products(id,sku,name_th,price,cost,brand_id,category_id) values($1,'CP-A','A',1000,500,$4,$5),($2,'CP-B','B',200,100,$4,$5),($3,'CP-S','S',300,100,$4,null)", [PA, PB, PS, BRAND, CAT]);
  await db.query("insert into customers(id,full_name,phone) values($1,'ลูกค้าทดสอบ','0800000000')", [CUST]).catch(async () => db.query("insert into customers(id,name,phone) values($1,'ลูกค้าทดสอบ','0800000000')", [CUST]));
  let seq = 0;
  const now = Date.now();
  const bill = async (o: { branch?: string; sp?: string; lines: { p: string; qty: number; price: number; gift?: boolean; returned?: number; sp?: string; disc?: number }[]; billDisc?: number; status?: string; at?: Date; channel?: string; cust?: string | null }) => {
    const id = U(100 + ++seq), sub = o.lines.filter((l) => !l.gift).reduce((s, l) => s + l.qty * l.price - (l.disc ?? 0), 0), billDisc = o.billDisc ?? 0;
    await db.query(`insert into orders(id,client_uuid,order_no,branch_id,cashier_id,salesperson_id,status,channel,subtotal,discount_total,grand_total,vat_amount,created_at,customer_id) values($1,$1,$2,$3,$4,$4,$5,$6,$7,$8,$9,0,$10,$11)`,
      [id, `CP-${seq}`, o.branch ?? B1, o.sp ?? PC1, o.status ?? "completed", o.channel ?? "offline", sub, billDisc, sub - billDisc, (o.at ?? new Date(now - 2 * 86400000)).toISOString(), o.cust ?? null]);
    let k = 0;
    for (const l of o.lines) await db.query(`insert into order_items(id,order_id,product_id,sku,name,qty,unit_price,line_total,is_gift,returned_qty,salesperson_id,discount_amount,unit_cost) values($1,$2,$3,'x','x',$4,$5,$6,$7,$8,$9,$10,$11)`,
      [U(5000 + seq * 10 + ++k), id, l.p, l.qty, l.price, l.gift ? 0 : l.qty * l.price - (l.disc ?? 0), !!l.gift, l.returned ?? 0, l.sp ?? null, l.disc ?? 0, l.p === PA ? 500 : l.p === PB ? 100 : 100]);
  };
  const from = new Date(now - 10 * 86400000).toISOString(), to = new Date(now + 86400000).toISOString();
  const save = async (r: Record<string, unknown>) => (await db.query<{ r: Record<string, unknown> }>("select pos_save_commission_rule($1,$2) r", [ACT, JSON.stringify(r)])).rows[0].r;
  const win = { starts_at: from, ends_at: to };
  const rules = [
    await save({ name: "SKU A", scope: "sku", product_ids: [PA], branch_ids: [B1], basis: "units", calc: "per_unit", tiers: [{ min: 1, rate: 50 }, { min: 5, rate: 80 }], ...win }),
    await save({ name: "หมวด", scope: "category", brand_id: BRAND, category_id: CAT, basis: "sales", calc: "percent", tiers: [{ min: 0, rate: 2 }, { min: 1000, rate: 5 }], ...win }),
    await save({ name: "ทีมสาขา S", scope: "sku", product_ids: [PS], basis: "units", calc: "per_unit", tier_scope: "branch", tiers: [{ min: 1, rate: 20 }, { min: 4, rate: 100 }], ...win }),
    await save({ name: "แบรนด์", scope: "brand", brand_id: BRAND, basis: "sales", calc: "percent", tiers: [{ min: 500, rate: 1.25 }], ...win }),
  ];
  await bill({ lines: [{ p: PA, qty: 3, price: 1000 }] });
  await bill({ lines: [{ p: PA, qty: 2, price: 1000, returned: 1 }, { p: PA, qty: 1, price: 0, gift: true }] });
  await bill({ branch: B2, lines: [{ p: PA, qty: 10, price: 1000 }] });
  await bill({ sp: PC2, lines: [{ p: PB, qty: 5, price: 200 }, { p: PA, qty: 1, price: 1000 }], billDisc: 200 });
  await bill({ sp: PC1, lines: [{ p: PB, qty: 1, price: 200, sp: PC2 }] });
  await bill({ sp: PC2, status: "voided", lines: [{ p: PB, qty: 50, price: 200 }] });
  await bill({ branch: B2, sp: PC1, lines: [{ p: PS, qty: 2, price: 300 }] });
  await bill({ branch: B2, sp: PC2, lines: [{ p: PS, qty: 2, price: 300 }] });
  await bill({ branch: B1, sp: PC1, lines: [{ p: PS, qty: 1, price: 333.33 }], billDisc: 0.01 });
  await bill({ branch: B1, sp: PC2, channel: "online_shopee", cust: CUST, lines: [{ p: PB, qty: 3, price: 199.99, disc: 9.99 }] });
  // กฎเดิม vs ตัวคิดใหม่
  const rep = (await db.query<Record<string, unknown>>("select * from pos_commission_report($1,$2,null)", [from, to])).rows;
  const ruleRows = (await db.query<Record<string, unknown>>("select * from pos_commission_rules")).rows as unknown as Parameters<typeof legacyRulesToPlan>[0];
  const { plan: lp, factLines } = legacyRulesToPlan(ruleRows.map((x) => ({ ...x, starts_at: new Date(x.starts_at).toISOString(), ends_at: new Date(x.ends_at).toISOString(), created_at: new Date(x.created_at as string).toISOString() })));
  const fx = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify(factLines), from, to])).rows[0].f);
  const res = computePlan(lp, fx, { staff: [], sellerName: (k) => k, sellerPerson: (k) => k.slice(2), branchName: (x) => x ?? "" });
  const a = new Map(rep.map((x) => [`${x.rule_id}|${x.employee_id}|${x.branch_id ?? ""}`, Number(x.commission)]));
  const bMap = new Map(res.payouts.map((p) => [`${p.line}|${p.person}|${p.unit.startsWith("b:") ? p.branch ?? "" : ""}`, p.amount]));
  const diffs = [...new Set([...a.keys(), ...bMap.keys()])].filter((k) => (a.get(k) ?? 0) !== (bMap.get(k) ?? 0)).map((k) => ({ k, old: a.get(k) ?? 0, new: bMap.get(k) ?? 0 }));
  ok(rep.length >= 6 && diffs.length === 0, `กฎเดิม 0082/0083 ${rep.length} แถว → ตัวคิดใหม่ได้เท่ากันทุกบาท (ขั้นย้อนหลัง · บาท/ชิ้น vs % · สาขามีสิทธิ์ · คืน/แถม/ยกเลิก · ส่วนลดท้ายบิล · คนขายรายบรรทัด · เจาะจงสุดชนะ · ขั้นทั้งสาขา)`, diffs);
  ok(Math.abs(rep.reduce((s, x) => s + Number(x.commission), 0) - res.total) < 0.005, `ยอดรวมเท่ากัน ฿${res.total}`);
  void rules;
  // แผนใหม่: เงื่อนไข
  const base = { code: "TP1", name: "Test", brand_id: BRAND, period_type: "custom" as const, starts_at: from, ends_at: to, status: "active" as const, owner_key: "mgr@test.invalid", owner_name: "MGR", approvers: [], branch_ids: [], include_legacy: false, splits: [] };
  const mk = (o: Partial<PlanLine>) => line({ brand_id: BRAND, tiers: [{ min: 0, rate: 1 }], ...o });
  const tp: Plan = { ...base, lines: [mk({ key: "minp", name: "minp", min_price: 250 }), mk({ key: "nodisc", name: "nodisc", no_discount: true }), mk({ key: "online", name: "online", channel: "online" }), mk({ key: "newc", name: "newc", new_cust: true }), mk({ key: "keepret", name: "keepret", deduct_returns: false })] };
  // แต่ละรายการแยกแผน (ไม่ให้เจาะจงสุดชนะกันเอง)
  const lines = tp.lines.flatMap((l) => factLinesOf({ ...tp, code: `T-${l.key}`, lines: [l] }));
  const f2 = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify(lines), from, to])).rows[0].f);
  const tot = (k: string, field: "sales" | "units" = "units") => f2.rows.filter((r) => r.line === `T-${k}|${k}`).reduce((s, r) => s + r[field], 0);
  ok(tot("minp") === 3 + 1 + 10 + 1 + 2 + 2 + 1, "ราคาขั้นต่ำ 250: ไม่นับ B (200) · นับ A/S", { u: tot("minp") });
  ok(tot("nodisc") === 14 + 1 + 4, "ไม่นับที่มีส่วนลด: ตัดบิลลดท้ายบิล (B×5+A · S ลด 0.01) · บรรทัดลด (B×3)", { u: tot("nodisc") });
  ok(tot("online") === 3 && tot("newc") === 3, "ช่องทางออนไลน์ = บิล Shopee เท่านั้น · ลูกค้าใหม่ = บิลแรกของลูกค้า", { o: tot("online"), n: tot("newc") });
  ok(tot("keepret") === 30, "ไม่หักของคืน: นับชิ้นที่คืนด้วย (29 + 1)", { k: tot("keepret") });
  // ยอด Lark + จับคู่คนขาย
  await db.query("insert into legacy_sales_lines(line_id,channel,sale_date,branch_id,product_id,brand_id,qty,amount,discount,status,salesperson_name,sku_code) values('LG1','store',$1,$2,$3,$4,2,2000,0,'normal','Som Lark','CP-A'),('LG2','store',$1,$2,null,null,1,700,0,'normal','unknown guy','ZZ')", [new Date(now - 3 * 86400000).toISOString().slice(0, 10), B1, PA, BRAND]);
  await db.query("insert into dv_salesperson_map(name_key,sample_name,employee_id,matched_by) values('som lark','Som Lark',$1,'manual')", [PC2]);
  const lgLines = factLinesOf({ ...base, code: "LG", include_legacy: true, lines: [mk({ key: "all", name: "all" })] });
  const f3 = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify(lgLines), from, to])).rows[0].f);
  const lgPc2 = f3.rows.filter((r) => r.seller === `e:${PC2}`).reduce((s, r) => s + r.legacy, 0), unk = f3.rows.find((r) => r.seller === "n:unknown guy");
  ok(lgPc2 === 2000 && unk?.sales === 700, "ยอด Lark: คนขายที่จับคู่แล้วนับให้พนักงาน · ไม่มีแบรนด์ = แบรนด์หลักของสาขา · ยังไม่จับคู่ = ชื่อในระบบเดิม", { lgPc2, unk });
  const noLg = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify(factLinesOf({ ...base, code: "LG", lines: [mk({ key: "all", name: "all" })] })), from, to])).rows[0].f);
  ok(noLg.rows.every((r) => r.legacy === 0), "ปิด “นับยอด Lark” = ไม่มียอดระบบเดิม");
  await db.query("update branches set pos_go_live_date = $1 where id = $2", [new Date(now - 5 * 86400000).toISOString().slice(0, 10), B1]);
  const f4 = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify(lgLines), from, to])).rows[0].f);
  ok(f4.rows.every((r) => r.legacy === 0), "สาขาเปิด POS แล้ว → ไม่นับยอด Lark ซ้ำ");
  // เจาะจงสุดชนะในแผนเดียว · ต่างแผนนับซ้อน
  const two: Plan = { ...base, code: "SPEC", lines: [mk({ key: "brand", name: "brand" }), mk({ key: "sku", name: "sku", scope: "sku", product_ids: [PA] })] };
  const f5 = parseFacts((await db.query<{ f: unknown }>("select pos_commission_facts($1,$2,$3) f", [JSON.stringify([...factLinesOf(two), ...factLinesOf({ ...two, code: "OTHER", lines: [mk({ key: "brand", name: "brand" })] })]), from, to])).rows[0].f);
  const u = (k: string) => f5.rows.filter((r) => r.line === k).reduce((s, r) => s + r.units, 0);
  ok(u("SPEC|sku") === 15 && u("SPEC|brand") === 14 && u("OTHER|brand") === 29, "ในแผนเดียว A เข้ารายการ SKU เท่านั้น · อีกแผนนับซ้อนได้ทั้งหมด", { s: u("SPEC|sku"), b: u("SPEC|brand"), o: u("OTHER|brand") });

  // นำไปใช้ / รุ่น / ย้อน
  const pj = (o: Record<string, unknown> = {}) => ({ code: "TEST-CP1", name: "[TEST] แผนทดสอบ", brand_id: BRAND, period_type: "monthly", starts_at: "2026-12-01T00:00:00+07:00", ends_at: "2027-01-01T00:00:00+07:00", status: "active", owner_key: "mgr@test.invalid", owner_name: "MGR", approvers: [], branch_ids: [B1], include_legacy: true, lines: [mk({ key: "x", name: "X" })], splits: [], note: null, ...o });
  const apply = async (plans: unknown[]) => (await db.query<{ r: { batch_id: string | null; items: { code: string; from_version: number | null; to_version: number }[]; unchanged: string[] } }>("select pos_commission_apply($1,'k','Actor',null,null,$2,'ทดสอบ') r", [ACT, JSON.stringify(plans)])).rows[0].r;
  const r1 = await apply([pj()]);
  ok(r1.batch_id && r1.items[0].to_version === 1 && r1.items[0].from_version === null, "นำไปใช้ครั้งแรก = รุ่น 1", r1);
  const r2 = await apply([pj()]);
  ok(r2.batch_id === null && r2.unchanged[0] === "TEST-CP1", "เนื้อหาเท่าเดิม = ไม่สร้างรุ่นใหม่", r2);
  const r3 = await apply([pj({ name: "[TEST] แผนทดสอบ แก้", expect_version: 1, lines: [mk({ key: "x", name: "X", tiers: [{ min: 0, rate: 2 }] })] })]);
  ok(r3.items[0].from_version === 1 && r3.items[0].to_version === 2, "แก้ = รุ่น 2 (รุ่น 1 เก็บไว้)", r3);
  let conflict = ""; try { await apply([pj({ name: "ชน", expect_version: 1 })]); } catch (e) { conflict = (e as Error).message; }
  ok(conflict.includes("commission_version_conflict"), "ชีตเปิดจากรุ่น 1 แต่ระบบเป็นรุ่น 2 = ชนกัน (ไม่ทับงานคนอื่น)", conflict);
  const vers = (await db.query<{ version: number; is_current: boolean; name: string }>("select version,is_current,name from pos_commission_plans where code='TEST-CP1' order by version")).rows;
  ok(vers.length === 2 && !vers[0].is_current && vers[1].is_current, "รุ่นปัจจุบันมีได้ 1 รุ่น", vers);
  const rs = (await db.query<{ r: Record<string, unknown> }>("select pos_commission_restore('TEST-CP1',1,2,null,$1,'k','Actor',null) r", [ACT])).rows[0].r;
  const cur = (await db.query<{ version: number; name: string }>("select version,name from pos_commission_plans where code='TEST-CP1' and is_current")).rows[0];
  ok(rs.version === 3 && cur.name === "[TEST] แผนทดสอบ", "ย้อนเป็นรุ่น 1 = รุ่น 3 ที่เนื้อหาเท่ารุ่น 1", { rs, cur });
  const st = (await db.query<{ r: Record<string, unknown> }>("select pos_commission_restore('TEST-CP1',null,3,'closed',$1,'k','Actor','ปิดรอบ') r", [ACT])).rows[0].r;
  ok(st.version === 4, "เปลี่ยนสถานะ = รุ่นใหม่ (มีประวัติ)", st);
  const r4 = await apply([pj({ code: "TEST-CP2", name: "[TEST] ใหม่" }), pj({ name: "[TEST] แก้รอบ 2", status: "active" })]);
  const rv = (await db.query<{ r: { done: unknown[]; skipped: unknown[] } }>("select pos_commission_revert_batch($1,$2,'k','Actor') r", [r4.batch_id, ACT])).rows[0].r;
  const after = (await db.query<{ code: string; status: string; name: string; version: number }>("select code,status,name,version from pos_commission_plans where is_current and code like 'TEST-%' order by code")).rows;
  ok(rv.done.length === 2 && after[0].name === "[TEST] แผนทดสอบ" && after[0].status === "closed" && after[1].status === "cancelled", "ย้อนทั้งชุด: แผนเดิมกลับรุ่นก่อน · แผนใหม่ในชุด = ยกเลิก", { rv, after });
  let twice = ""; try { await db.query("select pos_commission_revert_batch($1,$2,'k','Actor')", [r4.batch_id, ACT]); } catch (e) { twice = (e as Error).message; }
  ok(twice.includes("commission_batch_reverted"), "ย้อนชุดเดิมซ้ำไม่ได้");
  const au = (await db.query<{ n: number }>("select count(*)::int n from audit_logs where ref_table='pos_commission_plans'")).rows[0].n;
  ok(au >= 7, `ทุกรุ่นมี audit_logs (${au})`);
  let dup = ""; try { await apply([pj({ code: "TEST-D" }), pj({ code: "test-d" })]); } catch (e) { dup = (e as Error).message; }
  ok(dup.includes("duplicate_code"), "รหัสแผนซ้ำในชุดเดียว (ไม่สนตัวพิมพ์) = ปฏิเสธ");
  // ที่มาของราคาล่าสุดต่อแบรนด์ (ป้าย "ข้อมูลล่าสุดจาก")
  await db.query("insert into pos_price_batches(id,kind,title,status,created_by) values($1,'import','[TEST] ราคา ธ.ค.','applied',$2)", [U(900), ACT]).catch(() => undefined);
  const hasBatch = (await db.query<{ n: number }>("select count(*)::int n from pos_price_batches where id=$1", [U(900)])).rows[0].n;
  await db.query("insert into pos_price_events(kind,product_ids,batch_id,actor_id,at,after) values('list_price',$1,$2,$3,now(),'{}')", [[PA], hasBatch ? U(900) : null, ACT]);
  const prov = (await db.query<{ p: { brand_id: string; ver: number; actor_name: string; batch: { title: string } | null }[] }>("select pos_price_provenance($1) p", [[BRAND]])).rows[0].p;
  ok(prov.length === 1 && prov[0].brand_id === BRAND && prov[0].actor_name === "Actor" && (!hasBatch || (prov[0].batch?.title === "[TEST] ราคา ธ.ค." && prov[0].ver >= 1)), "ที่มาของราคาล่าสุด: ชุดนำเข้า · ใคร · ชุดที่เท่าไร ของแบรนด์", prov);
  await db.exec("set role anon");
  let denied = ""; try { await db.query("select pos_commission_facts('[]'::jsonb, now(), now())"); } catch (e) { denied = (e as Error).message; }
  let denied2 = ""; try { await db.query("select * from pos_commission_plans"); } catch (e) { denied2 = (e as Error).message; }
  await db.exec("reset role");
  ok(denied.includes("permission denied") && denied2.includes("permission denied"), "anon เรียกฟังก์ชัน/อ่านตารางแผนไม่ได้");
  await db.close();
}

function sheetTests() {
  console.log("③ ชีตแม่แบบ: ตัวตรวจ + ไปกลับ + กันแก้");
  const t = templateById("commission")!;
  ok(t && t.parts?.length === 2 && t.apply?.target === "commission", "แม่แบบ commission มี 3 ชีต + ปลายทางนำไปใช้");
  const ctx: CommissionCtx = {
    today: "2026-12-09", brands: [{ id: "BR1", name: "Dreame" }], brandsOutside: [{ id: "BR2", name: "Other" }], categories: [{ id: "C1", name: "หุ่นยนต์ดูดฝุ่น" }],
    products: [{ id: "P1", sku: "X40-ULTRA", name_th: "X40", brand_id: "BR1", category_id: "C1" }, { id: "P2", sku: "L10S", name_th: "L10s", brand_id: "BR1", category_id: "C1" }],
    branches: [{ id: "S1", code: "DRM1", name: "Dreame 1", brand_id: "BR1" }, { id: "S2", code: "DRM2", name: "Dreame 2", brand_id: "BR1" }], branchesOutside: [{ id: "S9", code: "ZZ9", name: "Z", brand_id: "BR2" }],
    people: [{ key: "boss@x", name: "Boss", branches: ["S1"], role: "manager", active: true }, { key: "far@x", name: "Far Away", branches: ["S9"], role: "staff", active: true }],
    existing: [{ code: "DRM-OLD", version: 2, name: "เดิม", brand_id: "BR1", starts_at: "2026-12-01T00:00:00+07:00", ends_at: "2027-01-01T00:00:00+07:00", status: "active", lines: [line({ brand_id: "BR1" })] }],
    costOk: () => false,
  };
  const P = [
    { code: "DRM-12", name: "Dreame ธ.ค.", brand: "Dreame", period: "monthly", start: "2026-12-01", status: "active", owner: [{ k: "boss@x", n: "Boss" }], branches: "DRM1" },
    { code: "NOOWN", name: "ไม่มีผู้รับผิดชอบ", brand: "Dreame", start: "2026-12-01" },
    { code: "OUT", name: "นอกสิทธิ์", brand: "Other", start: "2026-12-01", owner: "Boss" },
    { code: "BE", name: "ปีผิด", brand: "Dreame", start: "1483-12-01", owner: [{ k: "boss@x", n: "Boss" }] },
  ];
  const T = [
    { plan: "DRM-12", line: "X40", scope: "sku", skus: "X40-ULTRA, X40 ULTRA2, X40 ULTRA", target: 100000, t1_min: 100, t1_rate: 3, t2_min: 90, t2_rate: 4 },
    { plan: "DRM-12", line: "ทั้งแบรนด์", target: 500000, t1_min: 100, t1_rate: 60, metric: "margin" },
    { plan: "NOPE", line: "x", t1_min: 0, t1_rate: 1 },
    { plan: "NOOWN", line: "a", t1_min: 0, t1_rate: 1 },
    { plan: "DRM-12", line: "ซ้ำแบรนด์", t1_min: 0, t1_rate: 1 },
  ];
  const S = [
    { plan: "DRM-12", line: "X40", role: "seller", value: 80 }, { plan: "DRM-12", line: "X40", role: "manager", value: 30 },
    { plan: "DRM-12", line: "ทั้งแบรนด์", role: "seller", value: 70 },
    { plan: "DRM-12", role: "person", person: [{ k: "far@x", n: "Far Away" }], share: "fixed", value: 500 },
    { plan: "DRM-12", line: "ไม่มีจริง", role: "seller", value: 10 }, { plan: "DRM-12", role: "person", value: 5 },
  ];
  const sh0 = templateSheetWithRows(t, P, "th").sheet;
  const wb = { sheets: [sh0, ...templatePartSheets(t, { targets: T, splits: S }, "th")] } as unknown as Workbook;
  const b = newBinding(t, sh0.name);
  const v = validateAgainstTemplate(wb, t, b);
  ok(v.structureOk && wb.sheets.length === 3, "สร้างไฟล์ 3 ชีต หัวตารางถูกทุกชีต", v.issues.filter((i) => i.code === "header"));
  const a = analyzeCommission(wb, t, b, ctx);
  const has = (code: string, sheet?: string) => a.issues.some((i) => i.code === code && (!sheet || i.sheet === sheet));
  const checks: [string, string][] = [["tier_order", "ขั้นไม่เรียง (90 < 100)"], ["split_over_100", "ส่วนแบ่ง X40 รวม 110% (ผิด)"], ["split_under_100", "ส่วนแบ่งทั้งแบรนด์ 70% (เตือน)"], ["owner_required", "ไม่มีผู้รับผิดชอบ"],
    ["brand_outside", "แบรนด์นอกสิทธิ์"], ["year_be_ce", "ปี 2569 (พ.ศ.)"], ["sku_unknown", "SKU ไม่พบ + เสนอใกล้สุด"], ["plan_unknown", "อ้างรหัสแผนที่ไม่มี"], ["line_unknown", "อ้างรายการที่ไม่มี"],
    ["person_required", "บทบาทบุคคลไม่ระบุคน"], ["person_outside", "คนนอกสาขาของแผน"], ["rate_suspicious", "% ของยอด > 50 น่าสงสัย"], ["margin_no_cost", "กำไรขั้นต้นต้องมีสิทธิ์ต้นทุน"], ["plan_competing", "แผนใช้งานซ้อนกับแผนใช้งานในระบบ (แบรนด์+ช่วง+สินค้า) = ห้าม (แหล่งตัวเลขเดียว)"], ["person_by_name", "ชื่อพิมพ์เองผูกคนให้อัตโนมัติ"], ["line_shadowed", "รายการขอบเขตเดียวกันในแผนเดียว (แถวล่างไม่ได้ยอด)"], ["fixed_per_line", "เงินก้อนไม่ระบุรายการ = จ่ายต่อรายการ"]];
  for (const [c, m] of checks) ok(has(c), m, a.issues.filter((i) => i.code === c).map((i) => i.msg.th));
  const skuFix = a.issues.find((i) => i.code === "sku_unknown" && i.fixes?.length)?.fixes?.[0];
  ok(skuFix && JSON.stringify(skuFix.set).includes("X40-ULTRA"), "คำแก้ SKU ใกล้สุดกดได้", skuFix);
  ok(a.issues.find((i) => i.code === "year_be_ce")?.fixes?.[0]?.label.th.includes("2026"), "คำแก้ปี พ.ศ. → ค.ศ.");
  // ไปกลับ: แผนสมบูรณ์ → ชีต → แผน
  const good: Plan = { code: "RT-1", name: "ไปกลับ", brand_id: "BR1", period_type: "quarterly", starts_at: "2027-01-01T00:00:00+07:00", ends_at: "2027-04-01T00:00:00+07:00", status: "draft", owner_key: "boss@x", owner_name: "Boss", approvers: [{ k: "boss@x", n: "Boss" }], branch_ids: ["S1", "S2"], include_legacy: false,
    lines: [line({ key: "x40", name: "X40", scope: "sku", brand_id: "BR1", product_ids: ["P1", "P2"], target: 50, metric: "units", credit: "branch", tier_on: "pct", pay: "per_unit", tiers: [{ min: 80, rate: 100 }, { min: 100, rate: 150 }], min_price: 9990, no_discount: true, deduct_returns: false, channel: "offline", new_cust: true, branch_ids: ["S1"], note: "n" }), line({ key: "หมวด", name: "หมวด", scope: "category", brand_id: "BR1", category_id: "C1", tiers: [{ min: 0, rate: 1.5 }], note: null })],
    splits: [{ line: "x40", role: "seller", person: null, share: "pool_pct", value: 85, stake: "คนขาย", note: null }, { line: "x40", role: "manager", person: { k: "boss@x", n: "Boss" }, share: "pool_pct", value: 15, stake: "ดูแลสาขา", note: null }, { line: null, role: "person", person: { k: "boss@x", n: "Boss" }, share: "fixed", value: 300, stake: null, note: "โบนัส" }], note: null };
  const rows = planToRows([good], { brand: () => "Dreame", category: () => "หุ่นยนต์ดูดฝุ่น", sku: (id) => (id === "P1" ? "X40-ULTRA" : "L10S"), branch: (id) => (id === "S1" ? "DRM1" : "DRM2") });
  const s1 = templateSheetWithRows(t, rows.P, "en").sheet;
  const wb2 = { sheets: [s1, ...templatePartSheets(t, { targets: rows.T, splits: rows.S }, "en")] } as unknown as Workbook;
  const a2 = analyzeCommission(wb2, t, newBinding(t, s1.name), { ...ctx, existing: [] });
  const back = applicablePlans(a2)[0];
  const strip = (p: Plan) => JSON.stringify({ ...p, lines: p.lines.map((l) => ({ ...l, brand_id: "BR1" })), version: undefined });
  const sb2 = back ? strip({ ...back, expect_version: undefined, row: undefined, existing: undefined } as unknown as Plan) : "", sg = strip(good);
  ok(back && a2.issues.filter((i) => i.level === "error").length === 0 && sb2 === sg, "แผน → ชีต (ภาษาอังกฤษ) → แผน ได้ค่าเดิมทุกช่อง", { errs: a2.issues.filter((i) => i.level === "error").map((i) => i.msg.en), at: [...sb2].findIndex((ch, i) => ch !== sg[i]), a: sb2.slice([...sb2].findIndex((ch, i) => ch !== sg[i]) - 60, [...sb2].findIndex((ch, i) => ch !== sg[i]) + 80), b: sg.slice([...sb2].findIndex((ch, i) => ch !== sg[i]) - 60, [...sb2].findIndex((ch, i) => ch !== sg[i]) + 80) });
  // กันแก้หัวตาราง/ลบชีตส่วน
  const g = templateGuard(t, newBinding(t, sh0.name));
  ok(g({ t: "sheet_del", name: "ส่วนแบ่ง" } as never, wb) === "template_sheet_locked" && g({ t: "cell", s: "เป้าและขั้น", a: "A1", v: { v: "อื่น" }, b: null } as never, wb) === "template_header_locked" && g({ t: "cell", s: "เป้าและขั้น", a: "B5", v: { v: "ok" }, b: null } as never, wb) === null, "ชีตส่วนลบ/เปลี่ยนหัวตารางไม่ได้ · แก้ข้อมูลได้");
}

async function realTests() {
  console.log("④ ระบบจริง (อ่านอย่างเดียว)");
  // กฎเดิม 0082 บนบิลจริงทั้งหมด (สร้างกฎในธุรกรรมที่ย้อนกลับ ROLLBACK — ไม่มีอะไรค้าง) → ตัวคิดใหม่เท่ากันทุกบาท
  {
    const { execFileSync } = await import("node:child_process");
    const psql = (sql: string) => execFileSync("psql", [process.env.SUPABASE_DB_URL!, "-v", "ON_ERROR_STOP=1", "-At", "-q"], { input: sql, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const brands = psql("select string_agg(x::text, ',') from (select p.brand_id x, count(*) n from order_items i join orders o on o.id=i.order_id join products p on p.id=i.product_id where o.status in ('completed','partially_refunded') and p.brand_id is not null group by 1 order by 2 desc limit 2) z;").trim().split(",");
    const cat = psql(`select p.category_id from order_items i join products p on p.id=i.product_id where p.brand_id='${brands[0]}' and p.category_id is not null limit 1;`).trim();
    const prod = psql(`select i.product_id from order_items i join products p on p.id=i.product_id where p.brand_id='${brands[0]}' limit 1;`).trim();
    const id = (n: number) => `00000000-0000-4000-8000-${String(9900 + n).padStart(12, "0")}`;
    const from = "2026-11-01T00:00:00+07:00", to = "2027-01-01T00:00:00+07:00";
    const rules = [
      { id: id(1), name: "[TEST] SKU", scope: "sku", brand_id: null, category_id: null, product_ids: [prod], branch_ids: [], basis: "units", calc: "per_unit", tier_scope: "employee", tiers: [{ min: 1, rate: 30 }, { min: 3, rate: 45 }], starts_at: from, ends_at: to, status: "active", created_at: "2026-12-01T00:00:00Z" },
      ...(cat ? [{ id: id(2), name: "[TEST] หมวด", scope: "category", brand_id: brands[0], category_id: cat, product_ids: [], branch_ids: [], basis: "sales", calc: "percent", tier_scope: "branch", tiers: [{ min: 0, rate: 1.5 }, { min: 20000, rate: 2.5 }], starts_at: from, ends_at: to, status: "active", created_at: "2026-12-02T00:00:00Z" }] : []),
      ...brands.map((b, i) => ({ id: id(3 + i), name: `[TEST] แบรนด์ ${i}`, scope: "brand", brand_id: b, category_id: null, product_ids: [], branch_ids: [], basis: "sales", calc: "percent", tier_scope: i ? "branch" : "employee", tiers: [{ min: 100, rate: 1 }, { min: 50000, rate: 3.333 }], starts_at: from, ends_at: to, status: "active", created_at: `2026-12-0${3 + i}T00:00:00Z` })),
    ];
    const { plan: lp, factLines } = legacyRulesToPlan(rules as Parameters<typeof legacyRulesToPlan>[0]);
    const q = (x: unknown) => `'${JSON.stringify(x).replace(/'/g, "''")}'`;
    const ins = rules.map((r) => `insert into pos_commission_rules(id,name,scope,brand_id,category_id,product_ids,branch_ids,basis,calc,tier_scope,tiers,starts_at,ends_at,status,created_at) values ('${r.id}','${r.name}','${r.scope}',${r.brand_id ? `'${r.brand_id}'` : "null"},${r.category_id ? `'${r.category_id}'` : "null"},array[${r.product_ids.map((x) => `'${x}'`).join(",")}]::uuid[],'{}','${r.basis}','${r.calc}','${r.tier_scope}',${q(r.tiers)}::jsonb,'${r.starts_at}','${r.ends_at}','active','${r.created_at}');`).join("\n");
    const raw = psql(`begin;\n${ins}\nselect coalesce(jsonb_agg(to_jsonb(r)),'[]') from pos_commission_report('${from}','${to}',null) r;\nselect pos_commission_facts(${q(factLines)}::jsonb,'${from}','${to}');\nrollback;`);
    const out = raw.split("\n").filter((x) => x.startsWith("[") || x.startsWith("{"));
    const rep = JSON.parse(out[0]) as { rule_id: string; employee_id: string; branch_id: string | null; commission: number }[];
    const res = computePlan(lp, parseFacts(JSON.parse(out[1])), { staff: [], sellerName: (k) => k, sellerPerson: (k) => k.slice(2), branchName: (x) => x ?? "" });
    const A = new Map(rep.map((x) => [`LEGACY-0082|${x.rule_id}|${x.employee_id}|${x.branch_id ?? ""}`, Number(x.commission)]));
    const B = new Map(res.payouts.map((p) => [`${"LEGACY-0082|" + p.line}|${p.person}|${p.unit.startsWith("b:") ? p.branch ?? "" : ""}`, p.amount]));
    const diffs = [...new Set([...A.keys(), ...B.keys()])].filter((k) => (A.get(k) ?? 0) !== (B.get(k) ?? 0));
    const left = psql(`select count(*) from pos_commission_rules where id in (${rules.map((r) => `'${r.id}'`).join(",")});`).trim();
    ok(rep.length > 0 && diffs.length === 0 && left === "0", `บิลจริง ${rep.length} แถว (กฎ 0082 ${rules.length} กฎ: SKU/หมวด/แบรนด์ · รายคน/ทั้งสาขา) → ตัวคิดใหม่เท่ากันทุกบาท ฿${res.total} · ย้อนกลับแล้วไม่มีกฎค้าง`, { diffs, rep: rep.slice(0, 3) });
  }
  const { createClient } = await import("@supabase/supabase-js");
  const { previewCommission } = await import("../src/lib/server/commission-preview");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const ALL = ["sheet.use", "sales.view", "commission.manage", "commission.view", "report.cost", "product.view"];
  const who = (name: string, o: { allow?: string[]; deny?: string[]; brands?: string[] } = {}) => { const ov: Record<string, string> = {}; for (const k of o.allow ?? ALL) ov[k] = "allow"; for (const k of o.deny ?? []) ov[k] = "deny"; return { email: `zz-comm-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: null, role: "staff", data_scope: o.brands ? "brand" : "company", branch_ids: [], brand_ids: o.brands ?? [], max_discount_percent: 0, permission_overrides: ov, field_access: {}, brand_access: {} } } as never; };
  const { data: br } = await sb.from("legacy_sales_lines").select("brand_id").gte("sale_date", "2026-11-01").lt("sale_date", "2026-12-01").not("brand_id", "is", null).limit(1000);
  const counts = new Map<string, number>(); for (const x of br ?? []) counts.set(String(x.brand_id), (counts.get(String(x.brand_id)) ?? 0) + 1);
  const brandId = [...counts].sort((a, z) => z[1] - a[1])[0]?.[0];
  const brand = (await sb.from("brands").select("id,name").eq("id", brandId).single()).data!;
  const t = templateById("commission")!;
  const P = [{ code: "TEST-SIM", name: "[TEST] จำลอง", brand: brand.name, period: "monthly", start: "2026-12-01", status: "active", owner: "ทดสอบ" }];
  const T = [{ plan: "TEST-SIM", line: "ทั้งแบรนด์", credit: "branch", target: 300000, t1_min: 80, t1_rate: 1, t2_min: 100, t2_rate: 1.5 }, { plan: "TEST-SIM", line: "กำไร", metric: "margin", t1_min: 0, t1_rate: 1 }];
  const S = [{ plan: "TEST-SIM", role: "seller", value: 90 }, { plan: "TEST-SIM", role: "manager", value: 10 }];
  const sh = templateSheetWithRows(t, P, "th").sheet;
  const wb = { sheets: [sh, ...templatePartSheets(t, { targets: T, splits: S }, "th")] } as unknown as Workbook;
  const t0 = Date.now();
  const pv = await previewCommission(sb, who("owner"), t, newBinding(t, sh.name), wb, "th", 1);
  const planRow = pv.rows.find((r) => r.sku === "TEST-SIM")!;
  ok(planRow && Number(planRow.cells.sim_sales.next) > 0 && Number(planRow.cells.sim_pay.next) > 0, `พรีวิวจำลองยอดจริง (${brand.name} · ${String((pv.context as { windows: Record<string, string> }).windows["TEST-SIM"])}): ยอด ฿${Number(planRow?.cells.sim_sales.next).toLocaleString()} → ค่าคอม ฿${Number(planRow?.cells.sim_pay.next).toLocaleString()} (${((Date.now() - t0) / 1000).toFixed(1)}s)`, planRow);
  ok(pv.rows.filter((r) => r.name?.includes("ค่าคอมโดยประมาณ")).length > 0, `รายคน ${pv.rows.filter((r) => r.name?.includes("ค่าคอมโดยประมาณ")).length} คน (ปัจจุบัน → หลังแก้)`);
  ok(pv.lint === undefined && pv.findings.every((f) => f.id !== "system_fail"), "ไม่มีข้อผิดของระบบ");
  const pvNo = await previewCommission(sb, who("nocost", { deny: ["report.cost"] }), t, newBinding(t, sh.name), wb, "th", 1);
  const nr = pvNo.rows.find((r) => r.sku === "TEST-SIM")!;
  ok(nr.cells.sim_pay.next == null && nr.status === "error" && nr.msgs.some((m) => m.code === "margin_no_cost") && !pvNo.applyable, "ไม่มีสิทธิ์ต้นทุน: แผนที่มีรายการกำไรขั้นต้น ซ่อนตัวเลขจำลอง + เป็นข้อผิด (นำไปใช้ไม่ได้)", nr);
  const other = (await sb.from("brands").select("id").neq("id", brandId).limit(1).single()).data!;
  const pvAcl = await previewCommission(sb, who("acl", { brands: [other.id] }), t, newBinding(t, sh.name), wb, "th", 1);
  ok(pvAcl.rows.find((r) => r.sku === "TEST-SIM")?.msgs.some((m) => m.code === "brand_outside"), "ถูกจำกัดแบรนด์: แบรนด์นอกสิทธิ์ = ข้อผิด ไม่มีตัวเลขยอดหลุด", pvAcl.rows[0]);
  ok(pvAcl.rows.every((r) => r.cells.sim_sales?.next == null), "ไม่มียอดของแบรนด์นอกสิทธิ์ในผลพรีวิว");
}

async function aclTests() {
  console.log("⑤ สิทธิ์รายแบรนด์ (ผู้ใช้สมมติ · ไม่สร้างพนักงาน)");
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { commissionBrands, commissionManageBrands, canManageBrand, currentPlans, commissionCtx } = await import("../src/lib/server/commission");
  const { brandsFor } = await import("../src/lib/server/cost-access");
  const { permAnyBrand } = await import("../src/lib/sso/access");
  const { setterVia } = await import("../src/lib/server/brand-setters");
  const { data: bs } = await sb.from("brands").select("id,name").order("name").limit(2);
  const [A, B] = bs!;
  const mk = (name: string, ov: Record<string, string>, ba: Record<string, unknown> = {}) => ({ email: `zz-acl-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: null, role: "staff", data_scope: "brand", branch_ids: [], brand_ids: [A.id, B.id], max_discount_percent: 0, permission_overrides: ov, field_access: {}, brand_access: ba } } as never);
  const mgrA = mk("mgr-a", { "sales.view": "allow", "commission.view": "allow", "commission.manage": "allow", "price.list": "allow" }, { [B.id]: { perms: { "commission.manage": "deny", "price.list": "deny" } } });
  const onlyA = mk("only-a", { "sales.view": "allow" }, { [A.id]: { perms: { "commission.manage": "allow", "price.period": "allow" } } });
  const viewer = mk("viewer", { "sales.view": "allow", "commission.view": "allow" });
  const none = mk("none", { "sales.view": "allow" });
  const has = (l: string[] | null, id: string) => l === null || l.includes(id);
  ok(has(await commissionManageBrands(mgrA), A.id) && !has(await commissionManageBrands(mgrA), B.id) && has(await commissionBrands(mgrA), B.id), `ผู้ตั้งค่าแบรนด์ ${A.name} (ปิดเฉพาะ ${B.name}): ตั้งได้เฉพาะ A · ยังดูแผน B ได้`);
  ok(await canManageBrand(mgrA, A.id) && !(await canManageBrand(mgrA, B.id)), "นำไปใช้/ย้อน: แบรนด์ A ผ่าน · แบรนด์ B ถูกปฏิเสธ (ตรวจรายแผน)");
  ok(permAnyBrand((onlyA as { email: string }).email, (onlyA as { authz: never }).authz, "commission.manage") && await canManageBrand(onlyA, A.id) && !(await canManageBrand(onlyA, B.id)), "ให้สิทธิ์เฉพาะแบรนด์ (ไม่มีสิทธิ์หลัก) → ตั้งค่าคอมได้เฉพาะแบรนด์นั้น");
  const pl = await brandsFor(mgrA, "price.list"), pp = await brandsFor(onlyA, "price.period"), pl2 = await brandsFor(onlyA, "price.list");
  ok(has(pl, A.id) && !has(pl, B.id) && has(pp, A.id) && !has(pp, B.id) && !has(pl2, A.id), "ราคา: ตั้งราคาหลักได้เฉพาะ A · ราคาช่วงเวลาเฉพาะแบรนด์ที่เปิด · ไม่มีสิทธิ์ = ไม่มีแบรนด์ (route ตรวจรายแถวด้วยชุดเดียวกัน)");
  ok(!(await canManageBrand(viewer, A.id)) && has(await commissionBrands(viewer), A.id), "ผู้ดูอย่างเดียว: เห็นแผน แต่นำไปใช้/ย้อนไม่ได้");
  const nb = await commissionBrands(none);
  ok(Array.isArray(nb) && nb.length === 0 && (await currentPlans(sb, none)).length === 0, "ไม่มีสิทธิ์ค่าคอม: ไม่เห็นแผนเลย (แท็บ/เมนูซ่อนด้วยสิทธิ์เดียวกัน)");
  ok(await setterVia((mgrA as { email: string }).email, (mgrA as { authz: never }).authz, A.id, "commission.manage") === "role" && await setterVia((onlyA as { email: string }).email, (onlyA as { authz: never }).authz, A.id, "commission.manage") === "brand" && await setterVia((mgrA as { email: string }).email, (mgrA as { authz: never }).authz, B.id, "commission.manage") === null, "รายชื่อผู้ตั้งค่า: บอกได้ว่ามาจากสิทธิ์หลักหรือเปิดเฉพาะแบรนด์ · แบรนด์ที่ถูกปิดไม่แสดง");
  // ชีตแผนของแบรนด์ B โดยผู้ตั้งค่าแบรนด์ A → แบรนด์นอกสิทธิ์
  const ctx = await commissionCtx(sb, mgrA);
  const t = templateById("commission")!;
  const sh = templateSheetWithRows(t, [{ code: "TEST-ACL", name: "[TEST] acl", brand: B.name, start: "2026-12-01", owner: "x" }], "th").sheet;
  const wb = { sheets: [sh, ...templatePartSheets(t, { targets: [{ plan: "TEST-ACL", line: "x", t1_min: 0, t1_rate: 1 }] }, "th")] } as unknown as Workbook;
  const an = analyzeCommission(wb, t, newBinding(t, sh.name), ctx);
  ok(an.issues.some((i) => i.code === "brand_outside") && applicablePlans(an).length === 0, `ชีตของแบรนด์ ${B.name} โดยผู้ตั้งค่าแบรนด์ ${A.name} = ข้อผิด “แบรนด์นอกสิทธิ์” (นำไปใช้ไม่ได้)`);
}

async function attributionTests() {
  console.log("⑦ ค่าคอมรายบรรทัดบิล (เจาะ แบรนด์ › สาขา › คน › สินค้า › บิล) — ผลรวมลูก = พ่อ");
  const { attributePlan, spread } = await import("../src/lib/commission/attribute");
  const sp = spread(100, [1, 1, 1]);
  ok(sp.reduce((a, x) => a + x, 0) === 100 && sp.every((x) => x >= 33.33), "ปัดสตางค์: 100 ÷ 3 = 33.34 + 33.33 + 33.33 (รวมลงตัว)", sp);
  // แผน: ทั้งสาขา (ถึงเป้า) · คนขาย 80% + ผู้จัดการ 15% + บุคคล 1,000 · รายการ SKU รายคน บาท/ชิ้น
  const P = plan({ lines: [line({ key: "all", name: "all", credit: "branch", target: 1000, tier_on: "pct", tiers: [{ min: 100, rate: 2 }] }), line({ key: "u", name: "u", scope: "sku", pay: "per_unit", metric: "units", tiers: [{ min: 2, rate: 50 }] })],
    splits: [{ line: "all", role: "seller", person: null, share: "pool_pct", value: 80 }, { line: "all", role: "manager", person: null, share: "pool_pct", value: 15 }, { line: "all", role: "person", person: { k: "Z", n: "Z" }, share: "fixed", value: 1000 }] });
  const L0 = [
    { k: "P1|all", item: "i1", seller: "A", branch: "X", qty: 1, net: 700, product_id: "p1" }, { k: "P1|all", item: "i2", seller: "A", branch: "X", qty: 2, net: 300.01, product_id: "p2" },
    { k: "P1|all", item: "i3", seller: "B", branch: "X", qty: 1, net: 500, product_id: "p1" }, { k: "P1|all", item: "i4", seller: "C", branch: "Y", qty: 1, net: 400, product_id: "p1" },
    { k: "P1|u", item: "i5", seller: "A", branch: "X", qty: 1, net: 10, product_id: "p3" }, { k: "P1|u", item: "i6", seller: "A", branch: "Y", qty: 2, net: 20, product_id: "p3" },
  ].map((x) => ({ bill: x.item, bill_no: null, at: "2026-12-01", lname: null, sku_key: null, sku_name: null, margin: null, legacy: false, ...x }));
  const agg = new Map<string, FactRowT>();
  for (const d of L0) { const k = `${d.k}|${d.seller}|${d.branch}`; const o = agg.get(k) ?? { line: d.k, seller: d.seller, branch: d.branch, units: 0, sales: 0, bills: 0, margin: null, legacy: 0 }; o.units += d.qty; o.sales += d.net; o.bills += 1; agg.set(k, o); }
  const F: Facts = { rows: [...agg.values()], billsBranch: new Map(), billsLine: new Map() };
  const staff: Staff[] = [{ key: "M", name: "M", role: "manager", branches: ["X"] }];
  const r = computePlan(P, F, ectx(staff));
  const at = attributePlan(P, r, L0, (k) => k);
  const near0 = (a: number, b: number) => Math.abs(a - b) < 0.005;
  const byPay = r.payouts.every((p) => near0(at.filter((a) => a.person === p.person && a.line === p.line && a.role === p.role && (a.unit === p.unit || p.unit === "all")).reduce((x, a) => x + a.amount, 0), r.payouts.filter((q) => q.person === p.person && q.line === p.line && q.role === p.role).reduce((x, q) => x + q.amount, 0)));
  ok(near0(at.reduce((a, x) => a + x.amount, 0), r.total) && byPay, `ทุก payout แบ่งลงบรรทัดแล้วรวมกลับเท่าเดิม (รวม ฿${r.total})`, { total: r.total, at: at.reduce((a, x) => a + x.amount, 0) });
  ok(at.filter((a) => a.person === "M").every((a) => ["i1", "i2", "i3"].includes(a.item)) && at.filter((a) => a.person === "A" && a.line === "all").every((a) => ["i1", "i2"].includes(a.item)), "ผู้จัดการได้จากบรรทัดสาขาตัวเองเท่านั้น · คนขายได้จากบรรทัดที่ตัวเองขาย");
  ok(!at.some((a) => a.item === "i4") || !r.lines[0].units.find((u) => u.branch === "Y")?.reached, "สาขาที่ไม่ถึงเป้า ไม่มีค่าคอมลงบรรทัด");
  ok(near0(at.filter((a) => a.item === "i6").reduce((x, a) => x + a.amount, 0), 100) && near0(at.filter((a) => a.item === "i5").reduce((x, a) => x + a.amount, 0), 50), "บาท/ชิ้น: แบ่งตามจำนวนชิ้นของบรรทัด (2 ชิ้น = ฿100 · 1 ชิ้น = ฿50)");
}
type FactRowT = Facts["rows"][number];

async function attributionRealTests() {
  console.log("⑧ ระบบจริง (อ่านอย่างเดียว): รายบรรทัด 0155 = ยอด 0154 · แผนตัวอย่าง แบ่งลงบรรทัดรวมเท่าหน้าแผน");
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { currentPlans, factsFor, loadPeople, namesFor } = await import("../src/lib/server/commission");
  const { parseFactLines, attributePlan } = await import("../src/lib/commission/attribute");
  const plans = (await currentPlans(sb, null)).filter((p) => p.code.startsWith("EX-"));
  ok(plans.length >= 2, `แผนตัวอย่าง ${plans.map((p) => p.code).join(", ")}`);
  const pe = await loadPeople(sb); const nm = namesFor(pe);
  for (const p of plans) {
    const win = { from: p.starts_at, to: new Date(Math.min(Date.now(), Date.parse(p.ends_at))).toISOString() };
    const items = [{ plan: p as Plan, window: win }];
    const [facts, det] = await Promise.all([factsFor(sb, items), sb.rpc("pos_commission_fact_lines", { p_lines: factLinesOf(p, "", win), p_from: win.from, p_to: win.to })]);
    const lines = parseFactLines(det.data);
    const agg = new Map<string, { units: number; sales: number; bills: Set<string> }>();
    for (const d of lines) { const k = `${d.k}|${d.seller}|${d.branch ?? ""}`; const o = agg.get(k) ?? { units: 0, sales: 0, bills: new Set() }; o.units += d.qty; o.sales += d.net; if (d.qty > 0) o.bills.add(d.bill); agg.set(k, o); }
    const same = facts.rows.length === agg.size && facts.rows.every((r) => { const o = agg.get(`${r.line}|${r.seller}|${r.branch ?? ""}`); return !!o && Math.abs(o.units - r.units) < 1e-6 && Math.abs(o.sales - r.sales) < 0.01 && o.bills.size === r.bills; });
    ok(!det.error && same, `${p.code}: ${lines.length} บรรทัด รวมตามรายการ×คนขาย×สาขา = ${facts.rows.length} แถวของ pos_commission_facts (ชิ้น/ยอด/บิลตรงกัน)`, det.error?.message);
    const res = computePlan(p, facts, { staff: pe.staff, ...nm });
    const at = attributePlan(p, res, lines, nm.sellerPerson);
    const sum = Math.round(at.reduce((a, x) => a + x.amount, 0) * 100) / 100;
    const perPerson = res.byPerson.every((x) => Math.abs(at.filter((a) => a.person === x.person).reduce((s2, a) => s2 + a.amount, 0) - x.amount) < 0.005);
    ok(Math.abs(sum - res.total) < 0.005 && perPerson, `${p.code}: ค่าคอมแบ่งลงบรรทัดรวม ฿${sum.toLocaleString()} = ผลแผน ฿${res.total.toLocaleString()} · รายคนตรงทุกคน (${res.byPerson.length} คน)`);
  }
  // แผนตัวอย่าง → ชีตรุ่น 2 (คอลัมน์ใหม่) → แผน: เนื้อหาเท่าเดิม และคิดได้เท่าเดิมทุกบาท
  {
    const { commissionCtx } = await import("../src/lib/server/commission");
    const sa = String(process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS ?? "").split(",")[0].trim();
    const w = { email: sa, authz: { allowed: true, isSuperadmin: true, employee_id: null, role: "hq", data_scope: "company", branch_ids: [], brand_ids: [], max_discount_percent: 100, permission_overrides: {} } } as never;
    const t = templateById("commission")!;
    const ids = [...new Set(plans.flatMap((p) => p.lines.flatMap((l) => l.product_ids)))];
    const [bn, pn, brn] = await Promise.all([sb.from("brands").select("id,name"), sb.from("products").select("id,sku,name_th").in("id", ids), sb.from("branches").select("id,code")]);
    const B = new Map((bn.data ?? []).map((x) => [x.id, x.name])), PS = new Map((pn.data ?? []).map((x) => [x.id, x.sku])), PN = new Map((pn.data ?? []).map((x) => [x.id, x.name_th])), BR = new Map((brn.data ?? []).map((x) => [x.id, x.code]));
    const rows = planToRows(plans.map((p) => ({ ...p, version: undefined })), { brand: (id) => (id ? B.get(id) ?? "" : ""), category: () => "", sku: (id) => PS.get(id) ?? id, branch: (id) => BR.get(id) ?? id, product: (id) => PN.get(id) ?? "" });
    const sh = templateSheetWithRows(t, rows.P, "th").sheet;
    const wb = { sheets: [sh, ...templatePartSheets(t, { targets: rows.T, splits: rows.S }, "th")] } as unknown as Workbook;
    const b = newBinding(t, sh.name);
    const ctx = await commissionCtx(sb, w, { wb, t, b });
    const back = applicablePlans(analyzeCommission(wb, t, b, ctx));
    const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]])) : x));
    const strip = (p: Plan) => stable({ n: p.name, b: p.brand_id, s: Date.parse(p.starts_at), st: p.status, l: p.lines.map((l) => ({ ...l, note: l.note ?? null })), sp: p.splits.map((x) => ({ ...x, stake: x.stake ?? null, note: x.note ?? null })), br: p.branch_ids, lg: p.include_legacy });
    for (const p of plans) {
      const q = back.find((x) => x.code === p.code);
      const same = !!q && strip(q) === strip(p) && Date.parse(q.ends_at) === Date.parse(p.ends_at);
      const win = { from: p.starts_at, to: new Date(Math.min(Date.now(), Date.parse(p.ends_at))).toISOString() };
      let eq = false;
      if (q) { const f = await factsFor(sb, [{ plan: p as Plan, window: win }]); eq = JSON.stringify(computePlan(p, f, { staff: pe.staff, ...nm })) === JSON.stringify(computePlan(q, f, { staff: pe.staff, ...nm })); }
      ok(same && eq, `${p.code}: ชีตรุ่นใหม่ (คิดค่าคอมจาก/ค่าคอมแบบง่าย/ชื่อสินค้า) → แผนเดิมทุกช่อง · คิดค่าคอมได้เท่าเดิมทุกบาท`, same ? undefined : { a: strip(p).slice(0, 400), b: q ? strip(q).slice(0, 400) : null });
    }
  }
}

function simpleSheetTests() {
  console.log("⑨ ชีตแบบง่าย: คิดค่าคอมจาก · ค่าคอมแบบง่ายรายสินค้า · สาขาตามแบรนด์ · คำอธิบายช่องระบบเติมให้");
  const t = templateById("commission")!;
  ok(t.version === 2 && t.columns.some((c) => c.key === "basis") && t.parts![0].columns.some((c) => c.key === "rate") && t.parts![0].columns.some((c) => c.key === "names"), "แม่แบบรุ่น 2: แผนมี “คิดค่าคอมจาก/ค่าคอม %” · เป้าและขั้นมี “ชื่อสินค้า/ค่าคอม (แบบง่าย)”");
  const v1 = resolveTemplate({ id: "commission", sheet: "แผน" })!;
  ok(!v1.columns.some((c) => c.key === "basis") && !v1.parts![0].columns.some((c) => c.key === "rate") && v1.parts![0].columns[3].key === "category", "ไฟล์รุ่น 1 (ไม่มี v) ยังใช้คอลัมน์เดิมทุกชีต — ไฟล์ตัวอย่างไม่พัง");
  // คำอธิบายช่องระบบเติมให้: ทุกแม่แบบ ทุกชีต ทุกรุ่น ต้องมีของตัวเอง
  const allCols = TEMPLATES.flatMap((x) => [...x.columns, ...(x.legacyCols ?? []), ...(x.parts ?? []).flatMap((p) => [...p.columns, ...(p.legacyCols ?? [])])]);
  const miss = allCols.filter((c) => c.info && !roHintOf(c));
  ok(!miss.length, `ช่องระบบเติมให้ ${allCols.filter((c) => c.info).length} ช่อง มีคำอธิบายของตัวเองครบ (เช่น รุ่นในระบบ = “${roHintOf(t.columns.find((c) => c.key === "ver")!)?.th.slice(0, 40)}…”)`, miss.map((c) => c.key));
  ok(templateTypeDefs(t)[t.columns.findIndex((c) => c.key === "ver")]?.hint?.includes("เวอร์ชัน") === true && !templateTypeDefs(t)[t.columns.findIndex((c) => c.key === "ver")]?.hint?.includes("SKU"), "กดช่อง “รุ่นในระบบ” ขึ้นคำอธิบายของช่องนี้ (ไม่ใช่ข้อความชื่อสินค้า)");
  const ctx: CommissionCtx = {
    today: "2026-12-09", brands: [{ id: "BR1", name: "Anker" }, { id: "BR3", name: "Soundcore" }], brandsOutside: [], categories: [{ id: "C1", name: "หูฟัง" }],
    products: [{ id: "P1", sku: "A3959H11", name_th: "R50i", brand_id: "BR1", category_id: "C1" }, { id: "P2", sku: "D1202H21", name_th: "R60i", brand_id: "BR1", category_id: "C1" }],
    branches: [{ id: "S1", code: "ANK1", name: "Anker 1", brand_id: "BR1" }, { id: "S2", code: "ANK2", name: "Anker 2", brand_id: "BR1" }, { id: "S3", code: "MIX1", name: "Mix", brand_id: null }, { id: "S4", code: "SC1", name: "SC", brand_id: "BR3" }],
    branchBrands: { S3: ["BR1", "BR3"] }, people: [{ key: "o@x", name: "O", branches: [], role: "manager", active: true }], existing: [], costOk: () => false,
  };
  const build = (P: Record<string, unknown>[], T: Record<string, unknown>[] = [], S: Record<string, unknown>[] = []) => { const sh = templateSheetWithRows(t, P, "th").sheet; const wb = { sheets: [sh, ...templatePartSheets(t, { targets: T, splits: S }, "th")] } as unknown as Workbook; return analyzeCommission(wb, t, newBinding(t, sh.name), ctx); };
  const base = { name: "Anker ธ.ค.", brand: "Anker", period: "monthly", start: "2026-12-01", status: "draft", owner: [{ k: "o@x", n: "O" }] };
  // ① ยอดขายทั้งแบรนด์ + % ในชีตแผน (ไม่มีแถวในเป้าและขั้น) → สร้างรายการทั้งแบรนด์ให้
  let a = build([{ code: "A1", ...base, basis: "brand", rate: 1.5 }]);
  let p = applicablePlans(a)[0];
  ok(p && p.lines.length === 1 && p.lines[0].scope === "brand" && p.lines[0].pay === "percent" && p.lines[0].tiers[0].min === 0 && p.lines[0].tiers[0].rate === 1.5 && !a.issues.some((i) => i.level === "error"), "คิดจากยอดขายทั้งแบรนด์ 1.5% → รายการ “ทั้งแบรนด์” 1.5% ของทุกบาท (ไม่ต้องกรอกแท็บเป้าและขั้น)", a.issues);
  a = build([{ code: "A1", ...base, basis: "brand" }]);
  ok(a.issues.some((i) => i.code === "plan_rate_required") && !applicablePlans(a).length, "ยอดขายทั้งแบรนด์แต่ไม่ใส่ % และไม่มีรายการ = ข้อผิด บอกให้ใส่ %");
  a = build([{ code: "A1", ...base, basis: "sku" }]);
  ok(a.issues.some((i) => i.code === "plan_no_lines" && i.msg.th.includes("เป้าและขั้น") && i.msg.th.includes("1 แถว = 1")), "รายสินค้าแต่ยังไม่มีแถว = บอกให้ไปแท็บ ‘เป้าและขั้น’ (1 แถว = 1 สินค้า/กลุ่ม)");
  // ② รายสินค้าแบบง่าย: ใส่ SKU + ค่าคอม (ไม่ใส่ชื่อรายการ/ขอบเขต/เป้า/ขั้น)
  a = build([{ code: "A1", ...base, basis: "sku" }], [{ plan: "A1", skus: "A3959H11", rate: 3 }, { plan: "A1", skus: "D1202H21", rate: 200, pay: "per_unit" }]);
  p = applicablePlans(a)[0];
  ok(p && p.lines.length === 2 && p.lines.every((l) => l.scope === "sku" && l.tiers.length === 1 && l.tiers[0].min === 0 && l.target == null && l.tier_on === "abs") && p.lines[0].product_ids[0] === "P1" && p.lines[0].tiers[0].rate === 3 && p.lines[1].pay === "per_unit" && p.lines[1].tiers[0].rate === 200 && p.lines[0].name === "A3959H11",
    "แบบง่าย: แถวละ SKU + ค่าคอม → R50i 3% ของยอด · R60i ฿200/ชิ้น (ขอบเขต/ชื่อรายการตั้งให้เอง ไม่ต้องมีเป้า/ขั้น)", { lines: p?.lines, issues: a.issues });
  const r = computePlan(p, { rows: [{ line: "A1|a3959h11", seller: "A", branch: "S1", units: 2, sales: 2000, bills: 2, margin: null, legacy: 0 }, { line: "A1|d1202h21", seller: "A", branch: "S1", units: 3, sales: 9000, bills: 1, margin: null, legacy: 0 }], billsBranch: new Map(), billsLine: new Map() }, ectx());
  ok(near(pay(r, "A"), 60 + 600), "คิดจริง: 2,000 × 3% = 60 · 3 ชิ้น × 200 = 600 → 660", r.payouts);
  a = build([{ code: "A1", ...base }], [{ plan: "A1", skus: "A3959H11", rate: 3, t1_min: 0, t1_rate: 5 }]);
  ok(a.issues.some((i) => i.code === "rate_ignored") && applicablePlans(a)[0].lines[0].tiers[0].rate === 5, "กรอกทั้งขั้นและค่าคอมแบบง่าย = ใช้ขั้น + เตือน");
  a = build([{ code: "A1", ...base }], [{ plan: "A1", skus: "A3959H11" }]);
  ok(a.issues.some((i) => i.code === "tier_none" && i.col === "rate"), "ไม่ใส่ค่าคอมเลย = ข้อผิดชี้ช่อง “ค่าคอม (แบบง่าย)”");
  a = build([{ code: "A1", ...base, basis: "brand", rate: 2 }], [{ plan: "A1", skus: "A3959H11", rate: 3 }]);
  ok(a.issues.some((i) => i.code === "rate_unused") && applicablePlans(a)[0].lines.length === 1, "มีแถวรายสินค้าแล้ว = % ทั้งแบรนด์ในชีตแผนไม่ถูกใช้ (เตือน)");
  // ③ สาขาตามแบรนด์
  a = build([{ code: "A1", ...base, rate: 1, branches: "Anker ทุกสาขา" }]);
  ok(JSON.stringify(applicablePlans(a)[0]?.branch_ids.sort()) === JSON.stringify(["S1", "S2", "S3"]) && !a.issues.some((i) => i.level === "error"), "“Anker ทุกสาขา” = ทุกสาขาของ Anker ที่เห็น + ร้านรวมที่ขาย Anker (branch_brands) → S1, S2, S3", a.issues);
  a = build([{ code: "A1", ...base, rate: 1, branches: "Anker (all branches), SC1" }]);
  ok(applicablePlans(a)[0]?.branch_ids.length === 4, "ผสม แบรนด์ทั้งหมด + สาขาเดี่ยว (ภาษาอังกฤษก็ได้)");
  a = build([{ code: "A1", ...base, rate: 1, branches: "ทุกสาขา" }]);
  ok(applicablePlans(a)[0]?.branch_ids.length === 0 && !a.issues.some((i) => i.code === "branch_unknown"), "“ทุกสาขา” = ไม่จำกัดสาขา (เดิมขึ้นข้อผิดสาขาไม่พบ)");
  // ④ ไปกลับ: แผนแบบง่าย → ชีต → แผนเดิม
  const back = planToRows([applicablePlans(build([{ code: "A1", ...base, basis: "sku" }], [{ plan: "A1", skus: "A3959H11", rate: 3 }]))[0]], { brand: () => "Anker", category: () => "", sku: (id) => (id === "P1" ? "A3959H11" : id), branch: (id) => id, product: (id) => (id === "P1" ? "R50i" : "") });
  ok(back.P[0].basis === "sku" && back.T[0].rate === 3 && back.T[0].t1_min === undefined && back.T[0].names === "R50i", "แผน → ชีต: ขั้นเดียวจาก 0 แสดงเป็น “ค่าคอม (แบบง่าย)” + ชื่อสินค้า + คิดค่าคอมจาก = รายสินค้า", back);
}

function branchTargetTests() {
  console.log("⑩ เป้าตามสาขา (นับยอดของ + สาขาที่นับยอด) · รหัสแผน · ตัวอย่าง");
  const t = templateById("commission")!;
  const ctx: CommissionCtx = {
    today: "2026-12-09", brands: [{ id: "B7", name: "70mai" }], brandsOutside: [], categories: [],
    products: [{ id: "P1", sku: "70MAI-A810", name_th: "A810", brand_id: "B7", category_id: null }],
    branches: [{ id: "TP", code: "70M-THAPHRA", name: "70mai ท่าพระ", brand_id: "B7" }, { id: "BN", code: "70M-BANGNA", name: "70mai บางนา", brand_id: "B7" }],
    people: [{ key: "o@x", name: "O", branches: [], role: "manager", active: true }],
    existing: [{ code: "OLD-1", version: 3, name: "เดิม", brand_id: "BX", starts_at: "2026-11-01T00:00:00+07:00", ends_at: "2026-12-01T00:00:00+07:00", status: "closed", lines: [] }], codesOutside: ["HIDDEN-1"], costOk: () => false,
  };
  const build = (P: Record<string, unknown>[], T: Record<string, unknown>[] = [], S: Record<string, unknown>[] = []) => { const sh = templateSheetWithRows(t, P, "th").sheet; const wb = { sheets: [sh, ...templatePartSheets(t, { targets: T, splits: S }, "th")] } as unknown as Workbook; return analyzeCommission(wb, t, newBinding(t, sh.name), ctx); };
  const base = { name: "70mai ธ.ค.", brand: "70mai", period: "monthly", start: "2026-12-01", status: "draft", owner: [{ k: "o@x", n: "O" }] };
  // รวมทั้งสาขา + สาขาที่นับยอด = เป้าแยกทีละสาขาที่เลือก
  let a = build([{ code: "70MAI-2612", ...base }], [{ plan: "70MAI-2612", line: "ท่าพระ", credit: "branch", count_branches: "70M-THAPHRA", target: 300000, t1_min: 100, t1_rate: 2 }]);
  let p = applicablePlans(a)[0];
  ok(p && p.lines[0].credit === "branch" && JSON.stringify(p.lines[0].branch_ids) === JSON.stringify(["TP"]), "“รวมทั้งสาขา” + สาขาที่นับยอด 70mai ท่าพระ → เป้าของสาขานั้น (ยอดสาขาอื่นไม่นับ)", { lines: p?.lines, issues: a.issues });
  const facts = { rows: [{ line: "70MAI-2612|ท่าพระ", seller: "A", branch: "TP", units: 3, sales: 310000, bills: 3, margin: null, legacy: 0 }, { line: "70MAI-2612|ท่าพระ", seller: "B", branch: "TP", units: 1, sales: 10000, bills: 1, margin: null, legacy: 0 }], billsBranch: new Map(), billsLine: new Map() } as Facts;
  let r = computePlan(p, facts, ectx());
  ok(near(r.total, 6400) && r.lines[0].units.length === 1 && r.lines[0].units[0].reached, "ท่าพระรวม 320,000 ≥ เป้า 300,000 → 2% = 6,400 (คนขายแบ่งตามยอด)", r);
  // รวมสาขาที่เลือก = เป้าเดียวของหลายสาขา (เก็บเป็นรวมทั้งแผน + สาขา)
  a = build([{ code: "70MAI-2612", ...base }], [{ plan: "70MAI-2612", line: "2 สาขา", credit: "branches", count_branches: "70mai ทุกสาขา", target: 500000, t1_min: 100, t1_rate: 1 }]);
  p = applicablePlans(a)[0];
  ok(p && p.lines[0].credit === "plan" && p.lines[0].branch_ids.length === 2, "“รวมสาขาที่เลือก” + 70mai ทุกสาขา → เป้าเดียวของ 2 สาขา (ตัวคิดเดิม: รวมทั้งแผน + สาขา)", p?.lines);
  r = computePlan(p, { rows: [{ line: "70MAI-2612|2 สาขา", seller: "A", branch: "TP", units: 1, sales: 300000, bills: 1, margin: null, legacy: 0 }, { line: "70MAI-2612|2 สาขา", seller: "B", branch: "BN", units: 1, sales: 250000, bills: 1, margin: null, legacy: 0 }], billsBranch: new Map(), billsLine: new Map() }, ectx());
  ok(near(r.total, 5500), "สองสาขารวม 550,000 ≥ 500,000 → 1% = 5,500", r.total);
  a = build([{ code: "70MAI-2612", ...base }], [{ plan: "70MAI-2612", line: "x", credit: "branches", t1_min: 0, t1_rate: 1 }]);
  ok(a.issues.some((i) => i.code === "count_branches_required"), "“รวมสาขาที่เลือก” แต่ไม่เลือกสาขา = ข้อผิด");
  const rows = planToRows([p], { brand: () => "70mai", category: () => "", sku: (id) => id, branch: (id) => (id === "TP" ? "70M-THAPHRA" : "70M-BANGNA") });
  ok(rows.T[0].credit === "branches" && String(rows.T[0].count_branches).includes("70M-THAPHRA"), "แผน → ชีต: กลับมาเป็น “รวมสาขาที่เลือก” + สาขาที่นับยอด", rows.T[0]);
  // รหัสแผน
  a = build([{ code: "70MAI-2612", ...base, rate: 1 }]);
  ok(a.issues.some((i) => i.code === "new_plan" && i.level === "info"), "รหัสที่ยังไม่มี = แผนใหม่ (แจ้งเฉย ๆ)");
  a = build([{ code: "OLD-1", ...base, rate: 1 }]);
  ok(a.issues.some((i) => i.code === "brand_changed" && i.level === "error"), "รหัสเดิมแต่คนละแบรนด์ = ข้อผิด");
  a = build([{ code: "HIDDEN-1", ...base, rate: 1 }]);
  ok(a.issues.some((i) => i.code === "code_taken"), "รหัสของแผนที่ไม่มีสิทธิ์เห็น = ใช้ซ้ำไม่ได้ (ไม่บอกรายละเอียด)");
  ok(suggestPlanCode("70mai", "2026-12-01", new Set()) === "70MAI-2612" && suggestPlanCode("70mai", "2026-12-15", new Set(["70MAI-2612"])) === "70MAI-2612-2", "แนะนำรหัสจากแบรนด์ + เดือน · ชนแล้วต่อท้าย -2");
  a = build([{ code: "EXAMPLE-1", ...base, rate: 1 }]);
  ok(a.issues.some((i) => i.code === "example_row" && i.level === "error") && !applicablePlans(a).some((x) => !a.issues.some((i) => i.level === "error" && i.plan === x.code)), "แถวตัวอย่าง (EXAMPLE-…) = ข้อผิด นำไปใช้ไม่ได้");
  // ตัวอย่างค่าในช่อง: ทุกแม่แบบมี · แม่แบบค่าคอมครบทุกช่องหลัก
  ok(TEMPLATES.every((x) => x.columns.some((c) => colExample(x, c))), `ทุกแม่แบบมีตัวอย่างค่าในช่อง (${TEMPLATES.map((x) => `${x.id} ${x.columns.filter((c) => colExample(x, c)).length}/${x.columns.length}`).join(" · ")})`);
  const need = ["code", "name", "brand", "basis", "rate", "start", "owner", "branches"];
  ok(need.every((k) => colExample(t, t.columns.find((c) => c.key === k)!)) && ["plan", "skus", "rate", "credit", "count_branches"].every((k) => colExample(t, t.parts![0].columns.find((c) => c.key === k)!)) && colExample(t, t.parts![0].columns.find((c) => c.key === "count_branches")!) === "70mai ท่าพระ", "แม่แบบค่าคอม: ช่องหลักทุกช่องมีตัวอย่าง (รหัส 70MAI-2612 · สาขาที่นับยอด 70mai ท่าพระ · ค่าคอม 3 = 3%)");
  const sh0 = templateSheetWithRows(t, [], "th").sheet;
  ok(String(sh0.cells["A1"]?.note ?? "").includes("ตัวอย่าง: 70MAI-2612") && Object.keys(sh0.cells).every((k) => /^[A-Z]+1$/.test(k)), "หัวคอลัมน์มีโน้ตตัวอย่าง · ตัวอย่างไม่ถูกบันทึกเป็นข้อมูล (มีแค่แถวหัว)");
}

async function exampleRowTests() {
  console.log("⑪ แถวตัวอย่าง (ทุกแม่แบบ): ไม่ถูกตรวจ/พรีวิว/นำไปใช้ · แก้ = ข้อมูลจริง · ลบคลิกเดียว");
  const { addTemplateExamples, withoutExamples, realizeRow } = await import("../src/lib/sheets/examples");
  const { exampleRows } = await import("../src/lib/sheets/model");
  const { templateRecords, templateFingerprint } = await import("../src/lib/sheets/templates");
  for (const t of TEMPLATES) {
    const sh = templateSheetWithRows(t, [], "th").sheet;
    const wb0 = { sheets: [sh, ...templatePartSheets(t, {}, "th")] } as unknown as Workbook;
    const b = newBinding(t, sh.name);
    const wb1 = addTemplateExamples(wb0, t, b, "th");
    const exN = wb1.sheets.reduce((a, s) => a + exampleRows(s).size, 0);
    const v0 = validateAgainstTemplate(wb0, t, b), v1 = validateAgainstTemplate(wb1, t, b);
    ok(exN === wb0.sheets.length && templateRecords(wb1, t, b).length === 0 && v1.issues.length === v0.issues.length && templateFingerprint(wb1, t, b) === templateFingerprint(wb0, t, b),
      `${t.id}: ใส่ตัวอย่าง ${exN} แถว (ทุกชีต) → ตัวตรวจ/พรีวิว/นำไปใช้มองไม่เห็น (ข้อผิดเท่าเดิม ${v0.issues.length} · ลายนิ้วมือเท่าเดิม)`, { exN, issues: v1.issues.slice(0, 3) });
    const wb2 = realizeRow(wb1, 0, t.headerRow + 1);
    ok(templateRecords(wb2, t, b).length === 1 && exampleRows(wb2.sheets[0]).size === 0, `${t.id}: แก้ช่องในแถวตัวอย่าง → แถวนั้นเป็นข้อมูลจริง (ตัวตรวจเห็น)`);
    ok(withoutExamples(wb1).sheets.every((s, i) => Object.keys(s.cells).length === Object.keys(wb0.sheets[i].cells).length), `${t.id}: “ลบแถวตัวอย่างทั้งหมด” = กลับเป็นชีตเดิม`);
  }
  // ค่าคอม: แถวตัวอย่างไม่กลายเป็นแผน
  const t = templateById("commission")!;
  const sh = templateSheetWithRows(t, [], "th").sheet;
  const wb = addTemplateExamples({ sheets: [sh, ...templatePartSheets(t, {}, "th")] } as unknown as Workbook, t, newBinding(t, sh.name), "th");
  const ctx: CommissionCtx = { today: "2026-12-09", brands: [{ id: "B7", name: "70mai" }], categories: [], products: [], branches: [], people: [], existing: [], costOk: () => false };
  const a = analyzeCommission(wb, t, newBinding(t, sh.name), ctx);
  ok(a.plans.length === 0 && a.issues.length === 0, "แม่แบบค่าคอม: แถวตัวอย่าง (70MAI-2612) ไม่ถูกอ่านเป็นแผน ไม่มีข้อผิด", a.issues.slice(0, 3));
}

async function overlapTests() {
  console.log("⑫ จ่ายซ้ำ/ซ้อน: แผนซ้อน · ข้ามแบรนด์ · กฎเดิม · ส่วนแบ่งเกิน · ยอดจริงจ่ายสองทาง · ไม่มีผู้รับ");
  const { staticOverlaps, dynamicOverlaps, ACK_KINDS } = await import("../src/lib/commission/overlaps");
  const prod = (id: string) => ({ P1: { brand_id: "B", category_id: "C1" }, P2: { brand_id: "B", category_id: "C2" }, PX: { brand_id: "X", category_id: null } } as Record<string, { brand_id: string; category_id: string | null }>)[id];
  const A = plan({ code: "A", status: "active", lines: [line({ key: "sku", scope: "sku", product_ids: ["P1"] })] });
  const B = plan({ code: "B2", status: "closed", lines: [line({ key: "all", scope: "brand" })] });
  const Cx = plan({ code: "CX", brand_id: "X", status: "active", lines: [line({ key: "x", scope: "sku", brand_id: "X", product_ids: ["P1"] })] });
  const D = plan({ code: "D", status: "draft", lines: [line({ key: "all", scope: "brand" })] });
  const later = plan({ code: "L", status: "active", starts_at: "2027-01-01T00:00:00+07:00", ends_at: "2027-02-01T00:00:00+07:00" });
  const ov = staticOverlaps([A, B, Cx, D, later], [{ id: "R1", name: "กฎเดิม", scope: "sku", brand_id: null, category_id: null, product_ids: ["P1"], starts_at: "2026-01-01T00:00:00+07:00", ends_at: "2027-12-31T00:00:00+07:00", status: "active" }], prod);
  const has = (k: string, plans: string[], lvl?: string) => ov.some((o) => o.kind === k && plans.every((p) => o.plans.includes(p)) && (!lvl || o.level === lvl));
  ok(has("plan_overlap", ["A", "B2"], "warn"), "SKU ของแผน A อยู่ในแผนทั้งแบรนด์ B (ช่วงเดียวกัน · ใช้งานทั้งคู่) = จ่ายซ้ำ (ต้องยืนยัน)");
  ok(has("cross_brand", ["A", "CX"], "warn"), "แผนแบรนด์ X เลือก SKU ของแบรนด์ B ที่มีแผนครอบอยู่ = จ่ายซ้ำข้ามแบรนด์");
  ok(has("plan_overlap", ["A", "D"], "info") && !ov.some((o) => o.kind !== "legacy_overlap" && o.plans.includes("L")), "แผนร่างซ้อน = แจ้งเพื่อทราบ (ยังไม่จ่าย) · ช่วงเวลาไม่ทับ = ไม่ซ้อน");
  ok(has("legacy_overlap", ["A"], "warn"), "กฎค่าคอมแบบเดิมยังใช้งาน + แผนครอบสินค้าเดียวกัน = คิดสองทาง");
  const S = staticOverlaps([plan({ code: "S", lines: [line({ key: "l1", branch_ids: ["X", "X"] })], splits: [{ line: null, role: "seller", person: null, share: "pool_pct", value: 80 }, { line: null, role: "manager", person: null, share: "pool_pct", value: 30 }] })], [], prod);
  ok(S.some((o) => o.kind === "split_over_100" && o.level === "error") && S.some((o) => o.kind === "branch_dup"), "ส่วนแบ่งรวม 110% = ข้อผิด · สาขาซ้ำในรายการ = เตือน");
  ok(staticOverlaps([plan({ code: "M", lines: [line({ key: "a", scope: "brand" }), line({ key: "b", scope: "sku", product_ids: ["P1"] })] })], [], prod).some((o) => o.kind === "brand_plus_sku" && o.level === "info"), "ในแผนเดียว ทั้งแบรนด์ + SKU = ข้อมูล (เจาะจงสุดชนะ ไม่จ่ายซ้ำ)");
  ok(ACK_KINDS.includes("plan_overlap") && !ACK_KINDS.includes("brand_plus_sku"), "ชนิดที่ต้องยืนยันก่อนทำต่อ: แผนซ้อน/ข้ามแบรนด์/กฎเดิม/จ่ายซ้ำจริง");
  const attrs = [{ item: "i1", k: "A|sku", plan: "A", line: "sku", person: "p", name: "P", role: "seller", share: "pool_pct", amount: 30, unit: "u", tier: 0, rate: 3 }, { item: "i1", k: "B2|all", plan: "B2", line: "all", person: "p", name: "P", role: "seller", share: "pool_pct", amount: 10, unit: "u", tier: 0, rate: 1 },
    { item: "i2", k: "A|sku", plan: "A", line: "sku", person: "m", name: "M", role: "seller", share: "pool_pct", amount: 5, unit: "u", tier: 0, rate: 1 }, { item: "i2", k: "A|sku", plan: "A", line: "sku", person: "m", name: "M", role: "manager", share: "pool_pct", amount: 2, unit: "u", tier: 0, rate: 1 }];
  const dy = dynamicOverlaps(attrs, new Map([["A", { code: "A", lines: [], payouts: [], byPerson: [{ person: "lark:x", name: "x", amount: 4, sales: 1 }], total: 0, sales: 0, unassigned: 12.5, warnings: [] }]]), () => "B");
  ok(dy.some((o) => o.kind === "double_pay" && o.amount === 10) && dy.some((o) => o.kind === "same_person_two_lines" && o.amount === 7) && dy.some((o) => o.kind === "unassigned" && o.amount === 12.5) && dy.some((o) => o.kind === "lark_unmapped"),
    "ยอดจริง: บรรทัดเดียวได้จาก 2 แผน → จ่ายเกิน ฿10 · คนเดียวเป็นทั้งคนขาย+ผู้จัดการ ฿7 · ไม่มีผู้รับ ฿12.5 · คนขาย Lark", dy);
}

async function overlapRealTests() {
  console.log("⑬ ระบบจริง (อ่านอย่างเดียว): ตรวจจ่ายซ้ำก่อนนำไปใช้ — แผนตัวอย่างไม่ซ้อน · สำเนาสมมติ = ต้องยืนยัน + ประเมินเงินซ้ำ");
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { overlapCheck } = await import("../src/lib/server/commission-overlaps");
  const { currentPlans } = await import("../src/lib/server/commission");
  const ex = (await currentPlans(sb, null)).filter((p) => p.code.startsWith("EX-"));
  const same = await overlapCheck(sb, ex, null);
  ok(!same.needAck.length, `แผนตัวอย่าง (รุ่นใหม่ของตัวเอง) ไม่ซ้อนกับอะไร → นำไปใช้ได้ไม่ต้องยืนยัน (${same.all.map((o) => o.kind).join(", ") || "ไม่มี"})`, same.needAck);
  const anker = ex.find((p) => p.code === "EX-ANKER-2612")!;
  const copy = { ...anker, code: "ZZ-TEST-COPY", status: "active" as const };
  const t0 = Date.now();
  const r = await overlapCheck(sb, [copy], null);
  const o = r.needAck.find((x) => x.kind === "plan_overlap" && x.plans.includes("EX-ANKER-2612"));
  ok(!!o && (o.amount ?? 0) > 0, `สำเนาสมมติของแผน Anker (ไม่บันทึก) = ซ้อนกับ EX-ANKER-2612 ต้องยืนยัน · ประเมินจ่ายซ้ำรอบเต็มล่าสุด ฿${(o?.amount ?? 0).toLocaleString()} (${((Date.now() - t0) / 1000).toFixed(1)}s)`, r.needAck);
}

function menuTests() {
  console.log("⑥ เมนู/หน้า ค่าคอม-ราคา ตามสิทธิ์หลัก + สิทธิ์รายแบรนด์ (ผู้ใช้สมมติ · ฟังก์ชันล้วน)");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const P = require("../src/lib/permissions") as typeof import("../src/lib/permissions");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const A = require("../src/lib/sso/access") as typeof import("../src/lib/sso/access");
  const shell = fs.readFileSync("src/components/admin/shell.tsx", "utf8");
  const m = shell.match(/href: "\/admin\/commission",[^}]*perm: \[([^\]]+)\]/);
  const navPerm = m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) as import("../src/lib/permissions").PermissionKey[] : [];
  ok(["commission.view", "commission.manage", "commission.self"].every((k) => navPerm.includes(k as never)), "เมนู ค่าคอม = ดู | ตั้งค่า | ของตัวเอง (ข้อใดข้อหนึ่ง)", navPerm);
  type Ov = Record<string, "allow" | "deny">;
  const emp = (role: string, ov: Ov = {}, ba: Record<string, unknown> = {}, email = "zz-menu@test.invalid") => ({ id: "x", email, role, data_scope: "brand", branch_ids: [], brand_ids: [], permission_overrides: ov, brand_access: ba } as never);
  const az = (role: string, ov: Ov = {}, ba: Record<string, unknown> = {}) => ({ allowed: true, isSuperadmin: false, employee_id: null, role, data_scope: "brand", branch_ids: [], brand_ids: [], max_discount_percent: 0, permission_overrides: ov, brand_access: ba } as never);
  const cases: { n: string; role: string; ov?: Ov; ba?: Record<string, unknown>; menu: boolean }[] = [
    { n: "พนักงานไม่มีสิทธิ์ค่าคอม", role: "staff", menu: false },
    { n: "เปิดดูค่าคอมเฉพาะแบรนด์ A (ไม่มีสิทธิ์หลัก)", role: "staff", ba: { A: { perms: { "commission.view": "allow" } } }, menu: true },
    { n: "ตั้งค่าคอมเฉพาะแบรนด์ A", role: "staff", ba: { A: { perms: { "commission.manage": "allow" } } }, menu: true },
    { n: "สิทธิ์หลักถูกห้าม แต่เปิดรายแบรนด์", role: "manager", ov: { "commission.view": "deny" }, ba: { A: { perms: { "commission.view": "allow" } } }, menu: true },
    { n: "แบรนด์ที่เปิดให้ถูกซ่อน (visible=false)", role: "staff", ba: { A: { visible: false, perms: { "commission.view": "allow" } } }, menu: false },
    { n: "ติ๊กดูค่าคอมของตัวเอง (commission.self) รายคน", role: "staff", ov: { "commission.self": "allow" }, menu: true },
    { n: "ผู้จัดการ (สิทธิ์หลักดูค่าคอม)", role: "manager", menu: true },
    { n: "ผู้จัดการถูกห้ามทั้งหมด", role: "manager", ov: { "commission.view": "deny" }, menu: false },
  ];
  for (const c of cases) {
    const client = P.canAnyOf(emp(c.role, c.ov, c.ba), navPerm);
    const server = navPerm.some((k) => A.permAnyBrand("zz-menu@test.invalid", az(c.role, c.ov, c.ba), k));
    ok(client === c.menu && server === c.menu, `${c.n} → เมนู${c.menu ? "แสดง" : "ซ่อน"} (หน้าเว็บ = API)`, { client, server });
  }
  ok(P.canAnyBrand(emp("staff", {}, { A: { perms: { "price.list": "allow" } } }), "price.list") && A.permAnyBrand("x", az("staff", {}, { A: { perms: { "price.list": "allow" } } }), "price.list") && !P.can(emp("staff"), "price.list"), "ราคาหลักเปิดรายแบรนด์ → ปุ่ม/คำเตือนสิทธิ์ราคาในชีตผ่าน (ตรงกับ API)");
  ok(P.BRAND_GRANTABLE_KEYS.length === A.BRAND_KEYS.length && A.BRAND_KEYS.every((k) => P.BRAND_GRANTABLE_KEYS.includes(k)), "รายการฟีเจอร์รายแบรนด์ หน้าเว็บ = เซิร์ฟเวอร์");
  // commission.self ปิดเป็นค่าเริ่มต้นทุกตำแหน่ง (รวมเจ้าของ/HQ) · ผู้ดูแลสูงสุดยังผ่าน
  const roles = Object.keys(P.ROLE_MATRIX);
  ok(roles.every((r) => !P.can(emp(r), "commission.self")), `ดูค่าคอมของตัวเอง ปิดทุกตำแหน่ง (${roles.join("/")})`);
  ok(P.can(emp("owner"), "commission.view") && P.can(emp("hq"), "commission.manage"), "เจ้าของ/HQ ยังดู/ตั้งค่าคอมได้ตามเดิม");
  const sa = P.SUPERADMIN_EMAILS[0];
  ok(!!sa && P.can(emp("staff", {}, {}, sa), "commission.self"), "ผู้ดูแลสูงสุด = ผ่านทุกสิทธิ์ (รวมของตัวเอง)");
}

(async () => {
  menuTests();
  await engineTests();
  sheetTests();
  simpleSheetTests();
  branchTargetTests();
  await exampleRowTests();
  await overlapTests();
  await dbTests();
  await attributionTests();
  if (!process.argv.includes("--no-real")) { await realTests(); await aclTests(); await attributionRealTests(); await overlapRealTests(); }
  console.log(`\n${fails ? "✕" : "✓"} ${passes} ผ่าน · ${fails} ไม่ผ่าน`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
