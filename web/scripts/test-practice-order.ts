// แบบฝึก "ขอสินค้าเข้าสาขา": ทุกโจทย์ต้องมีคำตอบที่ถูกแน่นอน และคำตอบนั้นต้องไม่ใช่ "ใกล้สุดเฉย ๆ" ในโจทย์ที่ตั้งใจหลอก
import assert from "node:assert/strict";
import { scenario, bestSource } from "../src/components/guide/practice/order";
const seen = new Map<string, { src: string; need: number; reason: string; urgent: boolean; cust: boolean }>();
for (let seed = 1; seed < 4000 && seen.size < 4; seed++) {
  const sc = scenario(seed);
  const key = `${sc.reason}|${sc.need}|${sc.urgent}`;
  if (!seen.has(key)) seen.set(key, { src: bestSource(sc), need: sc.need, reason: sc.reason, urgent: sc.urgent, cust: !!sc.cust });
}
assert.equal(seen.size, 4, "ต้องสุ่มได้ครบ 4 แบบโจทย์");
const got = Object.fromEntries([...seen.values()].map((v) => [`${v.reason}-${v.need}`, v]));
// 1) จอง 1 เครื่อง: พระราม 2 (ใกล้สุด) มี 0 → ต้องข้ามไปปิ่นเกล้า · ด่วน · ต้องใส่ข้อมูลลูกค้า
assert.equal(got["reserve-1"].src, "pinklao"); assert.equal(got["reserve-1"].urgent, true); assert.equal(got["reserve-1"].cust, true);
// 2) จอง 2 เครื่อง: พระราม 2 มี 1 ไม่พอ → ปิ่นเกล้า (มี 3) · ไม่ด่วน
assert.equal(got["reserve-2"].src, "pinklao"); assert.equal(got["reserve-2"].urgent, false);
// 3) เติมสต๊อก 3: ทุกสาขาจะเหลือ 0 ถ้าดึง → คลังกลาง
assert.equal(got["restock-3"].src, "wh"); assert.equal(got["restock-3"].cust, false);
// 4) เครื่องโชว์ 1: ใกล้สุดมีพอ → พระราม 2
assert.equal(got["display-1"].src, "rama2");
console.log("PASS: practice order-stock — 4 scenarios have one correct answer each (skip empty nearest, skip insufficient, restock → warehouse, nearest when enough)");
