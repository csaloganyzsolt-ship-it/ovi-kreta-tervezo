'use strict';

// A Gemini-válasz szigorú olvasói: hiányzó vagy hibás mezőnél hibát dobnak, soha nem találnak ki tartalmat.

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

function readText(value, field, allowEmpty = false) {
  if (value === null || value === undefined) {
    if (allowEmpty) return '';
    throw fieldError(field, value);
  }
  if (typeof value !== 'string') {
    throw fieldError(field, value);
  }
  if (!allowEmpty && !value.trim()) {
    throw fieldError(field, value);
  }
  return value.trim();
}

// Az irodalomjegyzék hibatűrő olvasója: a tömböt sortöréssel fűzi össze; hiányzó/üres/hibás érték nem állítja meg a generálást.
// required=true (hallgatói terv): az üres eredmény továbbra is hiba.
function readLiterature(value, field = 'felhasznalt_irodalom', required = false) {
  let text = '';
  if (typeof value === 'string') {
    text = value.trim();
  } else if (Array.isArray(value)) {
    text = value
      .map((item) => (typeof item === 'string' ? item.trim() : (item && typeof item === 'object' ? Object.values(item).filter((v) => typeof v === 'string').join(' ').trim() : '')))
      .filter(Boolean)
      .join('\n');
  }
  if (text) return text;
  if (required) throw fieldError(field, value);
  if (value !== null && value !== undefined && value !== '') {
    console.warn(`[responseReaders] Nem használható ${field} mező, üres szöveggel pótolva:`, JSON.stringify(describeValue(value, field)));
  } else {
    console.warn(`[responseReaders] Hiányzó vagy üres ${field} mező a Gemini válaszában, üres szöveggel pótolva.`);
  }
  return '';
}

function readStringArray(value, field) {
  if (!Array.isArray(value) || !value.length) {
    throw generationError(`Hiányzó vagy üres szövegtömb a Gemini válaszában: ${field}.`);
  }
  return value.map((part, index) => readText(part, `${field}[${index}]`));
}

// A tevékenységmenet soronként bekezdéstömb; egyetlen szövegből az üres sorok mentén bontjuk.
function readParagraphs(value, field) {
  const paragraphs = typeof value === 'string'
    ? value.split(/\r?\n\s*\r?\n/).map((part) => part.trim()).filter(Boolean)
    : value;
  return readStringArray(paragraphs, field);
}

function clampRows(rows) {
  if (!Array.isArray(rows)) {
    throw generationError('A Gemini válaszában a kidolgozas_tablazat mező nem tömb.');
  }

  // Validate, but never shorten text, deduplicate notes, or silently remove rows.
  return rows.map((row, index) => {
    const field = `kidolgozas_tablazat[${index}]`;
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw generationError(`Hibás táblázatsor a Gemini válaszában: ${field}.`);
    }
    return {
      ido: readText(row.ido, `${field}.ido`),
      tevekenyseg_menete: readParagraphs(row.tevekenyseg_menete, `${field}.tevekenyseg_menete`),
      modszerek_megjegyzesek: readText(row.modszerek_megjegyzesek, `${field}.modszerek_megjegyzesek`)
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

module.exports = { generationError, describeValue, readLiterature, readText, readStringArray, readParagraphs, clampRows, normalizeTable };
