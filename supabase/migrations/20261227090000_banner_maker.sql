-- Banner yasash: kompyuter uchun keng rasm va bannerning bezagi (fon, yozuv joyi, tovarlar).
-- Eski bannerlar o'zgarmaydi: ikkala ustun ham bo'sh bo'lishi mumkin.
begin;
alter table public.banners add column if not exists image_wide_url text;
alter table public.banners add column if not exists design jsonb;
commit;
