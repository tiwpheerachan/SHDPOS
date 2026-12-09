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
export const CREDIT_OPTS: TplOpt[] = [{ v: "seller", ...t3("รายคน", "Each seller", "个人") }, { v: "branch", ...t3("รวมทั้งสาขา", "Branch total", "门店合计") }, { v: "plan", ...t3("รวมทั้งแผน", "Whole plan", "整个计划") }];
export const TIER_ON_OPTS: TplOpt[] = [{ v: "pct", ...t3("% ของเป้า", "% of target", "目标%") }, { v: "abs", ...t3("ยอดจริง", "Actual amount", "实际数") }];
export const PAY_OPTS: TplOpt[] = [{ v: "percent", ...t3("% ของยอดขาย", "% of sales", "销售额%") }, { v: "per_unit", ...t3("บาทต่อชิ้น", "THB per unit", "每件金额") }, { v: "fixed", ...t3("เงินก้อน", "Fixed bonus", "固定奖金") }];
export const CHANNEL_OPTS: TplOpt[] = [{ v: "all", ...t3("ทุกช่องทาง", "All channels", "全部渠道") }, { v: "offline", ...t3("หน้าร้าน", "In store", "门店") }, { v: "event", ...t3("อีเวนต์", "Event", "活动") }, { v: "online", ...t3("ออนไลน์", "Online", "线上") }, { v: "b2b", ...t3("B2B", "B2B", "B2B") }];
export const ROLE_OPTS_C: TplOpt[] = [
  { v: "seller", ...t3("คนขาย (ตามยอดตัวเอง)", "Seller (own sales)", "销售员（按个人）") }, { v: "team", ...t3("ทีมที่มียอด (หารเท่ากัน)", "Team with sales (equal)", "团队（平分）") },
  { v: "manager", ...t3("ผู้จัดการสาขา", "Branch manager", "店长") }, { v: "supervisor", ...t3("หัวหน้า/ซุปฯ", "Supervisor", "主管") }, { v: "person", ...t3("บุคคลที่ระบุ", "Named person", "指定人员") },
];
export const SHARE_OPTS: TplOpt[] = [{ v: "pool_pct", ...t3("% ของก้อนค่าคอม", "% of commission pool", "佣金池%") }, { v: "sales_pct", ...t3("% ของยอดขาย", "% of sales", "销售额%") }, { v: "fixed", ...t3("บาท (เมื่อถึงขั้น)", "THB (when tier reached)", "金额（达档时）") }];

const PLAN_REF = t3("รหัสแผน (ตรงกับชีตแผน)", "Plan code (as in the Plans sheet)", "计划代码（与计划表一致）");

const PLAN_COLS: TplCol[] = [
  { key: "code", type: "text", required: true, sys: "pos_commission_plans.code (รหัสถาวร · ใช้อ้างในชีตเป้า/ส่วนแบ่ง)", hint: t3("ตัวอักษร/ตัวเลข/ - _ . / เช่น DRM-2026-12 · ตั้งแล้วอย่าเปลี่ยน (รหัสเดิม = รุ่นใหม่ของแผนเดิม)", "Letters/digits/-_./ e.g. DRM-2026-12 · keep it stable (same code = new version)", "字母/数字，如 DRM-2026-12"), ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "name", type: "text", required: true, sys: "pos_commission_plans.name (2–160 ตัวอักษร)", ...t3("ชื่อแผน", "Plan name", "计划名称") },
  { key: "brand", type: "text", required: true, src: "brand", sys: "pos_commission_plans.brand_id ← ชื่อแบรนด์ (เฉพาะแบรนด์ที่คุณดูแล)", ...t3("แบรนด์", "Brand", "品牌") },
  { key: "period", type: "enum", opts: PERIOD_OPTS, sys: "pos_commission_plans.period_type", hint: t3("ว่าง = รายเดือน", "Blank = monthly", "留空=按月"), ...t3("รอบ", "Period", "周期") },
  { key: "start", type: "date", required: true, sys: "pos_commission_plans.starts_at (00:00 เวลาไทย)", ...t3("วันเริ่ม", "Start date", "开始日期") },
  { key: "end", type: "date", sys: "pos_commission_plans.ends_at (สิ้นวัน เวลาไทย)", hint: t3("ว่าง = สิ้นเดือน / สิ้นไตรมาส ตามรอบ", "Blank = end of month / quarter", "留空=月末/季末"), ...t3("วันสิ้นสุด", "End date", "结束日期") },
  { key: "status", type: "enum", opts: PLAN_STATUS_OPTS, sys: "pos_commission_plans.status (ร่าง = ยังไม่คิดในหน้าค่าคอม)", hint: t3("ว่าง = ร่าง", "Blank = draft", "留空=草稿"), ...t3("สถานะ", "Status", "状态") },
  { key: "owner", type: "person", required: true, sys: "pos_commission_plans.owner_key / owner_name", hint: t3("พิมพ์ @ เลือกคน — ผู้รับผิดชอบแผนนี้", "Type @ to pick — who is responsible", "输入 @ 选人 — 负责人"), ...t3("ผู้รับผิดชอบ", "Responsible", "负责人") },
  { key: "approvers", type: "person_list", sys: "pos_commission_plans.approvers", hint: OPT_HINT(), ...t3("ผู้อนุมัติ", "Approvers", "审批人") },
  { key: "branches", type: "branch_list", src: "branch", sys: "pos_commission_plans.branch_ids (ว่าง = ทุกสาขา)", hint: t3("รหัสสาขา คั่นด้วย , · ว่าง = ทุกสาขาของแบรนด์", "Branch codes, comma separated · blank = all", "门店代码，逗号分隔 · 留空=全部"), ...t3("สาขาที่ร่วม", "Branches", "门店") },
  { key: "legacy", type: "bool", sys: "pos_commission_plans.include_legacy (ยอดระบบเดิม Lark ก่อนสาขาเปิด POS)", hint: t3("ว่าง = นับ", "Blank = yes", "留空=计入"), ...t3("นับยอด Lark", "Count Lark sales", "计入 Lark 销售") },
  { key: "note", type: "text", sys: "pos_commission_plans.note", ...t3("หมายเหตุ", "Note", "备注") },
  { key: "ver", type: "int", info: true, sys: "pos_commission_plans.version (รุ่นที่ใช้อยู่ตอนเปิดชีต · กันทับงานคนอื่น)", ...t3("รุ่นในระบบ", "System version", "系统版本") },
];
function OPT_HINT(): T3 { return t3("พิมพ์ @ เลือกได้หลายคน (ไม่บังคับ)", "Type @ · several people (optional)", "输入 @ 可多选（可选）"); }

const tierCols = (): TplCol[] => [1, 2, 3, 4].flatMap((n) => [
  { key: `t${n}_min`, type: "number", min: 0, sys: `lines[].tiers[${n - 1}].min`, hint: t3(`ขั้น ${n}: เริ่มที่ (ตาม "ขั้นนับจาก")`, `Tier ${n}: from (per "Tiers on")`, `第${n}档起点`), ...t3(`ขั้น${n} ถึง`, `Tier ${n} from`, `第${n}档起`) } as TplCol,
  { key: `t${n}_rate`, type: "number", min: 0, sys: `lines[].tiers[${n - 1}].rate`, hint: t3(`ขั้น ${n}: อัตรา (ตาม "จ่ายแบบ")`, `Tier ${n}: rate (per "Pay as")`, `第${n}档费率`), ...t3(`ขั้น${n} อัตรา`, `Tier ${n} rate`, `第${n}档费率`) } as TplCol,
]);
const LINE_COLS: TplCol[] = [
  { key: "plan", type: "text", required: true, sys: "pos_commission_plans.code", hint: PLAN_REF, ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "line", type: "text", required: true, sys: "lines[].name (ไม่ซ้ำในแผน)", hint: t3("ชื่อรายการ เช่น X40 Ultra / ทั้งแบรนด์", "Line name e.g. X40 Ultra / whole brand", "条目名称"), ...t3("รายการ", "Line", "条目") },
  { key: "scope", type: "enum", opts: SCOPE_OPTS, sys: "lines[].scope", hint: t3("ว่าง = ทั้งแบรนด์", "Blank = whole brand", "留空=整个品牌"), ...t3("ขอบเขต", "Scope", "范围") },
  { key: "category", type: "text", src: "category", sys: "lines[].category_id ← ชื่อหมวด", ...t3("หมวด", "Category", "类别") },
  { key: "skus", type: "sku_list", sys: "lines[].product_ids ← SKU (เลือกจากรายการสินค้า · หลายตัวได้ · เฉพาะแบรนด์ของแผน)", hint: t3("ขอบเขต = เลือก SKU: กด Enter/ดับเบิลคลิกเพื่อค้นหา SKU · ชื่อ · บาร์โค้ด แล้วเลือกได้หลายตัว", "Scope = SKUs: press Enter / double-click to search SKU · name · barcode and pick several", "范围=SKU：回车搜索并多选"), ...t3("SKU", "SKUs", "SKU") },
  { key: "metric", type: "enum", opts: METRIC_OPTS, sys: "lines[].metric (กำไรขั้นต้น = ต้องมีสิทธิ์ดูต้นทุน)", hint: t3("ว่าง = ยอดขาย", "Blank = sales", "留空=销售额"), ...t3("วัดจาก", "Measure", "衡量") },
  { key: "target", type: "number", min: 0, sys: "lines[].target (ต่อหน่วยนับเป้า)", hint: t3("ต่อ 1 คน / 1 สาขา / ทั้งแผน ตาม \"นับยอดของ\" · ว่าง = ไม่มีเป้า (ขั้นเป็นยอดจริง)", "Per seller / branch / plan per \"Credit\" · blank = no target", "按“计入”单位的目标"), ...t3("เป้า", "Target", "目标") },
  { key: "credit", type: "enum", opts: CREDIT_OPTS, sys: "lines[].credit", hint: t3("ว่าง = รายคน", "Blank = each seller", "留空=个人"), ...t3("นับยอดของ", "Credit", "计入") },
  { key: "tier_on", type: "enum", opts: TIER_ON_OPTS, sys: "lines[].tier_on", hint: t3("ว่าง = % ของเป้า (ถ้ามีเป้า) / ยอดจริง", "Blank = % of target if set, else actual", "留空=有目标时按%"), ...t3("ขั้นนับจาก", "Tiers on", "档位依据") },
  { key: "pay", type: "enum", opts: PAY_OPTS, sys: "lines[].pay", hint: t3("ว่าง = % ของยอดขาย", "Blank = % of sales", "留空=销售额%"), ...t3("จ่ายแบบ", "Pay as", "支付方式") },
  ...tierCols(),
  { key: "min_price", type: "money", min: 0, sys: "lines[].min_price (ราคาสุทธิต่อชิ้นขั้นต่ำ)", ...t3("ราคาขั้นต่ำ/ชิ้น", "Min net price/unit", "最低单价") },
  { key: "no_discount", type: "bool", sys: "lines[].no_discount (ไม่นับบรรทัดที่มีส่วนลด/ส่วนลดท้ายบิล)", ...t3("ไม่นับที่มีส่วนลด", "Exclude discounted", "不计折扣") },
  { key: "deduct_returns", type: "bool", sys: "lines[].deduct_returns (ว่าง = หัก)", hint: t3("ว่าง = หักของที่คืน", "Blank = deduct returns", "留空=扣除退货"), ...t3("หักของที่คืน", "Deduct returns", "扣除退货") },
  { key: "channel", type: "enum", opts: CHANNEL_OPTS, sys: "lines[].channel (orders.channel)", hint: t3("ว่าง = ทุกช่องทาง", "Blank = all", "留空=全部"), ...t3("ช่องทาง", "Channel", "渠道") },
  { key: "new_cust", type: "bool", sys: "lines[].new_cust (บิลแรกของลูกค้า · ไม่นับยอด Lark)", ...t3("ลูกค้าใหม่เท่านั้น", "New customers only", "仅新客户") },
  { key: "branches", type: "branch_list", src: "branch", sys: "lines[].branch_ids (ว่าง = ตามแผน)", ...t3("สาขา (รายการนี้)", "Branches (this line)", "门店（本条）") },
  { key: "note", type: "text", sys: "lines[].note", ...t3("หมายเหตุ", "Note", "备注") },
];
const SPLIT_COLS: TplCol[] = [
  { key: "plan", type: "text", required: true, sys: "pos_commission_plans.code", hint: PLAN_REF, ...t3("รหัสแผน", "Plan code", "计划代码") },
  { key: "line", type: "text", sys: "splits[].line (ว่าง = ทุกรายการในแผน)", hint: t3("ชื่อรายการจากชีตเป้า · ว่าง = ทุกรายการ", "Line name from Targets · blank = all lines", "条目名称 · 留空=全部"), ...t3("รายการ", "Line", "条目") },
  { key: "role", type: "enum", required: true, opts: ROLE_OPTS_C, sys: "splits[].role", ...t3("บทบาท", "Role", "角色") },
  { key: "person", type: "person", sys: "splits[].person (บทบาท บุคคลที่ระบุ = ต้องกรอก · ผู้จัดการ/หัวหน้า = ระบุคนแทนได้)", hint: t3("พิมพ์ @ เลือกคน", "Type @ to pick", "输入 @ 选人"), ...t3("บุคคล", "Person", "人员") },
  { key: "share", type: "enum", opts: SHARE_OPTS, sys: "splits[].share", hint: t3("ว่าง = % ของก้อนค่าคอม", "Blank = % of pool", "留空=佣金池%"), ...t3("คิดเป็น", "Share type", "分配方式") },
  { key: "value", type: "number", required: true, min: 0, sys: "splits[].value", hint: t3("% หรือ บาท ตาม \"คิดเป็น\" · ก้อนรวมต่อรายการไม่เกิน 100%", "% or THB per \"Share type\" · pool shares ≤ 100% per line", "百分比或金额"), ...t3("ค่า", "Value", "数值") },
  { key: "stake", type: "text", sys: "splits[].stake (ส่วนได้ส่วนเสีย/หน้าที่ในแผน)", ...t3("ส่วนได้ส่วนเสีย", "Stake / duty", "利益相关") },
  { key: "note", type: "text", sys: "splits[].note", ...t3("หมายเหตุ", "Note", "备注") },
];

export const COMMISSION_PARTS: TplPart[] = [
  { key: "targets", ...t3("เป้าและขั้น", "Targets & tiers", "目标与档位"), columns: LINE_COLS, keyCol: "plan", keyDupOk: true, maxRows: 2000 },
  { key: "splits", ...t3("ส่วนแบ่ง", "Splits", "分配"), columns: SPLIT_COLS, keyCol: "plan", keyDupOk: true, maxRows: 3000 },
];

export const COMMISSION_TEMPLATE: SheetTemplate = {
  id: "commission", ...t3("แผนค่าคอมมิชชัน", "Commission plans", "佣金计划"),
  desc: t3("เป้า · ขั้น · เงื่อนไข · ส่วนแบ่งรายบทบาท/รายคน · ผู้รับผิดชอบ (3 ชีต) → นำไปใช้เป็นแผนรุ่นใหม่ในหน้าค่าคอม (ย้อนได้)", "Targets · tiers · conditions · splits per role/person · responsible person (3 sheets) → applied as a new plan version on the commission page (revertible)", "目标 · 档位 · 条件 · 按角色/人员分配 · 负责人（3 个表）→ 应用为佣金页新版本（可撤销）"),
  headerRow: 0, keyCol: "code", keyDupOk: false, maxRows: 300, version: 1,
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
