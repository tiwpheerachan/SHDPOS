-- =====================================================================
-- 0170 ตรวจนับสาขาที่ผูก OneWarehouse แบบรายเลข SN — "SN ไหนควรอยู่แต่ไม่ถูกสแกน"
--   เดิม (0073): OW ไม่มี API รายการ SN ของคลัง → สาขา OW รู้แค่ว่า SN ที่สแกนถูก/ผิด แต่บอกไม่ได้ว่าเลขไหนหาย (missing_sns = ว่าง)
--   ใหม่: OW มี GET /serials?warehouseId=&sku= แล้ว → API ดึงรายการ SN ที่คลังกลางบอกว่าอยู่สาขานี้ (ต่อ SKU) เก็บไว้ที่บรรทัด
--         หลังส่งตรวจ: missing_sns = SN ที่คลังกลางบอกว่าควรอยู่ − SN ที่สแกนได้ (ยังเป็นรายงาน — สาขา OW ไม่ปรับยอดใน POS เหมือนเดิม)
-- =====================================================================
alter table pos_count_lines add column if not exists ow_expected_sns text[];
alter table pos_count_lines add column if not exists ow_expected_at timestamptz;

-- เก็บรายการ SN ที่คลังกลางบอกว่าอยู่สาขานี้ (เรียกจาก API ก่อนส่งตรวจ · เฉพาะรอบที่ยังนับอยู่)
create or replace function public.pos_count_set_ow_expected(p_session uuid, p_product uuid, p_sns text[])
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_sns is null then raise exception 'count_invalid_ow_expected'; end if;
  update pos_count_lines l
     set ow_expected_sns = (select coalesce(array_agg(distinct upper(trim(x)) order by upper(trim(x))), '{}') from unnest(p_sns) x where nullif(trim(x), '') is not null),
         ow_expected_at = now()
    from pos_count_sessions s
   where s.id = l.session_id and l.session_id = p_session and l.product_id = p_product
     and s.ow_linked and s.status in ('counting', 'recount');
end $$;
revoke all on function public.pos_count_set_ow_expected(uuid, uuid, text[]) from public, anon, authenticated;
grant execute on function public.pos_count_set_ow_expected(uuid, uuid, text[]) to service_role;

-- SN หาย = ที่คลังกลางบอกว่าอยู่ − ที่สแกนได้ (ไม่สนตัวพิมพ์/ช่องว่าง)
create or replace function public.pos_count_ow_miss(p_expected text[], p_scanned text[])
returns text[] language sql immutable set search_path = public, pg_temp as $$
  select coalesce(array_agg(x order by x), '{}') from unnest(p_expected) x
   where not (x = any (select upper(trim(y)) from unnest(coalesce(p_scanned, '{}')) y))
$$;

-- หลังส่งตรวจ: เติม missing_sns + sn_check verdict 'missing' (หน้าจอ/สรุป/AI นับ "หาย" จาก sn_check) · ไม่แตะยอด/สต๊อก (รายงานอย่างเดียว)
--   ลบรายการ missing เดิมก่อนเติม = เรียกซ้ำได้ไม่ซ้ำ
create or replace function public.pos_count_apply_ow_missing(p_session uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  update pos_count_lines l
     set missing_sns = pos_count_ow_miss(l.ow_expected_sns, coalesce(l.count2_sns, l.count1_sns)),
         sn_check = coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(l.sn_check, '[]')) e where e->>'verdict' <> 'missing'), '[]'::jsonb)
                    || coalesce((select jsonb_agg(jsonb_build_object('sn', x, 'verdict', 'missing', 'status', 'คลังกลางบอกว่าอยู่สาขานี้ แต่ไม่ถูกสแกน'))
                                   from unnest(pos_count_ow_miss(l.ow_expected_sns, coalesce(l.count2_sns, l.count1_sns))) x), '[]'::jsonb)
    from pos_count_sessions s
   where s.id = l.session_id and l.session_id = p_session and s.ow_linked
     and l.track_serial and not l.skipped and l.ow_expected_sns is not null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.pos_count_apply_ow_missing(uuid) from public, anon, authenticated;
grant execute on function public.pos_count_apply_ow_missing(uuid) to service_role;
