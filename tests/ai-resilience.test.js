const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const server = require('../backend/server');
const geminiService = require('../backend/services/geminiService');
const mailService = require('../backend/services/mailService');
const authService = require('../backend/services/authService');
const generationJobs = require('../backend/services/generationJobs');
const weeklySummary = require('../backend/services/weeklySummary');
const {
  parseModelJson, normalizeKey, normalizeKeys, coerceText, coerceList, readList, readText
} = require('../backend/services/responseReaders');
const { makePayload, makePlan, makeAcademicPayload, makeAcademicResponse, makeThematicPayload, makeThematicResponse } = require('./fixtures');

const quiet = (t) => t.mock.method(console, 'warn', () => {});

function geminiEnvelope(text, finishReason = 'STOP') {
  return { candidates: [{ finishReason, content: { parts: [{ text }] } }], usageMetadata: {} };
}

function fakeGemini(responses) {
  const bodies = [];
  const fetch = async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    const next = responses[Math.min(bodies.length - 1, responses.length - 1)];
    if (next instanceof Error) throw next;
    if (typeof next === 'function') return next();
    return Response.json(next.body, { status: next.status || 200 });
  };
  return { fetch, bodies };
}

const deps = (fetch, sleeps = []) => ({ env: { GEMINI_API_KEY: 'k' }, fetch, sleep: async (ms) => sleeps.push(ms) });

const list = ['tétel'];
function makeSummary(napok) {
  return {
    tema: 'Mikulás várása', altema: 'Készülődés',
    teruletek: {
      kulso_vilag: list, kulso_vilag_matematika: list, rajzolas: list, mozgas: list,
      verseles_meseles: { versek: list, ismetles: [], mesek: list, szolasok_kozmondasok: [], talalos_kerdesek: [], nyelvtorok: [] },
      enek_zene: { dalok: list, ismetles: [], enekes_jatekok: list, kiszamolo: [], zenei_kepessegfejlesztes: [], zenehallgatas: list }
    },
    keretrendszer: { celok: list, feladatok: list, kiemelt_fejlesztesi_teruletek: list, modszerek: list, eszkozok: list },
    megjegyzes_egyeb_tevekenysegek: { jatekbovites: list, anyanyelvi_jatekok: list, fejlesztojatek: list, kirandulas_setak: list },
    felhasznalt_irodalom: 'Forrás',
    napi_beosztas: napok.map((nap) => ({ nap, fo_terulet: 'f', napi_fokusz: `fókusz: ${nap}`, napi_cel: 'c' }))
  };
}

// ---- JSON-keret és kulcsok ----

test('parseModelJson: markdown-keret, kísérőszöveg és BOM levágása; menthetetlen szövegnél null', () => {
  assert.deepEqual(parseModelJson('```json\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(parseModelJson('```\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(parseModelJson('Íme a terv:\n{"a": {"b": "}"}}\nKöszönöm!'), { a: { b: '}' } });
  assert.deepEqual(parseModelJson('﻿{"a": 2}'), { a: 2 });
  assert.equal(parseModelJson('{"tema": "unfinished'), null);
  assert.equal(parseModelJson('nem JSON'), null);
  assert.equal(parseModelJson(''), null);
});

test('normalizeKey és normalizeKeys: ékezet, kis/nagybetű, camelCase és szóköz minden szinten', () => {
  assert.equal(normalizeKey('felhasznált_irodalom'), 'felhasznalt_irodalom');
  assert.equal(normalizeKey('nevelesiFeladatok'), 'nevelesi_feladatok');
  assert.equal(normalizeKey('Felhasznált irodalom'), 'felhasznalt_irodalom');
  assert.equal(normalizeKey('ENEK_ZENE'), 'enek_zene');
  assert.equal(normalizeKey('kidolgozás_táblázat'), 'kidolgozas_tablazat');
  const out = normalizeKeys({ Tema: 'x', kidolgozásTáblázat: [{ Idő: '5 perc', tevekenysegMenete: ['a'] }], teruletek: { énekZene: { Dalok: ['d'] } } });
  assert.deepEqual(out, { tema: 'x', kidolgozas_tablazat: [{ ido: '5 perc', tevekenyseg_menete: ['a'] }], teruletek: { enek_zene: { dalok: ['d'] } } });
  // Ütközésnél a pontosan helyes kulcs nyer, a sorrendtől függetlenül.
  assert.deepEqual(normalizeKeys({ Tema: 'rossz', tema: 'jó' }), { tema: 'jó' });
  assert.deepEqual(normalizeKeys({ tema: 'jó', Tema: 'rossz' }), { tema: 'jó' });
  // Az értékek (pl. napnevek) változatlanok maradnak.
  assert.deepEqual(normalizeKeys({ nap: 'Hétfő' }), { nap: 'Hétfő' });
});

// ---- coerceText / coerceList ----

test('coerceText: tömb sortöréssel, szám szövegként, objektum olvashatóan, üres értékek kiszűrve', () => {
  assert.equal(coerceText(['Első feladat.', '  ', 'Második feladat.']), 'Első feladat.\nMásodik feladat.');
  assert.equal(coerceText(['a', 'b'], '\n\n'), 'a\n\nb');
  assert.equal(coerceText(10), '10');
  assert.equal(coerceText(Number.NaN), '');
  assert.equal(coerceText({ kerdes: 'Mi az?', megfejtes: 'Hóember' }), 'Mi az? – Hóember');
  assert.equal(coerceText([{ nev: 'Beszélgetés', leiras: 'kérdés-felelet' }]), 'Beszélgetés – kérdés-felelet');
  assert.equal(coerceText(null), '');
  assert.equal(coerceText(undefined), '');
  assert.equal(coerceText(true), '');
});

test('coerceList: stringből soronként elemek listajel nélkül, objektum-elemek szövegként', () => {
  assert.deepEqual(coerceList('- bábok\n• zsírkréta\n3. labda\n\n'), ['bábok', 'zsírkréta', 'labda']);
  assert.deepEqual(coerceList('egyetlen eszköz'), ['egyetlen eszköz']);
  assert.deepEqual(coerceList([{ kerdes: 'Fehér, hideg, mi az?', megfejtes: 'hó' }, '', 'ok']), ['Fehér, hideg, mi az? – hó', 'ok']);
  assert.deepEqual(coerceList(null), []);
  assert.deepEqual(coerceList(7), ['7']);
});

test('readList: kötelező lista üresen hibát dob fieldDetails-szel, soft módban csak figyelmeztet', (t) => {
  const warn = quiet(t);
  assert.throws(() => readList([], 'keretrendszer.celok', 1), (error) => error.fieldDetails?.field === 'keretrendszer.celok');
  assert.deepEqual(readList([], 'megjegyzes.kirandulas_setak', 1, { soft: true }), []);
  assert.ok(warn.mock.callCount() >= 1);
  assert.deepEqual(readList('a\nb', 'x', 1), ['a', 'b']);
});

test('readText: tömb/szám elfogadva, de a valóban üres kötelező mező hibát dob', (t) => {
  quiet(t);
  assert.equal(readText(['a', 'b'], 'cel'), 'a\nb');
  assert.equal(readText(12, 'ido'), '12');
  assert.throws(() => readText([], 'cel'), /cel/);
  assert.throws(() => readText('   ', 'cel'), /cel/);
  assert.equal(readText(undefined, 'elozmeny', true), '');
});

// ---- Normalizálók ----

test('napi terv: tömbös feladatmezők, string listák, szám időkeret, camelCase kulcsok és markdown-keret is elfogadott', (t) => {
  quiet(t);
  const plan = makePlan();
  const raw = {
    tevekenysegForma: plan.tevekenyseg_forma,
    Elozmeny: '',
    téma: plan.tema,
    cel: ['Cél 1.', 'Cél 2.'],
    nevelesiFeladatok: ['Nevelési 1.', 'Nevelési 2.'],
    didaktikai_feladatok: { a: 'Didaktikai.' },
    kepessegfejlesztes: ['Képesség.'],
    modszerek: 'bemutatás\nbeszélgetés',
    eszkozok: [{ nev: 'báb', leiras: 'Mikulás' }],
    kidolgozas_tablazat: [{ ido: 10, tevekenyseg_menete: 'Első.\n\nMásodik.', modszerekMegjegyzesek: ['Frontális.', 'Differenciálás.'] }],
    felhasznaltIrodalom: ['Zelk Zoltán: Télapó és a hóember']
  };
  const result = server.normalizeResponse('```json\n' + JSON.stringify(raw) + '\n```', makePayload({ showLiteratureAtBottom: true }));
  assert.equal(result.cel, 'Cél 1.\nCél 2.');
  assert.equal(result.nevelesi_feladatok, 'Nevelési 1.\nNevelési 2.');
  assert.equal(result.didaktikai_feladatok, 'Didaktikai.');
  assert.deepEqual(result.modszerek, ['bemutatás', 'beszélgetés']);
  assert.deepEqual(result.eszkozok, ['báb – Mikulás']);
  assert.equal(result.kidolgozas_tablazat[0].ido, '10 perc');
  assert.deepEqual(result.kidolgozas_tablazat[0].tevekenyseg_menete, ['Első.', 'Második.']);
  assert.equal(result.kidolgozas_tablazat[0].modszerek_megjegyzesek, 'Frontális.\n\nDifferenciálás.');
  assert.equal(result.felhasznalt_irodalom, 'Zelk Zoltán: Télapó és a hóember');
  assert.equal(result.elozmeny, '');
});

test('napi terv: valóban hiányzó kötelező tartalom továbbra is hiba (nem találunk ki tartalmat)', (t) => {
  quiet(t);
  const plan = makePlan();
  plan.nevelesi_feladatok = [];
  assert.throws(() => server.normalizeResponse(plan, makePayload()), (error) => error.fieldDetails?.field === 'nevelesi_feladatok' && error.fieldDetails.isArray);
  const noTools = makePlan();
  noTools.eszkozok = '';
  assert.throws(() => server.normalizeResponse(noTools, makePayload()), /eszkozok/);
});

test('heti összesítő: üres kiegészítő csoport (kirándulás télen) csak figyelmeztet, objektum-elemek szöveggé válnak', (t) => {
  const warn = quiet(t);
  const summary = makeSummary([]);
  summary.megjegyzes_egyeb_tevekenysegek.kirandulas_setak = [];
  summary.teruletek.verseles_meseles.talalos_kerdesek = [{ kerdes: 'Fehér szakállú, piros ruhás, ki az?', megfejtes: 'Mikulás' }];
  summary.keretrendszer.modszerek = 'bemutatás\nbeszélgetés';
  const payload = makePayload({ duration: 'Heti', planKind: 'weekly', weeklyScope: 'summary' });
  const result = weeklySummary.normalizeWeeklySummary(summary, payload);
  assert.deepEqual(result.heti_osszesito.megjegyzes_egyeb_tevekenysegek.kirandulas_setak, []);
  assert.deepEqual(result.heti_osszesito.teruletek.verseles_meseles.talalos_kerdesek, ['Fehér szakállú, piros ruhás, ki az? – Mikulás']);
  assert.deepEqual(result.heti_osszesito.keretrendszer.modszerek, ['bemutatás', 'beszélgetés']);
  assert.ok(warn.mock.calls.some((call) => /kirandulas_setak/.test(call.arguments[0])));

  delete summary.megjegyzes_egyeb_tevekenysegek;
  const missingBlock = weeklySummary.normalizeWeeklySummary(summary, payload);
  assert.deepEqual(missingBlock.heti_osszesito.megjegyzes_egyeb_tevekenysegek.jatekbovites, []);
});

test('dayOfLabel: írásmód-, ékezet- és dátumfüggetlen napfelismerés', () => {
  assert.equal(weeklySummary.dayOfLabel('Hétfő (dec. 1.)'), 'Hétfő');
  assert.equal(weeklySummary.dayOfLabel('hetfo'), 'Hétfő');
  assert.equal(weeklySummary.dayOfLabel('CSÜTÖRTÖK, december 4.'), 'Csütörtök');
  assert.equal(weeklySummary.dayOfLabel('2. nap – kedd'), 'Kedd');
  assert.equal(weeklySummary.dayOfLabel('Vasárnap'), null);
});

test('napi_beosztas: sorrendtől és írásmódtól független párosítás, hiányzó nap üres fókusszal, felesleges nap kimarad', (t) => {
  const warn = quiet(t);
  const days = ['Hétfő', 'Szerda', 'Péntek'];
  const rows = [
    { nap: 'pentek', fo_terulet: 'Mozgás', napi_fokusz: 'zárás', napi_cel: 'c3' },
    { nap: 'Hétfő (dec. 1.)', fo_terulet: 'Külső világ', napi_fokusz: 'gyűjtés', napi_cel: 'c1' },
    { nap: 'Kedd', fo_terulet: 'Rajz', napi_fokusz: 'nem kért', napi_cel: 'x' }
  ];
  const plan = weeklySummary.matchDayPlan(rows, days);
  assert.deepEqual(plan.map((row) => row.nap), days);
  assert.equal(plan[0].napi_fokusz, 'gyűjtés');
  assert.deepEqual(plan[1], { nap: 'Szerda', fo_terulet: '', napi_fokusz: '', napi_cel: '' });
  assert.equal(plan[2].fo_terulet, 'Mozgás');
  assert.ok(warn.mock.calls.some((call) => /Szerda/.test(call.arguments[0])));
  // Hiányzó tömb sem állítja meg a csomagot.
  assert.equal(weeklySummary.matchDayPlan(undefined, days).length, 3);
});

test('hallgatói napi terv: szám időkeret, tömbös irodalom és camelCase kulcs elfogadott', (t) => {
  quiet(t);
  const response = makeAcademicResponse();
  response.kidolgozas_tablazat = response.kidolgozas_tablazat.map((row, index) => (index === 0 ? { ...row, ido: 7 } : row));
  response.felhasznalt_irodalom = ['Forrai, K. (2016). *Ének az óvodában*.', 'Zelk, Z. (é. n.). *Télapó és a hóember*.'];
  response.nevelesiFeladatok = response.nevelesi_feladatok;
  delete response.nevelesi_feladatok;
  const result = server.normalizeResponse(JSON.stringify(response), makeAcademicPayload());
  assert.equal(result.kidolgozas_tablazat[0].ido, '7 p');
  assert.match(result.felhasznalt_irodalom, /^Forrai[\s\S]*\nZelk/);
  assert.ok(result.nevelesi_feladatok);
});

test('hallgatói tematikus terv: string lista és hiányzó opcionális csoport elfogadott, kötelező üres lista hiba', (t) => {
  quiet(t);
  const response = makeThematicResponse();
  response.hetek[0].teruletek.mozgas = 'Akadálypálya\nUtánzó mozgás';
  delete response.hetek[0].teruletek.verseles_meseles.talalos_kerdesek;
  const result = server.normalizeResponse(JSON.stringify(response), makeThematicPayload());
  assert.deepEqual(result.hetek[0].teruletek.mozgas, ['Akadálypálya', 'Utánzó mozgás']);
  assert.deepEqual(result.hetek[0].teruletek.verseles_meseles.talalos_kerdesek, []);
  response.hetek[0].keretrendszer.celok = [];
  assert.throws(() => server.normalizeResponse(JSON.stringify(response), makeThematicPayload()), /celok/);
});

// ---- Gemini hívás: hőmérséklet, tokenek, retry, RECITATION, MAX_TOKENS ----

test('callGemini: alapértelmezett hőmérséklet 0.7, napi keret 24576; az érvényes felülírás átmegy', async () => {
  const ok = { body: geminiEnvelope('{"a":1}') };
  const first = fakeGemini([ok]);
  await geminiService.callGemini('p', {}, deps(first.fetch));
  assert.equal(first.bodies[0].generationConfig.temperature, 0.7);
  assert.equal(first.bodies[0].generationConfig.maxOutputTokens, 24576);
  const second = fakeGemini([ok]);
  await geminiService.callGemini('p', { temperature: 0.3 }, deps(second.fetch));
  assert.equal(second.bodies[0].generationConfig.temperature, 0.3);
  const third = fakeGemini([ok]);
  await geminiService.callGemini('p', { temperature: 'forró' }, deps(third.fetch));
  assert.equal(third.bodies[0].generationConfig.temperature, 0.7);
});

test('a heti összesítő és a hallgatói terv kimeneti kerete 32768 token', () => {
  assert.equal(weeklySummary.SUMMARY_MAX_OUTPUT_TOKENS, 32768);
  assert.equal(require('../backend/services/academicPlan').MAX_ACADEMIC_OUTPUT_TOKENS, 32768);
});

test('RECITATION: egyszer újrapróbál a szó szerinti idézést tiltó utasítással, és sikerül', async (t) => {
  quiet(t);
  const { fetch, bodies } = fakeGemini([{ body: geminiEnvelope('', 'RECITATION') }, { body: geminiEnvelope('{"ok":true}') }]);
  const text = await geminiService.callGemini('Eredeti prompt', {}, deps(fetch));
  assert.equal(text, '{"ok":true}');
  assert.equal(bodies.length, 2);
  assert.doesNotMatch(bodies[0].contents[0].parts[0].text, /Jogvédett versek/);
  assert.match(bodies[1].contents[0].parts[0].text, /^Eredeti prompt[\s\S]*FONTOS: Jogvédett versek és dalok teljes szövegét NE idézd szó szerint/);
});

test('RECITATION kétszer: érthető magyar, felhasználónak megjeleníthető (422) hiba', async (t) => {
  quiet(t);
  const { fetch, bodies } = fakeGemini([{ body: geminiEnvelope('', 'RECITATION') }]);
  await assert.rejects(geminiService.callGemini('p', {}, deps(fetch)), (error) => {
    assert.equal(error.status, 422);
    assert.match(error.message, /szerzői jogi/);
    return true;
  });
  assert.equal(bodies.length, 2);
});

test('MAX_TOKENS: egyszer újrapróbál megemelt kerettel és tömörítési kéréssel', async (t) => {
  quiet(t);
  const { fetch, bodies } = fakeGemini([{ body: geminiEnvelope('{"a":', 'MAX_TOKENS') }, { body: geminiEnvelope('{"a":1}') }]);
  const text = await geminiService.callGemini('p', { maxOutputTokens: 20000 }, deps(fetch));
  assert.equal(text, '{"a":1}');
  assert.equal(bodies[1].generationConfig.maxOutputTokens, 30000);
  assert.match(bodies[1].contents[0].parts[0].text, /tömörebben/);
});

test('429, hálózati hiba és időtúllépés is újrapróbálásra kerül exponenciális várakozással', async (t) => {
  quiet(t);
  const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
  const network = new TypeError('fetch failed');
  const sleeps = [];
  const { fetch, bodies } = fakeGemini([
    { status: 429, body: { error: { message: 'Quota' } } }, network, timeout, { body: geminiEnvelope('{"a":1}') }
  ]);
  const text = await geminiService.callGemini('p', { maxRetries: 2, retryDelayMs: 100 }, deps(fetch, sleeps));
  assert.equal(text, '{"a":1}');
  assert.equal(bodies.length, 4);
  assert.deepEqual(sleeps, [100, 200, 400]);
});

test('időtúllépés a válasz törzsének olvasása közben is kezelt (504, nem nyers TimeoutError)', async (t) => {
  quiet(t);
  const timeout = Object.assign(new Error('body timeout'), { name: 'TimeoutError' });
  const slowBody = () => ({ ok: true, status: 200, text: async () => { throw timeout; } });
  const { fetch, bodies } = fakeGemini([slowBody]);
  await assert.rejects(geminiService.callGemini('p', { timeoutMs: 1000, maxTimeoutRetries: 1 }, deps(fetch)), (error) => {
    assert.equal(error.status, 504);
    assert.match(error.message, /másodpercen belül/);
    return true;
  });
  assert.equal(bodies.length, 2);
});

// ---- Heti csomag lépésenkénti újrapróbálás ----

test('runWeeklyPackage: egy nap egyszeri olvashatatlan válasza után újrakér, és a csomag elkészül', async (t) => {
  quiet(t);
  const days = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök'];
  const request = makePayload({ duration: 'Heti', planKind: 'weekly', weeklyScope: 'package', selectedDays: days, dateValue: '2026-W49' });
  const prompts = [];
  let call = 0;
  t.mock.method(geminiService, 'callGemini', async (prompt) => {
    call += 1;
    prompts.push(prompt);
    if (call === 1) return JSON.stringify(makeSummary(days));
    if (call === 5) return '{"tema": "csonka';
    return JSON.stringify(makePlan());
  });
  const job = generationJobs.createJob({ id: `retry-ok-${Date.now()}`, ip: 'retry-ip', labels: ['s', ...days] });
  await server.runWeeklyPackage({ job, request, settings: { ai_config: { system_prompt: 'sp' } }, model: 'm', clientIp: 'retry-ip', reserved: 0 });
  assert.equal(job.status, 'done', JSON.stringify(job.error));
  assert.equal(job.result.napok.length, 4);
  assert.equal(call, 6, '1 összesítő + 4 nap + 1 újrakérés');
  assert.equal(prompts[4], prompts[5], 'ugyanazt a napot kéri újra');
});

test('runWeeklyPackage: kétszer egymás után olvashatatlan lépés már hibát ad, riasztással', async (t) => {
  quiet(t);
  t.mock.method(console, 'error', () => {});
  const days = ['Hétfő'];
  const request = makePayload({ duration: 'Heti', planKind: 'weekly', weeklyScope: 'package', selectedDays: days });
  let call = 0;
  t.mock.method(geminiService, 'callGemini', async () => {
    call += 1;
    return call === 1 ? JSON.stringify(makeSummary(days)) : 'nem JSON';
  });
  const alerts = [];
  t.mock.method(mailService, 'sendAdminErrorAlert', async (alert) => { alerts.push(alert); });
  const job = generationJobs.createJob({ id: `retry-fail-${Date.now()}`, ip: 'retry-ip-2', labels: ['s', 'h'] });
  await server.runWeeklyPackage({ job, request, settings: { ai_config: { system_prompt: 'sp' } }, model: 'm', clientIp: 'retry-ip-2', reserved: 0 });
  assert.equal(job.status, 'error');
  assert.equal(call, 3);
  assert.equal(alerts.length, 1);
});

// ---- Szinkron út: riasztás mezőhibánál, userEmail ----

async function postGenerate(t, payload, headers = {}) {
  const httpServer = server.app.listen(0, '127.0.0.1');
  await once(httpServer, 'listening');
  t.after(() => new Promise((resolve) => httpServer.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${httpServer.address().port}/api/generate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(payload)
  });
  return { response, data: await response.json() };
}

test('szinkron napi generálás: mezőhibánál is megy riasztás a generálási feltételekkel, fieldDetails-szel és userEmail-lel', async (t) => {
  quiet(t);
  t.mock.method(console, 'error', () => {});
  const broken = { ...makePlan(), nevelesi_feladatok: [] };
  t.mock.method(geminiService, 'callGemini', async () => JSON.stringify(broken));
  t.mock.method(authService, 'optionalUser', async () => ({ id: 'u1', email: 'pedagogus@example.hu' }));
  const alerts = [];
  t.mock.method(mailService, 'sendAdminErrorAlert', async (alert) => { alerts.push(alert); });

  const { response, data } = await postGenerate(t, makePayload({ theme: 'Mikulás várása', showLiteratureAtBottom: true }));
  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(alerts.length, 1);
  const { details, email } = alerts[0];
  assert.equal(email, 'pedagogus@example.hu');
  assert.equal(details.userEmail, 'pedagogus@example.hu');
  assert.equal(details.conditions.tema, 'Mikulás várása');
  assert.equal(details.conditions.includeBibliography, true);
  assert.equal(details.fieldDetails.field, 'nevelesi_feladatok');
  assert.equal(details.fieldDetails.isArray, true);
});

test('szinkron Gemini-hiba: a riasztásban szerepel a bejelentkezett felhasználó e-mail címe', async (t) => {
  quiet(t);
  t.mock.method(console, 'error', () => {});
  t.mock.method(geminiService, 'callGemini', async () => { throw Object.assign(new Error('Overloaded'), { status: 503 }); });
  t.mock.method(authService, 'optionalUser', async () => ({ id: 'u2', email: 'tanar@example.hu' }));
  const alerts = [];
  t.mock.method(mailService, 'sendAdminErrorAlert', async (alert) => { alerts.push(alert); });
  const { response } = await postGenerate(t, makePayload());
  assert.equal(response.status, 503);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].email, 'tanar@example.hu');
  assert.equal(alerts[0].details.conditions.korcsoport, makePayload().group);
});

test('RECITATION 422-es üzenete eljut a felhasználóhoz a szinkron úton', async (t) => {
  quiet(t);
  t.mock.method(console, 'error', () => {});
  t.mock.method(geminiService, 'callGemini', async () => { throw Object.assign(new Error('szerzői jogi okból nem készült el'), { status: 422 }); });
  t.mock.method(mailService, 'sendAdminErrorAlert', async () => {});
  const { response, data } = await postGenerate(t, makePayload());
  assert.equal(response.status, 422);
  assert.match(data.details, /szerzői jogi/);
});
