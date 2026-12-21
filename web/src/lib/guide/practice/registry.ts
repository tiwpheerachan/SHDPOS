// แบบฝึกหัดจำลอง (ฝึกทำจริงบนหน้าจอจำลอง — ไม่บันทึกข้อมูลจริงใด ๆ)
//   แต่ละแบบฝึกผูกกับบทคู่มือ (topics) · ผลเก็บเป็น guide_attempts kind='practice' topic_id = 'px:<id>'
//   โจทย์สุ่มทุกครั้ง (scenario) — ต้องอ่านโจทย์ ไม่ใช่จำคำตอบ
import type { T3 } from "../types";

export type Exercise = { id: string; kind: "sell" | "customer" | "price" | "receive" | "ai-prompt" | "ai-dash" | "team" | "order"; topics: string[]; title: T3; summary: T3; minutes: number; pass_pct: number };

export const EXERCISES: Exercise[] = [
  { id: "sell-bill", kind: "sell", topics: ["pos-sell", "pos-payment", "pos-discount", "pos-customer-points"], minutes: 5, pass_pct: 80,
    title: ["ฝึกออกบิลขาย (จำลอง)", "Practice: issue a sales bill", "练习：开销售单"],
    summary: ["รับโจทย์ลูกค้า แล้วค้นสินค้า ใส่ SN จำนวน ส่วนลด เลือกลูกค้า และรับชำระให้ถูกทุกขั้น", "Follow a customer scenario: find items, SN, qty, discount, customer and payment — all correct", "按客户情景：查找商品、SN、数量、折扣、客户与付款"] },
  { id: "order-stock", kind: "order", topics: ["tf-request-stock", "tf-create", "tf-overview"], minutes: 4, pass_pct: 80,
    title: ["ฝึกขอสินค้าเข้าสาขา (จำลอง)", "Practice: request stock into your branch", "练习：申请调货到本店"],
    summary: ["ลูกค้าอยากได้ของที่สาขาไม่มี — เลือกรุ่นให้ถูก ขอจากที่ใกล้สุดที่มีของพอ คำนวณจำนวน เลือกเหตุผล/ความด่วน และใส่ข้อมูลที่ปลายทางต้องรู้", "A customer wants something you don't stock — right model, nearest source with enough, correct qty, reason/urgency and the note the other side needs", "客户想要本店没有的商品 — 选对型号、库存足够的最近来源、正确数量、原因/紧急程度及备注"] },
  { id: "customer-new", kind: "customer", topics: ["cust-manage", "pos-customer-points"], minutes: 3, pass_pct: 80,
    title: ["ฝึกเพิ่มลูกค้า/สมาชิก (จำลอง)", "Practice: add a customer / member", "练习：添加客户/会员"],
    summary: ["ค้นหาก่อนสร้างใหม่ กรอกเบอร์ ชื่อ และความยินยอมให้ถูก ไม่สร้างรายชื่อซ้ำ", "Search before creating, enter phone/name/consent correctly, avoid duplicates", "先搜索再新建，正确填写电话、姓名与同意，避免重复"] },
  { id: "price-set", kind: "price", topics: ["product-set-price", "product-price-full-cycle", "product-period-price", "product-price-sheet", "product-enable-new"], minutes: 4, pass_pct: 80,
    title: ["ฝึกตั้งราคา & ราคาโปร (จำลอง)", "Practice: set price & promo price", "练习：设置价格与促销价"],
    summary: ["ตั้งราคาปกติ ราคาโปรตามช่วงวัน ตรวจไม่ต่ำกว่าทุน และเปิดขาย", "Set regular & dated promo price, stay above cost, enable for sale", "设置常规价与日期促销价，不低于成本，并开启销售"] },
  { id: "receive-sn", kind: "receive", topics: ["tf-receive", "pos-transfer-receive", "tf-discrepancy", "tf-sn-mismatch"], minutes: 4, pass_pct: 80,
    title: ["ฝึกรับโอนด้วยการสแกน SN (จำลอง)", "Practice: receive a transfer by SN", "练习：按 SN 收货"],
    summary: ["สแกน SN ของจริงในกล่อง แยกของชำรุด SN นอกใบโอน และของขาด ให้ถูก", "Scan real SNs, flag damaged, unexpected and missing items correctly", "扫描 SN，正确标记损坏、单外与缺失"] },
  { id: "ai-prompt", kind: "ai-prompt", topics: ["ai-ask-well", "ai-role-questions", "ai-pitfalls", "report-ai-dashboard"], minutes: 5, pass_pct: 75,
    title: ["ฝึกตั้งคำถามให้ AI (จำลอง)", "Practice: ask AI good questions", "练习：向 AI 提好问题"],
    summary: ["เขียนคำถามธุรกิจจากโจทย์จริง ระบบตรวจว่ามีตัวชี้วัด ช่วงเวลา มิติ ตัวกรอง และการเทียบครบไหม", "Write business questions from scenarios — checked for metric, period, breakdown, filter and comparison", "根据情景撰写问题 — 检查指标、时间、维度、筛选与对比"] },
  { id: "ai-dash", kind: "ai-dash", topics: ["ai-build", "ai-edit-cards", "ai-read-charts", "report-ai-dashboard"], minutes: 5, pass_pct: 75,
    title: ["ฝึกออกแบบแดชบอร์ด (จำลอง)", "Practice: design a dashboard", "练习：设计仪表板"],
    summary: ["เลือกตัวชี้วัด มิติ ชนิดกราฟ ช่วงเวลา และการเทียบ ให้ตอบโจทย์ผู้บริหารได้จริง", "Pick metric, dimension, chart, period and comparison that truly answer the manager", "选择能真正回答管理者问题的指标、维度、图表、期间与对比"] },
  { id: "team-new", kind: "team", topics: ["team-person-perm", "team-add-person"], minutes: 4, pass_pct: 80,
    title: ["ฝึกเพิ่มพนักงานใหม่ & ตั้งสิทธิ์ (จำลอง)", "Practice: add a new employee & permissions", "练习：添加新员工与权限"],
    summary: ["ตั้งตำแหน่ง สาขา เพดานส่วนลด และสิทธิ์ที่จำเป็นตามโจทย์ — ไม่ให้เกินความจำเป็น", "Set role, branch, discount limit and only the permissions the scenario needs", "按情景设置角色、门店、折扣上限与必要权限 — 不超权"] },
];
const BY = new Map(EXERCISES.map((e) => [e.id, e]));
export const exerciseById = (id: string) => BY.get(id);
export const exercisesForTopic = (topicId: string) => EXERCISES.filter((e) => e.topics.includes(topicId));
export const pxKey = (id: string) => `px:${id}`;
