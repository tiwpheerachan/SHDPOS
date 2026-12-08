// =====================================================================
// E2E (เบราว์เซอร์จริง 2 หน้าต่าง) — แก้ชีตพร้อมกัน + เคอร์เซอร์ + แม่แบบ + AI ช่วยทำ
//   รัน: PW_CORE=<path playwright-core> SHOTS=<โฟลเดอร์รูป> npx tsx --env-file=.env.local scripts/e2e-sheet-collab.ts
//   ใช้ Chrome ในเครื่อง · เซิร์ฟเวอร์ dev ที่ :3100 · พนักงานทดสอบ ZZ-COLLAB-A/B (เปิดตอนเริ่ม ปิดตอนจบ) · ไฟล์ [TEST] ลบทิ้งตอนจบ
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";
import { templateById, templateSheet } from "../src/lib/sheets/templates";

const BASE = "http://localhost:3100";
const SHOTS = process.env.SHOTS || "/tmp";
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const A = "zz-collab-a@test.invalid", B = "zz-collab-b@test.invalid";
const ck = (email: string, name: string) => signSession({ email, union_id: `zz-${name}`, name } as never).value;
let fails = 0;
const ok = (c: boolean, m: string, x?: unknown) => { if (c) console.log(`  ✓ ${m}`); else { fails++; console.error(`  ✕ ${m}`, x !== undefined ? JSON.stringify(x).slice(0, 400) : ""); } };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function api(cookie: string, path: string, body?: unknown): Promise<J> {
  const r = await fetch(`${BASE}${path}`, { method: body ? "POST" : "GET", headers: { cookie: `${SSO_COOKIE}=${cookie}`, origin: BASE, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { chromium } = require(process.env.PW_CORE!);
  for (const [email, code, name] of [[A, "ZZ-COLLAB-A", "ZZ Collab A"], [B, "ZZ-COLLAB-B", "ZZ Collab B"]] as const) {
    const ex = await sb.from("employees").select("id").eq("email", email).maybeSingle();
    if (ex.data) await sb.from("employees").update({ status: "active", app_access: true, role: "manager", data_scope: "company" }).eq("id", ex.data.id);
    else await sb.from("employees").insert({ employee_code: code, first_name: name, email, role: "manager", data_scope: "company", status: "active", app_access: true });
  }
  const CA = ck(A, "ZZ Collab A"), CB = ck(B, "ZZ Collab B");
  const created: string[] = [];
  const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  try {
    const cr = await api(CA, "/api/admin/sheets", { action: "create", title: "[TEST] e2e collab", columns: [{ key: "sku", label: "SKU" }, { key: "name", label: "สินค้า" }, { key: "qty", label: "จำนวน" }, { key: "phone", label: "เบอร์โทร" }],
      rows: Array.from({ length: 10 }, (_, i) => ({ sku: ` tst-${i} `, name: i % 2 ? "หูฟัง" : "ลำโพง", qty: 10 + i, phone: `081000000${i}` })) });
    const id = cr.id as string; created.push(id);
    await api(CA, "/api/admin/sheets", { action: "share", id, visibility: "team", share_mode: "edit", shared_with: [], shared_groups: [] });
    const t = templateById("price")!; const ts = templateSheet(t, "ราคา"); ts.cells.A2 = { v: "TST-001" }; ts.cells.C2 = { v: 1990 };
    const ct = await api(CA, "/api/admin/sheets", { action: "create", title: "[TEST] e2e template", data: { sheets: [ts] } }); created.push(ct.id);
    await api(CA, "/api/admin/sheets/ops", { action: "bind_template", id: ct.id, template: { id: "price", sheet: "ราคา" } });

    const ctx = async (cookie: string, dark = false) => {
      const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "th-TH" });
      await c.addCookies([{ name: SSO_COOKIE, value: cookie, domain: "localhost", path: "/" }]);
      await c.addInitScript((d: boolean) => { try { localStorage.setItem("shdpos.theme", d ? "dark" : "light"); } catch { /* */ } }, dark);
      const pg = await c.newPage();
      // หน้าร้านต้อง "ยืนยันตัวตน" ครั้งแรก (สร้าง session ฝั่งเว็บจากคุกกี้ SSO)
      await pg.goto(`${BASE}/pos`, { waitUntil: "domcontentloaded" });
      await pg.getByRole("button", { name: "เข้าสู่ระบบ" }).click({ timeout: 60_000 });
      await sleep(4000);
      return pg;
    };
    const pa = await ctx(CA), pb = await ctx(CB, true);
    const open = async (p: J, sid: string) => { await p.goto(`${BASE}/admin/sheets/${sid}`, { waitUntil: "domcontentloaded" }); await p.waitForSelector('[data-guide="sheet-collab-status"]', { timeout: 60_000 }); await p.waitForSelector('[data-cell="A1"]', { timeout: 30_000 }); };
    await Promise.all([open(pa, id), open(pb, id)]);
    console.log("① เปิดไฟล์เดียวกัน 2 หน้าต่าง");
    await sleep(2500);
    const type = async (p: J, cell: string, text: string) => { await p.click(`[data-cell="${cell}"]`); await p.keyboard.type(text); await p.keyboard.press("Enter"); };
    const val = (p: J, cell: string) => p.$eval(`[data-cell="${cell}"] > div`, (e: HTMLElement) => e.innerText.trim()).catch(() => "?");
    console.log("② แก้คนละช่อง");
    await type(pa, "B3", "AAA"); await type(pb, "C5", "777");
    await sleep(4000);
    ok(await val(pb, "B3") === "AAA" && await val(pa, "C5") === "777", "สองหน้าต่างเห็นการแก้ของกันและกัน", [await val(pb, "B3"), await val(pa, "C5")]);
    console.log("③ ช่องเดียวกันพร้อมกัน");
    await Promise.all([type(pa, "D4", "fromA"), type(pb, "D4", "fromB")]);
    await sleep(5000);
    const [da, db] = [await val(pa, "D4"), await val(pb, "D4")];
    ok(da === db && (da === "fromA" || da === "fromB"), `ทั้งคู่ลงเอยค่าเดียวกัน (${da})`, [da, db]);
    console.log("④ A แทรกแถวเหนือแถว 2 ขณะ B แก้ C9");
    const bx = await pa.locator('[data-cell="A2"]').boundingBox();
    await pa.mouse.click(bx.x - 20, bx.y + bx.height / 2, { button: "right" });
    await pa.getByRole("button", { name: /แทรกแถวด้านบน/ }).first().click();
    await type(pb, "C9", "B9edit");
    await sleep(6000);
    const snapA = { b4: await val(pa, "B4"), c10: await val(pa, "C10"), a3: await val(pa, "A3") }, snapB = { b4: await val(pb, "B4"), c10: await val(pb, "C10"), a3: await val(pb, "A3") };
    ok(JSON.stringify(snapA) === JSON.stringify(snapB), "หลังแทรกแถว สองหน้าต่างตรงกัน", [snapA, snapB]);
    ok(snapA.b4 === "AAA" && snapA.c10 === "B9edit", "AAA เลื่อนเป็น B4 · การแก้ C9 ของ B เลื่อนเป็น C10", snapA);
    console.log("⑤ เคอร์เซอร์คนอื่น");
    await pb.click('[data-cell="B6"]'); await pb.keyboard.press("F2");
    await sleep(3500);
    const label = await pa.$eval('[data-guide="sheet-peer-cursor"]', (e: HTMLElement) => e.innerText).catch(() => "");
    ok(/ZZ Collab B/.test(label), `A เห็นเคอร์เซอร์ของ B: "${label}"`);
    await pb.keyboard.press("Escape");
    await pa.screenshot({ path: `${SHOTS}/collab-light-A.png` });
    await pb.screenshot({ path: `${SHOTS}/collab-dark-B.png` });
    console.log("⑥ AI ช่วยทำ (ข้อมูลสมมติ)");
    await pa.click('[data-cell="A1"]'); await pa.keyboard.down("Shift"); await pa.click('[data-cell="D12"]'); await pa.keyboard.up("Shift");
    await pa.click('[data-guide="sheet-ai"]');
    await pa.waitForSelector('[data-guide="sheet-ai-panel"]');
    await pa.getByRole("radio", { name: "จัดข้อมูล" }).click();
    await pa.fill('[data-guide="sheet-ai-prompt"]', "ตัดช่องว่างและทำ SKU เป็นตัวพิมพ์ใหญ่ ในคอลัมน์ SKU");
    await pa.click('[data-guide="sheet-ai-run"]');
    await pa.waitForSelector('[data-guide="sheet-ai-diff"]', { timeout: 60_000 }).catch(() => undefined);
    const diffOk = await pa.$('[data-guide="sheet-ai-diff"]');
    ok(!!diffOk, "AI แสดงตัวอย่าง เดิม → ใหม่");
    await pa.screenshot({ path: `${SHOTS}/ai-preview-light.png` });
    if (diffOk) { await pa.click('[data-guide="sheet-ai-accept"]'); await sleep(5000); }
    const colA: string[] = []; for (let r = 2; r <= 13; r++) colA.push(await val(pb, `A${r}`));
    ok(colA.filter((x) => /^TST-\d$/.test(x)).length === 10, `กดใช้แล้ว อีกหน้าต่างเห็นผล (${colA.join(",")})`);
    const hv = await sb.from("app_sheet_versions").select("saved_by_name").eq("sheet_id", id).order("version", { ascending: false }).limit(1).single();
    ok(hv.data?.saved_by_name === "AI ช่วย (โดย ZZ Collab A)", `ประวัติ: ${hv.data?.saved_by_name}`);
    await pb.click('[data-cell="A1"]'); await pb.keyboard.down("Shift"); await pb.click('[data-cell="D12"]'); await pb.keyboard.up("Shift");
    await pb.click('[data-guide="sheet-ai"]'); await pb.waitForSelector('[data-guide="sheet-ai-panel"]');
    await pb.getByRole("radio", { name: "ตรวจข้อผิดพลาด" }).click(); await pb.click('[data-guide="sheet-ai-run"]');
    await pb.waitForSelector('[data-guide="sheet-ai-result"]', { timeout: 60_000 }).catch(() => undefined);
    await pb.screenshot({ path: `${SHOTS}/ai-detect-dark.png` });
    console.log("⑦ แม่แบบ: แทรกคอลัมน์ในตารางแม่แบบ → ถูกปฏิเสธ");
    await open(pa, ct.id); await sleep(2000);
    await pa.click('[data-cell="C2"]');
    const head = pa.locator('div.group', { hasText: /^C/ }).first();
    await head.click({ button: "right" });
    await pa.getByRole("button", { name: /แทรกคอลัมน์ซ้าย/ }).first().click();
    await sleep(1500);
    const toastTxt = await pa.locator("text=คอลัมน์แม่แบบ").first().innerText().catch(() => "");
    ok(/คอลัมน์แม่แบบ/.test(toastTxt), `แจ้ง "${toastTxt.slice(0, 60)}"`);
    const head2 = await pa.$eval('[data-cell="C1"]', (e: HTMLElement) => e.innerText.trim()).catch(() => "");
    ok(head2 === "ราคาหลักใหม่", "หัวคอลัมน์ C ยังเป็น ราคาหลักใหม่");
    await pa.screenshot({ path: `${SHOTS}/template-locked-light.png` });
    const st = await api(CA, `/api/admin/sheets/ops?id=${ct.id}&kind=state`);
    ok(st.data.sheets[0].cells.C1?.v === "ราคาหลักใหม่", "ข้อมูลในเซิร์ฟเวอร์ไม่เปลี่ยน");
    const chip = await pb.$eval('[data-guide="sheet-collab-status"]', (e: HTMLElement) => e.innerText).catch(() => "");
    ok(/บันทึกแล้ว/.test(chip), `ไม่มีการแก้ค้างส่ง (B: "${chip}")`);
  } catch (e) { fails++; console.error("  ✕ หยุดกลางทาง:", e instanceof Error ? e.message.split("\n")[0] : e); } finally {
    await browser.close();
    for (const x of created) await sb.from("app_sheets").delete().eq("id", x);
    await sb.from("employees").update({ status: "suspended", app_access: false }).in("email", [A, B]);
    const left = await sb.from("app_sheets").select("id", { count: "exact", head: true }).in("id", created);
    ok((left.count ?? 0) === 0, "ลบไฟล์ทดสอบแล้ว");
    console.log(fails ? `\n✕ ไม่ผ่าน ${fails} ข้อ` : "\n✓ ผ่านทั้งหมด");
    process.exit(fails ? 1 : 0);
  }
})();
