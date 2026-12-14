// ตรวจนับสาขาผูกคลังกลาง แบบรายเลข SN (0170) — SN ที่คลังกลางบอกว่าอยู่ แต่ไม่ถูกสแกน = missing_sns (รายงาน ไม่ปรับยอด)
export async function testCountOwMissing(db, ids) {
  const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องการ ${JSON.stringify(b)}`); };
  async function rejects(p, msg) { try { await p; } catch (e) { if (e.message.includes(msg)) return; throw Error(`${msg}: ได้ error อื่น → ${e.message}`); } throw Error('ต้องปฏิเสธ: ' + msg); }
  const U = (n) => `00000000-0000-4000-8170-${String(n).padStart(12, '0')}`;
  const BR = U(1), P = U(2), S1 = U(3), S2 = U(4), Q = U(5);
  let n = 0;
  await db.query("insert into branches(id,code,name,name_th) values($1,'CO1','CO1','CO1')", [BR]);
  await db.query("insert into products(id,sku,name_th,price,track_serial) values($1,'CO-SN','SN item',100,true),($2,'CO-Q','qty item',10,false)", [P, Q]);
  const sess = (id, no, ow, status = 'counting') => db.query("insert into pos_count_sessions(id,count_no,branch_id,scope_type,mode,ow_linked,status,created_by) values($1,$2,$3,'full','cutoff',$4,$5,$6)", [id, no, BR, ow, status, ids.actor]);
  await sess(S1, 'SC-OW-1', true); await sess(S2, 'SC-POS-1', false);
  for (const s of [S1, S2]) await db.query("insert into pos_count_lines(session_id,product_id,sku,track_serial,snapshot_qty,count1_sns) values($1,$2,'CO-SN',true,3,array['sn-a',' SN-C ']),($1,$3,'CO-Q',false,5,null)", [s, P, Q]);

  // เก็บรายการจากคลังกลาง: ตัดซ้ำ/ช่องว่าง เป็นตัวพิมพ์ใหญ่
  await db.query('select pos_count_set_ow_expected($1,$2,$3)', [S1, P, ['SN-A', 'sn-b', 'SN-C', 'SN-D', '', 'sn-b']]);
  eq((await db.query('select ow_expected_sns e from pos_count_lines where session_id=$1 and product_id=$2', [S1, P])).rows[0].e, ['SN-A', 'SN-B', 'SN-C', 'SN-D'], 'รายการคลังกลาง'); n++;
  // รอบที่ไม่ผูกคลังกลางไม่ถูกเขียน
  await db.query('select pos_count_set_ow_expected($1,$2,$3)', [S2, P, ['SN-X']]);
  eq((await db.query('select ow_expected_sns e from pos_count_lines where session_id=$1 and product_id=$2', [S2, P])).rows[0].e, null, 'สาขา POS ไม่ใช้รายการคลังกลาง'); n++;
  // หลังส่งตรวจ: หาย = คลังบอกว่าอยู่ − สแกนได้ (ไม่สนตัวพิมพ์/ช่องว่าง)
  const k = (await db.query('select pos_count_apply_ow_missing($1) k', [S1])).rows[0].k;
  eq(k, 1, 'อัปเดต 1 บรรทัด (เฉพาะสินค้า SN ที่มีรายการคลังกลาง)');
  eq((await db.query('select missing_sns m from pos_count_lines where session_id=$1 and product_id=$2', [S1, P])).rows[0].m, ['SN-B', 'SN-D'], 'SN หายรายเลข'); n++;
  await db.query('select pos_count_apply_ow_missing($1)', [S1]); // เรียกซ้ำ = ไม่เพิ่มซ้ำ
  eq((await db.query("select (select count(*)::int from jsonb_array_elements(sn_check) e where e->>'verdict'='missing') c from pos_count_lines where session_id=$1 and product_id=$2", [S1, P])).rows[0].c, 2, 'sn_check มี missing 2 รายการ (ไม่ซ้ำ)'); n++;
  // นับรอบสอง (count2) แทนรอบแรก
  await db.query("update pos_count_lines set count2_sns=array['SN-A','SN-B','SN-C','SN-D'] where session_id=$1 and product_id=$2", [S1, P]);
  await db.query('select pos_count_apply_ow_missing($1)', [S1]);
  eq((await db.query('select missing_sns m from pos_count_lines where session_id=$1 and product_id=$2', [S1, P])).rows[0].m, [], 'นับรอบสองครบ = ไม่หาย'); n++;
  eq((await db.query('select pos_count_apply_ow_missing($1) k', [S2])).rows[0].k, 0, 'สาขา POS ไม่แตะ'); n++;
  // ปิด/อนุมัติแล้วเขียนรายการคลังกลางไม่ได้ · anon ปิด
  await db.query("update pos_count_sessions set status='approved' where id=$1", [S1]);
  await db.query('select pos_count_set_ow_expected($1,$2,$3)', [S1, P, ['ZZZ']]);
  eq((await db.query('select ow_expected_sns e from pos_count_lines where session_id=$1 and product_id=$2', [S1, P])).rows[0].e, ['SN-A', 'SN-B', 'SN-C', 'SN-D'], 'อนุมัติแล้วไม่เปลี่ยน');
  await rejects(db.query('select pos_count_set_ow_expected($1,$2,null)', [S1, P]), 'count_invalid_ow_expected'); n++;
  await db.exec('set role anon'); await rejects(db.query('select pos_count_apply_ow_missing($1)', [S1]), 'permission denied'); await db.exec('reset role'); n++;
  console.log(`PASS: ${n} OW count-by-SN regressions (expected list normalised, POS-only untouched, missing = expected − scanned case-insensitive, count2 wins, locked after approve, null rejected, anon denied)`);
}
