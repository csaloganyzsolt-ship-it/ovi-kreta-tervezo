const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');
const backend = require('../backend/services/fieldHelpDefaults');
const { SITE_ASSETS } = require('../backend/services/siteConstants');

const ROOT = path.join(__dirname, '..', 'frontend');
const tervezoHtml = fs.readFileSync(path.join(ROOT, 'tervezo.html'), 'utf8');
const fieldHelpSource = fs.readFileSync(path.join(ROOT, 'js', 'field-help.js'), 'utf8');

test('a frontend tartalék-szótára pontosan megegyezik a backend gyári szövegeivel', () => {
  const frontend = require('../frontend/js/field-help.js');
  assert.deepEqual({ ...frontend.DEFAULT_FIELD_HELP }, { ...backend.DEFAULT_FIELD_HELP });
  for (const field of backend.FIELD_HELP_FIELDS) {
    assert.ok(field.text.length <= backend.MAX_FIELD_HELP_LENGTH, field.key);
    assert.ok(backend.FIELD_HELP_SECTIONS.some((section) => section.id === field.section), field.key);
    assert.doesNotMatch(field.text, /OviKréta|KRÉTA/i, 'tiltott munkanév vagy külső naplórendszer');
  }
});

test('a tervező minden (?) gombja ismert kulcsú, type="button", akadálymentes és nem egy <label> belsejében ül', () => {
  const { document } = new JSDOM(tervezoHtml).window;
  const buttons = [...document.querySelectorAll('.field-help-btn')];
  assert.equal(buttons.length, backend.FIELD_HELP_KEYS.length, 'minden szótárkulcshoz pontosan egy gomb');
  assert.deepEqual(buttons.map((button) => button.dataset.helpKey).sort(), [...backend.FIELD_HELP_KEYS].sort());
  for (const button of buttons) {
    assert.equal(button.getAttribute('type'), 'button', button.dataset.helpKey);
    assert.equal(button.getAttribute('aria-label'), 'Súgó');
    assert.equal(button.closest('label'), null, `${button.dataset.helpKey}: a gomb nem kapcsolhatja át a címke jelölőjét, és a címke szövegének átírása sem törölheti`);
    assert.ok(button.closest('.field-label-row'), button.dataset.helpKey);
  }
  // A betöltési sorrend végén, a tervező szkriptjei után töltődik, és bekerül a buildbe.
  const scripts = [...document.querySelectorAll('script[src^="js/"]')].map((node) => node.getAttribute('src'));
  assert.ok(scripts.indexOf('js/field-help.js') > scripts.indexOf('js/tervezo-init.js'));
  assert.ok(SITE_ASSETS.includes('js/field-help.js'));
});

test('cleanHelpText, applyFieldHelpPatch és effectiveFieldHelp: tiszta szöveg, csak eltérés tárolódik, üres = rejtés', () => {
  assert.equal(backend.cleanHelpText('  <i>Szia</i>\r\n\r\n\r\n  második   sor\u0007 '), 'Szia\n\nmásodik sor');
  let stored = backend.applyFieldHelpPatch({}, { help: { theme: 'Új', group: backend.DEFAULT_FIELD_HELP.group, ikt: '' } });
  assert.deepEqual(stored, { theme: 'Új', ikt: '' });
  stored = backend.applyFieldHelpPatch(stored, { help: { theme: null } });
  assert.deepEqual(stored, { ikt: '' });
  assert.equal(backend.effectiveFieldHelp(stored).ikt, '');
  assert.equal(backend.effectiveFieldHelp(stored).theme, backend.DEFAULT_FIELD_HELP.theme);
  assert.deepEqual(backend.applyFieldHelpPatch(stored, { resetAll: true }), {});
  assert.throws(() => backend.applyFieldHelpPatch({}, { help: { theme: 'x'.repeat(601) } }), /legfeljebb 600 karakter/);
  assert.throws(() => backend.applyFieldHelpPatch({}, { help: ['x'] }), /JSON objektum/);
  // A tárolt (akár kézzel szerkesztett) érték is tisztítva, csonkolva és kulcsszűrve jön vissza.
  assert.deepEqual(backend.normalizeStored({ theme: `<b>x</b>${'y'.repeat(700)}`, ismeretlen: 'z', group: 5 }), { theme: `x${'y'.repeat(599)}` });
});

function loadPlannerDom(t, { fetchImpl, width = 360 } = {}) {
  const html = `<!doctype html><html><body>
    <div class="field"><div class="field-label-row"><label data-cfg-text="themeLabel">Téma</label><button type="button" class="field-help-btn" aria-label="Súgó" aria-expanded="false" data-help-key="theme">?</button></div><input /></div>
    <div class="field-label-row"><label class="check-item"><input type="checkbox" id="lit" /> Irodalom</label><button type="button" class="field-help-btn" aria-label="Súgó" aria-expanded="false" data-help-key="literature">?</button></div>
    <div class="field-label-row"><label>IKT</label><button type="button" class="field-help-btn" aria-label="Súgó" aria-expanded="false" data-help-key="ikt">?</button></div>
    <p id="outside">Kívül</p>
  </body></html>`;
  const dom = new JSDOM(html, {
    url: 'http://localhost:8000/tervezo.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.APP_CONFIG = { apiBaseUrl: 'same-origin' };
      window.fetch = fetchImpl || (async () => ({ ok: true, status: 200, json: async () => ({ success: true, help: {} }) }));
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 640 });
      Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return 120; } });
    }
  });
  t.after(() => dom.window.close());
  const script = dom.window.document.createElement('script');
  script.textContent = fieldHelpSource;
  dom.window.document.body.append(script);
  return dom.window;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

test('tervező: a (?) azonnal a beépített szöveggel nyílik, egyszerre egy buborék, kívül-kattintás és Escape zár, a jelölő nem kapcsol át', async (t) => {
  const window = loadPlannerDom(t);
  await flush();
  const { document } = window;
  const [themeBtn, litBtn] = document.querySelectorAll('.field-help-btn');
  themeBtn.click();
  const popover = document.getElementById('fieldHelpPopover');
  assert.equal(popover.hidden, false);
  assert.equal(popover.querySelector('.field-help-text').textContent, backend.DEFAULT_FIELD_HELP.theme);
  assert.equal(themeBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(popover.getAttribute('aria-label'), 'Súgó: Téma');

  litBtn.click();
  assert.equal(document.getElementById('lit').checked, false, 'a címke melletti gomb nem kapcsolja át a jelölőt');
  assert.equal(themeBtn.getAttribute('aria-expanded'), 'false', 'egyszerre csak egy buborék');
  assert.equal(popover.querySelector('.field-help-text').textContent, backend.DEFAULT_FIELD_HELP.literature);
  assert.equal(document.querySelectorAll('.field-help-popover').length, 1);

  litBtn.click();
  assert.equal(popover.hidden, true, 'a ? újbóli megnyomása zár');

  themeBtn.click();
  document.getElementById('outside').click();
  assert.equal(popover.hidden, true, 'kívül-kattintás zár');

  themeBtn.click();
  popover.querySelector('.field-help-text').click();
  assert.equal(popover.hidden, false, 'a buborékon belüli kattintás nem zár');
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(popover.hidden, true);
  assert.equal(document.activeElement, themeBtn, 'Escape után a fókusz visszakerül a gombra');

  themeBtn.click();
  popover.querySelector('.field-help-close').click();
  assert.equal(popover.hidden, true, 'az × zár');
});

test('tervező: az Admin-szövegek frissítik a buborékot, az üres szöveg elrejti a (?) gombot, a HTML nem értelmeződik', async (t) => {
  const calls = [];
  const xss = '<img src=x onerror="window.__pwned=1">Figyelj!';
  const window = loadPlannerDom(t, { fetchImpl: async (url, options = {}) => {
    calls.push({ url: String(url), headers: options.headers || {} });
    return { ok: true, status: 200, json: async () => ({ success: true, help: { theme: xss, ikt: '', ismeretlen: 'x' } }) };
  } });
  await flush();
  const { document } = window;
  assert.deepEqual(calls.map((call) => call.url), ['http://localhost:8000/api/field-help']);
  const [themeBtn, , iktBtn] = document.querySelectorAll('.field-help-btn');
  assert.equal(iktBtn.hidden, true, 'üres szövegnél a (?) rejtve');
  themeBtn.click();
  const text = document.querySelector('.field-help-text');
  assert.equal(text.textContent, xss);
  assert.equal(document.querySelectorAll('.field-help-popover img').length, 0);
  assert.equal(window.__pwned, undefined);
  assert.equal(window.OviFieldHelp.textFor('ismeretlen'), '', 'ismeretlen kulcs nem kerül át');
});

test('tervező: hálózati hibánál a beépített szövegek maradnak és minden (?) működik', async (t) => {
  const warnings = [];
  const window = loadPlannerDom(t, { fetchImpl: async () => { throw new Error('offline'); } });
  window.console.warn = (...args) => warnings.push(args.join(' '));
  await flush();
  const buttons = [...window.document.querySelectorAll('.field-help-btn')];
  assert.ok(buttons.every((button) => !button.hidden));
  buttons[2].click();
  assert.equal(window.document.querySelector('.field-help-text').textContent, backend.DEFAULT_FIELD_HELP.ikt);
});

test('tervező: keskeny (mobil) képernyőn a buborék vízszintesen sosem lóg ki', async (t) => {
  const window = loadPlannerDom(t, { width: 320 });
  await flush();
  const { document } = window;
  const button = document.querySelector('.field-help-btn');
  for (const left of [300, 0, 150]) {
    button.getBoundingClientRect = () => ({ left, right: left + 24, top: 100, bottom: 124, width: 24, height: 24 });
    button.click();
    const popover = document.getElementById('fieldHelpPopover');
    const x = parseFloat(popover.style.left);
    const w = parseFloat(popover.style.width);
    assert.ok(x >= 12, `bal szél (${left}): ${x}`);
    assert.ok(x + w <= 320 - 12 + 0.5, `jobb szél (${left}): ${x + w}`);
    assert.equal(popover.dataset.placement, 'bottom');
    button.click();
  }
  // Ha alatta nincs hely, fölé kerül.
  button.getBoundingClientRect = () => ({ left: 40, right: 64, top: 600, bottom: 624, width: 24, height: 24 });
  button.click();
  assert.equal(document.getElementById('fieldHelpPopover').dataset.placement, 'top');
});

test('a súgó stílusai CSS-változókra épülnek, és a buborék, gomb és admin-szerkesztő stílusozott', () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  for (const selector of ['.field-help-btn {', '.field-help-popover {', '.field-help-close {', '.field-label-row {', '.field-help-admin-section {']) assert.ok(css.includes(selector), selector);
  const popoverRule = css.slice(css.indexOf('.field-help-popover {'), css.indexOf('}', css.indexOf('.field-help-popover {')));
  assert.match(popoverRule, /var\(--card\)/);
  assert.match(popoverRule, /var\(--border\)/);
  assert.match(popoverRule, /max-width: calc\(100vw - 24px\)/);
});
