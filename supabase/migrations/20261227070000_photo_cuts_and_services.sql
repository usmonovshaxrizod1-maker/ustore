-- 1) Xizmatni alohida buyurtma qilish (oldin server "invalid_kind" qaytarardi).
-- 2) Fon kesish: chiptalar, oylik hisob, qo'shimcha paket.
-- 3) 3D zal: oylik xizmat muddati.
begin;
alter table public.subscription_request_addons drop constraint if exists subscription_request_addons_code_check;
alter table public.subscription_request_addons add constraint subscription_request_addons_code_check check (code in ('CATALOG_SETUP','MANAGED_DOMAIN','PHOTO_CUTS','HALL_3D'));
-- Bazada bir xil ishni qiladigan ikkita eski qoida bor edi: biri alohida xizmatni, ikkinchisi o'chirilgan do'kon arizasini rad etardi.
alter table public.subscription_requests drop constraint if exists subscription_requests_shop_kind_check;
alter table public.subscription_requests drop constraint if exists subscription_requests_kind_shop_check;
alter table public.subscription_requests add constraint subscription_requests_kind_shop_check check (((kind='NEW_SHOP' and shop_id is null) or (kind in ('UPGRADE','ADDON_SERVICE') and (shop_id is not null or archived_shop_id is not null))));

create or replace function public.ustore_submit_web_subscription(p_user text,p_key text,p_input jsonb,p_values jsonb,p_prepared_id uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
 r public.subscription_requests;
 kind_value text:=p_values->>'kind';
 shop_value uuid:=(p_values->>'shop_id')::uuid;
 addon_values jsonb:=coalesce(p_values->'addons','[]'::jsonb);
 addon jsonb;
 tariff_amount numeric:=(p_values->>'tariff_price_snapshot')::numeric;
 addon_amount numeric:=0;
 total_amount numeric;
begin
 if p_user is null or p_key is null or length(p_key) not between 16 and 200 or kind_value not in ('NEW_SHOP','UPGRADE','ADDON_SERVICE') then raise exception 'invalid_submission';end if;
 if jsonb_typeof(addon_values)<>'array' or jsonb_array_length(addon_values)>4 or (kind_value='UPGRADE' and jsonb_array_length(addon_values)>0) or (kind_value='ADDON_SERVICE' and (jsonb_array_length(addon_values)=0 or tariff_amount<>0)) then raise exception 'invalid_subscription_addons';end if;
 for addon in select value from jsonb_array_elements(addon_values) loop
   if addon->>'code' not in ('CATALOG_SETUP','MANAGED_DOMAIN','PHOTO_CUTS','HALL_3D')
     or (addon->>'quantity')::integer not between 1 and 10
     or (addon->>'unitPrice')::numeric < 0
     or (addon->>'totalPrice')::numeric <> (addon->>'unitPrice')::numeric * (addon->>'quantity')::integer
     then raise exception 'invalid_subscription_addons';end if;
   addon_amount:=addon_amount+(addon->>'totalPrice')::numeric;
 end loop;
 total_amount:=coalesce((p_values->>'total_price_snapshot')::numeric,tariff_amount+addon_amount);
 if total_amount is null or total_amount <> tariff_amount+addon_amount then raise exception 'invalid_subscription_total';end if;
 perform pg_advisory_xact_lock(hashtextextended('subscription:'||p_user,0));
 -- Same eligibility as the existing draft-purge RPC, scoped to this buyer.
 delete from public.subscription_requests where requester_telegram_id=p_user::bigint
   and status='NEW' and payment_claimed_at is null and payment_deadline_at<=now();
 select * into r from public.subscription_requests where requester_telegram_id=p_user::bigint and web_submission_key=p_key;
 if found then
  if r.web_submission_input is distinct from p_input then raise exception 'submission_payload_conflict';end if;
  return jsonb_build_object('requestId',r.id,'status',r.status,'replayed',true,'hasReceipt',r.receipt_storage_path is not null,'paymentClaimedAt',r.payment_claimed_at,'totalPrice',coalesce(r.total_price_snapshot,r.tariff_price_snapshot));
 end if;
 if exists(select 1 from public.subscription_requests where requester_telegram_id=p_user::bigint and kind=kind_value and status='NEW' and payment_method is not null and (kind_value='NEW_SHOP' or shop_id=shop_value) and (p_prepared_id is null or id<>p_prepared_id)) then raise exception 'request_already_pending';end if;
 if p_prepared_id is not null then
  select * into r from public.subscription_requests where id=p_prepared_id and requester_telegram_id=p_user::bigint for update;
  if not found or r.kind<>'NEW_SHOP' or kind_value<>'NEW_SHOP' or r.status<>'NEW' or r.payment_claimed_at is not null or r.web_submission_key is not null then raise exception 'submission_draft_conflict';end if;
  if r.payment_deadline_at is not null and r.payment_deadline_at<now() then raise exception 'submission_draft_expired';end if;
 else
  insert into public.subscription_requests(requester_telegram_id,requested_by_user_id,kind,shop_id,tariff_id,tariff_name_snapshot,tariff_price_snapshot,tariff_product_limit_snapshot)
  values(p_user::bigint,p_user::bigint,kind_value,shop_value,(p_values->>'tariff_id')::uuid,p_values->>'tariff_name_snapshot',tariff_amount,(p_values->>'tariff_product_limit_snapshot')::integer) returning * into r;
 end if;
 update public.subscription_requests set
  owner_telegram_id=(p_values->>'owner_telegram_id')::bigint,requested_shop_name=p_values->>'requested_shop_name',requested_bot_name=p_values->>'requested_bot_name',requested_bot_bio=p_values->>'requested_bot_bio',
  tariff_id=(p_values->>'tariff_id')::uuid,tariff_name_snapshot=p_values->>'tariff_name_snapshot',tariff_price_snapshot=tariff_amount,total_price_snapshot=total_amount,tariff_product_limit_snapshot=(p_values->>'tariff_product_limit_snapshot')::integer,
  billing_period=p_values->>'billing_period',duration_days=(p_values->>'duration_days')::integer,upgrade_action=p_values->>'upgrade_action',payment_method=p_values->>'payment_method',payment_method_id=(p_values->>'payment_method_id')::uuid,
  web_submission_key=p_key,web_submission_input=p_input,updated_at=clock_timestamp(),payment_deadline_at=case when kind_value='NEW_SHOP' then coalesce(payment_deadline_at,now()+interval '1 hour') else null end
 where id=r.id returning * into r;
 for addon in select value from jsonb_array_elements(addon_values) loop
   insert into public.subscription_request_addons(request_id,code,quantity,unit_price,total_price,details)
   values(r.id,addon->>'code',(addon->>'quantity')::integer,(addon->>'unitPrice')::numeric,(addon->>'totalPrice')::numeric,addon->'details');
 end loop;
 return jsonb_build_object('requestId',r.id,'status',r.status,'replayed',false,'hasReceipt',false,'paymentClaimedAt',null,'totalPrice',total_amount);
end $$;
revoke all on function public.ustore_submit_web_subscription(text,text,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.ustore_submit_web_subscription(text,text,jsonb,jsonb,uuid) to service_role;

alter table public.shop_settings add column if not exists cut_credits integer not null default 0 check (cut_credits >= 0);
-- 3D zal: muddati va 3 kunlik bepul sinov ishlatilgan vaqti. Do'kon ochilishida design_settings bilan birga o'qiladi.
alter table public.design_settings add column if not exists hall_until timestamptz;
alter table public.design_settings add column if not exists hall_tried_at timestamptz;

-- To'lov tasdiqlanishi bilan paket va 3D zal o'zi yoqiladi, admin qo'lda hech narsa qilmaydi.
create or replace function public.ustore_apply_paid_services() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='APPROVED' and old.status is distinct from 'APPROVED' and new.shop_id is not null then
    update shop_settings s set cut_credits=s.cut_credits+100*a.quantity from subscription_request_addons a
      where a.request_id=new.id and a.code='PHOTO_CUTS' and a.status='PENDING' and s.shop_id=new.shop_id;
    insert into design_settings(shop_id) select new.shop_id where exists(select 1 from subscription_request_addons a where a.request_id=new.id and a.code='HALL_3D') on conflict do nothing;
    update design_settings s set hall_until=greatest(now(),coalesce(s.hall_until,now()))+make_interval(days=>30*a.quantity) from subscription_request_addons a
      where a.request_id=new.id and a.code='HALL_3D' and a.status='PENDING' and s.shop_id=new.shop_id;
    update subscription_request_addons set status='COMPLETED',started_at=now(),completed_at=now(),updated_at=clock_timestamp()
      where request_id=new.id and code in ('PHOTO_CUTS','HALL_3D') and status='PENDING';
  end if;
  return new;
end $$;
revoke all on function public.ustore_apply_paid_services() from public,anon,authenticated;
drop trigger if exists subscription_requests_paid_services on public.subscription_requests;
create trigger subscription_requests_paid_services after update of status on public.subscription_requests for each row execute function public.ustore_apply_paid_services();

create table if not exists public.photo_cuts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  tg_id bigint not null,
  status text not null default 'OPEN' check (status in ('OPEN','TAKEN','ACCEPTED')),
  created_at timestamptz not null default now(),
  taken_at timestamptz,
  accepted_at timestamptz
);
create index if not exists photo_cuts_taken_idx on public.photo_cuts(taken_at) where taken_at is not null;
create index if not exists photo_cuts_shop_idx on public.photo_cuts(shop_id, created_at);
-- Super adminga bir marta yuboriladigan xabarlar (masalan: shu oyda limit tugayapti).
create table if not exists public.platform_notices (key text primary key, created_at timestamptz not null default now());
alter table public.photo_cuts enable row level security;
alter table public.platform_notices enable row level security;
revoke all on public.photo_cuts, public.platform_notices from public, anon, authenticated;
grant all on public.photo_cuts, public.platform_notices to service_role;

-- Cloudflare hisobi kalendar oy bo'yicha (UTC).
create or replace function public.ustore_cut_month() returns timestamptz language sql stable set search_path=public as $$ select date_trunc('month', now() at time zone 'utc') at time zone 'utc' $$;
create or replace function public.ustore_cut_state(p_shop uuid) returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'accepted', (select count(*) from photo_cuts where shop_id=p_shop and status='ACCEPTED' and accepted_at>=ustore_cut_month()),
    'taken', (select count(*) from photo_cuts where shop_id=p_shop and taken_at>=ustore_cut_month()),
    'all', (select count(*) from photo_cuts where taken_at>=ustore_cut_month()),
    'credits', coalesce((select cut_credits from shop_settings where shop_id=p_shop),0));
$$;
-- Chipta bir marta va 10 daqiqa ichida ishlaydi. Javob: shu oyda hammasi bo'lib nechta kesilgani, -1 = yaroqsiz.
create or replace function public.ustore_take_cut(p_ticket uuid) returns integer language plpgsql security definer set search_path=public as $$
begin
  update photo_cuts set status='TAKEN', taken_at=now() where id=p_ticket and status='OPEN' and created_at>now()-interval '10 minutes';
  if not found then return -1; end if;
  return (select count(*) from photo_cuts where taken_at>=ustore_cut_month());
end $$;
-- Faqat egasi "Qo'yish" bosgani hisobga olinadi; tarifdagi soni tugagan bo'lsa paketdan yechiladi.
create or replace function public.ustore_accept_cut(p_shop uuid, p_ticket uuid, p_quota integer) returns boolean language plpgsql security definer set search_path=public as $$
begin
  perform 1 from shop_settings where shop_id=p_shop for update;
  update photo_cuts set status='ACCEPTED', accepted_at=now() where id=p_ticket and shop_id=p_shop and status='TAKEN';
  if not found then return false; end if;
  if (select count(*) from photo_cuts where shop_id=p_shop and status='ACCEPTED' and accepted_at>=ustore_cut_month()) > p_quota then
    update shop_settings set cut_credits=greatest(0,cut_credits-1) where shop_id=p_shop;
  end if;
  return true;
end $$;
revoke all on function public.ustore_cut_month(), public.ustore_cut_state(uuid), public.ustore_take_cut(uuid), public.ustore_accept_cut(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.ustore_cut_month(), public.ustore_cut_state(uuid), public.ustore_take_cut(uuid), public.ustore_accept_cut(uuid,uuid,integer) to service_role;
commit;
