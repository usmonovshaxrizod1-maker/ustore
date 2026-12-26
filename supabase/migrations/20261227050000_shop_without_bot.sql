-- Do'kon botsiz ham ochiladi, odam Telegramsiz (faqat Google bilan) ham ishlay oladi.
-- Ikkalasida ham haqiqiy Telegram raqami o'rnida vaqtinchalik ichki raqam turadi:
--   odam 800000000000001 dan, bot 900000000000001 dan (haqiqiy raqamlar bundan ancha kichik).
-- Keyin haqiqiysi ulanganda ichki raqam o'sha bilan almashtiriladi.
begin;

create sequence if not exists public.ustore_local_person_seq;
create sequence if not exists public.ustore_local_bot_seq;
revoke all on sequence public.ustore_local_person_seq, public.ustore_local_bot_seq from public, anon, authenticated;
alter table public.accounts add column if not exists local_id bigint unique;

create or replace function public.ustore_local_person(p_account uuid) returns bigint
language plpgsql security definer set search_path=public as $$
declare v bigint;
begin
  select local_id into v from accounts where id=p_account for update;
  if not found then raise exception 'account_not_found'; end if;
  if v is null then
    v := 800000000000000 + nextval('ustore_local_person_seq');
    update accounts set local_id=v where id=p_account;
  end if;
  return v;
end $$;

-- To'lovi tasdiqlangan arizaga BITTA do'kon ochadi. Qayta chaqirilsa o'sha do'konni qaytaradi.
create or replace function public.ustore_open_shop_for_request(p_request uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare r subscription_requests; v_shop uuid;
begin
  select * into r from subscription_requests where id=p_request for update;
  if not found then raise exception 'request_not_found'; end if;
  if r.kind <> 'NEW_SHOP' or r.status <> 'APPROVED' then raise exception 'payment_not_approved'; end if;
  if r.applied_shop_id is not null then return r.applied_shop_id; end if;
  if r.owner_telegram_id is null or coalesce(trim(r.requested_shop_name),'') = '' then raise exception 'request_provisioning_data_missing'; end if;
  v_shop := (ustore_create_shop_provisioning(r.owner_telegram_id, 900000000000000 + nextval('ustore_local_bot_seq'), null, null, '', '', null)->>'shopId')::uuid;
  update shop_settings set name=trim(r.requested_shop_name) where shop_id=v_shop;
  update subscription_requests set applied_shop_id=v_shop where id=p_request;
  return v_shop;
end $$;

-- Haqiqiy bot keyin ulanadi: faqat vaqtinchalik raqam almashtiriladi, ishlab turgan bot emas.
create or replace function public.ustore_attach_shop_bot(
  p_shop uuid, p_bot bigint, p_username text, p_name text, p_ciphertext text, p_iv text, p_last4 text
) returns void
language plpgsql security definer set search_path=public as $$
declare v_current bigint; v_holder uuid;
begin
  if p_bot >= 900000000000000 or coalesce(p_ciphertext,'')='' or coalesce(p_iv,'')='' then raise exception 'invalid_bot'; end if;
  select telegram_bot_id into v_current from shop_bots where shop_id=p_shop for update;
  if not found then raise exception 'shop_not_found'; end if;
  select shop_id into v_holder from shop_bots where telegram_bot_id=p_bot;
  if v_holder is not null and v_holder <> p_shop then raise exception 'bot_already_connected'; end if;
  if v_current < 900000000000000 and v_current <> p_bot then raise exception 'shop_has_bot'; end if;
  update shop_bots set telegram_bot_id=p_bot, bot_username=p_username, bot_name=p_name,
    token_ciphertext=p_ciphertext, token_iv=p_iv, token_last4=p_last4, status='ACTIVE' where shop_id=p_shop;
end $$;

-- Bir odamning hamma yozuvini ichki raqamdan haqiqiy Telegram raqamiga o'tkazadi.
create or replace function public.ustore_move_person(p_from bigint, p_to bigint, p_from_account uuid, p_to_account uuid) returns void
language plpgsql security definer set search_path=public as $$
declare c record; r record;
  -- Ikkalasida ham bor bo'lsa, eskisi tashlab yuborilsa bo'ladigan jadvallar.
  spare constant text[] := array['user_favorites','user_recent_views','shop_legal_consents','cart_logs','stock_notifications','checkout_drafts',
    'web_carts','web_cart_merge_receipts','web_cart_mutation_receipts','membership_roles','shop_staff_permission_overrides',
    'platform_visitor_tracking','platform_receipt_bot_sessions','platform_bot_checkout_sessions'];
begin
  if p_from < 800000000000000 or p_from >= 900000000000000 or p_to >= 800000000000000 or p_to is null then raise exception 'invalid_person'; end if;

  -- 1) Do'kondagi mijoz va xodim yozuvi: bo'lmasa nusxalanadi, bo'lsa to'ldiriladi.
  update app_users set account_id=null where tg_id=p_from::text;
  insert into app_users
    select u2.* from app_users u, jsonb_populate_record(null::app_users, to_jsonb(u) || jsonb_build_object('tg_id',p_to::text,'account_id',p_to_account)) u2
    where u.tg_id=p_from::text
      and not exists(select 1 from app_users x where x.shop_id=u.shop_id and (x.tg_id=p_to::text or x.account_id=p_to_account));
  update app_users n set phone=coalesce(n.phone,o.phone), profile_first_name=coalesce(n.profile_first_name,o.profile_first_name),
      profile_last_name=coalesce(n.profile_last_name,o.profile_last_name), is_blocked=n.is_blocked or o.is_blocked,
      block_reason=coalesce(n.block_reason,o.block_reason), blocked_at=coalesce(n.blocked_at,o.blocked_at)
    from app_users o where o.tg_id=p_from::text and n.tg_id=p_to::text and n.shop_id=o.shop_id;
  update shop_memberships set account_id=null where telegram_user_id=p_from;
  insert into shop_memberships
    select m2.* from shop_memberships m, jsonb_populate_record(null::shop_memberships, to_jsonb(m) || jsonb_build_object('telegram_user_id',p_to,'account_id',p_to_account)) m2
    where m.telegram_user_id=p_from
    on conflict (shop_id, telegram_user_id) do update
      set role=case when excluded.role='OWNER' and excluded.status='ACTIVE' then 'OWNER' else shop_memberships.role end,
          status=case when excluded.role='OWNER' and excluded.status='ACTIVE' then 'ACTIVE' else shop_memberships.status end;

  -- 2) Unga bog'langan hamma jadval.
  for c in
    select k.table_name t, k.column_name col, k.data_type dt from information_schema.columns k
    join information_schema.tables b on b.table_schema=k.table_schema and b.table_name=k.table_name and b.table_type='BASE TABLE'
    where k.table_schema='public'
      and k.table_name not in ('app_users','shop_memberships','accounts','account_identities','account_credentials','web_sessions','web_auth_audit','telegram_credential_entry')
      and ((k.data_type in ('text','bigint') and k.column_name in ('tg_id','telegram_user_id','requester_telegram_id','requested_by_user_id','owner_telegram_id',
        'recipient_telegram_id','requester_tg_id','sender_tg_id','issued_to_tg_id','user_telegram_id','actor_telegram_id','admin_tg_id','created_by','created_by_tg_id','changed_by'))
        or (k.data_type='uuid' and k.column_name='account_id' and k.table_name ~ '^web_(cart|payment)'))
  loop
    for r in execute format('select ctid as id from public.%I where %I = %L', c.t, c.col, case when c.dt='uuid' then p_from_account::text else p_from::text end) loop
      begin
        execute format('update public.%I set %I = %L where ctid = %L', c.t, c.col, case when c.dt='uuid' then p_to_account::text else p_to::text end, r.id);
      exception when unique_violation then
        if c.t = any(spare) then execute format('delete from public.%I where ctid = %L', c.t, r.id); end if;
      end;
    end loop;
  end loop;

  delete from shop_memberships where telegram_user_id=p_from;
  delete from app_users where tg_id=p_from::text;
end $$;

create or replace function public.ustore_link_google_identity(p_account_id uuid, p_session_id uuid, p_ticket_hash text)
returns text
language plpgsql security definer set search_path=public as $$
declare t public.web_google_link_tickets; v_owner uuid; v_local bigint; v_tg bigint; now_ts timestamptz := now();
begin
  select * into t from public.web_google_link_tickets where ticket_hash=p_ticket_hash for update;
  if not found then return 'INVALID'; end if;
  if t.consumed_at is not null then return 'CONSUMED'; end if;
  if t.expires_at <= now_ts then return 'EXPIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_account_id::text,0));
  if not exists(select 1 from public.accounts where id=p_account_id and status='ACTIVE') then return 'ACCOUNT_UNAVAILABLE'; end if;
  if not exists(select 1 from public.web_sessions where id=p_session_id and account_id=p_account_id
    and revoked_at is null and created_at > now_ts - interval '15 minutes') then return 'REAUTH_REQUIRED'; end if;
  if not exists(select 1 from public.account_identities where account_id=p_account_id and provider='TELEGRAM') then
    return 'TELEGRAM_REQUIRED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('google:'||t.google_subject,0));
  select ai.account_id into v_owner from public.account_identities ai
    where ai.provider='GOOGLE' and ai.provider_subject=t.google_subject;
  if v_owner <> p_account_id and exists(select 1 from public.account_identities
    where account_id=v_owner and provider='TELEGRAM') then return 'GOOGLE_IN_USE'; end if;
  if exists(select 1 from public.account_identities where account_id=p_account_id and provider='GOOGLE'
    and provider_subject<>t.google_subject) then return 'ACCOUNT_HAS_GOOGLE'; end if;
  if v_owner is distinct from p_account_id then
    if v_owner is not null then
      delete from public.account_identities where account_id=v_owner and provider='GOOGLE';
      perform public.ustore_revoke_all_web_sessions_atomic(v_owner,'GOOGLE_MOVED');
      -- Google bilan yig'ilgan hamma narsa (do'kon, ariza, savat, buyurtma) shu yerga ko'chadi.
      select local_id into v_local from public.accounts where id=v_owner;
      select provider_subject::bigint into v_tg from public.account_identities where account_id=p_account_id and provider='TELEGRAM';
      if v_local is not null then perform public.ustore_move_person(v_local, v_tg, v_owner, p_account_id); end if;
      update public.accounts set status='DISABLED', updated_at=now_ts where id=v_owner;
    end if;
    insert into public.account_identities(account_id,provider,provider_subject,email_hint)
      values(p_account_id,'GOOGLE',t.google_subject,t.email_hint);
    insert into public.web_auth_audit(account_id,event_type,metadata)
      values(p_account_id,'GOOGLE_LINKED',jsonb_build_object('moved_from',v_owner));
  end if;
  update public.web_google_link_tickets set consumed_at=now_ts where ticket_hash=p_ticket_hash;
  return 'OK';
end $$;

do $$ declare f text; begin
  foreach f in array array['ustore_local_person(uuid)','ustore_open_shop_for_request(uuid)',
    'ustore_attach_shop_bot(uuid,bigint,text,text,text,text,text)','ustore_move_person(bigint,bigint,uuid,uuid)','ustore_link_google_identity(uuid,uuid,text)'] loop
    execute 'revoke all on function public.'||f||' from public, anon, authenticated';
    execute 'grant execute on function public.'||f||' to service_role';
  end loop;
end $$;
commit;
