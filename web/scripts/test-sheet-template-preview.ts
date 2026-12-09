// =====================================================================
// ทดสอบแม่แบบชีต + พรีวิว "ปัจจุบัน vs หลังแก้" ทุกแม่แบบ — อ่านอย่างเดียว (ไม่นำไปใช้กับราคา/ต้นทุน/แคมเปญ/สินค้าจริง)
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-sheet-template-preview.ts
//   ① แม่แบบ: คอลัมน์/enum ตรงค่าระบบ · รุ่นเก่า (v1) ยังอ่านได้ · binding เก็บที่มา · ลายนิ้วมือ
//   ② ตัวจำลองราคา = pos_effective_prices จริง ≥ 60 SKU (ตั้งราคา/กฎสมมติ "ในธุรกรรมที่ย้อนกลับ" ROLLBACK — ไม่มีอะไรค้างในระบบ)
//   ③ พรีวิวราคา (ข้อมูลแคตตาล็อกจริง + ราคา/ต้นทุนสมมติในหน่วยความจำ): ปกติ · ต่ำกว่าทุน · พิมพ์ผิดหลัก · ช่วงทับ · SKU ไม่พบ · ปิดขาย · สาขานอกสิทธิ์
//      + ผลพรีวิว "หลังแก้" = ระบบจริงหลังนำเข้า (จำลองการนำเข้าในธุรกรรมที่ย้อนกลับ แล้วอ่าน pos_effective_prices)
//   ④ สิทธิ์: ไม่มี report.cost / ถูกซ่อนคอลัมน์ต้นทุน / ACL รายแบรนด์ → ไม่มีต้นทุนหลุดในผลพรีวิว (ทดสอบระดับฟังก์ชัน · ผู้ใช้สมมติ ไม่ใช่พนักงานจริง)
//   ⑤ ต้นทุน · ผลนับ · แคมเปญ · ข้อมูลสินค้า · reconcile
// =====================================================================
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { TEMPLATES, newBinding, parseBinding, readTplValue, resolveTemplate, templateById, templateFingerprint, templateSheetWithRows, validateAgainstTemplate, type TemplateBinding } from "../src/lib/sheets/templates";
import { addr, type Workbook } from "../src/lib/sheets/model";
import { simulateEffective, type SimRule, type SimSchedule } from "../src/lib/pricing/effective-sim";
import { ruleValue } from "../src/lib/pricing/rules";
import { buildPreview, reconcile, type Preview } from "../src/lib/server/sheet-preview";
import { templateRows, type Who } from "../src/lib/server/sheet-templates";
import { aiReviewPreview } from "../src/lib/server/sheet-preview-ai";
import type { AppAuthz } from "../src/lib/sso/types";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const DB = process.env.SUPABASE_DB_URL!;
const NONE = "00000000-0000-0000-0000-000000000000";
let fails = 0, passes = 0;
const ok = (c: boolean | undefined, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ""); } };
const psql = (sql: string) => execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-At", "-q"], { input: sql, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

// ผู้ใช้สมมติ (ไม่ใช่พนักงานจริง · ไม่มี employee_id) — สิทธิ์กำหนดเองรายคีย์
const ALL = ["sheet.use", "sheet.ai", "product.view", "sales.view", "price.list", "price.period", "report.cost", "product.cost_manage", "inventory.count_plan", "inventory.count_approve", "campaign.manage", "product.bulk_activate", "admin.product_manage"];
function who(name: string, o: { allow?: string[]; deny?: string[]; scope?: string; branches?: string[]; brands?: string[]; field?: Record<string, string[]>; brandAccess?: AppAuthz["brand_access"] } = {}): Who {
  const ov: Record<string, string> = {};
  for (const k of o.allow ?? ALL) ov[k] = "allow";
  for (const k of o.deny ?? []) ov[k] = "deny";
  return { email: `zz-preview-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: null, role: "staff", data_scope: o.scope ?? "company", branch_ids: o.branches ?? [], brand_ids: o.brands ?? [], max_discount_percent: 0, permission_overrides: ov, field_access: o.field ?? {}, brand_access: o.brandAccess ?? {} } };
}
const OWNER = who("owner"), NOCOST = who("nocost", { deny: ["report.cost"] }), HIDDEN = who("hidden", { field: { pricing: ["cost"] } });
const wbOf = (sh: ReturnType<typeof templateSheetWithRows>["sheet"]): Workbook => ({ sheets: [sh as unknown as Workbook["sheets"][number]] });
const setCell = (wb: Workbook, a: string, v: unknown) => { wb.sheets[0].cells[a] = { v: v as never }; };
const colIdx = (t: ReturnType<typeof templateById>, key: string) => t!.columns.findIndex((c) => c.key === key);

(async () => {
  // ────────────────────────────── ① แม่แบบ ──────────────────────────────
  console.log("① แม่แบบ: คอลัมน์ · enum ตรงค่าระบบ · รุ่นเก่า · binding");
  const price = templateById("price")!;
  const typeCol = price.columns.find((c) => c.key === "type")!, roundCol = price.columns.find((c) => c.key === "rounding")!;
  ok(JSON.stringify(typeCol.opts!.map((o) => o.v).sort()) === JSON.stringify(["clearance", "event", "launch", "member", "monthly", "other"]), "ประเภทราคา = pos_price_rules.price_type ทั้ง 6 ค่า");
  ok(JSON.stringify(roundCol.opts!.map((o) => o.v).sort()) === JSON.stringify(["baht", "down10", "end9", "none"]), "ปัดเศษ = pos_price_rules.rounding ทั้ง 4 ค่า");
  ok((readTplValue(typeCol, { v: "ราคาเคลียร์สต๊อก" }) as { value: unknown }).value === "clearance" && (readTplValue(typeCol, { v: "Member price" }) as { value: unknown }).value === "member" && (readTplValue(roundCol, { v: "尾数为9" }) as { value: unknown }).value === "end9", "enum รับป้าย 3 ภาษา → คืนค่าระบบ");
  ok("error" in readTplValue(typeCol, { v: "โปรเดือนนี้" }), "enum ค่าที่ไม่อยู่ในตัวเลือก = ผิด");
  const cond = templateById("product_bulk")!.columns.find((c) => c.key === "unit_condition")!;
  const { data: cc } = await sb.rpc("pg_get_constraintdef" as never, {} as never).then(() => ({ data: null }), () => ({ data: null }));
  void cc;
  const ccDef = psql("select pg_get_constraintdef(oid) from pg_constraint where conname='products_unit_condition_check';");
  ok(cond.opts!.every((o) => ccDef.includes(`'${o.v}'`)) && (ccDef.match(/'\w+'::text/g) ?? []).length === cond.opts!.length, "สภาพสินค้า = CHECK products_unit_condition_check ครบทุกค่า");
  ok(templateById("campaign_sku")!.columns.some((c) => c.key === "gift_group") && templateById("campaign_sku")!.columns.some((c) => c.key === "gift_priority"), "แคมเปญมีกลุ่มของแถม + ลำดับสำรอง (0132)");
  ok(!templateById("campaign_sku")!.columns.some((c) => c.key === "start"), "แคมเปญรุ่นใหม่ไม่มีวันที่รายแถว (ระบบใช้วันระดับแคมเปญ)");
  ok(TEMPLATES.every((t) => t.columns.every((c) => c.sys)), "ทุกคอลัมน์ทุกแม่แบบมีปลายทางระบบ (sys)");
  const v1 = resolveTemplate({ id: "price", sheet: "x" })!;
  ok(v1.columns.map((c) => c.key).join() === "sku,name,new_list,special,start,end,branches,type,promo,rounding", "ไฟล์เก่า (ไม่มี v) ใช้คอลัมน์รุ่น 1 เดิม");
  ok(resolveTemplate({ id: "price", sheet: "x", v: 2 })!.columns.length === price.columns.length, "binding v2 = คอลัมน์ล่าสุด");
  const pb = parseBinding({ id: "stock_count", sheet: "S", v: 1, src: { run_id: "11111111-1111-1111-1111-111111111111", bogus: 1 } });
  ok(pb?.src?.run_id === "11111111-1111-1111-1111-111111111111" && !("bogus" in (pb?.src ?? {})), "binding เก็บที่มา (run_id) และตัดค่าแปลก");
  ok(parseBinding({ id: "price", sheet: "S", v: 9 })?.v === undefined, "binding v เกินรุ่น → ตัดทิ้ง");
  // แม่แบบเดิมของผู้ใช้ (ผูกรุ่น 1) ยังตรวจผ่านโครงสร้าง
  const user = (await sb.from("app_sheets").select("data,template").not("template", "is", null).is("deleted_at", null).eq("title", "ตั้งราคาสินค้า · แม่แบบ").limit(1).maybeSingle()).data;
  if (user) { const b0 = parseBinding(user.template)!; ok(validateAgainstTemplate(user.data as Workbook, resolveTemplate(b0)!, b0).structureOk, "ไฟล์แม่แบบราคาเดิมของผู้ใช้ (รุ่น 1) ยังผ่านการตรวจโครงสร้าง (อ่านอย่างเดียว)"); }

  // ────────────────────────────── ② ตัวจำลอง = SQL ──────────────────────────────
  console.log("② ตัวจำลองราคา = pos_effective_prices จริง (ธุรกรรมย้อนกลับ)");
  const prods = (await sb.from("products").select("id,sku,brand_id,category_id,price,is_active").not("brand_id", "is", null).order("sku").limit(400)).data!;
  const withCat = prods.filter((p) => p.category_id);
  const pick = [...withCat.slice(0, 20), ...prods.filter((p) => !p.category_id)].slice(0, 66);
  ok(pick.length >= 60, `เลือกสินค้าจริง ${pick.length} SKU`);
  const branches = (await sb.from("branches").select("id,code").eq("is_active", true).order("code").limit(3)).data!;
  const B1 = branches[0].id, B2 = branches[1].id;
  const base = Date.now();
  const iso = (d: number, h = 0) => new Date(base + d * 86400_000 + h * 3600_000).toISOString();
  const brandA = pick[0].brand_id as string, catA = withCat[0]?.category_id as string | undefined;
  const prices = new Map(pick.map((p, i) => [p.id, i % 9 === 8 ? 0 : [1990, 2490, 999, 15900, 459, 3290, 1290, 74.5][i % 8]]));
  const R = (o: Partial<SimRule> & { id: string }): SimRule => ({ name: o.id, price_type: "monthly", scope: "sku", brand_id: null, category_id: null, product_ids: [], mode: "percent", value: 10, rounding: "baht", branch_ids: [], starts_at: iso(-3), ends_at: iso(10), status: "active", created_at: iso(-5), days_of_week: null, time_from: null, time_to: null, ...o });
  const uuid = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const rules: SimRule[] = [
    R({ id: uuid(1), scope: "brand", brand_id: brandA, mode: "percent", value: 15, rounding: "baht" }),
    ...(catA ? [R({ id: uuid(2), scope: "category", category_id: catA, mode: "amount", value: 100, rounding: "end9" })] : []),
    R({ id: uuid(3), product_ids: pick.slice(0, 10).map((p) => p.id), mode: "percent", value: 12.5, rounding: "down10" }),
    R({ id: uuid(4), product_ids: pick.slice(5, 15).map((p) => p.id), mode: "price", value: 888, starts_at: iso(-1), created_at: iso(-4) }), // เริ่มทีหลัง → ชนะ uuid3 ที่ทับกัน
    R({ id: uuid(5), product_ids: pick.slice(15, 25).map((p) => p.id), mode: "percent", value: 33, rounding: "none", branch_ids: [B1] }),
    R({ id: uuid(6), product_ids: pick.slice(25, 35).map((p) => p.id), mode: "amount", value: 50, rounding: "baht", days_of_week: [new Date(base + 7 * 3600_000).getUTCDay()], time_from: "00:00", time_to: "23:59:59" }),
    R({ id: uuid(7), product_ids: pick.slice(35, 45).map((p) => p.id), mode: "percent", value: 20, starts_at: iso(2), ends_at: iso(5) }), // อนาคต
    R({ id: uuid(8), product_ids: pick.slice(45, 55).map((p) => p.id), mode: "percent", value: 99.9, rounding: "end9" }),
    R({ id: uuid(9), product_ids: pick.slice(55, 66).map((p) => p.id), mode: "amount", value: 100000, rounding: "baht" }), // ลดจนติดลบ → ไม่มีผล
    R({ id: uuid(10), product_ids: pick.slice(0, 5).map((p) => p.id), mode: "price", value: 777, status: "paused" }),
    R({ id: uuid(11), product_ids: pick.slice(40, 50).map((p) => p.id), mode: "percent", value: 5, starts_at: iso(-3), created_at: iso(-1) }), // เวลาเริ่มเท่ากับ uuid?, สร้างทีหลัง
    R({ id: uuid(12), product_ids: pick.slice(30, 40).map((p) => p.id), mode: "percent", value: 7, time_from: "22:00", time_to: "02:00" }), // ข้ามคืน
  ];
  const sched: SimSchedule[] = [{ product_id: pick[3].id, price: 1500, effective_at: iso(-0.01), status: "pending" }, { product_id: pick[4].id, price: 4000, effective_at: iso(3), status: "pending" }];
  const times = [iso(0), iso(3, 1), iso(0, 13.5), iso(1, 23)];
  const sql = [`begin;`,
    ...pick.map((p) => `update products set price = ${prices.get(p.id)} where id = ${q(p.id)};`),
    ...rules.map((r) => `insert into pos_price_rules(id,name,price_type,scope,brand_id,category_id,product_ids,mode,value,rounding,branch_ids,starts_at,ends_at,status,created_at,days_of_week,time_from,time_to) values (${q(r.id)},${q(r.name)},'monthly',${q(r.scope)},${r.brand_id ? q(r.brand_id) : "null"},${r.category_id ? q(r.category_id) : "null"},array[${r.product_ids.map(q).join(",")}]::uuid[],${q(r.mode)},${r.value},${q(r.rounding)},array[${r.branch_ids.map(q).join(",")}]::uuid[],${q(r.starts_at)},${q(r.ends_at)},${q(r.status)},${q(r.created_at)},${r.days_of_week ? `array[${r.days_of_week.join(",")}]` : "'{}'"}::int[],${r.time_from ? q(r.time_from) : "null"},${r.time_to ? q(r.time_to) : "null"});`),
    ...sched.map((s) => `insert into price_list_schedules(product_id,price,effective_at,reason,status) values (${q(s.product_id)},${s.price},${q(s.effective_at)},'zz test','pending');`),
    `select coalesce(json_agg(json_build_object('b',x.b,'at',x.at,'id',e.product_id,'price',e.price,'list',e.list_price,'rule',e.rule_id)),'[]') from (select b, at from unnest(array[${[NONE, B1, B2].map(q).join(",")}]::uuid[]) b cross join unnest(array[${times.map(q).join(",")}]::timestamptz[]) at) x cross join lateral pos_effective_prices(x.b, array[${pick.map((p) => q(p.id)).join(",")}]::uuid[], x.at) e;`,
    `rollback;`].join("\n");
  const sqlRows = JSON.parse(psql(sql).trim().split("\n").filter(Boolean).pop()!) as { b: string; at: string; id: string; price: number; list: number; rule: string | null }[];
  let same = 0; const diffs: unknown[] = [];
  for (const x of sqlRows) {
    const p = pick.find((y) => y.id === x.id)!;
    const s = simulateEffective({ id: p.id, brand_id: p.brand_id, category_id: p.category_id, price: prices.get(p.id)! }, rules, sched, x.b, new Date(x.at).toISOString());
    if (Math.abs(s.price - Number(x.price)) < 0.001 && Math.abs(s.list_price - Number(x.list)) < 0.001 && (s.rule_id ?? null) === (x.rule ?? null)) same++; else diffs.push({ sku: p.sku, at: x.at, b: x.b, sql: x, sim: { price: s.price, list: s.list_price, rule: s.rule_id } });
  }
  ok(sqlRows.length === pick.length * 3 * times.length && same === sqlRows.length, `ตัวจำลองตรง SQL ${same}/${sqlRows.length} กรณี (${pick.length} SKU × 3 สาขา × ${times.length} เวลา · กฎ sku/หมวด/แบรนด์/สาขา/ช่วงวัน-เวลา/ข้ามคืน/อนาคต/หยุด/ติดลบ + ราคาตั้งล่วงหน้า)`, diffs.slice(0, 3));
  ok(sqlRows.some((x) => x.rule === uuid(4)) && sqlRows.some((x) => x.rule === uuid(6)) && sqlRows.some((x) => x.rule === uuid(7)) && !sqlRows.some((x) => x.rule === uuid(10) || x.rule === uuid(9)), "ครอบคลุม: กฎเริ่มทีหลังชนะ · ช่วงวัน · อนาคต · หยุดไว้/ติดลบไม่มีผล");
  ok(ruleValue("percent", 15, 1990, "baht") === 1692 && ruleValue("percent", 15, 1990, "none") === 1691.5 && ruleValue("amount", 100, 1990, "end9") === 1889, "สูตรปัดเศษ = pos_price_rule_value (1990 −15% = 1,691.50 → 1,692)");
  const r1 = psql(`select pos_price_rule_value('percent',15,1990,'baht'), pos_price_rule_value('percent',33,74.5,'none'), pos_price_rule_value('percent',12.5,2490,'down10');`).trim();
  ok(r1 === `1692|${ruleValue("percent", 33, 74.5, "none")}|${ruleValue("percent", 12.5, 2490, "down10")}`, `ปัดเศษตรง SQL ทุกแบบ (${r1})`);

  // ────────────────────────────── ③ พรีวิวราคา ──────────────────────────────
  console.log("③ พรีวิวราคา (แคตตาล็อกจริง · ราคา/ต้นทุนสมมติในหน่วยความจำ)");
  const pf = await templateRows(sb, OWNER, price, { mode: "current", scope: "all" }, "th");
  ok(pf.rows.length > 1000 && "cur_list" in pf.rows[0] && pf.rows.every((r) => r.new_list == null), `เติมจากระบบ (create_from_template prefill): ${pf.rows.length} แถว · ราคาหลักใหม่ว่าง`);
  // เลือก 60 แถวที่เป็นสินค้าใน pick เพื่อให้ราคา/ต้นทุนสมมติ
  const pickSku = new Set(pick.map((p) => p.sku));
  const rowsP = pf.rows.filter((r) => pickSku.has(String(r.sku)));
  const built = templateSheetWithRows(price, rowsP, "th");
  const wb = wbOf(built.sheet); const bind: TemplateBinding = newBinding(price, built.sheet.name);
  const C = (k: string) => colIdx(price, k);
  const rowOfSku = (sku: string) => 1 + rowsP.findIndex((r) => r.sku === sku);
  const costs = new Map(pick.map((p, i) => [p.id, Math.round((prices.get(p.id)! / 1.07) * (i % 5 === 0 ? 0.95 : 0.6) * 100) / 100]));
  const patch = (list: { id: string; price: number; cost: number | null; is_active: boolean }[]) => list.map((p) => pickSku.has((p as unknown as { sku: string }).sku) ? { ...p, price: prices.get(p.id)!, cost: costs.get(p.id)! } : p) as never;
  const P = (sku: string) => pick.find((p) => p.sku === sku)!;
  const sk = rowsP.map((r) => String(r.sku)).filter((s) => prices.get(P(s).id)! > 0);
  const used = new Set<string>();
  const take = (f: (s: string) => boolean) => { const x = sk.find((y) => !used.has(y) && f(y)); if (x) used.add(x); return x!; };
  const in4 = new Set(pick.slice(5, 15).map((p) => p.id)), in3only = new Set(pick.slice(0, 5).map((p) => p.id));
  const sOverlapLost = take((x) => in4.has(P(x).id)), sOverlapWin = take((x) => in3only.has(P(x).id)), sPct = take((x) => prices.get(P(x).id)! >= 500);
  const sNormal = take(() => true), sBelow = take(() => true), sTypo = take(() => true), sRound = take((x) => prices.get(P(x).id)! >= 500), sInactive = take((x) => !P(x).is_active);
  ok(!!(sOverlapLost && sOverlapWin && sPct && sNormal && sBelow && sTypo && sRound), "เลือกแถวทดสอบครบทุกกรณี", { sOverlapLost, sOverlapWin, sPct });
  // ปกติ: ลด 10% · ต่ำกว่าทุน: ตั้งราคาพิเศษต่ำกว่าทุน · พิมพ์ผิดหลัก: ราคาหลักใหม่ ×10 · ช่วงทับ (กฎเดิม uuid4 เริ่ม -1 วัน ชนะกฎใหม่ที่เริ่มย้อนหลัง -2 วัน) · ช่วงทับแต่กฎใหม่ชนะ
  setCell(wb, addr(rowOfSku(sNormal), C("special")), "10%");
  setCell(wb, addr(rowOfSku(sBelow), C("special")), Math.max(1, Math.floor(costs.get(P(sBelow).id)! * 0.5)));
  setCell(wb, addr(rowOfSku(sTypo), C("new_list")), prices.get(P(sTypo).id)! * 10);
  const ymd = (d: number) => new Date(base + d * 86400_000 + 7 * 3600_000).toISOString().slice(0, 10);
  setCell(wb, addr(rowOfSku(sOverlapLost), C("special")), "5%"); setCell(wb, addr(rowOfSku(sOverlapLost), C("start")), ymd(-2)); setCell(wb, addr(rowOfSku(sOverlapLost), C("end")), ymd(4));
  setCell(wb, addr(rowOfSku(sOverlapWin), C("special")), "-50"); setCell(wb, addr(rowOfSku(sOverlapWin), C("type")), "ราคาอีเวนต์");
  if (sInactive) setCell(wb, addr(rowOfSku(sInactive), C("new_list")), 5000);
  setCell(wb, addr(rowOfSku(sPct), C("special")), 15); // พิมพ์ 15 กับสินค้าราคาหลักพัน (น่าจะตั้งใจ %)
  setCell(wb, addr(rowOfSku(sRound), C("special")), "15%"); setCell(wb, addr(rowOfSku(sRound), C("rounding")), "ลงท้ายด้วย 9");
  const unkRow = rowsP.length + 1; setCell(wb, addr(unkRow, C("sku")), "ZZ-NOPE-999"); setCell(wb, addr(unkRow, C("new_list")), 100);
  const opts = { products: patch, rules, schedules: sched, offline: true };
  const pv = await buildPreview(sb, OWNER, price, bind, wb, "th", 1, opts);
  const row = (s: string) => pv.rows.find((r) => r.sku === s)!;
  const has = (s: string, code: string) => !!row(s)?.msgs.some((m) => m.code === code);
  ok(row(sNormal).cells.eff.changed === true && row(sNormal).status !== "error", `ปกติ: ${sNormal} ${row(sNormal).cells.eff.cur} → ${row(sNormal).cells.eff.next} (${row(sNormal).cells.eff.pct}%)`);
  ok(has(sBelow, "below_cost") && row(sBelow).status === "warn", `ต่ำกว่าทุน: ${sBelow} เตือน below_cost`);
  ok(has(sTypo, "typo_digits"), `พิมพ์ผิดหลัก: ${sTypo} ราคาหลัก ×10 เตือน typo_digits`);
  ok(has(sOverlapLost, "overlap_lost"), `ช่วงเวลาทับ: ${sOverlapLost} กฎเดิมเริ่มทีหลังชนะ → เตือน "จะไม่มีผล"`, row(sOverlapLost)?.msgs);
  ok(has(sOverlapWin, "overlap") && row(sOverlapWin).cells.rule.next !== null, `ช่วงเวลาทับแต่กฎใหม่ชนะ: ${sOverlapWin} แจ้ง overlap`, row(sOverlapWin)?.msgs);
  if (sInactive) ok(has(sInactive, "inactive"), `สินค้าปิดขาย: ${sInactive} เตือน`);
  ok(row(sPct).msgs.some((m) => /%/.test(m.text)) || pv.findings.some((f) => f.id === "pct_as_price"), `ใส่ 15 กับสินค้าราคาหลักพัน → สงสัยว่าเป็น %`);
  ok(has(sRound, "rounding") || row(sRound).cells.eff.next === ruleValue("percent", 15, prices.get(P(sRound).id)!, "end9"), `ปัดเศษ “ลงท้ายด้วย 9” = ${row(sRound).cells.eff.next}`);
  ok(row("ZZ-NOPE-999")?.status === "error" && pv.blocking > 0 && pv.applyable === false, "SKU ไม่พบ = ผิด → ปุ่มนำไปใช้ปิด");
  ok(pv.can_cost && pv.columns.some((c) => c.key === "margin"), "เจ้าของเห็นต้นทุน/กำไร");
  // พรีวิว "หลังแก้" = ระบบจริงหลังนำเข้า (เลียนแบบ pos_import_prices ทีละแถว ในธุรกรรมที่ย้อนกลับ)
  const expect = (pv.expect ?? []).filter((e) => pick.some((p) => p.id === e.product_id));
  const okRows = pv.rows.filter((r) => r.product_id && expect.some((e) => e.product_id === r.product_id));
  const imp = okRows.map((r) => {
    const recRow = wb.sheets[0].cells; void recRow;
    const e = expect.find((x) => x.product_id === r.product_id)!;
    return { e, newList: r.cells.list.changed ? (r.cells.list.next as number) : null, period: r.cells.period.changed ? String(r.cells.period.next) : null };
  });
  // อ่านกฎใหม่ของแต่ละแถวจากชีต → ใช้ parsePriceRows ผ่านพรีวิว (period text) ไม่ได้ ⇒ ดึงจาก expect + ชีต: ใช้ rule ที่พรีวิวเห็นในชีต
  const ruleRows: string[] = [];
  for (const x of imp) {
    const sku = pick.find((p) => p.id === x.e.product_id)!.sku, rr = rowOfSku(sku);
    const sp = wb.sheets[0].cells[addr(rr, C("special"))]?.v;
    if (sp == null) continue;
    const st = String(wb.sheets[0].cells[addr(rr, C("start"))]?.v ?? ymd(0)), en = String(wb.sheets[0].cells[addr(rr, C("end"))]?.v ?? (pv.context as { defaults: { to: string } }).defaults.to);
    const s = String(sp); const mode = /%/.test(s) ? "percent" : /^-/.test(s) ? "amount" : "price"; const val = Math.abs(Number(s.replace(/[%\s]/g, "")));
    const rnd = sku === sRound ? "end9" : "baht";
    ruleRows.push(`insert into pos_price_rules(name,price_type,scope,brand_id,product_ids,mode,value,rounding,branch_ids,starts_at,ends_at,created_at) select 'zz-import','monthly','sku',brand_id,array[id],${q(mode)},${val},${q(rnd)},'{}',${q(new Date(`${st}T00:00:00+07:00`).toISOString())},${q(new Date(new Date(`${en}T00:00:00+07:00`).getTime() + 86400_000).toISOString())},now() from products where id=${q(x.e.product_id)};`);
  }
  const sql2 = [`begin;`, ...pick.map((p) => `update products set price = ${prices.get(p.id)} where id = ${q(p.id)};`),
    ...rules.map((r) => `insert into pos_price_rules(id,name,price_type,scope,brand_id,category_id,product_ids,mode,value,rounding,branch_ids,starts_at,ends_at,status,created_at,days_of_week,time_from,time_to) values (${q(r.id)},${q(r.name)},'monthly',${q(r.scope)},${r.brand_id ? q(r.brand_id) : "null"},${r.category_id ? q(r.category_id) : "null"},array[${r.product_ids.map(q).join(",")}]::uuid[],${q(r.mode)},${r.value},${q(r.rounding)},array[${r.branch_ids.map(q).join(",")}]::uuid[],${q(r.starts_at)},${q(r.ends_at)},${q(r.status)},${q(r.created_at)},${r.days_of_week ? `array[${r.days_of_week.join(",")}]` : "'{}'"}::int[],${r.time_from ? q(r.time_from) : "null"},${r.time_to ? q(r.time_to) : "null"});`),
    ...sched.map((s) => `insert into price_list_schedules(product_id,price,effective_at,reason,status) values (${q(s.product_id)},${s.price},${q(s.effective_at)},'zz test','pending');`),
    ...imp.filter((x) => x.newList != null).map((x) => `update products set price = ${x.newList} where id = ${q(x.e.product_id)};`), ...ruleRows,
    `select coalesce(json_agg(json_build_object('id',e.product_id,'price',e.price,'list',e.list_price,'at',x.at)),'[]') from (values ${expect.map((e) => `(${q(e.product_id)}::uuid, ${q(e.branch ?? NONE)}::uuid, greatest(now(), ${q(e.at ?? new Date().toISOString())}::timestamptz))`).join(",")}) x(id,b,at) cross join lateral pos_effective_prices(x.b, array[x.id], x.at) e;`,
    `rollback;`].join("\n");
  const after = JSON.parse(psql(sql2).trim().split("\n").filter(Boolean).pop()!) as { id: string; price: number; list: number }[];
  let match = 0; const mm: unknown[] = [];
  for (const e of expect) { const a = after.find((x) => x.id === e.product_id); if (a && Math.abs(Number(a.price) - e.eff!) < 0.005 && Math.abs(Number(a.list) - e.list!) < 0.005) match++; else mm.push({ sku: e.sku, expect: e, actual: a }); }
  ok(expect.length >= 5 && match === expect.length, `“หลังแก้” ในพรีวิว = ระบบจริงหลังนำเข้า ${match}/${expect.length} (นำเข้าจำลองในธุรกรรม ROLLBACK)`, mm.slice(0, 3));
  // ตรวจว่าไม่มีอะไรค้าง
  ok(psql(`select count(*) from pos_price_rules where name in ('zz-import') or id::text like 'aaaaaaaa-0000-4000-8000-%';`).trim() === "0" && psql(`select count(*) from price_list_schedules where reason='zz test';`).trim() === "0", "ROLLBACK แล้ว — ไม่มีกฎ/ราคาตั้งล่วงหน้าทดสอบค้างในระบบ");
  ok(psql(`select count(*) from products where id in (${pick.map((p) => q(p.id)).join(",")}) and price <> 0 and price is not null;`).trim() === String(pick.filter((p) => Number(p.price) > 0).length), "ราคาสินค้าจริงไม่ถูกแก้ (ย้อนกลับครบ)");
  // พรีวิวกับข้อมูลจริง (ไม่จำลอง) — ปัจจุบันจาก RPC จริง · ทุกแถวตรงกับตัวจำลอง (ไม่มี sim_mismatch)
  const wbReal = wbOf(templateSheetWithRows(price, pf.rows.slice(0, 120), "th").sheet); const bReal = newBinding(price, wbReal.sheets[0].name);
  for (let i = 1; i <= 120; i += 3) setCell(wbReal, addr(i, C("new_list")), 1000 + i);
  for (let i = 2; i <= 120; i += 3) setCell(wbReal, addr(i, C("special")), "-5%");
  const pvReal = await buildPreview(sb, OWNER, price, bReal, wbReal, "en", 1);
  ok(!pvReal.rows.some((r) => r.msgs.some((m) => m.code === "sim_mismatch")) && pvReal.rows.length === 120, `ข้อมูลจริง 120 แถว: “ปัจจุบัน” จาก pos_effective_prices ตรงตัวจำลองทุกแถว`);
  ok(pvReal.rows.filter((r) => r.cells.list?.changed).length >= 40, `ข้อมูลจริง: ราคาหลักเปลี่ยน ${pvReal.rows.filter((r) => r.cells.list?.changed).length} แถว (ภาษาอังกฤษ: ${pvReal.rows.find((r) => r.msgs.length)?.msgs[0]?.text.slice(0, 40)})`);
  ok(pvReal.fp === templateFingerprint(wbReal, price, bReal), "ลายนิ้วมือพรีวิว = ลายนิ้วมือชีต (ใช้ตัดสินว่าพรีวิวสด)");

  // ────────────────────────────── ④ สิทธิ์ ──────────────────────────────
  console.log("④ สิทธิ์: ต้นทุนไม่หลุด");
  const leak = (p: Preview, c: Map<string, number>) => { const js = JSON.stringify(p); return [...c.values()].filter((v) => v > 0 && js.includes(`${v}`) && String(v).length >= 5); };
  const pvNo = await buildPreview(sb, NOCOST, price, bind, wb, "th", 1, opts);
  ok(!pvNo.can_cost && !pvNo.columns.some((c) => c.cost) && pvNo.rows.every((r) => !("margin" in r.cells) && !("cost" in r.cells)), "ไม่มี report.cost → ไม่มีคอลัมน์ต้นทุน/กำไร");
  ok(!pvNo.rows.some((r) => r.msgs.some((m) => m.code === "below_cost")) && leak(pvNo, costs).length === 0, "ไม่มี report.cost → ไม่มีเตือนต่ำกว่าทุน และไม่มีตัวเลขต้นทุนใน JSON", leak(pvNo, costs));
  const pvHid = await buildPreview(sb, HIDDEN, price, bind, wb, "th", 1, opts);
  ok(!pvHid.can_cost && leak(pvHid, costs).length === 0, "ถูกซ่อนคอลัมน์ต้นทุน (field_access) → ไม่เห็นต้นทุน");
  const BRAND_DENY = who("branddeny", { brandAccess: { [brandA]: { perms: { "report.cost": "deny" } } } });
  const pvBd = await buildPreview(sb, BRAND_DENY, price, bind, wb, "th", 1, opts);
  const brandRows = pvBd.rows.filter((r) => r.product_id && pick.find((p) => p.id === r.product_id)?.brand_id === brandA);
  ok(brandRows.length > 0 && brandRows.every((r) => r.cells.cost?.cur == null && r.cells.margin?.cur == null), `ACL รายแบรนด์ (ห้ามดูต้นทุนแบรนด์ A) → ${brandRows.length} แถวแบรนด์ A ไม่มีต้นทุน`);
  let threw = ""; try { await buildPreview(sb, NOCOST, templateById("cost")!, newBinding(templateById("cost")!, "x"), wb, "th", 1); } catch (e) { threw = e instanceof Error ? e.message : String(e); }
  ok(/ต้นทุน/.test(threw), "ไม่มี report.cost → พรีวิวต้นทุนถูกปฏิเสธ (403)");
  const b1Brand = (await sb.from("branches").select("brand_id").eq("id", B1).single()).data!.brand_id as string;
  const BR = who("branch", { scope: "branch", branches: [B1], brands: [b1Brand] });
  const b1Skus = new Set(((await sb.from("products").select("sku").eq("brand_id", b1Brand).limit(50)).data ?? []).map((x) => x.sku));
  const wbB = wbOf(templateSheetWithRows(price, pf.rows.filter((r) => b1Skus.has(String(r.sku))).slice(0, 3), "th").sheet); const bB = newBinding(price, wbB.sheets[0].name);
  setCell(wbB, addr(1, C("special")), "10%"); setCell(wbB, addr(1, C("branches")), branches[1].code);
  const pvBr = await buildPreview(sb, BR, price, bB, wbB, "th", 1, opts);
  ok(pvBr.rows[0]?.msgs.some((m) => m.code === "branch_scope") && pvBr.rows[0].status === "error", `สาขานอกสิทธิ์ (${branches[1].code}) → ผิด branch_scope`, pvBr.rows[0]?.msgs);
  let deny = ""; try { await templateRows(sb, who("noprice", { allow: ["sheet.use", "product.view"] }), templateById("cost")!, { mode: "current" }, "th"); } catch (e) { deny = String(e); }
  void deny;

  // ────────────────────────────── ⑤ แม่แบบอื่น ──────────────────────────────
  console.log("⑤ ต้นทุน · ผลนับ · แคมเปญ · ข้อมูลสินค้า · reconcile");
  const cost = templateById("cost")!;
  const cRows = (await templateRows(sb, OWNER, cost, { mode: "current", scope: "all" }, "th")).rows.filter((r) => pickSku.has(String(r.sku))).slice(0, 12);
  const wbC = wbOf(templateSheetWithRows(cost, cRows, "th").sheet); const bC = newBinding(cost, wbC.sheets[0].name);
  const CI = (k: string) => colIdx(cost, k);
  const cs = cRows.map((r) => String(r.sku));
  setCell(wbC, addr(1, CI("cost")), Math.round(costs.get(P(cs[0]).id)! * 1.1 * 100) / 100);
  setCell(wbC, addr(2, CI("cost")), costs.get(P(cs[1]).id)! * 10);
  setCell(wbC, addr(3, CI("cost")), Math.round(prices.get(P(cs[2]).id)! * 1.5));
  setCell(wbC, addr(4, CI("cost")), "abc");
  setCell(wbC, addr(13, CI("sku")), cs[0]); setCell(wbC, addr(13, CI("cost")), 5);
  const pvC = await buildPreview(sb, OWNER, cost, bC, wbC, "th", 1, opts);
  const rc = (i: number) => pvC.rows.find((r) => r.r === i)!;
  ok(rc(1).cells.cost.changed && rc(1).status !== "error", `ต้นทุนปกติ +10%: ${rc(1).cells.cost.cur} → ${rc(1).cells.cost.next} · กำไร ${rc(1).cells.margin.cur}% → ${rc(1).cells.margin.next}%`);
  ok(rc(2).msgs.some((m) => m.code === "typo_digits"), "ต้นทุน ×10 → typo_digits");
  ok(prices.get(P(cs[2]).id)! === 0 || rc(3).msgs.some((m) => m.code === "below_cost"), "ต้นทุนสูงกว่าราคาขาย → เตือน");
  ok(rc(4).status === "error" && rc(13).status === "error" && pvC.applyable === false, "ค่าไม่ใช่ตัวเลข + SKU ซ้ำ = ผิด (ตรงกับ /api/admin/costs)");

  const sc = templateById("stock_count")!;
  const runs = (await sb.from("pos_count_runs").select("id").not("session_id", "is", null).limit(1)).data ?? [];
  const wbS = wbOf(templateSheetWithRows(sc, [{ sku: pick[0].sku, counted: 3 }, { sku: "ZZ-NOT-IN-RUN", counted: 1 }], "th").sheet);
  const pvS0 = await buildPreview(sb, OWNER, sc, newBinding(sc, wbS.sheets[0].name), wbS, "th", 1);
  ok(!pvS0.review_only && pvS0.notes.some((n) => /รอบนับ/.test(n)) && !pvS0.applyable, "ผลนับที่ไม่ได้มาจากรอบนับ → แจ้งให้สร้างจากรอบนับ · นำไปใช้ไม่ได้ (นำไปใช้จริงทดสอบใน test-sheet-apply-review.ts)");
  if (runs.length) {
    const sRows = (await templateRows(sb, OWNER, sc, { mode: "count_run", run_id: runs[0].id }, "th")).rows;
    const wbS2 = wbOf(templateSheetWithRows(sc, sRows, "th").sheet); const bS2 = newBinding(sc, wbS2.sheets[0].name, { run_id: runs[0].id });
    const pvS = await buildPreview(sb, OWNER, sc, bS2, wbS2, "th", 1);
    ok(pvS.rows.length === sRows.length, `ผลนับจากรอบนับจริง ${sRows.length} แถว`);
  } else console.log("  · ยังไม่มีรอบนับที่เริ่มนับ — ข้ามการเทียบรอบนับจริง");

  const camp = templateById("campaign_sku")!;
  const cmp = (await sb.from("campaigns").select("id,name,eligible_scope,active").is("archived_at", null).eq("eligible_scope", "selected").limit(1).maybeSingle()).data;
  if (cmp) {
    const cr = (await templateRows(sb, OWNER, camp, { mode: "campaign", campaign_id: cmp.id }, "th")).rows;
    const wbK = wbOf(templateSheetWithRows(camp, cr, "th").sheet); const bK = newBinding(camp, wbK.sheets[0].name, { campaign_id: cmp.id });
    const KI = (k: string) => colIdx(camp, k);
    const n = cr.length;
    setCell(wbK, addr(n + 1, KI("sku")), cr[0]?.sku ?? pick[0].sku); setCell(wbK, addr(n + 1, KI("role")), "ร่วมรายการ");
    setCell(wbK, addr(n + 2, KI("sku")), "ZZ-NOPE-1"); setCell(wbK, addr(n + 2, KI("role")), "eligible");
    const inactive = pick.find((p) => !p.is_active)!;
    setCell(wbK, addr(n + 3, KI("sku")), inactive.sku); setCell(wbK, addr(n + 3, KI("role")), "ร่วมรายการ");
    const pvK = await buildPreview(sb, OWNER, camp, bK, wbK, "th", 1);
    ok(pvK.rows.some((r) => r.msgs.some((m) => m.code === "duplicate")) && pvK.rows.some((r) => r.msgs.some((m) => m.code === "unknown_sku")), `แคมเปญ “${cmp.name}”: ซ้ำ + SKU ไม่พบ = ผิด`);
    ok(pvK.rows.some((r) => r.sku === inactive.sku && r.msgs.some((m) => m.code === "inactive" && (cmp.active ? m.level === "error" : true))), "สินค้าปิดขายในแคมเปญที่เปิดอยู่ = ผิด (ตรงกับ campaignReferences)");
    ok(pvK.findings.some((f) => f.id === "system_fail" || f.id === "system_ok"), `ตัวตรวจของหน้าแคมเปญรันแล้ว: ${pvK.findings.map((f) => `${f.id}: ${f.detail}`).join(" | ").slice(0, 160)}`);
    const wbK2 = wbOf(templateSheetWithRows(camp, cr, "th").sheet);
    const pvK2 = await buildPreview(sb, OWNER, camp, newBinding(camp, wbK2.sheets[0].name, { campaign_id: cmp.id }), wbK2, "th", 1);
    ok(pvK2.rows.every((r) => !Object.values(r.cells).some((c) => c.changed) || r.msgs.some((m) => m.code === "added")) && !pvK2.rows.some((r) => r.status === "remove"), `ชีตจากแคมเปญที่ไม่แก้ = ไม่มีรายการเปลี่ยน (${cr.length} แถว)`);
    if (cr.length) { const wbK3 = wbOf(templateSheetWithRows(camp, cr.slice(1), "th").sheet); const pvK3 = await buildPreview(sb, OWNER, camp, newBinding(camp, wbK3.sheets[0].name, { campaign_id: cmp.id }), wbK3, "th", 1); ok(pvK3.rows.some((r) => r.status === "remove" && r.sku === cr[0].sku), "ลบแถวออกจากชีต → พรีวิวแสดง “จะถูกเอาออก”"); }
  }

  const bulk = templateById("product_bulk")!;
  const bRows = (await templateRows(sb, OWNER, bulk, { mode: "filter", status: "inactive" }, "th")).rows.slice(0, 15);
  const wbP = wbOf(templateSheetWithRows(bulk, bRows, "th").sheet); const bP = newBinding(bulk, wbP.sheets[0].name);
  const PI = (k: string) => colIdx(bulk, k);
  const noPrice = bRows.findIndex((r) => !(Number(r.cur_price) > 0));
  if (noPrice >= 0) setCell(wbP, addr(noPrice + 1, PI("activate")), true);
  setCell(wbP, addr(2, PI("brand")), "ZZ ไม่มีแบรนด์นี้");
  const stocked = (await sb.from("stock_levels").select("product_id").neq("qty_on_hand", 0).limit(200)).data ?? [];
  const sp = (await sb.from("products").select("sku,track_serial").in("id", stocked.map((x) => x.product_id).slice(0, 100)).limit(1)).data?.[0];
  if (sp) { const at = bRows.length + 1; setCell(wbP, addr(at, PI("sku")), sp.sku); setCell(wbP, addr(at, PI("track_serial")), !sp.track_serial); }
  const pvP = await buildPreview(sb, OWNER, bulk, bP, wbP, "th", 1);
  if (noPrice >= 0) ok(pvP.rows.find((r) => r.r === noPrice + 1)?.msgs.some((m) => m.code === "not_ready"), "เปิดขายสินค้าที่ยังไม่มีราคา → ผิด not_ready (กติกา pos_review_product)");
  ok(pvP.rows.find((r) => r.r === 2)?.msgs.some((m) => m.code === "unknown_brand"), "แบรนด์ที่ไม่มี → ผิด");
  if (sp) ok(pvP.rows.find((r) => r.sku === sp.sku)?.msgs.some((m) => m.code === "serial_policy"), `เปลี่ยน SN ของสินค้าที่มีสต๊อก (${sp.sku}) → ผิด serial_policy`);

  // reconcile: คาดค่าตามระบบตอนนี้ → ตรงทั้งหมด · คาดผิด → ไม่ตรง
  const curList = pvReal.rows.filter((r) => r.product_id).slice(0, 30).map((r) => ({ product_id: r.product_id!, sku: r.sku, list: r.cells.list.cur as number, eff: r.cells.eff.cur as number }));
  const rec1 = await reconcile(sb, OWNER, "price", curList);
  ok(rec1.matched === rec1.total && rec1.total === 30, `reconcile ราคาปัจจุบัน: ตรง ${rec1.matched}/${rec1.total}`);
  const rec2 = await reconcile(sb, OWNER, "price", curList.map((x, i) => (i < 3 ? { ...x, list: x.list + 1 } : x)));
  ok(rec2.matched === 27 && rec2.mismatches.length >= 3, `reconcile จับค่าที่ไม่ตรงได้ (${rec2.matched}/${rec2.total})`);
  let rc3 = ""; try { await reconcile(sb, NOCOST, "cost", [{ product_id: pick[0].id, sku: pick[0].sku, cost: 1 }]); } catch (e) { rc3 = String(e); }
  ok(/ต้นทุน/.test(rc3), "reconcile ต้นทุนโดยไม่มีสิทธิ์ → ปฏิเสธ");

  // AI ตรวจ (ถ้ามีคีย์) — คำสั่งแก้ทุกข้อผ่านตัวตรวจแม่แบบ · ไม่มีข้อมูลส่วนบุคคล
  if (process.env.SKIP_AI !== "1") {
    const ai = await aiReviewPreview(pv, price, bind, wb, "th");
    ok(["anthropic", "deepseek", "rules"].includes(ai.source) && typeof ai.summary === "string", `AI ตรวจ: ${ai.source}${ai.model ? ` (${ai.model})` : ""} · ${ai.verdict} · ข้อสังเกต ${ai.findings.length} · คำสั่งแก้ ${ai.fixes.length} — ${ai.summary.slice(0, 120)}`);
    ok(ai.fixes.every((f) => { const col = price.columns.find((c) => c.key === f.col); return !!col && !col.info && !("error" in readTplValue(col, f.op.t === "cell" ? f.op.v : null)); }), "คำสั่งแก้จาก AI ทุกข้ออยู่ในคอลัมน์ที่แก้ได้และผ่านตัวตรวจแม่แบบ");
    ok(ai.verdict !== "ok", "มีแถวผิด → ผล AI ไม่เป็น “ok” (กฎเข้มกว่า AI เสมอ)");
  }

  console.log(`\nผล: ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
