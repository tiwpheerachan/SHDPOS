// =====================================================================
// ทดสอบ API แก้ชีตพร้อมกัน + แม่แบบ + AI ช่วยทำ กับเซิร์ฟเวอร์ dev จริง (http://localhost:3100)
//   รัน: npx tsx --env-file=.env.local scripts/test-sheet-collab-api.ts
//   สร้างพนักงานทดสอบชั่วคราว 2 คน (ZZ-COLLAB-*) + ไฟล์ [TEST] แล้วลบทิ้งทั้งหมดตอนจบ (ตรวจด้วย SQL ในตอนท้าย)
//   ข้อมูลในไฟล์เป็นข้อมูลสมมติล้วน (ไม่มีลูกค้า/ราคา/ต้นทุนจริง)
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { templateById, templateSheet } from "../src/lib/sheets/templates";

const BASE = process.env.TEST_BASE || "http://localhost:3100";
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const A = "zz-collab-a@test.invalid", B = "zz-collab-b@test.invalid";
let fails = 0;
const ok = (c: boolean, m: string, extra?: unknown) => { if (c) console.log(`  ✓ ${m}`); else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ""); } };
const cookie = (email: string, name: string) => `${SSO_COOKIE}=${signSession({ email, union_id: `zz-${name}`, name } as never).value}`;
const CA = cookie(A, "ZZ Collab A"), CB = cookie(B, "ZZ Collab B");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function call(ck: string, path: string, body?: unknown): Promise<{ s: number; j: J }> {
  const r = await fetch(`${BASE}${path}`, { method: body ? "POST" : "GET", headers: { cookie: ck, origin: BASE, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, j: await r.json().catch(() => ({})) };
}
const ops = (ck: string, b: Record<string, unknown>) => call(ck, "/api/admin/sheets/ops", { action: "ops", ...b });
const state = (ck: string, id: string) => call(ck, `/api/admin/sheets/ops?id=${id}&kind=state`);
const cellOf = (wb: J, s: string, a: string) => wb.sheets.find((x: J) => x.name === s)?.cells?.[a];

const created: string[] = [];
(async () => {
  // พนักงานทดสอบ 2 คนใช้ซ้ำทุกรอบ (audit_logs เป็นแบบเพิ่มอย่างเดียว อ้าง actor_id → ลบพนักงานไม่ได้) — เปิดตอนเริ่ม ปิดตอนจบ
  for (const [email, code, name] of [[A, "ZZ-COLLAB-A", "ZZ Collab A"], [B, "ZZ-COLLAB-B", "ZZ Collab B"]] as const) {
    const ex = await sb.from("employees").select("id").eq("email", email).maybeSingle();
    const r = ex.data ? await sb.from("employees").update({ status: "active", app_access: true, role: "manager", data_scope: "company" }).eq("id", ex.data.id)
      : await sb.from("employees").insert({ employee_code: code, first_name: name, email, role: "manager", data_scope: "company", status: "active", app_access: true });
    if (r.error) { console.error(r.error); process.exit(1); }
  }
  try {
    console.log("① สร้างไฟล์ [TEST] + แชร์ทีม (แก้ได้)");
    const cr = await call(CA, "/api/admin/sheets", { action: "create", title: "[TEST] collab api", columns: [{ key: "sku", label: "SKU" }, { key: "name", label: "สินค้า" }, { key: "qty", label: "จำนวน" }, { key: "phone", label: "เบอร์โทร" }, { key: "date", label: "วันที่" }],
      rows: Array.from({ length: 12 }, (_, i) => ({ sku: ` tst-${String(i % 10).padStart(3, "0")} `, name: i % 3 ? "หูฟัง" : "ลำโพง", qty: i === 11 ? 9999 : 10 + i, phone: `08${i}1234567`.slice(0, 10), date: `${(i % 28) + 1}/12/2569` })) });
    ok(cr.s === 200 && cr.j.id, "สร้างไฟล์ทดสอบ", cr.j); const id = cr.j.id as string; created.push(id);
    const sh = await call(CA, "/api/admin/sheets", { action: "share", id, visibility: "team", share_mode: "edit", shared_with: [], shared_groups: [] });
    ok(sh.s === 200, "แชร์ทั้งทีม แก้ได้", sh.j);
    const sa = await state(CA, id), sbb = await state(CB, id);
    ok(sa.s === 200 && sbb.s === 200 && sa.j.seq === 0 && sbb.j.access === "edit", "ทั้งสองคนโหลดสถานะ (seq 0, B แก้ได้)", [sa.j.seq, sbb.j.access]);
    const sheet = sa.j.data.sheets[0].name as string;

    console.log("② แก้พร้อมกัน: ช่องเดียวกัน + คนละช่อง (base_seq เดิมทั้งคู่)");
    const b2 = cellOf(sa.j.data, sheet, "B2");
    const ra = await ops(CA, { id, client_id: "cliA0001", batch_id: "batA0001", base_seq: 0, ops: [{ t: "cell", s: sheet, a: "B2", v: { v: "แก้โดย A" }, b: b2 }] });
    const rb = await ops(CB, { id, client_id: "cliB0001", batch_id: "batB0001", base_seq: 0, ops: [{ t: "cell", s: sheet, a: "B2", v: { v: "แก้โดย B" }, b: b2 }, { t: "cell", s: sheet, a: "C3", v: { v: 777 }, b: cellOf(sa.j.data, sheet, "C3") }] });
    ok(ra.s === 200 && ra.j.seq === 1, "A ได้ seq 1", ra.j);
    ok(rb.s === 200 && rb.j.seq === 2 && rb.j.entries.length === 2, "B ได้ seq 2 + เห็นชุดของ A ในคำตอบ", rb.j);
    ok(rb.j.conflicts?.some((c: J) => c.kind === "cell" && c.a === "B2" && c.by === "ZZ Collab A"), "B ได้รับแจ้งชนที่ B2 กับ ZZ Collab A", rb.j.conflicts);
    const dupe = await ops(CB, { id, client_id: "cliB0001", batch_id: "batB0001", base_seq: 0, ops: [{ t: "cell", s: sheet, a: "B2", v: { v: "แก้โดย B" } }] });
    ok(dupe.s === 200 && dupe.j.duplicate && dupe.j.seq === 2, "ส่งซ้ำ batch เดิม → ไม่ใช้ซ้ำ", dupe.j);

    console.log("③ แทรกแถว (A) ขณะ B แก้ด้านล่างด้วย base เก่า");
    const ri = await ops(CA, { id, client_id: "cliA0001", batch_id: "batA0002", base_seq: 2, ops: [{ t: "rows", s: sheet, at: 1, n: 1 }] });
    ok(ri.s === 200 && ri.j.seq === 3, "แทรกแถวได้ seq 3", ri.j);
    const rb2 = await ops(CB, { id, client_id: "cliB0001", batch_id: "batB0002", base_seq: 2, ops: [{ t: "cell", s: sheet, a: "E10", v: { v: "B แก้ E10" } }] });
    ok(rb2.s === 200 && rb2.j.entries.find((e: J) => e.seq === 4)?.ops?.[0]?.a === "E11", "การแก้ E10 ของ B ถูกเลื่อนเป็น E11", rb2.j.entries);
    const st = await state(CB, id);
    ok(cellOf(st.j.data, sheet, "B3")?.v === "แก้โดย B" && cellOf(st.j.data, sheet, "C4")?.v === 777 && cellOf(st.j.data, sheet, "E11")?.v === "B แก้ E10" && !cellOf(st.j.data, sheet, "A2"), "ข้อมูลในเซิร์ฟเวอร์ถูกต้องหลังแทรกแถว", st.j.data.sheets[0].cells);
    const pull = await call(CA, `/api/admin/sheets/ops?id=${id}&kind=ops&since=1`);
    ok(pull.s === 200 && pull.j.entries.map((e: J) => e.seq).join() === "2,3,4" && pull.j.seq === 4, "ดึง ?kind=ops&since=1 ได้ 2,3,4", pull.j);

    console.log("④ เคอร์เซอร์ + ประวัติ");
    await call(CA, "/api/admin/sheets/ops", { action: "sync", id, client_id: "cliA0001", since: 4, cursor: { sheet, cell: "B5", range: "B5:C6", editing: true } });
    const sy = await call(CB, "/api/admin/sheets/ops", { action: "sync", id, client_id: "cliB0001", since: 4, cursor: { sheet, cell: "D2" } });
    ok(sy.s === 200 && sy.j.peers?.some((p: J) => p.name === "ZZ Collab A" && p.cell === "B5" && p.editing && /^#/.test(p.color) && !String(p.key).includes("@")), "B เห็นเคอร์เซอร์ A ที่ B5 (กำลังแก้ · มีสี · ไม่ส่งอีเมล)", sy.j.peers);
    const hv = await sb.from("app_sheet_versions").select("version,saved_by_name,detail").eq("sheet_id", id).order("version");
    ok((hv.data ?? []).filter((v) => (v.detail as J)?.via === "collab").length === 4, "ทุกชุดลงประวัติเวอร์ชัน (via collab) 4 เวอร์ชัน", hv.data);
    const ch = await sb.from("app_sheet_changes").select("cell,new_value,by_name").eq("sheet_id", id).eq("cell", "C3");
    ok((ch.data ?? []).some((x) => x.new_value === "777" && x.by_name === "ZZ Collab B"), "ประวัติรายช่อง C3 → 777 โดย ZZ Collab B", ch.data);

    console.log("⑤ AI ช่วยทำ (ข้อมูลสมมติ)");
    const cl = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "clean", prompt: "ตัดช่องว่างและทำ SKU เป็นตัวใหญ่ในคอลัมน์ SKU" });
    ok(cl.s === 200 && cl.j.kind === "ops" && cl.j.ops.length >= 10 && cl.j.preview[0].after.startsWith("TST-"), `ทำความสะอาด SKU → ${cl.j.ops?.length} ช่อง (${cl.j.provider})`, cl.j);
    ok((cl.j.masked ?? []).includes("เบอร์โทร"), "คอลัมน์เบอร์โทรถูกปิดบังก่อนส่ง AI", cl.j.masked);
    const det = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "detect", prompt: "หาค่าผิดปกติ" });
    ok(det.s === 200 && det.j.findings?.some((f: J) => /9999/.test(f.msg)), "ตรวจเจอค่าผิดปกติ 9999", det.j.findings?.slice(0, 5));
    const pv = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "pivot", prompt: "สรุปจำนวนรวมแยกตามสินค้า" });
    ok(pv.s === 200 && pv.j.ops?.[0]?.t === "sheet_add", "สรุปเป็นชีตใหม่ (sheet_add)", pv.j);
    const fm = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "formula", prompt: "รวมจำนวน", target: "C20" });
    ok(fm.s === 200 && fm.j.ops?.[0]?.v?.f && /SUM/i.test(fm.j.ops[0].v.f), `เขียนสูตร: =${fm.j.ops?.[0]?.v?.f}`, fm.j);
    const ph = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "clean", prompt: "จัดรูปแบบเบอร์โทร", include_pii: false });
    ok(ph.s === 200 && ph.j.kind === "ops", `จัดเบอร์โทร (คำนวณในเครื่อง ไม่ต้องส่งเบอร์ให้ AI) ${ph.j.ops?.length ?? 0} ช่อง`, ph.j);
    const cur = await state(CB, id);
    const acc = await ops(CB, { id, client_id: "cliB0001", batch_id: "batB0003", base_seq: cur.j.seq, ops: cl.j.ops, source: "ai", ai_action: "clean" });
    ok(acc.s === 200 && acc.j.seq === cur.j.seq + 1, "กดรับผล AI → บันทึกผ่าน ops", acc.j);
    const hv2 = await sb.from("app_sheet_versions").select("saved_by_name,detail").eq("sheet_id", id).order("version", { ascending: false }).limit(1).single();
    ok(hv2.data?.saved_by_name === "AI ช่วย (โดย ZZ Collab B)" && (hv2.data?.detail as J)?.ai_action === "clean", "ประวัติบันทึกผู้แก้ \"AI ช่วย (โดย ZZ Collab B)\"", hv2.data);

    console.log("⑥ ดูอย่างเดียว → ส่งการแก้ไม่ได้");
    await call(CA, "/api/admin/sheets", { action: "share", id, visibility: "team", share_mode: "view", shared_with: [], shared_groups: [] });
    const deny = await ops(CB, { id, client_id: "cliB0001", batch_id: "batB0004", base_seq: 0, ops: [{ t: "cell", s: sheet, a: "A1", v: { v: "x" } }] });
    ok(deny.s === 403, `B (ดูอย่างเดียว) แก้ไม่ได้ → ${deny.s}`, deny.j);
    const syncV = await call(CB, "/api/admin/sheets/ops", { action: "sync", id, client_id: "cliB0001", since: 0 });
    ok(syncV.s === 200 && syncV.j.entries.length >= 5, "แต่ยังดูการแก้สด (sync) ได้", syncV.s);
    const aiV = await call(CB, "/api/admin/sheets/ai", { id, sheet, range: "A1:E14", task: "clean", prompt: "trim" });
    ok(aiV.s === 403, "AI แบบแก้ข้อมูล ใช้ไม่ได้เมื่อดูอย่างเดียว", aiV.s);

    console.log("⑦ แม่แบบราคา: ล็อกคอลัมน์/หัวตาราง/ค่าผิด");
    const t = templateById("price")!;
    const ts = templateSheet(t, "ราคา");
    ts.cells.A2 = { v: "TST-001" }; ts.cells.C2 = { v: 1990 };
    const ct = await call(CA, "/api/admin/sheets", { action: "create", title: "[TEST] price template", data: { sheets: [ts] } });
    ok(ct.s === 200, "สร้างไฟล์จากแม่แบบราคา", ct.j); const tid = ct.j.id as string; created.push(tid);
    const bind = await call(CA, "/api/admin/sheets/ops", { action: "bind_template", id: tid, template: { id: "price", sheet: "ราคา" } });
    ok(bind.s === 200 && bind.j.template?.id === "price", "ผูกแม่แบบ price", bind.j);
    const tc = await ops(CA, { id: tid, client_id: "cliA0001", batch_id: "batT0001", base_seq: 0, ops: [{ t: "cols", s: "ราคา", at: 2, n: 1 }] });
    ok(tc.s === 200 && tc.j.noop && tc.j.conflicts?.[0]?.reason === "template_columns_locked", "แทรกคอลัมน์ในแม่แบบ → ถูกปฏิเสธ", tc.j);
    const th = await ops(CA, { id: tid, client_id: "cliA0001", batch_id: "batT0002", base_seq: 0, ops: [{ t: "cell", s: "ราคา", a: "C1", v: { v: "ราคาใหม่ของฉัน" } }, { t: "cell", s: "ราคา", a: "C2", v: { v: -5 } }, { t: "cell", s: "ราคา", a: "C3", v: { v: 2490 } }, { t: "cell", s: "ราคา", a: "A3", v: { v: "TST-002" } }, { t: "cell", s: "ราคา", a: "M2", v: { v: "หมายเหตุช่วยคิด" } }] });
    ok(th.s === 200 && th.j.conflicts?.filter((c: J) => c.kind === "rejected").length === 2 && th.j.entries.at(-1)?.ops.length === 3, "หัวตาราง/ราคาติดลบ ถูกปฏิเสธ · ราคาถูกต้อง+คอลัมน์ช่วยทางขวา ผ่าน", th.j);
    const sv = await call(CA, "/api/admin/sheets", { action: "save", id: tid, version: th.j.version, data: { sheets: [{ ...ts, cells: { ...ts.cells, B1: { v: "เปลี่ยนหัว" } } }] } });
    ok(sv.s === 422, `บันทึกทั้งไฟล์ที่เปลี่ยนหัวตาราง → ${sv.s}`, sv.j);
    const vl = await call(CA, `/api/admin/sheets/ops?id=${tid}&kind=validate`);
    ok(vl.s === 200 && vl.j.issues?.some((i: J) => i.code === "sku_unknown"), "ตรวจที่เซิร์ฟเวอร์: SKU สมมติ = ไม่พบในระบบ (เตือน)", vl.j.issues);
  } finally {
    console.log("⑧ ลบข้อมูลทดสอบ");
    for (const id of created) await sb.from("app_sheets").delete().eq("id", id);
    await sb.from("employees").update({ status: "suspended", app_access: false }).in("email", [A, B]);
    const left = await Promise.all([
      sb.from("app_sheets").select("id", { count: "exact", head: true }).in("id", created.length ? created : ["00000000-0000-0000-0000-000000000000"]),
      sb.from("app_sheet_ops").select("id", { count: "exact", head: true }).in("sheet_id", created.length ? created : ["00000000-0000-0000-0000-000000000000"]),
      sb.from("employees").select("id", { count: "exact", head: true }).in("email", [A, B]).eq("app_access", true),
    ]);
    ok(left.every((x) => (x.count ?? 0) === 0), `ไม่เหลือข้อมูลทดสอบ (sheets/ops/พนักงานทดสอบที่ยังเข้าได้ = ${left.map((x) => x.count).join("/")})`);
    console.log(fails ? `\n✕ ไม่ผ่าน ${fails} ข้อ` : "\n✓ ผ่านทั้งหมด");
    process.exit(fails ? 1 : 0);
  }
})();
