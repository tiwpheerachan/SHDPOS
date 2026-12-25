// รูปโปรไฟล์จากระบบกลาง: จำค่า · ระบบกลางล่ม/ช้าไม่พัง · เขียนเฉพาะเมื่อรูปเปลี่ยน (ไม่ต่ออินเทอร์เน็ต ไม่แตะฐานข้อมูลจริง)
import assert from "node:assert/strict";
import { centralProfile, fillPhoto } from "../src/lib/server/person-photo";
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
  console.log("PASS"); process.exit(0);
})();
