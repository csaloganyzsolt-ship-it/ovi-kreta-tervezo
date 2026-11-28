'use strict';

// A Nethely tárhelyre (/OviTervezo/) másolható, tisztán statikus csomagot állítja össze a dist-nethely/ mappába.
// Használat: node scripts/build-nethely.js [--test]
//   API_BASE_URL  a Render backend címe (alapérték: https://ovi-kreta-tervezo-api.onrender.com)
//   --test        a tesztkártya-tippet is megjeleníti (Stripe teszt mód)
const fs = require('node:fs');
const path = require('node:path');
const { addVersion, buildVersion } = require('./cache-bust');
const { copyAssets } = require('./copy-assets');
const { renderLegalPage } = require('./generate-legal-page');
const { SUPPORT_EMAIL, TURNSTILE_SITE_KEY, SUPABASE_PUBLIC_URL, SUPABASE_PUBLISHABLE_KEY, barionPixelId, PAGES, SITE_ASSETS, SEO_FILES, publicCompany, applyCompanyToHtml } = require('../backend/services/siteConstants');

const root = path.join(__dirname, '..');
const frontend = path.join(root, 'frontend');
const out = path.join(root, 'dist-nethely');
const apiBaseUrl = String(process.env.API_BASE_URL || 'https://ovi-kreta-tervezo-api.onrender.com').trim().replace(/\/+$/, '');
const version = buildVersion();
const testMode = process.argv.includes('--test');

if (!/^https:\/\/[^\s/]+$/.test(apiBaseUrl)) {
  throw new Error(`Érvénytelen API_BASE_URL: ${apiBaseUrl}`);
}

fs.rmSync(out, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
fs.mkdirSync(path.join(out, 'js'), { recursive: true });

// Megbocsátó beolvasás: a teljes meta címkét, a "google-site-verification=" előtagot, idézőjeleket és szóközöket is lecsupaszítja a tiszta tokenre.
function cleanVerificationToken(raw) {
  let code = String(raw || '').trim();
  const fromMeta = code.match(/content\s*=\s*["']?([\w-]+)/i);
  if (fromMeta) code = fromMeta[1];
  code = code.replace(/^["'\s]*google-site-verification\s*[=:]\s*/i, '').replace(/[\s"'<>/]+/g, '');
  return code;
}

function applySiteVerification(html) {
  let code = cleanVerificationToken(process.env.GOOGLE_SITE_VERIFICATION);
  if (code && !/^[\w-]{10,200}$/.test(code)) {
    console.warn('FIGYELEM: a GOOGLE_SITE_VERIFICATION secret nem tartalmaz érvényes tokent, a meta címke kimarad.');
    code = '';
  }
  return html.replace('<!--GOOGLE_SITE_VERIFICATION-->', code ? `<meta name="google-site-verification" content="${code}" />` : '');
}

// Mindkét oldal relatív hivatkozásokat használ (tervezo.html, styles.css, tervezo-*.js, config.js), ezért bármilyen gyökérben működik.
for (const file of [...SEO_FILES, ...SITE_ASSETS]) {
  fs.copyFileSync(path.join(frontend, file), path.join(out, file));
}
for (const page of PAGES) {
  // Az önálló jogi oldal a build pillanatában aktív cégprofillal készül újra, hogy a statikus szöveg ne maradhasson elavult.
  const source = page === 'adatvedelem.html' ? renderLegalPage() : fs.readFileSync(path.join(frontend, page), 'utf8');
  fs.writeFileSync(path.join(out, page), addVersion(applyCompanyToHtml(applySiteVerification(source)), version));
}
copyAssets(frontend, out);

const config = {
  apiBaseUrl,
  paywallEnabled: true,
  turnstileSiteKey: String(process.env.TURNSTILE_SITE_KEY || '').trim() || TURNSTILE_SITE_KEY,
  barionPixelId: barionPixelId(),
  SUPABASE_URL: SUPABASE_PUBLIC_URL,
  SUPABASE_PUBLISHABLE_KEY,
  company: { ...publicCompany(), email: SUPPORT_EMAIL, stripeTestMode: testMode },
};
fs.writeFileSync(path.join(out, 'js', 'config.js'), `window.APP_CONFIG = ${JSON.stringify(config, null, 2)};\n`);

fs.copyFileSync(path.join(root, '.htaccess'), path.join(out, '.htaccess'));

console.log(`Kész: ${out}\nVerzió: ?v=${version}\nAPI: ${apiBaseUrl}\nStripe teszt tipp: ${testMode}`);
