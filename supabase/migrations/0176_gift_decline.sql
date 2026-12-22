-- 0176: ของแถมแคมเปญ — พนักงานเอาออก/ลดจำนวนได้ (ของหมด หรือลูกค้าไม่รับ)
--   เครื่องต้องบอกชัดด้วย declined_qty: qty ที่ให้ + declined_qty = สิทธิ์เต็มเสมอ (ให้เกินสิทธิ์ไม่ได้)
--   ไม่ส่งมา = ต้องครบเหมือนเดิม (ของแถมหายเงียบ ๆ ยังถูกปฏิเสธ) · บันทึกใน promo_snapshot.gifts_declined พร้อมเหตุ out/declined
--   แก้เฉพาะจุดบนฟังก์ชันที่ใช้อยู่ (จาก 0132) — จุดที่ต้องแก้ไม่ตรง = หยุด ไม่แก้ครึ่ง ๆ
do $mig$
declare d text := pg_get_functiondef('public.pos_promoted_quote(uuid,uuid,jsonb,text,integer,jsonb,boolean)'::regprocedure);
  r text[]; edits text[][] := array[
    ['skipped jsonb:=''[]'';', 'skipped jsonb:=''[]'';declined_n int;declined jsonb:=''[]'';'],
    ['  select * into pr from products where id=(request->>''product_id'')::uuid for share;',
     $x$  -- ไม่รับ/รับไม่ครบ (0176)
  declined_n:=coalesce((request->>'declined_qty')::int,0);
  if declined_n<0 or (request->>'qty')::numeric<0 or (request->>'qty')::numeric+declined_n<>(opt->>'qty')::int or(request->>'unit_price')::numeric<>0 then raise exception 'campaign_gift_mismatch';end if;
  if declined_n>0 then
   declined:=declined||jsonb_build_array(jsonb_build_object('campaign_id',gift->>'campaign_id','product_id',opt->>'product_id','qty',declined_n,'entitled',(opt->>'qty')::int,'group',gift->>'group',
    'reason',case when pos_sellable_qty(p_branch,(opt->>'product_id')::uuid)<(opt->>'qty')::numeric then 'out' else 'declined' end));
   if (request->>'qty')::numeric=0 then
    if jsonb_array_length(coalesce(request->'serials','[]'))<>0 then raise exception 'gift_serial_count_mismatch';end if;
    continue;
   end if;
   opt:=opt||jsonb_build_object('qty',(request->>'qty')::int);
  end if;
  select * into pr from products where id=(request->>'product_id')::uuid for share;$x$],
    ['''gifts_skipped'',skipped)', '''gifts_skipped'',skipped,''gifts_declined'',declined)']
  ];
begin
  if position('declined_n' in d) > 0 then return; end if;
  for i in 1..array_length(edits,1) loop
    if (length(d)-length(replace(d,edits[i][1],'')))/length(edits[i][1]) <> 1 then raise exception 'pos_promoted_quote ไม่ตรงกับที่คาด (จุดที่ %)', i; end if;
    d := replace(d, edits[i][1], edits[i][2]);
  end loop;
  execute d;
end $mig$;
