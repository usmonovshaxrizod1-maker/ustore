-- Mijoz izohlari: baho, matn, 3 tagacha rasm. Faqat o'sha tovarni olgan va
-- buyurtmasi yetkazilgan mijoz yozadi (tekshiruv shop-api ichida), bitta tovarga bitta izoh.
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  order_id bigint,
  tg_id text not null,
  author_name text,
  rating smallint not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 1000),
  images jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 3),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_at timestamptz,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, product_id, tg_id)
);
create index if not exists product_reviews_product_idx on public.product_reviews (shop_id, product_id, created_at desc) where not is_hidden;
create index if not exists product_reviews_shop_idx on public.product_reviews (shop_id, created_at desc);

alter table public.product_reviews enable row level security;
revoke all on table public.product_reviews from public, anon, authenticated;
grant all on table public.product_reviews to service_role;

-- Kartadagi yulduzlar uchun: do'konning hamma tovarlari bo'yicha bitta so'rov.
create or replace function public.ustore_review_stats(p_shop_id uuid)
returns table (product_id uuid, average numeric, total integer)
language sql stable security definer set search_path = '' as $$
  select r.product_id, round(avg(r.rating), 1), count(*)::integer
  from public.product_reviews r
  where r.shop_id = p_shop_id and not r.is_hidden
  group by r.product_id
$$;
revoke all on function public.ustore_review_stats(uuid) from public, anon, authenticated;
grant execute on function public.ustore_review_stats(uuid) to service_role;
