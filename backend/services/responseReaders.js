'use strict';

// A Gemini-válasz olvasói. Elv: a formai eltéréseket (tömb a szöveg helyett, szám, objektum-elem, eltérő kulcsnév,
// markdown-keret) hibatűrően, figyelmeztetéssel kezeljük; kemény hiba csak valóban hiányzó vagy üres kötelező tartalomnál van.
// Tartalmat soha nem találunk ki.

function generationError(message, status = 502, extra = {}) {
  return Object.assign(new Error(message), { status }, extra);
}

// Rövid, naplózható leírás egy hibás AI-mezőről: típus, tömb-e, legfeljebb 200 karakternyi részlet.
function describeValue(value, field) {
  let preview;
  try {
    preview = typeof value === 'string' ? value : JSON.stringify(value);
  } catch (_error) {
    preview = String(value);
  }
  return {
    field,
    type: value === null ? 'null' : typeof value,
    isArray: Array.isArray(value),
    preview: String(preview ?? '').slice(0, 200)
  };
}

function fieldError(field, value) {
  return generationError(`Hiányzó vagy hibás szövegmező a Gemini válaszában: ${field}.`, 502, { fieldDetails: describeValue(value, field) });
}

function warnCoerced(field, value, note) {
  console.warn(`[responseReaders] ${field}: ${note}`, JSON.stringify(describeValue(value, field)));
}

// ---- JSON és kulcsok ----

// A modell szöveges válaszából JSON-érték: levágja a ```json keretet, és szükség esetén az első { és utolsó } közé eső részt olvassa.
function parseModelJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const tryParse = (text) => {
    try {
      return JSON.parse(text);
    } catch (_error) {
      return undefined;
    }
  };
  let text = raw.trim().replace(/^﻿/, '');
  const fenced = text.match(/^```[a-zA-Z]*\s*\n?([\s\S]*?)\n?```\s*$/);
  if (fenced) text = fenced[1].trim();
  const direct = tryParse(text);
  if (direct !== undefined) return direct;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  const sliced = tryParse(text.slice(start, end + 1));
  return sliced === undefined ? null : sliced;
}

function stripAccents(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// "nevelesiFeladatok" -> "nevelesi_feladatok", "Felhasznált irodalom" -> "felhasznalt_irodalom", "ENEK_ZENE" -> "enek_zene".
function normalizeKey(key) {
  return stripAccents(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Rekurzívan egységesíti a kulcsneveket minden szinten. Ütközésnél a már pontosan helyes alakú kulcs nyer.
function normalizeKeys(value) {
  if (Array.isArray(value)) return value.map(normalizeKeys);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  const exact = new Set();
  for (const [key, inner] of Object.entries(value)) {
    const normalized = normalizeKey(key) || key;
    const isExact = normalized === key;
    if (normalized in out && (exact.has(normalized) || !isExact)) continue;
    out[normalized] = normalizeKeys(inner);
    if (isExact) exact.add(normalized);
  }
  return out;
}

// ---- Szöveg és lista ----

// Bármilyen modellértékből olvasható szöveg: tömb -> elválasztóval összefűzve, szám -> szöveg, objektum -> szöveges értékei " – " jellel.
function coerceText(value, separator = '\n') {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return '';
  if (Array.isArray(value)) return value.map((item) => coerceText(item, separator)).filter(Boolean).join(separator);
  if (typeof value === 'object') return Object.values(value).map((item) => coerceText(item, ' ')).filter(Boolean).join(' – ');
  return '';
}

// Szöveglista: string -> soronként elemek (listajelek nélkül), objektum-elem -> olvasható szöveg, üres elemek kiszűrve.
function coerceList(value) {
  if (value === null || value === undefined) return [];
  if (typeof value === 'string') {
    return value.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-–•*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  }
  if (Array.isArray(value)) return value.map((item) => coerceText(item, ' ')).filter(Boolean);
  if (typeof value === 'object') return Object.values(value).map((item) => coerceText(item, ' ')).filter(Boolean);
  const text = coerceText(value);
  return text ? [text] : [];
}

// Szövegmező. allowEmpty: a hiányzó/üres érték '' lesz; különben kemény hiba (fieldDetails-szel).
function readText(value, field, allowEmpty = false, separator = '\n') {
  const text = coerceText(value, separator);
  if (value !== null && value !== undefined && typeof value !== 'string' && text) {
    warnCoerced(field, value, 'nem szöveg érkezett, szöveggé alakítva.');
  }
  if (!text && !allowEmpty) throw fieldError(field, value);
  return text;
}

// Szöveglista legalább `min` elemmel. soft: a túl rövid lista csak figyelmeztetés (nem kritikus kiegészítő blokk).
function readList(value, field, min = 0, { soft = false } = {}) {
  if (value !== null && value !== undefined && !Array.isArray(value)) {
    warnCoerced(field, value, 'tömb helyett más típus érkezett, listává alakítva.');
  }
  const items = coerceList(value);
  if (items.length < min) {
    if (soft) {
      console.warn(`[responseReaders] ${field}: üres vagy hiányzó kiegészítő lista, üresen marad.`);
      return items;
    }
    throw generationError(`Hiányzó vagy üres szöveglista a Gemini válaszában: ${field}.`, 502, { fieldDetails: describeValue(value, field) });
  }
  return items;
}

function readStringArray(value, field) {
  return readList(value, field, 1);
}

// A tevékenységmenet soronként bekezdéstömb; egyetlen szövegből az üres sorok mentén bontjuk.
function readParagraphs(value, field) {
  let paragraphs;
  if (typeof value === 'string') paragraphs = value.split(/\r?\n\s*\r?\n/).map((part) => part.trim()).filter(Boolean);
  else if (Array.isArray(value)) paragraphs = value.map((item) => coerceText(item)).filter(Boolean);
  else paragraphs = coerceList(value);
  if (!paragraphs.length) {
    throw generationError(`Hiányzó vagy üres szövegtömb a Gemini válaszában: ${field}.`, 502, { fieldDetails: describeValue(value, field) });
  }
  return paragraphs;
}

// Az irodalomjegyzék hibatűrő olvasója: a tömböt sortöréssel fűzi össze; hiányzó/üres/hibás érték nem állítja meg a generálást.
// required=true (hallgatói terv): az üres eredmény továbbra is hiba.
function readLiterature(value, field = 'felhasznalt_irodalom', required = false) {
  const text = coerceText(value);
  if (text) return text;
  if (required) throw fieldError(field, value);
  if (value !== null && value !== undefined && value !== '') {
    warnCoerced(field, value, 'nem használható érték, üres szöveggel pótolva.');
  } else {
    console.warn(`[responseReaders] Hiányzó vagy üres ${field} mező a Gemini válaszában, üres szöveggel pótolva.`);
  }
  return '';
}

function readObject(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw generationError(`Hiányzó vagy hibás objektum a Gemini válaszában: ${field}.`, 502, { fieldDetails: describeValue(value, field) });
  }
  return value;
}

// ---- Napi kidolgozási táblázat ----

function clampRows(rows) {
  if (!Array.isArray(rows)) {
    throw generationError('A Gemini válaszában a kidolgozas_tablazat mező nem tömb.', 502, { fieldDetails: describeValue(rows, 'kidolgozas_tablazat') });
  }

  // Validate, but never shorten text, deduplicate notes, or silently remove rows.
  return rows.map((row, index) => {
    const field = `kidolgozas_tablazat[${index}]`;
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw generationError(`Hibás táblázatsor a Gemini válaszában: ${field}.`, 502, { fieldDetails: describeValue(row, field) });
    }
    return {
      ido: typeof row.ido === 'number' && Number.isFinite(row.ido) ? `${row.ido} perc` : readText(row.ido, `${field}.ido`),
      tevekenyseg_menete: readParagraphs(row.tevekenyseg_menete, `${field}.tevekenyseg_menete`),
      modszerek_megjegyzesek: readText(row.modszerek_megjegyzesek, `${field}.modszerek_megjegyzesek`, false, '\n\n')
    };
  });
}

function normalizeTable(rows) {
  const normalized = clampRows(rows);
  if (!normalized.length) {
    throw generationError('A Gemini válaszában a kidolgozas_tablazat üres. Nem készült dokumentum.');
  }
  return normalized;
}

module.exports = {
  generationError, describeValue, parseModelJson, stripAccents, normalizeKey, normalizeKeys,
  coerceText, coerceList, readText, readList, readStringArray, readParagraphs, readLiterature, readObject,
  clampRows, normalizeTable
};
