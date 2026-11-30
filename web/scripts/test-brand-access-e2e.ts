// ทดสอบสิทธิ์รายแบรนด์แบบปลายทาง (สร้างพนักงานทดสอบชั่วคราว → เรียก API จริง → ตรวจ → ลบ)
import { createClient } from "@supabase/supabase-js";
import { signSession, SSO_COOKIE } from "../src/lib/sso/session-cookie";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const B = "http://localhost:3100";
const DREAME = "ba620ea4-9d38-4f55-a849-6cbcd774e1bf", ANKER = "a5a59ef0-f302-43ff-b272-bc8b1aa94fd8", M70 = "6b6c0862-37b0-4965-b53e-071d218ad587";
const WESTGATE = "ae686897-09fa-4313-8e44-bba9ef407e6c";
const EMAIL = "zz.acl.e2e.test@example.invalid";
let fails = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? "PASS" : "FAIL"}: ${m}`); if (!c) fails++; };
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function asUser(path: string) {
  const v = signSession({ email: EMAIL, union_id: "acl-test", name: "ACL Test" } as never).value;
  const r = await fetch(B + path, { headers: { cookie: `${SSO_COOKIE}=${v}` } });
  const t = await r.text(); let j: Any = {}; try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
  return { s: r.status, j };
}
const brandsInSales = (d: Any) => {
  const set = new Set<string>();
  for (const o of d.orders ?? []) for (const i of o.items ?? []) if (i.brand_id) set.add(i.brand_id);
  for (const k of d.legacy?.skus ?? []) if (k[3]) set.add(k[3]);
  return set;
};

(async () => {
  await sb.from("employees").delete().eq("email", EMAIL);
  const ins = await sb.from("employees").insert({ employee_code: "ZZ-ACL-E2E", first_name: "ACL", email: EMAIL, role: "manager", data_scope: "company", status: "active", app_access: true,
    brand_access: { [ANKER]: { visible: false }, [DREAME]: { perms: { "report.cost": "deny" } }, [M70]: { perms: { "customer.view": "deny" } } } }).select("id").single();
  if (ins.error) { console.error(ins.error); process.exit(1); }
  const id = ins.data.id;
  try {
    const to = new Date(), from = new Date(Date.now() - 30 * 86400_000);
    const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
    // ── A: บริษัท · ซ่อน Anker · Dreame ไม่เห็นต้นทุน · 70mai ไม่เห็นลูกค้า
    const s = await asUser(`/api/admin/sales-data?${q}`);
    ok(s.s === 200, `A sales-data 200 (${s.s})`);
    const bs = brandsInSales(s.j);
    ok(!bs.has(ANKER), `A ยอดขายไม่มี Anker (แบรนด์ที่เห็น: ${bs.size})`);
    ok(bs.has(DREAME) && bs.has(M70), "A ยังเห็น Dreame + 70mai");
    ok(!(s.j.brands ?? []).some((b: Any) => b.id === ANKER), "A รายชื่อแบรนด์ไม่มี Anker");
    const dreameCost = (s.j.orders ?? []).flatMap((o: Any) => o.items).filter((i: Any) => i.brand_id === DREAME).some((i: Any) => i.cost_total || i.unit_cost);
    ok(!dreameCost, "A รายการ Dreame ต้นทุน = 0");
    const otherCost = (s.j.orders ?? []).flatMap((o: Any) => o.items).filter((i: Any) => i.brand_id && i.brand_id !== DREAME).some((i: Any) => i.cost_total);
    console.log("   (แบรนด์อื่นยังมีต้นทุน:", otherCost, ")");
    const m70custLeak = (s.j.legacy?.bills ?? []).filter((b: Any) => (b[5] ?? []).every((it: Any) => s.j.legacy.skus[it[0]]?.[3] === M70)).some((b: Any) => b[11] || b[12]);
    ok(!m70custLeak, "A บิล Lark ที่มีแต่ 70mai ไม่มีชื่อ/เบอร์ลูกค้า");
    const dreameCust = (s.j.legacy?.bills ?? []).filter((b: Any) => (b[5] ?? []).some((it: Any) => s.j.legacy.skus[it[0]]?.[3] === DREAME)).some((b: Any) => b[11]);
    ok(dreameCust, "A บิล Lark ของ Dreame ยังเห็นชื่อลูกค้า");

    const ov = await asUser(`/api/admin/customers?overview=1&days=30`);
    ok(ov.s === 200, `A ภาพรวมลูกค้า 200 (${ov.s})`);
    const full = (await sb.rpc("pos_crm_overview", { p_days: 30 })).data as Any;
    ok(ov.j.overview?.buyers < full.buyers, `A ลูกค้าที่เห็น ${ov.j.overview?.buyers} < ทั้งหมด ${full.buyers}`);
    const dr = await asUser(`/api/admin/customers?drill=1&by=brand&f=%7B%7D&limit=1`);
    const drBrands = (dr.j.groups ?? []).map((g: Any) => g.k);
    ok(!drBrands.includes(ANKER) && !drBrands.includes(M70), `A เจาะลูกค้าแยกแบรนด์ ไม่มี Anker/70mai (${(dr.j.groups ?? []).map((g: Any) => g.label).join(",")})`);
    const crm = await asUser(`/api/admin/customers?crm=1`);
    ok(crm.s === 200 && !(crm.j.crm?.brands ?? []).some((b: Any) => b.id === ANKER || b.id === M70), "A วิเคราะห์ CRM ไม่มี Anker/70mai");
    // ลูกค้าที่ซื้อแต่ Anker → เปิดโปรไฟล์ต้องถูกปฏิเสธ
    const ankerOnly = await sb.rpc("pos_crm_drill", { p_f: { brand: [ANKER] }, p_by: "seg4", p_limit: 50 });
    const cands = ((ankerOnly.data as Any)?.people ?? []) as Any[];
    let tested = 0;
    for (const p of cands) {
      const others = await sb.from("legacy_sales_lines").select("brand_id").eq("customer_id", p.id).neq("brand_id", ANKER).limit(1);
      const pos = await sb.from("orders").select("id").eq("customer_id", p.id).limit(1);
      if ((others.data ?? []).length || (pos.data ?? []).length) continue;
      const pr = await asUser(`/api/admin/customers?id=${p.id}`);
      ok(pr.s === 403, `A โปรไฟล์ลูกค้าที่ซื้อแต่ Anker ถูกปฏิเสธ (${pr.s})`);
      tested++; break;
    }
    if (!tested) console.log("   (ไม่พบลูกค้าที่ซื้อแต่ Anker ในตัวอย่าง)");
    const list = await asUser(`/api/admin/customers?q=&per=50`);
    ok(list.s === 200 && (list.j.customers ?? []).every((c: Any) => !(c.brands ?? []).includes("Anker") || (c.brands ?? []).length > 0), "A รายชื่อลูกค้าโหลดได้ (แบบจำกัดสิทธิ์)");
    ok((list.j.customers ?? []).every((c: Any) => !(c.brands ?? []).includes("Anker")), "A รายชื่อลูกค้าไม่แสดงแบรนด์ Anker");
    const st = await asUser(`/api/admin/branch-stock`);
    ok(st.s === 200 && !(st.j.products ?? []).some((p: Any) => p.brand_id === ANKER), `A สต๊อกไม่มีสินค้า Anker (${st.s}, ${(st.j.products ?? []).length} รายการ)`);

    // ── B: ขอบเขตสาขาว่าง + ให้เห็นเฉพาะ Dreame สาขาเวสต์เกต · ไม่ให้ดูลูกค้า
    await sb.from("employees").update({ data_scope: "branch", home_branch_id: null, brand_access: { [DREAME]: { visible: true, branches: [WESTGATE], perms: { "customer.view": "deny" } } } }).eq("id", id);
    const s2 = await asUser(`/api/admin/sales-data?${q}`);
    const b2 = brandsInSales(s2.j);
    ok(s2.s === 200 && [...b2].every((b) => b === DREAME), `B ยอดขายมีแต่ Dreame (${[...b2].length} แบรนด์)`);
    const br2 = new Set([...(s2.j.orders ?? []).map((o: Any) => o.branch_id), ...(s2.j.legacy?.bills ?? []).map((b: Any) => b[0])]);
    ok([...br2].every((b) => b === WESTGATE), `B เห็นเฉพาะสาขาเวสต์เกต (${[...br2].join(",") || "ไม่มีบิล"})`);
    ok(!(s2.j.legacy?.bills ?? []).some((b: Any) => b[11] || b[12]) && !(s2.j.orders ?? []).some((o: Any) => o.customer_name || o.customer_phone), "B ไม่มีชื่อ/เบอร์ลูกค้าเลย");
    const c2 = await asUser(`/api/admin/customers?overview=1`);
    ok(c2.s === 403, `B หน้าลูกค้าถูกปฏิเสธ (${c2.s})`);
    const st2 = await asUser(`/api/admin/branch-stock`);
    ok(st2.s === 403 || (st2.j.rows ?? []).every((r: Any) => r.branch_id === WESTGATE), `B สต๊อกเห็นเฉพาะเวสต์เกต (${st2.s})`);

    // ── C: ไม่มีสิทธิ์อะไรเลย
    await sb.from("employees").update({ role: "staff", data_scope: "branch", brand_access: {} }).eq("id", id);
    const s3 = await asUser(`/api/admin/sales-data?${q}`);
    ok(s3.s === 403 || ((s3.j.orders ?? []).length === 0 && (s3.j.legacy?.bills ?? []).length === 0), `C ไม่มีสาขา/แบรนด์ → ไม่เห็นยอด (${s3.s})`);
    const c3 = await asUser(`/api/admin/customers?overview=1`);
    ok(c3.s === 403, `C หน้าลูกค้าถูกปฏิเสธ (${c3.s})`);
    const ai = await fetch(B + "/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    ok(ai.status === 401, `ไม่ล็อกอิน → /api/ai/ask ถูกปฏิเสธ (${ai.status})`);
  } finally {
    await sb.from("employees").delete().eq("id", id);
    console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  }
})();
