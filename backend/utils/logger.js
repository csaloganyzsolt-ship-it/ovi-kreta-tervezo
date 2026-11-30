'use strict';

const supabase = require('../services/supabaseService');
const { normalizeEmail } = require('./email');

const LEVELS = ['info', 'warning', 'error'];
const MAX_MESSAGE = 2000;
const MAX_STRING = 2000;
const MAX_STACK = 4000;
const MAX_ARRAY = 50;
const MAX_DEPTH = 6;
// Egy bejegyzés strukturált részleteinek felső mérete (JSON-karakterben): a hibakereséshez elég, a táblát nem hizlalja.
const MAX_DETAILS_CHARS = 10000;
const SECRET_KEY_PATTERN = /key|secret|token|password|authorization|iban|card|cookie/i;

// Titoknak látszó értékek kitakarása szövegben is (pl. egy hibaüzenetbe vagy stack trace-be került kulcs).
const SECRET_VALUE_PATTERNS = [
  /AIza[0-9A-Za-z_-]{20,}/g, // Google / Gemini API-kulcs
  /\b(?:sk|rk|pk)_(?:live|test)_[0-9A-Za-z]{8,}/g, // Stripe kulcsok
  /\bwhsec_[0-9A-Za-z]{8,}/g, // Stripe webhook titok
  /\bsb_(?:secret|publishable)_[0-9A-Za-z_-]{8,}/g, // Supabase kulcsok
  /\beyJ[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}/g, // JWT
  /\bBearer\s+[0-9A-Za-z._~+/=-]{8,}/gi
];

function clip(value, max) {
  return String(value ?? '').slice(0, max);
}

function redactSecrets(text) {
  return SECRET_VALUE_PATTERNS.reduce((out, pattern) => out.replace(pattern, '[REDACTED]'), String(text ?? ''));
}

// Rekurzív, titokmentes másolat: titokra utaló kulcsok kimaradnak, a szövegek kitakarva és csonkolva, a mélység és a tömbméret korlátozott.
function sanitizeValue(value, depth = 0, maxString = MAX_STRING) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'string') return clip(redactSecrets(value), maxString);
  if (typeof value !== 'object') return value === undefined ? undefined : clip(String(value), maxString);
  if (depth >= MAX_DEPTH) return '[…]';
  if (Array.isArray(value)) return value.slice(0, MAX_ARRAY).map((item) => sanitizeValue(item, depth + 1, maxString) ?? null);
  const clean = {};
  for (const [key, inner] of Object.entries(value)) {
    if (SECRET_KEY_PATTERN.test(key)) continue;
    const safe = sanitizeValue(inner, depth + 1, maxString);
    if (safe !== undefined) clean[key] = safe;
  }
  return clean;
}

// A részletek mérete legfeljebb MAX_DETAILS_CHARS: először a hosszú szövegeket rövidítjük, végső esetben csonkolt előnézet marad.
function fitDetails(details) {
  for (const maxString of [MAX_STRING, 1000, 500, 200, 80]) {
    const candidate = sanitizeValue(details, 0, maxString);
    if (JSON.stringify(candidate).length <= MAX_DETAILS_CHARS) return candidate;
  }
  return { _truncated: true, preview: JSON.stringify(sanitizeValue(details, 0, 80)).slice(0, MAX_DETAILS_CHARS - 200) };
}

// A naplóba kerülő strukturált részletek (kulcsok, tokenek, jelszavak soha).
function sanitizeDetails(details) {
  const source = details && typeof details === 'object' && !Array.isArray(details) ? details : {};
  return fitDetails(source);
}

// Hibánál a teljes kontextus: stack trace, HTTP-státusz és (AI-mezőhibánál) a hibás mező leírása.
function errorExtras(error) {
  if (!(error instanceof Error)) return {};
  const extras = {};
  if (error.status !== undefined) extras.errorStatus = error.status;
  if (error.fieldDetails) extras.fieldDetails = error.fieldDetails;
  if (error.stack) extras.stack = clip(error.stack, MAX_STACK);
  return extras;
}

// Konzolra mindig ír; a Supabase `system_logs` tábla elérhetetlensége vagy hibája csak konzolhiba, a hívó folyamatot sosem töri meg.
async function log(level, context, message, { details, email } = {}) {
  const safeLevel = LEVELS.includes(level) ? level : 'error';
  const text = clip(redactSecrets(message instanceof Error ? message.message : message), MAX_MESSAGE);
  const consoleMethod = safeLevel === 'info' ? 'info' : safeLevel === 'warning' ? 'warn' : 'error';
  console[consoleMethod](`[${context}] ${text}`);
  try {
    const client = supabase.getClient();
    if (!client) return false;
    const base = details && typeof details === 'object' && !Array.isArray(details) ? details : {};
    const { error } = await client.from('system_logs').insert({
      level: safeLevel,
      context: clip(context, 100),
      message: text,
      details: sanitizeDetails({ ...errorExtras(message), ...base }),
      user_email: email ? normalizeEmail(clip(email, 254)) : null
    });
    if (error) throw new Error(error.message);
    return true;
  } catch (error) {
    console.error(`[logger] A rendszernapló mentése sikertelen: ${error.message}`);
    return false;
  }
}

module.exports = {
  log,
  info: (context, message, options) => log('info', context, message, options),
  warning: (context, message, options) => log('warning', context, message, options),
  error: (context, message, options) => log('error', context, message, options),
  sanitizeDetails,
  redactSecrets,
  LEVELS,
  MAX_DETAILS_CHARS
};
