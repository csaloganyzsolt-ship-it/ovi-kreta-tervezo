'use strict';

// A jogi szövegek (Admin › Jogi szövegek) egyedi HTML-jének megengedőlista-alapú tisztítása. Mentéskor és a nyilvános kiadáskor is lefut;
// a böngésző (site.js) a megjelenítés előtt még egyszer tisztítja (többrétegű védelem).
const sanitizeHtml = require('sanitize-html');

const ALLOWED_TAGS = Object.freeze(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'span', 'blockquote', 'small']);
// A veszélyes elemek a tartalmukkal együtt eltűnnek (nem csak a címkéjük).
const DROP_WITH_CONTENT = Object.freeze(['script', 'style', 'iframe', 'object', 'embed', 'form', 'svg', 'math', 'noscript', 'template', 'textarea', 'select', 'option', 'applet', 'frame', 'frameset', 'link', 'meta', 'base', 'title', 'head']);
const ALLOWED_SCHEMES = Object.freeze(['https', 'http', 'mailto']);
const MAX_CUSTOM_HTML_LENGTH = 200000;

function sanitizeLegalHtml(input) {
  const source = typeof input === 'string' ? input : '';
  return sanitizeHtml(source, {
    allowedTags: [...ALLOWED_TAGS],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
      '*': ['class']
    },
    allowedSchemes: [...ALLOWED_SCHEMES],
    allowedSchemesByTag: {},
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    nonTextTags: [...DROP_WITH_CONTENT],
    transformTags: {
      a: (tagName, attribs) => {
        const next = { ...attribs, rel: 'noopener noreferrer' };
        if (next.target !== '_blank') delete next.target;
        return { tagName, attribs: next };
      }
    }
  }).trim();
}

module.exports = { sanitizeLegalHtml, ALLOWED_TAGS, MAX_CUSTOM_HTML_LENGTH };
