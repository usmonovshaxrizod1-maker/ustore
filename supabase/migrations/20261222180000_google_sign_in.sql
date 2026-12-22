-- Google sign-in as a second key to an existing Telegram-verified account.
-- Shops, requests and support stay keyed by Telegram ID, so Google never creates
-- an account on its own: the first Google sign-in asks for one Telegram (or
-- password) sign-in and an explicit confirmation before the identity is linked.
begin;

alter table public.account_identities drop constraint if exists account_identities_provider_check;
alter table public.account_identities add constraint account_identities_provider_check
  check (provider in ('TELEGRAM','GOOGLE'));
alter table public.account_identities add column if not exists email_hint text;
create unique index if not exists account_identities_one_google_per_account
  on public.account_identities(account_id) where provider='GOOGLE';

alter table public.web_sessions drop constraint if exists web_sessions_created_via_check;
alter table public.web_sessions add constraint web_sessions_created_via_check
  check (created_via in ('PASSWORD','TELEGRAM_EXCHANGE','ORIGIN_HANDOFF','GOOGLE_EXCHANGE'));

create table if not exists public.web_google_oidc_challenges (
  id uuid primary key default gen_random_uuid(),
  state_hash text not null unique,
  browser_verifier_hash text not null,
  code_challenge text not null,
  nonce_hash text not null,
  return_origin text not null,
  return_path text not null,
  redirect_uri text not null,
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (return_path like '/%' and return_path not like '//%'),
  check (expires_at > requested_at)
);
create index if not exists web_google_oidc_expiry_idx on public.web_google_oidc_challenges(expires_at)
  where consumed_at is null;

-- A verified Google subject waiting for its owner to prove which account it belongs to.
create table if not exists public.web_google_link_tickets (
  ticket_hash text primary key,
  google_subject text not null,
  email_hint text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (expires_at > created_at)
);

alter table public.web_google_oidc_challenges enable row level security;
alter table public.web_google_link_tickets enable row level security;
revoke all on table public.web_google_oidc_challenges, public.web_google_link_tickets from anon, authenticated;
grant all on table public.web_google_oidc_challenges, public.web_google_link_tickets to service_role;

-- The Edge handler validates the Google authorization code and ID token before
-- calling this. The row lock allows one outcome per challenge.
create or replace function public.ustore_finish_google_oidc(
  p_state_hash text, p_browser_verifier_hash text, p_code_challenge text,
  p_nonce_hash text, p_origin text, p_google_subject text, p_email_hint text,
  p_session_token_hash text, p_link_ticket_hash text
) returns table(result text, account_id uuid, session_id uuid, session_expires_at timestamptz, return_path text)
language plpgsql security definer set search_path=public as $$
#variable_conflict use_column
declare r public.web_google_oidc_challenges; v_account uuid; v_version integer; s_id uuid; now_ts timestamptz := now();
begin
  select * into r from public.web_google_oidc_challenges
    where state_hash=p_state_hash and browser_verifier_hash=p_browser_verifier_hash for update;
  if not found then return query select 'INVALID'::text,null::uuid,null::uuid,null::timestamptz,null::text; return; end if;
  if r.consumed_at is not null then return query select 'CONSUMED'::text,null::uuid,null::uuid,null::timestamptz,null::text; return; end if;
  if r.expires_at <= now_ts then return query select 'EXPIRED'::text,null::uuid,null::uuid,null::timestamptz,null::text; return; end if;
  if r.return_origin <> p_origin or r.code_challenge <> p_code_challenge or r.nonce_hash <> p_nonce_hash then
    return query select 'MISMATCH'::text,null::uuid,null::uuid,null::timestamptz,null::text; return;
  end if;
  update public.web_google_oidc_challenges set consumed_at=now_ts where id=r.id;

  select ai.account_id into v_account from public.account_identities ai
    where ai.provider='GOOGLE' and ai.provider_subject=p_google_subject;
  if v_account is null then
    insert into public.web_google_link_tickets(ticket_hash,google_subject,email_hint,expires_at)
      values(p_link_ticket_hash,p_google_subject,p_email_hint,now_ts + interval '10 minutes');
    return query select 'LINK_REQUIRED'::text,null::uuid,null::uuid,null::timestamptz,r.return_path; return;
  end if;
  select a.session_version into v_version from public.accounts a where a.id=v_account and a.status='ACTIVE' for share;
  if not found then return query select 'ACCOUNT_UNAVAILABLE'::text,null::uuid,null::uuid,null::timestamptz,null::text; return; end if;
  insert into public.web_sessions(account_id,token_hash,created_via,expires_at,session_version)
    values(v_account,p_session_token_hash,'GOOGLE_EXCHANGE',now_ts + interval '30 days',v_version) returning id into s_id;
  insert into public.web_auth_audit(account_id,event_type,metadata)
    values(v_account,'GOOGLE_SIGN_IN',jsonb_build_object('challenge_id',r.id));
  return query select 'OK'::text,v_account,s_id,now_ts + interval '30 days',r.return_path;
end $$;

-- Linking is only allowed right after a sign-in, so an old stolen session
-- cannot attach its own Google account and keep access.
create or replace function public.ustore_link_google_identity(p_account_id uuid, p_session_id uuid, p_ticket_hash text)
returns text
language plpgsql security definer set search_path=public as $$
declare t public.web_google_link_tickets; v_owner uuid; now_ts timestamptz := now();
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
  select ai.account_id into v_owner from public.account_identities ai
    where ai.provider='GOOGLE' and ai.provider_subject=t.google_subject;
  if v_owner is not null and v_owner <> p_account_id then return 'GOOGLE_IN_USE'; end if;
  if exists(select 1 from public.account_identities where account_id=p_account_id and provider='GOOGLE'
    and provider_subject<>t.google_subject) then return 'ACCOUNT_HAS_GOOGLE'; end if;
  if v_owner is null then
    insert into public.account_identities(account_id,provider,provider_subject,email_hint)
      values(p_account_id,'GOOGLE',t.google_subject,t.email_hint);
    insert into public.web_auth_audit(account_id,event_type,metadata) values(p_account_id,'GOOGLE_LINKED','{}'::jsonb);
  end if;
  update public.web_google_link_tickets set consumed_at=now_ts where ticket_hash=p_ticket_hash;
  return 'OK';
end $$;

-- Unlinking also signs the account out of every web session, including shop
-- sessions that were opened from a Google sign-in.
create or replace function public.ustore_unlink_google_identity(p_account_id uuid)
returns text
language plpgsql security definer set search_path=public as $$
begin
  delete from public.account_identities where account_id=p_account_id and provider='GOOGLE';
  if not found then return 'NOT_LINKED'; end if;
  perform public.ustore_revoke_all_web_sessions_atomic(p_account_id,'GOOGLE_UNLINKED');
  insert into public.web_auth_audit(account_id,event_type,metadata) values(p_account_id,'GOOGLE_UNLINKED','{}'::jsonb);
  return 'OK';
end $$;

revoke all on function public.ustore_finish_google_oidc(text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
revoke all on function public.ustore_link_google_identity(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.ustore_unlink_google_identity(uuid) from public,anon,authenticated;
grant execute on function public.ustore_finish_google_oidc(text,text,text,text,text,text,text,text,text) to service_role;
grant execute on function public.ustore_link_google_identity(uuid,uuid,text) to service_role;
grant execute on function public.ustore_unlink_google_identity(uuid) to service_role;
commit;
