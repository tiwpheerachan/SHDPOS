// =====================================================================
// AI Studio — คลังแดชบอร์ดสำเร็จรูป (ที่ทีมค้าปลีกใช้บ่อย) · กดแล้วได้ทันที (ไม่ต้องรอ AI) แล้วให้ AI วิเคราะห์/ปรับต่อได้
// =====================================================================
import type { Filter, Measure, StudioDashboard, StudioWidget } from "./types";
import type { SrcKey } from "./build";

export type Template = { id: string; title: string; description: string; needs: SrcKey[]; icon: string; build: (opts: { cost: boolean }) => StudioDashboard };
let n = 0;
const id = () => `t${++n}`;
const SOLD: Filter[] = [{ field: "is_sale", op: "eq", value: true }];
const NET: Measure = { as: "net", agg: "sum", field: "net", label: "ยอดขาย", unit: "thb" };
const BILLS: Measure = { as: "bills", agg: "count_distinct", field: "bill", label: "บิล", unit: "count" };
const AMT: Measure = { as: "amount", agg: "sum", field: "amount", label: "ยอดขาย", unit: "thb" };
const QTY: Measure = { as: "qty", agg: "sum", field: "qty", label: "ชิ้น", unit: "qty" };
const sb = (w: Omit<StudioWidget, "id" | "query"> & { q: Omit<StudioWidget["query"], "dataset">; ds?: string }): StudioWidget => ({ id: id(), ...w, query: { dataset: w.ds ?? "sales_bills", filters: SOLD, ...w.q } });
const kpi = (title: string, m: Measure[], derived?: StudioWidget["query"]["derived"], ds = "sales_bills", filters: Filter[] = SOLD): StudioWidget =>
  ({ id: id(), title, viz: "kpi", compare: true, query: { dataset: ds, filters, measures: m, derived }, y: [derived?.[0]?.as ?? m[0].as] });

export const TEMPLATES: Template[] = [
  { id: "exec", icon: "👔", title: "ภาพรวมผู้บริหาร", description: "ยอดขาย บิล บิลเฉลี่ย ส่วนลด เทียบช่วงก่อน · สาขา/แบรนด์เด่น · แนวโน้ม · สาขา × แบรนด์", needs: ["sales_bills"], build: () => ({
    title: "ภาพรวมผู้บริหาร", widgets: [
      kpi("ยอดขายสุทธิ", [NET]), kpi("จำนวนบิล", [BILLS]), kpi("บิลเฉลี่ย", [NET, BILLS], [{ as: "aov", expr: "net / bills", label: "บิลเฉลี่ย", unit: "thb" }]),
      kpi("อัตราส่วนลด", [{ as: "d", agg: "sum", field: "discount" }, { as: "g", agg: "sum", field: "gross" }], [{ as: "dr", expr: "d / g * 100", label: "% ส่วนลด", unit: "pct" }]),
      sb({ title: "สาขายอดขายสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [NET] } }),
      sb({ title: "แบรนด์นำ", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "brand" }], measures: [NET] } }),
      sb({ title: "แนวโน้มยอดขาย", viz: "area", span: 2, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [NET] } }),
      sb({ title: "ยอดขายรายวัน แยกตามสาขา", viz: "stacked_bar", span: 2, q: { groupBy: [{ field: "date", bucket: "day" }, { field: "branch" }], measures: [NET] } }),
      sb({ title: "สาขา × แบรนด์", viz: "pivot", span: 2, q: { groupBy: [{ field: "branch" }, { field: "brand" }], measures: [NET] } }),
      sb({ title: "ช่องทางขายในแต่ละสาขา", viz: "bar100", span: 2, q: { groupBy: [{ field: "branch" }, { field: "channel" }], measures: [NET] } }),
    ] }) },
  { id: "branch", icon: "🏬", title: "ผลงานรายสาขา", description: "ตารางสาขา (ยอด/บิล/บิลเฉลี่ย/สัดส่วน) · บิลน้อยแต่บิลใหญ่? · วันขายดี · วิธีชำระต่อสาขา", needs: ["sales_bills"], build: () => ({
    title: "ผลงานรายสาขา", widgets: [
      kpi("ยอดขายสุทธิ", [NET]), sb({ title: "สาขาโตแรงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [NET] } }),
      sb({ title: "ตารางสาขา", viz: "table", span: 2, q: { groupBy: [{ field: "branch" }], measures: [{ ...NET, share: true }, BILLS, { as: "u", agg: "sum", field: "units", label: "ชิ้น", unit: "qty" }], derived: [{ as: "aov", expr: "net / bills", label: "บิลเฉลี่ย", unit: "thb" }] } }),
      sb({ title: "สาขา: จำนวนบิล vs บิลเฉลี่ย", viz: "scatter", q: { groupBy: [{ field: "branch" }], measures: [BILLS, NET], derived: [{ as: "aov", expr: "net / bills", label: "บิลเฉลี่ย", unit: "thb" }] }, y: ["bills", "aov"] }),
      sb({ title: "ยอดขายตามวันในสัปดาห์", viz: "bar", q: { groupBy: [{ field: "weekday" }], measures: [NET], sort: { by: "weekday", dir: "asc" } } }),
      sb({ title: "สาขา × วิธีชำระ", viz: "bar100", span: 2, q: { groupBy: [{ field: "branch" }, { field: "payment" }], measures: [NET] } }),
    ] }) },
  { id: "product", icon: "🛍️", title: "สินค้าและหมวด", description: "สินค้าขายดี (ยอด/ชิ้น/สัดส่วน) · แบรนด์ · ประเภทการขาย · แบรนด์ × ประเภท", needs: ["sales_lines"], build: () => ({
    title: "สินค้าและหมวด", widgets: [
      kpi("ยอดขายสินค้า", [AMT], undefined, "sales_lines", []), kpi("จำนวนชิ้น", [QTY], undefined, "sales_lines", []),
      { id: id(), title: "แบรนด์ขายดี", viz: "kpi_top", compare: true, query: { dataset: "sales_lines", groupBy: [{ field: "brand" }], measures: [AMT] } },
      { id: id(), title: "สินค้าขายดี 15 อันดับ", viz: "table", span: 2, query: { dataset: "sales_lines", groupBy: [{ field: "product" }], measures: [{ ...AMT, share: true }, QTY], limit: 15 } },
      { id: id(), title: "ยอดขายตามแบรนด์", viz: "hbar", query: { dataset: "sales_lines", groupBy: [{ field: "brand" }], measures: [AMT], limit: 12 } },
      { id: id(), title: "ประเภทการขาย", viz: "donut", query: { dataset: "sales_lines", groupBy: [{ field: "sale_type" }], measures: [AMT], limit: 6, others: true } },
      { id: id(), title: "แบรนด์ × ประเภทการขาย", viz: "pivot", span: 2, query: { dataset: "sales_lines", groupBy: [{ field: "brand" }, { field: "sale_type" }], measures: [AMT] } },
    ] }) },
  { id: "staff", icon: "🧑‍💼", title: "พนักงานขาย", description: "อันดับพนักงาน · บิล/บิลเฉลี่ย/ชิ้นต่อบิล · ใครขายสาขาไหน", needs: ["sales_bills"], build: () => ({
    title: "พนักงานขาย", widgets: [
      sb({ title: "พนักงานยอดสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "salesperson" }], measures: [NET], filters: [...SOLD, { field: "salesperson", op: "not_null" }] } }),
      kpi("ยอดขายรวม", [NET]),
      sb({ title: "อันดับพนักงาน (15)", viz: "hbar", q: { groupBy: [{ field: "salesperson" }], measures: [NET], limit: 15, filters: [...SOLD, { field: "salesperson", op: "not_null" }] } }),
      sb({ title: "ตารางพนักงาน", viz: "table", span: 2, q: { groupBy: [{ field: "salesperson" }], measures: [{ ...NET, share: true }, BILLS, { as: "u", agg: "sum", field: "units", label: "ชิ้น", unit: "qty" }], derived: [{ as: "aov", expr: "net / bills", label: "บิลเฉลี่ย", unit: "thb" }, { as: "upb", expr: "u / bills", label: "ชิ้น/บิล" }], filters: [...SOLD, { field: "salesperson", op: "not_null" }], limit: 30 } }),
      sb({ title: "พนักงาน × สาขา", viz: "pivot", span: 2, q: { groupBy: [{ field: "salesperson" }, { field: "branch" }], measures: [NET], filters: [...SOLD, { field: "salesperson", op: "not_null" }] } }),
    ] }) },
  { id: "promo", icon: "🏷️", title: "ส่วนลดและโปรโมชั่น", description: "ส่วนลดรวม/อัตรา% เทียบช่วงก่อน · สาขาที่ลดหนักสุด · แนวโน้มส่วนลด · แบรนด์", needs: ["sales_bills"], build: () => ({
    title: "ส่วนลดและโปรโมชั่น", widgets: [
      kpi("ส่วนลดรวม", [{ as: "d", agg: "sum", field: "discount", label: "ส่วนลด", unit: "thb" }]),
      kpi("อัตราส่วนลด", [{ as: "d", agg: "sum", field: "discount" }, { as: "g", agg: "sum", field: "gross" }], [{ as: "dr", expr: "d / g * 100", label: "% ส่วนลด", unit: "pct" }]),
      sb({ title: "% ส่วนลดรายสาขา", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [{ as: "d", agg: "sum", field: "discount" }, { as: "g", agg: "sum", field: "gross" }], derived: [{ as: "dr", expr: "d / g * 100", label: "% ส่วนลด", unit: "pct" }], sort: { by: "dr", dir: "desc" }, limit: 15 }, y: ["dr"] }),
      sb({ title: "ส่วนลดตามเวลา", viz: "line", span: 2, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [{ as: "d", agg: "sum", field: "discount", label: "ส่วนลด", unit: "thb" }] } }),
      sb({ title: "% ส่วนลดตามแบรนด์", viz: "bar", q: { groupBy: [{ field: "brand" }], measures: [{ as: "d", agg: "sum", field: "discount" }, { as: "g", agg: "sum", field: "gross" }], derived: [{ as: "dr", expr: "d / g * 100", label: "% ส่วนลด", unit: "pct" }], sort: { by: "dr", dir: "desc" } }, y: ["dr"] }),
    ] }) },
  { id: "channel", icon: "🛒", title: "ช่องทางและการชำระเงิน", description: "ช่องทางหลัก · วิธีชำระ · ช่องทางตามเวลา · สาขา × วิธีชำระ · POS vs Lark", needs: ["sales_bills"], build: () => ({
    title: "ช่องทางและการชำระเงิน", widgets: [
      sb({ title: "ช่องทางยอดนิยม", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "channel" }], measures: [NET] } }),
      sb({ title: "วิธีชำระยอดนิยม", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "payment" }], measures: [NET] } }),
      sb({ title: "ช่องทางขาย", viz: "donut", q: { groupBy: [{ field: "channel" }], measures: [NET], limit: 6, others: true } }),
      sb({ title: "วิธีชำระเงิน", viz: "donut", q: { groupBy: [{ field: "payment" }], measures: [NET], limit: 6, others: true } }),
      sb({ title: "ช่องทางตามสัปดาห์", viz: "stacked_bar", span: 2, q: { groupBy: [{ field: "date", bucket: "week" }, { field: "channel" }], measures: [NET] } }),
      sb({ title: "สาขา × วิธีชำระ", viz: "pivot", span: 2, q: { groupBy: [{ field: "branch" }, { field: "payment" }], measures: [NET] } }),
    ] }) },
  { id: "stock", icon: "📦", title: "สุขภาพสต๊อก", description: "มูลค่าสต๊อก · ของหมด/ใกล้หมด · ของไม่เคลื่อนไหว · สาขา × สถานะ", needs: ["stock"], build: () => ({
    title: "สุขภาพสต๊อก", widgets: [
      { id: id(), title: "พร้อมขาย (ชิ้น)", viz: "kpi", query: { dataset: "stock", measures: [{ as: "a", agg: "sum", field: "available", label: "พร้อมขาย", unit: "qty" }] } },
      { id: id(), title: "มูลค่าราคาขาย", viz: "kpi", query: { dataset: "stock", measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }] } },
      { id: id(), title: "รายการหมด/ใกล้หมด", viz: "kpi", query: { dataset: "stock", filters: [{ field: "status", op: "in", value: ["หมด", "เหลือน้อย (<7 วัน)", "ต่ำกว่าจุดสั่งซื้อ"] }], measures: [{ as: "n", agg: "count", label: "รายการ", unit: "count" }] } },
      { id: id(), title: "สาขาที่มีมูลค่าสต๊อกสูงสุด", viz: "kpi_top", query: { dataset: "stock", groupBy: [{ field: "branch" }], measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }] } },
      { id: id(), title: "ต้องเติมด่วน (พอขาย < 7 วัน / หมด)", viz: "table", span: 2, query: { dataset: "stock", filters: [{ field: "status", op: "in", value: ["หมด", "เหลือน้อย (<7 วัน)", "ต่ำกว่าจุดสั่งซื้อ"] }], groupBy: [{ field: "product" }, { field: "branch" }], measures: [{ as: "a", agg: "sum", field: "available", label: "พร้อมขาย", unit: "qty" }, { as: "s", agg: "sum", field: "sold_30d", label: "ขาย 30 วัน", unit: "qty" }], sort: { by: "s", dir: "desc" }, limit: 30 } },
      { id: id(), title: "สาขา × สถานะสต๊อก", viz: "bar100", span: 2, query: { dataset: "stock", groupBy: [{ field: "branch" }, { field: "status" }], measures: [{ as: "n", agg: "count", label: "รายการ" }] } },
      { id: id(), title: "ของไม่เคลื่อนไหว 30 วัน (มูลค่า)", viz: "hbar", query: { dataset: "stock", filters: [{ field: "status", op: "eq", value: "ไม่เคลื่อนไหว 30 วัน" }], groupBy: [{ field: "product" }], measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }], limit: 12 } },
    ] }) },
  { id: "customers", icon: "👥", title: "ลูกค้า", description: "จำนวนลูกค้า · กลุ่ม VIP/ซื้อซ้ำ/หายไป · ซื้อล่าสุด · แบรนด์หลัก · ยอดเฉลี่ย", needs: ["customers"], build: () => ({
    title: "ลูกค้า", widgets: [
      { id: id(), title: "จำนวนลูกค้า", viz: "kpi", query: { dataset: "customers", measures: [{ as: "n", agg: "count", label: "ลูกค้า", unit: "count" }] } },
      { id: id(), title: "ยอดซื้อเฉลี่ยต่อคน", viz: "kpi", query: { dataset: "customers", measures: [{ as: "s", agg: "avg", field: "spend", label: "ยอดเฉลี่ย", unit: "thb" }] } },
      { id: id(), title: "กลุ่มใหญ่สุด", viz: "kpi_top", query: { dataset: "customers", groupBy: [{ field: "segment" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า", unit: "count" }] } },
      { id: id(), title: "กลุ่มลูกค้า", viz: "donut", query: { dataset: "customers", groupBy: [{ field: "segment" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }] } },
      { id: id(), title: "ซื้อล่าสุดเมื่อไร", viz: "bar", query: { dataset: "customers", groupBy: [{ field: "recency_band" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }], sort: { by: "recency_band", dir: "asc" } } },
      { id: id(), title: "กลุ่มลูกค้า × แบรนด์หลัก", viz: "pivot", span: 2, query: { dataset: "customers", groupBy: [{ field: "brand" }, { field: "segment" }], measures: [{ as: "s", agg: "sum", field: "spend", label: "ยอดซื้อ", unit: "thb" }] } },
    ] }) },
];
