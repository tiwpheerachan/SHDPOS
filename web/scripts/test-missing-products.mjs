// สินค้าในใบโอนที่ยังไม่มีใน POS (0169) — งานแจ้งหัวหน้าสาขา · เพิ่มสินค้าจากข้อมูลคลังกลาง (ปิดขาย ราคา 0) · idempotent
//   บาร์โค้ดซ้ำไม่ผูก · จับคู่แบรนด์ · งานถึงผู้ดูแลสินค้า + กระดิ่ง · เปิดขายแล้วปิดงานเอง · anon ปิด
export async function testMissingProducts(db, ids) {
  const eq = (a, b, m) => { if (a !== b) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องการ ${JSON.stringify(b)}`); };
  async function rejects(p, msg) { try { await p; } catch (e) { if (e.message.includes(msg)) return; throw Error(`${msg}: ได้ error อื่น → ${e.message}`); } throw Error('ต้องปฏิเสธ: ' + msg); }
  const U = (n) => `00000000-0000-4000-8169-${String(n).padStart(12, '0')}`;
  const BR = U(1), SUP = U(2), HQ = U(3), TR = U(4), OTHER = U(5), BRAND = U(6), OUTSIDER = U(7);
  let n = 0;
  await db.query("insert into branches(id,code,name,name_th) values($1,'MP1','MP1','MP1'),($2,'MP2','MP2','MP2')", [BR, OTHER]);
  await db.query("insert into employees(id,employee_code,first_name,role,home_branch_id) values($1,'MPSUP','Sup','supervisor',$3),($2,'MPHQ','Hq','hq',$3),($4,'MPOUT','Out','supervisor',$5)", [SUP, HQ, BR, OUTSIDER, OTHER]);
  await db.query("update employees set data_scope='company' where id=$1", [HQ]);
  await db.query("insert into brands(id,code,name) values($1,'MPB','MPBrand')", [BRAND]);
  await db.query("insert into products(sku,name_th,price) values('MP-HAS-BC','has barcode',10)");
  await db.query("insert into product_barcodes(product_id,barcode) select id,'8850000000017' from products where sku='MP-HAS-BC'");

  // 1) งานถึงหัวหน้าสาขา · รายการเปลี่ยน = อัปเดต · ว่าง = ปิดงาน
  const items = [{ sku: 'MP-NEW-1', name: 'New One', qty: 2, serialized: true, ow_id: 'ow1' }];
  const task = (await db.query('select pos_missing_product_task($1,$2,$3,$4,$5) t', [TR, BR, SUP, 'TF-MP-1', JSON.stringify(items)])).rows[0].t;
  const w = (await db.query("select assigned_to, status, priority, source_kind from pos_work_items where id=$1", [task])).rows[0];
  eq(w.assigned_to, SUP, 'มอบหัวหน้าสาขา'); eq(w.status, 'todo', 'งานเปิด'); eq(w.source_kind, 'missing_product', 'ชนิดงาน'); n++;
  eq((await db.query('select pos_missing_product_task($1,$2,$3,$4,$5) t', [TR, BR, SUP, 'TF-MP-1', JSON.stringify(items)])).rows[0].t, null, 'รายการเดิม = ไม่อัปเดตซ้ำ');
  await db.query('select pos_missing_product_task($1,$2,$3,$4,$5)', [TR, BR, SUP, 'TF-MP-1', '[]']);
  eq((await db.query("select status from pos_work_items where id=$1", [task])).rows[0].status, 'done', 'ไม่มีรายการค้าง = ปิดงาน'); n++;

  // 2) เพิ่มสินค้าจากข้อมูลคลังกลาง
  const add = (sku, detail, actor = SUP, branch = BR) => db.query('select pos_add_product_from_ow($1,$2,$3,$4,$5) r', [actor, sku, JSON.stringify(detail), branch, 'TF-MP-1']).then((x) => x.rows[0].r);
  const d1 = { sku: 'MP-NEW-1', name: 'สินค้าใหม่ 1', barcode: '8850000000024', brand: 'mpbrand', serial_tracking: true, is_combined: false, sale_price: 1990, cost_price: 1200 };
  const r1 = await add('MP-NEW-1', d1);
  eq(r1.created, true, 'สร้างใหม่'); eq(r1.brand_matched, true, 'จับคู่แบรนด์จากชื่อ'); eq(r1.category_matched, false, 'ไม่รู้หมวด');
  const p1 = (await db.query("select * from products where id=$1", [r1.id])).rows[0];
  eq(p1.is_active, false, 'ปิดขาย'); eq(Number(p1.price), 0, 'ไม่ตั้งราคาขายเอง'); eq(Number(p1.cost), 1200, 'ต้นทุนจากคลังกลาง'); eq(p1.track_serial, true, 'ติดตาม SN ตามคลังกลาง'); eq(p1.brand_id, BRAND, 'แบรนด์');
  if (!String(p1.review_note).includes('1990')) throw Error('ควรเก็บราคาคลังกลางไว้อ้างอิงในหมายเหตุ'); n++;
  eq((await db.query("select count(*)::int c from product_barcodes where product_id=$1 and barcode='8850000000024'", [r1.id])).rows[0].c, 1, 'ผูกบาร์โค้ด'); n++;
  const again = await add('mp-new-1', d1);
  eq(again.created, false, 'ซ้ำ = คืนตัวเดิม'); eq(again.id, r1.id, 'id เดิม');
  eq((await db.query("select count(*)::int c from products where upper(sku)='MP-NEW-1'")).rows[0].c, 1, 'ไม่สร้างซ้ำ'); n++;
  // บาร์โค้ดชนสินค้าอื่น → ไม่ผูก แต่ยังสร้างสินค้าได้ + หมายเหตุ
  const r2 = await add('MP-NEW-2', { sku: 'MP-NEW-2', name: 'สอง', barcode: '8850000000017', is_combined: true });
  eq(r2.created, true, 'สร้างได้แม้บาร์โค้ดชน'); if (!r2.barcode_note) throw Error('ต้องมีหมายเหตุบาร์โค้ด');
  eq((await db.query("select kind from products where id=$1", [r2.id])).rows[0].kind, 'bundle', 'สินค้าชุดตามคลังกลาง'); n++;
  // ข้อมูลไม่ตรง SKU / สาขาที่เข้าไม่ได้ / ผู้ใช้ไม่ active
  await rejects(add('MP-NEW-3', { sku: 'OTHER', name: 'x' }), 'ow_sku_mismatch');
  await rejects(add('MP-NEW-3', { sku: 'MP-NEW-3', name: 'x' }, OUTSIDER, BR), 'branch_forbidden'); n++;

  // 3) งานถึงผู้ดูแลสินค้า + กระดิ่ง → เปิดขายแล้วปิดงานเอง
  const rv = (await db.query("select id, assigned_to, status from pos_work_items where source_kind='product_review' and source_id=$1", [r1.id])).rows[0];
  if (!rv) throw Error('ต้องมีงานตั้งราคา/เปิดขาย');
  eq(rv.assigned_to, HQ, 'มอบผู้ดูแลสินค้า (hq)'); n++;
  await db.query("update products set is_active=true, price=1990 where id=$1", [r1.id]);
  eq((await db.query("select status from pos_work_items where id=$1", [rv.id])).rows[0].status, 'done', 'เปิดขายแล้วปิดงาน'); n++;

  await db.exec('set role anon');
  await rejects(add('MP-NEW-9', { sku: 'MP-NEW-9' }), 'permission denied');
  await rejects(db.query('select pos_missing_product_task($1,$2,$3,$4,$5)', [TR, BR, SUP, 'x', '[]']), 'permission denied');
  await db.exec('reset role'); n++;
  console.log(`PASS: ${n} missing-product regressions (branch-lead task create/no-dup/auto-close, add from OW: inactive, price 0, cost/SN/brand/barcode from OW, ref price kept, idempotent, barcode clash skipped, bundle, sku mismatch, branch scope, admin review task, auto-close on activate, anon denied)`);
}
