-- 0175 · รับ Webhook จาก OneWarehouse (Standard Webhooks) แทน Pub/Sub
--   • pos_ow_event_inbox: ตอบ OW ทันทีแล้วประมวลผลทีหลัง — ลองซ้ำได้ถ้าล้มกลางทาง
--   • pos_ow_recheck: คิว "สินค้า/สาขาที่ต้องอ่านยอดใหม่จาก OW" — event ซ้ำ/สลับลำดับรวมเป็นงานเดียว เพราะอ่านค่าล่าสุดเสมอ
--   • pos_ow_reconcile_stock_if: ตั้งยอดเฉพาะเมื่อยอดใน POS ยังเท่ากับตอนที่อ่าน (มีบิลขายแทรก = ไม่ทับ)
alter table pos_ow_event_inbox add column if not exists attempts int not null default 0;
alter table pos_ow_event_inbox add column if not exists next_attempt_at timestamptz not null default now();
create index if not exists pos_ow_event_inbox_todo on pos_ow_event_inbox(next_attempt_at) where processed_at is null;

create table if not exists pos_ow_recheck (
  source text not null,
  branch_id uuid not null references branches(id) on delete cascade,
  kind text not null check (kind in ('stock','serials')),
  key text not null,
  stamp uuid not null default gen_random_uuid(),
  due_at timestamptz not null default now(),
  leased_until timestamptz,
  tries int not null default 0,
  reason text,
  created_at timestamptz not null default now(),
  primary key (source, branch_id, kind, key)
);
create index if not exists pos_ow_recheck_due on pos_ow_recheck(source, due_at);
create table if not exists pos_ow_sync_cursor (
  source text not null, kind text not null, warehouse_id text not null, since timestamptz not null,
  primary key (source, kind, warehouse_id)
);
alter table pos_ow_recheck enable row level security;
alter table pos_ow_sync_cursor enable row level security;
revoke all on pos_ow_recheck, pos_ow_sync_cursor from anon, authenticated;

create or replace function pos_ow_claim_events(p_limit int) returns setof pos_ow_event_inbox
language sql security definer set search_path to 'public','pg_temp' as $$
  update pos_ow_event_inbox e set attempts = e.attempts + 1, next_attempt_at = now() + interval '3 minutes'
   where e.id in (select id from pos_ow_event_inbox where processed_at is null and next_attempt_at <= now() and attempts < 10
                  order by received_at limit p_limit for update skip locked)
  returning e.*;
$$;

create or replace function pos_ow_recheck_add(p_source text, p_branch uuid, p_kind text, p_keys text[], p_delay int, p_reason text) returns int
language sql security definer set search_path to 'public','pg_temp' as $$
  with x as (
    insert into pos_ow_recheck as q(source, branch_id, kind, key, due_at, reason)
    select p_source, p_branch, p_kind, k, now() + make_interval(secs => p_delay), p_reason
      from (select distinct unnest(p_keys) k) d where k <> '' order by k
    on conflict (source, branch_id, kind, key) do update
      set stamp = gen_random_uuid(), due_at = least(q.due_at, excluded.due_at), tries = 0, reason = excluded.reason
    returning 1)
  select count(*)::int from x;
$$;

create or replace function pos_ow_recheck_claim(p_source text, p_limit int) returns setof pos_ow_recheck
language sql security definer set search_path to 'public','pg_temp' as $$
  update pos_ow_recheck q set leased_until = now() + interval '5 minutes'
   where (q.source, q.branch_id, q.kind, q.key) in (
     select source, branch_id, kind, key from pos_ow_recheck
      where source = p_source and due_at <= now() and (leased_until is null or leased_until < now())
      order by due_at limit p_limit for update skip locked)
  returning q.*;
$$;

-- p_items: [{key, stamp, wait}] · wait null = เสร็จ (ลบ) · มี event ใหม่ระหว่างทำ (stamp เปลี่ยน) = เก็บไว้ทำรอบหน้า
create or replace function pos_ow_recheck_finish(p_source text, p_branch uuid, p_kind text, p_items jsonb) returns void
language plpgsql security definer set search_path to 'public','pg_temp' as $$
begin
  delete from pos_ow_recheck q using jsonb_to_recordset(p_items) as i(key text, stamp uuid, wait int)
   where q.source = p_source and q.branch_id = p_branch and q.kind = p_kind and q.key = i.key and q.stamp = i.stamp and i.wait is null;
  update pos_ow_recheck q set leased_until = null,
         due_at = case when q.stamp = i.stamp then now() + make_interval(secs => i.wait) else q.due_at end,
         tries = case when q.stamp = i.stamp then q.tries + 1 else q.tries end
    from jsonb_to_recordset(p_items) as i(key text, stamp uuid, wait int)
   where q.source = p_source and q.branch_id = p_branch and q.kind = p_kind and q.key = i.key;
end $$;

create or replace function pos_ow_reconcile_stock_if(p_source text, p_key text, p_branch uuid, p_product uuid, p_target numeric, p_ref text, p_onhand numeric, p_reserved numeric)
returns jsonb language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare h numeric; r numeric;
begin
  select qty_on_hand, qty_reserved into h, r from stock_levels where branch_id = p_branch and product_id = p_product for update;
  if coalesce(h,0) <> p_onhand or coalesce(r,0) <> p_reserved then return jsonb_build_object('applied', false); end if;
  return jsonb_build_object('applied', true, 'delta', pos_ow_reconcile_stock(p_source, p_key, p_branch, p_product, p_target, p_ref));
end $$;

revoke all on function pos_ow_claim_events(int), pos_ow_recheck_add(text,uuid,text,text[],int,text), pos_ow_recheck_claim(text,int),
  pos_ow_recheck_finish(text,uuid,text,jsonb), pos_ow_reconcile_stock_if(text,text,uuid,uuid,numeric,text,numeric,numeric) from public, anon, authenticated;
grant execute on function pos_ow_claim_events(int), pos_ow_recheck_add(text,uuid,text,text[],int,text), pos_ow_recheck_claim(text,int),
  pos_ow_recheck_finish(text,uuid,text,jsonb), pos_ow_reconcile_stock_if(text,text,uuid,uuid,numeric,text,numeric,numeric) to service_role;
