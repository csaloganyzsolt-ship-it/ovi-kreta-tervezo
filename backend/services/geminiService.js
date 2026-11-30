'use strict';

const FAST_MODEL = 'gemini-3.1-pro-preview';
const PREMIUM_MODEL = 'gemini-3.1-pro-preview';
const { isValidModelName } = require('./settingsService');
const { LITERATURE_PRIORITY_RULE } = require('./literatureRules');

function generationError(message, status = 502) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function buildBlacklistRule(blacklist) {
  if (!blacklist) return '';
  return `SZIGORÚ TILTÁS: a pedagógus az alábbiakat kifejezetten kizárta. Ezeket a témákat, dalokat, eszközöket, szavakat SEHOL ne használd és ne említsd a tervben (sem a táblázatban, sem az eszközlistában, sem a módszereknél), semmilyen formában vagy szinonímával kerülve a használatot: ${JSON.stringify(blacklist)}`;
}

function safeParseJson(text) {
  try {
    return JSON.parse(text);
  } catch (_e) {
    return null;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_MAX_OUTPUT_TOKENS = 24576;
const MAX_OUTPUT_TOKENS_CEILING = 65536;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504, 529]);

const RECITATION_SUFFIX = 'FONTOS: Jogvédett versek és dalok teljes szövegét NE idézd szó szerint, csak a szerzőt, a címet és legfeljebb az első sort add meg!';
const MAX_TOKENS_SUFFIX = 'FONTOS: Az előző válasz túllépte a megengedett hosszt. Fogalmazz tömörebben (rövidebb bekezdések, kevesebb ismétlés), de minden kötelező mezőt adj vissza, valid JSON-ként.';

// Admin vagy hívó által megadott hőmérséklet csak 0–2 közötti szám lehet; egyébként az alapérték.
function resolveTemperature(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 2 ? value : DEFAULT_TEMPERATURE;
}

async function callGemini(prompt, {
  model = FAST_MODEL,
  maxOutputTokens = DEFAULT_MAX_OUTPUT_TOKENS,
  timeoutMs = 120000,
  blacklist = '',
  systemPrompt = '',
  temperature,
  maxRetries = 2,
  maxTimeoutRetries = 1,
  retryDelayMs = (process.env.GEMINI_RETRY_DELAY_MS ? Number(process.env.GEMINI_RETRY_DELAY_MS) : (process.env.NODE_ENV === 'test' ? 10 : 2000))
} = {}, deps = {}) {
  if (!isValidModelName(model)) {
    throw generationError(`Érvénytelen modellnév: ${String(model).slice(0, 60)}.`, 400);
  }
  const env = deps.env || process.env;
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw generationError('Hiányzik a GEMINI_API_KEY szerverbeállítás.', 503);
  }

  const fetchFn = deps.fetch || global.fetch;
  const sleepFn = deps.sleep || sleep;
  const systemText = (systemPrompt ? `${systemPrompt}\n\n` : '') + 'A feladatnak megfelelő, teljes magyar foglalkozástervet adj vissza egyetlen valid JSON objektumban. Ne használj markdown-kódblokkot vagy kísérőszöveget.' + `\n\n${LITERATURE_PRIORITY_RULE}` + (blacklist ? `\n\n${buildBlacklistRule(blacklist)}` : '');

  let tokens = maxOutputTokens;
  let transientRetries = 0;
  let timeoutRetries = 0;
  let recitationRetried = false;
  let maxTokensRetried = false;
  // Exponenciális várakozás az átmeneti hibák között: retryDelayMs, 2×, 4× ...
  const backoff = async (reason) => {
    const delay = retryDelayMs * (2 ** (transientRetries + timeoutRetries - 1));
    console.warn(`[geminiService] ${reason} Újrapróbálkozás ${delay}ms múlva...`);
    await sleepFn(delay);
  };

  for (;;) {
    const suffix = [recitationRetried ? RECITATION_SUFFIX : '', maxTokensRetried ? MAX_TOKENS_SUFFIX : ''].filter(Boolean).join('\n');
    let response;
    let responseText;
    try {
      response = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents: [{ role: 'user', parts: [{ text: suffix ? `${prompt}\n\n${suffix}` : prompt }] }],
          generationConfig: {
            temperature: resolveTemperature(temperature),
            topP: 0.95,
            maxOutputTokens: tokens,
            responseMimeType: 'application/json'
          }
        })
      });
      // A törzs olvasása is az időkorlát alatt fut, ezért ugyanebben a blokkban kezeljük.
      responseText = await response.text();
    } catch (error) {
      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        if (timeoutRetries < maxTimeoutRetries) {
          timeoutRetries += 1;
          await backoff(`Időtúllépés (${Math.round(timeoutMs / 1000)} mp).`);
          continue;
        }
        throw generationError(`A Gemini kérés ${Math.round(timeoutMs / 1000)} másodpercen belül nem fejeződött be.`, 504);
      }
      if (transientRetries < maxRetries) {
        transientRetries += 1;
        await backoff(`Hálózati hiba: ${error.message}.`);
        continue;
      }
      throw generationError(`A Gemini API nem érhető el: ${error.message}`);
    }

    const data = safeParseJson(responseText);

    if (!response.ok) {
      const reason = data?.error?.message || response.statusText || 'Ismeretlen API-hiba';
      const lastError = generationError(`Gemini API (${model}, HTTP ${response.status}): ${reason}`, response.status === 429 ? 429 : (response.status === 503 || response.status === 529 ? 503 : 502));
      if (RETRYABLE_STATUSES.has(response.status) && transientRetries < maxRetries) {
        transientRetries += 1;
        await backoff(`HTTP ${response.status} hiba a Gemini API-tól (${transientRetries}/${maxRetries}. újrapróbálás).`);
        continue;
      }
      throw lastError;
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw generationError('A Gemini API HTTP-válasza nem valid JSON.');
    }

    const candidate = data.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const text = (candidate?.content?.parts || [])
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text).join('');
    console.info('Gemini generation:', {
      model,
      finishReason,
      maxOutputTokens: tokens,
      promptTokens: data.usageMetadata?.promptTokenCount,
      outputTokens: data.usageMetadata?.candidatesTokenCount,
      thoughtTokens: data.usageMetadata?.thoughtsTokenCount,
      outputCharacters: text.length
    });

    if (finishReason === 'MAX_TOKENS') {
      if (!maxTokensRetried) {
        maxTokensRetried = true;
        tokens = Math.min(Math.round(tokens * 1.5), MAX_OUTPUT_TOKENS_CEILING);
        console.warn(`[geminiService] MAX_TOKENS: egy újrapróbálás ${tokens} tokenes kerettel és tömörítési kéréssel.`);
        continue;
      }
      throw generationError('A Gemini elérte a kimeneti tokenkeretet (MAX_TOKENS). A válasz nem teljes; nem jelenítünk meg csonka dokumentumot.');
    }
    if (finishReason === 'RECITATION') {
      if (!recitationRetried) {
        recitationRetried = true;
        console.warn('[geminiService] RECITATION: egy újrapróbálás szó szerinti idézés nélkül.');
        continue;
      }
      throw generationError('A mesterséges intelligencia szerzői jogi okból (jogvédett vers- vagy dalszöveg idézése miatt) nem tudta elkészíteni a tervezetet. Kérjük, próbáld újra, vagy adj meg másik kötelező művet!', 422);
    }
    if (finishReason && finishReason !== 'STOP') {
      throw generationError(`A Gemini megszakította a generálást: ${finishReason}.`);
    }
    if (!text.trim()) {
      throw generationError(`A Gemini nem adott dokumentumot.${data.promptFeedback?.blockReason ? ` Blokkolás: ${data.promptFeedback.blockReason}.` : ''}`);
    }
    return text;
  }
}

module.exports = {
  FAST_MODEL,
  PREMIUM_MODEL,
  callGemini,
  DEFAULT_TEMPERATURE,
  DEFAULT_MAX_OUTPUT_TOKENS,
  RECITATION_SUFFIX,
  resolveTemperature,
  generationError,
  buildBlacklistRule,
  safeParseJson
};
