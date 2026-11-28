// Mindkét oldal közös része: téma, jogi tájékoztatók (modal) és a lábléc cégadatai.
// Böngészős tartalék, ha a config.js nem ad e-mailt; a services/siteConstants.js értékével egyeznie kell (teszt védi).
const DEFAULT_SUPPORT_EMAIL = 'info@ovitervezo.hu';
// Böngészős tartalék az egyéni vállalkozói profilra, ha a config.js nem ad cégadatot (a services/siteConstants.js ev profiljával egyeznie kell, teszt védi).
const DEFAULT_COMPANY = {
  name: 'Csalogány Zsolt egyéni vállalkozó',
  taxId: '68274568-1-28',
  regLabel: 'EV nyilvántartási szám',
  regNo: '51507048',
  court: '',
  authority: 'Nyilvántartó hatóság: Nemzeti Adó- és Vámhivatal (NAV) – Egyéni Vállalkozók Nyilvántartása\nIlletékes kamara: Győr-Moson-Sopron Vármegyei Kereskedelmi és Iparkamara (GYMSKIK)',
  address: '9153 Öttevény, Kossuth Lajos utca 26.',
  vatNote: 'Alanyi adómentes (AAM) értékesítés, az árak 0 Ft ÁFÁ-t tartalmaznak.'
};
const PROCESSORS_LIST = `<ol>
<li><strong>Barion Payment Zrt.</strong> (1117 Budapest, Irinyi József utca 4–20. 2. em.; Cg. 01-10-048552; MNB engedélyszám: H-EN-I-1064/2013) – elektronikus fizetés lebonyolítása és a Barion csalásmegelőzési (fraud prevention) Pixel.</li>
<li><strong>KBOSS.hu Kft. – Számlázz.hu</strong> (1031 Budapest, Záhony utca 7.; Cg. 01-09-303201) – számlakiállítás, számlaarchiválás és a számla kézbesítése.</li>
<li><strong>Nethely Kft.</strong> (1115 Budapest, Halmi utca 29.; Cg. 01-09-961790; weboldal: https://www.nethely.hu; e-mail: info@nethely.hu) – webtárhely, valamint a tranzakciós e-mailek kézbesítése (SMTP).</li>
<li><strong>Supabase, Inc.</strong> (970 Toa Payoh North #07-04, Singapore 318992; a tárolás az EU-ban lévő adatközpontban történik; adattovábbítási jogalap: DPF-tanúsítvány és/vagy SCC) – felhős adatbázis és felhasználói hitelesítés.</li>
<li><strong>Render Services, Inc.</strong> (525 Brannan Street, Suite 300, San Francisco, CA 94107, USA; weboldal: https://render.com; e-mail: legal@render.com; adattovábbítási jogalap: DPF-tanúsítvány és/vagy SCC) – a szerveroldali alkalmazás (API) futtatása.</li>
<li><strong>Cloudflare, Inc.</strong> (101 Townsend St, San Francisco, CA 94107, USA; weboldal: https://www.cloudflare.com; e-mail: privacyquestions@cloudflare.com; adattovábbítási jogalap: DPF-tanúsítvány és/vagy SCC) – DNS, CDN és a Cloudflare Turnstile robotvédelem.</li>
<li><strong>Google Ireland Limited / Google LLC</strong> (Gordon House, Barrow Street, Dublin 4, Írország / Mountain View, CA, USA; adattovábbítási jogalap: DPF-tanúsítvány és/vagy SCC) – a következő szolgáltatásokhoz: (1) Google Gemini API: fizetős API, a szakmai tervezetgeneráláshoz (a vásárló személyes adatainak átadása nélkül); a Google a beküldött adatokat nem használja modellképzésre; (2) Google Analytics 4: kizárólag a statisztikai sütik elfogadása esetén; (3) Google Workspace (Sheets és Drive): a számlázási és könyvelési adminisztráció automatizált továbbítása – a vevő neve, e-mail címe és a számlafájl; (4) Google-fiókos belépés (OAuth): opcionális belépési mód, amelynek során a Google a belépéshez a nevedet és az e-mail címedet adja át.</li>
<li><strong>Meta Platforms Ireland Limited</strong> (Merrion Road, Dublin 4, D04 X2K5, Írország; adattovábbítási jogalap: DPF-tanúsítvány és/vagy SCC) – kizárólag a marketing sütik elfogadása esetén, a Meta Pixel általi konverziómérés.</li>
</ol>`;
const LEGAL_TEXTS = {
  terms: ['Általános Szerződési Feltételek (ÁSZF)', `
<h3>1. A Szolgáltató adatai</h3>
<ul>
<li>Szolgáltató neve: {{COMPANY_NAME}}</li>
<li>Székhely: {{COMPANY_ADDRESS}}</li>
<li>{{COMPANY_REG}}</li>
<li>Adószám: {{COMPANY_TAX_ID}}</li>
<li>Ügyfélszolgálati e-mail: {{SUPPORT_EMAIL}}</li>
<li>Tárhelyszolgáltató: Nethely Kft. (1115 Budapest, Halmi utca 29., e-mail: info@nethely.hu)</li>
</ul>
<p>A szolgáltatás nyújtásában közreműködő további partnerek (tárhely, adatbázis, fizetés, számlázás, mesterséges intelligencia, robotvédelem) az <strong>Impresszum és partnerek</strong> oldalon, illetve az Adatkezelési Tájékoztatóban szerepelnek.</p>
<h3>2. A szolgáltatás jellege</h3>
<p>Az OviTervező (ovitervezo.hu) webes, mesterséges intelligenciával támogatott digitális pedagógiai tervezőszoftver, amely óvodapedagógusok számára nyújt segítséget napi és heti foglalkozástervezetek, tematikus vázlatok összeállításához. A szoftver által előállított dokumentumok (.docx és .pdf formátumban) pedagógiai segédanyagnak, ötlettárnak, szakmai kiindulópontnak minősülnek, és nem váltják ki a pedagógus szakmai felelősségét. A tartalom helyi sajátosságokhoz, csoportigényekhez és a hatályos óvodapedagógiai előírásokhoz történő végső igazítása, szakmai felülvizsgálata és az elektronikus naplóba történő beillesztése kizárólag a Felhasználó (pedagógus) felelőssége.</p>
<p>Az űrlap témamezőibe személyes adat (pl. gyermek neve, sajátos nevelési igényének személyhez köthető részletei) nem adható meg, kizárólag általános pedagógiai célok és témák.</p>
<h3>3. Megrendelés, árak és fizetés</h3>
<ul>
<li>1 db Napi tervezet: {{PRICE_DAILY}} (bruttó)</li>
<li>1 db Heti összesítő: {{PRICE_WEEKLY_SUMMARY}} (bruttó)</li>
<li>1 db Teljes heti csomag (heti összesítő + 1–5 kidolgozott napi tervezet): a heti összesítő alapára ({{PRICE_WEEKLY_SUMMARY}}) + a kiválasztott napok száma × {{PRICE_WEEKLY_EXTRA_DAY}} / nap (bruttó)</li>
<li>1 db Oktatási célú tervezet: napi foglalkozásterv {{PRICE_ACADEMIC_DAILY}}, heti tematikus terv {{PRICE_ACADEMIC_WEEKLY}} (bruttó)</li>
</ul>
<p>{{VAT_NOTE}}</p>
<p>A szolgáltatás igénybevétele egyszeri díjas. Nem minősül előfizetésnek, a megadott bankkártyát a Szolgáltató a jövőben semmilyen automatikus vagy ismétlődő díjjal nem terheli meg.</p>
<p>A fizetés a Barion Payment Zrt. biztonságos, PCI-DSS minősítésű felületén történik bankkártyával (vagy Barion-egyenleggel). A Szolgáltató bankkártyaadatokat nem kezel és nem tárol.</p>
<p>A Szolgáltató a vásárlásról a Számlázz.hu rendszerén keresztül <strong>papíralapú számlának minősülő számlát</strong> állít ki, amelyet <strong>PDF formátumban, e-mailben</strong> továbbít a Vevő részére. A számla nem minősül (nem minősített időbélyeggel ellátott) elektronikus számlának (e-számlának). Szervezet (óvoda, alapítvány, vállalkozás) nevére történő számlázáshoz a fizetéskor megadható az adószám; a számlázási adatok utólagos módosítására a számla kiállítása után csak jogszabályi keretek között (érvénytelenítés és új számla) van lehetőség.</p>
<h3>4. Teljesítés és az elállási jog kizárása</h3>
<p>A teljesítés a sikeres bankkártyás fizetést követően azonnal megtörténik: a rendszer a tervezetet a böngészőben letölthetővé teszi, valamint ezzel párhuzamosan elektronikus levélben (Word és PDF melléklettel) elküldi a Felhasználó által megadott e-mail címre. Közösségi alkalmazások (pl. Facebook, Messenger, Instagram) beépített böngészőjében a letöltés korlátozott lehet; ilyenkor a Felhasználó külső böngészőt használhat, a tervezet e-mailben mindenképp megérkezik.</p>
<p>A fogyasztó és a vállalkozás közötti szerződések részletes szabályairól szóló 45/2014. (II. 26.) Korm. rendelet 29. § (1) bekezdés m) pontja alapján a fogyasztót nem illeti meg a 14 napos indokolás nélküli elállási jog olyan, nem tárgyi adathordozón nyújtott digitális adattartalom esetén, amelynek teljesítése a fogyasztó előzetes, kifejezett beleegyezésével és tudomásul vételével megkezdődött, mielőtt az elállási határidő lejárt volna.</p>
<p>A fizetés megkezdése előtt a Felhasználónak <strong>kötelező jelölőnégyzettel</strong> kifejezetten nyilatkoznia kell arról, hogy (1) elfogadja jelen ÁSZF-et és megismerte az Adatkezelési tájékoztatót, valamint (2) kifejezetten kéri a szerződés azonnali teljesítését (a digitális adattartalom azonnali hozzáférhetővé tételét), és tudomásul veszi, hogy a teljesítés megkezdésével elveszíti a 14 napos elállási jogát. E nyilatkozatok nélkül a fizetés nem indítható. A nyilatkozatok megtörténtét a Szolgáltató bizonyítási célból rögzíti: az elfogadás időpontját (UTC időbélyeg, külön az ÁSZF-elfogadásét és az elállási jogról való lemondásét) és az elfogadott jogi szövegek verzióját a megrendelés adatai között tárolja, továbbá a nyilatkozatról a vásárlásról küldött visszaigazoló e-mailben tartós adathordozón is megerősítést küld. A Szolgáltató a teljesítést (a tervezet hozzáférhetővé tételét, valamint e-mailben történő kézbesítését) a sikeres fizetést követően azonnal megkezdi.</p>
<h3>5. Szellemi tulajdon és felhasználási jogok</h3>
<p>Az OviTervező weboldal felülete, forráskódja, grafikai elemei és adatbázisai a Szolgáltató kizárólagos szellemi tulajdonát képezik. A megvásárolt tervezetek tekintetében a Szolgáltató nem kizárólagos, határozatlan idejű felhasználási jogot biztosít a vásárlónak saját, illetve intézményi pedagógiai munkájához (szabadon módosítható, kinyomtatható, beilleszthető az óvodai naplóba). A megvásárolt anyagok és a szoftver viszonteladása, nyilvános kereskedelmi terjesztése vagy tömeges továbbértékesítése szigorúan tilos.</p>
<h3>6. Szavatosság és felelősségkorlátozás</h3>
<ul>
<li>A Szolgáltató a szoftver technikai működéséért és a dokumentumok (.docx, .pdf) letölthetőségéért felel. Hibás teljesítés (pl. kézbesítetlen e-mail, sérült fájl) esetén a Felhasználó az {{SUPPORT_EMAIL}} címen kérheti az anyag díjmentes újraküldését vagy javítását. A fogyasztót a Polgári Törvénykönyv (Ptk.) és a digitális adattartalom-szolgáltatásra vonatkozó szerződésekről szóló 373/2021. (VI. 30.) Korm. rendelet szerinti, <strong>2 éves kellékszavatossági (jogszavatossági) jogok</strong> illetik meg a digitális tartalom tekintetében: kijavítást vagy kicserélést kérhet, ennek teljesíthetetlensége esetén árleszállítást, illetve a szerződéstől való elállást.</li>
<li>A Szolgáltató nem vállal felelősséget a generált pedagógiai tartalom maradéktalan szakmai tévedésmentességéért, intézményi ellenőrzéseken való megfelelőségéért vagy az internetszolgáltatásból eredő külső kiesésekért. Ez a korlátozás a fogyasztó jogszabályból eredő jogait nem érinti.</li>
</ul>
<h3>7. Panaszkezelés és jogérvényesítés</h3>
<ul>
<li>Panaszaival a Felhasználó az {{SUPPORT_EMAIL}} e-mail címen élhet. A Szolgáltató a beérkezett panaszokat 30 napon belül érdemben kivizsgálja és megválaszolja.</li>
<li>Fogyasztói jogvita esetén a Felhasználó jogosult a lakóhelye vagy a Szolgáltató székhelye szerinti Békéltető Testülethez fordulni: Győr-Moson-Sopron Vármegyei Békéltető Testület, 9021 Győr, Szent István út 10/a., e-mail: bekelteto.testulet@gymsmkik.hu</li>
<li>Az Európai Bizottság online vitarendezési (ODR) platformja 2025. július 20-án megszűnt, ezért arra a Szolgáltató nem hivatkozik; a fogyasztói jogviták a békéltető testület előtt, illetve bíróságon rendezhetők.</li>
<li>Fogyasztóvédelmi hatósági eljárást a Felhasználó a lakóhelye szerint illetékes kormányhivatalnál kezdeményezhet (a hatóságok elérhetősége: <a href="https://www.kormanyhivatal.hu" target="_blank" rel="noopener">kormanyhivatal.hu</a>); a békéltető testületek listája: <a href="https://www.bekeltet.hu" target="_blank" rel="noopener">bekeltet.hu</a>. A békéltető testületi eljárásban a Szolgáltatót együttműködési kötelezettség terheli.</li>
</ul>
<h3>8. EU AI Act átláthatóság / mesterséges intelligencia</h3>
<ul>
<li>A tervezetek előállításához a Szolgáltató a Google Gemini nagy nyelvi modelljét (mesterséges intelligencia) használja; a Felhasználó tehát MI által generált tartalommal találkozik.</li>
<li>Az MI-kimenet pontatlanságokat, tárgyi tévedéseket vagy a valóságban nem létező állításokat („hallucináció”) tartalmazhat.</li>
<li>A generált dokumentum nem hatósági, minisztériumi vagy egyéb hivatalos dokumentum, és nem minősül hivatalos állásfoglalásnak.</li>
<li>A dokumentum felhasználása előtt a pedagógus kötelező szakmai felülvizsgálata és jóváhagyása szükséges; a felhasználásért a Felhasználó felel.</li>
<li>A szabad szöveges mezőkbe (téma, kerülendő elemek, eszközök, egyéb megjegyzés) gyermekek személyes adatai nem írhatók, így azok az MI-nek sem kerülnek átadásra.</li>
</ul>`],
  privacy: ['Adatkezelési Tájékoztató (GDPR)', `
<h3>1. Az Adatkezelő adatai</h3>
<ul>
<li>Adatkezelő: {{COMPANY_NAME}}</li>
<li>Székhely: {{COMPANY_ADDRESS}}</li>
<li>{{COMPANY_REG}}</li>
<li>Adószám: {{COMPANY_TAX_ID}}</li>
<li>Kapcsolattartási e-mail: {{SUPPORT_EMAIL}}</li>
</ul>
<h3>2. A kezelt adatok köre, célja és jogalapja</h3>
<p><strong>a) Számlázási és kapcsolattartási adatok</strong></p>
<ul>
<li>Kezelt adatok: a vevő neve, számlázási címe (irányítószám, város, utca, házszám), e-mail címe, a tranzakció összege és dátuma, valamint a tervezet témájának címe.</li>
<li>Cél: a vásárlási tranzakció lebonyolítása, a megvásárolt anyagok e-mailben történő kézbesítése, jogszabályban előírt számla kiállítása (PDF formátumban, e-mailben).</li>
<li>Jogalap: a szerződés teljesítése (GDPR 6. cikk (1) bek. b) pont), valamint a számvitelről szóló 2000. évi C. törvény 169. § (2) bekezdése szerinti jogi kötelezettség teljesítése (GDPR 6. cikk (1) bek. c) pont).</li>
<li>Megőrzési idő: a számviteli bizonylatokat a törvényi előírásnak megfelelően 8 évig köteles megőrizni az Adatkezelő.</li>
</ul>
<p><strong>b) Tervezési és csoportadatok</strong></p>
<ul>
<li>Kezelt adatok: az űrlapon megadott általános adatok (korcsoport, heti téma, tevékenységi terület, célok).</li>
<li>Kérjük, hogy az űrlap kitöltésekor GYERMEKEK SZEMÉLYES ADATAIT (név, születési idő, sajátos nevelési igény személyhez köthető adatai) SZIGORÚAN NE ADD MEG!</li>
<li>A megadott tervezési paraméterek a dokumentum előállításához a Google Gemini szolgáltatásnak kerülnek továbbításra. Az Adatkezelő ezeket nem rendeli profilba gyermekekhez vagy pedagógusokhoz, és nem archiválja személyazonosításra alkalmas módon; a vásárlás nyilvántartásában csak a tervezet témájának címe szerepel.</li>
</ul>
<p><strong>c) Technikai adatok</strong></p>
<ul>
<li>A helyi beállítások (pl. világos/sötét mód, az űrlap ideiglenes állapota) a böngésző saját helyi tárhelyén (localStorage) tárolódnak, ezekhez az Adatkezelő szervere nem fér hozzá.</li>
<li>Az oldal a Barion Base Pixelt használja csalásmegelőzési (fraud prevention) célból, a Barion Payment Zrt. előírásainak megfelelően. A pixel a böngésző és az eszköz technikai adatait (pl. IP-cím, böngészőazonosító) továbbítja a Barion Payment Zrt.-nek, kizárólag a fizetések biztonságos lebonyolítása és a visszaélések kiszűrése érdekében; marketing célra nem használjuk. Jogalap: jogos érdek (GDPR 6. cikk (1) bek. f) pont), a fizetési csalások megelőzése.</li>
<li>A Teljes (Full) Barion Pixel a fizetési folyamat e-kereskedelmi eseményeit (tervezet megtekintése, csomag kosárba helyezése, fizetés indítása, sikeres vásárlás) csak a <strong>marketing sütik elfogadása</strong> esetén küldi a Barion Payment Zrt.-nek a csomag nevével, azonosítójával és árával; a megadott név, e-mail cím és számlázási adat nem kerül továbbításra. Jogalap: önkéntes hozzájárulás (GDPR 6. cikk (1) bek. a) pont), amely a „Süti beállítások” gombbal bármikor visszavonható.</li>
<li>A sütikről, a helyi tárhelyről és a hozzájárulás kezeléséről a 7. pont ad részletes tájékoztatást.</li>
</ul>
<p><strong>d) Hírlevél (önkéntes hozzájárulás)</strong></p>
<ul>
<li>Kezelt adatok: e-mail cím, a feliratkozás ténye és időpontja, a leiratkozás időpontja. Cél: pedagógiai tippek, újdonságok és ajánlatok küldése. Jogalap: a Felhasználó önkéntes hozzájárulása (GDPR 6. cikk (1) bek. a) pont; Grt. 6. §), amelyet a fizetéskor vagy a profilban jelölőnégyzettel adhat meg; a hozzájárulás a fizetésnek nem feltétele.</li>
<li>Leiratkozás bármikor: minden levél alján található linkkel, a levelezőprogram „Leiratkozás” funkciójával (List-Unsubscribe), vagy az {{SUPPORT_EMAIL}} címen. Leiratkozás után a hírlevélküldés megszűnik; a rekord a leiratkozás tényének igazolására megmarad.</li>
</ul>
<p><strong>e) Opcionális felhasználói fiók</strong></p>
<ul>
<li>A fiók létrehozása nem kötelező, az OviTervező regisztráció nélkül is használható. Regisztrációkor és belépéskor az e-mail cím és a jelszó (kizárólag titkosított lenyomat formájában) a Supabase, Inc. hitelesítési szolgáltatásához kerül.</li>
<li>Kezelt adatok: e-mail cím, a fiókhoz kötött tervezetek (az űrlap általános adatai és a generált dokumentum). Cél: a tervezetek felhős mentése és több eszközről való elérése. Jogalap: a Felhasználó hozzájárulása és a szerződés teljesítése (GDPR 6. cikk (1) bek. a) és b) pont).</li>
<li>A fiók és a hozzá kötött tervezetek törlését az {{SUPPORT_EMAIL}} címen kérheted.</li>
</ul>
<h3>3. Bankkártyás fizetés</h3>
<p>A bankkártyás fizetést a Barion Payment Zrt. (Magyarország) fizetési szolgáltató kezeli. A bankkártya érzékeny adataihoz (kártyaszám, lejárati idő, CVC kód) a {{COMPANY_NAME}} és az OviTervező szerverei semmilyen formában nem férnek hozzá, azokat nem ismerik és nem tárolják.</p>
<h3>4. Címzettek és adatfeldolgozók köre</h3>
<p>Az adatkezelés során az Adatkezelő az alábbi technológiai partnereket veszi igénybe adatfeldolgozóként (az USA-ba történő adattovábbítás az Európai Bizottság megfelelőségi határozata (EU–US Data Privacy Framework, DPF-tanúsítvány) és/vagy általános szerződési feltételek (SCC) alapján történik a Render, a Cloudflare, a Supabase, a Google és a Meta esetében):</p>
${PROCESSORS_LIST}
<h3>5. Az érintettek jogai</h3>
<p>Kérheted az Adatkezelőtől a rád vonatkozó személyes adatokhoz való hozzáférést, azok helyesbítését, törlését (kivéve a számviteli törvény által kötelezően előírt 8 éves számlaadatokat), illetve az adatkezelés korlátozását. Kérelmet az {{SUPPORT_EMAIL}} címre küldhetsz.</p>
<ul>
<li><strong>Adathordozhatóság (GDPR 20. cikk):</strong> kérheted a rád vonatkozó, általad megadott adatok géppel olvasható formában történő kiadását. Önkiszolgáló exportfunkciót jelenleg nem biztosítunk, ezért a kérelmet e-mailben teljesítjük, legkésőbb 30 napon belül.</li>
<li><strong>Tiltakozás (GDPR 21. cikk):</strong> a jogos érdeken alapuló adatkezelés (pl. csalásmegelőzés, szolgáltatásvédelem) ellen indokolt kérelemmel tiltakozhatsz.</li>
<li><strong>Hozzájárulás visszavonása:</strong> az önkéntes hozzájáruláson alapuló adatkezelések (süti-hozzájárulás, hírlevél) esetén a hozzájárulást bármikor visszavonhatod (Süti beállítások gomb, hírlevél leiratkozás), ez nem érinti a visszavonás előtti adatkezelés jogszerűségét.</li>
<li><strong>Fiók törlése (önkiszolgáló):</strong> a Profil oldalon a <strong>„Fiók törlése”</strong> gombbal a fiókod azonnal megszűnik. A fiókadatokat és a tervezeteidet a rendszer 30 napig archívumban őrzi a helyreállítás lehetőségéért, majd véglegesen törli. A számviteli törvény szerint kötelezően megőrzendő számlaadatok (rendelések, számlák) ez alól kivételt képeznek: ezeket 8 évig őrizzük, majd anonimizáljuk.</li>
</ul>
<h3>6. Jogorvoslati lehetőségek</h3>
<p>Ha megítélésed szerint személyes adataid kezelése sérti a hatályos adatvédelmi jogszabályokat, panasszal fordulhatsz a felügyeleti hatósághoz:</p>
<ul>
<li>Nemzeti Adatvédelmi és Információszabadság Hatóság (NAIH)</li>
<li>Székhely: 1055 Budapest, Falk Miksa utca 9-11.</li>
<li>Postacím: 1363 Budapest, Pf. 9.</li>
<li>E-mail: ugyfelszolgalat@naih.hu</li>
<li>Weboldal: <a href="https://naih.hu" target="_blank" rel="noopener">naih.hu</a></li>
</ul>
<p>Jogaidat bírósági úton (a lakóhelyed szerinti törvényszék előtt) is érvényesítheted.</p>
<h3>7. Sütik és helyi tárhely (cookie-tájékoztató)</h3>
<p>Az első látogatáskor megjelenő sávban dönthetsz arról, hogy az elengedhetetlen sütiken kívül engedélyezed-e a statisztikai és a marketing sütiket. A három lehetőség (Összes elfogadása, Csak a szükségesek, Beállítások) egyenrangú. A döntésedet bármikor megváltoztathatod, illetve a hozzájárulást visszavonhatod az oldalak alján található <strong>„Süti beállítások”</strong> gombbal; visszavonáskor a már elhelyezett statisztikai és marketing sütiket töröljük. A hozzájárulás visszavonása nem érinti a visszavonás előtti adatkezelés jogszerűségét. A hozzájárulás-nyilatkozatot szolgáltatásunk a böngésződ helyi tárhelyén (<code>ovi_cookie_consent</code>) őrzi, a tájékoztató módosulásakor újra rákérdezünk.</p>
<div class="legal-table-wrap"><table class="legal-table">
<thead><tr><th>Név / szolgáltató</th><th>Cél</th><th>Jogalap</th><th>Megőrzési idő</th></tr></thead>
<tbody>
<tr class="legal-table-group"><th colspan="4">Elengedhetetlen (mindig aktív)</th></tr>
<tr><td>Bejelentkezési munkamenet (Supabase, helyi tárhely: <code>sb-…-auth-token</code>)</td><td>Opcionális felhasználói fiók, belépve maradás</td><td>Szerződés teljesítése (GDPR 6. cikk (1) bek. b) pont)</td><td>A munkamenet lejáratáig vagy kijelentkezésig</td></tr>
<tr><td><code>ovi_cookie_consent</code> (helyi tárhely)</td><td>A süti-hozzájárulás döntésének megőrzése</td><td>Jogi kötelezettség és jogos érdek (GDPR 6. cikk (1) bek. c) és f) pont)</td><td>365 nap a döntés időpontjától, vagy a tájékoztató módosulásáig</td></tr>
<tr><td>Cloudflare Turnstile sütik, pl. <code>cf_clearance</code> (Cloudflare, Inc.)</td><td>Robotvédelem a tervezet generálásakor</td><td>Jogos érdek (GDPR 6. cikk (1) bek. f) pont) – a szolgáltatás védelme</td><td>Munkamenet, illetve a szolgáltató által megadott rövid idő (a <code>cf_clearance</code> jellemzően legfeljebb 1 év)</td></tr>
<tr><td>Barion alap csalásmegelőzési Pixel, pl. <code>ba_vid</code> (Barion Payment Zrt.)</td><td>Fizetési csalások megelőzése a bankkártyás fizetés biztonsága érdekében</td><td>Jogos érdek (GDPR 6. cikk (1) bek. f) pont)</td><td>A Barion Payment Zrt. tájékoztatója szerint, legfeljebb 1 év</td></tr>
<tr><td>Fizetés- és vásárlás-azonosítók (helyi tárhely): <code>ovi_tracked_purchases</code>, <code>oviKretaBarionPurchases</code>, <code>oviKretaPaidSessions</code>, <code>oviKretaUnlocked</code>, <code>oviKretaPendingCheckout</code></td><td>A fizetés visszatérésének kezelése, a megvásárolt tervezet feloldása, a vásárlás-események kétszeri elküldésének megakadályozása; a szerverhez csak a fizetés ellenőrzéséhez szükséges azonosító jut el</td><td>Szerződés teljesítése és jogos érdek (GDPR 6. cikk (1) bek. b) és f) pont)</td><td>A böngésző adatainak törléséig</td></tr>
<tr><td>Munkamenet- és tervezőkulcsok (helyi tárhely): <code>oviKretaTheme</code>, <code>oviKretaDraft</code>, <code>oviKretaProfile</code>, <code>oviKretaPlansHistory</code>, <code>oviKreta_dailyCount</code></td><td>Világos/sötét mód, az űrlap ideiglenes vázlata, a tervező profilbeállításai, a korábbi tervek listája, a napi generálási számláló; a szerverhez nem jutnak el</td><td>Szerződés teljesítése és jogos érdek (GDPR 6. cikk (1) bek. b) és f) pont)</td><td>A böngésző adatainak törléséig (a napi számláló a nap végéig érvényes)</td></tr>
<tr><td>Űrlapvázlat, profil és téma (helyi tárhely)</td><td>Az űrlap ideiglenes állapota, világos/sötét mód, a tervező beállításai; a szerverhez nem jutnak el</td><td>Szerződés teljesítése és jogos érdek (GDPR 6. cikk (1) bek. b) és f) pont)</td><td>A böngésző adatainak törléséig</td></tr>
<tr class="legal-table-group"><th colspan="4">Statisztikai és teljesítmény (hozzájárulással)</th></tr>
<tr><td><code>ovi_analytics_sid</code> (munkamenet-tárhely)</td><td>Névtelen, véletlen munkamenet-azonosító a belső látogatói útvonal és lemorzsolódás elemzéséhez; IP-címet és ujjlenyomatot nem tárolunk</td><td>Önkéntes hozzájárulás (GDPR 6. cikk (1) bek. a) pont)</td><td>A böngészőlap bezárásáig</td></tr>
<tr><td><code>_ga</code>, <code>_ga_*</code> (Google Analytics 4, Google Ireland Limited)</td><td>Látogatottsági statisztika, az oldal használatának megértése</td><td>Önkéntes hozzájárulás (GDPR 6. cikk (1) bek. a) pont)</td><td>Legfeljebb 13 hónap</td></tr>
<tr class="legal-table-group"><th colspan="4">Marketing (hozzájárulással)</th></tr>
<tr><td><code>_fbp</code>, <code>_fbc</code> (Meta Pixel, Meta Platforms Ireland Limited)</td><td>Konverziómérés (megtekintés, fizetés indítása, vásárlás)</td><td>Önkéntes hozzájárulás (GDPR 6. cikk (1) bek. a) pont)</td><td>Legfeljebb 90 nap</td></tr>
<tr><td>Barion marketing események (Barion Payment Zrt.)</td><td>E-kereskedelmi események (tervezet megtekintése, kosár, fizetés indítása, vásárlás) továbbítása</td><td>Önkéntes hozzájárulás (GDPR 6. cikk (1) bek. a) pont)</td><td>A Barion Payment Zrt. tájékoztatója szerint</td></tr>
</tbody></table></div>
<p>A statisztikai és marketing célú adatkezelések kizárólag a hozzájárulásod után indulnak el; ennek hiányában sem a Google Analytics, sem a Meta Pixel szkriptje nem töltődik be, és a belső elemzés sem küld munkamenet-azonosítót.</p>
<h3>8. Adatcsoportok és megőrzési idők</h3>
<div class="legal-table-wrap"><table class="legal-table">
<thead><tr><th>Adatcsoport</th><th>Mit tárolunk</th><th>Megőrzési idő</th></tr></thead>
<tbody>
<tr><td>Felhasználói fiók (profiles)</td><td>E-mail cím, profilbeállítások, számlázási alapadatok, a fiókhoz kötött tervezetek</td><td>A fiók törléséig</td></tr>
<tr><td>Törölt fiókok archívuma (deleted_accounts_archive)</td><td>A törölt fiók helyreállításához szükséges adatok</td><td>30 nap, utána végleges törlés</td></tr>
<tr><td>Vendég tervezetek (documents)</td><td>A fiók nélkül generált tervezetek</td><td>30 nap (a megvásárolt, rendeléshez kötött tervezet a rendelés megőrzési idejéig marad letölthető)</td></tr>
<tr><td>Rendelések és számlák (orders)</td><td>Név, számlázási adatok, e-mail cím, összeg, számlaszám, az ÁSZF-elfogadás és az elállási jogról való lemondás időpontja és verziója</td><td>8 év (Szt. 169. §), utána a személyes adatok anonimizálása</td></tr>
<tr><td>Hírlevél és vendég hírlevél-feliratkozók (newsletter, newsletter_guests)</td><td>E-mail cím, a feliratkozás és leiratkozás ténye és időpontja</td><td>A leiratkozásig (a leiratkozás tényét igazolásul megőrizzük)</td></tr>
<tr><td>Értékelések (reviews)</td><td>Az értékelés szövege, név (ha megadod), e-mail cím</td><td>A visszavonásig</td></tr>
<tr><td>Rendszernapló (system_logs), beleértve a hozzájárulás-naplót (IP-cím, böngészőazonosító)</td><td>Technikai események, hibák, a vásárlási hozzájárulások igazolása</td><td>90 nap</td></tr>
<tr><td>Belső elemzési események (analytics_events)</td><td>Névtelen munkamenet-azonosítóval összekötött oldalmegtekintések és funkcióhasználat (csak hozzájárulással)</td><td>14 hónap</td></tr>
</tbody></table></div>`],
  imprint: ['Impresszum és partnerek', `
<h3>Szolgáltató (üzemeltető)</h3>
<ul>
<li>Név: {{COMPANY_NAME}}</li>
<li>Székhely: {{COMPANY_ADDRESS}}</li>
<li>{{COMPANY_REG}}</li>
<li>Adószám: {{COMPANY_TAX_ID}}</li>
{{COMPANY_AUTHORITY_LINES}}<li>Kapcsolat (kizárólag e-mailben): {{SUPPORT_EMAIL}}</li>
<li>Weboldal: ovitervezo.hu</li>
</ul>
<p>{{VAT_NOTE}}</p>
<h3>Tárhelyszolgáltató és adatfeldolgozók</h3>
${PROCESSORS_LIST}
<h3>Szakmai és AI-felelősségkizárás</h3>
<p>Az OviTervező által előállított tervezetek mesterséges intelligencia által támogatott pedagógiai segédanyagok és javaslatok. A tartalom szakmai ellenőrzése, a helyi Pedagógiai Programhoz és a csoport igényeihez történő igazítása, valamint a hivatalos dokumentációba való beillesztése a felhasználó (pedagógus) felelőssége.</p>
<h3>Fogyasztói jogérvényesítés</h3>
<p>Panasz: {{SUPPORT_EMAIL}}. Békéltető testület: Győr-Moson-Sopron Vármegyei Békéltető Testület, 9021 Győr, Szent István út 10/a., bekelteto.testulet@gymsmkik.hu. Az EU ODR platformja 2025. július 20-án megszűnt.</p>`],
  billing: ['Fizetési és Számlázási Tájékoztató', `
<h3>1. Fizetési mód: biztonságos bankkártyás fizetés</h3>
<p>A fizetés a Barion Payment Zrt. titkosított, PCI-DSS minősítésű rendszerén keresztül történik.</p>
<ul>
<li>A fizetéshez nincs szükség külön regisztrációra vagy fióknyitásra.</li>
<li>A kártyaadatok (kártyaszám, lejárati dátum, CVC/CVV kód) megadása közvetlenül a Barion védett szerverein történik.</li>
<li>Az OviTervező weboldal és a {{COMPANY_NAME}} a bankkártyaadatokat nem látja, nem naplózza és nem tárolja.</li>
</ul>
<h3>2. Csomagok és díjszabás</h3>
<ul>
<li>Napi tervezet: {{PRICE_DAILY}} (bruttó)</li>
<li>Heti összesítő: {{PRICE_WEEKLY_SUMMARY}} (bruttó)</li>
<li>Teljes heti csomag (heti összesítő + 1–5 kidolgozott napi tervezet): {{PRICE_WEEKLY_SUMMARY}} alapár + a kiválasztott napok száma × {{PRICE_WEEKLY_EXTRA_DAY}} / nap (bruttó)</li>
<li>Oktatási célú tervezet: napi foglalkozásterv {{PRICE_ACADEMIC_DAILY}}, heti tematikus terv {{PRICE_ACADEMIC_WEEKLY}} (bruttó)</li>
</ul>
<p>Minden vásárlás egyszeri díjfizetést jelent. Az OviTervezőnél nincs havidíj, nincs előfizetés és nincs automatikus megújuló terhelés. Pontosan és kizárólag azt az összeget vonjuk le, amelyet az adott tervezet kiválasztásakor jóváhagysz.</p>
<h3>3. Számlázás és bizonylatkiállítás</h3>
<ul>
<li>A számlát a {{COMPANY_NAME}} állítja ki a jogszabályoknak megfelelően a Számlázz.hu (KBOSS.hu Kft.) rendszerén keresztül.</li>
<li>A fizetés jóváhagyását követően a rendszer azonnal kiállítja a számlát. A számla papíralapú számlának minősül, PDF formátumban, e-mailben kerül kézbesítésre; nem minősített időbélyeggel ellátott elektronikus számla (e-számla).</li>
<li>Szervezet (óvoda, alapítvány, cég) nevére történő számlázáshoz a fizetéskor megadható az adószám (8 jegyű törzsszám vagy teljes adószám, pl. 12345678-1-23), amely a számlára kerül.</li>
<li>A számla PDF formátumban automatikusan megérkezik a vásárláskor megadott e-mail címedre, a megrendelt tervezet Word és PDF fájljaival együtt.</li>
<li>Kérjük, fizetéskor ügyelj a számlázási adatok és az e-mail cím pontos megadására, mert a számla kiállítása teljesen automatizált.</li>
</ul>
<h3>4. Kérdés, számlamódosítás, segítségnyújtás</h3>
<p>Ha a fizetéssel vagy a kiállított számlával kapcsolatban kérdésed van, fordulj az ügyfélszolgálatunkhoz: {{SUPPORT_EMAIL}}</p>`]
};

function applyTheme(theme, persist = true) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  const toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.textContent = isDark ? 'Világos mód' : 'Sötét mód';
    toggle.setAttribute('aria-pressed', String(isDark));
  }
  if (persist) {
    try { localStorage.setItem('oviKretaTheme', isDark ? 'dark' : 'light'); } catch (_error) {}
  }
}

function siteEscapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModals() { document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open')); }

// A config.js company objektuma a kezdőérték, a /api/config (loadRuntimeConfig) az igazságforrás; hiányzó mezőkre az egyéni vállalkozói tartalék lép.
function getCompany() {
  const configured = window.APP_CONFIG?.company || {};
  const company = { ...DEFAULT_COMPANY, email: DEFAULT_SUPPORT_EMAIL };
  for (const [key, value] of Object.entries(configured)) if (typeof value === 'string') company[key] = value;
  return company;
}

function siteApiBaseUrl() {
  const configured = String(window.APP_CONFIG?.apiBaseUrl || '').trim().replace(/\/+$/, '');
  if (configured === 'same-origin') return window.location.origin;
  if (configured) return configured;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || !host ? 'http://localhost:4000' : '';
}

// Az aktív fizetési szolgáltató; amíg a /api/config nem érkezett meg, a Barion az alapértelmezés.
function activePaymentProvider() {
  return window.APP_CONFIG?.paymentProvider === 'stripe' ? 'stripe' : 'barion';
}

// A /api/config egyszer töltődik be oldalanként (az Admin Központban állított cégprofil és fizetési szolgáltató ezen át ér el a böngészőig).
// Hiba esetén a config.js kezdőértékei maradnak, a hiba pedig a konzolban látszik.
function loadRuntimeConfig() {
  if (!window.__runtimeConfigPromise) {
    window.__runtimeConfigPromise = (async () => {
      try {
        const response = await fetch(`${siteApiBaseUrl()}/api/config`, { cache: 'no-store' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || `HTTP ${response.status}`);
        const config = window.APP_CONFIG = window.APP_CONFIG || {};
        if (data.company && typeof data.company === 'object') config.company = { ...(config.company || {}), ...data.company };
        config.paymentProvider = data.paymentProvider === 'stripe' ? 'stripe' : 'barion';
        config.barionPixelId = String(data.barionPixelId || '');
        if (data.tracking_config && typeof data.tracking_config === 'object') config.trackingConfig = { ...data.tracking_config };
        if (data.pricing && window.OviPricing && !window.OviPricing.setPricing(data.pricing)) console.error('A /api/config árai hiányosak vagy érvénytelenek:', data.pricing);
        if (data.pricing && typeof data.pricing === 'object') config.pricing = { ...data.pricing };
        if (typeof data.consent_version === 'string' && data.consent_version) {
          config.consentVersion = data.consent_version;
          window.__oviConsentVersion = data.consent_version;
          if (window.OviConsent?.setVersion) window.OviConsent.setVersion(data.consent_version);
        }
        if (data.announcement_bar && typeof data.announcement_bar === 'object') config.announcementBar = { enabled: data.announcement_bar.enabled === true, text: String(data.announcement_bar.text || '') };
        if (data.stripePublishableKey !== undefined) config.stripePublishableKey = data.stripePublishableKey;
        if (data.stripeTestMode !== undefined && config.company) config.company.stripeTestMode = data.stripeTestMode;
      } catch (error) {
        console.error('A /api/config nem tölthető be, a config.js kezdőértékei maradnak:', error.message);
      }
      return window.APP_CONFIG || {};
    })();
  }
  return window.__runtimeConfigPromise;
}

function renderFooterCompany() {
  const company = getCompany();
  const fill = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  fill('footerCompanyName', company.name);
  fill('footerTaxId', company.taxId);
  fill('footerRegLabel', company.regLabel);
  fill('footerRegNo', company.regNo);
  fill('footerAddress', company.address);
  fill('footerCourt', company.court);
  const courtRow = document.getElementById('footerCourtRow');
  if (courtRow) courtRow.hidden = !company.court;
  const mail = document.getElementById('footerEmail');
  if (mail) { mail.textContent = company.email; mail.href = `mailto:${company.email}`; }
}

// Stripe módban a Barion jelzései (logócsík, trust badge, fizetés gomb) teljesen rejtettek, helyettük a kártyás Stripe-jelvény látszik; Barion módban fordítva.
function applyPaymentProvider() {
  const isBarion = activePaymentProvider() === 'barion';
  document.querySelectorAll('[data-barion-strip], [data-barion-badge], [data-barion-only]').forEach((el) => { el.hidden = !isBarion; });
  document.querySelectorAll('[data-stripe-badge], [data-stripe-only]').forEach((el) => { el.hidden = isBarion; });
  document.dispatchEvent(new CustomEvent('ovi:payment-provider', { detail: { provider: activePaymentProvider() } }));
}

// Főoldali akciós sáv (Admin Központ › Beállítások): csak a <body data-announcement-bar> oldalon, csak bekapcsolva és kitöltött szöveggel; a szöveg textContent-tel kerül ki.
function renderAnnouncementBar() {
  const existing = document.getElementById('announcementBar');
  const bar = window.APP_CONFIG?.announcementBar;
  const text = bar?.enabled === true ? String(bar.text || '').trim() : '';
  if (!document.body.hasAttribute('data-announcement-bar') || !text) {
    existing?.remove();
    return;
  }
  const el = existing || document.createElement('div');
  el.id = 'announcementBar';
  el.className = 'announcement-bar';
  el.setAttribute('role', 'status');
  el.textContent = text;
  if (!existing) document.body.insertBefore(el, document.body.firstChild);
}

// Főoldali ártábla és GYIK: a [data-price] elemek a /api/config árait kapják; a statikus HTML-érték csak a betöltésig látszik.
// data-price="daily|weekly_summary|weekly_extra_day|academic_daily|academic_weekly|weekly_max" (weekly_max = 5 napos csomag ára).
function renderLandingPrices() {
  const pricing = window.OviPricing;
  const nodes = document.querySelectorAll('[data-price]');
  if (!nodes.length) return;
  if (!pricing?.isLoaded()) {
    console.error('A főoldali árak nem frissíthetők: a /api/config árai nem érkeztek meg.');
    return;
  }
  nodes.forEach((node) => {
    const tier = node.dataset.price;
    const value = tier === 'weekly_max' ? pricing.priceFor('weekly_package', 5) : pricing.prices[tier];
    if (value !== undefined) node.textContent = pricing.formatHuf(value);
  });
}

// ---------- Admin által szerkeszthető jogi szövegek (GET /api/public/legal) ----------

const LEGAL_API_KEYS = { terms: 'terms', privacy: 'privacy', imprint: 'impressum', billing: 'payment' };
const LEGAL_DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'TEXTAREA', 'SELECT', 'BUTTON', 'INPUT', 'LINK', 'META', 'BASE', 'TITLE', 'HEAD', 'APPLET', 'FRAME', 'FRAMESET', 'AUDIO', 'VIDEO', 'CANVAS']);
const LEGAL_ALLOWED_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'BR', 'HR', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U', 'A', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DIV', 'SPAN', 'BLOCKQUOTE', 'SMALL']);
const LEGAL_FETCH_TIMEOUT_MS = 4000;

function isSafeLegalHref(value) {
  return /^(https?:|mailto:)/i.test(String(value || '').replace(/[\u0000-\u0020]/g, ''));
}

function isHttpsUrl(value) {
  try { return new URL(String(value || '')).protocol === 'https:'; } catch (_error) { return false; }
}

function cleanLegalNode(source, target) {
  for (const child of Array.from(source.childNodes)) {
    if (child.nodeType === 3) { target.appendChild(document.createTextNode(child.nodeValue)); continue; }
    if (child.nodeType !== 1) continue;
    const tag = child.tagName.toUpperCase();
    if (LEGAL_DROP_TAGS.has(tag)) continue;
    if (!LEGAL_ALLOWED_TAGS.has(tag)) { cleanLegalNode(child, target); continue; }
    const copy = document.createElement(tag.toLowerCase());
    const klass = child.getAttribute('class');
    if (klass && /^[\w\s-]+$/.test(klass)) copy.setAttribute('class', klass);
    if (tag === 'A') {
      const href = child.getAttribute('href');
      if (isSafeLegalHref(href)) copy.setAttribute('href', href.trim());
      if (child.getAttribute('target') === '_blank') copy.setAttribute('target', '_blank');
      copy.setAttribute('rel', 'noopener noreferrer');
    }
    if (tag === 'TD' || tag === 'TH') {
      for (const name of ['colspan', 'rowspan']) {
        const value = child.getAttribute(name);
        if (/^\d{1,2}$/.test(value || '')) copy.setAttribute(name, value);
      }
    }
    cleanLegalNode(child, copy);
    target.appendChild(copy);
  }
}

// Védelem mélységben: a szerver is tisztít, a böngésző a megjelenítés előtt még egyszer, engedélyezőlistás DOM-építéssel (a bemenet soha nem kerül közvetlenül az oldalba).
function sanitizeLegalHtml(html) {
  const parsed = new DOMParser().parseFromString(`<body>${String(html || '')}</body>`, 'text/html');
  const container = document.createElement('div');
  cleanLegalNode(parsed.body, container);
  return container.innerHTML;
}

function loadPublicLegal() {
  if (window.__publicLegalPromise) return window.__publicLegalPromise;
  window.__publicLegal = undefined;
  const fail = (reason) => {
    console.warn(`A jogi szövegek API nem érhető el, a beépített szövegek jelennek meg: ${reason}`);
    window.__publicLegal = null;
    return null;
  };
  if (typeof fetch !== 'function') {
    window.__publicLegalPromise = Promise.resolve(fail('a fetch nem támogatott'));
    return window.__publicLegalPromise;
  }
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), LEGAL_FETCH_TIMEOUT_MS) : null;
  window.__publicLegalPromise = fetch(`${siteApiBaseUrl()}/api/public/legal`, controller ? { signal: controller.signal } : undefined)
    .then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || typeof data.documents !== 'object') throw new Error(data.error || `HTTP ${response.status}`);
      window.__publicLegal = data;
      if (typeof data.consent_version === 'string' && data.consent_version && !window.__oviConsentVersion) {
        window.__oviConsentVersion = data.consent_version;
        if (window.OviConsent?.setVersion) window.OviConsent.setVersion(data.consent_version);
      }
      return data;
    })
    .catch((error) => fail(error.message))
    .finally(() => { if (timer) clearTimeout(timer); });
  return window.__publicLegalPromise;
}

function legalPlaceholderValues() {
  const company = getCompany();
  const reg = `${company.regLabel}: ${company.regNo}${company.court ? ` (${company.court})` : ''}`;
  const pricing = window.OviPricing;
  const configured = window.APP_CONFIG?.pricing;
  const money = (tier) => {
    if (pricing?.prices?.[tier] !== undefined) return pricing.formatHuf(pricing.prices[tier]);
    const value = Number(configured?.[tier]);
    if (Number.isInteger(value) && value >= 0) return `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} Ft`;
    console.warn('A jogi szöveg díjszabása nem tölthető ki: az árak nem érkeztek meg a /api/config végpontról.');
    return 'az aktuális ár a tervezőben látható';
  };
  const priceTokens = { PRICE_DAILY: 'daily', PRICE_WEEKLY_SUMMARY: 'weekly_summary', PRICE_WEEKLY_EXTRA_DAY: 'weekly_extra_day', PRICE_ACADEMIC_DAILY: 'academic_daily', PRICE_ACADEMIC_WEEKLY: 'academic_weekly' };
  const authorityLines = String(company.authority || '').split('\n').map((line) => line.trim()).filter(Boolean);
  return {
    values: {
      SUPPORT_EMAIL: company.email,
      COMPANY_NAME: company.name,
      COMPANY_ADDRESS: company.address,
      COMPANY_TAX_ID: company.taxId,
      COMPANY_REG: reg,
      VAT_NOTE: company.vatNote
    },
    priceTokens,
    money,
    authorityHtml: authorityLines.map((line) => `<li>${siteEscapeHtml(line)}</li>\n`).join('')
  };
}

// A helyőrzők értékei escape-eltek; az ismeretlen helyőrző üres marad, nyers {{...}} nem kerül ki.
function resolveLegalPlaceholders(html) {
  const { values, priceTokens, money, authorityHtml } = legalPlaceholderValues();
  return String(html).replace(/\{\{([A-Z_]+)\}\}/g, (_m, token) => {
    if (token === 'COMPANY_AUTHORITY_LINES') return authorityHtml;
    return siteEscapeHtml(priceTokens[token] ? money(priceTokens[token]) : (values[token] ?? ''));
  });
}

function renderLegalModal(key, data) {
  const [title, items] = LEGAL_TEXTS[key];
  const body = document.getElementById('legalModalBody');
  document.getElementById('legalModalTitle').textContent = title;
  const doc = data?.documents?.[LEGAL_API_KEYS[key]];
  if (doc?.mode === 'custom_html' && typeof doc.html === 'string' && doc.html.trim()) {
    body.innerHTML = sanitizeLegalHtml(resolveLegalPlaceholders(doc.html));
  } else if (doc?.mode === 'iframe_url' && isHttpsUrl(doc.iframe_url)) {
    const frame = document.createElement('iframe');
    frame.className = 'legal-frame';
    frame.src = doc.iframe_url;
    frame.title = title;
    frame.setAttribute('sandbox', 'allow-same-origin allow-popups');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.loading = 'lazy';
    frame.style.cssText = 'width:100%;height:70vh;border:0;';
    const link = document.createElement('a');
    link.href = doc.iframe_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Megnyitás új lapon';
    const note = document.createElement('p');
    note.append(link);
    body.replaceChildren(frame, note);
  } else {
    body.innerHTML = resolveLegalPlaceholders(items);
  }
  openModal('legalModal');
}

// Alapértelmezett mód vagy elérhetetlen API esetén a beépített szöveg jelenik meg; az API-választ oldalanként egyszer kérjük le.
function openLegalModal(key) {
  if (!LEGAL_TEXTS[key]) return Promise.resolve();
  const pending = loadPublicLegal();
  if (window.__publicLegal !== undefined) {
    renderLegalModal(key, window.__publicLegal);
    return Promise.resolve();
  }
  document.getElementById('legalModalTitle').textContent = LEGAL_TEXTS[key][0];
  document.getElementById('legalModalBody').textContent = 'Betöltés…';
  openModal('legalModal');
  return pending.then((data) => renderLegalModal(key, data));
}

// ---------- „Pedagógusok mondták rólunk”: az adatbázisból érkező, jóváhagyott vélemények ----------

const REVIEWS_PER_PAGE = 6;
const REVIEW_AVATAR_CLASSES = 6;

// Monogram a névből: az első és az utolsó név kezdőbetűje („Kovácsné T. Judit” → KJ); egyetlen névnél az első két betű.
function reviewMonogram(name) {
  const base = String(name || '').split(/\s+[–-]\s+|,/)[0];
  const words = base.split(/\s+/).map((word) => word.replace(/[^\p{L}]/gu, '')).filter(Boolean);
  if (!words.length) return 'Ó';
  const letters = words.length === 1 ? Array.from(words[0]).slice(0, 2).join('') : `${Array.from(words[0])[0]}${Array.from(words[words.length - 1])[0]}`;
  return letters.toLocaleUpperCase('hu');
}

// Relatív idő a naptári napok alapján: Ma, Tegnap, X napja, X hete, X hónapja, X éve.
function reviewRelativeTime(iso, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = (value) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const days = Math.max(0, Math.round((day(now) - day(date)) / 86400000));
  if (days === 0) return 'Ma';
  if (days === 1) return 'Tegnap';
  if (days < 7) return `${days} napja`;
  if (days < 30) return `${Math.floor(days / 7)} hete`;
  if (days < 365) return `${Math.floor(days / 30)} hónapja`;
  return `${Math.floor(days / 365)} éve`;
}

function reviewAvatarClass(name) {
  let hash = 0;
  for (const char of String(name || '')) hash = (hash * 31 + char.codePointAt(0)) % 1000;
  return `avatar-${(hash % REVIEW_AVATAR_CLASSES) + 1}`;
}

function buildReviewCard(review, now) {
  const card = document.createElement('div');
  card.className = 'review-card';
  const header = document.createElement('div');
  header.className = 'review-card-header';
  const avatar = document.createElement('div');
  avatar.className = `review-avatar ${reviewAvatarClass(review.name)}`;
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = reviewMonogram(review.name);
  const meta = document.createElement('div');
  meta.className = 'review-meta';
  const name = document.createElement('strong');
  name.className = 'review-name';
  name.textContent = String(review.name || '').trim() || 'Óvodapedagógus';
  const role = document.createElement('span');
  role.className = 'review-role-date';
  role.textContent = [String(review.role || '').trim() || 'Óvodapedagógus', reviewRelativeTime(review.createdAt, now)].filter(Boolean).join(' • ');
  meta.append(name, role);
  header.append(avatar, meta);
  const rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
  const stars = document.createElement('div');
  stars.className = 'review-stars';
  stars.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  stars.setAttribute('aria-label', `${rating} csillag az 5-ből`);
  const text = document.createElement('p');
  text.className = 'review-text';
  text.textContent = `„${String(review.comment || '').trim()}”`;
  card.append(header, stars, text);
  return card;
}

// Egyetlen közös rács; a lapozó csak 6-nál több jóváhagyott vélemény esetén látszik, és nincs vélemény → a szekció rejtett.
function renderReviews(data, now = new Date()) {
  const section = document.getElementById('testimonials');
  const grid = document.getElementById('reviewsGrid');
  if (!section || !grid) return;
  const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
  grid.replaceChildren(...reviews.map((review) => buildReviewCard(review, now)));
  section.hidden = reviews.length === 0;
  const totalPages = Math.max(1, Number(data?.totalPages) || 1);
  const page = Math.min(totalPages, Math.max(1, Number(data?.page) || 1));
  const pager = document.getElementById('reviewsPager');
  pager.hidden = !(Number(data?.total) > REVIEWS_PER_PAGE && totalPages > 1);
  document.getElementById('reviewsPageInfo').textContent = `${page} / ${totalPages}`;
  document.getElementById('reviewsPrev').disabled = page <= 1;
  document.getElementById('reviewsNext').disabled = page >= totalPages;
  section.dataset.page = String(page);
}

function loadReviews(page = 1) {
  if (!document.getElementById('testimonials') || typeof fetch !== 'function') return Promise.resolve();
  return fetch(`${siteApiBaseUrl()}/api/reviews/public?page=${page}&pageSize=${REVIEWS_PER_PAGE}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => { if (data && data.success) renderReviews(data); })
    .catch(() => {});
}

function initReviews() {
  const section = document.getElementById('testimonials');
  if (!section) return;
  const go = (delta) => () => {
    const target = Math.max(1, Number(section.dataset.page || 1) + delta);
    loadReviews(target).then(() => section.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  };
  document.getElementById('reviewsPrev').addEventListener('click', go(-1));
  document.getElementById('reviewsNext').addEventListener('click', go(1));
  loadReviews(1);
}

function initSite() {
  if (window.__oviKretaSiteInitialized) return;
  window.__oviKretaSiteInitialized = true;
  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem('oviKretaTheme') === 'dark' ? 'dark' : 'light'; } catch (_error) {}
  applyTheme(savedTheme, false);
  const toggle = document.getElementById('themeToggle');
  if (toggle) toggle.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

  renderFooterCompany();
  applyPaymentProvider();
  loadRuntimeConfig().then(() => { renderFooterCompany(); applyPaymentProvider(); renderAnnouncementBar(); renderLandingPrices(); });
  initReviews();
  document.addEventListener('click', (event) => {
    const sample = event.target.closest('[data-sample-modal]');
    if (sample) { event.preventDefault(); openModal('sampleModal'); return; }
    const legal = event.target.closest('[data-legal]');
    if (legal) { event.preventDefault(); openLegalModal(legal.dataset.legal); return; }
    if (event.target.closest('[data-close-modal]') || event.target.classList.contains('modal-backdrop')) closeModals();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModals(); });
}

function formatExtentSummary(tableCount, activityCount) {
  return `A teljes dokumentum elkészült: ${tableCount} részletes táblázat és ${activityCount} kidolgozott tevékenységi egység vár feloldásra.`;
}

function getLockedMeta(result) {
  if (!result || typeof result !== 'object') {
    return { table_count: 0, activity_count: 0, summary_text: formatExtentSummary(0, 0) };
  }
  if (result.locked_meta) {
    const table_count = Number(result.locked_meta.table_count) || 0;
    const activity_count = Number(result.locked_meta.activity_count) || 0;
    return {
      table_count,
      activity_count,
      summary_text: formatExtentSummary(table_count, activity_count)
    };
  }
  if (result.is_weekly === true && Array.isArray(result.napok)) {
    let table_count = 0;
    let activity_count = 0;
    for (const day of result.napok) {
      if (Array.isArray(day?.kidolgozas_tablazat) && day.kidolgozas_tablazat.length) {
        table_count += 1;
        activity_count += day.kidolgozas_tablazat.length;
      }
    }
    return { table_count, activity_count, summary_text: formatExtentSummary(table_count, activity_count) };
  }
  const rows = Array.isArray(result.kidolgozas_tablazat) ? result.kidolgozas_tablazat.length : 0;
  return {
    table_count: rows > 0 ? 1 : 0,
    activity_count: rows,
    summary_text: formatExtentSummary(rows > 0 ? 1 : 0, rows)
  };
}

if (typeof window !== 'undefined') {
  window.formatExtentSummary = formatExtentSummary;
  window.getLockedMeta = getLockedMeta;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatExtentSummary, getLockedMeta, LEGAL_TEXTS, sanitizeLegalHtml, resolveLegalPlaceholders, reviewMonogram, reviewRelativeTime, renderReviews };
}

function initPage() {
  initSite();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPage);
else initPage();
