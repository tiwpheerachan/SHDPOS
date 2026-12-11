// =====================================================================
// วัดเวลาชีตใหญ่ (ไม่ต่อฐานข้อมูล) — สร้างตารางสังเคราะห์ N ช่อง แล้วจับเวลาทางเดียวกับเซิร์ฟเวอร์/หน้าเว็บ
//   รัน: npx tsx scripts/bench-sheet-big.ts [cells=300000] [cols=15]
// =====================================================================
import { sanitizeWorkbook, sheetFromTable, type Workbook } from "../src/lib/sheets/model";
import { decodeTable, wbHash } from "../src/lib/sheets/table-payload";
import { applyOps, diffToOps, integrate, stableJson, type Op } from "../src/lib/sheets/collab-ops";
import { diffWorkbooks, type AnyWb } from "../src/lib/sheets/history";
import { setCells } from "../src/lib/sheets/ops";

const N = Number(process.argv[2] || 300_000), C = Number(process.argv[3] || 15);
const R = Math.ceil(N / C);
const t = (label: string, fn: () => unknown) => { const a = performance.now(); const r = fn(); console.log(`${label.padEnd(34)} ${(performance.now() - a).toFixed(0).padStart(6)} ms`); return r; };
const columns = Array.from({ length: C }, (_, j) => ({ key: `c${j}`, label: j === 0 ? "เลขบิล" : j === 1 ? "วันที่" : j % 3 === 0 ? `ยอด ${j}` : `ข้อความ ${j}` }));
const rows = Array.from({ length: R }, (_, i) => columns.map((_, j) => (j === 0 ? `INV${100000 + i}` : j === 1 ? `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}` : j % 3 === 0 ? (i * 7 + j) % 10007 : `สินค้า ${i % 997} รุ่น ${j}`)));
console.log(`rows ${R} × cols ${C} = ${R * C} cells`);
const payload = { v: 2, columns, rows };
const json = t("JSON.stringify payload", () => JSON.stringify(payload)) as string;
console.log(`payload ${(json.length / 1e6).toFixed(1)} MB`);
const dec = t("decodeTable", () => decodeTable(JSON.parse(json))) as ReturnType<typeof decodeTable>;
const sheet = t("sheetFromTable", () => sheetFromTable("S", dec.cols, dec.rows, dec.refs)) as ReturnType<typeof sheetFromTable>;
console.log(`cells ${Object.keys(sheet.cells).length}`);
const san = t("sanitizeWorkbook", () => sanitizeWorkbook({ sheets: [sheet] })) as ReturnType<typeof sanitizeWorkbook>;
const wb = san.wb;
const s = t("JSON.stringify wb", () => JSON.stringify(wb)) as string;
console.log(`wb json ${(s.length / 1e6).toFixed(1)} MB`);
t("JSON.parse wb", () => JSON.parse(s));
t("wbHash", () => wbHash(wb));
t("stableJson wb", () => stableJson(wb));
const one: Op[] = [{ t: "cell", s: "S", a: "C5", v: { v: "edited" } }];
const many: Op[] = Array.from({ length: 1000 }, (_, i) => ({ t: "cell", s: "S", a: `D${i + 2}`, v: { v: i } }) as Op);
const r1 = t("integrate 1 op", () => integrate(wb, [], one)) as ReturnType<typeof integrate>;
t("integrate 1000 ops (paste)", () => integrate(wb, [], many));
t("applyOps 1000 ops", () => applyOps(wb, many));
t("diffWorkbooks 1 change", () => diffWorkbooks(wb as unknown as AnyWb, r1.wb as unknown as AnyWb));
t("sanitize after edit", () => sanitizeWorkbook(r1.wb));
const next = setCells(wb, 0, { C5: { v: "x" } });
t("diffToOps (client, 1 edit)", () => diffToOps(wb, next));
t("setCells 1 cell (client)", () => setCells(wb, 0, { C6: { v: "y" } }));
const mu = process.memoryUsage(); console.log(`heap ${(mu.heapUsed / 1e6).toFixed(0)} MB rss ${(mu.rss / 1e6).toFixed(0)} MB`);
void ({} as Workbook);
