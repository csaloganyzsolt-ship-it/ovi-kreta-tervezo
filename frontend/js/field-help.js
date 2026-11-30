// Tervező űrlap: (?) súgóbuborékok. Azonnal a beépített szövegekkel működik, majd a /api/field-help (Admin-felülírások) frissíti.
// Üres szövegnél a (?) gomb rejtve marad. A szöveg kizárólag textContent-tel kerül ki (XSS ellen).
// A gyári szövegek forrása a backend/services/fieldHelpDefaults.js; ez a tartalék-másolat (teszt ellenőrzi az egyezést).
(function (root) {
  'use strict';

  const DEFAULT_FIELD_HELP = Object.freeze({
    planMode: "Válaszd az »Óvodai tervezet«-et a napi vagy heti csoportszobai munkához, vagy az »Oktatási célú tervezet«-et, ha főiskolai/egyetemi beadandóhoz, gyakorlathoz kérsz részletes, szempontsoros kidolgozást.",
    previousPlan: "Ha szeretnéd, hogy az új terv szépen folytassa a múlt heti munkádat, nyisd meg itt a korábbi terveidet, és az »Előzményként csatol« gombbal kapcsold hozzá az előzőt. Az új tervezet erre épít, és kerüli az ismétléseket. Nem kötelező!",
    duration: "Egyetlen napot szeretnél kidolgozni, vagy a teljes hetet? Heti tervnél a »Csak heti összesítő« gyors áttekintést ad, a »Teljes heti csomag« pedig a kiválasztott napokra (Hétfő–Péntek) külön, részletes napi tervet is készít.",
    date: "Napi tervnél válaszd ki a napot, heti tervnél a hetet. A dátum a tervezet fejlécébe kerül, és segít az évszakhoz, ünnepekhez illő témákat ajánlani.",
    group: "Milyen korú gyerekekkel dolgozol? Vegyes csoport esetén a rendszer automatikusan több korosztályra (kicsik, középsők, nagyok) bontva ad differenciálási ötleteket.",
    theme: "Írd ide röviden a hét vagy a nap fő témáját, ünnepét vagy projektjét (pl. »Mikulás várása«, »Őszi kincsek«, »Madarak és fák«).",
    tevekenysegForma: "Kötött foglalkozásnál minden gyermek egyszerre vesz részt a tevékenységben; kötetlennél a szabad játék mellett, kis csoportokban vagy egyénileg kapcsolódhatnak be a gyerekek.",
    focusAreas: "Jelöld be, milyen foglalkozásokat szeretnél a tervbe (pl. mese-vers, ének-zene, mozgás, ábrázolás). Heti tervnél megadhatod konkrét napra is, vagy rábízhatod a beosztást a rendszerre (»bármelyik nap«).",
    kindergartenProfile: "Ha óvodátoknak van sajátos programja (pl. Zöld Óvoda, néphagyományőrző, Montessori, keresztény szellemiség), írd be nyugodtan, és a terv ehhez fog igazodni.",
    customNote: "Bármi, amit még fontosnak tartasz a tervhez: egy különleges alkalom, a csoport aktuális élményei vagy egy kérésed. Gyermekek valódi nevét ide se írd be!",
    childCount: "Hány gyerek lesz jelen? A létszámhoz igazodik a csoportbontás, az eszközök mennyisége és a játékok szervezése.",
    energy: "Segít abban, hogy a csoportodhoz illő ritmust kapj: egy élénkebb, mozgékonyabb csoportnál több mozgásos átvezetést és rövidebb ülő szakaszokat épít be a terv.",
    preschoolers: "Kapcsold be, ha vannak nagycsoportos, tanköteles korú gyerekek a csoportban — így nekik külön feladattartást és iskola-előkészítő ötleteket is kapsz.",
    specialNeeds: "Jelöld be, ha van olyan kisgyermek a csoportban, akire külön figyelmet, egyéni bánásmódot vagy differenciálást kérsz. Fontos: adatvédelmi okokból gyermekek valódi nevét kérlek, soha ne írd be!",
    groupNote: "Ha a fenti lehetőségek nem fedik le pontosan a csoportodat, írd le röviden, mire figyeljen a terv (pl. több vizuális jelzés, rövidebb feladatok). Neveket itt se adj meg!",
    availableTools: "Ha van konkrét eszköz, báb, játék vagy saját ötlet, amit mindenképp szeretnél felhasználni, írd ide! Ha üresen hagyod, az óvodákban általánosan megtalálható alapfelszerelésekkel számolunk.",
    requiredText: "Van olyan konkrét mese, vers, mondóka vagy ének, amit biztosan szeretnél beépíteni? Írd ide a szerzőt és a címet (pl. Zelk Zoltán: Télapó és a hóember).",
    customRequest: "Itt kérhetsz bármit, ami a terv felépítésére vonatkozik: több nyelvi játékot, rövidebb blokkokat, szabadtéri tevékenységet vagy egy kedvenc módszeredet.",
    detail: "A »Tömör vázlat« gyors áttekintést ad a főbb lépésekről, a »Részletesen kidolgozott tervezet« a motivációtól a kérdéseken át a lezárásig mindent lépésről lépésre leír, a »Kibővített, mély kidolgozás« pedig még több ötletet és részletet tartalmaz.",
    blacklist: "Van olyan eszköz, módszer, alapanyag vagy mese, amit biztosan szeretnél elkerülni (pl. lufi, tempera, étellel való barkácsolás)? Írd ide, és nem kerül bele a tervbe.",
    elozmeny: "Mi történt korábban, amire ez a foglalkozás épít (pl. egy séta, egy beszélgetés, egy közös élmény)? Ha üresen hagyod, a terv nem talál ki előzményt.",
    literature: "Ha bekapcsolod, a tervezet végére pontos szakirodalmi és forrásjegyzék kerül — főiskolai hallgatóknak, portfólióhoz vagy minősítéshez különösen hasznos.",
    ikt: "Alapból képernyőmentes, hagyományos óvodai eszközökkel tervezünk. Csak akkor kapcsold be, ha kifejezetten használnál padlórobotot, interaktív táblát vagy tabletes, meséskönyves alkalmazást.",
    weeklyProgression: "A »Szervesen egymásra épülő projekt«-nél a napok hétfőtől péntekig egyetlen összefüggő projektként épülnek egymásra; a »Klasszikus területváltó«-nál minden nap más nevelési terület áll a középpontban, a témát a hét köti össze.",
    fridayClosing: "Mivel koronázzátok meg a hetet pénteken? (Pl. kiállítás az elkészült munkákból, dramatikus közös játék, ünnepi szokás vagy kóstoló, projektzáró élményséta.)"
  });

  const POPOVER_ID = 'fieldHelpPopover';
  const VIEWPORT_MARGIN = 12;
  const MAX_WIDTH = 320;
  let texts = { ...DEFAULT_FIELD_HELP };
  let openButton = null;
  let popover = null;
  let initialized = false;

  function textFor(key) {
    return Object.prototype.hasOwnProperty.call(texts, key) ? texts[key] : '';
  }

  // Csak ismert kulcsok és szöveges értékek kerülnek át; a hiányzó kulcs a beépített szövegen marad.
  function setTexts(map) {
    if (!map || typeof map !== 'object') return;
    for (const key of Object.keys(DEFAULT_FIELD_HELP)) {
      if (typeof map[key] === 'string') texts[key] = map[key];
    }
    if (root.document) refreshButtons(root.document);
  }

  function refreshButtons(doc) {
    doc.querySelectorAll('.field-help-btn[data-help-key]').forEach((button) => {
      button.hidden = !textFor(button.dataset.helpKey).trim();
      button.setAttribute('aria-controls', POPOVER_ID);
    });
    if (!openButton) return;
    if (openButton.hidden) close();
    else popover.querySelector('.field-help-text').textContent = textFor(openButton.dataset.helpKey);
  }

  function ensurePopover(doc) {
    if (popover) return popover;
    popover = doc.createElement('div');
    popover.id = POPOVER_ID;
    popover.className = 'field-help-popover';
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-modal', 'false');
    popover.setAttribute('aria-label', 'Súgó');
    popover.tabIndex = -1;
    popover.hidden = true;
    const text = doc.createElement('p');
    text.className = 'field-help-text';
    const closeButton = doc.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'field-help-close';
    closeButton.setAttribute('aria-label', 'Súgó bezárása');
    closeButton.textContent = '×';
    closeButton.addEventListener('click', () => close({ returnFocus: true }));
    popover.append(text, closeButton);
    doc.body.append(popover);
    return popover;
  }

  // A buborék a gomb alatt (ha nem fér, fölötte) jelenik meg, vízszintesen mindig a képernyőn belül.
  function position(button) {
    const win = root;
    const doc = win.document;
    const rect = button.getBoundingClientRect();
    const viewportWidth = doc.documentElement.clientWidth || win.innerWidth || MAX_WIDTH + VIEWPORT_MARGIN * 2;
    const viewportHeight = win.innerHeight || doc.documentElement.clientHeight || 0;
    const width = Math.max(160, Math.min(MAX_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2));
    popover.style.width = `${width}px`;
    const centered = rect.left + rect.width / 2 - width / 2;
    const left = Math.min(Math.max(centered, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, viewportWidth - width - VIEWPORT_MARGIN));
    const height = popover.offsetHeight;
    const spaceBelow = viewportHeight - rect.bottom;
    const placeAbove = viewportHeight > 0 && spaceBelow < height + 16 && rect.top > height + 16;
    const top = placeAbove ? rect.top - height - 10 : rect.bottom + 10;
    popover.style.left = `${left + (win.scrollX || 0)}px`;
    popover.style.top = `${top + (win.scrollY || 0)}px`;
    popover.dataset.placement = placeAbove ? 'top' : 'bottom';
    const arrow = Math.min(Math.max(rect.left + rect.width / 2 - left, 16), width - 16);
    popover.style.setProperty('--field-help-arrow-x', `${arrow}px`);
  }

  function open(button) {
    const text = textFor(button.dataset.helpKey);
    if (!text.trim()) return;
    if (openButton && openButton !== button) openButton.setAttribute('aria-expanded', 'false');
    const box = ensurePopover(root.document);
    box.querySelector('.field-help-text').textContent = text;
    const label = button.closest('.field-label-row')?.querySelector('label, .plan-mode-label');
    box.setAttribute('aria-label', label ? `Súgó: ${label.textContent.trim()}` : 'Súgó');
    box.hidden = false;
    openButton = button;
    button.setAttribute('aria-expanded', 'true');
    position(button);
  }

  function close({ returnFocus = false } = {}) {
    if (!openButton) return;
    const button = openButton;
    openButton = null;
    button.setAttribute('aria-expanded', 'false');
    if (popover) popover.hidden = true;
    if (returnFocus && typeof button.focus === 'function') button.focus();
  }

  function apiBase() {
    if (typeof root.getApiBaseUrl === 'function') return root.getApiBaseUrl();
    const configured = String(root.APP_CONFIG?.apiBaseUrl || '').trim().replace(/\/+$/, '');
    if (configured === 'same-origin') return root.location.origin;
    return configured;
  }

  // Hálózati vagy szerverhiba esetén a beépített szövegek maradnak (a súgó nem akadályozhatja a tervezést).
  async function load() {
    const base = apiBase();
    if (!base || typeof root.fetch !== 'function') return false;
    try {
      const response = await root.fetch(`${base}/api/field-help`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || typeof data.help !== 'object' || data.help === null) throw new Error('hiányzó help objektum');
      setTexts(data.help);
      return true;
    } catch (error) {
      console.warn('[field-help] A súgószövegek nem frissíthetők, a beépített szövegek maradnak:', error.message);
      return false;
    }
  }

  function init(doc) {
    if (initialized || !doc) return;
    initialized = true;
    refreshButtons(doc);
    // Egy közös figyelő: (?) gombra nyit/zár; a buborékon kívüli kattintás zár. A label alatti jelölőt nem kapcsolja át.
    doc.addEventListener('click', (event) => {
      const button = event.target.closest?.('.field-help-btn[data-help-key]');
      if (button) {
        event.preventDefault();
        if (openButton === button) close();
        else open(button);
        return;
      }
      if (openButton && popover && !popover.contains(event.target)) close();
    });
    doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && openButton) close({ returnFocus: true });
    });
    root.addEventListener?.('resize', () => { if (openButton) position(openButton); });
    load();
  }

  const api = { DEFAULT_FIELD_HELP, init, load, setTexts, textFor, open, close, get openKey() { return openButton?.dataset.helpKey || null; } };
  root.OviFieldHelp = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root.document) {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => init(root.document), { once: true });
    else init(root.document);
  }
})(typeof window !== 'undefined' ? window : globalThis);
