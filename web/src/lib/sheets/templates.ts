// =====================================================================
// ชีตงาน — แม่แบบที่ผูกกับระบบ (ข้อมูลต้องถูกต้อง): หัวตาราง/คอลัมน์ล็อก · ชนิดข้อมูล + ตรวจค่า · คอลัมน์หลัก · เครื่องมือที่อนุญาต · ปลายทาง "นำไปใช้"
//   ใช้ทั้งเบราว์เซอร์ (ไฮไลต์ช่องผิด/ปิดปุ่มที่ห้าม) และเซิร์ฟเวอร์ (ตรวจซ้ำทุกครั้งที่บันทึก/ส่งคำสั่งแก้/นำไปใช้)
//   ผูกแม่แบบ: app_sheets.template = { id, sheet } (ชีตไหนในไฟล์เป็นตัวแม่แบบ) — ชีตอื่นในไฟล์แก้ได้อิสระ
//   หลัก: แม่แบบ = ข้อมูลที่จะเข้าระบบ → ห้ามเพิ่ม/ลบ/เปลี่ยนชื่อคอลัมน์แม่แบบ, ห้ามสูตรในคอลัมน์แม่แบบ (ค่าต้องนิ่ง),
//         เพิ่มคอลัมน์ "ช่วยคิด/หมายเหตุ" ทางขวาได้ถ้าแม่แบบอนุญาต (ระบบไม่อ่าน) · เรียง/กรอง/ค้นหา/สูตรในคอลัมน์ช่วย ใช้ได้
// =====================================================================
import { addr, exampleRows, colName, parseAddr, type Cell, type LookupSrc, type TypeDef, type Workbook } from "./model";
import type { Guard, Op } from "./collab-ops";
import { parseDateCell, parsePriceValue } from "../pricing/import-parse";
import { customPriceTypes } from "../pricing/rules";
import { COMMISSION_TEMPLATE } from "./commission-template";

export type T3 = { th: string; en: string; zh: string };
export type ColType = "sku" | "text" | "money" | "price_or_discount" | "int" | "number" | "percent" | "date" | "enum" | "bool" | "branch_list" | "person" | "person_list" | "sku_list";
/** ตัวเลือกของคอลัมน์ enum: v = ค่าที่ระบบเก็บจริง (เช่น monthly) · ป้าย 3 ภาษา — พิมพ์/เลือกได้ทั้งค่าและป้าย */
export type TplOpt = T3 & { v: string };
export type TplCol = T3 & {
  key: string; type: ColType; required?: boolean; min?: number; max?: number;
  /** ค่าที่ใช้ได้ (enum แบบเดิม) — เทียบแบบไม่สนตัวพิมพ์ */
  values?: string[];
  /** ตัวเลือก enum ตรงกับค่าของระบบ (ใช้แทน values) → ช่องเป็น dropdown + อ่านเป็นค่าระบบ */
  opts?: TplOpt[];
  /** ระบบเติมให้ (ชื่อสินค้า/ยอดเดิม) — ผู้ใช้แก้ได้แต่ระบบไม่อ่าน · แสดงเป็นสีเทา */
  info?: boolean;
  /** คำอธิบายเฉพาะของช่องที่ระบบเติมให้ (ขึ้นเมื่อกดช่อง) — ไม่มี = RO_HINTS ตามคีย์ */
  ro_hint?: T3;
  /** ตัวอย่างค่า — แสดงเป็นตัวเอียงสีเทาในแถวข้อมูลแรกที่ยังว่าง (ไม่บันทึกเป็นข้อมูล) + ในโน้ตหัวคอลัมน์ · ไม่มี = TEMPLATE_EX ตามแม่แบบ */
  ex?: T3;
  /** ปลายทางในระบบจริง (ตาราง.คอลัมน์ / ฟิลด์ API) — แสดงในเมนูแม่แบบ/พรีวิว และใช้ในรายงานตรวจการเชื่อม */
  sys?: string;
  /** วิธีกรอก/ความหมาย (แสดงเป็น tooltip) */
  hint?: T3;
  /** ตัวเลือกในช่องจากรายการของระบบ (สาขา/แบรนด์/หมวด/ชื่อโปร/ประเภทราคา/กลุ่มของแถม) · free = พิมพ์ค่าใหม่ได้ */
  src?: LookupSrc; free?: boolean;
  /** ตัวเลือก enum ที่ขยายได้จากระบบ (ประเภทราคาที่เพิ่มเอง · 0150 pos_price_types) */
  dyn?: "price_type";
};
export type TplTools = { sort: boolean; filter: boolean; find: boolean; helperFormulas: boolean; insertRows: boolean; deleteRows: boolean; extraCols: boolean; format: boolean };
export type SheetTemplate = T3 & {
  id: string;
  desc: T3;
  /** แถวหัวตาราง (0-based) — ข้อมูลเริ่มแถวถัดไป */
  headerRow: number;
  /** คอลัมน์ของรุ่นล่าสุด (version) */
  columns: TplCol[];
  /** รุ่นของคอลัมน์ — ไฟล์เก่าที่ผูกรุ่นก่อน (binding.v) ยังใช้ชุดคอลัมน์เดิมได้ (legacy) */
  version: number;
  /** คีย์คอลัมน์ของรุ่นก่อน ๆ (เรียงตามตำแหน่ง) · คอลัมน์ที่ไม่มีในรุ่นล่าสุดอยู่ใน legacyCols */
  legacy?: Record<number, string[]>;
  legacyCols?: TplCol[];
  keyCol: string;
  /** กฎข้ามคอลัมน์ในแถวเดียว (เช่น วันสิ้นสุด ≥ วันเริ่ม) */
  rowRules?: { id: string; msg: T3; test: (row: Record<string, unknown>) => boolean; level?: "error" | "warn" }[];
  tools: TplTools;
  /** ปลายทาง "นำไปใช้กับระบบ" (ใช้เส้นทางเดิม — แม่แบบไม่เขียนระบบเอง) · null = เก็บ/แชร์/ดาวน์โหลดเท่านั้น */
  apply: { target: "price" | "cost" | "commission"; route: string; perms: string[]; perm_mode: "any" | "all" }
    /** นำไปใช้ฝั่งเซิร์ฟเวอร์ (/api/admin/sheets/apply): พรีวิวสดซ้ำ → เรียกเส้นทางเดิมของระบบ (สิทธิ์/ตัวตรวจ/audit ของระบบนั้น) → บันทึกประวัติ + ย้อนได้ (ถ้าระบบรองรับ) */
    | { target: "stock_count" | "campaign_sku" | "product_bulk" | "transfer_request"; route: string; perms: string[]; perm_mode: "any" | "all"; server: true }
    /** แม่แบบค่าคอม (0154): นำไปใช้ผ่าน /api/admin/commission apply_sheet (ตรวจซ้ำ · สร้างแผนรุ่นใหม่ · ย้อนได้) */
    | { target: "commission"; route: string; perms: string[]; perm_mode: "any" | "all" }
    | null;
  /** ใครสร้างชีตจากแม่แบบนี้ได้ (นอกจาก sheet.use) — ใช้คีย์สิทธิ์เดิมของระบบปลายทาง · ตรวจซ้ำที่เซิร์ฟเวอร์ทุกครั้ง */
  access: { perms: string[]; mode: "any" | "all" };
  /** เติมข้อมูลตั้งต้นได้จากไหน: current = ค่าปัจจุบันในระบบ · count_run = รอบนับ · campaign = แคมเปญ · filter = ตัวกรองสินค้า */
  prefill: "current" | "count_run" | "campaign" | "filter" | "blank";
  /** ระบบที่ข้อมูลชุดนี้เกี่ยวข้อง (แสดงในเมนูสร้างจากแม่แบบ) */
  system: T3;
  maxRows: number;
  /** ชีตแม่แบบเพิ่มในไฟล์เดียวกัน (ล็อกหัวตารางเหมือนกัน · หาชีตจากชื่อ 3 ภาษา) — เช่น แผนค่าคอม: เป้าและขั้น · ส่วนแบ่ง */
  parts?: TplPart[];
  /** คอลัมน์หลักซ้ำได้ (เช่น รหัสแผนในชีตเป้า) */
  keyDupOk?: boolean;
};
/** ชีตแม่แบบเพิ่ม (ส่วนของแม่แบบหลายชีต) */
export type TplPart = T3 & { key: string; columns: TplCol[]; keyCol: string; keyDupOk?: boolean; maxRows: number; rowRules?: SheetTemplate["rowRules"];
  /** คอลัมน์ของรุ่นก่อน ๆ ของชีตนี้ (คีย์เรียงตามตำแหน่ง) · คอลัมน์ที่ไม่มีในรุ่นล่าสุดอยู่ใน legacyCols */ legacy?: Record<number, string[]>; legacyCols?: TplCol[] };
/** การผูกแม่แบบของไฟล์: id + ชีต · v = รุ่นคอลัมน์ (ไม่มี = รุ่น 1) · src = ที่มาของข้อมูลตั้งต้น (รอบนับ/แคมเปญ) ใช้ในพรีวิว */
export type TemplateBinding = { id: string; sheet: string; v?: number; src?: { run_id?: string; campaign_id?: string } };
export type TplIssue = { sheet: string; cell: string; col: string | null; row: number; code: string; level: "error" | "warn"; msg: T3 };

const t3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const BASE_TOOLS: TplTools = { sort: true, filter: true, find: true, helperFormulas: true, insertRows: true, deleteRows: true, extraCols: true, format: true };

// ── ค่าที่ระบบเก็บจริง (enum) — ตรงกับ CHECK/ตัวตรวจของระบบปลายทาง ─────────
//   ประเภทราคา = pos_price_rules.price_type (/api/admin/pricing import ตัดค่าอื่นเป็น monthly) · ปัดเศษ = pos_price_rules.rounding (pos_price_rule_value)
export const PRICE_TYPE_OPTS: TplOpt[] = [
  { v: "monthly", ...t3("ราคาประจำเดือน", "Monthly price", "月度价格") }, { v: "launch", ...t3("ราคาเปิดตัว", "Launch price", "上市价") },
  { v: "clearance", ...t3("ราคาเคลียร์สต๊อก", "Clearance", "清仓价") }, { v: "event", ...t3("ราคาอีเวนต์", "Event price", "活动价") },
  { v: "member", ...t3("ราคาสมาชิก", "Member price", "会员价") }, { v: "other", ...t3("ราคาพิเศษอื่น ๆ", "Other special price", "其他特价") },
];
export const ROUNDING_OPTS: TplOpt[] = [
  { v: "baht", ...t3("ปัดเป็นบาท", "Round to baht", "取整到元") }, { v: "down10", ...t3("ปัดลงหลักสิบ", "Round down to 10", "向下取整到十") },
  { v: "end9", ...t3("ลงท้ายด้วย 9", "End with 9", "尾数为9") }, { v: "none", ...t3("ไม่ปัด", "No rounding", "不取整") },
];
/** campaign_products.role */
export const ROLE_OPTS: TplOpt[] = [{ v: "eligible", ...t3("ร่วมรายการ", "Eligible", "参与") }, { v: "gift", ...t3("ของแถม", "Gift", "赠品") }];
/** products.unit_condition (CHECK products_unit_condition_check) */
export const CONDITION_OPTS: TplOpt[] = [
  { v: "normal", ...t3("ปกติ", "Normal", "正常") }, { v: "display", ...t3("ตัวโชว์", "Display", "展示机") }, { v: "damaged", ...t3("ชำรุด", "Damaged", "损坏") },
  { v: "spare", ...t3("อะไหล่", "Spare part", "配件") }, { v: "sample", ...t3("ตัวอย่าง", "Sample", "样品") }, { v: "unreviewed", ...t3("รอตรวจ", "Unreviewed", "待检") },
];
const OPT = t3("ไม่บังคับ", "optional", "可选");
const dateOrder = { id: "date_order", msg: t3("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End date is before start date", "结束日期早于开始日期"), test: (r: Record<string, unknown>) => !(typeof r.start === "string" && typeof r.end === "string") || r.end >= r.start };

// ── ทะเบียนแม่แบบ ───────────────────────────────────────────
//   ทุกคอลัมน์มี sys = ปลายทางจริงในระบบ (ตาราง.คอลัมน์ ← เส้นทาง/ฟังก์ชันที่เขียน) · info = ระบบเติมให้ดู ไม่อ่านกลับ
//   คีย์ราคา/ต้นทุนส่งเข้าเส้นทางนำเข้าเดิม (lib/pricing/import-rows · /api/admin/costs) — ตัวตรวจเดียวกัน ไม่มีทางต่างกัน
export const TEMPLATES: SheetTemplate[] = [
  {
    id: "price", ...t3("ตั้งราคาสินค้า", "Product prices", "商品定价"),
    desc: t3("ราคาหลักใหม่ / ราคาพิเศษช่วงเวลา ราย SKU → นำไปใช้ผ่านหน้าตั้งราคาเดิม", "New list price / period special price per SKU → applied via the existing pricing flow", "按 SKU 设置新标价/时段特价 → 通过现有定价流程应用"),
    headerRow: 0, keyCol: "sku", maxRows: 20_000, version: 2,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "products.sku (จับคู่ · ไม่สนตัวพิมพ์)", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "products.name_th", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "cur_list", type: "money", info: true, sys: "products.price", ...t3("ราคาหลักปัจจุบัน", "Current list price", "当前标价") },
      { key: "cur_now", type: "money", info: true, sys: "pos_effective_prices(ทุกสาขา, ตอนนี้).price", ...t3("ราคาขายตอนนี้", "Selling now", "当前售价") },
      { key: "new_list", type: "money", min: 0, max: 10_000_000, sys: "products.price ← pos_import_prices.list_price (รวม VAT · 2 ตำแหน่ง)", hint: t3("ว่าง = ไม่เปลี่ยน · รวม VAT", "Blank = unchanged · incl. VAT", "留空=不变 · 含税"), ...t3("ราคาหลักใหม่", "New list price", "新标价") },
      { key: "special", type: "price_or_discount", sys: "pos_price_rules.mode + value (scope=sku)", hint: t3("1490 = ขายราคา 1,490 · -100 / ลด 100 = ลดบาท · 15% = ลด %", "1490 = sell at 1,490 · -100 = baht off · 15% = percent off", "1490=售价 · -100=减额 · 15%=折扣"), ...t3("ราคาพิเศษ / ส่วนลด", "Special price / discount", "特价 / 折扣") },
      { key: "start", type: "date", sys: "pos_price_rules.starts_at (00:00 เวลาไทย)", hint: t3("ว่าง = วันนี้", "Blank = today", "留空=今天"), ...t3("วันเริ่ม", "Start date", "开始日期") },
      { key: "end", type: "date", sys: "pos_price_rules.ends_at (สิ้นวัน เวลาไทย)", hint: t3("ว่าง = สิ้นเดือนนี้", "Blank = end of this month", "留空=本月底"), ...t3("วันสิ้นสุด", "End date", "结束日期") },
      { key: "branches", type: "branch_list", src: "branch", sys: "pos_price_rules.branch_ids (ว่าง = ทุกสาขา)", hint: t3("รหัส/ชื่อสาขา คั่นด้วย , · ว่าง = ทุกสาขา", "Branch codes/names, comma separated · blank = all", "门店代码，逗号分隔 · 留空=全部"), ...t3("สาขา", "Branches", "门店") },
      { key: "type", type: "enum", opts: PRICE_TYPE_OPTS, dyn: "price_type", src: "price_type", sys: "pos_price_rules.price_type → pos_price_types.code", hint: t3("ว่าง = ราคาประจำเดือน", "Blank = monthly", "留空=月度价格"), ...t3("ประเภทราคา", "Price type", "价格类型") },
      { key: "promo", type: "text", src: "promo", free: true, sys: "pos_price_rules.name (≤120 ตัวอักษร · ว่าง = ชื่อชุดนำเข้า)", ...t3("ชื่อโปร", "Promo name", "促销名称") },
      { key: "rounding", type: "enum", opts: ROUNDING_OPTS, sys: "pos_price_rules.rounding (ใช้กับลดบาท/ลด % เท่านั้น)", hint: t3("ว่าง = ปัดเป็นบาท", "Blank = round to baht", "留空=取整到元"), ...t3("ปัดเศษ", "Rounding", "取整") },
    ],
    legacy: { 1: ["sku", "name", "new_list", "special", "start", "end", "branches", "type", "promo", "rounding"] },
    rowRules: [
      { id: "new_list_pos", msg: t3("ราคาหลักใหม่ต้องมากกว่า 0", "New list price must be above 0", "新标价必须大于 0"), test: (r) => r.new_list == null || Number(r.new_list) > 0 },
      { id: "special_dates", msg: t3("ราคาพิเศษควรมีวันเริ่มและวันสิ้นสุด (ว่าง = วันนี้ ถึง สิ้นเดือน)", "Special price should have start and end dates (blank = today to month end)", "特价应填写开始和结束日期"), level: "warn", test: (r) => r.special == null || (r.start != null && r.end != null) },
      dateOrder,
      { id: "promo_len", msg: t3("ชื่อโปรต้องยาว 2–120 ตัวอักษร (หรือเว้นว่าง)", "Promo name must be 2–120 characters (or blank)", "促销名称需 2–120 个字符（或留空）"), test: (r) => typeof r.promo !== "string" || !r.promo.trim() || (r.promo.trim().length >= 2 && r.promo.trim().length <= 120) },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "price", route: "/api/admin/pricing", perms: ["price.list", "price.period"], perm_mode: "any" },
    access: { perms: ["price.list", "price.period"], mode: "any" }, prefill: "current",
    system: t3("ราคาสินค้า (หน้าตั้งราคา)", "Product prices (pricing page)", "商品价格（定价页）"),
  },
  {
    id: "cost", ...t3("ต้นทุนสินค้า", "Product costs", "商品成本"),
    desc: t3("ต้นทุนใหม่ราย SKU → นำไปใช้ผ่านหน้าต้นทุนเดิม (มีเหตุผล + ย้อนได้)", "New cost per SKU → applied via the existing cost flow (with reason, revertible)", "按 SKU 设置新成本 → 通过现有成本流程应用（可撤销）"),
    headerRow: 0, keyCol: "sku", maxRows: 20_000, version: 1,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "products.sku (จับคู่ · ไม่สนตัวพิมพ์)", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "products.name_th", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "current", type: "money", info: true, sys: "products.cost", ...t3("ต้นทุนปัจจุบัน", "Current cost", "当前成本") },
      { key: "cost", type: "money", required: true, min: 0, max: 100_000_000, sys: "products.cost ← pos_import_costs (ทศนิยม 4 ตำแหน่ง · ย้อนได้ทั้งชุด)", hint: t3("ต้นทุนต่อหน่วย ไม่รวม VAT", "Unit cost excl. VAT", "单位成本（不含税）"), ...t3("ต้นทุนใหม่", "New cost", "新成本") },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "cost", route: "/api/admin/costs", perms: ["product.cost_manage", "report.cost"], perm_mode: "all" },
    access: { perms: ["product.cost_manage", "report.cost"], mode: "all" }, prefill: "current",
    system: t3("ต้นทุนสินค้า (นำเข้าต้นทุน · ย้อนได้)", "Product costs (cost import · revertible)", "商品成本（成本导入 · 可撤销）"),
  },
  {
    id: "stock_count", ...t3("ผลนับสต๊อก", "Stock count results", "盘点结果"),
    desc: t3("กรอกจำนวนนับ / SN ในชีต → บันทึกเข้ารอบนับ (ผู้นับ = คุณ) และส่งตรวจได้ · การอนุมัติ/ปรับสต๊อกยังทำที่หน้านับสต๊อก", "Fill counted qty / SNs in the sheet → saved into the count session (counter = you), optionally submitted for review · approval/stock adjustment stays in the count screen", "在表格中填写实盘数量/序列号 → 保存到盘点（盘点人=您），可提交审核 · 审批/调整库存仍在盘点页"),
    headerRow: 0, keyCol: "sku", maxRows: 50_000, version: 1,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "pos_count_lines.sku", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "pos_count_lines.name", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "system", type: "int", info: true, sys: "pos_count_lines.final_sys ?? sys2 ?? sys1 ?? snapshot_qty", ...t3("ยอดในระบบ", "System qty", "系统数量") },
      { key: "counted", type: "int", min: 0, sys: "pos_count_lines.count1 (นับซ้ำ = count2) ← /api/pos/count record (ว่าง = ไม่เปลี่ยน)", hint: t3("ว่าง = ไม่เปลี่ยน · สินค้ามี SN ใส่ SN แทน", "Blank = unchanged · SN items: list SNs instead", "留空=不变 · 序列号商品请填序列号"), ...t3("นับได้", "Counted", "实盘数量") },
      { key: "serial", type: "text", sys: "pos_count_lines.count1_sns (นับซ้ำ = count2_sns) ← /api/pos/count record (คั่นด้วย ,)", hint: t3("สินค้ามี SN: ใส่ SN ทุกตัว คั่นด้วย , (จำนวน = จำนวน SN)", "SN items: list every SN, comma separated (qty = number of SNs)", "序列号商品：逗号分隔填写全部序列号"), ...t3("SN", "Serial no.", "序列号") },
      { key: "note", type: "text", sys: "— (หมายเหตุในชีต)", ...t3("หมายเหตุ", "Note", "备注") },
    ],
    tools: { ...BASE_TOOLS, insertRows: false, deleteRows: false },
    apply: { target: "stock_count", route: "/api/pos/count", perms: ["inventory.count"], perm_mode: "all", server: true },
    access: { perms: ["inventory.count", "inventory.count_plan", "inventory.count_approve"], mode: "any" }, prefill: "count_run",
    system: t3("นับสต๊อก (บันทึกผลนับ · ส่งตรวจ — อนุมัติที่หน้านับ)", "Stock counts (save counts · submit — approve in the count screen)", "盘点（保存结果 · 提交 — 在盘点页审批）"),
  },
  {
    id: "campaign_sku", ...t3("สินค้าในแคมเปญ", "Campaign SKUs", "活动商品"),
    desc: t3("รายการ SKU ร่วมแคมเปญ + ของแถม (กลุ่มเลือก 1 · ลำดับสำรอง) → บันทึกเข้าแคมเปญผ่านตัวบันทึกแคมเปญเดิม · เอาออกต้องยืนยัน · ย้อนได้", "Campaign SKUs + gifts (choice groups · backup order) → saved into the campaign via the existing campaign save · removals need confirmation · revertible", "活动 SKU + 赠品（任选组 · 备选顺序）→ 通过原活动保存流程写入 · 移除需确认 · 可撤销"),
    headerRow: 0, keyCol: "sku", maxRows: 400, version: 2,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "campaign_products.sku → product_id", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "products.name_th", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "role", type: "enum", required: true, opts: ROLE_OPTS, sys: "campaign_products.role", ...t3("บทบาท", "Role", "角色") },
      { key: "qty", type: "int", min: 1, sys: "campaign_products.gift_qty (ของแถมเท่านั้น · ว่าง = 1)", ...t3("จำนวนแถม", "Gift qty", "赠送数量") },
      { key: "gift_group", type: "text", src: "gift_group", free: true, sys: "campaign_products.gift_group (≤40 · กลุ่มเดียวกัน = ลูกค้าได้ 1 ตัว)", hint: t3("ว่าง = แถมแน่นอน · ชื่อกลุ่มเดียวกัน = เลือกได้ 1 ตัว", "Blank = always given · same group = choose one", "留空=必送 · 同组=任选一"), ...t3("กลุ่มของแถม", "Gift group", "赠品组") },
      { key: "gift_priority", type: "int", min: 0, max: 999, sys: "campaign_products.gift_priority (น้อย = ใช้ก่อน · สำรองเมื่อของหมด)", ...t3("ลำดับสำรอง", "Backup order", "备选顺序") },
    ],
    legacy: { 1: ["sku", "name", "role", "qty", "start", "end"] },
    legacyCols: [
      { key: "start", type: "date", info: true, sys: "— (ระบบใช้วันของแคมเปญ campaigns.starts_at ไม่ใช่รายแถว)", ...t3("วันเริ่ม", "Start date", "开始日期") },
      { key: "end", type: "date", info: true, sys: "— (ระบบใช้วันของแคมเปญ campaigns.ends_at ไม่ใช่รายแถว)", ...t3("วันสิ้นสุด", "End date", "结束日期") },
    ],
    rowRules: [
      { id: "qty_gift_only", msg: t3("จำนวนแถมใช้กับของแถมเท่านั้น — ระบบไม่อ่านค่านี้ในแถวร่วมรายการ", "Gift qty applies to gifts only — ignored for eligible rows", "赠送数量仅适用于赠品"), level: "warn", test: (r) => r.role !== "eligible" || r.qty == null },
      { id: "group_gift_only", msg: t3("กลุ่ม/ลำดับใช้กับของแถมเท่านั้น", "Group/order applies to gifts only", "组/顺序仅适用于赠品"), level: "warn", test: (r) => r.role !== "eligible" || (r.gift_group == null && r.gift_priority == null) },
      { id: "group_len", msg: t3("ชื่อกลุ่มยาวเกิน 40 ตัวอักษร", "Group name over 40 characters", "组名超过 40 个字符"), test: (r) => typeof r.gift_group !== "string" || r.gift_group.trim().length <= 40 },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "campaign_sku", route: "/api/admin/campaigns", perms: ["campaign.manage", "admin.permission_manage"], perm_mode: "all", server: true },
    access: { perms: ["campaign.manage"], mode: "any" }, prefill: "campaign",
    system: t3("แคมเปญ (สินค้าร่วมรายการ/ของแถม · ย้อนได้)", "Campaigns (eligible/gift products · revertible)", "活动（参与/赠品商品 · 可撤销）"),
  },
  {
    id: "product_bulk", ...t3("ข้อมูลสินค้าหลายรายการ", "Product bulk fields", "批量商品字段"),
    desc: t3("ราคาขาย / แบรนด์ / หมวด / ต้องสแกน SN / เปิดขาย ราย SKU → นำไปใช้ผ่าน \"ตรวจและเปิดขายหลายรายการ\" (ผลรายตัว · ย้อนได้)", "Price / brand / category / serial tracking / on-sale per SKU → applied via bulk review & activate (per-row result · revertible)", "按 SKU 的售价/品牌/类别/序列号/上架 → 通过批量审核上架应用（逐行结果 · 可撤销）"),
    headerRow: 0, keyCol: "sku", maxRows: 10_000, version: 2,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "products.sku", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "products.name_th", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "cur_price", type: "money", info: true, sys: "products.price", ...t3("ราคาปัจจุบัน", "Current price", "当前价格") },
      { key: "price", type: "money", min: 0, max: 10_000_000, sys: "products.price ← pos_import_prices (product-review/bulk · ย้อนได้)", hint: t3("ว่าง = ไม่เปลี่ยน", "Blank = unchanged", "留空=不变"), ...t3("ราคาขายใหม่", "New price", "新售价") },
      { key: "brand", type: "text", src: "brand", sys: "products.brand_id ← ชื่อแบรนด์ (product-review/bulk)", ...t3("แบรนด์", "Brand", "品牌") },
      { key: "category", type: "text", src: "category", sys: "products.category_id ← ชื่อหมวด (product-review/bulk)", ...t3("หมวด", "Category", "类别") },
      { key: "track_serial", type: "bool", sys: "products.track_serial (pos_review_product · มีสต๊อก/SN แล้วเปลี่ยนไม่ได้)", ...t3("ต้องสแกน SN", "Track serial", "需扫序列号") },
      { key: "activate", type: "bool", sys: "products.is_active ← product-review/bulk activate (ต้องมีราคา>0 · แบรนด์ · หมวด · VAT 7%) · ปิดขาย ← product-review", ...t3("เปิดขาย", "On sale", "上架") },
      { key: "unit_condition", type: "enum", info: true, opts: CONDITION_OPTS, sys: "products.unit_condition (มาจากคลังกลาง · หน้านี้ไม่เขียน)", ...t3("สภาพสินค้า", "Unit condition", "商品状态") },
    ],
    legacy: { 1: ["sku", "name", "price", "track_serial", "unit_condition"] },
    rowRules: [{ id: "price_pos", msg: t3("ราคาขายใหม่ต้องมากกว่า 0", "New price must be above 0", "新售价必须大于 0"), test: (r) => r.price == null || Number(r.price) > 0 }],
    tools: { ...BASE_TOOLS },
    apply: { target: "product_bulk", route: "/api/admin/product-review/bulk", perms: ["product.bulk_activate", "admin.product_manage", "report.cost"], perm_mode: "all", server: true },
    access: { perms: ["product.bulk_activate", "admin.product_manage"], mode: "any" }, prefill: "filter",
    system: t3("ข้อมูลสินค้า (ตรวจและเปิดขายหลายรายการ · ย้อนได้)", "Product data (bulk review & activate · revertible)", "商品资料（批量审核上架 · 可撤销）"),
  },
  {
    id: "transfer_request", ...t3("ขอโอนสินค้าเข้าสาขา", "Transfer requests", "调拨申请"),
    desc: t3("หลายรายการในชีตเดียว: SKU · จำนวน · จากสาขา (ว่าง = ระบบแนะนำสาขาใกล้สุดที่มีของ) · ไปสาขา · เหตุผล · ต้องการภายใน → พรีวิวของพร้อมโอนที่ต้นทาง → สร้าง “คำขอรออนุมัติ” ผ่านเส้นทางโอนย้ายเดิม (ไม่อนุมัติ/ไม่ส่งของ/ไม่ตัดสต๊อกจากชีต)", "Many lines in one sheet: SKU · qty · from branch (blank = nearest branch with stock) · to branch · reason · needed by → preview availability at the source → creates “requests awaiting approval” via the existing transfer route (never approves, ships or moves stock)", "一表多行：SKU · 数量 · 调出门店（留空=最近有货门店）· 调入门店 · 原因 · 需要日期 → 预览调出门店可用库存 → 通过原调拨流程创建“待审批申请”（不审批/不发货/不动库存）"),
    headerRow: 0, keyCol: "sku", keyDupOk: true, maxRows: 500, version: 1,
    columns: [
      { key: "sku", type: "sku", required: true, sys: "pos_ow_transfers.items[].product_id (จับคู่ SKU/บาร์โค้ด)", ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, sys: "products.name_th", ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "qty", type: "int", required: true, min: 1, max: 9999, sys: "items[].qty_requested", ...t3("จำนวน", "Qty", "数量") },
      { key: "from", type: "text", src: "branch", free: true, sys: "from_branch_id (ว่าง = สาขาใกล้สุดที่มีของพร้อมโอนพอ · ต้องผูกคลัง OneWarehouse)", hint: t3("รหัสสาขาต้นทาง · ว่าง = ให้ระบบแนะนำสาขาใกล้สุดที่มีของ", "Source branch code · blank = nearest branch with stock", "调出门店代码 · 留空=系统推荐最近有货门店"), ...t3("จากสาขา", "From branch", "调出门店") },
      { key: "to", type: "text", src: "branch", free: true, required: true, sys: "to_branch_id", ...t3("ไปสาขา", "To branch", "调入门店") },
      { key: "note", type: "text", sys: "note (รวมเป็นหมายเหตุของคำขอ ≤200 ตัวอักษร)", ...t3("เหตุผล / หมายเหตุ", "Reason / note", "原因 / 备注") },
      { key: "need_by", type: "date", sys: "note: “ต้องการภายใน”", hint: t3("วันที่ต้องการของ (แจ้งต้นทางในหมายเหตุ)", "Date needed (shown to the source in the note)", "需要日期（写入备注）"), ...t3("ต้องการภายใน", "Needed by", "需要日期") },
    ],
    rowRules: [
      { id: "from_to", msg: t3("ต้นทางและปลายทางต้องต่างกัน", "Source and destination must differ", "调出与调入门店不能相同"), test: (r) => typeof r.from !== "string" || typeof r.to !== "string" || r.from.trim().toLowerCase() !== r.to.trim().toLowerCase() },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "transfer_request", route: "/api/pos/ow-transfers", perms: ["transfer.request"], perm_mode: "all", server: true },
    access: { perms: ["transfer.request"], mode: "any" }, prefill: "blank",
    system: t3("โอนย้าย (สร้างคำขอรออนุมัติ — อนุมัติ/ส่งของที่หน้าโอนย้าย)", "Transfers (creates requests awaiting approval — approve/ship on the transfers page)", "调拨（创建待审批申请 — 在调拨页审批/发货）"),
  },
];
/** แม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์ (/api/admin/sheets/apply) — ไม่ใช่ ImportPricesModal/ต้นทุน */
export const serverApply = (t: SheetTemplate | null | undefined): boolean => !!t?.apply && "server" in t.apply && t.apply.server === true;
TEMPLATES.push(COMMISSION_TEMPLATE);
/** ผู้ใช้คนนี้สร้างชีตจากแม่แบบนี้ได้ไหม (has = ตัวตรวจสิทธิ์ของฝั่งที่เรียก: can() ในเบราว์เซอร์ / hasPerm() ที่เซิร์ฟเวอร์) */
export const templateAllowed = (t: SheetTemplate, has: (k: string) => boolean) => (t.access.mode === "all" ? t.access.perms.every(has) : t.access.perms.some(has));
export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id) ?? null;
const UUIDRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseBinding(x: unknown): TemplateBinding | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const t = typeof o.id === "string" ? templateById(o.id) : null;
  if (!t || typeof o.sheet !== "string" || !o.sheet) return null;
  const out: TemplateBinding = { id: t.id, sheet: o.sheet.slice(0, 100) };
  const v = Number(o.v);
  if (Number.isInteger(v) && v >= 1 && v <= t.version) out.v = v;
  const src = o.src && typeof o.src === "object" ? (o.src as Record<string, unknown>) : null;
  if (src) {
    const s: NonNullable<TemplateBinding["src"]> = {};
    if (typeof src.run_id === "string" && UUIDRE.test(src.run_id)) s.run_id = src.run_id;
    if (typeof src.campaign_id === "string" && UUIDRE.test(src.campaign_id)) s.campaign_id = src.campaign_id;
    if (Object.keys(s).length) out.src = s;
  }
  return out;
}
/** แม่แบบตามรุ่นที่ไฟล์ผูกไว้ (ไม่มี v = รุ่น 1) — คอลัมน์เรียงตามรุ่นนั้น · ใช้ทุกที่ที่รู้ binding (ตรวจ/กันแก้/พรีวิว) */
export function resolveTemplate(b: TemplateBinding | null | undefined): SheetTemplate | null {
  const t = b ? templateById(b.id) : null;
  if (!t || !b) return null;
  const v = b.v ?? 1;
  if (v >= t.version) return t;
  const pick = (keys: string[] | undefined, cols: TplCol[], extra: TplCol[] = []) => (keys ? keys.map((k) => [...cols, ...extra].find((c) => c.key === k)).filter((c): c is TplCol => !!c) : cols);
  // แม่แบบหลายชีต: ชีตเพิ่มก็ใช้คอลัมน์ตามรุ่นที่ไฟล์ผูกไว้ (ไฟล์เก่าไม่พังเมื่อแม่แบบเพิ่มคอลัมน์)
  const parts = t.parts?.map((p) => (p.legacy?.[v] ? { ...p, columns: pick(p.legacy[v], p.columns, p.legacyCols) } : p));
  if (!t.legacy?.[v] && !parts?.some((p, i) => p !== t.parts![i])) return t;
  return { ...t, columns: t.legacy?.[v] ? pick(t.legacy[v], t.columns, t.legacyCols) : t.columns, ...(parts ? { parts } : {}) };
}
/** คำอธิบายของช่องที่ระบบเติมให้ (ตามคีย์) — กดช่องแล้วขึ้นข้อความนี้แทนข้อความกลาง */
export const RO_HINTS: Record<string, T3> = {
  name: { th: "ชื่อสินค้าเติมให้อัตโนมัติจาก SKU เพื่อให้ตรวจง่าย — เปลี่ยนสินค้าที่ช่อง SKU", en: "Product name is filled from the SKU so it's easy to check — change the product in the SKU cell", zh: "商品名称根据 SKU 自动填写，便于核对 — 请在 SKU 单元格更换商品" },
  names: { th: "ชื่อสินค้าเติมให้อัตโนมัติจาก SKU เพื่อให้ตรวจง่าย — เลือก/ลบสินค้าที่ช่อง SKU", en: "Product names are filled from the SKUs so they're easy to check — pick/remove products in the SKU cell", zh: "商品名称根据 SKU 自动填写，便于核对 — 请在 SKU 单元格选择/移除" },
  cur_list: { th: "ราคาหลักปัจจุบันในระบบ (ไว้เทียบ) — ระบบไม่อ่านช่องนี้ · ใส่ราคาใหม่ในช่อง ‘ราคาหลักใหม่’", en: "Current list price (for comparison) — not read · enter the new price in ‘New list price’", zh: "当前标价（对比用）— 系统不读取 · 新价格填在“新标价”" },
  cur_now: { th: "ราคาที่หน้าร้านขายอยู่ตอนนี้ (ไว้เทียบ) — ระบบไม่อ่านช่องนี้", en: "Price selling right now (for comparison) — not read", zh: "当前售价（对比用）— 系统不读取" },
  current: { th: "ต้นทุนปัจจุบันในระบบ (ไว้เทียบ) — ระบบไม่อ่านช่องนี้ · ใส่ต้นทุนใหม่ในคอลัมน์ถัดไป", en: "Current cost (for comparison) — not read · enter the new cost in the next column", zh: "当前成本（对比用）— 系统不读取 · 新成本填在下一列" },
  cur_price: { th: "ราคาปัจจุบันในระบบ (ไว้เทียบ) — ระบบไม่อ่านช่องนี้ · ใส่ราคาใหม่ในช่อง ‘ราคาขายใหม่’", en: "Current price (for comparison) — not read · enter the new price in ‘New price’", zh: "当前价格（对比用）— 系统不读取" },
  system: { th: "ยอดในระบบ ณ ตอนนับ (ไว้เทียบ) — ใส่จำนวนที่นับได้ในช่อง ‘นับได้’", en: "System quantity at count time (for comparison) — enter what you counted in ‘Counted’", zh: "盘点时系统数量（对比用）— 实盘数填在“实盘”" },
  start: { th: "ระบบใช้วันของแคมเปญ ไม่ใช่รายแถว — แก้วันที่ที่หน้าแคมเปญ", en: "The campaign's dates are used, not per row — edit dates on the campaign page", zh: "使用活动日期而非逐行 — 请在活动页修改" },
  end: { th: "ระบบใช้วันของแคมเปญ ไม่ใช่รายแถว — แก้วันที่ที่หน้าแคมเปญ", en: "The campaign's dates are used, not per row — edit dates on the campaign page", zh: "使用活动日期而非逐行 — 请在活动页修改" },
  unit_condition: { th: "สภาพสินค้ามาจากคลังกลาง — ชีตนี้ไม่เขียน (แก้ที่คลังกลาง)", en: "Unit condition comes from the central catalog — this sheet doesn't write it", zh: "商品状态来自中央目录 — 本表不写入" },
  ver: { th: "เลขเวอร์ชันของแผนในระบบ ระบบเติมหลังนำไปใช้ ไม่ต้องกรอก (ใช้กันทับงานคนอื่น)", en: "The plan's version in the system — filled after applying, leave it (prevents overwriting others)", zh: "系统中计划的版本号 — 应用后自动填写，无需填写" },
};
/** ตัวอย่างค่าของแม่แบบชีตเดียว (ราคา/ต้นทุน/นับ/แคมเปญ/ข้อมูลสินค้า) — แม่แบบค่าคอมใส่ ex ในคอลัมน์เอง */
const ex3 = (th: string, en?: string, zh?: string): T3 => ({ th, en: en ?? th, zh: zh ?? en ?? th });
export const TEMPLATE_EX: Record<string, Record<string, T3>> = {
  price: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), new_list: ex3("1490"), special: ex3("1290 · -200 · 15%", "1290 · -200 · 15%", "1290 · -200 · 15%"), start: ex3("1/12/2569", "2026-12-01"), end: ex3("31/12/2569", "2026-12-31"), branches: ex3("ว่าง = ทุกสาขา", "blank = all branches", "留空=全部门店"), type: ex3("ราคาประจำเดือน", "Monthly price", "月度价格"), promo: ex3("โปรธันวา 2569", "December promo", "十二月促销"), rounding: ex3("ไม่ปัด", "None", "不取整") },
  cost: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), cost: ex3("812.50") },
  stock_count: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), counted: ex3("12"), serial: ex3("SN123, SN124"), note: ex3("กล่องบุบ 1", "1 dented box", "1 盒压损") },
  campaign_sku: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), role: ex3("สินค้าหลัก", "Main item", "主商品"), qty: ex3("1"), gift_group: ex3("ของแถม A", "Gift A", "赠品 A"), gift_priority: ex3("1") },
  transfer_request: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), qty: ex3("3"), from: ex3("ว่าง = แนะนำให้", "blank = suggest", "留空=推荐"), to: ex3("S012"), note: ex3("ของหมดหน้าร้าน", "Out of stock in store", "门店缺货"), need_by: ex3("20/12/2569", "2026-12-20") },
  product_bulk: { sku: ex3("D1202H21"), name: ex3("Anker soundcore R60i"), price: ex3("1490"), brand: ex3("Anker"), category: ex3("หูฟัง", "Headphones", "耳机"), track_serial: ex3("✓"), activate: ex3("✓") },
};
/** ตัวอย่างของคอลัมน์ (ตามภาษา) — ไม่มี = null */
export const colExample = (t: SheetTemplate, c: TplCol, lang: keyof T3 = "th"): string | null => (c.ex ?? TEMPLATE_EX[t.id]?.[c.key])?.[lang] ?? null;
/** ค่า (คีย์คอลัมน์ → ค่า) ของ 1 แถว → ช่องในชีต (enum เป็นป้ายภาษาของไฟล์ · คน = แท็ก · ช่องระบบเติมให้เป็นสีเทา) */
export function templateRowCells(t: SheetTemplate, rec: Record<string, unknown>, r: number, lang: keyof T3 = "th"): Record<string, Cell> {
  const out: Record<string, Cell> = {};
  t.columns.forEach((c, ci) => {
    let v = rec[c.key];
    if (v == null || v === "") return;
    if ((c.type === "person" || c.type === "person_list") && Array.isArray(v)) { const ppl = (v as { k: string; n: string }[]).filter((p) => p && p.k && p.n).slice(0, 20); if (ppl.length) out[addr(r, ci)] = { v: ppl.map((p) => p.n).join(", "), ppl }; return; }
    if (c.opts) v = optLabel(c, v, lang);
    out[addr(r, ci)] = { v: typeof v === "number" || typeof v === "boolean" ? v : String(v), ...(c.info ? { st: { fc: "#6b7280" } } : {}) };
  });
  return out;
}
/** คำอธิบายช่องที่ระบบเติมให้ของคอลัมน์ (ใช้ทั้งตัวแก้ชีตและตัวทดสอบ) */
export const roHintOf = (c: TplCol): T3 | null => (c.info ? c.ro_hint ?? RO_HINTS[c.key] ?? null : null);
/** binding ใหม่ของไฟล์ที่สร้างจากแม่แบบรุ่นล่าสุด */
export const newBinding = (t: SheetTemplate, sheet: string, src?: TemplateBinding["src"]): TemplateBinding => ({ id: t.id, sheet, v: t.version, ...(src && Object.keys(src).length ? { src } : {}) });
/** ตัวเลือกของคอลัมน์ enum ตอนนี้ (รวมประเภทราคาที่เพิ่มเองเมื่อคอลัมน์ขยายได้) */
export function colOpts(col: TplCol): TplOpt[] | undefined {
  if (!col.opts || col.dyn !== "price_type") return col.opts;
  const extra = customPriceTypes().filter((c) => c.active !== false).map((c) => ({ v: c.code, th: c.th, en: c.en || c.th, zh: c.zh || c.en || c.th }));
  return extra.length ? [...col.opts, ...extra.filter((x) => !col.opts!.some((o) => o.v === x.v))] : col.opts;
}
/** ป้ายของค่า enum ตามภาษา (ค่าที่ไม่มีในตัวเลือก → คืนค่าเดิม) */
export const optLabel = (col: TplCol, v: unknown, lang: keyof T3 = "th") => { const o = colOpts(col)?.find((x) => x.v === v); return o ? o[lang] : v == null ? "" : String(v); };

/** ชนิดช่องของทุกคอลัมน์แม่แบบ (ตัวเลือกสินค้า · ปฏิทิน · dropdown จากระบบ · เงินพร้อมช่วงค่า · ราคา/ส่วนลด · ติ๊ก · ระบบเติมให้)
 *   ใช้ตอนสร้างชีต (เก็บในไฟล์) และตอนเปิดไฟล์ที่ผูกแม่แบบ (ซ้อนทับในตัวแก้ — ไม่แก้ค่าในช่อง) · ตัวเลือกของ lookup โหลดจากระบบตอนเปิด */
export function templateTypeDefs(t: SheetTemplate, lang: keyof T3 = "th"): Record<number, TypeDef> {
  const out: Record<number, TypeDef> = {};
  const idx = (k: string) => t.columns.findIndex((c) => c.key === k);
  t.columns.forEach((c, i) => {
    let d: TypeDef | null = null;
    if (c.type === "person" || c.type === "person_list") d = { t: "person" };
    else if (c.type === "sku_list") { const n = idx("names"); d = { t: "product", many: true, ...(n >= 0 ? { fill: n } : {}) }; }
    else if (c.type === "sku") { const n = idx("name"); d = { t: "product", ...(n >= 0 ? { fill: n } : {}) }; }
    else if (c.info) {
      const h = roHintOf(c)?.[lang];
      if (c.type === "money") d = { t: "money", ro: true };
      else if (c.type === "int" || c.type === "number") d = { t: "number", ...(c.type === "int" ? { int: true } : {}), ro: true };
      else if (c.opts) d = { t: "select", opts: (colOpts(c) ?? []).map((o) => ({ v: o[lang] })), ro: true, lock: true };
      else if (c.type === "date") d = { t: "date", ro: true, ...(lang === "th" ? { be: true } : {}) };
      else d = { t: "info" };
      if (h) d.hint = h;
    }
    else if (c.src) d = { t: "lookup", src: c.src, ...(c.type === "branch_list" ? { many: true } : {}), ...(c.free ? { free: true } : {}) };
    else if (c.opts) d = { t: "select", opts: c.opts.map((o) => ({ v: o[lang] })), lock: true };
    else if (c.type === "date") d = { t: "date", ...(lang === "th" ? { be: true } : {}) };
    else if (c.type === "bool") d = { t: "check" };
    else if (c.type === "money") d = { t: "money", ...(c.min != null ? { min: c.min } : {}), ...(c.max != null ? { max: c.max } : {}) };
    else if (c.type === "int" || c.type === "number") d = { t: "number", ...(c.type === "int" ? { int: true } : {}), ...(c.min != null ? { min: c.min } : {}), ...(c.max != null ? { max: c.max } : {}) };
    else if (c.type === "price_or_discount") { const base = ["new_list", "cur_list", "cur_price", "price"].map(idx).filter((x) => x >= 0); d = { t: "pricedisc", ...(base.length ? { base } : {}) }; }
    if (d) out[i] = d;
  });
  return out;
}

/** สร้างชีตเปล่าตามแม่แบบ (หัวตาราง + ตรึงแถวหัว + ความกว้าง + ชนิดคอลัมน์ dropdown/วันที่/ติ๊ก/เงิน + โน้ตหัวคอลัมน์ = ปลายทางในระบบ) */
export function templateSheet(t: SheetTemplate, name?: string, lang: keyof T3 = "th") {
  const cells: Record<string, Cell> = {};
  t.columns.forEach((c, i) => {
    const exv = colExample(t, c, lang);
    const note = [c.info ? "" : c.required ? "*" : `(${OPT[lang]})`, c.hint?.[lang] ?? roHintOf(c)?.[lang], exv ? `${({ th: "ตัวอย่าง", en: "Example", zh: "示例" } as const)[lang]}: ${exv}` : "", c.sys ? `→ ${c.sys}` : ""].filter(Boolean).join(" ");
    cells[addr(t.headerRow, i)] = { v: c[lang], st: { b: true, bg: c.info ? "#e5e7eb" : "#ede7fb" }, ...(note ? { note } : {}) };
  });
  const colTypes: Record<string, TypeDef> = templateTypeDefs(t, lang);
  return { name: name ?? t[lang], cells, frozen: t.headerRow + 1, rows: 200, cols: Math.max(10, t.columns.length + 3), colWidths: Object.fromEntries(t.columns.map((c, i) => [i, c.type === "text" ? 220 : 120])), ...(Object.keys(colTypes).length ? { colTypes } : {}) };
}

/** ชีตแม่แบบพร้อมข้อมูล (แถว = { คีย์คอลัมน์: ค่า }) — ใช้ทั้งเบราว์เซอร์ (template-client) และเซิร์ฟเวอร์ (สร้างจากแม่แบบ) · ค่า enum แสดงเป็นป้ายภาษาของไฟล์ */
export function templateSheetWithRows(t: SheetTemplate, rows: Record<string, unknown>[], lang: keyof T3 = "th", name?: string) {
  const sh = templateSheet(t, name, lang);
  const max = Math.min(rows.length, t.maxRows, Math.floor(45_000 / t.columns.length));
  for (let i = 0; i < max; i++) Object.assign(sh.cells, templateRowCells(t, rows[i], t.headerRow + 1 + i, lang));
  sh.rows = Math.max(200, max + 50);
  return { sheet: sh, rows: max, truncated: rows.length > max };
}

// ── ตรวจค่าในช่อง ───────────────────────────────────────────
const L3 = (th: string, en: string, zh: string) => ({ th, en, zh });
const isBlank = (c: Cell | undefined | null) => !c || ((c.v == null || c.v === "") && !c.f);
const headerOk = (v: unknown, col: TplCol) => { const s = String(v ?? "").trim().toLowerCase(); return s === col.th.toLowerCase() || s === col.en.toLowerCase() || s === col.zh.toLowerCase(); };
/** อ่านค่าเป็นข้อมูลที่ระบบจะใช้ (ตัวเลข/วันที่ YYYY-MM-DD/ข้อความ) หรือ error */
export function readTplValue(col: TplCol, c: Cell | undefined | null): { value: unknown } | { error: T3 } {
  if (isBlank(c)) return { value: null };
  if (c!.f) return { error: L3("คอลัมน์แม่แบบใช้สูตรไม่ได้ — คำนวณในคอลัมน์ช่วยแล้ววางเป็นค่า", "Template columns can't hold formulas — compute in a helper column and paste values", "模板列不能使用公式 — 请在辅助列计算后粘贴为值") };
  const v = c!.v;
  const s = typeof v === "string" ? v.trim() : v;
  switch (col.type) {
    case "sku": case "text": case "branch_list": case "sku_list": return { value: String(s) };
    case "person": case "person_list": {
      // ช่องบุคคล (@ เลือกคน) → [{k, n}] · พิมพ์ชื่อเอง (ยังไม่ผูกคน) → ข้อความ (ตัวตรวจเตือน/เซิร์ฟเวอร์หาคนจากชื่อ)
      const ppl = (c!.ppl ?? []).filter((p) => p.k && p.n).map((p) => ({ k: p.k, n: p.n }));
      if (ppl.length) return { value: col.type === "person" ? ppl.slice(0, 1) : ppl };
      return { value: String(s) };
    }
    case "money": case "number": case "int": case "percent": {
      const n = typeof s === "number" ? s : Number(String(s).replace(/[,\s฿%]|บาท/g, ""));
      if (!Number.isFinite(n)) return { error: L3(`"${String(s).slice(0, 30)}" ไม่ใช่ตัวเลข`, `"${String(s).slice(0, 30)}" is not a number`, `"${String(s).slice(0, 30)}" 不是数字`) };
      if (col.type === "int" && !Number.isInteger(n)) return { error: L3("ต้องเป็นจำนวนเต็ม", "Must be a whole number", "必须为整数") };
      if (col.min != null && n < col.min) return { error: L3(`ต้องไม่น้อยกว่า ${col.min}`, `Must be ≥ ${col.min}`, `必须 ≥ ${col.min}`) };
      if (col.max != null && n > col.max) return { error: L3(`ต้องไม่เกิน ${col.max}`, `Must be ≤ ${col.max}`, `必须 ≤ ${col.max}`) };
      return { value: n };
    }
    case "price_or_discount": {
      const p = parsePriceValue(s);
      if (p && "error" in p) return { error: L3(p.error, "Can't read this price/discount (e.g. 990, -10%, ลด 100)", "无法读取价格/折扣（如 990、-10%）") };
      return { value: p ? `${p.mode}:${p.value}` : null };
    }
    case "date": {
      const d = parseDateCell(s);
      if (d && typeof d === "object") return { error: L3("วันที่ไม่ถูกต้อง", "Invalid date", "日期无效") };
      return { value: d };
    }
    case "enum": {
      const k = String(s).trim().toLowerCase();
      const opts = colOpts(col);
      if (opts) {
        // ค่าระบบ (monthly) หรือป้ายภาษาใดก็ได้ → คืนค่าระบบเสมอ
        const o = opts.find((x) => [x.v, x.th, x.en, x.zh].some((y) => y.toLowerCase() === k));
        return o ? { value: o.v } : { error: L3(`เลือกได้เฉพาะ: ${opts.map((x) => x.th).join(", ")}`, `Allowed: ${opts.map((x) => x.en).join(", ")}`, `允许值：${opts.map((x) => x.zh).join(", ")}`) };
      }
      const ok = (col.values ?? []).some((x) => x.toLowerCase() === k);
      return ok ? { value: String(s) } : { error: L3(`ใช้ได้เฉพาะ: ${(col.values ?? []).join(", ")}`, `Allowed: ${(col.values ?? []).join(", ")}`, `允许值：${(col.values ?? []).join(", ")}`) };
    }
    case "bool": {
      const t = String(s).toLowerCase();
      if (s === true || ["true", "1", "yes", "y", "ใช่", "ต้อง", "✓"].includes(t)) return { value: true };
      if (s === false || ["false", "0", "no", "n", "ไม่", "ไม่ต้อง", ""].includes(t)) return { value: false };
      return { error: L3("ใส่ ใช่/ไม่ (TRUE/FALSE)", "Use TRUE/FALSE", "请填 TRUE/FALSE") };
    }
  }
  return { value: s };
}

export type ValidateCtx = { skuExists?: (sku: string) => boolean | undefined; maxIssues?: number };
/** ตรวจทั้งชีตตามแม่แบบ → รายช่องที่ผิด (error = ห้ามนำไปใช้/ห้ามบันทึกเพิ่ม · warn = เตือน) */
export function validateAgainstTemplate(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: ValidateCtx = {}): { issues: TplIssue[]; rows: number; structureOk: boolean } {
  if (t.parts?.length) return validateParts(wb, t, b, ctx);
  const out: TplIssue[] = [];
  const max = ctx.maxIssues ?? 2000;
  const sh = wb.sheets.find((s) => s.name === b.sheet);
  if (!sh) return { issues: [{ sheet: b.sheet, cell: "", col: null, row: -1, code: "sheet_missing", level: "error", msg: L3(`ไม่พบชีตแม่แบบ "${b.sheet}"`, `Template sheet "${b.sheet}" is missing`, `缺少模板工作表 "${b.sheet}"`) }], rows: 0, structureOk: false };
  const push = (i: Omit<TplIssue, "sheet">) => { if (out.length < max) out.push({ sheet: sh.name, ...i }); };
  let structureOk = true;
  t.columns.forEach((col, ci) => {
    const a = addr(t.headerRow, ci);
    if (!headerOk(sh.cells[a]?.v, col)) { structureOk = false; push({ cell: a, col: col.key, row: t.headerRow, code: "header", level: "error", msg: L3(`หัวคอลัมน์ ${colName(ci)} ต้องเป็น "${col.th}"`, `Header ${colName(ci)} must be "${col.en}"`, `列 ${colName(ci)} 标题必须为 "${col.zh}"`) }); }
  });
  // แถวข้อมูล
  const rows = new Map<number, Record<string, unknown>>();
  let lastRow = t.headerRow;
  const exR = exampleRows(sh); // แถวตัวอย่าง = ไม่ตรวจ/ไม่นำไปใช้
  for (const [k, c] of Object.entries(sh.cells)) {
    const p = parseAddr(k); if (!p || p.r <= t.headerRow || isBlank(c) || exR.has(p.r)) continue;
    if (p.c >= t.columns.length) { if (!t.tools.extraCols) push({ cell: k, col: null, row: p.r, code: "extra_col", level: "error", msg: L3("แม่แบบนี้ไม่อนุญาตคอลัมน์เพิ่ม", "This template doesn't allow extra columns", "此模板不允许额外列") }); continue; }
    lastRow = Math.max(lastRow, p.r);
    if (!rows.has(p.r)) rows.set(p.r, {});
  }
  if (lastRow - t.headerRow > t.maxRows) push({ cell: addr(lastRow, 0), col: null, row: lastRow, code: "too_many_rows", level: "error", msg: L3(`เกิน ${t.maxRows.toLocaleString()} แถว`, `More than ${t.maxRows.toLocaleString()} rows`, `超过 ${t.maxRows.toLocaleString()} 行`) });
  const keySeen = new Map<string, number>();
  const keyIdx = t.columns.findIndex((c) => c.key === t.keyCol);
  for (const [r, rec] of [...rows].sort((x, y) => x[0] - y[0])) {
    t.columns.forEach((col, ci) => {
      const a = addr(r, ci), c = sh.cells[a];
      const res = readTplValue(col, c);
      if ("error" in res) { if (!col.info) push({ cell: a, col: col.key, row: r, code: "type", level: "error", msg: res.error }); return; }
      rec[col.key] = res.value;
      if (res.value == null && col.required) push({ cell: a, col: col.key, row: r, code: "required", level: "error", msg: L3(`ต้องกรอก ${col.th}`, `${col.en} is required`, `必须填写 ${col.zh}`) });
    });
    const key = rec[t.keyCol];
    if (typeof key === "string" && key) {
      const kk = key.trim().toUpperCase();
      const prev = keySeen.get(kk);
      if (prev != null && t.id !== "stock_count" && t.id !== "campaign_sku" && !t.keyDupOk) push({ cell: addr(r, keyIdx), col: t.keyCol, row: r, code: "duplicate", level: "error", msg: L3(`ซ้ำกับแถว ${prev + 1}`, `Duplicate of row ${prev + 1}`, `与第 ${prev + 1} 行重复`) });
      else keySeen.set(kk, r);
      if (ctx.skuExists && t.columns[keyIdx]?.type === "sku" && ctx.skuExists(key.trim()) === false) push({ cell: addr(r, keyIdx), col: t.keyCol, row: r, code: "sku_unknown", level: "warn", msg: L3(`ไม่พบ SKU "${key}" ในระบบ`, `SKU "${key}" not found`, `系统中找不到 SKU "${key}"`) });
    }
    for (const rule of t.rowRules ?? []) if (!rule.test(rec)) push({ cell: addr(r, 0), col: null, row: r, code: `rule:${rule.id}`, level: rule.level ?? "error", msg: rule.msg });
  }
  return { issues: out, rows: rows.size, structureOk };
}
/** SKU ทั้งหมดในชีตแม่แบบ (ให้เซิร์ฟเวอร์ตรวจว่ามีจริงครั้งเดียว) */
export function templateKeys(wb: Workbook, t: SheetTemplate, b: TemplateBinding): string[] {
  const sh = wb.sheets.find((s) => s.name === b.sheet); if (!sh) return [];
  const ci = t.columns.findIndex((c) => c.key === t.keyCol);
  if (t.columns[ci]?.type !== "sku") return [];
  const out = new Set<string>();
  for (const [k, c] of Object.entries(sh.cells)) { const p = parseAddr(k); if (p && p.c === ci && p.r > t.headerRow && typeof c.v === "string" && c.v.trim()) out.add(c.v.trim()); }
  return [...out];
}

// ── กติกาสำหรับคำสั่งแก้ (ตรวจที่เซิร์ฟเวอร์ใน /api/admin/sheets/ops และฝั่งตัวแก้เพื่อปิดปุ่ม) ──
export function templateGuard(t: SheetTemplate, b: TemplateBinding): Guard {
  if (t.parts?.length) return partsGuard(t, b);
  const isTpl = (s: string) => s.toLowerCase() === b.sheet.toLowerCase();
  const width = t.columns.length;
  return (op: Op, wb: Workbook) => {
    void wb;
    switch (op.t) {
      case "sheet_del": return isTpl(op.name) ? "template_sheet_locked" : null;
      case "sheet_rename": return isTpl(op.from) ? "template_sheet_locked" : null;
      case "cols": if (!isTpl(op.s)) return null; return op.at >= width && t.tools.extraCols ? null : "template_columns_locked";
      case "rows": {
        if (!isTpl(op.s)) return null;
        if (op.at <= t.headerRow) return "template_header_locked";
        if (op.n > 0 && !t.tools.insertRows) return "template_rows_locked";
        if (op.n < 0 && !t.tools.deleteRows) return "template_rows_locked";
        return null;
      }
      case "props": {
        if (!isTpl(op.s)) return null;
        // ป้องกัน/ผสานเซลล์ทับหัวตารางเปลี่ยนความหมาย → ห้าม · ตัวกรอง/ความกว้าง/รูปแบบ ทำได้
        if (op.k === "merges" && Array.isArray(op.v) && op.v.some((m) => { const r = /^[A-Z]+(\d+)/.exec(String(m)); return r && Number(r[1]) - 1 <= t.headerRow; })) return "template_header_locked";
        return null;
      }
      case "cell": {
        if (!isTpl(op.s)) return null;
        const p = parseAddr(op.a); if (!p) return null;
        if (p.c >= width) return t.tools.extraCols ? null : "template_columns_locked";
        const col = t.columns[p.c];
        if (p.r === t.headerRow) return op.v && headerOk(op.v.v, col) ? null : "template_header_locked";
        if (p.r < t.headerRow) return null;
        // ค่าผิดชนิดแบบชัดเจน (ติดลบ/ไม่ใช่ตัวเลข/สูตร) ปฏิเสธทันที · ช่องว่าง/SKU ไม่พบ = เตือนตอนตรวจ
        const res = readTplValue(col, op.v);
        return "error" in res ? `template_value:${col.key}:${res.error.th}` : null;
      }
    }
    return null;
  };
}

/** คำอธิบายเหตุผลที่ปฏิเสธ (สำหรับแจ้งผู้ใช้) */
export function guardReasonText(reason: string): T3 {
  if (reason.startsWith("template_value:")) { const msg = reason.split(":").slice(2).join(":"); return L3(`ค่าไม่ตรงแม่แบบ: ${msg}`, `Value doesn't fit the template: ${msg}`, `值不符合模板：${msg}`); }
  switch (reason) {
    case "template_sheet_locked": return L3("ชีตแม่แบบลบ/เปลี่ยนชื่อไม่ได้", "The template sheet can't be deleted or renamed", "模板工作表不能删除或重命名");
    case "template_columns_locked": return L3("คอลัมน์แม่แบบเพิ่ม/ลบ/ย้ายไม่ได้ (เพิ่มคอลัมน์ช่วยได้ทางขวา)", "Template columns are locked (add helper columns on the right)", "模板列已锁定（可在右侧添加辅助列）");
    case "template_header_locked": return L3("หัวตารางแม่แบบแก้ไม่ได้", "Template header is locked", "模板标题行已锁定");
    case "template_rows_locked": return L3("แม่แบบนี้เพิ่ม/ลบแถวไม่ได้", "Rows can't be inserted/deleted in this template", "此模板不能插入/删除行");
    case "view_only": return L3("ไฟล์นี้แชร์ให้ดูอย่างเดียว", "This file is view-only", "此文件仅可查看");
  }
  return L3(reason, reason, reason);
}

// ── อ่านแถวแม่แบบเป็นข้อมูล (พรีวิว/นำไปใช้) ────────────────────────────
export type TplRecord = { r: number; rec: Record<string, unknown>; raw: Record<string, Cell | undefined>; errors: Record<string, T3> };
/** แถวข้อมูลทั้งหมดของชีตแม่แบบ (ข้ามแถวว่าง) — rec = ค่าที่ระบบจะใช้ (enum เป็นค่าระบบ · วันที่ YYYY-MM-DD) */
export function templateRecords(wb: Workbook, t: SheetTemplate, b: TemplateBinding): TplRecord[] {
  const sh = wb.sheets.find((s) => s.name === b.sheet); if (!sh) return [];
  const rows = new Set<number>(), exR = exampleRows(sh);
  for (const [k, c] of Object.entries(sh.cells)) { const p = parseAddr(k); if (p && p.r > t.headerRow && p.c < t.columns.length && !isBlank(c) && !exR.has(p.r)) rows.add(p.r); }
  return [...rows].sort((a, z) => a - z).map((r) => {
    const rec: Record<string, unknown> = {}, raw: Record<string, Cell | undefined> = {}, errors: Record<string, T3> = {};
    t.columns.forEach((col, ci) => { const c = sh.cells[addr(r, ci)]; raw[col.key] = c; const v = readTplValue(col, c); if ("error" in v) errors[col.key] = v.error; else rec[col.key] = v.value; });
    return { r, rec, raw, errors };
  });
}
/** ลายนิ้วมือของข้อมูลในคอลัมน์แม่แบบ (เบราว์เซอร์ = เซิร์ฟเวอร์) — พรีวิว "สด" เมื่อเท่ากับข้อมูลตอนนี้ */
export function templateFingerprint(wb: Workbook, t: SheetTemplate, b: TemplateBinding): string {
  if (t.parts?.length) return templateSheetsOf(wb, t, b).map((x) => templateFingerprint(wb, x.t, x.b)).join("+");
  const sh = wb.sheets.find((s) => s.name === b.sheet); if (!sh) return "none";
  const parts: string[] = [], exR = exampleRows(sh);
  for (const [k, c] of Object.entries(sh.cells)) { const p = parseAddr(k); if (p && p.r > t.headerRow && p.c < t.columns.length && !isBlank(c) && !exR.has(p.r)) parts.push(`${k}=${c.f ? `=${c.f}` : JSON.stringify(c.v)}`); }
  parts.sort();
  let h = 0x811c9dc5;
  const str = parts.join("|");
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${parts.length}:${h.toString(16)}`;
}
/** ตำแหน่งคอลัมน์ตามคีย์ (ชีตที่ผูกแม่แบบ) */
export const templateColumnMap = (t: SheetTemplate) => Object.fromEntries(t.columns.map((c, i) => [c.key, i])) as Record<string, number>;

// ── แม่แบบหลายชีต (parts) — ชีตหลัก = binding.sheet · ชีตเพิ่มหาจากชื่อ 3 ภาษา ─────────────────
/** แม่แบบของชีตเพิ่ม (ใช้ตัวตรวจ/ตัวกันแก้/ลายนิ้วมือเดิมได้ทุกตัว) */
export function partTemplate(t: SheetTemplate, p: TplPart): SheetTemplate {
  return { ...t, th: p.th, en: p.en, zh: p.zh, columns: p.columns, keyCol: p.keyCol, keyDupOk: p.keyDupOk, maxRows: p.maxRows, rowRules: p.rowRules, parts: undefined, legacy: undefined, legacyCols: undefined };
}
/** ชื่อชีตของส่วนในไฟล์นี้ (ตามชื่อ 3 ภาษา) · ไม่พบ = ชื่อตามภาษาของชีตหลัก */
export function partSheetName(wb: Workbook | null | undefined, t: SheetTemplate, b: TemplateBinding, p: TplPart): string {
  const names = [p.th, p.en, p.zh].map((x) => x.toLowerCase());
  const hit = wb?.sheets.find((s) => names.includes(s.name.toLowerCase()));
  if (hit) return hit.name;
  const lang: keyof T3 = b.sheet === t.en ? "en" : b.sheet === t.zh ? "zh" : "th";
  return p[lang];
}
/** ทุกชีตของแม่แบบ: [หลัก, ...ส่วน] พร้อมแม่แบบ/binding ของแต่ละชีต */
export function templateSheetsOf(wb: Workbook | null | undefined, t: SheetTemplate, b: TemplateBinding): { t: SheetTemplate; b: TemplateBinding; part: string | null }[] {
  const main = { t: { ...t, parts: undefined }, b, part: null as string | null };
  return [main, ...(t.parts ?? []).map((p) => ({ t: partTemplate(t, p), b: { ...b, sheet: partSheetName(wb, t, b, p) }, part: p.key }))];
}
/** แม่แบบของชีตชื่อนี้ (หลักหรือส่วน) · ไม่ใช่ชีตแม่แบบ = null */
export function templateForSheet(wb: Workbook | null | undefined, t: SheetTemplate | null | undefined, b: TemplateBinding | null | undefined, sheet: string): { t: SheetTemplate; b: TemplateBinding; part: string | null } | null {
  if (!t || !b) return null;
  return templateSheetsOf(wb, t, b).find((x) => x.b.sheet.toLowerCase() === sheet.toLowerCase()) ?? null;
}
function validateParts(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: ValidateCtx) {
  const out: TplIssue[] = []; let rows = 0, structureOk = true;
  for (const x of templateSheetsOf(wb, t, b)) {
    const v = validateAgainstTemplate(wb, x.t, x.b, ctx);
    out.push(...v.issues); if (x.part == null) rows = v.rows; if (!v.structureOk) structureOk = false;
  }
  return { issues: out, rows, structureOk };
}
function partsGuard(t: SheetTemplate, b: TemplateBinding): Guard {
  return (op: Op, wb: Workbook) => {
    for (const x of templateSheetsOf(wb, t, b)) { const why = templateGuard(x.t, x.b)(op, wb); if (why) return why; }
    return null;
  };
}
/** ชีตเพิ่มพร้อมข้อมูล (สร้างไฟล์จากแม่แบบหลายชีต) — rows ตามคีย์ของส่วน */
export function templatePartSheets(t: SheetTemplate, partRows: Record<string, Record<string, unknown>[]> = {}, lang: keyof T3 = "th") {
  return (t.parts ?? []).map((p) => templateSheetWithRows(partTemplate(t, p), partRows[p.key] ?? [], lang).sheet);
}
