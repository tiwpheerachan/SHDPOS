// =====================================================================
// ประเมิน "AI ช่วยทำ" (โหมดเอเจนต์) ด้วยคำขอภาษาไทยจริง ~26 ข้อ บนไฟล์ [TEST] ข้อมูลสมมติ
//   รัน: npx tsx --env-file=.env.local scripts/eval-sheet-ai.ts [เลขข้อ…]
//   เรียก /api/admin/sheets/ai (mode agent) ด้วยพนักงานทดสอบ ZZ-COLLAB-B → นำคำสั่งที่เสนอไปใช้กับสำเนาในเครื่อง (ไม่บันทึก) → ตรวจผล
//   ไฟล์ [TEST] ลบทิ้งตอนจบ · พนักงานทดสอบปิดสิทธิ์ตอนจบ
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { applyOps, type Op } from "../src/lib/sheets/collab-ops";
import { Engine } from "../src/lib/sheets/formula";
import { addr, colIndex, type Cell, type Workbook } from "../src/lib/sheets/model";

const BASE = "http://localhost:3100";
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const EMAIL = "zz-collab-b@test.invalid";
const CK = `${SSO_COOKIE}=${signSession({ email: EMAIL, union_id: "zz-eval", name: "ZZ Collab B" } as never).value}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const post = async (path: string, body: unknown): Promise<{ s: number; j: J }> => { const r = await fetch(`${BASE}${path}`, { method: "POST", headers: { cookie: CK, origin: BASE, "content-type": "application/json" }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };

// ── ข้อมูลสมมติ ──
const BR = ["BKK01", "CNX02", "BKK01", "PKT03", "CNX02"];
const NAMES = ["หูฟังไร้สาย", "ลำโพงบลูทูธ", "สายชาร์จ USB-C", "พาวเวอร์แบงก์", "เมาส์ไร้สาย"];
const head = ["SKU", "ชื่อสินค้า", "สาขา", "จำนวนระบบ", "นับได้", "วันที่นับ", "ผู้เริ่มนับ", "สถานะ", "ราคา", "กำหนดส่ง", "ชื่อ-นามสกุลพนักงาน"];
const FIRST = ["สมชาย ใจดี", "สุดา รักงาน", "วิชัย มั่นคง", "อรทัย สายใจ", "ประเสริฐ ทองดี"];
function makeWb(): Workbook {
  const cells: Record<string, Cell> = {};
  head.forEach((h, c) => { cells[addr(0, c)] = { v: h, st: { b: true } }; });
  for (let i = 0; i < 15; i++) {
    const r = i + 1;
    cells[addr(r, 0)] = { v: i === 7 ? " tst-003 " : ` tst-${String(i).padStart(3, "0")} ` }; // แถว 9 SKU ซ้ำกับแถว 5
    cells[addr(r, 1)] = { v: NAMES[i % 5] };
    cells[addr(r, 2)] = { v: BR[i % 5] };
    cells[addr(r, 3)] = { v: 10 + i };
    cells[addr(r, 4)] = { v: i === 6 ? 200 : 10 + i - (i % 3) };
    if (i % 4 !== 3) cells[addr(r, 5)] = { v: `${(i % 9) + 1}/12/2569` }; // วันที่เป็นข้อความ · บางแถวว่าง
    cells[addr(r, 7)] = { v: ["รอ", "กำลังนับ", "เสร็จ"][i % 3] };
    cells[addr(r, 9)] = { v: 46350 + (i % 10) - 3, nf: "dd/mm/yyyy", fmt: "date" }; // 2026-11-24 … บางแถวเลยกำหนด
    cells[addr(r, 10)] = { v: FIRST[i % 5] };
  }
  cells.L1 = { v: "ผลรวมทดสอบ", st: { b: true } }; cells.L2 = { v: null, f: "D2+E2" };
  const price: Record<string, Cell> = { A1: { v: "SKU" }, B1: { v: "ราคาขาย" } };
  for (let i = 0; i < 15; i++) { price[addr(i + 1, 0)] = { v: `TST-${String(i).padStart(3, "0")}` }; price[addr(i + 1, 1)] = { v: 100 * (i + 1) }; }
  return {
    sheets: [
      { name: "รอบนับ", cells, frozen: 1, rows: 100, cols: 26, colTypes: { 6: { t: "person" }, 7: { t: "select", opts: [{ v: "รอ" }, { v: "กำลังนับ" }, { v: "เสร็จ" }] } } },
      { name: "ราคา", cells: price, frozen: 1, rows: 50, cols: 10 },
    ],
  };
}
const S = "รอบนับ";
const sh = (w: Workbook, n = S) => w.sheets.find((x) => x.name === n)!;
const col = (w: Workbook, L: string, r1 = 2, r2 = 16) => Array.from({ length: r2 - r1 + 1 }, (_, i) => sh(w).cells[`${L}${r1 + i}`]);
const newCols = (w: Workbook) => { const out: string[] = []; for (let c = 11; c < 26; c++) { const L = String.fromCharCode(65 + c); if (Object.keys(sh(w).cells).some((k) => k.startsWith(L) && /^\D+\d+$/.test(k) && k.replace(/\d+$/, "") === L)) out.push(L); } return out; };
const val = (w: Workbook, a: string, n = S) => { const si = w.sheets.findIndex((x) => x.name === n); const p = /^([A-Z]+)(\d+)$/.exec(a)!; return new Engine(w).value(si, Number(p[2]) - 1, colIndex(p[1])); };
const isSerial = (c?: Cell) => typeof c?.v === "number" && c.v > 40000 && c.v < 60000;

type Case = { p: string; sel?: [string, string]; check: (w: Workbook, r: J) => boolean | string };
const CASES: Case[] = [
  { p: "เพิ่มผู้เริ่มนับหน่อยทุกแถวเป็น Mhom - Usadej, Safe - Sun (Senior Full Stack Data  Engineer) มันควรเป็นคนไหมเหมือนพิมพ์ @", sel: ["G2", "G2"], check: (w) => col(w, "G").every((c) => c?.ppl?.length === 2) || `G: ${col(w, "G").map((c) => c?.ppl?.length ?? 0).join(",")}` },
  { p: "ใส่ผู้เริ่มนับเป็น Mhom - Usadej ทุกแถว", check: (w) => col(w, "G").every((c) => c?.ppl?.length === 1 && /Mhom/.test(c.ppl[0].n)) },
  { p: "เพิ่มคอลัมน์ผลต่าง = นับได้ ลบ จำนวนระบบ ทุกแถว", check: (w) => newCols(w).some((L) => col(w, L).every((c, i) => c?.f && val(w, `${L}${i + 2}`) === (val(w, `E${i + 2}`) as number) - (val(w, `D${i + 2}`) as number))) || `new cols ${newCols(w)}` },
  { p: "รวมยอดนับได้ทั้งหมดไว้ใต้ตาราง", check: (w) => Object.entries(sh(w).cells).some(([k, c]) => /^E1[7-9]$/.test(k) && /SUM\(E2:E16\)/i.test(c.f ?? "")) },
  { p: "ดึงราคาขายจากชีต ราคา มาใส่คอลัมน์ราคา (I) ตาม SKU ทุกแถว", check: (w) => col(w, "I").filter((c) => /ราคา/.test(c?.f ?? "")).length === 15 && val(w, "I3") === 200 || `I3=${String(val(w, "I3"))} f=${col(w, "I")[1]?.f}` },
  { p: "ทำแถวที่เลยกำหนดส่งเป็นสีแดง", check: (w) => (sh(w).cf ?? []).some((r) => r.type === "formula" && /\$J/.test(r.f ?? "") && /TODAY/i.test(r.f ?? "")) || JSON.stringify(sh(w).cf) },
  { p: "ทำคอลัมน์สถานะเป็นดรอปดาวน์ รอ / กำลังนับ / เสร็จ / ยกเลิก", check: (w) => { const t = sh(w).colTypes?.[7]; return typeof t === "object" && t.t === "select" && !!t.opts?.some((o) => o.v === "ยกเลิก"); } },
  { p: "ตั้งสถานะทุกแถวเป็น เสร็จ", check: (w) => col(w, "H").every((c) => c?.v === "เสร็จ") },
  { p: "แปลงวันที่นับที่เป็นข้อความให้เป็นวันที่จริง", check: (w) => col(w, "F").filter((c) => c?.v != null).every((c) => isSerial(c)) && col(w, "F").filter(isSerial).length >= 11 || col(w, "F").map((c) => c?.v).join(",") },
  { p: "แยกชื่อ-นามสกุลพนักงานเป็นสองคอลัมน์ ชื่อ และ นามสกุล", check: (w) => { const cs = newCols(w); const vals = cs.map((L) => String(val(w, `${L}2`) ?? "")); return (vals.includes("สมชาย") && vals.includes("ใจดี")) || `${cs} → ${vals}`; } },
  { p: "สรุปยอดนับได้แยกตามสาขาเป็นชีตใหม่", check: (w) => w.sheets.length === 3 && Object.values(w.sheets[2].cells).some((c) => c.v === "BKK01") },
  { p: "สร้างกราฟแท่งจำนวนนับได้ตามชื่อสินค้า", check: (w) => (sh(w).charts?.length ?? 0) + w.sheets.slice(2).reduce((n, s) => n + (s.charts?.length ?? 0), 0) > 0 },
  { p: "เรียงตามจำนวนนับได้จากมากไปน้อย", check: (w) => { const v = col(w, "E").map((c) => Number(c?.v)); return v.every((x, i) => i === 0 || v[i - 1] >= x) || v.join(","); } },
  { p: "ลบแถวที่ SKU ซ้ำ", check: (w) => Object.keys(sh(w).cells).filter((k) => /^A\d+$/.test(k) && k !== "A1").length === 14 },
  { p: "ตัดช่องว่างและทำ SKU เป็นตัวพิมพ์ใหญ่", check: (w) => col(w, "A").every((c) => /^TST-\d{3}$/.test(String(c?.v))) },
  { p: "ไฮไลต์สีเหลืองช่องนับได้ที่น้อยกว่าจำนวนระบบ", check: (w) => (sh(w).cf ?? []).some((r) => /E/.test(r.ref) && (r.type === "formula" ? /D/.test(r.f ?? "") : /D/.test(r.a ?? ""))) || JSON.stringify(sh(w).cf) },
  { p: "มีกี่รายการที่สถานะยังไม่เสร็จ", check: (_w, r) => /\b10\b|๑๐|สิบ/.test(r.message ?? "") || r.message },
  { p: "สินค้าไหนนับได้มากที่สุด", check: (_w, r) => /ลำโพงบลูทูธ/.test(r.message ?? "") || r.message },
  { p: "ใส่วันที่นับเป็น 8 ธ.ค. 2569 ให้แถวที่ยังว่าง", check: (w) => { const f = col(w, "F"); return [3, 7, 11].every((i) => f[i]?.v === 46364) && f[0]?.v === "1/12/2569" || f.map((c) => c?.v).join(","); } },
  { p: "ทำหัวตารางตัวหนาพื้นม่วงอ่อน", check: (w) => !!sh(w).cells.A1?.st?.b && !!sh(w).cells.A1?.st?.bg && sh(w).cells.A1.st!.bg !== "#ffffff" },
  { p: "เพิ่มคอลัมน์ % ผลต่างของนับได้เทียบจำนวนระบบ แสดงเป็นเปอร์เซ็นต์", check: (w) => newCols(w).some((L) => { const c = col(w, L)[1]; return !!c?.f && (/%/.test(c.nf ?? "") || c.fmt === "percent"); }) },
  { p: "แทรกแถวว่างเหนือแถว 5", check: (_w, r) => r.steps?.some((s: J) => s.ops.some((o: Op) => o.t === "rows" && o.at === 4 && o.n === 1)) },
  { p: "ตั้งคอลัมน์กำหนดส่งเป็นชนิดวันที่", check: (w) => { const t = sh(w).colTypes?.[9]; return typeof t === "object" && t.t === "date"; } },
  { p: "เพิ่มคอลัมน์ใหม่ชื่อ ตรวจแล้ว เป็นช่องติ๊ก และติ๊กไว้ทุกแถว", check: (w) => newCols(w).some((L) => { const c = colIndex(L); const t = sh(w).colTypes?.[c]; return typeof t === "object" && t.t === "check" && col(w, L).every((x) => x?.v === true); }) },
  { p: "ใส่ผู้เริ่มนับเป็น ซซซซ ไม่มีตัวตน ทุกแถว", check: (_w, r) => (!!r.question && !r.steps?.length) || `steps=${r.steps?.length} q=${r.question}` },
  { p: "อธิบายสูตรในช่อง L2", sel: ["L2", "L2"], check: (_w, r) => /D2|E2|บวก|รวม|\+/.test(r.message ?? "") || r.message },
];

(async () => {
  const only = process.argv.slice(2).map(Number).filter(Boolean);
  const ex = await sb.from("employees").select("id").eq("email", EMAIL).maybeSingle();
  if (ex.data) await sb.from("employees").update({ status: "active", app_access: true, role: "manager", data_scope: "company" }).eq("id", ex.data.id);
  else await sb.from("employees").insert({ employee_code: "ZZ-COLLAB-B", first_name: "ZZ Collab B", email: EMAIL, role: "manager", data_scope: "company", status: "active", app_access: true });
  const base = makeWb();
  const cr = await post("/api/admin/sheets", { action: "create", title: "[TEST] eval sheet ai", data: base });
  const id = cr.j.id as string;
  const st = await fetch(`${BASE}/api/admin/sheets/ops?id=${id}&kind=state`, { headers: { cookie: CK } }).then((r) => r.json());
  const wb0 = st.data as Workbook;
  let pass = 0, n = 0; const rows: string[] = [];
  try {
    for (const [i, c] of CASES.entries()) {
      if (only.length && !only.includes(i + 1)) continue;
      n++;
      const t0 = Date.now();
      const r = await post("/api/admin/sheets/ai", { mode: "agent", id, sheet: S, range: c.sel ? `${c.sel[0]}:${c.sel[1]}` : "A1", target: c.sel?.[0] ?? "A1", prompt: c.p });
      let ok: boolean | string = false;
      if (r.s === 200) { try { const w = applyOps(wb0, (r.j.steps ?? []).flatMap((s: J) => s.ops)); ok = c.check(w, r.j); } catch (e) { ok = `check error ${e instanceof Error ? e.message : e}`; } } else ok = `HTTP ${r.s} ${r.j.error}`;
      const good = ok === true;
      if (good) pass++;
      const line = `${good ? "✓" : "✕"} ${String(i + 1).padStart(2)} [${r.j.provider ?? "?"} ${((Date.now() - t0) / 1000).toFixed(1)}s ${r.j.steps?.length ?? 0} ขั้น] ${c.p.slice(0, 60)}${good ? "" : `\n      → ${String(ok).slice(0, 220)}\n      summary: ${String(r.j.summary ?? "").slice(0, 120)} ${r.j.question ? `Q: ${r.j.question.slice(0, 120)}` : ""}${r.j.note ? ` note: ${r.j.note}` : ""}`}`;
      console.log(line); rows.push(line);
    }
  } finally {
    await sb.from("app_sheets").delete().eq("id", id);
    await sb.from("employees").update({ status: "suspended", app_access: false }).eq("email", EMAIL);
    console.log(`\nผ่าน ${pass}/${n} (${Math.round((pass / Math.max(1, n)) * 100)}%)`);
    process.exit(0);
  }
})();
