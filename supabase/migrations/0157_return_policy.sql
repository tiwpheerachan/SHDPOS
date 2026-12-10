-- =====================================================================
-- 0157 นโยบายรับคืนรายแบรนด์ + เปลี่ยนสินค้าไม่ต้องรอ + งานเอกสารหลังบ้าน (OA/CN ทางบัญชี)
--   return_policies : ต่อแบรนด์ (แถว brand_id = null = ค่าเริ่มต้นทุกแบรนด์) — จำนวนวันที่รับ คืนเงิน / เปลี่ยน / เคลม
--                     + ปรับรายหมวด (category_overrides) · เกินกำหนด = ห้าม (block) หรือ ต้องอนุมัติ+เหตุผล (approval)
--                     + ต้องอนุมัติไหมต่อการกระทำ (ค่าเริ่มต้น: คืนเงิน = ต้อง · เปลี่ยน = ไม่ต้อง · เคลม = ไม่ต้อง) · ข้อความถึงพนักงาน
--   pos_return_request (ทั้งตัว): นับวันจากวันขายจริง (เวลาไทย) → ตรวจนโยบายรายชิ้น · เกิน+block = ปฏิเสธ · เกิน+approval = ต้องมีเหตุผล
--                     บันทึก purchase_days / over_window / needs_approval · เปลี่ยนสินค้า → paperwork_state = pending (รอเอกสาร OA/CN)
--                     ไม่ต้องอนุมัติ (needs_approval = false) → API อนุมัติทันทีในนามผู้ทำรายการ (เปลี่ยนสินค้าสแกนของใหม่ออกได้เลย)
--   งานเอกสารหลังบ้าน: oa_no · ext_cn_no (ใบลดหนี้ที่บัญชีออกนอกระบบ) · ออกเอกสารแล้ว — ใบลดหนี้ในระบบยังออกเหมือนเดิม (= ใบลดหนี้ภายใน อ้างอิง)
-- =====================================================================
create table if not exists return_policies (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references brands(id) on delete cascade,
  refund_days int not null default 7 check (refund_days between 0 and 3650),
  exchange_days int not null default 14 check (exchange_days between 0 and 3650),
  claim_days int not null default 365 check (claim_days between 0 and 3650),
  over_window text not null default 'approval' check (over_window in ('block','approval')),
  approve_refund boolean not null default true,
  approve_exchange boolean not null default false,
  approve_claim boolean not null default false,
  category_overrides jsonb not null default '{}'::jsonb,
  note text,
  updated_by uuid references employees(id),
  updated_at timestamptz not null default now()
);
create unique index if not exists return_policies_brand_once on return_policies(coalesce(brand_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table return_policies enable row level security;
revoke all on return_policies from anon, authenticated;
insert into return_policies(brand_id, note) select null, 'ค่าเริ่มต้นทุกแบรนด์'
 where not exists (select 1 from return_policies where brand_id is null);

alter table returns add column if not exists purchase_days int;
alter table returns add column if not exists over_window boolean not null default false;
alter table returns add column if not exists over_window_limit int;
alter table returns add column if not exists over_window_reason text;
alter table returns add column if not exists needs_approval boolean not null default true;
alter table returns add column if not exists paperwork_state text not null default 'none';
alter table returns add column if not exists oa_no text;
alter table returns add column if not exists ext_cn_no text;
alter table returns add column if not exists paperwork_by uuid references employees(id);
alter table returns add column if not exists paperwork_at timestamptz;
do $$ begin
  alter table returns add constraint returns_paperwork_state_chk check (paperwork_state in ('none','pending','done'));
exception when duplicate_object then null; end $$;
create index if not exists returns_paperwork_pending on returns(created_at desc) where paperwork_state = 'pending';

-- ---------------------------------------------------------------------
-- นโยบายที่มีผลกับสินค้า 1 ตัวในสาขา: แบรนด์สินค้า (ไม่มี → แบรนด์สาขา) → ไม่มีแถว = ค่าเริ่มต้น → ปรับรายหมวด
-- ---------------------------------------------------------------------
create or replace function pos_return_policy_for(p_branch uuid, p_product uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_brand uuid; v_cat uuid; pol return_policies; ov jsonb; out jsonb;
begin
  select brand_id, category_id into v_brand, v_cat from products where id = p_product;
  v_brand := coalesce(v_brand, (select brand_id from branches where id = p_branch));
  select * into pol from return_policies where brand_id = v_brand;
  if not found then select * into pol from return_policies where brand_id is null; end if;
  out := jsonb_build_object('brand_id', v_brand, 'source', case when pol.brand_id is not null then 'brand' when pol.id is not null then 'default' else 'builtin' end,
    'refund_days', coalesce(pol.refund_days, 7), 'exchange_days', coalesce(pol.exchange_days, 14), 'claim_days', coalesce(pol.claim_days, 365),
    'over_window', coalesce(pol.over_window, 'approval'), 'approve_refund', coalesce(pol.approve_refund, true),
    'approve_exchange', coalesce(pol.approve_exchange, false), 'approve_claim', coalesce(pol.approve_claim, false), 'note', pol.note);
  ov := case when v_cat is null then null else pol.category_overrides -> v_cat::text end;
  if ov is not null and jsonb_typeof(ov) = 'object' then
    out := out || jsonb_strip_nulls(jsonb_build_object('refund_days', (ov->>'refund_days')::int, 'exchange_days', (ov->>'exchange_days')::int, 'claim_days', (ov->>'claim_days')::int))
               || jsonb_build_object('category_override', true);
  end if;
  return out;
end $$;

-- บิลทั้งใบ: วันที่ซื้อ · ผ่านมากี่วัน (วันตามเวลาไทย) · นโยบายรายบรรทัด
create or replace function pos_return_policy_for_order(p_order uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'purchased_at', coalesce(o.sale_occurred_at, o.created_at),
    'days', (now() at time zone 'Asia/Bangkok')::date - (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date,
    'items', coalesce((select jsonb_object_agg(oi.id::text, pos_return_policy_for(o.branch_id, oi.product_id)) from order_items oi where oi.order_id = o.id), '{}'::jsonb))
  from orders o where o.id = p_order
$$;

-- งานเอกสารหลังบ้าน: เลข OA · เลขใบลดหนี้ทางบัญชี · ออกเอกสารแล้ว
create or replace function pos_return_paperwork(p_actor uuid, p_return uuid, p_oa text, p_ext_cn text, p_done boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r returns;
begin
  perform pos_assert_actor_active(p_actor);
  select * into r from returns where id = p_return for update;
  if not found then raise exception 'return_not_found'; end if;
  if not pos_work_branch_access(p_actor, r.branch_id) then raise exception 'return_branch_forbidden'; end if;
  update returns set oa_no = nullif(btrim(left(coalesce(p_oa, ''), 80)), ''), ext_cn_no = nullif(btrim(left(coalesce(p_ext_cn, ''), 80)), ''),
         paperwork_state = case when p_done then 'done' else 'pending' end,
         paperwork_by = p_actor, paperwork_at = now()
   where id = r.id returning * into r;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('return_paperwork', p_actor, r.branch_id, 'returns', r.id, r.return_no, jsonb_build_object('oa_no', r.oa_no, 'ext_cn_no', r.ext_cn_no, 'state', r.paperwork_state));
  return jsonb_build_object('return_id', r.id, 'paperwork_state', r.paperwork_state, 'oa_no', r.oa_no, 'ext_cn_no', r.ext_cn_no);
end $$;

-- ---------------------------------------------------------------------
-- คำขอคืน/ยกเลิก/เปลี่ยน (ทั้งตัว — แทน 0156) + นโยบายรับคืน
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
  v_days int; pol jsonb; v_lim int; v_over boolean := false; v_over_lim int; v_need boolean := false; v_reason text := btrim(coalesce(p_payload->>'over_window_reason',''));
begin
  perform pos_assert_actor_active(p_actor);
  if v_kind not in ('return','void') then raise exception 'return_invalid_kind'; end if;
  select * into r from returns where client_uuid = (p_payload->>'client_uuid')::uuid;
  if found then return jsonb_build_object('return_id', r.id, 'return_no', r.return_no, 'status', r.status, 'refund_amount', r.refund_amount,
    'exchange_state', r.exchange_state, 'needs_approval', r.needs_approval, 'replay', true); end if;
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
  -- อายุบิล (วันตามเวลาไทย) จากวันขายจริง
  v_days := (now() at time zone 'Asia/Bangkok')::date - (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date;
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
    -- นโยบายรับคืนรายชิ้น (0157) — ยกเลิกบิลไม่ใช้นโยบายนี้ (สิทธิ์ pos.void แยก)
    if v_kind = 'return' then
      pol := pos_return_policy_for(o.branch_id, it.product_id);
      v_lim := case v_type when 'exchange' then (pol->>'exchange_days')::int when 'claim' then (pol->>'claim_days')::int else (pol->>'refund_days')::int end;
      if v_days > v_lim then
        if pol->>'over_window' = 'block' then raise exception 'return_over_window_blocked: %/%', v_days, v_lim; end if;
        v_over := true; v_over_lim := least(coalesce(v_over_lim, v_lim), v_lim);
      end if;
      v_need := v_need or coalesce((pol->>case v_type when 'exchange' then 'approve_exchange' when 'claim' then 'approve_claim' else 'approve_refund' end)::boolean, true);
    end if;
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
  if v_over and length(v_reason) < 3 then raise exception 'return_over_window_reason_required: %/%', v_days, v_over_lim; end if;
  if v_kind = 'void' then v_need := true; end if;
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
                     exchange_planned_total = v_planned, purchase_days = v_days, over_window = v_over, over_window_limit = v_over_lim,
                     over_window_reason = case when v_over then left(v_reason, 500) end, needs_approval = v_need or v_over,
                     paperwork_state = case when v_type = 'exchange' and v_kind = 'return' then 'pending' else 'none' end
   where id = rid;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values ('return_request', p_actor, o.branch_id, 'returns', rid, o.order_no, refund,
          jsonb_build_object('kind', v_kind, 'type', v_type, 'exchange_planned', v_planned, 'purchase_days', v_days, 'over_window', v_over, 'needs_approval', v_need or v_over));
  return jsonb_build_object('return_id', rid, 'return_no', (select return_no from returns where id = rid), 'status', 'pending_approval',
                            'refund_amount', refund, 'items', n, 'exchange_state', case when v_type = 'exchange' then 'awaiting_sale' else 'none' end,
                            'exchange_planned_total', v_planned, 'purchase_days', v_days, 'over_window', v_over, 'needs_approval', v_need or v_over);
end $$;

-- รายงาน (ทั้งตัว — แทน 0156) + อายุบิล/นโยบาย/งานเอกสาร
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
        'purchase_days', r.purchase_days, 'over_window', r.over_window, 'over_window_limit', r.over_window_limit, 'over_window_reason', r.over_window_reason,
        'needs_approval', r.needs_approval, 'paperwork_state', r.paperwork_state, 'oa_no', r.oa_no, 'ext_cn_no', r.ext_cn_no, 'paperwork_at', r.paperwork_at, 'paperwork_by', r.paperwork_by,
        'order', jsonb_build_object('id', o.id, 'order_no', o.order_no, 'client_uuid', o.client_uuid, 'created_at', o.created_at, 'grand_total', o.grand_total,
                                    'customer_name', o.customer_name, 'sale_at', coalesce(o.sale_occurred_at, o.created_at)),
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

revoke all on function pos_return_policy_for(uuid, uuid), pos_return_policy_for_order(uuid), pos_return_paperwork(uuid, uuid, text, text, boolean),
  pos_return_request(uuid, jsonb), pos_returns_report(timestamptz, timestamptz, uuid[]) from public, anon, authenticated;
grant execute on function pos_return_policy_for(uuid, uuid), pos_return_policy_for_order(uuid), pos_return_paperwork(uuid, uuid, text, text, boolean),
  pos_return_request(uuid, jsonb), pos_returns_report(timestamptz, timestamptz, uuid[]) to service_role;
