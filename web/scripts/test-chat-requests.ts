// ทดสอบคำขออนุมัติในแชท (ใครเห็น/ใครตัดสินได้/ค้างกับใคร) ด้วยข้อมูลจำลองในหน่วยความจำ — ไม่แตะฐานจริง ไม่อนุมัติของจริง
//   npx tsx --tsconfig tsconfig.json scripts/test-chat-requests.ts
import assert from "node:assert/strict";
import Module from "node:module";
process.env.SSO_SESSION_SECRET = "test-only";
type Row = Record<string, unknown>;
const now = new Date().toISOString();
const emp = (id: string, role: string, home: string, o: Row = {}): Row => ({ id, email: `${id}@corp.test`, first_name: id.toUpperCase(), last_name: "", nickname: null, role, data_scope: "branch", home_branch_id: home, permission_overrides: {}, brand_access: {}, status: "active", app_access: true, ...o });
const T: Record<string, Row[]> = {
  employees: [emp("staff1", "staff", "B1"), emp("staff2", "staff", "B2"), emp("sup1", "supervisor", "B1"), emp("mgr1", "manager", "B1"), emp("mgr2", "manager", "B2"), emp("hq", "hq", "B1", { data_scope: "company" }), emp("gone", "hq", "B1", { status: "inactive", data_scope: "company" }), emp("noapp", "hq", "B1", { app_access: false, data_scope: "company" }), emp("brandm", "manager", "B9", { data_scope: "brand" })],
  employee_branches: [], employee_brands: [{ employee_id: "brandm", brand_id: "BR2" }], branches: [{ id: "B1", brand_id: "BR1", name: "One", name_th: "หนึ่ง" }, { id: "B2", brand_id: "BR2", name: "Two", name_th: null }], branch_brands: [],
  pos_ow_transfers: [{ source: "s", pos_transfer_id: "t1", transfer_no: "TF-1", from_branch_id: "B1", to_branch_id: "B2", status: "pending_approval", created_at: now, updated_at: now, pos_snapshot: { requested_by: "staff2", items: [{ sku: "A", name: "Item A", qty_requested: 2 }] } }],
  returns: [{ id: "r1", return_no: "RT-1", kind: "void", type: "refund", status: "pending_approval", branch_id: "B1", requested_by: "staff1", refund_amount: "250.00", created_at: now }], return_items: [{ return_id: "r1", sku: "A", name: "Item A", qty: 1 }],
  pos_stock_adjustments: [{ id: "a1", adj_no: "ADJ-1", branch_id: "B1", reason_code: "damage", status: "pending", lines: [{ sku: "A", name: "Item A", delta: -1 }], total_value: -100, requested_by: "mgr1", requested_at: now }],
  pos_count_sessions: [{ id: "c1", count_no: "SC-1", branch_id: "B2", status: "review", submitted_by: "staff2", submitted_at: now, created_by: "hq", created_at: now }],
  pos_count_lines: [{ session_id: "c1", sku: "A", name: "Item A", variance: -1, variance_value: -50, count1_by: "mgr2", count2_by: null }, { session_id: "c1", sku: "B", name: "Item B", variance: 0, variance_value: 0, count1_by: "staff2", count2_by: null }],
};
class Q {
  f: ((r: Row) => boolean)[] = []; one = false; head = false;
  constructor(private t: string) {}
  get(r: Row, c: string) { const [a, b] = c.split("->>"); return b ? (r[a] as Row)?.[b] : r[a]; }
  select(_c?: string, o?: { head?: boolean }) { this.head = !!o?.head; return this; }
  eq(c: string, v: unknown) { this.f.push((r) => this.get(r, c) === v); return this; } neq(c: string, v: unknown) { this.f.push((r) => this.get(r, c) !== v); return this; }
  or(x: string) { const t = x.split(",").map((y) => { const [c, op, ...v] = y.split("."); return [c, op, v.join(".")]; }); this.f.push((r) => t.some(([c, op, v]) => (op === "gte" ? String(this.get(r, c)) >= v : String(this.get(r, c)) === v))); return this; }
  gte(c: string, v: string) { this.f.push((r) => String(this.get(r, c)) >= v); return this; } in(c: string, v: unknown[]) { this.f.push((r) => v.includes(this.get(r, c))); return this; }
  order() { return this; } limit() { return this; }
  then<A>(a: (v: unknown) => A) { const rows = (T[this.t] ?? []).filter((r) => this.f.every((x) => x(r))); return Promise.resolve({ data: this.head ? null : rows, count: rows.length, error: null }).then(a); }
}
const fake: Record<string, unknown> = { "lib/server/ow-gateway": { owConfig: () => ({ source: "s" }) }, "lib/supabase/admin": { supabaseAdmin: () => null },
  "lib/server/guide": { listPeople: async () => T.employees.map((e) => ({ key: e.email, name: String(e.first_name), branch: "", active: e.status === "active", avatar: null, title: null })), personOf: () => null } };
const M = Module as unknown as { _load: (r: string, p: unknown, m: boolean) => unknown }, load0 = M._load;
M._load = (r, p, m) => { const k = Object.keys(fake).find((x) => r.replace(/\.ts$/, "").endsWith(x)); return k ? fake[k] : load0(r, p, m); };
let n = 0; const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
async function main() {
  const R = await import("../src/lib/server/chat-requests"), { pidOf } = await import("../src/lib/server/chat"), { decideRequest } = await import("../src/lib/chat-requests");
  const sb = { from: (t: string) => new Q(t) } as never, c = (id: string) => ({ key: `${id}@corp.test`, pid: "", name: id, actor: id, can: {} }) as never;
  const wait = async (id: string) => (await R.myRequests(sb, c(id))).wait.map((x) => x.no).sort().join();
  const st = await R.staffRights(sb), P = (id: string) => [...st.get(id)!.perms];
  ok(!st.has("gone") && !st.has("noapp"), "คนพ้นสภาพ/ไม่มีสิทธิ์เข้าแอป ไม่นับเป็นผู้อนุมัติ");
  ok(P("mgr1").includes("transfer.approve") && P("mgr1").includes("inventory.adjust_approve"), "ผู้จัดการมีสิทธิ์อนุมัติตามตำแหน่ง");
  ok(await wait("staff1") === "" && await wait("staff2") === "", "พนักงานขายไม่มีเรื่องให้อนุมัติ");
  ok(await wait("mgr1") === "RT-1,TF-1", `ผู้จัดการสาขา 1: เห็นเฉพาะสาขาตน และไม่ใช่ใบปรับที่ตัวเองขอ (${await wait("mgr1")})`);
  ok(await wait("mgr2") === "", "ผู้จัดการสาขา 2 เป็นผู้นับ จึงอนุมัติผลนับเองไม่ได้ และไม่เห็นใบโอนที่ออกจากสาขา 1");
  ok(await wait("brandm") === "SC-1", "ขอบเขตแบรนด์: เห็นสาขาของแบรนด์นั้น");
  ok(await wait("hq") === "ADJ-1,RT-1,SC-1,TF-1", "สำนักงานใหญ่เห็นทุกเรื่อง");
  const mine = (await R.myRequests(sb, c("staff2"))).mine; ok(mine.some((x) => x.no === "TF-1" && !x.can && x.approvers.some((a) => a.pid === pidOf("mgr1@corp.test"))), "ผู้ขอเห็นใบตัวเองและรู้ว่าใครอนุมัติได้");
  ok(!JSON.stringify(mine).includes("@"), "ไม่มีอีเมลในการ์ด");
  const all = [{ kind: "transfer", id: "t1" }, { kind: "return", id: "r1" }, { kind: "adjust", id: "a1" }, { kind: "count", id: "c1" }] as const;
  const s2 = await R.requestCards(sb, c("staff2"), [...all]);
  ok(s2["transfer:t1"] && !s2["return:r1"] && !s2["adjust:a1"], "การ์ดที่ไม่มีสิทธิ์เห็น = ว่าง");
  ok((await R.requestCards(sb, c("nobody"), [...all]))["transfer:t1"] === null, "บัญชีที่ไม่ผูกพนักงานไม่เห็นรายละเอียด");
  const cnt = (await R.requestCards(sb, c("hq"), [...all]))["count:c1"]!; ok(cnt.counted === 2 && cnt.lines.length === 1 && cnt.amount === -50, "ผลนับ: แสดงเฉพาะรายการที่ต่าง");
  ok(!JSON.stringify(cnt).includes("count1_by") && !("counters" in cnt), "ไม่ส่งรหัสผู้นับออกไป");
  const wm = (await R.requestsWith(sb, c("staff2"), pidOf("mgr1@corp.test"))).map((x) => x.no); ok(wm.join() === "TF-1", `ค้างกับผู้จัดการ: เห็นเฉพาะเรื่องที่ตัวเองมีสิทธิ์เห็น (${wm})`);
  ok((await R.requestsWith(sb, c("hq"), pidOf("mgr1@corp.test"))).length === 2, "สำนักงานใหญ่เห็นงานค้างของผู้จัดการครบ");
  const p = await R.requestPulse(sb, c("mgr1")); ok(p.wait.length === 2 && !JSON.stringify(p).includes("Item A"), "ป้ายแจ้งเตือนมีแค่เลขที่");
  ok(decideRequest({ kind: "transfer", id: "x" }, false, " no ").url === "/api/pos/ow-transfers" && decideRequest({ kind: "count", id: "x" }, true, "").body.action === "approve" && decideRequest({ kind: "return", id: "x" }, false, "n").body.approve === false, "คำตัดสินไปเส้นทางอนุมัติเดิม");
  const tm = await R.teamSuggest(sb, c("staff1")); ok(tm[0].kind === "branch" && tm[0].pids.length === 3 && tm[1].kind === "approvers" && tm.every((x) => !x.name.includes("Two")), `กลุ่มสำเร็จรูป: ทีมสาขาตัวเอง + ผู้อนุมัติ (${tm.map((x) => x.kind + x.pids.length)})`);
  console.log(`PASS ${n} ข้อ`);
}
main().then(() => process.exit(0), (e) => { console.error("FAIL", e.message ?? e); process.exit(1); });
