// =====================================================================
// กระทบยอดตารางคอลัมน์หน้าการเงิน (lib/finance-table) กับ KPI หน้าการเงิน (lib/finance-calc) และยอดหน้ายอดขาย — อ่านอย่างเดียว
//   รัน (ต้องเปิดเซิร์ฟเวอร์ :3100): npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-finance-tables.ts
//   ดึงข้อมูลชุดเดียวกับหน้าเว็บ: /api/admin/sales-data?need=finance (หน้าการเงิน) และไม่มี need (หน้ายอดขาย) ด้วยคุกกี้ผู้ดูแลที่เซ็นใหม่
//   ตรวจ: ผลรวมทุกตาราง (รายวัน/สาขา/ช่องทาง/วิธีรับเงิน/รายการรับเงิน/ค่าธรรมเนียม) = KPI · ยอดบิลการเงิน = ยอดหน้ายอดขาย · ช่วง 7/30/90 วัน + กรองสาขา/แหล่ง
// =====================================================================
import { signSession } from "../src/lib/sso/session-cookie";
import { expandLegacy, type LegacyCompact } from "../src/lib/legacy-expand";
import { applyOrderFilters } from "../src/lib/analytics";
import { payRows, refundRows, finKpi, BUCKETS, exchangeCreditOf, type PayRow } from "../src/lib/finance-calc";
import { ledgerRows, dailyRows, pivotRows, feeRows, daysBetween, salesTotal, feeFor } from "../src/lib/finance-table";
import { isCountedSale } from "../src/lib/sales-basis";
import type { Order, Branch } from "../src/lib/types";

const BASE = process.env.TEST_BASE ?? "http://localhost:3100";
const email = (process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS ?? "").split(",")[0].trim();
const cookie = signSession({ email, union_id: "test-union", name: "finance-recon" } as Parameters<typeof signSession>[0]).value;
let fails = 0, passes = 0;
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;
const ok = (c: boolean, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ""); } };
const sum = <T,>(rs: T[], f: (r: T) => number | null | undefined) => rs.reduce((s, r) => s + (Number(f(r)) || 0), 0);
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

type Api = { orders: Order[]; branches: Branch[]; legacy?: LegacyCompact; adjustments: { branch_id: string; kind: string; amount: number; at: string }[]; error?: string };
async function load(from: Date, to: Date, need: string) {
  const r = await fetch(`${BASE}/api/admin/sales-data?from=${from.toISOString()}&to=${to.toISOString()}${need ? `&need=${need}` : ""}`, { headers: { cookie: `shd_sso=${cookie}` } });
  const j = (await r.json()) as Api;
  if (!r.ok) throw Error(`${r.status} ${j.error}`);
  const lk = j.legacy ? expandLegacy(j.legacy) : { orders: [], pseudoBranches: [] };
  return { orders: [...j.orders, ...lk.orders] as Order[], branches: [...j.branches, ...lk.pseudoBranches] as Branch[], adjustments: j.adjustments ?? [] };
}
const filterOf = (from: Date, to: Date, branchIds: string[] = []) => ({ range: "custom", from, to, brandIds: [], branchIds, provinces: [], storeTypes: [], salespersonIds: [], cashierIds: [], categoryIds: [], skus: [], paymentMethods: [], channels: [], orderStatuses: [], customerTypes: [], posIds: [], flags: [] });

function check(label: string, fin: Awaited<ReturnType<typeof load>>, sales: Awaited<ReturnType<typeof load>>, from: Date, to: Date, opts: { branchIds?: string[]; source?: "pos" | "lark" } = {}) {
  console.log(`\n── ${label}`);
  const f = filterOf(from, to, opts.branchIds) as never;
  const src = (o: Order) => !opts.source || (o.source === "lark" ? "lark" : "pos") === opts.source;
  const cur = applyOrderFilters(fin.orders, f, { branches: fin.branches }).filter(src);
  const salesCur = applyOrderFilters(sales.orders, f, { branches: sales.branches }).filter(src);
  // สูตรเดียวกับหน้า (finance/page.tsx): คืนเงินจากเอกสาร POS ในช่วง + สาขาที่กรอง · แหล่ง Lark = ไม่มีเอกสาร POS
  const inBr = (id: string) => !opts.branchIds?.length || opts.branchIds.includes(id);
  const adj = opts.source === "lark" ? [] : fin.adjustments.filter((a) => { const x = new Date(a.at); return x >= from && x <= to && inBr(a.branch_id); });
  const rows = payRows(cur), refunds = refundRows(cur, adj), k = finKpi(rows, refunds, cur);
  const led = ledgerRows(rows, [], new Map());
  const daily = dailyRows(led, refunds);
  const days = daysBetween(from, to);
  const piv = { branch: pivotRows(led, [], refunds, (r: PayRow) => r.branch, days, (r) => r.branch), channel: pivotRows(led, [], refunds, (r: PayRow) => r.channel, days), method: pivotRows(led, [], refunds, (r: PayRow) => r.bucket, days) };
  console.log(`  KPI: รับชำระ ${fmt(k.received)} · บิล ${k.bills} · คืน ${fmt(k.refunds)} · สุทธิ ${fmt(k.net)} · VAT ${fmt(k.vat)} · แถวรับชำระ ${rows.length}`);
  ok(led.length === rows.length && near(sum(led, (r) => r.amount), k.received), `รายการรับเงิน: ${led.length} แถว รวม ${fmt(sum(led, (r) => r.amount))} = KPI รับชำระ`);
  ok(near(sum(daily, (r) => r.received), k.received), `รายวัน: รับชำระรวม ${fmt(sum(daily, (r) => r.received))} = KPI`);
  ok(near(sum(daily, (r) => r.refunds), k.refunds), `รายวัน: คืน/ยกเลิก ${fmt(sum(daily, (r) => r.refunds))} = KPI ${fmt(k.refunds)}`);
  ok(near(sum(daily, (r) => r.net), k.net), `รายวัน: สุทธิ ${fmt(sum(daily, (r) => r.net))} = KPI ${fmt(k.net)}`);
  ok(sum(daily, (r) => r.bills) === k.bills, `รายวัน: บิล ${sum(daily, (r) => r.bills)} = KPI ${k.bills}`);
  ok(near(sum(daily, (r) => r.vat), k.vat) && near(sum(daily, (r) => r.discount), k.discount), `รายวัน: VAT ${fmt(sum(daily, (r) => r.vat))} / ส่วนลด ${fmt(sum(daily, (r) => r.discount))} = KPI`);
  ok(BUCKETS.every((b) => near(sum(daily, (r) => r.byBucket[b]), k.byBucket[b])), `รายวัน: ทุกวิธีรับเงิน = KPI (${BUCKETS.filter((b) => k.byBucket[b]).map((b) => `${b} ${fmt(k.byBucket[b])}`).join(", ")})`);
  ok(daily.every((r) => near(r.gross - r.discount, r.received) && near(r.net, r.received - r.refunds)), "รายวัน: ทุกแถว ก่อนส่วนลด − ส่วนลด = รับชำระ · สุทธิ = รับชำระ − คืน");
  for (const [n, list] of Object.entries(piv)) {
    ok(near(sum(list, (r) => r.received), k.received) && sum(list, (r) => r.bills) >= k.bills - 0 && near(sum(list, (r) => r.share), list.length ? 100 : 0, 0.01), `pivot ${n}: ${list.length} แถว รวม ${fmt(sum(list, (r) => r.received))} = KPI · สัดส่วนรวม 100%`);
    ok(list.every((r) => near(sum(r.spark, (x) => x), r.received)), `pivot ${n}: เส้นแนวโน้มรายวันรวม = ยอดแต่ละแถว`);
  }
  ok(sum(piv.branch, (r) => r.bills) === k.bills && near(sum(piv.branch, (r) => r.refunds), k.refunds), "pivot สาขา: บิล + คืนเงิน = KPI");
  const fees = feeRows(led, "bank");
  ok(near(sum(fees, (r) => r.amount), k.byBucket.card + k.byBucket.qr), `ค่าธรรมเนียม: ยอดบัตร+QR ${fmt(sum(fees, (r) => r.amount))} = KPI บัตร+QR`);
  ok(near(sum(led, (r) => (r.feeKind === "recorded" ? r.fee : 0)), sum(rows, (r) => (r.source === "pos" && (r.fee ?? 0) > 0 ? r.fee : 0))), "ค่าธรรมเนียมบันทึกจริง = fee_amount ของบิล POS");
  if (label.startsWith("30 วันล่าสุด")) {
    // อัตรา MDR สมมติในหน่วยความจำ (ไม่เขียนฐานข้อมูล): KBANK บัตร 1.5% + VAT → ประมาณเฉพาะแถวบัตร KBank ตามสูตรเดียวกับตอนปิดบิล
    const fake = [{ acquirer: "KBANK", service: "card", card_type: "all", installment_months: 0, rate_pct: 1.5, fixed_fee: 0, vat_on_fee: true, effective_from: "2000-01-01", effective_to: null }];
    const led2 = ledgerRows(rows, fake, new Map());
    const want = sum(led2.filter((r) => r.bucket === "card" && r.acquirer === "KBANK" && r.method !== "debit_card" && r.method !== "installment" && !(r.source === "pos" && (r.fee ?? 0) > 0)), (r) => feeFor(r.amount, fake[0]));
    const got = sum(led2.filter((r) => r.feeKind === "estimated"), (r) => r.fee);
    ok(near(got, want, 0.5) && got > 0, `ประมาณค่าธรรมเนียมจากอัตรา MDR (สมมติ KBANK 1.5%): ${fmt(got)} = ${fmt(want)} · ยอดที่ไม่มีอัตรา = ไม่ทราบ ${fmt(sum(led2.filter((r) => r.feeKind === "unknown"), (r) => r.amount))}`);
    const d2 = dailyRows(led2, refunds);
    ok(near(sum(d2, (r) => r.netAfterFee), k.net - got, 0.5), "รายวัน: สุทธิหลังค่าธรรมเนียม = สุทธิ − ค่าธรรมเนียม");
  }
  // เทียบหน้ายอดขาย (ข้อมูลชุด sales.view — ผู้ดูแลสูงสุดเห็นเท่ากัน)
  const st = salesTotal(salesCur), sf = salesTotal(cur);
  ok(near(st, sf, 0.5) && salesCur.filter(isCountedSale).length === k.bills, `ยอดหน้ายอดขาย ${fmt(st)} (${salesCur.filter(isCountedSale).length} บิล) = ยอดบิลหน้าการเงิน ${fmt(sf)} (${k.bills} บิล)`);
  // รับชำระ (ผลรวมการชำระ) เทียบยอดบิล: ต่างได้เฉพาะบิลที่ชำระเกินยอด (เงินทอน) — แสดงให้เห็นตรง ๆ
  const over = cur.filter(isCountedSale).map((o) => ({ no: o.order_no, d: (o.payments ?? []).reduce((s, p) => s + Number(p.amount), 0) - o.grand_total })).filter((x) => x.d > 0.5);
  // เครดิตจากการคืน (เปลี่ยนสินค้า 0156) ไม่นับเป็นเงินเข้า → รับชำระ = ยอดบิล − เครดิต + ส่วนที่ชำระเกิน
  const exc = exchangeCreditOf(cur);
  ok(near(k.received - sf + exc, sum(over, (x) => x.d), 0.5), `รับชำระ − ยอดบิล + เครดิตจากการคืน ${fmt(exc)} = ${fmt(k.received - sf + exc)} = ส่วนที่ชำระเกินยอดบิล ${over.length} บิล${over.length ? ` (${over.slice(0, 3).map((x) => x.no).join(", ")})` : ""}`);
}

(async () => {
  console.log(`กระทบยอดตารางการเงิน @ ${BASE} (ผู้ใช้ ${email ? "superadmin" : "?"})`);
  feeFor(1000, { rate_pct: 1.5, fixed_fee: 0, vat_on_fee: true }) === 16.05 ? (passes++, console.log("  ✓ สูตรค่าธรรมเนียม 1,000 × 1.5% + VAT = 16.05")) : (fails++, console.error("  ✕ สูตรค่าธรรมเนียม"));
  const now = new Date();
  for (const d of [7, 30, 90]) {
    const from = new Date(+now - d * 86400_000);
    const [fin, sales] = await Promise.all([load(from, now, "finance"), load(from, now, "")]);
    check(`${d} วันล่าสุด (ทุกสาขา)`, fin, sales, from, now);
    if (d === 30) {
      const top = [...new Map(fin.orders.filter(isCountedSale).map((o) => [o.branch_id, 0])).keys()].find((id) => !id.startsWith("lark:"));
      if (top) check(`30 วัน · สาขาเดียว (${top.slice(0, 8)}…)`, fin, sales, from, now, { branchIds: [top] });
      check("30 วัน · เฉพาะ POS", fin, sales, from, now, { source: "pos" });
      check("30 วัน · เฉพาะ Lark", fin, sales, from, now, { source: "lark" });
    }
  }
  console.log(`\nผ่าน ${passes} · ไม่ผ่าน ${fails}`);
  process.exit(fails ? 1 : 0);
})();
