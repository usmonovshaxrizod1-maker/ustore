-- Namuna do'kon: mijozning buyurtma va savati serverga yozilmaydi, har kim asl holatni ko'radi.
-- Yoqish faqat bazadan (platforma egasi): do'kon admini buni o'zi o'zgartira olmaydi.
begin;
alter table public.design_settings add column if not exists demo boolean not null default false;
commit;
