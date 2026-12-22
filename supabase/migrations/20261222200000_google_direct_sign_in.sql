-- Google sign-in now creates an account on first use. Such an account holds no
-- data (shops, requests and support are keyed by Telegram ID) until its owner
-- adds Telegram; the Google key then moves to the Telegram account.
begin;

drop function if exists public.ustore_finish_google_oidc(text,text,text,text,text,text,text,text,text);
create function public.ustore_finish_google_oidc(
  p_state_hash text, p_browser_verifier_hash text, p_code_challenge text,
  p_nonce_hash text, p_origin text, p_google_subject text, p_email_hint text,
  p_session_token_hash text, p_link_ticket_hash text, p_link_only boolean default false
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

  -- Adding Google from a signed-in cabinet: no new session, only proof of the Google account.
  if p_link_only then
    insert into public.web_google_link_tickets(ticket_hash,google_subject,email_hint,expires_at)
      values(p_link_ticket_hash,p_google_subject,p_email_hint,now_ts + interval '10 minutes');
    return query select 'LINK_REQUIRED'::text,null::uuid,null::uuid,null::timestamptz,r.return_path; return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('google:'||p_google_subject,0));
  select ai.account_id into v_account from public.account_identities ai
    where ai.provider='GOOGLE' and ai.provider_subject=p_google_subject;
  if v_account is null then
    insert into public.accounts(display_name) values(coalesce(nullif(p_email_hint,''),'Google foydalanuvchi'))
      returning id into v_account;
    insert into public.account_identities(account_id,provider,provider_subject,email_hint)
      values(v_account,'GOOGLE',p_google_subject,p_email_hint);
    insert into public.web_auth_audit(account_id,event_type,metadata) values(v_account,'GOOGLE_ACCOUNT_CREATED','{}'::jsonb);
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
-- cannot attach its own Google account and keep access. A Google key held by an
-- account without Telegram moves here and that empty account is closed.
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

-- A Google-only account asks to add Telegram: the ticket carries its Google key
-- to the Telegram account the person signs in to next.
create or replace function public.ustore_issue_google_link_ticket(p_account_id uuid, p_session_id uuid, p_ticket_hash text)
returns text
language plpgsql security definer set search_path=public as $$
declare v_subject text; v_hint text; now_ts timestamptz := now();
begin
  if not exists(select 1 from public.web_sessions where id=p_session_id and account_id=p_account_id
    and revoked_at is null and created_at > now_ts - interval '15 minutes') then return 'REAUTH_REQUIRED'; end if;
  if exists(select 1 from public.account_identities where account_id=p_account_id and provider='TELEGRAM') then
    return 'ALREADY_LINKED';
  end if;
  select ai.provider_subject, ai.email_hint into v_subject, v_hint from public.account_identities ai
    where ai.account_id=p_account_id and ai.provider='GOOGLE';
  if v_subject is null then return 'NOT_LINKED'; end if;
  insert into public.web_google_link_tickets(ticket_hash,google_subject,email_hint,expires_at)
    values(p_ticket_hash,v_subject,v_hint,now_ts + interval '10 minutes');
  return 'OK';
end $$;

revoke all on function public.ustore_finish_google_oidc(text,text,text,text,text,text,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.ustore_link_google_identity(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.ustore_issue_google_link_ticket(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.ustore_finish_google_oidc(text,text,text,text,text,text,text,text,text,boolean) to service_role;
grant execute on function public.ustore_link_google_identity(uuid,uuid,text) to service_role;
grant execute on function public.ustore_issue_google_link_ticket(uuid,uuid,text) to service_role;
commit;
