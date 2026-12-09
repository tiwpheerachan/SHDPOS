-- 0152 ตารางนับ: "ข้ามรอบนับกล่องในวันที่มีรอบนับ SN" (yield_to_sn) — ตั้งรายตาราง
--   รอบนับกล่องที่ยังไม่เริ่ม (ไม่มี session) ของสาขา/วันเดียวกับรอบ SN (หรือให้เลือก) ที่ยังไม่ยกเลิก
--   → ยกเลิกแบบ auto_skip (ซ่อนในปฏิทินอยู่แล้ว · count-runs.ts กรองออก) · ไม่แตะรอบที่เริ่มนับแล้ว
alter table public.pos_count_plans add column if not exists yield_to_sn boolean not null default false;

create or replace function public.pos_count_yield_sn()
returns int language plpgsql security definer set search_path=public,pg_temp as $$
declare n int;
begin
  with q as (
    select r.id from pos_count_runs r
    join pos_count_plans p on p.id = r.plan_id and p.yield_to_sn and p.count_kind = 'qty'
    where r.status = 'scheduled' and r.session_id is null
      and exists (select 1 from pos_count_runs s join pos_count_plans sp on sp.id = s.plan_id
                  where s.branch_id = r.branch_id and s.run_date = r.run_date and s.id <> r.id
                    and s.status <> 'cancelled' and sp.count_kind in ('sn','choose'))
  )
  update pos_count_runs r set status = 'cancelled',
    history = coalesce(r.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('event','auto_skip','reason','yield_to_sn','at',now()))
  from q where r.id = q.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.pos_count_yield_sn() from public, anon, authenticated;
grant execute on function public.pos_count_yield_sn() to service_role;

-- ตัวสร้างรอบ: เขียนทั้งฟังก์ชัน (เหมือน 0144) + เรียก pos_count_yield_sn() ท้ายรอบ
create or replace function public.pos_count_generate(p_from date, p_to date)
returns int language plpgsql security definer set search_path=public,pg_temp as $$
declare pl pos_count_plans; d date; b uuid; ok boolean; n int := 0; k int; last_dom int; st timestamptz;
begin
  if p_to < p_from or p_to - p_from > 62 then raise exception 'count_generate_range'; end if;
  for pl in select * from pos_count_plans where active loop
    d := greatest(p_from, pl.start_date);
    while d <= least(p_to, coalesce(pl.end_date, p_to)) loop
      ok := false;
      if pl.freq = 'daily' then
        ok := ((d - pl.start_date) % pl.every) = 0;
      elsif pl.freq = 'weekly' then
        ok := extract(dow from d)::int = any(pl.weekdays)
          and (((d - extract(dow from d)::int) - (pl.start_date - extract(dow from pl.start_date)::int)) / 7) % pl.every = 0;
      else
        last_dom := extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int;
        ok := (extract(day from d)::int = any(pl.monthdays) or (0 = any(pl.monthdays) and extract(day from d)::int = last_dom))
          and ((extract(year from d)::int * 12 + extract(month from d)::int) - (extract(year from pl.start_date)::int * 12 + extract(month from pl.start_date)::int)) % pl.every = 0;
      end if;
      if ok then
        st := (d + pl.start_time) at time zone 'Asia/Bangkok';
        foreach b in array pl.branch_ids loop
          insert into pos_count_runs(plan_id, branch_id, run_date, starts_at, due_at)
          values (pl.id, b, d, st, st + make_interval(mins => pl.window_min))
          on conflict (plan_id, branch_id, run_date) do nothing;
          get diagnostics k = row_count; n := n + k;
        end loop;
      end if;
      d := d + 1;
    end loop;
  end loop;
  perform pos_count_yield_sn();
  return n;
end $$;
