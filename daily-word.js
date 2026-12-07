// Youooo Daily Word: one shared five-letter word a day, plus unlimited practice.
(function () {
  'use strict';
  const ANSWERS = window.DW_ANSWERS;
  const VALID = new Set(ANSWERS);
  for (let i = 0; i < window.DW_VALID.length; i += 5) VALID.add(window.DW_VALID.slice(i, i + 5));

  const ROWS = 6, LEN = 5;
  const EPOCH = new Date(2026, 11, 6); // puzzle #1 = Dec 6, 2026 (local date)
  const SAVE = 'youooo_daily_word_v1';
  const $ = (id) => document.getElementById(id);
  const gridEl = $('grid'), kbEl = $('kb'), overlayEl = $('overlay'), subEl = $('sub');
  Arcade.bindSoundButton($('soundBtn'));

  // ---------- Saved data ----------
  const blankData = () => ({ stats: { played: 0, wins: 0, streak: 0, maxStreak: 0, dist: [0, 0, 0, 0, 0, 0], lastWin: 0, lastPlayed: 0 }, daily: null, opts: { cb: false, hard: false } });
  let data = Arcade.store.get(SAVE, null) || blankData();
  data = Object.assign(blankData(), data);
  const save = () => Arcade.store.set(SAVE, data);

  // ---------- Day / puzzle number ----------
  function puzzleNumber(d = new Date()) {
    const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const b = Date.UTC(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate());
    return Math.floor((a - b) / 86400000) + 1;
  }
  const answerFor = (n) => ANSWERS[((n - 1) % ANSWERS.length + ANSWERS.length) % ANSWERS.length];

  // ---------- Game state ----------
  let mode = 'daily', game = null, busy = false;
  function newGame(kind) {
    if (kind === 'daily') {
      const n = puzzleNumber();
      if (data.daily && data.daily.n === n) return data.daily;
      data.daily = { n, answer: answerFor(n), guesses: [], done: false, won: false };
      save();
      return data.daily;
    }
    return { n: 0, answer: ANSWERS[Math.floor(Math.random() * ANSWERS.length)], guesses: [], done: false, won: false };
  }
  let current = '';

  // ---------- Scoring ----------
  function score(guess, answer) {
    const res = Array(LEN).fill('absent'), left = {};
    for (let i = 0; i < LEN; i++) { if (guess[i] === answer[i]) res[i] = 'correct'; else left[answer[i]] = (left[answer[i]] || 0) + 1; }
    for (let i = 0; i < LEN; i++) if (res[i] !== 'correct' && left[guess[i]] > 0) { res[i] = 'present'; left[guess[i]]--; }
    return res;
  }

  // ---------- Build board & keyboard ----------
  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    const row = document.createElement('div'); row.className = 'dw-row'; tiles.push([]);
    for (let c = 0; c < LEN; c++) { const t = document.createElement('div'); t.className = 'dw-tile'; row.appendChild(t); tiles[r].push(t); }
    gridEl.appendChild(row);
  }
  const keyEls = {};
  ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'].forEach((line) => {
    const row = document.createElement('div'); row.className = 'dw-kb-row';
    for (const ch of line) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dw-key';
      if (ch === '+') { b.textContent = 'Enter'; b.classList.add('wide'); b.dataset.k = 'Enter'; }
      else if (ch === '-') { b.textContent = '⌫'; b.classList.add('wide'); b.dataset.k = 'Backspace'; b.setAttribute('aria-label', 'Delete'); }
      else { b.textContent = ch; b.dataset.k = ch; keyEls[ch] = b; }
      row.appendChild(b);
    }
    kbEl.appendChild(row);
  });
  kbEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { press(b.dataset.k); b.blur(); } });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!overlayEl.hidden) { if (e.key === 'Escape') Arcade.overlay(overlayEl, null); return; }
    if (e.key === 'Enter' || e.key === 'Backspace' || /^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); press(e.key.length === 1 ? e.key.toLowerCase() : e.key); }
  });

  // ---------- Rendering ----------
  const rank = { absent: 1, present: 2, correct: 3 };
  function render() {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < LEN; c++) {
      const t = tiles[r][c]; t.className = 'dw-tile'; t.textContent = '';
    }
    Object.values(keyEls).forEach((k) => { k.className = 'dw-key'; });
    const best = {};
    game.guesses.forEach((g, r) => {
      const res = score(g, game.answer);
      for (let c = 0; c < LEN; c++) {
        tiles[r][c].textContent = g[c]; tiles[r][c].classList.add(res[c]);
        if (!best[g[c]] || rank[res[c]] > rank[best[g[c]]]) best[g[c]] = res[c];
      }
    });
    Object.entries(best).forEach(([ch, s]) => keyEls[ch] && keyEls[ch].classList.add(s));
    const r = game.guesses.length;
    if (r < ROWS) for (let c = 0; c < current.length; c++) { tiles[r][c].textContent = current[c]; tiles[r][c].classList.add('filled'); }
    subEl.textContent = mode === 'daily' ? `Puzzle #${game.n}` : 'Practice: unlimited words';
    // When the game is over the keyboard can't type, so say so clearly instead of looking broken.
    let done = $('dwDone');
    if (!done) { done = document.createElement('div'); done.id = 'dwDone'; done.className = 'dw-done'; kbEl.parentNode.insertBefore(done, kbEl); done.addEventListener('click', (e) => { const b = e.target.closest('[data-done]'); if (!b) return; if (b.dataset.done === 'practice') setMode('practice', true); else showEnd(); }); }
    if (game.done && !busy) {
      done.hidden = false;
      done.innerHTML = mode === 'daily'
        ? `<span>${game.won ? '✅ You solved today\'s word!' : '❌ Out of guesses today.'} New word in <b>${timeToMidnight()}</b></span><button type="button" class="ag-btn" data-done="practice">▶ Play practice words</button>`
        : `<span>${game.won ? '✅ Solved!' : '❌ The word was <b>' + game.answer.toUpperCase() + '</b>'}</span><button type="button" class="ag-btn" data-done="practice">▶ Next word</button>`;
    } else done.hidden = true;
    kbEl.classList.toggle('dw-kb-off', !!game.done);
    const s = data.stats;
    $('streak').textContent = s.streak; $('played').textContent = s.played; $('winpct').textContent = s.played ? Math.round(s.wins / s.played * 100) : 0;
    document.body.classList.toggle('cb', !!data.opts.cb);
  }

  // ---------- Input ----------
  function press(k) {
    if (busy) return;
    if (game.done) { if (overlayEl.hidden) { Arcade.toast(mode === 'daily' ? 'Today\'s word is finished — tap ▶ Play practice words' : 'Tap ▶ Next word'); } return; }
    if (k === 'Backspace') { current = current.slice(0, -1); render(); return; }
    if (k === 'Enter') { submit(); return; }
    if (/^[a-z]$/.test(k) && current.length < LEN) { current += k; render(); Arcade.play('tap'); }
  }
  function shake(msg) {
    const row = gridEl.children[game.guesses.length];
    row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
    Arcade.toast(msg); Arcade.play('bad');
  }
  function hardModeProblem(guess) {
    for (const g of game.guesses) {
      const res = score(g, game.answer);
      for (let i = 0; i < LEN; i++) {
        if (res[i] === 'correct' && guess[i] !== g[i]) return `Letter ${i + 1} must be ${g[i].toUpperCase()}`;
        if (res[i] === 'present' && !guess.includes(g[i])) return `Guess must contain ${g[i].toUpperCase()}`;
      }
    }
    return '';
  }
  function submit() {
    if (current.length < LEN) return shake('Not enough letters');
    if (!VALID.has(current)) return shake('Not in word list');
    if (data.opts.hard) { const p = hardModeProblem(current); if (p) return shake(p); }
    const guess = current, r = game.guesses.length, res = score(guess, game.answer);
    game.guesses.push(guess); current = ''; busy = true;
    if (mode === 'daily') save();
    // flip animation, then reveal colors
    tiles[r].forEach((t, c) => {
      setTimeout(() => {
        t.classList.add('flip');
        setTimeout(() => { t.classList.add(res[c]); Arcade.play('move'); }, 250);
      }, c * 260);
    });
    setTimeout(() => {
      busy = false; render();
      const won = guess === game.answer, lost = !won && game.guesses.length === ROWS;
      if (won || lost) { finish(won); render(); }
    }, LEN * 260 + 300);
  }
  const PRAISE = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'];
  function finish(won) {
    game.done = true; game.won = won;
    if (mode === 'daily') {
      const s = data.stats; s.played++; s.lastPlayed = game.n;
      if (won) {
        s.wins++; s.dist[game.guesses.length - 1]++;
        s.streak = s.lastWin === game.n - 1 ? s.streak + 1 : 1; s.lastWin = game.n; s.maxStreak = Math.max(s.maxStreak, s.streak);
      } else s.streak = 0;
      save(); Arcade.recordPlay('daily-word');
    }
    render();
    if (won) {
      const r = game.guesses.length - 1;
      tiles[r].forEach((t, c) => setTimeout(() => { t.classList.remove('flip'); t.classList.add('win'); }, c * 90));
      Arcade.toast(PRAISE[r]); Arcade.play('win');
    } else { Arcade.toast(game.answer.toUpperCase()); Arcade.play('over'); }
    setTimeout(showEnd, won ? 1500 : 1800);
  }

  // ---------- Share ----------
  function shareText() {
    const rows = game.guesses.map((g) => score(g, game.answer).map((s) => s === 'correct' ? (data.opts.cb ? '🟧' : '🟩') : s === 'present' ? (data.opts.cb ? '🟦' : '🟨') : '⬛').join(''));
    const head = `Youooo Daily Word #${game.n} ${game.won ? game.guesses.length : 'X'}/6${data.opts.hard ? '*' : ''}`;
    return `${head}\n\n${rows.join('\n')}\n\ngame.youooo.com/daily-word.html`;
  }
  async function share() {
    const text = shareText();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); Arcade.toast('Copied! Paste it anywhere'); }
    catch (e) { prompt('Copy your result:', text); }
  }

  // ---------- Panels ----------
  function timeToMidnight() {
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((next - now) / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, '0')).join(':');
  }
  let tick = 0;
  function statsHtml() {
    const s = data.stats, max = Math.max(1, ...s.dist), last = mode === 'daily' && game.done && game.won ? game.guesses.length : 0;
    return `<div class="dw-stats"><div><b>${s.played}</b><small>Played</small></div><div><b>${s.played ? Math.round(s.wins / s.played * 100) : 0}</b><small>Win %</small></div><div><b>${s.streak}</b><small>Streak</small></div><div><b>${s.maxStreak}</b><small>Best streak</small></div></div>
      <div class="dw-dist">${s.dist.map((v, i) => `<div>${i + 1}<span class="${i + 1 === last ? 'hi' : ''}" style="width:${Math.max(8, v / max * 100)}%">${v}</span></div>`).join('')}</div>`;
  }
  function optsHtml() {
    return `<div class="dw-opts"><button type="button" data-opt="hard" aria-pressed="${!!data.opts.hard}">Hard mode</button><button type="button" data-opt="cb" aria-pressed="${!!data.opts.cb}">High contrast</button></div>`;
  }
  function bindPanel() {
    overlayEl.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.opt;
      if (k === 'hard' && game.guesses.length && !game.done) { Arcade.toast('Change hard mode before your first guess'); return; }
      data.opts[k] = !data.opts[k]; save(); b.setAttribute('aria-pressed', String(data.opts[k])); render();
    }));
    const sh = overlayEl.querySelector('[data-act=share]'); if (sh) sh.addEventListener('click', share);
    const pr = overlayEl.querySelector('[data-act=practice]'); if (pr) pr.addEventListener('click', () => { Arcade.overlay(overlayEl, null); setMode('practice', true); });
    const cl = overlayEl.querySelector('[data-act=close]'); if (cl) cl.addEventListener('click', () => Arcade.overlay(overlayEl, null));
    clearInterval(tick);
    const nx = overlayEl.querySelector('#dwNext'); if (nx) tick = setInterval(() => { if (overlayEl.hidden) { clearInterval(tick); return; } nx.textContent = timeToMidnight(); if (puzzleNumber() !== data.daily.n) location.reload(); }, 1000);
  }
  function showEnd() {
    if (mode === 'practice') {
      Arcade.overlay(overlayEl, `<h2>${game.won ? PRAISE[game.guesses.length - 1] : 'So close!'}</h2><p>The word was</p><div class="dw-answer">${game.answer.toUpperCase()}</div><div class="ag-actions"><button class="ag-btn" type="button" data-act="practice">New word</button><button class="ag-btn ghost" type="button" data-act="close">Close</button></div>`);
      bindPanel(); return;
    }
    Arcade.overlay(overlayEl, `<h2>${game.won ? PRAISE[game.guesses.length - 1] : 'Better luck tomorrow'}</h2>
      ${game.won ? '' : `<p>The word was</p><div class="dw-answer">${game.answer.toUpperCase()}</div>`}
      ${statsHtml()}
      <p class="dw-next">Next word in <b id="dwNext">${timeToMidnight()}</b></p>
      <div class="ag-actions"><button class="ag-btn" type="button" data-act="share">Share result</button><button class="ag-btn ghost" type="button" data-act="practice">Play practice words</button></div>
      ${optsHtml()}`);
    bindPanel();
  }
  function showStats() {
    Arcade.overlay(overlayEl, `<h2>Statistics</h2>${statsHtml()}${mode === 'daily' && game.done ? `<p class="dw-next">Next word in <b id="dwNext">${timeToMidnight()}</b></p><div class="ag-actions"><button class="ag-btn" type="button" data-act="share">Share result</button><button class="ag-btn ghost" type="button" data-act="close">Close</button></div>` : '<div class="ag-actions"><button class="ag-btn ghost" type="button" data-act="close">Close</button></div>'}${optsHtml()}`);
    bindPanel();
  }
  $('statsBtn').addEventListener('click', showStats);
  setInterval(() => { if (game.done) render(); }, 30000);   // keep the "new word in" countdown fresh

  // ---------- Modes ----------
  let practiceGame = null;
  function setMode(m, fresh) {
    mode = m; current = '';
    $('modeDaily').setAttribute('aria-pressed', String(m === 'daily'));
    $('modePractice').setAttribute('aria-pressed', String(m === 'practice'));
    if (m === 'daily') game = newGame('daily');
    else { if (fresh || !practiceGame || practiceGame.done) practiceGame = newGame('practice'); game = practiceGame; }
    render();
  }
  $('modeDaily').addEventListener('click', () => setMode('daily'));
  $('modePractice').addEventListener('click', () => setMode('practice'));

  // Streak breaks if a day was skipped.
  const today = puzzleNumber();
  if (data.stats.lastWin && data.stats.lastWin < today - 1 && !(data.daily && data.daily.n === today && data.daily.won)) { data.stats.streak = 0; save(); }

  setMode('daily');
  if (game.done) setTimeout(showEnd, 300);
  else if (!data.stats.played && !game.guesses.length) {
    Arcade.overlay(overlayEl, `<h2>Daily Word</h2><p>Guess the hidden five-letter word in six tries. Colors show how close you are. Everyone gets the same word today.</p><div class="ag-actions"><button class="ag-btn" type="button" data-act="close">Play</button></div>`);
    bindPanel();
  }
  window.__dw = { get game() { return game; }, data: () => data, score };
})();
