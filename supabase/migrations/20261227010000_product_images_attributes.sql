-- Tovarda 3 tagacha rasm (asosiysi products.img, qolgan 2 tasi images) va xususiyatlar.
alter table public.products
  add column if not exists images jsonb not null default '[]'::jsonb,
  add column if not exists attributes jsonb not null default '{}'::jsonb;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_images_shape') then
    alter table public.products add constraint products_images_shape
      check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 2);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_attributes_shape') then
    alter table public.products add constraint products_attributes_shape
      check (jsonb_typeof(attributes) = 'object');
  end if;
end $$;
