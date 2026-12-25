// ลากกรอบแชท: ต้องอยู่ในจอเสมอ และขอบฝั่งตรงข้ามไม่ขยับ
import assert from "node:assert/strict";
import { fit, pull, type Frame } from "../src/components/chat/chat-frame";
const V = [[1440, 900], [1024, 600], [640, 480], [360, 300]] as const, dirs = ["n", "s", "e", "w", "ne", "nw", "se", "sw", "move"];
let n = 0;
for (const [vw, vh] of V) for (const d of dirs) for (const dx of [-5000, -120, -7, 0, 9, 200, 5000]) for (const dy of [-5000, -90, 0, 60, 5000]) for (const f0 of [{ r: 16, b: 16, w: 410, h: 720, list: 320 }, { r: 500, b: 200, w: 700, h: 400, list: 900 }, { r: -50, b: 9999, w: 99, h: 9999, list: 1 }] as Frame[]) {
  const a = fit(f0, vw, vh), b = pull(a, d, dx, dy, vw, vh), at = `${d} ${dx},${dy} @${vw}x${vh} ${JSON.stringify(a)} → ${JSON.stringify(b)}`; n++;
  assert.ok(b.r >= 8 - 1e-6 && b.b >= 8 - 1e-6 && b.r + b.w <= vw - 8 + 1e-6 && b.b + b.h <= vh - 8 + 1e-6, `หลุดจอ ${at}`);
  if (d === "move") assert.ok(b.w === a.w && b.h === a.h, at);
  else { assert.ok(b.w >= Math.min(340, vw - 16) - 1e-6 && b.h >= Math.min(380, vh - 16) - 1e-6, `เล็กไป ${at}`); if (!d.includes("e")) assert.equal(b.r, a.r, at); else assert.ok(Math.abs(b.r + b.w - a.r - a.w) < 1e-6, at); if (!d.includes("s")) assert.equal(b.b, a.b, at); else assert.ok(Math.abs(b.b + b.h - a.b - a.h) < 1e-6, at); }
}
console.log(`PASS ${n} แบบ`);
