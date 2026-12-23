// ยอดรวมของบิลที่ได้จากการกดกราฟ ต้องเท่าตัวเลขบนกราฟพอดี
import { pickOrders, type OvPick, type PickCtx } from "../src/lib/overview-pick";
import type { Order } from "../src/lib/types";
let ok = 0; const eq = (n: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) { console.error("FAIL", n, a, b); process.exit(1); } ok++; };
const item = (sku: string, brand_id: string, line_total: number, is_gift = false) => ({ sku, brand_id, product_id: sku, line_total, is_gift, qty: 1 });
const o = (x: object) => ({ status: "completed", source: "pos", channel: "store", branch_id: "b1", salesperson_id: "s1", cashier_id: "c1", customer_id: null, discount_total: 0, gross_profit: 0, created_at: "2026-12-22T18:30:00Z", payments: [], items: [], grand_total: 0, ...x }) as unknown as Order;
const all = [
  o({ grand_total: 1000, items: [item("A", "x", 600), item("B", "y", 400), item("G", "x", 0, true)], payments: [{ method: "cash", amount: 300 }, { method: "card", amount: 700 }], discount_total: 50, customer_id: "u" }),
  o({ grand_total: 500, branch_id: "b2", salesperson_id: null, created_at: "2026-12-22T03:00:00Z", items: [item("A", "x", 500)], payments: [{ method: "cash", amount: 500 }] }),
  o({ grand_total: 250, source: "lark", created_at: "2026-12-22T05:00:00Z", items: [item("B", "y", 250)], payments: [{ method: "card", amount: 250 }] }),
  o({ grand_total: 9999, status: "voided" }),
];
const c: PickCtx = { from: new Date(0), to: new Date(), hourly: false, keys: ["2026-12-22", "2026-12-23"], payLabel: (m) => m, chLabel: (x) => x, catLabel: (p) => `c${p}`, brandLabel: (b) => b ?? "" };
const sum = (p: object, ctx = c) => pickOrders({ title: "", facts: [], ...p } as unknown as OvPick, all, ctx).reduce((s, x) => s + x.grand_total, 0);
eq("gross ไม่รวมยกเลิก", sum({ k: "metric", id: "gross" }), 1750);
eq("ส่วนลด", sum({ k: "metric", id: "disc" }), 1000);
eq("วันไทย (18:30Z = วันถัดไป)", sum({ k: "slot", i: 1 }), 1000);
eq("วันแรก", sum({ k: "slot", i: 0 }), 750);
eq("รายเดือน", sum({ k: "slot", i: 0 }, { ...c, monthly: true, keys: ["2026-12"] }), 1750);
eq("รายชั่วโมงไม่รวม Lark", sum({ k: "slot", i: 10 }, { ...c, hourly: true }), 500);
eq("จ่ายหลายวิธี", sum({ k: "pay", v: "cash" }), 800); eq("จ่ายที่เหลือ", sum({ k: "pay", not: ["cash"] }), 950);
eq("สินค้า", sum({ k: "product", v: "A" }), 1100); eq("แบรนด์", sum({ k: "brand", v: "y" }), 650); eq("หมวดที่เหลือ", sum({ k: "cat", not: ["cA"] }), 650);
eq("สาขา", sum({ k: "branch", v: "b2" }), 500); eq("พนักงานสำรองเป็นแคชเชียร์", sum({ k: "staff", v: "c1" }), 500);
eq("ขนาดบิล 500–1K ไม่รวม 1000", sum({ k: "basket", min: 500, max: 1000 }), 500);
console.log(`PASS ${ok}`);
