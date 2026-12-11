// ยอดรอผูก SKU ในหน้ายอดขาย (lib/server/pending-sku-sales) — ACL รายแบรนด์ · own · ซ่อนฟิลด์ · ใบที่ปิดแล้ว → เลขบิล (ไม่นับซ้ำ)
const assert = require('node:assert/strict');
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b)); // ค่าจาก vm context ต่าง realm
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, deps) { const exports = {}; const context = { exports, require: (n) => { if (!(n in deps)) throw Error(n); return deps[n]; } }; vm.createContext(context); vm.runInContext(ts.transpile(fs.readFileSync(file, 'utf8'), { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }), context); return exports; }
const access = load('src/lib/sso/access.ts', new Proxy({}, { has: () => true, get: () => ({}) })); // ใช้แค่ aclOk (ฟังก์ชันล้วน)
const mod = load('src/lib/server/pending-sku-sales.ts', { '@/lib/sso/access': { aclOk: access.aclOk } });
const BR = 'b1', A = 'brandA', X = 'brandX', calls = [];
const sales = {
  pending: [{ id: 's1', branch_id: BR, created_by: 'e1', occurred_at: '2026-12-10T03:00:00Z', created_at: '2026-12-10T03:00:00Z', agreed_total: 1500, payments: [{ amount: 1500 }],
    draft: { channel: 'offline', subtotal: 1500, discount_total: 0, grand_total: 1500, customer_name: 'ลูกค้า', salesperson_id: 'e1', items: [
      { product_id: null, sku: 'PENDING', name: 'หูฟังรุ่นใหม่', qty: 1, unit_price: 1000, discount_amount: 0, pending_sku: { name: 'หูฟังรุ่นใหม่', brand_id: A } },
      { product_id: 'p1', sku: 'X-1', name: 'สายชาร์จ', qty: 1, unit_price: 500, discount_amount: 0 }] } },
    { id: 's2', branch_id: BR, created_by: 'e2', occurred_at: '2026-12-10T04:00:00Z', created_at: '2026-12-10T04:00:00Z', agreed_total: 800, payments: [{ amount: 800 }],
    draft: { channel: 'offline', subtotal: 800, discount_total: 0, grand_total: 800, salesperson_id: 'e2', items: [{ product_id: null, name: 'ลำโพง', qty: 1, unit_price: 800, pending_sku: { name: 'ลำโพง', brand_id: X } }] } }],
  posted: [{ id: 's9', branch_id: BR, created_by: 'e1', draft: { items: [] } }],
};
const q = (table) => { const st = { table, f: {} }; const o = {
  select() { return o; }, eq(k, v) { st.f[k] = v; return o; }, contains(k, v) { st.contains = [k, v]; return o; }, gte() { return o; }, lte() { return o; }, limit() { return o; }, in(k, v) { st.f[k] = v; return o; },
  then(res) { calls.push(st); let data = [];
    if (table === 'pos_deferred_sales') data = sales[st.f.state];
    if (table === 'products') data = [{ id: 'p1', brand_id: X }];
    if (table === 'brands') data = [{ id: A, name: 'Brand A' }];
    if (table === 'orders') data = [{ order_no: 'B-001', client_uuid: 'u-9', deferred_sale_id: 's9' }];
    return Promise.resolve({ data, error: null }).then(res); } }; return o; };
const sb = { from: q };
const base = { from: new Date('2026-12-01'), to: new Date('2026-12-31'), allowed: null, own: null, acl: null, custAcl: null, hidden: [] };
(async () => {
  let r = await mod.loadPendingSkuSales(sb, base);
  assert.equal(r.pending.length, 2); assert.equal(r.pending[0].grand_total, 1500); assert.equal(r.pending[0].pending_lines, 1);
  assert.equal(r.pending[0].items[0].brand_name, 'Brand A'); same(r.posted, [{ order_no: 'B-001', client_uuid: 'u-9' }]);
  same(calls.find((c) => c.table === 'pos_deferred_sales').contains, ['draft', { items: [{ pending_sku: {} }] }]);
  // ACL: เห็นเฉพาะแบรนด์ A ทุกสาขา → ใบ s1 เหลือบรรทัด A (ตัดยอดตามสัดส่วน) · ใบ s2 (แบรนด์ X ล้วน) หายไป · ลูกค้าซ่อนถ้า custAcl ไม่ครอบ
  r = await mod.loadPendingSkuSales(sb, { ...base, acl: { pairs: [{ b: A, r: 'all' }], nb: 'none' }, custAcl: { pairs: [], nb: 'none' } });
  assert.equal(r.pending.length, 1); assert.equal(r.pending[0].items.length, 1); assert.equal(r.pending[0].grand_total, 1000); assert.equal(r.pending[0].partial, true); assert.equal(r.pending[0].customer_name, null);
  // data_scope own: เห็นเฉพาะของ e2
  r = await mod.loadPendingSkuSales(sb, { ...base, own: 'e2' });
  same(r.pending.map((s) => s.sale_id), ['s2']); assert.equal(r.posted.length, 0);
  // ซ่อนยอดเงิน
  r = await mod.loadPendingSkuSales(sb, { ...base, hidden: ['amounts', 'customer_name'] });
  assert.equal(r.pending[0].grand_total, 0); assert.equal(r.pending[0].items[0].line_total, 0); assert.equal(r.pending[0].customer_name, null);
  // ไม่มีสาขาในขอบเขต → ว่าง ไม่ยิงคำถาม
  const before = calls.length; r = await mod.loadPendingSkuSales(sb, { ...base, allowed: [] }); assert.equal(r.pending.length, 0); assert.equal(calls.length, before);
  console.log('PASS: pending-SKU sales — ACL per brand (prorated), own scope, hidden fields, posted bills flagged once');
})().catch((e) => { console.error(e); process.exitCode = 1; });
