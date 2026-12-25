-- Dizayn qoralamasi (admin ko'rib chiqib "Do'konga yuboradi"), qo'shimcha
-- ko'rinish variantlari va ikkinchi (kvadrat) logo. Faqat qo'shimcha ustunlar.
alter table public.design_settings
  add column if not exists style jsonb not null default '{}'::jsonb,
  add column if not exists draft jsonb,
  add column if not exists draft_updated_at timestamptz;

alter table public.shop_settings
  add column if not exists logo_square_url text;
