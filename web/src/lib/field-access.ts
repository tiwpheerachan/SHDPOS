// =====================================================================
// สิทธิ์รายคอลัมน์ (ต่อคน ต่อหน้า) — รายการช่องข้อมูลที่ "ห้ามเห็น"
//   employees.field_access = { "sales": ["customer_phone", "cost", …], "customers": ["phone", …] }
//   ฝั่งเซิร์ฟเวอร์ตัดข้อมูลช่องนั้นออกก่อนส่ง (lib/server/sales-data · api/admin/customers) — หน้าเว็บซ่อนคอลัมน์ตาม cols
//   ใช้ร่วมทั้งหน้าตั้งค่า (brand/field editor) และตัวบังคับ — เพิ่มช่องใหม่ที่นี่ที่เดียว
// =====================================================================
export type FieldDef = { k: string; th: string; en: string; zh: string; group: string; cols: string[]; hint?: string };
export type FieldPage = { th: string; en: string; zh: string; fields: FieldDef[] };
export type FieldAccess = Record<string, string[]>;

export const FIELD_PAGES: Record<"sales" | "customers" | "pricing", FieldPage> = {
  sales: {
    th: "ยอดขาย (ตาราง · แดชบอร์ด · รายงาน)", en: "Sales (sheet · dashboard · reports)", zh: "销售",
    fields: [
      { k: "customer_name", th: "ชื่อลูกค้า / สมาชิก", en: "Customer name", zh: "顾客姓名", group: "ลูกค้า", cols: ["customer", "member"] },
      { k: "customer_phone", th: "เบอร์ลูกค้า", en: "Customer phone", zh: "顾客电话", group: "ลูกค้า", cols: ["phone"] },
      { k: "salesperson", th: "พนักงานขาย", en: "Salesperson", zh: "销售员", group: "พนักงาน", cols: ["sales"], hint: "รวมผลงานรายคน" },
      { k: "cashier", th: "แคชเชียร์", en: "Cashier", zh: "收银员", group: "พนักงาน", cols: ["cashier"] },
      { k: "amounts", th: "ยอดเงินทั้งหมด", en: "All money amounts", zh: "所有金额", group: "เงิน", cols: ["total", "l_total", "subtotal", "price", "discount", "l_discount", "vat", "cost", "gp", "gp_pct", "l_cost", "l_gp", "implied_disc", "l_implied"], hint: "เห็นแค่จำนวนชิ้น ไม่เห็นเงิน" },
      { k: "unit_price", th: "ราคาต่อหน่วย", en: "Unit price", zh: "单价", group: "เงิน", cols: ["price"] },
      { k: "discount", th: "ส่วนลด / ยอดก่อนส่วนลด", en: "Discount / subtotal", zh: "折扣", group: "เงิน", cols: ["discount", "l_discount", "subtotal", "implied_disc", "l_implied"] },
      { k: "vat", th: "VAT", en: "VAT", zh: "增值税", group: "เงิน", cols: ["vat"] },
      { k: "cost", th: "ต้นทุน / กำไร", en: "Cost / profit", zh: "成本/利润", group: "เงิน", cols: ["cost", "gp", "gp_pct", "l_cost", "l_gp"] },
      { k: "payment", th: "วิธีชำระ", en: "Payment method", zh: "付款方式", group: "การชำระ", cols: ["payment"] },
      { k: "payment_ref", th: "เลขอ้างอิง / ธนาคาร / EDC", en: "Payment ref / bank / EDC", zh: "付款参考", group: "การชำระ", cols: ["pay_ref", "edc_bank", "payment_bank"] },
      { k: "sn", th: "Serial (SN)", en: "Serial numbers", zh: "序列号", group: "สินค้า", cols: ["sn", "l_sn"] },
      { k: "void_reason", th: "เหตุผลยกเลิก", en: "Void reason", zh: "作废原因", group: "สินค้า", cols: ["void_reason"] },
    ],
  },
  // หน้าสินค้าและราคา (ตารางสินค้า · ตาราง Excel ตั้งราคา · แผงตั้งราคา · ตั้งราคาหลายรายการ · ลิงก์แชร์) — ข้อมูลอ่อนไหว
  pricing: {
    th: "สินค้าและราคา (ตารางสินค้า · ตาราง Excel · แผงตั้งราคา)", en: "Products & pricing (catalog · Excel sheet · price panel)", zh: "商品与价格",
    fields: [
      { k: "cost", th: "ต้นทุน / GP", en: "Cost / GP", zh: "成本/毛利", group: "ราคา", cols: ["cost", "gp"], hint: "ต้องมีสิทธิ์ดูต้นทุนด้วย" },
      { k: "ref_price", th: "ราคาอ้างอิง (Dataverse) / ต่างจากอ้างอิง", en: "Reference price / vs ref.", zh: "参考价", group: "ราคา", cols: ["ref", "diff"] },
      { k: "actual_price", th: "ราคาขายจริงเฉลี่ย", en: "Actual average selling price", zh: "实售均价", group: "ราคา", cols: ["a90", "avg"] },
      { k: "promo", th: "ชื่อโปร / วันหมดโปร", en: "Promo name / end", zh: "促销名称/结束", group: "ราคา", cols: ["promo_cur", "promo_end"] },
      { k: "sales", th: "ยอดขาย / ชิ้น / บิล / ขายล่าสุด / ประวัติขายตามราคา", en: "Sales / units / bills / last sold / sales by price", zh: "销售/件数/单数", group: "ยอดขาย", cols: ["u90", "r90", "b90", "br90", "last", "uall", "rall", "sold"], hint: "รวมกราฟ “ขายที่ราคาไหนได้เท่าไร”" },
      { k: "stock", th: "สต๊อก / สาขาที่มีของ", en: "Stock / branches with stock", zh: "库存", group: "สต๊อก", cols: ["on_hand", "stock_br", "stock"] },
    ],
  },
  customers: {
    th: "ลูกค้า (รายชื่อ · โปรไฟล์ · CRM)", en: "Customers (list · profile · CRM)", zh: "客户",
    fields: [
      { k: "phone", th: "เบอร์โทร", en: "Phone", zh: "电话", group: "ติดต่อ", cols: ["phone"] },
      { k: "email", th: "อีเมล", en: "Email", zh: "邮箱", group: "ติดต่อ", cols: ["email"] },
      { k: "tax", th: "เลขผู้เสียภาษี / ที่อยู่", en: "Tax ID / address", zh: "税号/地址", group: "ติดต่อ", cols: ["tax"] },
      { k: "birth", th: "วันเกิด", en: "Birthday", zh: "生日", group: "ส่วนตัว", cols: ["birth"] },
      { k: "spend", th: "ยอดซื้อสะสม", en: "Lifetime spend", zh: "累计消费", group: "ยอด", cols: ["spend"] },
      { k: "points", th: "แต้ม / เครดิต", en: "Points / credit", zh: "积分/储值", group: "ยอด", cols: ["points"] },
    ],
  },
};

/** ชุดตั้งค่าสำเร็จรูป (กดทีเดียว) */
export const FIELD_PRESETS: { id: string; th: string; en: string; zh: string; v: FieldAccess }[] = [
  { id: "all", th: "เห็นทุกคอลัมน์", en: "See everything", zh: "全部可见", v: {} },
  { id: "no_pii", th: "ซ่อนข้อมูลส่วนตัวลูกค้า", en: "Hide customer PII", zh: "隐藏顾客隐私", v: { sales: ["customer_phone"], customers: ["phone", "email", "tax", "birth"] } },
  { id: "store", th: "พนักงานหน้าร้าน", en: "Store staff", zh: "店员", v: { sales: ["customer_phone", "cost", "payment_ref"], customers: ["phone", "email", "tax", "birth", "spend"] } },
  { id: "qty_only", th: "เห็นแค่จำนวนชิ้น (ไม่เห็นเงิน)", en: "Quantities only", zh: "仅数量", v: { sales: ["amounts", "cost", "customer_name", "customer_phone", "payment_ref"], customers: ["phone", "email", "tax", "birth", "spend", "points"] } },
];

export const isHidden = (fa: FieldAccess | null | undefined, page: keyof typeof FIELD_PAGES, k: string) => !!fa?.[page]?.includes(k);
/** คอลัมน์ของหน้าที่ต้องซ่อน (ตาม cols ของช่องที่ห้าม) */
export function hiddenCols(fa: FieldAccess | null | undefined, page: keyof typeof FIELD_PAGES): Set<string> {
  const out = new Set<string>();
  for (const f of FIELD_PAGES[page].fields) if (fa?.[page]?.includes(f.k)) for (const c of f.cols) out.add(c);
  return out;
}
/** ทำความสะอาดค่าที่รับมา (เฉพาะหน้า/ช่องที่มีจริง) */
export function cleanFieldAccess(input: unknown): FieldAccess {
  const out: FieldAccess = {};
  if (!input || typeof input !== "object") return out;
  for (const [page, def] of Object.entries(FIELD_PAGES)) {
    const v = (input as Record<string, unknown>)[page];
    if (!Array.isArray(v)) continue;
    const ok = new Set(def.fields.map((f) => f.k));
    const list = [...new Set(v.map(String).filter((k) => ok.has(k)))];
    if (list.length) out[page] = list;
  }
  return out;
}
