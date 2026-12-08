// =====================================================================
// ทดสอบการแก้ชีตพร้อมกัน (lib/sheets/collab-ops) — จำลองเซิร์ฟเวอร์ + ลูกข่าย 2–3 เครื่อง เครือข่ายช้า/สลับลำดับ
//   รัน: npx tsx scripts/test-sheet-collab.ts
//   ① ช่องเดียวกัน → คนหลังชนะ + แจ้งชน  ② คนละช่อง  ③ แทรกแถวขณะอีกคนแก้ด้านล่าง  ④ ลบแถวที่อีกคนกำลังแก้
//   ⑤ เปลี่ยนชื่อชีตขณะแก้ + สูตรอ้างข้ามชีต  ⑥ สุ่ม 3 เครื่อง × หลายร้อยคำสั่ง (รวมแทรก/ลบแถว-คอลัมน์) → ทุกเครื่องได้ข้อมูลเท่ากัน
// =====================================================================
import { CollabDoc, integrate, sanitizeOp, stableJson, applyOps, diffToOps, type LogEntry, type Op, type CollabConflict } from "../src/lib/sheets/collab-ops";
import { sanitizeWorkbook, addr, type Workbook, type Cell } from "../src/lib/sheets/model";

let fails = 0;
const ok = (c: boolean, msg: string) => { if (c) console.log(`  ✓ ${msg}`); else { fails++; console.error(`  ✕ ${msg}`); } };

class Server {
  wb: Workbook; seq = 0; version = 1; log: LogEntry[] = []; normDiffs = 0;
  constructor(wb: Workbook) { this.wb = wb; }
  submit(client_id: string, b: { batch_id: string; base_seq: number; ops: Op[] }, by: string) {
    const dup = this.log.find((e) => e.client_id === client_id && e.batch_id === b.batch_id);
    if (dup) return { entries: this.log.filter((e) => e.seq > b.base_seq), conflicts: [] as CollabConflict[] };
    const ops = b.ops.map(sanitizeOp).filter((x): x is Op => !!x);
    const concurrent = this.log.filter((e) => e.seq > b.base_seq);
    const r = integrate(this.wb, concurrent, ops);
    if (!r.applied.length) return { entries: concurrent, noop: true, conflicts: r.conflicts };
    const clean = sanitizeWorkbook(r.wb).wb;
    const resync = stableJson(clean) !== stableJson(r.wb);
    if (resync) this.normDiffs++;
    this.wb = clean; this.seq++; this.version++;
    this.log.push({ seq: this.seq, client_id, batch_id: b.batch_id, ops: r.applied, version: this.version, by_name: by, ...(resync ? { resync } : {}) });
    return { entries: this.log.filter((e) => e.seq > b.base_seq), conflicts: r.conflicts };
  }
  pull(since: number) { return this.log.filter((e) => e.seq > since); }
}
type Msg = { batch_id: string; entries: LogEntry[]; noop?: boolean; conflicts: CollabConflict[] };
class Client {
  doc: CollabDoc; inbox: Msg[] = []; conflicts: CollabConflict[] = [];
  constructor(public id: string, public srv: Server) { this.doc = new CollabDoc(id, srv.wb, srv.seq, srv.version); }
  edit(s: string, a: string, v: Cell | null) { const cur = this.doc.view().sheets.find((x) => x.name === s)?.cells[a] ?? null; this.doc.local([{ t: "cell", s, a, v, b: cur }]); }
  structural(op: Op) { this.doc.local([op]); }
  send() { const b = this.doc.take(); if (!b) return; const r = this.srv.submit(this.id, b, this.id); this.inbox.push({ batch_id: b.batch_id, ...r }); }
  deliver() { const m = this.inbox.shift(); if (!m) return; this.doc.receive(m.entries); if (m.noop) this.doc.ackNoop(m.batch_id); this.conflicts.push(...m.conflicts); this.resync(); }
  pull() { this.doc.receive(this.srv.pull(this.doc.seq)); this.resync(); }
  resync() { if (this.doc.needResync) this.doc.reset(this.srv.wb, this.srv.seq, this.srv.version); }
  settled() { return !this.doc.inflight && !this.doc.queue.length && !this.inbox.length; }
}
const settle = (cs: Client[]) => { for (let i = 0; i < 200 && cs.some((c) => !c.settled()); i++) for (const c of cs) { c.send(); c.deliver(); c.pull(); } cs.forEach((c) => c.pull()); };
const same = (cs: Client[], srv: Server) => cs.every((c) => stableJson(c.doc.view()) === stableJson(srv.wb));
const base = (): Workbook => {
  const cells: Record<string, Cell> = {};
  for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) cells[addr(r, c)] = { v: `r${r}c${c}` };
  cells["E1"] = { v: null, f: "SUM(F1:F12)" };
  return sanitizeWorkbook({ sheets: [{ name: "Sheet1", cells }, { name: "สรุป", cells: { A1: { v: null, f: "Sheet1!A5" } } }] }).wb;
};
const val = (wb: Workbook, s: string, a: string) => wb.sheets.find((x) => x.name === s)?.cells[a];

console.log("① ช่องเดียวกันแก้พร้อมกัน");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv);
  A.edit("Sheet1", "B2", { v: "จากA" }); B.edit("Sheet1", "B2", { v: "จากB" });
  A.send(); B.send(); A.deliver(); B.deliver(); settle([A, B]);
  ok(same([A, B], srv), "ทุกเครื่องตรงกับเซิร์ฟเวอร์");
  ok(val(srv.wb, "Sheet1", "B2")?.v === "จากB", "คนที่ถึงเซิร์ฟเวอร์ทีหลัง (B) ชนะ");
  ok(B.conflicts.some((c) => c.kind === "cell" && c.a === "B2" && c.by === "A"), "B ได้รับแจ้งว่าชนกับ A ที่ B2");
  ok(!A.conflicts.length, "A ไม่ถูกแจ้งชน");
}
console.log("② คนละช่อง");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv), C = new Client("C", srv);
  A.edit("Sheet1", "A1", { v: 1 }); B.edit("Sheet1", "B1", { v: 2 }); C.edit("Sheet1", "C1", { v: 3 });
  A.send(); B.send(); C.send(); settle([A, B, C]);
  ok(same([A, B, C], srv), "3 เครื่องตรงกัน");
  ok(val(srv.wb, "Sheet1", "A1")?.v === 1 && val(srv.wb, "Sheet1", "B1")?.v === 2 && val(srv.wb, "Sheet1", "C1")?.v === 3, "ค่าทั้งสามช่องอยู่ครบ");
  ok(![A, B, C].some((c) => c.conflicts.length), "ไม่มีการแจ้งชน");
}
console.log("③ แทรกแถวขณะอีกคนแก้ด้านล่าง");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv);
  A.structural({ t: "rows", s: "Sheet1", at: 2, n: 2 }); // แทรก 2 แถวเหนือแถว 3
  B.edit("Sheet1", "A10", { v: "B แก้แถว 10" }); B.edit("Sheet1", "D11", { v: null, f: "A10&\"!\"" });
  A.send(); B.send(); A.deliver(); B.deliver(); settle([A, B]);
  ok(same([A, B], srv), "ทุกเครื่องตรงกัน");
  ok(val(srv.wb, "Sheet1", "A12")?.v === "B แก้แถว 10", "การแก้ของ B เลื่อนตามไปอยู่ A12");
  ok(val(srv.wb, "Sheet1", "D13")?.f === "A12&\"!\"", "สูตรที่ B พิมพ์ระหว่างนั้นเลื่อนอ้างอิงตาม (A10 → A12)");
  ok(val(srv.wb, "สรุป", "A1")?.f === "Sheet1!A7", "สูตรข้ามชีตเลื่อนตาม (Sheet1!A5 → A7)");
  ok(val(srv.wb, "Sheet1", "A3") == null && val(srv.wb, "Sheet1", "A5")?.v === "r2c0", "แถวใหม่ว่าง ข้อมูลเดิมเลื่อนลง");
}
console.log("④ ลบแถวที่อีกคนกำลังแก้ + แก้ช่องในคิวระหว่างรอคำสั่งโครงสร้าง");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv);
  A.structural({ t: "rows", s: "Sheet1", at: 4, n: -3 }); // ลบแถว 5–7
  A.edit("Sheet1", "B9", { v: "A แก้ก่อนแถวถูกลบยืนยัน" });   // แถว 9 ในมุมมองเดิม → ควรไปอยู่ B6
  B.edit("Sheet1", "C6", { v: "B แก้แถวที่ถูกลบ" }); B.edit("Sheet1", "C2", { v: "B แก้แถวบน" });
  B.send(); A.send(); B.deliver(); A.deliver(); settle([A, B]);
  ok(same([A, B], srv), "ทุกเครื่องตรงกัน");
  ok(val(srv.wb, "Sheet1", "C2")?.v === "B แก้แถวบน", "แก้แถวที่ไม่ถูกลบยังอยู่");
  ok(!JSON.stringify(srv.wb).includes("B แก้แถวที่ถูกลบ"), "แก้ในแถวที่ถูกลบหายไปตามแถว");
  ok(val(srv.wb, "Sheet1", "B6")?.v === "A แก้ก่อนแถวถูกลบยืนยัน", "การแก้ที่รอในคิวเลื่อนตามการลบของตัวเอง (B9 → B6)");
}
console.log("④b ลบแถวที่มีคนแก้ช่องค้างส่งอยู่ (คำสั่งถูกตัด + แจ้ง)");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv);
  A.structural({ t: "rows", s: "Sheet1", at: 4, n: -3 }); A.send(); A.deliver();
  B.edit("Sheet1", "C6", { v: "แก้แถวที่ถูกลบ" }); B.send(); B.deliver(); settle([A, B]);
  ok(same([A, B], srv), "ทุกเครื่องตรงกัน");
  ok(B.conflicts.some((c) => c.kind === "dropped" && c.reason === "row_deleted"), "B ได้รับแจ้ง row_deleted");
}
console.log("⑤ เปลี่ยนชื่อชีตขณะอีกคนแก้ + แทรกคอลัมน์พร้อมกัน 2 คน");
{
  const srv = new Server(base()); const A = new Client("A", srv), B = new Client("B", srv), C = new Client("C", srv);
  A.structural({ t: "sheet_rename", from: "Sheet1", to: "ข้อมูล" });
  B.edit("Sheet1", "A1", { v: "B" }); B.structural({ t: "cols", s: "Sheet1", at: 1, n: 1 });
  C.structural({ t: "cols", s: "Sheet1", at: 1, n: 1 }); C.edit("Sheet1", "D2", { v: "C" });
  A.send(); C.send(); B.send(); A.deliver(); B.deliver(); C.deliver(); settle([A, B, C]);
  ok(same([A, B, C], srv), "3 เครื่องตรงกัน");
  ok(srv.wb.sheets[0].name === "ข้อมูล" && val(srv.wb, "ข้อมูล", "A1")?.v === "B", "การแก้ของ B ไปอยู่ชีตชื่อใหม่");
  ok(val(srv.wb, "ข้อมูล", "D2")?.v === "r1c1" && val(srv.wb, "ข้อมูล", "F2")?.v === "C", "แทรกคอลัมน์ 2 ครั้ง → ข้อมูลเดิม B2 ไปอยู่ D2 · การแก้ D2 (ตำแหน่งเดิม) ของ C เลื่อนตามทั้งสองครั้งเป็น F2");
  ok(val(srv.wb, "สรุป", "A1")?.f === "'ข้อมูล'!A5", "สูตรข้ามชีตเปลี่ยนชื่อชีตตาม");
}
console.log("⑥ สุ่ม 3 เครื่อง × 600 ขั้น (แก้ช่อง/สูตร/รูปแบบ/แทรก-ลบแถว-คอลัมน์/ส่งช้า/สลับลำดับ)");
{
  let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  for (let round = 0; round < 5; round++) {
    const srv = new Server(base()); const cs = ["A", "B", "C"].map((id) => new Client(id, srv));
    for (let step = 0; step < 600; step++) {
      const c = pick(cs), x = rnd();
      const a = addr(Math.floor(rnd() * 15), Math.floor(rnd() * 6));
      if (x < 0.45) c.edit("Sheet1", a, rnd() < 0.15 ? null : rnd() < 0.2 ? { v: null, f: `${addr(Math.floor(rnd() * 12), 0)}&"x"` } : { v: `${c.id}${step}` });
      else if (x < 0.5) c.structural({ t: rnd() < 0.7 ? "rows" : "cols", s: "Sheet1", at: Math.floor(rnd() * 10), n: rnd() < 0.55 ? 1 + Math.floor(rnd() * 2) : -(1 + Math.floor(rnd() * 2)) });
      else if (x < 0.53) { const prev = c.doc.view(); const next: Workbook = { ...prev, sheets: prev.sheets.map((s, i) => (i === 0 ? { ...s, colWidths: { ...(s.colWidths ?? {}), [Math.floor(rnd() * 5)]: 60 + Math.floor(rnd() * 100) } } : s)) }; c.doc.local(diffToOps(prev, next)); }
      else if (x < 0.75) c.send();
      else if (x < 0.92) c.deliver();
      else c.pull();
    }
    settle(cs);
    ok(same(cs, srv), `รอบ ${round + 1}: 3 เครื่องตรงกับเซิร์ฟเวอร์ (seq ${srv.seq}, ชน ${cs.reduce((n, c) => n + c.conflicts.length, 0)})`);
    // ทุกเครื่องใช้ log เดิมซ้ำจากต้น → ได้ผลเท่ากัน
    const replay = srv.log.reduce((w, e) => applyOps(w, e.ops), base());
    ok(srv.normDiffs > 0 || stableJson(replay) === stableJson(srv.wb), `รอบ ${round + 1}: เล่น op-log ซ้ำจากต้นได้ผลเท่าข้อมูลในเซิร์ฟเวอร์ (ไม่ต้องโหลดใหม่ ${srv.normDiffs === 0 ? "✓" : `${srv.normDiffs} ครั้ง`})`);
  }
}
console.log(fails ? `\n✕ ไม่ผ่าน ${fails} ข้อ` : "\n✓ ผ่านทั้งหมด");
process.exit(fails ? 1 : 0);
