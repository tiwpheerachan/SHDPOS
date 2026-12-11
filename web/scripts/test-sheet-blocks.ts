// =====================================================================
// ทดสอบชีตแบบก้อนแถว (lib/sheets/blocks · 0167) ในหน่วยความจำ — ไม่แตะฐานข้อมูล (ชีตใหญ่ทดสอบที่นี่เท่านั้น)
//   รัน: npx tsx scripts/test-sheet-blocks.ts
//   ① แบ่ง → ประกอบ = เดิมทุกช่อง (ชีตใหญ่ 60,000+ ช่อง หลายชีต)
//   ② จำลองฐานข้อมูลแบบเพิ่มอย่างเดียว + ทุกเวอร์ชัน: สุ่มคำสั่ง (ช่อง/แทรก-ลบแถว-คอลัมน์/เพิ่ม-ลบ-เปลี่ยนชื่อ-ย้ายชีต/คุณสมบัติ)
//      ผ่าน integrate + diffWorkbooks + planCommit ตัวจริง → ประกอบเวอร์ชันปัจจุบัน + ทุกเวอร์ชันย้อนหลัง = ตรงกับสมุดงานจริงทุกครั้ง
//   ③ แก้ 1 ช่องในชีตใหญ่ = เขียน 1 ก้อน (ขนาดเล็ก) ไม่ใช่ทั้งไฟล์
// =====================================================================
import { assemble, blockRowsFor, blocksBytes, isMeta, planCommit, splitWorkbook, type BlkWb, type Block, type MetaWb } from "../src/lib/sheets/blocks";
import { diffWorkbooks, stable, type AnyWb } from "../src/lib/sheets/history";
import { integrate, type Op } from "../src/lib/sheets/collab-ops";
import { addr, sanitizeWorkbook, type Workbook } from "../src/lib/sheets/model";

let fails = 0;
const ok = (c: boolean, msg: string) => { if (c) console.log(`  ✓ ${msg}`); else { fails++; console.error(`  ✕ ${msg}`); } };
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const ri = (n: number) => Math.floor(rnd() * n);

function bigWb(rows: number, cols: number): Workbook {
  const mk = (name: string, nr: number) => {
    const cells: Record<string, { v: unknown; f?: string }> = {};
    for (let c = 0; c < cols; c++) cells[addr(0, c)] = { v: `H${c}` };
    for (let r = 1; r < nr; r++) for (let c = 0; c < cols; c++) cells[addr(r, c)] = c === cols - 1 ? { v: null, f: `A${r + 1}*2` } : { v: c % 2 ? r * c : `t${r}-${c}` };
    return { name, cells, rows: nr + 20, cols: cols + 2, colWidths: { 0: 120 } };
  };
  return sanitizeWorkbook({ sheets: [mk("Data", rows), mk("Small", 40)], names: [{ name: "x", ref: "Data!A1:B2" }] }).wb;
}

// ── จำลองฐานข้อมูล (ตรงกับ 0167): ก้อนเพิ่มอย่างเดียว + คุณสมบัติรายเวอร์ชัน ──
class FakeDb {
  blocks = new Map<string, { v: number; cells: Block["cells"] }[]>();
  metaAt = new Map<number, MetaWb>();
  version = 1; written = 0; writtenBytes = 0;
  put(v: number, bl: Block[]) { for (const b of bl) { const k = `${b.k}|${b.b}`; const a = this.blocks.get(k) ?? []; a.push({ v, cells: b.cells }); this.blocks.set(k, a); this.written++; } this.writtenBytes += blocksBytes(bl); }
  /** = pos_sheet_block_index + pos_sheet_blocks_get + assemble */
  load(upto?: number): Workbook {
    const n = upto ?? this.version;
    const meta = this.metaAt.get(n)!;
    const pick: { k: string; cells: Block["cells"] }[] = [];
    for (const [key, arr] of [...this.blocks].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      let best: { v: number; cells: Block["cells"] } | null = null;
      for (const x of arr) if (x.v <= n && (!best || x.v > best.v)) best = x;
      if (best) pick.push({ k: key.split("|")[0], cells: best.cells });
    }
    return assemble(meta, pick) as unknown as Workbook;
  }
}
const same = (a: unknown, b: unknown) => stable(a) === stable(b);

// ① แบ่ง → ประกอบ
const base = bigWb(6_000, 10); // ~60,000 ช่อง (เกินเกณฑ์ก้อน 50,000)
const nCells = base.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0);
const sp = splitWorkbook(base as unknown as BlkWb);
ok(nCells > 50_000, `ชีตทดสอบ ${nCells.toLocaleString()} ช่อง`);
ok(sp.rows === blockRowsFor(base as unknown as BlkWb) && sp.rows === 500, `แถวต่อก้อน = ${sp.rows}`);
ok(isMeta(sp.meta) && sp.meta.sheets.every((s) => Object.keys(s.cells).length === 0), "meta ไม่มีช่อง");
ok(same(assemble(sp.meta, sp.blocks), base), "ประกอบกลับ = เดิมทุกช่อง/คุณสมบัติ");
ok(JSON.stringify(sp.meta).length < 2000, `meta เล็ก (${JSON.stringify(sp.meta).length} ไบต์)`);

// ② จำลองการแก้ต่อเนื่อง
const db = new FakeDb();
db.metaAt.set(1, sp.meta); db.put(1, sp.blocks);
let truth: Workbook = base;
const history = new Map<number, Workbook>([[1, base]]);
const names = () => truth.sheets.map((s) => s.name);
function randomOp(): Op {
  const s = names()[ri(names().length)];
  const k = ri(100);
  if (k < 60) return { t: "cell", s, a: addr(ri(6_500), ri(12)), v: ri(5) === 0 ? null : { v: ri(1000) } };
  if (k < 68) return { t: "rows", s, at: ri(6_000), n: ri(2) ? 1 + ri(3) : -(1 + ri(3)) };
  if (k < 72) return { t: "cols", s, at: ri(10), n: ri(2) ? 1 : -1 };
  if (k < 77) return { t: "props", s, k: "colWidths", v: { [ri(5)]: 40 + ri(200) } };
  if (k < 82 && names().length < 5) return { t: "sheet_add", name: `N${ri(1e6)}`, sheet: { name: "x", cells: { A1: { v: ri(9) }, C1200: { v: "far" } } } as never };
  if (k < 85 && names().length > 1) return { t: "sheet_del", name: s };
  if (k < 90) return { t: "sheet_rename", from: s, to: `R${ri(1e6)}` };
  if (k < 93) return { t: "sheet_move", name: s, to: ri(names().length) };
  if (k < 96) return { t: "wb", k: "names", v: [{ name: `n${ri(99)}`, ref: "A1:A2" }] };
  // ชุดช่องหลายช่อง (หลายก้อน)
  return { t: "cell", s, a: addr(ri(200), ri(5)), v: { v: "bulk" } };
}
let steps = 0, singleCellBytes = 0, singleCellBlocks = 0, singles = 0;
for (let i = 0; i < 160; i++) {
  const ops: Op[] = [];
  const op = randomOp(); ops.push(op);
  if (op.t === "cell" && ri(3) === 0) for (let j = 0; j < 30; j++) ops.push({ t: "cell", s: op.s, a: addr(ri(6_500), ri(10)), v: { v: j } });
  if (ops.length > 1 && ops.some((x) => x.t !== "cell")) ops.splice(1);
  const r = integrate(truth, [], ops);
  if (!r.applied.length) continue;
  const next = sanitizeWorkbook(r.wb).wb;
  const d = diffWorkbooks(truth as unknown as AnyWb, next as unknown as AnyWb);
  if (d.empty) continue;
  const meta = db.metaAt.get(db.version)!;
  const plan = planCommit(meta, next as unknown as BlkWb, d.patch);
  db.version++; db.metaAt.set(db.version, plan.meta);
  const before = db.writtenBytes;
  db.put(db.version, plan.blocks);
  if (ops.length === 1 && op.t === "cell") { singles++; singleCellBlocks += plan.blocks.length; singleCellBytes += db.writtenBytes - before; }
  truth = next; history.set(db.version, next); steps++;
  // ตรวจทุก 10 ขั้น (ประกอบทั้งไฟล์ช้า)
  if (i % 10 === 0 && !same(db.load(), truth)) { ok(false, `ขั้นที่ ${i}: ประกอบปัจจุบันไม่ตรง (op ${JSON.stringify(op).slice(0, 120)})`); break; }
}
ok(steps > 100, `จำลองบันทึก ${steps} เวอร์ชัน`);
ok(same(db.load(), truth), "ประกอบเวอร์ชันปัจจุบัน = สมุดงานจริง");
let allHist = true;
for (const [v, wb] of history) if (v % 7 === 0 || v === 1 || v === db.version) { if (!same(db.load(v), wb)) { allHist = false; console.error(`    เวอร์ชัน ${v} ไม่ตรง`); } }
ok(allHist, "ประกอบเวอร์ชันย้อนหลัง (สุ่มตรวจ) = ตรงทุกเวอร์ชัน");

// ③ แก้ 1 ช่อง = 1 ก้อนเล็ก
const fullBytes = JSON.stringify(truth).length;
ok(singles > 20 && singleCellBlocks / singles <= 1.0001, `แก้ช่องเดียว ${singles} ครั้ง: เฉลี่ย ${(singleCellBlocks / singles).toFixed(2)} ก้อน/ครั้ง`);
ok(singleCellBytes / singles < fullBytes / 20, `แก้ช่องเดียวเขียนเฉลี่ย ${Math.round(singleCellBytes / singles / 1024)} KB (ทั้งไฟล์ ${Math.round(fullBytes / 1024)} KB)`);

// ④ planCommit ปฏิเสธ patch ที่ไม่ตรงกับสมุดงาน
let threw = false;
try { planCommit(db.metaAt.get(db.version)!, { sheets: [{ name: "zzz", cells: {} }] }, { s: [{ n: "other", from: null }] }); } catch { threw = true; }
ok(threw, "patch ไม่ตรงชื่อชีต → ปฏิเสธ (ไม่เขียนผิดก้อน)");

if (fails) { console.error(`\n✕ ไม่ผ่าน ${fails} ข้อ`); process.exit(1); }
console.log("\n✓ ผ่านทั้งหมด");
