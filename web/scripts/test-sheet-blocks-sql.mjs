// =====================================================================
// ทดสอบฟังก์ชันฐานข้อมูลของชีตแบบก้อนแถว (0167) บน PostgreSQL ในเครื่อง (PGlite) — ไม่แตะฐานข้อมูลจริง
//   รัน: node scripts/test-sheet-blocks-sql.mjs
//   ① สร้างแบบ pending → พักก้อน → finish  ② บันทึกก้อนที่เปลี่ยน (ส่งตรง + ที่พัก) + op-log  ③ อ่านเวอร์ชันย้อนหลังจากดัชนีก้อน
//   ④ เวอร์ชันไม่ตรง = null + ทิ้งที่พัก  ⑤ inline → blocks  ⑥ ฟังก์ชัน inline เดิมปฏิเสธไฟล์ blocks
// =====================================================================
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { fuzzystrmatch } from "@electric-sql/pglite/contrib/fuzzystrmatch";

let fails = 0;
const ok = (c, m) => { if (c) console.log(`  ✓ ${m}`); else { fails++; console.error(`  ✕ ${m}`); } };
const db = new PGlite({ extensions: { pgcrypto, "uuid-ossp": uuid_ossp, pg_trgm, fuzzystrmatch } });
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create function auth.uid() returns uuid language sql as 'select null::uuid';create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create schema extensions;`);
await db.exec("create extension pgcrypto with schema extensions");
const skipped = [];
const files = fs.readdirSync("../supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
for (const f of files) {
  if (f.startsWith("0033_")) await db.exec("alter type employee_role add value if not exists 'owner'");
  // ไฟล์ที่ไม่เกี่ยวกับชีตล้มใน PGlite ได้ (เช่น COMMIT ในฟังก์ชัน) — ข้ามได้ · ไฟล์ชีตต้องผ่านทุกไฟล์
  try { await db.exec(fs.readFileSync(`../supabase/migrations/${f}`, "utf8").replace(/alter table [\w.]+ alter column \w+ set compression lz4;/gi, "")); /* PGlite ไม่มี lz4 */ } catch (e) { if (/sheet/.test(f)) { console.error("FAILED migration", f, e.message); process.exit(1); } skipped.push(f); }
}
console.log(`migrations: ${files.length - skipped.length} applied${skipped.length ? ` · ข้าม (ไม่เกี่ยวกับชีต): ${skipped.join(", ")}` : ""}`);
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const J = (x) => JSON.stringify(x);

// ① สร้าง
const id = "00000000-0000-4000-8000-00000000a001";
const meta = { _blk: { rows: 2 }, sheets: [{ name: "S1", _k: "k1", cells: {} }] };
await q("select * from pos_sheet_create_blocks($1,'T','me',null,'Me',null,$2,6,2,'created','{}'::jsonb,'create','{}'::jsonb)", [id, meta]);
let s = (await q("select storage, version, block_rows from app_sheets where id=$1", [id]))[0];
ok(s.storage === "pending" && s.version === 1 && s.block_rows === 2, "สร้างแบบ pending + block_rows");
await q("insert into app_sheet_block_stage(token,sheet_id,sheet_key,block_no,cells) values ('tok00001',$1,'k1',0,$2),('tok00001',$1,'k1',1,$3)", [id, { A1: { v: 1 }, A2: { v: 2 } }, { A3: { v: 3 } }]);
ok((await q("select pos_sheet_blocks_finish($1,'tok00001') r", [id]))[0].r === true, "finish ย้ายก้อนจากที่พัก");
s = (await q("select storage from app_sheets where id=$1", [id]))[0];
ok(s.storage === "blocks", "สถานะเป็น blocks");
ok(Number((await q("select count(*) n from app_sheet_block_stage"))[0].n) === 0, "ที่พักว่างหลัง finish");

// ② บันทึก: ก้อน 0 ส่งตรง + ก้อน 1 จากที่พัก + op-log
await q("insert into app_sheet_block_stage(token,sheet_id,sheet_key,block_no,cells) values ('tok00002',$1,'k1',1,$2)", [id, {}]);
let r = (await q("select pos_sheet_commit_blocks($1,1,$2,$3,'tok00002',2,'me','Me','save','{}'::jsonb,$4,2,'cl01','bt01','edit','[]'::jsonb,null) r",
  [id, meta, J([{ k: "k1", b: 0, cells: { A1: { v: 10 }, A2: { v: 2 } } }]), J([{ kind: "cell", sheet_name: "S1", cell: "A1", old_value: "1", new_value: "10" }])]))[0].r;
ok(r && r.version === 2 && r.seq === 1, `บันทึกได้ {version:2, seq:1} (${J(r)})`);
const ops = await q("select seq, version from app_sheet_ops where sheet_id=$1", [id]);
ok(ops.length === 1 && ops[0].version === 2, "op-log 1 แถว");
const vers = await q("select version, reason, (data ? '_blk') meta, patch from app_sheet_versions where sheet_id=$1 order by version", [id]);
ok(vers.length === 2 && vers[1].meta === true && vers[1].patch === null, "เวอร์ชัน 2 เก็บคุณสมบัติ (ไม่มีภาพเต็ม)");
ok(Number((await q("select count(*) n from app_sheet_changes where sheet_id=$1 and version=2", [id]))[0].n) === 1, "รายช่องที่เปลี่ยนบันทึกครบ");

// ③ ดัชนีก้อน: ปัจจุบัน vs เวอร์ชัน 1
const cur = await q("select * from pos_sheet_block_index($1, null) order by sheet_key, block_no", [id]);
ok(J(cur.map((x) => [x.block_no, x.version])) === J([[0, 2], [1, 2]]), "ดัชนีปัจจุบัน = ก้อนเวอร์ชัน 2");
const v1 = await q("select * from pos_sheet_block_index($1, 1) order by sheet_key, block_no", [id]);
ok(J(v1.map((x) => [x.block_no, x.version])) === J([[0, 1], [1, 1]]), "ดัชนีเวอร์ชัน 1 = ก้อนเดิม");
const got = await q("select * from pos_sheet_blocks_get($1, $2, $3, $4) order by block_no", [id, v1.map((x) => x.sheet_key), v1.map((x) => x.block_no), v1.map((x) => x.version)]);
ok(got.length === 2 && got[0].cells.A1.v === 1 && got[1].cells.A3.v === 3, "อ่านเนื้อก้อนเวอร์ชัน 1 ถูกต้อง");
const got2 = await q("select * from pos_sheet_blocks_get($1, $2, $3, $4) order by block_no", [id, cur.map((x) => x.sheet_key), cur.map((x) => x.block_no), cur.map((x) => x.version)]);
ok(got2[0].cells.A1.v === 10 && J(got2[1].cells) === "{}", "อ่านเนื้อก้อนปัจจุบัน (ก้อนว่าง = ลบ)");

// ④ เวอร์ชันไม่ตรง
await q("insert into app_sheet_block_stage(token,sheet_id,sheet_key,block_no,cells) values ('tok00003',$1,'k1',0,$2)", [id, { A1: { v: 99 } }]);
r = (await q("select pos_sheet_commit_blocks($1,1,$2,null,'tok00003',1,'me','Me','save','{}'::jsonb,null,1,null,null,null,null,null) r", [id, meta]))[0].r;
ok(r === null, "เวอร์ชันเก่า → null");
ok(Number((await q("select count(*) n from app_sheet_block_stage where token='tok00003'"))[0].n) === 0, "ทิ้งที่พักเมื่อไม่สำเร็จ");
r = (await q("select pos_sheet_commit_blocks($1,2,$2,'[]'::jsonb,null,1,'me','Me','save','{}'::jsonb,null,0,null,null,null,null,null) r", [id, meta]))[0].r;
ok(r && r.version === 3 && r.seq === undefined, "บันทึกแบบไม่มี op-log (save/ย้อน) คืนแค่ version");

// ⑥ ฟังก์ชัน inline เดิมปฏิเสธไฟล์ blocks
r = (await q("select pos_sheet_commit($1,3,'{\"sheets\":[]}'::jsonb,0,'me','Me','save',null,true,null,null,0) r", [id]))[0].r;
ok(r === null, "pos_sheet_commit คืน null กับไฟล์ blocks");
r = (await q("select pos_sheet_collab_commit_patch($1,3,'[]'::jsonb,null,0,'me','Me','save',null,false,null,null,0,'cl01','bt09','edit','[]'::jsonb,null) r", [id]))[0].r;
ok(r === null, "pos_sheet_collab_commit_patch คืน null กับไฟล์ blocks");

// ⑤ inline → blocks
const id2 = "00000000-0000-4000-8000-00000000a002";
await q("select * from pos_sheet_create($1,'T2','me',null,'Me',null,$2,2,'created','{}'::jsonb,'create','{}'::jsonb)", [id2, { sheets: [{ name: "S", cells: { A1: { v: 1 }, B9: { v: 2 } } }] }]);
await q("insert into app_sheet_block_stage(token,sheet_id,sheet_key,block_no,cells) values ('tok00004',$1,'kk',0,$2),('tok00004',$1,'kk',4,$3)", [id2, { A1: { v: 1 } }, { B9: { v: 2 } }]);
ok((await q("select pos_sheet_to_blocks($1,2,$2,'tok00004',2) r", [id2, { _blk: { rows: 2 }, sheets: [{ name: "S", _k: "kk", cells: {} }] }]))[0].r === false, "เวอร์ชันไม่ตรง → false");
ok(Number((await q("select count(*) n from app_sheet_block_stage where token='tok00004'"))[0].n) === 0, "ทิ้งที่พัก");
await q("insert into app_sheet_block_stage(token,sheet_id,sheet_key,block_no,cells) values ('tok00005',$1,'kk',0,$2),('tok00005',$1,'kk',4,$3)", [id2, { A1: { v: 1 } }, { B9: { v: 2 } }]);
ok((await q("select pos_sheet_to_blocks($1,1,$2,'tok00005',2) r", [id2, { _blk: { rows: 2 }, sheets: [{ name: "S", _k: "kk", cells: {} }] }]))[0].r === true, "แปลงเป็น blocks ได้");
s = (await q("select storage, version, block_rows, data from app_sheets where id=$1", [id2]))[0];
ok(s.storage === "blocks" && s.version === 1 && s.block_rows === 2 && s.data._blk && J(s.data.sheets[0].cells) === "{}", "สถานะ/เวอร์ชัน/คุณสมบัติหลังแปลง");
const i2 = await q("select * from pos_sheet_block_index($1, null)", [id2]);
ok(i2.length === 2 && i2.every((x) => x.version === 1), "ก้อนหลังแปลง = เวอร์ชันเดิม");
r = (await q("select pos_sheet_commit($1,1,'{\"sheets\":[]}'::jsonb,0,'me','Me','save',null,true,null,null,0) r", [id2]))[0].r;
ok(r === null, "หลังแปลง ทาง inline เดิมปฏิเสธ (กันเขียนทับ)");

await db.close();
if (fails) { console.error(`\n✕ ไม่ผ่าน ${fails} ข้อ`); process.exit(1); }
console.log("\n✓ ผ่านทั้งหมด");
