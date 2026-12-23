// ขอบเขต "แบรนด์ที่ระบุ" (ทั้งแบรนด์ / เฉพาะบางสาขา) — ฐานข้อมูลจำลอง ไม่แตะข้อมูลจริง
//   npx tsx --tsconfig tsconfig.json scripts/test-brand-scope.ts
import assert from "node:assert/strict";
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://fake.invalid"; process.env.SUPABASE_SERVICE_ROLE_KEY = "fake";
const D = "d0000000-0000-0000-0000-000000000000", A = "a0000000-0000-0000-0000-000000000000", N = "e0000000-0000-0000-0000-000000000000";
// s1,s2 = Dreame ล้วน · m1 = ร้านรวม (Dreame+Anker) · k1 = Anker ล้วน
const T: Record<string, Record<string, unknown>[]> = {
  brands: [{ id: D }, { id: A }, { id: N }],
  branches: [{ id: "s1", brand_id: D }, { id: "s2", brand_id: D }, { id: "m1", brand_id: null }, { id: "k1", brand_id: A }],
  branch_brands: [{ branch_id: "m1", brand_id: D }, { branch_id: "m1", brand_id: A }],
  employees: [], employee_branches: [], employee_brands: [],
};
globalThis.fetch = (async (u: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(u instanceof Request ? u.url : u)); if (url.hostname !== "fake.invalid") throw Error(`ห้ามออกเน็ต ${url.hostname}`);
  let rows = T[url.pathname.split("/").pop()!]; if (!rows) throw Error(`ไม่มีตาราง ${url.pathname}`);
  for (const [k, v] of url.searchParams) {
    if (v.startsWith("in.(")) { const xs = v.slice(4, -1).split(",").map((x) => x.replace(/"/g, "")); rows = rows.filter((r) => xs.includes(String(r[k]))); }
    else if (v.startsWith("eq.")) rows = rows.filter((r) => String(r[k]) === v.slice(3));
  }
  const one = new Headers(init?.headers).get("accept")?.includes("pgrst.object");
  return new Response(JSON.stringify(one ? rows[0] ?? null : rows), { status: 200, headers: { "content-type": "application/json" } });
}) as typeof fetch;
let n = 0; const eq = (t: string, a: unknown, b: unknown) => { assert.deepEqual(a, b, t); n++; };
const S = (x: string[] | null) => (x ? [...x].sort().join(" ") : "ทั้งหมด");
(async () => {
  const { visibleBranchIds } = await import("../src/lib/sso/scope"), { aclFor, aclOk } = await import("../src/lib/sso/access"), { resolveAuthz } = await import("../src/lib/sso/grants");
  const { visibleBranchIds: client } = await import("../src/lib/permissions");
  const { pickFrom, pickFromHidden, pickToAccess, pickError } = await import("../src/components/admin/brand-scope-picker");
  const who = async (brands: string[], access: object, extra: object = {}) => {
    T.employees = [{ id: "e1", role: "manager", data_scope: "brand", home_branch_id: null, status: "active", app_access: true, permission_overrides: {}, brand_access: access, ...extra }];
    T.employee_brands = brands.map((b) => ({ employee_id: "e1", brand_id: b })); T.employee_branches = [];
    const z = await resolveAuthz({ pin_employee_id: "e1", email: "" } as never);
    return { z, acl: await aclFor(undefined, z, "sales.view"), vb: await visibleBranchIds(z) };
  };
  let r = await who([D], {});
  eq("ทั้งแบรนด์ = ทุกสาขาของแบรนด์ รวมร้านรวม", S(r.vb), "m1 s1 s2");
  eq("ร้านรวมไม่พาแบรนด์อื่นมาด้วย", [aclOk(r.acl, D, "m1"), aclOk(r.acl, A, "m1"), aclOk(r.acl, A, "k1")], [true, false, false]);
  T.branches.push({ id: "s3", brand_id: D });
  eq("สาขาใหม่ของแบรนด์เห็นเอง", S((await who([D], {})).vb), "m1 s1 s2 s3"); T.branches.pop();
  r = await who([D], { [D]: { branches: ["s1"] } });
  eq("เฉพาะบางสาขา", S(r.vb), "s1");
  eq("บางสาขา: ยอดสาขาอื่นไม่เห็น", [aclOk(r.acl, D, "s1"), aclOk(r.acl, D, "s2"), aclOk(r.acl, null, "s2")], [true, false, false]);
  r = await who([D, A], { [D]: { branches: ["s1"] } });
  eq("ผสม: Dreame 1 สาขา + Anker ทั้งแบรนด์", S(r.vb), "k1 m1 s1");
  eq("ผสม: Dreame ที่ร้านรวมไม่เห็น แต่ Anker เห็น", [aclOk(r.acl, D, "m1"), aclOk(r.acl, A, "m1"), aclOk(r.acl, D, "s1")], [false, true, true]);
  r = await who([D], { [D]: { perms: { "sales.view": "deny" } } });
  eq("ปิดฟีเจอร์ของแบรนด์ยังทำงาน", aclOk(r.acl, D, "s1"), false);
  r = await who([D], {}, { home_branch_id: "s2" });
  eq("สาขาประจำขึ้นก่อน", r.z.branch_ids[0], "s2");
  r = await who([D], {}, { home_branch_id: "k1" });
  eq("สาขาประจำนอกแบรนด์ไม่แถมมา", S(r.z.branch_ids), "m1 s1 s2");
  r = await who([D], {}, { role: "hq" });
  eq("จอกับเซิร์ฟเวอร์เห็นสาขาชุดเดียวกัน (hq จำกัดแบรนด์)", S(client({ role: "hq", data_scope: "brand", branch_ids: r.z.branch_ids, email: null } as never, ["s1", "s2", "m1", "k1"])), S(r.vb));
  r = await who([], {}, { home_branch_id: "k1" });
  eq("บัญชีเดิมที่ยังไม่เลือกแบรนด์ = สาขาที่ผูก", S(r.vb), "k1");
  r = await who([], { [A]: { visible: false } }, { data_scope: "company" });
  eq("ทั้งบริษัท + ซ่อนแบรนด์ ยังเหมือนเดิม", [r.vb, aclOk(r.acl, D, "s1"), aclOk(r.acl, A, "k1")], [null, true, false]);
  // ── ตัวเลือกบนจอ
  const L = (t: string) => t, id = (x: string) => x;
  eq("บันทึกแล้วเปิดใหม่ได้ค่าเดิม", pickFrom([D, A], pickToAccess({ [D]: ["s1"], [A]: null }, {})), { [D]: ["s1"], [A]: null });
  eq("เอาแบรนด์ออก = ไม่เหลือกฎ", pickToAccess({ [A]: null }, { [D]: { branches: ["s1"], perms: { x: "deny" } } }), {});
  eq("คงสิทธิ์ฟีเจอร์รายแบรนด์", pickToAccess({ [D]: null }, { [D]: { visible: true, perms: { x: "deny" } } }), { [D]: { perms: { x: "deny" } } });
  eq("เคยปิดทีละแบรนด์ → เหลือแบรนด์ที่เห็น", pickFromHidden({ [A]: { visible: false }, [N]: { visible: false } }, [{ id: D }, { id: A }, { id: N }]), { [D]: null });
  eq("เดิมผูกสาขาเดียว → ไม่ขยายเป็นทั้งแบรนด์", pickFromHidden({ [A]: { visible: false } }, [{ id: D }, { id: A }], ["s1"], [{ id: "s1", name: "", brand_ids: [D] }, { id: "s2", name: "", brand_ids: [D] }]), { [D]: ["s1"] });
  eq("เลือกบางสาขาแต่ยังไม่ติ๊ก = บันทึกไม่ได้", [!!pickError({ [D]: [] }, L, id), !!pickError({}, L, id), pickError({ [D]: null }, L, id)], [true, true, null]);
  console.log(`PASS ${n} ข้อ`);
})().catch((e) => { console.error(e); process.exit(1); });
