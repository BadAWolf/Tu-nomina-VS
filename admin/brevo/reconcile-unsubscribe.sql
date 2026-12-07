-- Apply once as the database owner after database.sql and before the worker
-- that calls brevo_reconcile_unsubscribe. No network calls or subscriber scan.
-- A trusted worker supplies a freshly read native user-unsubscription event;
-- generic blacklist/admin/bounce observations are never consent evidence.
begin;

create or replace function private.brevo_apply_opt_out(p_event_key text, p_email text,
  p_provider_contact_id bigint, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare contact_row private.brevo_contacts%rowtype; account_row auth.users%rowtype; inserted_rows integer;
begin
  perform private.brevo_require_service();
  if p_reason is null or p_reason not in ('unsubscribe','complaint','hard_bounce','blocked','deleted')
    or p_event_key is null or length(p_event_key) not between 1 and 200
    or (p_provider_contact_id is not null and p_provider_contact_id <= 0) then
    raise exception 'Invalid provider event' using errcode = '22023';
  end if;
  select * into contact_row from private.brevo_contacts where email = lower(btrim(p_email));
  if not found then return jsonb_build_object('applied', false, 'reason', 'unknown_contact'); end if;
  select u.* into account_row from auth.users u where u.id = contact_row.user_id for key share;
  perform pg_advisory_xact_lock(hashtextextended(contact_row.user_id::text, 0));
  select * into contact_row from private.brevo_contacts where email = lower(btrim(p_email)) for update;
  if p_provider_contact_id is not null and contact_row.provider_contact_id is not null
    and p_provider_contact_id <> contact_row.provider_contact_id then
    raise exception 'Provider event identity mismatch' using errcode = '22023';
  end if;
  insert into private.brevo_provider_events(event_key, email, reason)
    values(p_event_key, contact_row.email, p_reason) on conflict(event_key) do nothing;
  get diagnostics inserted_rows = row_count;
  if inserted_rows = 0 then return jsonb_build_object('applied', false, 'reason', 'duplicate_event'); end if;
  update private.brevo_contacts set suppressed = true,
    suppression_reason = case
      when suppression_reason in ('unsubscribe','complaint')
        and p_reason in ('hard_bounce','blocked','deleted') then suppression_reason
      else p_reason end,
    provider_contact_id = coalesce(provider_contact_id, p_provider_contact_id),
    suppressed_at = coalesce(suppressed_at, clock_timestamp()), updated_at = clock_timestamp()
    where email = contact_row.email;
  select u.* into account_row from auth.users u where u.id = contact_row.user_id;
  if p_reason in ('unsubscribe','complaint') and account_row.id is not null
    and lower(account_row.email) = contact_row.email then
    insert into public.marketing_consent_events(user_id, own_news, partner_offers, personalize, version, source)
      values(contact_row.user_id, false, false, false, '2026-09-15-marketing-v2', 'brevo_opt_out');
    delete from public.marketing_profiles where user_id = contact_row.user_id;
  end if;
  perform private.brevo_enqueue_user(contact_row.user_id, contact_row.email, false, true);
  return jsonb_build_object('applied', true, 'reason', p_reason);
end;
$$;

create function private.brevo_reconcile_unsubscribe(p_email text, p_generation bigint,
  p_lease_token uuid, p_provider_contact_id bigint, p_event_key text,
  p_event_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  observed_user_id uuid;
  contact_row private.brevo_contacts%rowtype;
  account_row auth.users%rowtype;
  job private.brevo_outbox%rowtype;
  consent_row public.marketing_consent_events%rowtype;
  previous_event private.brevo_provider_events%rowtype;
begin
  perform private.brevo_require_service();
  if p_event_key is null or length(p_event_key) not between 1 and 200 then
    raise exception 'Invalid provider event' using errcode = '22023';
  end if;
  if p_event_at is null or not isfinite(p_event_at)
    or p_event_at <= '1970-01-01T00:00:00Z'::timestamptz
    or p_event_at > clock_timestamp() + interval '5 minutes' then
    return jsonb_build_object('applied', false, 'reason', 'invalid_event_time');
  end if;
  select user_id into observed_user_id from private.brevo_contacts
    where email = lower(btrim(p_email));
  if not found then return jsonb_build_object('applied', false, 'reason', 'unknown_contact'); end if;

  -- Match all consent writers: Auth FK lock -> user advisory -> contact -> queue.
  -- In particular, no withdrawal may win against a newer user choice merely
  -- because its provider GET started earlier. Re-read everything after waiting.
  select u.* into account_row from auth.users u where u.id = observed_user_id for key share;
  perform pg_advisory_xact_lock(hashtextextended(observed_user_id::text, 0));
  select * into contact_row from private.brevo_contacts
    where email = lower(btrim(p_email)) for update;
  if not found then return jsonb_build_object('applied', false, 'reason', 'unknown_contact'); end if;
  select u.* into account_row from auth.users u where u.id = observed_user_id;
  if contact_row.user_id is distinct from observed_user_id
    or p_provider_contact_id is null or p_provider_contact_id <= 0
    or (contact_row.provider_contact_id is not null
      and contact_row.provider_contact_id <> p_provider_contact_id) then
    return jsonb_build_object('applied', false, 'reason', 'identity_changed');
  end if;
  -- Old addresses and account tombstones still need provider cleanup. They do
  -- not have a current consent to withdraw; do not hold their queue forever.
  -- Check mapped provider identity above even for these inactive identities.
  if account_row.id is null or account_row.deleted_at is not null
    or contact_row.deleted_at is not null
    or lower(account_row.email) is distinct from contact_row.email then
    return jsonb_build_object('applied', false, 'reason', 'inactive_identity');
  end if;
  -- A retry after our own successful withdrawal has an obsolete generation.
  -- A known identical event is nevertheless a read-only, idempotent success.
  select * into previous_event from private.brevo_provider_events where event_key = p_event_key;
  if found then
    if previous_event.email <> contact_row.email or previous_event.reason <> 'unsubscribe' then
      return jsonb_build_object('applied', false, 'reason', 'identity_changed');
    end if;
    return jsonb_build_object('applied', false, 'reason', 'duplicate_event');
  end if;

  select * into job from private.brevo_outbox where email = contact_row.email for update;
  if not found or p_generation is null or p_generation <= 0 or p_lease_token is null
    or job.generation is distinct from p_generation
    or job.lease_generation is distinct from p_generation
    or job.lease_token is distinct from p_lease_token
    or job.lease_until is null or job.lease_until <= clock_timestamp() then
    return jsonb_build_object('applied', false, 'reason', 'stale_state');
  end if;
  select * into consent_row from public.marketing_consent_events
    where user_id = observed_user_id order by consent_revision desc limit 1;
  if not found then return jsonb_build_object('applied', false, 'reason', 'stale_state'); end if;
  if consent_row.email_at_consent is distinct from contact_row.email then
    return jsonb_build_object('applied', false, 'reason', 'inactive_identity');
  end if;
  if p_event_at < consent_row.recorded_at then
    return jsonb_build_object('applied', false, 'reason', 'older_than_consent');
  end if;
  return private.brevo_apply_opt_out(p_event_key, contact_row.email, p_provider_contact_id, 'unsubscribe');
end;
$$;

create function public.brevo_reconcile_unsubscribe(p_email text, p_generation bigint,
  p_lease_token uuid, p_provider_contact_id bigint, p_event_key text,
  p_event_at timestamptz) returns jsonb
language sql security definer set search_path = '' as $$
  select private.brevo_reconcile_unsubscribe(p_email, p_generation, p_lease_token,
    p_provider_contact_id, p_event_key, p_event_at);
$$;

revoke all on function private.brevo_apply_opt_out(text,text,bigint,text),
  private.brevo_reconcile_unsubscribe(text,bigint,uuid,bigint,text,timestamptz),
  public.brevo_reconcile_unsubscribe(text,bigint,uuid,bigint,text,timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.brevo_reconcile_unsubscribe(text,bigint,uuid,bigint,text,timestamptz)
  to service_role;
comment on function public.brevo_reconcile_unsubscribe(text,bigint,uuid,bigint,text,timestamptz)
  is 'Service-only recovery of a freshly verified native user unsubscribe. Atomically checks identity, current lease and latest consent. No generic block inference.';
commit;
