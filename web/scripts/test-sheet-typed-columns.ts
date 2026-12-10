// "เปิดใน Excel ของแอป" — ชนิดคอลัมน์จากรายงาน: เดาชนิด (เลขบิล/คน) · สร้างชีต · sanitize · ส่งออก .xlsx แล้วอ่านกลับ (เลขบิลยังเป็นข้อความเดิม)
//   npx tsx --tsconfig tsconfig.json scripts/test-sheet-typed-columns.ts
import ExcelJS from "exceljs";
import { detectHint, parseLooseDateTime, personRefFromKey, personRefOf, sanitizeRef } from "../src/lib/sheets/table-types";
import { sanitizeWorkbook, sheetFromTable, type Workbook } from "../src/lib/sheets/model";
import { parseTyped } from "../src/lib/sheets/typed";
import { exportXlsx } from "../src/lib/sheets/io";

let n = 0;
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องการ ${JSON.stringify(b)}`); n++; };

(async () => {
  // ── เดาชนิด ──
  eq(detectHint("เลขบิล", ["UAT-33856-261124-0009", "UAT-33856-261124-0010"]), "bill", "หัว เลขบิล + เลข POS");
  eq(detectHint("Bill no.", ["10537713", "10536635", ""]), "bill", "Bill no. + เลข Lark");
  eq(detectHint("单号", ["UAT-33856-261124-0009"]), "bill", "单号");
  eq(detectHint("บิล", [3, 12, 7]), undefined, "บิล = จำนวนบิล (ตัวเลขเล็ก) ไม่ใช่เลขบิล");
  eq(detectHint("จำนวนบิล", ["10537713"]), undefined, "หัวจำนวน ไม่ใช่เลขบิล");
  eq(detectHint("เลขบิล", ["ไม่มี", "—", "abc"]), undefined, "ค่าไม่ใช่เลขบิล");
  eq(detectHint("พนักงาน", ["Tiw - Pheerachan", "สมชาย"]), "person", "พนักงาน");
  eq(detectHint("Salesperson", ["Tiw"]), "person", "Salesperson (มีคำว่า per แต่ไม่ถูกตัด)");
  eq(detectHint("แคชเชียร์", ["มาลี"]), "person", "แคชเชียร์");
  eq(detectHint("ผู้อนุมัติ", ["หัวหน้า ก"]), "person", "ผู้อนุมัติ");
  eq(detectHint("รหัสพนักงาน", ["E001"]), undefined, "รหัสพนักงาน ไม่ใช่คน");
  eq(detectHint("ยอดขายพนักงาน", ["1,200"]), undefined, "ยอดขายพนักงาน ไม่ใช่คน");
  eq(detectHint("พนักงาน", ["12", "35"]), undefined, "ค่าตัวเลข ไม่ใช่คน");
  eq(detectHint("ลูกค้า", ["สมชาย"]), undefined, "ลูกค้า ไม่ใช่พนักงาน");
  eq(detectHint("สาขา", ["UAT"]), undefined, "สาขา ไม่ถูกเดา");

  // ── ref ──
  eq(sanitizeRef({ s: "pos", u: "868FD72A-3382-47CE-8982-73FDE3ADF876", d: "2026-12-03", junk: 1 }), { s: "pos", u: "868fd72a-3382-47ce-8982-73fde3adf876", d: "2026-12-03" }, "sanitizeRef บิล");
  eq(sanitizeRef({ s: "x", u: "not-uuid", d: "3/12/2026" }), null, "sanitizeRef ค่าผิด = null");
  eq(personRefOf("larkp:abc"), { lark: "abc" }, "larkp → lark");
  eq(personRefOf("e1", "Tiw@X.com"), { k: "tiw@x.com" }, "อีเมลมาก่อน");
  eq(personRefFromKey("emp:868fd72a-3382-47ce-8982-73fde3adf876"), { emp: "868fd72a-3382-47ce-8982-73fde3adf876" }, "emp: key");
  eq(personRefFromKey("lark:kanchaporn"), { lark: "kanchaporn" }, "lark: key");

  // ── วันที่จากรายงาน (th-TH toLocaleString) ──
  const dt = parseLooseDateTime("24/11/2569 10:23:45");
  eq(dt && { time: dt.time, day: new Date(Date.UTC(1899, 11, 30) + Math.round(dt.v * 86400000)).toISOString().slice(0, 19) }, { time: true, day: "2026-11-24T10:23:45" }, "วันที่ พ.ศ. + เวลา");
  eq(parseLooseDateTime("2026-12-09")?.time, false, "ISO วันที่");
  eq(parseLooseDateTime("ไม่ใช่วันที่"), null, "ข้อความ = null");

  // ── สร้างชีตจากตาราง (แบบรายงานคูปอง) ──
  const cols = [
    { key: "at", label: "วัน-เวลา", type: "datetime" as const }, { key: "order_no", label: "เลขบิล", type: "bill" as const },
    { key: "lark_no", label: "Bill no." }, { key: "emp", label: "พนักงาน", type: "person" as const }, { key: "cashier", label: "แคชเชียร์" },
    { key: "branch", label: "สาขา", type: "branch" as const }, { key: "disc", label: "ส่วนลด", type: "money" as const }, { key: "qty", label: "จำนวน" },
  ];
  const rows = [
    { at: "24/11/2569 10:23:45", order_no: "UAT-33856-261124-0009", lark_no: "10537713", emp: "Tiw - Pheerachan", cashier: "มาลี", branch: "UAT 33856", disc: "100.00", qty: 2 },
    { at: "25/11/2569 09:00:00", order_no: "UAT-33856-261125-0001", lark_no: "10536635", emp: "สมชาย", cashier: "มาลี", branch: "UAT 33857", disc: 50, qty: 1 },
  ];
  const refs = { order_no: [{ s: "pos", u: "868fd72a-3382-47ce-8982-73fde3adf876" }, { s: "pos" }], emp: [{ emp: "x" }, null] };
  const sh = sheetFromTable("คูปอง", cols, rows, refs);
  eq(sh.colTypes?.[1], { t: "bill" }, "คอลัมน์เลขบิล (บอกเอง)");
  eq(sh.colTypes?.[2], { t: "bill" }, "คอลัมน์ Bill no. (เดา)");
  eq(sh.colTypes?.[3], { t: "person" }, "คอลัมน์พนักงาน (บอกเอง)");
  eq(sh.colTypes?.[4], { t: "person" }, "คอลัมน์แคชเชียร์ (เดา)");
  eq(sh.colTypes?.[5], { t: "select", opts: [{ v: "UAT 33856" }, { v: "UAT 33857" }] }, "สาขา = ตัวเลือก");
  eq(sh.colTypes?.[6], { t: "money" }, "ส่วนลด = เงิน");
  eq(sh.colTypes?.[7], undefined, "จำนวน ไม่ตั้งชนิด");
  eq(sh.cells.C2, { v: "10537713" }, "เลขบิล Lark เป็นข้อความ ไม่กลายเป็นตัวเลข");
  eq(sh.cells.B2.bill, { s: "pos", u: "868fd72a-3382-47ce-8982-73fde3adf876" }, "ref บิลจากหน้าเว็บ (คำใบ้ — เซิร์ฟเวอร์ผูกใหม่)");
  eq(sh.cells.A2.fmt, "datetime", "วัน-เวลา เป็นวันที่จริง");
  eq(sh.cells.G2, { v: 100, fmt: "thb", nf: '"฿"#,##0.00' }, "เงิน");
  eq(sh.cells.D2, { v: "Tiw - Pheerachan" }, "คนที่ยังไม่จับคู่ = ข้อความ");

  // ── sanitize (บันทึก/โหลดไฟล์) ──
  sh.cells.D3 = { v: "x", ppl: [{ k: "somchai@x.com", n: "สมชาย" }] };
  sh.cells.B3 = { v: "UAT-33856-261125-0001", bill: { s: "evil" } as never };
  const { wb } = sanitizeWorkbook({ sheets: [sh] });
  const s0 = wb.sheets[0];
  eq(s0.cells.B2.bill?.s, "pos", "sanitize เก็บ ref บิล");
  eq(s0.cells.B3.bill, undefined, "sanitize ตัด ref บิลที่ผิด");
  eq(s0.cells.D3.v, "สมชาย", "ช่องคน v = ชื่อ");
  eq((s0.colTypes?.[1] as { t: string }).t, "bill", "sanitize รู้จักชนิด bill");
  const old: Workbook = { sheets: [{ name: "เก่า", cells: { A1: { v: "x" }, A2: { v: 1 } }, colTypes: { 0: "person" } }] };
  eq(sanitizeWorkbook(old).wb.sheets[0].colTypes, { 0: { t: "person" } }, "ไฟล์เก่ายังโหลดได้");

  // ── แก้ช่องเลขบิล ──
  const keep = parseTyped({ t: "bill" }, "UAT-33856-261124-0009", s0.cells.B2);
  eq("cell" in keep && keep.cell?.bill?.s, "pos", "พิมพ์เลขเดิม = ลิงก์บิลยังอยู่");
  const chg = parseTyped({ t: "bill" }, "10537713", s0.cells.B2);
  eq("cell" in chg && chg.cell, { v: "10537713" }, "เปลี่ยนเลข = ข้อความ (ไม่ผูกบิล)");

  // ── ส่งออก .xlsx แล้วอ่านกลับ: เลขบิลเป็นข้อความเดิมทุกตัว · ชื่อคนเป็นข้อความ ──
  const blob = await exportXlsx("test", wb);
  const x = new ExcelJS.Workbook();
  await x.xlsx.load(Buffer.from(await blob.arrayBuffer()) as never);
  const ws = x.worksheets[0];
  eq(ws.getCell("B2").value, "UAT-33856-261124-0009", "xlsx: เลขบิล POS");
  eq(ws.getCell("C2").value, "10537713", "xlsx: เลขบิล Lark ยังเป็นข้อความ");
  eq(ws.getCell("D3").value, "สมชาย", "xlsx: ชื่อคน");
  eq(ws.getCell("D2").value, "Tiw - Pheerachan", "xlsx: ชื่อที่ยังไม่จับคู่");
  eq(typeof (ws.getCell("B2").value as unknown), "string", "xlsx: ไม่มีลิงก์/สูตรในช่องบิล");
  console.log(`✓ sheet typed columns: ${n} checks passed`);
})().catch((e) => { console.error("✗", e instanceof Error ? e.message : e); process.exit(1); });
