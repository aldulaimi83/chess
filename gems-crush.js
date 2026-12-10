// Gems Crush: drawing, input, level map and rewards. Game rules live in gems-core.js.
(function () {
  'use strict';
  const C = window.GemsCore, N = C.N;
  if (window.GEMS_LEVELS) C.setMoves(window.GEMS_LEVELS);
  const $ = (id) => document.getElementById(id);
  const canvas = $('board'), overlayEl = $('overlay');
  Arcade.bindSoundButton($('soundBtn'));

  const COLORS = [['#ff6b6b', '#c92a2a'], ['#ffa94d', '#d9480f'], ['#ffe066', '#e0a800'], ['#69db7c', '#2b8a3e'], ['#4dabf7', '#1864ab'], ['#b197fc', '#6741d9']];
  const GEM_NAMES = ['Ruby', 'Amber', 'Topaz', 'Emerald', 'Sapphire', 'Amethyst'];
  const BOOSTS = {
    hammer: { ico: '🔨', name: 'Hammer', desc: 'Smash any gem, ice or crate' },
    swap: { ico: '🔄', name: 'Free swap', desc: 'Swap any two neighbours' },
    shuffle: { ico: '🔀', name: 'Shuffle', desc: 'Mix up the board' },
    moves: { ico: '➕', name: '+5 moves', desc: 'Five extra moves' },
    startLine: { ico: '⚡', name: 'Line start', desc: 'Start with 2 line gems' },
    startBomb: { ico: '💣', name: 'Bomb start', desc: 'Start with a bomb' },
    startColor: { ico: '🌈', name: 'Rainbow start', desc: 'Start with a rainbow gem' }
  };
  const DAILY = [['hammer', 1], ['startLine', 1], ['swap', 1], ['startBomb', 1], ['shuffle', 1], ['moves', 2], ['startColor', 1]];
  const CHEST_EVERY = 15;

  // ---------- Save data ----------
  const SAVE = 'gems2_save';
  const fresh = () => ({ unlocked: 1, stars: {}, best: {}, boosts: { hammer: 3, swap: 2, shuffle: 2, moves: 2, startLine: 1, startBomb: 1, startColor: 0 }, chest: 0, daily: { last: '', streak: 0 }, winStreak: 0, seenHelp: {}, gems: 50 });
  let save = Object.assign(fresh(), Arcade.store.get(SAVE, null) || {});
  save.boosts = Object.assign(fresh().boosts, save.boosts || {});
  if (typeof save.gems !== 'number') save.gems = 50;   // starter gems for existing players
  // Continuing after running out of moves costs gems, and the price goes up each time in the same attempt.
  const CONTINUE_PRICE = [40, 80, 150];
  let continues = 0;
  const continuePrice = () => CONTINUE_PRICE[Math.min(continues, CONTINUE_PRICE.length - 1)];
  if (!Arcade.store.get(SAVE, null)) { const old = Arcade.store.get('gems_best_level', 1); if (old > 1) save.unlocked = Math.min(old, 40); }
  const persist = () => Arcade.store.set(SAVE, save);
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

  // ---------- Sounds ----------
  const SFX = (() => {
    let ac = null;
    const ctx = () => { if (Arcade.muted) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } };
    function tone(freq, dur, type = 'triangle', vol = 0.08, delay = 0, slideTo = null) {
      const a = ctx(); if (!a) return;
      const t = a.currentTime + delay, o = a.createOscillator(), gn = a.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gn).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(dur, vol = 0.12, from = 1800, to = 200, delay = 0) {
      const a = ctx(); if (!a) return;
      const t = a.currentTime + delay, len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
      gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(gn).connect(a.destination); src.start(t);
    }
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
    return {
      select() { tone(880, 0.05, 'sine', 0.05); },
      swap() { tone(420, 0.07, 'triangle', 0.06, 0, 620); },
      bad() { tone(240, 0.1, 'square', 0.05); tone(170, 0.16, 'square', 0.05, 0.08); },
      match(ch) { const i = Math.min(ch - 1, scale.length - 3); tone(scale[i], 0.09, 'triangle', 0.08); tone(scale[i + 2], 0.14, 'triangle', 0.07, 0.06); },
      line() { noise(0.35, 0.14, 3000, 400); tone(900, 0.25, 'sawtooth', 0.03, 0, 300); },
      bomb() { noise(0.5, 0.22, 900, 80); tone(110, 0.45, 'sine', 0.2, 0, 40); },
      fish() { tone(700, 0.18, 'sine', 0.06, 0, 1400); tone(1400, 0.1, 'sine', 0.05, 0.16); },
      rainbow() { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.18, 'sine', 0.06, i * 0.05)); noise(0.6, 0.06, 6000, 2000); },
      ice() { tone(2200, 0.08, 'sine', 0.05); noise(0.15, 0.08, 6000, 3000); },
      crate() { noise(0.18, 0.16, 500, 120); tone(140, 0.12, 'square', 0.05); },
      jelly() { tone(330, 0.12, 'sine', 0.05, 0, 520); },
      nut() { [659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, 'triangle', 0.08, i * 0.07)); },
      combo(n) { const b = 440 + n * 60; tone(b, 0.12, 'square', 0.045); tone(b * 1.25, 0.12, 'square', 0.045, 0.09); tone(b * 1.5, 0.22, 'square', 0.045, 0.18); },
      hammer() { noise(0.2, 0.2, 1200, 150); tone(160, 0.2, 'sine', 0.15, 0, 60); },
      shuffle() { for (let i = 0; i < 8; i++) tone(500 + Math.random() * 500, 0.05, 'triangle', 0.04, i * 0.04); },
      boost() { tone(660, 0.08, 'sine', 0.07); tone(990, 0.16, 'sine', 0.07, 0.07); },
      star(i) { tone(784 + i * 196, 0.25, 'triangle', 0.09); tone(1568 + i * 196, 0.2, 'sine', 0.05, 0.05); },
      win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.11)); },
      lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.16)); },
      chest() { noise(0.3, 0.1, 400, 2000); [523, 784, 1047, 1568, 2093].forEach((f, i) => tone(f, 0.25, 'sine', 0.07, 0.25 + i * 0.08)); }
    };
  })();

  // ---------- State ----------
  let g = null, game = null, size = 520, cell = 65, state = 'map', busy = false, mode = null;
  let views = new Map(), jellyView = [], selected = null, drag = null, idle = 0, hintCells = null;
  let floaters = [], sparks = [], particles = [], banner = null, shake = 0, levelN = 1, chosenStart = {};
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  function resize() {
    const side = window.innerWidth > window.innerHeight && window.innerHeight < 520;
    const avail = Math.min($('stage').clientWidth - 24 - (side ? 230 : 0), Arcade.space(side ? 24 : (window.innerHeight < 700 ? 170 : 215)), 560);
    size = Math.max(200, Math.floor(avail / N) * N); cell = size / N;
    g = Arcade.fitCanvas(canvas, size, size);
  }

  // ---------- Views (what is on screen) ----------
  function syncViews(snap, spawned) {
    const seen = new Set();
    const startY = new Map(); (spawned || []).forEach((s) => startY.set(s.id, s.from - 1));
    snap.grid.forEach((row, r) => row.forEach((p, c) => {
      if (!p) return; seen.add(p.id);
      let v = views.get(p.id);
      if (!v) { v = { id: p.id, x: c, y: startY.has(p.id) ? startY.get(p.id) : r, scale: 1, alpha: 1, dying: false }; views.set(p.id, v); }
      Object.assign(v, { kind: p.kind, type: p.type, special: p.special, ice: p.ice, hp: p.hp, r, c });
    }));
    views.forEach((v, id) => { if (!seen.has(id) && !v.dying) views.delete(id); });
    jellyView = snap.jelly.map((row) => row.slice());
  }
  function settled() { for (const v of views.values()) if (!v.dying && (Math.abs(v.y - v.r) > 0.01 || Math.abs(v.x - v.c) > 0.01)) return false; return true; }
  const waitSettled = () => new Promise((res) => { const t0 = performance.now(); const f = () => (settled() || performance.now() - t0 > 2500 ? res() : requestAnimationFrame(f)); f(); });

  // ---------- HUD ----------
  function goalChip(s) {
    if (s.kind === 'score') return `<div class="gc-chip${s.left ? '' : ' done'}"><span class="gi">⭐</span><b>${s.left ? s.left.toLocaleString() : '✓'}</b><small>points</small></div>`;
    if (s.kind === 'collect') return `<div class="gc-chip${s.left ? '' : ' done'}"><span class="gi gem-dot" style="--a:${COLORS[s.type][0]};--b:${COLORS[s.type][1]}"></span><b>${s.left || '✓'}</b><small>${GEM_NAMES[s.type]}</small></div>`;
    const map = { jelly: ['🟪', 'jelly'], crates: ['📦', 'crates'], ice: ['🧊', 'ice'], nuts: ['🌰', 'acorns'] };
    const [ico, lbl] = map[s.kind];
    return `<div class="gc-chip${s.left ? '' : ' done'}"><span class="gi">${ico}</span><b>${s.left || '✓'}</b><small>${lbl}</small></div>`;
  }
  function hud(snap) {
    snap = snap || (game && game.snapshot());
    if (!snap) return;
    $('level').textContent = levelN; $('moves').textContent = snap.moves; $('score').textContent = snap.score.toLocaleString();
    $('goals').innerHTML = snap.goals.map(goalChip).join('');
    const st = game.spec.stars, top = st[2] * 1.05;
    $('starFill').style.width = Math.min(100, (snap.score / top) * 100) + '%';
    [0, 1, 2].forEach((i) => { const m = $('starMark' + i); m.style.left = Math.min(97, (st[i] / top) * 100) + '%'; m.classList.toggle('on', snap.score >= st[i] && (i > 0 || game.won())); });
    $('moves').parentElement.classList.toggle('low', snap.moves <= 5);
  }
  function paintBoosts() {
    document.querySelectorAll('.gc-boost').forEach((b) => {
      const k = b.dataset.boost; b.querySelector('b').textContent = save.boosts[k];
      b.disabled = save.boosts[k] <= 0 || state !== 'play';
      b.classList.toggle('active', mode === k);
    });
  }
  function tip(t) { $('tip').textContent = t || ''; }

  // ---------- Playing out a move ----------
  const WORDS = ['', '', 'Sweet!', 'Great!', 'Amazing!', 'Spectacular!', 'Unstoppable!', 'Legendary!'];
  let fast = false, skipAll = false;
  async function playPhases(phases, before) {
    for (const ph of phases) {
      if (skipAll) { const last = phases[phases.length - 1]; if (last.snap) { syncViews(last.snap); hud(last.snap); } break; }
      if (ph.swap && before) {
        const A = before.grid[ph.swap[0][0]][ph.swap[0][1]], B = before.grid[ph.swap[1][0]][ph.swap[1][1]];
        const va = A && views.get(A.id), vb = B && views.get(B.id);
        if (va) { va.r = ph.swap[1][0]; va.c = ph.swap[1][1]; }
        if (vb) { vb.r = ph.swap[0][0]; vb.c = ph.swap[0][1]; }
        SFX.swap(); await waitSettled();
      }
      if (ph.shuffle) { SFX.shuffle(); showBanner('Shuffle!', '#4dabf7'); }
      let longest = 0;
      ph.effects.forEach((e) => {
        sparks.push(Object.assign({ life: 1 }, e));
        if (e.kind === 'row' || e.kind === 'col') SFX.line();
        else if (e.kind === 'bomb') { SFX.bomb(); shake = Math.max(shake, 6 + 4 * (e.radius || 1)); }
        else if (e.kind === 'fish') { SFX.fish(); longest = Math.max(longest, 330); }
        else if (e.kind === 'color' || e.kind === 'mega') { SFX.rainbow(); shake = 10; longest = Math.max(longest, 260); }
        else if (e.kind === 'hammer') { SFX.hammer(); shake = 8; }
      });
      if (longest) await wait(fast ? longest / 3 : longest);
      ph.cleared.forEach((x) => { const v = views.get(x.id); if (v) { v.dying = true; burst(x.c, x.r, x.type, x.kind === 'crate' ? 10 : 6); } });
      ph.created.forEach((x) => {
        const snapP = ph.snap && findInSnap(ph.snap, x.id);
        views.set(x.id, { id: x.id, x: x.c, y: x.r, r: x.r, c: x.c, scale: 1.6, alpha: 1, dying: false, kind: 'gem', type: snapP ? snapP.type : -1, special: snapP ? snapP.special : null, ice: 0, hp: 0 });
      });
      ph.collected.forEach((x) => { const v = views.get(x.id); if (v) v.dying = true; SFX.nut(); showBanner('Acorn home!', '#ffc078'); });
      let hitIce = false, hitCrate = false, hitJelly = false;
      ph.hits.forEach((h) => { if (h.kind === 'ice') hitIce = true; if (h.kind === 'crate') hitCrate = true; if (h.kind === 'jelly') { hitJelly = true; jellyView[h.r][h.c] = h.left; } });
      if (hitIce) SFX.ice(); if (hitCrate) SFX.crate(); if (hitJelly) SFX.jelly();
      if (ph.cleared.length || ph.hits.length) SFX.match(ph.cascade);
      if (ph.banner) { showBanner(ph.banner, '#ff8a1f'); SFX.combo(5); }
      else if (ph.cascade >= 2 && !ph.bonus) { showBanner(WORDS[Math.min(ph.cascade, 7)], ph.cascade >= 4 ? '#ff8a1f' : '#ffe066'); if (ph.cascade >= 3) SFX.combo(ph.cascade); }
      if (ph.gain) floatScore(ph);
      if (ph.cleared.length || ph.created.length || ph.collected.length) await wait(fast ? 70 : 210);
      if (ph.snap) { syncViews(ph.snap, ph.spawned); hud(ph.snap); }
      await waitSettled();
    }
  }
  function findInSnap(snap, id) { for (const row of snap.grid) for (const p of row) if (p && p.id === id) return p; return null; }
  function floatScore(ph) {
    let sx = 0, sy = 0, n = 0;
    ph.cleared.forEach((x) => { sx += x.c; sy += x.r; n++; });
    if (!n) { ph.hits.forEach((h) => { sx += h.c; sy += h.r; n++; }); }
    if (!n) return;
    floaters.push({ x: (sx / n + 0.5) * cell, y: (sy / n + 0.5) * cell, text: '+' + ph.gain.toLocaleString(), life: 1 });
  }
  function burst(c, r, type, count) {
    const col = type >= 0 ? COLORS[type][0] : type === -2 ? '#c4935a' : '#ffffff';
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.28, s = 0.02 + Math.random() * 0.06; particles.push({ x: c + 0.5, y: r + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.03, life: 1, col }); }
  }
  function showBanner(text, color) { banner = { text, color: color || '#ffe066', life: 1 }; }

  // ---------- Level flow ----------
  function startLevel(n) {
    window.ytrack && ytrack('level-' + n);
    continues = 0;
    levelN = n;
    game = new C.Game(C.levelSpec(n));
    // Win streak and start boosters place specials before the first move.
    const extras = [];
    const streak = Math.min(3, save.winStreak);
    if (streak >= 1) extras.push('line');
    if (streak >= 2) extras.push('bomb');
    if (streak >= 3) extras.push('fish');
    Object.keys(chosenStart).forEach((k) => { if (chosenStart[k] && save.boosts[k] > 0) { save.boosts[k]--; if (k === 'startLine') extras.push('line', 'line'); if (k === 'startBomb') extras.push('bomb'); if (k === 'startColor') extras.push('color'); } });
    chosenStart = {}; persist();
    extras.forEach((s) => game.addSpecialRandom(s));
    views = new Map(); syncViews(game.snapshot());
    views.forEach((v) => { v.y = v.r - N - 1 - Math.random() * 2; });
    state = 'play'; busy = false; mode = null; selected = null; hintCells = null; idle = 0;
    Arcade.overlay(overlayEl, null); hud(); paintBoosts(); tip('');
    $('pauseBtn').textContent = '⏸';
    if (extras.length && streak) setTimeout(() => showBanner(`Win streak ×${save.winStreak}!`, '#ff8a1f'), 600);
    Arcade.recordPlay('gems-crush');
  }

  async function afterMove() {
    paintBoosts();
    if (game.won()) return levelWon();
    if (game.moves <= 0) return outOfMoves();
    if (game.moves === 5) tip('5 moves left!');
    busy = false;
  }
  async function levelWon() {
    window.ytrack && ytrack('clear-level-' + levelN);
    state = 'bonus'; busy = true; mode = null; paintBoosts(); tip('');
    const me = game;
    if (game.moves > 0) {
      showBanner('Gem Fever!', '#ff8a1f'); SFX.combo(6); tip('Tap the board to skip'); await wait(700);
      const before = game.snapshot();
      fast = true; skipAll = false;
      await playPhases(game.bonusBlast(12), before);
      fast = false; skipAll = false; tip('');
    }
    if (me !== game || state !== 'bonus') return;
    state = 'won'; SFX.win();
    const stars = game.stars(), n = levelN, first = !save.stars[n];
    const newStars = Math.max(0, stars - (save.stars[n] || 0));
    save.stars[n] = Math.max(save.stars[n] || 0, stars);
    save.best[n] = Math.max(save.best[n] || 0, game.score);
    save.unlocked = Math.max(save.unlocked, n + 1);
    save.winStreak = (save.winStreak || 0) + 1;
    const rewards = [];
    if (first || Math.random() < 0.35) rewards.push(randomReward(n));
    if (first && stars === 3) rewards.push(randomReward(n + 7));
    rewards.forEach((k) => { save.boosts[k]++; });
    const gemsWon = 5 + stars * 5 + (first ? 10 : 0) + (C.levelSpec(n).kind === 'boss' ? 15 : 0);
    save.gems += gemsWon;
    const before = save.chest; save.chest += newStars;
    const chests = Math.floor(save.chest / CHEST_EVERY) - Math.floor(before / CHEST_EVERY);
    persist(); paintBoosts();
    const starsHtml = [0, 1, 2].map((i) => `<span class="gc-star${i < stars ? ' on' : ''}" style="animation-delay:${0.25 + i * 0.35}s">★</span>`).join('');
    Arcade.overlay(overlayEl, `<h2>Level ${n} complete!</h2><div class="gc-stars">${starsHtml}</div><div class="ag-big">${game.score.toLocaleString()}</div>
      <p class="gc-reward gc-gemwin">+💎 <b>${gemsWon}</b> gems <small>(you have 💎 ${save.gems})</small></p>
      ${rewards.length ? `<p class="gc-reward">Reward: ${rewards.map((k) => `<b>${BOOSTS[k].ico} ${BOOSTS[k].name}</b>`).join(' + ')}</p>` : ''}
      <p class="gc-streak">🔥 Win streak: <b>${save.winStreak}</b>${save.winStreak < 3 ? ' · win again for a bigger head start' : ' · max head start!'}</p>
      ${chestBar()}
      <div class="ag-actions"><button class="ag-btn" type="button" data-act="next">Level ${n + 1} ▶</button><button class="ag-btn ghost" type="button" data-act="map">Map</button></div>`);
    [0, 1, 2].forEach((i) => { if (i < stars) setTimeout(() => SFX.star(i), 250 + i * 350); });
    if (chests > 0) setTimeout(() => openChest(chests), 1600);
  }
  function randomReward(seed) {
    const pool = ['hammer', 'hammer', 'swap', 'shuffle', 'moves', 'moves', 'startLine', 'startBomb', 'startColor'];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function chestBar() {
    const p = save.chest % CHEST_EVERY;
    return `<div class="gc-chest"><span>🎁</span><div class="gc-chest-bar"><i style="width:${(p / CHEST_EVERY) * 100}%"></i></div><small>${p}/${CHEST_EVERY} ★</small></div>`;
  }
  function openChest(count) {
    const got = [];
    for (let i = 0; i < 3 * count; i++) got.push(randomReward(i));
    got.push('startColor');
    got.forEach((k) => { save.boosts[k]++; }); save.gems += 30 * count; persist(); paintBoosts(); SFX.chest();
    Arcade.overlay(overlayEl, `<div class="gc-chest-open">🎁</div><h2>Star chest opened!</h2><div class="gc-loot">${got.map((k) => `<span>${BOOSTS[k].ico}<small>${BOOSTS[k].name}</small></span>`).join('')}<span>💎<small>+${30 * count} gems</small></span></div>
      <div class="ag-actions"><button class="ag-btn" type="button" data-act="next">Level ${levelN + 1} ▶</button><button class="ag-btn ghost" type="button" data-act="map">Map</button></div>`);
  }
  function outOfMoves() {
    window.ytrack && ytrack('fail-level-' + levelN);
    state = 'lost'; busy = false; SFX.lose(); paintBoosts();
    const left = game.goalStatus().filter((s) => s.left > 0);
    const price = continuePrice(), canBuy = save.gems >= price;
    Arcade.overlay(overlayEl, `<h2>Out of moves</h2><p>So close! Still needed:</p><div class="gc-goals mini">${left.map(goalChip).join('')}</div>
      <p class="gc-wallet">You have 💎 <b>${save.gems}</b> gems</p>
      <div class="ag-actions">${canBuy
        ? `<button class="ag-btn" type="button" data-act="more">➕ 5 more moves for 💎 ${price}</button>`
        : `<button class="ag-btn" type="button" disabled>➕ 5 more moves for 💎 ${price}</button><p class="gc-sub">Not enough gems. Win levels to earn more 💎.</p>`}
        <button class="ag-btn${canBuy ? ' ghost' : ''}" type="button" data-act="retry">↻ Start the level again</button><button class="ag-btn ghost" type="button" data-act="map">Map</button></div>
      ${save.winStreak > 0 ? `<p class="gc-streak">Giving up ends your 🔥 ${save.winStreak} win streak.</p>` : ''}`);
  }
  function loseStreak() { if (save.winStreak) { save.winStreak = 0; persist(); } }

  // ---------- Map, intro, daily gift ----------
  function showMap() {
    state = 'map'; paintBoosts();
    const top = Math.max(save.unlocked + 4, 20), cur = save.unlocked;
    let nodes = '';
    for (let n = 1; n <= top; n++) {
      const st = save.stars[n] || 0, locked = n > save.unlocked, kind = C.levelSpec(n).kind, boss = kind === 'boss';
      nodes += `<button type="button" class="gc-node${locked ? ' locked' : ''}${n === cur ? ' current' : ''}${boss ? ' boss' : ''}" data-level="${n}" ${locked ? 'disabled' : ''}>
        <b>${locked ? '🔒' : n}</b><span>${locked ? '' : '★'.repeat(st) + '☆'.repeat(3 - st)}</span></button>`;
    }
    const daily = save.daily.last !== todayKey();
    Arcade.overlay(overlayEl, `<div class="gc-map"><div class="gc-map-head"><h2>Gems Crush</h2><div class="gc-map-stats"><span>💎 ${save.gems}</span><span>★ ${totalStars()}</span><span>🔥 ${save.winStreak}</span></div></div>
      ${chestBar()}
      ${daily ? '<button class="ag-btn gc-daily" type="button" data-act="daily">🎁 Claim your daily gift</button>' : ''}
      <div class="gc-path" id="gcPath">${nodes}</div>
      <div class="ag-actions"><button class="ag-btn" type="button" data-level="${cur}">▶ Play level ${cur}</button></div></div>`);
    const curEl = overlayEl.querySelector('.gc-node.current'), path = overlayEl.querySelector('.gc-path'); if (curEl && path) path.scrollTop = Math.max(0, curEl.offsetTop - path.offsetTop - path.clientHeight / 2 + curEl.offsetHeight / 2);
    if (daily && !save.seenHelp.dailyAuto) { save.seenHelp.dailyAuto = 1; persist(); setTimeout(claimDaily, 400); }
  }
  function claimDaily() {
    if (save.daily.last === todayKey()) return showMap();
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yKey = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    save.daily.streak = save.daily.last === yKey ? (save.daily.streak % 7) + 1 : 1;
    save.daily.last = todayKey();
    const [k, n] = DAILY[save.daily.streak - 1];
    save.boosts[k] += n; if (save.daily.streak === 7) save.boosts.hammer += 2;
    const dailyGems = 10 * save.daily.streak; save.gems += dailyGems;
    persist(); SFX.chest();
    const days = DAILY.map(([kk, nn], i) => `<div class="gc-day${i < save.daily.streak ? ' got' : ''}${i === save.daily.streak - 1 ? ' today' : ''}"><small>Day ${i + 1}</small><span>${BOOSTS[kk].ico}</span><small>×${nn}${i === 6 ? '+🔨2' : ''}</small></div>`).join('');
    Arcade.overlay(overlayEl, `<h2>Daily gift</h2><p>Day ${save.daily.streak} of 7: you got <b>${BOOSTS[k].ico} ${BOOSTS[k].name} ×${n}</b>${save.daily.streak === 7 ? ' and <b>🔨 ×2</b>' : ''} and <b>💎 ${dailyGems}</b></p><div class="gc-week">${days}</div><p class="gc-streak">Come back tomorrow for the next gift. Day 7 is the best one!</p><div class="ag-actions"><button class="ag-btn" type="button" data-act="map">Continue</button></div>`);
  }
  function showIntro(n) {
    state = 'intro';
    const spec = C.levelSpec(n), tmp = new C.Game(spec, 1);
    const kindText = { score: 'Score enough points', collect: 'Collect the gems shown', jelly: 'Clear all the jelly (match on top of it)', jelly2: 'Clear all the jelly. Thick jelly needs two hits', crates: 'Break all the crates (match next to them)', ice: 'Break the ice around frozen gems (match them)', nuts: 'Bring the acorns down to the bottom', 'jelly+collect': 'Clear the jelly and collect gems', 'crates+collect': 'Break crates and collect gems', boss: 'Boss level! Clear everything' }[spec.kind];
    const starts = ['startLine', 'startBomb', 'startColor'].map((k) => `<button type="button" class="gc-pre${chosenStart[k] ? ' on' : ''}" data-pre="${k}" ${save.boosts[k] ? '' : 'disabled'}><span>${BOOSTS[k].ico}</span><small>${BOOSTS[k].name}</small><b>${save.boosts[k]}</b></button>`).join('');
    Arcade.overlay(overlayEl, `<h2>${spec.kind === 'boss' ? '👑 ' : ''}Level ${n}</h2><p>${kindText}</p><div class="gc-goals mini">${tmp.goalStatus().map(goalChip).join('')}</div><p><b>${spec.moves}</b> moves</p>
      ${save.winStreak ? `<p class="gc-streak">🔥 Win streak ×${save.winStreak}: you start with ${['', 'a line gem', 'a line gem and a bomb', 'a line gem, a bomb and a fish'][Math.min(3, save.winStreak)]}</p>` : ''}
      <p class="gc-sub">Pick start boosters:</p><div class="gc-pres">${starts}</div>
      <div class="ag-actions"><button class="ag-btn" type="button" data-act="go">Play</button><button class="ag-btn ghost" type="button" data-act="map">Map</button></div>`);
    levelN = n; $('level').textContent = n; $('moves').textContent = spec.moves;
  }
  function togglePause() {
    if (state === 'play' && !busy) { state = 'paused'; $('pauseBtn').textContent = '▶'; Arcade.overlay(overlayEl, `<h2>Paused</h2><p>Level ${levelN} · ${game.moves} moves left</p><div class="ag-actions"><button class="ag-btn" type="button" data-act="resume">Resume</button><button class="ag-btn ghost" type="button" data-act="restart">Restart level</button><button class="ag-btn ghost" type="button" data-act="quit">Map</button></div>`); }
    else if (state === 'paused') { state = 'play'; $('pauseBtn').textContent = '⏸'; Arcade.overlay(overlayEl, null); paintBoosts(); }
  }
  overlayEl.addEventListener('click', (e) => {
    const pre = e.target.closest('[data-pre]');
    if (pre) { const k = pre.dataset.pre; chosenStart[k] = !chosenStart[k]; pre.classList.toggle('on', chosenStart[k]); SFX.select(); return; }
    const lv = e.target.closest('[data-level]');
    if (lv) { Arcade.play('tap'); showIntro(+lv.dataset.level); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    Arcade.play('tap');
    const act = a.dataset.act;
    if (act === 'go') startLevel(levelN);
    else if (act === 'next') showIntro(levelN + 1);
    else if (act === 'map') { if (state === 'lost') loseStreak(); showMap(); }
    else if (act === 'daily') claimDaily();
    else if (act === 'retry') { loseStreak(); showIntro(levelN); }
    else if (act === 'restart') { loseStreak(); showIntro(levelN); }
    else if (act === 'quit') { loseStreak(); showMap(); }
    else if (act === 'resume') togglePause();
    else if (act === 'more') { const price = continuePrice(); if (save.gems < price || state !== 'lost') return; save.gems -= price; continues++; persist(); game.moves += 5; state = 'play'; Arcade.overlay(overlayEl, null); hud(); paintBoosts(); SFX.boost(); showBanner(`+5 moves · 💎 −${price}`, '#69db7c'); }
  });
  $('pauseBtn').addEventListener('click', () => { if (state === 'play' || state === 'paused') togglePause(); else if (state === 'bonus') skipAll = true; else if (state !== 'map') showMap(); });

  // ---------- Boosters ----------
  async function useBoost(k) {
    if (state !== 'play' || save.boosts[k] <= 0 || busy) return;
    if (k === 'moves') { save.boosts.moves--; game.moves += 5; persist(); SFX.boost(); showBanner('+5 moves', '#69db7c'); hud(); paintBoosts(); return; }
    if (k === 'shuffle') {
      save.boosts.shuffle--; persist(); mode = null; busy = true; SFX.shuffle(); showBanner('Shuffle!', '#4dabf7');
      game.shuffle(); syncViews(game.snapshot()); paintBoosts(); await waitSettled(); busy = false; return;
    }
    mode = mode === k ? null : k; selected = null; SFX.select();
    tip(mode === 'hammer' ? 'Tap any gem, ice or crate to smash it' : mode === 'swap' ? 'Swap any two neighbours, no match needed' : '');
    paintBoosts();
  }
  document.getElementById('boosters').addEventListener('click', (e) => { const b = e.target.closest('[data-boost]'); if (b) useBoost(b.dataset.boost); });

  async function doSwap(a, b) {
    if (busy || state !== 'play') return;
    const free = mode === 'swap';
    const before = game.snapshot();
    const res = game.swap(a, b, free);
    hintCells = null; idle = 0; selected = null;
    if (!res.ok) {
      if (res.reason === 'ice') { tip('Frozen gems can’t move. Match next to them to break the ice'); SFX.bad(); return; }
      if (res.reason === 'block') { SFX.bad(); return; }
      // Show the swap, then bounce back.
      busy = true;
      const A = before.grid[a[0]][a[1]], B = before.grid[b[0]][b[1]], va = views.get(A.id), vb = views.get(B.id);
      va.r = b[0]; va.c = b[1]; vb.r = a[0]; vb.c = a[1]; SFX.swap(); await waitSettled();
      va.r = a[0]; va.c = a[1]; vb.r = b[0]; vb.c = b[1]; SFX.bad(); await waitSettled();
      busy = false; return;
    }
    if (free) { save.boosts.swap--; persist(); mode = null; tip(''); }
    busy = true; paintBoosts();
    await playPhases(res.phases, before);
    afterMove();
  }
  async function doHammer(p) {
    const res = game.hammer(p);
    if (!res.ok) { SFX.bad(); return; }
    save.boosts.hammer--; persist(); mode = null; tip(''); busy = true; paintBoosts();
    await playPhases(res.phases, null);
    afterMove();
  }

  // ---------- Input ----------
  const cellAt = (e) => { const rect = canvas.getBoundingClientRect(); const c = Math.floor((e.clientX - rect.left) / (rect.width / N)), r = Math.floor((e.clientY - rect.top) / (rect.height / N)); return r >= 0 && c >= 0 && r < N && c < N ? [r, c] : null; };
  const adjacent = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  canvas.addEventListener('pointerdown', (e) => {
    if (state === 'bonus') { skipAll = true; return; }
    if (state !== 'play' || busy) return;
    const p = cellAt(e); if (!p) return; idle = 0; hintCells = null;
    if (mode === 'hammer') { doHammer(p); return; }
    canvas.setPointerCapture(e.pointerId);
    if (selected && adjacent(selected, p)) { const s = selected; selected = null; doSwap(s, p); return; }
    selected = p; drag = { start: p, x: e.clientX, y: e.clientY }; SFX.select();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || busy) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, th = (canvas.getBoundingClientRect().width / N) * 0.35;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < th) return;
    const [r, c] = drag.start, t = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    drag = null;
    if (t[0] >= 0 && t[1] >= 0 && t[0] < N && t[1] < N) { selected = null; doSwap([r, c], t); }
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  document.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'play' || state === 'paused') togglePause(); }
    if (e.code === 'KeyH' && state === 'play' && !busy) { hintCells = game.findMove(); idle = 0; }
    const bk = { Digit1: 'hammer', Digit2: 'swap', Digit3: 'shuffle', Digit4: 'moves' }[e.code]; if (bk) useBoost(bk);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !busy) togglePause(); });

  // ---------- Drawing ----------
  function shape(type, cx, cy, s) {
    g.beginPath();
    if (type === 0) { const k = s * 0.78; g.roundRect ? g.roundRect(cx - k, cy - k, k * 2, k * 2, s * 0.3) : g.rect(cx - k, cy - k, k * 2, k * 2); }
    else if (type === 1) g.arc(cx, cy, s * 0.86, 0, 7);
    else if (type === 2) { g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.9, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * 0.9, cy); g.closePath(); }
    else if (type === 3) { for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i + Math.PI / 6; g.lineTo(cx + Math.cos(a) * s * 0.9, cy + Math.sin(a) * s * 0.9); } g.closePath(); }
    else if (type === 4) { g.moveTo(cx, cy - s * 0.95); g.bezierCurveTo(cx + s * 0.95, cy - s * 0.1, cx + s * 0.7, cy + s * 0.9, cx, cy + s * 0.9); g.bezierCurveTo(cx - s * 0.7, cy + s * 0.9, cx - s * 0.95, cy - s * 0.1, cx, cy - s * 0.95); }
    else { g.moveTo(cx, cy - s * 0.95); g.lineTo(cx + s * 0.95, cy + s * 0.75); g.lineTo(cx - s * 0.95, cy + s * 0.75); g.closePath(); }
  }
  function drawCrate(cx, cy, s, hp) {
    const k = s * 0.95;
    g.fillStyle = hp > 1 ? '#8a5a2b' : '#b07a43'; g.beginPath(); g.roundRect ? g.roundRect(cx - k, cy - k, k * 2, k * 2, 6) : g.rect(cx - k, cy - k, k * 2, k * 2); g.fill();
    g.strokeStyle = hp > 1 ? '#c9ced8' : '#7a4f22'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(60,35,10,.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx - k, cy - k * 0.33); g.lineTo(cx + k, cy - k * 0.33); g.moveTo(cx - k, cy + k * 0.33); g.lineTo(cx + k, cy + k * 0.33); g.stroke();
    g.beginPath(); g.moveTo(cx - k, cy - k); g.lineTo(cx + k, cy + k); g.stroke();
    if (hp > 1) { g.fillStyle = '#c9ced8'; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { g.beginPath(); g.arc(cx + a * k * 0.75, cy + b * k * 0.75, 3, 0, 7); g.fill(); }); }
  }
  function drawNut(cx, cy, s) {
    g.fillStyle = '#a0522d'; g.beginPath(); g.ellipse(cx, cy + s * 0.15, s * 0.62, s * 0.72, 0, 0, 7); g.fill();
    g.fillStyle = '#6b3a1e'; g.beginPath(); g.ellipse(cx, cy - s * 0.35, s * 0.75, s * 0.35, 0, Math.PI, 0); g.fill(); g.fillRect(cx - s * 0.75, cy - s * 0.36, s * 1.5, s * 0.18);
    g.strokeStyle = '#4a2810'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - s * 0.65); g.lineTo(cx + s * 0.15, cy - s * 0.9); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(cx - s * 0.22, cy + s * 0.05, s * 0.12, s * 0.25, -0.3, 0, 7); g.fill();
  }
  function drawFishMark(cx, cy, s) {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(cx - s * 0.08, cy, s * 0.42, s * 0.26, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(cx + s * 0.28, cy); g.lineTo(cx + s * 0.6, cy - s * 0.25); g.lineTo(cx + s * 0.6, cy + s * 0.25); g.closePath(); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(cx - s * 0.3, cy - s * 0.05, s * 0.07, 0, 7); g.fill();
  }
  function drawPiece(v, px, py) {
    const s = cell * 0.36 * v.scale, cx = px + cell / 2, cy = py + cell / 2;
    g.globalAlpha = v.alpha;
    if (v.kind === 'crate') { drawCrate(cx, cy, cell * 0.42 * v.scale, v.hp); g.globalAlpha = 1; return; }
    if (v.kind === 'nut') { drawNut(cx, cy, cell * 0.42 * v.scale); g.globalAlpha = 1; return; }
    if (v.special === 'color') {
      const grd = g.createConicGradient ? g.createConicGradient(performance.now() / 600, cx, cy) : null;
      if (grd) { ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc', '#ff6b6b'].forEach((col, i) => grd.addColorStop(i / 6, col)); g.fillStyle = grd; } else g.fillStyle = '#b197fc';
      g.beginPath(); g.arc(cx, cy, s * 0.92, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, s * 0.28, 0, 7); g.fill();
    } else if (v.type >= 0) {
      const [light, dark] = COLORS[v.type];
      const grd = g.createLinearGradient(cx - s, cy - s, cx + s, cy + s); grd.addColorStop(0, light); grd.addColorStop(1, dark);
      g.fillStyle = 'rgba(0,0,0,.18)'; shape(v.type, cx + 2, cy + 3, s); g.fill();
      g.fillStyle = grd; shape(v.type, cx, cy, s); g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx - s * 0.3, cy - s * 0.35, s * 0.28, s * 0.14, -0.6, 0, 7); g.fill();
      if (v.special === 'row' || v.special === 'col') {
        g.save(); shape(v.type, cx, cy, s); g.clip(); g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 3;
        for (let i = -2; i <= 2; i++) { g.beginPath(); if (v.special === 'row') { g.moveTo(cx - s, cy + i * s * 0.28); g.lineTo(cx + s, cy + i * s * 0.28); } else { g.moveTo(cx + i * s * 0.28, cy - s); g.lineTo(cx + i * s * 0.28, cy + s); } g.stroke(); }
        g.restore();
      }
      if (v.special === 'bomb') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, Math.max(0, s * 1.05 + Math.sin(performance.now() / 150) * 2), 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.arc(cx, cy, s * 0.24, 0, 7); g.fill(); }
      if (v.special === 'fish') drawFishMark(cx, cy + Math.sin(performance.now() / 220 + v.id) * 2, s);
    }
    if (v.ice) {
      const k = cell * 0.46;
      g.fillStyle = v.ice > 1 ? 'rgba(200,235,255,.62)' : 'rgba(200,235,255,.42)';
      g.beginPath(); g.roundRect ? g.roundRect(cx - k, cy - k, k * 2, k * 2, 8) : g.rect(cx - k, cy - k, k * 2, k * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = v.ice > 1 ? 3 : 2; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - k * 0.6, cy - k * 0.2); g.lineTo(cx - k * 0.2, cy - k * 0.6); g.moveTo(cx - k * 0.3, cy + k * 0.1); g.lineTo(cx + k * 0.1, cy - k * 0.3); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function draw() {
    g.save(); g.clearRect(0, 0, size, size);
    if (shake > 0) { g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; if (shake < 0.5) shake = 0; }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      g.fillStyle = (r + c) % 2 ? '#d8ccef' : '#e6dcf7'; g.fillRect(c * cell, r * cell, cell, cell);
      const j = jellyView[r] && jellyView[r][c];
      if (j) { g.fillStyle = j > 1 ? 'rgba(255,105,180,.55)' : 'rgba(255,105,180,.32)'; g.beginPath(); g.roundRect ? g.roundRect(c * cell + 3, r * cell + 3, cell - 6, cell - 6, 9) : g.rect(c * cell + 3, r * cell + 3, cell - 6, cell - 6); g.fill(); if (j > 1) { g.strokeStyle = 'rgba(255,170,220,.9)'; g.lineWidth = 2; g.stroke(); } }
    }
    if (game && game.spec.goals.nuts) { g.fillStyle = 'rgba(255,192,120,.75)'; g.font = `${Math.round(cell * 0.24)}px system-ui`; g.textAlign = 'center'; for (let c = 0; c < N; c++) g.fillText('▼', (c + 0.5) * cell, size - 3); }
    if (hintCells) { const pulse = 0.35 + Math.sin(performance.now() / 180) * 0.25; hintCells.forEach(([r, c]) => { g.fillStyle = `rgba(255,224,102,${pulse})`; g.fillRect(c * cell, r * cell, cell, cell); }); }
    if (selected) { g.strokeStyle = '#ffe066'; g.lineWidth = 3; g.strokeRect(selected[1] * cell + 2, selected[0] * cell + 2, cell - 4, cell - 4); }
    g.save(); g.beginPath(); g.rect(0, 0, size, size); g.clip();
    views.forEach((v) => drawPiece(v, v.x * cell, v.y * cell));
    g.restore();
    sparks.forEach((sp) => {
      g.globalAlpha = Math.max(0, sp.life); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
      if (sp.kind === 'row') g.fillRect(0, (sp.r + 0.5) * cell - 5 * sp.life, size, 10 * sp.life);
      else if (sp.kind === 'col') g.fillRect((sp.c + 0.5) * cell - 5 * sp.life, 0, 10 * sp.life, size);
      else if (sp.kind === 'bomb' || sp.kind === 'hammer') { g.beginPath(); g.arc((sp.c + 0.5) * cell, (sp.r + 0.5) * cell, Math.max(0, cell * (1.2 + (sp.radius || 1)) * (1.15 - sp.life)), 0, 7); g.fill(); }
      else if (sp.kind === 'fish') { const t = Math.min(1, (1 - sp.life) * 1.6), x = (sp.c + (sp.to[1] - sp.c) * t + 0.5) * cell, y = (sp.r + (sp.to[0] - sp.r) * t + 0.5) * cell - Math.sin(t * Math.PI) * cell; g.globalAlpha = 1; drawFishMark(x, y, cell * 0.45); }
      else if (sp.kind === 'color') { g.lineWidth = 3 * sp.life; (sp.cells || []).forEach(([r, c]) => { g.beginPath(); g.moveTo((sp.c + 0.5) * cell, (sp.r + 0.5) * cell); g.lineTo((c + 0.5) * cell, (r + 0.5) * cell); g.stroke(); }); }
      else if (sp.kind === 'mega') { g.globalAlpha = sp.life * 0.8; g.fillRect(0, 0, size, size); }
    });
    g.globalAlpha = 1;
    particles.forEach((p) => { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col; g.fillRect(p.x * cell - 3, p.y * cell - 3, 6, 6); });
    g.globalAlpha = 1;
    floaters.forEach((f) => { g.globalAlpha = Math.max(0, f.life); g.font = `800 ${Math.round(cell * 0.32)}px system-ui`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#3a2f55'; g.strokeText(f.text, f.x, f.y); g.fillStyle = '#ffe066'; g.fillText(f.text, f.x, f.y); });
    if (banner) {
      const t = 1 - banner.life, sc = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, t - 0.15);
      g.save(); g.globalAlpha = Math.min(1, banner.life * 2.2); g.translate(size / 2, size / 2); g.scale(sc, sc);
      g.font = `900 ${Math.round(cell * 0.62)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = 'rgba(30,20,50,.85)'; g.strokeText(banner.text, 0, 0); g.fillStyle = banner.color; g.fillText(banner.text, 0, 0);
      g.restore();
    }
    if (mode) { g.strokeStyle = mode === 'hammer' ? 'rgba(255,224,102,.8)' : 'rgba(77,171,247,.85)'; g.lineWidth = 4; g.setLineDash([10, 8]); g.strokeRect(2, 2, size - 4, size - 4); g.setLineDash([]); }
    g.globalAlpha = 1; g.restore();
  }
  function update() {
    views.forEach((v, id) => {
      const dy = v.r - v.y, dx = v.c - v.x;
      v.y += Math.abs(dy) < 0.02 ? dy : Math.sign(dy) * Math.min(Math.abs(dy), fast ? 0.5 : 0.24);
      v.x += Math.abs(dx) < 0.02 ? dx : Math.sign(dx) * Math.min(Math.abs(dx), 0.2);
      if (v.dying) { v.scale = Math.max(0, v.scale - 0.09); v.alpha = Math.max(0, v.alpha - 0.09); if (v.alpha <= 0) views.delete(id); }
      else if (v.scale > 1) v.scale = Math.max(1, v.scale - 0.035);
    });
    floaters.forEach((f) => { f.y -= 0.8; f.life -= 0.018; }); floaters = floaters.filter((f) => f.life > 0);
    sparks.forEach((s) => { s.life -= s.kind === 'fish' ? 0.04 : 0.06; }); sparks = sparks.filter((s) => s.life > 0);
    particles.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.004; p.life -= 0.035; }); particles = particles.filter((p) => p.life > 0);
    if (banner) { banner.life -= 0.016; if (banner.life <= 0) banner = null; }
    if (state === 'play' && !busy) { idle++; if (idle > 360 && !hintCells) hintCells = game.findMove(); }
  }
  function loop() { try { update(); draw(); } catch (err) { try { g.restore(); } catch (e) { /* */ } console.error(err); } requestAnimationFrame(loop); }

  // Attract board behind the map.
  window.addEventListener('resize', resize);
  resize();
  game = new C.Game(C.levelSpec(Math.max(1, save.unlocked)), 3); levelN = save.unlocked; syncViews(game.snapshot()); hud();
  paintBoosts(); loop(); showMap();
  window.__gems = { get state() { return state; }, get busy() { return busy; }, get game() { return game; }, startLevel, save: () => save, showMap, doSwap, doHammer };
})();
