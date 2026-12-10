-- ทดสอบ 0156 บนฐานจริงในทรานแซกชันที่ ROLLBACK ทั้งหมด (ไม่มีข้อมูลจริงเปลี่ยน)
\set ON_ERROR_STOP 1
begin;
do $$
declare
  A uuid := '4173e98b-23ce-4411-8ff5-008dc015f480';             -- ผู้ทำรายการ (มีอยู่แล้ว · ไม่สร้างพนักงาน)
  BR uuid := '2c770306-1611-4bb2-a4e3-34066a912dde';            -- UAT-33857 (ตัดการผูกคลังกลางในทรานแซกชันนี้)
  BRJ uuid := '67363ece-8f2e-4630-bee7-03881b22d9c8';           -- UAT-33856 ผูกคลังกลาง
  PSN uuid := gen_random_uuid(); PACC uuid := gen_random_uuid(); PCHEAP uuid := gen_random_uuid(); PSN2 uuid := gen_random_uuid();
  C uuid := gen_random_uuid(); SH uuid := gen_random_uuid();
  O1 uuid := gen_random_uuid(); OJ uuid := gen_random_uuid();
  res jsonb; rid uuid; rid2 uuid; rid3 uuid; H uuid; H2 uuid; H3 uuid; q jsonb; pays jsonb; n numeric; s text; oid uuid; noo uuid; cu uuid;
  it_sn uuid; it_acc uuid; it_gift uuid; tag text := upper(substr(md5(random()::text),1,6));
begin
  delete from pos_warehouse_links where branch_id = BR;
  insert into products(id, sku, name_th, price, cost, track_serial, is_stocked, is_active, kind) values
    (PSN, 'T156-SN-'||tag, 'ทดสอบ SN', 1000, 600, true, true, true, 'goods'),
    (PSN2, 'T156-SN2-'||tag, 'ทดสอบ SN รุ่นใหม่', 1200, 700, true, true, true, 'goods'),
    (PACC, 'T156-ACC-'||tag, 'ทดสอบอุปกรณ์', 300, 100, false, true, true, 'goods'),
    (PCHEAP, 'T156-CH-'||tag, 'ทดสอบของถูก', 100, 30, false, true, true, 'goods');
  insert into stock_levels(branch_id, product_id, qty_on_hand) values (BR,PSN,10),(BR,PSN2,10),(BR,PACC,10),(BR,PCHEAP,10),(BRJ,PSN,10),(BRJ,PACC,10);
  insert into serials(product_id, serial_no, branch_id, status) values
    (PSN,'A1'||tag,BR,'in_stock'),(PSN,'A2'||tag,BR,'in_stock'),(PSN,'N1'||tag,BR,'in_stock'),(PSN,'N2'||tag,BR,'in_stock'),
    (PSN2,'B1'||tag,BR,'in_stock'),(PSN,'J1'||tag,BRJ,'in_stock');
  insert into customers(id, name, points) values (C, 'ลูกค้าทดสอบ 0156', 0);
  insert into shifts(id, shift_no, branch_id, opened_by, status) values (SH, 'T156-'||tag, BR, A, 'open');

  -- บิลเดิม: SN×2 (1000) + อุปกรณ์ 300 + ของแถม · ลดท้ายบิล 230 → 2070 (ratio 0.9)
  res := pos_create_order_internal(jsonb_build_object('client_uuid', O1, 'branch_id', BR, 'cashier_id', A, 'salesperson_id', A, 'customer_id', C,
    'subtotal', 2300, 'discount_total', 230, 'grand_total', 2070, 'paid_total', 2070, 'shift_id', SH,
    'items', jsonb_build_array(
      jsonb_build_object('product_id', PSN, 'sku', 'T156-SN-'||tag, 'name', 'ทดสอบ SN', 'qty', 2, 'unit_price', 1000, 'line_total', 2000, 'unit_cost', 600, 'sort_order', 1, 'serials', jsonb_build_array('A1'||tag,'A2'||tag)),
      jsonb_build_object('product_id', PACC, 'sku', 'T156-ACC-'||tag, 'name', 'ทดสอบอุปกรณ์', 'qty', 1, 'unit_price', 300, 'line_total', 300, 'unit_cost', 100, 'sort_order', 2),
      jsonb_build_object('product_id', PACC, 'sku', 'T156-ACC-'||tag, 'name', 'ทดสอบอุปกรณ์', 'qty', 1, 'unit_price', 0, 'line_total', 0, 'unit_cost', 100, 'sort_order', 3, 'is_gift', true)),
    'payments', jsonb_build_array(jsonb_build_object('method','bank_transfer','amount',2070,'reference_no','T'))));
  select id into it_sn from order_items where order_id = (res->>'order_id')::uuid and sort_order = 1;
  select id into it_acc from order_items where order_id = (res->>'order_id')::uuid and sort_order = 2;
  select id into it_gift from order_items where order_id = (res->>'order_id')::uuid and sort_order = 3;
  -- แต้มที่บิลได้ (ตั้งเองในทรานแซกชันเพื่อทดสอบการหักตามสัดส่วน)
  insert into loyalty_ledger(customer_id, order_id, branch_id, kind, points_delta, balance_points, note) values (C, (res->>'order_id')::uuid, BR, 'earn', 100, 100, 't');
  update customers set points = 100 where id = C;
  raise notice 'setup ok order %', res->>'order_no';

  -- 1) คืนบางส่วน + ส่วนลดท้ายบิล + SN กลับเข้าสต๊อก + หักแต้มตามสัดส่วน + สมุดสต๊อกมี RT
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O1, 'type','refund', 'refund_method','bank_transfer',
     'reason_code','customer_change', 'items', jsonb_build_array(jsonb_build_object('order_item_id', it_sn, 'qty', 1, 'serials', jsonb_build_array(lower('A1'||tag)), 'condition','sellable'))));
  assert (res->>'refund_amount')::numeric = 900, 'partial refund should be 900, got ' || (res->>'refund_amount');
  rid := (res->>'return_id')::uuid;
  res := pos_return_decide(rid, A, true, 'ok');
  assert res->>'order_status' = 'partially_refunded', 'status';
  assert (select qty_on_hand from stock_levels where branch_id=BR and product_id=PSN) = 9, 'stock back to 9 (10-2+1)';
  assert (select status from serials where serial_no='A1'||tag) = 'in_stock', 'A1 in stock';
  assert (res->>'points_reversed')::int = 43, 'points floor(100*900/2070)=43 got ' || (res->>'points_reversed');
  assert exists (select 1 from stock_movements where ref_id = rid and note like '%' || (select return_no from returns where id=rid) || '%บิล%'), 'ledger note carries RT + bill';
  raise notice 'PASS 1 partial refund + header discount + SN + loyalty + ledger';

  -- 2) ของแถมคืนได้ยอด 0 · 3) ชำรุด → พักตรวจ · ไม่ครบกล่อง → พักตรวจ
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O1, 'type','refund', 'refund_method','bank_transfer',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', it_gift, 'qty', 1, 'condition','opened_box'), jsonb_build_object('order_item_id', it_acc, 'qty', 1, 'condition','defective'))));
  assert (res->>'refund_amount')::numeric = 270, 'acc 300*0.9=270 + gift 0, got ' || (res->>'refund_amount');
  assert (select line_total from return_items where return_id = (res->>'return_id')::uuid and order_item_id = it_gift) = 0, 'gift line 0';
  perform pos_return_decide((res->>'return_id')::uuid, A, true, null);
  assert (select qty_quarantine from stock_levels where branch_id=BR and product_id=PACC) = 2, 'defective + opened_box quarantined';
  raise notice 'PASS 2/3 gift=0 · defective/opened_box quarantine';

  -- 4) เปลี่ยนสินค้า SN → SN ใหม่รุ่นเดิม (ตรวจของใหม่ · รออนุมัติไม่ขยับ · อนุมัติแล้วไม่คืนเงิน · ขายด้วยเครดิต + จ่ายส่วนต่าง)
  begin
    perform pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O1, 'type','exchange',
       'items', jsonb_build_array(jsonb_build_object('order_item_id', it_sn, 'qty', 1, 'serials', jsonb_build_array('A2'||tag))),
       'exchange', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('from_order_item_id', it_sn, 'from_serial', 'A2'||tag, 'to_product_id', PSN, 'to_serial', 'NOPE'||tag, 'qty', 1)))));
    raise exception 'should have failed';
  exception when others then assert sqlerrm like 'exchange_replacement_unavailable%serial_not_found%', 'bad SN rejected: ' || sqlerrm; end;
  cu := gen_random_uuid();
  res := pos_return_request(A, jsonb_build_object('client_uuid', cu, 'order_client_uuid', O1, 'type','exchange', 'refund_method', 'cash', 'reason_code', 'defective',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', it_sn, 'qty', 1, 'serials', jsonb_build_array('A2'||tag), 'condition', 'defective')),
     'exchange', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('from_order_item_id', it_sn, 'from_serial', 'A2'||tag, 'to_product_id', PSN, 'to_serial', 'n1'||lower(tag), 'qty', 1, 'to_unit_price', 1000)))));
  rid2 := (res->>'return_id')::uuid;
  assert (res->>'refund_amount')::numeric = 900 and res->>'exchange_state' = 'awaiting_sale', 'exchange request';
  assert (select price_diff from return_exchange_lines where return_id = rid2) = 100, 'planned diff 100';
  -- รออนุมัติ: ยังขายของใหม่ด้วยเครดิตไม่ได้
  H := gen_random_uuid();
  q := jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', PSN, 'sku', 'T156-SN-'||tag, 'name', 'ทดสอบ SN', 'qty', 1, 'unit_price', 1000, 'line_total', 1000, 'unit_cost', 600, 'sort_order', 1, 'serials', jsonb_build_array('N1'||tag))),
    'subtotal', 1000, 'discount_total', 0, 'grand_total', 1000, 'salesperson_id', A, 'customer_id', C, 'shift_id', SH);
  perform pos_reserve_checkout(H, A, BR, q);
  begin perform pos_exchange_attach(A, rid2, H); raise exception 'x'; exception when others then assert sqlerrm = 'exchange_pending_approval', sqlerrm; end;
  -- replay คำขอเดิม (ออฟไลน์ส่งซ้ำ) = ใบเดิม
  res := pos_return_request(A, jsonb_build_object('client_uuid', cu, 'order_client_uuid', O1, 'type','exchange', 'items', '[]'::jsonb));
  assert (res->>'return_id')::uuid = rid2 and (res->>'replay')::boolean, 'request replay';
  n := (select count(*) from cash_movements where shift_id = SH);
  res := pos_return_decide(rid2, A, true, null);
  assert (select count(*) from cash_movements where shift_id = SH) = n, 'exchange approval = no cash out';
  assert (select status from serials where serial_no='A2'||tag) = 'defective', 'returned A2 defective';
  res := pos_exchange_attach(A, rid2, H);
  assert (res->>'credit')::numeric = 900, 'credit 900';
  perform pos_record_checkout_payment(H, A, jsonb_build_object('method','bank_transfer','amount',100,'reference_no','TX'||tag));
  begin perform pos_record_checkout_payment(H, A, jsonb_build_object('method','exchange_credit','amount',1,'reference_no','X')); raise exception 'x';
  exception when others then assert sqlerrm = 'invalid_payment_record', 'client cannot record credit: ' || sqlerrm; end;
  pays := (select recorded_payments from pos_checkout_holds where id = H);
  begin perform pos_release_checkout(H, A); raise exception 'x'; exception when others then assert sqlerrm = 'checkout_has_recorded_payment_requires_review', sqlerrm; end;
  res := pos_commit_checkout(H, A, pays);
  noo := (res->>'order_id')::uuid;
  assert res->>'exchange_return_no' is not null, 'commit returns exchange info';
  assert (select exchange_of_return from orders where id = noo) = rid2, 'order linked';
  assert (select exchange_order_id from returns where id = rid2) = noo and (select exchange_state from returns where id = rid2) = 'sold', 'return linked';
  assert (select exchange_credit from returns where id = rid2) = 900 and (select exchange_collect from returns where id = rid2) = 100 and (select exchange_refund from returns where id = rid2) = 0, 'money split';
  assert (select sold_serial from return_exchange_lines where return_id = rid2 and seq = 1) = 'N1'||tag, 'sold serial matched';
  assert (select price_diff from return_exchange_lines where return_id = rid2 and seq = 1) = 100, 'actual diff 100';
  assert (select status from serials where serial_no='N1'||tag) = 'sold', 'N1 sold';
  assert (select note from serials where serial_no='N1'||tag) like '%แทน SN A2%', 'N1 note: ' || coalesce((select note from serials where serial_no='N1'||tag),'');
  assert (select note from serials where serial_no='A2'||tag) like '%เปลี่ยนเป็น SN N1%', 'A2 note';
  assert exists (select 1 from order_payments where order_id = noo and method = 'exchange_credit' and amount = 900), 'credit payment line';
  assert (select count(*) from cash_movements where shift_id = SH) = n, 'no cash out when customer pays difference';
  assert exists (select 1 from pos_stock_ledger(array[BR], PSN, null, null, null, null, 50, 0) l where l.note like 'ขายเปลี่ยนสินค้าจาก%'), 'ledger shows exchange on new sale';
  assert (select count(*) from pos_serial_return_events('N1'||tag)) >= 0, 'events fn';
  assert jsonb_array_length(pos_serial_return_events('A2'||tag)) = 1 and pos_serial_return_events('A2'||tag)->0->>'to_serial' = 'N1'||tag, 'A2 event → N1';
  assert pos_serial_return_events('N1'||tag)->0->>'kind' = 'exchange_in', 'N1 exchange_in';
  -- ซ้ำ: commit อีกครั้ง = ผลเดิม · attach อีกครั้ง = ปิดแล้ว
  assert (pos_commit_checkout(H, A, pays)->>'order_id')::uuid = noo, 'commit idempotent';
  begin perform pos_exchange_attach(A, rid2, H); raise exception 'x'; exception when others then assert sqlerrm in ('checkout_not_active','exchange_already_settled'), sqlerrm; end;
  raise notice 'PASS 4 exchange SN swap: check · pending blocks · credit · commit link · serial notes · ledger · idempotent';

  -- 5) เปลี่ยนเป็นของถูกกว่า: เครดิตจ่ายเต็มบิลใหม่ · ทอนส่วนต่างเงินสดออกกะ
  -- (บิลใหม่ของข้อ 4 คืนอุปกรณ์ไม่ได้ เลยใช้บิลใหม่: ขายอุปกรณ์ 300)
  oid := gen_random_uuid();
  res := pos_create_order_internal(jsonb_build_object('client_uuid', oid, 'branch_id', BR, 'cashier_id', A, 'subtotal', 300, 'grand_total', 300, 'paid_total', 300,
    'items', jsonb_build_array(jsonb_build_object('product_id', PACC, 'sku', 'T156-ACC-'||tag, 'name', 'อุปกรณ์', 'qty', 1, 'unit_price', 300, 'line_total', 300, 'sort_order', 1)),
    'payments', jsonb_build_array(jsonb_build_object('method','qr_promptpay','amount',300,'reference_no','Q'))));
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', oid, 'type','exchange', 'refund_method', 'cash',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', (select id from order_items where order_id=(res->>'order_id')::uuid), 'qty', 1)),
     'exchange', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('to_product_id', PCHEAP, 'qty', 1)))));
  rid3 := (res->>'return_id')::uuid;
  perform pos_return_decide(rid3, A, true, null);
  H2 := gen_random_uuid();
  perform pos_reserve_checkout(H2, A, BR, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', PCHEAP, 'sku', 'T156-CH-'||tag, 'name', 'ของถูก', 'qty', 1, 'unit_price', 100, 'line_total', 100, 'sort_order', 1, 'serials', '[]'::jsonb)),
    'subtotal', 100, 'discount_total', 0, 'grand_total', 100, 'salesperson_id', A, 'shift_id', SH));
  res := pos_exchange_attach(A, rid3, H2);
  assert (res->>'credit')::numeric = 100 and (res->>'refund_back')::numeric = 200, 'credit 100 refund 200';
  n := (select count(*) from cash_movements where shift_id = SH);
  res := pos_commit_checkout(H2, A, (select recorded_payments from pos_checkout_holds where id = H2));
  assert (select exchange_refund from returns where id = rid3) = 200, 'refund back 200';
  assert (select amount from cash_movements where shift_id = SH and reason like 'ทอนส่วนต่าง%' order by created_at desc limit 1) = 200, 'cash out 200';
  raise notice 'PASS 5 cheaper exchange: credit pays all · difference refunded in cash';

  -- 6) ลูกค้าไม่เอาของใหม่ → คืนเงินแทน · การจองที่มีแค่เครดิตปลดได้
  oid := gen_random_uuid();
  res := pos_create_order_internal(jsonb_build_object('client_uuid', oid, 'branch_id', BR, 'cashier_id', A, 'subtotal', 300, 'grand_total', 300, 'paid_total', 300,
    'items', jsonb_build_array(jsonb_build_object('product_id', PACC, 'sku', 'T156-ACC-'||tag, 'name', 'อุปกรณ์', 'qty', 1, 'unit_price', 300, 'line_total', 300, 'sort_order', 1)),
    'payments', jsonb_build_array(jsonb_build_object('method','qr_promptpay','amount',300,'reference_no','Q2'))));
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', oid, 'type','exchange',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', (select id from order_items where order_id=(res->>'order_id')::uuid), 'qty', 1)),
     'exchange', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('to_product_id', PSN2, 'to_serial', 'B1'||tag, 'qty', 1)))));
  rid := (res->>'return_id')::uuid;
  perform pos_return_decide(rid, A, true, null);
  H3 := gen_random_uuid();
  perform pos_reserve_checkout(H3, A, BR, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', PSN2, 'sku', 'T156-SN2-'||tag, 'name', 'x', 'qty', 1, 'unit_price', 1200, 'line_total', 1200, 'sort_order', 1, 'serials', jsonb_build_array('B1'||tag))),
    'subtotal', 1200, 'discount_total', 0, 'grand_total', 1200, 'salesperson_id', A));
  perform pos_exchange_attach(A, rid, H3);
  assert (select jsonb_array_length(recorded_payments) from pos_checkout_holds where id = H3) = 1, 'credit recorded';
  perform pos_release_checkout(H3, A);
  assert (select status from pos_checkout_holds where id = H3) = 'released', 'credit-only hold releasable';
  res := pos_exchange_settle(A, rid, 'bank_transfer', null);
  assert (select exchange_state from returns where id = rid) = 'refunded' and (select exchange_refund from returns where id = rid) = 300, 'settled as refund';
  raise notice 'PASS 6 refund-instead + credit-only hold release';

  -- 7) สาขาผูกคลังกลาง + บิลถึง JST แล้ว → ไม่คืนสต๊อก POS · SN = returned · งาน JST
  res := pos_create_order_internal(jsonb_build_object('client_uuid', OJ, 'branch_id', BRJ, 'cashier_id', A, 'subtotal', 1000, 'grand_total', 1000, 'paid_total', 1000,
    'items', jsonb_build_array(jsonb_build_object('product_id', PSN, 'sku', 'T156-SN-'||tag, 'name', 'SN', 'qty', 1, 'unit_price', 1000, 'line_total', 1000, 'sort_order', 1, 'serials', jsonb_build_array('J1'||tag))),
    'payments', jsonb_build_array(jsonb_build_object('method','qr_promptpay','amount',1000,'reference_no','QJ'))));
  insert into pos_integration_events(source, event_key, event_type, aggregate_id, payload, state) values ('test', 'T156'||tag, 'sale.committed', OJ::text, '{}'::jsonb, 'delivered');
  n := (select qty_on_hand from stock_levels where branch_id=BRJ and product_id=PSN);
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', OJ, 'type','refund', 'refund_method','bank_transfer',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', (select id from order_items where order_id=(res->>'order_id')::uuid), 'qty', 1))));
  res := pos_return_decide((res->>'return_id')::uuid, A, true, null);
  assert (res->>'ow_linked')::boolean and (select qty_on_hand from stock_levels where branch_id=BRJ and product_id=PSN) = n, 'JST: no POS stock';
  assert (select status from serials where serial_no='J1'||tag) = 'returned', 'JST: SN returned';
  raise notice 'PASS 7 JST-linked path';

  -- 8) สิทธิ์ระดับฟังก์ชัน: ผู้ใช้ไม่ active ทำไม่ได้ · anon/authenticated เรียกฟังก์ชันไม่ได้
  begin perform pos_return_request(gen_random_uuid(), jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O1)); raise exception 'x';
  exception when others then assert sqlerrm <> 'x', 'inactive actor blocked'; end;
  assert not has_function_privilege('anon', 'pos_exchange_attach(uuid,uuid,uuid)', 'execute'), 'anon attach';
  assert not has_function_privilege('authenticated', 'pos_return_decide(uuid,uuid,boolean,text)', 'execute'), 'auth decide';
  assert not has_function_privilege('authenticated', 'pos_returns_report(timestamptz,timestamptz,uuid[])', 'execute'), 'auth report';
  assert not has_function_privilege('anon', 'pos_exchange_settle(uuid,uuid,text,text)', 'execute'), 'anon settle';
  assert has_function_privilege('service_role', 'pos_exchange_attach(uuid,uuid,uuid)', 'execute'), 'service attach';
  assert has_function_privilege('service_role', 'pos_commit_checkout_financial(uuid,uuid,jsonb)', 'execute'), 'service commit';
  raise notice 'PASS 8 function permissions';

  -- 9) รายงาน
  res := pos_returns_report(now() - interval '1 hour', now() + interval '1 hour', array[BR]);
  assert jsonb_array_length(res->'rows') >= 5, 'report rows';
  assert exists (select 1 from jsonb_array_elements(res->'rows') x where x->>'id' = rid2::text and x->'new_order'->>'id' = noo::text and jsonb_array_length(x->'exchange') = 1), 'report exchange row';
  raise notice 'PASS 9 report';
end $$;
rollback;
