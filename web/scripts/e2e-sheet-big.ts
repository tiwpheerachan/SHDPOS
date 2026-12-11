// =====================================================================
// E2E ชีตใหญ่ (ไม่จำกัดช่อง) ผ่าน API จริง — สร้างชีต [TEST] N ช่อง → เปิด (state) → แก้ 1 ช่อง / วาง 1,000 ช่อง (ops) → ตรวจข้อมูลในฐานข้อมูล → ลบ
//   รัน: npx tsx --env-file=.env.local scripts/e2e-sheet-big.ts [cells≤2000] [cols=15]   (เซิร์ฟเวอร์ที่ BASE · ค่าเริ่มต้น :3100)
//   ⚠ เกิน 2,000 ช่อง = ปฏิเสธ (ฐานข้อมูลจริงใช้ร่วมกับหน้าร้าน) เว้นแต่ชี้ไปฐานข้อมูลทดสอบในเครื่องและตั้ง E2E_BIG_LOCAL_DB=1
// =====================================================================
import zlib from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { splitTablePayload } from "../src/lib/sheets/table-payload";

const BASE = process.env.BASE || "http://localhost:3100";
const EMAIL = (process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS || "").split(",")[0].trim();
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const N = Number(process.argv[2] || 300_000), C = Number(process.argv[3] || 15), R = Math.ceil(N / C) - 1;
// ⚠ ฐานข้อมูลนี้ใช้ร่วมกับหน้าร้านจริง — ชีตทดสอบขนาดใหญ่เคยทำฐานข้อมูลล่ม 5 นาที
//   เกิน 2,000 ช่องรันได้เฉพาะฐานข้อมูลทดสอบในเครื่อง (ตั้ง E2E_BIG_LOCAL_DB=1 เอง) · ชีตใหญ่ทดสอบในหน่วยความจำที่ scripts/test-sheet-blocks.ts
if (N > 2000 && process.env.E2E_BIG_LOCAL_DB !== "1") { console.error("ปฏิเสธ: ห้ามสร้างชีตทดสอบเกิน 2,000 ช่องบนฐานข้อมูลจริง — ใช้ npx tsx scripts/test-sheet-blocks.ts แทน"); process.exit(1); }
const cookie = `${SSO_COOKIE}=${signSession({ email: EMAIL, union_id: `big-${EMAIL}`, name: "Big sheet test" } as never).value}`;
const H = { cookie, origin: BASE, "content-type": "application/json" };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function post(path: string, body: unknown, gz = false): Promise<{ ms: number; status: number; j: J; timing: string | null }> {
  const s = JSON.stringify(body), t = performance.now();
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers: { ...H, ...(gz ? { "content-encoding": "gzip" } : {}) }, body: gz ? zlib.gzipSync(s) : s });
  const j = await res.json().catch(() => ({}));
  return { ms: performance.now() - t, status: res.status, j, timing: res.headers.get("server-timing") };
}
async function get(path: string) { const t = performance.now(); const res = await fetch(`${BASE}${path}`, { headers: { cookie, "accept-encoding": "gzip" } }); const j = await res.json(); return { ms: performance.now() - t, status: res.status, j }; }

(async () => {
  const columns = Array.from({ length: C }, (_, j) => ({ key: `c${j}`, label: j === 0 ? "เลขที่" : j === 1 ? "วันที่" : j % 3 === 0 ? `ยอด ${j}` : `ข้อความ ${j}` }));
  const rows = Array.from({ length: R }, (_, i) => columns.map((_, j) => (j === 0 ? `T${100000 + i}` : j === 1 ? `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}` : j % 3 === 0 ? (i * 7 + j) % 10007 : `สินค้า ${i % 997} รุ่น ${j}`)));
  const payload = { v: 2 as const, columns, rows };
  const id = crypto.randomUUID();
  let ok = true;
  try {
    // สร้าง (แบ่งส่งเหมือนหน้าเว็บ)
    const parts = splitTablePayload(payload);
    const t0 = performance.now();
    let created: J = null;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const r = await post("/api/admin/sheets", { action: "create", title: `[TEST] big ${N}`, sheet_name: "Big", source: "/admin/sales", id, ...p.payload, total: rows.length, ...(parts.length > 1 ? { upload: { part: i, parts: parts.length } } : {}) }, true);
      if (r.status !== 200) throw Error(`create part ${i}: ${r.status} ${JSON.stringify(r.j).slice(0, 300)}`);
      console.log(`  ส่งส่วน ${i + 1}/${parts.length} ${p.payload.rows.length} แถว ${r.ms.toFixed(0)} ms ${r.timing ?? ""}`);
      created = r.j;
    }
    console.log(`สร้าง ${(R + 1) * C} ช่อง: ${(performance.now() - t0).toFixed(0)} ms → v${created.version}`);
    const st = await get(`/api/admin/sheets/ops?id=${id}&kind=state`);
    const cells0 = Object.keys(st.j.data.sheets[0].cells).length;
    console.log(`เปิด (state) ${st.ms.toFixed(0)} ms · ${cells0} ช่อง`);
    if (cells0 !== (R + 1) * C) { ok = false; console.log(`  ✕ จำนวนช่องไม่ตรง ${cells0} ≠ ${(R + 1) * C}`); }
    let seq = st.j.seq;
    const send = async (ops: J[], label: string) => {
      const r = await post("/api/admin/sheets/ops", { action: "ops", id, client_id: "bigtest1", batch_id: `b${Math.random().toString(36).slice(2, 10)}`, base_seq: seq, ops });
      if (r.status !== 200) { ok = false; console.log(`  ✕ ${label} ${r.status} ${JSON.stringify(r.j).slice(0, 200)}`); return; }
      seq = r.j.seq; console.log(`${label}: ${r.ms.toFixed(0)} ms (v${r.j.version}${r.j.resync ? " resync" : ""}) ${r.timing ?? ""}`);
    };
    await send([{ t: "cell", s: "Big", a: "C5", v: { v: "แก้ 1" } }], "แก้ 1 ช่อง (ครั้งแรก — โหลดจากฐานข้อมูล)");
    await send([{ t: "cell", s: "Big", a: "C6", v: { v: "แก้ 2" } }], "แก้ 1 ช่อง (ครั้งที่ 2 — จำไว้)");
    await send([{ t: "cell", s: "Big", a: "C7", v: { v: 3 } }], "แก้ 1 ช่อง (ครั้งที่ 3)");
    await send(Array.from({ length: 1000 }, (_, i) => ({ t: "cell", s: "Big", a: `D${i + 2}`, v: { v: i } })), "วาง 1,000 ช่อง");
    await send([{ t: "cell", s: "Big", a: `A${R + 5}`, v: { v: "แถวใหม่ท้ายไฟล์" } }], "เพิ่มช่องท้ายไฟล์");
    await send([{ t: "cell", s: "Big", a: "C8", v: null }], "ลบ 1 ช่อง");
    // ตรวจข้อมูลในฐานข้อมูลตรงกับที่แก้
    const db = await sb.from("app_sheets").select("data,cell_count,version").eq("id", id).single();
    const c = db.data!.data.sheets[0].cells;
    const checks: [string, boolean][] = [["C5", c.C5?.v === "แก้ 1"], ["C6", c.C6?.v === "แก้ 2"], ["C7", c.C7?.v === 3], ["D1001", c.D1001?.v === 999], ["append", c[`A${R + 5}`]?.v === "แถวใหม่ท้ายไฟล์"], ["C8 ลบ", !c.C8], ["cell_count", db.data!.cell_count === Object.keys(c).length], ["rows", db.data!.data.sheets[0].rows >= R + 5]];
    for (const [k, v] of checks) { if (!v) ok = false; console.log(`  ${v ? "✓" : "✕"} ${k}`); }
    const ver = await sb.from("app_sheet_versions").select("version,reason,cells_changed", { count: "exact" }).eq("sheet_id", id).order("version");
    console.log(`  เวอร์ชัน ${ver.count}: ${(ver.data ?? []).map((v) => `${v.version}:${v.reason}:${v.cells_changed}`).join(" ")}`);
    const st2 = await get(`/api/admin/sheets?id=${id}`);
    console.log(`เปิดหน้าแก้ (GET ?id=) ${st2.ms.toFixed(0)} ms`);
  } catch (e) { ok = false; console.error("✕", e instanceof Error ? e.message : e); }
  finally {
    const d = await sb.from("app_sheets").delete().eq("id", id).like("title", "[TEST]%").select("id");
    const left = await sb.from("app_sheets").select("id", { count: "exact", head: true }).like("title", "[TEST] big%");
    console.log(`ลบชีตทดสอบ ${d.data?.length ?? 0} · เหลือ [TEST] big ${left.count ?? 0}`);
    console.log(ok ? "✓ ผ่าน" : "✕ ไม่ผ่าน");
    process.exit(ok ? 0 : 1);
  }
})();
