// Script de analíticas propio: anónimo, sin cookies, sin librerías.
(function () {
  if (navigator.doNotTrack === '1') return; // respeta "No rastrear"

  var api = document.currentScript.getAttribute('data-api');
  var visitId = null;
  var pending = []; // eventos que ocurren antes de recibir el id de visita
  var visibleMs = 0;
  var shownAt = document.visibilityState === 'visible' ? Date.now() : null;
  var sent = {};

  function post(path, data) {
    // sendBeacon sobrevive al cierre de la pestaña; text/plain evita el preflight de CORS
    var body = JSON.stringify(data);
    if (navigator.sendBeacon) {
      return navigator.sendBeacon(api + path, new Blob([body], { type: 'text/plain' }));
    }
    fetch(api + path, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } });
  }

  function track(type, meta) {
    var ev = { type: type, meta: (meta || '').slice(0, 255) };
    if (visitId) { ev.visit = visitId; post('/api/analytics/event', ev); } else pending.push(ev);
  }

  // 1) Registrar la visita
  fetch(api + '/api/analytics/visit', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ path: location.pathname, referrer: document.referrer }),
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      visitId = d.id;
      if (!visitId) return;
      pending.forEach(function (ev) { ev.visit = visitId; post('/api/analytics/event', ev); });
      pending = [];
    })
    .catch(function () {});

  // 2) Profundidad de scroll (25/50/75/100 %), cada hito una sola vez
  window.addEventListener('scroll', function () {
    var h = document.documentElement;
    var pct = ((h.scrollTop + window.innerHeight) / h.scrollHeight) * 100;
    [25, 50, 75, 100].forEach(function (m) {
      if (pct >= m - 1 && !sent[m]) { sent[m] = true; track('scroll_' + m); }
    });
  }, { passive: true });

  // 3) Clics en enlaces externos
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && a.hostname && a.hostname !== location.hostname) track('outbound_click', a.hostname);
  });

  // 4) Tiempo realmente visible, enviado al ocultar/cerrar la página
  function flush() {
    if (shownAt) { visibleMs += Date.now() - shownAt; shownAt = null; }
    if (visitId && visibleMs > 0) post('/api/analytics/visit/' + visitId + '/end', { duration_ms: Math.round(visibleMs) });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flush();
    else shownAt = Date.now();
  });
  window.addEventListener('pagehide', flush);
})();
