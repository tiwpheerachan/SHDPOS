// ดาวน์โหลดตารางตั้งราคาเป็น .xlsx ให้หน้าตาเหมือนที่เห็นบนเว็บ — หัวสีเข้ม = ดูอย่างเดียว · หัวม่วง/ช่องเหลือง = ช่องที่กรอก
//   หัวคอลัมน์ช่องกรอกตรงกับเทมเพลตนำเข้า → แก้ในไฟล์แล้วนำเข้ากลับได้ทันที
export type XCol = { label: string; w: number; edit?: boolean; num?: boolean };
export async function downloadSheetXlsx(fileName: string, sheetName: string, title: string, cols: XCol[], rows: (string | number | null)[][]) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook(); wb.creator = "SHD POS";
  const ws = wb.addWorksheet(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1", { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  ws.addRow([title]); ws.mergeCells(1, 1, 1, cols.length);
  ws.getRow(1).font = { bold: true, color: { argb: "FF7950D8" } }; ws.getRow(1).height = 22;
  ws.addRow(cols.map((c) => c.label));
  const hr = ws.getRow(2); hr.font = { bold: true, color: { argb: "FFFFFFFF" } }; hr.height = 28;
  cols.forEach((c, i) => {
    const cell = ws.getCell(2, i + 1);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.edit ? "FF7950D8" : "FF132436" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    ws.getColumn(i + 1).width = Math.max(8, Math.round(c.w / 7));
    if (c.num) ws.getColumn(i + 1).numFmt = "#,##0.00";
  });
  for (const r of rows) ws.addRow(r.map((v, i) => (cols[i]?.num && v !== "" && v != null && !Number.isNaN(Number(v)) ? Number(v) : v ?? "")));
  for (let r = 3; r <= rows.length + 2; r++) cols.forEach((c, i) => { if (c.edit) ws.getCell(r, i + 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF8DC" } }; });
  ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: cols.length } };
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = fileName; a.click(); URL.revokeObjectURL(url);
}
export const safeFile = (s: string) => s.replace(/[\\/?*[\]:"<>|]/g, " ").replace(/\s+/g, "_").slice(0, 100);
