'use strict';

// Az önálló jogi oldal (frontend/adatvedelem.html) statikus előállítása.
// A 4 jogi dokumentum teljes szövege JavaScript nélkül is a nyers HTML-ben van (Google OAuth ellenőrző robot);
// a szöveg egyetlen forrása a frontend/js/site.js LEGAL_TEXTS objektuma, a helyőrzőket itt oldjuk fel.
// Használat: node scripts/generate-legal-page.js           (frissíti a frontend/adatvedelem.html fájlt)
//            node scripts/generate-legal-page.js --check   (hibával kilép, ha a fájl elavult)

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { publicCompany, SUPPORT_EMAIL } = require('../backend/services/siteConstants');
const { DEFAULT_SETTINGS } = require('../backend/services/settingsService');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const TARGET = path.join(FRONTEND, 'adatvedelem.html');

// Sorrend: az adatkezelési tájékoztató legfelül (Google OAuth / Gemini adatkezelés).
const SECTIONS = [
  { id: 'adatvedelem', key: 'privacy', api: 'privacy', label: 'Adatkezelési tájékoztató' },
  { id: 'aszf', key: 'terms', api: 'terms', label: 'Általános Szerződési Feltételek (ÁSZF)' },
  { id: 'impresszum', key: 'imprint', api: 'impressum', label: 'Impresszum' },
  { id: 'fizetes', key: 'billing', api: 'payment', label: 'Fizetési tájékoztató' }
];

function loadLegalTexts() {
  const source = fs.readFileSync(path.join(FRONTEND, 'js', 'site.js'), 'utf8');
  const start = 0; // a LEGAL_TEXTS előtti konstansok (pl. PROCESSORS_LIST) is kellenek
  if (!source.includes('const LEGAL_TEXTS = {')) throw new Error('A LEGAL_TEXTS nem található a site.js-ben.');
  const end = source.indexOf('\nfunction applyTheme');
  if (end < 0) throw new Error('A site.js szerkezete megváltozott.');
  return vm.runInNewContext(`${source.slice(start, end)}\n;LEGAL_TEXTS`);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatHuf(value) {
  return `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} Ft`;
}

// A site.js resolveLegalPlaceholders párja: az értékek escape-eltek, nyers {{...}} nem maradhat.
function resolvePlaceholders(html, company, pricing) {
  const reg = `${company.regLabel}: ${company.regNo}${company.court ? ` (${company.court})` : ''}`;
  const authority = String(company.authority || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => `<li>${escapeHtml(line)}</li>\n`).join('');
  const values = { SUPPORT_EMAIL, COMPANY_NAME: company.name, COMPANY_ADDRESS: company.address, COMPANY_TAX_ID: company.taxId, COMPANY_REG: reg, VAT_NOTE: company.vatNote };
  const prices = { PRICE_DAILY: 'daily', PRICE_WEEKLY_SUMMARY: 'weekly_summary', PRICE_WEEKLY_EXTRA_DAY: 'weekly_extra_day', PRICE_ACADEMIC_DAILY: 'academic_daily', PRICE_ACADEMIC_WEEKLY: 'academic_weekly' };
  return String(html).replace(/\{\{([A-Z_]+)\}\}/g, (_m, token) => {
    if (token === 'COMPANY_AUTHORITY_LINES') return authority;
    if (prices[token]) return escapeHtml(formatHuf(pricing[prices[token]]));
    return escapeHtml(values[token] ?? '');
  });
}

function renderLegalPage(company = publicCompany(), pricing = DEFAULT_SETTINGS.pricing) {
  const texts = loadLegalTexts();
  const toc = SECTIONS.map((s) => `<li><a href="#${s.id}">${escapeHtml(s.label)}</a></li>`).join('\n            ');
  const sections = SECTIONS.map((s) => {
    const body = resolvePlaceholders(texts[s.key][1], company, pricing).trim();
    return `        <section class="panel legal-section" id="${s.id}" data-legal-section="${s.api}">
          <h2>${escapeHtml(s.label)}</h2>
          <div class="legal-section-body">
${body}
          </div>
          <p><a href="#top">Vissza a tetejére</a></p>
        </section>`;
  }).join('\n\n');

  return `<!doctype html>
<html lang="hu">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Adatvédelem, ÁSZF, impresszum és fizetési tájékoztató – OviTervező</title>
    <meta name="description" content="Az OviTervező adatkezelési tájékoztatója (Google-fiókos belépés, Gemini, sütik), ÁSZF-je, impresszuma és fizetési tájékoztatója." />
    <link rel="canonical" href="https://ovitervezo.hu/adatvedelem.html" />
    <meta property="og:site_name" content="OviTervező" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="hu_HU" />
    <meta property="og:url" content="https://ovitervezo.hu/adatvedelem.html" />
    <meta property="og:title" content="Adatvédelem, ÁSZF, impresszum – OviTervező" />
    <meta property="og:description" content="Az OviTervező adatkezelési tájékoztatója (Google-fiókos belépés, Gemini, sütik), ÁSZF-je, impresszuma és fizetési tájékoztatója." />
    <meta property="og:image" content="https://ovitervezo.hu/assets/og-image.png" />
    <meta property="og:image:secure_url" content="https://ovitervezo.hu/assets/og-image.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="OviTervező – Napi és heti óvodai tervezetek percek alatt. Óvodapedagógusoknak és hallgatóknak, szakmailag felépített, nyomtatható A4-es tervek." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Adatvédelem, ÁSZF, impresszum – OviTervező" />
    <meta name="twitter:description" content="Az OviTervező adatkezelési tájékoztatója (Google-fiókos belépés, Gemini, sütik), ÁSZF-je, impresszuma és fizetési tájékoztatója." />
    <meta name="twitter:image" content="https://ovitervezo.hu/assets/og-image.png" />
    <meta name="twitter:image:alt" content="OviTervező – Napi és heti óvodai tervezetek percek alatt. Óvodapedagógusoknak és hallgatóknak, szakmailag felépített, nyomtatható A4-es tervek." />
    <script src="js/theme-init.js"></script>
    <script src="js/cookie-consent.js" defer></script>
    <link rel="icon" type="image/svg+xml" href="favicon.svg" />
    <link rel="alternate icon" type="image/x-icon" href="favicon.ico" />
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <div class="page" id="top">
      <header class="topbar">
        <a class="brand" href="index.html" aria-label="OviTervező főoldal">
          <svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="bm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ec79e"/><stop offset="1" stop-color="#2f946f"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#bm)"/>  <circle cx="23" cy="33" r="10.5" fill="none" stroke="#fff" stroke-width="5.5"/>  <path d="M38 23.5h18M47 23.5V44" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/></svg>
          <span class="brand-text">Ovi<strong>Tervező</strong></span>
        </a>
        <a class="btn" href="index.html">Vissza a főoldalra</a>
        <button id="themeToggle" class="theme-toggle" type="button" aria-pressed="false" aria-label="Világos / sötét mód váltása">Sötét mód</button>
      </header>

      <main class="fb-main legal-page">
        <div class="panel">
          <h1>Adatvédelem és jogi tájékoztatók</h1>
          <p>Az OviTervező (ovitervezo.hu) óvodai tervezet-készítő szolgáltatás jogi dokumentumai egy helyen. Az oldal JavaScript nélkül is teljes egészében olvasható.</p>
          <nav aria-label="Tartalomjegyzék">
            <ol>
            ${toc}
            </ol>
          </nav>
        </div>

${sections}
      </main>

      <footer class="site-footer-mini" id="siteFooter">
        <div class="footer-links">
          <a href="index.html">Főoldal</a>
          <a href="#adatvedelem">Adatkezelési tájékoztató</a>
          <a href="#aszf">ÁSZF</a>
          <a href="#impresszum">Impresszum</a>
          <a href="#fizetes">Fizetési tájékoztató</a>
          <button type="button" class="footer-link-btn" id="cookieSettingsBtn" data-cookie-settings>Süti beállítások</button>
        </div>
        <span class="footer-note">${escapeHtml(company.name)} · ${escapeHtml(company.address)} · <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></span>
      </footer>
    </div>

    <script src="js/config.js"></script>
    <script src="js/site.js"></script>
    <script src="js/legal-page.js"></script>
  </body>
</html>
`;
}

module.exports = { renderLegalPage, SECTIONS, TARGET };

if (require.main === module) {
  const html = renderLegalPage();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, 'utf8') : '';
    if (current !== html) {
      console.error('A frontend/adatvedelem.html elavult: futtasd a "node scripts/generate-legal-page.js" parancsot.');
      process.exit(1);
    }
    console.log('Az adatvedelem.html naprakész.');
  } else {
    fs.writeFileSync(TARGET, html);
    console.log(`Elkészült: ${path.relative(process.cwd(), TARGET)}`);
  }
}
