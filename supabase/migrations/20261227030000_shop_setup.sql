-- Do'konni qadamba-qadam ochish: qaysi qadamda to'xtagani va mijozlarga ochiqligi.
-- Bo'sh (null) = eski do'kon, ochiq. Bundan keyin yaratilgan do'kon yopiq boshlanadi.
alter table public.design_settings add column if not exists setup jsonb
  check (setup is null or (jsonb_typeof(setup) = 'object' and jsonb_typeof(setup->'open') = 'boolean'));
-- Sozlama qatori yo'q eski do'konlar ham ochiqligicha qoladi (standart qiymat ularga tegmasin).
insert into public.design_settings (shop_id, setup)
select s.id, null from public.shops s where not exists (select 1 from public.design_settings d where d.shop_id = s.id);
alter table public.design_settings alter column setup set default '{"open": false, "step": 0}'::jsonb;
