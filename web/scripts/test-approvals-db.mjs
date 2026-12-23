// อนุมัติด้วย PIN + ใบเสนอราคาส่วนกลาง (0177) — ฐานจำลองในเครื่อง ไม่แตะข้อมูลจริง
export async function testApprovals(db, ids) {
  const eq = (a, b, m) => { if (a !== b) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องการ ${JSON.stringify(b)}`); };
  const U = (n) => `00000000-0000-4000-8000-${String(977000 + n).padStart(12, '0')}`;
  const BR = U(1), BR2 = U(2), SUP = U(3), HQ = U(4), NOPIN = U(5), AWAY = U(6);
  let n = 0;
  for (const [id, code] of [[BR, 'AP1'], [BR2, 'AP2']]) await db.query('insert into branches(id,code,name,name_th) values($1,$2,$2,$2)', [id, code]);
  const emp = (id, role, home, scope, pin) => db.query("insert into employees(id,employee_code,first_name,role,home_branch_id,data_scope,pin_hash) values($1,$2,'T',$3,$4,$5,case when $6::text is null then null else extensions.crypt($6::text,extensions.gen_salt('bf',4)) end)", [id, `AP-${id.slice(-4)}`, role, home, scope, pin]);
  await emp(SUP, 'supervisor', BR, 'branch', '0000'); await emp(HQ, 'hq', null, 'company', '0000');
  await emp(NOPIN, 'manager', BR, 'branch', null); await emp(AWAY, 'manager', BR2, 'branch', '0000');
  const ap = async (who, pin, percent, kind = 'discount') => (await db.query("select pos_approve_with_pin($1,$2,$3,$4,$5,100,$6,'test','{}') r", [ids.actor, BR, who, pin, kind, percent])).rows[0].r;

  eq((await ap(ids.actor, '0000', 5)).error, 'approver_self', 'อนุมัติให้ตัวเอง'); n++;
  eq((await ap(NOPIN, '0000', 5)).error, 'approver_no_pin', 'ยังไม่ตั้ง PIN'); n++;
  eq((await ap(SUP, '0000', 15)).error, 'approver_rank', 'ระดับไม่พอ'); n++;
  eq((await ap(AWAY, '0000', 5)).error, 'approver_branch', 'คนละสาขา'); n++;
  eq((await ap(SUP, '0000', 0)).error, 'approval_percent', 'เปอร์เซ็นต์ 0'); n++;
  const ok = await ap(SUP, '0000', 8);
  const row = (await db.query('select status,approved_by,requested_by,payload from approvals where id=$1', [ok.id])).rows[0];
  eq(row.status, 'approved', 'บันทึกอนุมัติ'); eq(row.approved_by, SUP, 'ผู้อนุมัติ'); eq(Number(row.payload.percent), 8, 'เปอร์เซ็นต์'); n++;
  eq(Number((await db.query("select count(*) c from audit_logs where ref_id=$1", [ok.id])).rows[0].c), 1, 'ลง audit'); n++;
  eq(Boolean((await ap(SUP, '0000', null, 'pending_item')).id), true, 'ขายไม่มี SKU'); n++;
  for (let i = 0; i < 5; i++) { const r = await ap(HQ, '9999', 40); eq(r.error, 'wrong_pin', `ผิดครั้ง ${i + 1}`); eq(r.left, 4 - i, 'เหลือกี่ครั้ง'); }
  eq((await ap(HQ, '0000', 40)).error, 'approver_locked', 'ครบ 5 ครั้งแล้วล็อก แม้ PIN ถูก'); n++;

  const Q = U(50), save = (branch) => db.query('select pos_quotation_save($1,$2,$3) r', [ids.actor, branch, JSON.stringify({ id: Q, quotation_no: 'QT-TEST-1', status: 'sent', customer_name: 'test', grand_total: 200, valid_until: '2030-01-01', items: [{ sku: 'X', name: 'x', qty: 2, unit_price: 100, line_total: 200 }] })]);
  await save(BR); await save(BR);
  eq(Number((await db.query('select count(*) c from quotation_items where quotation_id=$1', [Q])).rows[0].c), 1, 'ส่งซ้ำไม่ซ้ำรายการ'); n++;
  let msg = ''; try { await save(BR2); } catch (e) { msg = e.message; }
  eq(msg.includes('quotation_conflict'), true, 'id เดียวกันคนละสาขา'); n++;
  await db.query('set role anon'); let denied = false;
  try { await ap(SUP, '0000', 5); } catch (e) { denied = /permission denied/.test(e.message); } finally { await db.query('reset role'); }
  eq(denied, true, 'anon เรียกไม่ได้'); n++;
  return n;
}
