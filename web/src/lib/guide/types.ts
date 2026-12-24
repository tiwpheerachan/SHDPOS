// =====================================================================
// คู่มือในแอป — ชนิดข้อมูล
//   หัวข้อ (GuideTopic) = เรื่องที่ผู้ใช้เลือกเรียน เช่น "เพิ่มสินค้า" · มีขั้นตอน (GuideStep) ไล่ 1 → 2 → 3 … จนจบ
//   ขั้นตอนชี้ไปที่ปุ่ม/ช่องจริงบนหน้าจอด้วย data-guide="ชื่อ" (ไม่มี = แสดงกลางจอเป็นคำอธิบาย)
//   ข้อความ 3 ภาษา = [ไทย, English, 中文]
// =====================================================================
export type T3 = readonly [th: string, en: string, zh: string];

export type GuideStep = {
  /** หน้าที่ต้องอยู่ก่อนแสดงขั้นนี้ (ไม่ใส่ = หน้าเดิม) เช่น "/admin/inventory?tab=products" */
  path?: string;
  /** ชื่อจุดบนหน้าจอ = ค่า data-guide ของ element (ไม่ใส่ = การ์ดกลางจอ) */
  target?: string;
  title: T3;
  body: T3;
  /** เคล็ดลับ/ข้อควรระวังเพิ่มเติม (แสดงกรอบเล็กใต้คำอธิบาย) */
  tip?: T3;
  /** จุดที่ต้องกดเปิดก่อน (แท็บ/ลิ้นชัก/เมนู) ถ้ายังหา target ไม่เจอ — คู่มือกดให้ตามลำดับ ทั้งโหมดอธิบายและพาทำ
   *  ใช้กับจุดที่อยู่ในแท็บรอง/ลิ้นชัก/ป๊อปอัปที่ปิดอยู่ · "ชื่อ@n" = ปุ่มที่ n (เริ่ม 0) ในกลุ่ม เช่น open: ["fin-view-switch@1"] = กด "ตาราง"
   *  "ชื่อ>dbl" = ดับเบิลคลิกแถวแรกของตาราง (เช่น ตารางสินค้า → แผงตั้งราคา) · ใส่เฉพาะปุ่มเปิด/สลับมุมมองที่ไม่บันทึกอะไร */
  open?: string[];
  /** ตำแหน่งกล่องคำอธิบายเทียบกับจุดที่ชี้ */
  placement?: "auto" | "top" | "bottom" | "left" | "right";
  /** "click" = ให้ผู้ใช้กดจุดนั้นจริงแล้วไปขั้นถัดไปเอง (ยังกด "ถัดไป" ได้)
   *  "input" = ฝึกพิมพ์ในช่องที่ชี้ (input/textarea ภายใน target) — ตรวจตาม expect แล้วขึ้น ✓ (ใช้กับช่องที่ปลอดภัย เช่น ค้นหา/กรอง/ช่องฟอร์มก่อนกดบันทึก) */
  action?: "click" | "input";
  /** ตัวอย่างหน้าจอจำลอง (คีย์ใน components/guide/demos) — แสดงในกล่องคำอธิบายเมื่อยังไม่มีข้อมูลจริง/หาจุดไม่เจอ หรือขั้นไม่มี target
   *  ใช้สอนขั้นที่ต้องมีข้อมูล (เช่น ใบโอนที่รอรับ) ให้เห็นภาพแม้ระบบยังว่าง */
  demo?: string;
  /** เงื่อนไขของขั้นฝึกพิมพ์: pattern = regex (ไม่สนตัวพิมพ์) · minLength · example = ตัวอย่างที่ให้ลองพิมพ์ (แสดงในกล่อง + ปุ่ม "ใส่ตัวอย่าง") */
  expect?: { pattern?: string; minLength?: number; example?: string | T3 };
};

export type GuideTopic = {
  id: string;
  /** หมวดในศูนย์คู่มือ */
  group: "pos" | "sales" | "product" | "stock" | "transfer" | "promo" | "customer" | "report" | "team" | "basic" | "finance" | "system" | "ai";
  title: T3;
  /** คำอธิบายสั้นว่าเรื่องนี้ทำอะไรได้ */
  summary: T3;
  /** หน้าที่หัวข้อนี้เกี่ยวข้อง (ขึ้นต้นตรง = แสดงในรายการ "หน้านี้") เช่น ["/admin/inventory"] */
  pages: string[];
  /** หน้าเริ่มต้นของหัวข้อ (กดเริ่มจากศูนย์คู่มือ → ไปหน้านี้ก่อน) */
  start: string;
  /** นาทีโดยประมาณ */
  minutes?: number;
  /** ต้องมีสิทธิ์นี้ถึงจะเห็นหัวข้อ (ไม่ใส่ = ทุกคน) */
  perm?: string;
  steps: GuideStep[];
};

/** หัวข้อในสารบัญ (ไม่มีเนื้อหาแต่ละขั้น) — file = ไฟล์หมวดที่เก็บเนื้อหา */
export type GuideTopicInfo = Omit<GuideTopic, "steps"> & { step_count: number; file: string };

export const GROUP_LABEL: Record<GuideTopic["group"], T3> = {
  basic: ["เริ่มต้นใช้งาน", "Getting started", "入门"],
  pos: ["หน้าขาย", "Point of sale", "收银"],
  sales: ["ยอดขาย & บิล", "Sales & bills", "销售与账单"],
  product: ["สินค้า & ราคา", "Products & prices", "商品与价格"],
  stock: ["สต๊อก & SN", "Stock & serials", "库存与SN"],
  transfer: ["โอนย้ายสินค้า", "Transfers", "调拨"],
  promo: ["โปรโมชั่น & ของแถม", "Promotions & gifts", "促销与赠品"],
  customer: ["ลูกค้า & แต้ม", "Customers & points", "客户与积分"],
  report: ["รายงาน & แชร์", "Reports & sharing", "报表与分享"],
  team: ["ทีม & สิทธิ์", "Team & permissions", "团队与权限"],
  finance: ["เอกสาร การเงิน & ภาษี", "Documents, finance & tax", "单据、财务与税务"],
  system: ["ตั้งค่า & เชื่อมระบบ", "Settings & integrations", "设置与系统集成"],
  ai: ["AI & แดชบอร์ด", "AI & dashboards", "AI 与仪表板"],
};
