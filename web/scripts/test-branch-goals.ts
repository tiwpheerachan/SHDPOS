// ทดสอบเป้ายอดขายสาขาในแผนค่าคอม (ฟังก์ชันล้วน + แม่แบบชีต · ไม่แตะฐานข้อมูล) — npx tsx --tsconfig tsconfig.json scripts/test-branch-goals.ts
import { computePlan, projectFacts, type Facts, type Plan, type PlanLine } from "../src/lib/commission/engine";
import { goalMissing, goalMonths, goalSum } from "../src/lib/commission/goals";
import { analyzeCommission, planToRows, type CommissionCtx } from "../src/lib/commission/sheet";
import { factsFor, branchTargets } from "../src/lib/server/commission";
import { newBinding, resolveTemplate, templateById, templatePartSheets, templateSheetWithRows } from "../src/lib/sheets/templates";
import type { Workbook } from "../src/lib/sheets/model";
let bad = 0, n = 0;
const ok = (c: unknown, m: string, x?: unknown) => { n++; if (!c) bad++; console.log(`  ${c ? "✓" : "✕"} ${m}`, !c && x !== undefined ? JSON.stringify(x).slice(0, 500) : ""); };

const dec = goalMonths("2026-11-30T17:00:00+00:00", "2027-01-01T00:00:00+07:00");
ok(dec.length === 1 && dec[0].month === "2026-12-01" && dec[0].days === 31, "เดือนเต็ม (เวลาไทย แม้ฐานข้อมูลส่งเป็น UTC)", dec);
ok(goalSum(dec, { "2026-12-01": 300000 }) === 300000 && goalSum(dec, {}) === null && goalSum(dec, undefined) === null, "เป้าเต็มเดือน · ไม่ตั้ง = null ไม่ใช่ 0");
const q = goalMonths("2026-10-01T00:00:00+07:00", "2027-01-01T00:00:00+07:00");
ok(q.length === 3 && goalSum(q, { "2026-10-01": 1, "2026-11-01": 2, "2026-12-01": 3 }) === 6 && goalSum(q, { "2026-10-01": 1, "2026-12-01": 3 }) === null && goalMissing(q, { "2026-10-01": 1, "2026-12-01": 3 })[0] === "2026-11-01", "ไตรมาส = บวก 3 เดือน · ขาดเดือนเดียว = ยังไม่มีเป้า");
const half = goalMonths("2026-11-16T00:00:00+07:00", "2026-12-01T00:00:00+07:00");
ok(half[0].days === 15 && goalSum(half, { "2026-11-01": 300000 }) === 150000, "ครึ่งเดือน = คิดตามวัน");
ok(goalMonths("2026-12-05T00:00:00+07:00", "2026-12-01T00:00:00+07:00").length === 0 && goalMonths("", "").length === 0, "ช่วงกลับด้าน/ว่าง = ไม่มีเดือน");

const line = (o: Partial<PlanLine>): PlanLine => ({ key: "l", name: "L", scope: "brand", brand_id: "B", category_id: null, product_ids: [], branch_ids: [], metric: "sales", target: null, credit: "branch", tier_on: "pct", pay: "percent", tiers: [{ min: 100, rate: 2 }, { min: 120, rate: 3 }], target_from: "branch", min_price: null, no_discount: false, deduct_returns: true, channel: "all", new_cust: false, ...o });
const plan = (o: Partial<Plan>): Plan => ({ code: "P", name: "P", brand_id: "B", period_type: "monthly", starts_at: "2026-12-01T00:00:00+07:00", ends_at: "2027-01-01T00:00:00+07:00", status: "active", owner_key: "o", owner_name: "o", approvers: [], branch_ids: [], include_legacy: true, lines: [line({})], splits: [], ...o });
const row = (s: string, b: string, sales: number) => ({ line: "P|l", seller: s, branch: b, units: 1, sales, bills: 1, margin: null, legacy: 0 });
const cx = { staff: [], sellerName: (k: string) => k, sellerPerson: (k: string) => k, branchName: (x: string | null) => x ?? "" };
const F: Facts = { rows: [row("a", "b1", 90000), row("b", "b1", 30000), row("c", "b2", 99000), row("d", "b3", 500000)], billsBranch: new Map(), billsLine: new Map(), goals: new Map([["P|l|b1", 100000], ["P|l|b2", 100000]]) };
const r = computePlan(plan({}), F, cx), pay = (p: string) => r.byPerson.find((x) => x.person === p)?.amount ?? 0, U = (b: string) => r.lines[0].units.find((u) => u.branch === b)!;
ok(pay("a") === 2700 && pay("b") === 900, "สาขาถึง 120% ของเป้าตัวเอง → 3% แบ่งตามยอดที่ขาย", r.byPerson);
ok(pay("c") === 0 && U("b2").pct === 99 && U("b2").gap === 1000, "อีกสาขา 99% ยังไม่ถึง → ไม่ได้ + บอกว่าขาดเท่าไร", U("b2"));
ok(pay("d") === 0 && U("b3").target === null && !U("b3").reached && r.warnings.length === 1, "ยังไม่ตั้งเป้า → ไม่ได้ค่าคอม และเตือน (ไม่ใช่ถึงเป้าทันที)", [U("b3"), r.warnings]);
ok(computePlan(plan({}), projectFacts(F, 2), cx).byPerson.find((x) => x.person === "c")?.amount === 5940, "คาดการณ์สิ้นรอบใช้เป้าสาขาด้วย");
const plain = computePlan(plan({ lines: [line({ target_from: undefined, tier_on: "abs", credit: "seller", tiers: [{ min: 0, rate: 1 }] })] }), F, cx);
ok(plain.total === 7190 && plain.warnings.length === 0 && plain.lines[0].units.every((u) => u.target === null), "ไม่ได้เลือกใช้เป้า → ค่าคอมเท่าเดิมทุกบาท แม้สาขามีเป้า", plain.total);

(async () => {
  // ฝั่งเซิร์ฟเวอร์: อ่านเป้าเฉพาะเมื่อมีรายการที่เลือกใช้ · ใช้เป้าทั้งช่วงแผนแม้เจาะดูบางวัน
  let asked = 0;
  const fake = (rows: unknown[] | null) => ({ rpc: async () => ({ data: { rows: [], bb: [], bl: [] }, error: null }), from: () => { asked++; const c: Record<string, unknown> = {}; for (const k of ["select", "order", "in", "range"]) c[k] = () => c; c.then = (f: (x: unknown) => unknown) => Promise.resolve(rows ? { data: rows, error: null } : { data: null, error: { message: 'relation "pos_sales_targets" does not exist' } }).then(f); return c; } }) as never;
  const win = { from: "2026-12-05T00:00:00+07:00", to: "2026-12-06T00:00:00+07:00" };
  const f1 = await factsFor(fake([{ branch_id: "b1", month: "2026-12-01", amount: "250000.00" }]), [{ plan: plan({}), prefix: "n:", window: win }]);
  ok(f1.goals?.get("n:P|l|b1") === 250000, "โหลดเป้าทั้งเดือนตามคีย์รายการ|สาขา", [...(f1.goals ?? [])]);
  asked = 0; const f2 = await factsFor(fake([]), [{ plan: plan({ lines: [line({ target_from: undefined })] }), window: win }]);
  ok(asked === 0 && !f2.goals, "ไม่มีรายการที่ใช้เป้า = ไม่ถามฐานข้อมูล");
  ok(await branchTargets(fake(null), null) === null, "ฐานข้อมูลยังไม่มีตารางเป้า = ไม่ล้ม");

  // ชีต
  const t = templateById("commission")!, B = "BR1";
  const ctx: CommissionCtx = { today: "2026-12-25", brands: [{ id: B, name: "Dreame" }], categories: [], products: [{ id: "S1", sku: "X40", name_th: "X40", brand_id: B, category_id: null }], branches: [{ id: "b1", code: "D1", name: "Rama 2", brand_id: B }, { id: "b2", code: "D2", name: "Seacon", brand_id: B }], people: [{ key: "o@x", name: "Owner", branches: [], role: "hq", active: true }], existing: [], costOk: () => true, storeTargets: { b1: { "2026-12-01": 100000 } } };
  const build = (T: Record<string, unknown>[], c = ctx) => { const sh = templateSheetWithRows(t, [{ code: "D-2612", name: "ธ.ค.", brand: "Dreame", start: "2026-12-01", status: "active", owner: "Owner" }], "th").sheet; return analyzeCommission({ sheets: [sh, ...templatePartSheets(t, { targets: T, splits: [] }, "th")] } as unknown as Workbook, t, newBinding(t, sh.name), c); };
  const codes = (a: ReturnType<typeof build>, lv?: string) => a.issues.filter((i) => !lv || i.level === lv).map((i) => i.code);
  let a = build([{ plan: "D-2612", target_from: "branch", rate: 3 }]), l = a.plans[0].lines[0];
  ok(l.target_from === "branch" && l.credit === "branch" && l.tier_on === "pct" && l.target === null && l.tiers[0].min === 100 && l.tiers[0].rate === 3 && !codes(a, "error").length, "เลือกใช้เป้าสาขา + ค่าคอมแบบง่าย = ถึงเป้า 100% ได้ 3%", [l, codes(a)]);
  ok(codes(a).includes("store_target_missing") && a.issues.find((i) => i.code === "store_target_missing")!.msg.th.includes("Seacon"), "บอกชื่อสาขาที่ยังไม่ตั้งเป้า");
  ok(build([{ plan: "D-2612", target_from: "branch", credit: "seller", metric: "units", t1_min: 100, t1_rate: 1 }]).issues.filter((i) => ["store_target_credit", "store_target_metric"].includes(i.code) && i.fixes?.length).length === 2, "นับรายคน/วัดเป็นชิ้น + เป้าสาขา = ข้อผิดพร้อมปุ่มแก้");
  ok(codes(build([{ plan: "D-2612", target_from: "branch", target: 5, skus: "X40", t1_min: 100, t1_rate: 1 }])).filter((c) => c === "store_target_typed" || c === "store_target_partial").length === 2, "พิมพ์เป้าเอง/นับแค่บาง SKU = เตือน");
  ok(codes(build([{ plan: "D-2612", target_from: "branch", rate: 1 }], { ...ctx, branchBrands: { b1: ["BR2"] } })).includes("store_target_multi"), "สาขาหลายแบรนด์ = เตือนว่าเป้ารวมทุกแบรนด์");
  for (const v of [{}, { target_from: "manual" }]) { a = build([{ plan: "D-2612", rate: 3, ...v }]); l = a.plans[0].lines[0]; ok(!("target_from" in l) && l.credit === "seller" && l.tiers[0].min === 0 && !codes(a).some((c) => c.startsWith("store_")), `${"target_from" in v ? "กำหนดเอง" : "ว่าง"} = แผนเหมือนเดิมทุกช่อง`, l); }
  const back = planToRows([{ ...a.plans[0], lines: [line({ key: "x", name: "X" })] }], { brand: () => "Dreame", category: () => "", sku: (x) => x, branch: (x) => x });
  const again = build(back.T.map((x) => ({ ...x, plan: "D-2612" }))).plans[0].lines[0];
  ok(again.target_from === "branch" && JSON.stringify(again.tiers) === JSON.stringify(line({}).tiers), "แผน → ชีต → แผน ได้ค่าเดิม", again);
  const v2 = resolveTemplate({ id: "commission", sheet: "x", v: 2 })!, v1 = resolveTemplate({ id: "commission", sheet: "x", v: 1 })!, keys = v2.parts![0].columns.map((c) => c.key), now = t.parts![0].columns.map((c) => c.key);
  ok(keys.length === 27 && !keys.includes("target_from") && keys.join() === now.filter((k) => k !== "target_from").join() && !v1.parts![0].columns.some((c) => c.key === "target_from") && v2.columns.length === t.columns.length, "ไฟล์รุ่นเก่า (1, 2) คอลัมน์อยู่ตำแหน่งเดิม", keys.length);
  console.log(bad ? `✕ FAIL ${bad}/${n}` : `PASS ${n}`); process.exit(bad ? 1 : 0);
})();
