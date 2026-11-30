'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const supabase = require('../backend/services/supabaseService');
const logger = require('../backend/utils/logger');
const { createApiLimiter } = require('../backend/utils/rateLimits');
const server = require('../backend/server');
const barionService = require('../backend/services/barionService');

function fakeClient({ error } = {}) {
  const inserted = [];
  return { inserted, from(table) { return { async insert(row) { inserted.push({ table, row }); return { error: error || null }; } }; } };
}

function silence(t) {
  const original = { error: console.error, warn: console.warn, info: console.info };
  console.error = () => {}; console.warn = () => {}; console.info = () => {};
  t.after(() => Object.assign(console, original));
}

test('logger writes errors to system_logs with sanitised details and lowercase email', async (t) => {
  silence(t);
  const client = fakeClient();
  supabase.setClient(client);
  t.after(() => supabase.setClient(null));
  const ok = await logger.error('ai_generation', new Error('Gemini időtúllépés'), { email: 'Vevo@Example.com', details: { model: 'm', GEMINI_API_KEY: 'titok', apiToken: 'x', nested: { a: 1 } } });
  assert.equal(ok, true);
  const { table, row } = client.inserted[0];
  assert.equal(table, 'system_logs');
  assert.equal(row.level, 'error');
  assert.equal(row.context, 'ai_generation');
  assert.equal(row.message, 'Gemini időtúllépés');
  assert.equal(row.user_email, 'vevo@example.com');
  assert.deepEqual(Object.keys(row.details).sort(), ['model', 'nested', 'stack'], 'hibánál a stack trace is mentődik');
  assert.deepEqual(row.details.nested, { a: 1 }, 'a beágyazott objektum strukturált marad');
  await logger.warning('barion_payment', 'w');
  await logger.info('email_delivery', 'i');
  assert.deepEqual(client.inserted.slice(1).map((entry) => entry.row.level), ['warning', 'info']);
  await logger.log('bogus', 'x', 'y');
  assert.equal(client.inserted[3].row.level, 'error');
});

test('logger keeps the full structured generation context with stack, but redacts secrets and caps the size', async (t) => {
  silence(t);
  const client = fakeClient();
  supabase.setClient(client);
  t.after(() => supabase.setClient(null));
  const error = Object.assign(new Error('Hiányzó szövegmező: nevelesi_feladatok. Kulcs: AIzaSyA1234567890abcdefghijklmnopqrstu'), {
    status: 502,
    fieldDetails: { field: 'nevelesi_feladatok', type: 'object', isArray: true, preview: '[]' }
  });
  error.stack = `Error: x\n    at readText (responseReaders.js:15)\n    Authorization: Bearer abcdefghijklmnop.qrstuvwx`;
  await logger.error('ai_response_invalid', error, {
    email: 'Tanar@Example.hu',
    details: {
      model: 'gemini-3.1-pro-preview', planMode: 'weekly_package', userEmail: 'tanar@example.hu',
      conditions: { tema: 'Mikulás várása', korcsoport: 'Középső csoport', includeBibliography: true, days: ['Hétfő', 'Kedd'], apiKey: 'nem-kerulhet-be' },
      headers: { authorization: 'Bearer titok', 'x-goog-api-key': 'titok' },
      note: 'token: sk_live_abcdefghijklmnop és eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM0NTY3.abcdefghijklmnopq'
    }
  });
  const { row } = client.inserted[0];
  assert.equal(row.context, 'ai_response_invalid');
  assert.equal(row.user_email, 'tanar@example.hu');
  assert.doesNotMatch(row.message, /AIza/, 'a kulcs az üzenetből is kitakarva');
  assert.equal(row.details.errorStatus, 502);
  assert.deepEqual(row.details.fieldDetails, { field: 'nevelesi_feladatok', type: 'object', isArray: true, preview: '[]' });
  assert.deepEqual(row.details.conditions, { tema: 'Mikulás várása', korcsoport: 'Középső csoport', includeBibliography: true, days: ['Hétfő', 'Kedd'] });
  assert.equal(row.details.planMode, 'weekly_package');
  assert.equal(row.details.userEmail, 'tanar@example.hu');
  assert.match(row.details.stack, /at readText/);
  assert.doesNotMatch(row.details.stack, /abcdefghijklmnop/);
  assert.deepEqual(row.details.headers, {});
  assert.doesNotMatch(row.details.note, /sk_live|eyJ/);
  const serialized = JSON.stringify(row);
  for (const secret of ['nem-kerulhet-be', 'titok', 'AIzaSy']) assert.equal(serialized.includes(secret), false, secret);
});

test('logger caps the details of one entry at about 10 KB, shortening long texts first', async (t) => {
  silence(t);
  const client = fakeClient();
  supabase.setClient(client);
  t.after(() => supabase.setClient(null));
  const huge = { conditions: { previousPlanContext: 'x'.repeat(50000), elozmeny: 'y'.repeat(9000) }, list: Array.from({ length: 500 }, (_, i) => `elem ${i}`), deep: { a: { b: { c: { d: { e: { f: { g: 'mély' } } } } } } } };
  await logger.error('ai_generation', new Error('nagy'), { details: huge });
  const { details } = client.inserted[0].row;
  assert.ok(JSON.stringify(details).length <= logger.MAX_DETAILS_CHARS, `méret: ${JSON.stringify(details).length}`);
  assert.ok(details.conditions.previousPlanContext.length < 2001);
  assert.equal(details.list.length, 50);
  assert.equal(JSON.stringify(details.deep).includes('mély'), false, 'a mélység korlátozott');
  assert.equal(logger.sanitizeDetails('nem objektum') && Object.keys(logger.sanitizeDetails('nem objektum')).length, 0);
});

test('logger never throws: missing Supabase or a failing insert only reaches the console', async (t) => {
  silence(t);
  supabase.setClient(null);
  assert.equal(await logger.error('ai_generation', 'nincs adatbázis'), false);
  supabase.setClient(fakeClient({ error: { message: 'db down' } }));
  t.after(() => supabase.setClient(null));
  assert.equal(await logger.error('ai_generation', 'hibás insert'), false);
  supabase.setClient({ from() { throw new Error('boom'); } });
  assert.equal(await logger.error('ai_generation', 'kivétel'), false);
});

test('API rate limiter answers 429 after the limit and keys by client', async (t) => {
  const app = express();
  app.use(createApiLimiter({ limit: 3 }));
  app.get('/ping', (_req, res) => res.json({ ok: true }));
  const instance = app.listen(0, '127.0.0.1');
  await once(instance, 'listening');
  t.after(() => new Promise((resolve) => instance.close(resolve)));
  const url = `http://127.0.0.1:${instance.address().port}/ping`;
  const statuses = [];
  for (let i = 0; i < 5; i += 1) statuses.push((await fetch(url)).status);
  assert.deepEqual(statuses, [200, 200, 200, 429, 429]);
  const blocked = await fetch(url);
  assert.equal((await blocked.json()).code, 'RATE_LIMITED');
});

test('generate limiter defaults to 20 requests per hour per IP', async () => {
  const saved = process.env.GENERATE_RATE_LIMIT;
  delete process.env.GENERATE_RATE_LIMIT;
  try {
    const { DEFAULT_GENERATE_LIMIT } = require('../backend/utils/rateLimits');
    assert.equal(DEFAULT_GENERATE_LIMIT, 20);
    assert.equal(typeof server.generateLimiter, 'function');
  } finally {
    if (saved !== undefined) process.env.GENERATE_RATE_LIMIT = saved;
  }
});

test('Barion webhook ignores a status sent in the request body: unknown payment is never trusted', async (t) => {
  const instance = server.app.listen(0, '127.0.0.1');
  await once(instance, 'listening');
  t.after(() => new Promise((resolve) => instance.close(resolve)));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const response = await fetch(`${base}/api/webhook/barion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentId: 'abcdef123456', Status: 'Succeeded', paid: true }) });
  assert.deepEqual(await response.json(), { received: true, ignored: 'unknown_payment' });
  assert.deepEqual(await barionService.handleCallback('abcdef123456'), { known: false });
});
