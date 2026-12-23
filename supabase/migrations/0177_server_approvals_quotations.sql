-- 0177 · ปิดจุดที่ยังทำงานเฉพาะในเครื่อง: อนุมัติด้วย PIN ตรวจที่เซิร์ฟเวอร์ · ใบเสนอราคาส่วนกลาง · ลิงก์แชร์ใบโอน
--   pos_approve_with_pin   ตรวจ PIN หัวหน้าจริง (เดิมหน้าร้านรับเลขอะไรก็ได้ 4 หลัก) → บันทึก approvals + audit_logs · กันเดา PIN
--                          คืน jsonb เสมอ (ไม่ raise) เพื่อให้บันทึกครั้งที่ผิดไม่ถูก rollback
--   pos_quotation_save     บันทึกใบเสนอราคา + รายการ ครั้งเดียวจบ (ส่งซ้ำด้วย id เดิม = ไม่ซ้ำ)
--   share_links.target_kind += 'transfer' (target_id = pos_transfer_id)
alter type approval_kind add value if not exists 'pending_item';
create index if not exists idx_approvals_branch_time on approvals(branch_id, created_at desc);

create table if not exists pos_pin_attempts (
  id bigserial primary key,
  approver_id uuid not null references employees(id) on delete cascade,
  actor_id uuid not null references employees(id) on delete cascade,
  ok boolean not null,
  at timestamptz not null default now()
);
create index if not exists idx_pin_attempts on pos_pin_attempts(approver_id, at desc);
alter table pos_pin_attempts enable row level security;
revoke all on pos_pin_attempts from public, anon, authenticated;

create or replace function pos_approve_with_pin(
  p_actor uuid, p_branch uuid, p_approver uuid, p_pin text, p_kind text,
  p_amount numeric, p_percent numeric, p_reason text, p_payload jsonb
) returns jsonb language plpgsql security definer set search_path to 'public', 'extensions', 'pg_temp' as $$
declare a employees%rowtype; v_rank int; v_need int; v_id uuid; v_bad int;
begin
  if p_kind not in ('discount','pending_item') then return jsonb_build_object('error','approval_kind'); end if;
  if p_kind = 'discount' and (p_percent is null or p_percent <= 0 or p_percent > 100) then return jsonb_build_object('error','approval_percent'); end if;
  if p_actor = p_approver then return jsonb_build_object('error','approver_self'); end if;
  perform pg_advisory_xact_lock(hashtextextended('pin:' || p_approver::text, 0));
  select * into a from employees where id = p_approver and status = 'active';
  if not found then return jsonb_build_object('error','approver_not_found'); end if;
  if a.pin_hash is null then return jsonb_build_object('error','approver_no_pin'); end if;
  -- ผิดติดกัน 5 ครั้งใน 15 นาที (คนขอคนเดียวกัน) หรือ 15 ครั้งรวมทุกคน = พักก่อน
  select count(*) into v_bad from pos_pin_attempts
   where approver_id = p_approver and actor_id = p_actor and not ok and at > now() - interval '15 minutes';
  if v_bad >= 5 or (select count(*) from pos_pin_attempts where approver_id = p_approver and not ok and at > now() - interval '15 minutes') >= 15 then
    return jsonb_build_object('error','approver_locked');
  end if;
  v_rank := case a.role::text when 'supervisor' then 1 when 'manager' then 2 when 'brand_admin' then 3 when 'hq' then 4 when 'owner' then 5 else 0 end;
  -- ระดับเดียวกับหน้าร้าน (discountApprovalLevel): ≤10% หัวหน้า · ≤20% ผู้จัดการ · มากกว่านั้น HQ
  v_need := case when p_kind = 'pending_item' or p_percent <= 10 then 1 when p_percent <= 20 then 2 else 4 end;
  if v_rank < v_need then return jsonb_build_object('error','approver_rank'); end if;
  if v_rank < 4 and a.data_scope::text <> 'company' and a.home_branch_id is distinct from p_branch
     and not exists (select 1 from employee_branches eb where eb.employee_id = a.id and eb.branch_id = p_branch)
     and not (a.data_scope::text = 'brand' and exists (
       select 1 from employee_brands ebr where ebr.employee_id = a.id and (
         ebr.brand_id = (select brand_id from branches where id = p_branch)
         or exists (select 1 from branch_brands bb where bb.branch_id = p_branch and bb.brand_id = ebr.brand_id))))
  then return jsonb_build_object('error','approver_branch'); end if;
  if a.pin_hash <> crypt(coalesce(p_pin, ''), a.pin_hash) then
    insert into pos_pin_attempts(approver_id, actor_id, ok) values (p_approver, p_actor, false);
    return jsonb_build_object('error','wrong_pin','left', greatest(0, 4 - v_bad));
  end if;
  insert into pos_pin_attempts(approver_id, actor_id, ok) values (p_approver, p_actor, true);
  insert into approvals(kind, status, branch_id, requested_by, approved_by, payload, requested_amount, reason, decided_at, expires_at)
  values (p_kind::approval_kind, 'approved', p_branch, p_actor, p_approver,
          coalesce(p_payload, '{}'::jsonb) || case when p_percent is null then '{}'::jsonb else jsonb_build_object('percent', p_percent) end,
          p_amount, left(p_reason, 500), now(), now() + interval '12 hours')
  returning id into v_id;
  insert into audit_logs(action, actor_id, actor_name, branch_id, ref_table, ref_id, amount, after_data, is_offline, occurred_at)
  values (p_kind, p_approver, coalesce(a.nickname, a.first_name), p_branch, 'approvals', v_id, p_amount,
          jsonb_build_object('requested_by', p_actor, 'reason', left(p_reason, 500), 'percent', p_percent), false, now());
  return jsonb_build_object('id', v_id, 'expires_at', now() + interval '12 hours');
end $$;
revoke all on function pos_approve_with_pin(uuid,uuid,uuid,text,text,numeric,numeric,text,jsonb) from public, anon, authenticated;
grant execute on function pos_approve_with_pin(uuid,uuid,uuid,text,text,numeric,numeric,text,jsonb) to service_role;

create or replace function pos_quotation_save(p_actor uuid, p_branch uuid, p_q jsonb)
returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_id uuid := (p_q->>'id')::uuid; v_branch uuid;
begin
  insert into quotations(id, quotation_no, branch_id, customer_name, customer_phone, salesperson_id, status, subtotal, grand_total, valid_until, created_by, created_at)
  values (v_id, p_q->>'quotation_no', p_branch, nullif(p_q->>'customer_name',''), nullif(p_q->>'customer_phone',''), p_actor,
          (p_q->>'status')::quotation_status, (p_q->>'grand_total')::numeric, (p_q->>'grand_total')::numeric,
          (p_q->>'valid_until')::date, p_actor, least(now(), coalesce((p_q->>'created_at')::timestamptz, now())))
  on conflict (id) do nothing;
  if not found then
    select branch_id into v_branch from quotations where id = v_id;
    if v_branch is distinct from p_branch then raise exception 'quotation_conflict'; end if;
    return v_id;
  end if;
  insert into quotation_items(quotation_id, product_id, sku, name, qty, unit_price, line_total, sort_order)
  select v_id, (select id from products where id = nullif(i.v->>'product_id','')::uuid), i.v->>'sku', i.v->>'name',
         (i.v->>'qty')::numeric, (i.v->>'unit_price')::numeric, (i.v->>'line_total')::numeric, i.n::int
    from jsonb_array_elements(p_q->'items') with ordinality i(v, n);
  return v_id;
end $$;
revoke all on function pos_quotation_save(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function pos_quotation_save(uuid,uuid,jsonb) to service_role;
create index if not exists idx_quotations_branch_time on quotations(branch_id, created_at desc);

alter table share_links drop constraint if exists share_links_target_kind_check;
alter table share_links add constraint share_links_target_kind_check
  check (target_kind in ('sheet_view','ai_dashboard','page_view','price_sheet','count_run','count_day','transfer'));
