-- 0179 · แชทในแอป (คุยระหว่างผู้ใช้ · ห้องคู่/กลุ่ม · ส่งไฟล์ + ข้อมูลจากชีตงาน)
--   ไม่หาย: client_id กันส่งซ้ำเมื่อเน็ตหลุดแล้วส่งใหม่ · ยกเลิกข้อความ/แก้ไข = เก็บต้นฉบับไว้ในแถวเดิม ไม่ลบแถว
--   rev: เลขลำดับการเปลี่ยนแปลงต่อห้อง (ส่ง/แก้/ยกเลิก) ออกขณะล็อกแถวห้อง → หน้าเว็บถาม "ใหม่กว่า rev นี้" แล้วไม่มีทางข้ามข้อความ
--   เข้าถึงผ่านเซิร์ฟเวอร์ (service_role) เท่านั้น — ตรวจสมาชิกห้องทุกคำสั่ง
create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dm','group')),
  title text check (title is null or char_length(title) <= 120),
  dm_key text unique,                         -- ห้องคู่: คีย์สองคนเรียงกัน (กันห้องซ้ำ)
  created_by text not null,
  created_at timestamptz not null default now(),
  rev bigint not null default 0,
  last_message_id bigint,
  last_message_at timestamptz not null default now(),
  check ((kind = 'dm') = (dm_key is not null))
);
create table if not exists public.chat_members (
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  person_key text not null,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_read_id bigint not null default 0,
  muted boolean not null default false,
  primary key (thread_id, person_key)
);
create index if not exists idx_chat_members_person on public.chat_members(person_key) where left_at is null;
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  rev bigint not null,
  client_id uuid not null,
  kind text not null default 'user' check (kind in ('user','system')),
  sender_key text not null,
  sender_name text not null,
  body text not null default '' check (char_length(body) <= 5000),
  reply_to bigint references public.chat_messages(id),
  attachments jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb, -- ข้อความเดิมก่อนแก้
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  unique (thread_id, sender_key, client_id)
);
create index if not exists idx_chat_messages_thread on public.chat_messages(thread_id, id desc);
create index if not exists idx_chat_messages_rev on public.chat_messages(thread_id, rev);
create index if not exists idx_chat_messages_reply on public.chat_messages(reply_to) where reply_to is not null;
-- ไฟล์/ตารางที่แนบ: ตัวไฟล์อยู่ในที่เก็บส่วนตัว · ตารางจากชีต = ภาพนิ่งของค่า ณ ตอนส่ง
create table if not exists public.chat_files (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  uploader_key text not null,
  kind text not null check (kind in ('file','table')),
  name text not null,
  mime text, size bigint, w int, h int,
  path text, thumb_path text,
  data jsonb, sheet_id uuid,
  created_at timestamptz not null default now(),
  check ((kind = 'file') = (path is not null)), check ((kind = 'table') = (data is not null))
);
create index if not exists idx_chat_files_thread on public.chat_files(thread_id, created_at desc);

alter table public.chat_threads enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_files enable row level security;
revoke all on public.chat_threads, public.chat_members, public.chat_messages, public.chat_files from public, anon, authenticated;
grant all on public.chat_threads, public.chat_members, public.chat_messages, public.chat_files to service_role;

-- ส่งข้อความ: ล็อกห้อง → ออก rev → บันทึก · ส่งซ้ำ client_id เดิม = คืนข้อความเดิม ไม่เพิ่มแถว
create or replace function public.pos_chat_send(p_thread uuid, p_sender text, p_name text, p_client uuid, p_body text, p_reply bigint, p_att jsonb, p_kind text default 'user')
returns public.chat_messages language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v chat_messages; v_rev bigint;
begin
  perform 1 from chat_threads where id = p_thread for update;
  if not found then raise exception 'chat_not_found'; end if;
  if p_kind = 'user' and not exists (select 1 from chat_members where thread_id = p_thread and person_key = p_sender and left_at is null) then raise exception 'chat_not_member'; end if;
  select * into v from chat_messages where thread_id = p_thread and sender_key = p_sender and client_id = p_client;
  if found then return v; end if;
  if p_reply is not null and not exists (select 1 from chat_messages where id = p_reply and thread_id = p_thread) then raise exception 'chat_bad_reply'; end if;
  update chat_threads set rev = rev + 1 where id = p_thread returning rev into v_rev;
  insert into chat_messages(thread_id, rev, client_id, kind, sender_key, sender_name, body, reply_to, attachments)
    values (p_thread, v_rev, p_client, p_kind, p_sender, p_name, coalesce(p_body, ''), p_reply, coalesce(p_att, '[]'::jsonb)) returning * into v;
  update chat_threads set last_message_id = v.id, last_message_at = v.created_at where id = p_thread;
  update chat_members set last_read_id = greatest(last_read_id, v.id) where thread_id = p_thread and person_key = p_sender;
  return v;
end $$;

-- แก้ (p_body) หรือยกเลิก (p_body = null) เฉพาะข้อความของตัวเอง — ต้นฉบับยังอยู่ใน history / body
create or replace function public.pos_chat_change(p_id bigint, p_sender text, p_body text)
returns public.chat_messages language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v chat_messages; v_rev bigint; v_thread uuid;
begin
  select thread_id into v_thread from chat_messages where id = p_id and sender_key = p_sender and kind = 'user';
  if not found then raise exception 'chat_not_yours'; end if;
  perform 1 from chat_threads where id = v_thread for update;
  if not exists (select 1 from chat_members where thread_id = v_thread and person_key = p_sender and left_at is null) then raise exception 'chat_not_member'; end if;
  select * into v from chat_messages where id = p_id;
  if v.deleted_at is not null then return v; end if;
  update chat_threads set rev = rev + 1 where id = v_thread returning rev into v_rev;
  if p_body is null then update chat_messages set deleted_at = now(), rev = v_rev where id = p_id returning * into v;
  else update chat_messages set history = history || jsonb_build_object('body', body, 'at', now()), body = p_body, edited_at = now(), rev = v_rev where id = p_id returning * into v; end if;
  return v;
end $$;

-- ห้องคู่: มีอยู่แล้วใช้ห้องเดิม
create or replace function public.pos_chat_open_dm(p_a text, p_b text) returns uuid
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v uuid; k text := least(p_a, p_b) || '|' || greatest(p_a, p_b);
begin
  if p_a = p_b then raise exception 'chat_self'; end if;
  insert into chat_threads(kind, dm_key, created_by) values ('dm', k, p_a) on conflict (dm_key) do nothing;
  select id into v from chat_threads where dm_key = k;
  insert into chat_members(thread_id, person_key) values (v, p_a), (v, p_b) on conflict (thread_id, person_key) do update set left_at = null;
  return v;
end $$;

-- รายการห้องของฉัน + ยังไม่อ่าน + ข้อความล่าสุด
create or replace function public.pos_chat_threads(p_person text)
returns table (id uuid, kind text, title text, role text, muted boolean, rev bigint, last_message_at timestamptz, last_read_id bigint, unread int, last jsonb, members jsonb)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select t.id, t.kind, t.title, me.role, me.muted, t.rev, t.last_message_at, me.last_read_id,
    (select count(*)::int from (select 1 from chat_messages m where m.thread_id = t.id and m.id > me.last_read_id and m.sender_key <> p_person and m.kind = 'user' and m.deleted_at is null limit 100) q),
    (select jsonb_build_object('body', case when m.deleted_at is null then left(m.body, 140) end, 'sender_key', m.sender_key, 'sender_name', m.sender_name, 'kind', m.kind, 'deleted', m.deleted_at is not null, 'att', case when m.deleted_at is null then m.attachments->0->>'t' end) from chat_messages m where m.id = t.last_message_id),
    (select jsonb_agg(jsonb_build_object('k', x.person_key, 'role', x.role, 'read', x.last_read_id) order by x.joined_at, x.person_key) from chat_members x where x.thread_id = t.id and x.left_at is null)
  from chat_members me join chat_threads t on t.id = me.thread_id
  where me.person_key = p_person and me.left_at is null and (t.last_message_id is not null or t.kind = 'group' or t.created_by = p_person)
  order by t.last_message_at desc limit 200
$$;
-- จำนวนยังไม่อ่านสำหรับป้ายบนแถบ (ไม่นับห้องที่ปิดเสียง)
create or replace function public.pos_chat_unread(p_person text) returns int
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select count(*)::int from (select 1 from chat_members me join chat_messages m on m.thread_id = me.thread_id and m.id > me.last_read_id
    where me.person_key = p_person and me.left_at is null and not me.muted and m.sender_key <> p_person and m.kind = 'user' and m.deleted_at is null limit 100) q
$$;
revoke all on function public.pos_chat_send(uuid,text,text,uuid,text,bigint,jsonb,text), public.pos_chat_change(bigint,text,text), public.pos_chat_open_dm(text,text), public.pos_chat_threads(text), public.pos_chat_unread(text) from public, anon, authenticated;
grant execute on function public.pos_chat_send(uuid,text,text,uuid,text,bigint,jsonb,text), public.pos_chat_change(bigint,text,text), public.pos_chat_open_dm(text,text), public.pos_chat_threads(text), public.pos_chat_unread(text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit) values ('chat-files', 'chat-files', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
