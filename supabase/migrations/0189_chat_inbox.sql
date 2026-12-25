-- 0189 · แชท: แจ้งเตือนตามรหัสข้อความ (ไม่ใช่เทียบตัวเลข) · จำนวนข้อความ/ห้องที่ค้าง · ทำเครื่องหมายยังไม่อ่าน · อ่านทั้งหมด
--   เพิ่มอย่างเดียว รันซ้ำได้ · โค้ดรุ่นก่อนใช้ pos_chat_unread / pos_chat_threads เดิมได้ตามปกติ
alter table public.chat_members add column if not exists marked boolean not null default false;  -- ฉันกด "ยังไม่อ่าน" ไว้เอง

-- กล่องเข้าของฉัน: n = ข้อความค้าง · rooms = ห้องที่ค้าง · marks = ห้องที่กดค้างไว้เอง · news = ข้อความที่ยังไม่อ่านล่าสุด (หน้าเว็บจำเองว่าแจ้งข้อไหนแล้ว)
--   ไม่นับห้องที่ปิดแจ้งเตือน ข้อความของตัวเอง ข้อความระบบ และที่ยกเลิก/ซ่อนแล้ว
create or replace function public.pos_chat_inbox(p_person text, p_news int default 12) returns jsonb
language sql stable security definer set search_path to 'public','pg_temp' as $$
  with me as (
    select m.thread_id, m.muted, m.marked, t.kind, t.title, t.last_message_id, greatest(m.last_read_id, m.cleared_id) seen
    from chat_members m join chat_threads t on t.id = m.thread_id where m.person_key = p_person and m.left_at is null
  ), c as materialized (
    select me.*, case when me.muted or coalesce(me.last_message_id, 0) <= me.seen then 0 else
      (select count(*) from (select 1 from chat_messages x where x.thread_id = me.thread_id and x.id > me.seen and x.sender_key <> p_person and x.kind = 'user' and x.deleted_at is null
        and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = x.id) limit 1000) q) end n
    from me
  )
  select jsonb_build_object(
    'n', coalesce((select sum(n) from c), 0), 'rooms', (select count(*) from c where n > 0 or marked), 'marks', (select count(*) from c where marked and n = 0),
    'last', coalesce((select max(last_message_id) from c), 0),
    'news', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'thread', y.thread_id, 'kind', y.kind, 'title', y.title, 'name', y.sender_name, 'body', y.body, 'att', y.att, 'at', y.created_at) order by y.id) from (
      select x.id, x.thread_id, c.kind, c.title, x.sender_name, left(x.body, 160) body, x.attachments->0->>'t' att, x.created_at
      from c join lateral (select * from chat_messages z where z.thread_id = c.thread_id and z.id > c.seen and z.sender_key <> p_person and z.kind = 'user' and z.deleted_at is null
        and not exists (select 1 from chat_marks k where k.person_key = p_person and k.kind = 'hide' and k.message_id = z.id) order by z.id desc limit p_news) x on true
      where c.n > 0 order by x.id desc limit p_news) y), '[]'::jsonb))
$$;

create or replace function public.pos_chat_read(p_person text, p_thread uuid, p_id bigint) returns void
language sql volatile security definer set search_path to 'public','pg_temp' as $$
  update chat_members set last_read_id = greatest(last_read_id, p_id), marked = false
  where thread_id = p_thread and person_key = p_person and left_at is null and (last_read_id < p_id or marked)
$$;
-- อ่านทั้งหมด: ถึงข้อความที่หน้าเว็บเห็นแล้วเท่านั้น (p_upto) ข้อความที่เพิ่งเข้ามาหลังจากนั้นยังค้างอยู่
create or replace function public.pos_chat_read_all(p_person text, p_upto bigint) returns void
language sql volatile security definer set search_path to 'public','pg_temp' as $$
  update chat_members m set last_read_id = greatest(m.last_read_id, coalesce((select max(x.id) from chat_messages x where x.thread_id = m.thread_id and x.id <= p_upto), 0)), marked = false
  where m.person_key = p_person and m.left_at is null and (m.marked or exists (select 1 from chat_messages x where x.thread_id = m.thread_id and x.id > m.last_read_id and x.id <= p_upto))
$$;
revoke all on function public.pos_chat_inbox(text,int), public.pos_chat_read(text,uuid,bigint), public.pos_chat_read_all(text,bigint) from public, anon, authenticated;
grant execute on function public.pos_chat_inbox(text,int), public.pos_chat_read(text,uuid,bigint), public.pos_chat_read_all(text,bigint) to service_role;
notify pgrst, 'reload schema';
