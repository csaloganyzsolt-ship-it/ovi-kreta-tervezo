const assert = require('node:assert/strict');
const { test } = require('node:test');
const retention = require('../backend/services/retentionService');

const NOW = new Date('2030-06-15T12:00:00.000Z');

// Minimális, rögzítő Supabase kliens: minden lánc a végén a megadott táblaadatot / hibát adja.
function fakeClient({ failTables = [], guestDocs = [], orderRefs = [], oldOrders = [] } = {}) {
  const log = [];
  const client = {
    log,
    from(table) {
      const entry = { table, op: 'select', filters: [], payload: null };
      log.push(entry);
      const chain = {};
      const result = () => {
        if (failTables.includes(table)) return { data: null, count: null, error: { message: `${table} hiba` } };
        if (entry.op === 'delete') return { count: 3, error: null };
        if (table === 'documents') return { data: guestDocs.map((id) => ({ document_id: id })), error: null };
        if (table === 'orders' && entry.op === 'select') return { data: entry.filters.some(([name]) => name === 'in') ? orderRefs.map((id) => ({ document_id: id })) : oldOrders, error: null };
        return { data: [], error: null };
      };
      for (const name of ['select', 'delete', 'update']) {
        chain[name] = (payload, options) => { if (name !== 'select' || entry.op === 'select') entry.op = name; entry.payload = payload; entry.options = options; return chain; };
      }
      for (const name of ['lt', 'is', 'in', 'or', 'limit', 'not', 'eq']) chain[name] = (...args) => { entry.filters.push([name, ...args]); return chain; };
      chain.then = (resolve, reject) => Promise.resolve(result()).then(resolve, reject);
      return chain;
    }
  };
  return client;
}

const cutoffOf = (client, table, op) => client.log.find((entry) => entry.table === table && entry.op === op && entry.filters.some(([name]) => name === 'lt'))?.filters.find(([name]) => name === 'lt')?.[2];
const daysBetween = (iso) => Math.round((NOW - new Date(iso)) / 86400000);

test('retention periods are exported', () => {
  assert.equal(retention.SYSTEM_LOG_DAYS, 90);
  assert.equal(retention.ANALYTICS_MONTHS, 14);
  assert.equal(retention.GUEST_DOCUMENT_DAYS, 30);
  assert.equal(retention.ARCHIVE_DAYS, 30);
  assert.equal(retention.ORDER_YEARS, 8);
});

test('each rule uses its own cutoff', async (t) => {
  t.mock.method(console, 'info', () => {});
  const client = fakeClient({ guestDocs: ['d1'], oldOrders: [] });
  const archives = [];
  const result = await retention.runRetention(client, NOW, { purgeExpiredArchives: async () => { archives.push(1); return 2; } });
  assert.equal(daysBetween(cutoffOf(client, 'system_logs', 'delete')), 90);
  assert.equal(new Date(cutoffOf(client, 'analytics_events', 'delete')).toISOString(), '2029-04-15T12:00:00.000Z');
  assert.equal(daysBetween(client.log.find((entry) => entry.table === 'documents').filters.find(([name]) => name === 'lt')[2]), 30);
  assert.equal(new Date(cutoffOf(client, 'orders', 'select')).toISOString(), '2022-06-15T12:00:00.000Z');
  assert.equal(archives.length, 1);
  assert.equal(result.counts.system_logs, 3);
  assert.equal(result.counts.deleted_accounts_archive, 2);
  assert.deepEqual(result.errors, {});
});

test('guest documents: only user_id IS NULL, and documents tied to an order are kept', async (t) => {
  t.mock.method(console, 'info', () => {});
  const client = fakeClient({ guestDocs: ['keep', 'drop'], orderRefs: ['keep'] });
  const result = await retention.runRetention(client, NOW, { purgeExpiredArchives: async () => 0 });
  const select = client.log.find((entry) => entry.table === 'documents' && entry.op === 'select');
  assert.ok(select.filters.some(([name, column, value]) => name === 'is' && column === 'user_id' && value === null));
  const del = client.log.find((entry) => entry.table === 'documents' && entry.op === 'delete');
  assert.deepEqual(del.filters.find(([name]) => name === 'in').slice(1), ['document_id', ['drop']]);
  assert.ok(del.filters.some(([name, column, value]) => name === 'is' && column === 'user_id' && value === null));
  assert.equal(result.counts.guest_documents, 3);
});

test('orders are never deleted; only those older than 8 years are anonymised and keep the accounting fields', async (t) => {
  t.mock.method(console, 'info', () => {});
  const client = fakeClient({ oldOrders: [{ order_number: 'OVI-OLD-1', document_id: null }] });
  const result = await retention.runRetention(client, NOW, { purgeExpiredArchives: async () => 0 });
  assert.equal(client.log.some((entry) => entry.table === 'orders' && entry.op === 'delete'), false);
  const update = client.log.find((entry) => entry.table === 'orders' && entry.op === 'update');
  assert.deepEqual(update.payload, { user_email: null, billing: null, user_id: null });
  assert.deepEqual(update.filters.find(([name]) => name === 'in').slice(1), ['order_number', ['OVI-OLD-1']]);
  for (const kept of ['order_number', 'amount', 'invoice_number', 'created_at']) assert.equal(kept in update.payload, false);
  assert.equal(result.counts.orders_anonymized, 1);
});

test('a failing rule is logged loudly and does not stop the others', async (t) => {
  t.mock.method(console, 'info', () => {});
  const errors = [];
  t.mock.method(console, 'error', (...args) => errors.push(args.join(' ')));
  const client = fakeClient({ failTables: ['system_logs'] });
  const result = await retention.runRetention(client, NOW, { purgeExpiredArchives: async () => { throw new Error('archívum hiba'); } });
  assert.match(result.errors.system_logs, /system_logs hiba/);
  assert.match(result.errors.deleted_accounts_archive, /archívum hiba/);
  assert.equal(result.counts.analytics_events, 3);
  assert.equal(result.counts.orders_anonymized, 0);
  assert.equal(errors.length, 2);
});

test('without a Supabase client or in the test environment nothing runs', async () => {
  assert.equal(await retention.runRetention(null, NOW), null);
  assert.equal(retention.startRetention({ NODE_ENV: 'test' }, { getClient: () => fakeClient() }), null);
  assert.equal(retention.startRetention({ NODE_ENV: 'production' }, { getClient: () => null }), null);
  const timers = retention.startRetention({ NODE_ENV: 'production' }, { getClient: () => fakeClient() });
  assert.ok(timers.first.hasRef() === false && timers.daily.hasRef() === false, 'a időzítők unref-eltek');
  clearTimeout(timers.first);
  clearInterval(timers.daily);
});
