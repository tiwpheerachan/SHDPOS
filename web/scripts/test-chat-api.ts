// ทดสอบ /api/chat ทั้งเส้นทางกับ PGlite (ฐานในหน่วยความจำ) — ไม่แตะฐานจริง/ไม่ส่งหาใคร
//   npx tsx --tsconfig tsconfig.json scripts/test-chat-api.ts
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { PGlite } from "@electric-sql/pglite";
process.env.SSO_SESSION_SECRET = "test-only";

const db = new PGlite();
// ── ตัวแทน supabase-js เท่าที่ /api/chat ใช้ ──
const val = (v: unknown) => (v !== null && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v) ? JSON.stringify(v) : v);
class Q {
  w: string[] = []; p: unknown[] = []; cols = "*"; ord = ""; lim = ""; op: "select" | "insert" | "update" = "select"; data: Record<string, unknown>[] = []; ret = false; one = 0; conflict = "";
  constructor(private t: string) {}
  private c(col: string, o: string, v: unknown) { this.p.push(v); this.w.push(`${col} ${o} $${this.p.length}`); return this; }
  select(c = "*") { this.cols = c; this.ret = true; return this; }
  insert(d: object | object[]) { this.op = "insert"; this.data = (Array.isArray(d) ? d : [d]) as never; return this; }
  upsert(d: object | object[], o: { onConflict: string }) { this.conflict = o.onConflict; return this.insert(d); }
  update(d: object) { this.op = "update"; this.data = [d as never]; return this; }
  eq(c: string, v: unknown) { return this.c(c, "=", v); } neq(c: string, v: unknown) { return this.c(c, "<>", v); } gt(c: string, v: unknown) { return this.c(c, ">", v); } lt(c: string, v: unknown) { return this.c(c, "<", v); } gte(c: string, v: unknown) { return this.c(c, ">=", v); } ilike(c: string, v: unknown) { return this.c(c, "ilike", v); }
  not(c: string, _o: string, _v: null) { this.w.push(`${c} is not null`); return this; }
  is(c: string, _v: null) { this.w.push(`${c} is null`); return this; }
  in(c: string, v: unknown[]) { this.w.push(`${c} in (${v.map((x) => { this.p.push(x); return `$${this.p.length}`; }).join(",") || "null"})`); return this; }
  order(c: string, o?: { ascending: boolean }) { this.ord = ` order by ${c} ${o?.ascending === false ? "desc" : "asc"}`; return this; }
  limit(n: number) { this.lim = ` limit ${n}`; return this; }
  single() { this.one = 1; return this; } maybeSingle() { this.one = 2; return this; }
  async run() {
    try {
      let sql = ""; const where = () => (this.w.length ? ` where ${this.w.join(" and ")}` : ""), put = (v: unknown) => { this.p.push(val(v)); return `$${this.p.length}`; };
      if (this.op === "select") sql = `select ${this.cols} from ${this.t}${where()}${this.ord}${this.lim}`;
      else if (this.op === "insert") { const ks = Object.keys(this.data[0]); sql = `insert into ${this.t}(${ks.join(",")}) values ${this.data.map((r) => `(${ks.map((k) => put(r[k])).join(",")})`).join(",")}${this.conflict ? ` on conflict (${this.conflict}) do update set ${ks.map((k) => `${k}=excluded.${k}`).join(",")}` : ""}${this.ret ? ` returning ${this.cols}` : ""}`; }
      else { const set = Object.entries(this.data[0]).map(([k, v]) => `${k}=${put(v)}`).join(","); sql = `update ${this.t} set ${set}${where()}${this.ret ? ` returning ${this.cols}` : ""}`; }
      const rows = JSON.parse(JSON.stringify((await db.query(sql, this.p)).rows));
      if (this.one === 1 && rows.length !== 1) throw Error("not single");
      return { data: this.one ? rows[0] ?? null : rows, error: null };
    } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
  }
  then<A, B>(a: (v: { data: never; error: { message: string } | null }) => A, b?: (e: unknown) => B) { return this.run().then(a as never, b); }
}
const files = new Map<string, unknown>();
const sb = {
  from: (t: string) => new Q(t),
  rpc: async (fn: string, a: Record<string, unknown>) => {
    try { const ks = Object.keys(a), r = await db.query(`select * from ${fn}(${ks.map((k, i) => `${k} => $${i + 1}`).join(",")})`, ks.map((k) => (k === "p_att" ? JSON.stringify(a[k]) : a[k]))); const rows = JSON.parse(JSON.stringify(r.rows)); return { data: ["pos_chat_threads", "pos_chat_messages", "pos_chat_search", "pos_chat_library", "pos_chat_days", "pos_chat_saved"].includes(fn) ? rows : rows[0] && Object.keys(rows[0]).length === 1 ? Object.values(rows[0])[0] : rows[0], error: null }; } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
  },
  storage: { from: () => ({ createSignedUrl: async (p: string) => ({ data: { signedUrl: `https://files.test/${p}` }, error: null }), upload: async (p: string, b: unknown) => { files.set(p, b); return { data: {}, error: null }; }, remove: async () => ({ error: null }) }) },
};
const people = ["a", "b", "c", "x"].map((k) => ({ key: `${k}@corp.test`, name: `Person ${k.toUpperCase()}`, branch: "B1", active: k !== "x", avatar: null, title: null }));
let who = "a", perms = new Set<string>();
const fake: Record<string, unknown> = {
  "lib/supabase/admin": { supabaseAdmin: () => sb },
  "lib/server/guide": { listPeople: async () => people, personOf: () => people.find((p) => p.key === `${who}@corp.test`) },
  "lib/sso/session-cookie": { SSO_COOKIE: "s", readSession: () => ({ email: `${who}@corp.test` }) },
  "lib/sso/grants": { resolveAuthz: async () => ({ allowed: true, employee_id: null }) },
  "lib/sso/guard": { hasPerm: (_e: string, _a: unknown, p: string) => perms.has(p) },
};
const M = Module as unknown as { _load: (r: string, p: unknown, m: boolean) => unknown }, load0 = M._load;
M._load = (r, p, m) => { const k = Object.keys(fake).find((x) => r.replace(/\\/g, "/").replace(/\.ts$/, "").endsWith(x)); return k ? fake[k] : load0(r, p, m); };

let n = 0; const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
async function main() {
  await db.exec("create role anon; create role authenticated; create role service_role; create schema storage; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint); create table guide_group_members(group_id uuid, person_key text); create table admin_presence(email text, updated_at timestamptz); create table app_sheets(id uuid primary key default gen_random_uuid(), title text, owner_key text, visibility text, share_mode text, shared_with text[] default '{}', shared_groups uuid[] default '{}', deleted_at timestamptz); create table app_sheet_events(sheet_id uuid, kind text, actor_key text, actor_name text, detail jsonb); create table audit_logs(action text, actor_id uuid, actor_name text, ref_table text, ref_id text, ref_no text, before_data jsonb, after_data jsonb);");
  await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0179_chat.sql"), "utf8")); await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0180_chat_organize.sql"), "utf8"));
  const { NextRequest } = await import("next/server"), api = await import("../src/app/api/chat/route"), up = await import("../src/app/api/chat/files/route"), { pidOf } = await import("../src/lib/server/chat");
  let nonce = 0; // คุกกี้ใหม่ทุกครั้ง = ไม่ใช้ผลตรวจสิทธิ์ที่จำไว้
  const H = () => ({ cookie: `s=${who}${++nonce}`, host: "localhost", origin: "http://localhost" });
  const get = async (q: string) => { const r = await api.GET(new NextRequest(`http://localhost/api/chat?${q}`, { headers: H() })); return { s: r.status, j: r.status === 302 ? { to: r.headers.get("location") } : await r.json() }; };
  const post = async (b: object, h: Record<string, string> = {}) => { const r = await api.POST(new NextRequest("http://localhost/api/chat", { method: "POST", headers: { ...H(), "content-type": "application/json", ...h }, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
  const as = (w: string, ...p: string[]) => { who = w; perms = new Set(["chat.use", ...p]); };
  const pid = (w: string) => pidOf(`${w}@corp.test`), cid = () => crypto.randomUUID();

  as("a"); perms = new Set(); ok((await get("kind=unread")).s === 403, "ไม่มี chat.use เข้าไม่ได้");
  as("a"); const ppl = (await get("kind=people")).j.items; ok(ppl.length === 2 && !JSON.stringify(ppl).includes("@"), "รายชื่อคน: ไม่รวมตัวเอง/คนพ้นสภาพ และไม่มีอีเมล");
  ok((await post({ action: "dm", pid: pid("x") })).s === 404, "คุยกับคนพ้นสภาพไม่ได้");
  ok((await post({ action: "dm", pid: pid("b") }, { origin: "https://evil.test" })).s === 403, "เว็บอื่นสั่งแทนไม่ได้");
  const t = (await post({ action: "dm", pid: pid("b") })).j.id, c1 = cid();
  const s1 = await post({ action: "send", as: pid("a"), thread: t, cid: c1, body: "hello" }), s2 = await post({ action: "send", as: pid("a"), thread: t, cid: c1, body: "hello" });
  ok(s1.s === 200 && s1.j.item.id === s2.j.item.id, "ส่งซ้ำ cid เดิม = ข้อความเดียว");
  ok((await post({ action: "send", as: pid("b"), thread: t, cid: cid(), body: "x" })).s === 401, "คิวของคนเดิมไม่ถูกส่งในชื่อคนใหม่");
  as("b"); ok((await get("kind=unread")).j.n === 1, "ผู้รับมี 1 ยังไม่อ่าน");
  const th = await get("kind=threads"); ok(th.j.items[0].title === "Person A" && !JSON.stringify(th.j).includes("@"), "รายการห้องไม่มีอีเมล");
  const ms = await get(`kind=messages&thread=${t}&after=0`); ok(ms.j.items.length === 1 && !JSON.stringify(ms.j).includes("@"), "ข้อความไม่มีอีเมล");
  ok((await post({ action: "edit", id: s1.j.item.id, body: "hack" })).s === 403 && (await post({ action: "unsend", id: s1.j.item.id })).s === 403, "แก้/ยกเลิกของคนอื่นไม่ได้");
  await post({ action: "read", thread: t, id: s1.j.item.id }); ok((await get("kind=unread")).j.n === 0, "อ่านแล้วป้ายหาย");
  as("c"); for (const k of ["messages", "days&month=2026-12", "pins"]) ok((await get(`kind=${k}&thread=${t}`)).s === 403, `คนนอกห้องดู ${k} ไม่ได้`);
  ok((await post({ action: "send", thread: t, cid: cid(), body: "x" })).s === 403 && (await get("kind=search&q=hello")).j.items.length === 0, "คนนอกห้องส่ง/ค้นไม่ได้");

  // ไฟล์
  const upload = async (name: string, type: string, body = "data") => { const fd = new FormData(); fd.set("thread", t); fd.set("file", new File([body], name, { type })); const r = await up.POST(new NextRequest("http://localhost/api/chat/files", { method: "POST", headers: H(), body: fd })); return { s: r.status, j: await r.json() }; };
  ok((await upload("a.txt", "text/plain")).s === 403, "คนนอกห้องอัปโหลดไม่ได้");
  as("a"); ok((await upload("a.exe", "application/octet-stream")).s === 400 && (await upload("a.html", "text/html")).s === 400, "ไฟล์รัน/HTML ไม่รับ");
  const f = await upload("note.txt", "text/plain"); ok(f.s === 200, `อัปโหลดได้ ${JSON.stringify(f.j)}`);
  as("b"); ok((await post({ action: "send", thread: t, cid: cid(), body: "", att: [{ t: "file", id: f.j.item.id }] })).s === 404, "แนบไฟล์ที่คนอื่นอัปโหลดไม่ได้");
  as("a"); ok((await post({ action: "send", thread: t, cid: cid(), body: "", att: [{ t: "file", id: f.j.item.id }] })).j.item.att[0].name === "note.txt", "ส่งไฟล์ได้");
  as("b"); ok((await get(`kind=file&id=${f.j.item.id}`)).s === 302, "คนในห้องเปิดไฟล์ได้"); as("c"); ok((await get(`kind=file&id=${f.j.item.id}`)).s === 403, "คนนอกห้องเปิดไฟล์ไม่ได้");
  as("a"); for (const href of ["https://evil.test", "//evil.test", "javascript:alert(1)", "/api/x"]) ok((await post({ action: "send", thread: t, cid: cid(), body: "", att: [{ t: "link", href, label: "x" }] })).s === 400, `ลิงก์ ${href} ไม่รับ`);

  // ชีต
  const sh = ((await db.query("insert into app_sheets(title,owner_key,visibility,share_mode) values('S','a@corp.test','private','edit') returning id")).rows[0] as { id: string }).id;
  const tb = { action: "table", thread: t, sheet_id: sh, name: "T", from: "Tab", cols: ["A", "B"], rows: [["x", 1], ["=1+1", 2]] };
  as("a", "sheet.use"); ok((await post(tb)).s === 403, "ส่งข้อมูลชีตต้องมี sheet.share");
  as("b", "sheet.use", "sheet.share"); ok((await post(tb)).s === 404, "ส่งจากชีตที่เปิดไม่ได้ ไม่ได้");
  as("a", "sheet.use", "sheet.share"); const tr = await post(tb); ok(tr.s === 200 && tr.j.item.rows === 2, "เจ้าของส่งคอลัมน์ได้");
  ok((await db.query("select 1 from app_sheet_events where kind='shared'")).rows.length === 1, "บันทึกประวัติการส่งในชีต");
  as("b"); ok((await get(`kind=table&id=${tr.j.item.id}`)).j.rows.length === 2, "ผู้รับดูตารางได้โดยไม่มีสิทธิ์ชีต"); as("c"); ok((await get(`kind=table&id=${tr.j.item.id}`)).s === 403, "คนนอกห้องดูตารางไม่ได้");
  as("b", "sheet.use", "sheet.share"); ok((await post({ action: "share_sheet", thread: t, sheet_id: sh })).s >= 403, "คนไม่ใช่เจ้าของให้สิทธิ์ไฟล์ไม่ได้");
  as("a", "sheet.use", "sheet.share"); await post({ action: "share_sheet", thread: t, sheet_id: sh });
  const s = (await db.query("select visibility,share_mode,shared_with from app_sheets")).rows[0] as Record<string, unknown>; ok(s.visibility === "people" && s.share_mode === "view" && JSON.stringify(s.shared_with) === '["b@corp.test"]', "ไฟล์ส่วนตัว → เปิดให้คนในห้อง ดูอย่างเดียว");

  // กลุ่ม
  as("a"); const g = (await post({ action: "group", title: "G", pids: [pid("b")] })).j.id;
  as("b"); ok((await post({ action: "remove", thread: g, pid: pid("a") })).s === 403 && (await post({ action: "rename", thread: g, title: "z" })).s === 403, "สมาชิกธรรมดานำคนออก/เปลี่ยนชื่อไม่ได้");
  as("a"); await post({ action: "add", thread: g, pids: [pid("c")] }); as("c"); ok((await get(`kind=messages&thread=${g}`)).s === 200, "คนที่ถูกเพิ่มเข้าห้องได้");
  as("a"); await post({ action: "remove", thread: g, pid: pid("c") }); as("c"); ok((await get(`kind=messages&thread=${g}`)).s === 403, "ถูกนำออกแล้วเข้าไม่ได้");
  as("a"); await post({ action: "leave", thread: g }); as("b"); ok((await get("kind=threads")).j.items.find((x: { id: string }) => x.id === g).mine, "ผู้ดูแลออก → ส่งต่อให้คนถัดไป");
  as("a"); const u = await post({ action: "unsend", id: s1.j.item.id }); ok(u.j.item.deleted && u.j.item.body === "", "ยกเลิกแล้วไม่ส่งเนื้อหาออกไป");

  // 0180: คลัง · ปฏิทิน · รีแอ็กชัน · ปักหมุด · บันทึก · ลบฝั่งฉัน · ส่งต่อ
  as("a"); const g2 = (await post({ action: "group", title: "G2", pids: [pid("c")] })).j.id;
  const lib = await get(`kind=library&type=file&thread=${t}`); ok(lib.j.items.length === 1 && lib.j.items[0].at && !JSON.stringify(lib.j).includes("@"), "คลังไฟล์มีเวลาส่ง ไม่มีอีเมล");
  as("c"); ok((await get(`kind=library&type=file&thread=${t}`)).j.items.length === 0, "คนนอกห้องไม่เห็นคลัง"); as("a");
  const src = lib.j.items[0].msg, fw = await post({ action: "forward", id: src, threads: [g2] }); ok(fw.s === 200, `ส่งต่อได้ ${JSON.stringify(fw.j)}`);
  as("c"); const got = (await get(`kind=messages&thread=${g2}`)).j.items.at(-1); ok(got.att[0].name === "note.txt" && got.att[0].id !== f.j.item.id && got.att[1].t === "fwd", "ส่งต่อ = ไฟล์ชุดใหม่ของห้องปลายทาง + บอกที่มา");
  ok((await get(`kind=file&id=${got.att[0].id}`)).s === 302 && (await get(`kind=file&id=${f.j.item.id}`)).s === 403, "ผู้รับเปิดไฟล์ที่ส่งต่อได้ แต่ไม่ได้สิทธิ์ห้องต้นทาง");
  ok((await post({ action: "forward", id: src, threads: [g2] })).s === 404 && (await post({ action: "react", id: src, emoji: "👍", on: true })).s === 404 && (await post({ action: "save", id: src, on: true })).s === 404, "คนนอกห้องส่งต่อ/รีแอ็ก/บันทึกไม่ได้");
  as("b"); ok((await post({ action: "forward", id: src, threads: [g2] })).s === 403, "ส่งต่อเข้าห้องที่ตัวเองไม่อยู่ไม่ได้");
  const tm = (await get(`kind=library&type=data&thread=${t}`)).j.items.length; as("a", "sheet.use", "sheet.share"); const tmsg = (await post({ action: "send", thread: t, cid: cid(), body: "", att: [{ t: "table", id: tr.j.item.id }] })).j.item.id;
  as("b"); ok(tm === 0 && (await post({ action: "forward", id: tmsg, threads: [t] })).s === 403, "ส่งต่อข้อมูลชีตต้องมี sheet.share");
  ok((await post({ action: "react", id: src, emoji: "x", on: true })).s === 400, "รีแอ็กชันนอกรายการไม่รับ");
  const re = (await post({ action: "react", id: src, emoji: "👍", on: true })).j.item; ok(re.re[0].n === 1 && re.re[0].me && re.re[0].who[0] === "Person B", "รีแอ็กชันบอกว่าใครกด");
  await post({ action: "pin", id: src, on: true }); as("a"); ok((await get(`kind=pins&thread=${t}`)).j.items[0].pin === "Person B", "ข้อความปักหมุดเห็นทั้งห้อง");
  await post({ action: "save", id: src, on: true }); ok((await get("kind=saved")).j.items.length === 1, "บันทึกไว้ดู"); as("b"); ok((await get("kind=saved")).j.items.length === 0, "ที่บันทึกเป็นส่วนตัว");
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }), cal = (await get(`kind=days&thread=${t}&month=${day.slice(0, 7)}`)).j.items; ok(cal.length === 1 && cal[0].day === day && cal[0].id > 0, `ปฏิทินบอกวันที่คุย ${JSON.stringify(cal)}`);
  await post({ action: "hide", id: src }); ok(!(await get(`kind=messages&thread=${t}`)).j.items.some((x: { id: number }) => x.id === src), "ลบเฉพาะฉัน"); as("a"); ok((await get(`kind=messages&thread=${t}`)).j.items.some((x: { id: number }) => x.id === src), "อีกฝ่ายยังเห็น");
  await post({ action: "pin_thread", thread: t, on: true }); ok((await get("kind=threads")).j.items[0].pinned, "ปักหมุดห้องขึ้นบนสุด");
  await post({ action: "clear", thread: t }); ok(!(await get("kind=threads")).j.items.some((x: { id: string }) => x.id === t) && (await get(`kind=messages&thread=${t}`)).j.items.length === 0 && (await get(`kind=pins&thread=${t}`)).j.items.length === 0, "ลบห้องฝั่งฉัน");
  as("b"); ok((await get(`kind=messages&thread=${t}`)).j.items.length === 2, "ลบห้องแล้วอีกฝ่ายยังครบ");
  console.log(`PASS ${n} ข้อ`);
}
main().then(() => process.exit(0), (e) => { console.error("FAIL", e.message ?? e); process.exit(1); });
