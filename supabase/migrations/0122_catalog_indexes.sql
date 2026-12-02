-- 0122 index สำหรับแคตตาล็อก (join products ↔ dv_skus)
create index if not exists products_dv_sku_idx on products (dv_sku_id) where dv_sku_id is not null;
create index if not exists stock_levels_product_idx on stock_levels (product_id);
