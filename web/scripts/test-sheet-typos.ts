// =====================================================================
// ทดสอบตัวจับคำผิดของชีตแม่แบบ (lib/sheets/template-lint) — ชุดคำผิด ≥ 40 แบบ ครบ 5 แม่แบบ · อ่านอย่างเดียว (ไม่เขียนระบบ)
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-sheet-typos.ts
//   ① ชีตสะอาด (สินค้าจริงจากแคตตาล็อก · เติมแบบเดียวกับ "สร้างจากแม่แบบ") → ต้องไม่มี "ผิด" สักข้อ (false error = 0)
//      หมายเหตุ: แคตตาล็อกจริงส่วนใหญ่ยังไม่มีราคา/ต้นทุน → ราคา/ต้นทุนที่ใช้คิดเป็นค่าสมมติในหน่วยความจำ (SKU/ชื่อ/แบรนด์/หมวด/สาขา = ของจริง)
//   ② ชุดคำผิดที่ตั้งใจใส่ทีละข้อบนสำเนาชีตสะอาด → นับว่าจับได้เมื่อมี ผิด/เตือน ที่แถวนั้น · วัดอัตราจับได้ (เป้า ≥ 95%) + คำแก้ที่ถูกต้อง
//   ③ ชนิดช่องของทุกคอลัมน์ทุกแม่แบบ · ตัวอ่านค่าที่พิมพ์ (วันที่ พ.ศ./เลขไทย/ราคา-ส่วนลด) · ประเภทราคาที่เพิ่มเอง
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { TEMPLATES, newBinding, templateById, templateSheetWithRows, templateTypeDefs, readTplValue, type SheetTemplate } from "../src/lib/sheets/templates";
import { addr, dateFromSerial, serialFromDate, type Cell, type Workbook } from "../src/lib/sheets/model";
import { lintTemplate, thaiLayoutToEn, type LintCtx, type LintProduct, type LintRule } from "../src/lib/sheets/template-lint";
import { parseTyped } from "../src/lib/sheets/typed";
import { registerPriceTypes, PRICE_TYPE } from "../src/lib/pricing/rules";
import { parsePriceType } from "../src/lib/pricing/import-parse";
import { bkkToday } from "../src/lib/count-schedule";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let fails = 0, passes = 0;
const ok = (c: boolean | undefined, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 900) : ""); } };
const today = bkkToday();
const ser = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return serialFromDate(new Date(Date.UTC(y, m - 1, d))); };
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dateCell = (iso: string): Cell => ({ v: ser(iso), fmt: "date", nf: "dd/mm/bbbb" });
const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const clone = (wb: Workbook): Workbook => JSON.parse(JSON.stringify(wb));
const EN2TH: Record<string, string> = Object.fromEntries([..."abcdefghijklmnopqrstuvwxyz0123456789-"].map((ch) => { for (const th of "ฟิแกำดเ้รื่าทืนยๆพหะีอไผปจขภถุึคตชบลฃสวงมใฝ") void th; return [ch, ch]; }));

(async () => {
  // ─────────── ข้อมูลจริง ───────────
  const all: LintProduct[] = [];
  for (let f = 0; ; f += 1000) { const r = await sb.from("products").select("id,sku,name_th,price,cost,brand_id,category_id,is_active,track_serial").order("sku").range(f, f + 999); if (r.error) throw r.error; all.push(...(r.data as LintProduct[])); if ((r.data ?? []).length < 1000) break; }
  const [brR, bnR, cnR] = await Promise.all([sb.from("branches").select("id,code,name,name_th,is_active").eq("is_active", true).order("code"), sb.from("brands").select("id,name"), sb.from("categories").select("id,name_th")]);
  const branches = (brR.data ?? []) as { id: string; code: string; name: string; name_th: string | null }[];
  const brandName = new Map((bnR.data ?? []).map((x) => [x.id as string, x.name as string])), catName = new Map((cnR.data ?? []).map((x) => [x.id as string, x.name_th as string]));
  // ราคา/ต้นทุนสมมติในหน่วยความจำเมื่อแคตตาล็อกยังไม่มี (ไม่เขียนกลับ)
  const products = all.map((p) => { const base = Number(p.price) > 0 ? Number(p.price) : 490 + (hash(p.sku) % 60) * 100; return { ...p, price: base, cost: Number(p.cost) > 0 ? Number(p.cost) : Math.round((base / 1.07) * 0.62 * 100) / 100 }; });
  const priced = all.filter((p) => Number(p.price) > 0).length;
  console.log(`แคตตาล็อกจริง ${all.length} SKU (มีราคาจริง ${priced}) · สาขา ${branches.length} · แบรนด์ ${bnR.data?.length} · หมวด ${cnR.data?.length}`);
  const B0 = branches[0], B1 = branches[1];
  const pick = products.filter((p) => p.sku.length >= 6 && p.sku.length <= 40).slice(0, 300);
  const ctxRules: LintRule[] = [{ name: "[TEST] โปรเดิม", scope: "sku", product_ids: [pick[40].id], brand_id: pick[40].brand_id ?? null, category_id: null, branch_ids: [], starts_at: `${addDays(today, 5)}T00:00:00+07:00`, ends_at: `${addDays(today, 20)}T00:00:00+07:00`, status: "active" }];
  const ctx: LintCtx = { today, products, branches, branchesOutside: [], rules: ctxRules, brands: [...brandName.values()], categories: [...catName.values()], promoNames: ["โปรธันวา 2569"], costOk: () => true, be: true };
  const ctxNoRule: LintCtx = { ...ctx, rules: [] };

  // ─────────── ③ ชนิดช่องทุกคอลัมน์ + ตัวอ่าน ───────────
  console.log("③ ชนิดช่องของทุกคอลัมน์ · ตัวอ่านค่าที่พิมพ์");
  for (const t of TEMPLATES) { const d = templateTypeDefs(t, "th"); ok(t.columns.every((c, i) => !!d[i] || ["serial", "note"].includes(c.key) || (t.id === "commission" && ["code", "name"].includes(c.key))), `${t.id}: ทุกคอลัมน์มีชนิดช่อง (ยกเว้นข้อความอิสระ SN/หมายเหตุ · รหัส/ชื่อแผนค่าคอม) — ${t.columns.map((c, i) => `${c.key}:${d[i]?.t ?? "text"}${d[i]?.src ? `/${d[i]!.src}` : ""}`).join(" ")}`); }
  const pd = templateTypeDefs(templateById("price")!, "th");
  ok(pd[0].t === "product" && pd[0].fill === 1 && pd[1].t === "info" && pd[6].t === "date" && pd[6].be === true && pd[8].src === "branch" && pd[8].many && pd[9].src === "price_type" && pd[10].src === "promo" && pd[10].free && pd[11].t === "select" && pd[11].lock && pd[5].t === "pricedisc" && pd[4].t === "money" && pd[4].max === 10_000_000, "ราคา: SKU=ตัวเลือกสินค้า(เติมชื่อ) · ชื่อ=อ่านอย่างเดียว · วันที่ พ.ศ. · สาขาหลายค่า · ประเภท/ชื่อโปรจากระบบ · ปัดเศษล็อก · ราคา/ส่วนลด · เงินมีเพดาน");
  const dt = (s: string) => { const r = parseTyped({ t: "date", be: true }, s); return "cell" in r && r.cell ? dateFromSerial(r.cell.v as number).toISOString().slice(0, 10) : null; };
  ok(dt("31/12/2569") === "2026-12-31" && dt("31/12/2026") === "2026-12-31" && dt("2026-12-31") === "2026-12-31" && dt("๓๑/๑๒/๒๕๖๙") === "2026-12-31" && dt("31 ธ.ค. 69") === "2026-12-31" && dt("31/12/69") === "2026-12-31", "ช่องวันที่รับ 31/12/2569 · 31/12/2026 · ISO · เลขไทย · \"31 ธ.ค. 69\" · ปี 2 หลัก");
  const pdv = (s: string) => { const r = parseTyped({ t: "pricedisc" }, s); return "cell" in r ? r.cell?.v : `err:${r.err}`; };
  ok(pdv("15%") === "15%" && pdv("-100") === "-100" && pdv("1490") === "1490" && pdv("๑๕%") === "15%" && pdv("150%") === "err:pricedisc", "ราคา/ส่วนลดเก็บเป็นข้อความรูปแบบนำเข้า (15% ไม่กลายเป็น 0.15) · 150% ผิด");
  const money = parseTyped({ t: "money", min: 0, max: 10_000_000 }, "๑,๙๙๐");
  ok("cell" in money && money.cell?.v === 1990 && "err" in parseTyped({ t: "money", min: 0, max: 10_000_000 }, "-5") && "err" in parseTyped({ t: "number", int: true, min: 0 }, "2.5"), "เงิน: เลขไทย+คั่นหลักพัน → 1990 · ติดลบ/ทศนิยมในจำนวนเต็ม = ผิด");
  ok("err" in parseTyped({ t: "info" }, "x") && "err" in parseTyped({ t: "money", ro: true }, "1"), "คอลัมน์ระบบเติมให้ = อ่านอย่างเดียว");
  registerPriceTypes([{ code: "zz_flash", th: "[TEST] ราคาแฟลช", en: "[TEST] Flash", zh: null }]);
  const typeCol = templateById("price")!.columns.find((c) => c.key === "type")!;
  ok((readTplValue(typeCol, { v: "[TEST] ราคาแฟลช" }) as { value: unknown }).value === "zz_flash" && parsePriceType("[TEST] Flash") === "zz_flash" && PRICE_TYPE()["zz_flash"].label.includes("แฟลช") && PRICE_TYPE()["nope_code"].label === "nope_code", "ประเภทราคาที่เพิ่มเอง: ตัวตรวจแม่แบบ/ตัวนำเข้า/ป้ายรู้จัก · รหัสไม่รู้จักไม่ทำหน้าพัง");
  registerPriceTypes([]);
  ok(thaiLayoutToEn("ฟหกด") === "asdf", "แป้นไทย→อังกฤษ: \"ฟหกด\" → \"asdf\"");

  // ─────────── ① ชีตสะอาด ───────────
  console.log("① ชีตสะอาดจากแคตตาล็อกจริง → ไม่มีข้อผิด");
  type Built = { t: SheetTemplate; wb: Workbook; rows: number; ci: Record<string, number> };
  const build = (id: string, rows: Record<string, unknown>[], post?: (cells: Record<string, Cell>, ci: Record<string, number>) => void): Built => {
    const t = templateById(id)!; const sh = templateSheetWithRows(t, rows, "th").sheet; const ci = Object.fromEntries(t.columns.map((c, i) => [c.key, i]));
    post?.(sh.cells as Record<string, Cell>, ci);
    return { t, wb: { sheets: [sh as unknown as Workbook["sheets"][number]] }, rows: rows.length, ci };
  };
  const price = build("price", pick.map((p, i) => ({ sku: p.sku, name: p.name_th, cur_list: p.price, cur_now: p.price, ...(i < 80 ? {
    new_list: i % 4 === 0 ? Math.round((p.price * 1.05) / 10) * 10 : undefined,
    special: i % 3 === 0 ? "10%" : i % 3 === 1 ? (p.price >= 1000 ? "-100" : "5%") : String(Math.round(p.price * 0.9)),
    branches: i % 5 === 0 ? `${B0.code}, ${B1.code}` : i % 5 === 1 ? "ทุกสาขา" : undefined, type: i % 2 ? "monthly" : "launch", promo: i % 2 ? "โปรธันวา 2569" : "[TEST] Flash 12.12", rounding: "baht" } : {}) })), (cells, ci) => {
    for (let i = 0; i < 80; i++) { cells[addr(1 + i, ci.start)] = dateCell(addDays(today, 1 + (i % 3))); cells[addr(1 + i, ci.end)] = dateCell(addDays(today, 25 + (i % 5))); }
  });
  const costB = build("cost", pick.slice(0, 200).map((p, i) => ({ sku: p.sku, name: p.name_th, current: p.cost, cost: i < 40 ? Math.round(p.cost! * 1.08 * 100) / 100 : p.cost })));
  let snSeq = 1;
  const countB = build("stock_count", pick.slice(0, 150).map((p, i) => { const sys = 1 + (hash(p.sku) % 8), counted = i % 7 === 0 ? sys - 1 : sys; return { sku: p.sku, name: p.name_th, system: sys, counted, serial: i % 4 === 0 ? Array.from({ length: counted }, () => `SNT${String(snSeq++).padStart(6, "0")}`).join(", ") : undefined }; }));
  const campRows = [
    ...pick.slice(0, 5).map((p) => ({ sku: p.sku, name: p.name_th, role: "eligible" })),
    { sku: pick[10].sku, name: pick[10].name_th, role: "gift", qty: 1, gift_group: "ของแถม A", gift_priority: 0 },
    { sku: pick[11].sku, name: pick[11].name_th, role: "gift", qty: 1, gift_group: "ของแถม A", gift_priority: 1 },
    { sku: pick[12].sku, name: pick[12].name_th, role: "gift", qty: 2 },
  ];
  const campB = build("campaign_sku", campRows);
  const bulkSrc = all.slice(0, 200);
  const bulkB = build("product_bulk", bulkSrc.map((p, i) => ({ sku: p.sku, name: p.name_th, cur_price: Number(p.price) > 0 ? Number(p.price) : null, price: i < 30 && Number(p.price) > 0 ? Math.round(Number(p.price) * 1.1) : i < 30 ? 990 : null,
    brand: p.brand_id ? brandName.get(p.brand_id) ?? null : null, category: p.category_id ? catName.get(p.category_id) ?? null : null, track_serial: !!p.track_serial, activate: !!p.is_active, unit_condition: null })));
  const BUILT: Record<string, Built> = { price, cost: costB, stock_count: countB, campaign_sku: campB, product_bulk: bulkB };
  const lint = (b: Built, wb = b.wb, c = ctx) => lintTemplate(wb, b.t, newBinding(b.t, wb.sheets[0].name), c);
  const cleanStats: Record<string, unknown> = {};
  for (const [id, b] of Object.entries(BUILT)) {
    const res = lint(b, b.wb, id === "price" ? ctxNoRule : ctx);
    const errs = res.issues.filter((i) => i.level === "error"), warns = res.issues.filter((i) => i.level === "warn");
    cleanStats[id] = { rows: b.rows, error: errs.length, warn: warns.length, info: res.counts.info };
    ok(errs.length === 0, `${id}: ชีตสะอาด ${b.rows} แถว → ผิด 0 (เตือน ${warns.length} · ข้อมูล ${res.counts.info})`, errs.slice(0, 5).map((e) => `${e.cell} ${e.code} ${e.msg.th}`));
    if (warns.length) console.log(`     เตือนในชีตสะอาด: ${[...new Set(warns.map((w) => w.code))].join(", ")}`);
  }

  // ─────────── ② ชุดคำผิด ───────────
  console.log("② ชุดคำผิด (ใส่ทีละข้อบนสำเนาชีตสะอาด)");
  type Case = { tpl: string; name: string; row: number; mut: (cells: Record<string, Cell>, ci: Record<string, number>) => void; expect?: string[]; fixHas?: string | number; anyRow?: boolean };
  const cases: Case[] = [];
  const P = (name: string, i: number, mut: Case["mut"], expect?: string[], fixHas?: string | number) => cases.push({ tpl: "price", name, row: 1 + i, mut, expect, fixHas });
  const setS = (k: string, r: number, v: Cell["v"] | Cell) => (cells: Record<string, Cell>, ci: Record<string, number>) => { cells[addr(r, ci[k])] = typeof v === "object" && v !== null ? (v as Cell) : { v: v as Cell["v"] }; };
  const skuWith = (re: RegExp, from = 100) => pick.findIndex((p, i) => i >= from && re.test(p.sku));
  const iDash = skuWith(/-/), iZero = skuWith(/0/), iLetters = skuWith(/^[A-Za-z0-9-]+$/), iLz = skuWith(/(^|[^0-9])0\d/);
  // SKU
  P("SKU ขาดตัวอักษร 1 ตัว", 101, (c, ci) => { const s = pick[101].sku; c[addr(102, ci.sku)] = { v: s.slice(0, 3) + s.slice(4) }; }, ["sku_unknown", "sku_loose"], pick[101].sku);
  if (iDash >= 0) P("SKU ไม่มีขีด", iDash, (c, ci) => { c[addr(1 + iDash, ci.sku)] = { v: pick[iDash].sku.replace(/-/g, "") }; }, ["sku_loose", "sku_unknown"], pick[iDash].sku);
  if (iZero >= 0) P("SKU พิมพ์ O แทน 0", iZero, (c, ci) => { c[addr(1 + iZero, ci.sku)] = { v: pick[iZero].sku.replace("0", "O") }; }, ["sku_unknown"], pick[iZero].sku);
  if (iLetters >= 0) P("SKU พิมพ์ตอนแป้นเป็นภาษาไทย", iLetters, (c, ci) => { const map = Object.fromEntries(Object.entries({ ฟ: "a", ห: "s" }).map(([k, v]) => [v, k])); void map; const inv: Record<string, string> = {}; for (const ch of "ๅ/-ภถุึคตจขชๆไำพะัีรนยบลฃฟหกดเ้่าสวงผปแอิืทมใฝ") inv[thaiLayoutToEn(ch)] = ch; const toTh = (s: string) => [...s].map((ch) => inv[ch.toLowerCase()] ?? ch).join(""); c[addr(1 + iLetters, ci.sku)] = { v: toTh(pick[iLetters].sku) }; }, ["sku_unknown"], pick[iLetters].sku);
  P("SKU ตัวเลขเต็มความกว้าง/สลับตัว", 103, (c, ci) => { const s = pick[103].sku; const j = s.length - 2; c[addr(104, ci.sku)] = { v: s.slice(0, j) + s[j + 1] + s[j] }; }, ["sku_unknown", "sku_loose"], pick[103].sku);
  if (iLz >= 0) P("SKU ศูนย์นำหน้าหาย", iLz, (c, ci) => { c[addr(1 + iLz, ci.sku)] = { v: pick[iLz].sku.replace(/(^|[^0-9])0(\d)/, "$1$2") }; }, ["sku_unknown", "sku_loose"], pick[iLz].sku);
  P("ชื่อสินค้าไม่ตรง SKU (วางผิดแถว)", 105, (c, ci) => { c[addr(106, ci.name)] = { v: pick[150].name_th, st: { fc: "#6b7280" } }; }, ["name_mismatch"]);
  P("SKU ซ้ำแต่ราคาพิเศษต่างกัน", 12, (c, ci) => { c[addr(13, ci.sku)] = { v: pick[11].sku }; c[addr(13, ci.name)] = { v: pick[11].name_th }; }, ["dup_conflict", "dup_same"]);
  // วันที่
  P("วันสิ้นสุดก่อนวันเริ่ม", 3, setS("end", 4, dateCell(addDays(today, -10))), ["end_before_start"]);
  P("ช่วงวันที่ย้อนหลังทั้งหมด", 4, (c, ci) => { c[addr(5, ci.start)] = dateCell(addDays(today, -60)); c[addr(5, ci.end)] = dateCell(addDays(today, -30)); }, ["past_end"]);
  P("ปี พ.ศ.→ค.ศ. ซ้ำ (ปี 1483)", 5, setS("end", 6, { v: ser(`1483${addDays(today, 25).slice(4)}`), fmt: "date" }), ["year_be_ce"]);
  P("ปี พ.ศ. เก็บเป็น ค.ศ. (ปี 2569 แบบ ค.ศ.)", 6, setS("start", 7, { v: ser(`2569${addDays(today, 2).slice(4)}`), fmt: "date" }), ["year_be_ce"]);
  P("วันที่แบบ เดือน/วัน (12/25) ในไฟล์ วัน/เดือน", 7, setS("end", 8, "12/25/2026"), ["date_mmdd"]);
  P("วัน/เดือน กำกวม (03/12) เมื่อแถวอื่นเป็น เดือน/วัน", 8, (c, ci) => { c[addr(9, ci.start)] = { v: "12/20/2026" }; c[addr(9, ci.end)] = { v: "12/28/2026" }; c[addr(10, ci.start)] = { v: "12/21/2026" }; c[addr(10, ci.end)] = { v: "12/29/2026" }; c[addr(11, ci.end)] = { v: "03/12/2026" }; }, ["date_ambiguous", "date_mmdd", "end_before_start"]);
  cases[cases.length - 1].row = 11;
  P("ช่วงโปรยาวเกิน 1 ปี (พิมพ์ปีผิด)", 13, setS("end", 14, dateCell(addDays(today, 500))), ["span_long", "year_far"]);
  P("ช่วงเวลาทับโปรเดิมของ SKU เดียวกัน", 40, (c, ci) => { c[addr(41, ci.start)] = dateCell(addDays(today, 6)); }, ["overlap_rule"]);
  P("วันที่เป็นเลขไทย", 14, setS("start", 15, "๑/๑๒/๒๕๖๙"), ["normalize"]);
  P("SKU เป็นตัวอักษรเต็มความกว้าง", 107, (c, ci) => { c[addr(108, ci.sku)] = { v: [...pick[107].sku].map((ch) => (/[A-Za-z0-9]/.test(ch) ? String.fromCharCode(ch.charCodeAt(0) + 0xfee0) : ch)).join("") }; }, ["sku_normalize", "sku_unknown"], pick[107].sku);
  // ราคา
  P("ราคาหลักใหม่ ศูนย์เกิน (×10)", 16, setS("new_list", 17, pick[16].price * 10), ["typo_digits"], Math.round(pick[16].price * 100) / 100);
  P("ราคาหลักใหม่ ศูนย์ขาด (÷10)", 20, setS("new_list", 21, pick[20].price / 10), ["typo_digits"]);
  P("ราคาหลักใหม่ จุดทศนิยมเลื่อน (199.0 แทน 1990)", 24, setS("new_list", 25, Math.round(pick[24].price) / 10), ["typo_digits"]);
  P("ราคาพิเศษต่ำกว่าทุน", 2, setS("special", 3, String(Math.round(pick[2].cost! * 0.8))), ["below_cost", "discount_huge", "typo_digits"]);
  P("ราคาพิเศษ ≥ ราคาหลัก", 5, setS("special", 6, String(pick[5].price + 100)), ["special_ge_list"]);
  P("ลดเกิน 90%", 9, setS("special", 10, "95%"), ["discount_huge"]);
  P("เปอร์เซ็นต์เกิน 100 (150%)", 15, setS("special", 16, "150%"), ["pct_range"]);
  P("\"15\" น่าจะหมายถึง 15%", 18, setS("special", 19, "15"), ["pct_or_amount"], "15%");
  P("ลดบาทมากกว่าราคาหลัก", 21, setS("special", 22, "-999999"), ["amount_ge_list"]);
  P("ปัดเศษเปลี่ยนราคามาก (ลงหลักสิบกับราคาต่ำ)", 27, (c, ci) => { c[addr(28, ci.special)] = { v: "-" + String(Math.round(pick[27].price - 89)) }; c[addr(28, ci.rounding)] = { v: "ปัดลงหลักสิบ" }; c[addr(28, ci.new_list)] = null as unknown as Cell; delete c[addr(28, ci.new_list)]; }, ["rounding_big"]);
  P("ราคาพิเศษเป็นเลขไทย", 30, setS("special", 31, "๑๕%"), ["normalize"], "15%");
  P("ราคาหลักเต็มความกว้าง", 32, setS("new_list", 33, "１９９０"), ["normalize"], 1990);
  P("ราคาหลักติดลบ", 36, setS("new_list", 37, -1990), ["tpl:type", "negative"]);
  // สาขา/ตัวเลือก/ชื่อโปร
  P("รหัสสาขาสะกดผิด", 10, setS("branches", 11, B0.code.slice(0, -1) + (B0.code.endsWith("A") ? "B" : "A")), ["branch_unknown"], B0.code);
  P("ชื่อสาขาสะกดผิด", 11, setS("branches", 12, (B1.name_th ?? B1.name).replace(/.$/, "")+"x"), ["branch_unknown"]);
  P("ใส่ \"ทุกสาขา\" ปนกับรหัส", 19, setS("branches", 20, `ทุกสาขา, ${B0.code}`), ["branch_all_mixed"]);
  P("ประเภทราคาสะกดผิด", 22, setS("type", 23, "ราคาเปิดตว"), ["option_unknown"], "ราคาเปิดตัว");
  P("ประเภทราคาไม่มีในระบบ", 23, setS("type", 24, "ราคาพนักงาน"), ["option_unknown"]);
  P("ปัดเศษพิมพ์เอง (ไม่อยู่ในรายการ)", 25, setS("rounding", 26, "ปัดขึ้นเต็มสิบ"), ["option_unknown"]);
  P("ชื่อโปรสะกดต่างจากแถวอื่น", 26, setS("promo", 27, "[TEST] Flash 12.12."), ["promo_similar"], "[TEST] Flash 12.12");
  P("ชื่อโปรคล้ายโปรเดิมในระบบ", 29, (c, ci) => { for (let r = 1; r <= 80; r++) if (c[addr(r, ci.promo)]?.v === "โปรธันวา 2569") c[addr(r, ci.promo)] = { v: "โปรธันวา2569 " }; }, ["promo_similar"], "โปรธันวา 2569");
  cases[cases.length - 1].row = 2;
  // ต้นทุน
  const C = (name: string, i: number, mut: Case["mut"], expect?: string[], fixHas?: string | number) => cases.push({ tpl: "cost", name, row: 1 + i, mut, expect, fixHas });
  C("ต้นทุนใหม่ 0", 50, setS("cost", 51, 0), ["zero_cost"]);
  C("ต้นทุนกระโดด >50%", 51, setS("cost", 52, Math.round(pick[51].cost! * 1.8)), ["cost_jump"]);
  C("ต้นทุนศูนย์เกิน (×10)", 52, setS("cost", 53, pick[52].cost! * 10), ["typo_digits"]);
  C("ต้นทุนเป็นเลขไทย", 53, setS("cost", 54, "๑๒๓.๕"), ["normalize"], 123.5);
  C("SKU ต้นทุนสะกดผิด", 54, (c, ci) => { const s = pick[54].sku; c[addr(55, ci.sku)] = { v: s.slice(0, -1) }; }, ["sku_unknown", "sku_loose"], pick[54].sku);
  // นับสต๊อก
  const S = (name: string, i: number, mut: Case["mut"], expect?: string[]) => cases.push({ tpl: "stock_count", name, row: 1 + i, mut, expect });
  S("นับได้ติดลบ", 5, setS("counted", 6, -3), ["negative", "tpl:type"]);
  S("นับเป็นทศนิยมในสินค้าหน่วยนับ", 6, setS("counted", 7, 2.5), ["decimal_unit", "tpl:type"]);
  S("จำนวน SN ไม่เท่าจำนวนนับ", 8, (c, ci) => { const cur = String(c[addr(9, ci.serial)]?.v ?? "SNX1, SNX2"); c[addr(9, ci.serial)] = { v: `${cur}, SNEXTRA1` }; }, ["sn_count"]);
  S("SN ซ้ำกับแถวอื่น", 12, (c, ci) => { const other = String(c[addr(1, ci.serial)]?.v ?? "SNT000001").split(",")[0].trim(); c[addr(13, ci.serial)] = { v: `${String(c[addr(13, ci.serial)]?.v ?? "").trim() ? `${c[addr(13, ci.serial)]!.v}, ` : ""}${other}` }; c[addr(13, ci.counted)] = { v: String(c[addr(13, ci.serial)]!.v).split(",").length }; }, ["sn_dup"]);
  S("นับได้ศูนย์เกิน (×10)", 14, (c, ci) => { const sys = Number(c[addr(15, ci.system)]?.v ?? 3); c[addr(15, ci.system)] = { v: Math.max(3, sys) }; c[addr(15, ci.counted)] = { v: Math.max(3, sys) * 10 }; delete c[addr(15, ci.serial)]; }, ["count_typo"]);
  // แคมเปญ
  const G = (name: string, row: number, mut: Case["mut"], expect?: string[], fixHas?: string | number, anyRow = false) => cases.push({ tpl: "campaign_sku", name, row, mut, expect, fixHas, anyRow });
  G("ของแถมไม่มีสินค้าหลัก", 6, (c, ci) => { for (let r = 1; r <= 5; r++) { delete c[addr(r, ci.sku)]; delete c[addr(r, ci.name)]; delete c[addr(r, ci.role)]; } }, ["gift_no_main"], undefined, true);
  G("จำนวนแถม 0", 6, setS("qty", 6, 0), ["gift_qty_zero"], 1);
  G("SKU เดียวกันเป็นทั้งหลักและของแถม", 8, (c, ci) => { c[addr(8, ci.sku)] = { v: pick[0].sku }; c[addr(8, ci.name)] = { v: pick[0].name_th }; }, ["main_is_gift"]);
  G("ชื่อกลุ่มของแถมสะกดต่าง", 7, setS("gift_group", 7, "ของแถมA"), ["group_similar"], "ของแถม A");
  G("บทบาทพิมพ์ผิด", 2, setS("role", 2, "ของแถท"), ["option_unknown"], "ของแถม");
  G("ลำดับสำรองซ้ำในกลุ่ม", 7, setS("gift_priority", 7, 0), ["priority_dup"]);
  G("SKU แคมเปญสะกดผิด", 3, (c, ci) => { c[addr(3, ci.sku)] = { v: pick[2].sku.slice(1) }; }, ["sku_unknown", "sku_loose"], pick[2].sku);
  // ข้อมูลสินค้า
  const brandIdx = bulkSrc.findIndex((p, i) => i > 40 && p.brand_id && (brandName.get(p.brand_id) ?? "").length >= 4);
  const catIdx = bulkSrc.findIndex((p, i) => i > 30 && p.category_id && (catName.get(p.category_id) ?? "").length >= 4 && i !== brandIdx);
  const pr0 = bulkSrc.findIndex((p, i) => i >= 0 && i < 30 && Number(p.price) > 0);
  const K = (name: string, i: number, mut: Case["mut"], expect?: string[], fixHas?: string | number) => cases.push({ tpl: "product_bulk", name, row: 1 + i, mut, expect, fixHas });
  if (brandIdx >= 0) K("แบรนด์สะกดผิด", brandIdx, (c, ci) => { const b = brandName.get(bulkSrc[brandIdx].brand_id!)!; c[addr(1 + brandIdx, ci.brand)] = { v: b.slice(0, -1) + (b.endsWith("x") ? "y" : "x") }; }, ["brand_unknown"], brandName.get(bulkSrc[brandIdx].brand_id!)!);
  const catReal = [...catName.values()].find((n) => n.length >= 6) ?? "กล้องติดรถยนต์";
  K("หมวดสะกดผิด (ตัวท้ายหาย)", 70, (c, ci) => { c[addr(71, ci.category)] = { v: catReal.slice(0, -1) }; }, ["category_unknown"], catReal);
  if (catIdx >= 0) K("หมวดสะกดผิด", catIdx, (c, ci) => { const b = catName.get(bulkSrc[catIdx].category_id!)!; c[addr(1 + catIdx, ci.category)] = { v: b.slice(0, -1) }; }, ["category_unknown"], catName.get(bulkSrc[catIdx].category_id!)!);
  K("ราคาขายใหม่ศูนย์เกิน", pr0 >= 0 ? pr0 : 0, (c, ci) => { const r = 1 + (pr0 >= 0 ? pr0 : 0); c[addr(r, ci.cur_price)] = { v: 1990 }; c[addr(r, ci.price)] = { v: 19900 }; }, ["typo_digits"], 1990);
  const inact = bulkSrc.findIndex((p, i) => i > 60 && !p.is_active);
  K("ติ๊กเปิดขายแต่ไม่มีหมวด", inact, (c, ci) => { delete c[addr(1 + inact, ci.category)]; c[addr(1 + inact, ci.activate)] = { v: true }; }, ["activate_not_ready"]);
  K("ราคาขายใหม่เป็นเลขไทย", 2, setS("price", 3, "๙๙๐"), ["normalize"], 990);

  let hit = 0, exact = 0, fixOffered = 0, fixRight = 0, fixWanted = 0; const missed: string[] = [];
  for (const k of cases) {
    const b = BUILT[k.tpl]; const wb = clone(b.wb); k.mut(wb.sheets[0].cells as Record<string, Cell>, b.ci);
    const res = lint(b, wb);
    const at = res.issues.filter((i) => (i.level === "error" || i.level === "warn") && (k.anyRow || i.r === k.row));
    const found = at.length > 0, codeOk = !k.expect || at.some((i) => k.expect!.includes(i.code));
    if (found) hit++; else missed.push(`${k.tpl}: ${k.name}`);
    if (found && codeOk) exact++;
    if (at.some((i) => i.fixes?.length)) fixOffered++;
    if (k.fixHas !== undefined) { fixWanted++; if (at.some((i) => i.fixes?.some((f) => Object.values(f.set).some((cv) => cv && (cv.v === k.fixHas || (typeof cv.v === "number" && typeof k.fixHas === "number" && Math.abs(cv.v - k.fixHas) < 0.011)))))) fixRight++; }
    console.log(`  ${found ? (codeOk ? "✓" : "≈") : "✕"} [${k.tpl}] ${k.name} → ${at.slice(0, 3).map((i) => `${i.level}:${i.code}`).join(", ") || "ไม่พบ"}${!codeOk && found ? ` (คาด ${k.expect!.join("/")})` : ""}`);
  }
  const rate = Math.round((hit / cases.length) * 1000) / 10;
  console.log(`\nชุดคำผิด ${cases.length} ข้อ · จับได้ ${hit} (${rate}%) · รหัสตรงที่คาด ${exact} · มีคำแก้ ${fixOffered} · คำแก้ถูกค่า ${fixRight}/${fixWanted}`);
  if (missed.length) console.log(`  พลาด: ${missed.join(" | ")}`);
  console.log(`ชีตสะอาด: ${JSON.stringify(cleanStats)}`);
  ok(cases.length >= 40, `ชุดคำผิด ≥ 40 ข้อ (${cases.length})`);
  ok(rate >= 95, `อัตราจับได้ ≥ 95% (${rate}%)`);
  ok(fixRight >= Math.ceil(fixWanted * 0.9), `คำแก้เสนอค่าที่ถูก ≥ 90% (${fixRight}/${fixWanted})`);
  void EN2TH;
  console.log(`\n${fails ? "✕" : "✓"} ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
