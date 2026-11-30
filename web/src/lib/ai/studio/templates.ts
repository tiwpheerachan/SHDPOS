// =====================================================================
// AI Studio — คลังแดชบอร์ดสำเร็จรูป (ที่ทีมค้าปลีกใช้บ่อย) · กดแล้วได้ทันที (ไม่ต้องรอ AI) แล้วให้ AI วิเคราะห์/ปรับต่อได้
//   icon = ชื่อไอคอน (หน้าเว็บแปลงเป็น lucide) · group = หมวดในแถบแม่แบบ · needs = ชุดข้อมูลที่ต้องเปิด · cost = ต้องมีสิทธิ์ต้นทุน
//   ทุกการ์ดใช้ฟิลด์จริงจาก datasets.ts (lint ตรวจซ้ำตอนเปิด)
// =====================================================================
import type { Filter, Measure, StudioDashboard, StudioWidget } from "./types";
import type { SrcKey } from "./build";

export type TemplateIcon = "exec" | "branch" | "product" | "staff" | "promo" | "channel" | "stock" | "customers" | "time" | "brand" | "profit" | "void";
export type TemplateGroup = "sales" | "people" | "ops";
export type Template = { id: string; title: string; description: string; needs: SrcKey[]; icon: TemplateIcon; group: TemplateGroup; cost?: boolean; build: (opts: { cost: boolean }) => StudioDashboard };
let n = 0;
const id = () => `t${++n}`;
const SOLD: Filter[] = [{ field: "is_sale", op: "eq", value: true }];
const SP: Filter[] = [...SOLD, { field: "salesperson", op: "not_null" }];
const NET: Measure = { as: "net", agg: "sum", field: "net", label: "ยอดขาย", unit: "thb" };
const BILLS: Measure = { as: "bills", agg: "count_distinct", field: "bill", label: "บิล", unit: "count" };
const UNITS: Measure = { as: "u", agg: "sum", field: "units", label: "ชิ้น", unit: "qty" };
const DISC: Measure = { as: "d", agg: "sum", field: "discount", label: "ส่วนลด", unit: "thb" };
const GROSS: Measure = { as: "g", agg: "sum", field: "gross", label: "ยอดก่อนส่วนลด", unit: "thb" };
const AMT: Measure = { as: "amount", agg: "sum", field: "amount", label: "ยอดขาย", unit: "thb" };
const QTY: Measure = { as: "qty", agg: "sum", field: "qty", label: "ชิ้น", unit: "qty" };
const AOV = { as: "aov", expr: "net / bills", label: "บิลเฉลี่ย", unit: "thb" as const };
const UPB = { as: "upb", expr: "u / bills", label: "ชิ้น/บิล" };
const DR = { as: "dr", expr: "d / g * 100", label: "% ส่วนลด", unit: "pct" as const };
const sb = (w: Omit<StudioWidget, "id" | "query"> & { q: Omit<StudioWidget["query"], "dataset">; ds?: string }): StudioWidget => ({ id: id(), ...w, query: { dataset: w.ds ?? "sales_bills", filters: SOLD, ...w.q } });
const ln = (w: Omit<StudioWidget, "id" | "query"> & { q: Omit<StudioWidget["query"], "dataset"> }): StudioWidget => ({ id: id(), ...w, query: { dataset: "sales_lines", ...w.q } });
const st = (w: Omit<StudioWidget, "id" | "query"> & { q: Omit<StudioWidget["query"], "dataset"> }): StudioWidget => ({ id: id(), ...w, query: { dataset: "stock", ...w.q } });
const cu = (w: Omit<StudioWidget, "id" | "query"> & { q: Omit<StudioWidget["query"], "dataset"> }): StudioWidget => ({ id: id(), ...w, query: { dataset: "customers", ...w.q } });
const kpi = (title: string, m: Measure[], derived?: StudioWidget["query"]["derived"], ds = "sales_bills", filters: Filter[] = SOLD): StudioWidget =>
  ({ id: id(), title, viz: "kpi", compare: ds !== "stock" && ds !== "customers", query: { dataset: ds, filters, measures: m, derived }, y: [derived?.[0]?.as ?? m[0].as] });
const LOW = ["หมด", "เหลือน้อย (<7 วัน)", "ต่ำกว่าจุดสั่งซื้อ"];

export const TEMPLATE_GROUPS: Record<TemplateGroup, string> = { sales: "ยอดขาย", people: "คนและลูกค้า", ops: "สต๊อกและการเงิน" };

export const TEMPLATES: Template[] = [
  { id: "exec", icon: "exec", group: "sales", title: "ภาพรวมผู้บริหาร", description: "ยอดขาย บิล บิลเฉลี่ย ส่วนลด เทียบช่วงก่อน · สาขา/แบรนด์ใครโต-ใครหด · สินค้าทำยอด · แนวโน้ม · วันขายดี · สาขา × แบรนด์ · POS vs Lark", needs: ["sales_bills", "sales_lines"], build: () => ({
    title: "ภาพรวมผู้บริหาร", widgets: [
      kpi("ยอดขายสุทธิ", [NET]), kpi("จำนวนบิล", [BILLS]), kpi("บิลเฉลี่ย", [NET, BILLS], [AOV]), kpi("อัตราส่วนลด", [DISC, GROSS], [DR]),
      sb({ title: "สาขายอดขายสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [NET] } }),
      sb({ title: "แบรนด์นำ", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "brand" }], measures: [NET] } }),
      sb({ title: "แนวโน้มยอดขายรายวัน", viz: "area", span: 2, compare: true, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [NET] } }),
      sb({ title: "สาขา: ใครโต ใครหด (เทียบช่วงก่อน)", subtitle: "ยอดขาย · บิล · บิลเฉลี่ย · สัดส่วน — คอลัมน์ขวาสุดคือการเปลี่ยนแปลง", viz: "table", span: 2, compare: true, q: { groupBy: [{ field: "branch" }], measures: [{ ...NET, share: true }, BILLS], derived: [AOV] } }),
      sb({ title: "แบรนด์: ใครโต ใครหด (เทียบช่วงก่อน)", viz: "table", compare: true, q: { groupBy: [{ field: "brand" }], measures: [NET, BILLS], derived: [AOV] } }),
      ln({ title: "สินค้าทำยอดสูงสุด 10 อันดับ", subtitle: "สัดส่วน = ส่วนแบ่งยอดขายสินค้าทั้งหมด", viz: "table", q: { groupBy: [{ field: "product" }], measures: [{ ...AMT, share: true }, QTY], limit: 10 } }),
      sb({ title: "วันไหนขายดี", viz: "bar", q: { groupBy: [{ field: "weekday" }], measures: [NET, BILLS], sort: { by: "weekday", dir: "asc" } } }),
      sb({ title: "ยอดขายรายสัปดาห์ แยกแบรนด์", viz: "stacked_bar", span: 2, q: { groupBy: [{ field: "date", bucket: "week" }, { field: "brand" }], measures: [NET] } }),
      sb({ title: "อันดับสาขา", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [NET], limit: 12 } }),
      sb({ title: "สัดส่วนแบรนด์", viz: "donut", q: { groupBy: [{ field: "brand" }], measures: [NET], limit: 6, others: true } }),
      sb({ title: "สาขา × แบรนด์", viz: "pivot", span: 2, q: { groupBy: [{ field: "branch" }, { field: "brand" }], measures: [NET] } }),
      sb({ title: "ระบบใหม่ (POS) vs ระบบเดิม (Lark)", viz: "bar100", span: 2, q: { groupBy: [{ field: "date", bucket: "week" }, { field: "source" }], measures: [NET] } }),
    ] }) },
  { id: "branch", icon: "branch", group: "sales", title: "ผลงานรายสาขา", description: "ตารางสาขา (ยอด/บิล/บิลเฉลี่ย/ชิ้น/สัดส่วน) · บิลน้อยแต่บิลใหญ่? · วันขายดีรายสาขา · วิธีชำระ · ช่องทาง", needs: ["sales_bills"], build: () => ({
    title: "ผลงานรายสาขา", widgets: [
      kpi("ยอดขายสุทธิ", [NET]), kpi("บิลเฉลี่ย", [NET, BILLS], [AOV]),
      sb({ title: "สาขายอดสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [NET] } }),
      sb({ title: "สาขาบิลเฉลี่ยสูงสุด", viz: "kpi_top", q: { groupBy: [{ field: "branch" }], measures: [NET, BILLS], derived: [AOV], sort: { by: "aov", dir: "desc" } }, y: ["aov"] }),
      sb({ title: "ตารางสาขา", viz: "table", span: 2, compare: true, q: { groupBy: [{ field: "branch" }], measures: [{ ...NET, share: true }, BILLS, UNITS, DISC], derived: [AOV, UPB] } }),
      sb({ title: "สาขา: จำนวนบิล vs บิลเฉลี่ย", viz: "scatter", q: { groupBy: [{ field: "branch" }], measures: [BILLS, NET], derived: [AOV] }, y: ["bills", "aov"] }),
      sb({ title: "อันดับสาขา (ยอดขาย)", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [NET], limit: 15 } }),
      sb({ title: "สาขา × วันในสัปดาห์", viz: "heatmap", span: 2, q: { groupBy: [{ field: "branch" }, { field: "weekday" }], measures: [NET] } }),
      sb({ title: "สาขา × วิธีชำระ", viz: "bar100", span: 2, q: { groupBy: [{ field: "branch" }, { field: "payment" }], measures: [NET] } }),
      sb({ title: "สาขา × ช่องทาง", viz: "bar100", span: 2, q: { groupBy: [{ field: "branch" }, { field: "channel" }], measures: [NET] } }),
    ] }) },
  { id: "time", icon: "time", group: "sales", title: "ช่วงเวลาขาย", description: "วันไหน/ชั่วโมงไหนขายดี · วัน × ชั่วโมง · แนวโน้มรายวันเทียบช่วงก่อน · รายเดือน (ใช้วางคนและโปร)", needs: ["sales_bills"], build: () => ({
    title: "ช่วงเวลาขาย", widgets: [
      sb({ title: "วันขายดีที่สุด", viz: "kpi_top", q: { groupBy: [{ field: "weekday" }], measures: [NET] } }),
      sb({ title: "ชั่วโมงขายดีที่สุด", viz: "kpi_top", q: { groupBy: [{ field: "hour" }], measures: [NET], filters: [...SOLD, { field: "hour", op: "not_null" }] } }),
      kpi("ยอดขายสุทธิ", [NET]), kpi("จำนวนบิล", [BILLS]),
      sb({ title: "วันในสัปดาห์ × ชั่วโมง (ยอดขาย)", viz: "heatmap", span: 2, q: { groupBy: [{ field: "weekday" }, { field: "hour" }], measures: [NET], filters: [...SOLD, { field: "hour", op: "not_null" }] } }),
      sb({ title: "ยอดขายตามชั่วโมง", viz: "bar", q: { groupBy: [{ field: "hour" }], measures: [NET], filters: [...SOLD, { field: "hour", op: "not_null" }], sort: { by: "hour", dir: "asc" } } }),
      sb({ title: "ยอดขายตามวันในสัปดาห์", viz: "bar", q: { groupBy: [{ field: "weekday" }], measures: [NET, BILLS], sort: { by: "weekday", dir: "asc" } } }),
      sb({ title: "แนวโน้มรายวัน (เทียบช่วงก่อน)", viz: "line", span: 2, compare: true, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [NET] } }),
      sb({ title: "ยอดขายรายเดือน", viz: "bar", span: 2, q: { groupBy: [{ field: "date", bucket: "month" }], measures: [NET, BILLS] } }),
    ] }) },
  { id: "brand", icon: "brand", group: "sales", title: "เจาะแบรนด์", description: "ยอด/ชิ้น/บิลเฉลี่ยรายแบรนด์ เทียบช่วงก่อน · แบรนด์ตามเวลา · แบรนด์ × สาขา · แบรนด์ × หมวด · สินค้านำของแต่ละแบรนด์", needs: ["sales_bills", "sales_lines"], build: () => ({
    title: "เจาะแบรนด์", widgets: [
      sb({ title: "แบรนด์นำ", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "brand" }], measures: [NET] } }),
      ln({ title: "แบรนด์ขายชิ้นมากสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "brand" }], measures: [QTY] } }),
      kpi("ยอดขายสุทธิ", [NET]), kpi("บิลเฉลี่ย", [NET, BILLS], [AOV]),
      sb({ title: "ตารางแบรนด์", viz: "table", span: 2, compare: true, q: { groupBy: [{ field: "brand" }], measures: [{ ...NET, share: true }, BILLS, UNITS, DISC, GROSS], derived: [AOV, DR] } }),
      sb({ title: "แบรนด์รายสัปดาห์", viz: "stacked_bar", span: 2, q: { groupBy: [{ field: "date", bucket: "week" }, { field: "brand" }], measures: [NET] } }),
      sb({ title: "แบรนด์ × สาขา", viz: "pivot", span: 2, q: { groupBy: [{ field: "brand" }, { field: "branch" }], measures: [NET] } }),
      ln({ title: "แบรนด์ × หมวดสินค้า", viz: "pivot", span: 2, q: { groupBy: [{ field: "brand" }, { field: "category" }], measures: [AMT] } }),
      ln({ title: "สินค้านำ 20 อันดับ (ทุกแบรนด์)", viz: "table", span: 2, q: { groupBy: [{ field: "brand" }, { field: "product" }], measures: [{ ...AMT, share: true }, QTY], limit: 20 } }),
    ] }) },
  { id: "product", icon: "product", group: "sales", title: "สินค้าและหมวด", description: "สินค้าขายดี (ยอด/ชิ้น/สัดส่วน) · หมวด · ราคาเฉลี่ย · ของแถม · ประเภทการขาย · แบรนด์ × ประเภท", needs: ["sales_lines"], build: () => ({
    title: "สินค้าและหมวด", widgets: [
      kpi("ยอดขายสินค้า", [AMT], undefined, "sales_lines", []), kpi("จำนวนชิ้น", [QTY], undefined, "sales_lines", []),
      ln({ title: "สินค้าขายดีที่สุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "product" }], measures: [AMT] } }),
      ln({ title: "หมวดนำ", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "category" }], measures: [AMT] } }),
      ln({ title: "สินค้าขายดี 20 อันดับ", viz: "table", span: 2, compare: true, q: { groupBy: [{ field: "product" }], measures: [{ ...AMT, share: true }, QTY], derived: [{ as: "avg", expr: "amount / qty", label: "ราคาเฉลี่ย/ชิ้น", unit: "thb" }], limit: 20 } }),
      ln({ title: "ยอดขายตามหมวด", viz: "hbar", q: { groupBy: [{ field: "category" }], measures: [AMT], limit: 12 } }),
      ln({ title: "ประเภทการขาย", viz: "donut", q: { groupBy: [{ field: "sale_type" }], measures: [AMT], limit: 6, others: true } }),
      ln({ title: "ขายชิ้นมากสุด 15 อันดับ", viz: "hbar", q: { groupBy: [{ field: "product" }], measures: [QTY], limit: 15 } }),
      ln({ title: "ของแถมที่แจกมากสุด (ชิ้น)", viz: "hbar", q: { groupBy: [{ field: "product" }], measures: [QTY], filters: [{ field: "is_gift", op: "eq", value: true }], limit: 10 } }),
      ln({ title: "แบรนด์ × ประเภทการขาย", viz: "pivot", span: 2, q: { groupBy: [{ field: "brand" }, { field: "sale_type" }], measures: [AMT] } }),
    ] }) },
  { id: "promo", icon: "promo", group: "sales", title: "ส่วนลดและโปรโมชั่น", description: "ส่วนลดรวม/อัตรา% เทียบช่วงก่อน · สาขา/พนักงาน/แบรนด์ที่ลดหนักสุด · แนวโน้ม · ของแถม", needs: ["sales_bills", "sales_lines"], build: () => ({
    title: "ส่วนลดและโปรโมชั่น", widgets: [
      kpi("ส่วนลดรวม", [DISC]), kpi("อัตราส่วนลด", [DISC, GROSS], [DR]),
      kpi("ของแถม (ชิ้น)", [QTY], undefined, "sales_lines", [{ field: "is_gift", op: "eq", value: true }]),
      sb({ title: "สาขาลดมากสุด (บาท)", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [DISC] } }),
      sb({ title: "% ส่วนลดรายสาขา", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [DISC, GROSS], derived: [DR], sort: { by: "dr", dir: "desc" }, limit: 15 }, y: ["dr"] }),
      sb({ title: "% ส่วนลดรายพนักงาน", viz: "hbar", q: { groupBy: [{ field: "salesperson" }], measures: [DISC, GROSS], derived: [DR], filters: SP, sort: { by: "dr", dir: "desc" }, limit: 15 }, y: ["dr"] }),
      sb({ title: "ส่วนลดรายวัน (เทียบช่วงก่อน)", viz: "line", span: 2, compare: true, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [DISC] } }),
      sb({ title: "% ส่วนลดตามแบรนด์", viz: "bar", q: { groupBy: [{ field: "brand" }], measures: [DISC, GROSS], derived: [DR], sort: { by: "dr", dir: "desc" } }, y: ["dr"] }),
      ln({ title: "สินค้าที่ให้ส่วนลดมากสุด", viz: "table", span: 2, q: { groupBy: [{ field: "product" }], measures: [{ as: "d", agg: "sum", field: "discount", label: "ส่วนลด", unit: "thb" }, AMT, QTY], sort: { by: "d", dir: "desc" }, limit: 15 } }),
    ] }) },
  { id: "channel", icon: "channel", group: "sales", title: "ช่องทางและการชำระเงิน", description: "ช่องทางหลัก · วิธีชำระ · ช่องทางตามเวลา · สาขา × วิธีชำระ · POS vs Lark · ลูกค้าสมาชิก vs ทั่วไป", needs: ["sales_bills"], build: () => ({
    title: "ช่องทางและการชำระเงิน", widgets: [
      sb({ title: "ช่องทางยอดนิยม", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "channel" }], measures: [NET] } }),
      sb({ title: "วิธีชำระยอดนิยม", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "payment" }], measures: [NET] } }),
      sb({ title: "แหล่งข้อมูล", viz: "kpi_top", q: { groupBy: [{ field: "source" }], measures: [NET] } }),
      sb({ title: "สมาชิก vs ทั่วไป", viz: "kpi_top", q: { groupBy: [{ field: "member" }], measures: [NET] } }),
      sb({ title: "ช่องทางขาย", viz: "donut", q: { groupBy: [{ field: "channel" }], measures: [NET], limit: 6, others: true } }),
      sb({ title: "วิธีชำระเงิน", viz: "donut", q: { groupBy: [{ field: "payment" }], measures: [NET], limit: 6, others: true } }),
      sb({ title: "ช่องทางรายสัปดาห์", viz: "stacked_bar", span: 2, q: { groupBy: [{ field: "date", bucket: "week" }, { field: "channel" }], measures: [NET] } }),
      sb({ title: "บิลเฉลี่ยตามวิธีชำระ", viz: "bar", q: { groupBy: [{ field: "payment" }], measures: [NET, BILLS], derived: [AOV], sort: { by: "aov", dir: "desc" } }, y: ["aov"] }),
      sb({ title: "สาขา × วิธีชำระ", viz: "pivot", span: 2, q: { groupBy: [{ field: "branch" }, { field: "payment" }], measures: [NET] } }),
    ] }) },
  { id: "staff", icon: "staff", group: "people", title: "พนักงานขาย", description: "อันดับพนักงาน · บิล/บิลเฉลี่ย/ชิ้นต่อบิล/ส่วนลด · ใครขายสาขาไหน · ใครขายแบรนด์ไหน", needs: ["sales_bills"], build: () => ({
    title: "พนักงานขาย", widgets: [
      sb({ title: "พนักงานยอดสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "salesperson" }], measures: [NET], filters: SP } }),
      sb({ title: "บิลเฉลี่ยสูงสุด", viz: "kpi_top", q: { groupBy: [{ field: "salesperson" }], measures: [NET, BILLS], derived: [AOV], filters: SP, sort: { by: "aov", dir: "desc" } }, y: ["aov"] }),
      kpi("ยอดขายรวม", [NET]), kpi("ชิ้นต่อบิล", [UNITS, BILLS], [UPB]),
      sb({ title: "ตารางพนักงาน", viz: "table", span: 2, compare: true, q: { groupBy: [{ field: "salesperson" }], measures: [{ ...NET, share: true }, BILLS, UNITS, DISC, GROSS], derived: [AOV, UPB, DR], filters: SP, limit: 40 } }),
      sb({ title: "อันดับพนักงาน (15)", viz: "hbar", q: { groupBy: [{ field: "salesperson" }], measures: [NET], limit: 15, filters: SP } }),
      sb({ title: "พนักงาน: บิล vs บิลเฉลี่ย", viz: "scatter", q: { groupBy: [{ field: "salesperson" }], measures: [BILLS, NET], derived: [AOV], filters: SP }, y: ["bills", "aov"] }),
      sb({ title: "พนักงาน × สาขา", viz: "pivot", span: 2, q: { groupBy: [{ field: "salesperson" }, { field: "branch" }], measures: [NET], filters: SP } }),
      sb({ title: "พนักงาน × แบรนด์", viz: "pivot", span: 2, q: { groupBy: [{ field: "salesperson" }, { field: "brand" }], measures: [NET], filters: SP } }),
    ] }) },
  { id: "customers", icon: "customers", group: "people", title: "ลูกค้า", description: "จำนวนลูกค้า · กลุ่ม VIP/ซื้อซ้ำ/หายไป · ซื้อล่าสุด · แบรนด์หลัก · ยอด/บิลเฉลี่ยต่อกลุ่ม · ซื้อหลายแบรนด์", needs: ["customers"], build: () => ({
    title: "ลูกค้า", widgets: [
      kpi("จำนวนลูกค้า", [{ as: "n", agg: "count", label: "ลูกค้า", unit: "count" }], undefined, "customers", []),
      kpi("ยอดซื้อเฉลี่ยต่อคน", [{ as: "s", agg: "avg", field: "spend", label: "ยอดเฉลี่ย", unit: "thb" }], undefined, "customers", []),
      kpi("บิลเฉลี่ยต่อคน", [{ as: "o", agg: "avg", field: "orders", label: "บิล/คน" }], undefined, "customers", []),
      cu({ title: "กลุ่มใหญ่สุด", viz: "kpi_top", q: { groupBy: [{ field: "segment" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า", unit: "count" }] } }),
      cu({ title: "กลุ่มลูกค้า", viz: "donut", q: { groupBy: [{ field: "segment" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }] } }),
      cu({ title: "ซื้อล่าสุดเมื่อไร", viz: "bar", q: { groupBy: [{ field: "recency_band" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }], sort: { by: "recency_band", dir: "asc" } } }),
      cu({ title: "ตารางกลุ่มลูกค้า", viz: "table", span: 2, q: { groupBy: [{ field: "segment" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า", share: true }, { as: "s", agg: "sum", field: "spend", label: "ยอดซื้อรวม", unit: "thb", share: true }, { as: "a", agg: "avg", field: "spend", label: "ยอดเฉลี่ย/คน", unit: "thb" }, { as: "b", agg: "avg", field: "avg_bill", label: "บิลเฉลี่ย", unit: "thb" }] } }),
      cu({ title: "ลูกค้าตามแบรนด์หลัก", viz: "hbar", q: { groupBy: [{ field: "brand" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }], limit: 10 } }),
      cu({ title: "ซื้อกี่แบรนด์", viz: "bar", q: { groupBy: [{ field: "brand_count" }], measures: [{ as: "n", agg: "count", label: "ลูกค้า" }], sort: { by: "brand_count", dir: "asc" } } }),
      cu({ title: "กลุ่มลูกค้า × แบรนด์หลัก (ยอดซื้อ)", viz: "pivot", span: 2, q: { groupBy: [{ field: "brand" }, { field: "segment" }], measures: [{ as: "s", agg: "sum", field: "spend", label: "ยอดซื้อ", unit: "thb" }] } }),
    ] }) },
  { id: "stock", icon: "stock", group: "ops", title: "สุขภาพสต๊อก", description: "มูลค่าสต๊อก · พร้อมขาย · ของหมด/ใกล้หมด · พอขายกี่วัน · ของไม่เคลื่อนไหว · สาขา × สถานะ · แบรนด์", needs: ["stock"], build: ({ cost }) => ({
    title: "สุขภาพสต๊อก", widgets: [
      st({ title: "พร้อมขาย (ชิ้น)", viz: "kpi", q: { measures: [{ as: "a", agg: "sum", field: "available", label: "พร้อมขาย", unit: "qty" }] } }),
      st({ title: cost ? "มูลค่าต้นทุน" : "มูลค่าราคาขาย", viz: "kpi", q: { measures: [cost ? { as: "v", agg: "sum", field: "cost_value", label: "มูลค่าต้นทุน", unit: "thb" } : { as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }] } }),
      st({ title: "รายการหมด/ใกล้หมด", viz: "kpi", q: { filters: [{ field: "status", op: "in", value: LOW }], measures: [{ as: "n", agg: "count", label: "รายการ", unit: "count" }] } }),
      st({ title: "ไม่เคลื่อนไหว 30 วัน", viz: "kpi", q: { filters: [{ field: "status", op: "eq", value: "ไม่เคลื่อนไหว 30 วัน" }], measures: [{ as: "n", agg: "count", label: "รายการ", unit: "count" }] } }),
      st({ title: "ต้องเติมด่วน (หมด / พอขาย < 7 วัน)", viz: "table", span: 2, q: { filters: [{ field: "status", op: "in", value: LOW }], groupBy: [{ field: "product" }, { field: "branch" }], measures: [{ as: "a", agg: "sum", field: "available", label: "พร้อมขาย", unit: "qty" }, { as: "s", agg: "sum", field: "sold_30d", label: "ขาย 30 วัน", unit: "qty" }, { as: "dd", agg: "min", field: "days_of_stock", label: "พอขาย (วัน)", unit: "days" }], sort: { by: "s", dir: "desc" }, limit: 30 } }),
      st({ title: "สาขา × สถานะสต๊อก", viz: "bar100", span: 2, q: { groupBy: [{ field: "branch" }, { field: "status" }], measures: [{ as: "n", agg: "count", label: "รายการ" }] } }),
      st({ title: "มูลค่าสต๊อกตามแบรนด์", viz: "hbar", q: { groupBy: [{ field: "brand" }], measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }], limit: 10 } }),
      st({ title: "ของไม่เคลื่อนไหว 30 วัน (มูลค่า)", viz: "hbar", q: { filters: [{ field: "status", op: "eq", value: "ไม่เคลื่อนไหว 30 วัน" }], groupBy: [{ field: "product" }], measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb" }], limit: 12 } }),
      st({ title: "สาขาที่มีมูลค่าสต๊อกสูงสุด", viz: "table", span: 2, q: { groupBy: [{ field: "branch" }], measures: [{ as: "v", agg: "sum", field: "retail_value", label: "มูลค่า", unit: "thb", share: true }, { as: "a", agg: "sum", field: "available", label: "พร้อมขาย", unit: "qty" }, { as: "s", agg: "sum", field: "sold_30d", label: "ขาย 30 วัน", unit: "qty" }] } }),
    ] }) },
  { id: "profit", icon: "profit", group: "ops", cost: true, title: "กำไรขั้นต้น", description: "กำไร/อัตรากำไรเทียบช่วงก่อน · สาขา/แบรนด์/สินค้าที่กำไรดีและแย่ · ยอดขาย vs %กำไร (เฉพาะบิล POS ที่มีต้นทุน)", needs: ["sales_bills", "sales_lines"], build: () => ({
    title: "กำไรขั้นต้น", widgets: [
      kpi("กำไรขั้นต้น", [{ as: "gp", agg: "sum", field: "gp", label: "กำไร", unit: "thb" }]),
      kpi("อัตรากำไร", [{ as: "gp", agg: "sum", field: "gp" }, NET], [{ as: "gpp", expr: "gp / net * 100", label: "% กำไร", unit: "pct" }]),
      sb({ title: "สาขากำไรสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "branch" }], measures: [{ as: "gp", agg: "sum", field: "gp", label: "กำไร", unit: "thb" }] } }),
      ln({ title: "แบรนด์กำไรสูงสุด", viz: "kpi_top", compare: true, q: { groupBy: [{ field: "brand" }], measures: [{ as: "gp", agg: "sum", field: "gp", label: "กำไร", unit: "thb" }] } }),
      sb({ title: "% กำไรรายสาขา", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [{ as: "gp", agg: "sum", field: "gp" }, NET], derived: [{ as: "gpp", expr: "gp / net * 100", label: "% กำไร", unit: "pct" }], sort: { by: "gpp", dir: "desc" }, limit: 15 }, y: ["gpp"] }),
      ln({ title: "สินค้า: ยอดขาย vs % กำไร", viz: "scatter", q: { groupBy: [{ field: "product" }], measures: [AMT, { as: "gp", agg: "sum", field: "gp" }], derived: [{ as: "gpp", expr: "gp / amount * 100", label: "% กำไร", unit: "pct" }], limit: 60 }, y: ["amount", "gpp"] }),
      ln({ title: "สินค้ากำไรสูงสุด 15", viz: "table", span: 2, q: { groupBy: [{ field: "product" }], measures: [{ as: "gp", agg: "sum", field: "gp", label: "กำไร", unit: "thb", share: true }, AMT, QTY], derived: [{ as: "gpp", expr: "gp / amount * 100", label: "% กำไร", unit: "pct" }], sort: { by: "gp", dir: "desc" }, limit: 15 } }),
      sb({ title: "กำไรรายวัน (เทียบช่วงก่อน)", viz: "line", span: 2, compare: true, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [{ as: "gp", agg: "sum", field: "gp", label: "กำไร", unit: "thb" }], filters: [...SOLD, { field: "source", op: "eq", value: "POS" }] } }),
    ] }) },
  { id: "void", icon: "void", group: "ops", title: "ยกเลิกและคืน", description: "ยอด/จำนวนบิลยกเลิก-คืน · สาขาและพนักงานที่ยกเลิกบ่อย · แนวโน้ม · สถานะบิล", needs: ["sales_bills"], build: () => ({
    title: "ยกเลิกและคืน", widgets: [
      kpi("ยอดบิลยกเลิก/คืน", [{ as: "v", agg: "sum", field: "voided_amount", label: "ยอดยกเลิก", unit: "thb" }], undefined, "sales_bills", [{ field: "is_sale", op: "eq", value: false }]),
      kpi("จำนวนบิลยกเลิก/คืน", [BILLS], undefined, "sales_bills", [{ field: "is_sale", op: "eq", value: false }]),
      sb({ title: "สาขายกเลิกมากสุด", viz: "kpi_top", q: { groupBy: [{ field: "branch" }], measures: [BILLS], filters: [{ field: "is_sale", op: "eq", value: false }] } }),
      sb({ title: "สถานะบิล", viz: "donut", q: { groupBy: [{ field: "status" }], measures: [BILLS], filters: [] } }),
      sb({ title: "ยกเลิก/คืน รายสาขา", viz: "hbar", q: { groupBy: [{ field: "branch" }], measures: [{ as: "v", agg: "sum", field: "voided_amount", label: "ยอดยกเลิก", unit: "thb" }], filters: [{ field: "is_sale", op: "eq", value: false }], limit: 15 } }),
      sb({ title: "ยกเลิก/คืน รายพนักงาน", viz: "hbar", q: { groupBy: [{ field: "salesperson" }], measures: [BILLS], filters: [{ field: "is_sale", op: "eq", value: false }, { field: "salesperson", op: "not_null" }], limit: 15 } }),
      sb({ title: "ยกเลิก/คืน รายวัน", viz: "bar", span: 2, q: { groupBy: [{ field: "date", bucket: "day" }], measures: [BILLS], filters: [{ field: "is_sale", op: "eq", value: false }] } }),
    ] }) },
];

/** ทักษะวิเคราะห์ (ถามด่วน) — รวมจากเครื่องมือเดิม: กดแล้วส่งให้ AI ออกแบบ/วิเคราะห์ด้วยข้อมูลจริงทันที */
export const SKILLS: { group: string; needs: SrcKey[]; items: string[] }[] = [
  { group: "ยอดขาย", needs: ["sales_bills"], items: ["ทำไมยอดขายช่วงนี้ต่างจากช่วงก่อน แยกตัวขับ (บิล × บิลเฉลี่ย)", "สาขาไหนยอดตก และตกเพราะอะไร", "ทำไมบิลเฉลี่ยลด", "แนวโน้มรายวันและวันที่ผิดปกติ", "เทียบกำไรแทนยอดขาย"] },
  { group: "สาขาและแบรนด์", needs: ["sales_bills"], items: ["จัดอันดับสาขา พร้อมจุดเด่น/จุดอ่อนแต่ละสาขา", "แบรนด์ไหนโต แบรนด์ไหนหด", "สาขา × แบรนด์ ไหนควรผลักดัน"] },
  { group: "สินค้า", needs: ["sales_lines"], items: ["สินค้าขายดี 10 อันดับ และเทียบช่วงก่อน", "สินค้าที่ขายตกแรงที่สุด", "หมวดไหนทำกำไร/ยอดดีที่สุด"] },
  { group: "พนักงาน", needs: ["sales_bills"], items: ["พนักงานคนไหนเก่ง/ต้องพัฒนา (บิลเฉลี่ย ชิ้นต่อบิล ส่วนลด)", "ใครให้ส่วนลดสูงผิดปกติ"] },
  { group: "ช่องทางและเวลา", needs: ["sales_bills"], items: ["ช่วงเวลา/วันไหนขายดี ควรวางคนอย่างไร", "สัดส่วนวิธีจ่ายและช่องทาง เปลี่ยนไปไหม"] },
  { group: "สต๊อก", needs: ["stock"], items: ["สินค้าที่ต้องเติมด่วนรายสาขา", "ของค้างไม่เคลื่อนไหว มูลค่าเท่าไร ควรโอนไปไหน"] },
  { group: "ลูกค้า", needs: ["customers"], items: ["กลุ่มลูกค้าไหนควรดูแล/ดึงกลับ", "ลูกค้าซื้อซ้ำกี่ % และแบรนด์ไหนลูกค้าภักดี"] },
];
