const assert = require('node:assert/strict');
const { test } = require('node:test');
const { normalizeResponse, runWeeklyPackage } = require('../backend/server');
const geminiService = require('../backend/services/geminiService');
const mailService = require('../backend/services/mailService');
const generationJobs = require('../backend/services/generationJobs');
const { readLiterature, readText } = require('../backend/services/responseReaders');
const { generationConditions, errorDetails } = require('../backend/services/errorContext');
const { makePayload, makePlan } = require('./fixtures');

const list = ['tétel'];
const makeSummary = (days, literature) => ({
  tema: 'Mikulás várása', altema: 'Készülődés',
  teruletek: {
    kulso_vilag: list, kulso_vilag_matematika: list, rajzolas: list, mozgas: list,
    verseles_meseles: { versek: list, ismetles: [], mesek: list, szolasok_kozmondasok: [], talalos_kerdesek: [], nyelvtorok: [] },
    enek_zene: { dalok: list, ismetles: [], enekes_jatekok: list, kiszamolo: [], zenei_kepessegfejlesztes: [], zenehallgatas: list }
  },
  keretrendszer: { celok: list, feladatok: list, kiemelt_fejlesztesi_teruletek: list, modszerek: list, eszkozok: list },
  megjegyzes_egyeb_tevekenysegek: { jatekbovites: list, anyanyelvi_jatekok: list, fejlesztojatek: list, kirandulas_setak: list },
  felhasznalt_irodalom: literature,
  napi_beosztas: days.map((nap) => ({ nap, fo_terulet: 'f', napi_fokusz: 'x', napi_cel: 'c' }))
});

test('felhasznalt_irodalom tömb, null vagy hiányzó érték esetén sem dob hibát', () => {
  const payload = makePayload({ showLiteratureAtBottom: true });
  const plan = makePlan();

  plan.felhasznalt_irodalom = ['Zelk Zoltán (1960). *Télapó*.', '  ', 'Forrai, K. (2016). *Ének az óvodában*.'];
  assert.equal(normalizeResponse(plan, payload).felhasznalt_irodalom, 'Zelk Zoltán (1960). *Télapó*.\nForrai, K. (2016). *Ének az óvodában*.');

  plan.felhasznalt_irodalom = null;
  assert.equal(normalizeResponse(plan, payload).felhasznalt_irodalom, '');

  delete plan.felhasznalt_irodalom;
  assert.equal(normalizeResponse(plan, payload).felhasznalt_irodalom, '');

  plan.felhasznalt_irodalom = { hibas: true };
  assert.equal(normalizeResponse(plan, payload).felhasznalt_irodalom, '');
});

test('a readLiterature figyelmeztet, a kötelező (hallgatói) változat viszont hibát dob', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(readLiterature(undefined), '');
  assert.equal(warn.mock.callCount(), 1);
  assert.throws(() => readLiterature([], 'felhasznalt_irodalom', true), /felhasznalt_irodalom/);
});

test('a hibás szövegmező részletei (típus, tömb-e, max. 200 karakter) a hibán maradnak', () => {
  try {
    readText([' '.repeat(500), {}], 'cim');
    assert.fail('hibát kellett volna dobnia');
  } catch (error) {
    assert.equal(error.fieldDetails.field, 'cim');
    assert.equal(error.fieldDetails.type, 'object');
    assert.equal(error.fieldDetails.isArray, true);
    assert.ok(error.fieldDetails.preview.length <= 200);
  }
});

test('a generálási feltételek korlátozott méretűek és bekerülnek a hiba részleteibe', () => {
  const request = makePayload({
    focusAreas: ['Külső világ'], showLiteratureAtBottom: true, previousPlanContext: 'z'.repeat(20000), elozmeny: 'e'.repeat(4000)
  });
  const error = Object.assign(new Error('x'), { fieldDetails: { field: 'cim', type: 'object', isArray: true, preview: '[]' } });
  const details = errorDetails(error, request, { model: 'm', userEmail: 'a@b.hu' });
  assert.equal(details.model, 'm');
  assert.equal(details.userEmail, 'a@b.hu');
  assert.deepEqual(details.fieldDetails, error.fieldDetails);
  assert.equal(details.conditions.includeBibliography, true);
  assert.equal(details.conditions.tema, request.theme);
  assert.deepEqual(details.conditions.nevelesiTeruletek, ['Külső világ']);
  assert.ok(details.conditions.previousPlanContext.length <= 301);
  assert.ok(JSON.stringify(generationConditions(request)).length < 4000);
});

test('runWeeklyPackage: tömb alakú irodalom nem rontja el az 5 napos csomagot', async (t) => {
  const days = ['Hétfő', 'Kedd'];
  const request = makePayload({
    duration: 'Heti', planKind: 'weekly', weeklyScope: 'package', selectedDays: days, showLiteratureAtBottom: true, dateValue: '2026-W49'
  });
  let call = 0;
  t.mock.method(geminiService, 'callGemini', async () => {
    call += 1;
    if (call === 1) return JSON.stringify(makeSummary(days, ['Forrás 1', 'Forrás 2']));
    return JSON.stringify({ ...makePlan(), felhasznalt_irodalom: call === 2 ? ['Zelk Zoltán: Télapó és a hóember'] : null });
  });
  t.mock.method(console, 'warn', () => {});
  const job = generationJobs.createJob({ id: `lit-ok-${Date.now()}`, ip: 'test-ip-ok', labels: ['a', 'b', 'c'] });
  await runWeeklyPackage({ job, request, settings: { ai_config: { system_prompt: 'sp' } }, model: 'm', clientIp: 'test-ip-ok', reserved: 0 });
  assert.equal(job.status, 'done', JSON.stringify(job.error));
  assert.equal(job.result.heti_osszesito.felhasznalt_irodalom, 'Forrás 1\nForrás 2');
  assert.equal(job.result.napok[0].felhasznalt_irodalom, 'Zelk Zoltán: Télapó és a hóember');
  assert.equal(job.result.napok[1].felhasznalt_irodalom, '');
});

test('runWeeklyPackage hibánál a generálási feltételek a kritikus riasztásba kerülnek', async (t) => {
  const days = ['Hétfő'];
  const request = makePayload({ duration: 'Heti', planKind: 'weekly', weeklyScope: 'package', selectedDays: days, showLiteratureAtBottom: true });
  let calls = 0;
  t.mock.method(geminiService, 'callGemini', async () => { calls += 1; return JSON.stringify({ ...makeSummary(days, 'x'), tema: ['', ' '] }); });
  t.mock.method(console, 'warn', () => {});
  const alerts = [];
  t.mock.method(mailService, 'sendAdminErrorAlert', async (alert) => { alerts.push(alert); });
  t.mock.method(console, 'error', () => {});
  const job = generationJobs.createJob({ id: `lit-fail-${Date.now()}`, ip: 'test-ip-fail', labels: ['a', 'b'] });
  await runWeeklyPackage({ job, request, settings: { ai_config: { system_prompt: 'sp' } }, model: 'm', user: { id: 'u', email: 'felh@example.hu' }, clientIp: 'test-ip-fail', reserved: 0 });
  assert.equal(job.status, 'error');
  assert.equal(calls, 2, 'a hibás lépést egyszer újrakéri');
  assert.equal(alerts.length, 1);
  const { details } = alerts[0];
  assert.equal(details.planMode, 'weekly_package');
  assert.equal(details.userEmail, 'felh@example.hu');
  assert.equal(details.conditions.includeBibliography, true);
  assert.deepEqual(details.conditions.days, days);
  assert.equal(details.fieldDetails.field, 'tema');
  assert.equal(details.fieldDetails.isArray, true);
});
