const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const og = require('../scripts/generate-og-image');

const ROOT = path.join(__dirname, '..');
const IMAGE_URL = 'https://ovitervezo.hu/assets/og-image.png';
const PUBLIC_PAGES = ['index.html', 'tervezo.html', 'adatvedelem.html', 'ertekeles.html'];

const meta = (document, key) => document.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content');

test('az og-image.png létező, valódi 1200×630 px-es PNG, nem üres és 150 KB alatti', () => {
  const png = fs.readFileSync(og.OUTPUT);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'PNG-aláírás');
  assert.deepEqual(og.pngSize(png), { width: 1200, height: 630 });
  assert.ok(png.length > 20 * 1024, `gyanúsan kicsi (üres?) kép: ${png.length} bájt`);
  assert.ok(png.length <= og.MAX_BYTES, `túl nagy: ${Math.round(png.length / 1024)} KB`);
});

test('a generátor determinisztikus: a commitolt kép bájtra azonos a forrásból generálttal', () => {
  const { png } = og.generate();
  assert.ok(png.equals(fs.readFileSync(og.OUTPUT)), 'az og-image.png nem naprakész – futtasd: node scripts/generate-og-image.js');
});

test('a kép kódból épül: valódi logó, a styles.css színei, beágyazott font, a kért szövegek a 80 px-es biztonsági margón belül', () => {
  const { svg } = og.buildSvg();
  const colors = og.readBrandColors();
  const css = fs.readFileSync(path.join(ROOT, 'frontend', 'styles.css'), 'utf8');
  for (const [name, value] of Object.entries(colors)) assert.match(css, new RegExp(`--${name}:\\s*${value}`, 'i'), name);
  const logo = fs.readFileSync(path.join(ROOT, 'frontend', 'logo.svg'), 'utf8');
  assert.ok(svg.includes(og.readLogoIcon().shapes) && logo.includes('<circle cx="23" cy="33" r="10.5"'), 'a valódi logó ikonja');
  assert.doesNotMatch(svg, /<image|href="(?:https?:|data:)/, 'nincs beágyazott raszterkép vagy külső grafika');
  for (const text of ['Napi és heti óvodai tervezetek', 'percek alatt', 'Óvodapedagógusoknak és hallgatóknak', 'Szakmailag felépített, nyomtatható A4-es tervek', 'ovitervezo.hu', 'Ovi', 'Tervező']) {
    assert.ok(svg.includes(text), text);
  }
  assert.doesNotMatch(svg, /Kréta|KRÉTA|OviKréta/i, 'tiltott munkanév vagy külső naplórendszer neve');
  // Minden szöveg és a logó a bal oldali biztonsági margón belül indul.
  const xs = [...svg.matchAll(/<text x="([\d.]+)"/g)].map((match) => Number(match[1]));
  assert.ok(xs.length >= 6 && xs.every((x) => x >= og.SAFE), xs.join(', '));
  const textY = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].map((match) => Number(match[1]));
  assert.ok(textY.every((y) => y >= og.SAFE && y <= og.HEIGHT - og.SAFE), textY.join(', '));
});

test('minden nyilvános oldal teljes Open Graph és Twitter blokkot ad abszolút ovitervezo.hu URL-ekkel', () => {
  for (const page of PUBLIC_PAGES) {
    const html = fs.readFileSync(path.join(ROOT, 'frontend', page), 'utf8');
    const { document } = new JSDOM(html).window;
    assert.equal(meta(document, 'og:image'), IMAGE_URL, page);
    assert.equal(meta(document, 'og:image:secure_url'), IMAGE_URL, page);
    assert.equal(meta(document, 'og:image:width'), '1200', page);
    assert.equal(meta(document, 'og:image:height'), '630', page);
    assert.match(meta(document, 'og:image:alt') || '', /Napi és heti óvodai tervezetek/, page);
    assert.equal(meta(document, 'og:locale'), 'hu_HU', page);
    assert.equal(meta(document, 'og:type'), 'website', page);
    assert.match(meta(document, 'og:url') || '', /^https:\/\/ovitervezo\.hu\//, page);
    assert.ok(meta(document, 'og:title') && meta(document, 'og:description'), page);
    assert.equal(meta(document, 'twitter:card'), 'summary_large_image', page);
    assert.equal(meta(document, 'twitter:image'), IMAGE_URL, page);
    assert.equal(document.querySelectorAll('meta[property="og:image"]').length, 1, `${page}: egyetlen og:image`);
    assert.doesNotMatch(html, /og-preview\.png/, page);
  }
  const canonical = (page) => new JSDOM(fs.readFileSync(path.join(ROOT, 'frontend', page), 'utf8')).window.document.querySelector('link[rel="canonical"]')?.href;
  for (const page of ['index.html', 'tervezo.html', 'adatvedelem.html']) {
    const { document } = new JSDOM(fs.readFileSync(path.join(ROOT, 'frontend', page), 'utf8')).window;
    assert.equal(meta(document, 'og:url'), canonical(page), `${page}: az og:url a kanonikus cím`);
  }
});

test('a Nethely build a képet és az og:image meta tageket is tartalmazza', () => {
  execFileSync('node', ['scripts/build-nethely.js'], { cwd: ROOT, env: { ...process.env, API_BASE_URL: 'https://api.example.onrender.com' } });
  const dist = path.join(ROOT, 'dist-nethely');
  const built = fs.readFileSync(path.join(dist, 'assets', 'og-image.png'));
  assert.ok(built.equals(fs.readFileSync(og.OUTPUT)));
  for (const page of PUBLIC_PAGES) {
    const { document } = new JSDOM(fs.readFileSync(path.join(dist, page), 'utf8')).window;
    assert.equal(meta(document, 'og:image'), IMAGE_URL, page);
  }
  assert.equal(fs.existsSync(path.join(dist, 'assets', 'og-preview.png')), false, 'a régi kép nem kerül a csomagba');
});
