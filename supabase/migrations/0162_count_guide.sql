-- 0162 · ตัวช่วยนับแบบ "มีรายการให้ตรวจ" (guided count) — อ่านอย่างเดียว ไม่แก้ข้อมูลใด ๆ
--   pos_count_guide(session, products?) → ต่อสินค้าในรอบนับ:
--     · ยอดตอนนี้ (stock_levels) + ส่วนที่ยังอยู่ในร้านแต่ขายไม่ได้: ถูกจอง / กันไว้ / พักตรวจ (นับรวมใน on_hand อยู่แล้ว)
--     · ที่มาของตัวเลขจากสมุดสต๊อก (stock_movements 0133–0135): ยอดยกมา ณ รอบนับที่อนุมัติล่าสุด + ความเคลื่อนไหวแยกประเภทหลังจากนั้น
--       และยอดรวมทั้งสมุด (ledger_total) — ถ้าไม่เท่ากับ on_hand = ข้อมูลมีปัญหา (มีการแก้ยอดนอกสมุด)
--     · ความเคลื่อนไหวระหว่างนับ (ตั้งแต่เปิดรอบ) แยกประเภท → "ขายไประหว่างนับ n" (Cut-off)
--     · ของกำลังมา (ใบโอนเข้าที่ส่งแล้วยังไม่รับ) จำนวน + เลขใบโอน
--     · สินค้า SN: รายการ SN ที่ควรอยู่ตอนนี้ · SN ที่อยู่ตอนเปิดรอบแต่ออกไปแล้ว (ขาย/โอน + เลขบิล) · SN ที่เข้ามาหลังเปิดรอบ · SN กำลังมา
--   การซ่อนยอดแบบ Blind ทำที่ API (/api/pos/count?guide=1) — ฟังก์ชันนี้ให้ service_role เท่านั้น
create or replace function public.pos_count_guide(p_session uuid, p_products uuid[] default null)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; res jsonb;
begin
  select * into s from pos_count_sessions where id=p_session;
  if not found then raise exception 'count_not_found'; end if;
  with ln as (
    select l.product_id, l.track_serial, l.expected_sns
      from pos_count_lines l
     where l.session_id=p_session and (p_products is null or l.product_id = any(p_products))
  ), anc as (   -- รอบนับที่อนุมัติล่าสุดของสินค้านี้ในสาขานี้ (ไม่รวมรอบปัจจุบัน)
    select distinct on (cl.product_id) cl.product_id, cs.approved_at as at, cs.count_no, coalesce(cl.final_qty, cl.count2, cl.count1) as qty
      from pos_count_lines cl join pos_count_sessions cs on cs.id=cl.session_id
     where cs.branch_id=s.branch_id and cs.status='approved' and cs.id<>p_session and not cl.skipped and cs.approved_at is not null
       and cl.product_id in (select product_id from ln)
     order by cl.product_id, cs.approved_at desc
  ), mv as (
    select m.product_id, m.type::text as type, m.qty_delta, m.occurred_at, a.at as anchor_at
      from stock_movements m join ln on ln.product_id=m.product_id left join anc a on a.product_id=m.product_id
     where m.branch_id=s.branch_id
  ), agg as (
    select product_id, sum(qty_delta) as ledger_total,
      sum(qty_delta) filter (where anchor_at is not null and occurred_at <= anchor_at) as at_anchor,
      count(*) filter (where occurred_at >= s.created_at) as n_open
      from mv group by product_id
  ), since_anchor as (
    select product_id, jsonb_object_agg(type, q) as by_type
      from (select product_id, type, sum(qty_delta) q from mv where anchor_at is null or occurred_at > anchor_at group by 1,2) t group by product_id
  ), since_open as (
    select product_id, jsonb_object_agg(type, q) as by_type
      from (select product_id, type, sum(qty_delta) q from mv where occurred_at >= s.created_at group by 1,2) t group by product_id
  ), inc as (   -- ของกำลังมา: ใบโอนเข้าที่ส่งแล้ว ยังรับไม่ครบ
    select ti.product_id, sum(greatest(ti.qty_shipped - ti.qty_received, 0)) as qty, jsonb_agg(distinct t.transfer_no) as docs
      from transfers t join transfer_items ti on ti.transfer_id=t.id
     where t.to_branch_id=s.branch_id and t.status in ('shipped','in_transit','partial_received')
       and ti.product_id in (select product_id from ln) and ti.qty_shipped > ti.qty_received
     group by 1
  ), sn_now as (
    select sr.product_id,
           jsonb_agg(jsonb_build_object('sn', upper(trim(sr.serial_no)), 'st', sr.status) order by sr.serial_no) as list,
           array_agg(upper(trim(sr.serial_no))) as arr
      from serials sr join ln on ln.product_id=sr.product_id and ln.track_serial
     where sr.branch_id=s.branch_id and sr.status in ('in_stock','reserved')
     group by 1
  ), sn_left as (   -- อยู่ตอนเปิดรอบ แต่ตอนนี้ไม่อยู่ในสาขาแล้ว (ขาย/โอนออกระหว่างนับ)
    select ln.product_id,
           jsonb_agg(jsonb_build_object('sn', x, 'st', sr.status, 'order_no', o.order_no, 'branch', b.name, 'at', coalesce(sr.sold_at, sr.updated_at)) order by x) as list
      from ln cross join lateral unnest(ln.expected_sns) x
      left join serials sr on sr.product_id=ln.product_id and upper(trim(sr.serial_no))=x
      left join orders o on o.id=sr.sold_order_id
      left join branches b on b.id=sr.branch_id
     where ln.track_serial and not coalesce(sr.branch_id=s.branch_id and sr.status in ('in_stock','reserved'), false)
     group by 1
  ), sn_inc as (
    select sr.product_id, jsonb_agg(jsonb_build_object('sn', upper(trim(sr.serial_no)), 'doc', t.transfer_no) order by sr.serial_no) as list
      from transfers t join transfer_serials ts on ts.transfer_id=t.id and ts.shipped and not ts.received
      join serials sr on sr.id=ts.serial_id join ln on ln.product_id=sr.product_id and ln.track_serial
     where t.to_branch_id=s.branch_id and t.status in ('shipped','in_transit','partial_received')
     group by 1
  )
  select jsonb_build_object('now', now(), 'opened_at', s.created_at, 'lines', coalesce(jsonb_agg(jsonb_build_object(
      'product_id', ln.product_id,
      'on_hand', coalesce(sl.qty_on_hand, 0),
      'reserved', coalesce(sl.qty_reserved, 0) + coalesce(sl.qty_reserved_order, 0),
      'held', coalesce(sl.qty_held, 0), 'quarantine', coalesce(sl.qty_quarantine, 0),
      'ledger_total', coalesce(ag.ledger_total, 0),
      'anchor', case when a.product_id is null then null else jsonb_build_object('at', a.at, 'count_no', a.count_no, 'qty', a.qty, 'ledger', coalesce(ag.at_anchor, 0)) end,
      'since_anchor', coalesce(sa.by_type, '{}'::jsonb), 'since_open', coalesce(so.by_type, '{}'::jsonb), 'n_open', coalesce(ag.n_open, 0),
      'incoming', coalesce(inc.qty, 0), 'incoming_docs', coalesce(inc.docs, '[]'::jsonb),
      'sns_now', case when ln.track_serial then coalesce(sn.list, '[]'::jsonb) end,
      'sns_left', case when ln.track_serial then coalesce(lf.list, '[]'::jsonb) end,
      'sns_new', case when ln.track_serial then coalesce((select jsonb_agg(x order by x) from unnest(sn.arr) x where not x = any(ln.expected_sns)), '[]'::jsonb) end,
      'sns_incoming', case when ln.track_serial then coalesce(si.list, '[]'::jsonb) end
    )), '[]'::jsonb))
    into res
    from ln
    left join stock_levels sl on sl.branch_id=s.branch_id and sl.product_id=ln.product_id
    left join agg ag on ag.product_id=ln.product_id
    left join anc a on a.product_id=ln.product_id
    left join since_anchor sa on sa.product_id=ln.product_id
    left join since_open so on so.product_id=ln.product_id
    left join inc on inc.product_id=ln.product_id
    left join sn_now sn on sn.product_id=ln.product_id
    left join sn_left lf on lf.product_id=ln.product_id
    left join sn_inc si on si.product_id=ln.product_id;
  return res;
end $$;

revoke all on function public.pos_count_guide(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.pos_count_guide(uuid, uuid[]) to service_role;
