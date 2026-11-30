'use strict';

// A tervező űrlap (?) súgóbuborékainak gyári szövegei. A szövegek az Adminban mezőnként felülírhatók
// (system_settings.field_help: csak az alapértéktől eltérő értékek tárolódnak; az üres szöveg elrejti a (?) gombot).
// A frontend tartalék-másolata: frontend/js/field-help.js (a tesztek ellenőrzik, hogy a kettő egyezik).

const MAX_FIELD_HELP_LENGTH = 600;

const FIELD_HELP_SECTIONS = Object.freeze([
  Object.freeze({ id: 'step1', label: '1. lépés – Miről szól a hét/nap?' }),
  Object.freeze({ id: 'step2', label: '2. lépés – Kiknek tervezünk?' }),
  Object.freeze({ id: 'step3', label: '3. lépés – Mit szeretnénk látni?' }),
  Object.freeze({ id: 'advanced', label: '3. lépés – Speciális beállítások' })
]);

// [kulcs, szekció, a mező neve az Adminban, gyári súgószöveg]
const FIELD_HELP_FIELDS = Object.freeze([
  ['planMode', 'step1', 'Tervezet típusa', 'Válaszd az »Óvodai tervezet«-et a napi vagy heti csoportszobai munkához, vagy az »Oktatási célú tervezet«-et, ha főiskolai/egyetemi beadandóhoz, gyakorlathoz kérsz részletes, szempontsoros kidolgozást.'],
  ['previousPlan', 'step1', 'Korábbi terv betöltése (előző tervezet csatolása)', 'Ha szeretnéd, hogy az új terv szépen folytassa a múlt heti munkádat, nyisd meg itt a korábbi terveidet, és az »Előzményként csatol« gombbal kapcsold hozzá az előzőt. Az új tervezet erre épít, és kerüli az ismétléseket. Nem kötelező!'],
  ['duration', 'step1', 'Időtartam / csomag', 'Egyetlen napot szeretnél kidolgozni, vagy a teljes hetet? Heti tervnél a »Csak heti összesítő« gyors áttekintést ad, a »Teljes heti csomag« pedig a kiválasztott napokra (Hétfő–Péntek) külön, részletes napi tervet is készít.'],
  ['date', 'step1', 'Időpont', 'Napi tervnél válaszd ki a napot, heti tervnél a hetet. A dátum a tervezet fejlécébe kerül, és segít az évszakhoz, ünnepekhez illő témákat ajánlani.'],
  ['group', 'step1', 'Korcsoport', 'Milyen korú gyerekekkel dolgozol? Vegyes csoport esetén a rendszer automatikusan több korosztályra (kicsik, középsők, nagyok) bontva ad differenciálási ötleteket.'],
  ['theme', 'step1', 'Téma / projekt címe', 'Írd ide röviden a hét vagy a nap fő témáját, ünnepét vagy projektjét (pl. »Mikulás várása«, »Őszi kincsek«, »Madarak és fák«).'],
  ['tevekenysegForma', 'step1', 'Tevékenységi forma', 'Kötött foglalkozásnál minden gyermek egyszerre vesz részt a tevékenységben; kötetlennél a szabad játék mellett, kis csoportokban vagy egyénileg kapcsolódhatnak be a gyerekek.'],
  ['focusAreas', 'step1', 'Nevelési területek', 'Jelöld be, milyen foglalkozásokat szeretnél a tervbe (pl. mese-vers, ének-zene, mozgás, ábrázolás). Heti tervnél megadhatod konkrét napra is, vagy rábízhatod a beosztást a rendszerre (»bármelyik nap«).'],
  ['kindergartenProfile', 'step1', 'Óvoda arculata', 'Ha óvodátoknak van sajátos programja (pl. Zöld Óvoda, néphagyományőrző, Montessori, keresztény szellemiség), írd be nyugodtan, és a terv ehhez fog igazodni.'],
  ['customNote', 'step1', 'Saját megjegyzés / egyéni kiegészítés', 'Bármi, amit még fontosnak tartasz a tervhez: egy különleges alkalom, a csoport aktuális élményei vagy egy kérésed. Gyermekek valódi nevét ide se írd be!'],
  ['childCount', 'step2', 'Létszám', 'Hány gyerek lesz jelen? A létszámhoz igazodik a csoportbontás, az eszközök mennyisége és a játékok szervezése.'],
  ['energy', 'step2', 'Csoport hangulata, mozgékonysága', 'Segít abban, hogy a csoportodhoz illő ritmust kapj: egy élénkebb, mozgékonyabb csoportnál több mozgásos átvezetést és rövidebb ülő szakaszokat épít be a terv.'],
  ['preschoolers', 'step2', 'Iskola-előkészítős gyermekek', 'Kapcsold be, ha vannak nagycsoportos, tanköteles korú gyerekek a csoportban — így nekik külön feladattartást és iskola-előkészítő ötleteket is kapsz.'],
  ['specialNeeds', 'step2', 'Speciális nevelési igények (SNI, BTMN)', 'Jelöld be, ha van olyan kisgyermek a csoportban, akire külön figyelmet, egyéni bánásmódot vagy differenciálást kérsz. Fontos: adatvédelmi okokból gyermekek valódi nevét kérlek, soha ne írd be!'],
  ['groupNote', 'step2', 'Saját válasz / más szempont', 'Ha a fenti lehetőségek nem fedik le pontosan a csoportodat, írd le röviden, mire figyeljen a terv (pl. több vizuális jelzés, rövidebb feladatok). Neveket itt se adj meg!'],
  ['availableTools', 'step3', 'Rendelkezésre álló eszközök és saját ötletek', 'Ha van konkrét eszköz, báb, játék vagy saját ötlet, amit mindenképp szeretnél felhasználni, írd ide! Ha üresen hagyod, az óvodákban általánosan megtalálható alapfelszerelésekkel számolunk.'],
  ['requiredText', 'step3', 'Kötelező mese / vers / dal', 'Van olyan konkrét mese, vers, mondóka vagy ének, amit biztosan szeretnél beépíteni? Írd ide a szerzőt és a címet (pl. Zelk Zoltán: Télapó és a hóember).'],
  ['customRequest', 'step3', 'Saját kérés vagy további elképzelés', 'Itt kérhetsz bármit, ami a terv felépítésére vonatkozik: több nyelvi játékot, rövidebb blokkokat, szabadtéri tevékenységet vagy egy kedvenc módszeredet.'],
  ['detail', 'step3', 'Kidolgozottság', 'A »Tömör vázlat« gyors áttekintést ad a főbb lépésekről, a »Részletesen kidolgozott tervezet« a motivációtól a kérdéseken át a lezárásig mindent lépésről lépésre leír, a »Kibővített, mély kidolgozás« pedig még több ötletet és részletet tartalmaz.'],
  ['blacklist', 'advanced', 'Tiltólista', 'Van olyan eszköz, módszer, alapanyag vagy mese, amit biztosan szeretnél elkerülni (pl. lufi, tempera, étellel való barkácsolás)? Írd ide, és nem kerül bele a tervbe.'],
  ['elozmeny', 'advanced', 'A tevékenység előzménye', 'Mi történt korábban, amire ez a foglalkozás épít (pl. egy séta, egy beszélgetés, egy közös élmény)? Ha üresen hagyod, a terv nem talál ki előzményt.'],
  ['literature', 'advanced', 'Irodalomjegyzék megjelenítése', 'Ha bekapcsolod, a tervezet végére pontos szakirodalmi és forrásjegyzék kerül — főiskolai hallgatóknak, portfólióhoz vagy minősítéshez különösen hasznos.'],
  ['ikt', 'advanced', 'IKT / Digitális eszközök', 'Alapból képernyőmentes, hagyományos óvodai eszközökkel tervezünk. Csak akkor kapcsold be, ha kifejezetten használnál padlórobotot, interaktív táblát vagy tabletes, meséskönyves alkalmazást.'],
  ['weeklyProgression', 'advanced', 'Heti építkezés típusa', 'A »Szervesen egymásra épülő projekt«-nél a napok hétfőtől péntekig egyetlen összefüggő projektként épülnek egymásra; a »Klasszikus területváltó«-nál minden nap más nevelési terület áll a középpontban, a témát a hét köti össze.'],
  ['fridayClosing', 'advanced', 'Pénteki zárás formája', 'Mivel koronázzátok meg a hetet pénteken? (Pl. kiállítás az elkészült munkákból, dramatikus közös játék, ünnepi szokás vagy kóstoló, projektzáró élményséta.)']
].map(([key, section, label, text]) => Object.freeze({ key, section, label, text })));

const FIELD_HELP_KEYS = Object.freeze(FIELD_HELP_FIELDS.map((field) => field.key));
const DEFAULT_FIELD_HELP = Object.freeze(Object.fromEntries(FIELD_HELP_FIELDS.map((field) => [field.key, field.text])));

class FieldHelpError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FieldHelpError';
    this.status = 400;
  }
}

// Tiszta szöveg: HTML-tagek és vezérlőkarakterek nélkül, a sortörések megmaradnak.
function cleanHelpText(value) {
  return String(value)
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n').map((line) => line.trim()).join('\n')
    .trim();
}

// A tárolt felülírások biztonságos alakja: csak ismert kulcs, szöveges érték, legfeljebb a megengedett hossz.
function normalizeStored(source) {
  const raw = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
  const out = {};
  for (const key of FIELD_HELP_KEYS) {
    if (typeof raw[key] === 'string') out[key] = cleanHelpText(raw[key]).slice(0, MAX_FIELD_HELP_LENGTH);
  }
  return out;
}

// A ténylegesen érvényes súgószótár (gyári szöveg + felülírások); az üres szöveg az elrejtést jelzi.
function effectiveFieldHelp(stored) {
  const overrides = normalizeStored(stored);
  return Object.fromEntries(FIELD_HELP_KEYS.map((key) => [key, key in overrides ? overrides[key] : DEFAULT_FIELD_HELP[key]]));
}

// Az Admin mentése: { help: { kulcs: szöveg | null }, resetAll?: true }. A null és a gyári szöveggel egyező érték visszaállít.
function applyFieldHelpPatch(stored, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new FieldHelpError('A súgók mentése JSON objektum legyen.');
  const help = patch.help === undefined ? {} : patch.help;
  if (!help || typeof help !== 'object' || Array.isArray(help)) throw new FieldHelpError('A súgószövegek (help) JSON objektum legyenek.');
  const unknown = Object.keys(help).filter((key) => !FIELD_HELP_KEYS.includes(key));
  if (unknown.length) throw new FieldHelpError(`Ismeretlen súgómező: ${unknown.slice(0, 3).join(', ')}.`);
  if (patch.resetAll !== undefined && typeof patch.resetAll !== 'boolean') throw new FieldHelpError('A resetAll igaz/hamis érték legyen.');
  const next = patch.resetAll ? {} : normalizeStored(stored);
  for (const [key, value] of Object.entries(help)) {
    if (value === null) { delete next[key]; continue; }
    if (typeof value !== 'string') throw new FieldHelpError(`A(z) „${labelOf(key)}” súgója szöveg legyen.`);
    const text = cleanHelpText(value);
    if (text.length > MAX_FIELD_HELP_LENGTH) throw new FieldHelpError(`A(z) „${labelOf(key)}” súgója legfeljebb ${MAX_FIELD_HELP_LENGTH} karakter lehet (most ${text.length}).`);
    if (text === DEFAULT_FIELD_HELP[key]) delete next[key];
    else next[key] = text;
  }
  return next;
}

function labelOf(key) {
  return FIELD_HELP_FIELDS.find((field) => field.key === key)?.label || key;
}

// Az Admin szerkesztő nézete: szekciók szerint, mezőnként a gyári és az érvényes szöveggel.
function adminView(stored) {
  const overrides = normalizeStored(stored);
  const effective = effectiveFieldHelp(overrides);
  return {
    maxLength: MAX_FIELD_HELP_LENGTH,
    sections: FIELD_HELP_SECTIONS.map((section) => ({
      id: section.id,
      label: section.label,
      fields: FIELD_HELP_FIELDS.filter((field) => field.section === section.id).map((field) => ({
        key: field.key,
        label: field.label,
        defaultText: field.text,
        text: effective[field.key],
        customized: field.key in overrides
      }))
    }))
  };
}

module.exports = {
  MAX_FIELD_HELP_LENGTH, FIELD_HELP_SECTIONS, FIELD_HELP_FIELDS, FIELD_HELP_KEYS, DEFAULT_FIELD_HELP,
  FieldHelpError, cleanHelpText, normalizeStored, effectiveFieldHelp, applyFieldHelpPatch, adminView
};
