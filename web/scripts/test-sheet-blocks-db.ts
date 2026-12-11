// =====================================================================
// ทดสอบชีตแบบก้อนแถว (0167) + เพดานช่อง (0166) กับฐานข้อมูลจริง "ขนาดเล็กเท่านั้น" (≤ 2,000 ช่อง · ชีต [TEST] ลบทิ้งตอนจบ)
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-sheet-blocks-db.ts   (เซิร์ฟเวอร์ dev ที่ BASE · ค่าเริ่ม :3100)
//   ไฟล์เล็กปกติเก็บแบบ inline (เกณฑ์ก้อน 50,000 ช่อง) — สคริปต์นี้สร้าง/แปลงเป็นก้อนตรง ๆ ด้วยตัวเขียนจริง (lib/server/sheet-blocks)
//   ① สร้างแบบก้อน → GET ?id / state = ข้อมูลเดิม  ② แก้ผ่าน /ops = เขียน 1 ก้อน · แทรกแถว · ประวัติ/ย้อน/กู้คืน  ③ inline → ก้อน
//   ④ เพดาน: ตั้งเพดานรายไฟล์ (set_limit) → คำสั่งที่เพิ่มช่องเกิน = 413 cell_limit · ลบช่องได้  ⑤ ทำสำเนา
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { convertToBlocks, createBlockSheet } from "../src/lib/server/sheet-blocks";
import { sanitizeWorkbook, addr, type Workbook } from "../src/lib/sheets/model";
import { applyOps, type Op } from "../src/lib/sheets/collab-ops";
import { stable } from "../src/lib/sheets/history";

const BASE = process.env.BASE || "http://localhost:3100";
const EMAIL = (process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS || "").split(",")[0].trim().toLowerCase();
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const cookie = `${SSO_COOKIE}=${signSession({ email: EMAIL, union_id: `blk-${EMAIL}`, name: "Blocks test" } as never).value}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
let fails = 0;
const ok = (c: boolean, m: string, x?: unknown) => { if (c) console.log(`  ✓ ${m}`); else { fails++; console.error(`  ✕ ${m}`, x === undefined ? "" : JSON.stringify(x).slice(0, 300)); } };
const post = async (path: string, body: unknown) => { const r = await fetch(`${BASE}${path}`, { method: "POST", headers: { cookie, origin: BASE, "content-type": "application/json" }, body: JSON.stringify(body) }); return { s: r.status, j: (await r.json().catch(() => ({}))) as J }; };
const get = async (path: string) => { const r = await fetch(`${BASE}${path}`, { headers: { cookie } }); return { s: r.status, j: (await r.json().catch(() => ({}))) as J }; };
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
const made: string[] = [];

function smallWb(rows: number): Workbook {
  const cells: Record<string, unknown> = {};
  for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++) cells[addr(r, c)] = r === 0 ? { v: `H${c}` } : c === 2 ? { v: null, f: `B${r + 1}*2` } : { v: c ? r : `row ${r}` };
  return sanitizeWorkbook({ sheets: [{ name: "Data", cells, rows: rows + 20, cols: 5 }, { name: "Other", cells: { A1: { v: "x" } } }] }).wb;
}

(async () => {
  try {
    // ① สร้างแบบก้อน (300 แถว × 3 = 900 ช่อง → ก้อนละ 500 แถว... ใช้ 260 แถว ให้หลายก้อนด้วยแถวไกล)
    const wb0 = smallWb(260);
    wb0.sheets[0].cells["A1210"] = { v: "far" }; // ก้อนที่ 2 (แถว 1210 / 500)
    const base = sanitizeWorkbook(wb0).wb;
    const cells0 = base.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0);
    ok(cells0 <= 2000, `ชีตทดสอบ ${cells0} ช่อง (≤ 2,000)`);
    const sv = await createBlockSheet(sb, { id: null, title: "[TEST] blocks", ownerKey: EMAIL, ownerEmail: EMAIL, ownerName: "Blocks test", source: null, wb: base, cells: cells0, eventKind: "created", eventDetail: { test: true }, reason: "create", versionDetail: null });
    const id = sv.id; made.push(id);
    const row = await sb.from("app_sheets").select("storage,block_rows,cell_count,data").eq("id", id).single();
    ok(row.data?.storage === "blocks" && !!row.data?.data?._blk, "สร้างเป็น blocks + data เป็นคุณสมบัติ", row.data?.storage);
    const nb = await sb.from("app_sheet_blocks").select("sheet_key,block_no,version").eq("sheet_id", id);
    ok((nb.data ?? []).length === 3, `ก้อนเริ่มต้น 3 ก้อน (${(nb.data ?? []).length})`);
    const g = await get(`/api/admin/sheets?id=${id}`);
    ok(g.s === 200 && same(g.j.sheet.data, base), "GET ?id ประกอบ = ข้อมูลเดิม", g.s);
    ok(g.j.sheet.limit?.kind === "default" && g.j.sheet.limit?.limit === 200000, "เพดานไฟล์ทั่วไป 200,000", g.j.sheet.limit);
    const st = await get(`/api/admin/sheets/ops?id=${id}&kind=state`);
    ok(st.s === 200 && same(st.j.data, base), "ops state ประกอบ = ข้อมูลเดิม");

    // ② แก้ผ่าน /ops
    let seq = st.j.seq, truth: Workbook = base;
    const send = async (ops: Op[]) => { const r = await post("/api/admin/sheets/ops", { action: "ops", id, client_id: "blktest1", batch_id: `b${Math.random().toString(36).slice(2, 10)}`, base_seq: seq, ops }); if (r.s === 200) { seq = r.j.seq; truth = sanitizeWorkbook(applyOps(truth, ops)).wb; } return r; };
    let r = await send([{ t: "cell", s: "Data", a: "B5", v: { v: 777 } }]);
    ok(r.s === 200 && r.j.version === 2, "แก้ 1 ช่อง → เวอร์ชัน 2", r.j);
    const v2 = await sb.from("app_sheet_blocks").select("block_no").eq("sheet_id", id).eq("version", 2);
    ok((v2.data ?? []).length === 1 && v2.data![0].block_no === 0, "เขียนแค่ 1 ก้อน (ก้อน 0)", v2.data);
    r = await send([{ t: "rows", s: "Data", at: 3, n: 2 }]);
    ok(r.s === 200, "แทรก 2 แถว", r.j);
    r = await send([{ t: "sheet_rename", from: "Other", to: "Renamed" }]);
    ok(r.s === 200, "เปลี่ยนชื่อชีต", r.j);
    r = await send([{ t: "cell", s: "Renamed", a: "B2", v: { v: "y" } }]);
    ok(r.s === 200, "แก้ชีตที่เปลี่ยนชื่อ", r.j);
    const st2 = await get(`/api/admin/sheets/ops?id=${id}&kind=state`);
    ok(same(st2.j.data, truth), "ข้อมูลหลังแก้ (state) = จำลองในเครื่อง");
    const vrow = await sb.from("app_sheet_versions").select("version,data,patch").eq("sheet_id", id).order("version");
    ok((vrow.data ?? []).every((v) => v.version === 1 || (v.patch === null && v.data?._blk)), "ทุกเวอร์ชันหลังสร้างเก็บแค่คุณสมบัติ (ไม่มีภาพเต็ม)");
    // ประวัติ: ย้อนการบันทึกเวอร์ชัน 2 · กู้คืนเป็นเวอร์ชัน 1
    r = await post("/api/admin/sheets", { action: "revert_version", id, version: 2, mode: "force" });
    ok(r.s === 200 && r.j.ok, "ย้อนการบันทึกครั้งที่ 2", r.j);
    r = await post("/api/admin/sheets", { action: "restore_version", id, version: 1 });
    ok(r.s === 200 && r.j.ok, "กู้คืนเป็นเวอร์ชัน 1", r.j);
    const g2 = await get(`/api/admin/sheets?id=${id}`);
    ok(same(g2.j.sheet.data, base), "หลังกู้คืน = ข้อมูลเวอร์ชัน 1 ทุกช่อง");
    const hist = await get(`/api/admin/sheets?kind=changes&id=${id}&version=2`);
    ok(hist.s === 200 && hist.j.changes?.some((x: J) => x.cell === "B5"), "รายช่องที่เปลี่ยนของเวอร์ชัน 2 ยังดูได้", hist.j);

    // ④ เพดาน: ตั้ง 1,000 ช่อง แล้วเพิ่มช่องเกิน
    const cur = g2.j.sheet.data as Workbook; const n = cur.sheets.reduce((a, s) => a + Object.keys(s.cells).length, 0);
    r = await post("/api/admin/sheets", { action: "set_limit", id, limit: 1000 });
    ok(r.s === 200 && r.j.limit?.kind === "custom" && r.j.limit?.limit === 1000, "ตั้งเพดานรายไฟล์ 1,000 (sheet.limit_manage)", r.j);
    const st3 = await get(`/api/admin/sheets/ops?id=${id}&kind=state`); seq = st3.j.seq; truth = st3.j.data;
    const many: Op[] = Array.from({ length: 1001 - n + 5 }, (_, i) => ({ t: "cell", s: "Data", a: addr(300 + i, 4), v: { v: i } }));
    r = await send(many);
    ok(r.s === 413 && r.j.code === "cell_limit" && r.j.limit === 1000 && /แจ้ง/.test(r.j.msg?.th ?? ""), `เพิ่มช่องเกินเพดาน → 413 cell_limit (${r.j.msg?.th ?? r.s})`, r.j);
    r = await send([{ t: "cell", s: "Data", a: "A2", v: null }]);
    ok(r.s === 200, "ลบช่อง (ไม่เพิ่มช่อง) ทำได้", r.j);
    r = await post("/api/admin/sheets", { action: "set_limit", id, limit: 10 });
    ok(r.s === 400, "เพดานต่ำกว่า 1,000 = ปฏิเสธ", r.j);
    r = await post("/api/admin/sheets", { action: "set_limit", id, limit: null });
    ok(r.s === 200 && r.j.limit?.kind === "default", "กลับไปใช้ค่าเริ่ม", r.j);

    // ⑤ ทำสำเนา (เล็ก → inline)
    r = await post("/api/admin/sheets", { action: "duplicate", id });
    if (r.j.id) made.push(r.j.id);
    const dup = await get(`/api/admin/sheets?id=${r.j.id}`);
    ok(r.s === 200 && same(dup.j.sheet?.data, (await get(`/api/admin/sheets?id=${id}`)).j.sheet.data) && dup.j.sheet.storage === "inline", "ทำสำเนา = ข้อมูลเดียวกัน (inline)", r.j);

    // ③ inline → ก้อน
    const c2 = await post("/api/admin/sheets", { action: "create", title: "[TEST] inline→blocks", data: smallWb(40) });
    ok(c2.s === 200, "สร้างไฟล์ inline", c2.j); made.push(c2.j.id);
    const before = (await get(`/api/admin/sheets?id=${c2.j.id}`)).j.sheet.data;
    ok(await convertToBlocks(sb, c2.j.id, 1, before), "แปลงเป็นก้อน");
    ok(!(await convertToBlocks(sb, c2.j.id, 1, before)), "แปลงซ้ำ = false (ไม่ใช่ inline แล้ว)");
    const after = await get(`/api/admin/sheets?id=${c2.j.id}`);
    ok(after.j.sheet.storage === "blocks" && same(after.j.sheet.data, before), "หลังแปลง ข้อมูลเท่าเดิม");
    const s4 = await get(`/api/admin/sheets/ops?id=${c2.j.id}&kind=state`);
    const e4 = await post("/api/admin/sheets/ops", { action: "ops", id: c2.j.id, client_id: "blktest2", batch_id: "bconv001", base_seq: s4.j.seq, ops: [{ t: "cell", s: "Data", a: "C3", v: { v: 5 } }] });
    ok(e4.s === 200 && e4.j.version === 2, "แก้หลังแปลง → บันทึกแบบก้อน", e4.j);
    const s5 = await sb.from("app_sheets").select("data,cell_count").eq("id", c2.j.id).single();
    ok(!!s5.data?.data?._blk && !s5.data?.data?.sheets?.[0]?.cells?.C3, "data ยังเป็นคุณสมบัติ (ช่องอยู่ในก้อน)");

    // ⑥ เพดานตอนสร้าง: ไฟล์นำเข้า 201,000 ช่อง → 413 หลังทำความสะอาด ก่อนเขียนฐานข้อมูล (ไม่มีอะไรถูกบันทึก)
    const bigCells: Record<string, unknown> = {};
    for (let i = 0; i < 201_000; i++) bigCells[addr(Math.floor(i / 10), i % 10)] = { v: 1 };
    const big = await post("/api/admin/sheets", { action: "create", title: "[TEST] too big", imported: true, source: "/admin/sales", data: { sheets: [{ name: "S", cells: bigCells }] } });
    ok(big.s === 413 && big.j.code === "cell_limit" && big.j.limit === 200000 && big.j.kind === "default", "นำเข้าเกิน 200,000 (แม้ source อ้างรายงาน) → 413 ไม่บันทึก", big.j);
    const none = await sb.from("app_sheets").select("id", { count: "exact", head: true }).eq("title", "[TEST] too big");
    ok((none.count ?? 0) === 0, "ไม่มีไฟล์เกินเพดานถูกสร้าง");
  } catch (e) { fails++; console.error("✕", e instanceof Error ? e.stack : e); }
  finally {
    for (const id of made) await sb.from("app_sheets").delete().eq("id", id).like("title", "[TEST]%");
    const left = await sb.from("app_sheets").select("id", { count: "exact", head: true }).like("title", "[TEST] %").in("id", made.length ? made : ["00000000-0000-0000-0000-000000000000"]);
    const lb = await sb.from("app_sheet_blocks").select("sheet_id", { count: "exact", head: true }).in("sheet_id", made.length ? made : ["00000000-0000-0000-0000-000000000000"]);
    console.log(`ลบชีตทดสอบ ${made.length} · เหลือ ${left.count ?? 0} · ก้อนค้าง ${lb.count ?? 0}`);
    if (fails) { console.error(`✕ ไม่ผ่าน ${fails} ข้อ`); process.exit(1); }
    console.log("✓ ผ่านทั้งหมด");
  }
})();
