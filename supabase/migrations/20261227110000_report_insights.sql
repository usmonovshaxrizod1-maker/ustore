-- Hisobot: do'kon yig'adigan, lekin hisobotda chiqmagan ma'lumotlar.
-- Hammasi bitta so'rovda hisoblanadi, tashqariga faqat tayyor sonlar chiqadi (mijoz ismi va telefoni yo'q).
create or replace function public.ustore_report_insights(p_shop_id uuid, p_from timestamptz, p_to timestamptz)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with o as (
    select id, tg_id, items, status, payment_status, receipt_review_status, cancel_reason, created_at, delivered_at,
           coalesce(payable_total, total_price, 0) as total, delivery_snapshot,
           promo_code, coalesce(promo_discount, 0) as promo, coalesce(tier_discount, 0) as tier, coalesce(vip_discount, 0) as vip,
           (status <> 'CANCELLED' and coalesce(receipt_review_status, '') <> 'REJECTED') as alive
    from public.orders where shop_id = p_shop_id and created_at >= p_from and created_at < p_to
  ), sold as (select * from o where alive and payment_status = 'PAID'),
  goods as (
    select id, name, coalesce(thumb_img, img) as img, coalesce(price, 0) as price, greatest(coalesce(stock, 0), 0) as stock, created_at
    from public.products where shop_id = p_shop_id and deleted_at is null and status <> 'DELETED'
  ),
  looks as (select tg_id, product_id from public.user_recent_views where shop_id = p_shop_id and viewed_at >= p_from and viewed_at < p_to),
  buys as (select distinct o.tg_id, i ->> 'product_id' as product_id from o cross join lateral jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i where o.alive),
  carts as (
    select c.tg_id, c.updated_at, coalesce(sum(coalesce(g.price, b.bundle_price, 0) * greatest(1, coalesce(nullif(i ->> 'qty', '')::numeric, 1))), 0) as total
    from public.cart_logs c cross join lateral jsonb_array_elements(case when jsonb_typeof(c.items) = 'array' then c.items else '[]'::jsonb end) i
    left join goods g on g.id::text = i ->> 'productId'
    left join public.bundles b on b.shop_id = p_shop_id and b.id::text = i ->> 'bundleId' and b.is_active
    where c.shop_id = p_shop_id and c.item_count > 0 group by c.tg_id, c.updated_at
  ),
  buyers as (select distinct tg_id from o where alive),
  carters as (select tg_id from carts where updated_at >= p_from and updated_at < p_to union select tg_id from buyers),
  lookers as (select tg_id from looks union select tg_id from carters),
  seen as (
    select l.product_id, count(*) as people, count(b.tg_id) as bought
    from looks l left join buys b on b.tg_id = l.tg_id and b.product_id = l.product_id::text group by l.product_id
  ),
  recent_sales as (
    select distinct i ->> 'product_id' as product_id from public.orders x
    cross join lateral jsonb_array_elements(case when jsonb_typeof(x.items) = 'array' then x.items else '[]'::jsonb end) i
    where x.shop_id = p_shop_id and x.created_at >= now() - interval '60 days' and x.status <> 'CANCELLED'
  ),
  asleep as (select g.* from goods g where g.stock > 0 and g.created_at < now() - interval '60 days' and not exists (select 1 from recent_sales r where r.product_id = g.id::text)),
  stars as (select rating, reply, body from public.product_reviews where shop_id = p_shop_id and not is_hidden and created_at >= p_from and created_at < p_to),
  returned as (select reason, refund_amount, status from public.order_returns where shop_id = p_shop_id and requested_at >= p_from and requested_at < p_to)
  select jsonb_build_object(
    'funnel', jsonb_build_object('looked', (select count(*) from lookers), 'carted', (select count(*) from carters), 'bought', (select count(*) from buyers)),
    'left', (select jsonb_build_object('people', count(*), 'total', coalesce(sum(total), 0)) from carts where updated_at < now() - interval '30 minutes' and updated_at >= now() - interval '30 days' and total > 0),
    'looked', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select g.id, g.name, g.img, s.people, s.bought from seen s join goods g on g.id = s.product_id where s.people >= 3 and s.bought * 5 <= s.people order by s.people - s.bought desc, g.name limit 5) t),
    'waiting', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select g.id, g.name, g.img, g.stock, count(distinct n.tg_id) as people from public.stock_notifications n join goods g on g.id = n.product_id where n.shop_id = p_shop_id and n.notified_at is null group by g.id, g.name, g.img, g.stock order by people desc, g.name limit 5) t),
    'liked', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select g.id, g.name, g.img, count(*) as people from public.user_favorites f join goods g on g.id = f.product_id where f.shop_id = p_shop_id group by g.id, g.name, g.img order by people desc, g.name limit 5) t),
    'reviews', (select jsonb_build_object('count', count(*), 'average', coalesce(round(avg(rating), 1), 0), 'waiting', count(*) filter (where reply is null and body is not null),
      'stars', jsonb_build_array(count(*) filter (where rating = 1), count(*) filter (where rating = 2), count(*) filter (where rating = 3), count(*) filter (where rating = 4), count(*) filter (where rating = 5))) from stars),
    'hours', (select jsonb_agg(coalesce(h.n, 0) order by s.h) from generate_series(0, 23) s(h) left join (select extract(hour from created_at at time zone 'Asia/Tashkent')::int as h, count(*) as n from o where alive group by 1) h on h.h = s.h),
    'delivery', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select coalesce(delivery_snapshot ->> 'kind', 'UNKNOWN') as kind, case when delivery_snapshot ->> 'kind' = 'POST' then coalesce(delivery_snapshot ->> 'providerName', '') else '' end as name, count(*) as orders from o where alive group by 1, 2 order by 3 desc limit 6) t),
    'deliveryHours', (select round((percentile_cont(0.5) within group (order by extract(epoch from delivered_at - created_at)) / 3600)::numeric, 1) from o where status = 'DELIVERED' and delivered_at > created_at),
    'discounts', (select jsonb_build_object('orders', count(*) filter (where promo + tier + vip > 0), 'promo', coalesce(sum(promo), 0), 'tier', coalesce(sum(tier), 0), 'vip', coalesce(sum(vip), 0),
      'codes', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select promo_code as code, count(*) as orders, sum(total) as sales, sum(promo) as given from sold where promo_code is not null group by promo_code order by sales desc limit 5) t)) from sold),
    'cancelReasons', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select left(btrim(cancel_reason), 80) as reason, count(*) as orders from o where status = 'CANCELLED' and btrim(coalesce(cancel_reason, '')) <> '' group by 1 order by 2 desc, 1 limit 5) t),
    'returns', (select jsonb_build_object('count', count(*), 'refunded', coalesce(sum(refund_amount), 0),
      'reasons', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (select left(btrim(reason), 80) as reason, count(*) as orders from returned group by 1 order by 2 desc, 1 limit 5) t)) from returned),
    'stock', (select jsonb_build_object('units', coalesce(sum(stock), 0), 'value', coalesce(sum(stock * price), 0), 'asleep', (select count(*) from asleep), 'asleepValue', (select coalesce(sum(stock * price), 0) from asleep)) from goods)
  )
$$;
revoke all on function public.ustore_report_insights(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.ustore_report_insights(uuid, timestamptz, timestamptz) to service_role;
