-- 0180 · แชท: ปักหมุดห้อง (สูงสุด 5) · ลบห้อง/ข้อความเฉพาะฝั่งฉัน · ปักหมุดข้อความในห้อง · บันทึกไว้ดู · รีแอ็กชัน · คลังสื่อ · ปฏิทินย้อนแชท
--   ลบห้อง (ฝั่งฉัน) = จำเลขข้อความล่าสุดไว้ใน cleared_id แล้วไม่แสดงของเก่าอีก · ไม่ลบแถวใด ๆ อีกฝ่ายยังเห็นครบ
--   กฎ "ฉันเห็นข้อความไหน" อยู่ที่ pos_chat_sees ที่เดียว ใช้กับทุกการอ่าน
alter table public.chat_members add column if not exists pinned_at timestamptz;
alter table public.chat_members add column if not exists cleared_id bigint not null default 0;
alter table public.chat_members add column if not exists hidden boolean not null default false;
alter table public.chat_messages add column if not exists pinned_at timestamptz;
alter table public.chat_messages add column if not exists pinned_name text;
create index if not exists idx_chat_messages_pinned on public.chat_messages(thread_id, pinned_at desc) where pinned_at is not null;

create table if not exists public.chat_marks (           -- ของส่วนตัว: ซ่อน (ลบเฉพาะฉัน) / บันทึกไว้
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  person_key text not null,
  kind text not null check (kind in ('hide','save')),
  created_at timestamptz not null default now(),
  primary key (person_key, kind, message_id)
);
create index if not exists idx_chat_marks_message on public.chat_marks(message_id);
create table if not exists public.chat_reactions (
  message_id bigint not null references public.chat_messages(id) on delete cascade,
  person_key text not null,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (message_id, person_key, emoji)
);
alter table public.chat_marks enable row level security;
alter table public.chat_reactions enable row level security;
revoke all on public.chat_marks, public.chat_reactions from public, anon, authenticated;
grant all on public.chat_marks, public.chat_reactions to service_role;

-- ห้องคู่ที่ยังไม่มีข้อความ: ซ่อนฝั่งคนที่ไม่ได้เป็นคนเปิด (เดิมเช็กจาก created_by)
update public.chat_members m set hidden = true from public.chat_threads t
  where t.id = m.thread_id and t.kind = 'dm' and t.last_message_id is null and t.created_by <> m.person_key and not m.hidden;

create or replace function public.pos_chat_sees(p_person text, p_thread uuid, p_message bigint) returns boolean
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select exists (select 1 from chat_members m where m.thread_id = p_thread and m.person_key = p_person and m.left_at is null and p_message > m.cleared_id)
     and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = p_message)
$$;

create or replace function public.pos_chat_open_dm(p_a text, p_b text) returns uuid
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v uuid; k text := least(p_a, p_b) || '|' || greatest(p_a, p_b);
begin
  if p_a = p_b then raise exception 'chat_self'; end if;
  insert into chat_threads(kind, dm_key, created_by) values ('dm', k, p_a) on conflict (dm_key) do nothing;
  select id into v from chat_threads where dm_key = k;
  insert into chat_members(thread_id, person_key, hidden) values (v, p_a, false) on conflict (thread_id, person_key) do update set left_at = null, hidden = false;
  insert into chat_members(thread_id, person_key, hidden) values (v, p_b, true) on conflict (thread_id, person_key) do update set left_at = null;
  return v;
end $$;

-- ข้อความที่ฉันเห็น (หน้า/ส่วนต่าง/ย้อนหลัง) — ชนิดผลลัพธ์ = แถวข้อความเดิม
create or replace function public.pos_chat_messages(p_person text, p_thread uuid, p_after bigint default null, p_before bigint default null, p_limit int default 41)
returns setof public.chat_messages language plpgsql stable security definer set search_path to 'public','pg_temp' as $$
declare v_clear bigint;
begin
  select cleared_id into v_clear from chat_members where thread_id = p_thread and person_key = p_person and left_at is null;
  if not found then raise exception 'chat_not_member'; end if;
  if p_after is not null then
    return query select m.* from chat_messages m where m.thread_id = p_thread and m.rev > p_after and m.id > v_clear
      and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id) order by m.rev limit least(p_limit, 500);
  else
    return query select m.* from chat_messages m where m.thread_id = p_thread and m.id > v_clear and (p_before is null or m.id < p_before)
      and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id) order by m.id desc limit least(p_limit, 500);
  end if;
end $$;

create or replace function public.pos_chat_search(p_person text, p_thread uuid, p_like text, p_limit int default 30)
returns setof public.chat_messages language sql stable security definer set search_path to 'public','pg_temp' as $$
  select m.* from chat_members me join chat_messages m on m.thread_id = me.thread_id and m.id > me.cleared_id
  where me.person_key = p_person and me.left_at is null and (p_thread is null or me.thread_id = p_thread)
    and m.kind = 'user' and m.deleted_at is null and m.body ilike p_like
    and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id)
  order by m.id desc limit least(p_limit, 100)
$$;

-- คลัง: ทุกสิ่งที่แนบ เรียงใหม่→เก่า · p_kind = image|file|data|link|req · p_thread = null คือทุกห้องของฉัน
create or replace function public.pos_chat_library(p_person text, p_thread uuid, p_kind text, p_before bigint default null, p_limit int default 60)
returns table (message_id bigint, thread_id uuid, sender_key text, sender_name text, created_at timestamptz, att jsonb)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  with a as (
    select m.id, m.thread_id, m.sender_key, m.sender_name, m.created_at, x.att, x.n,
      case when x.att->>'t' = 'file' and x.att->>'mime' ~ '^(image|video)/' then 'image' when x.att->>'t' = 'file' then 'file' when x.att->>'t' in ('table','sheet') then 'data' else x.att->>'t' end k
    from chat_members me join chat_messages m on m.thread_id = me.thread_id and m.id > me.cleared_id
      cross join lateral jsonb_array_elements(m.attachments) with ordinality x(att, n)
    where me.person_key = p_person and me.left_at is null and (p_thread is null or me.thread_id = p_thread)
      and m.kind = 'user' and m.deleted_at is null and m.attachments <> '[]'::jsonb and (p_before is null or m.id < p_before)
      and not exists (select 1 from chat_marks h where h.person_key = p_person and h.kind = 'hide' and h.message_id = m.id)
  ), page as (select distinct id from a where k = p_kind order by id desc limit least(p_limit, 200))
  select a.id, a.thread_id, a.sender_key, a.sender_name, a.created_at, a.att from a join page using (id) where a.k = p_kind order by a.id desc, a.n
$$;

-- ปฏิทิน: วันไหน (เวลาไทย) มีกี่ข้อความ + ข้อความแรกของวัน
create or replace function public.pos_chat_days(p_person text, p_thread uuid, p_from date, p_to date)
returns table (day date, n int, first_id bigint) language sql stable security definer set search_path to 'public','pg_temp' as $$
  select (m.created_at at time zone 'Asia/Bangkok')::date, count(*)::int, min(m.id)
  from chat_members me join chat_messages m on m.thread_id = me.thread_id and m.id > me.cleared_id
  where me.person_key = p_person and me.thread_id = p_thread and me.left_at is null and m.kind = 'user'
    and m.created_at >= (p_from::timestamp at time zone 'Asia/Bangkok') and m.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Bangkok')
    and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id)
  group by 1 order by 1
$$;

-- ปักหมุดห้อง: สูงสุด 5 (ล็อกแถวของฉันทั้งหมดก่อนนับ กันกดพร้อมกันสองเครื่อง)
create or replace function public.pos_chat_pin_thread(p_person text, p_thread uuid, p_on boolean) returns void
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
begin
  perform 1 from chat_members where person_key = p_person and left_at is null order by thread_id for update;
  if not exists (select 1 from chat_members where person_key = p_person and thread_id = p_thread and left_at is null) then raise exception 'chat_not_member'; end if;
  if p_on and (select count(*) from chat_members m where person_key = p_person and left_at is null and pinned_at is not null and thread_id <> p_thread) >= 5 then raise exception 'chat_pin_limit'; end if;
  update chat_members set pinned_at = case when p_on then coalesce(pinned_at, now()) end where person_key = p_person and thread_id = p_thread;
end $$;

-- ลบห้องฝั่งฉัน: ประวัติถึงตอนนี้หายจากฝั่งฉัน · มีข้อความใหม่ห้องจะกลับมา
create or replace function public.pos_chat_clear(p_person text, p_thread uuid) returns void
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v bigint;
begin
  select coalesce(last_message_id, 0) into v from chat_threads where id = p_thread for update;
  update chat_members set cleared_id = greatest(cleared_id, v), last_read_id = greatest(last_read_id, v), hidden = true, pinned_at = null
    where thread_id = p_thread and person_key = p_person and left_at is null;
  if not found then raise exception 'chat_not_member'; end if;
end $$;

-- ปักหมุดข้อความ (ทุกคนในห้องเห็น) / รีแอ็กชัน → ออก rev ใหม่ให้ทุกเครื่องได้รับ
create or replace function public.pos_chat_touch(p_person text, p_id bigint, p_op text, p_on boolean, p_val text default null)
returns public.chat_messages language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v chat_messages; v_rev bigint; v_thread uuid;
begin
  select thread_id into v_thread from chat_messages where id = p_id and kind = 'user';
  if v_thread is null or not pos_chat_sees(p_person, v_thread, p_id) then raise exception 'chat_no_message'; end if;
  perform 1 from chat_threads where id = v_thread for update;
  select * into v from chat_messages where id = p_id;
  if v.deleted_at is not null then raise exception 'chat_no_message'; end if;
  if p_op = 'pin' then
    if p_on and v.pinned_at is null and (select count(*) from chat_messages where thread_id = v_thread and pinned_at is not null and deleted_at is null) >= 20 then raise exception 'chat_msg_pin_limit'; end if;
    update chat_messages set pinned_at = case when p_on then coalesce(pinned_at, now()) end, pinned_name = case when p_on then coalesce(pinned_name, p_val) end where id = p_id;
  elsif p_op = 'react' then
    if p_on then insert into chat_reactions(message_id, person_key, emoji) values (p_id, p_person, p_val) on conflict do nothing;
    else delete from chat_reactions where message_id = p_id and person_key = p_person and emoji = p_val; end if;
  else raise exception 'chat_bad_op'; end if;
  update chat_threads set rev = rev + 1 where id = v_thread returning rev into v_rev;
  update chat_messages set rev = v_rev where id = p_id returning * into v;
  return v;
end $$;

-- ของส่วนตัว: ลบเฉพาะฉัน / บันทึกไว้ (ไม่กระทบคนอื่น ไม่ออก rev)
create or replace function public.pos_chat_mark(p_person text, p_id bigint, p_kind text, p_on boolean) returns void
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v_thread uuid;
begin
  select thread_id into v_thread from chat_messages where id = p_id;
  if v_thread is null or not pos_chat_sees(p_person, v_thread, p_id) then raise exception 'chat_no_message'; end if;
  if p_on then insert into chat_marks(message_id, person_key, kind) values (p_id, p_person, p_kind) on conflict do nothing;
  else delete from chat_marks where message_id = p_id and person_key = p_person and kind = p_kind; end if;
end $$;

create or replace function public.pos_chat_saved(p_person text, p_limit int default 100)
returns setof public.chat_messages language sql stable security definer set search_path to 'public','pg_temp' as $$
  select m.* from chat_marks k join chat_messages m on m.id = k.message_id
  where k.person_key = p_person and k.kind = 'save' and m.deleted_at is null and pos_chat_sees(p_person, m.thread_id, m.id)
  order by k.created_at desc, m.id desc limit least(p_limit, 200)
$$;

drop function if exists public.pos_chat_threads(text);
create function public.pos_chat_threads(p_person text)
returns table (id uuid, kind text, title text, role text, muted boolean, rev bigint, last_message_at timestamptz, last_read_id bigint, unread int, last jsonb, members jsonb, pinned_at timestamptz)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select t.id, t.kind, t.title, me.role, me.muted, t.rev, t.last_message_at, me.last_read_id,
    (select count(*)::int from (select 1 from chat_messages m where m.thread_id = t.id and m.id > greatest(me.last_read_id, me.cleared_id) and m.sender_key <> p_person and m.kind = 'user' and m.deleted_at is null limit 100) q),
    (select jsonb_build_object('body', case when m.deleted_at is null then left(m.body, 140) end, 'sender_key', m.sender_key, 'sender_name', m.sender_name, 'kind', m.kind, 'deleted', m.deleted_at is not null, 'att', case when m.deleted_at is null then m.attachments->0->>'t' end)
      from chat_messages m where m.thread_id = t.id and m.id > me.cleared_id and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id) order by m.id desc limit 1),
    (select jsonb_agg(jsonb_build_object('k', x.person_key, 'role', x.role, 'read', x.last_read_id) order by x.joined_at, x.person_key) from chat_members x where x.thread_id = t.id and x.left_at is null),
    me.pinned_at
  from chat_members me join chat_threads t on t.id = me.thread_id
  where me.person_key = p_person and me.left_at is null and (not me.hidden or coalesce(t.last_message_id, 0) > me.cleared_id)
  order by me.pinned_at nulls last, t.last_message_at desc limit 200
$$;

revoke all on function public.pos_chat_sees(text,uuid,bigint), public.pos_chat_messages(text,uuid,bigint,bigint,int), public.pos_chat_search(text,uuid,text,int), public.pos_chat_library(text,uuid,text,bigint,int), public.pos_chat_days(text,uuid,date,date), public.pos_chat_saved(text,int),
  public.pos_chat_pin_thread(text,uuid,boolean), public.pos_chat_clear(text,uuid), public.pos_chat_touch(text,bigint,text,boolean,text), public.pos_chat_mark(text,bigint,text,boolean), public.pos_chat_threads(text), public.pos_chat_open_dm(text,text) from public, anon, authenticated;
grant execute on function public.pos_chat_sees(text,uuid,bigint), public.pos_chat_messages(text,uuid,bigint,bigint,int), public.pos_chat_search(text,uuid,text,int), public.pos_chat_library(text,uuid,text,bigint,int), public.pos_chat_days(text,uuid,date,date), public.pos_chat_saved(text,int),
  public.pos_chat_pin_thread(text,uuid,boolean), public.pos_chat_clear(text,uuid), public.pos_chat_touch(text,bigint,text,boolean,text), public.pos_chat_mark(text,bigint,text,boolean), public.pos_chat_threads(text), public.pos_chat_open_dm(text,text) to service_role;
