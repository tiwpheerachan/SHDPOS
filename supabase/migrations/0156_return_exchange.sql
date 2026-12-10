-- =====================================================================
-- 0156 คืน / เปลี่ยนสินค้า เป็นรายการเดียวที่ผูกกันชัดเจน (exchange = ใบคืน + บิลขายของใหม่ที่ใช้ "เครดิตจากการคืน")
--
--   ใบคืนแบบเปลี่ยนสินค้า (returns.type = 'exchange')
--     • ขอ   : pos_return_request เก็บ "แผนเปลี่ยน" ราย ชิ้น/SN ใน return_exchange_lines (จากบรรทัด/SN เดิม → สินค้า/SN ใหม่)
--              ตรวจของใหม่ทันที (pos_exchange_check: มีในสาขา · ขายได้ · ไม่ถูกระงับ/จอง/กัน · SN อยู่สาขานี้และ in_stock)
--     • อนุมัติ: pos_return_decide = รับของเดิมคืนตามปกติ (สต๊อก/SN/แต้ม/CN/JST) แต่ "ยังไม่คืนเงิน"
--              มูลค่าคืน (refund_amount) กลายเป็นเครดิตรอใช้กับบิลใหม่ · exchange_state = awaiting_sale
--              นโยบายรออนุมัติ: ไม่กัน/ไม่จองของใหม่ระหว่างรอ (ไม่มีเงิน/สต๊อกขยับก่อนอนุมัติ) — ตรวจซ้ำตอนขายจริง
--     • ขายของใหม่: ทาง Checkout กลางเดิม (pos_prepare_promoted_checkout → record → commit)
--              pos_exchange_attach ใส่รายการรับชำระ "exchange_credit" (อ้างอิง RT-…) ลงการจองให้เอง → ลูกค้าจ่ายแค่ส่วนต่าง
--              pos_commit_checkout_financial ตรวจเครดิตซ้ำในทรานแซกชันเดียวกับการออกบิล แล้ว pos_exchange_finalize
--              ผูก orders.exchange_of_return ↔ returns.exchange_order_id · จับคู่บรรทัด/SN ที่ขายจริง · ส่วนต่างที่ต้องทอน
--              (ของใหม่ถูกกว่า) คืนตาม refund_method ของใบคืน (เงินสด = cash_out กะที่เปิดอยู่)
--     • ลูกค้าไม่เอาของใหม่: pos_exchange_settle คืนเงินเต็มมูลค่าแทน (exchange_state = refunded)
--   Idempotent: คำขอ = returns.client_uuid · บิลใหม่ = checkout id (client_uuid ของบิล) · commit ซ้ำ = ผลเดิม
--   สภาพสินค้า: sellable (ขายต่อได้) · defective (ชำรุด) · opened_box (ไม่ครบกล่อง) → ไม่ใช่ sellable เข้าพักตรวจ
--   สมุดสต๊อก: ของที่รับคืนมีหมายเหตุ RT/บิลเดิม/เปลี่ยนสินค้า · บรรทัดขายของบิลใหม่แสดง "ขายเปลี่ยนสินค้าจาก RT-…"
-- =====================================================================

alter type payment_method add value if not exists 'exchange_credit';

alter table returns add column if not exists exchange_client_uuid uuid;
alter table returns add column if not exists exchange_state text not null default 'none';
alter table returns add column if not exists exchange_planned_total numeric(14,2) not null default 0;
alter table returns add column if not exists exchange_credit numeric(14,2) not null default 0;
alter table returns add column if not exists exchange_collect numeric(14,2) not null default 0;
alter table returns add column if not exists exchange_refund numeric(14,2) not null default 0;
alter table returns add column if not exists exchange_done_at timestamptz;
do $$ begin
  alter table returns add constraint returns_exchange_state_chk check (exchange_state in ('none','awaiting_sale','sold','refunded','cancelled'));
exception when duplicate_object then null; end $$;
create unique index if not exists returns_exchange_client_uuid on returns(exchange_client_uuid) where exchange_client_uuid is not null;
create index if not exists returns_exchange_order on returns(exchange_order_id) where exchange_order_id is not null;
create index if not exists idx_returns_created on returns(created_at desc);
create index if not exists order_item_serials_sn on order_item_serials(upper(serial_no));

alter table orders add column if not exists exchange_of_return uuid references returns(id);
create unique index if not exists orders_exchange_of_return_once on orders(exchange_of_return) where exchange_of_return is not null;

-- แผน/ผลการเปลี่ยนราย ชิ้น: จาก (บรรทัด/SN เดิม) → ไป (สินค้า/SN ใหม่) · หลังขายจริงผูกบรรทัดบิลใหม่ + SN ที่ขายจริง
create table if not exists return_exchange_lines (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references returns(id) on delete cascade,
  seq int not null,
  from_order_item_id uuid references order_items(id),
  from_product_id uuid references products(id),
  from_sku text, from_name text, from_serial text,
  from_amount numeric(14,2) not null default 0,       -- มูลค่าคืนของชิ้นเดิม (ตามสัดส่วนส่วนลดท้ายบิล)
  to_product_id uuid references products(id),
  to_sku text, to_name text, to_serial text,          -- แผน (สแกนตอนขอ)
  to_unit_price numeric(14,2) not null default 0,
  to_amount numeric(14,2) not null default 0,
  qty numeric(12,3) not null default 1,
  to_order_item_id uuid references order_items(id),   -- บรรทัดบิลใหม่ที่ขายจริง
  sold_serial text,                                   -- SN ที่ขายจริง
  sold_amount numeric(14,2),                          -- ยอดจริงในบิลใหม่ (หลังส่วนลด)
  price_diff numeric(14,2) not null default 0,        -- (ยอดจริง/แผน) − มูลค่าคืน · บวก = เก็บเพิ่ม · ลบ = ทอน
  created_at timestamptz not null default now()
);
create index if not exists return_exchange_lines_return on return_exchange_lines(return_id, seq);
create index if not exists return_exchange_lines_from_sn on return_exchange_lines(upper(from_serial)) where from_serial is not null;
create index if not exists return_exchange_lines_to_sn on return_exchange_lines(upper(coalesce(sold_serial, to_serial))) where coalesce(sold_serial, to_serial) is not null;
alter table return_exchange_lines enable row level security;
revoke all on return_exchange_lines from anon, authenticated;

-- รูปสภาพสินค้าที่รับคืน (Storage ส่วนตัว bucket return-evidence)
create table if not exists return_photos (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references returns(id) on delete cascade,
  order_item_id uuid references order_items(id),
  path text not null,
  mime text,
  taken_by uuid references employees(id),
  taken_at timestamptz not null default now()
);
create index if not exists return_photos_return on return_photos(return_id);
alter table return_photos enable row level security;
revoke all on return_photos from anon, authenticated;
insert into storage.buckets (id, name, public) values ('return-evidence', 'return-evidence', false) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- ตรวจของใหม่ที่จะเปลี่ยนให้ (ไม่แก้อะไร) — คืนผลรายบรรทัด {idx, ok, code, sellable, track_serial, serial_status}
--   p_lines: [{to_product_id, to_serial?, qty}]
-- ---------------------------------------------------------------------
create or replace function pos_exchange_check(p_branch uuid, p_lines jsonb, p_ignore_hold uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare x jsonb; i int := 0; pr products; sr serials; v_sn text; v_code text; v_avail numeric; v_need numeric; v_held numeric; out jsonb := '[]'::jsonb;
begin
  for x in select value from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) loop
    v_code := null; sr := null; pr := null; v_avail := null;
    v_sn := nullif(upper(trim(coalesce(x->>'to_serial', ''))), '');
    if coalesce(x->>'to_product_id', '') !~* '^[0-9a-f-]{36}$' then v_code := 'product_not_found';
    else
      select * into pr from products where id = (x->>'to_product_id')::uuid;
      if not found then v_code := 'product_not_found';
      elsif not pr.is_active then v_code := 'product_inactive';
      elsif pr.kind = 'bundle' then v_code := 'bundle_not_supported';
      elsif pos_sale_block_reason(pr.id, p_branch) is not null then v_code := 'product_sale_blocked';
      end if;
    end if;
    if v_code is null and coalesce((x->>'qty')::numeric, 1) <= 0 then v_code := 'invalid_qty'; end if;
    if v_code is null and pr.track_serial and v_sn is not null and coalesce((x->>'qty')::numeric, 1) <> 1 then v_code := 'invalid_qty'; end if;
    if v_code is null and pr.is_stocked then
      select coalesce(sum(greatest(coalesce((y->>'qty')::numeric, 1), 0)), 0) into v_need
        from jsonb_array_elements(p_lines) y where y->>'to_product_id' = pr.id::text;
      select coalesce(sum((i2->>'qty')::numeric), 0) into v_held from pos_checkout_holds ch, lateral jsonb_array_elements(ch.quote->'items') i2
       where ch.branch_id = p_branch and ch.status = 'active' and (ch.expires_at > now() or jsonb_array_length(ch.recorded_payments) > 0)
         and ch.id is distinct from p_ignore_hold and (i2->>'product_id') = pr.id::text;
      v_avail := pos_sellable_qty(p_branch, pr.id) - v_held;
      if v_avail < v_need then v_code := 'insufficient_stock'; end if;
    end if;
    if v_code is null and v_sn is not null then
      if not pr.track_serial then v_code := 'unexpected_serial';
      else
        select * into sr from serials where upper(trim(serial_no)) = v_sn and product_id = pr.id;
        if not found then v_code := 'serial_not_found';
        elsif sr.branch_id is distinct from p_branch then v_code := 'serial_other_branch';
        elsif sr.status <> 'in_stock' then v_code := 'serial_not_in_stock';
        elsif exists (select 1 from pos_checkout_holds ch, lateral jsonb_array_elements(ch.quote->'items') i2
                      where ch.status = 'active' and (ch.expires_at > now() or jsonb_array_length(ch.recorded_payments) > 0)
                        and ch.id is distinct from p_ignore_hold and (i2->'serials') ? v_sn) then v_code := 'serial_reserved';
        elsif exists (select 1 from pos_deferred_serial_claims c where c.serial_key = v_sn) then v_code := 'serial_reserved';
        end if;
      end if;
    end if;
    out := out || jsonb_build_array(jsonb_build_object('idx', i, 'ok', v_code is null, 'code', v_code, 'sellable', v_avail,
      'track_serial', coalesce(pr.track_serial, false), 'serial_status', sr.status, 'product_id', pr.id, 'sku', pr.sku));
    i := i + 1;
  end loop;
  return out;
end $$;

-- ---------------------------------------------------------------------
-- คำขอคืน/ยกเลิก/เปลี่ยน (ทั้งตัว — แทน 0074)
--   p: {client_uuid, order_client_uuid, kind: return|void, type: refund|exchange|claim, refund_method,
--       reason_code, reason_note, shift_id, items:[{order_item_id, qty, condition: sellable|defective|opened_box, serials:[]}],
--       exchange: {client_uuid?, lines:[{from_order_item_id?, from_serial?, to_product_id, to_serial?, qty, to_unit_price?}]}}
-- ---------------------------------------------------------------------
create or replace function pos_return_request(p_actor uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o orders; it order_items; r returns; rid uuid; v_kind text := coalesce(p_payload->>'kind','return');
  v_type return_type := coalesce(nullif(p_payload->>'type',''),'refund')::return_type;
  x jsonb; q numeric; pend numeric; ratio numeric; lines_total numeric; refund numeric := 0; line_refund numeric;
  sns text[]; sold_sns text[]; cond text; n int := 0;
  ex jsonb := p_payload->'exchange'; ex_cu uuid; el jsonb; chk jsonb; ri return_items; pr products; v_seq int := 0; v_planned numeric := 0;
  v_from_sn text; v_unit numeric; v_bad text;
begin
  perform pos_assert_actor_active(p_actor);
  if v_kind not in ('return','void') then raise exception 'return_invalid_kind'; end if;
  select * into r from returns where client_uuid = (p_payload->>'client_uuid')::uuid;
  if found then return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'status', r.status, 'refund_amount', r.refund_amount,
    'exchange_state', r.exchange_state, 'replay', true); end if;
  select * into o from orders where client_uuid = (p_payload->>'order_client_uuid')::uuid for update;
  if not found then raise exception 'return_order_not_found'; end if;
  if o.status not in ('completed','partially_refunded') then raise exception 'return_order_not_returnable'; end if;
  if not pos_work_branch_access(p_actor, o.branch_id) then raise exception 'return_branch_forbidden'; end if;
  if v_kind = 'void' and (o.status <> 'completed' or exists (select 1 from returns where order_id = o.id and status in ('pending_approval','completed'))) then
    raise exception 'void_has_returns';
  end if;
  if v_kind = 'void' and exists (select 1 from credit_notes where order_id = o.id and kind = 'discount') then
    raise exception 'void_has_credit_notes';
  end if;
  if v_kind = 'void' and v_type = 'exchange' then v_type := 'refund'; end if;
  if v_type = 'exchange' then
    if ex is null or jsonb_typeof(ex->'lines') is distinct from 'array' or jsonb_array_length(ex->'lines') = 0 then raise exception 'exchange_lines_required'; end if;
    if jsonb_array_length(ex->'lines') > 50 then raise exception 'exchange_too_many_lines'; end if;
    ex_cu := nullif(ex->>'client_uuid','')::uuid;
    if ex_cu is not null and (exists (select 1 from returns where exchange_client_uuid = ex_cu) or exists (select 1 from orders where client_uuid = ex_cu)) then
      raise exception 'exchange_client_uuid_used';
    end if;
  end if;
  select coalesce(sum(line_total),0) into lines_total from order_items where order_id = o.id and not coalesce(is_gift,false);
  ratio := case when lines_total > 0 then o.grand_total / lines_total else 1 end; -- เฉลี่ยส่วนลดท้ายบิล/คูปอง/แต้มลงแต่ละรายการ
  rid := gen_random_uuid();
  insert into returns(id, return_no, client_uuid, order_id, branch_id, shift_id, type, status, reason_code, reason_note, refund_method, refund_amount,
                      requested_by, kind, ow_linked, restock, created_at, exchange_client_uuid, exchange_state)
  values (rid, 'RT-' || to_char(now() at time zone 'Asia/Bangkok','YYMMDD') || '-' || upper(substr(replace(rid::text,'-',''),1,5)),
          (p_payload->>'client_uuid')::uuid, o.id, o.branch_id, nullif(p_payload->>'shift_id','')::uuid, v_type, 'pending_approval',
          left(p_payload->>'reason_code',100), left(p_payload->>'reason_note',1000),
          case when v_kind = 'void' then (select p.method from order_payments p where p.order_id = o.id order by p.amount desc limit 1)
               else nullif(p_payload->>'refund_method','')::payment_method end, 0,
          p_actor, v_kind, exists (select 1 from pos_warehouse_links w where w.branch_id = o.branch_id), true, now(),
          ex_cu, case when v_type = 'exchange' then 'awaiting_sale' else 'none' end);
  for it in select * from order_items where order_id = o.id order by sort_order loop
    if v_kind = 'void' then
      q := it.qty; cond := 'sellable'; sns := null;
    else
      select value into x from jsonb_array_elements(coalesce(p_payload->'items','[]')) where value->>'order_item_id' = it.id::text;
      if x is null then continue; end if;
      q := coalesce((x->>'qty')::numeric, 0); cond := coalesce(x->>'condition','sellable');
      sns := array(select upper(trim(jsonb_array_elements_text(coalesce(x->'serials','[]')))));
      x := null;
    end if;
    if q <= 0 then continue; end if;
    if cond not in ('sellable','defective','opened_box') then raise exception 'return_invalid_condition'; end if;
    select coalesce(sum(ri2.qty),0) into pend from return_items ri2 join returns rr on rr.id = ri2.return_id
     where ri2.order_item_id = it.id and rr.status = 'pending_approval' and rr.id <> rid;
    if q > it.qty - coalesce(it.returned_qty,0) - pend then raise exception 'return_qty_exceeds'; end if;
    -- SN: ครบทั้งบรรทัด = ทุก SN ของบรรทัด · ไม่ครบ = ต้องระบุ และต้องเป็น SN ของบรรทัดนี้
    select array_agg(upper(serial_no)) into sold_sns from order_item_serials where order_item_id = it.id;
    if coalesce(array_length(sold_sns,1),0) > 0 then
      if coalesce(array_length(sns,1),0) = 0 and q = it.qty - coalesce(it.returned_qty,0) then
        sns := array(select s from unnest(sold_sns) s where not exists (select 1 from return_items ri2 join returns rr on rr.id = ri2.return_id
                where ri2.order_item_id = it.id and rr.status in ('pending_approval','completed') and s = any(ri2.serials)));
      end if;
      if coalesce(array_length(sns,1),0) <> q then raise exception 'return_serials_required'; end if;
      if exists (select 1 from unnest(sns) s where not s = any(sold_sns)) then raise exception 'return_serial_not_in_bill'; end if;
      if exists (select 1 from return_items ri2 join returns rr on rr.id = ri2.return_id
                 where ri2.order_item_id = it.id and rr.status in ('pending_approval','completed') and rr.id <> rid and ri2.serials && sns) then
        raise exception 'return_serial_already_returned';
      end if;
    else
      sns := '{}';
    end if;
    line_refund := case when coalesce(it.is_gift,false) then 0 else round(it.line_total / nullif(it.qty,0) * q * ratio, 2) end;
    refund := refund + line_refund;
    insert into return_items(id, return_id, order_item_id, product_id, sku, name, qty, unit_price, line_total, condition, serials)
    values (gen_random_uuid(), rid, it.id, it.product_id, it.sku, it.name, q, it.unit_price, line_refund, cond, coalesce(sns,'{}'));
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'return_no_items'; end if;
  if v_kind = 'void' then refund := o.grand_total; end if;
  -- เพดาน = ยอดบิล − คืนเงินที่เสร็จแล้ว/รออนุมัติ − ลดหนี้ส่วนลด
  refund := greatest(least(refund, pos_cn_capacity(o.id)), 0);

  -- เปลี่ยนสินค้า: ตรวจของใหม่ + บันทึกแผนราย ชิ้น/SN
  if v_type = 'exchange' then
    chk := pos_exchange_check(o.branch_id, ex->'lines');
    select string_agg((c->>'idx') || ':' || (c->>'code'), ',') into v_bad from jsonb_array_elements(chk) c where not (c->>'ok')::boolean;
    if v_bad is not null then raise exception 'exchange_replacement_unavailable: %', v_bad; end if;
    for el in select value from jsonb_array_elements(ex->'lines') loop
      v_seq := v_seq + 1;
      select * into pr from products where id = (el->>'to_product_id')::uuid;
      q := coalesce((el->>'qty')::numeric, 1);
      ri := null;
      if nullif(el->>'from_order_item_id','') is not null then
        select * into ri from return_items where return_id = rid and order_item_id = (el->>'from_order_item_id')::uuid;
        if not found then raise exception 'exchange_from_not_returned'; end if;
      end if;
      v_from_sn := nullif(upper(trim(coalesce(el->>'from_serial',''))),'');
      if v_from_sn is not null and (ri.id is null or not v_from_sn = any(ri.serials)) then raise exception 'exchange_from_serial_invalid'; end if;
      v_unit := round(greatest(coalesce(nullif(el->>'to_unit_price','')::numeric, pr.price), 0), 2);
      insert into return_exchange_lines(return_id, seq, from_order_item_id, from_product_id, from_sku, from_name, from_serial, from_amount,
                                        to_product_id, to_sku, to_name, to_serial, to_unit_price, to_amount, qty, price_diff)
      values (rid, v_seq, ri.order_item_id, ri.product_id, ri.sku, ri.name, v_from_sn,
              case when ri.id is null then 0 else round(ri.line_total / nullif(ri.qty,0) * least(q, ri.qty), 2) end,
              pr.id, pr.sku, pr.name_th, nullif(upper(trim(coalesce(el->>'to_serial',''))),''), v_unit, round(v_unit * q, 2), q,
              round(v_unit * q, 2) - case when ri.id is null then 0 else round(ri.line_total / nullif(ri.qty,0) * least(q, ri.qty), 2) end);
      v_planned := v_planned + round(v_unit * q, 2);
    end loop;
    if (select count(*) from return_exchange_lines where return_id = rid and to_serial is not null)
       <> (select count(distinct to_serial) from return_exchange_lines where return_id = rid and to_serial is not null) then
      raise exception 'exchange_duplicate_serial';
    end if;
  end if;

  update returns set refund_amount = case when v_type = 'claim' and v_kind <> 'void' then 0 else refund end,
                     exchange_planned_total = v_planned where id = rid;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values ('return_request', p_actor, o.branch_id, 'returns', rid, o.order_no, refund,
          jsonb_build_object('kind', v_kind, 'type', v_type, 'exchange_planned', v_planned));
  return jsonb_build_object('return_id', rid, 'return_no', (select return_no from returns where id = rid), 'status', 'pending_approval',
                            'refund_amount', refund, 'items', n, 'exchange_state', case when v_type = 'exchange' then 'awaiting_sale' else 'none' end,
                            'exchange_planned_total', v_planned);
end $$;

-- ---------------------------------------------------------------------
-- อนุมัติ/ปฏิเสธ (ทั้งตัว — แทน 0062) · ผู้เรียกต้องตรวจสิทธิ์ return.approve มาก่อน (API)
--   เพิ่ม: สภาพ opened_box/scrap = พักตรวจ · หมายเหตุสมุดสต๊อกบอก RT/บิลเดิม/เปลี่ยนสินค้า
--          เปลี่ยนสินค้า = ไม่คืนเงินตอนอนุมัติ (เครดิตรอใช้กับบิลใหม่) · ปฏิเสธ = ยกเลิกแผนเปลี่ยน
-- ---------------------------------------------------------------------
create or replace function pos_return_decide(p_return uuid, p_actor uuid, p_approve boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r returns; o orders; ri return_items; s text; v_full boolean; earned int; reversed int; v_rev int := 0;
  v_brand uuid; v_bal int; v_bw int; v_shift uuid; v_jst boolean; v_ex boolean; v_note text;
begin
  perform pos_assert_actor_active(p_actor);
  select * into r from returns where id = p_return for update;
  if not found then raise exception 'return_not_found'; end if;
  if r.status <> 'pending_approval' then return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'status', r.status, 'exchange_state', r.exchange_state, 'replay', true); end if;
  if not pos_work_branch_access(p_actor, r.branch_id) then raise exception 'return_branch_forbidden'; end if;
  v_ex := r.type = 'exchange' and r.kind = 'return';
  if not p_approve then
    update returns set status = 'rejected', approved_by = p_actor, approved_at = now(), decided_note = left(p_note,1000),
           exchange_state = case when v_ex then 'cancelled' else exchange_state end where id = r.id;
    insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
    values ('return_reject', p_actor, r.branch_id, 'returns', r.id, r.return_no, r.refund_amount, jsonb_build_object('note', p_note));
    return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'status', 'rejected');
  end if;
  select * into o from orders where id = r.order_id for update;
  if o.status not in ('completed','partially_refunded') then raise exception 'return_order_not_returnable'; end if;
  -- JST ตัดสต๊อกบิลนี้ไปแล้วจริงไหม: สาขาผูกคลังกลาง + บิลส่งเข้า JST สำเร็จ
  v_jst := r.ow_linked and exists (select 1 from pos_integration_events e where e.event_type = 'sale.committed'
             and e.aggregate_id::text = o.client_uuid::text and e.state = 'delivered');
  v_note := case when r.kind = 'void' then 'ยกเลิกบิล ' else case when v_ex then 'รับคืนเพื่อเปลี่ยนสินค้า ' else 'รับคืนสินค้า ' end end
            || r.return_no || ' (บิล ' || o.order_no || ')';

  for ri in select * from return_items where return_id = r.id loop
    -- กันอนุมัติเกิน (คำขอสองใบอนุมัติพร้อมกัน)
    if ri.qty > (select qty - coalesce(returned_qty,0) from order_items where id = ri.order_item_id) then raise exception 'return_qty_exceeds'; end if;
    update order_items set returned_qty = coalesce(returned_qty,0) + ri.qty where id = ri.order_item_id;
    if not v_jst and ri.product_id is not null then
      perform apply_stock_movement(r.branch_id, ri.product_id, 'return', ri.qty, 'returns', r.id, r.return_no, p_actor, null,
        (select unit_cost from order_items where id = ri.order_item_id),
        v_note || case ri.condition when 'defective' then ' · ชำรุด พักตรวจ' when 'opened_box' then ' · ไม่ครบกล่อง พักตรวจ' when 'scrap' then ' · เสียหาย พักตรวจ' else '' end);
      if ri.condition <> 'sellable' then
        update stock_levels set qty_quarantine = qty_quarantine + ri.qty, updated_at = now() where branch_id = r.branch_id and product_id = ri.product_id;
      end if;
    end if;
    foreach s in array ri.serials loop
      update serials set status = (case when v_jst then 'returned' when ri.condition in ('defective','scrap') then 'defective'
                                        when ri.condition = 'opened_box' then 'returned' else 'in_stock' end)::serial_status,
             branch_id = r.branch_id, sold_order_id = null, sold_at = null, customer_id = null,
             note = 'คืนจากบิล ' || o.order_no || ' (' || r.return_no || ')'
                    || case when v_ex then ' · เปลี่ยนสินค้า' else '' end
                    || case ri.condition when 'defective' then ' · ชำรุด' when 'opened_box' then ' · ไม่ครบกล่อง พักตรวจ' else '' end
                    || case when v_jst then ' · รอรับคืนใน JST' else '' end, updated_at = now()
       where product_id = ri.product_id and upper(serial_no) = s;
    end loop;
  end loop;

  v_full := not exists (select 1 from order_items where order_id = o.id and qty > coalesce(returned_qty,0));
  -- แต้ม: คืนบางส่วน = ตามสัดส่วนแต้มที่บิลนี้ได้จริง · คืนครบ/ยกเลิก = trigger fn_loyalty_order คืนส่วนที่เหลือทั้งหมด
  if not v_full and r.kind = 'return' and o.customer_id is not null and r.refund_amount > 0 and o.grand_total > 0 then
    select coalesce(sum(points_delta) filter (where kind = 'earn'),0), coalesce(-sum(points_delta) filter (where kind = 'return'),0)
      into earned, reversed from loyalty_ledger where order_id = o.id;
    v_rev := least(floor(earned * r.refund_amount / o.grand_total)::int, greatest(earned - reversed, 0));
    if v_rev > 0 then
      v_brand := (select brand_id from branches where id = o.branch_id);
      update customers set points = points - v_rev, updated_at = now() where id = o.customer_id returning points into v_bal;
      if v_brand is not null then
        insert into brand_wallets(customer_id, brand_id, points) values (o.customer_id, v_brand, -v_rev)
        on conflict (customer_id, brand_id) do update set points = brand_wallets.points - v_rev, updated_at = now() returning points into v_bw;
      end if;
      insert into loyalty_ledger(customer_id, brand_id, order_id, branch_id, kind, points_delta, balance_points, note)
      values (o.customer_id, v_brand, o.id, o.branch_id, 'return', -v_rev, coalesce(v_bw, v_bal), 'หักแต้มจากการคืนสินค้า ' || r.return_no);
    end if;
  end if;

  if r.kind = 'void' then
    update orders set status = 'voided', voided_by = p_actor, voided_at = now(), void_reason = coalesce(r.reason_note, r.reason_code) where id = o.id;
  else
    update orders set status = (case when v_full then 'refunded' else 'partially_refunded' end)::order_status where id = o.id;
  end if;
  -- เงินสดคืนออกจากลิ้นชัก (ไม่ใช่การเปลี่ยนสินค้า — เปลี่ยนสินค้าคิดส่วนต่างตอนขายของใหม่ใน pos_exchange_finalize/settle)
  if not v_ex and r.refund_method = 'cash' and r.refund_amount > 0 then
    v_shift := coalesce(r.shift_id, (select id from shifts where branch_id = r.branch_id and status = 'open' order by opened_at desc limit 1));
    if v_shift is not null and exists (select 1 from shifts where id = v_shift and status = 'open')
       and not (r.kind = 'void' and o.shift_id is not distinct from v_shift) then
      insert into cash_movements(shift_id, branch_id, type, amount, reason, employee_id, approved_by)
      values (v_shift, r.branch_id, 'cash_out', r.refund_amount, 'คืนเงินลูกค้า ' || r.return_no || ' (บิล ' || o.order_no || ')', r.requested_by, p_actor);
    end if;
  end if;
  if r.kind = 'void' then
    update shifts set total_sales = total_sales - o.grand_total, total_orders = greatest(total_orders - 1, 0) where id = o.shift_id;
  end if;

  update returns set status = 'completed', approved_by = p_actor, approved_at = now(), completed_at = now(), decided_note = left(p_note,1000),
         ow_linked = v_jst, jst_state = case when v_jst then 'pending' else 'not_needed' end, points_reversed = v_rev
   where id = r.id;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values (case when r.kind = 'void' then 'void' else 'return_complete' end, p_actor, r.branch_id, 'returns', r.id, r.return_no, r.refund_amount,
          jsonb_build_object('order_no', o.order_no, 'ow_linked', v_jst, 'points_reversed', v_rev, 'note', p_note, 'exchange', v_ex));
  return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'status', 'completed', 'ow_linked', v_jst, 'refund_amount', r.refund_amount,
                            'order_status', case when r.kind = 'void' then 'voided' when v_full then 'refunded' else 'partially_refunded' end,
                            'points_reversed', v_rev, 'exchange_state', r.exchange_state);
end $$;

-- ---------------------------------------------------------------------
-- ผูกใบเปลี่ยนสินค้ากับการจอง Checkout ของบิลใหม่ + ใส่ "เครดิตจากการคืน" เป็นรายการรับชำระที่บันทึกแล้ว
--   เรียกหลังจองสำเร็จ · เรียกซ้ำได้ · ย้ายไปการจองใหม่ได้ (เช่นแก้ตะกร้า) ถ้าการจองเดิมยังไม่มีเงินจริงบันทึกไว้
-- ---------------------------------------------------------------------
create or replace function pos_exchange_attach(p_actor uuid, p_return uuid, p_hold uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h pos_checkout_holds; old pos_checkout_holds; r returns; v_credit numeric; v_pay jsonb; v_list jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into h from pos_checkout_holds where id = p_hold;
  if not found or h.actor_id <> p_actor then raise exception 'checkout_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:' || h.branch_id::text, 0));
  select * into h from pos_checkout_holds where id = p_hold for update;
  if h.status <> 'active' then raise exception 'checkout_not_active'; end if;
  select * into r from returns where id = p_return for update;
  if not found then raise exception 'return_not_found'; end if;
  if r.type <> 'exchange' or r.kind <> 'return' then raise exception 'exchange_not_exchange'; end if;
  if r.status = 'pending_approval' then raise exception 'exchange_pending_approval'; end if;
  if r.status <> 'completed' then raise exception 'exchange_not_approved'; end if;
  if r.exchange_state <> 'awaiting_sale' then raise exception 'exchange_already_settled'; end if;
  if r.branch_id <> h.branch_id then raise exception 'exchange_branch_mismatch'; end if;
  if not pos_work_branch_access(p_actor, r.branch_id) then raise exception 'return_branch_forbidden'; end if;
  -- ย้ายจากการจองเดิม: ต้องไม่มีเงินจริงบันทึกไว้ในการจองเดิม แล้วเอาเครดิตออกจากการจองเดิม
  if r.exchange_client_uuid is not null and r.exchange_client_uuid <> p_hold then
    select * into old from pos_checkout_holds where id = r.exchange_client_uuid for update;
    if found then
      if old.status = 'committed' then raise exception 'exchange_already_settled'; end if;
      if exists (select 1 from jsonb_array_elements(old.recorded_payments) p where p->>'method' <> 'exchange_credit') and old.status = 'active' then
        raise exception 'exchange_other_checkout_has_payment';
      end if;
      update pos_checkout_holds set recorded_payments = coalesce((select jsonb_agg(p) from jsonb_array_elements(old.recorded_payments) p where p->>'method' <> 'exchange_credit'), '[]'::jsonb)
       where id = old.id;
    end if;
  end if;
  update returns set exchange_client_uuid = p_hold where id = r.id;
  v_credit := least(r.refund_amount, (h.quote->>'grand_total')::numeric);
  v_list := coalesce((select jsonb_agg(p) from jsonb_array_elements(h.recorded_payments) p where p->>'method' <> 'exchange_credit'), '[]'::jsonb);
  if v_credit > 0 then
    if v_credit + coalesce((select sum((p->>'amount')::numeric) from jsonb_array_elements(v_list) p), 0) > (h.quote->>'grand_total')::numeric then
      raise exception 'exchange_credit_exceeds_remaining';
    end if;
    v_pay := jsonb_build_object('method', 'exchange_credit', 'amount', v_credit, 'reference_no', r.return_no);
    v_list := jsonb_build_array(v_pay) || v_list;
  end if;
  update pos_checkout_holds set recorded_payments = v_list where id = h.id;
  return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'credit', v_credit, 'refund_amount', r.refund_amount,
                            'refund_back', greatest(r.refund_amount - v_credit, 0), 'payments', v_list);
end $$;

-- ---------------------------------------------------------------------
-- หลังออกบิลใหม่ (เรียกจาก pos_commit_checkout_financial ในทรานแซกชันเดียวกัน)
-- ---------------------------------------------------------------------
create or replace function pos_exchange_finalize(p_return uuid, p_order uuid, p_actor uuid, p_credit numeric)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r returns; o orders; old_o orders; l return_exchange_lines; v_item uuid; v_sn text; v_refund numeric; v_shift uuid; v_ratio numeric; v_lines numeric;
  oi order_items; v_seq int;
begin
  select * into r from returns where id = p_return for update;
  if not found then raise exception 'return_not_found'; end if;
  if r.exchange_state = 'sold' and r.exchange_order_id = p_order then return jsonb_build_object('return_id', r.id, 'replay', true); end if;
  if r.exchange_state <> 'awaiting_sale' then raise exception 'exchange_already_settled'; end if;
  select * into o from orders where id = p_order;
  select * into old_o from orders where id = r.order_id;
  v_refund := greatest(r.refund_amount - coalesce(p_credit,0), 0);
  update orders set exchange_of_return = r.id where id = o.id;
  update returns set exchange_order_id = o.id, exchange_state = 'sold', exchange_credit = coalesce(p_credit,0),
         exchange_collect = greatest(o.grand_total - coalesce(p_credit,0), 0), exchange_refund = v_refund, exchange_done_at = now()
   where id = r.id;
  -- ส่วนต่างที่ต้องทอน (ของใหม่ถูกกว่า) — เงินสดออกจากลิ้นชักกะที่เปิดอยู่
  if v_refund > 0 and r.refund_method = 'cash' then
    v_shift := coalesce(o.shift_id, (select id from shifts where branch_id = r.branch_id and status = 'open' order by opened_at desc limit 1));
    if v_shift is not null and exists (select 1 from shifts where id = v_shift and status = 'open') then
      insert into cash_movements(shift_id, branch_id, type, amount, reason, employee_id, approved_by)
      values (v_shift, r.branch_id, 'cash_out', v_refund, 'ทอนส่วนต่างเปลี่ยนสินค้า ' || r.return_no || ' (บิลใหม่ ' || o.order_no || ')', p_actor, r.approved_by);
    end if;
  end if;
  -- ยอดจริงในบิลใหม่หลังส่วนลดท้ายบิล
  select coalesce(sum(line_total),0) into v_lines from order_items where order_id = o.id and not coalesce(is_gift,false);
  v_ratio := case when v_lines > 0 then o.grand_total / v_lines else 1 end;
  -- จับคู่แผน ↔ บรรทัดที่ขายจริง (สินค้าเดียวกัน · SN ที่สแกนไว้ก่อน)
  for l in select * from return_exchange_lines where return_id = r.id order by seq loop
    select oi2.id into v_item from order_items oi2
     where oi2.order_id = o.id and oi2.product_id = l.to_product_id
       and oi2.qty > coalesce((select sum(x.qty) from return_exchange_lines x where x.to_order_item_id = oi2.id), 0)
     order by (l.to_serial is not null and exists (select 1 from order_item_serials s where s.order_item_id = oi2.id and upper(s.serial_no) = l.to_serial)) desc,
              coalesce(oi2.is_gift,false), oi2.sort_order
     limit 1;
    if v_item is null then continue; end if;
    select * into oi from order_items where id = v_item;
    v_sn := case when l.to_serial is not null and exists (select 1 from order_item_serials s where s.order_item_id = v_item and upper(s.serial_no) = l.to_serial) then l.to_serial
                 else (select upper(s.serial_no) from order_item_serials s where s.order_item_id = v_item
                         and not exists (select 1 from return_exchange_lines x where x.return_id = r.id and x.sold_serial = upper(s.serial_no))
                       order by s.serial_no limit 1) end;
    update return_exchange_lines set to_order_item_id = v_item, sold_serial = v_sn,
           sold_amount = case when coalesce(oi.is_gift,false) then 0 else round(oi.line_total / nullif(oi.qty,0) * l.qty * v_ratio, 2) end,
           price_diff = case when coalesce(oi.is_gift,false) then 0 else round(oi.line_total / nullif(oi.qty,0) * l.qty * v_ratio, 2) end - l.from_amount
     where id = l.id;
    v_item := null;
  end loop;
  -- ของที่ขายเพิ่มนอกแผน (เช่นเปลี่ยนใจหยิบอีกชิ้น) → บันทึกเป็นบรรทัด "ไป" ที่ไม่มี "จาก"
  select coalesce(max(seq),0) into v_seq from return_exchange_lines where return_id = r.id;
  for oi in select * from order_items x where x.order_id = o.id
              and x.qty > coalesce((select sum(y.qty) from return_exchange_lines y where y.to_order_item_id = x.id), 0) order by x.sort_order loop
    v_seq := v_seq + 1;
    insert into return_exchange_lines(return_id, seq, to_product_id, to_sku, to_name, to_unit_price, to_amount, qty, to_order_item_id, sold_serial, sold_amount, price_diff)
    values (r.id, v_seq, oi.product_id, oi.sku, oi.name, oi.unit_price,
            round(oi.unit_price * (oi.qty - coalesce((select sum(y.qty) from return_exchange_lines y where y.to_order_item_id = oi.id), 0)), 2),
            oi.qty - coalesce((select sum(y.qty) from return_exchange_lines y where y.to_order_item_id = oi.id), 0), oi.id,
            (select upper(s.serial_no) from order_item_serials s where s.order_item_id = oi.id
               and not exists (select 1 from return_exchange_lines x where x.return_id = r.id and x.sold_serial = upper(s.serial_no)) order by s.serial_no limit 1),
            case when coalesce(oi.is_gift,false) then 0 else round(oi.line_total * v_ratio, 2) end,
            case when coalesce(oi.is_gift,false) then 0 else round(oi.line_total * v_ratio, 2) end);
  end loop;
  -- ทะเบียน SN: ตัวใหม่บอกว่าเปลี่ยนแทนตัวไหน · ตัวเดิมบอกว่าเปลี่ยนเป็นตัวไหน
  update serials s set note = left('ขายเปลี่ยนสินค้า ' || r.return_no || ' (บิลใหม่ ' || o.order_no || ')'
                         || coalesce(' แทน SN ' || l2.from_serial, '') || ' จากบิล ' || old_o.order_no, 500), updated_at = now()
    from return_exchange_lines l2
   where l2.return_id = r.id and l2.sold_serial is not null and upper(s.serial_no) = l2.sold_serial and s.product_id = l2.to_product_id;
  update serials s set note = left(coalesce(s.note || ' · ', '') || 'เปลี่ยนเป็น SN ' || l2.sold_serial || ' (บิล ' || o.order_no || ')', 500), updated_at = now()
    from return_exchange_lines l2
   where l2.return_id = r.id and l2.from_serial is not null and l2.sold_serial is not null and upper(s.serial_no) = l2.from_serial and s.product_id = l2.from_product_id;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values ('exchange_complete', p_actor, r.branch_id, 'returns', r.id, r.return_no, o.grand_total,
          jsonb_build_object('order_no', old_o.order_no, 'new_order_no', o.order_no, 'credit', p_credit, 'collect', greatest(o.grand_total - coalesce(p_credit,0), 0), 'refund_back', v_refund));
  return jsonb_build_object('return_id', r.id, 'new_order_id', o.id, 'credit', p_credit, 'refund_back', v_refund);
end $$;

-- ---------------------------------------------------------------------
-- ลูกค้าไม่เอาของใหม่ → คืนเงินเต็มมูลค่าแทน (ใบเปลี่ยนที่อนุมัติแล้ว ยังไม่ได้ขาย)
-- ---------------------------------------------------------------------
create or replace function pos_exchange_settle(p_actor uuid, p_return uuid, p_method text, p_note text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r returns; o orders; h pos_checkout_holds; v_shift uuid;
begin
  perform pos_assert_actor_active(p_actor);
  select * into r from returns where id = p_return for update;
  if not found then raise exception 'return_not_found'; end if;
  if not pos_work_branch_access(p_actor, r.branch_id) then raise exception 'return_branch_forbidden'; end if;
  if r.exchange_state = 'refunded' then return jsonb_build_object('return_id', r.id, 'replay', true); end if;
  if r.type <> 'exchange' or r.status <> 'completed' or r.exchange_state <> 'awaiting_sale' then raise exception 'exchange_not_settleable'; end if;
  if p_method not in ('cash','bank_transfer','qr_promptpay','credit_card','debit_card','edc') then raise exception 'exchange_refund_method'; end if;
  if r.exchange_client_uuid is not null then
    select * into h from pos_checkout_holds where id = r.exchange_client_uuid for update;
    if found and h.status = 'committed' then raise exception 'exchange_already_settled'; end if;
    if found and h.status = 'active' and exists (select 1 from jsonb_array_elements(h.recorded_payments) p where p->>'method' <> 'exchange_credit') then
      raise exception 'exchange_other_checkout_has_payment';
    end if;
    if found and h.status = 'active' then
      update pos_checkout_holds set recorded_payments = '[]'::jsonb, status = 'released' where id = h.id;
    end if;
  end if;
  select * into o from orders where id = r.order_id;
  update returns set exchange_state = 'refunded', exchange_refund = refund_amount, exchange_done_at = now(), refund_method = p_method::payment_method,
         decided_note = left(coalesce(decided_note || ' · ', '') || coalesce(p_note, 'ลูกค้าไม่รับของใหม่ — คืนเงินแทน'), 1000)
   where id = r.id;
  if p_method = 'cash' and r.refund_amount > 0 then
    v_shift := (select id from shifts where branch_id = r.branch_id and status = 'open' order by opened_at desc limit 1);
    if v_shift is not null then
      insert into cash_movements(shift_id, branch_id, type, amount, reason, employee_id, approved_by)
      values (v_shift, r.branch_id, 'cash_out', r.refund_amount, 'คืนเงินแทนการเปลี่ยนสินค้า ' || r.return_no || ' (บิล ' || o.order_no || ')', p_actor, p_actor);
    end if;
  end if;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values ('exchange_refund_instead', p_actor, r.branch_id, 'returns', r.id, r.return_no, r.refund_amount, jsonb_build_object('method', p_method, 'note', p_note));
  return jsonb_build_object('return_id', r.id, 'exchange_state', 'refunded', 'refund_amount', r.refund_amount);
end $$;

-- ---------------------------------------------------------------------
-- Checkout กลาง: ยืนยันการขาย (ทั้งตัว) — รับ exchange_credit ที่ระบบใส่ให้ + ปิดใบเปลี่ยนในทรานแซกชันเดียวกัน
-- ---------------------------------------------------------------------
create or replace function pos_commit_checkout_financial(p_id uuid, p_actor uuid, p_payments jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h pos_checkout_holds; payload jsonb; res jsonb; paid numeric; v_credit numeric; r returns; v_order uuid;
begin
 perform pos_assert_actor_active(p_actor);
 select * into h from pos_checkout_holds where id=p_id;
 if not found or h.actor_id<>p_actor then raise exception 'checkout_not_found'; end if;
 perform pg_advisory_xact_lock(hashtextextended('checkout:'||h.branch_id::text,0));
 select * into h from pos_checkout_holds where id=p_id for update;
 if h.status='committed' then return h.result; end if;
 if h.status<>'active' or h.expires_at<=now() then raise exception 'checkout_expired_requires_review'; end if;
 if jsonb_array_length(p_payments)=0 or exists(select 1 from jsonb_array_elements(p_payments) p where p->>'method' not in ('credit_card','debit_card','edc','installment','bank_transfer','qr_promptpay','exchange_credit') or (p->>'amount')::numeric<=0) then raise exception 'invalid_payments'; end if;
 select sum((p->>'amount')::numeric) into paid from jsonb_array_elements(p_payments) p;
 if paid<>(h.quote->>'grand_total')::numeric then raise exception 'payment_total_mismatch'; end if;
 if h.recorded_payments<>p_payments then raise exception 'recorded_payment_mismatch';end if;
 -- เครดิตจากการคืน: ต้องเป็นใบเปลี่ยนสินค้าที่ผูกกับ checkout นี้ อนุมัติแล้ว ยังไม่ใช้ · อ้างอิงเลข RT ตรง · ไม่เกินมูลค่าคืน
 select coalesce(sum((p->>'amount')::numeric),0) into v_credit from jsonb_array_elements(p_payments) p where p->>'method'='exchange_credit';
 select * into r from returns where exchange_client_uuid = h.id for update;
 if found then
   if r.status <> 'completed' then raise exception 'exchange_pending_approval'; end if;
   if r.exchange_state <> 'awaiting_sale' or r.branch_id <> h.branch_id then raise exception 'exchange_credit_invalid'; end if;
   if v_credit > r.refund_amount or exists (select 1 from jsonb_array_elements(p_payments) p where p->>'method'='exchange_credit' and p->>'reference_no' is distinct from r.return_no) then
     raise exception 'exchange_credit_invalid';
   end if;
 elsif v_credit > 0 then
   raise exception 'exchange_credit_invalid';
 end if;
 -- Revalidate stock and SN at commit; do not trust a stale browser or an expired reservation.
 perform pos_reserve_checkout(h.id,h.actor_id,h.branch_id,h.quote);
 payload:=h.quote||jsonb_build_object('payments',p_payments,'paid_total',paid,'change_amount',0,'cashier_id',p_actor,'client_uuid',h.id,'branch_id',h.branch_id);
 res:=pos_create_order_internal(payload);
 update orders set gross_profit=grand_total-vat_amount-cost_total where client_uuid=h.id;
 if r.id is not null then
   select id into v_order from orders where client_uuid = h.id;
   perform pos_exchange_finalize(r.id, v_order, p_actor, v_credit);
   res := res || jsonb_build_object('exchange_return_no', r.return_no, 'exchange_credit', v_credit, 'exchange_refund_back', greatest(r.refund_amount - v_credit, 0));
 end if;
 update pos_checkout_holds set status='committed',result=res where id=h.id;
 return res;
end $$;

-- ปลดการจอง (ทั้งตัว): การจองที่มีแค่เครดิตจากการคืน (ไม่มีเงินจริง) ปลดได้ — เครดิตกลับไปรอใช้ที่ใบเปลี่ยน
create or replace function pos_release_checkout(p_id uuid, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h pos_checkout_holds;
begin
 perform pos_assert_actor_active(p_actor);
 select * into h from pos_checkout_holds where id=p_id;
 if not found or h.actor_id<>p_actor then raise exception 'checkout_not_found';end if;
 perform pg_advisory_xact_lock(hashtextextended('checkout:'||h.branch_id::text,0));
 select * into h from pos_checkout_holds where id=p_id for update;
 if h.status='committed' then raise exception 'checkout_already_committed_do_not_release';end if;
 if exists (select 1 from jsonb_array_elements(h.recorded_payments) p where p->>'method' <> 'exchange_credit') then raise exception 'checkout_has_recorded_payment_requires_review';end if;
 update pos_checkout_holds set status='released', recorded_payments='[]'::jsonb where id=p_id;
 return jsonb_build_object('released',true);
end $$;

-- ---------------------------------------------------------------------
-- ค้นบิลเดิม (ทั้งตัว): คืนแล้ว = เฉพาะใบที่เสร็จ (เดิมนับใบที่ถูกปฏิเสธด้วย) · รออนุมัติแยก · ตามบรรทัดจริง (ไม่ใช่ SKU รวม)
-- ---------------------------------------------------------------------
create or replace function pos_lookup_order(p_order_no text)
returns json language sql security definer set search_path = public, extensions as $$
  select (
    select json_build_object(
      'id', o.id, 'order_no', o.order_no, 'client_uuid', o.client_uuid, 'branch_id', o.branch_id,
      'grand_total', o.grand_total, 'subtotal', o.subtotal, 'discount_total', o.discount_total,
      'customer_id', o.customer_id, 'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
      'status', o.status, 'channel', o.channel, 'created_at', o.created_at, 'exchange_of_return', o.exchange_of_return,
      'items', coalesce((
        select json_agg(json_build_object(
          'id', oi.id, 'product_id', oi.product_id, 'sku', oi.sku, 'name', oi.name,
          'kind', oi.kind, 'qty', oi.qty, 'unit_price', oi.unit_price, 'line_total', oi.line_total,
          'unit_cost', oi.unit_cost, 'is_gift', oi.is_gift, 'gift_campaign_id', oi.gift_campaign_id,
          'returned_qty', coalesce(oi.returned_qty, 0),
          'pending_qty', coalesce((select sum(ri.qty) from return_items ri join returns r on r.id = ri.return_id
                                   where ri.order_item_id = oi.id and r.status = 'pending_approval'), 0),
          'returned_serials', coalesce((select json_agg(distinct s) from return_items ri join returns r on r.id = ri.return_id, unnest(ri.serials) s
                                   where ri.order_item_id = oi.id and r.status in ('pending_approval','completed')), '[]'::json),
          'serials', coalesce((select json_agg(s.serial_no) from order_item_serials s where s.order_item_id = oi.id), '[]'::json)
        ) order by oi.sort_order) from order_items oi where oi.order_id = o.id), '[]'::json)
    )
    from orders o where o.order_no = btrim(p_order_no) limit 1
  );
$$;

-- ---------------------------------------------------------------------
-- สมุดสต๊อก (ทั้งตัว — แทน 0135): บรรทัดขายของบิลที่เป็นการเปลี่ยนสินค้า แสดง RT/บิลเดิม · ค้น RT ได้
-- ---------------------------------------------------------------------
create or replace function pos_stock_ledger(p_branches uuid[], p_product uuid, p_types text[], p_from timestamptz, p_to timestamptz, p_q text, p_limit int, p_offset int)
returns table(id uuid, occurred_at timestamptz, branch_id uuid, product_id uuid, sku text, name text, type text, qty_delta numeric, balance_after numeric,
  ref_table text, ref_no text, employee_id uuid, note text, backfill boolean, total bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  with h as (
    select v.*, sl.qty_on_hand - coalesce(sum(v.qty_delta) over (partition by v.branch_id, v.product_id order by v.occurred_at desc, v.id desc
             rows between unbounded preceding and 1 preceding), 0) bal
    from v_stock_history v join stock_levels sl on sl.branch_id = v.branch_id and sl.product_id = v.product_id
    where (p_branches is null or v.branch_id = any(p_branches)) and (p_product is null or v.product_id = p_product)
  ), f as (
    select h.*, p.sku, p.name_th from h join products p on p.id = h.product_id
    where (p_types is null or h.type = any(p_types)) and (p_from is null or h.occurred_at >= p_from) and (p_to is null or h.occurred_at < p_to)
      and (coalesce(p_q, '') = '' or p.sku ilike '%' || p_q || '%' or p.name_th ilike '%' || p_q || '%' or coalesce(h.ref_no, '') ilike '%' || p_q || '%'
           or coalesce(h.note, '') ilike '%' || p_q || '%')
  ), pg as (
    select f.*, count(*) over () tot from f order by f.occurred_at desc, f.id desc
    limit greatest(1, least(coalesce(p_limit, 200), 2000)) offset greatest(0, coalesce(p_offset, 0))
  )
  -- บรรทัดขายของบิลที่เป็นการเปลี่ยนสินค้า → ต่อท้ายหมายเหตุด้วย RT/บิลเดิม (คิดเฉพาะแถวในหน้าที่แสดง)
  select pg.id, pg.occurred_at, pg.branch_id, pg.product_id, pg.sku, pg.name_th, pg.type, pg.qty_delta, pg.bal, pg.ref_table, pg.ref_no, pg.employee_id,
         case when xo.n is null then pg.note else coalesce(pg.note || ' · ', '') || xo.n end, pg.backfill, pg.tot
  from pg left join lateral (
    select 'ขายเปลี่ยนสินค้าจาก ' || r.return_no || ' (บิลเดิม ' || oo.order_no || ')' n
      from orders o2 join returns r on r.id = o2.exchange_of_return join orders oo on oo.id = r.order_id
     where pg.ref_table = 'orders' and o2.order_no = pg.ref_no limit 1) xo on true
  order by pg.occurred_at desc, pg.id desc
$$;

-- ---------------------------------------------------------------------
-- รายงานคืน/เปลี่ยน (หลังบ้าน) — ใบคืนในช่วง + ยอดขายช่วงเดียวกัน (ไว้คิดอัตราคืน) · API ตัดสาขา/แบรนด์ตามสิทธิ์อีกชั้น
-- ---------------------------------------------------------------------
create or replace function pos_returns_report(p_from timestamptz, p_to timestamptz, p_branches uuid[])
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'return_no', r.return_no, 'kind', r.kind, 'type', r.type, 'status', r.status, 'created_at', r.created_at,
        'approved_at', r.approved_at, 'branch_id', r.branch_id, 'brand_id', b.brand_id, 'reason_code', r.reason_code, 'reason_note', r.reason_note,
        'refund_method', r.refund_method, 'refund_amount', r.refund_amount, 'requested_by', r.requested_by, 'approved_by', r.approved_by,
        'decided_note', r.decided_note, 'jst_state', r.jst_state, 'ow_linked', r.ow_linked, 'points_reversed', r.points_reversed,
        'exchange_state', r.exchange_state, 'exchange_planned_total', r.exchange_planned_total, 'exchange_credit', r.exchange_credit,
        'exchange_collect', r.exchange_collect, 'exchange_refund', r.exchange_refund,
        'order', jsonb_build_object('id', o.id, 'order_no', o.order_no, 'client_uuid', o.client_uuid, 'created_at', o.created_at, 'grand_total', o.grand_total,
                                    'customer_name', o.customer_name),
        'new_order', case when no.id is null then null else jsonb_build_object('id', no.id, 'order_no', no.order_no, 'client_uuid', no.client_uuid, 'grand_total', no.grand_total) end,
        'cn_no', (select cn.cn_no from credit_notes cn where cn.return_id = r.id limit 1),
        'photos', (select count(*) from return_photos ph where ph.return_id = r.id),
        'items', coalesce((select jsonb_agg(jsonb_build_object('order_item_id', ri.order_item_id, 'product_id', ri.product_id, 'sku', ri.sku, 'name', ri.name, 'qty', ri.qty,
                    'line_total', ri.line_total, 'condition', ri.condition, 'serials', ri.serials, 'brand_id', p.brand_id) order by ri.sku)
                  from return_items ri left join products p on p.id = ri.product_id where ri.return_id = r.id), '[]'::jsonb),
        'exchange', coalesce((select jsonb_agg(to_jsonb(l) - 'return_id' - 'created_at' order by l.seq) from return_exchange_lines l where l.return_id = r.id), '[]'::jsonb)
      ) order by r.created_at desc)
      from returns r join branches b on b.id = r.branch_id left join orders o on o.id = r.order_id left join orders no on no.id = r.exchange_order_id
      where r.created_at >= p_from and r.created_at < p_to and (p_branches is null or r.branch_id = any(p_branches))
         or (r.status = 'pending_approval' and (p_branches is null or r.branch_id = any(p_branches)))
    ), '[]'::jsonb),
    'sold', coalesce((
      select jsonb_agg(jsonb_build_object('branch_id', s.branch_id, 'brand_id', s.brand_id, 'sku', s.sku, 'product_id', s.product_id, 'units', s.units, 'bills', s.bills))
      from (select o.branch_id, coalesce(p.brand_id, b.brand_id) brand_id, oi.sku, oi.product_id, sum(oi.qty) units, count(distinct o.id) bills
              from orders o join order_items oi on oi.order_id = o.id join branches b on b.id = o.branch_id left join products p on p.id = oi.product_id
             where o.status in ('completed','partially_refunded','refunded') and o.created_at >= p_from and o.created_at < p_to
               and (p_branches is null or o.branch_id = any(p_branches)) and not coalesce(oi.is_gift, false)
             group by 1, 2, 3, 4) s
    ), '[]'::jsonb),
    'bills', (select count(*) from orders o where o.status in ('completed','partially_refunded','refunded') and o.created_at >= p_from and o.created_at < p_to
               and (p_branches is null or o.branch_id = any(p_branches)))
  )
$$;

-- เหตุการณ์คืน/เปลี่ยนของ SN (ไทม์ไลน์ SN หลังบ้าน)
create or replace function pos_serial_return_events(p_sn text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(e order by e->>'at'), '[]'::jsonb) from (
    select jsonb_build_object('kind', case when r.type = 'exchange' then 'exchange_out' else 'cust_return' end, 'at', coalesce(r.approved_at, r.created_at),
      'branch_id', r.branch_id, 'return_no', r.return_no, 'status', r.status, 'order_no', o.order_no, 'condition', ri.condition,
      'to_serial', (select coalesce(l.sold_serial, l.to_serial) from return_exchange_lines l where l.return_id = r.id and l.from_serial = upper(trim(p_sn)) limit 1),
      'new_order_no', no.order_no, 'actor', coalesce(r.approved_by, r.requested_by)) e
    from return_items ri join returns r on r.id = ri.return_id join orders o on o.id = r.order_id left join orders no on no.id = r.exchange_order_id
    where upper(trim(p_sn)) = any(ri.serials) and r.status <> 'rejected'
    union all
    select jsonb_build_object('kind', 'exchange_in', 'at', coalesce(r.exchange_done_at, r.approved_at, r.created_at), 'branch_id', r.branch_id, 'return_no', r.return_no,
      'status', r.exchange_state, 'order_no', o.order_no, 'from_serial', l.from_serial, 'new_order_no', no.order_no, 'actor', r.approved_by) e
    from return_exchange_lines l join returns r on r.id = l.return_id join orders o on o.id = r.order_id left join orders no on no.id = r.exchange_order_id
    where coalesce(l.sold_serial, l.to_serial) = upper(trim(p_sn)) and r.status <> 'rejected'
  ) q
$$;

revoke all on function pos_exchange_check(uuid, jsonb, uuid), pos_return_request(uuid, jsonb), pos_return_decide(uuid, uuid, boolean, text),
  pos_exchange_attach(uuid, uuid, uuid), pos_exchange_finalize(uuid, uuid, uuid, numeric), pos_exchange_settle(uuid, uuid, text, text),
  pos_commit_checkout_financial(uuid, uuid, jsonb), pos_release_checkout(uuid, uuid), pos_returns_report(timestamptz, timestamptz, uuid[]),
  pos_serial_return_events(text) from public, anon, authenticated;
grant execute on function pos_exchange_check(uuid, jsonb, uuid), pos_return_request(uuid, jsonb), pos_return_decide(uuid, uuid, boolean, text),
  pos_exchange_attach(uuid, uuid, uuid), pos_exchange_settle(uuid, uuid, text, text), pos_returns_report(timestamptz, timestamptz, uuid[]),
  pos_serial_return_events(text) to service_role;
