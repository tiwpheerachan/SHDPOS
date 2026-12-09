// =====================================================================
// แปลงตารางราคา (หัวตาราง + แถว) → รายการนำเข้า "ทีละแถว" — ตัวตรวจเดียวกันทั้ง
//   • หน้านำเข้าราคา (ImportPricesModal · เบราว์เซอร์) และ
//   • พรีวิวชีตแม่แบบ "ตั้งราคาสินค้า" (/api/admin/sheets/preview · เซิร์ฟเวอร์)
//   → กติกา (SKU ไม่พบ/ซ้ำ · ราคาไม่ถูกต้อง · วันที่ · สาขา · ต่ำกว่าทุน · ลดเกิน 50% · ไม่มีสิทธิ์) ไม่มีทางต่างกัน
//   ไม่มีการเขียนระบบที่นี่ — แค่คำนวณ (ราคาสุดท้ายของกฎใช้ ruleValue = สูตรเดียวกับ SQL pos_price_rule_value)
// =====================================================================
import { ruleValue, type PriceMode, type PriceType, type Rounding } from "./rules";
import { parseBranches, parseDateCell, parsePriceType, parsePriceValue, parseRounding, type BranchLite, type ColKey } from "./import-parse";

export type ImportProduct = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; current_price: number };
export type ImportRule = { mode: PriceMode; value: number; rounding: Rounding; from: string; to: string; branch_ids: string[]; type: PriceType; name: string };
export type ImportRow<P extends ImportProduct = ImportProduct> = {
  line: number; sku: string; product?: P; status: "ok" | "warn" | "error" | "skip"; msgs: string[];
  /** ระดับของแต่ละข้อความ (ขนานกับ msgs) — พรีวิวชีตใช้แยก ผิด/เตือน/ข้อมูล */
  levels: ("error" | "warn" | "info")[];
  newList: number | null; rule: ImportRule | null; finalPrice: number | null;
};
export type Pick3 = (th: string, en: string, zh: string) => string;
export const pctOff = (list: number, price: number) => (list > 0 ? Math.round(((list - price) / list) * 1000) / 10 : 0);
const loose = (x: string) => x.toLowerCase().replace(/[\s\-_./]/g, "");

/** ตัวจับคู่ SKU (ตรงเป๊ะไม่สนตัวพิมพ์/ช่องว่างซ้ำ → สะกดต่างเล็กน้อย/ชื่อตรง ตัวเดียว → เสนอ) — สร้างครั้งเดียวต่อชุดสินค้า */
export function skuMatcher<P extends ImportProduct>(products: P[]) {
  const bySku = new Map(products.map((p) => [p.sku.trim().toLowerCase().replace(/\s+/g, " "), p]));
  const byLoose = new Map<string, P[]>();
  for (const p of products) for (const k of new Set([loose(p.sku), loose(p.name_th)])) byLoose.set(k, [...(byLoose.get(k) ?? []), p]);
  const suggest = (raw: string) => { const k = loose(raw); if (k.length < 3) return []; return products.filter((p) => loose(p.sku).includes(k) || k.includes(loose(p.sku)) || loose(p.name_th).includes(k)).slice(0, 3); };
  return { bySku, byLoose, suggest };
}

export function parsePriceRows<P extends ImportProduct>(o: {
  grid: unknown[][]; hdr: { row: number; map: Partial<Record<ColKey, number>>; percentHint: boolean };
  products: P[]; matcher?: ReturnType<typeof skuMatcher<P>>; branches: BranchLite[];
  defaults: { from: string; to: string }; perms: { list: boolean; period: boolean; cost: boolean };
  today: string; L: Pick3;
}): ImportRow<P>[] {
  const { grid, hdr, branches, defaults, perms, today, L } = o;
  const m = o.matcher ?? skuMatcher(o.products);
  const col = (k: ColKey, r: unknown[]) => (hdr.map[k] != null ? r[hdr.map[k]!] : undefined);
  const seen = new Set<string>(); const out: ImportRow<P>[] = [];
  for (let i = hdr.row + 1; i < grid.length; i++) {
    const r = grid[i]; const skuRaw = String(col("sku", r) ?? "").trim();
    if (!skuRaw) continue;
    const row: ImportRow<P> = { line: i + 1, sku: skuRaw, status: "ok", msgs: [], levels: [], newList: null, rule: null, finalPrice: null };
    const say = (level: "error" | "warn" | "info", text: string) => { row.msgs.push(text); row.levels.push(level); };
    let p = m.bySku.get(skuRaw.toLowerCase().replace(/\s+/g, " "));
    if (!p) {
      const cand = m.byLoose.get(loose(skuRaw)) ?? [];
      if (cand.length === 1) { p = cand[0]; row.status = "warn"; say("warn", L(`จับคู่กับ ${p.sku} (สะกด/ชื่อต่างเล็กน้อย) — ตรวจว่าถูกตัว`, `Matched to ${p.sku} (slightly different spelling) — check`, `匹配到 ${p.sku}（拼写略有不同）— 请核对`)); }
      else {
        const sg = cand.length ? cand : m.suggest(skuRaw);
        row.status = "error"; say("error", L("ไม่พบ SKU นี้ (หรืออยู่นอกแบรนด์ที่คุณดูแล)", "SKU not found (or outside your brands)", "未找到 SKU（或不在您负责的品牌）") + (sg.length ? L(` — หมายถึง ${sg.map((x) => x.sku).join(" / ")} ไหม? แก้ในไฟล์แล้วนำเข้าใหม่`, ` — did you mean ${sg.map((x) => x.sku).join(" / ")}?`, ` — 是否指 ${sg.map((x) => x.sku).join(" / ")}？`) : ""));
        out.push(row); continue;
      }
    }
    row.product = p;
    if (seen.has(p.id)) { row.status = "error"; say("error", L("SKU ซ้ำในไฟล์ — ใช้แถวแรก", "Duplicate SKU — first row used", "SKU 重复 — 使用第一行")); out.push(row); continue; }
    seen.add(p.id);
    const nl = col("new_list", r);
    if (nl != null && String(nl).trim() !== "") {
      const v = typeof nl === "number" ? nl : Number(String(nl).replace(/[,\s฿]|บาท/g, ""));
      if (!Number.isFinite(v) || v <= 0) { row.status = "error"; say("error", L(`ราคาหลักใหม่ “${nl}” ไม่ถูกต้อง`, `Invalid new list price “${nl}”`, `新标价“${nl}”无效`)); }
      else if (v > 10_000_000) { row.status = "error"; say("error", L("ราคาหลักเกิน 10,000,000 — ระบบไม่รับ", "List price above 10,000,000 — rejected by the system", "标价超过 10,000,000 — 系统不接受")); }
      else if (Math.round(v * 100) / 100 === Number(p.price)) say("info", L("ราคาหลักเท่าเดิม — ข้าม", "List price unchanged — skipped", "标价未变 — 跳过"));
      else row.newList = Math.round(v * 100) / 100;
    }
    const sp = parsePriceValue(col("special", r), hdr.percentHint);
    if (sp && "error" in sp) { row.status = "error"; say("error", sp.error); }
    else if (sp) {
      const f = parseDateCell(col("start", r)), t = parseDateCell(col("end", r)), br = parseBranches(col("branches", r), branches);
      const from = f && typeof f === "object" ? null : (f ?? defaults.from), to = t && typeof t === "object" ? null : (t ?? defaults.to);
      if (f && typeof f === "object") { row.status = "error"; say("error", f.error); }
      if (t && typeof t === "object") { row.status = "error"; say("error", t.error); }
      if (!Array.isArray(br)) { row.status = "error"; say("error", br.error); }
      if (from && to && to < from) { row.status = "error"; say("error", L("วันสิ้นสุดก่อนวันเริ่ม", "End before start", "结束早于开始")); }
      if (to && to < today) { row.status = row.status === "error" ? "error" : "warn"; say("warn", L("ช่วงนี้หมดไปแล้ว — จะไม่มีผล", "Period already ended — no effect", "时段已结束 — 不会生效")); }
      if (!col("start", r) || !col("end", r)) say("info", L("ใช้วันที่ตั้งต้น", "Default dates used", "使用默认日期"));
      // ชื่อโปร → pos_price_rules.name (CHECK ยาว 2–120 ตัวอักษร · ว่าง = ใช้ชื่อชุดนำเข้า) — ยาว 1 ตัวอักษรระบบไม่รับทั้งชุด
      const promo = String(col("promo", r) ?? "").trim();
      if (promo.length === 1) { row.status = "error"; say("error", L("ชื่อโปรต้องยาวอย่างน้อย 2 ตัวอักษร (หรือเว้นว่าง)", "Promo name needs at least 2 characters (or leave blank)", "促销名称至少 2 个字符（或留空）")); }
      if (from && to && Array.isArray(br)) {
        row.rule = { mode: sp.mode, value: sp.value, rounding: parseRounding(col("rounding", r)) ?? "baht", from, to, branch_ids: br, type: parsePriceType(col("type", r)) ?? "monthly", name: String(col("promo", r) ?? "").trim() };
      }
    }
    if (row.newList == null && !row.rule && row.status !== "error") { row.status = "skip"; if (!row.msgs.length) say("info", L("ไม่มีการเปลี่ยน", "No change", "无变化")); }
    const list = row.newList ?? Number(p.price);
    if (row.rule) {
      row.finalPrice = ruleValue(row.rule.mode, row.rule.value, list, row.rule.rounding);
      if (row.finalPrice == null) { row.status = "error"; say("error", L("ราคาหลังลดติดลบ/เป็นศูนย์", "Price would be ≤ 0", "价格将≤0")); }
      else {
        if (row.rule.mode === "price" && row.rule.value > list) { row.status = row.status === "error" ? "error" : "warn"; say("warn", L("ราคาพิเศษสูงกว่าราคาหลัก", "Special price above list price", "特价高于标价")); }
        if (row.rule.mode === "price" && hdr.percentHint === false && row.rule.value < 1) { row.status = row.status === "error" ? "error" : "warn"; say("warn", L("ราคาต่ำผิดปกติ — ตั้งใจใส่ % หรือไม่?", "Unusually low — did you mean %?", "价格异常低 — 是否应为%？")); }
        if (perms.cost && p.cost != null && row.finalPrice / 1.07 < p.cost) { row.status = row.status === "error" ? "error" : "warn"; say("warn", L("ต่ำกว่าต้นทุน", "Below cost", "低于成本")); }
        if (pctOff(list, row.finalPrice) > 50) { row.status = row.status === "error" ? "error" : "warn"; say("warn", L("ลดเกิน 50% — ตรวจอีกครั้ง", "More than 50% off — double-check", "折扣超过50% — 请复核")); }
      }
      if (row.rule && !perms.period) { row.status = "error"; say("error", L("ไม่มีสิทธิ์ตั้งราคาช่วงเวลา", "No permission for period prices", "无时段价格权限")); }
    }
    if (row.newList != null && !perms.list) { row.status = "error"; say("error", L("ไม่มีสิทธิ์ตั้งราคาหลัก", "No permission for list price", "无标价权限")); }
    out.push(row);
  }
  return out;
}
