-- Do'kon bosh sahifasi ko'rinishi: jonli "Vitrina" yoki oddiy ko'rinish,
-- hamda mijoz uchun "Lenta" (bittadan tovar) rejimi.
alter table public.design_settings
  add column if not exists home_layout text not null default 'vitrina',
  add column if not exists home_feed boolean not null default true,
  add column if not exists nav_style text not null default 'wave';

alter table public.design_settings
  drop constraint if exists design_settings_home_layout_check;
alter table public.design_settings
  add constraint design_settings_home_layout_check check (home_layout in ('vitrina', 'classic'));

alter table public.design_settings
  drop constraint if exists design_settings_nav_style_check;
alter table public.design_settings
  add constraint design_settings_nav_style_check check (nav_style in ('wave', 'lamp', 'notch', 'drop', 'classic'));
