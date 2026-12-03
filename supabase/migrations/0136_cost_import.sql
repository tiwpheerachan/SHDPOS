-- =====================================================================
-- 0136 นำเข้าต้นทุนสินค้า (Excel) พร้อมประวัติ + ย้อนกลับทั้งชุด
--   ต้นทุนเดิมเป็น 0 เกือบทั้งหมด (Dataverse/JST ไม่ส่งมา) → มูลค่าสต๊อก/กำไรยังไม่มีความหมาย
--   สิทธิ์: ผู้ทำต้องมี report.cost (ตรวจใน RPC) · API ตรวจ product.cost_manage เพิ่ม
-- =====================================================================
create table if not exists pos_cost_batches (
  id uuid primary key default gen_random_uuid(),
  title text not null, file_name text, reason text,
  rows int not null default 0, changed int not null default 0,
  status text not null default 'applied' check (status in ('applied','reverted')),
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  reverted_by uuid references employees(id), reverted_at timestamptz, revert_result jsonb
);
create table if not exists pos_cost_changes (
  batch_id uuid not null references pos_cost_batches(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  old_cost numeric, new_cost numeric not null,
  primary key (batch_id, product_id)
);
create index if not exists pos_cost_changes_product on pos_cost_changes(product_id);
alter table pos_cost_batches enable row level security;
alter table pos_cost_changes enable row level security;

create or replace function pos_import_costs(p_actor uuid, p_meta jsonb, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare b pos_cost_batches; x jsonb; p products; v numeric; n int := 0;
begin
  perform pos_assert_admin_actor(p_actor, 'report.cost');
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'cost_import_empty'; end if;
  if jsonb_array_length(p_rows) > 20000 then raise exception 'cost_import_too_large'; end if;
  insert into pos_cost_batches(title, file_name, reason, rows, created_by)
  values (left(coalesce(nullif(btrim(p_meta->>'title'), ''), 'นำเข้าต้นทุน'), 200), left(p_meta->>'file_name', 200), left(p_meta->>'reason', 500), jsonb_array_length(p_rows), p_actor)
  returning * into b;
  for x in select value from jsonb_array_elements(p_rows) loop
    select * into p from products where id = (x->>'product_id')::uuid for update;
    if not found then raise exception 'cost_import_product_not_found: %', x->>'product_id'; end if;
    v := round((x->>'cost')::numeric, 4);
    if v is null or v < 0 or v > 100000000 then raise exception 'cost_import_invalid: %', p.sku; end if;
    if v is distinct from p.cost then
      insert into pos_cost_changes(batch_id, product_id, old_cost, new_cost) values (b.id, p.id, p.cost, v)
      on conflict (batch_id, product_id) do update set new_cost = excluded.new_cost;
      update products set cost = v, updated_at = now() where id = p.id;
      n := n + 1;
    end if;
  end loop;
  update pos_cost_batches set changed = n where id = b.id;
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, after_data)
  values ('cost_import', p_actor, 'pos_cost_batches', b.id, b.title, jsonb_build_object('rows', b.rows, 'changed', n));
  return jsonb_build_object('batch_id', b.id, 'rows', b.rows, 'changed', n);
end $$;

-- ย้อนกลับทั้งชุด: คืนต้นทุนเดิมเฉพาะรายการที่ยังเป็นค่าที่ชุดนี้ตั้งไว้ (ถูกแก้ทีหลัง = ข้าม แจ้งเป็นรายการชน)
create or replace function pos_revert_cost_batch(p_actor uuid, p_batch uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare b pos_cost_batches; c record; restored int := 0; conflicts jsonb := '[]';
begin
  perform pos_assert_admin_actor(p_actor, 'report.cost');
  select * into b from pos_cost_batches where id = p_batch for update;
  if not found then raise exception 'cost_batch_not_found'; end if;
  if b.status = 'reverted' then raise exception 'cost_batch_already_reverted'; end if;
  for c in select cc.*, p.cost cur, p.sku from pos_cost_changes cc join products p on p.id = cc.product_id where cc.batch_id = p_batch for update of p loop
    if c.cur is not distinct from c.new_cost then
      update products set cost = c.old_cost, updated_at = now() where id = c.product_id; restored := restored + 1;
    else conflicts := conflicts || jsonb_build_array(jsonb_build_object('sku', c.sku, 'current', c.cur)); end if;
  end loop;
  update pos_cost_batches set status = 'reverted', reverted_by = p_actor, reverted_at = now(),
    revert_result = jsonb_build_object('restored', restored, 'conflicts', conflicts, 'reason', p_reason) where id = p_batch;
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, after_data)
  values ('cost_import_revert', p_actor, 'pos_cost_batches', b.id, b.title, jsonb_build_object('restored', restored, 'conflicts', jsonb_array_length(conflicts)));
  return jsonb_build_object('restored', restored, 'conflicts', conflicts);
end $$;
