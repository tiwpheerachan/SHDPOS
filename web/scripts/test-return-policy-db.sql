-- ทดสอบ 0157 (นโยบายรับคืนรายแบรนด์ · ไม่ต้องอนุมัติเปลี่ยนสินค้า · งานเอกสาร) บนฐานจริงในทรานแซกชันที่ ROLLBACK ทั้งหมด
--   psql "$SUPABASE_DB_URL" -f scripts/test-return-policy-db.sql
\set ON_ERROR_STOP 1
begin;
do $$
declare
  A uuid := '4173e98b-23ce-4411-8ff5-008dc015f480';
  BR uuid := '2c770306-1611-4bb2-a4e3-34066a912dde';
  BRAND uuid; P uuid := gen_random_uuid(); P2 uuid := gen_random_uuid(); CAT uuid; O uuid := gen_random_uuid();
  res jsonb; it uuid; it2 uuid; tag text := upper(substr(md5(random()::text),1,6)); rid uuid;
begin
  delete from pos_warehouse_links where branch_id = BR;
  BRAND := (select id from brands order by name limit 1);
  CAT := (select id from categories limit 1);
  -- นโยบายแบรนด์ (ในทรานแซกชันนี้): คืนเงิน 7 วัน ห้ามเกิน · เปลี่ยน 14 · เคลม 5 (เกินได้ถ้าอนุมัติ+เหตุผล) · หมวด CAT คืนเงินได้ 30 วัน
  delete from return_policies where brand_id = BRAND;
  insert into return_policies(brand_id, refund_days, exchange_days, claim_days, over_window, approve_refund, approve_exchange, approve_claim, category_overrides, note)
  values (BRAND, 7, 14, 5, 'block', true, false, false, jsonb_build_object(CAT::text, jsonb_build_object('refund_days', 30)), 'ทดสอบ');
  insert into products(id, sku, name_th, price, track_serial, is_stocked, is_active, kind, brand_id, category_id) values
    (P, 'T157-A-'||tag, 'ทดสอบ A', 500, false, true, true, 'goods', BRAND, null),
    (P2, 'T157-B-'||tag, 'ทดสอบ B (หมวดพิเศษ)', 500, false, true, true, 'goods', BRAND, CAT);
  insert into stock_levels(branch_id, product_id, qty_on_hand) values (BR, P, 10), (BR, P2, 10);
  res := pos_create_order_internal(jsonb_build_object('client_uuid', O, 'branch_id', BR, 'cashier_id', A, 'subtotal', 2000, 'grand_total', 2000, 'paid_total', 2000,
    'items', jsonb_build_array(jsonb_build_object('product_id', P, 'sku', 'T157-A-'||tag, 'name', 'A', 'qty', 3, 'unit_price', 500, 'line_total', 1500, 'sort_order', 1),
                               jsonb_build_object('product_id', P2, 'sku', 'T157-B-'||tag, 'name', 'B', 'qty', 1, 'unit_price', 500, 'line_total', 500, 'sort_order', 2)),
    'payments', jsonb_build_array(jsonb_build_object('method','bank_transfer','amount',2000,'reference_no','T'))));
  update orders set sale_occurred_at = now() - interval '10 days' where id = (res->>'order_id')::uuid;   -- ซื้อมา 10 วัน
  select id into it from order_items where order_id = (res->>'order_id')::uuid and sort_order = 1;
  select id into it2 from order_items where order_id = (res->>'order_id')::uuid and sort_order = 2;
  assert (pos_return_policy_for_order((res->>'order_id')::uuid)->>'days')::int = 10, 'days 10';
  assert (pos_return_policy_for(BR, P2)->>'refund_days')::int = 30 and (pos_return_policy_for(BR, P2)->>'category_override')::boolean, 'category override';

  -- 1) คืนเงินเกิน 7 วัน + block → ปฏิเสธ
  begin perform pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','refund', 'refund_method','bank_transfer', 'items', jsonb_build_array(jsonb_build_object('order_item_id', it, 'qty', 1)))); raise exception 'x';
  exception when others then assert sqlerrm like 'return_over_window_blocked: 10/7%', sqlerrm; end;
  -- 2) หมวดพิเศษ 30 วัน → คืนเงินได้ · ต้องอนุมัติ (คืนเงิน)
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','refund', 'refund_method','bank_transfer', 'items', jsonb_build_array(jsonb_build_object('order_item_id', it2, 'qty', 1))));
  assert not (res->>'over_window')::boolean and (res->>'needs_approval')::boolean and (res->>'purchase_days')::int = 10, 'refund in category window needs approval';
  -- 3) เปลี่ยนสินค้า 14 วัน → ไม่ต้องอนุมัติ · งานเอกสารรอ OA/CN
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','exchange',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', it, 'qty', 1)), 'exchange', jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('to_product_id', P, 'qty', 1)))));
  rid := (res->>'return_id')::uuid;
  assert not (res->>'needs_approval')::boolean, 'exchange no approval';
  assert (select paperwork_state from returns where id = rid) = 'pending', 'paperwork pending';
  -- 4) เคลมเกิน 5 วัน (นโยบายแบรนด์ block) → ปฏิเสธ · เปลี่ยนเป็น approval → ต้องมีเหตุผล → มีเหตุผล = ผ่าน + ต้องอนุมัติ
  begin perform pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','claim', 'items', jsonb_build_array(jsonb_build_object('order_item_id', it, 'qty', 1)))); raise exception 'x';
  exception when others then assert sqlerrm like 'return_over_window_blocked: 10/5%', sqlerrm; end;
  update return_policies set over_window = 'approval' where brand_id = BRAND;
  begin perform pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','claim', 'items', jsonb_build_array(jsonb_build_object('order_item_id', it, 'qty', 1)))); raise exception 'x';
  exception when others then assert sqlerrm like 'return_over_window_reason_required: 10/5%', sqlerrm; end;
  res := pos_return_request(A, jsonb_build_object('client_uuid', gen_random_uuid(), 'order_client_uuid', O, 'type','claim', 'over_window_reason', 'ลูกค้าแจ้งอาการตั้งแต่วันที่ 3',
     'items', jsonb_build_array(jsonb_build_object('order_item_id', it, 'qty', 1))));
  assert (res->>'over_window')::boolean and (res->>'needs_approval')::boolean, 'over window with reason → approval';
  assert (select over_window_limit from returns where id = (res->>'return_id')::uuid) = 5 and (select over_window_reason from returns where id = (res->>'return_id')::uuid) like 'ลูกค้า%', 'stored';
  -- 5) งานเอกสาร
  res := pos_return_paperwork(A, rid, 'OA-001', 'CN-ACC-77', true);
  assert res->>'paperwork_state' = 'done' and (select ext_cn_no from returns where id = rid) = 'CN-ACC-77', 'paperwork done';
  res := pos_return_paperwork(A, rid, 'OA-001', null, false);
  assert res->>'paperwork_state' = 'pending', 'paperwork reopen';
  -- 6) รายงานมีฟิลด์ใหม่ · สิทธิ์ฟังก์ชัน
  assert exists (select 1 from jsonb_array_elements(pos_returns_report(now() - interval '1 day', now() + interval '1 day', array[BR])->'rows') x where x->>'id' = rid::text and x->>'paperwork_state' = 'pending' and (x->>'purchase_days')::int = 10), 'report';
  assert not has_function_privilege('authenticated', 'pos_return_paperwork(uuid,uuid,text,text,boolean)', 'execute') and not has_function_privilege('anon', 'pos_return_policy_for_order(uuid)', 'execute'), 'fn privileges';
  assert has_function_privilege('service_role', 'pos_return_paperwork(uuid,uuid,text,text,boolean)', 'execute'), 'service';
  raise notice 'PASS 0157: block · category override · exchange no-approval + paperwork · claim over-window reason/approval · report · privileges';
end $$;
rollback;
