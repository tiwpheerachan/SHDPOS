// npx tsx scripts/test-stock-status.ts — กฎสถานะสต๊อกรายสินค้า
import { brandBalance, coverBucket, dailyFlow, evaluateProduct, focusBranch, transferRoutes, type BranchIn } from "../src/lib/stock-status";
const b = (id: string, x: Partial<BranchIn> = {}): BranchIn => { const on = x.on_hand ?? 0; return { branch_id: id, on_hand: on, otwo: 0, reserved: 0, reserved_order: 0, quarantine: 0, held: 0, reorder_point: 0, max_level: null, sold: 0, oldest_days: 5, serials: null, ledger: on, ...x }; };
const A = { is_active: true, is_stocked: true }, I = { is_active: false, is_stocked: true };
let bad = 0;
const t = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? "PASS" : "FAIL", name, ok ? "" : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const S = (p: typeof A, r: BranchIn[], d = 30) => evaluateProduct(p, r, d);
t("พร้อมขาย 10-2-1-1=6", S(A, [b("a", { on_hand: 10, reserved: 2, quarantine: 1, held: 1 })]).available, 6);
t("หมด", S(A, [b("a")]).status, "out");
t("หมดแต่เลิกขาย = idle", S(I, [b("a")]).status, "idle");
t("ใกล้หมด ไม่มีต้นทาง", S(A, [b("a", { on_hand: 3, sold: 30 })]).status, "low");
{ const r = S(A, [b("a", { on_hand: 3, sold: 30 }), b("b", { on_hand: 100 })]); t("กระจายได้ = move", [r.status, r.branches[0].from, r.branches[0].from_qty], ["move", "b", 27]); }
{ const r = S(A, [b("a", { reserved_order: 2 }), b("b", { on_hand: 594 })]); t("จองเกินของ", [r.status, r.short, r.branches[0].need_reason, r.branches[0].from_qty], ["move", 2, "oversold", 2]); }
{ const r = S(A, [b("a", { sold: 30 }), b("c", { sold: 30 }), b("b", { on_hand: 40 })]); t("ไม่แจกของซ้ำ", [r.branches.reduce((s, x) => s + x.from_qty, 0), r.status], [40, "low"]); }
t("จุดสั่งซื้อ", S(A, [b("a", { on_hand: 2, reorder_point: 5, max_level: 20 })]).need, 18);
t("SN ไม่ตรง", S(A, [b("a", { on_hand: 5, serials: 4 })]).issues, ["serial"]);
t("ติดลบ", S(A, [b("a", { on_hand: -1 })]).status, "check");
t("สมุดไม่ตรง", S(A, [b("a", { on_hand: 5, ledger: 3 })]).status, "check");
t("มีของแต่ยังไม่เปิดขาย", S(I, [b("a", { on_hand: 510 })]).status, "blocked");
t("ค้าง", S(A, [b("a", { on_hand: 50, oldest_days: 120, sold: 2 })]).status, "aged");
t("เกิน", S(A, [b("a", { on_hand: 200, sold: 30 })]).status, "over");
t("ยังไม่มียอดขาย", S(A, [b("a", { on_hand: 20 })]).status, "nosale");
t("ปกติ", S(A, [b("a", { on_hand: 30, sold: 30 })]).status, "ok");
t("พักตรวจทั้งหมด = ไม่ใช่หมด", S(A, [b("a", { on_hand: 2, quarantine: 2 })]).status, "nosale");
t("คืนมากกว่าขาย ไม่ติดลบ", S(A, [b("a", { on_hand: 5, sold: -2 })]).per_day, 0);
{ const r = { ...A, ...S(A, [b("a", { reserved_order: 2 }), b("b", { on_hand: 594 })]) };
  const a = focusBranch(r, "a", 30)!, z = focusBranch(r, "b", 30)!;
  t("เจาะสาขาที่ขาด ยังรู้ต้นทาง", [a.status, a.on_hand, a.need, a.branches.length], ["move", 0, 2, 2]);
  t("เจาะสาขาที่มีของ", [z.status, z.on_hand, z.need], ["nosale", 594, 0]);
  t("สาขาที่ไม่มีสินค้านี้", focusBranch(r, "x", 30), null);
  t("เส้นทางโอน", transferRoutes([r]), [{ from: "b", to: "a", products: 1, qty: 2 }]); }
t("เจาะสาขา: ขาดและไม่มีต้นทาง", focusBranch({ ...A, ...S(A, [b("a", { on_hand: 0, sold: 30 }), b("b", { on_hand: 1, sold: 5 })]) }, "a", 30)!.status, "out");
t("ช่วงพอขาย", [coverBucket({ available: 0, cover: 0 }), coverBucket({ available: 5, cover: 6.9 }), coverBucket({ available: 5, cover: 7 }), coverBucket({ available: 5, cover: 120 }), coverBucket({ available: 5, cover: 121 }), coverBucket({ available: 5, cover: null })], ["none", "w1", "m1", "m4", "more", "nosale"]);
{ const r = brandBalance([{ brand: "X", on_hand: 90, sold: 1 }, { brand: "Y", on_hand: 10, sold: 3 }, { brand: "Z", on_hand: 0, sold: -2 }]); t("สต๊อกเทียบขาย", [r.totalSold, r.rows.map((x) => [x.brand, x.stockPct, x.soldPct])], [4, [["X", 90, 25], ["Y", 10, 75]]]); }
{ const m = [{ d: "2026-01-02", b: "a", t: "sale", in: 0, out: 3 }, { d: "2026-01-03", b: "a", t: "count_adjust", in: 5, out: 0 }];
  t("ยอดสิ้นวันย้อนหลัง", dailyFlow(m, 12, ["2026-01-01", "2026-01-02", "2026-01-03"], (x) => x === "count_adjust").map((x) => [x.in, x.out + 0, x.closing]), [[0, 0, 10], [0, -3, 7], [0, 0, 12]]); }
process.exit(bad ? 1 : 0);
