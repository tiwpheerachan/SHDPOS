// คิว event ของ OW (0178): ใบเดียวกันทีละตัว · version ล่าสุดก่อน · stock.changed ครบทุกตัว
export async function testOwEventQueue(db) {
  const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${m}: ได้ ${JSON.stringify(a)} ต้องการ ${JSON.stringify(b)}`); n++; };
  let n = 0;
  await db.query('delete from pos_ow_event_inbox');
  const add = (id, agg, v, type = 'transfer.status_changed') => db.query("insert into pos_ow_event_inbox(id,event_type,aggregate_id,payload,received_at) values($1,$2,$3,$4,now()-interval '1 minute')", [id, type, agg, JSON.stringify(v == null ? {} : { version: v })]);
  const claim = async (l = 10) => (await db.query('select id from pos_ow_claim_events($1)', [l])).rows.map((r) => r.id).sort();
  const done = (id) => db.query("update pos_ow_event_inbox set processed_at=now(), leased_until=null, result='ok' where id=$1", [id]);
  const res = async (id) => (await db.query('select result r from pos_ow_event_inbox where id=$1', [id])).rows[0].r;
  await add('a4', 'A', 4); await add('a6', 'A', 6); await add('a5', 'A', 5); await add('b1', 'B', 1);
  await add('s1', '33857', null, 'stock.changed'); await add('s2', '33857', null, 'stock.changed');
  eq(await claim(), ['a6', 'b1', 's1', 's2'], 'ใบละตัว + สต๊อกครบ');
  await add('a7', 'A', 7);
  eq(await claim(), [], 'ใบที่กำลังทำอยู่ ห้ามหยิบซ้อน');
  await done('a6');
  eq(await claim(), ['a7'], 'ปล่อยแล้วหยิบตัวใหม่ต่อ'); eq([await res('a4'), await res('a5')], ['superseded', 'superseded'], 'ตัวเก่าปิดเอง');
  await db.query("update pos_ow_event_inbox set leased_until=null, next_attempt_at=now()+interval '9 minutes', result='error' where id='a7'"); await add('a8', 'A', 8);
  eq(await claim(), ['a8'], 'ตัวเก่าล้ม ไม่กั้นตัวใหม่'); await done('a8');
  await add('a3', 'A', 3); eq(await claim(), [], 'มาช้ากว่า = ข้าม'); eq([await res('a3'), await res('a7')], ['superseded', 'superseded'], 'มาช้า/ล้ม ปิดเอง');
  await db.query("update pos_ow_event_inbox set next_attempt_at=now(), leased_until=now()-interval '1 second' where id='b1'");
  eq(await claim(), ['b1'], 'เครื่องดับกลางทาง = หยิบใหม่ได้');
  await db.query('delete from pos_ow_event_inbox');
  return n;
}
