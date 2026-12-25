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
  storage: { from: () => ({ createSignedUrl: async (p: string) => ({ data: { signedUrl: `https://files.test/${p}` }, error: null }), upload: async (p: string, b: unknown) => { files.set(p, b); return { data: {}, error: null }; }, download: async (p: string) => ({ data: files.has(p) ? new Blob([files.get(p) as never]) : null, error: files.has(p) ? null : { message: "nf" } }), remove: async (l: string[]) => { l.forEach((p) => files.delete(p)); return { error: null }; }, list: async (dir: string, o: { search?: string } = {}) => ({ data: [...files.keys()].filter((f) => f.startsWith(`${dir}/`) && f.slice(dir.length + 1).startsWith(o.search ?? "")).map((f) => ({ name: f.slice(dir.length + 1) })), error: null }), getPublicUrl: (p: string) => ({ data: { publicUrl: `https://files.test/storage/v1/object/public/display-media/${p}` } }) }) },
};
const people = ["a", "b", "c", "x"].map((k) => ({ key: `${k}@corp.test`, name: `Person ${k.toUpperCase()}`, branch: "B1", active: k !== "x", avatar: null, title: null }));
const feishu = { calls: 0, down: false, p: {} as Record<string, object>, a: {} as Record<string, object[]> };
let actor: string | null = null, who = "a", perms = new Set<string>();
const fake: Record<string, unknown> = {
  "lib/supabase/admin": { supabaseAdmin: () => sb },
  "lib/server/guide": { listPeople: async () => people, personOf: () => people.find((p) => p.key === `${who}@corp.test`) },
  "lib/sso/session-cookie": { SSO_COOKIE: "s", readSession: () => ({ email: `${who}@corp.test` }) },
  "lib/sso/grants": { resolveAuthz: async () => ({ allowed: true, employee_id: actor }) },
  "lib/sso/central": { getDirectoryUser: async (o: { email?: string; union_id?: string }) => { feishu.calls++; if (feishu.down) throw Error("down"); return feishu.p[o.email ?? o.union_id ?? ""] ?? null; }, getEffective: async (k: string) => (feishu.a[k] ? { assignments: feishu.a[k] } : null) },
  "lib/sso/guard": { hasPerm: (_e: string, _a: unknown, p: string) => perms.has(p) },
};
const ai = { calls: 0, down: false, sent: "" };
fake["lib/server/ai-text"] = { aiProvider: () => "x", aiJson: async (_s: string, u: string) => { ai.calls++; ai.sent = u; if (ai.down) return null; const j = JSON.parse(u); return { t: `[${j.to}] ${j.text}` }; } };
const M = Module as unknown as { _load: (r: string, p: unknown, m: boolean) => unknown }, load0 = M._load;
M._load = (r, p, m) => { const k = Object.keys(fake).find((x) => r.replace(/\\/g, "/").replace(/\.ts$/, "").endsWith(x)); return k ? fake[k] : load0(r, p, m); };

let n = 0; const ok = (c: unknown, m: string) => { assert.ok(c, m); n++; };
async function main() {
  await db.exec("create role anon; create role authenticated; create role service_role; create schema storage; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint); create table guide_group_members(group_id uuid, person_key text); create table admin_presence(email text, updated_at timestamptz); create table app_sheets(id uuid primary key default gen_random_uuid(), title text, owner_key text, visibility text, share_mode text, shared_with text[] default '{}', shared_groups uuid[] default '{}', deleted_at timestamptz); create table app_sheet_events(sheet_id uuid, kind text, actor_key text, actor_name text, detail jsonb); create table audit_logs(action text, actor_id uuid, actor_name text, ref_table text, ref_id text, ref_no text, before_data jsonb, after_data jsonb);");
  await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0179_chat.sql"), "utf8")); await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0180_chat_organize.sql"), "utf8")); for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0189_chat_inbox.sql"), "utf8")); for (let i = 0; i < 2; i++) await db.exec(fs.readFileSync(path.join(__dirname, "../../supabase/migrations/0190_chat_groups.sql"), "utf8"));
  const { NextRequest } = await import("next/server"), api = await import("../src/app/api/chat/route"), up = await import("../src/app/api/chat/files/route"), { pidOf } = await import("../src/lib/server/chat");
  let nonce = 0; // คุกกี้ใหม่ทุกครั้ง = ไม่ใช้ผลตรวจสิทธิ์ที่จำไว้
  const H = () => ({ cookie: `s=${who}${++nonce}`, host: "localhost", origin: "http://localhost" });
  const get = async (q: string) => { const r = await api.GET(new NextRequest(`http://localhost/api/chat?${q}`, { headers: H() })); return { s: r.status, j: r.status === 302 ? { to: r.headers.get("location") } : await r.json() }; };
  const post = async (b: object, h: Record<string, string> = {}) => { const r = await api.POST(new NextRequest("http://localhost/api/chat", { method: "POST", headers: { ...H(), "content-type": "application/json", ...h }, body: JSON.stringify(b) })); return { s: r.status, j: await r.json() }; };
  const as = (w: string, ...p: string[]) => { who = w; perms = new Set(["chat.use", "chat.group", ...p].filter((x) => !p.includes(`-${x}`))); };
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
  // ── 0189 กล่องเข้า: ค้างกี่ข้อความ/ห้อง · ข้อความใหม่ไว้แจ้งเตือน · ยังไม่อ่าน · อ่านทั้งหมด ──
  type Box = { n: number; rooms: number; marks: number; last: number; news: { id: number; thread: string; title: string | null; name: string; body: string; kind: string }[] };
  const box = async () => (await get("kind=unread")).j as Box, say = async (th: string, body: string) => (await post({ action: "send", thread: th, cid: cid(), body })).j.item.id as number;
  as("a"); const gNew = (await post({ action: "group", title: "กลุ่มแจ้งเตือน", pids: [pid("b"), pid("c")] })).j.id as string, d2 = (await post({ action: "dm", pid: pid("c") })).j.id as string;
  as("c"); await post({ action: "read_all", upto: (await box()).last }); ok((await box()).n === 0 && (await box()).news.length === 0, "อ่านทั้งหมดแล้วไม่เหลือค้าง");
  as("a"); const m1 = await say(gNew, "ในกลุ่ม"), m2 = await say(d2, "ส่วนตัว 1"), m3 = await say(d2, "ส่วนตัว 2"); ok((await box()).n === 0, "ข้อความของตัวเองไม่นับ");
  as("c"); let bx = await box(); ok(bx.n === 3 && bx.rooms === 2 && bx.news.map((x) => x.id).join() === [m1, m2, m3].join() && bx.news[0].title === "กลุ่มแจ้งเตือน" && bx.news[2].name === "Person A" && !JSON.stringify(bx).includes("@corp"), `ค้าง 3 ข้อความ 2 ห้อง ${JSON.stringify(bx)}`);
  await post({ action: "read", thread: d2, id: m2 }); bx = await box(); ok(bx.n === 2 && bx.news.map((x) => x.id).join() === [m1, m3].join(), "อ่านบางส่วน เหลือเฉพาะที่ยังไม่อ่าน");
  await post({ action: "read", thread: d2, id: m1 }); ok((await box()).n === 2, "คำสั่งอ่านที่มาช้าไม่ทำให้ย้อนกลับ");
  await post({ action: "mute", thread: gNew, on: true }); ok((await box()).n === 1 && (await box()).rooms === 1, "ห้องที่ปิดแจ้งเตือนไม่นับ"); await post({ action: "mute", thread: gNew, on: false });
  as("a"); await post({ action: "unsend", id: m3 }); as("c"); ok((await box()).n === 1, "ยกเลิกข้อความแล้วไม่แจ้ง");
  await post({ action: "hide", id: m1 }); bx = await box(); ok(bx.n === 0 && !bx.news.length, "ซ่อนข้อความแล้วไม่นับ");
  await post({ action: "mark", thread: d2, on: true }); bx = await box(); ok(bx.marks === 1 && bx.rooms === 1 && (await get("kind=threads")).j.items.find((x: { id: string }) => x.id === d2).marked, "ทำเป็นยังไม่อ่าน"); as("a"); ok((await box()).marks === 0 && (await post({ action: "mark", thread: crypto.randomUUID(), on: true })).s >= 400, "เครื่องหมายเป็นของใครของมัน");
  as("c"); await post({ action: "read", thread: d2, id: m3 }); ok((await box()).marks === 0, "เปิดอ่านแล้วเครื่องหมายหาย");
  const upto = (await box()).last; as("a"); const late = await say(d2, "มาทีหลัง"); as("c"); await post({ action: "read_all", upto }); bx = await box(); ok(bx.n === 1 && bx.news[0].id === late, "อ่านทั้งหมดไม่กลืนข้อความที่เพิ่งเข้ามา");
  as("a"); for (let i = 0; i < 130; i++) await db.query("select pos_chat_send($1,'a@corp.test','Person A',gen_random_uuid(),$2,null,'[]')", [d2, "x" + i]); const newest = await say(d2, "ล่าสุด"); as("c"); bx = await box(); ok(bx.n === 132 && bx.news.length === 12 && bx.news.at(-1)!.id === newest, "ค้างเกิน 100 ยังนับและยังเห็นข้อความใหม่สุด");
  await post({ action: "leave", thread: gNew }); await post({ action: "clear", thread: d2 }); ok((await box()).n === 0, "ลบแชทฝั่งฉันแล้วไม่ค้าง");
  // ฝั่งหน้าเว็บ: แจ้งครั้งเดียวต่อข้อความ ใช้ร่วมทุกแท็บ
  const ls = new Map<string, string>(); (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) };
  const nt = await import("../src/lib/chat-notify"), N = (id: number, thread = "t1") => ({ id, thread, kind: "dm" as const, title: null, name: "A", body: "", att: null, at: "" });
  nt.remember("told", "me", [N(5)]); ok(nt.fresh("told", "me", [N(3), N(5), N(9, "t2")]).map((x) => x.id).join() === "3,9" && nt.fresh("told", "other", [N(5)]).length === 1 && nt.fresh("rang", "me", [N(5)]).length === 1, "ข้อความรหัสน้อยที่มาช้ายังแจ้ง และแยกตามคน");
  ok(nt.byThread([N(1), N(4), N(2, "t2")]).map((g) => `${g.thread}:${g.n}:${g.last.id}`).join() === "t1:2:4,t2:1:2", "รวมตามห้อง");
  // ── การ์ดโปรไฟล์: ตำแหน่ง/หัวหน้าจาก Feishu + สาขาจากทะเบียนพนักงาน ──
  await db.exec(`create table employees(id uuid primary key, email text, role text, home_branch_id uuid, status text, union_id text, job_title text, manager_union_id text, central_branch text, central_department text, pin_plain text, first_name text, last_name text, nickname text, phone text, photo_url text);
    create table employee_branches(employee_id uuid, branch_id uuid); create table employee_brands(employee_id uuid, brand_id uuid); create table org_positions(employee_id uuid, reports_to uuid);
    create table branches(id uuid primary key, code text, name text, name_th text, province text, brand_id uuid); create table brands(id uuid primary key, name text);
    insert into brands values('00000000-0000-0000-0000-0000000000b1','Dreame');
    insert into branches values('00000000-0000-0000-0000-0000000000c1','B1','Seacon','ซีคอน','กรุงเทพ','00000000-0000-0000-0000-0000000000b1'),('00000000-0000-0000-0000-0000000000c2','B2','Mega','เมกา',null,null);
    insert into employees values('00000000-0000-0000-0000-00000000000a','A@corp.test','supervisor','00000000-0000-0000-0000-0000000000c1','active','ua','เก่า','ub',null,'เก่า','987654'),('00000000-0000-0000-0000-00000000000b','b@corp.test','hq',null,'active','ub','Director',null,null,null,'987654'),('00000000-0000-0000-0000-00000000000c','c@corp.test','staff',null,'active','uc','PC',null,null,'Brand Shop','987654');
    insert into employee_branches values('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000c1'),('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000c2'); insert into org_positions values('00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000a');`);
  feishu.p = { "a@corp.test": { union_id: "ua", name: "A", job_title: "Area  Manager", manager: "Person B", manager_union_id: "ub", departments: ["Offline"] }, "b@corp.test": { union_id: "ub", name: "B", manager: "คนนอกแอป", manager_union_id: "zz", departments: [] }, zz: { union_id: "zz", name: "Z", job_title: "CEO", avatar_url: "https://pic.test/z" } };
  feishu.a = { "a@corp.test": [{ is_primary: true, company: "บริษัททดสอบ", job_title: "x" }] };
  const card = async (w: string) => await get(`kind=profile&pid=${pid(w)}`);
  as("c"); ok((await card("a")).s === 403, "ไม่มี chat.profile ดูการ์ดไม่ได้"); as("c", "chat.profile"); ok((await get("kind=profile&pid=nope")).s === 404 && (await get("kind=profile")).s === 404, "รหัสมั่วไม่ได้ข้อมูล");
  let k = (await card("a")).j; ok(k.live && k.title === "Area Manager" && k.departments.join() === "Offline" && k.company === "บริษัททดสอบ" && k.role === "supervisor", `ค่าสดจาก Feishu ชนะค่าเก่า ${JSON.stringify(k)}`);
  ok(k.boss.pid === pid("b") && !k.boss.chart && k.home.name === "ซีคอน" && k.home.province === "กรุงเทพ" && k.care.join() === "เมกา" && k.brands.join() === "Dreame", "หัวหน้า สาขาประจำ สาขาที่ดูแล แบรนด์");
  ok(k.team.map((x: { pid: string }) => x.pid).join() === pid("c") && k.email === null && k.seen === undefined && !JSON.stringify(k).match(/@corp|987654|"ua"/), "ลูกทีมจากผังองค์กร และไม่ส่งอีเมล/PIN/รหัสภายใน");
  const said = feishu.calls; await card("a"); ok(feishu.calls === said, "ถามซ้ำใช้ค่าที่จำไว้"); as("c", "chat.profile", "admin.employee_manage"); ok((await card("a")).j.email === "a@corp.test", "ผู้จัดการพนักงานเห็นอีเมล");
  k = (await card("b")).j; ok(k.boss.pid === null && k.boss.name === "คนนอกแอป" && k.boss.title === "CEO" && k.boss.avatar === "https://pic.test/z" && k.home === null && k.team.length === 1, "หัวหน้าที่ไม่ได้อยู่ในแอป แสดงรูป/ตำแหน่งจาก Feishu แต่กดต่อไม่ได้");
  feishu.down = true; as("c", "chat.profile"); k = (await card("c")).j; ok(!k.live && k.me && k.title === "PC" && k.email === "c@corp.test" && k.boss.pid === pid("a") && k.boss.chart && k.departments.join() === "Brand Shop", "Feishu ล่ม ใช้ค่าที่ซิงก์ไว้ + หัวหน้าจากผัง");
  as("a", "chat.profile"); const both = (await post({ action: "group", title: "กลุ่มร่วม", pids: [pid("b")] })).j.id, solo = (await post({ action: "group", title: "กลุ่มลับ", pids: [pid("c")] })).j.id; as("b", "chat.profile"); const gs = (await card("a")).j.groups.map((g: { id: string }) => g.id); ok(gs.includes(both) && !gs.includes(solo), "เห็นเฉพาะกลุ่มที่อยู่ด้วยกัน");
  // ── แก้โปรไฟล์ตัวเอง ──
  const idA = "00000000-0000-0000-0000-00000000000a", pic = (n: number) => "data:image/jpeg;base64," + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(n)]).toString("base64"), rowOf = async (id: string) => (await db.query("select nickname,phone,photo_url,role,job_title from employees where id=$1", [id])).rows[0] as Record<string, string | null>;
  await db.exec("update employees set first_name='Ann Lee', nickname='Ann Lee', photo_url='https://pic.test/feishu' where email='A@corp.test'"); feishu.down = false;
  // เซสชันจำสิทธิ์ 30 วิ → ใช้คนละชุดสิทธิ์เพื่อให้ตรวจใหม่
  actor = idA; as("a", "chat.profile"); ok((await post({ action: "profile", nick: "x" })).s === 403 && (await card("a")).j.mine === null, "ไม่มี profile.edit แก้ไม่ได้");
  as("a", "profile.edit"); let me = await card("a"); ok(me.s === 200 && me.j.mine.nick === "" && me.j.mine.full === "Ann Lee" && !me.j.mine.own && (await card("b")).s === 403, "เปิดการ์ดตัวเองได้แม้ไม่มี chat.profile และเปิดของคนอื่นไม่ได้");
  ok((await post({ action: "profile", nick: "  แอน\u202e ", phone: "081-234 5678", photo: pic(500), role: "hq", pid: pid("b"), id: "x" })).s === 200, "บันทึกได้"); let r0 = await rowOf(idA); const first = String(r0.photo_url).split("/display-media/")[1];
  ok(r0.nickname === "แอน" && r0.phone === "081-234 5678" && files.has(first) && r0.role === "supervisor" && (await rowOf("00000000-0000-0000-0000-00000000000b")).nickname === null, "แก้เฉพาะรูป ชื่อเล่น เบอร์ ของตัวเอง"); me = await card("a"); ok(me.j.mine.nick === "แอน" && me.j.mine.own && me.j.phone === "081-234 5678", "การ์ดแสดงค่าใหม่");
  for (const bad of [{ phone: "โทรมา" }, { phone: "1" }, { nick: "ก".repeat(41) }, { photo: "data:image/svg+xml;base64,PHN2Zz4=" }, { photo: pic(400_000) }, { photo: "data:image/jpeg;base64," + Buffer.alloc(500, 65).toString("base64") }]) ok((await post({ action: "profile", nick: "แอน", ...bad })).s === 400, `ค่าผิดไม่รับ ${Object.keys(bad)}`);
  ok((await rowOf(idA)).photo_url === r0.photo_url, "ค่าผิดไม่เปลี่ยนข้อมูลเดิม"); await post({ action: "profile", nick: "แอน", photo: pic(600) }); ok(!files.has(first) && (await rowOf(idA)).phone === null && (await rowOf(idA)).photo_url !== r0.photo_url, "รูปใหม่แทนรูปเก่า เบอร์ว่าง = ลบ");
  feishu.p["A@corp.test"] = feishu.p["a@corp.test"] = { ...feishu.p["a@corp.test"], avatar_url: "https://pic.test/feishu" }; await post({ action: "profile", nick: "", photo: null }); r0 = await rowOf(idA); ok(r0.nickname === "Ann Lee" && r0.photo_url === "https://pic.test/feishu" && ![...files.keys()].some((f) => f.startsWith("staff-photos/")), `กลับไปใช้รูปจาก Feishu ${r0.photo_url}`);
  const logs = (await db.query("select * from audit_logs where action='profile_edit'")).rows; ok(logs.length === 3 && !JSON.stringify(logs).includes("5678"), "มีประวัติ และไม่เก็บเบอร์ในประวัติ"); actor = null; ok((await get("kind=threads")).j.can.edit !== undefined, "ส่งสิทธิ์ให้หน้าเว็บ");
  // ── กำลังพิมพ์ + แปลภาษา ──
  as("a", "chat.translate"); const dT = (await post({ action: "dm", pid: pid("b") })).j.id as string, typ = async () => (await get(`kind=messages&thread=${dT}&after=0`)).j.typing as string[];
  await post({ action: "typing", thread: dT, on: true }); ok((await typ()).length === 0, "ไม่เห็นตัวเองพิมพ์"); as("b"); ok((await typ()).join() === pid("a"), "อีกฝ่ายเห็นว่ากำลังพิมพ์");
  as("c"); ok((await post({ action: "typing", thread: dT, on: true })).s === 403, "คนนอกห้องส่งสถานะพิมพ์ไม่ได้"); as("a", "chat.translate"); await post({ action: "typing", thread: dT, on: false }); as("b"); ok((await typ()).length === 0, "ลบข้อความหมด = เลิกพิมพ์");
  as("a", "chat.translate"); await post({ action: "typing", thread: dT, on: true }); const zh = (await post({ action: "send", thread: dT, cid: crypto.randomUUID(), body: "你好 订单 1,250" })).j.item.id as number; as("b"); ok((await typ()).length === 0, "ส่งแล้วสถานะพิมพ์หาย");
  ok((await post({ action: "translate", id: zh, to: "th" })).s === 403, "ไม่มี chat.translate แปลไม่ได้"); as("c", "chat.translate"); ok((await post({ action: "translate", id: zh, to: "th" })).s === 403 && ai.calls === 0, "คนนอกห้องแปลข้อความในห้องไม่ได้");
  as("b", "chat.translate"); const tr1 = await post({ action: "translate", id: zh, to: "th" }); ok(tr1.s === 200 && tr1.j.text === "[Thai] 你好 订单 1,250" && !tr1.j.warn && !/corp|Ann/.test(ai.sent), "แปลข้อความในห้อง ไม่ส่งชื่อคนให้ AI"); const was = ai.calls; as("a", "chat.translate"); await post({ action: "translate", id: zh, to: "th" }); ok(ai.calls === was, "คนอื่นแปลซ้ำใช้คำแปลเดิม");
  ok((await post({ action: "translate", text: "x", to: "fr" })).s === 400 && (await post({ action: "translate", text: "ก".repeat(2001), to: "en" })).s === 400 && (await post({ action: "translate", text: " ", to: "en" })).s === 400, "ภาษาอื่น/ยาวเกิน/ว่าง ไม่รับ");
  ai.down = true; ok((await post({ action: "translate", text: "ลองใหม่นะ", to: "en" })).s === 503, "AI ล่ม บอกให้ลองใหม่"); ai.down = false; ok((await post({ action: "translate", text: "ลองใหม่นะ", to: "en" })).s === 200, "ไม่จำผลที่ล้ม");
  let st429 = 0; for (let i = 0; i < 45; i++) st429 = (await post({ action: "translate", text: `ข้อความ ${i}`, to: "en" })).s; ok(st429 === 429, "จำกัดต่อนาที");
  const { langOf, numbersDiffer } = await import("../src/lib/chat-lang"); ok(langOf("ส่ง Dreame X40 Ultra ให้ลูกค้า") === "th" && langOf("请发货 Dreame X40") === "zh" && langOf("please check stock") === "en" && [ "SC-261211-0004", "👍", "ok", "https://a.co/abc", "45,900"].every((x) => langOf(x) === null), "ดูภาษาถูก และข้ามรหัส/ตัวเลข/ลิงก์"); ok(!numbersDiffer("ราคา 45,900 บาท ๓ ชิ้น", "Price 45900, 3 pcs") && numbersDiffer("45,900", "49,500"), "จับตัวเลขเพี้ยน");
  // ── สติกเกอร์ ──
  const fapi = await import("../src/app/api/chat/files/route"), stick = async (b: Buffer) => { const fd = new FormData(); fd.set("sticker", "1"); fd.set("file", new Blob([b as never]), "x"); const r = await fapi.POST(new NextRequest("http://localhost/api/chat/files", { method: "POST", headers: H(), body: fd })); return { s: r.status, j: await r.json() }; };
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(50)]), gif = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(50)]);
  as("a"); ok((await stick(png)).s === 403 && (await get("kind=stickers")).s === 403, "ไม่มี chat.sticker ใช้ไม่ได้");
  as("a", "chat.sticker"); ok((await stick(Buffer.from("<svg onload=alert(1)>"))).s === 400 && (await stick(Buffer.concat([png, Buffer.alloc(1024 * 1024)]))).s === 413, "ไม่รับไฟล์ที่ไม่ใช่รูป/ใหญ่เกิน"); const stA = (await stick(png)).j.id as string, stB = (await stick(gif)).j.id as string; ok(stA.endsWith(".png") && stB.endsWith(".gif") && (await get("kind=stickers")).j.items.length === 2, "เพิ่มเข้าชุดของฉัน");
  const dmS = (await post({ action: "dm", pid: pid("b") })).j.id, sendS = (id: string) => post({ action: "send", thread: dmS, cid: crypto.randomUUID(), body: "", att: [{ t: "stk", id }] }); const sent = await sendS(stA); ok(sent.s === 200 && sent.j.item.att[0].t === "stk" && sent.j.item.att[0].id === stA, "ส่งสติกเกอร์");
  for (const bad of ["../../secret.png", "00000000-0000-4000-8000-000000000000.png", "%", stA + "/x"]) ok((await sendS(bad)).s === 404, "รหัสมั่วส่งไม่ได้ " + bad);
  as("b", "chat.sticker"); ok((await get("kind=stickers")).j.items.length === 0 && (await post({ action: "sticker", id: stA, on: true })).s === 200 && (await post({ action: "sticker", id: stA, on: true })).s === 200 && (await get("kind=stickers")).j.items.join() === stA, "เก็บสติกเกอร์ของเพื่อน กดซ้ำไม่ซ้ำ");
  as("a", "chat.sticker"); await post({ action: "sticker", id: stA, on: false }); const pic1 = await api.GET(new NextRequest("http://localhost/api/chat?kind=sticker&id=" + stA, { headers: H() })); ok((await get("kind=stickers")).j.items.join() === stB && pic1.status === 200 && pic1.headers.get("content-type") === "image/png", "เอาออกจากชุดแล้ว ข้อความเก่ายังแสดงรูป");
  for (let i = 0; i < 59; i++) await stick(png); ok((await get("kind=stickers")).j.items.length === 60 && (await stick(png)).s === 409, "สูงสุด 60 ตัว");
  const { jumbo, EMOJI } = await import("../src/lib/chat-emoji"); ok(["👍", "👨‍💻 ❤️", "🎉🎉🎉", "☝️"].every(jumbo) && !["", "123", "👍 ok", "🎉🎉🎉🎉", "#", "©1"].some(jumbo), "อีโมจิล้วนแสดงใหญ่"); ok(EMOJI.every((g) => new Set(g.list).size === g.list.length && g.list.every(jumbo)), "ชุดอีโมจิไม่ซ้ำและใช้ได้ทุกตัว");
  // ── 0190 กลุ่ม: รูป/ชื่อ/รายละเอียด · ผู้ดูแลหลายคน · กติกา ──
  type G = { id: string; title: string; mine: boolean; info: Record<string, string | null> | null; members: { pid: string; role: string }[]; last: { att: string } };
  const room = async (id: string) => ((await get("kind=threads")).j.items as G[]).find((x) => x.id === id)!, notes = async (id: string) => (await get(`kind=messages&thread=${id}`)).j.items.filter((m: { kind: string }) => m.kind === "system").map((m: { att: { e: string }[] }) => m.att[0].e).join();
  as("a", "-chat.group"); ok((await post({ action: "group", title: "x", pids: [pid("b")] })).s === 403, "ไม่มี chat.group สร้างกลุ่มไม่ได้");
  as("a"); ok((await post({ action: "group", title: "x", pids: [pid("b")], emoji: "ab" })).s === 400 && (await post({ action: "group", title: "x", pids: [pid("b")], color: "#123456" })).s === 400, "อีโมจิ/สีมั่วไม่ได้");
  const gg = (await post({ action: "group", title: "ทีมขาย", pids: [pid("b"), pid("c")], emoji: "🛠️", color: "#1b64be" })).j.id as string; let r = await room(gg);
  ok(r.info?.emoji === "🛠️" && r.info.color === "#1b64be" && r.info.photo === null && r.info.edit === "admin" && r.info.add === "all" && r.info.post === "all", `ตั้งหน้าตาตอนสร้าง + ค่าเริ่มต้นเท่าเดิม ${JSON.stringify(r.info)}`); ok((await room(both)).info !== null && (await get("kind=threads")).j.items.every((x: { kind: string; info: unknown }) => (x.kind === "dm") === (x.info === null)), "ห้องคู่ไม่มีข้อมูลกลุ่ม");
  const photo = async (th: string, bytes: number[], size = 50) => { const fd = new FormData(); fd.set("thread", th); fd.set("icon", "1"); fd.set("file", new File([new Uint8Array([...bytes, ...new Array(size).fill(1)])], "g.jpg")); const x = await up.POST(new NextRequest("http://localhost/api/chat/files", { method: "POST", headers: H(), body: fd })); return x.status; }, JPG = [0xff, 0xd8, 0xff];
  as("b"); ok((await photo(gg, JPG)) === 403 && (await post({ action: "rename", thread: gg, title: "z" })).s === 403 && (await post({ action: "about", thread: gg, about: "z" })).s === 403 && (await post({ action: "look", thread: gg, emoji: "⭐" })).s === 403 && (await post({ action: "rules", thread: gg, edit: "all" })).s === 403 && (await post({ action: "admin", thread: gg, pid: pid("b"), on: true })).s === 403, "สมาชิกธรรมดาตั้งค่ากลุ่ม/ตั้งตัวเองเป็นผู้ดูแลไม่ได้");
  as("a"); ok((await photo(gg, [0x3c, 0x73, 0x76])) === 400 && (await photo(gg, JPG, 300_001)) === 400 && (await photo(d2, JPG)) === 400, "ไฟล์ไม่ใช่ jpeg / ใหญ่เกิน / ห้องคู่ ตั้งรูปไม่ได้"); ok((await photo(gg, JPG)) === 200, "ตั้งรูปกลุ่ม"); const v1 = (await room(gg)).info!.photo; await photo(gg, JPG); const v2 = (await room(gg)).info!.photo; ok(/^[0-9a-f]{8}$/.test(v1!) && v1 !== v2, "เปลี่ยนรูปแล้วรุ่นเปลี่ยน (ไม่ค้างรูปเก่า)");
  const icon = async () => (await api.GET(new NextRequest(`http://localhost/api/chat?kind=icon&thread=${gg}`, { headers: H() }))); let ic = await icon(); ok(ic.status === 200 && ic.headers.get("content-type") === "image/jpeg" && (await ic.arrayBuffer()).byteLength === 53, "เปิดรูปกลุ่ม"); as("x"); ic = await icon(); ok(ic.status === 403, "คนนอกกลุ่มเปิดรูปไม่ได้");
  as("a"); ok((await post({ action: "about", thread: gg, about: "x".repeat(501) })).s === 400 && (await post({ action: "about", thread: gg, about: " คุยงานหน้าร้าน " })).s === 200 && (await room(gg)).info!.about === "คุยงานหน้าร้าน", "รายละเอียดกลุ่ม"); await post({ action: "rename", thread: gg, title: "ทีมขาย" }); ok(!(await notes(gg)).includes("rename"), "ชื่อเดิมไม่ขึ้นข้อความซ้ำ");
  ok((await post({ action: "admin", thread: gg, pid: pid("a"), on: false })).s === 409, "ถอดผู้ดูแลคนสุดท้ายไม่ได้"); ok((await post({ action: "admin", thread: gg, pid: pid("x"), on: true })).s === 404, "ตั้งคนนอกกลุ่มไม่ได้"); await post({ action: "admin", thread: gg, pid: pid("b"), on: true }); await post({ action: "admin", thread: gg, pid: pid("b"), on: true }); as("b"); ok((await room(gg)).mine && (await notes(gg)).split("admin").length === 2, "ผู้ดูแลหลายคน และตั้งซ้ำไม่ขึ้นข้อความซ้ำ"); ok((await post({ action: "admin", thread: gg, pid: pid("a"), on: false })).s === 200, "ถอดได้เมื่อยังเหลือคนอื่น");
  ok((await post({ action: "rules", thread: gg, post: "nobody" })).s === 400 && (await post({ action: "rules", thread: gg })).s === 400, "กติกาค่ามั่วไม่ได้"); await post({ action: "rules", thread: gg, post: "admin", add: "admin", edit: "all" });
  const src2 = await say(gg, "ประกาศ"); as("c"); ok((await post({ action: "send", thread: gg, cid: cid(), body: "x" })).s === 403 && (await post({ action: "forward", id: src2, threads: [gg] })).s === 403, "กลุ่มประกาศ: สมาชิกส่ง/ส่งต่อเข้าไม่ได้"); ok((await post({ action: "react", id: src2, emoji: "👍", on: true })).s === 200, "ยังกดรีแอ็กชันได้"); ok((await post({ action: "add", thread: gg, pids: [pid("a")] })).s === 403, "เพิ่มคนได้เฉพาะผู้ดูแล"); ok((await post({ action: "rename", thread: gg, title: "ชื่อใหม่" })).s === 200 && (await room(gg)).title === "ชื่อใหม่", "กติกาเปิดให้ทุกคนแก้ชื่อ"); ok((await post({ action: "look", thread: gg, emoji: "", color: "#0e7f86" })).s === 200 && (await room(gg)).info!.photo === null, "เปลี่ยนกลับเป็นสีแล้วรูปหาย"); as("c", "-chat.group"); ok((await post({ action: "rename", thread: gg, title: "q" })).s === 403, "ไม่ติ๊กสิทธิ์ แก้กลุ่มไม่ได้");
  as("b"); await post({ action: "leave", thread: gg }); as("a"); ok((await room(gg)).members.filter((m) => m.role === "owner").length === 1, "ผู้ดูแลคนสุดท้ายออก ระบบตั้งคนใหม่ให้");
  console.log(`PASS ${n} ข้อ`);
}
main().then(() => process.exit(0), (e) => { console.error("FAIL", e.message ?? e); process.exit(1); });
