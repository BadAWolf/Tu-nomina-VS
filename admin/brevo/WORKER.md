# Brevo worker and Edge entrypoint

Production activation: see `OPERACION.md`. The setup checklist below documents deployment order; it is not a statement that the current connection remains undeployed. The hosted Deno handler, PostgREST permissions and provider contact clearance have now been checked.

`worker.mjs` exports `createBrevoWorker(config, dependencies?)`, a standard Web Request → Response handler. `edge/index.ts` reads server environment variables and passes the handler to `Deno.serve`. Neither file is part of the public website or contains a real credential. The JavaScript core is exercised in Node with injected mock transports. The compiled handler was also verified in the hosted Supabase runtime with authenticated and unauthorized requests and the initial authorized subscriber synchronization.

## Routes and authentication

The deployed function name is `brevo-marketing`. Its public URLs are:

- `https://PROJECT_REF.supabase.co/functions/v1/brevo-marketing/sync`
- `https://PROJECT_REF.supabase.co/functions/v1/brevo-marketing/webhook`

Both require POST and `Content-Type: application/json`. Each accepts at most 16,384 body bytes, enforced on the stream as well as Content-Length. They have distinct bearer secrets, with at least 32 characters each. Use independently generated high-entropy tokens; length alone does not make a token secure. A worker token cannot authenticate a webhook, and a webhook token cannot run synchronization. User/anonymous JWTs are not accepted.

`verify_jwt = false` is intentional in `edge/config.example.toml`: gateway JWT authentication is replaced by route-specific authentication in the handler. Authentication completes before the body is read or any database/provider call occurs. Token digests use SHA-256; comparison uses native Web Crypto HMAC verification over the fixed-length digests, avoiding a JavaScript string/prefix comparison. Missing/wrong tokens return 401. No permissive CORS headers are provided.

Required server variables:

| Name | Purpose |
| --- | --- |
| `BREVO_API_KEY` | Contact API access only in application code; never log it |
| `BREVO_OWN_LIST_ID` | Root-designated own-news list, currently 3 |
| `BREVO_PARTNER_LIST_ID` | Root-designated collaborator list, currently 4 |
| `SUPABASE_URL` | Exact project HTTPS origin; accepted host is one label under `supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-only calls to the agreed public RPC wrappers |
| `BREVO_WORKER_TOKEN` | Secret bearer for the sync route |
| `BREVO_WEBHOOK_TOKEN` | Different secret bearer for Brevo webhook delivery |

The strict origin check intentionally excludes custom Supabase domains. Supporting one requires a reviewed code/config change, not a URL in an incoming request. All outgoing fetches reject redirects. Request bodies cannot choose origins, RPC names, endpoints or send operations.

## Sync contract

The request body is `{}` or `{"limit":1}`; the maximum requested limit is 5. The handler claims one row just before processing it using `brevo_claim(p_limit:1,p_lease_seconds:300)`. It stops claiming additional rows after a 45-second soft run budget; a current job may finish after that budget. Individual network calls have a 10-second timeout. Claims never sit behind other contacts in a batch.

Never-exported inactive choices are acknowledged locally after a fresh lease check, without disclosing their email address in a provider lookup. For each exported or newly eligible row it:

1. Validates the lease/identity fields and maps canonical consent without demographic data.
2. Passes the mapped provider ID and `brevo_check_lease` callback to the adapter. Each external mutation checks the lease again.
3. If the final verified, blocked contact includes explicit native user-unsubscribe evidence, calls `brevo_reconcile_unsubscribe` with the exact lease, provider ID and normalized event time. This also runs for already-suppressed jobs. The database atomically validates current consent and identity before withdrawing preferences.
4. Otherwise persists a newly observed block using `brevo_apply_opt_out(...,p_reason:'blocked')`. Missing, invalid or older evidence is not a user withdrawal. A missing mapped active contact becomes technical `deleted` suppression instead of being recreated. Existing `unsubscribe`/`complaint` reasons are never downgraded to technical reasons.
5. Checks generation/lease again before `brevo_ack`. Superseded work is never acknowledged by this worker.
6. Releases a safe failed/stale job only through `brevo_fail` with its exact email/generation/token. Unknown or timed-out provider mutations, identity replacements, malformed claim responses and uncertain acknowledgements retain the lease for operational review. They are not retried automatically.

The companion database never automatically reclaims an expired lease. Before an operator releases one, confirm the old worker has ended and inspect the provider's current state. Do not blindly release a lease because its deadline passed. A process can be interrupted after a provider write committed but before the database knows it.

Successful responses contain counts only. Partial/stale/manual-review results have `ok:false`; 409 indicates stale work or required review, and 503 indicates a safe retry was scheduled or an upstream operation failed. Do not treat every HTTP response as completed synchronization. Raw queue rows, addresses, tokens and provider bodies are never returned or logged by the handler.

Use the exact database signatures in `database.sql` and `reconcile-unsubscribe.sql`. In particular, `brevo_refresh(p_after_user_id,p_limit)` is an owner/service operation outside these HTTP routes; it force-enqueues unchanged canonical state so a periodic reconciliation can discover missed native blocks and explicit user-unsubscribe evidence. Page through all relevant users and invoke `/sync` until the queue drains. The production daily schedule is documented in `OPERACION.md`; neither database script creates it.

### Native unsubscribe recovery without a delivered webhook

The adapter reads only `statistics.unsubscriptions.userUnsubscription[].eventTime`
as withdrawal evidence. It requires a valid ISO timestamp with explicit `Z` or
offset, normalizes it to UTC and returns only the latest valid timestamp as optional
`nativeUnsubscribedAt` on a `suppressed` result. Evidence must appear in the final
identity-checked GET with `emailBlacklisted:true`, including after any clearance
write. Earlier read evidence is not cached across a later readback. Campaign ID
may be absent or null; no campaign metadata, IP or raw history is returned.
Administrative unsubscribe statistics, `modifiedAt`, generic blocking and bounces
are not substitutes for explicit user-unsubscribe evidence.

The worker calls
`brevo_reconcile_unsubscribe(p_email,p_generation,p_lease_token,p_provider_contact_id,p_event_key,p_event_at)`.
Its event key hashes the recovery type, address, provider ID and normalized event
time, and is stable across lease generations. A successful `unsubscribe` or
`duplicate_event` result never falls through to a technical `blocked` write.
`older_than_consent`, `invalid_event_time` and `inactive_identity` preserve
technical suppression without withdrawing current preferences; the latter lets
verified tombstones and historical addresses finish cleanup. `stale_state` releases
only the exact lease for fresh work. `identity_changed`, `unknown_contact`, malformed
RPC results and uncertain RPC failures retain the job for review. Every eventual
acknowledgment still requires a fresh lease check.

Apply the companion SQL before a worker version that calls this RPC. The production
migration is `brevo_verified_native_unsubscribe_recovery`. It also preserves an
existing `unsubscribe`/`complaint` reason if a concurrent technical suppression
arrives. Recovery runs with daily reconciliation and can take approximately 24 hours
plus queue time; Brevo blocks delivery when its native unsubscribe occurs. Contact
statistics cover 90 days, so missing history cannot prove that no earlier withdrawal
occurred. No automatic unblock or resubscribe is implemented. Real verification and
the native-delivery verification and its limits are recorded in `OPERACION.md`.

## Webhook contract

Create a marketing email webhook only after the deployed handler has passed its authentication checks. Configure unbatched delivery (`batched:false`), a bearer token equal to `BREVO_WEBHOOK_TOKEN`, and configuration event names:

```json
{
  "type": "marketing",
  "batched": false,
  "events": ["unsubscribed", "contactDeleted", "hardBounce", "spam"],
  "url": "https://PROJECT_REF.supabase.co/functions/v1/brevo-marketing/webhook",
  "auth": { "type": "bearer", "token": "SERVER_SECRET_PLACEHOLDER" }
}
```

The delivered payload uses different event names. Only these are accepted:

| Native payload event | Required fresh Brevo state | Database reason | Canonical user choice |
| --- | --- | --- | --- |
| `unsubscribe` | Contact currently email-blocklisted | `unsubscribe` | Withdraw both email categories and personalization |
| `spam` | Contact currently email-blocklisted | `complaint` | Withdraw both email categories and personalization |
| `hard_bounce` | Contact currently email-blocklisted | `hard_bounce` | Preserve choice; impose delivery suppression |
| `contact_deleted` | Address currently returns 404 | `deleted` | Preserve choice; prevent recreation |

Only `contact_deleted` may provide `email` as a single-element array; that one
value is normalized through the same strict email validation as a scalar. Root
arrays, empty/multiple email arrays and email arrays for other event types remain
rejected. This compatibility does not enable batching or weaken route authentication,
timestamp checks or the required fresh provider 404. Production v13 was verified
against a real Brevo deletion delivery after this change; see `OPERACION.md`.

The handler accepts numeric UTC seconds in `ts_event`, falling back to `ts`. Historical events are allowed because delivery can be delayed; timestamps more than five minutes in the future are rejected. Human-readable dates are not parsed to guess a timezone. The event key hashes event type, canonical address, occurrence timestamp, webhook ID and campaign ID. Display timestamps or retry delivery metadata do not change it. Database event keys make retries idempotent.

Payload `id` is documented as the webhook ID, **not the contact ID**. For active contacts, the provider contact ID comes from a fresh `GET /v3/contacts/{encodedEmail}?identifierType=email_id`. The database checks it against its existing mapping. For a confirmed deletion, it is null because the provider no longer returns the record. No webhook performs provider writes or creates a user/contact.

An unblocked contact, an absent contact for a non-deletion event, a deletion notification for a present contact, unknown event types, batched input or ambiguous shapes return a non-success status without changing local consent. This conservative behavior can require manual review if provider state propagation is delayed. Do not reinterpret ambiguous events as opt-ins or indiscriminately clear a block. Unknown local contacts return an explicit ignored result from the RPC. Duplicate events return the database's duplicate result.

## Scope boundaries before activation

- Only the repurposed, exclusively Calculadora Vigilante account is suitable for this integration's global delivery suppression.
- Confirm old send automations are inactive. Contact/list API changes can trigger existing account workflows even though this code has no send endpoints.
- Provision and verify only the two designated lists and the five `NV_*` attributes exported by the adapter. Keep emails and optional consent flags separate from demographic data, which remain in Supabase.
- Review/apply the database schema and permissions separately, including `reconcile-unsubscribe.sql` before the recovery-enabled worker. Current production migration and verification are recorded in `OPERACION.md`.
- Deploy `edge/index.ts` together with `worker.mjs` and `adapter.mjs`, preserving their relative import paths. Merge the function configuration stanza into the actual deployment config and load secrets through the server secret manager, not a committed `.env` file.
- Verify unauthorized requests produce 401 with zero database/provider work before registering the webhook or scheduling sync.
- Validate contact clearance with an explicitly authorized synthetic provider record before transferring real contacts. Mock tests do not prove Brevo's undocumented blank-attribute behavior.
- Bootstrap and periodically refresh the queue, activate the webhook, then run a controlled sync and check its aggregate results. Do not send campaigns during setup.
- **Full provider erasure is not implemented by this worker.** A deleted local account is excluded and suppressed, but the contact adapter does not call `DELETE /contacts`. Complete erasure must be handled by the reviewed operational deletion procedure before claiming an account has been erased from Brevo. Delivery suppression is not erasure.
- Block campaign execution whenever required withdrawals, uncertain jobs, failed clearance or deletion requests remain unresolved. Campaign preparation/sending is outside this implementation.

## Offline verification and official sources

```sh
node --test admin/brevo/adapter.test.mjs admin/brevo/worker.test.mjs admin/brevo/egress.test.mjs
```

The tests supply all transport responses in memory, use synthetic `.test` addresses and keys, and do not read secret environment variables. They cover unauthorized zero-I/O requests, streaming size bounds, scoped authentication, stale leases/retries, mapped deletion and replacement IDs, durable native blocks, reverse-event validation, duplicate delivery and error sanitization. Native recovery cases additionally cover strict zoned timestamps, final-read evidence, already-suppressed contacts, stale/old/invalid events, inactive identities, atomic-RPC failures and absence of raw-history leakage. The earlier complete run passed 79 Brevo tests within the 118-test application check. After single-email deletion compatibility, the focused worker/transport run passed 52 tests (43 worker and 9 transport), including rejection of broader arrays. These runs overlap; they are not additive distinct-test counts.

### Dedicated provider egress

`createBrevoWorker` accepts `brevoFetchImpl` separately from `fetchImpl`. Both the
adapter and the webhook verification use the former; every Supabase RPC uses the
latter. Defaults preserve the existing direct transport. The Edge entrypoint can
create an authenticated HTTPS CONNECT client with `egress.mjs`; see `EGRESS.md`
for the optional fixed-IP alternative and rollout. Production currently uses direct
transport. Include that module in deployment or its compiled bundle.
No proxy failure falls back to a direct Brevo call.

`onBrevoHttpStatus` receives only `{status, operation}` after a Brevo response. RPC
responses are excluded. The Edge observer logs only that pair. The existing error
and retry code remains unchanged; safe Brevo status/operation codes are additional
diagnostics, not evidence that consent was withdrawn. Do not log raw exceptions.

- [Brevo marketing webhooks](https://developers.brevo.com/docs/marketing-webhooks): exact native payload fields and event names.
- [Create a webhook](https://developers.brevo.com/reference/create-webhook): configuration event names and unbatched settings.
- [Secure webhook calls](https://developers.brevo.com/docs/secured-webhooks): bearer-token delivery authentication.
- [Get contact information](https://developers.brevo.com/reference/get-contact-info): fresh provider blacklist and identity checks.
- [Securing Supabase Edge Functions](https://supabase.com/docs/guides/functions/auth): disabling gateway JWT checks requires the handler's own authentication.
