-- 1) UStorE obunasi uchun avtomatik to'lov (Click) yozuvlari.
-- 2) Muddat tugagach 7 kun ogohlantirish, keyin muzlatish, 180 kundan keyin o'chirishga topshiriq.
begin;
create table if not exists public.platform_payments (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.subscription_requests(id) on delete cascade,
  provider text not null default 'CLICK' check (provider in ('CLICK')),
  external_id text not null,
  amount numeric not null check (amount > 0),
  state text not null default 'PREPARED' check (state in ('PREPARED','CONFIRMED','CANCELLED')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique (provider, external_id)
);
create index if not exists platform_payments_request_idx on public.platform_payments(request_id);
alter table public.platform_payments enable row level security;
revoke all on public.platform_payments from public, anon, authenticated;
grant all on public.platform_payments to service_role;

alter table public.notification_templates drop constraint if exists notification_templates_type_check;
alter table public.notification_templates add constraint notification_templates_type_check check (type in (
  'EXPIRY_7D','EXPIRY_3D','EXPIRY_1D','OVERDUE','FROZEN','GRACE_30D','GRACE_7D','GRACE_1D','VISITOR_1D','VISITOR_3D','VISITOR_7D','REACTIVATED','TERMINATED','GRACE_EXTENDED'));
insert into public.notification_templates(type, body) values
  ('OVERDUE', E'⏳ {SHOP_NAME}: obuna muddati tugagan.\nDo''kon yana {DAYS_LEFT} kun ishlaydi, keyin muzlatiladi. To''laganingizda shu kunlar yangi muddatdan olinadi.'),
  ('GRACE_30D', E'⚠️ {SHOP_NAME} muzlatilgan. Ma''lumotlar o''chirilishiga 30 kun qoldi. To''lasangiz, do''kon shu zahoti ochiladi.')
on conflict (type) do nothing;

-- Faqat hali o'zgartirilmagan eski qiymat (60 kun) almashadi. Muzlatilgan do'konlarning sanasiga tegilmaydi.
update public.platform_lifecycle_settings set retention_days = 180 where id and retention_days = 60;
alter table public.platform_lifecycle_settings alter column retention_days set default 180;
commit;
