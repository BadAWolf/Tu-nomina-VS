// Explicit, offline PostgreSQL check (PGlite 0.3.14). No network or real contacts.
// Install PGlite in a separate test directory and set PGLITE_MODULE_PATH to its
// dist/index.js, then: node --test admin/brevo/reconcile-unsubscribe.db-check.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const { PGlite } = await import(process.env.PGLITE_MODULE_PATH
  ? pathToFileURL(process.env.PGLITE_MODULE_PATH).href : '@electric-sql/pglite');
const root = new URL('../../', import.meta.url);
const sql = name => readFile(new URL(name, root), 'utf8');

test('native unsubscribe recovery: real SQL in disposable PostgreSQL', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const one = async (statement, values = []) => (await db.query(statement, values)).rows[0];
  const role = async (name, uid = '') => {
    assert(['postgres', 'authenticated', 'anon', 'service_role'].includes(name));
    await db.exec(`reset role; set role ${name};`);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  };
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create role supabase_admin nologin;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{"is_anonymous":false}'::jsonb; $$;
    grant usage on schema auth to authenticated, anon, service_role;
    grant execute on all functions in schema auth to authenticated, anon, service_role;
    create table auth.users(id uuid primary key,email text unique,email_confirmed_at timestamptz,
      is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);
  `);
  await db.exec(await sql('marketing-schema.sql'));
  await db.exec(await sql('marketing-profile-schema.sql'));
  await db.exec(await sql('admin/brevo/database.sql'));
  await db.exec(await sql('admin/brevo/reconcile-unsubscribe.sql'));
  let serial = 0;
  const claim = async f => {
    await role('service_role');
    const jobs = (await db.query('select public.brevo_claim(100,300) as job')).rows.map(r => r.job);
    f.job = jobs.find(j => j.email === f.email);
    assert(f.job, 'fixture has a claimed generation');
    return f.job;
  };
  const fixture = async ({ mapped = true } = {}) => {
    const number = ++serial;
    const f = { id: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
      email: `test-${number}@example.test`, providerId: 1000 + number, eventKey: `native-event-${number}` };
    await role('postgres');
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [f.id, f.email]);
    await role('authenticated', f.id);
    await db.query('select * from public.save_marketing_choices($1,true,true,true,$2,$3,$4,$5)',
      [f.id, '35-44', '12', 'Synthetic City', 'account_preferences']);
    await role('postgres');
    if (mapped) await db.query('update private.brevo_contacts set provider_contact_id=$1 where email=$2', [f.providerId, f.email]);
    await claim(f);
    f.eventAt = (await one('select clock_timestamp()::text as at')).at;
    return f;
  };
  const args = (f, overrides = {}) => {
    const x = { email: f.email, generation: f.job.generation, lease: f.job.lease_token,
      providerId: f.providerId, eventKey: f.eventKey, eventAt: f.eventAt, ...overrides };
    return [x.email, x.generation, x.lease, x.providerId, x.eventKey, x.eventAt];
  };
  const statement = 'select public.brevo_reconcile_unsubscribe($1,$2,$3,$4,$5,$6) as result';
  const recover = async (f, overrides = {}) => {
    await role('service_role');
    return (await one(statement, args(f, overrides))).result;
  };
  const snapshot = async f => {
    await role('postgres');
    return {
      contact: await one('select * from private.brevo_contacts where email=$1', [f.email]),
      queue: await one('select * from private.brevo_outbox where email=$1', [f.email]),
      events: (await db.query('select * from private.brevo_provider_events where email=$1 order by event_key', [f.email])).rows,
      choices: (await db.query('select * from public.marketing_consent_events where user_id=$1 order by consent_revision', [f.id])).rows,
      profile: await one('select * from public.marketing_profiles where user_id=$1', [f.id]),
    };
  };
  const rejection = async (f, overrides, expected) => {
    const before = await snapshot(f);
    assert.deepEqual(await recover(f, overrides), { applied: false, reason: expected });
    assert.deepEqual(await snapshot(f), before, 'rejection is read-only');
  };
  const release = async f => {
    await role('service_role');
    assert.equal((await one("select public.brevo_fail($1,$2,$3,'STALE_DESIRED_STATE',0) as ok",
      [f.email, f.job.generation, f.job.lease_token])).ok, true);
  };

  await t.test('only service_role can invoke public wrapper; private implementation stays inaccessible', async () => {
    const f = await fixture();
    for (const name of ['anon', 'authenticated']) {
      await role(name, name === 'authenticated' ? f.id : '');
      await assert.rejects(db.query(statement, args(f)), e => e.code === '42501');
    }
    await role('service_role');
    await assert.rejects(db.query(statement.replace('public.', 'private.'), args(f)), e => e.code === '42501');
    await role('postgres');
    await assert.rejects(db.query(statement, args(f)), e => e.code === '42501');
  });
  await t.test('valid form observation withdraws both choices, erases profile and keeps cleanup queued', async () => {
    const f = await fixture();
    const before = await snapshot(f);
    assert.deepEqual(await recover(f), { applied: true, reason: 'unsubscribe' });
    const after = await snapshot(f);
    assert.equal(after.contact.suppression_reason, 'unsubscribe');
    assert.equal(after.contact.suppressed, true);
    assert.deepEqual([after.choices.at(-1).own_news, after.choices.at(-1).partner_offers, after.choices.at(-1).personalize], [false, false, false]);
    assert.equal(after.choices.at(-1).source, 'brevo_opt_out');
    assert.equal(after.choices.length, before.choices.length + 1);
    assert.equal(after.profile, undefined);
    assert(after.queue.generation > f.job.generation);
    assert.equal(after.queue.lease_token, f.job.lease_token, 'existing lease retained for exact release');
    assert.equal(after.queue.desired.suppress_all, true);
    await rejection(f, {}, 'duplicate_event');
    await release(f);
    await claim(f);
    await rejection(f, {}, 'duplicate_event');
  });
  await t.test('technical blocked observation can later become a confirmed user withdrawal', async () => {
    const f = await fixture();
    await role('service_role');
    await db.query("select public.brevo_apply_opt_out($1,$2,$3,'blocked')", [`blocked-${f.eventKey}`, f.email, f.providerId]);
    const technical = await snapshot(f);
    assert.equal(technical.choices.at(-1).own_news, true);
    assert(technical.profile);
    await release(f);
    await claim(f);
    assert.equal(f.job.suppress_all, true);
    assert.deepEqual(await recover(f), { applied: true, reason: 'unsubscribe' });
    assert.equal((await snapshot(f)).choices.at(-1).own_news, false);
  });
  await t.test('later technical notifications never downgrade confirmed unsubscribe or complaint', async () => {
    for (const strong of ['unsubscribe', 'complaint']) {
      const f = await fixture();
      await role('service_role');
      await db.query('select public.brevo_apply_opt_out($1,$2,$3,$4)', [`strong-${f.eventKey}`, f.email, f.providerId, strong]);
      const before = await snapshot(f);
      for (const technical of ['blocked', 'hard_bounce', 'deleted']) {
        await role('service_role');
        await db.query('select public.brevo_apply_opt_out($1,$2,$3,$4)', [`${technical}-${f.eventKey}`, f.email, f.providerId, technical]);
        const after = await snapshot(f);
        assert.equal(after.contact.suppression_reason, strong);
        assert.equal(after.choices.length, before.choices.length, 'technical events do not manufacture withdrawals');
        assert.equal(after.profile, undefined);
      }
    }
  });
  await t.test('a newly changed preference invalidates observed generation before any canonical mutation', async () => {
    const f = await fixture();
    await role('authenticated', f.id);
    await db.query('select * from public.save_marketing_choices($1,true,false,false,null,null,null,$2)', [f.id, 'account_preferences']);
    await rejection(f, {}, 'stale_state');
    await release(f);
    await claim(f);
    await rejection(f, {}, 'older_than_consent');
  });
  await t.test('refresh generation is also authoritative even if choices did not change', async () => {
    const f = await fixture();
    await role('postgres');
    await db.query('select private.brevo_enqueue_user($1,null,false,true)', [f.id]);
    await rejection(f, {}, 'stale_state');
  });
  await t.test('a mismatched, missing or expired lease cannot withdraw consent', async () => {
    const f = await fixture();
    await rejection(f, { lease: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }, 'stale_state');
    await rejection(f, { lease: null }, 'stale_state');
    await rejection(f, { generation: f.job.generation + 1 }, 'stale_state');
    await role('postgres');
    await db.query("update private.brevo_outbox set lease_until=clock_timestamp()-interval '1 second' where email=$1", [f.email]);
    await rejection(f, {}, 'stale_state');
  });
  await t.test('earlier timestamp and malformed/far-future timestamps cause no writes', async () => {
    const f = await fixture();
    await rejection(f, { eventAt: '2020-01-01T00:00:00Z' }, 'older_than_consent');
    for (const eventAt of [null, 'infinity', '-infinity', '1970-01-01T00:00:00Z', '3000-01-01T00:00:00Z']) {
      await rejection(f, { eventAt }, 'invalid_event_time');
    }
  });
  await t.test('same timestamp and equivalent explicit timezone offset are accepted', async () => {
    const f = await fixture();
    await role('postgres');
    const at = (await one("select recorded_at::text as at from public.marketing_consent_events where user_id=$1 order by consent_revision desc limit 1", [f.id])).at;
    assert.deepEqual(await recover(f, { eventAt: at }), { applied: true, reason: 'unsubscribe' });
    const g = await fixture();
    const offsetAt = new Date(Date.parse(g.eventAt) + 60 * 60 * 1000).toISOString().replace('Z', '+01:00');
    assert.deepEqual(await recover(g, { eventAt: offsetAt }), { applied: true, reason: 'unsubscribe' });
  });
  await t.test('provider mismatch is rejected; old email and deleted account permit cleanup without withdrawal', async () => {
    const f = await fixture();
    await rejection(f, { providerId: f.providerId + 9999 }, 'identity_changed');
    await rejection(f, { providerId: null }, 'identity_changed');
    await rejection(f, { providerId: 0 }, 'identity_changed');
    await role('postgres');
    await db.query('update auth.users set email=$2 where id=$1', [f.id, `changed-${f.email}`]);
    await rejection(f, {}, 'inactive_identity');
    await rejection(f, { providerId: f.providerId + 9999 }, 'identity_changed');
    const g = await fixture();
    await role('postgres');
    await db.query('delete from auth.users where id=$1', [g.id]);
    await rejection(g, {}, 'inactive_identity');
    await rejection(g, { providerId: g.providerId + 9999 }, 'identity_changed');
  });
  await t.test('unknown contact cannot create mappings, events or queues', async () => {
    const f = await fixture();
    await rejection(f, { email: 'unknown@example.test' }, 'unknown_contact');
  });
  await t.test('freshly verified identity may be retained before the first adapter acknowledgement', async () => {
    const f = await fixture({ mapped: false });
    assert.deepEqual(await recover(f), { applied: true, reason: 'unsubscribe' });
    assert.equal((await snapshot(f)).contact.provider_contact_id, f.providerId);
  });
  await t.test('event-key collision across contacts is rejected without changing either contact', async () => {
    const f = await fixture();
    assert.deepEqual(await recover(f), { applied: true, reason: 'unsubscribe' });
    const g = await fixture();
    await rejection(g, { eventKey: f.eventKey }, 'identity_changed');
  });
  await t.test('banned or unverified account can still withdraw when its identity remains current', async () => {
    const f = await fixture();
    await release(f);
    await role('postgres');
    await db.query("update auth.users set banned_until=clock_timestamp()+interval '1 day', email_confirmed_at=null where id=$1", [f.id]);
    await claim(f);
    assert.deepEqual(await recover(f), { applied: true, reason: 'unsubscribe' });
  });
  // PGlite is one session: these checks exercise interleavings through fresh
  // and stale generations, not simultaneous multi-connection lock contention.
});
