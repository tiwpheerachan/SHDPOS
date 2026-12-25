// รูปโปรไฟล์จากระบบกลาง: จำค่า · ระบบกลางล่ม/ช้าไม่พัง · เขียนเฉพาะเมื่อรูปเปลี่ยน (ไม่ต่ออินเทอร์เน็ต ไม่แตะฐานข้อมูลจริง)
import assert from "node:assert/strict";
import { centralProfile, fillPhoto, withStaffPhotos } from "../src/lib/server/person-photo";
import { getDirectoryUser, searchDirectory } from "../src/lib/sso/central";
process.env.CENTRAL_API_KEY = "test";
let calls = 0, mode: "ok" | "down" | "hang" = "ok";
globalThis.fetch = (async () => { calls++; if (mode === "down") throw new Error("down"); if (mode === "hang") return new Promise(() => {}); return new Response(JSON.stringify({ person: { name: "A", avatar_url: "https://x/a.jpg" } })); }) as typeof fetch;
const log: unknown[][] = [];
const q: Record<string, unknown> = { data: [{ id: "1", photo_url: null }, { id: "2", photo_url: "old" }, { id: "3", photo_url: "u" }] }; for (const k of ["select", "update", "ilike", "in"]) q[k] = (...a: unknown[]) => { log.push([k, ...a]); return q; };
const sb = { from: () => q } as never;
void (async () => {
  assert.equal((await centralProfile("A@x.co"))?.avatar_url, "https://x/a.jpg");
  await centralProfile("a@x.co"); assert.equal(calls, 1, "จำค่าไว้ ไม่ถามซ้ำ");
  assert.equal(await centralProfile("emp:123"), null); assert.equal(await centralProfile(null), null); assert.equal(calls, 1);
  mode = "down"; assert.equal(await centralProfile("b@x.co"), null);
  mode = "ok"; assert.ok(await centralProfile("b@x.co"), "ล่มแล้วกลับมา ต้องถามใหม่ได้");
  mode = "hang"; const t = Date.now(); assert.equal(await centralProfile("c@x.co"), null); assert.ok(Date.now() - t < 4000, "ไม่รอเกินกำหนด");
  await fillPhoto(sb, "a@x.co", null); assert.equal(log.length, 0, "ไม่มีรูปใหม่ = ไม่เขียน");
  await fillPhoto(sb, "A_b@x.co", "u"); assert.deepEqual(log, [["select", "id,photo_url"], ["ilike", "email", "a\\_b@x.co"], ["update", { photo_url: "u" }], ["in", "id", ["1", "2"]]], "เฉพาะแถวที่ไม่มีรูปหรือรูปเปลี่ยน");
  log.length = 0; q.data = [{ id: "3", photo_url: "u" }]; await fillPhoto(sb, "a@x.co", "u"); assert.equal(log.filter((x) => x[0] === "update").length, 0, "รูปเดิม = ไม่เขียน");
  log.length = 0; q.data = [{ id: "4", photo_url: "https://x.test/storage/v1/object/public/display-media/staff-photos/00000000-0000-4000-8000-000000000001.jpg" }]; await fillPhoto(sb, "a@x.co", "u"); assert.equal(log.filter((x) => x[0] === "update").length, 0, "รูปที่ตั้งเอง = ไม่ทับ");
  // อีเมลเดียวมีสองบัญชี: ต้องได้บัญชีที่ใช้งานอยู่
  const old = { union_id: "1", name: "M", email: "m@x.co", status: "unjoin", avatar_url: "mt" }, now = { ...old, union_id: "2", email: "M@x.co", status: "active", avatar_url: "real" };
  let items: unknown[] = [old, now];
  globalThis.fetch = (async (u: URL) => new Response(JSON.stringify(String(u).includes("/search") ? { items } : { person: old }))) as typeof fetch;
  assert.equal((await getDirectoryUser({ email: "m@x.co" }))?.avatar_url, "real");
  assert.deepEqual((await searchDirectory("mac")).map((p) => p.avatar_url), ["real"]);
  assert.equal((await getDirectoryUser({ union_id: "1" }))?.avatar_url, "mt", "ระบุบัญชีชัดเจน = ได้บัญชีนั้น");
  items = [old]; assert.equal((await getDirectoryUser({ email: "m@x.co" }))?.avatar_url, "mt", "ไม่มีบัญชีอื่น = ใช้ที่มี");
  // ใครออนไลน์: รูปทะเบียนพนักงานมาก่อน ไม่มีค่อยใช้ของเดิม
  const st: Record<string, unknown> = { data: [{ email: "M@x.co", photo_url: "staff" }] }; for (const k of ["select", "in", "not"]) st[k] = () => st;
  const seenNow = await withStaffPhotos({ from: () => st } as never, [{ email: "m@x.co", avatar_url: null }, { email: "z@x.co", avatar_url: "cookie" }]);
  assert.deepEqual(seenNow.map((r) => r.avatar_url), ["staff", "cookie"]);
  console.log("PASS"); process.exit(0);
})();
