import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createBrevoEgress } from './egress.mjs';
import { createBrevoWorker } from './worker.mjs';
import { recordBrevoHttpStatus } from './adapter.mjs';

const proxy = { mode: 'proxy', proxyUrl: 'https://proxy.example.test:8443',
  username: 'test-worker', password: 'synthetic-proxy-password' };
const config = { apiKey: 'synthetic-brevo-key', serviceRoleKey: 'synthetic-service-role',
  workerToken: 'synthetic-worker-token-12345678901234567890',
  webhookToken: 'synthetic-webhook-token-09876543210987654321',
  supabaseUrl: 'https://test-project.supabase.co', ownListId: 3, partnerListId: 4 };
const EMAIL = 'egress-check@example.test';
const NOW = Date.parse('2026-12-07T01:00:00Z');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const request = (route, body = {}, token = config.workerToken) => new Request(`https://test-project.supabase.co/${route}`, {
  method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
});

test('proxy configuration is explicit, encrypted and fails closed before I/O', () => {
  for (const change of [{ mode: 'typo' }, { mode: 'direct' }, { proxyUrl: 'http://proxy.example.test' },
    { proxyUrl: 'https://user:password@proxy.example.test' }, { proxyUrl: 'https://proxy.example.test/path' },
    { proxyUrl: 'https://proxy.example.test/?secret=x' }, { proxyUrl: 'https://proxy.example.test/#fragment' },
    { username: '' }, { password: '' }]) {
    assert.throws(() => createBrevoEgress({ ...proxy, ...change }, { createHttpClient: () => ({}) }),
      /^Error: INVALID_BREVO_EGRESS_CONFIGURATION$/u);
  }
  assert.throws(() => createBrevoEgress(proxy), /INVALID_BREVO_EGRESS_CONFIGURATION/u);
  assert.throws(() => createBrevoEgress(proxy, { createHttpClient: () => { throw Error(proxy.password); } }),
    /^Error: INVALID_BREVO_EGRESS_CONFIGURATION$/u);
});

test('diagnostic observer receives exactly HTTP status and operation; malformed values and observer failures are harmless', () => {
  const records = [];
  recordBrevoHttpStatus(x => records.push(x), 401, 'read');
  recordBrevoHttpStatus(x => records.push(x), '401', 'read');
  recordBrevoHttpStatus(x => records.push(x), 401, EMAIL);
  recordBrevoHttpStatus(x => records.push(x), 0, 'read');
  recordBrevoHttpStatus(() => { throw Error('private observer exception'); }, 200, 'read');
  assert.deepEqual(records, [{ status: 401, operation: 'read' }]);
});

test('explicit direct mode preserves existing fetch and never creates a proxy client', async () => {
  const transport = createBrevoEgress({}, { createHttpClient: () => { throw Error('must not initialize'); },
    fetchImpl: async (url, options) => {
      assert.equal(options.client, undefined);
      assert.equal(url, 'https://api.brevo.com/v3/contacts/77?identifierType=contact_id');
      return json({ id: 77 });
    } });
  assert.equal((await transport('https://api.brevo.com/v3/contacts/77?identifierType=contact_id')).status, 200);
});

test('Supabase failure produces no Brevo status diagnostic or proxy request', async () => {
  const diagnostics = [];
  const handler = createBrevoWorker(config, {
    fetchImpl: async () => json({ message: 'private Supabase response' }, 500),
    brevoFetchImpl: async () => { throw Error('must not call Brevo'); },
    onBrevoHttpStatus: x => diagnostics.push(x), cryptoImpl: webcrypto,
  });
  const result = await handler(request('sync'));
  assert.equal(result.status, 409);
  assert.deepEqual(diagnostics, []);
  const body = await result.json();
  assert.deepEqual(body.codes, ['UPSTREAM_HTTP_ERROR']);
  assert.doesNotMatch(JSON.stringify(body), /private Supabase/u);
});

test('egress accepts only Brevo contact operations and cannot redirect or fall back', async () => {
  const calls = [], client = {};
  const fetchImpl = createBrevoEgress(proxy, { createHttpClient: settings => {
    assert.deepEqual(settings, { proxy: { url: proxy.proxyUrl, basicAuth: { username: proxy.username, password: proxy.password } } });
    return client;
  }, fetchImpl: async (url, opts) => { calls.push({ url, opts }); throw Error(proxy.password); } });
  for (const url of ['https://test-project.supabase.co/rest/v1/rpc/brevo_claim', 'https://api.brevo.com/v3/emailCampaigns',
    'https://api.brevo.com.attacker.test/v3/contacts', 'https://api.brevo.com/v3/contacts/1?identifierType=contact_id&extra=1']) {
    await assert.rejects(fetchImpl(url, { method: 'GET' }), /INVALID_BREVO_EGRESS_CONFIGURATION/u);
  }
  assert.equal(calls.length, 0);
  const controller = new AbortController();
  await assert.rejects(fetchImpl('https://api.brevo.com/v3/contacts/1?identifierType=contact_id',
    { method: 'GET', redirect: 'follow', signal: controller.signal }), /^Error: BREVO_TRANSPORT_UNAVAILABLE$/u);
  assert.equal(calls.length, 1, 'no retry or direct fallback');
  assert.equal(calls[0].opts.client, client);
  assert.equal(calls[0].opts.signal, controller.signal);
  assert.equal(calls[0].opts.redirect, 'error');
});

// In-memory services exercise the real worker, adapter and proxy selection together.
// They do not prove a production proxy, browser signup or native Brevo webhook delivery.
function fixture() {
  let queue = [], remote = null, generation = 0;
  const rpcCalls = [], providerCalls = [], diagnostics = [], client = {};
  const enqueue = (active, suppress = false) => {
    generation++;
    queue.push({ email: EMAIL, generation, lease_token: '22222222-2222-4222-8222-222222222222',
      lease_until: new Date(NOW + 300000).toISOString(), provider_contact_id: remote?.id ?? null,
      eligible: true, own_news: active, partner_offers: active, personalize: false,
      consent_version: '2026-09-15-marketing-v2', consent_at: '2026-12-07T00:00:00Z', suppress_all: suppress });
  };
  const direct = async (url, options) => {
    assert.equal(new URL(url).origin, config.supabaseUrl);
    assert.equal(options.client, undefined, 'Supabase never uses the proxy');
    assert.equal(options.headers.apikey, config.serviceRoleKey);
    const name = new URL(url).pathname.split('/').at(-1), body = JSON.parse(options.body);
    rpcCalls.push({ name, body });
    if (name === 'brevo_claim') return json(queue.length ? [queue[0]] : []);
    if (name === 'brevo_ack') { queue.shift(); return json(true); }
    if (name === 'brevo_apply_opt_out') { enqueue(false, true); return json({ applied: true, reason: body.p_reason }); }
    if (name === 'brevo_fail') { queue.shift(); return json(true); }
    return json(true);
  };
  let failureStatus = null, failAfterWrite = false;
  const transport = createBrevoEgress(proxy, { createHttpClient: () => client, fetchImpl: async (url, options) => {
    assert.equal(options.client, client);
    assert.equal(options.headers['api-key'], config.apiKey);
    assert.equal(options.headers.authorization, undefined);
    assert.equal(options.headers.apikey, undefined, 'service role never reaches proxy/Brevo');
    providerCalls.push({ method: options.method, url });
    if (failureStatus) return json({ message: `${EMAIL} ${config.apiKey} ${proxy.password}` }, failureStatus);
    if (options.method === 'GET') return remote ? json(remote) : json({}, 404);
    const body = JSON.parse(options.body);
    if (options.method === 'POST') {
      remote = { id: 77, email: body.email, attributes: body.attributes, listIds: body.listIds, emailBlacklisted: false };
      return json({ id: 77 }, 201);
    }
    assert.equal(options.method, 'PUT');
    Object.assign(remote.attributes, body.attributes);
    remote.listIds = [...new Set([...remote.listIds.filter(id => !body.unlinkListIds?.includes(id)), ...(body.listIds ?? [])])];
    if (body.emailBlacklisted === true) remote.emailBlacklisted = true;
    if (failAfterWrite) throw Error(`${EMAIL} ${config.apiKey}`);
    return new Response(null, { status: 204 });
  } });
  const handler = createBrevoWorker(config, { fetchImpl: direct, brevoFetchImpl: transport, now: () => NOW,
    cryptoImpl: webcrypto, onBrevoHttpStatus: diagnostic => diagnostics.push(diagnostic) });
  return { handler, enqueue, rpcCalls, providerCalls, diagnostics,
    get remote() { return remote; }, get pending() { return queue.length; },
    set failureStatus(value) { failureStatus = value; }, set failAfterWrite(value) { failAfterWrite = value; } };
}

test('web opt-in and withdrawal drain synthetic queue through proxy; RPC stays direct', async () => {
  const f = fixture();
  f.enqueue(true);
  assert.equal((await f.handler(request('sync'))).status, 200);
  assert.equal(f.pending, 0);
  assert.deepEqual(f.remote.listIds, [3, 4]);
  f.enqueue(false);
  assert.equal((await f.handler(request('sync'))).status, 200);
  assert.equal(f.pending, 0);
  assert.deepEqual(f.remote.listIds, []);
  assert.equal(f.remote.attributes.NV_OWN, false);
  assert.equal(f.remote.attributes.NV_CONSENT_AT, '');
  assert.ok(f.diagnostics.some(x => x.operation === 'create' && x.status === 201));
  assert.ok(f.diagnostics.some(x => x.operation === 'update' && x.status === 204));
  for (const diagnostic of f.diagnostics) assert.deepEqual(Object.keys(diagnostic).sort(), ['operation', 'status']);
});

test('native Brevo unsubscribe is verified over same proxy before durable local withdrawal', async () => {
  const f = fixture();
  f.enqueue(true);
  await f.handler(request('sync'));
  f.remote.emailBlacklisted = true;
  const result = await f.handler(request('webhook', { event: 'unsubscribe', email: EMAIL, ts_event: NOW / 1000, id: 900 }, config.webhookToken));
  assert.equal(result.status, 200);
  assert.equal(f.rpcCalls.find(x => x.name === 'brevo_apply_opt_out').body.p_reason, 'unsubscribe');
  assert.equal(f.providerCalls.at(-1).method, 'GET');
  assert.equal((await f.handler(request('sync'))).status, 200);
  assert.equal(f.pending, 0);
  assert.deepEqual(f.remote.listIds, []);
  assert.equal(f.remote.emailBlacklisted, true, 'native opt-out is never reversed');
});

test('401 diagnoses read without body/credentials and retains retry semantics; webhook cannot invent a withdrawal', async () => {
  const f = fixture();
  f.failureStatus = 401;
  f.enqueue(true);
  const result = await f.handler(request('sync')), body = await result.json();
  assert.equal(result.status, 503);
  assert.equal(body.retryScheduled, 1);
  assert.ok(body.codes.includes('BREVO_HTTP_401'));
  assert.ok(body.codes.includes('BREVO_OPERATION_READ'));
  assert.equal(f.rpcCalls.find(x => x.name === 'brevo_fail').body.p_retry_seconds, 60);
  assert.deepEqual(f.diagnostics, [{ status: 401, operation: 'read' }]);
  const hook = await f.handler(request('webhook', { event: 'unsubscribe', email: EMAIL, ts_event: NOW / 1000 }, config.webhookToken));
  assert.equal(hook.status, 503);
  assert.deepEqual((await hook.json()).brevoHttp, { status: 401, operation: 'read' });
  assert.ok(!f.rpcCalls.some(x => x.name === 'brevo_apply_opt_out'));
  assert.doesNotMatch(JSON.stringify({ body, diagnostics: f.diagnostics }), /example\.test|synthetic-|message|api-key/u);
});

test('uncertain mutation through proxy is held, never retried or acknowledged', async () => {
  const f = fixture(); f.enqueue(true); await f.handler(request('sync'));
  f.rpcCalls.length = 0;
  f.failAfterWrite = true; f.enqueue(false);
  const result = await f.handler(request('sync'));
  assert.equal(result.status, 409);
  assert.equal((await result.json()).reviewRequired, 1);
  assert.ok(!f.rpcCalls.some(x => ['brevo_fail', 'brevo_ack'].includes(x.name)));
  assert.equal(f.pending, 1);
});
