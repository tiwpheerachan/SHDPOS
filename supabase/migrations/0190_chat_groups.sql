-- 0190 · แชทกลุ่ม: รูปกลุ่ม (รูปจริง หรืออีโมจิ+สี) · รายละเอียดกลุ่ม · ผู้ดูแลหลายคน · กติกาว่าใครแก้/เพิ่มคน/ส่งข้อความได้
--   เพิ่มอย่างเดียว รันซ้ำได้ · ค่าเริ่มต้น = พฤติกรรมเดิมทุกข้อ · โค้ดรุ่นก่อนใช้ต่อได้ตามปกติ
alter table public.chat_threads
  add column if not exists about text not null default '' check (char_length(about) <= 500),
  add column if not exists photo_path text,
  add column if not exists emoji text check (emoji is null or char_length(emoji) <= 16),
  add column if not exists color text check (color is null or color ~ '^#[0-9a-f]{6}$'),
  add column if not exists edit_by text not null default 'admin' check (edit_by in ('all','admin')),  -- ชื่อ/รูป/รายละเอียด
  add column if not exists add_by text not null default 'all' check (add_by in ('all','admin')),      -- เพิ่มสมาชิก
  add column if not exists post_by text not null default 'all' check (post_by in ('all','admin'));    -- ส่งข้อความ (admin = กลุ่มประกาศ)

-- เหมือน 0179 + กลุ่มประกาศ: ตรวจขณะล็อกห้อง จึงคุมทั้งส่งปกติและส่งต่อ
create or replace function public.pos_chat_send(p_thread uuid, p_sender text, p_name text, p_client uuid, p_body text, p_reply bigint, p_att jsonb, p_kind text default 'user')
returns public.chat_messages language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v chat_messages; v_rev bigint; v_role text; v_post text;
begin
  select post_by into v_post from chat_threads where id = p_thread for update;
  if not found then raise exception 'chat_not_found'; end if;
  if p_kind = 'user' then
    select role into v_role from chat_members where thread_id = p_thread and person_key = p_sender and left_at is null;
    if not found then raise exception 'chat_not_member'; end if;
  end if;
  select * into v from chat_messages where thread_id = p_thread and sender_key = p_sender and client_id = p_client;
  if found then return v; end if;
  if p_kind = 'user' and v_post = 'admin' and v_role <> 'owner' then raise exception 'chat_admins_only'; end if;
  if p_reply is not null and not exists (select 1 from chat_messages where id = p_reply and thread_id = p_thread) then raise exception 'chat_bad_reply'; end if;
  update chat_threads set rev = rev + 1 where id = p_thread returning rev into v_rev;
  insert into chat_messages(thread_id, rev, client_id, kind, sender_key, sender_name, body, reply_to, attachments)
    values (p_thread, v_rev, p_client, p_kind, p_sender, p_name, coalesce(p_body, ''), p_reply, coalesce(p_att, '[]'::jsonb)) returning * into v;
  update chat_threads set last_message_id = v.id, last_message_at = v.created_at where id = p_thread;
  update chat_members set last_read_id = greatest(last_read_id, v.id) where thread_id = p_thread and person_key = p_sender;
  return v;
end $$;

-- ตั้ง/ถอดผู้ดูแล — ต้องเหลือผู้ดูแลอย่างน้อย 1 คนเสมอ · คืน true เมื่อมีการเปลี่ยนจริง
create or replace function public.pos_chat_admin(p_by text, p_thread uuid, p_person text, p_on boolean) returns boolean
language plpgsql volatile security definer set search_path to 'public','pg_temp' as $$
declare v_role text;
begin
  perform 1 from chat_threads where id = p_thread and kind = 'group' for update;
  if not found then raise exception 'chat_not_found'; end if;
  if not exists (select 1 from chat_members where thread_id = p_thread and person_key = p_by and role = 'owner' and left_at is null) then raise exception 'chat_not_admin'; end if;
  select role into v_role from chat_members where thread_id = p_thread and person_key = p_person and left_at is null;
  if not found then raise exception 'chat_no_person'; end if;
  if (v_role = 'owner') = p_on then return false; end if;
  if not p_on and (select count(*) from chat_members where thread_id = p_thread and role = 'owner' and left_at is null) < 2 then raise exception 'chat_last_admin'; end if;
  update chat_members set role = case when p_on then 'owner' else 'member' end where thread_id = p_thread and person_key = p_person;
  return true;
end $$;

-- เหมือน 0180 + info ของกลุ่ม
drop function if exists public.pos_chat_threads(text);
create function public.pos_chat_threads(p_person text)
returns table (id uuid, kind text, title text, role text, muted boolean, rev bigint, last_message_at timestamptz, last_read_id bigint, unread int, last jsonb, members jsonb, pinned_at timestamptz, info jsonb)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select t.id, t.kind, t.title, me.role, me.muted, t.rev, t.last_message_at, me.last_read_id,
    (select count(*)::int from (select 1 from chat_messages m where m.thread_id = t.id and m.id > greatest(me.last_read_id, me.cleared_id) and m.sender_key <> p_person and m.kind = 'user' and m.deleted_at is null limit 100) q),
    (select jsonb_build_object('body', case when m.deleted_at is null then left(m.body, 140) end, 'sender_key', m.sender_key, 'sender_name', m.sender_name, 'kind', m.kind, 'deleted', m.deleted_at is not null, 'att', case when m.deleted_at is null then m.attachments->0->>'t' end)
      from chat_messages m where m.thread_id = t.id and m.id > me.cleared_id and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = m.id) order by m.id desc limit 1),
    (select jsonb_agg(jsonb_build_object('k', x.person_key, 'role', x.role, 'read', x.last_read_id) order by x.joined_at, x.person_key) from chat_members x where x.thread_id = t.id and x.left_at is null),
    me.pinned_at,
    case when t.kind = 'group' then jsonb_build_object('about', t.about, 'photo', t.photo_path, 'emoji', t.emoji, 'color', t.color, 'edit', t.edit_by, 'add', t.add_by, 'post', t.post_by) end
  from chat_members me join chat_threads t on t.id = me.thread_id
  where me.person_key = p_person and me.left_at is null and (not me.hidden or coalesce(t.last_message_id, 0) > me.cleared_id)
  order by me.pinned_at nulls last, t.last_message_at desc limit 200
$$;
revoke all on function public.pos_chat_threads(text), public.pos_chat_admin(text,uuid,text,boolean), public.pos_chat_send(uuid,text,text,uuid,text,bigint,jsonb,text) from public, anon, authenticated;
grant execute on function public.pos_chat_threads(text), public.pos_chat_admin(text,uuid,text,boolean), public.pos_chat_send(uuid,text,text,uuid,text,bigint,jsonb,text) to service_role;
notify pgrst, 'reload schema';
