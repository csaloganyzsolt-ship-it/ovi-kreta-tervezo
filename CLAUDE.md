# OviTervező – Projekt és fejlesztési irányelvek

## 1. Üzleti cél, termékek és üzleti logika
Az **OviTervező** (`ovitervezo.hu`, üzemeltető: Csalogány Zsolt egyéni vállalkozó) AI-alapú magyar óvodai és egyetemi pedagógiai tervezetkészítő webalkalmazás.
- **5 támogatott termékcsomag** (`backend/services/pricing.js`):
  1. `daily` – Napi óvodai tervezet
  2. `weekly` – Heti óvodai keretterv
  3. `weekly_detailed` – Heti komplex csomag (heti keretterv + választható napokra bontott részletes napi tervezetek)
  4. `academic_daily` – Hallgatói/egyetemi napi foglalkozási terv (A4 álló, percre bontott 3 oszlopos táblázat, szakirodalommal)
  5. `academic_weekly` – Hallgatói/egyetemi egyhetes tematikus terv (A4 fekvő, 7 oszlopos mátrix)
- **Dinamikus beállítások:** Az árak, az AI-beállítások, a fizetési/számlázási profil, valamint a jogi dokumentumok (`legal_documents`, `consent_version`) a Supabase `system_settings` táblából töltődnek (`GET /api/config`, `backend/services/settingsService.js`).
- **Fizetés és számlázás:** Aktív szolgáltató (**Barion** vagy **Stripe**) és profil (**EV** vagy **Kft.**) az Admin Központból váltható (`SZAMLAZZ_API_KEY_EV/KFT`, `BARION_POS_KEY_EV/KFT`, `STRIPE_*_EV/KFT`). Automatikus **PDF számla** a Számlázz.hu Agent API-n keresztül (`<adoszam>` támogatással intézményi vásárláshoz).
- **Nincs helyi adattárolás:** A rendelések, fizetések, számlaszámok, hozzájárulások (`terms_accepted_at`, `digital_waiver_accepted_at`, `consent_version`, `meta`), értékelések (`reviews`) és hírlevél-feliratkozók (`newsletter_guests`) kizárólag a Supabase adatbázisban élnek (`backend/services/orderService.js`). A számla PDF-et a `GET /api/invoice/:id` élőben kéri le a Számlázz.hu-tól és memóriából streameli.
- **Nyelv és tilalmak:** Minden felület, hibaüzenet, e-mail, komment és commit üzenet magyar nyelvű. A generált tervezetekben és az új kódban TILOS a régi munkanév (`OviKréta`) vagy külső elektronikus naplórendszerek nevének használata.

## 2. Kötelező AI- és irodalmi szabályok
- **Egyetlen központi szerep-prompt:** Az AI személyiségét, pedagógiai elveit és irodalmi szabályait kizárólag az Admin Központban mentett `ai_config.system_prompt` (alapérték: `defaultSystemPrompt.js`) tartalmazza. A `buildPrompt`, `buildWeeklyPrompt` és `buildAcademicPrompt` nem duplikálhatja a szerepleírást, csak a paramétereket, JSON-sémát és szakirodalom-kapcsolót adja át.
- **Szigorú magyar irodalmi szabályok (`literatureRules.js`):** Kizárólag valóban létező, magyar nyelvű, óvodás korosztálynak szóló versek, mondókák, mesék és dalok használhatók (népköltés vagy ismert magyar szerzők). Tilos idegen nyelvű idézet/vers (kivéve kifejezett idegen nyelvű kérésnél) és tilos fiktív mű, szerző, kiadó vagy oldalszám kitalálása.

## 3. Architektúra és mappaszerkezet
- **Deploy és infrastruktúra:**
  - Frontend: statikus build (`node scripts/build-nethely.js` -> `dist-nethely/`), Nethely FTP deploy GitHub Actions-szel (`.github/workflows/deploy-nethely.yml`).
  - Backend: Node.js (>=22) + Express (CommonJS), Render.com deploy (`render.yaml` védi a környezeti változókat).
  - DNS, CDN, WAF és captcha: Cloudflare (Turnstile az e-mail/jelszavas authnál).
  - Adatbázis és Auth: Supabase (PostgreSQL + RLS + Supabase Auth).
- `backend/`: `server.js`, `routes/` (`account.js`, `admin.js`, `payment.js`), `services/` (AI, fizetés, számlázás, Supabase, levelezés, `siteConstants.js`, `htmlSanitizer.js`, `retentionService.js`), `utils/` (`logger.js`, `rateLimits.js`).
- `frontend/`: Vanilla HTML, CSS (`styles.css`) és **klasszikus globális hatókörű JS** (`frontend/js/`):
  - **FONTOS:** A frontend JS fájlok **nem ES modulok** (`type="module"` nélkül, `<script src="js/...">` sorrendben töltődnek be). A `tervezo.html` betöltési sorrendje kötött: `js/config.js` → `js/site.js` → `js/auth.js` → `js/tervezo-core.js` → `js/tervezo-academic.js` → `js/tervezo-weekly.js` → `js/tervezo-form.js` → `js/tervezo-config.js` → `js/tervezo-preview.js` → `js/tervezo-export.js` → `js/tervezo-generate.js` → `js/tervezo-paywall.js` → `js/tervezo-history.js` → `js/tervezo-init.js` → `js/field-help.js` (a (?) súgóbuborékok; gyári szövegei a `backend/services/fieldHelpDefaults.js`-sel egyeznek, teszt ellenőrzi).
  - Új frontend fájlokat a `backend/services/siteConstants.js` `PAGES` / `SITE_ASSETS` listájába is fel kell venni, különben nem kerülnek be a buildbe és a kiszolgálásba.
  - A `.htaccess` a repó gyökerében marad, a build másolja a `dist-nethely/` mappába.
  - Az A4-es laptördelés (`paginateDocument`) és az exportok (`pdfmake`, `docx`, `JSZip`) kliensoldalon futnak; figyelj a mobilos In-App böngészők (Facebook/Messenger WebView) letöltési sajátosságaira.
- `supabase/migrations/`: Adatbázis sémák és RLS szabályok. **Minden új migrációt idempotensen fel kell venni a `supabase/RUN_ALL_PENDING_MIGRATIONS.sql` végére is!**
- `tests/`: Node beépített test runner (`node --test`) + jsdom tesztek + `scripts/check-site.js` (CI: `.github/workflows/test.yml`).

## 4. Biztonsági, jogi és fejlesztési szabályok
1. **Titkok:** Soha ne commitolj `.env`-et, API-kulcsot, jelszót vagy fallback titkot. Új környezeti változót dokumentálj a `.env.example` fájlban.
2. **Fizetőfal és árak:** A `shouldLockPlan` és a csomagárak kizárólag backend oldalról jöhetnek; kliensoldali értékben soha ne bízz meg.
3. **XSS és szanitizálás:** Minden AI-választ és felhasználói bemenetet `escapeHtml` / `formatTableCell` / `escapeXml` függvényen át jeleníts meg; az Adminból érkező egyedi jogi HTML-t a `htmlSanitizer.js` szanitizálja, iframe csak `https://` lehet.
4. **Jogi megfelelés:** Telefonszám NE kerüljön az Impresszumba vagy jogi szövegekbe (elérhetőség: `info@ovitervezo.hu`). A fizetés előtti 45/2014. Korm. rendelet szerinti elállási nyilatkozat kötelezően mentődik az `orders` táblába és a visszaigazoló e-mailbe. A `cookie-consent.js` 365 napos lejáratot és `consent_version`-t érvényesít.
5. **Hibakezelés:** Ne nyelj el hibákat csendben (üres objektummal visszatérve).

## 5. Kötelező ellenőrzések minden módosítás után
```bash
node --check backend/server.js
npm test
node scripts/build-nethely.js
Helyi indítás: npm run start:backend / npm run dev; statikus kiszolgálás: npm run serve.

## 6. UI, CSS és dizájn szabályok
- **Design system és CSS-változók:** Minden új UI-elemnek illeszkednie kell az OviTervező meglévő arculatához (`frontend/styles.css` CSS-változói, lekerekítések, zöld akcentusok, világos és sötét mód / `admin.html` téma). Tilos stílusozatlan, natív böngésző-alapértelmezett `<fieldset>` kereteket, nyers táblázatokat vagy kilógo inline stílusokat hagyni.
- **Űrlapelemek (checkbox, radio, toggle):** A globális `input { width: 100% }` szabály miatt **SOHA** ne tegyél be nyers `input[type="checkbox"]` vagy `input[type="radio"]` elemet dedikált osztály és `width: auto` / `display: inline-flex; align-items: center; gap: 8px` nélkül. Többválasztós opciókhoz (pl. csomagválasztó) használj kompakt, vízszintesen tördelődő (`flex-wrap: wrap`) pill/chip vagy egységes soros checkbox-csoportot.
- **Vizuális minőség:** Új admin- vagy felhasználói felületi elem hozzáadásakor mindig ellenőrizd a meglévő környező komponensek osztályait (`styles.css`), és használd újra a projekt bevált mintáit (kártyák, gombok, badge-ek, rácsok), hogy az új rész megkülönböztethetetlen legyen a meglévő felülettől.