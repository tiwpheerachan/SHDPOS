// =====================================================================
// แม่แบบชีต "แผนค่าคอมมิชชัน" (commission) — ไฟล์เดียว 3 ชีตล็อกหัวตาราง (แถวเพิ่ม/ลบได้):
//   ① แผน          : 1 แถว = 1 แผน (รหัส · ชื่อ · แบรนด์ · รอบ · วันที่ · สถานะ · ผู้รับผิดชอบ · ผู้อนุมัติ · สาขา · นับยอด Lark)
//   ② เป้าและขั้น   : 1 แถว = 1 รายการในแผน (ขอบเขตสินค้า · วัดจาก · เป้า · นับยอดของใคร · ขั้น 1–4 · จ่ายแบบ · เงื่อนไข)
//   ③ ส่วนแบ่ง      : 1 แถว = ใครได้เท่าไร (บทบาท/บุคคล · % ของก้อน / % ของยอด / บาท · ส่วนได้ส่วนเสีย)
//   นำไปใช้ → /api/admin/commission/plans (apply_sheet) ตรวจซ้ำที่เซิร์ฟเวอร์ → แผนรุ่นใหม่ (pos_commission_plans · 0154) · ย้อนได้
//   ความหมายของการคิด: lib/commission/engine.ts
// =====================================================================
import type { SheetTemplate, T3, TplCol, TplOpt, TplPart } from "./templates";

const t3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const TOOLS = { sort: true, filter: true, find: true, helperFormulas: true, insertRows: true, deleteRows: true, extraCols: true, format: true };

export const PERIOD_OPTS: TplOpt[] = [{ v: "monthly", ...t3("รายเดือน", "Monthly", "按月") }, { v: "quarterly", ...t3("รายไตรมาส", "Quarterly", "按季度") }, { v: "custom", ...t3("กำหนดเอง", "Custom range", "自定义") }];
export const PLAN_STATUS_OPTS: TplOpt[] = [{ v: "draft", ...t3("ร่าง", "Draft", "草稿") }, { v: "active", ...t3("ใช้งาน", "Active", "生效") }, { v: "closed", ...t3("ปิดรอบแล้ว", "Closed", "已结束") }, { v: "cancelled", ...t3("ยกเลิก", "Cancelled", "已取消") }];
export const SCOPE_OPTS: TplOpt[] = [{ v: "brand", ...t3("ทั้งแบรนด์", "Whole brand", "整个品牌") }, { v: "category", ...t3("หมวด", "Category", "类别") }, { v: "sku", ...t3("เลือก SKU", "Selected SKUs", "指定 SKU") }];
export const METRIC_OPTS: TplOpt[] = [{ v: "sales", ...t3("ยอดขาย (บาท)", "Sales (THB)", "销售额") }, { v: "units", ...t3("จำนวนชิ้น", "Units", "件数") }, { v: "bills", ...t3("จำนวนบิล", "Bills", "单数") }, { v: "margin", ...t3("กำไรขั้นต้น", "Gross margin", "毛利") }];
export const CREDIT_OPTS: TplOpt[] = [{ v: "seller", ...t3("รายคน", "Each seller", "个人") }, { v: "branch", ...t3("รวมทั้งสาขา", "Branch total", "门店合计") }, { v: "plan", ...t3("รวมทั้งแผน", "Whole plan", "整个计划") },
  // รวมสาขาที่เลือกเป็นก้อนเดียว (เป้าเดียว) = ระบบเก็บเป็น “รวมทั้งแผน” + สาขาของรายการ (ตัวคิดเดิม)
  { v: "branches", ...t3("รวมสาขาที่เลือก (เป้าเดียว)", "Selected branches combined", "所选门店合计") }];
export const TARGET_FROM_OPTS: TplOpt[] = [{ v: "manual", ...t3("กำหนดเองในช่องเป้า", "Typed in Target", "手动填写") }, { v: "branch", ...t3("เป้ายอดขายของสาขา", "Branch sales target", "门店销售目标") }];
export const TIER_ON_OPTS: TplOpt[] = [{ v: "pct", ...t3("% ของเป้า", "% of target", "目标%") }, { v: "abs", ...t3("ยอดจริง", "Actual amount", "实际数") }];
export const PAY_OPTS: TplOpt[] = [{ v: "percent", ...t3("% ของยอดขาย", "% of sales", "销售额%") }, { v: "per_unit", ...t3("บาทต่อชิ้น", "THB per unit", "每件金额") }, { v: "fixed", ...t3("เงินก้อน", "Fixed bonus", "固定奖金") }];
export const CHANNEL_OPTS: TplOpt[] = [{ v: "all", ...t3("ทุกช่องทาง", "All channels", "全部渠道") }, { v: "offline", ...t3("หน้าร้าน", "In store", "门店") }, { v: "event", ...t3("อีเวนต์", "Event", "活动") }, { v: "online", ...t3("ออนไลน์", "Online", "线上") }, { v: "b2b", ...t3("B2B", "B2B", "B2B") }];
export const ROLE_OPTS_C: TplOpt[] = [
  { v: "seller", ...t3("คนขาย (ตามยอดตัวเอง)", "Seller (own sales)", "销售员（按个人）") }, { v: "team", ...t3("ทีมที่มียอด (หารเท่ากัน)", "Team with sales (equal)", "团队（平分）") },
  { v: "manager", ...t3("ผู้จัดการสาขา", "Branch manager", "店长") }, { v: "supervisor", ...t3("หัวหน้า/ซุปฯ", "Supervisor", "主管") }, { v: "person", ...t3("บุคคลที่ระบุ", "Named person", "指定人员") },
];
/** แผน: คิดค่าคอมจากอะไร (ช่วยกรอก — ไม่เก็บในแผน · ระบบอ่านจากรายการในแท็บเป้าและขั้น) */
export const BASIS_OPTS: TplOpt[] = [{ v: "brand", ...t3("ยอดขายทั้งแบรนด์", "Whole-brand sales", "全品牌销售额") }, { v: "sku", ...t3("รายสินค้า (กำหนดในแท็บ เป้าและขั้น)", "Per product (set in Targets & tiers)", "按商品（在目标与档位设置）") }, { v: "category", ...t3("รายหมวด (กำหนดในแท็บ เป้าและขั้น)", "Per category (set in Targets & tiers)", "按类别（在目标与档位设置）") }];
export const SHARE_OPTS: TplOpt[] = [{ v: "pool_pct", ...t3("% ของก้อนค่าคอม", "% of commission pool", "佣金池%") }, { v: "sales_pct", ...t3("% ของยอดขาย", "% of sales", "销售额%") }, { v: "fixed", ...t3("บาท (เมื่อถึงขั้น)", "THB (when tier reached)", "金额（达档时）") }];

const PLAN_REF = t3("รหัสแผน (ตรงกับชีตแผน)", "Plan code (as in the Plans sheet)", "计划代码（与计划表一致）");

const PLAN_COLS: TplCol[] = [
  { key: "code", type: "text", required: true, src: "plan_code", free: true, ex: t3("70MAI-2612", "70MAI-2612", "70MAI-2612"), sys: "pos_commission_plans.code (รหัสถาวร · ใช้อ้างในชีตเป้า/ส่วนแบ่ง)", hint: t3("กดเลือก: แผนที่มีอยู่ (= แก้แผนนั้น เป็นรุ่นใหม่) หรือ “+ แผนใหม่” (ระบบตั้งรหัสจากแบรนด์ + เดือนให้) · พิมพ์เองได้ A–Z 0–9 - _ . / · ตั้งแล้วอย่าเปลี่ยน", "Pick an existing plan (= edit it as a new version) or “+ New plan” (code suggested from brand + month) · or type A–Z 0–9 - _ . / · keep it stable", "选择已有计划（=编辑为新版本）或“+ 新计划”（按品牌+月份建议代码）"), ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "name", ex: t3("70mai ธ.ค. 2569", "70mai Dec 2026", "70mai 2026年12月"), type: "text", required: true, sys: "pos_commission_plans.name (2–160 ตัวอักษร)", ...t3("ชื่อแผน", "Plan name", "计划名称") },
  { key: "brand", ex: t3("70mai", "70mai", "70mai"), type: "text", required: true, src: "brand", sys: "pos_commission_plans.brand_id ← ชื่อแบรนด์ (เฉพาะแบรนด์ที่คุณดูแล)", ...t3("แบรนด์", "Brand", "品牌") },
  { key: "basis", ex: t3("รายสินค้า", "Per product", "按商品"), type: "enum", opts: BASIS_OPTS, sys: "— ช่วยกรอก: ยอดขายทั้งแบรนด์ = ใช้ช่อง ‘ค่าคอม %’ (ไม่ต้องมีแถวในแท็บเป้าและขั้น) · รายสินค้า/รายหมวด = ตั้งในแท็บ เป้าและขั้น", hint: t3("ยอดขายทั้งแบรนด์ = ใส่ % ในช่องถัดไปได้เลย · รายสินค้า = ไปแท็บ ‘เป้าและขั้น’ 1 แถว = 1 สินค้า/กลุ่มสินค้า", "Whole-brand = just enter a % in the next column · Per product = go to the ‘Targets & tiers’ tab, 1 row = 1 product/group", "全品牌=在下一列填 % · 按商品=去“目标与档位”分页，每行一个商品/组"), ...t3("คิดค่าคอมจาก", "Commission based on", "佣金依据") },
  { key: "rate", ex: t3("1.5 (= 1.5% ของยอด)", "1.5 (= 1.5% of sales)", "1.5（=1.5%）"), type: "number", min: 0, max: 100, sys: "ยอดขายทั้งแบรนด์ + ยังไม่มีแถวในแท็บเป้าและขั้น → สร้างรายการ “ทั้งแบรนด์” % ของยอด (คนขายตามยอดตัวเอง)", hint: t3("% ของยอดขายทั้งแบรนด์ เช่น 1.5 · ใช้เมื่อ ‘คิดค่าคอมจาก’ = ยอดขายทั้งแบรนด์ และยังไม่มีแถวในแท็บเป้าและขั้น", "% of whole-brand sales e.g. 1.5 · used when ‘Based on’ = whole-brand sales and there are no Targets rows", "全品牌销售额 %，如 1.5"), ...t3("ค่าคอม % (ทั้งแบรนด์)", "Commission % (whole brand)", "佣金%（全品牌）") },
  { key: "period", ex: t3("รายเดือน", "Monthly", "按月"), type: "enum", opts: PERIOD_OPTS, sys: "pos_commission_plans.period_type", hint: t3("ว่าง = รายเดือน", "Blank = monthly", "留空=按月"), ...t3("รอบ", "Period", "周期") },
  { key: "start", ex: t3("1/12/2569", "2026-12-01", "2026-12-01"), type: "date", required: true, sys: "pos_commission_plans.starts_at (00:00 เวลาไทย)", ...t3("วันเริ่ม", "Start date", "开始日期") },
  { key: "end", ex: t3("ว่าง = สิ้นเดือน", "blank = month end", "留空=月末"), type: "date", sys: "pos_commission_plans.ends_at (สิ้นวัน เวลาไทย)", hint: t3("ว่าง = สิ้นเดือน / สิ้นไตรมาส ตามรอบ", "Blank = end of month / quarter", "留空=月末/季末"), ...t3("วันสิ้นสุด", "End date", "结束日期") },
  { key: "status", ex: t3("ร่าง", "Draft", "草稿"), type: "enum", opts: PLAN_STATUS_OPTS, sys: "pos_commission_plans.status (ร่าง = ยังไม่คิดในหน้าค่าคอม)", hint: t3("ว่าง = ร่าง", "Blank = draft", "留空=草稿"), ...t3("สถานะ", "Status", "状态") },
  { key: "owner", ex: t3("@ชื่อผู้รับผิดชอบ", "@responsible person", "@负责人"), type: "person", required: true, sys: "pos_commission_plans.owner_key / owner_name", hint: t3("พิมพ์ @ เลือกคน — ผู้รับผิดชอบแผนนี้", "Type @ to pick — who is responsible", "输入 @ 选人 — 负责人"), ...t3("ผู้รับผิดชอบ", "Responsible", "负责人") },
  { key: "approvers", ex: t3("@ผู้อนุมัติ", "@approver", "@审批人"), type: "person_list", sys: "pos_commission_plans.approvers", hint: OPT_HINT(), ...t3("ผู้อนุมัติ", "Approvers", "审批人") },
  { key: "branches", ex: t3("70mai ทุกสาขา", "70mai (all branches)", "70mai 全部门店"), type: "branch_list", src: "branch", sys: "pos_commission_plans.branch_ids (ว่าง = ทุกสาขา)", hint: t3("รหัสสาขา คั่นด้วย , · ว่าง = ทุกสาขาของแบรนด์", "Branch codes, comma separated · blank = all", "门店代码，逗号分隔 · 留空=全部"), ...t3("สาขาที่ร่วม", "Branches", "门店") },
  { key: "legacy", ex: t3("✓", "✓", "✓"), type: "bool", sys: "pos_commission_plans.include_legacy (ยอดระบบเดิม Lark ก่อนสาขาเปิด POS)", hint: t3("ว่าง = นับ", "Blank = yes", "留空=计入"), ...t3("นับยอด Lark", "Count Lark sales", "计入 Lark 销售") },
  { key: "note", ex: t3("โบนัสปลายปี", "Year-end bonus", "年终奖"), type: "text", sys: "pos_commission_plans.note", ...t3("หมายเหตุ", "Note", "备注") },
  { key: "ver", type: "int", info: true, sys: "pos_commission_plans.version (รุ่นที่ใช้อยู่ตอนเปิดชีต · กันทับงานคนอื่น)", ...t3("รุ่นในระบบ", "System version", "系统版本") },
];
function OPT_HINT(): T3 { return t3("พิมพ์ @ เลือกได้หลายคน (ไม่บังคับ)", "Type @ · several people (optional)", "输入 @ 可多选（可选）"); }

const tierCols = (): TplCol[] => [1, 2, 3, 4].flatMap((n) => [
  { key: `t${n}_min`, type: "number", min: 0, sys: `lines[].tiers[${n - 1}].min`, hint: t3(`ขั้น ${n}: เริ่มที่ (ตาม "ขั้นนับจาก")`, `Tier ${n}: from (per "Tiers on")`, `第${n}档起点`), ...t3(`ขั้น${n} ถึง`, `Tier ${n} from`, `第${n}档起`) } as TplCol,
  { key: `t${n}_rate`, type: "number", min: 0, sys: `lines[].tiers[${n - 1}].rate`, hint: t3(`ขั้น ${n}: อัตรา (ตาม "จ่ายแบบ")`, `Tier ${n}: rate (per "Pay as")`, `第${n}档费率`), ...t3(`ขั้น${n} อัตรา`, `Tier ${n} rate`, `第${n}档费率`) } as TplCol,
]);
const LINE_COLS: TplCol[] = [
  { key: "plan", ex: t3("70MAI-2612", "70MAI-2612", "70MAI-2612"), type: "text", required: true, sys: "pos_commission_plans.code", hint: PLAN_REF, ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "line", ex: t3("ว่าง = ตั้งชื่อจาก SKU", "blank = named after SKU", "留空=按 SKU 命名"), type: "text", sys: "lines[].name (ไม่ซ้ำในแผน · ว่าง = ตั้งชื่อจาก SKU/หมวดให้)", hint: t3("ชื่อรายการ เช่น X40 Ultra / ทั้งแบรนด์ · ว่าง = ใช้ SKU/หมวดเป็นชื่อ", "Line name e.g. X40 Ultra / whole brand · blank = named after the SKU/category", "条目名称 · 留空=用 SKU/类别命名"), ...t3("รายการ", "Line", "条目") },
  { key: "scope", ex: t3("เลือก SKU", "Selected SKUs", "指定 SKU"), type: "enum", opts: SCOPE_OPTS, sys: "lines[].scope", hint: t3("ว่าง = ทั้งแบรนด์ (มี SKU = เลือก SKU · มีหมวด = หมวด)", "Blank = whole brand (SKUs given = selected SKUs · category given = category)", "留空=整个品牌（有 SKU=指定 SKU）"), ...t3("ขอบเขต", "Scope", "范围") },
  { key: "skus", ex: t3("70MAI-A810", "70MAI-A810", "70MAI-A810"), type: "sku_list", sys: "lines[].product_ids ← SKU (เลือกจากรายการสินค้า · หลายตัวได้ · เฉพาะแบรนด์ของแผน)", hint: t3("กด Enter/ดับเบิลคลิกเพื่อค้นหา SKU · ชื่อ · บาร์โค้ด เลือกได้หลายตัว · ใส่ SKU แล้วขอบเขตว่าง = เลือก SKU · 1 แถว = 1 สินค้า/กลุ่มสินค้าที่ได้ค่าคอมเท่ากัน", "Press Enter / double-click to search SKU · name · barcode, pick several · SKUs with blank scope = selected SKUs · 1 row = 1 product/group with the same rate", "回车搜索多选 · 每行一个同费率的商品/组"), ...t3("SKU", "SKUs", "SKU") },
  { key: "names", type: "text", info: true, sys: "products.name_th (ตามลำดับ SKU · ไว้ตรวจ ระบบไม่อ่าน)", ...t3("ชื่อสินค้า", "Product names", "商品名称") },
  { key: "rate", ex: t3("3 (= 3%)", "3 (= 3%)", "3（=3%）"), type: "number", min: 0, sys: "lines[].tiers = [{min 0, rate}] เมื่อไม่ได้กรอกขั้น (แบบง่าย)", hint: t3("แบบง่าย: ค่าคอมของแถวนี้ เช่น 3 (= 3% ของยอด) หรือ 300 (บาท/ชิ้น เมื่อ ‘จ่ายแบบ’ = บาทต่อชิ้น) · ไม่ต้องกรอกเป้า/ขั้น · กรอกขั้นแล้วช่องนี้ไม่ถูกใช้", "Simple: this row's rate e.g. 3 (= 3% of sales) or 300 (THB/unit when ‘Pay as’ = THB per unit) · no target/tiers needed · ignored when tiers are filled", "简单模式：本行费率，如 3（=3%）或 300（每件金额）· 无需目标/档位"), ...t3("ค่าคอม (แบบง่าย)", "Rate (simple)", "费率（简单）") },
  { key: "pay", ex: t3("% ของยอดขาย", "% of sales", "销售额%"), type: "enum", opts: PAY_OPTS, sys: "lines[].pay", hint: t3("ว่าง = % ของยอดขาย", "Blank = % of sales", "留空=销售额%"), ...t3("จ่ายแบบ", "Pay as", "支付方式") },
  { key: "category", ex: t3("กล้องติดรถ", "Dash cams", "行车记录仪"), type: "text", src: "category", sys: "lines[].category_id ← ชื่อหมวด", ...t3("หมวด", "Category", "类别") },
  { key: "metric", ex: t3("ยอดขาย (บาท)", "Sales (THB)", "销售额"), type: "enum", opts: METRIC_OPTS, sys: "lines[].metric (กำไรขั้นต้น = ต้องมีสิทธิ์ดูต้นทุน)", hint: t3("ว่าง = ยอดขาย", "Blank = sales", "留空=销售额"), ...t3("วัดจาก", "Measure", "衡量") },
  { key: "target", ex: t3("300000", "300000", "300000"), type: "number", min: 0, sys: "lines[].target (ต่อหน่วยนับเป้า)", hint: t3("ต่อ 1 คน / 1 สาขา / ทั้งแผน ตาม \"นับยอดของ\" · ว่าง = ไม่มีเป้า (ขั้นเป็นยอดจริง)", "Per seller / branch / plan per \"Credit\" · blank = no target", "按“计入”单位的目标"), ...t3("เป้า", "Target", "目标") },
  { key: "target_from", ex: t3("เป้ายอดขายของสาขา", "Branch sales target", "门店销售目标"), type: "enum", opts: TARGET_FROM_OPTS, sys: "lines[].target_from (branch = pos_sales_targets รายเดือนของแต่ละสาขา · ว่าง = ไม่ใช้)", hint: t3("ว่าง = เป้าของสาขาไม่มีผลกับค่าคอม · เป้ายอดขายของสาขา = แต่ละสาขาเทียบเป้าที่ตั้งในหน้ายอดขาย ขั้นนับเป็น % ของเป้า", "Blank = the branch's sales target has no effect · Branch sales target = each branch against the target set on the sales page; tiers are % of it", "留空=门店目标不影响佣金 · 门店销售目标=各店按销售页设置的目标，档位按目标%"), ...t3("เป้ามาจาก", "Target from", "目标来源") },
  { key: "credit", ex: t3("รวมทั้งสาขา", "Branch total", "门店合计"), type: "enum", opts: CREDIT_OPTS, sys: "lines[].credit", hint: t3("ว่าง = รายคน · รวมทั้งสาขา = เป้าแยกทีละสาขา · รวมสาขาที่เลือก = รวมยอดสาขาที่เลือกเป็นเป้าเดียว (เลือกสาขาในช่องถัดไป)", "Blank = each seller · Branch total = one target per branch · Selected branches combined = one target for the chosen branches (pick in the next column)", "留空=个人 · 门店合计=每店一个目标 · 所选门店合计=一个目标"), ...t3("นับยอดของ", "Credit", "计入") },
  { key: "count_branches", type: "branch_list", src: "branch", ex: t3("70mai ท่าพระ", "70mai Tha Phra", "70mai 塔帕"), sys: "lines[].branch_ids (ว่าง = ตามแผน) · รวมสาขาที่เลือก → credit plan + สาขาเหล่านี้", hint: t3("สาขาที่นับยอดของรายการนี้ เช่น 70mai ท่าพระ หรือ “70mai ทุกสาขา” · รวมทั้งสาขา = เป้าแยกแต่ละสาขาที่เลือก · รวมสาขาที่เลือก = เป้าเดียว · ว่าง = ทุกสาขาของแผน", "Branches counted for this line, e.g. 70mai Tha Phra or “70mai (all branches)” · Branch total = a target per selected branch · Selected combined = one target · blank = the plan's branches", "本条计入的门店 · 留空=计划的门店"), ...t3("สาขาที่นับยอด", "Branches counted", "计入门店") },
  { key: "tier_on", ex: t3("% ของเป้า", "% of target", "目标%"), type: "enum", opts: TIER_ON_OPTS, sys: "lines[].tier_on", hint: t3("ว่าง = % ของเป้า (ถ้ามีเป้า) / ยอดจริง", "Blank = % of target if set, else actual", "留空=有目标时按%"), ...t3("ขั้นนับจาก", "Tiers on", "档位依据") },
  ...tierCols(),
  { key: "min_price", ex: t3("1000", "1000", "1000"), type: "money", min: 0, sys: "lines[].min_price (ราคาสุทธิต่อชิ้นขั้นต่ำ)", ...t3("ราคาขั้นต่ำ/ชิ้น", "Min net price/unit", "最低单价") },
  { key: "no_discount", type: "bool", sys: "lines[].no_discount (ไม่นับบรรทัดที่มีส่วนลด/ส่วนลดท้ายบิล)", ...t3("ไม่นับที่มีส่วนลด", "Exclude discounted", "不计折扣") },
  { key: "deduct_returns", type: "bool", sys: "lines[].deduct_returns (ว่าง = หัก)", hint: t3("ว่าง = หักของที่คืน", "Blank = deduct returns", "留空=扣除退货"), ...t3("หักของที่คืน", "Deduct returns", "扣除退货") },
  { key: "channel", ex: t3("หน้าร้าน", "In store", "门店"), type: "enum", opts: CHANNEL_OPTS, sys: "lines[].channel (orders.channel)", hint: t3("ว่าง = ทุกช่องทาง", "Blank = all", "留空=全部"), ...t3("ช่องทาง", "Channel", "渠道") },
  { key: "new_cust", type: "bool", sys: "lines[].new_cust (บิลแรกของลูกค้า · ไม่นับยอด Lark)", ...t3("ลูกค้าใหม่เท่านั้น", "New customers only", "仅新客户") },
  { key: "note", ex: t3("เฉพาะรุ่นใหม่", "New models only", "仅新款"), type: "text", sys: "lines[].note", ...t3("หมายเหตุ", "Note", "备注") },
];
/** รุ่น 1: “สาขา (รายการนี้)” ท้ายชีต → รุ่น 2 ย้ายมาเป็น “สาขาที่นับยอด” ข้าง “นับยอดของ” */
const LINE_BRANCHES_V1: TplCol = { key: "branches", type: "branch_list", src: "branch", sys: "lines[].branch_ids (ว่าง = ตามแผน)", ...t3("สาขา (รายการนี้)", "Branches (this line)", "门店（本条）") };
const SPLIT_COLS: TplCol[] = [
  { key: "plan", ex: t3("70MAI-2612", "70MAI-2612", "70MAI-2612"), type: "text", required: true, sys: "pos_commission_plans.code", hint: PLAN_REF, ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "line", ex: t3("ว่าง = ทุกรายการ", "blank = all lines", "留空=全部条目"), type: "text", sys: "splits[].line (ว่าง = ทุกรายการในแผน)", hint: t3("ชื่อรายการจากชีตเป้า · ว่าง = ทุกรายการ", "Line name from Targets · blank = all lines", "条目名称 · 留空=全部"), ...t3("รายการ", "Line", "条目") },
  { key: "role", ex: t3("ผู้จัดการสาขา", "Branch manager", "店长"), type: "enum", required: true, opts: ROLE_OPTS_C, sys: "splits[].role", ...t3("บทบาท", "Role", "角色") },
  { key: "person", ex: t3("@ชื่อ (เฉพาะบุคคลที่ระบุ)", "@name (named person only)", "@姓名"), type: "person", sys: "splits[].person (บทบาท บุคคลที่ระบุ = ต้องกรอก · ผู้จัดการ/หัวหน้า = ระบุคนแทนได้)", hint: t3("พิมพ์ @ เลือกคน", "Type @ to pick", "输入 @ 选人"), ...t3("บุคคล", "Person", "人员") },
  { key: "share", ex: t3("% ของก้อนค่าคอม", "% of commission pool", "佣金池%"), type: "enum", opts: SHARE_OPTS, sys: "splits[].share", hint: t3("ว่าง = % ของก้อนค่าคอม", "Blank = % of pool", "留空=佣金池%"), ...t3("คิดเป็น", "Share type", "分配方式") },
  { key: "value", ex: t3("15", "15", "15"), type: "number", required: true, min: 0, sys: "splits[].value", hint: t3("% หรือ บาท ตาม \"คิดเป็น\" · ก้อนรวมต่อรายการไม่เกิน 100%", "% or THB per \"Share type\" · pool shares ≤ 100% per line", "百分比或金额"), ...t3("ค่า", "Value", "数值") },
  { key: "stake", ex: t3("ดูแลยอดสาขา", "Owns branch sales", "负责门店业绩"), type: "text", sys: "splits[].stake (ส่วนได้ส่วนเสีย/หน้าที่ในแผน)", ...t3("ส่วนได้ส่วนเสีย", "Stake / duty", "利益相关") },
  { key: "note", type: "text", sys: "splits[].note", ...t3("หมายเหตุ", "Note", "备注") },
];

export const COMMISSION_PARTS: TplPart[] = [
  { key: "targets", ...t3("เป้าและขั้น", "Targets & tiers", "目标与档位"), columns: LINE_COLS, keyCol: "plan", keyDupOk: true, maxRows: 2000,
    legacy: { 1: ["plan", "line", "scope", "category", "skus", "metric", "target", "credit", "tier_on", "pay", "t1_min", "t1_rate", "t2_min", "t2_rate", "t3_min", "t3_rate", "t4_min", "t4_rate", "min_price", "no_discount", "deduct_returns", "channel", "new_cust", "branches", "note"],
      // รุ่น 2 → 3: เพิ่ม “เป้ามาจาก” (ใช้เป้ายอดขายของสาขาได้)
      2: ["plan", "line", "scope", "skus", "names", "rate", "pay", "category", "metric", "target", "credit", "count_branches", "tier_on", "t1_min", "t1_rate", "t2_min", "t2_rate", "t3_min", "t3_rate", "t4_min", "t4_rate", "min_price", "no_discount", "deduct_returns", "channel", "new_cust", "note"] },
    legacyCols: [LINE_BRANCHES_V1] },
  { key: "splits", ...t3("ส่วนแบ่ง", "Splits", "分配"), columns: SPLIT_COLS, keyCol: "plan", keyDupOk: true, maxRows: 3000 },
];

export const COMMISSION_TEMPLATE: SheetTemplate = {
  id: "commission", ...t3("แผนค่าคอมมิชชัน", "Commission plans", "佣金计划"),
  desc: t3("เป้า · ขั้น · เงื่อนไข · ส่วนแบ่งรายบทบาท/รายคน · ผู้รับผิดชอบ (3 ชีต) → นำไปใช้เป็นแผนรุ่นใหม่ในหน้าค่าคอม (ย้อนได้)", "Targets · tiers · conditions · splits per role/person · responsible person (3 sheets) → applied as a new plan version on the commission page (revertible)", "目标 · 档位 · 条件 · 按角色/人员分配 · 负责人（3 个表）→ 应用为佣金页新版本（可撤销）"),
  headerRow: 0, keyCol: "code", keyDupOk: false, maxRows: 300, version: 3,
  // รุ่น 2: แผน + “คิดค่าคอมจาก” / “ค่าคอม % (ทั้งแบรนด์)” · เป้าและขั้น + ชื่อสินค้า / ค่าคอมแบบง่าย (เรียงช่องที่ใช้บ่อยไว้หน้า) — ไฟล์รุ่น 1 ยังใช้ได้
  legacy: { 1: ["code", "name", "brand", "period", "start", "end", "status", "owner", "approvers", "branches", "legacy", "note", "ver"] },
  columns: PLAN_COLS,
  parts: COMMISSION_PARTS,
  rowRules: [
    { id: "date_order", msg: t3("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End date is before start date", "结束日期早于开始日期"), test: (r) => !(typeof r.start === "string" && typeof r.end === "string") || r.end >= r.start },
    { id: "code_fmt", msg: t3("รหัสแผนใช้ได้เฉพาะ A–Z 0–9 - _ . / (ไม่เกิน 40 ตัว)", "Plan code: A–Z 0–9 - _ . / (max 40)", "计划代码格式错误"), test: (r) => typeof r.code !== "string" || /^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/.test(r.code.trim()) },
  ],
  tools: TOOLS,
  apply: { target: "commission", route: "/api/admin/commission/plans", perms: ["commission.manage"], perm_mode: "all" },
  access: { perms: ["commission.manage", "commission.view"], mode: "any" }, prefill: "current",
  system: t3("ค่าคอมมิชชัน (แผน · รุ่น · ย้อนได้)", "Commission (plans · versions · revertible)", "佣金（计划 · 版本 · 可撤销）"),
};
