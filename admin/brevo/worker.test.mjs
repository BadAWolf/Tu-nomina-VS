import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { BrevoAdapterError } from './adapter.mjs';
import { createBrevoWorker, MAX_BODY_BYTES } from './worker.mjs';

const NOW = Date.parse('2026-09-23T12:00:00Z');
const EMAIL = 'subscriber@example.test';
const config = { apiKey: 'synthetic-brevo-api-key', serviceRoleKey: 'synthetic-service-role-key',
  workerToken: 'synthetic-worker-token-12345678901234567890',
  webhookToken: 'synthetic-webhook-token-09876543210987654321',
  supabaseUrl: 'https://test-project.supabase.co', ownListId: 3, partnerListId: 4 };
const job = overrides => ({ email: EMAIL, user_id: '11111111-1111-4111-8111-111111111111',
  generation: 2, lease_token: '22222222-2222-4222-8222-222222222222', lease_until: '2026-09-23T12:05:00Z',
  provider_contact_id: 77, eligible: true, own_news: true, partner_offers: false, personalize: false,
  consent_version: '2026-09-15-marketing-v2', consent_at: '2026-09-23T11:00:00Z',
  suppress_all: false, deleted: false, ...overrides });
const remote = overrides => ({ id: 77, email: EMAIL, emailBlacklisted: true, listIds: [],
  attributes: { NV_OWN: false, NV_PARTNER: false, NV_PERSONALIZE: false }, ...overrides });
const event = overrides => ({ event: 'unsubscribe', email: EMAIL, id: 9999, camp_id: 44,
  ts_event: NOW / 1000 - 30, ts: NOW / 1000, ...overrides });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const success = async () => ({ status: 'updated', contactId: 77, verified: true });

function fixture({ jobs = [], reconcile = success, rpcHook, provider = remote(), fetchHook } = {}) {
  const calls = [], queue = structuredClone(jobs);
  const fetchImpl = async (url, options) => {
    const parsed = new URL(url), body = options.body ? JSON.parse(options.body) : undefined;
    const call = { url, host: parsed.hostname, path: parsed.pathname, ...options, body };
    calls.push(call);
    const intercepted = await fetchHook?.(call);
    if (intercepted) return intercepted;
    if (parsed.hostname === 'test-project.supabase.co') {
      const name = parsed.pathname.split('/').at(-1);
      const result = await rpcHook?.(name, body);
      if (result !== undefined) return result instanceof Response ? result : json(result);
      if (name === 'brevo_claim') return json(queue.length ? [queue.shift()] : []);
      if (name === 'brevo_apply_opt_out') return json({ applied: true, reason: body.p_reason });
      return json(true);
    }
    assert.equal(parsed.hostname, 'api.brevo.com');
    assert.equal(options.method, 'GET', 'worker test must never unexpectedly mutate the provider');
    return provider === null ? json({}, 404) : json(provider);
  };
  const handler = createBrevoWorker(config, { fetchImpl, cryptoImpl: webcrypto, now: () => NOW,
    ...(reconcile === null ? {} : { reconcileImpl: reconcile }) });
  return { handler, calls };
}

function request(path, body = {}, token = config.workerToken, extra = {}) {
  return new Request(`https://test-project.supabase.co/functions/v1/brevo-marketing${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra.headers },
    body: typeof body === 'string' ? body : JSON.stringify(body), ...extra,
  });
}
const rpcCalls = (f, name) => f.calls.filter(call => call.path.endsWith(`/rpc/${name}`));
const providerCalls = f => f.calls.filter(call => call.host === 'api.brevo.com');

test('unauthenticated and cross-route bearer requests cause zero RPC/API calls', async () => {
  const f = fixture();
  for (const [path, token] of [['/sync', null], ['/sync', 'wrong-secret-value'], ['/webhook', config.workerToken], ['/sync', config.webhookToken]]) {
    const result = await f.handler(request(path, event(), token));
    assert.equal(result.status, 401);
    assert.equal(f.calls.length, 0);
  }
});

test('unknown routes and non-POST methods never access providers', async () => {
  const f = fixture();
  assert.equal((await f.handler(request('/send', {}))).status, 404);
  assert.equal((await f.handler(new Request('https://example.test/sync', { method: 'GET' }))).status, 405);
  assert.equal(f.calls.length, 0);
});

test('rejects oversized bodies both by declared length and by streamed byte count', async () => {
  for (const extra of [{ headers: { 'content-type': 'application/json', authorization: `Bearer ${config.workerToken}`, 'content-length': String(MAX_BODY_BYTES + 1) } }, {}]) {
    const f = fixture();
    assert.equal((await f.handler(request('/sync', 'x'.repeat(MAX_BODY_BYTES + 1), config.workerToken, extra))).status, 413);
    assert.equal(f.calls.length, 0);
  }
  const f = fixture();
  assert.equal((await f.handler(request('/sync', JSON.stringify({ text: 'é'.repeat(MAX_BODY_BYTES / 2) })))).status, 413);
  assert.equal(f.calls.length, 0);
});

test('malformed bodies, unsupported JSON shapes and caller-supplied targets are rejected', async () => {
  for (const body of ['not-json', [], { limit: 6 }, { limit: 0 }, { limit: '1' }, { url: 'https://attacker.example.test/' }]) {
    const f = fixture();
    assert.equal((await f.handler(request('/sync', body))).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('sync claims one row just in time and acknowledges only a fresh verified result', async () => {
  let options;
  const f = fixture({ jobs: [job()], reconcile: async (desired, received) => {
    options = received;
    assert.equal(desired.email, EMAIL);
    assert.equal(received.expectedContactId, 77);
    assert.equal(await received.assertCurrent(), true);
    return success();
  } });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true, claimed: 1, synced: 1, stale: 0, retryScheduled: 0, reviewRequired: 0, codes: [] });
  assert.equal(typeof options.assertCurrent, 'function');
  assert.deepEqual(rpcCalls(f, 'brevo_claim')[0].body, { p_limit: 1, p_lease_seconds: 300 });
  assert.equal(rpcCalls(f, 'brevo_check_lease').length, 2);
  assert.deepEqual(rpcCalls(f, 'brevo_ack')[0].body, {
    p_email: EMAIL, p_generation: 2, p_lease_token: job().lease_token, p_provider_contact_id: 77,
  });
  for (const call of f.calls) {
    assert.equal(call.headers.apikey, config.serviceRoleKey);
    assert.equal(call.headers.authorization, `Bearer ${config.serviceRoleKey}`);
    assert.equal(call.redirect, 'error');
    assert.equal(call.credentials, 'omit');
  }
});

test('default sync with empty queue performs no provider request', async () => {
  const f = fixture();
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 200);
  assert.equal((await result.json()).claimed, 0);
  assert.equal(providerCalls(f).length, 0);
});

test('never-exported refusals and unverified choices do not disclose email to Brevo', async () => {
  for (const overrides of [
    {own_news:false,partner_offers:false}, {eligible:false}, {suppress_all:true},
  ]) {
    const f=fixture({jobs:[job({provider_contact_id:null,...overrides})],
      reconcile:async()=>{throw Error('Must not disclose a never-subscribed address');}});
    const response=await f.handler(request('/sync'));
    assert.equal(response.status,200);
    assert.equal((await response.json()).synced,1);
    assert.equal(providerCalls(f).length,0);
    assert.equal(rpcCalls(f,'brevo_ack')[0].body.p_provider_contact_id,null);
  }
});

test('previously exported withdrawals still reconcile provider cleanup', async()=>{
  let called=false;
  const f=fixture({jobs:[job({own_news:false,partner_offers:false})],reconcile:async()=>{called=true;return success();}});
  assert.equal((await f.handler(request('/sync'))).status,200);
  assert.equal(called,true);
});

test('stale preflight releases its exact token without acknowledgement or provider writes', async () => {
  const f = fixture({ jobs: [job()], provider: remote({ emailBlacklisted: false }), reconcile: null,
    rpcHook: name => name === 'brevo_check_lease' ? false : undefined });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).stale, 1);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail')[0].body.p_error_code, 'STALE_DESIRED_STATE');
  assert.equal(rpcCalls(f, 'brevo_fail')[0].body.p_lease_token, job().lease_token);
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
});

test('superseded state after successful reconciliation is not acknowledged', async () => {
  const f = fixture({ jobs: [job()], rpcHook: name => name === 'brevo_check_lease' ? false : undefined });
  const result = await f.handler(request('/sync'));
  assert.equal((await result.json()).stale, 1);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 1);
});

test('safe before-write rate limit schedules a bounded retry and never acknowledges', async () => {
  const f = fixture({ jobs: [job()], reconcile: async () => { throw new BrevoAdapterError('HTTP_ERROR', {
    operation: 'read', status: 429, retryable: true, retryAfterSeconds: 30,
  }); } });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 503);
  assert.equal((await result.json()).retryScheduled, 1);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail')[0].body.p_retry_seconds, 30);
});

test('uncertain provider mutation retains the lease and never acknowledges or retries', async () => {
  const f = fixture({ jobs: [job()], reconcile: async () => { throw new BrevoAdapterError('TIMEOUT', { operation: 'update', mayHaveChanged: true }); } });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).reviewRequired, 1);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
});

test('rejected acknowledgement is reported, never counted as synchronized', async () => {
  const f = fixture({ jobs: [job()], rpcHook: name => name === 'brevo_ack' ? false : undefined });
  const result = await f.handler(request('/sync'));
  const body = await result.json();
  assert.equal(body.synced, 0);
  assert.equal(body.stale, 1);
  assert.ok(body.codes.includes('ACK_REJECTED'));
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
});

test('uncertain acknowledgement does not release a potentially reassigned lease', async () => {
  const f = fixture({ jobs: [job()], rpcHook: name => { if (name === 'brevo_ack') throw new Error('private-upstream-message'); } });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).reviewRequired, 1);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
});

test('mapped provider deletion suppresses technically and cannot recreate or acknowledge active consent', async () => {
  const f = fixture({ jobs: [job()], reconcile: null, provider: null });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).stale, 1);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_reason, 'deleted');
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_provider_contact_id, 77);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
});

test('already-suppressed mapped deletion completes the tombstone without an endless loop', async () => {
  const f = fixture({ jobs: [job({ eligible: false, own_news: false, suppress_all: true, deleted: true })], reconcile: null, provider: null });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 200);
  assert.equal((await result.json()).synced, 1);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack')[0].body.p_provider_contact_id, null);
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
});

test('replacement provider identity holds the job for review before mutation', async () => {
  const f = fixture({ jobs: [job()], reconcile: null, provider: remote({ id: 88 }) });
  const result = await f.handler(request('/sync'));
  assert.equal((await result.json()).reviewRequired, 1);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
});

test('native block discovered during sync becomes durable technical suppression before any ack', async () => {
  let suppressed = false;
  const f = fixture({ jobs: [job()], reconcile: null, rpcHook: name => {
    if (name === 'brevo_apply_opt_out') { suppressed = true; return { applied: true, reason: 'blocked' }; }
    if (name === 'brevo_check_lease') return !suppressed;
  } });
  const result = await f.handler(request('/sync'));
  assert.equal((await result.json()).stale, 1);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_reason, 'blocked');
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 1);
});

test('unsupported, batched, invalid-time or incomplete webhooks cause no API or RPC calls', async () => {
  for (const payload of [event({ event: 'list_addition' }), [event()], event({ event: 'contactUpdated' }),
    event({ ts_event: NOW / 1000 + 301 }), event({ ts_event: '123' }), event({ email: undefined })]) {
    const f = fixture();
    const result = await f.handler(request('/webhook', payload, config.webhookToken));
    assert.ok([400, 422].includes(result.status));
    assert.equal(f.calls.length, 0);
  }
});

test('fresh blocked unsubscribe uses provider contact ID, never payload webhook ID', async () => {
  const f = fixture();
  const result = await f.handler(request('/webhook', event(), config.webhookToken));
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true, applied: true, reason: 'unsubscribe' });
  const apply = rpcCalls(f, 'brevo_apply_opt_out')[0];
  assert.equal(apply.body.p_provider_contact_id, 77);
  assert.notEqual(apply.body.p_provider_contact_id, event().id);
  assert.match(apply.body.p_event_key, /^brevo:[0-9a-f]{64}$/u);
  assert.ok(f.calls.indexOf(providerCalls(f)[0]) < f.calls.indexOf(apply));
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
});

test('spam and hard bounce retain distinct canonical reasons', async () => {
  for (const [name, reason] of [['spam', 'complaint'], ['hard_bounce', 'hard_bounce']]) {
    const f = fixture();
    assert.equal((await f.handler(request('/webhook', event({ event: name }), config.webhookToken))).status, 200);
    assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_reason, reason);
  }
});

test('webhooks require fresh native blocking; absent or currently unblocked contacts need review', async () => {
  for (const provider of [null, remote({ emailBlacklisted: false }), remote({ email: 'other@example.test' })]) {
    const f = fixture({ provider });
    assert.equal((await f.handler(request('/webhook', event(), config.webhookToken))).status, 409);
    assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  }
});

test('contact deletion requires fresh 404 and never deletes the local account', async () => {
  const f = fixture({ provider: null });
  const payload = event({ event: 'contact_deleted', ts_event: undefined, camp_id: undefined });
  assert.equal((await f.handler(request('/webhook', payload, config.webhookToken))).status, 200);
  const call = rpcCalls(f, 'brevo_apply_opt_out')[0];
  assert.equal(call.body.p_reason, 'deleted');
  assert.equal(call.body.p_provider_contact_id, null);
  assert.equal(f.calls.length, 2);
  const present = fixture();
  assert.equal((await present.handler(request('/webhook', payload, config.webhookToken))).status, 409);
  assert.equal(rpcCalls(present, 'brevo_apply_opt_out').length, 0);
});

test('single-address contact deletion array uses the same strict verification and canonical event key', async () => {
  const f = fixture({ provider: null });
  const scalar = event({ event: 'contact_deleted', camp_id: undefined });
  const singleton = { ...scalar, email: [EMAIL] };
  assert.equal((await f.handler(request('/webhook', scalar, config.webhookToken))).status, 200);
  assert.equal((await f.handler(request('/webhook', singleton, config.webhookToken))).status, 200);
  const calls = rpcCalls(f, 'brevo_apply_opt_out');
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].body, calls[0].body, 'scalar and singleton must deduplicate as one event');
  assert.equal(calls[1].body.p_reason, 'deleted');
  assert.equal(calls[1].body.p_provider_contact_id, null);
  assert.equal(calls[1].body.p_email, EMAIL);
  assert.equal(providerCalls(f).length, 2);
  assert.ok(providerCalls(f).every(call => call.method === 'GET'));
  const present = fixture();
  assert.equal((await present.handler(request('/webhook', singleton, config.webhookToken))).status, 409);
  assert.equal(rpcCalls(present, 'brevo_apply_opt_out').length, 0, 'a current provider contact still prevents deletion');
});

test('invalid deletion arrays and arrays for other events reject before any external I/O', async () => {
  const invalidAddresses = [[], [EMAIL, 'second@example.test'], [[EMAIL]], [null], [42],
    [true], [{ email: EMAIL }], [''], ['not-an-address'], [`${EMAIL}\nextra`]];
  const invalidPayloads = invalidAddresses.map(email => event({ event: 'contact_deleted', email }));
  invalidPayloads.push([event({ event: 'contact_deleted', email: [EMAIL] })]);
  for (const name of ['unsubscribe', 'hard_bounce', 'spam']) {
    invalidPayloads.push(event({ event: name, email: [EMAIL] }));
  }
  for (const payload of invalidPayloads) {
    const f = fixture({ provider: null });
    assert.equal((await f.handler(request('/webhook', payload, config.webhookToken))).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('single-address deletion does not relax authentication or timestamp validation', async () => {
  const payload = event({ event: 'contact_deleted', email: [EMAIL] });
  for (const token of [null, 'invalid-token', config.workerToken]) {
    const f = fixture({ provider: null });
    assert.equal((await f.handler(request('/webhook', payload, token))).status, 401);
    assert.equal(f.calls.length, 0);
  }
  for (const timestamp of [String(NOW / 1000), 0, -1, NOW / 1000 + 301, null]) {
    const f = fixture({ provider: null });
    const invalid = { ...payload, ts_event: timestamp, ts: timestamp };
    assert.equal((await f.handler(request('/webhook', invalid, config.webhookToken))).status, 400);
    assert.equal(f.calls.length, 0);
  }
});

test('event key is stable across delivery retries and duplicate response is accepted', async () => {
  let applied = false;
  const f = fixture({ rpcHook: name => {
    if (name !== 'brevo_apply_opt_out') return;
    if (applied) return { applied: false, reason: 'duplicate_event' };
    applied = true; return { applied: true, reason: 'unsubscribe' };
  } });
  assert.equal((await f.handler(request('/webhook', event(), config.webhookToken))).status, 200);
  const duplicate = await f.handler(request('/webhook', event({ date_event: 'unused display time' }), config.webhookToken));
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).reason, 'duplicate_event');
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_event_key, rpcCalls(f, 'brevo_apply_opt_out')[1].body.p_event_key);
});

test('unknown local contacts are ignored without being created or opted in', async () => {
  const f = fixture({ rpcHook: name => name === 'brevo_apply_opt_out' ? { applied: false, reason: 'unknown_contact' } : undefined });
  const result = await f.handler(request('/webhook', event(), config.webhookToken));
  assert.equal((await result.json()).reason, 'unknown_contact');
  assert.ok(f.calls.every(call => !call.path.includes('/auth/') && !call.path.includes('/emailCampaigns')));
});

test('payload URLs are never fetched and all outgoing origins/methods stay fixed', async () => {
  const f = fixture();
  await f.handler(request('/webhook', event({ url: 'https://attacker.example.test/steal', notifyUrl: 'http://127.0.0.1/' }), config.webhookToken));
  assert.ok(f.calls.every(call => ['test-project.supabase.co', 'api.brevo.com'].includes(call.host)));
  assert.ok(f.calls.every(call => call.redirect === 'error' && call.credentials === 'omit'));
});

test('upstream failures and exceptions never leak email, tokens or raw provider messages', async () => {
  const secretText = `${EMAIL} ${config.apiKey} ${config.serviceRoleKey} sensitive-payload`;
  for (const fetchHook of [() => json({ message: secretText }, 500), () => { throw new Error(secretText); }]) {
    const f = fixture({ fetchHook });
    const result = await f.handler(request('/webhook', event(), config.webhookToken));
    assert.equal(result.status, 503);
    assert.doesNotMatch(await result.text(), /subscriber@|synthetic-|sensitive-payload/u);
  }
});

test('unrecognized adapter exceptions hold the lease and return only safe error codes', async () => {
  const f = fixture({ jobs: [job()], reconcile: async () => { throw new Error(`${EMAIL} ${config.apiKey}`); } });
  const result = await f.handler(request('/sync'));
  assert.equal(result.status, 409);
  assert.doesNotMatch(await result.text(), /subscriber@|synthetic-/u);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
});

test('configuration rejects arbitrary origins, duplicate secrets and short bearer tokens', () => {
  for (const change of [{ supabaseUrl: 'https://attacker.example.test' }, { supabaseUrl: 'https://test-project.supabase.co@attacker.example.test' },
    { supabaseUrl: 'https://test-project.supabase.co/path' }, { workerToken: config.webhookToken }, { webhookToken: 'short' }]) {
    assert.throws(() => createBrevoWorker({ ...config, ...change }, { cryptoImpl: webcrypto }), /INVALID_|TOKENS_MUST/u);
  }
});

const nativeResult = overrides => ({ status: 'suppressed', contactId: 77, verified: true,
  nativeUnsubscribedAt: '2026-09-23T11:30:00.000Z', ...overrides });

test('real adapter native evidence uses the atomic RPC and never downgrades withdrawal to a technical block', async () => {
  let withdrawn = false;
  const f = fixture({ jobs: [job()], reconcile: null,
    provider: remote({ statistics: { unsubscriptions: { userUnsubscription: [
      { eventTime: '2026-09-23T13:30:00+02:00', ip: '192.0.2.1', campaignId: null },
    ] } } }), rpcHook: name => {
      if (name === 'brevo_reconcile_unsubscribe') { withdrawn = true; return { applied: true, reason: 'unsubscribe' }; }
      if (name === 'brevo_check_lease') return !withdrawn;
    } });
  const response = await f.handler(request('/sync'));
  assert.equal(response.status, 409);
  const body = await response.json();
  assert.equal(body.stale, 1);
  assert.equal(body.reviewRequired, 0);
  assert.doesNotMatch(JSON.stringify(body), /subscriber@|192\.0\.2|2026-09-23|statistics|campaignId/u);
  const call = rpcCalls(f, 'brevo_reconcile_unsubscribe')[0];
  assert.deepEqual(Object.keys(call.body).sort(), ['p_email', 'p_event_at', 'p_event_key', 'p_generation', 'p_lease_token', 'p_provider_contact_id']);
  assert.equal(call.body.p_event_at, '2026-09-23T11:30:00.000Z');
  assert.equal(call.body.p_provider_contact_id, 77);
  assert.equal(call.body.p_generation, job().generation);
  assert.equal(call.body.p_lease_token, job().lease_token);
  assert.match(call.body.p_event_key, /^brevo:[0-9a-f]{64}$/u);
  assert.ok(f.calls.indexOf(providerCalls(f)[0]) < f.calls.indexOf(call));
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail')[0].body.p_retry_seconds, 0);
  assert.ok(providerCalls(f).every(item => item.headers['api-key'] === config.apiKey && item.headers.apikey === undefined));
  assert.equal(call.headers.apikey, config.serviceRoleKey);
  assert.equal(call.headers['api-key'], undefined);
});

test('native unsubscribe still reconciles an already suppressed job and has a stable retry event key', async () => {
  let applied = false, leaseCurrent = true;
  const f = fixture({ jobs: [job({ suppress_all: true }), job({ suppress_all: true, generation: 3 })],
    reconcile: async () => nativeResult(), rpcHook: name => {
      if (name === 'brevo_reconcile_unsubscribe') {
        if (applied) { leaseCurrent = true; return { applied: false, reason: 'duplicate_event' }; }
        applied = true; leaseCurrent = false; return { applied: true, reason: 'unsubscribe' };
      }
      if (name === 'brevo_check_lease') return leaseCurrent;
    } });
  assert.equal((await f.handler(request('/sync'))).status, 409);
  const retry = await f.handler(request('/sync'));
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).synced, 1);
  const calls = rpcCalls(f, 'brevo_reconcile_unsubscribe');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.p_event_key, calls[1].body.p_event_key);
  assert.notEqual(calls[0].body.p_generation, calls[1].body.p_generation);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 1);
  assert.equal(rpcCalls(f, 'brevo_ack')[0].body.p_generation, 3);
});

test('old or invalid native event time preserves technical suppression without treating it as withdrawal', async () => {
  for (const reason of ['older_than_consent', 'invalid_event_time']) {
    for (const suppress_all of [false, true]) {
      let changed = false;
      const f = fixture({ jobs: [job({ suppress_all })], reconcile: async () => nativeResult(), rpcHook: name => {
        if (name === 'brevo_reconcile_unsubscribe') return { applied: false, reason };
        if (name === 'brevo_apply_opt_out') { changed = true; return { applied: true, reason: 'blocked' }; }
        if (name === 'brevo_check_lease') return !changed;
      } });
      const response = await f.handler(request('/sync'));
      assert.equal(response.status, suppress_all ? 200 : 409);
      assert.equal(rpcCalls(f, 'brevo_reconcile_unsubscribe').length, 1);
      assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, suppress_all ? 0 : 1);
      assert.ok(rpcCalls(f, 'brevo_apply_opt_out').every(call => call.body.p_reason === 'blocked'));
      assert.equal(rpcCalls(f, 'brevo_ack').length, suppress_all ? 1 : 0);
    }
  }
});

test('a stale atomic native unsubscribe releases only its exact lease for a fresh retry', async () => {
  const f = fixture({ jobs: [job()], reconcile: async () => nativeResult(),
    rpcHook: name => name === 'brevo_reconcile_unsubscribe' ? { applied: false, reason: 'stale_state' } : undefined });
  const response = await f.handler(request('/sync'));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { ok: false, claimed: 1, synced: 0, stale: 1,
    retryScheduled: 0, reviewRequired: 0, codes: ['STALE_DESIRED_STATE'] });
  assert.deepEqual(rpcCalls(f, 'brevo_fail')[0].body, { p_email: EMAIL, p_generation: job().generation,
    p_lease_token: job().lease_token, p_error_code: 'STALE_DESIRED_STATE', p_retry_seconds: 0 });
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
});

test('native unsubscribe identity and unknown-contact rejections retain the lease for review', async () => {
  for (const reason of ['identity_changed', 'unknown_contact']) {
    const f = fixture({ jobs: [job()], reconcile: async () => nativeResult(),
      rpcHook: name => name === 'brevo_reconcile_unsubscribe' ? { applied: false, reason } : undefined });
    const response = await f.handler(request('/sync'));
    assert.equal(response.status, 409);
    assert.equal((await response.json()).reviewRequired, 1);
    for (const name of ['brevo_fail', 'brevo_ack', 'brevo_apply_opt_out']) assert.equal(rpcCalls(f, name).length, 0);
  }
});

test('uncertain or invalid native RPC outcomes retain leases and expose no history', async () => {
  for (const outcome of [null, true, { applied: true, reason: 'blocked' }, { applied: false, reason: 'secret-provider-history' },
    json({ message: `${EMAIL} ${config.apiKey} private-history` }, 500), new Error('private-history')]) {
    const f = fixture({ jobs: [job()], reconcile: async () => nativeResult(), rpcHook: name => {
      if (name !== 'brevo_reconcile_unsubscribe') return;
      if (outcome instanceof Error) throw outcome;
      return outcome;
    } });
    const response = await f.handler(request('/sync'));
    assert.equal(response.status, 409);
    const body = await response.json();
    assert.equal(body.reviewRequired, 1);
    assert.doesNotMatch(JSON.stringify(body), /subscriber@|synthetic-|private-history|secret-provider-history/u);
    for (const name of ['brevo_fail', 'brevo_ack', 'brevo_apply_opt_out']) assert.equal(rpcCalls(f, name).length, 0);
  }
});

test('invalid optional adapter evidence never reaches the native RPC or acknowledgement', async () => {
  for (const result of [nativeResult({ nativeUnsubscribedAt: null }), nativeResult({ nativeUnsubscribedAt: '2026-09-23T11:30:00' }),
    nativeResult({ nativeUnsubscribedAt: '2026-02-30T11:30:00.000Z' }), nativeResult({ nativeUnsubscribedAt: 1790000000 }),
    nativeResult({ status: 'updated' }), nativeResult({ status: 'absent', contactId: null })]) {
    const f = fixture({ jobs: [job()], reconcile: async () => result });
    const response = await f.handler(request('/sync'));
    assert.equal((await response.json()).reviewRequired, 1);
    for (const name of ['brevo_reconcile_unsubscribe', 'brevo_fail', 'brevo_ack', 'brevo_apply_opt_out']) assert.equal(rpcCalls(f, name).length, 0);
  }
});

test('plain native blocking and unzoned user history remain technical suppression only', async () => {
  for (const statistics of [undefined, { unsubscriptions: { userUnsubscription: [{ eventTime: '2026-09-23T11:30:00' }] } },
    { unsubscriptions: { adminUnsubscription: [{ eventTime: '2026-09-23T11:30:00Z' }] } }]) {
    const f = fixture({ jobs: [job()], reconcile: null, provider: remote({ statistics }) });
    await f.handler(request('/sync'));
    assert.equal(rpcCalls(f, 'brevo_reconcile_unsubscribe').length, 0);
    assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_reason, 'blocked');
  }
});

test('rejected release after stale native state does not acknowledge or fall through to technical suppression', async () => {
  const f = fixture({ jobs: [job()], reconcile: async () => nativeResult(), rpcHook: name => {
    if (name === 'brevo_reconcile_unsubscribe') return { applied: false, reason: 'stale_state' };
    if (name === 'brevo_fail') return false;
  } });
  const body = await (await f.handler(request('/sync'))).json();
  assert.equal(body.stale, 1);
  assert.equal(body.reviewRequired, 1);
  assert.ok(body.codes.includes('LEASE_RELEASE_REJECTED'));
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
});

test('native history on a deleted account does not hold a verified suppressed tombstone', async () => {
  const f = fixture({ jobs: [job({ deleted: true, eligible: false, own_news: false, suppress_all: true })],
    reconcile: null, provider: remote({ statistics: { unsubscriptions: { userUnsubscription: [
      { eventTime: '2026-09-23T11:30:00Z' },
    ] } } }), rpcHook: name => name === 'brevo_reconcile_unsubscribe' ? { applied: false, reason: 'inactive_identity' } : undefined });
  const response = await f.handler(request('/sync'));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.synced, 1);
  assert.equal(body.reviewRequired, 0);
  assert.equal(rpcCalls(f, 'brevo_reconcile_unsubscribe').length, 1);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail').length, 0);
  assert.equal(rpcCalls(f, 'brevo_ack')[0].body.p_provider_contact_id, 77);
});

test('historical-email native evidence can finish technical suppression without withdrawing the current identity', async () => {
  let changed = false;
  const f = fixture({ jobs: [job({ eligible: false, own_news: false })], reconcile: async () => nativeResult(), rpcHook: name => {
    if (name === 'brevo_reconcile_unsubscribe') return { applied: false, reason: 'inactive_identity' };
    if (name === 'brevo_apply_opt_out') { changed = true; return { applied: true, reason: 'blocked' }; }
    if (name === 'brevo_check_lease') return !changed;
  } });
  const body = await (await f.handler(request('/sync'))).json();
  assert.equal(body.stale, 1);
  assert.equal(body.reviewRequired, 0);
  assert.equal(rpcCalls(f, 'brevo_apply_opt_out')[0].body.p_reason, 'blocked');
  assert.equal(rpcCalls(f, 'brevo_ack').length, 0);
  assert.equal(rpcCalls(f, 'brevo_fail')[0].body.p_retry_seconds, 0);
});
