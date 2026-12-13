/* Juice Rush: swipe to slice fruit. Phone-first.
   Modes: Classic (3 lives), Rush (60 s), Daily Juice (same fruit for everyone today).
   Keeps players coming back with daily challenges, a day streak, XP levels and unlockable blades and boards. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('board'), stage = $('stage'), overlayEl = $('overlay');
  const scoreEl = $('score'), bestEl = $('best'), thirdEl = $('third'), thirdLbl = $('thirdLbl'), pauseBtn = $('pauseBtn');
  Arcade.bindSoundButton($('soundBtn'));
  const store = Arcade.store;
  const track = n => { try { window.ytrack && window.ytrack(n); } catch (e) { /* ignore */ } };
  const touchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  // ---------------------------------------------------------------- size
  const W = 400; let H = 640, scale = 1, g;
  function resize() {
    const html = document.documentElement;
    if (touchDevice) {
      // phone: the board fills the screen under the header
      html.classList.add('jr-phone');
      const bar = document.querySelector('.ag-bar'), barH = bar ? bar.offsetHeight : 0;
      const vw = window.innerWidth, vh = window.innerHeight - barH;
      H = Math.round(Math.max(560, Math.min(900, W * vh / vw)));
      scale = Math.min(vw / W, vh / H);
      html.classList.add('jr-phone');
    } else {
      H = 640;
      const maxW = stage.clientWidth - 24, maxH = window.innerHeight - 120;
      scale = Math.max(.5, Math.min(1.3, maxW / W, maxH / H));
    }
    g = Arcade.fitCanvas(canvas, Math.round(W * scale), Math.round(H * scale));
    g.scale(scale, scale);
    makeBoard();
    stainC.width = W; stainC.height = H;
  }

  // ---------------------------------------------------------------- persistent progress
  const KEY = 'juicerush_v1';
  const P = Object.assign({ xp: 0, best: { classic: 0, rush: 0, daily: 0 }, dailyBest: {}, blade: 'classic', boardSkin: 'wood',
    streak: 0, lastDay: '', total: 0, melons: 0, bestCombo: 0, games: 0, ch: null }, store.get(KEY, {}));
  const save = () => store.set(KEY, P);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayNum = s => Math.round(new Date(s + 'T12:00:00').getTime() / 864e5);

  const levelOf = xp => { let l = 1, need = 100; while (xp >= need) { xp -= need; l++; need = 100 + (l - 1) * 40; } return { level: l, into: xp, need }; };
  const BLADES = [
    { id: 'classic', name: 'Classic', lv: 1, col: t => '#ffffff', glow: '#bfe7ff' },
    { id: 'fire', name: 'Fire', lv: 3, col: t => `hsl(${20 + 30 * t},100%,${55 + 15 * t}%)`, glow: '#ff7a1a' },
    { id: 'ice', name: 'Ice', lv: 5, col: t => `hsl(190,100%,${70 + 20 * t}%)`, glow: '#56d8ff' },
    { id: 'neon', name: 'Neon', lv: 8, col: t => `hsl(${300 - 40 * t},100%,65%)`, glow: '#ff3df2' },
    { id: 'gold', name: 'Gold', lv: 12, col: t => `hsl(45,100%,${55 + 20 * t}%)`, glow: '#ffc83d' },
    { id: 'rainbow', name: 'Rainbow', lv: 16, col: (t, s) => `hsl(${(s * 3 + t * 300) % 360},100%,62%)`, glow: '#ffffff' },
  ];
  const BOARDS = [
    { id: 'wood', name: 'Wood', lv: 1 },
    { id: 'night', name: 'Night Market', lv: 4 },
    { id: 'beach', name: 'Beach', lv: 10 },
  ];

  // daily challenges (3 a day, picked from the date)
  const POOL = [
    { id: 'slice', txt: n => `Slice ${n} fruit today`, ns: [60, 100, 150], kind: 'count', key: 'sliced' },
    { id: 'combo', txt: n => `Get a ${n}-fruit combo`, ns: [3, 4, 5], kind: 'max', key: 'combo' },
    { id: 'classic', txt: n => `Score ${n} in one Classic game`, ns: [40, 70, 100], kind: 'max', key: 'classicScore' },
    { id: 'rush', txt: n => `Score ${n} in one Rush game`, ns: [70, 110, 150], kind: 'max', key: 'rushScore' },
    { id: 'gold', txt: n => `Land ${n} golden hits`, ns: [8, 15, 25], kind: 'count', key: 'goldHits' },
    { id: 'games', txt: n => `Play ${n} games`, ns: [3, 5], kind: 'count', key: 'games' },
    { id: 'melon', txt: n => `Slice ${n} watermelons`, ns: [10, 20], kind: 'count', key: 'melons' },
    { id: 'clean', txt: () => 'Finish a Rush game without a bomb', ns: [1], kind: 'max', key: 'cleanRush' },
  ];
  function seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function challenges() {
    const d = today();
    if (!P.ch || P.ch.day !== d) {
      const r = seeded(dayNum(d) * 977), picks = [], ids = new Set();
      while (picks.length < 3) { const c = POOL[Math.floor(r() * POOL.length)]; if (ids.has(c.id)) continue; ids.add(c.id); picks.push({ id: c.id, n: c.ns[Math.floor(r() * c.ns.length)], v: 0, done: false }); }
      P.ch = { day: d, list: picks, bonus: false }; save();
    }
    return P.ch;
  }
  function chDef(c) { return POOL.find(p => p.id === c.id); }
  function bumpChallenges(stats) {
    const ch = challenges(), gained = [];
    for (const c of ch.list) {
      if (c.done) continue;
      const def = chDef(c), val = stats[def.key] || 0;
      c.v = def.kind === 'count' ? c.v + val : Math.max(c.v, val);
      if (c.v >= c.n) { c.done = true; gained.push(def.txt(c.n)); }
    }
    let xp = gained.length * 40;
    if (!ch.bonus && ch.list.every(c => c.done)) { ch.bonus = true; xp += 80; gained.push('All 3 done: Juice Box bonus'); }
    save();
    return { gained, xp };
  }

  // ---------------------------------------------------------------- fruit look
  const FRUITS = [
    { id: 'melon', r: 36, skin: ['#2f8f3a', '#17561f'], flesh: '#ff3b55', rind: '#e9f7c9', juice: '#ff2d4b', seeds: '#1b1b1b', w: 3 },
    { id: 'orange', r: 27, skin: ['#ffad33', '#e26a00'], flesh: '#ffa53d', rind: '#fff1d6', juice: '#ff9a1f', seg: 1, w: 5 },
    { id: 'apple', r: 27, skin: ['#ff5252', '#a8101a'], flesh: '#fff3cf', rind: '#fff3cf', juice: '#ffe9b0', seeds: '#5a3112', stem: 1, w: 5 },
    { id: 'lemon', r: 25, skin: ['#fff35c', '#e0c200'], flesh: '#fff59a', rind: '#fffbe0', juice: '#fff06b', seg: 1, oval: 1.22, w: 4 },
    { id: 'kiwi', r: 23, skin: ['#9c7442', '#5f4120'], flesh: '#7ed321', rind: '#c6f08a', juice: '#9be15d', seeds: '#111', kiwi: 1, oval: 1.15, w: 4 },
    { id: 'plum', r: 22, skin: ['#9b5de5', '#4b1d8f'], flesh: '#ffd166', rind: '#ffe8a8', juice: '#b26bff', pit: '#8a5a2b', w: 4 },
    { id: 'peach', r: 26, skin: ['#ffb38a', '#f2665b'], flesh: '#ffc24d', rind: '#ffe0a3', juice: '#ffb347', pit: '#9a4a2a', crease: 1, w: 4 },
    { id: 'pine', r: 31, skin: ['#f6c544', '#c58a12'], flesh: '#ffe66b', rind: '#fff6c4', juice: '#ffe14d', pine: 1, oval: 0.85, w: 2 },
  ];
  const SPECIAL = {
    gold: { r: 32, skin: ['#ffe680', '#e0a100'], flesh: '#fff1a6', rind: '#fff8d6', juice: '#ffd23d', label: 'GOLDEN' },
    ice: { r: 27, skin: ['#b8f4ff', '#3fb6e8'], flesh: '#e8fbff', rind: '#ffffff', juice: '#8be9ff', label: 'FREEZE' },
    frenzy: { r: 27, skin: ['#ff7ad9', '#7a3cff'], flesh: '#ffd1f4', rind: '#ffffff', juice: '#ff5fd2', label: 'FRENZY' },
    double: { r: 27, skin: ['#7dff9a', '#11a85a'], flesh: '#d9ffe3', rind: '#ffffff', juice: '#4dff88', label: 'x2' },
  };
  function shadeCircle(c, r, skin) {
    const gr = c.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
    gr.addColorStop(0, skin[0]); gr.addColorStop(1, skin[1]); return gr;
  }
  function drawWhole(c, f, t) {
    const d = f.def, r = f.r;
    c.save(); c.translate(f.x, f.y); c.rotate(f.rot);
    if (f.kind === 'bomb') { drawBomb(c, r, t); c.restore(); return; }
    if (d.oval) c.scale(d.oval, 1 / Math.sqrt(d.oval));
    c.fillStyle = shadeCircle(c, r, d.skin); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.fill();
    if (d.id === 'melon') { c.strokeStyle = 'rgba(10,60,15,.65)'; c.lineWidth = 4; for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(i * r * .32, 0, r * .12, r * .95, 0, 0, 6.283); c.stroke(); } }
    if (d.kiwi) { c.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = r * (.3 + (i % 5) * .13); c.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 2, 2); } }
    if (d.pine) { c.strokeStyle = 'rgba(120,70,0,.55)'; c.lineWidth = 2; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 9 - 20, -r); c.lineTo(i * 9 + 20, r); c.moveTo(i * 9 + 20, -r); c.lineTo(i * 9 - 20, r); c.stroke(); }
      c.fillStyle = '#2f9e44'; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5, -r + 4); c.lineTo(i * 9, -r - 16 + Math.abs(i) * 4); c.lineTo(i * 5 + 5, -r + 4); c.fill(); } }
    if (d.crease) { c.strokeStyle = 'rgba(160,40,40,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(-r * .2, 0, r * .8, -1, 1); c.stroke(); }
    if (d.stem || d.id === 'orange' || d.id === 'plum' || d.id === 'peach') { c.strokeStyle = '#5a3a1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -r + 2); c.lineTo(2, -r - 7); c.stroke();
      c.fillStyle = '#3cb34a'; c.beginPath(); c.ellipse(8, -r - 4, 8, 3.5, -.5, 0, 6.283); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-r * .38, -r * .42, r * .22, r * .13, -.6, 0, 6.283); c.fill();
    if (f.kind !== 'fruit') {
      c.restore(); c.save(); c.translate(f.x, f.y);
      const pulse = .5 + .5 * Math.sin(t * 8);
      c.strokeStyle = `rgba(255,255,255,${.4 + .5 * pulse})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 5 + pulse * 3, 0, 6.283); c.stroke();
      c.font = '900 13px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4;
      c.strokeText(d.label, 0, r + 22); c.fillText(d.label, 0, r + 22);
      if (f.kind === 'gold' && f.hits) { c.font = '900 22px system-ui,sans-serif'; c.strokeText(f.hits + ' hits', 0, -r - 14); c.fillText(f.hits + ' hits', 0, -r - 14); }
    }
    c.restore();
  }
  function drawBomb(c, r, t) {
    c.fillStyle = shadeCircle(c, r, ['#555b66', '#0b0c10']); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.fill();
    c.strokeStyle = '#ff3344'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 4, 0, 6.283); c.stroke();
    c.fillStyle = '#ff3344'; c.font = '900 20px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✕', 0, 1);
    c.strokeStyle = '#c9a26b'; c.lineWidth = 3; c.beginPath(); c.moveTo(r * .5, -r * .7); c.quadraticCurveTo(r * .9, -r * 1.3, r * 1.2, -r * 1.1); c.stroke();
    const s = 4 + 3 * Math.sin(t * 30); c.fillStyle = '#ffdd55'; c.beginPath(); c.arc(r * 1.2, -r * 1.1, s, 0, 6.283); c.fill();
    c.fillStyle = '#ff7b2b'; c.beginPath(); c.arc(r * 1.2, -r * 1.1, s * .5, 0, 6.283); c.fill();
  }
  function drawHalf(c, h) {
    const d = h.def, r = h.r;
    c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
    c.beginPath(); c.rect(-r * 1.6, h.side < 0 ? -r * 1.6 : 0, r * 3.2, r * 1.6); c.clip();
    if (d.oval) c.scale(d.oval, 1 / Math.sqrt(d.oval));
    c.fillStyle = shadeCircle(c, r, d.skin); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.fill();
    // the cut face
    c.fillStyle = d.rind; c.beginPath(); c.ellipse(0, 0, r * .96, r * .42, 0, 0, 6.283); c.fill();
    c.fillStyle = d.flesh; c.beginPath(); c.ellipse(0, 0, r * .84, r * .34, 0, 0, 6.283); c.fill();
    if (d.seg) { c.strokeStyle = d.rind; c.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * .8, Math.sin(a) * r * .32); c.stroke(); } }
    if (d.seeds) { c.fillStyle = d.seeds; for (let i = 0; i < (d.kiwi ? 12 : 6); i++) { const a = i / (d.kiwi ? 12 : 6) * 6.283; c.beginPath(); c.ellipse(Math.cos(a) * r * .5, Math.sin(a) * r * .2, 2.2, 1.4, a, 0, 6.283); c.fill(); } }
    if (d.kiwi) { c.fillStyle = '#f4ffe0'; c.beginPath(); c.ellipse(0, 0, r * .22, r * .09, 0, 0, 6.283); c.fill(); }
    if (d.pit) { c.fillStyle = d.pit; c.beginPath(); c.ellipse(0, 0, r * .28, r * .13, 0, 0, 6.283); c.fill(); }
    c.restore();
  }

  // ---------------------------------------------------------------- board (background)
  const bgC = document.createElement('canvas'), stainC = document.createElement('canvas');
  const sc = stainC.getContext('2d');
  function makeBoard() {
    bgC.width = W; bgC.height = H; const b = bgC.getContext('2d'), skin = P.boardSkin;
    if (skin === 'night') {
      const gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0b1030'); gr.addColorStop(1, '#2a0f3d'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      for (let i = 0; i < 26; i++) { const x = i * 17 + 6, y = 40 + Math.sin(i * .7) * 14; b.fillStyle = `hsla(${i * 40},100%,65%,.9)`; b.beginPath(); b.arc(x, y, 3.2, 0, 6.283); b.fill();
        b.fillStyle = `hsla(${i * 40},100%,65%,.12)`; b.beginPath(); b.arc(x, y, 10, 0, 6.283); b.fill(); }
      b.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 120; y < H; y += 46) b.fillRect(0, y, W, 2);
    } else if (skin === 'beach') {
      const gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5ad0e6'); gr.addColorStop(.45, '#3aa7c9'); gr.addColorStop(.46, '#f2d7a0'); gr.addColorStop(1, '#d9b576'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      b.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 5; i++) { b.beginPath(); b.ellipse(80 + i * 70, H * .45, 40, 4, 0, 0, 6.283); b.fill(); }
      b.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 60; i++) b.fillRect((i * 97) % W, H * .5 + (i * 53) % (H * .5), 3, 2);
    } else {
      const gr = b.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#6b3f1d'); gr.addColorStop(1, '#3e220e'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 80) { b.fillStyle = 'rgba(0,0,0,.28)'; b.fillRect(x, 0, 3, H); }
      b.strokeStyle = 'rgba(255,220,170,.06)'; b.lineWidth = 2;
      for (let i = 0; i < 40; i++) { const x = (i * 53) % W, y = (i * 131) % H; b.beginPath(); b.moveTo(x, y); b.bezierCurveTo(x + 10, y + 40, x - 8, y + 80, x + 4, y + 130); b.stroke(); }
    }
    const v = b.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); b.fillStyle = v; b.fillRect(0, 0, W, H);
  }
  function stain(x, y, col, size) {
    sc.globalAlpha = .2; sc.fillStyle = col;
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, d = Math.random() * size; sc.beginPath(); sc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (.25 + Math.random() * .45), 0, 6.283); sc.fill(); }
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283, d = size * (1 + Math.random() * 1.6); sc.beginPath(); sc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + Math.random() * 3, 0, 6.283); sc.fill(); }
    sc.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- sound
  let ac = null;
  function actx() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); } if (ac.state === 'suspended') ac.resume(); return ac; }
  function noise(dur, f0, f1, vol, type) {
    if (Arcade.muted) return; const a = actx(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain(); s.buffer = buf; f.type = type || 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, a.currentTime); f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
    gn.gain.value = vol; s.connect(f); f.connect(gn); gn.connect(a.destination); s.start();
  }
  function tone(freq, dur, type, vol, at) {
    if (Arcade.muted) return; const a = actx(); if (!a) return; const t0 = a.currentTime + (at || 0);
    const o = a.createOscillator(), gn = a.createGain(); o.type = type || 'triangle'; o.frequency.value = freq;
    gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(.001, t0 + dur); o.connect(gn); gn.connect(a.destination); o.start(t0); o.stop(t0 + dur);
  }
  const SFX = {
    swish: () => noise(.12, 3000, 700, .12),
    slice: () => { noise(.09, 1800, 400, .25); noise(.16, 500, 120, .3, 'lowpass'); },
    combo: n => { const base = 520; for (let i = 0; i < Math.min(n, 7); i++) tone(base * Math.pow(1.122, i * 2), .14, 'triangle', .1, i * .05); },
    boom: () => { noise(.7, 900, 40, .7, 'lowpass'); tone(55, .6, 'sine', .5); },
    gold: n => tone(880 + n * 40, .12, 'sine', .12),
    ice: () => { for (let i = 0; i < 5; i++) tone(1400 + i * 260, .25, 'sine', .05, i * .04); },
    power: () => { tone(392, .1, 'square', .07); tone(587, .1, 'square', .07, .08); tone(784, .2, 'square', .07, .16); },
    miss: () => tone(150, .25, 'square', .08),
    tick: () => tone(1000, .05, 'square', .05),
  };
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } };

  // ---------------------------------------------------------------- game state
  let S = null, state = 'menu', last = 0, rnd = Math.random;
  const GRAV = 820;
  function newGame(mode) {
    rnd = mode === 'daily' ? seeded(dayNum(today()) * 7919 + 3) : Math.random;
    S = { mode, t: 0, score: 0, lives: 3, time: mode === 'classic' ? 0 : 60, items: [], halves: [], parts: [], texts: [], marks: [],
      nextWave: .6, slow: 0, frenzy: 0, double: 0, shake: 0, flash: 0, sliced: 0, maxCombo: 0, goldHits: 0, melons: 0, bombs: 0, best: false };
    sc.clearRect(0, 0, W, H);
  }
  function spawn(kind, defOverride, fromSide) {
    let def, r;
    if (kind === 'fruit') { def = defOverride || pickFruit(); r = def.r; }
    else if (kind === 'bomb') { def = { id: 'bomb' }; r = 25; }
    else { def = SPECIAL[kind]; r = def.r; }
    let x, y, vx, vy;
    if (fromSide) {
      const left = rnd() < .5; x = left ? -r : W + r; y = H * (.35 + rnd() * .35); vx = (left ? 1 : -1) * (260 + rnd() * 160); vy = -(380 + rnd() * 200);
    } else {
      x = 50 + rnd() * (W - 100); y = H + r; const apex = H * (.12 + rnd() * .28);
      vy = -Math.sqrt(2 * GRAV * (H + r - apex)); vx = (W / 2 - x) * (.35 + rnd() * .5) + (rnd() - .5) * 80;
    }
    S.items.push({ kind, def, r, x, y, vx, vy, rot: rnd() * 6.28, vr: (rnd() - .5) * 5, hits: 0, pinned: 0, dead: false, born: S.t });
  }
  function pickFruit() { let tot = 0; for (const f of FRUITS) tot += f.w; let x = rnd() * tot; for (const f of FRUITS) { x -= f.w; if (x <= 0) return f; } return FRUITS[0]; }
  function wave() {
    const m = S.mode, prog = m === 'classic' ? Math.min(1, S.score / 220) : Math.min(1, (60 - S.time) / 50);
    let n = 1 + Math.floor(rnd() * (2 + prog * 3));
    if (m !== 'classic') n += 1;
    const bombChance = m === 'classic' ? (S.score < 12 ? 0 : .12 + prog * .14) : .16 + prog * .1;
    for (let i = 0; i < n; i++) {
      const r = rnd();
      if (r < bombChance && i > 0 || (n === 1 && r < bombChance * .5 && S.score > 12)) spawn('bomb');
      else spawn('fruit');
    }
    // specials
    const sp = rnd(), spChance = m === 'classic' ? .07 : .12;
    if (S.t > 6 && sp < spChance) {
      const pool = m === 'classic' ? ['gold', 'double', 'ice'] : ['gold', 'ice', 'frenzy', 'double'];
      const k = pool[Math.floor(rnd() * pool.length)];
      if (!S.items.some(it => it.kind === k)) spawn(k);
    }
    S.nextWave = (m === 'classic' ? 1.9 - prog * .95 : 1.25 - prog * .45) * (.85 + rnd() * .3);
  }

  // ---------------------------------------------------------------- slicing
  const trails = new Map();   // pointerId -> [{x,y,t}]
  let swipe = null;           // current swipe combo bookkeeping
  function toLocal(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  function segHit(ax, ay, bx, by, cx, cy, r) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((cx - ax) * dx + (cy - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx - cx, py = ay + t * dy - cy; return px * px + py * py <= r * r;
  }
  function cut(a, b, pid) {
    if (state !== 'play') return;
    const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 2) return;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    for (const it of S.items) {
      if (it.dead || !segHit(a.x, a.y, b.x, b.y, it.x, it.y, it.r + 6)) continue;
      if (it.kind === 'gold') { goldHit(it, ang); continue; }
      if (it.lastCut === pid) continue;
      if (it.kind === 'bomb') { explode(it); continue; }
      it.lastCut = pid;
      split(it, ang);
      const sw = swipe && swipe.pid === pid ? swipe : (swipe = { pid, n: 0, x: it.x, y: it.y, t: S.t });
      sw.n++; sw.x = it.x; sw.y = it.y; sw.t = S.t;
      let pts = 1;
      if (it.kind === 'ice') { S.slow = 4.5; SFX.ice(); popText('FREEZE!', it.x, it.y, '#8be9ff', 30); track('power-ice'); }
      else if (it.kind === 'frenzy') { S.frenzy = 4; SFX.power(); popText('FRUIT FRENZY!', it.x, it.y, '#ff7ad9', 30); track('power-frenzy'); }
      else if (it.kind === 'double') { S.double = 8; SFX.power(); popText('DOUBLE POINTS!', it.x, it.y, '#4dff88', 30); track('power-double'); }
      if (it.def.id === 'melon') S.melons++;
      if (S.double > 0) pts *= 2;
      S.score += pts; S.sliced++;
      SFX.slice(); buzz(12);
    }
  }
  function endSwipe(pid) {
    if (!swipe || swipe.pid !== pid) return;
    const n = swipe.n;
    if (n >= 3) {
      const bonus = n * (S.double > 0 ? 2 : 1);
      S.score += bonus; S.maxCombo = Math.max(S.maxCombo, n);
      popText(`${n} FRUIT COMBO +${bonus}`, Math.min(W - 90, Math.max(90, swipe.x)), swipe.y - 30, n >= 5 ? '#ffd23d' : '#ffffff', 26 + Math.min(n, 7) * 3);
      SFX.combo(n); buzz(n >= 5 ? [20, 40, 30] : 25); S.shake = Math.min(12, 3 + n * 1.5);
      if (n >= 4) S.slowBurst = .45;
      if (n >= 5) track('combo-5');
    }
    swipe = null; hud();
  }
  function split(it, ang) {
    it.dead = true;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    for (const side of [-1, 1]) S.halves.push({ def: it.def, r: it.r, x: it.x, y: it.y, vx: it.vx * .6 + nx * side * 90, vy: Math.min(it.vy, 0) * .3 - 60 + ny * side * 60, rot: ang, vr: side * (2 + Math.random() * 3), side });
    burst(it.x, it.y, it.def.juice, 18 + it.r * .4);
    stain(it.x, it.y, it.def.juice, it.r * .9);
  }
  function goldHit(it, ang) {
    if (it.cool > 0) return;
    it.cool = .07; it.hits++; S.goldHits++;
    if (!it.pinned) { it.pinned = 2.2; it.vx *= .05; it.vy = -40; }
    const pts = 3 * (S.double > 0 ? 2 : 1); S.score += pts;
    burst(it.x + (Math.random() - .5) * 20, it.y + (Math.random() - .5) * 20, '#ffd23d', 10);
    SFX.gold(it.hits); buzz(8); S.shake = 2;
    popText('+' + pts, it.x + (Math.random() - .5) * 60, it.y - it.r - 10, '#ffd23d', 20);
    hud();
  }
  function explode(it) {
    it.dead = true; S.bombs++;
    SFX.boom(); buzz([60, 40, 120]); S.shake = 18; S.flash = 1;
    burst(it.x, it.y, '#ffb347', 40); burst(it.x, it.y, '#444', 20);
    if (S.mode === 'classic') {
      S.lives--; popText('BOOM! -1 life', it.x, it.y, '#ff4d4d', 30);
      for (const o of S.items) if (!o.dead && o !== it) { o.dead = true; burst(o.x, o.y, '#666', 6); }
      if (S.lives <= 0) return gameOver();
    } else {
      S.score = Math.max(0, S.score - 10); S.time = Math.max(0, S.time - 3);
      popText('BOOM! -10', it.x, it.y, '#ff4d4d', 30);
    }
    hud();
  }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 60 + Math.random() * 320;
      S.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: .5 + Math.random() * .6, r: 1.5 + Math.random() * 3.5, col }); }
    if (S.parts.length > 500) S.parts.splice(0, S.parts.length - 500);
  }
  function popText(txt, x, y, col, size) { S.texts.push({ txt, x, y, col, size, life: 1.1 }); }

  // ---------------------------------------------------------------- loop
  function update(dt) {
    const realDt = dt;
    if (S.slowBurst > 0) { S.slowBurst -= realDt; dt *= .35; }
    if (S.slow > 0) { S.slow -= realDt; dt *= .45; }
    S.t += dt;
    if (S.mode !== 'classic') {
      const before = Math.ceil(S.time);
      if (S.slow <= 0) S.time -= realDt;
      if (Math.ceil(S.time) !== before && S.time <= 5 && S.time > 0) SFX.tick();
      if (S.time <= 0) { S.time = 0; return gameOver(); }
    }
    if (S.frenzy > 0) { S.frenzy -= realDt; S.frenzyT = (S.frenzyT || 0) - dt; if (S.frenzyT <= 0) { spawn('fruit', null, true); S.frenzyT = .12; } }
    if (S.double > 0) S.double -= realDt;
    S.nextWave -= dt; if (S.nextWave <= 0) wave();
    for (const it of S.items) {
      if (it.dead) continue;
      if (it.cool > 0) it.cool -= realDt;
      if (it.pinned > 0) {
        it.pinned -= realDt; it.vy *= .9; it.y += it.vy * dt; it.rot += it.vr * dt * 3;
        if (it.pinned <= 0) { // golden fruit bursts
          split(it, Math.random() * 3); burst(it.x, it.y, '#ffd23d', 50); S.shake = 8;
          if (it.hits >= 8) popText(`GOLDEN x${it.hits}!`, it.x, it.y - 40, '#ffd23d', 30);
        }
        continue;
      }
      it.vy += GRAV * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
      if (it.y > H + it.r + 10 && it.vy > 0) {
        it.dead = true;
        if (S.mode === 'classic' && it.kind === 'fruit') {
          S.lives--; SFX.miss(); buzz(30); S.marks.push({ x: Math.max(20, Math.min(W - 20, it.x)), life: 1.2 });
          if (S.lives <= 0) return gameOver();
          hud();
        }
      }
    }
    S.items = S.items.filter(it => !it.dead);
    for (const h of S.halves) { h.vy += GRAV * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }
    S.halves = S.halves.filter(h => h.y < H + 80);
    for (const p of S.parts) { p.vy += GRAV * .7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= realDt; }
    S.parts = S.parts.filter(p => p.life > 0);
    for (const tx of S.texts) { tx.life -= realDt; tx.y -= 30 * realDt; }
    S.texts = S.texts.filter(tx => tx.life > 0);
    for (const m of S.marks) m.life -= realDt;
    S.marks = S.marks.filter(m => m.life > 0);
    if (S.shake > 0) S.shake = Math.max(0, S.shake - 40 * realDt);
    if (S.flash > 0) S.flash = Math.max(0, S.flash - 2.5 * realDt);
    // slowly fade the juice stains
    sc.globalCompositeOperation = 'destination-out'; sc.fillStyle = `rgba(0,0,0,${.35 * realDt})`; sc.fillRect(0, 0, W, H); sc.globalCompositeOperation = 'source-over';
    // trails age out
    const now = performance.now();
    for (const [id, tr] of trails) { while (tr.length && now - tr[0].t > 140) tr.shift(); if (!tr.length && !down.has(id)) trails.delete(id); }
    hudLive();
  }

  let hueSeed = 0;
  function draw(t) {
    g.save();
    if (S && S.shake > 0) g.translate((Math.random() - .5) * S.shake, (Math.random() - .5) * S.shake);
    g.drawImage(bgC, 0, 0, W, H);
    g.drawImage(stainC, 0, 0, W, H);
    if (S) {
      for (const h of S.halves) drawHalf(g, h);
      for (const it of S.items) drawWhole(g, it, t);
      for (const p of S.parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); }
      g.globalAlpha = 1;
      for (const m of S.marks) { g.globalAlpha = Math.min(1, m.life); g.fillStyle = '#ff3344'; g.font = '900 34px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('✕', m.x, H - 20); }
      g.globalAlpha = 1;
    }
    // blade trails
    hueSeed += 1;
    const blade = BLADES.find(b => b.id === P.blade) || BLADES[0], now = performance.now();
    for (const tr of trails.values()) {
      if (tr.length < 2) continue;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.shadowColor = blade.glow; g.shadowBlur = 14;
      for (let i = 1; i < tr.length; i++) {
        const k = i / tr.length, age = 1 - Math.min(1, (now - tr[i].t) / 140);
        g.strokeStyle = blade.col(k, hueSeed + i); g.lineWidth = 1 + 9 * k * age;
        g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo(tr[i].x, tr[i].y); g.stroke();
      }
      g.shadowBlur = 0;
    }
    if (S) {
      if (S.slow > 0) { g.fillStyle = 'rgba(120,220,255,.14)'; g.fillRect(0, 0, W, H); }
      if (S.double > 0) { g.strokeStyle = 'rgba(77,255,136,.55)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); }
      if (S.flash > 0) { g.fillStyle = `rgba(255,255,255,${S.flash * .7})`; g.fillRect(0, 0, W, H); }
      for (const tx of S.texts) {
        g.globalAlpha = Math.min(1, tx.life * 1.6); g.font = `900 ${tx.size}px system-ui,sans-serif`; g.textAlign = 'center';
        let tw = g.measureText(tx.txt).width; if (tw > W - 20) { tx.size = Math.floor(tx.size * (W - 20) / tw); g.font = `900 ${tx.size}px system-ui,sans-serif`; tw = g.measureText(tx.txt).width; }
        tx.x = Math.max(10 + tw / 2, Math.min(W - 10 - tw / 2, tx.x));
        g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(tx.txt, tx.x, tx.y); g.fillStyle = tx.col; g.fillText(tx.txt, tx.x, tx.y);
      }
      g.globalAlpha = 1;
      // in-board HUD (big and readable on phones)
      g.font = '900 34px system-ui,sans-serif'; g.textAlign = 'left'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.55)';
      g.strokeText(S.score, 16, 44); g.fillStyle = '#ffd23d'; g.fillText(S.score, 16, 44);
      g.textAlign = 'right';
      if (S.mode === 'classic') { g.font = '900 26px system-ui,sans-serif'; let s = ''; for (let i = 0; i < 3; i++) s += i < S.lives ? '❤' : '·';
        g.strokeText(s, W - 14, 40); g.fillStyle = '#ff4d6d'; g.fillText(s, W - 14, 40); }
      else { const tt = Math.ceil(S.time); g.strokeText(tt + 's', W - 14, 44); g.fillStyle = tt <= 10 ? '#ff4d4d' : '#ffffff'; g.fillText(tt + 's', W - 14, 44); }
      const tags = []; if (S.double > 0) tags.push('x2'); if (S.slow > 0) tags.push('❄'); if (S.frenzy > 0) tags.push('FRENZY');
      if (tags.length) { g.font = '900 18px system-ui,sans-serif'; g.textAlign = 'center'; g.strokeText(tags.join('  '), W / 2, 40); g.fillStyle = '#fff'; g.fillText(tags.join('  '), W / 2, 40); }
    }
    g.restore();
  }
  function frame(ts) {
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (state === 'play') update(dt);
    else if (S && state !== 'paused') { // let halves/juice keep falling behind menus
      for (const h of S.halves) { h.vy += GRAV * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }
      for (const p of S.parts) { p.vy += GRAV * .7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      S.parts = S.parts.filter(p => p.life > 0);
    }
    draw(ts / 1000);
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- input (multi-touch)
  const down = new Set();
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); actx();
    down.add(e.pointerId); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    const p = toLocal(e); trails.set(e.pointerId, [{ x: p.x, y: p.y, t: performance.now() }]);
  });
  canvas.addEventListener('pointermove', e => {
    if (!down.has(e.pointerId)) return;
    e.preventDefault();
    const tr = trails.get(e.pointerId) || []; trails.set(e.pointerId, tr);
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) {
      const p = toLocal(ev), prev = tr[tr.length - 1];
      tr.push({ x: p.x, y: p.y, t: performance.now() });
      if (prev) { cut(prev, p, e.pointerId); if (Math.hypot(p.x - prev.x, p.y - prev.y) > 25 && Math.random() < .25) SFX.swish(); }
    }
  });
  const up = e => { down.delete(e.pointerId); if (S && state === 'play') endSwipe(e.pointerId); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') up(e); });
  // no page scroll, zoom or long-press menu while slicing
  ['touchstart', 'touchmove'].forEach(t => canvas.addEventListener(t, e => e.preventDefault(), { passive: false }));
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------------- HUD / screens
  function hud() { if (!S) return; scoreEl.textContent = S.score; bestEl.textContent = Math.max(P.best[S.mode] || 0, S.score); hudLive(); }
  function hudLive() {
    if (!S) return;
    if (S.mode === 'classic') { thirdLbl.textContent = 'Lives'; thirdEl.textContent = '❤'.repeat(Math.max(0, S.lives)) || '0'; }
    else { thirdLbl.textContent = 'Time'; thirdEl.textContent = Math.ceil(S.time) + 's'; }
    if (scoreEl.textContent !== String(S.score)) scoreEl.textContent = S.score;
  }
  function start(mode) {
    newGame(mode); state = 'play'; trails.clear(); Arcade.overlay(overlayEl, null); hud();
    Arcade.recordPlay('juice-rush'); track('start-' + mode); pauseBtn.textContent = '⏸';
  }
  function streakUpdate() {
    const d = today();
    if (P.lastDay === d) return 0;
    P.streak = P.lastDay && dayNum(d) - dayNum(P.lastDay) === 1 ? P.streak + 1 : 1;
    P.lastDay = d; return 10 * Math.min(P.streak, 7);
  }
  function gameOver() {
    if (state !== 'play') return;
    state = 'over'; trails.clear(); hud();
    const m = S.mode, before = levelOf(P.xp).level;
    const prevBest = P.best[m] || 0, isBest = S.score > prevBest; if (isBest) P.best[m] = S.score;
    if (m === 'daily') { const d = today(); P.dailyBest[d] = Math.max(P.dailyBest[d] || 0, S.score); }
    P.total += S.sliced; P.melons += S.melons; P.bestCombo = Math.max(P.bestCombo, S.maxCombo); P.games++;
    const streakXp = streakUpdate();
    const ch = bumpChallenges({ sliced: S.sliced, combo: S.maxCombo, classicScore: m === 'classic' ? S.score : 0, rushScore: m !== 'classic' ? S.score : 0,
      goldHits: S.goldHits, games: 1, melons: S.melons, cleanRush: m !== 'classic' && S.bombs === 0 ? 1 : 0 });
    const xpGain = Math.round(S.score / 2) + 5 + ch.xp + streakXp;
    P.xp += xpGain; save();
    const lv = levelOf(P.xp), unlocked = [];
    if (lv.level > before) {
      for (const b of BLADES) if (b.lv > before && b.lv <= lv.level) unlocked.push(b.name + ' blade');
      for (const b of BOARDS) if (b.lv > before && b.lv <= lv.level) unlocked.push(b.name + ' board');
      track('level-' + lv.level);
    }
    const bucket = s => s >= 300 ? '300' : s >= 200 ? '200' : s >= 100 ? '100' : s >= 50 ? '50' : s >= 20 ? '20' : '0';
    track('over-' + m + '-' + bucket(S.score));
    if (ch.gained.length) track('challenge-done');
    SFX.combo(isBest ? 6 : 3);
    const nextUnlock = [...BLADES, ...BOARDS].filter(b => b.lv > lv.level).sort((a, b) => a.lv - b.lv)[0];
    Arcade.overlay(overlayEl, `
      <h2>${m === 'classic' ? (S.lives <= 0 ? 'Game over' : 'Done') : 'Time!'}</h2>
      ${isBest && S.score ? '<span class="ag-new">New best!</span>' : prevBest && S.score >= prevBest * .85 ? `<span class="ag-new">${prevBest - S.score + 1} away from your best</span>` : ''}
      <div class="ag-big">${S.score}</div>
      <p class="jr-sub">${S.sliced} sliced · best combo ${S.maxCombo || '-'}${S.goldHits ? ' · ' + S.goldHits + ' golden hits' : ''}</p>
      ${xpBar(lv, xpGain)}
      ${lv.level > before ? `<p class="jr-up">⬆ Level ${lv.level}!${unlocked.length ? ' Unlocked: ' + unlocked.join(', ') : ''}</p>` : nextUnlock ? `<p class="jr-sub">Level ${nextUnlock.lv} unlocks the ${nextUnlock.name} ${BLADES.includes(nextUnlock) ? 'blade' : 'board'}</p>` : ''}
      ${ch.gained.length ? `<p class="jr-up">✅ ${ch.gained.join('<br>✅ ')}</p>` : ''}
      ${chList()}
      <div class="ag-actions">
        <button class="ag-btn" data-act="again">Play again</button>
        ${m === 'daily' ? '<button class="ag-btn ghost" data-act="share">Share my score</button>' : ''}
        <button class="ag-btn ghost" data-act="menu">Menu</button>
      </div>`);
    pauseBtn.textContent = '⏸';
  }
  function xpBar(lv, gain) {
    const pct = Math.round(lv.into / lv.need * 100);
    return `<div class="jr-xp"><div class="jr-xp-top"><b>Level ${lv.level}</b><span>${gain ? '+' + gain + ' XP' : lv.into + ' / ' + lv.need + ' XP'}</span></div><div class="jr-bar"><i style="width:${pct}%"></i></div></div>`;
  }
  function chList() {
    const ch = challenges();
    return `<div class="jr-ch"><b>Today's challenges</b>${ch.list.map(c => { const def = chDef(c), v = Math.min(c.v, c.n);
      return `<div class="${c.done ? 'done' : ''}"><span>${c.done ? '✅' : '⬜'} ${def.txt(c.n)}</span><small>${def.kind === 'count' || c.n > 1 ? v + '/' + c.n : ''}</small></div>`; }).join('')}</div>`;
  }
  function menu() {
    state = 'menu'; S = S || null;
    const lv = levelOf(P.xp), dbest = P.dailyBest[today()] || 0;
    Arcade.overlay(overlayEl, `
      <h2 class="jr-title">🍉 Juice Rush</h2>
      <p class="jr-sub">Swipe to slice. Don't hit the bombs.</p>
      <div class="jr-row"><span class="jr-chip">🔥 ${P.streak || 0} day streak</span><span class="jr-chip">🏆 ${P.best.classic || 0} · ⏱ ${P.best.rush || 0}</span></div>
      ${xpBar(lv, 0)}
      <div class="ag-actions">
        <button class="ag-btn" data-act="classic">Classic <small>3 lives</small></button>
        <button class="ag-btn" data-act="rush">Rush <small>60 seconds</small></button>
        <button class="ag-btn ghost" data-act="daily">🍹 Daily Juice ${dbest ? '<small>today: ' + dbest + '</small>' : '<small>same fruit for everyone</small>'}</button>
      </div>
      ${chList()}
      <button class="ag-btn ghost jr-small" data-act="style">🗡 Blades &amp; boards</button>`);
  }
  function styles() {
    const lv = levelOf(P.xp).level;
    const item = (b, sel, kind) => `<button class="jr-opt ${sel ? 'sel' : ''}" ${b.lv > lv ? 'disabled' : ''} data-act="${kind}:${b.id}">${b.name}<small>${b.lv > lv ? '🔒 Level ' + b.lv : sel ? 'Using' : 'Use'}</small></button>`;
    Arcade.overlay(overlayEl, `
      <h2>Blades &amp; boards</h2>
      <p class="jr-sub">Level up by playing and finishing daily challenges.</p>
      <div class="jr-grid">${BLADES.map(b => item(b, P.blade === b.id, 'blade')).join('')}</div>
      <div class="jr-grid">${BOARDS.map(b => item(b, P.boardSkin === b.id, 'board')).join('')}</div>
      <div class="ag-actions"><button class="ag-btn" data-act="menu">Done</button></div>`);
  }
  function share() {
    const s = S ? S.score : 0;
    const text = `🍹 Juice Rush Daily (${today()}): I scored ${s}! Same fruit for everyone today. Can you beat me? https://game.youooo.com/juice-rush.html?daily`;
    track('share');
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => Arcade.toast('Copied! Paste it to your friends'));
  }
  function togglePause() {
    if (state === 'play') { state = 'paused'; pauseBtn.textContent = '▶'; Arcade.overlay(overlayEl, `<h2>Paused</h2><div class="ag-big">${S.score}</div><div class="ag-actions"><button class="ag-btn" data-act="resume">Resume</button><button class="ag-btn ghost" data-act="menu">Quit to menu</button></div>`); }
    else if (state === 'paused') { state = 'play'; pauseBtn.textContent = '⏸'; Arcade.overlay(overlayEl, null); last = performance.now(); }
  }
  overlayEl.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a || a.disabled) return;
    const act = a.dataset.act; actx();
    if (act === 'classic' || act === 'rush' || act === 'daily') start(act);
    else if (act === 'again') start(S ? S.mode : 'classic');
    else if (act === 'menu') menu();
    else if (act === 'style') styles();
    else if (act === 'resume') togglePause();
    else if (act === 'share') share();
    else if (act.startsWith('blade:')) { P.blade = act.slice(6); save(); styles(); }
    else if (act.startsWith('board:')) { P.boardSkin = act.slice(6); save(); makeBoard(); styles(); }
  });
  pauseBtn.addEventListener('click', () => { if (state === 'play' || state === 'paused') togglePause(); });
  document.addEventListener('keydown', e => { if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });
  window.addEventListener('resize', () => setTimeout(resize, 120));
  window.addEventListener('orientationchange', () => setTimeout(resize, 350));

  // test / reel hooks
  window.__jr = { start, get state() { return state; }, get game() { return S; }, spawn: k => S && spawn(k || 'fruit'),
    slice: (pts, pid = 99) => { for (let i = 1; i < pts.length; i++) cut(pts[i - 1], pts[i], pid); endSwipe(pid); },
    trail: (pts, pid = 98) => { trails.set(pid, pts.map(p => ({ x: p.x, y: p.y, t: performance.now() }))); }, W, get H() { return H; } };

  resize();
  challenges();
  if (/[?&]daily\b/.test(location.search)) start('daily'); else menu();
  requestAnimationFrame(t => { last = t; frame(t); });
})();
