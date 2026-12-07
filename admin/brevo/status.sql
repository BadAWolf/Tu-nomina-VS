-- Owner-only operational check. No email addresses or secret values.
-- HTTP_ERROR/pending are synchronization failures/work, NOT confirmed opt-outs.
select
 now() as checked_at,
 (select enabled from private.brevo_schedule_state where singleton) as automatic_sync,
 (select last_http_status from private.brevo_schedule_state where singleton) as last_http_status,
 (select last_run_at from private.brevo_schedule_state where singleton) as last_run_at,
 (select last_result->'codes' from private.brevo_schedule_state where singleton) as last_safe_codes,
 count(*) filter(where generation>applied_generation) as pending,
 count(*) filter(where lease_token is not null) as in_progress_or_review,
 count(*) filter(where lease_token is not null and lease_until>now()) as in_progress,
 count(*) filter(where lease_token is not null and lease_until<=now()) as held_for_review,
 count(*) filter(where generation>applied_generation and lease_token is null and available_at>now()) as waiting_retry,
 count(*) filter(where last_error_code is not null) as failed,
 count(*) filter(where generation=applied_generation and lease_token is null) as synchronized
from private.brevo_outbox;

-- A pending inactive state may be a refusal, an unverified/deleted account, a
-- technical suppression or a withdrawal. Do not describe this count as unsubs.
select
 count(*) filter(where c.provider_contact_id is not null) as pending_previously_exported,
 count(*) filter(where c.provider_contact_id is not null and
   (coalesce((q.desired->>'suppress_all')::boolean,false)
    or not coalesce((q.desired->>'eligible')::boolean,false)
    or not (coalesce((q.desired->>'own_news')::boolean,false)
            or coalesce((q.desired->>'partner_offers')::boolean,false)))) as pending_exported_inactive,
 min(q.updated_at) as oldest_pending_change,
 max(q.attempts) as max_attempts
from private.brevo_outbox q join private.brevo_contacts c using(email)
where q.generation>q.applied_generation;

-- Review inventory only. An expired lease must NEVER be released automatically.
select last_error_code, count(*) as held, min(lease_until) as oldest_lease_until
from private.brevo_outbox where lease_token is not null and lease_until<=now()
group by last_error_code;

select last_error_code,count(*) from private.brevo_outbox
 where last_error_code is not null group by last_error_code;

-- Canonical current eligible choices; does not read/print their email addresses.
select count(*) as subscribers,
 count(*) filter(where own_news) as own_news,
 count(*) filter(where partner_offers) as partner_offers,
 count(*) filter(where own_news and partner_offers) as both
from private.marketing_audience;

-- Do not send a campaign with pending work, unresolved leases, suppression or
-- erasure requests. A zero queue alone does not approve content or recipients.
