'use strict';

// Az OviTervező Open Graph megosztási képe (1200×630 px), 100%-ban kódból: SVG-t építünk a valódi logóból és a
// styles.css arculati színeiből, majd a resvg rendereli PNG-vé beágyazott Open Sans betűkkel (rendszerfontok nélkül,
// így bármely gépen bájtra azonos, ékezethelyes eredményt ad).
//
// Futtatás: node scripts/generate-og-image.js   →   frontend/assets/og-image.png
// Ellenőrzés generálás nélkül: node scripts/generate-og-image.js --check

const fs = require('node:fs');
const path = require('node:path');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.join(__dirname, '..');
const OUTPUT = path.join(ROOT, 'frontend', 'assets', 'og-image.png');
const WIDTH = 1200;
const HEIGHT = 630;
// Facebook / mobil levágás: minden tartalom legalább ennyire van a kép szélétől.
const SAFE = 80;
const MAX_BYTES = 150 * 1024;

const FONT_DIR = path.dirname(require.resolve('@expo-google-fonts/open-sans/package.json'));
const FONT_FILES = ['500Medium/OpenSans_500Medium.ttf', '700Bold/OpenSans_700Bold.ttf', '800ExtraBold/OpenSans_800ExtraBold.ttf']
  .map((file) => path.join(FONT_DIR, file));
const FONT = 'Open Sans';

// A frontend/styles.css :root változói (világos téma) – az arculat egyetlen forrása; a teszt ellenőrzi, hogy egyeznek.
const CSS_TOKENS = ['--bg', '--panel', '--soft', '--mint', '--blue', '--primary', '--primary-dark', '--text', '--muted', '--border'];

function readBrandColors() {
  const css = fs.readFileSync(path.join(ROOT, 'frontend', 'styles.css'), 'utf8');
  const rootBlock = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
  const colors = {};
  for (const token of CSS_TOKENS) {
    const match = rootBlock.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match) throw new Error(`Hiányzó arculati szín a styles.css :root blokkjában: ${token}`);
    colors[token.slice(2)] = match[1].toLowerCase();
  }
  return colors;
}

// A valódi logó (frontend/logo.svg) ikonrésze: a lekerekített, színátmenetes négyzet és a fehér „OT” jel.
function readLogoIcon() {
  const svg = fs.readFileSync(path.join(ROOT, 'frontend', 'logo.svg'), 'utf8');
  const gradient = svg.match(/<linearGradient[\s\S]*?<\/linearGradient>/);
  const shapes = svg.match(/<rect width="64"[^>]*\/>\s*<circle[^>]*\/>\s*<path[^>]*\/>/);
  const wordmark = svg.match(/<tspan font-weight="500">([^<]+)<\/tspan><tspan font-weight="800" fill="(#[0-9a-fA-F]{6})">([^<]+)<\/tspan>/);
  const ink = svg.match(/<text[^>]*fill="(#[0-9a-fA-F]{6})"/);
  if (!gradient || !shapes || !wordmark || !ink) throw new Error('A frontend/logo.svg szerkezete megváltozott; a generátort igazítsd hozzá.');
  return {
    defs: gradient[0].replace('id="g"', 'id="logoGradient"'),
    shapes: shapes[0].replace('url(#g)', 'url(#logoGradient)'),
    wordmark: { first: wordmark[1], second: wordmark[3], accent: wordmark[2].toLowerCase(), ink: ink[1].toLowerCase() }
  };
}

const escapeXml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render(svg) {
  return new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: FONT },
    shapeRendering: 2,
    textRendering: 1
  });
}

// Szöveg tényleges szélessége (px) a beágyazott betűvel – ebből méretezünk, hogy semmi ne lógjon a biztonsági margón túl.
function measure(text, size, weight) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="400"><text x="0" y="200" font-family="${FONT}" font-size="${size}" font-weight="${weight}">${escapeXml(text)}</text></svg>`;
  const box = render(svg).getBBox();
  if (!box) throw new Error(`A szöveg nem mérhető (hiányzó betűkép?): ${text}`);
  return box.width;
}

// A legnagyobb méret (maxSize-ig), amelynél minden sor elfér a megadott szélességben.
function fitSize(lines, weight, maxSize, maxWidth) {
  for (let size = maxSize; size > 12; size -= 1) {
    if (lines.every((line) => measure(line, size, weight) <= maxWidth)) return size;
  }
  throw new Error('A szöveg még a legkisebb méretben sem fér el.');
}

// Kódból rajzolt A4-es lap (álló), a tervezet 3 oszlopos kidolgozási táblázatára utalva. Helyi, 170 px széles
// koordinátákban rajzoljuk, és arányosan skálázzuk, így a belső elemek mindig a lapon belül maradnak.
const SHEET_BASE = 170;
function a4Sheet({ x, y, w, rotate, colors, detailed }) {
  const scale = w / SHEET_BASE;
  const W = SHEET_BASE;
  const H = Math.round(W * 1.414);
  const pad = 18;
  const lineW = W - pad * 2;
  const parts = [];
  if (detailed) {
    const tableTop = pad + 58;
    const colA = Math.round(lineW * 0.18);
    const colB = Math.round(lineW * 0.52);
    parts.push(`<rect x="${pad}" y="${pad}" width="${Math.round(lineW * 0.62)}" height="11" rx="5.5" fill="${colors['primary-dark']}"/>`);
    parts.push(`<rect x="${pad}" y="${pad + 22}" width="${lineW}" height="6" rx="3" fill="${colors.soft}"/>`);
    parts.push(`<rect x="${pad}" y="${pad + 36}" width="${Math.round(lineW * 0.8)}" height="6" rx="3" fill="${colors.soft}"/>`);
    for (let row = 0; row < 5; row += 1) {
      const top = tableTop + row * 26;
      parts.push(`<rect x="${pad}" y="${top}" width="${lineW}" height="26" fill="${row === 0 ? colors.mint : '#ffffff'}" stroke="${colors.border}" stroke-width="1.2"/>`);
      if (row > 0) {
        parts.push(`<rect x="${pad + 6}" y="${top + 10}" width="${colA - 12}" height="5" rx="2.5" fill="${colors.primary}" opacity="0.55"/>`);
        parts.push(`<rect x="${pad + colA + 8}" y="${top + 10}" width="${colB - 16}" height="5" rx="2.5" fill="${colors.soft}"/>`);
        parts.push(`<rect x="${pad + colA + colB + 8}" y="${top + 10}" width="${lineW - colA - colB - 16}" height="5" rx="2.5" fill="${colors.soft}"/>`);
      }
    }
    parts.push(`<line x1="${pad + colA}" y1="${tableTop}" x2="${pad + colA}" y2="${tableTop + 130}" stroke="${colors.border}" stroke-width="1.2"/>`);
    parts.push(`<line x1="${pad + colA + colB}" y1="${tableTop}" x2="${pad + colA + colB}" y2="${tableTop + 130}" stroke="${colors.border}" stroke-width="1.2"/>`);
    for (let i = 0; i < 3; i += 1) {
      parts.push(`<rect x="${pad}" y="${tableTop + 146 + i * 13}" width="${Math.round(lineW * (i === 2 ? 0.55 : 0.92))}" height="6" rx="3" fill="${colors.soft}"/>`);
    }
  }
  return `<g transform="translate(${x} ${y}) rotate(${rotate} ${(W * scale) / 2} ${(H * scale) / 2}) scale(${scale.toFixed(4)})">
    <rect x="0" y="6" width="${W}" height="${H}" rx="10" fill="${colors['primary-dark']}" opacity="0.10"/>
    <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#ffffff" stroke="${colors.border}" stroke-width="2"/>
    ${parts.join('\n    ')}
  </g>`;
}

function buildSvg() {
  const colors = readBrandColors();
  const logo = readLogoIcon();

  const headline = ['Napi és heti óvodai tervezetek', 'percek alatt'];
  const subtitle = ['Óvodapedagógusoknak és hallgatóknak', 'Szakmailag felépített, nyomtatható A4-es tervek'];
  const domain = 'ovitervezo.hu';

  const contentWidth = WIDTH - SAFE * 2;
  const headlineSize = fitSize(headline, 800, 66, contentWidth);
  const subtitleSize = fitSize(subtitle, 500, 26, 680);
  const brandSize = 54;
  const pillTextSize = 26;
  const pillTextWidth = measure(domain, pillTextSize, 700);
  const pillWidth = Math.ceil(pillTextWidth + 34 * 2 + 30);
  const pillHeight = 58;

  const iconSize = 92;
  const iconScale = iconSize / 64;
  const brandX = SAFE + iconSize + 26;
  const brandBaseline = SAFE + iconSize / 2 + brandSize * 0.36;
  const headlineTop = 222;
  const headlineLine = Math.round(headlineSize * 1.14);
  const subtitleTop = headlineTop + headlineLine * 2 + 18;
  const subtitleLine = Math.round(subtitleSize * 1.5);
  const pillY = HEIGHT - SAFE - pillHeight;

  const subtitleRows = subtitle.map((line, index) => {
    const baseline = subtitleTop + subtitleSize + index * subtitleLine;
    return `<circle cx="${SAFE + 7}" cy="${baseline - subtitleSize * 0.34}" r="6" fill="${colors.primary}"/>
  <text x="${SAFE + 26}" y="${baseline}" font-family="${FONT}" font-size="${subtitleSize}" font-weight="500" fill="${colors.muted}">${escapeXml(line)}</text>`;
  }).join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    ${logo.defs}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${colors.panel}"/>
      <stop offset="1" stop-color="${colors.bg}"/>
    </linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="${colors.primary}" opacity="0.16"/>
    </pattern>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
  <circle cx="${WIDTH - 30}" cy="20" r="250" fill="${colors.mint}" opacity="0.75"/>
  <circle cx="${WIDTH - 150}" cy="${HEIGHT + 40}" r="190" fill="${colors.blue}" opacity="0.7"/>
  <rect x="${WIDTH - 330}" y="24" width="300" height="190" fill="url(#dots)"/>
  <rect x="18" y="18" width="${WIDTH - 36}" height="${HEIGHT - 36}" rx="30" fill="none" stroke="${colors.border}" stroke-width="2"/>

  ${a4Sheet({ x: 948, y: 352, w: 136, rotate: 7, colors, detailed: false })}
  ${a4Sheet({ x: 912, y: 338, w: 150, rotate: -4, colors, detailed: true })}

  <g transform="translate(${SAFE} ${SAFE}) scale(${iconScale})">
    ${logo.shapes}
  </g>
  <text x="${brandX}" y="${brandBaseline}" font-family="${FONT}" font-size="${brandSize}" fill="${logo.wordmark.ink}"><tspan font-weight="500">${escapeXml(logo.wordmark.first)}</tspan><tspan font-weight="800" fill="${logo.wordmark.accent}">${escapeXml(logo.wordmark.second)}</tspan></text>

  <text x="${SAFE}" y="${headlineTop + headlineSize}" font-family="${FONT}" font-size="${headlineSize}" font-weight="800" fill="${colors.text}" letter-spacing="-0.5">${escapeXml(headline[0])}</text>
  <text x="${SAFE}" y="${headlineTop + headlineSize + headlineLine}" font-family="${FONT}" font-size="${headlineSize}" font-weight="800" fill="${colors['primary-dark']}" letter-spacing="-0.5">${escapeXml(headline[1])}</text>

  ${subtitleRows}

  <rect x="${SAFE}" y="${pillY}" width="${pillWidth}" height="${pillHeight}" rx="${pillHeight / 2}" fill="${colors['primary-dark']}"/>
  <circle cx="${SAFE + 34 + 8}" cy="${pillY + pillHeight / 2}" r="8" fill="none" stroke="#ffffff" stroke-width="2.6"/>
  <path d="M${SAFE + 34} ${pillY + pillHeight / 2}h16M${SAFE + 34 + 8} ${pillY + pillHeight / 2 - 8}c-4 5 -4 11 0 16M${SAFE + 34 + 8} ${pillY + pillHeight / 2 - 8}c4 5 4 11 0 16" fill="none" stroke="#ffffff" stroke-width="2"/>
  <text x="${SAFE + 34 + 30}" y="${pillY + pillHeight / 2 + pillTextSize * 0.36}" font-family="${FONT}" font-size="${pillTextSize}" font-weight="700" fill="#ffffff">${escapeXml(domain)}</text>
</svg>`;
  return { svg, layout: { headlineSize, subtitleSize, pillWidth } };
}

// A PNG fejlécéből (IHDR) olvasott méret.
function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') throw new Error('A fájl nem PNG.');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function generate() {
  const { svg, layout } = buildSvg();
  const resvg = render(svg);
  // A tartalom befoglaló doboza a háttér és a díszítés nélkül nem mérhető külön, ezért a szövegek szélességét a fitSize már garantálta.
  const png = resvg.render().asPng();
  const size = pngSize(png);
  if (size.width !== WIDTH || size.height !== HEIGHT) throw new Error(`Hibás képméret: ${size.width}×${size.height}`);
  if (png.length > MAX_BYTES) throw new Error(`A kép túl nagy: ${Math.round(png.length / 1024)} KB (max. ${MAX_BYTES / 1024} KB).`);
  return { png, svg, layout };
}

if (require.main === module) {
  const { png, layout } = generate();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT) : null;
    if (!current || !current.equals(png)) {
      console.error('Az og-image.png nem naprakész: futtasd a node scripts/generate-og-image.js parancsot.');
      process.exit(1);
    }
    console.log('Az og-image.png naprakész.');
  } else {
    fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
    fs.writeFileSync(OUTPUT, png);
    console.log(`Kész: ${path.relative(ROOT, OUTPUT)} – ${WIDTH}×${HEIGHT} px, ${Math.round(png.length / 1024)} KB (címsor ${layout.headlineSize}px, alcím ${layout.subtitleSize}px).`);
  }
}

module.exports = { generate, buildSvg, pngSize, readBrandColors, readLogoIcon, WIDTH, HEIGHT, SAFE, MAX_BYTES, OUTPUT };
