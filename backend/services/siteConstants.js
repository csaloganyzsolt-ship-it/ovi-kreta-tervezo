'use strict';

// Egyetlen forrás a nyilvános ügyfélszolgálati e-mailhez és a Turnstile site kulcshoz (szerver, levelek, build scriptek).
// A site.js böngészős tartaléka (DEFAULT_SUPPORT_EMAIL) és a statikus láblécek e-mailje tesztből ellenőrzött másolat.
// Egyetlen statikus fájllista: a server.js, a build scriptek és a check-site.js is innen dolgoznak.
const PAGES = ['index.html', 'tervezo.html', 'ertekeles.html', 'profil.html', 'leiratkozas.html', 'adatvedelem.html', 'admin.html'];
const SITE_ASSETS = [
  'styles.css', 'js/site.js', 'js/theme-init.js', 'js/cookie-consent.js', 'js/telemetry.js', 'js/tracking.js',
  'js/tervezo-core.js', 'js/tervezo-academic.js', 'js/tervezo-weekly.js', 'js/tervezo-form.js', 'js/tervezo-config.js', 'js/tervezo-preview.js', 'js/tervezo-export.js',
  'js/tervezo-generate.js', 'js/tervezo-paywall.js', 'js/tervezo-history.js', 'js/tervezo-init.js', 'js/field-help.js', 'js/pricing-ui.js', 'js/barion-pixel.js', 'js/auth.js', 'js/profil.js', 'js/leiratkozas.js', 'js/legal-page.js', 'js/admin.js',
  'favicon.svg', 'favicon.ico', 'logo.svg'
];
const SEO_FILES = ['robots.txt', 'sitemap.xml'];

// A Supabase Auth publikus kapcsolati adatai (a publishable kulcs böngészőbe szánt, a titkos kulcs soha nem kerülhet ide).
const SUPABASE_PUBLIC_URL = 'https://caaouwcfoxmuurhpvqoe.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_b5CmhcG0zDzDlR8aMQyoZA_aMUDp8AP';

// Egyetlen CSP: a server.js Report-Only fejlécként küldi, a .htaccess ezzel azonos szöveget tartalmaz (tesztelt).
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://challenges.cloudflare.com https://js.stripe.com https://pixel.barion.com https://www.googletagmanager.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline'",
  `connect-src 'self' https://*.onrender.com ${SUPABASE_PUBLIC_URL} https://challenges.cloudflare.com https://api.stripe.com https://pixel.barion.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com https://connect.facebook.net`,
  // frame-src https:: a későbbi, admin által beállított külső jogi szolgáltatói (iframe_url mód) dokumentumok miatt bármely HTTPS keret engedélyezett; az iframe sandbox attribútummal fut, szkript nélkül.
  'frame-src https://challenges.cloudflare.com https://checkout.stripe.com https://pixel.barion.com https:',
  "img-src 'self' data: blob: https://pixel.barion.com https://www.googletagmanager.com https://*.google-analytics.com https://www.facebook.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'"
].join('; ');

// Két előre definiált vállalkozói profil; a BILLING_PROFILE=kft kapcsol át, minden más érték (és az üres) az egyéni vállalkozót adja.
const BILLING_PROFILES = Object.freeze({
  ev: Object.freeze({
    type: 'ev',
    name: 'Csalogány Zsolt egyéni vállalkozó',
    taxId: '68274568-1-28',
    regLabel: 'EV nyilvántartási szám',
    regNo: '51507048',
    court: '',
    authority: 'Nyilvántartó hatóság: Nemzeti Adó- és Vámhivatal (NAV) – Egyéni Vállalkozók Nyilvántartása\nIlletékes kamara: Győr-Moson-Sopron Vármegyei Kereskedelmi és Iparkamara (GYMSKIK)',
    address: '9153 Öttevény, Kossuth Lajos utca 26.',
    vatRate: 'AAM',
    vatNote: 'Alanyi adómentes (AAM) értékesítés, az árak 0 Ft ÁFÁ-t tartalmaznak.',
    invoicePrefix: ''
  }),
  kft: Object.freeze({
    type: 'kft',
    name: 'CSB-Villamosság Kft.',
    taxId: '27891788-2-08',
    regLabel: 'Cégjegyzékszám',
    regNo: '08 09 031727',
    court: 'Győri Törvényszék Cégbírósága',
    authority: 'Cégbíróság: Győri Törvényszék Cégbírósága',
    address: '9153 Öttevény, Arany János utca 10.',
    vatRate: '27',
    vatNote: 'Az árak magyar forintban (HUF) értendők, és tartalmazzák a 27%-os általános forgalmi adót (ÁFA).',
    invoicePrefix: ''
  })
});

// Az Admin Központban (system_settings.billing_profile) beállított aktív profil; a settingsService tölti. Beállítás nélkül a BILLING_PROFILE környezeti változó (tartalék) dönt.
let activeProfileType = null;

function setActiveBillingProfile(type) {
  activeProfileType = type === 'ev' || type === 'kft' ? type : null;
}

// A második paraméterrel (rendelésen rögzített profil) a profil kifejezetten megadható, pl. a számla kiállításakor.
function getBillingProfile(env = process.env, type) {
  const forced = type === 'ev' || type === 'kft' ? type : null;
  return BILLING_PROFILES[forced || activeProfileType || (env.BILLING_PROFILE === 'kft' ? 'kft' : 'ev')];
}

// A frontendnek átadott (nem titkos) cégadatok; a build scriptek és a /config.js is ezt használja.
function publicCompany(env = process.env, profileType) {
  const { type, name, taxId, regLabel, regNo, court, authority, address, vatNote } = getBillingProfile(env, profileType);
  return { type, name, taxId, regLabel, regNo, court, authority, address, vatNote };
}

// A statikus HTML az ev profil nevét tartalmazza (JSON-LD, lábléc tartalék); kft profilnál a build ezt cseréli.
function applyCompanyToHtml(html, env = process.env) {
  const active = getBillingProfile(env);
  return active.type === 'ev' ? html : html.split(BILLING_PROFILES.ev.name).join(active.name);
}

// A Barion Pixel azonosítója nyilvános (a böngészőben is látszik). A BARION_PIXEL_ID környezeti változó felülírja, üres értékkel a Pixel kikapcsolható.
const DEFAULT_BARION_PIXEL_ID = 'BP-U0p5Sp7I1Q-EF';

function barionPixelId(env = process.env, adminValue) {
  const fallback = typeof adminValue === 'string' ? adminValue.trim() : DEFAULT_BARION_PIXEL_ID;
  const configured = env.BARION_PIXEL_ID === undefined ? fallback : String(env.BARION_PIXEL_ID).trim();
  return /^BP-[A-Za-z0-9-]{4,60}$/.test(configured) ? configured : '';
}

module.exports = {
  applyCompanyToHtml,
  barionPixelId,
  DEFAULT_BARION_PIXEL_ID,
  BILLING_PROFILES,
  getBillingProfile,
  setActiveBillingProfile,
  publicCompany,
  CONTENT_SECURITY_POLICY,
  PAGES,
  SITE_ASSETS,
  SEO_FILES,
  SUPPORT_EMAIL: 'info@ovitervezo.hu',
  SUPABASE_PUBLIC_URL,
  SUPABASE_PUBLISHABLE_KEY,
  TURNSTILE_SITE_KEY: '0x4AAAAAAGFSc8Zzow6VmxQ9'
};
