-- Savatdan bittalab qaytarilgan tovar tozalash paytida o'chib ketmasin.
begin;
CREATE OR REPLACE FUNCTION public.ustore_restore_trash_items(p_shop_id uuid, p_batch_id uuid, p_product_ids uuid[], p_actor_tg_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  v_pending_count int;
  v_restored_count int;
begin
  perform 1 from public.trash_batches where shop_id = p_shop_id and id = p_batch_id for update;
  select count(*) into v_pending_count from public.trash_batch_items
   where shop_id = p_shop_id and batch_id = p_batch_id and product_id = any(p_product_ids) and status = 'PENDING';
  if v_pending_count <> array_length(p_product_ids, 1) then
    raise exception 'product_set_changed:%', p_batch_id;
  end if;

  update public.products p set
    status = case when coalesce(p.stock,0) > 0 then 'ACTIVE' else 'OUT_OF_STOCK' end,
    deleted_at = null
   where p.shop_id = p_shop_id and p.id = any(p_product_ids);

  update public.trash_batch_items set status = 'RESTORED', acted_at = now(), acted_by = p_actor_tg_id
   where shop_id = p_shop_id and batch_id = p_batch_id and product_id = any(p_product_ids) and status = 'PENDING';
  get diagnostics v_restored_count = row_count;

  -- Qaytarilgan tovar savat yozuvidan ham chiqadi, aks holda 24 soatdan keyin butunlay o'chib ketadi.
  update public.trash_batches b set
    product_ids = (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(b.product_ids) x where x::uuid <> all(p_product_ids)),
    restored_at = case when coalesce(jsonb_array_length(b.category_ids), 0) = 0
      and not exists (select 1 from public.trash_batch_items i where i.shop_id = p_shop_id and i.batch_id = p_batch_id and i.status = 'PENDING') then now() else b.restored_at end
   where b.shop_id = p_shop_id and b.id = p_batch_id;

  return jsonb_build_object('restoredCount', v_restored_count);
end;
$function$;

CREATE OR REPLACE FUNCTION public.ustore_purge_trash_batch(p_shop_id uuid, p_batch_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare
  v_batch public.trash_batches;
  v_image_urls jsonb;
  v_product_count int;
  v_category_count int;
begin
  select * into v_batch
    from public.trash_batches
   where shop_id = p_shop_id and id = p_batch_id
   for update;

  if not found then
    raise exception 'trash_batch_not_found:%', p_batch_id;
  end if;
  if v_batch.restored_at is not null or v_batch.purged_at is not null then
    raise exception 'batch_not_purgeable:%', p_batch_id;
  end if;

  select coalesce(jsonb_agg(img) filter (where img is not null), '[]'::jsonb), count(*)
    into v_image_urls, v_product_count
    from public.products
   where shop_id = p_shop_id
     and status = 'DELETED'
     and id in (select (x)::uuid from jsonb_array_elements_text(v_batch.product_ids) x);

  -- Product-owned dependent rows use ON DELETE CASCADE and are removed with
  -- the products. Delete products before categories so category references
  -- cannot block a category batch purge.
  delete from public.products
   where shop_id = p_shop_id
     and status = 'DELETED'
     and id in (select (x)::uuid from jsonb_array_elements_text(v_batch.product_ids) x);

  select count(*) into v_category_count
    from public.categories
   where shop_id = p_shop_id
     and id in (select (x)::uuid from jsonb_array_elements_text(v_batch.category_ids) x);

  -- Defensive detach for any product that was not part of the original batch
  -- but still points at a category being permanently removed.
  update public.products
     set category_id = null
   where shop_id = p_shop_id
     and category_id in (select (x)::uuid from jsonb_array_elements_text(v_batch.category_ids) x);

  -- Self-FK is ON DELETE RESTRICT. Detach batch nodes first so parent/child
  -- deletion order is irrelevant inside this permanent purge transaction.
  update public.categories
     set parent_id = null
   where shop_id = p_shop_id
     and id in (select (x)::uuid from jsonb_array_elements_text(v_batch.category_ids) x);

  -- trash_batches has composite (shop_id, root_category_id) ON DELETE SET NULL.
  -- Explicitly NULL only root_category_id, otherwise PostgreSQL may try to NULL
  -- shop_id as well, which is NOT NULL.
  update public.trash_batches
     set root_category_id = null
   where shop_id = p_shop_id and id = p_batch_id;

  delete from public.categories
   where shop_id = p_shop_id
     and id in (select (x)::uuid from jsonb_array_elements_text(v_batch.category_ids) x);

  update public.trash_batch_items
     set status = 'PURGED', acted_at = now()
   where shop_id = p_shop_id and batch_id = p_batch_id and status = 'PENDING';

  update public.trash_batches
     set purged_at = now()
   where shop_id = p_shop_id and id = p_batch_id;

  return jsonb_build_object(
    'imageUrls', v_image_urls,
    'productCount', v_product_count,
    'categoryCount', v_category_count
  );
end;
$function$;
commit;
