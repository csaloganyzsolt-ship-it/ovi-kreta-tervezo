'use strict';

const supabase = require('./supabaseService');
const profileService = require('./profileService');

const DAY_MS = 24 * 60 * 60 * 1000;
const SYSTEM_LOG_DAYS = 90;
const ANALYTICS_MONTHS = 14;
const GUEST_DOCUMENT_DAYS = 30;
const ARCHIVE_DAYS = 30;
const ORDER_YEARS = 8;
const BATCH = 500;
const INITIAL_DELAY_MS = 2 * 60 * 1000;

function daysAgo(now, days) {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

function monthsAgo(now, months) {
  const date = new Date(now.getTime());
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString();
}

function yearsAgo(now, years) {
  const date = new Date(now.getTime());
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString();
}

async function deleteOlderThan(client, table, cutoff) {
  const { count, error } = await client.from(table).delete({ count: 'exact' }).lt('created_at', cutoff);
  if (error) throw new Error(`${table}: ${error.message}`);
  return count || 0;
}

// Csak a vendég (user_id nélküli) tervezetek; a rendeléshez kötött tervezet megmarad, hogy a megvásárolt anyag újra letölthető legyen.
async function purgeGuestDocuments(client, cutoff) {
  const candidates = await client.from('documents').select('document_id').is('user_id', null).lt('created_at', cutoff).limit(BATCH);
  if (candidates.error) throw new Error(`documents: ${candidates.error.message}`);
  const ids = (candidates.data || []).map((row) => row.document_id).filter(Boolean);
  if (!ids.length) return 0;
  const referenced = await client.from('orders').select('document_id').in('document_id', ids);
  if (referenced.error) throw new Error(`orders: ${referenced.error.message}`);
  const kept = new Set((referenced.data || []).map((row) => row.document_id));
  const removable = ids.filter((id) => !kept.has(id));
  if (!removable.length) return 0;
  const { count, error } = await client.from('documents').delete({ count: 'exact' }).in('document_id', removable).is('user_id', null);
  if (error) throw new Error(`documents: ${error.message}`);
  return count ?? removable.length;
}

// 8 évnél régebbi rendelések: a személyes adatok törlése, a számviteli azonosítók (rendelés- és számlaszám, összeg, dátumok) megmaradnak.
async function anonymizeOldOrders(client, cutoff) {
  const old = await client.from('orders').select('order_number, document_id').lt('created_at', cutoff)
    .or('user_email.not.is.null,billing.not.is.null,user_id.not.is.null').limit(BATCH);
  if (old.error) throw new Error(`orders: ${old.error.message}`);
  const rows = old.data || [];
  if (!rows.length) return 0;
  const numbers = rows.map((row) => row.order_number).filter(Boolean);
  const { error } = await client.from('orders').update({ user_email: null, billing: null, user_id: null }).in('order_number', numbers);
  if (error) throw new Error(`orders: ${error.message}`);
  const documentIds = rows.map((row) => row.document_id).filter(Boolean);
  if (documentIds.length) {
    const docs = await client.from('documents').delete().in('document_id', documentIds).is('user_id', null);
    if (docs.error) console.error(`[retention] A lejárt rendelések tervezetei nem törölhetők: ${docs.error.message}`);
  }
  return numbers.length;
}

// Minden szabály önállóan fut: az egyik hibája nem állítja meg a többit.
async function runRetention(client = supabase.getClient(), now = new Date(), deps = {}) {
  if (!client) return null;
  const purgeArchives = deps.purgeExpiredArchives || profileService.purgeExpiredArchives;
  const rules = [
    ['system_logs', () => deleteOlderThan(client, 'system_logs', daysAgo(now, SYSTEM_LOG_DAYS))],
    ['analytics_events', () => deleteOlderThan(client, 'analytics_events', monthsAgo(now, ANALYTICS_MONTHS))],
    ['guest_documents', () => purgeGuestDocuments(client, daysAgo(now, GUEST_DOCUMENT_DAYS))],
    ['deleted_accounts_archive', () => purgeArchives(client, now)],
    ['orders_anonymized', () => anonymizeOldOrders(client, yearsAgo(now, ORDER_YEARS))]
  ];
  const result = { counts: {}, errors: {} };
  for (const [name, run] of rules) {
    try {
      result.counts[name] = await run();
    } catch (error) {
      result.errors[name] = error.message;
      console.error(`[retention] A(z) ${name} szabály sikertelen: ${error.message}`);
    }
  }
  console.info(`[retention] Megőrzési futás kész: ${JSON.stringify(result.counts)}`);
  return result;
}

function startRetention(env = process.env, deps = {}) {
  if (env.NODE_ENV === 'test') return null;
  const client = (deps.getClient || supabase.getClient)();
  if (!client) return null;
  const run = () => runRetention((deps.getClient || supabase.getClient)(), new Date(), deps).catch((error) => console.error('[retention]', error.message));
  const first = setTimeout(run, INITIAL_DELAY_MS);
  const daily = setInterval(run, DAY_MS);
  first.unref();
  daily.unref();
  return { first, daily };
}

module.exports = { runRetention, startRetention, SYSTEM_LOG_DAYS, ANALYTICS_MONTHS, GUEST_DOCUMENT_DAYS, ARCHIVE_DAYS, ORDER_YEARS };
