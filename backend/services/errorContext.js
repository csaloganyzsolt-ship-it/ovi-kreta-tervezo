'use strict';

// Kritikus generálási hibák kontextusa: a generálási feltételek korlátozott méretű, titokmentes másolata.
const MAX_TEXT = 300;
const MAX_LIST = 20;

function clipText(value, max = MAX_TEXT) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function clipValue(value) {
  if (Array.isArray(value)) return value.slice(0, MAX_LIST).map((item) => clipText(typeof item === 'string' ? item : JSON.stringify(item), 200));
  if (value && typeof value === 'object') return clipText(JSON.stringify(value));
  return typeof value === 'string' ? clipText(value) : value;
}

const CONDITION_KEYS = [
  'planMode', 'planKind', 'duration', 'weeklyScope', 'weeklyProgressionType', 'group', 'theme', 'childCount',
  'dateValue', 'selectedDays', 'focusAreas', 'weeklyFocusAreas', 'specialNeeds', 'selectedGoals', 'detailLevel',
  'showLiteratureAtBottom', 'includeDailyBreakdown', 'tevekenysegForma', 'energyLevel', 'hasPreschoolers',
  'elozmeny', 'customNote', 'previousPlanContext'
];

// A kérésből a hibakereséshez szükséges feltételek (a kért angol/magyar kulcsnevekkel is).
function generationConditions(request) {
  const source = request && typeof request === 'object' ? request : {};
  const out = {};
  for (const key of CONDITION_KEYS) {
    if (source[key] !== undefined) out[key] = clipValue(source[key]);
  }
  out.korcsoport = clipValue(source.group);
  out.tema = clipValue(source.theme);
  out.nevelesiTeruletek = clipValue(source.focusAreas);
  out.includeBibliography = Boolean(source.showLiteratureAtBottom);
  out.days = clipValue(source.selectedDays);
  return out;
}

function errorDetails(error, request, extra = {}) {
  const details = { ...extra, conditions: generationConditions(request) };
  if (error?.fieldDetails) details.fieldDetails = error.fieldDetails;
  return details;
}

module.exports = { generationConditions, errorDetails, clipText };
