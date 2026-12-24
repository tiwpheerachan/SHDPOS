// ทดสอบ /api/forms และ /api/traffic ทั้งเส้นทางกับ PGlite (ฐานในหน่วยความจำ) — ไม่แตะฐานจริง
//   npx tsx --tsconfig tsconfig.json scripts/test-forms-api.ts
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { cleanAnswers, cleanFields, missing, scoreOf, visible, type FormField } from "../src/lib/forms";
import { dayMath, daysInMonth } from "../src/lib/daily-report";
import { reportsXlsx, sheetRows } from "../src/lib/daily-sheet";
import { checkFormulas, compute, forBranch, moneyFields, parseFormula } from "../src/lib/form-calc";
import { packRows, sampleReport } from "../src/lib/form-result";
import { fillDaily } from "../src/lib/daily-fill";
import { METRICS } from "../src/lib/forms";
import { dayNum, dayStr } from "../src/lib/count-schedule";
import { dayCells, hourly, sumCells, type TrafficRow } from "../src/lib/traffic";

const db = new PGlite(), val = (v: unknown) => (v !== null && typeof v === "object" && !(v instanceof Date) ? (Array.isArray(v) && (!v.length || typeof v[0] !== "object") ? v : JSON.stringify(v)) : v);
const CAST: Record<string, string> = { fields: "::jsonb", history: "::jsonb", answers: "::jsonb", access: "::jsonb", scope: "::jsonb", public_opts: "::jsonb", items: "::jsonb", thr: "::jsonb", payload: "::jsonb" };
class Q {
  w: string[] = []; p: unknown[] = []; cols = "*"; ord: string[] = []; lim = ""; op = "select"; data: Record<string, unknown>[] = []; ret = false; one = 0; conflict = ""; ignore = false;
  constructor(private t: string, private args: unknown[] = []) { this.p = [...args]; }
  private c(col: string, o: string, v: unknown) { this.p.push(v); this.w.push(`${col} ${o} $${this.p.length}`); return this; }
  head = false; select(c = "*", o?: { head?: boolean }) { this.cols = o?.head ? "count(*)::int as n" : c; this.head = !!o?.head; this.ret = true; return this; }
  insert(d: object | object[]) { this.op = "insert"; this.data = (Array.isArray(d) ? d : [d]) as never; return this; }
  upsert(d: object | object[], o: { onConflict: string; ignoreDuplicates?: boolean }) { this.conflict = o.onConflict; this.ignore = !!o.ignoreDuplicates; return this.insert(d); }
  update(d: object) { this.op = "update"; this.data = [d as never]; return this; } delete() { this.op = "delete"; return this; }
  eq(c: string, v: unknown) { return this.c(c, "=", v); } neq(c: string, v: unknown) { return this.c(c, "<>", v); } gte(c: string, v: unknown) { return this.c(c, ">=", v); } lte(c: string, v: unknown) { return this.c(c, "<=", v); }
  is(c: string, _v: null) { this.w.push(`${c} is null`); return this; }
  in(c: string, v: unknown[]) { this.w.push(`${c} in (${v.map((x) => { this.p.push(x); return `$${this.p.length}`; }).join(",") || "null"})`); return this; }
  order(c: string, o?: { ascending: boolean }) { this.ord.push(`${c} ${o?.ascending === false ? "desc" : "asc"}`); return this; }
  limit(n: number) { this.lim = ` limit ${n}`; return this; } range(a: number, b: number) { this.lim = ` limit ${b - a + 1} offset ${a}`; return this; }
  single() { this.one = 1; return this; } maybeSingle() { this.one = 2; return this; }
  async run() {
    try {
      let sql = ""; const where = () => (this.w.length ? ` where ${this.w.join(" and ")}` : ""), put = (k: string, v: unknown) => { this.p.push(CAST[k] ? JSON.stringify(v) : val(v)); return `$${this.p.length}${CAST[k] ?? ""}`; };
      if (this.op === "select") sql = `select ${this.cols} from ${this.t}${where()}${this.ord.length ? ` order by ${this.ord.join(",")}` : ""}${this.lim}`;
      else if (this.op === "delete") sql = `delete from ${this.t}${where()}`;
      else if (this.op === "insert") { const ks = Object.keys(this.data[0]).filter((k) => this.data[0][k] !== undefined); sql = `insert into ${this.t}(${ks.join(",")}) values ${this.data.map((r) => `(${ks.map((k) => put(k, r[k])).join(",")})`).join(",")}${this.conflict ? ` on conflict (${this.conflict}) do ${this.ignore ? "nothing" : `update set ${ks.map((k) => `${k}=excluded.${k}`).join(",")}`}` : ""}${this.ret ? ` returning ${this.cols}` : ""}`; }
      else { const set = Object.entries(this.data[0]).map(([k, v]) => `${k}=${put(k, v)}`).join(","); sql = `update ${this.t} set ${set}${where()}${this.ret ? ` returning ${this.cols}` : ""}`; }
      const res = await db.query(sql, this.p, { parsers: { 1082: (s: string) => s } }), rows = JSON.parse(JSON.stringify(res.rows));
      if (this.one === 1 && rows.length !== 1) throw Error("not single");
      if (this.head) return { data: null, count: rows[0].n, error: null };
      return { data: this.one ? rows[0] ?? null : rows, error: null };
    } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
  }
  then<A, B>(a: (v: never) => A, b?: (e: unknown) => B) { return this.run().then(a as never, b); }
}
const U = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, B1 = U(11), B2 = U(12), BR1 = U(1), BR2 = U(2);
const files = new Map<string, unknown>();
const sb = { from: (t: string) => new Q(t), rpc: (fn: string, a: Record<string, unknown>) => { const ks = Object.keys(a); return new Q(`${fn}(${ks.map((k, i) => `${k} => $${i + 1}${k === "p_acl" || k === "p_rows" ? "::jsonb" : ""}`).join(",")})`, ks.map((k) => ((k === "p_acl" || k === "p_rows") && a[k] ? JSON.stringify(a[k]) : a[k]))); },
  storage: { from: () => ({ createSignedUrl: async (p: string) => ({ data: { signedUrl: `https://f.test/${p}` } }), createSignedUrls: async (ps: string[]) => ({ data: ps.map((p) => ({ signedUrl: `https://f.test/${p}` })) }), upload: async (p: string, b: unknown) => { files.set(p, b); return { data: {}, error: null }; }, remove: async () => ({ error: null }) }) } };
type Who = { id: number; branches: string[] | null; brands: string[] | null; perms: string[]; sales?: unknown; scope?: string; role?: string };
let who: Who;
const fake: Record<string, unknown> = {
  "lib/supabase/admin": { supabaseAdmin: () => sb }, "lib/sso/session-cookie": { SSO_COOKIE: "s", readSession: () => ({ email: `u${who.id}@corp.test`, name: `U${who.id}` }) },
  "lib/sso/grants": { resolveAuthz: async () => ({ allowed: true, role: who.role ?? "staff", employee_id: U(who.id), data_scope: who.scope ?? "branch" }) }, "lib/sso/guard": { hasPerm: (_e: string, _a: unknown, p: string) => who.perms.includes(p) },
  "lib/sso/scope": { visibleBranchIds: async () => who.branches, visibleBrandIds: () => who.brands },
  "lib/sso/access": { aclFor: async () => (who.sales === undefined ? { pairs: [], nb: "none" } : who.sales), aclAny: (a: { pairs: unknown[] } | null) => a === null || a.pairs.length > 0, aclOk: (a: unknown) => a === null },
};
const Mo = Module as unknown as { _load: (r: string, p: unknown, m: boolean) => unknown }, load0 = Mo._load;
Mo._load = (r, p, m) => { const k = Object.keys(fake).find((x) => r.replace(/\.ts$/, "").endsWith(x)); return k ? fake[k] : load0(r, p, m); };
let n = 0; const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
const throws = (f: () => unknown, m: string) => { assert.throws(f, m); n++; };

async function main() {
  // ── กฎคะแนน/คำตอบ/ตัวเลข (ไม่ใช้ฐาน) ──
  const F = cleanFields([{ id: "s", type: "section", label: "ความสะอาด" }, { id: "a", type: "check", label: "พื้นสะอาด", weight: 2 }, { id: "b", type: "check", label: "ถังดับเพลิง", critical: true, photo_on_fail: true }, { id: "c", type: "text", label: "แก้อย่างไร", show_if_fail: "a" }, { id: "d", type: "score", label: "บริการ", max: 5, weight: 2 }]);
  ok(F[1].required && !("required" in F[0]), "ค่าเริ่มต้น: บังคับตอบ ยกเว้นหัวข้อ");
  throws(() => cleanFields([{ id: "a", type: "section", label: "x" }]), "มีแต่หัวข้อไม่ได้"); throws(() => cleanFields([{ id: "a", type: "choice", label: "x", options: ["1"] }]), "ตัวเลือกอย่างน้อย 2"); throws(() => cleanFields([{ id: "a", type: "text", label: "x", show_if_fail: "zz" }]), "เงื่อนไขอ้างข้อที่ไม่มี");
  let s = scoreOf(F, { a: { v: "pass" }, b: { v: "pass" }, d: { v: 4 } }, 80); ok(s.score === 4.6 && s.max === 5 && s.pct === 92 && s.passed, "คะแนนถ่วงน้ำหนัก");
  s = scoreOf(F, { a: { v: "pass" }, b: { v: "fail" }, d: { v: 5 } }, 50); ok(s.pct === 80 && s.passed === false && s.critical.length === 1, "ข้อสำคัญไม่ผ่าน = ไม่ผ่านทั้งฟอร์ม แม้คะแนนถึง");
  s = scoreOf(F, { a: { v: "na" }, b: { v: "na" } }, 80); ok(s.max === 0 && s.passed === null, "ไม่เกี่ยวข้อง ไม่คิดคะแนน");
  ok(!visible(F[3], { a: { v: "pass" } }) && missing(F[3], { a: { v: "pass" } }) === null && missing(F[3], { a: { v: "fail" } }) === "answer" && missing(F[2], { b: { v: "fail" } }) === "photo", "คำถามต่อเนื่องและรูปบังคับเมื่อไม่ผ่าน");
  const PH = cleanFields([{ id: "a", type: "check", label: "ชั้นวาง", photo_must: true, photo_on_fail: true, photo_min: 2 }, { id: "b", type: "text", label: "เล่า", required: false, photo_must: true }, { id: "c", type: "photo", label: "รูปงาน", photo_min: 3 }, { id: "d", type: "section", label: "หัวข้อ", photo_must: true }]);
  ok(PH[0].photo_must && PH[0].photo_min === 2 && !PH[0].photo_on_fail && PH[2].photo_min === 3 && !PH[3].photo_must && JSON.stringify(cleanFields(PH)) === JSON.stringify(PH), "ข้อที่ต้องถ่ายรูป: เก็บจำนวน ใช้แทนรูปเมื่อไม่ผ่าน หัวข้อไม่มีรูป ตรวจซ้ำได้ค่าเดิม");
  ok(missing(PH[0], {}) === "answer" && missing(PH[0], { a: { v: "pass", files: ["1"] } }) === "photo" && missing(PH[0], { a: { v: "pass", files: ["1", "2"] } }) === null && missing(PH[0], { a: { v: "na" } }) === null, "ผ่านก็ต้องมีรูปครบจำนวน · ไม่เกี่ยวไม่ต้องถ่าย");
  ok(missing(PH[1], {}) === null && missing(PH[1], { b: { v: "x" } }) === "photo" && missing(PH[2], { c: { files: ["1", "2"] } }) === "photo" && missing(PH[2], { c: { files: ["1", "2", "3"] } }) === null, "ข้อไม่บังคับ: ตอบแล้วจึงต้องมีรูป · ข้อรูปถ่ายนับจำนวน");
  for (const m of [0, 21, 1.5]) throws(() => cleanFields([{ id: "a", type: "photo", label: "x", photo_min: m }]), `จำนวนรูปผิด ${m}`); throws(() => cleanFields([{ id: "a", type: "text", label: "x", photo_must: true }], "standard", "public"), "ฟอร์มสาธารณะบังคับรูปไม่ได้");
  const T = (o: Partial<TrafficRow>): TrafficRow => ({ id: "x", branch_id: "b", at: "", day: "d1", hr: 10, groups: 1, people: 1, source: null, outcome: "looking", reason: null, brand_id: null, interest: null, note: null, by: null, ...o });
  const rows = [T({ groups: 6 }), T({ outcome: "bought", hr: 11 }), T({ outcome: "service" })], sales = [{ branch_id: "b", day: "d1", hr: 14, bills: 2, amount: 3000 }, { branch_id: "b", day: "d2", hr: 9, bills: 5, amount: 900 }], cells = dayCells(rows, sales, []), sum = sumCells(cells);
  ok(sum.buyers === 2 && sum.chances === 8 && sum.rate === 0.25 && sum.service === 1, "ผู้ซื้อใช้ค่าที่มากกว่าระหว่างบิลกับที่กด · บริการไม่ถ่วงอัตรา"); ok(sum.unlogged === 1 && sum.amount === 3000, "วันที่ไม่ได้บันทึกคนเข้าไม่เอามาคิด");
  const h = hourly(rows, sales, cells); ok(h.reduce((a, x) => a + x.buyers, 0) === 2 && h.reduce((a, x) => a + x.others, 0) === 6, "รายชั่วโมงรวมเท่ายอดวัน");

  // ── ฐานในหน่วยความจำ ──
  const M = (f: string) => fs.readFileSync(path.join(__dirname, "../../supabase/migrations", f), "utf8"), grab = (x: string, a: string, b: string) => x.slice(x.indexOf(a), x.indexOf(b, x.indexOf(a)) + b.length);
  await db.exec(fs.readFileSync(path.join(__dirname, "test-forms-db.mjs"), "utf8").match(/BASE = `([\s\S]*?)`;/)![1]);
  await db.exec("alter table branches add branch_type text default 'store'; alter table brands add name_th text; alter table brands add logo_url text; create table branch_brands(branch_id uuid, brand_id uuid); create table audit_logs(action text, actor_id uuid, actor_name text, branch_id uuid, ref_table text, ref_id text, before_data jsonb, after_data jsonb);");
  const { NextRequest } = await import("next/server"), A = await import("../src/app/api/forms/route"), T2 = await import("../src/app/api/traffic/route"), RP = await import("../src/app/api/forms/report/route"), TG = await import("../src/app/api/forms/targets/route"), X = await import("../src/app/api/forms/files/route");
  const H = { cookie: "s=1", host: "localhost", origin: "http://localhost" };
  const get = async (u: string) => { const r = await (u.startsWith("/api/forms/report") ? RP : u.startsWith("/api/forms/targets") ? TG : u.startsWith("/api/forms") ? A : T2).GET(new NextRequest(`http://localhost${u}`, { headers: H })); return { s: r.status, j: await r.json() }; };
  const post = async (u: string, b: object, h: Record<string, string> = {}) => { const r = await (u === "forms/targets" ? TG : u === "forms" ? A : T2).POST(new NextRequest(`http://localhost/api/${u}`, { method: "POST", headers: { ...H, ...h }, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
  const boss: Who = { id: 21, branches: null, brands: null, perms: ["form.manage", "form.plan", "form.review", "traffic.view", "form.fill", "traffic.log"], sales: null }, staff: Who = { id: 22, branches: [B1], brands: [BR1], perms: ["form.fill", "traffic.log"] }, lead: Who = { id: 23, branches: [B2], brands: [BR2], perms: ["form.manage", "form.plan", "form.review", "form.fill", "traffic.view", "traffic.log"], sales: { pairs: [{ b: BR2, r: "all" }], nb: "none" } };
  who = boss; ok((await get("/api/forms?part=admin")).j.ready === false && (await get("/api/traffic")).j.ready === false, "ยังไม่ลงฐาน: หน้าเว็บรู้และไม่พัง");
  await db.exec(grab(M("0098_legacy_compact_customer.sql"), "create function legacy_lines_norm", "$$;")); await db.exec(grab(M("0112_brand_access.sql"), "create or replace function acl_ok", "    end)\n$$;")); await db.exec(M("0181_store_forms_traffic.sql"));
  await db.exec(`insert into brands(id,name) values('${BR1}','A'),('${BR2}','B'); insert into branches(id,name,code,brand_id,pos_go_live_date) values('${B1}','S1','1','${BR1}','2020-01-01'),('${B2}','S2','2','${BR2}','2020-01-01'); insert into employees(id,first_name) values('${U(21)}','Boss'),('${U(22)}','Staff'),('${U(23)}','Lead'); insert into products values('${U(31)}','${BR1}');`);
  const now0 = Date.now; Date.now = () => now0() + 31_000; // พ้นเวลาจำผล "ยังไม่ลงฐาน"
  const { bkkToday } = await import("../src/lib/count-schedule"), today = bkkToday();

  who = staff; ok((await get("/api/forms?part=admin")).s === 403 && (await post("forms", { action: "form_save", form: {} })).s === 403, "พนักงานเปิดหน้าหัวหน้า/สร้างแม่แบบไม่ได้");
  who = lead; const fields = [...F, { id: "e", type: "auto", label: "ยอดขาย", metric: "sales" }] as FormField[];
  ok((await post("forms", { action: "form_save", form: { name: "กลาง", fields, brand_id: null } })).s === 403 && (await post("forms", { action: "form_save", form: { name: "แบรนด์อื่น", fields, brand_id: BR1 } })).s === 403, "ผู้ดูแลแบรนด์เดียวสร้างแม่แบบกลาง/แบรนด์อื่นไม่ได้");
  who = boss; ok((await post("forms", { action: "form_save", form: { name: "x1", fields } }, { origin: "https://evil.test" })).s === 403, "เว็บอื่นสั่งแทนไม่ได้");
  const f1 = await post("forms", { action: "form_save", form: { name: "ตรวจร้าน", fields, brand_id: BR1, pass_pct: 80 } }); ok(f1.s === 200, JSON.stringify(f1.j));
  const plan = { form_id: f1.j.id, name: "ตรวจทุกวัน", branch_ids: [B1], freq: "daily", every: 1, start_date: today, start_time: "00:00", window_min: 1440 };
  ok((await post("forms", { action: "plan_save", plan: { ...plan, branch_ids: [B1, B2] } })).s === 400, "สาขาที่ไม่ได้ขายแบรนด์นั้นใส่ไม่ได้");
  const p1 = await post("forms", { action: "plan_save", plan }); ok(p1.s === 200, JSON.stringify(p1.j));
  who = lead; ok((await post("forms", { action: "plan_save", plan })).s >= 403, "ตั้งตารางให้สาขานอกขอบเขตไม่ได้"); ok(!(await get("/api/forms?part=admin")).j.forms.length, "ไม่เห็นแม่แบบของแบรนด์อื่น");
  who = staff; const st = await get(`/api/forms?part=store&branch_id=${B1}`), run = st.j.runs.find((r: { run_date: string }) => r.run_date === today); ok(run?.phase === "open" && st.j.runs.length === 15, `งานขึ้นหน้าร้านตามตาราง (${st.j.runs?.length})`);
  ok((await get(`/api/forms?part=store&branch_id=${B2}`)).s === 403, "ดูงานสาขาอื่นไม่ได้");
  const sub = (o: object) => post("forms", { action: "submit", run_id: run.id, client_id: U(91), form_version: 1, ...o });
  ok((await sub({ answers: { a: { v: "pass" } } })).j.error.includes("ถังดับเพลิง"), "ตอบไม่ครบส่งไม่ได้ และบอกว่าข้อไหน");
  ok((await sub({ answers: { a: { v: "pass" }, b: { v: "fail", files: [U(99)] }, d: { v: 4 } } })).j.error.includes("ยังไม่ครบ ต้องมีอย่างน้อย 1 รูป"), "รูปที่ไม่มีจริงไม่นับ");
  const upl = async (field: string, name = "a.jpg", type = "image/jpeg") => { const fd = new FormData(); fd.set("run_id", run.id); fd.set("field_id", field); fd.set("file", new File(["x"], name, { type })); const r = await X.POST(new NextRequest("http://localhost/api/forms/files", { method: "POST", headers: H, body: fd })); return { s: r.status, j: await r.json() }; };
  ok((await upl("b", "a.html", "text/html")).s === 400 && (await upl("zz")).s === 409, "รับเฉพาะรูป และต้องเป็นข้อที่มีจริง");
  const ph = await upl("b"); ok(ph.s === 200, JSON.stringify(ph.j));
  who = lead; ok((await upl("b")).s === 403, "คนนอกสาขาแนบรูปไม่ได้"); who = staff;
  ok((await sub({ form_version: 0, answers: {} })).s === 409, "แม่แบบเปลี่ยนระหว่างกรอก: ให้โหลดใหม่");
  const good = { a: { v: "fail" }, b: { v: "fail", files: [ph.j.file.id] }, c: { v: "ถูพื้นใหม่" }, d: { v: 4 } }, r1 = await sub({ answers: good }); ok(r1.s === 200 && r1.j.passed === false && r1.j.fails === 2, JSON.stringify(r1.j));
  ok((await sub({ answers: good })).j.duplicate && (await sub({ client_id: U(92), answers: good })).s === 409, "ส่งซ้ำไม่เบิ้ล · อีกคนส่งทับไม่ได้");
  ok((await upl("b")).s === 409, "ส่งแล้วแนบรูปเพิ่มไม่ได้");
  ok((await post("forms", { action: "review", run_id: run.id, result: "ok" })).s === 403, "พนักงานตรวจผลไม่ได้");
  who = { ...staff, perms: [...staff.perms, "form.review"] }; ok((await post("forms", { action: "review", run_id: run.id, result: "ok" })).s === 403, "ตรวจงานที่ตัวเองกรอกไม่ได้");
  who = boss; ok((await post("forms", { action: "review", run_id: run.id, result: "return", note: "" })).s === 400 && (await post("forms", { action: "review", run_id: run.id, result: "return", note: "ถ่ายรูปใหม่" })).s === 200, "ส่งกลับต้องบอกเหตุผล");
  who = staff; let d = await get(`/api/forms?run=${run.id}`); ok(d.j.run.phase === "returned" && d.j.run.return_note === "ถ่ายรูปใหม่" && d.j.answers.c.v === "ถูพื้นใหม่" && d.j.can.fill && d.j.files.length === 1, "งานที่ส่งกลับ: คำตอบเดิมและรูปยังอยู่");
  ok((await sub({ client_id: U(93), answers: { ...good, a: { v: "pass" }, b: { v: "pass" } } })).j.passed === true, "แก้แล้วส่งใหม่ได้");
  who = boss; ok((await post("forms", { action: "review", run_id: run.id, result: "ok" })).s === 200, "หัวหน้ารับผล");
  // แชร์ใบผลลัพธ์เป็นลิงก์
  process.env.DOC_SHARE_SECRET = "t".repeat(40); await db.exec("create table pos_report_snapshots(id uuid primary key default gen_random_uuid(), report text not null default 'sales', title text not null, payload jsonb not null, created_by uuid not null, created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz, view_count int not null default 0)");
  const SH = await import("../src/app/api/forms/share/route"), PR = await import("../src/app/api/share/result/[token]/route");
  const share = async (m: "GET" | "POST" | "DELETE", o: { q?: string; b?: object; h?: Record<string, string> }) => { const r = await SH[m](new NextRequest(`http://localhost/api/forms/share${o.q ?? ""}`, { method: m, headers: { ...H, ...o.h }, ...(o.b ? { body: JSON.stringify(o.b) } : {}) })); return { s: r.status, j: await r.json() }; };
  const openLink = async (url: string) => { const token = url.split("/").pop()!, r = await PR.GET(new NextRequest(`http://localhost${url}`), { params: { token } }); return { s: r.status, j: await r.json() }; };
  ok((await share("POST", { b: { run_id: run.id, days: 7 } })).s === 403, "ไม่มีสิทธิ์แชร์: สร้างลิงก์ไม่ได้"); const bossS: Who = { ...boss, perms: [...boss.perms, "report.share"] }, leadS: Who = { ...lead, perms: [...lead.perms, "report.share"] }, staffS: Who = { ...staff, perms: [...staff.perms, "report.share"] };
  who = leadS; ok((await share("POST", { b: { run_id: run.id, days: 7 } })).s >= 403 && (await share("GET", { q: `?run=${run.id}` })).s >= 403, "คนนอกสาขาแชร์ไม่ได้และไม่เห็นลิงก์");
  who = bossS; ok((await share("POST", { b: { run_id: run.id, days: 7 }, h: { origin: "https://evil.test" } })).s === 403 && (await share("POST", { b: { run_id: run.id, days: 365 } })).s === 400, "เว็บอื่นสั่งแทน/อายุลิงก์เกินไม่ได้");
  const sl = await share("POST", { b: { run_id: run.id, days: 7 } }); ok(sl.s === 200 && sl.j.link.url.startsWith("/share/result/"), JSON.stringify(sl.j)); let op = await openLink(sl.j.link.url);
  ok(op.s === 200 && op.j.kind === "form" && op.j.result.score.pct === 92 && op.j.result.rows.find((x: { label: string }) => x.label === "พื้นสะอาด").check === "pass" && op.j.result.rows.some((x: { photos?: string[] }) => x.photos?.[0]?.startsWith("https://f.test/")), `เปิดลิงก์เห็นใบ ${JSON.stringify(op.j)}`);
  ok(!new RegExp(`${U(22)}|${B1}|${BR1}|${run.id}`).test(JSON.stringify({ ...op.j, result: { ...op.j.result, rows: op.j.result.rows.map((x: object) => ({ ...x, photos: undefined })) } })), "เนื้อหาในลิงก์ไม่มีรหัสพนักงาน สาขา หรือแบรนด์ (ที่อยู่ไฟล์รูปเป็นลิงก์ชั่วคราว)"); ok((await openLink(sl.j.link.url.slice(0, -2) + "xx")).s === 404, "แก้ลิงก์แล้วเปิดไม่ได้");
  ok((await share("GET", { q: `?run=${run.id}` })).j.links[0].views === 1, "นับการเปิด"); who = staffS; ok(!(await share("GET", { q: `?run=${run.id}` })).j.links.length && (await share("DELETE", { q: `?id=${sl.j.link.id}` })).s === 403, "พนักงานไม่เห็นและปิดลิงก์ของคนอื่นไม่ได้");
  who = bossS; ok((await share("DELETE", { q: `?id=${sl.j.link.id}` })).s === 200 && (await openLink(sl.j.link.url)).s === 410 && !(await share("GET", { q: `?run=${run.id}` })).j.links.length, "ปิดลิงก์แล้วเปิดไม่ได้");
  const sx = await share("POST", { b: { run_id: run.id, days: 1 } }); await db.query("update pos_report_snapshots set expires_at = now() - interval '1 minute' where id = $1", [sx.j.link.id]); ok((await openLink(sx.j.link.url)).s === 410, "หมดอายุแล้วเปิดไม่ได้"); who = boss;
  await post("forms", { action: "form_save", form: { id: f1.j.id, version: 1, name: "ตรวจร้าน 2", fields: [F[1]], brand_id: BR1 } }); d = await get(`/api/forms?run=${run.id}`); ok(d.j.fields.length === fields.length && d.j.submission.pct === 92, "แก้แม่แบบทีหลัง ผลเก่าไม่เปลี่ยน");
  ok((await post("forms", { action: "form_save", form: { id: f1.j.id, version: 1, name: "ชน", fields: [F[1]], brand_id: BR1 } })).s === 409, "สองคนแก้แม่แบบชนกัน");
  ok((await post("forms", { action: "form_active", id: f1.j.id, active: false })).s === 409, "ปิดแม่แบบที่ยังมีตารางใช้อยู่ไม่ได้");
  await post("forms", { action: "plan_active", id: p1.j.id, active: false }); const left = (await db.query("select count(*)::int c from pos_form_runs")).rows[0] as { c: number }; ok(left.c === 1, "ปิดตาราง: งานที่ยังไม่ทำหายไป งานที่ส่งแล้วอยู่ครบ");
  await post("forms", { action: "plan_active", id: p1.j.id, active: true }); ok(((await db.query("select count(*)::int c from pos_form_runs")).rows[0] as { c: number }).c === 22, "เปิดตารางใหม่: งานกลับมา ไม่เบิ้ล");
  who = staff; const adhoc = await post("forms", { action: "run_new", branch_id: B1, form_id: f1.j.id }); ok(adhoc.s === 200, "พนักงานเปิดกรอกเองนอกตารางได้");
  ok((await post("forms", { action: "run_cancel", run_id: adhoc.j.id, reason: "ทดสอบ" })).s === 403, "พนักงานยกเลิกงานไม่ได้"); who = boss;
  await post("forms", { action: "run_cancel", run_id: adhoc.j.id, reason: "ทดสอบ" }); who = staff; ok((await sub({ run_id: adhoc.j.id, client_id: U(94), form_version: 2, answers: { a: { v: "pass" } } })).s === 409, "งานที่ยกเลิกแล้วส่งไม่ได้");

  // ── ลูกค้าเข้าร้าน ──
  const add = (o: object) => post("traffic", { action: "add", client_id: crypto.randomUUID(), branch_id: B1, outcome: "looking", ...o }), c1 = crypto.randomUUID();
  ok((await add({ client_id: c1, groups: 3, people: 5, source: "walk_by", reason: "price" })).s === 200 && (await add({ client_id: c1 })).j.duplicate, "บันทึกได้ และส่งซ้ำไม่เบิ้ล");
  ok((await add({ branch_id: B2 })).s === 403 && (await add({ outcome: "zz" })).s === 400 && (await add({ at: new Date(Date.now() - 9 * 86400_000).toISOString() })).s === 400 && (await add({ at: new Date(Date.now() + 86400_000).toISOString() })).s === 400, "สาขาอื่น / ค่าผิด / ย้อนหลังเกิน / ล่วงหน้า ไม่ได้");
  await add({ outcome: "bought", reason: "price" }); await db.query(`insert into orders(branch_id,status,grand_total,created_at) values($1,'completed',1500,now()),($1,'completed',500,now())`, [B1]);
  const day = await get(`/api/traffic?branch_id=${B1}&day=${today}`); ok(day.j.rows.length === 2 && day.j.rows.every((r: { mine: boolean; created_by?: string }) => r.mine && !r.created_by) && day.j.sales === null, "พนักงานที่ไม่มีสิทธิ์ยอดขาย: เห็นที่บันทึก ไม่เห็นยอด");
  ok(day.j.rows.find((r: { outcome: string }) => r.outcome === "bought").reason === null, "ซื้อแล้วไม่เก็บเหตุผลที่ไม่ซื้อ");
  ok((await get("/api/traffic")).s === 403, "พนักงานเปิดรายงานทุกสาขาไม่ได้");
  who = boss; const rep = await get("/api/traffic"), S2 = sumCells(dayCells(rep.j.rows, rep.j.sales, rep.j.closed)); ok(S2.buyers === 2 && S2.chances === 5 && S2.amount === 2000 && S2.rate === 0.4, `จับคู่กับยอดขาย ${JSON.stringify(S2)}`);
  who = lead; const r2 = await get("/api/traffic"); ok(!r2.j.rows.length && !r2.j.sales.length && r2.j.branches.length === 1 && r2.j.brands.length === 1, "หัวหน้าสาขาอื่นไม่เห็นข้อมูลสาขานี้");
  who = staff; const id = day.j.rows[0].id; who = { ...staff, id: 23 }; ok((await post("traffic", { action: "remove", id })).s === 403, "ลบรายการของคนอื่นไม่ได้"); who = staff;
  ok((await post("traffic", { action: "update", id, outcome: "interested", groups: 2 })).s === 200 && (await post("traffic", { action: "remove", id })).s === 200 && (await get(`/api/traffic?branch_id=${B1}`)).j.rows.length === 1, "แก้และลบของตัวเองได้");
  ok((await post("traffic", { action: "close", branch_id: B1, day: today })).s === 200 && (await get(`/api/traffic?branch_id=${B1}`)).j.closed.length === 1, "ยืนยันวันครบ");

  // ── สูตรใบรายงาน: ตรงกับใบตัวอย่างของหน้าร้าน (22 ธ.ค. เป้า 350,000 สะสม 273,077 วันนี้ 1,890) ──
  const ex = dayMath({ day: "2026-12-22", target: 350000, before: 273077 - 1890, walkin: 1890, col: 0 });
  ok(Math.round(ex.avg) === 12413 && Math.round(ex.forecast) === 384790 && Math.round(ex.todayTarget!) === 8757 && Math.round(ex.todayAch! * 100) === 22 && Math.round(ex.gap!) === 76923 && (ex.ach! * 100).toFixed(2) === "78.02", `สูตรตรงใบตัวอย่าง ${JSON.stringify(ex)}`);
  // ── รายงานขายประจำวัน (0183) ──
  who = boss; ok((await get("/api/forms/report")).j.ready === false && (await post("forms", { action: "form_save", form: { name: "จำกัดคน", fields: [F[1]], brand_id: null, access: { fill: { roles: ["manager"] } } } })).s === 503, "ยังไม่ลง 0183: ฟอร์มเดิมใช้ได้ ส่วนใหม่บอกชัด");
  await db.exec(M("0183_daily_sales_report.sql")); await db.exec(M("0183_daily_sales_report.sql")); const now1 = Date.now; Date.now = () => now1() + 31_000;
  const all = [...boss.perms, "form.view", "sales.target"], chief: Who = { ...boss, perms: all, role: "hq" };
  const DF = [{ id: "au", type: "auto", label: "เป้า", metric: "target" }, { id: "ap", type: "auto", label: "%", metric: "mtd_ach" }, { id: "w", type: "number", label: "เข้า", slot: "walkins", prefill: "visits" }, { id: "np", type: "list", label: "ไม่ซื้อ", slot: "nonpurchase", required: false, prefill: "lost" }, { id: "x", type: "text", label: "อื่น", required: false }];
  who = chief; ok((await post("forms", { action: "form_save", form: { name: "Daily", fields: DF.filter((x) => x.id !== "w"), layout: "daily_sales" } })).s === 400, "ใบรายงานต้องมีลูกค้าเข้าร้าน");
  const f2 = await post("forms", { action: "form_save", form: { name: "Daily", fields: DF, layout: "daily_sales", brand_id: null, access: { fill: { roles: ["manager"], people: [U(22)] }, view: { roles: ["hq"] } } } }); ok(f2.s === 200, JSON.stringify(f2.j));
  const yest = dayStr(dayNum(today) - 1), as = (o: object) => post("forms", { action: "run_assign", form_id: f2.j.id, branch_ids: [B1], day: yest, ...o });
  ok((await as({ day: dayStr(dayNum(today) - 40) })).s === 400 && (await as({ branch_ids: [] })).s === 400, "ย้อนหลังเกิน 31 วัน / ไม่เลือกสาขา ไม่ได้");
  who = staff; ok((await as({})).s === 403, "พนักงานส่งงานให้สาขาไม่ได้"); who = chief;
  const a1 = await as({}), a2 = await as({ branch_ids: [B1, B2] }); ok(a1.j.added === 1 && a2.j.added === 1 && a2.j.skipped === 1, `ส่งงานย้อนหลัง กดซ้ำไม่เบิ้ล ${JSON.stringify([a1.j, a2.j])}`);
  const tg = (rows: object[], month = yest.slice(0, 7)) => post("forms/targets", { month, rows });
  who = staff; ok((await tg([{ branch_id: B1, amount: 5, was: null }])).s === 403, "พนักงานตั้งเป้าไม่ได้");
  who = { ...lead, perms: [...lead.perms, "sales.target"] }; ok((await tg([{ branch_id: B1, amount: 5, was: null }])).s === 403, "ตั้งเป้าสาขานอกขอบเขตไม่ได้"); who = chief;
  ok((await tg([{ branch_id: B1, amount: 31000, was: null }])).s === 200 && (await tg([{ branch_id: B1, amount: 1, was: null }])).s === 409 && (await tg([{ branch_id: B1, amount: -1, was: 31000 }])).s === 400, "ตั้งเป้าได้ · คนอื่นแก้ไปก่อนไม่ทับ · ติดลบไม่ได้");
  await db.query(`insert into orders(branch_id,status,grand_total,channel,created_at) values($1,'completed',700,'offline',$2),($1,'completed',300,'online',$2),($1,'voided',999,'offline',$2)`, [B1, `${yest}T05:00:00Z`]);
  await db.query(`insert into pos_traffic(client_id,branch_id,at,groups,people,outcome,reason,interest,created_by) values(gen_random_uuid(),$1,$2,4,4,'looking','price','X50',$3)`, [B1, `${yest}T06:00:00Z`, U(22)]);
  const mine = (await db.query("select id from pos_form_runs where form_id=$1 and branch_id=$2", [f2.j.id, B1])).rows[0] as { id: string };
  who = { ...staff, id: 24 }; ok((await get(`/api/forms?run=${mine.id}`)).s >= 403 && !(await get(`/api/forms?part=store&branch_id=${B1}`)).j.forms.some((x: { id: string }) => x.id === f2.j.id) && (await post("forms", { action: "run_new", branch_id: B1, form_id: f2.j.id })).s === 403, "คนที่ไม่อยู่ในรายชื่อ: ไม่เห็นงาน เปิดเองไม่ได้");
  ok((await post("forms", { action: "submit", run_id: mine.id, client_id: U(70), form_version: 1, answers: { w: { v: 9 } } })).s === 403, "คนที่ไม่อยู่ในรายชื่อส่งไม่ได้");
  who = staff; const dd = await get(`/api/forms?run=${mine.id}`); ok(dd.j.can.fill && dd.j.prefill.w === 6 && String(dd.j.prefill.np).includes("X50"), `ตั้งต้นจากที่แตะบันทึก ${JSON.stringify(dd.j.prefill)}`); ok(dd.j.auto.au == null, "ไม่มีสิทธิ์ยอดขาย: ไม่เห็นเป้า/ยอด");
  const sd = await post("forms", { action: "submit", run_id: mine.id, client_id: U(71), form_version: 1, answers: { w: { v: 8 }, np: { v: " ก \n\n ข " }, x: { v: "โน้ต" } } }); ok(sd.s === 200, JSON.stringify(sd.j));
  ok((await get(`/api/forms/report?run=${mine.id}`)).j.reports[0].slots.walkins === 8, "คนกรอกเห็นใบของตัวเอง");
  { const keep = who; who = { ...boss, perms: [...boss.perms, "report.share"] }; const SH = await import("../src/app/api/forms/share/route"), PR = await import("../src/app/api/share/result/[token]/route"), r = await SH.POST(new NextRequest("http://localhost/api/forms/share", { method: "POST", headers: H, body: JSON.stringify({ run_id: mine.id, days: 30 }) })), j = await r.json(); ok(r.status === 200, JSON.stringify(j));
    const o = await (await PR.GET(new NextRequest("http://localhost/x"), { params: { token: j.link.url.split("/").pop() } })).json(); ok(o.kind === "daily" && o.report.slots.walkins === 8 && o.report.run_id === null && o.report.branch_id === "" && !!o.report.sales, `ใบรายงานขายจากลิงก์ ${JSON.stringify(o)}`); who = keep; }
  who = { ...staff, id: 24, perms: ["form.fill", "form.review", "form.view"], role: "supervisor" }; const hid = await get(`/api/forms/report?from=${yest}&to=${yest}`); ok(hid.s === 200 && !hid.j.reports.some((r: { slots: object }) => Object.keys(r.slots).length) && (await post("forms", { action: "review", run_id: mine.id, result: "ok" })).s === 403, "ไม่อยู่ในรายชื่อคนดู: ไม่เห็นคำตอบ และตรวจไม่ได้");
  who = chief; const R1 = (await get(`/api/forms/report?from=${yest}&to=${yest}&branch_id=${B1}`)).j.reports, r0 = R1[0];
  ok(R1.length === 1 && r0.sales.today === 1000 && r0.sales.walkin === 700 && r0.sales.col === 300 && r0.sales.target === 31000 && r0.purchased === 2 && r0.rate === 0.25 && r0.slots.nonpurchase === "ก\nข" && r0.extra[0].value === "โน้ต" && r0.status === "sent", `ใบรายงาน: ยอดจริง แยกช่องทาง อัตราซื้อ ${JSON.stringify(r0)}`);
  ok(r0.sales.mtd >= 1000 && Math.abs(r0.sales.forecast - (r0.sales.mtd / Number(yest.slice(8))) * daysInMonth(yest)) < 0.01, "สะสมและคาดการณ์");
  const T3 = (await get(`/api/forms/targets?month=${yest.slice(0, 7)}`)).j; ok(T3.rows.find((x: { branch_id: string }) => x.branch_id === B1).target === 31000, "หน้าเป้าอ่านค่าที่ตั้ง");
  const rowsX = sheetRows(r0).flatMap((x) => x.cells.map((c) => c.v)); ok(rowsX.includes("DAILY SALES REPORT") && rowsX.includes(31000) && rowsX.includes("1. ก"), "โครงใบครบ");
  const xl = await reportsXlsx([r0, { ...r0, key: "k2" }]), WB = new (await import("exceljs")).default.Workbook(); await WB.xlsx.load(xl.data); ok(WB.worksheets.length === 3 && WB.worksheets[1].getCell("A1").value === "DAILY SALES REPORT", "Excel: สรุป + ใบละแผ่น ชื่อไม่ชน");
  // วันที่ไม่ได้แตะบันทึกเลย ใช้จำนวนลูกค้าในรายงาน
  await db.query("delete from pos_traffic where day=$1", [yest]); const tr = await get("/api/traffic"), yc = sumCells(dayCells(tr.j.rows, tr.j.sales, tr.j.closed).filter((c) => c.day === yest && c.branch_id === B1)); ok(yc.chances === 8 && yc.buyers === 2 && yc.unlogged === 0, `รายงานแทนการแตะบันทึก ${JSON.stringify(yc)}`);
  who = { ...chief, sales: undefined }; ok((await get(`/api/forms/report?from=${yest}&to=${yest}`)).j.reports.every((r: { sales: unknown }) => r.sales === null) && (await get("/api/forms/targets")).s === 403, "ไม่มีสิทธิ์ยอดขาย: ไม่มียอดหลุด");

  // ── มอบงานเป็นรายคน (0184) ──
  await (async () => {
  const AS = await import("../src/app/api/forms/assign/route"), CA = await import("../src/app/api/work/calendar/route"), NT = "pos_work_notifications";
  const aGet = async (u: string, R: { GET: (r: InstanceType<typeof NextRequest>) => Promise<Response> } = AS) => { const r = await R.GET(new NextRequest(`http://localhost${u}`, { headers: H })); return { s: r.status, j: await r.json() }; };
  const aPost = async (b: object) => { const r = await AS.POST(new NextRequest("http://localhost/api/forms/assign", { method: "POST", headers: H, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
  const cnt = async (q: string, p: unknown[] = []) => Number((((await db.query(q, p)).rows[0]) as { c: number }).c), tmr = dayStr(dayNum(today) + 1), d2 = dayStr(dayNum(today) + 2), span = `from=${today}&to=${dayStr(dayNum(today) + 6)}`;
  who = boss; ok((await aGet(`/api/forms/assign?${span}`)).j.ready === false && (await aPost({ action: "assign", cells: [], tasks: [] })).s === 503, "ยังไม่ลง 0184: หน้าเดิมใช้ได้ มอบงานขึ้นข้อความ");
  await db.exec(`alter table employees add if not exists app_access boolean default true; alter table employees add if not exists data_scope text default 'branch'; alter table employees add if not exists home_branch_id uuid; alter table employees add if not exists photo_url text;
    create table employee_branches(employee_id uuid, branch_id uuid); create table employee_brands(employee_id uuid, brand_id uuid); create table categories(id uuid primary key, name_th text, is_active boolean default true); create table products0(id uuid);
    create table pos_count_sessions(id uuid primary key, count_no text, status text, count_kind text, submitted_at timestamptz, approved_at timestamptz, result jsonb); create table pos_count_lines(session_id uuid, product_id uuid, count1 int, skipped boolean, variance numeric, variance_value numeric);
    create function pos_assert_actor_active(p_actor uuid) returns void language plpgsql as $$begin if not exists(select 1 from employees where id=p_actor and status='active') then raise exception 'employee_access_revoked'; end if; end$$;
    create table pos_work_items(id uuid primary key default gen_random_uuid(), branch_id uuid not null, created_by uuid not null, assigned_to uuid not null, title text not null, description text not null default '', status text not null default 'todo', priority text not null default 'normal', due_at timestamptz, source_kind text not null default 'manual', source_id uuid, version int default 1, created_at timestamptz default now(), updated_at timestamptz default now());
    create table pos_work_activity(id uuid primary key default gen_random_uuid(), task_id uuid, actor_id uuid, action text, body text default '', detail jsonb default '{}');
    create table pos_work_notifications(id uuid primary key default gen_random_uuid(), recipient_id uuid not null, task_id uuid not null, event_key text not null, title text not null, read_at timestamptz, created_at timestamptz default now(), unique(recipient_id, event_key));`);
  const m144 = M("0144_count_plans.sql"); await db.exec(grab(m144, "create table if not exists pos_count_plans", "\n);")); await db.exec(grab(m144, "create table if not exists pos_count_runs", "\n);")); await db.exec(grab(m144, "create table if not exists pos_count_photos", "\n);")); await db.exec(M("0152_count_yield_sn.sql"));
  await db.exec(M("0184_job_people.sql")); await db.exec(M("0184_job_people.sql")); const now1 = Date.now; Date.now = () => now1() + 31_000;
  await db.exec(`insert into employees(id,first_name,home_branch_id,data_scope) values('${U(51)}','Ann','${B1}','branch'),('${U(52)}','Ben','${B1}','branch'),('${U(53)}','Cat','${B2}','branch'),('${U(54)}','Hq',null,'company'),('${U(55)}','Gone','${B1}','branch'); update employees set status='resigned' where id='${U(55)}'; update employees set data_scope='company' where id='${U(21)}';`);
  const chef: Who = { ...boss, perms: [...boss.perms, "inventory.count_plan"] }, fm = (await post("forms", { action: "form_save", form: { name: "มอบงาน", fields: [F[1]], brand_id: BR1 } })).j.id as string;
  const fT = { kind: "form", form_id: fm, people: [U(51), U(52)], start: "09:00", end: "18:00" }, cT = { kind: "count", count_kind: "qty", scope_type: "full", title: "นับทั้งร้าน", people: [U(51)], start: "10:00", end: "12:00" }, gT = { kind: "task", title: "จัดชั้นโชว์", description: "", priority: "high", people: [U(52)], start: "09:00", end: "17:00" };
  const cells = [{ branch_id: B1, day: tmr }, { branch_id: B1, day: d2 }], go = (tasks: object[], c: object[] = cells) => aPost({ action: "assign", cells: c, tasks });
  who = staff; ok((await go([fT])).s === 403 && (await aGet(`/api/forms/assign?${span}`)).s === 403, "พนักงานมอบงานไม่ได้");
  who = boss; ok((await go([fT, cT])).s === 403 && (await cnt("select count(*) c from pos_job_people")) === 0, "ไม่มีสิทธิ์ตั้งนับสต๊อก: ไม่บันทึกอะไรเลย");
  who = { ...lead, perms: [...lead.perms] }; ok((await go([fT])).s === 403, "มอบให้สาขานอกขอบเขตไม่ได้");
  who = chef; ok((await go([{ ...fT, people: [U(53)] }])).s === 403 && (await go([{ ...fT, people: [U(55)] }])).s === 403, "คนสาขาอื่น / คนที่ลาออกแล้ว เลือกไม่ได้");
  ok((await go([{ ...gT, people: [] }])).s === 400 && (await go([{ ...cT, end: "10:05" }])).s === 400 && (await go([])).s === 400 && (await go([fT], [])).s === 400, "งานทั่วไปต้องมีคนทำ · เวลาผิด · ไม่มีงาน/ช่อง");
  const a1 = await go([fT, cT, gT]); ok(a1.s === 200 && a1.j.added === 6 && !a1.j.skipped.length, `3 งาน × 2 วัน ในครั้งเดียว ${JSON.stringify(a1.j)}`);
  ok((await cnt("select count(*) c from pos_job_people")) === 6 && (await cnt(`select count(*) c from ${NT} where recipient_id=$1`, [U(51)])) === 1, "ใส่ชื่อครบ และแจ้งเตือนคนละครั้งเดียวต่อการมอบหนึ่งครั้ง");
  const a2 = await go([fT, cT, gT]); ok(a2.j.added === 0 && (await cnt("select count(*) c from pos_form_runs where form_id=$1", [fm])) === 2 && (await cnt("select count(*) c from pos_count_runs")) === 2 && (await cnt("select count(*) c from pos_work_items")) === 2 && (await cnt(`select count(*) c from ${NT}`)) === 2, `กดซ้ำไม่เบิ้ล ไม่แจ้งเตือนซ้ำ ${JSON.stringify(a2.j)}`);
  const a3 = await go([{ ...cT, people: [U(52)] }]); ok(a3.j.joined === 2 && (await cnt("select count(*) c from pos_count_runs")) === 2, "มีรอบนับเดิมอยู่แล้ว: เพิ่มชื่อคนให้งานเดิม");
  const mix = await go([fT, { ...gT, title: "งานรวม", people: [U(52), U(53)] }], [{ branch_id: B1, day: today }, { branch_id: B2, day: today }].map((x) => ({ ...x, day: dayStr(dayNum(today) + 3) }))); ok(mix.j.added === 3 && mix.j.skipped.some((x: { why: string }) => x.why === "brand") && (await cnt("select count(*) c from pos_work_items where title='งานรวม' and branch_id=$1 and assigned_to=$2", [B2, U(52)])) === 0, `หลายสาขา: ข้ามสาขาที่ไม่ขายแบรนด์ และแต่ละคนได้งานเฉพาะสาขาตัวเอง ${JSON.stringify(mix.j)}`);
  const pastR = await go([fT, gT], [{ branch_id: B1, day: yest }]); ok(pastR.j.added === 1 && pastR.j.skipped[0].why === "past", "ย้อนหลังได้เฉพาะแบบฟอร์ม");
  const board = await aGet(`/api/forms/assign?${span}`); ok(board.j.ready && board.j.tasks.length === 4 && board.j.people.some((p: { id: string; branches: string[] }) => p.id === U(51) && p.branches.join() === B1) && !board.j.people.some((p: { id: string }) => p.id === U(55)), "ตาราง: งานทั่วไปและรายชื่อคนพร้อมสาขา");
  who = lead; const lb = await aGet(`/api/forms/assign?${span}`); ok(lb.j.tasks.every((t: { branch_id: string }) => t.branch_id === B2) && !lb.j.people.some((p: { id: string }) => p.id === U(51)) && lb.j.can.count === false, "หัวหน้าสาขาอื่นไม่เห็นงานและคนนอกสาขา");
  // ปฏิทินรายคน
  const ann: Who = { id: 51, branches: [B1], brands: [BR1], perms: ["form.fill", "inventory.count"] }; who = ann;
  const mine = await aGet(`/api/work/calendar?${span}`, CA); ok(mine.s === 200 && mine.j.forms.length === 3 && mine.j.counts.length === 2 && mine.j.tasks.length === 0 && mine.j.team === null && mine.j.forms[0].people.some((p: { by_name: string }) => p.by_name === "Boss"), `งานของฉัน: ครบทุกชนิด และบอกว่าใครมอบ ${mine.j.forms?.length}/${mine.j.counts?.length}`);
  ok((await aGet(`/api/work/calendar?${span}&person=${U(52)}`, CA)).s === 403, "พนักงานดูปฏิทินคนอื่นไม่ได้");
  who = boss; const ben = await aGet(`/api/work/calendar?${span}&person=${U(52)}`, CA); ok(ben.j.person.name === "Ben" && ben.j.forms.length === 3 && ben.j.counts.length === 2 && ben.j.tasks.length === 3 && ben.j.team.length > 3, `หัวหน้าดูปฏิทินของลูกทีมได้ ${ben.j.tasks?.length}`);
  who = lead; ok((await aGet(`/api/work/calendar?${span}&person=${U(52)}`, CA)).s === 403 && (await aGet(`/api/work/calendar?${span}&person=${U(53)}`, CA)).j.tasks.length === 1, "หัวหน้าดูได้เฉพาะคนในสาขาที่ดูแล");
  // เปลี่ยนคนทำ
  who = chef; const fr = (await db.query("select id from pos_form_runs where form_id=$1 and run_date=$2", [fm, tmr])).rows[0] as { id: string };
  ok((await aPost({ action: "people", kind: "form", run_id: fr.id, people: [U(52)] })).s === 200 && (await cnt("select count(*) c from pos_job_people where form_run_id=$1", [fr.id])) === 1, "เปลี่ยนคนทำ: เอาคนเดิมออก"); ok((await aPost({ action: "people", kind: "form", run_id: fr.id, people: [U(53)] })).s === 403, "เปลี่ยนเป็นคนสาขาอื่นไม่ได้");
  // แบบฟอร์มที่จำกัดคนกรอก + ตารางประจำที่มอบคนแล้ว
  const lim = (await post("forms", { action: "form_save", form: { name: "เฉพาะ Ann", fields: [F[1]], brand_id: BR1, access: { fill: { roles: [], people: [U(51)] }, view: { roles: [], people: [] } } } })).j.id; ok((await go([{ ...fT, form_id: lim }])).j.error.includes("Ben"), "คนที่แบบฟอร์มไม่ให้กรอก มอบไม่ได้ และบอกชื่อ");
  const pl2 = await post("forms", { action: "plan_save", plan: { ...plan, form_id: fm, name: "ประจำ", start_date: dayStr(dayNum(today) + 5), start_time: "10:00", window_min: 60 } }), pr = (await db.query("select id from pos_form_runs where plan_id=$1 order by run_date limit 1", [pl2.j.id])).rows[0] as { id: string };
  await aPost({ action: "people", kind: "form", run_id: pr.id, people: [U(51)] }); await post("forms", { action: "plan_save", plan: { ...plan, id: pl2.j.id, version: 1, form_id: fm, name: "ประจำ", start_date: dayStr(dayNum(today) + 5), start_time: "13:00", window_min: 60 } });
  ok((await cnt("select count(*) c from pos_job_people p join pos_form_runs r on r.id=p.form_run_id where r.id=$1 and extract(hour from r.starts_at at time zone 'Asia/Bangkok')=13", [pr.id])) === 1, "แก้เวลาตารางประจำ: ชื่อคนยังอยู่ และเวลาขยับตาม");
  await post("forms", { action: "plan_active", id: pl2.j.id, active: false }); ok((await cnt("select count(*) c from pos_form_runs where plan_id=$1", [pl2.j.id])) === 0, "ปิดตาราง: งานที่มอบไว้แต่ยังไม่ทำหายไปด้วย");
  // ── ฟอร์มแบบละเอียด · เฉพาะฉัน/สาธารณะ · คัดลอกช่วงวัน (0185) ──
  const TP = await import("../src/app/api/forms/templates/route"), RS = await import("../src/app/api/forms/responses/route"), PF = await import("../src/app/api/share/form/[token]/route"), IM = await import("../src/app/api/forms/asset/route");
  const tPost = async (b: object) => { const r = await TP.POST(new NextRequest("http://localhost/api/forms/templates", { method: "POST", headers: H, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; }, rPost = async (b: object) => { const r = await RS.POST(new NextRequest("http://localhost/api/forms/responses", { method: "POST", headers: H, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
  const anon = { host: "localhost", origin: "http://localhost" }, pub = (t: string) => ({ params: { token: t } }), pGet = async (t: string) => { const r = await PF.GET(new NextRequest(`http://localhost/api/share/form/${t}`, { headers: anon }), pub(t)); return { s: r.status, j: await r.json() }; }, pPost = async (t: string, b: object, h = {}) => { const r = await PF.POST(new NextRequest(`http://localhost/api/share/form/${t}`, { method: "POST", headers: { ...anon, ...h }, body: JSON.stringify(b) }), pub(t)); return { s: r.status, j: await r.json() }; };
  // กฎของชนิดคำถามใหม่
  const N = cleanFields([{ id: "n0", type: "note", label: "", help: "อ่านก่อนตอบ" }, { id: "im", type: "image", label: "", image: `${U(1)}.jpg` }, { id: "ch", type: "choice", label: "รู้จักเราจากไหน", options: ["เพื่อน", "โฆษณา"], other: true, dropdown: true }, { id: "mu", type: "multi", label: "สนใจอะไร", options: ["หุ่นยนต์", "เครื่องดูดฝุ่น"], required: false }, { id: "ad", type: "text", format: "short", label: "โฆษณาไหน", show_if: { id: "ch", v: "โฆษณา" } }, { id: "dt", type: "date", label: "วันที่ซื้อ", required: false }, { id: "tm", type: "time", label: "เวลา", required: false }, { id: "ph", type: "text", format: "phone", label: "เบอร์", required: false }], "standard", "public");
  ok(!N[0].required && !N[1].required && missing(N[0], {}) === null && N[2].dropdown && N[2].other, "ข้อความ/รูปภาพไม่ใช่คำถาม · ตัวเลือกเลื่อนลงและอื่น ๆ");
  ok(!visible(N[4], { ch: { v: "เพื่อน" } }) && visible(N[4], { ch: { v: "โฆษณา" } }) && visible({ ...N[4], show_if: { id: "mu", v: "หุ่นยนต์" } }, { mu: { v: "เครื่องดูดฝุ่น\nหุ่นยนต์" } }), "แสดงข้อตามคำตอบก่อนหน้า (รวมแบบเลือกหลายข้อ)");
  const CA2 = cleanAnswers(N, { ch: { v: "ป้ายหน้าร้าน" }, mu: { v: "หุ่นยนต์\nหุ่นยนต์" }, dt: { v: "2026-12-24" }, tm: { v: "09:30" }, ad: { v: "ข้อที่ซ่อนอยู่" } }); ok(CA2.ch.v === "ป้ายหน้าร้าน" && CA2.mu.v === "หุ่นยนต์" && CA2.dt.v === "2026-12-24" && !CA2.ad, "คำตอบอื่น ๆ · ตัดซ้ำ · ไม่เก็บข้อที่ซ่อน");
  for (const [a, m] of [[{ dt: { v: "2026-02-31" } }, "วันที่ไม่มีจริง"], [{ tm: { v: "25:00" } }, "เวลาไม่มีจริง"], [{ mu: { v: "ของแปลก" } }, "ตัวเลือกนอกรายการ"], [{ ph: { v: "abc" } }, "เบอร์ผิดรูปแบบ"]] as const) throws(() => cleanAnswers(N, a), m);
  for (const [f, m] of [[{ id: "a", type: "photo", label: "รูป" }, "รูปถ่าย"], [{ id: "a", type: "person", label: "ใคร" }, "พนักงาน"], [{ id: "a", type: "auto", label: "ยอด", metric: "sales" }, "ยอดขาย"], [{ id: "a", type: "check", label: "x", photo_on_fail: true }, "บังคับรูป"]] as const) throws(() => cleanFields([f, { id: "z", type: "text", label: "z" }], "standard", "public"), `ฟอร์มสาธารณะห้าม: ${m}`);
  throws(() => cleanFields([{ id: "a", type: "choice", label: "x", options: ["1", "2"] }, { id: "b", type: "text", label: "y", show_if: { id: "a", v: "3" } }]), "เงื่อนไขอ้างคำตอบที่ไม่มี"); throws(() => cleanFields([{ id: "a", type: "image", label: "x", image: "../secret" }]), "ชื่อรูปแปลกปลอม");
  ok(cleanFields(N, "standard", "public").every((f, i) => !!f.required === !!N[i].required), "ตรวจฟอร์มสองรอบ ข้อที่ไม่บังคับยังไม่บังคับ");
  // ก่อนลงฐาน
  who = { ...chef, perms: [...chef.perms, "form.publish"] }; const chef2 = who; ok((await post("forms", { action: "form_save", form: { name: "ลับ", fields: [F[1]], visibility: "me" } })).s === 503 && (await tPost({ action: "preview", source: { from: today, to: today } })).s === 503 && (await post("forms", { action: "form_save", form: { name: "ปกติ", fields: [F[1]] } })).s === 200, "ยังไม่ลง 0185: ฟอร์มทีมใช้ได้ ส่วนใหม่ขึ้นข้อความ");
  await db.exec(M("0185_form_share_templates.sql")); await db.exec(M("0185_form_share_templates.sql")); const now2 = Date.now; Date.now = () => now2() + 31_000;
  ok((await cnt("select count(*) c from pos_forms where visibility='team'")) === (await cnt("select count(*) c from pos_forms")), "ฟอร์มเดิมทั้งหมดเป็นของทีมเหมือนเดิม");
  // เฉพาะฉัน
  const priv = (await post("forms", { action: "form_save", form: { name: "บันทึกส่วนตัว", fields: [{ id: "a", type: "text", label: "จดอะไร" }, { id: "p", type: "person", label: "คุยกับใคร", required: false }], visibility: "me" } })).j.id as string, seen = async () => (await get("/api/forms?part=admin")).j.forms.some((f: { id: string }) => f.id === priv);
  ok(await seen(), "เจ้าของเห็นฟอร์มเฉพาะฉัน"); const peer: Who = { ...chef2, id: 54 }; who = peer; ok(!(await seen()) && (await post("forms", { action: "form_active", id: priv, active: false })).s === 404 && (await RS.GET(new NextRequest(`http://localhost/api/forms/responses?form=${priv}`, { headers: H }))).status === 404, "คนอื่นที่มีสิทธิ์สร้างฟอร์มเท่ากันก็ไม่เห็น แก้ไม่ได้ ดูคำตอบไม่ได้");
  who = chef2; ok((await go([{ ...fT, form_id: priv, people: [] }])).s === 400 && (await post("forms", { action: "plan_save", plan: { ...plan, form_id: priv } })).s === 400, "ฟอร์มเฉพาะฉันมอบให้สาขา/ตั้งตารางไม่ได้");
  const cid1 = U(901), fillB = { action: "fill", form_id: priv, client_id: cid1, form_version: 1, answers: { a: { v: "ทดสอบ" }, p: { v: U(51) } } }; ok((await rPost(fillB)).s === 200 && (await rPost(fillB)).s === 200 && (await cnt("select count(*) c from pos_form_responses")) === 1, "เจ้าของกรอกเองได้ กดซ้ำไม่เบิ้ล"); who = peer; ok((await rPost({ ...fillB, client_id: U(902) })).s === 404, "คนอื่นกรอกแทนไม่ได้");
  who = chef2; const own = await RS.GET(new NextRequest(`http://localhost/api/forms/responses?form=${priv}`, { headers: H })), ownJ = await own.json(); ok(ownJ.rows.length === 1 && ownJ.rows[0].answers.p.t === "Ann" && ownJ.can.hide, "คำตอบเก็บชื่อพนักงานไว้อ่าน");
  ok((await post("forms", { action: "form_save", form: { id: fm, version: 1, name: "มอบงาน", brand_id: BR1, fields: [F[1]], visibility: "me" } })).s === 409, "ฟอร์มที่มอบสาขาอยู่ เปลี่ยนเป็นเฉพาะฉันไม่ได้");
  // สาธารณะ
  who = chef; ok((await post("forms", { action: "form_save", form: { name: "ลูกค้า", fields: N, visibility: "public" } })).s === 403, "ไม่มีสิทธิ์เปิดลิงก์สาธารณะ"); who = chef2;
  const pb = (await post("forms", { action: "form_save", form: { name: "ลูกค้า", fields: N, visibility: "public", public_opts: { limit: 2, thanks: "ขอบคุณ" } } })).j.id as string, tk = (await db.query("select public_token t from pos_forms where id=$1", [pb])).rows[0] as { t: string };
  const pg = await pGet(tk.t); ok(pg.s === 200 && pg.j.fields.length === N.length && Object.keys(pg.j).sort().join() === "closed,cover,description,fields,name,thanks,version", "ลิงก์เปิดได้โดยไม่ล็อกอิน และส่งออกเฉพาะที่คนตอบต้องเห็น");
  ok((await pGet("x".repeat(32))).s === 404 && (await pGet("bad")).s === 404, "ลิงก์มั่วเปิดไม่ได้");
  const ans = { client_id: U(911), form_version: 1, answers: { ch: { v: "โฆษณา", files: [U(1)] }, ad: { v: "Facebook" } } }; ok((await pPost(tk.t, { ...ans, answers: { ch: { v: "โฆษณา" } } })).s === 400 && (await pPost(tk.t, ans, { origin: "https://evil.test" })).s === 403 && (await pPost(tk.t, { ...ans, form_version: 9 })).s === 409, "ตอบไม่ครบ · เว็บอื่นยิงแทน · ฟอร์มถูกแก้");
  ok((await pPost(tk.t, ans)).s === 200 && (await pPost(tk.t, ans)).j.duplicate === true && (await cnt("select count(*) c from pos_form_responses where form_id=$1 and filled_by is null and answers->'ch'->'files' is null", [pb])) === 1, "ส่งได้ กดซ้ำไม่เบิ้ล ไม่รับไฟล์ ไม่เก็บตัวตน");
  ok((await pPost(tk.t, { ...ans, client_id: U(912) })).s === 200 && (await pPost(tk.t, { ...ans, client_id: U(913) })).s === 409 && (await pGet(tk.t)).j.closed === "limit" && !(await pGet(tk.t)).j.fields.length, "ครบจำนวนแล้วปิดรับ");
  const hid = (await db.query("select id from pos_form_responses where client_id=$1", [U(911)])).rows[0] as { id: string }; who = staff; ok((await rPost({ action: "hide", id: hid.id })).s === 403, "พนักงานลบคำตอบไม่ได้"); who = chef2; ok((await rPost({ action: "hide", id: hid.id })).s === 200 && (await pGet(tk.t)).j.closed === null && (await get("/api/forms?part=admin")).j.forms.find((f: { id: string }) => f.id === pb).responses === 1, "เอาคำตอบขยะออกแล้วไม่ถูกนับ");
  const nl = await post("forms", { action: "form_link", id: pb }); ok(nl.s === 200 && (await pGet(tk.t)).s === 404 && (await pGet(nl.j.public_token)).s === 200, "เปลี่ยนลิงก์: ลิงก์เดิมใช้ไม่ได้ทันที");
  const img = async (n: string, t = "", h: Record<string, string> = anon) => (await IM.GET(new NextRequest(`http://localhost/api/forms/asset?n=${n}${t ? `&t=${t}` : ""}`, { headers: h }))).status; ok((await img(`${U(2)}.jpg`, nl.j.public_token)) === 404 && (await img("../../x")) === 404, "ลิงก์สาธารณะเปิดได้เฉพาะรูปที่อยู่ในฟอร์มนั้น");
  who = { ...chef2, perms: chef2.perms.filter((x) => x !== "form.publish") }; ok((await get("/api/forms?part=admin")).j.forms.length > 0, "หน้ารวมเปิดได้"); who = chef2; await post("forms", { action: "form_active", id: pb, active: false }); ok((await pGet(nl.j.public_token)).s === 404, "ปิดใช้ฟอร์ม = ลิงก์ปิด");
  // คัดลอกช่วงวัน
  const src = { from: tmr, to: d2, branches: [], kinds: [], people: true }, T10 = dayStr(dayNum(today) + 20), pv = await tPost({ action: "preview", source: src }), k = (r: { items: { kind: string }[] }) => ["form", "count", "task"].map((x) => r.items.filter((i) => i.kind === x).length).join();
  ok(pv.s === 200 && k(pv.j) === "4,2,2" || k(pv.j) === "2,2,2", `ตัวอย่างก่อนวาง ${k(pv.j)}`);
  const at = async (d: string) => [await cnt("select count(*) c from pos_form_runs where run_date=$1 and cancelled_at is null", [d]), await cnt("select count(*) c from pos_count_runs where run_date=$1", [d]), await cnt("select count(*) c from pos_work_items where (due_at at time zone 'Asia/Bangkok')::date=$1", [d])], b4 = await at(T10);
  const cp = await tPost({ action: "copy", source: src, start: T10, times: 2, branches: [] }), af = await at(T10), af2 = await at(dayStr(dayNum(T10) + 2)); ok(cp.s === 200 && af[1] === b4[1] + 1 && af[2] === b4[2] + 1 && af2[1] === 1 && af2[2] === 1, `วาง 2 รอบต่อกัน ${JSON.stringify(cp.j)} ${af} ${af2}`);
  ok((await cnt("select count(*) c from pos_job_people p join pos_count_runs r on r.id=p.count_run_id where r.run_date=$1", [T10])) === 2, "ชื่อคนทำไปด้วย (รวมคนที่เพิ่มทีหลัง)");
  const cp2 = await tPost({ action: "copy", source: src, start: T10, times: 2, branches: [] }); ok(cp2.j.added === 0 && (await at(T10)).join() === af.join(), "วางซ้ำไม่เบิ้ล");
  const far = await tPost({ action: "copy", source: { ...src, kinds: ["count"] }, start: dayStr(dayNum(today) + 60), times: 1, branches: [] }); ok(far.j.added === 1 && far.j.skipped.some((x: { why: string }) => x.why === "far"), "วันเกิน 60 วันข้าม"); ok((await tPost({ action: "copy", source: src, start: yest, times: 1 })).s === 400 && (await tPost({ action: "preview", source: { ...src, to: dayStr(dayNum(tmr) + 40) } })).s === 400, "วางย้อนหลัง/ช่วงยาวเกินไม่ได้");
  const B2d = dayStr(dayNum(today) + 30), ot = await tPost({ action: "copy", source: { ...src, kinds: ["form", "count"] }, start: B2d, times: 1, branches: [B2] }); ok(ot.j.skipped.some((x: { why: string }) => x.why === "brand") && (await cnt("select count(*) c from pos_count_runs where run_date=$1 and branch_id=$2", [B2d, B2])) === 1 && (await cnt("select count(*) c from pos_job_people p join pos_count_runs r on r.id=p.count_run_id where r.run_date=$1", [B2d])) === 0, `ไปสาขาอื่น: ข้ามฟอร์มคนละแบรนด์ และไม่ลากคนสาขาเดิมไป ${JSON.stringify(ot.j)}`);
  const sv = await tPost({ action: "save", source: src, name: "สัปดาห์ปกติ" }), mineT = async () => (await (await TP.GET(new NextRequest("http://localhost/api/forms/templates", { headers: H }))).json()).templates as { id: string; mine: boolean; items: number }[]; ok(sv.s === 200 && (await mineT())[0].items === pv.j.items.length, "เก็บเป็นเทมเพลต");
  who = lead; ok(!(await mineT()).length && (await tPost({ action: "apply", id: sv.j.id, start: T10, times: 1 })).s === 404, "หัวหน้าสาขาอื่นไม่เห็นเทมเพลตที่ไม่มีสาขาตัวเอง"); const lp = await tPost({ action: "preview", source: src }); ok(lp.j.items.every((x: { branch_id: string }) => x.branch_id === B2), "คัดลอกได้เฉพาะสาขาตัวเอง"); who = staff; ok((await tPost({ action: "preview", source: src })).s === 403, "พนักงานคัดลอกงานไม่ได้");
  who = peer; ok((await mineT()).length === 1 && (await tPost({ action: "delete", id: sv.j.id })).s === 403, "คนอื่นใช้ได้แต่ลบไม่ได้"); const ap = await tPost({ action: "apply", id: sv.j.id, start: dayStr(dayNum(today) + 40), times: 1, branches: [] }); ok(ap.j.added >= 4, `ใช้เทมเพลต ${JSON.stringify(ap.j)}`); who = chef2; ok((await tPost({ action: "delete", id: sv.j.id })).s === 200 && !(await mineT()).length, "เจ้าของลบเทมเพลต");
  // ── 0186 หัวหน้าตั้งค่า/สูตร · กรอกบนใบ · คนรับผล ──
  await (async () => {
    const calc = (f: string, a: Record<string, number> = {}) => compute([...Object.keys(a).map((id) => ({ id, type: "number" as const, label: id })), { id: "z", type: "calc" as const, label: "z", formula: f }], Object.fromEntries(Object.entries(a).map(([k, v]) => [k, { v }])), { day: "2026-12-22", metrics: { sales: 1000, mtd_ach: 50 } }).out.z;
    for (const [f, a, w] of [["1+2*3", {}, 7], ["(1+2)*3", {}, 9], ["-{a}+10", { a: 4 }, 6], ["10-2-3", {}, 5], ["100/10/2", {}, 5], ["{a}/{b}", { a: 1, b: 0 }, null], ["{a}+{b}", { a: 1 }, null], ["{@sales}*10%", {}, 100], ["{@mtd_ach}", {}, 0.5], ["{@days}-{@day}", {}, 9], ["{@days_left}", {}, 9], ["MAX(1,{a},3)", { a: 9 }, 9], ["ROUND({a},1)", { a: 1.25 }, 1.3], ["IF({a}>=5,1,0)", { a: 5 }, 1], ["IF({a}>5,1/0,2)", { a: 1 }, 2], ["AVG(2,4)+SUM(1,1)+MIN(3,2)+ABS(-1)", {}, 8]] as const) ok(calc(f, a as never) === w, `สูตร ${f} = ${calc(f, a as never)}`);
    for (const f of ["", "1+", "(1", "1)", "2 3", "{a", "alert(1)", "IF(1,2)", "1;2", "{a}{b}", "constructor", "(".repeat(60) + "1" + ")".repeat(60)]) throws(() => parseFormula(f), `สูตรผิด ${f.slice(0, 12)}`);
    const T0 = (l: object[]) => checkFormulas(l as FormField[], METRICS), N1 = { id: "a", type: "number", label: "a" }, K = (id: string, formula: string, o = {}) => ({ id, type: "calc", label: id, formula, ...o });
    throws(() => T0([K("x", "{y}"), K("y", "{x}")]), "สูตรวน"); throws(() => T0([K("x", "{x}+1")]), "อ้างตัวเอง"); throws(() => T0([N1, K("x", "{gone}")]), "อ้างข้อที่ลบแล้ว"); throws(() => T0([{ id: "t", type: "text", label: "t" }, K("x", "{t}")]), "อ้างข้อความ"); throws(() => T0([K("x", "{@secret}")]), "ตัวเลขที่ไม่มี");
    throws(() => T0([K("x", "{@mtd_ach}", { cell: "target", })]), "ช่องเป้าคิดจาก % ที่คิดจากเป้า = วน"); T0([K("x", "{@sales}*1.1", { cell: "today" })]); ok(true, "ช่องเดียวกันอ้างค่าเดิมจากระบบได้");
    ok(JSON.stringify(packRows([2, 2, 3, 6, 4, 2])) === JSON.stringify([{ w: 2, row: 0 }, { w: 4, row: 0 }, { w: 6, row: 1 }, { w: 6, row: 2 }, { w: 4, row: 3 }, { w: 2, row: 3 }]), "จัดช่องเต็มแถวเสมอ");
    // ใบรายงาน: เปลี่ยนเป้า → ช่องที่คิดต่อเปลี่ยนตาม · ไม่เปลี่ยนอะไร = ตัวเลขเดิม
    const S0 = sampleReport("2026-12-22", "B", (a) => a), W = { id: "w", type: "number" as const, label: "w", slot: "walkins" as const }, tx = () => "";
    ok(JSON.stringify(fillDaily(S0, [W], { w: { v: 32 } }, tx).sales) === JSON.stringify(S0.sales), "ไม่ได้ตั้งช่องเอง ยอดเท่าเดิมทุกช่อง");
    const R2 = fillDaily(S0, [W, { id: "t", type: "fixed", label: "เป้า", cell: "target", value: 2_000_000 }], { w: { v: 32 } }, tx).sales!, same = dayMath({ day: "2026-12-22", target: 2_000_000, before: 34_000 * 21, walkin: 45_900, col: 8_500 });
    for (const k of ["target", "mtd", "ach", "gap", "avg", "forecast", "forecastAch", "todayTarget", "today", "todayAch", "todayGap"] as const) ok(Math.abs(R2[k]! - same[k]!) < 0.01, `ตั้งเป้าเอง ${k}: ${R2[k]} = ${same[k]}`);
    const cells = sheetRows(fillDaily(S0, [W], {}, tx, true), true).flatMap((r) => r.cells.map((c) => c.k)).filter(Boolean); ok(["target", "mtd", "ach", "gap", "avg", "today_target", "today", "walkin", "col", "today_ach", "today_gap", "forecast", "forecast_ach", "purchased", "rate"].every((k) => cells.includes(`c:${k}`)) && cells.includes("s:walkins"), "ทุกช่องบนใบกดตั้งค่าได้");
    ok(sheetRows(fillDaily(S0, [W, { id: "t", type: "calc", label: "t", cell: "target", formula: "1/0" }], {}, tx)).every((r) => r.cells.every((c) => !String(c.v).includes("NaN") || c.k)), "คิดไม่ได้ ไม่ทำให้ใบพัง");
    ok(JSON.stringify(forBranch([{ id: "t", type: "fixed", label: "t", value: 1, values: { [B1]: 5, [B2]: 7 } }], B1)) === JSON.stringify([{ id: "t", type: "fixed", label: "t", value: 5 }]), "พนักงานได้เฉพาะค่าของสาขาตัวเอง");

    who = chef2; const form = { name: "ใบของฉัน", layout: "daily_sales", style: "sheet", brand_id: BR1, access: { send: { people: [U(54), U(53)], assigner: true }, view: { roles: [], people: [U(51)] } }, fields: [
      { ...W, unit: "คน" }, { id: "as", type: "number", label: "ดูแลแล้ว", slot: "assisted" }, { id: "un", type: "calc", label: "ไม่ได้ดูแล", slot: "unassisted", formula: "{w}-{as}" }, { id: "t", type: "fixed", label: "เป้าเดือน", cell: "target", value: "100", values: { [B1]: "31000", [B2]: 777 } },
      { id: "d", type: "calc", label: "เป้าต่อวัน", formula: "{t}/{@days}" }, { id: "m", type: "calc", label: "ขายเทียบเป้า", formula: "{@sales}/{t}", pct: true }, { id: "msg", type: "fixed", label: "ย้ำ", words: true, value: "ยิ้ม" }] };
    ok((await post("forms", { action: "form_save", form })).s === 503, "ยังไม่ลง 0186: แบบกรอกบนใบขึ้นข้อความ"); await db.exec(M("0186_form_style.sql")); await db.exec(M("0186_form_style.sql")); const n3 = Date.now; Date.now = () => n3() + 31_000;
    ok((await cnt("select count(*) c from pos_forms where style='form' and copied_from is null")) === (await cnt("select count(*) c from pos_forms")), "ฟอร์มเดิมยังเป็นแบบเรียงข้อ");
    const sv = await post("forms", { action: "form_save", form }); ok(sv.s === 200, JSON.stringify(sv.j)); const id = sv.j.id as string;
    const bad = async (x: object) => (await post("forms", { action: "form_save", form: { ...form, fields: [...form.fields, x] } })).s === 400; ok((await bad({ id: "q", type: "calc", label: "q", formula: "{nope}" })) && (await bad({ id: "q", type: "fixed", label: "q", cell: "target", value: 1 })) && (await bad({ id: "q", type: "fixed", label: "q", value: "abc" })) && (await bad({ id: "q", type: "fixed", label: "q", cell: "hack", value: 1 })), "สูตรผิด ช่องซ้ำ ค่าไม่ใช่ตัวเลข ช่องแปลก บันทึกไม่ได้");
    const g = await go([{ ...fT, form_id: id, branches: [B1], people: [U(51)] }]); const rid = (await db.query("select id from pos_form_runs where form_id=$1", [id])).rows[0] as { id: string } | undefined; ok(g.s === 200 && rid, `มอบงาน ${JSON.stringify(g.j)}`);
    await db.query("update pos_form_runs set starts_at=now()-interval '1h', run_date=$2 where id=$1", [rid!.id, today]);
    who = ann; const dt = (await get(`/api/forms?run=${rid!.id}`)).j; ok(dt.style === "sheet" && dt.fields.find((f: FormField) => f.id === "t").value === 31000 && !JSON.stringify(dt.fields).includes("777") && !JSON.stringify(dt.fields).includes("values"), "พนักงานเห็นเป้าของสาขาตัวเอง ไม่เห็นของสาขาอื่น");
    ok(dt.auto.msg === "ยิ้ม" && dt.auto.d === Math.round((31000 / daysInMonth(today)) * 1e6) / 1e6 && dt.auto.m === null && dt.metrics.sales === null && dt.to.length === 2, `ค่าที่คิดให้ก่อนกรอก และช่องที่มียอดขายซ่อน ${JSON.stringify([dt.auto, dt.to])}`);
    const before = await cnt("select count(*) c from pos_work_notifications"), sub = await post("forms", { action: "submit", run_id: rid!.id, client_id: U(990), form_version: 1, answers: { w: { v: 10 }, as: { v: 7 }, un: { v: 999 }, t: { v: 1 }, d: { v: 5 } } }); ok(sub.s === 200 && sub.j.sent === 2, JSON.stringify(sub.j));
    const row = (await db.query("select fields, answers from pos_form_submissions where run_id=$1", [rid!.id])).rows[0] as { fields: FormField[]; answers: Record<string, { v: unknown }> }; ok(row.answers.un.v === 3 && row.answers.t.v === 31000 && !JSON.stringify(row.fields).includes("777"), "เซิร์ฟเวอร์คิดเองทุกช่อง ไม่เชื่อค่าที่หน้าเว็บส่งมา");
    const got = (await db.query("select recipient_id r, href from pos_work_notifications where event_key like 'form:%'")).rows as { r: string; href: string }[]; ok((await cnt("select count(*) c from pos_work_notifications")) === before + 2 && got.some((x) => x.r === U(54)) && !got.some((x) => x.r === U(53) || x.r === U(51)) && got.every((x) => x.href === `/pos/forms/${rid!.id}`), `ส่งผลให้คนที่ตั้งไว้และคนมอบงาน ไม่ส่งให้คนที่ไม่ได้ดูแลสาขานี้ ${JSON.stringify(got)}`);
    const again = await post("forms", { action: "submit", run_id: rid!.id, client_id: U(990), form_version: 1, answers: { w: { v: 10 }, as: { v: 7 } } }); ok((await cnt("select count(*) c from pos_work_notifications")) === before + 2, `กดส่งซ้ำไม่แจ้งซ้ำ ${again.s}`);
    who = { ...peer, sales: null, perms: [...peer.perms, "form.view"] }; const pd = (await get(`/api/forms?run=${rid!.id}`)).j; ok(pd.submission && pd.run.mine.view, "คนรับผลเปิดดูผลได้ แม้ไม่ได้อยู่ในรายชื่อคนดู"); const rp = (await get(`/api/forms/report?run=${rid!.id}`)).j.reports[0]; ok(rp.slots.unassisted === 3 && rp.sales.target === 31000 && rp.extra.some((e: { value: string }) => e.value === "ยิ้ม"), `ใบรายงานใช้ค่าที่หัวหน้าตั้ง ${JSON.stringify(rp.slots)}`);
    who = { ...peer, sales: undefined, perms: [...peer.perms, "form.view"] }; const hid = (await get(`/api/forms?run=${rid!.id}`)).j; ok(hid.auto.m === null && hid.auto.un === 3, "ไม่มีสิทธิ์ยอดขาย: ช่องที่คิดจากยอดขายถูกซ่อน ช่องอื่นเห็น"); ok([...moneyFields(form.fields as FormField[])].join() === "m", "รู้ว่าช่องไหนเปิดเผยยอดขาย");
    const PE = await import("../src/app/api/forms/people/route"), pe = async (f: string) => { const r = await PE.GET(new NextRequest(`http://localhost/api/forms/people?form=${f}`, { headers: H })); return { s: r.status, j: await r.json() }; };
    who = chef2; const p1 = await pe(id), j1 = p1.j.jobs.find((x: { id: string }) => x.id === rid!.id); ok(p1.s === 200 && j1.to.join() === "Ann" && j1.by.join() === "Boss" && j1.done_by === "Ann" && p1.j.send.assigner && p1.j.send.people.includes("Hq"), `ใครสั่ง ใครถูกสั่ง ส่งผลให้ใคร ${JSON.stringify(j1)}`);
    who = staff; ok((await pe(id)).s === 403, "พนักงานดูรายชื่อไม่ได้"); who = lead; ok((await pe(id)).s === 404 && (await pe(priv)).s === 404, "หัวหน้าแบรนด์อื่น / ฟอร์มส่วนตัว ไม่เห็น");
    who = chef2; const cp = await post("forms", { action: "form_save", form: { ...form, name: "สำเนา", from: id } }); ok(cp.s === 200 && (await get("/api/forms?part=admin")).j.forms.find((f: { id: string }) => f.id === cp.j.id).from === "ใบของฉัน" && (await pe(id)).j.copies.join() === "สำเนา", "จำได้ว่าทำมาจากเทมเพลตไหน"); ok((await post("forms", { action: "form_save", form: { ...form, name: "x", from: U(9999) } })).s >= 400, "เทมเพลตที่ไม่มีจริง");
  })();
  })();
  console.log(`PASS ${n} ข้อ`);
}
main().then(() => process.exit(0), (e) => { console.error("FAIL", e.message ?? e); process.exit(1); });
