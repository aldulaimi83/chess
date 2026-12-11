/* Youooo Games play tracking.
   Sends anonymous counts to GoatCounter (no cookies, no personal data):
   - one page view per page, with where the visitor came from
   - game events: "play" (first tap/key), time played (1m/3m/10m), levels started/cleared
   Games call window.ytrack('level-3') etc. Each event is counted once per page load.
   Dashboard: https://youooogames.goatcounter.com */
(function () {
  'use strict';
  var CODE = 'youooogames';
  var ENDPOINT = 'https://' + CODE + '.goatcounter.com/count';
  var off = location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) || navigator.webdriver;
  var page = location.pathname.replace(/^\/+/, '').replace(/\.html$/, '') || 'index';
  var hubs = { index: 1, games: 1, dashboard: 1, offline: 1 };
  var sent = {};

  function send(path, title, isEvent) {
    if (off) return;
    var q = 'p=' + encodeURIComponent(path) +
      '&t=' + encodeURIComponent(title || path) +
      (isEvent ? '&e=true' : '&r=' + encodeURIComponent(document.referrer || '') + '&q=' + encodeURIComponent(location.search)) +
      '&s=' + encodeURIComponent(screen.width + ',' + screen.height + ',' + (window.devicePixelRatio || 1)) +
      '&rnd=' + Math.random().toString(36).slice(2);
    try { var img = new Image(); img.src = ENDPOINT + '?' + q; } catch (e) { /* never break a game */ }
  }

  // levels 1-30 are counted exactly; higher levels are grouped into milestones
  // (level-50+ means levels 50-74) so one long session doesn't flood the dashboard
  var STEPS = [30, 40, 50, 75, 100, 150, 200, 300, 500, 1000];
  function bucket(name) {
    var m = /^(.*-)(\d+)$/.exec(name);
    if (!m) return name;
    var n = +m[2];
    if (n <= 30) return name;
    var b = 30;
    for (var i = 0; i < STEPS.length && STEPS[i] <= n; i++) b = STEPS[i];
    return m[1] + b + '+';
  }

  function ytrack(name) {
    if (!name) return;
    var key = page + '/' + bucket(String(name).toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
    if (sent[key]) return;
    sent[key] = 1;
    send(key, key.replace('/', ': '), true);
  }
  window.ytrack = ytrack;

  send('/' + (page === 'index' ? '' : page), document.title, false);
  if (hubs[page]) return;

  // time actually spent playing: counts seconds while the tab is visible
  // and the player touched/pressed something in the last 60 seconds
  var started = false, active = 0, lastInput = 0;
  var marks = [[60, 'time-1m'], [180, 'time-3m'], [600, 'time-10m']];
  function onInput() {
    lastInput = Date.now();
    if (!started) { started = true; ytrack('play'); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) {
    window.addEventListener(t, onInput, { capture: true, passive: true });
  });
  setInterval(function () {
    if (!started || document.hidden || Date.now() - lastInput > 60000) return;
    active += 5;
    while (marks.length && active >= marks[0][0]) ytrack(marks.shift()[1]);
  }, 5000);
})();
