-- 0178 · event ใบโอนจาก OW: ใบเดียวกันประมวลผลทีละตัว ไม่ชนล็อกกันเอง
--   POS อ่านสถานะล่าสุดจาก OW ทุกครั้ง → หยิบ version สูงสุดก่อน · สำเร็จแล้ว version ที่เก่ากว่า (รวมที่มาช้า) ปิดเป็น superseded ไม่ต้องรอ version ที่ขาด
--   stock.changed ไม่เกี่ยว: แต่ละตัวถือคนละ SKU ต้องทำครบทุกตัว
alter table pos_ow_event_inbox add column if not exists leased_until timestamptz;
create index if not exists idx_ow_inbox_aggregate on pos_ow_event_inbox(aggregate_id) where event_type like 'transfer.%';

create or replace function pos_ow_event_version(p jsonb) returns bigint language sql immutable set search_path to 'public','pg_temp' as $$
  select case when p->>'version' ~ '^\d{1,15}$' then (p->>'version')::bigint end
$$;

create or replace function pos_ow_claim_events(p_limit int) returns setof pos_ow_event_inbox
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('pos_ow_claim_events', 0)); -- ผู้หยิบทีละราย จึงเห็นใบที่อีกรายถืออยู่เสมอ
  update pos_ow_event_inbox e set processed_at = now(), leased_until = null, result = 'superseded'
   where e.processed_at is null and e.event_type like 'transfer.%' and (e.leased_until is null or e.leased_until <= now())
     and exists (select 1 from pos_ow_event_inbox n where n.aggregate_id = e.aggregate_id and n.event_type like 'transfer.%' and n.processed_at is not null
                  and coalesce(n.result, '') not like 'ignored%' and pos_ow_event_version(n.payload) > pos_ow_event_version(e.payload));
  return query
  with due as (
    select i.id, i.received_at, case when i.event_type like 'transfer.%' and i.aggregate_id is not null
             then row_number() over (partition by i.event_type like 'transfer.%', i.aggregate_id order by pos_ow_event_version(i.payload) desc nulls last, i.received_at desc) else 1 end rn
      from pos_ow_event_inbox i
     where i.processed_at is null and i.next_attempt_at <= now() and i.attempts < 10
       and not (i.event_type like 'transfer.%' and exists (select 1 from pos_ow_event_inbox b where b.aggregate_id = i.aggregate_id and b.event_type like 'transfer.%'
                 and b.processed_at is null and b.leased_until > now())))
  update pos_ow_event_inbox e set attempts = e.attempts + 1, next_attempt_at = now() + interval '3 minutes', leased_until = now() + interval '3 minutes'
   where e.id in (select d.id from due d where d.rn = 1 order by d.received_at limit p_limit)
  returning e.*;
end $$;
revoke all on function pos_ow_claim_events(int), pos_ow_event_version(jsonb) from public, anon, authenticated;
grant execute on function pos_ow_claim_events(int), pos_ow_event_version(jsonb) to service_role;
