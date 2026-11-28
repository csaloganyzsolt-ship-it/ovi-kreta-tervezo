// Az adatvedelem.html böngészős kiegészítése: a statikus (JS nélkül is teljes) szöveget csak akkor írja felül,
// ha az Admin Központban egyedi HTML van beállítva. Hiba vagy alapértelmezett mód esetén a statikus szöveg marad.
(function () {
  'use strict';
  if (typeof loadPublicLegal !== 'function' || typeof sanitizeLegalHtml !== 'function' || typeof resolveLegalPlaceholders !== 'function') return;
  loadPublicLegal().then((data) => {
    if (!data || !data.documents) return;
    document.querySelectorAll('[data-legal-section]').forEach((section) => {
      const doc = data.documents[section.dataset.legalSection];
      const body = section.querySelector('.legal-section-body');
      if (body && doc && doc.mode === 'custom_html' && typeof doc.html === 'string' && doc.html.trim()) {
        body.innerHTML = sanitizeLegalHtml(resolveLegalPlaceholders(doc.html));
      }
    });
  });
})();
