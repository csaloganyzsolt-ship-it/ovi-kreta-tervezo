const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const settingsService = require('../backend/services/settingsService');
const { sanitizeLegalHtml, MAX_CUSTOM_HTML_LENGTH } = require('../backend/services/htmlSanitizer');
const auditLog = require('../backend/services/auditLog');
const orderService = require('../backend/services/orderService');
const supabase = require('../backend/services/supabaseService');
const mailService = require('../backend/services/mailService');
const { CONSENT_VERSION, effectiveConsentVersion } = require('../backend/routes/payment');
const { BILLING_PROFILES, CONTENT_SECURITY_POLICY } = require('../backend/services/siteConstants');

const ROOT = path.join(__dirname, '..');
const SITE_SOURCE = fs.readFileSync(path.join(ROOT, 'frontend/js/site.js'), 'utf8');
const CONSENT_SOURCE = fs.readFileSync(path.join(ROOT, 'frontend/js/cookie-consent.js'), 'utf8');
const current = () => ({ ...settingsService.DEFAULT_SETTINGS });

function legalTexts() {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
  return dom.window.eval(`${SITE_SOURCE};LEGAL_TEXTS`);
}

// ---------- beállítások és validáció ----------

test('legal_documents and consent_version are known settings with safe defaults and restore support', () => {
  assert.ok('legal_documents' in settingsService.DEFAULT_SETTINGS);
  assert.ok('consent_version' in settingsService.DEFAULT_SETTINGS);
  assert.deepEqual([...settingsService.LEGAL_DOC_KEYS], ['terms', 'privacy', 'impressum', 'payment']);
  for (const key of ['legal_documents', 'consent_version']) assert.equal(auditLog.isRestorableKey(key), true, key);
  for (const doc of Object.values(settingsService.DEFAULT_SETTINGS.legal_documents)) assert.equal(doc.mode, 'default');
});

test('custom_html is sanitized at save time, size capped, and updated_at is set by the server', () => {
  const updates = settingsService.validatePatch({ legal_documents: { terms: { mode: 'custom_html', custom_html: '<p onclick="x()">Szia</p><script>alert(1)</script>' } } }, current());
  const doc = updates.legal_documents.terms;
  assert.equal(doc.mode, 'custom_html');
  assert.ok(!/script|onclick/i.test(doc.custom_html));
  assert.match(doc.custom_html, /<p>Szia<\/p>/);
  assert.match(doc.updated_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(updates.legal_documents.privacy.updated_at, '');
  assert.throws(() => settingsService.validatePatch({ legal_documents: { terms: { mode: 'custom_html', custom_html: `<p>${'a'.repeat(MAX_CUSTOM_HTML_LENGTH)}</p>` } } }, current()), (error) => error.status === 400);
  assert.throws(() => settingsService.validatePatch({ legal_documents: { terms: { mode: 'custom_html', custom_html: '   ' } } }, current()), (error) => error.status === 400);
});

test('legal document modes and iframe URLs: only https is accepted, everything else is a 400', () => {
  const ok = settingsService.validatePatch({ legal_documents: { privacy: { mode: 'iframe_url', iframe_url: 'https://jogi.example.hu/adatkezeles' } } }, current());
  assert.equal(ok.legal_documents.privacy.iframe_url, 'https://jogi.example.hu/adatkezeles');
  for (const url of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'http://jogi.example.hu', 'ftp://x.hu', 'jogi.example.hu', '']) {
    assert.throws(() => settingsService.validatePatch({ legal_documents: { privacy: { mode: 'iframe_url', iframe_url: url } } }, current()), (error) => error.status === 400, url);
  }
  assert.throws(() => settingsService.validatePatch({ legal_documents: { terms: { mode: 'script' } } }, current()), (error) => error.status === 400);
  assert.throws(() => settingsService.validatePatch({ legal_documents: { unknown_doc: { mode: 'default' } } }, current()), (error) => error.status === 400);
});

test('an unchanged document keeps its updated_at', () => {
  const first = settingsService.validatePatch({ legal_documents: { terms: { mode: 'custom_html', custom_html: '<p>A</p>' } } }, current());
  const next = settingsService.validatePatch({ legal_documents: { terms: { mode: 'custom_html', custom_html: '<p>A</p>' } } }, { ...current(), legal_documents: first.legal_documents });
  assert.equal(next.legal_documents.terms.updated_at, first.legal_documents.terms.updated_at);
});

test('consent_version validation and the effective value fall back to the code constant', () => {
  assert.equal(settingsService.validatePatch({ consent_version: '2027-01-05' }, current()).consent_version, '2027-01-05');
  assert.equal(settingsService.validatePatch({ consent_version: '' }, current()).consent_version, '');
  for (const bad of ['a b', 'x'.repeat(33), '<b>', 'é']) assert.throws(() => settingsService.validatePatch({ consent_version: bad }, current()), (error) => error.status === 400, bad);
  assert.equal(settingsService.effectiveConsentVersion({ consent_version: '2027-01-05' }, CONSENT_VERSION), '2027-01-05');
  assert.equal(settingsService.effectiveConsentVersion({ consent_version: '' }, CONSENT_VERSION), CONSENT_VERSION);
  assert.equal(effectiveConsentVersion(), CONSENT_VERSION);
});

test('publicLegal exposes defaults when unset and only sanitized content otherwise', () => {
  const defaults = settingsService.publicLegal(current(), CONSENT_VERSION);
  assert.equal(defaults.consent_version, CONSENT_VERSION);
  for (const key of settingsService.LEGAL_DOC_KEYS) assert.deepEqual(Object.keys(defaults.documents[key]).sort(), ['mode', 'updated_at']);
  const dirty = { ...current(), legal_documents: { ...current().legal_documents, terms: { mode: 'custom_html', custom_html: '<p>ok</p><img src=x onerror=alert(1)><script>1</script>', iframe_url: '', updated_at: '2027-01-01T00:00:00.000Z' }, payment: { mode: 'iframe_url', custom_html: '', iframe_url: 'https://x.example/doc', updated_at: '' } } };
  const result = settingsService.publicLegal(dirty, CONSENT_VERSION);
  assert.equal(result.documents.terms.html, '<p>ok</p>');
  assert.equal(result.documents.payment.iframe_url, 'https://x.example/doc');
});

test('GET /api/public/legal is cacheable and returns the defaults without settings', async (t) => {
  const { app } = require('../backend/server');
  const server = app.listen(0);
  t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/public/legal`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /public, max-age=60/);
  const data = await response.json();
  assert.equal(data.success, true);
  assert.equal(data.consent_version, CONSENT_VERSION);
  assert.equal(data.documents.terms.mode, 'default');
  const config = await (await fetch(`http://127.0.0.1:${server.address().port}/api/config`)).json();
  assert.equal(config.consent_version, CONSENT_VERSION);
});

// ---------- tisztító (szerver és böngésző) ----------

const DIRTY = '<h2>Cím</h2><script>alert(1)</script><p onclick="x()" class="a">Szöveg <a href="javascript:alert(1)" target="_self">rossz</a> <a href="https://e.hu" target="_blank">jó</a> <a href="mailto:a@b.hu">levél</a></p><iframe src="https://x"></iframe><object data="x"></object><embed src="x"><style>p{}</style><form><input></form><svg><circle/></svg><table><tr><td colspan="2">x</td></tr></table>';

function assertClean(html) {
  assert.ok(!/<script|<iframe|<object|<embed|<style|<form|<svg|onclick|javascript:/i.test(html), html);
  assert.match(html, /<h2>Cím<\/h2>/);
  assert.match(html, /<a href="https:\/\/e\.hu" target="_blank" rel="noopener noreferrer">jó<\/a>/);
  assert.match(html, /<a href="mailto:a@b\.hu" rel="noopener noreferrer">levél<\/a>/);
  assert.match(html, /<a rel="noopener noreferrer">rossz<\/a>|<a [^>]*rel="noopener noreferrer"[^>]*>rossz<\/a>/);
  assert.match(html, /<td colspan="2">x<\/td>/);
}

test('server sanitizer removes dangerous markup and keeps the allow-list', () => {
  assertClean(sanitizeLegalHtml(DIRTY));
});

test('browser sanitizer and placeholder resolution (escaped values)', () => {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
  dom.window.APP_CONFIG = { company: { name: 'Teszt <b>Kft</b> & társa' } };
  const clean = dom.window.eval(`${SITE_SOURCE};sanitizeLegalHtml(${JSON.stringify(DIRTY)})`);
  assertClean(clean);
  const resolved = dom.window.eval(`resolveLegalPlaceholders('<p>{{COMPANY_NAME}}</p>{{COMPANY_AUTHORITY_LINES}}')`);
  assert.match(resolved, /Teszt &lt;b&gt;Kft&lt;\/b&gt; &amp; társa/);
  assert.ok(!/\{\{/.test(resolved));
  assert.match(resolved, /<li>Nyilvántartó hatóság: Nemzeti Adó- és Vámhivatal \(NAV\)/);
});

// ---------- openLegalModal ----------

function modalPage(legalResponse, { pricing } = {}) {
  const dom = new JSDOM('<!doctype html><body><div id="legalModal" class="modal-backdrop"><h2 id="legalModalTitle"></h2><div id="legalModalBody"></div></div></body>', {
    url: 'http://localhost:4000',
    runScripts: 'outside-only'
  });
  const warnings = [];
  dom.window.console.warn = (...args) => warnings.push(args.join(' '));
  dom.window.APP_CONFIG = { apiBaseUrl: 'same-origin', pricing };
  dom.window.fetch = async (url) => {
    if (!String(url).endsWith('/api/public/legal')) throw new Error(`váratlan kérés: ${url}`);
    if (legalResponse instanceof Error) throw legalResponse;
    return { ok: true, json: async () => legalResponse };
  };
  dom.window.eval(SITE_SOURCE);
  return { window: dom.window, warnings, body: () => dom.window.document.getElementById('legalModalBody') };
}

test('openLegalModal: default mode shows the built-in text with resolved placeholders', async () => {
  const page = modalPage({ success: true, consent_version: 'x1', documents: { terms: { mode: 'default', updated_at: '' } } });
  await page.window.openLegalModal('terms');
  assert.match(page.body().innerHTML, /Általános Szerződési Feltételek|1\. A Szolgáltató adatai/);
  assert.ok(!/\{\{/.test(page.body().innerHTML));
  assert.ok(page.window.document.getElementById('legalModal').classList.contains('open'));
});

test('openLegalModal: custom_html is sanitized again in the browser and placeholders resolve', async () => {
  const page = modalPage({ success: true, documents: { imprint: { mode: 'default' }, impressum: { mode: 'custom_html', html: '<p>{{SUPPORT_EMAIL}}</p><script>window.hacked=1</script><img src=x onerror="window.hacked=2">' } } });
  await page.window.openLegalModal('imprint');
  assert.equal(page.body().innerHTML, '<p>info@ovitervezo.hu</p>');
  assert.equal(page.window.hacked, undefined);
});

test('openLegalModal: iframe_url renders a sandboxed iframe and a new-tab link', async () => {
  const page = modalPage({ success: true, documents: { payment: { mode: 'iframe_url', iframe_url: 'https://jogi.example.hu/fizetes' } } });
  await page.window.openLegalModal('billing');
  const frame = page.body().querySelector('iframe');
  assert.equal(frame.getAttribute('sandbox'), 'allow-same-origin allow-popups');
  assert.equal(frame.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(frame.getAttribute('src'), 'https://jogi.example.hu/fizetes');
  const link = page.body().querySelector('a');
  assert.equal(link.textContent, 'Megnyitás új lapon');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
});

test('openLegalModal: a non-https iframe URL from the API is ignored, API failure falls back loudly to the built-in text', async () => {
  const bad = modalPage({ success: true, documents: { privacy: { mode: 'iframe_url', iframe_url: 'javascript:alert(1)' } } });
  await bad.window.openLegalModal('privacy');
  assert.equal(bad.body().querySelector('iframe'), null);
  assert.match(bad.body().innerHTML, /GDPR|Adatkezelő/);

  const failing = modalPage(new Error('hálózati hiba'));
  await failing.window.openLegalModal('terms');
  assert.match(failing.body().innerHTML, /A Szolgáltató adatai/);
  assert.ok(failing.warnings.some((line) => /hálózati hiba/.test(line)));
});

test('legal modal works without the pricing module: prices come from /api/config or a loud text, never raw {{...}}', async () => {
  const withPrices = modalPage({ success: true, documents: {} }, { pricing: { daily: 390, weekly_summary: 890, weekly_extra_day: 200, academic_daily: 690, academic_weekly: 990 } });
  await withPrices.window.openLegalModal('terms');
  assert.match(withPrices.body().innerHTML, /390 Ft/);
  const without = modalPage({ success: true, documents: {} });
  await without.window.openLegalModal('billing');
  assert.match(without.body().innerHTML, /az aktuális ár a tervezőben látható/);
  assert.ok(!/\{\{/.test(without.body().innerHTML));
  assert.ok(without.warnings.length > 0);
});

// ---------- beépített szövegek ----------

test('built-in legal texts: no phone numbers and the required imprint data', () => {
  const texts = legalTexts();
  for (const [key, [, html]] of Object.entries(texts)) {
    assert.ok(!/\+36|\b06[\s-]?\d|tel:|telefon/i.test(html), `${key}: telefonszám nem szerepelhet`);
  }
  const imprint = texts.imprint[1];
  assert.match(imprint, /\{\{SUPPORT_EMAIL\}\}/);
  assert.match(imprint, /\{\{COMPANY_AUTHORITY_LINES\}\}/);
  assert.match(imprint, /https:\/\/render\.com/);
  assert.match(imprint, /legal@render\.com/);
  assert.match(imprint, /https:\/\/www\.cloudflare\.com/);
  assert.match(imprint, /privacyquestions@cloudflare\.com/);
  assert.match(imprint, /https:\/\/www\.nethely\.hu/);
  assert.match(BILLING_PROFILES.ev.authority, /Nemzeti Adó- és Vámhivatal \(NAV\) – Egyéni Vállalkozók Nyilvántartása/);
  assert.match(BILLING_PROFILES.ev.authority, /Győr-Moson-Sopron Vármegyei Kereskedelmi és Iparkamara \(GYMSKIK\)/);
  assert.match(BILLING_PROFILES.kft.authority, /Győri Törvényszék Cégbírósága/);
});

test('built-in ÁSZF carries the AI Act point, the 2-year warranty and the precise waiver recording', () => {
  const terms = legalTexts().terms[1];
  assert.match(terms, /EU AI Act átláthatóság \/ mesterséges intelligencia/);
  assert.match(terms, /Google Gemini/);
  assert.match(terms, /hallucináció/);
  assert.match(terms, /nem hatósági|nem .*hivatalos/);
  assert.match(terms, /kötelező szakmai felülvizsgálat/);
  assert.match(terms, /373\/2021\. \(VI\. 30\.\) Korm\. rendelet/);
  assert.match(terms, /2 éves/);
  assert.match(terms, /időpontját/);
  assert.match(terms, /verzióját/);
  assert.match(terms, /tartós adathordozón/);
});

test('built-in privacy text: Google items, retention table, transfers, rights and cookie keys', () => {
  const privacy = legalTexts().privacy[1];
  for (const pattern of [/Google Ireland Limited \/ Google LLC/, /Google Gemini API/, /Google Analytics 4/, /Google Workspace \(Sheets és Drive\)/, /OAuth/, /SMTP/]) assert.match(privacy, pattern);
  for (const pattern of [/90 nap/, /14 hónap/, /30 nap/, /8 év/, /Szt\. 169\. §/, /leiratkozásig/, /visszavonásig/, /fiók törléséig/]) assert.match(privacy, pattern);
  assert.match(privacy, /DPF-tanúsítvány és\/vagy SCC/);
  assert.match(privacy, /Adathordozhatóság \(GDPR 20\. cikk\)/);
  assert.match(privacy, /30 napon belül/);
  assert.match(privacy, /Tiltakozás \(GDPR 21\. cikk\)/);
  assert.match(privacy, /Fiók törlése/);
  assert.match(privacy, /365 nap/);
  for (const key of ['ovi_tracked_purchases', 'oviKretaBarionPurchases', 'oviKretaPaidSessions', 'oviKretaUnlocked', 'oviKretaPendingCheckout', 'oviKretaTheme', 'oviKretaDraft', 'oviKretaProfile', 'oviKretaPlansHistory', 'oviKreta_dailyCount', 'cf_clearance']) assert.ok(privacy.includes(key), key);
});

test('the CSP allows https frames for the admin-defined legal iframe', () => {
  assert.match(CONTENT_SECURITY_POLICY, /frame-src [^;]*https:(;|$)/);
  assert.match(fs.readFileSync(path.join(ROOT, '.htaccess'), 'utf8'), /frame-src [^;]*https:;/);
});

// ---------- hozzájárulás a rendelésen ----------

const CONSENT = { termsAcceptedAt: '2026-11-30T10:00:00.000Z', digitalWaiverAcceptedAt: '2026-11-30T10:00:01.000Z', consentVersion: '2026-11-30' };

test('orders keep the consent columns and mirror them into meta.consent (memory store)', async (t) => {
  supabase.setClient(null);
  const savedEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  t.after(() => { process.env.NODE_ENV = savedEnv; });
  orderService.resetMemory();
  t.after(() => orderService.resetMemory());
  await orderService.upsertOrder({ orderNumber: 'OVI-261130-AAAAAA', sessionId: 'cs_1', amount: 390, status: 'pending', consent: CONSENT, meta: { planKind: 'daily' } });
  const order = await orderService.getByOrderNumber('OVI-261130-AAAAAA');
  assert.deepEqual(order.consent, CONSENT);
  assert.equal(order.meta.planKind, 'daily');
  assert.deepEqual(order.meta.consent, CONSENT);
});

test('a missing consent column never loses the order: loud error, retry without the columns, meta mirror kept', async (t) => {
  orderService.resetMemory();
  const rows = [];
  const client = {
    from() {
      return {
        async upsert(row) {
          if ('terms_accepted_at' in row) return { error: { message: 'column "terms_accepted_at" of relation "orders" does not exist' } };
          rows.push(row);
          return { error: null };
        }
      };
    }
  };
  supabase.setClient(client);
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(' '));
  t.after(() => { console.error = original; supabase.setClient(null); orderService.resetMemory(); });
  await orderService.upsertOrder({ orderNumber: 'OVI-261130-BBBBBB', sessionId: 'cs_2', amount: 890, status: 'pending', consent: CONSENT });
  assert.equal(rows.length, 1);
  assert.equal('terms_accepted_at' in rows[0], false);
  assert.deepEqual(rows[0].meta.consent, CONSENT);
  assert.ok(errors.some((line) => /20261209090000_orders_consent\.sql/.test(line)));
});

test('the consent migration is idempotent and listed in RUN_ALL_PENDING_MIGRATIONS.sql', () => {
  const file = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261209090000_orders_consent.sql'), 'utf8');
  for (const column of ['terms_accepted_at timestamptz', 'digital_waiver_accepted_at timestamptz', 'consent_version text']) assert.match(file, new RegExp(`add column if not exists ${column}`));
  assert.match(fs.readFileSync(path.join(ROOT, 'supabase/RUN_ALL_PENDING_MIGRATIONS.sql'), 'utf8'), />>>>>>>>>> 20261209090000_orders_consent\.sql/);
});

test('the confirmation e-mail carries the durable-medium waiver block with escaped values', async () => {
  const sent = [];
  const transport = { sendMail: async (message) => { sent.push(message); return {}; } };
  const deps = { env: { MAIL_FROM: 'x@example.hu', SMTP_HOST: 'h', SMTP_USER: 'u', SMTP_PASS: 'p' }, transport, createTransport: () => transport };
  await mailService.sendPurchaseEmail({ to: 'vevo@example.hu', plan: 'daily', orderNumber: 'OVI-1', attachments: [{ filename: 'a.docx', content: Buffer.from('x') }], consent: { ...CONSENT, consentVersion: '2026-11-30<b>' } }, deps).catch(() => null);
  const block = mailService.durableMediumBlock({ ...CONSENT, consentVersion: '2026-11-30<b>' });
  assert.match(block.text, /45\/2014\. \(II\. 26\.\) Korm\. rendelet 18\. §-a és 29\. § \(1\) bekezdés m\) pontja/);
  assert.match(block.text, /elveszíti a 14 napos elállási jogát/);
  assert.match(block.text, /2026\. 11\. 30\. 11:00/);
  assert.match(block.html, /2026-11-30&lt;b&gt;/);
  assert.ok(!/orange|#f97316|#ff[0-9a-f]{4}/i.test(block.html));
  assert.match(mailService.durableMediumBlock(null).text, /azonnali teljesítését/);
});

// ---------- süti-hozzájárulás ----------

function consentPage({ stored, version } = {}) {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost:4000', runScripts: 'outside-only' });
  if (version) dom.window.__oviConsentVersion = version;
  if (stored) dom.window.localStorage.setItem('ovi_cookie_consent', JSON.stringify(stored));
  dom.window.eval(CONSENT_SOURCE);
  if (dom.window.document.readyState === 'loading') dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  return dom.window;
}

const BUILT_IN_VERSION = /CONSENT_VERSION = '([^']+)'/.exec(CONSENT_SOURCE)[1];
const record = (overrides = {}) => ({ version: BUILT_IN_VERSION, necessary: true, analytics: true, marketing: false, ts: new Date().toISOString(), ...overrides });

test('cookie consent: a fresh decision is honoured, a decision older than 365 days or without ts is undecided and re-prompts', () => {
  const fresh = consentPage({ stored: record() });
  assert.equal(fresh.OviConsent.has('analytics'), true);
  assert.equal(fresh.document.getElementById('cookieConsent'), null);

  const almostYear = consentPage({ stored: record({ ts: new Date(Date.now() - 364 * 86400000).toISOString() }) });
  assert.equal(almostYear.OviConsent.has('analytics'), true);

  const expired = consentPage({ stored: record({ ts: new Date(Date.now() - 366 * 86400000).toISOString() }) });
  assert.equal(expired.OviConsent.get(), null);
  assert.equal(expired.OviConsent.has('analytics'), false);
  assert.ok(expired.document.getElementById('cookieConsent'));

  const noTs = consentPage({ stored: record({ ts: '' }) });
  assert.equal(noTs.OviConsent.get(), null);
  assert.ok(noTs.document.getElementById('cookieConsent'));
});

test('cookie consent: a different admin consent_version invalidates the stored decision and re-opens the banner, also when it arrives late', () => {
  const early = consentPage({ stored: record(), version: '2099-01-01' });
  assert.equal(early.OviConsent.get(), null);
  assert.ok(early.document.getElementById('cookieConsent'));

  const late = consentPage({ stored: record() });
  assert.equal(late.OviConsent.has('analytics'), true);
  const seen = [];
  late.OviConsent.onChange((consent) => seen.push(consent));
  late.OviConsent.setVersion('2099-01-01');
  assert.equal(late.OviConsent.has('analytics'), false);
  assert.ok(late.document.getElementById('cookieConsent'));
  assert.deepEqual(seen.map((consent) => [consent.analytics, consent.marketing]), [[false, false]]);

  late.OviConsent.acceptNecessary();
  assert.equal(late.OviConsent.get().version, '2099-01-01');

  const same = consentPage({ stored: record() });
  same.OviConsent.setVersion(BUILT_IN_VERSION);
  assert.equal(same.OviConsent.has('analytics'), true);
});
