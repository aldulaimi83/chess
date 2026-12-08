// Stickman Odyssey — a 2D adventure platformer starring Tamer, the yo-yo and the whistle.
// 5 worlds x 4 levels (the 4th is a boss), Level-Devil style surprise traps, world map, saves.
(() => {
  'use strict';
  const DATA = window.ODYSSEY_DATA;
  const W = 960, H = 540, T = 36, ROWS = 15;
  const GRAV = 2200, JUMP_V = 820, RUN = 275, ACC = 2600, AIR_ACC = 1700, FRIC = 2800, MAX_FALL = 980;
  const COYOTE = .1, BUFFER = .13, PW = 22, PH = 54;
  const WHISTLE_COOLDOWN = 8.6, WHISTLE_TIME = 4.2, CALM_TIME = 3;
  const SAVE_KEY = 'youooo_odyssey_v2';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const touchUI = document.getElementById('touch');

  // ---------------- Save ----------------
  const blankSave = () => ({ unlocked: 0, levels: {}, deaths: 0, coins: 0, hints: {} });
  let save = (() => { try { return Object.assign(blankSave(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return blankSave(); } })();
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage off */ } };
  const lvlKey = (i) => 'L' + i;
  const lvlSave = (i) => save.levels[lvlKey(i)] || (save.levels[lvlKey(i)] = { done: false, shards: [false, false, false], best: 0 });

  // ---------------- Canvas sizing ----------------
  let scale = 1;
  // Phones held sideways: leave a strip on each side for the buttons so they never cover the game.
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const safeProbe = document.createElement('div');
  safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
  document.body.appendChild(safeProbe);
  function sideGutters(visW, visH) {
    if (!isTouch || visW <= visH) return 0;
    const cs = getComputedStyle(safeProbe), inset = Math.max(parseFloat(cs.paddingLeft) || 0, parseFloat(cs.paddingRight) || 0);
    // as wide as 130px, but on small phones narrower (min 104px) so the game stays big
    const g = Math.max(104, Math.min(130, (visW - 0.72 * visH * 16 / 9) / 2 - inset));
    document.documentElement.style.setProperty('--gut', g + 'px');
    return 2 * (g + inset);
  }
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    // On phones the stage box can be taller than what is actually visible (Safari toolbars, rotation),
    // so also fit inside the visible viewport, measured from the stage's top edge.
    const vv = window.visualViewport;
    const visH = Math.min(window.innerHeight, vv ? vv.height : Infinity, document.documentElement.clientHeight || Infinity);
    const visW = Math.min(window.innerWidth, vv ? vv.width : Infinity);
    const top = Math.max(0, box.top);
    const s = Math.max(0.1, Math.min(box.width / W, box.height / H, (visW - sideGutters(visW, visH)) / W, (visH - top) / H));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.floor(W * s) + 'px'; canvas.style.height = Math.floor(H * s) + 'px';
    canvas.width = Math.floor(W * s * dpr); canvas.height = Math.floor(H * s * dpr);
    scale = s * dpr; ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.imageSmoothingEnabled = true;
  }
  window.addEventListener('resize', resize);
  // iOS reports the new size a little after rotating; measure again once it settles.
  const settle = () => [60, 250, 600, 1200].forEach((t) => setTimeout(resize, t));
  window.addEventListener('orientationchange', settle);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  window.addEventListener('pageshow', settle);

  // ---------------- Input ----------------
  const keys = {};
  const input = { left: false, right: false, up: false, down: false, jump: false, jumpP: false, yoyoP: false, whistleP: false, okP: false, backP: false, pauseP: false };
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio();
    keys[e.code] = true;
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = true;
    if (['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'].includes(e.code)) { input.jump = true; input.jumpP = true; }
    if (['KeyX', 'KeyJ', 'KeyF'].includes(e.code)) input.yoyoP = true;
    if (['KeyC', 'KeyG', 'KeyL'].includes(e.code)) input.whistleP = true;
    if (['Enter', 'Space'].includes(e.code)) input.okP = true;
    if (['Escape', 'KeyP'].includes(e.code)) input.pauseP = true;
    if (e.code === 'Backspace') input.backP = true;
    if (e.code === 'KeyM') toggleSound();
    if (e.code === 'KeyR' && mode === 'play' && game && !game.dead) killPlayer('Restarted from checkpoint');
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = ['left', 'right', 'up', 'down'].some((d) => d === KEYMAP[e.code]) ? Object.keys(KEYMAP).some((k) => keys[k] && KEYMAP[k] === KEYMAP[e.code]) : false;
    if (['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'].includes(e.code)) input.jump = ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'].some((k) => keys[k]);
  });
  // Touch buttons
  document.querySelectorAll('[data-btn]').forEach((b) => {
    const name = b.dataset.btn;
    const down = (e) => {
      e.preventDefault(); unlockAudio(); b.classList.add('on');
      if (name === 'left' || name === 'right') input[name] = true;
      if (name === 'jump') { input.jump = true; input.jumpP = true; input.okP = true; }
      if (name === 'yoyo') input.yoyoP = true;
      if (name === 'whistle') input.whistleP = true;
      if (name === 'pause') input.pauseP = true;
    };
    const up = (e) => { e.preventDefault(); b.classList.remove('on'); if (name === 'left' || name === 'right') input[name] = false; if (name === 'jump') input.jump = false; };
    const isPadTouch = (e) => (name === 'left' || name === 'right') && e.pointerType === 'touch';
    b.addEventListener('pointerdown', (e) => { if (!isPadTouch(e)) down(e); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, (e) => { if (!isPadTouch(e)) up(e); }));
  });
  // Left/right on phones: a thumb can slide from one arrow to the other without lifting.
  const padEl = document.querySelector('.ody-touch .pad');
  if (padEl) {
    const padTouch = (e) => {
      e.preventDefault(); unlockAudio();
      let L = false, R = false;
      for (const t of e.touches) {
        const el = document.elementFromPoint(t.clientX, t.clientY), btn = el && el.closest('[data-btn]');
        if (!btn) { const r = padEl.getBoundingClientRect(); if (t.clientX >= r.left - 30 && t.clientX <= r.right + 30 && t.clientY >= r.top - 40 && t.clientY <= r.bottom + 40) { if (t.clientX < r.left + r.width / 2) L = true; else R = true; } continue; }
        if (btn.dataset.btn === 'left') L = true;
        if (btn.dataset.btn === 'right') R = true;
      }
      input.left = L; input.right = R;
      padEl.querySelector('[data-btn=left]').classList.toggle('on', L);
      padEl.querySelector('[data-btn=right]').classList.toggle('on', R);
    };
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((t) => padEl.addEventListener(t, padTouch, { passive: false }));
  }
  // Mouse / tap on canvas for menus
  let clickPt = null;
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    const r = canvas.getBoundingClientRect();
    clickPt = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  });
  // Gamepad
  let padPrev = {};
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find(Boolean); if (!p) return;
    const b = (i) => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes[0] || 0;
    const now = { l: ax < -.4 || b(14), r: ax > .4 || b(15), u: (p.axes[1] || 0) < -.5 || b(12), d: (p.axes[1] || 0) > .5 || b(13), j: b(0), y: b(2) || b(5), w: b(3) || b(4), s: b(9), bk: b(1) };
    if (now.l !== padPrev.l) input.left = now.l; if (now.r !== padPrev.r) input.right = now.r;
    if (now.u !== padPrev.u) input.up = now.u; if (now.d !== padPrev.d) input.down = now.d;
    if (now.j && !padPrev.j) { input.jumpP = true; input.okP = true; } if (now.j !== padPrev.j) input.jump = now.j;
    if (now.y && !padPrev.y) input.yoyoP = true; if (now.w && !padPrev.w) input.whistleP = true;
    if (now.s && !padPrev.s) input.pauseP = true; if (now.bk && !padPrev.bk) input.backP = true;
    padPrev = now;
  }

  // ---------------- Audio ----------------
  let audio = null, soundOn = !(localStorage.getItem('odyssey_mute') === '1'), musicGain = null, sfxGain = null, whistleBus = null;
  function unlockAudio() {
    if (!audio) {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        musicGain = audio.createGain(); musicGain.gain.value = soundOn ? .055 : 0; musicGain.connect(audio.destination);
        sfxGain = audio.createGain(); sfxGain.gain.value = soundOn ? .5 : 0; sfxGain.connect(audio.destination);
      } catch (e) { return; }
    }
    if (audio.state === 'suspended') audio.resume();
  }
  function toggleSound() {
    soundOn = !soundOn; try { localStorage.setItem('odyssey_mute', soundOn ? '0' : '1'); } catch (e) { /* */ }
    if (musicGain) musicGain.gain.value = soundOn ? .055 : 0; if (sfxGain) sfxGain.gain.value = soundOn ? .5 : 0;
    toast(soundOn ? 'Sound on' : 'Sound off');
  }
  function tone(f, d, type = 'square', v = .12, delay = 0, slide = 0) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(sfxGain); o.start(t); o.stop(t + d + .02);
  }
  function noise(d, v = .15, f = 1200, delay = 0) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay, len = Math.floor(audio.sampleRate * d), buf = audio.createBuffer(1, len, audio.sampleRate), dd = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = audio.createBufferSource(), fl = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = buf; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl).connect(g).connect(sfxGain); s.start(t);
  }
  const SFX = {
    jump: () => tone(330, .14, 'square', .07, 0, 330),
    land: () => noise(.06, .08, 600),
    coin: () => { tone(988, .07, 'square', .06); tone(1319, .18, 'square', .06, .06); },
    shard: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .2, 'triangle', .09, i * .07)),
    stomp: () => { tone(220, .12, 'square', .1, 0, -120); noise(.08, .12, 900); },
    yoyo: () => tone(520, .08, 'triangle', .07, 0, 200),
    hook: () => { tone(880, .06, 'square', .06); tone(660, .12, 'triangle', .06, .05); },
    bump: () => tone(160, .08, 'square', .08),
    spring: () => tone(220, .3, 'triangle', .1, 0, 700),
    death: () => { tone(392, .12, 'square', .09); tone(262, .14, 'square', .09, .12); tone(131, .35, 'square', .09, .26, -40); },
    trap: () => { noise(.25, .2, 500); tone(110, .3, 'sawtooth', .07, 0, -50); },
    laugh: () => [523, 587, 523, 587, 523].forEach((f, i) => tone(f, .08, 'square', .05, i * .09)),
    check: () => [523, 659, 784].forEach((f, i) => tone(f, .12, 'triangle', .08, i * .08)),
    hit: () => { noise(.2, .25, 800); tone(150, .25, 'sawtooth', .08, 0, -80); },
    clear: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .22, 'square', .07, i * .12)),
    boom: () => { noise(.6, .3, 400); tone(70, .6, 'sine', .25, 0, -30); },
    select: () => tone(660, .06, 'square', .05)
  };
  // Tamer's whistle (same melody and voice as the original Stickman Odyssey)
  function getWhistleBus() {
    if (whistleBus) return whistleBus;
    const master = audio.createGain(), reverb = audio.createConvolver(), wet = audio.createGain();
    const length = Math.floor(audio.sampleRate * 1.15), impulse = audio.createBuffer(2, length, audio.sampleRate);
    for (let c = 0; c < 2; c++) { const d = impulse.getChannelData(c); for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2); }
    master.gain.value = .3; wet.gain.value = .14; reverb.buffer = impulse;
    reverb.connect(wet).connect(master); master.connect(sfxGain);
    whistleBus = { dry: master, reverb }; return whistleBus;
  }
  function whistleNote(frequency, duration, volume, delay = 0) {
    if (!audio || !soundOn) return;
    const start = audio.currentTime + delay, end = start + duration;
    const w = audio.createOscillator(), h = audio.createOscillator(), hg = audio.createGain(), env = audio.createGain(), vib = audio.createOscillator(), vd = audio.createGain();
    const bus = getWhistleBus();
    w.type = 'sine'; h.type = 'sine';
    w.frequency.setValueAtTime(frequency * .985, start); w.frequency.linearRampToValueAtTime(frequency, start + .06);
    h.frequency.setValueAtTime(frequency * 2, start); hg.gain.value = .08;
    vib.frequency.value = 5.6; vd.gain.value = frequency * .012; vib.connect(vd); vd.connect(w.frequency);
    env.gain.setValueAtTime(.0001, start); env.gain.exponentialRampToValueAtTime(volume, start + .05);
    env.gain.setValueAtTime(volume, end - .08); env.gain.exponentialRampToValueAtTime(.0001, end);
    w.connect(env); h.connect(hg).connect(env); env.connect(bus.dry); env.connect(bus.reverb);
    [w, h, vib].forEach((o) => { o.start(start); o.stop(end + .05); });
  }
  function whistleMelody() {
    const n = (f, d, s, v = .15) => whistleNote(f, d, v, s);
    n(659.25, .5, 0); n(783.99, .5, .5); n(880, 1, 1, .16);
    n(783.99, .5, 2); n(659.25, .5, 2.5); n(587.33, 1, 3, .14);
    n(659.25, .5, 4.5); n(783.99, .5, 5); n(987.77, 1, 5.5, .16);
    n(880, .5, 6.5); n(783.99, .5, 7); n(659.25, 1, 7.5, .145);
  }
  // Background music: a small step sequencer with one tune per world.
  const TUNES = [
    { bpm: 132, root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], lead: [0, 2, 4, 2, 5, 4, 2, 0, 1, 2, 4, 5, 4, 2, 1, 2] },
    { bpm: 118, root: 57, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 3, 0, 4], lead: [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 4, 2, 3, 2, 1, -1] },
    { bpm: 104, root: 55, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], lead: [4, -1, 2, -1, 3, 2, 0, -1, 4, -1, 5, 4, 3, -1, 2, -1] },
    { bpm: 146, root: 52, scale: [0, 1, 3, 5, 7, 8, 11], prog: [0, 0, 5, 4], lead: [0, 1, 2, 4, 2, 1, 0, 6, 0, 2, 4, 5, 4, 2, 1, 0] },
    { bpm: 124, root: 62, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], lead: [4, 5, 6, 4, 2, 4, 5, 2, 0, 2, 4, 6, 7, 6, 4, 2] }
  ];
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let music = { tune: -1, step: 0, next: 0, timer: null, duck: 0 };
  function playMusic(i) {
    if (music.tune === i) return; music.tune = i; music.step = 0; music.next = 0;
    if (!music.timer) music.timer = setInterval(scheduleMusic, 30);
  }
  function scheduleMusic() {
    if (!audio || music.tune < 0 || !soundOn) return;
    const tu = TUNES[music.tune], sp = 60 / tu.bpm / 2;
    if (!music.next || music.next < audio.currentTime) music.next = audio.currentTime + .05;
    while (music.next < audio.currentTime + .15) {
      const s = music.step, bar = Math.floor(s / 16) % tu.prog.length, deg = tu.prog[bar], t = music.next;
      const note = (deg2, oct) => { const sc = tu.scale, i = ((deg2 % sc.length) + sc.length) % sc.length; return tu.root + sc[i] + 12 * (oct + Math.floor(deg2 / sc.length)); };
      const duck = music.duck > audio.currentTime ? .25 : 1;
      const play = (f, d, type, v) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v * duck, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(musicGain); o.start(t); o.stop(t + d + .02); };
      if (s % 4 === 0) play(midi(note(deg, -1)), sp * 3.6, 'triangle', .9);
      if (s % 2 === 0) play(midi(note(deg + (s % 8 === 4 ? 2 : 4), 0)), sp * 1.6, 'square', .22);
      const ld = tu.lead[s % 16]; if (ld >= 0 && (music.tune !== 2 || s % 2 === 0)) play(midi(note(deg + ld, 1)), sp * .9, 'square', .32);
      if (s % 4 === 2) { const len = Math.floor(audio.sampleRate * .04), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const src = audio.createBufferSource(), g = audio.createGain(); src.buffer = buf; g.gain.value = .25 * duck; src.connect(g).connect(musicGain); src.start(t); }
      music.step++; music.next += sp;
    }
  }

  // ---------------- Helpers ----------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  let toastMsg = '', toastT = 0;
  function toast(m, t = 2.2) { toastMsg = m; toastT = t; }

  // ---------------- Level loading ----------------
  let mode = 'title', game = null, levelIndex = 0, mapWorld = 0, mapSel = 0, transition = 0, transitionTo = null;
  // Phone held upright while playing: ask to turn it sideways (the game pauses until then).
  const rotAsk = document.getElementById('rotask');
  let rotSkipped = false, rotPaused = false;
  try { rotSkipped = sessionStorage.getItem('stickmanRotSkip') === '1'; } catch (e) { /* storage off */ }
  document.getElementById('rotskip')?.addEventListener('click', () => { rotSkipped = true; try { sessionStorage.setItem('stickmanRotSkip', '1'); } catch (e) { /* storage off */ } });
  function rotCheck() {
    if (!rotAsk) return;
    const upright = isTouch && window.innerHeight > window.innerWidth;
    const want = upright && !rotSkipped && (mode === 'play' || rotPaused);
    if (want && mode === 'play') { mode = 'pause'; menuSel = 0; rotPaused = true; }
    if (!want && rotPaused) { rotPaused = false; if (mode === 'pause') mode = 'play'; }
    rotAsk.hidden = !want;
  }
  const SOLID = new Set(['#', '=', '?', 'U', 'X', 'x']);

  function loadLevel(i, fromCheckpoint) {
    const L = DATA.LEVELS[i], world = DATA.WORLDS[L.world - 1];
    const prev = game && game.index === i ? game : null;
    const rows = L.rows.map((r) => r.split(''));
    const g = {
      index: i, L, world, rows, w: rows[0].length * T, time: prev ? prev.time : 0, coins: prev ? prev.coinsAtCheck : 0, coinsAtCheck: prev ? prev.coinsAtCheck : 0,
      takenCoins: prev ? prev.takenCoinsAtCheck : new Set(), takenCoinsAtCheck: prev ? new Set(prev.takenCoinsAtCheck) : new Set(),
      shards: prev ? prev.shards : [false, false, false], deaths: prev ? prev.deaths : 0, checkpoint: prev ? prev.checkpoint : null,
      enemies: [], coinsList: [], shardsList: [], hooks: [], movers: [], springs: [], droppers: [], risers: [], falling: [], checks: [], exits: [], particles: [], projectiles: [], waves: [],
      cam: 0, shake: 0, whistle: 0, whistleCd: 0, calm: 0, dead: false, deadT: 0, won: false, boss: null, arena: null, hint: '', hintT: 0, flash: 0
    };
    if (!fromCheckpoint) { g.takenCoins = new Set(); g.takenCoinsAtCheck = new Set(); g.coins = 0; g.coinsAtCheck = 0; g.shards = [false, false, false]; g.deaths = 0; g.checkpoint = null; g.time = 0; }
    // Boss arena tweaks
    if (L.boss) {
      const a0 = 10, a1 = rows[0].length - 1;
      g.arena = { x0: a0 * T, x1: a1 * T };
      if (L.boss === 3 || L.boss === 5) [[a0 + 5, 9, 5], [a0 + 16, 8, 6], [a0 + 28, 9, 5]].forEach(([x, y, n]) => { for (let k = 0; k < n; k++) rows[y][x + k] = '-'; });
      if (L.boss === 4) [[a0 + 9, 4], [a0 + 24, 4]].forEach(([x, n]) => { for (let k = 0; k < n; k++) { rows[13][x + k] = 'L'; rows[14][x + k] = 'L'; } rows[9][x] = '-'; rows[9][x + 1] = '-'; rows[9][x + 2] = '-'; rows[9][x + 3] = '-'; });
    }
    let shardN = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < rows[0].length; x++) {
      const c = rows[y][x], px = x * T, py = y * T;
      const clear = () => { rows[y][x] = '.'; };
      if (c === 'S') { g.start = { x: px + 7, y: py + T - PH }; clear(); }
      else if (c === 'o') { if (!g.takenCoins.has(x + ',' + y)) g.coinsList.push({ x: px + T / 2, y: py + T / 2, id: x + ',' + y, t: hash(x, y) * 6 }); clear(); }
      else if (c === '*') { const n = shardN++; if (!g.shards[n]) g.shardsList.push({ x: px + T / 2, y: py + T / 2, n, saved: lvlSave(i).shards[n] }); clear(); }
      else if (c === 'H') { g.hooks.push({ x: px + T / 2, y: py + T / 2 }); clear(); }
      else if (c === 'g' || c === 'p') { g.enemies.push({ type: c === 'g' ? 'walker' : 'spiker', x: px + 4, y: py + 8, w: 28, h: 28, vx: c === 'g' ? -60 : -45, vy: 0, alive: true, t: Math.random() * 3 }); clear(); }
      else if (c === 'b') { g.enemies.push({ type: 'bat', x: px + 2, y: py + 6, w: 32, h: 22, ox: px, oy: py + 6, vx: 0, vy: 0, alive: true, t: hash(x, y) * 6 }); clear(); }
      else if (c === 'M' || c === 'V') {
        if (x === 0 || rows[y][x - 1] !== c) { let n = 0; while (rows[y][x + n] === c) n++; g.movers.push({ kind: c, x: px, y: py, ox: px, oy: py, w: n * T, h: 16, t: hash(x, y) * 6, dx: 0, dy: 0 }); }
        clear();
      }
      else if (c === 'j') { g.springs.push({ x: px + 4, y: py + T - 16, w: T - 8, h: 16, squash: 0 }); clear(); }
      else if (c === 'w') { g.droppers.push({ x: px + 1, y: py, w: T - 2, h: T - 2, oy: py, vy: 0, state: 'wait', t: 0 }); clear(); }
      else if (c === 'r') { g.risers.push({ x: px, y: py, w: T, h: T, up: 0, armed: false }); clear(); }
      else if (c === 'C') { g.checks.push({ x: px + 6, y: py - T + 4, w: 24, h: T * 2 - 4, active: !!(g.checkpoint && g.checkpoint.x === px + 7) }); clear(); }
      else if (c === 'E') { g.exits.push({ x: px - 6, y: py - T * 1.2, w: T + 12, h: T * 2.2, troll: false }); clear(); }
      else if (c === 'T') { g.exits.push({ x: px - 6, y: py - T * 1.2, w: T + 12, h: T * 2.2, troll: true, state: 'wait', vx: 0 }); clear(); }
    }
    const sp = g.checkpoint || g.start;
    g.player = { x: sp.x, y: sp.y, vx: 0, vy: 0, w: PW, h: PH, onGround: false, coyote: 0, buffer: 0, facing: 1, anim: 0, squash: 1, pose: 'idle', yoyo: { state: 'ready', x: 0, y: 0, vx: 0, vy: 0, d: 0, hook: null, t: 0 }, carried: null };
    g.cam = clamp(g.player.x - W * .35, 0, g.w - W);
    if (L.boss) g.boss = makeBoss(L.boss, g);
    game = g; mode = 'play';
    playMusic(world.music);
    if (!fromCheckpoint) toast(L.boss ? `${world.name}: ${world.boss}` : `World ${L.world}-${L.index}: ${world.name}`, 2.6);
  }

  // ---------------- Tiles & collision ----------------
  const tileAt = (g, tx, ty) => (ty < 0 || tx < 0 || tx >= g.rows[0].length) ? '#' : ty >= ROWS ? '.' : g.rows[ty][tx];
  const isSolid = (g, c) => SOLID.has(c) || (c === 'h' && g.whistleSolid > 0);
  function moveX(g, e, dx) {
    e.x += dx;
    const top = Math.floor(e.y / T), bot = Math.floor((e.y + e.h - 1) / T);
    if (dx > 0) { const tx = Math.floor((e.x + e.w) / T); for (let ty = top; ty <= bot; ty++) if (isSolid(g, tileAt(g, tx, ty))) { e.x = tx * T - e.w - .01; e.vx = 0; return 1; } }
    if (dx < 0) { const tx = Math.floor(e.x / T); for (let ty = top; ty <= bot; ty++) if (isSolid(g, tileAt(g, tx, ty))) { e.x = (tx + 1) * T + .01; e.vx = 0; return -1; } }
    return 0;
  }
  function moveY(g, e, dy, isPlayer) {
    const prevBottom = e.y + e.h; e.y += dy;
    const l = Math.floor(e.x / T), r = Math.floor((e.x + e.w - 1) / T);
    if (dy > 0) {
      const ty = Math.floor((e.y + e.h) / T);
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(g, tx, ty);
        if (isSolid(g, c) || (c === '-' && prevBottom <= ty * T + .5)) { e.y = ty * T - e.h; e.vy = 0; return { hit: 1, tx, ty, c }; }
      }
    } else if (dy < 0) {
      const ty = Math.floor(e.y / T);
      for (let tx = l; tx <= r; tx++) {
        const c = tileAt(g, tx, ty);
        if (isSolid(g, c)) { e.y = (ty + 1) * T; e.vy = 0; if (isPlayer) headBump(g, tx, ty, c); return { hit: -1, tx, ty, c }; }
      }
    }
    return null;
  }
  function headBump(g, tx, ty, c) {
    if (c === '?') { g.rows[ty][tx] = 'U'; collectCoin(g, tx * T + T / 2, ty * T - 10, true); g.bumps = g.bumps || []; g.bumps.push({ tx, ty, t: .2 }); }
    else SFX.bump();
  }
  function collectCoin(g, x, y, pop) {
    g.coins++; save.coins++; SFX.coin();
    for (let i = 0; i < 6; i++) g.particles.push({ x, y, vx: (Math.random() - .5) * 160, vy: -Math.random() * 200 - 40, life: .5, c: '#ffd34d', s: 3 });
    if (pop) g.particles.push({ x, y, vx: 0, vy: -320, life: .45, c: 'coin', s: 9 });
  }

  // ---------------- Bosses ----------------
  function makeBoss(type, g) {
    const fl = 13 * T, a = g.arena;
    const base = { type, hp: [0, 3, 4, 4, 4, 5][type], max: [0, 3, 4, 4, 4, 5][type], state: 'sleep', t: 0, inv: 0, dir: -1, active: false, dead: false, deadT: 0 };
    if (type === 1) return Object.assign(base, { name: 'Thornback Beetle', x: a.x1 - 200, y: fl - 64, w: 100, h: 64, vx: 0 });
    if (type === 2) return Object.assign(base, { name: 'Sand Golem', x: a.x1 - 220, y: fl - 110, w: 86, h: 110, vx: 0, vy: 0 });
    if (type === 3) return Object.assign(base, { name: 'Crystal Bat King', x: (a.x0 + a.x1) / 2, y: 120, w: 96, h: 54, vx: 0, vy: 0, ty: 120 });
    if (type === 4) return Object.assign(base, { name: 'Magma Serpent', x: 0, y: fl + 40, w: 70, h: 150, pit: 0 });
    return Object.assign(base, { name: 'Shadow Tamer', x: a.x1 - 200, y: fl - PH, w: PW + 8, h: PH, vx: 0 });
  }
  function bossVulnerable(b) {
    return (b.type === 1 && b.state === 'stun') || (b.type === 2 && b.state === 'tired') || (b.type === 3 && (b.state === 'dive' || b.state === 'rise') && b.y > 280)
      || (b.type === 4 && b.state === 'exposed') || (b.type === 5 && b.state === 'tired');
  }
  function hurtBoss(g, b) {
    if (b.inv > 0 || b.dead) return false;
    b.hp--; b.inv = 1; g.shake = 10; SFX.hit();
    for (let i = 0; i < 18; i++) g.particles.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: (Math.random() - .5) * 420, vy: (Math.random() - .5) * 420, life: .6, c: '#fff3b0', s: 4 });
    if (b.hp <= 0) { b.dead = true; b.deadT = 0; SFX.boom(); g.shake = 22; }
    else { b.state = b.type === 4 ? 'sink' : b.type === 3 ? 'rise' : 'recover'; b.t = 0; }
    return true;
  }
  function updateBoss(g, b, dt) {
    const p = g.player, a = g.arena, fl = 13 * T;
    if (!b.active) { if (p.x > a.x0 + T * 3) { b.active = true; b.state = 'intro'; b.t = 0; toast(b.name + '!', 2); SFX.trap(); } return; }
    if (b.dead) {
      b.deadT += dt;
      if (b.deadT < 1.6 && Math.random() < .5) g.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - .5) * 300, vy: -Math.random() * 300, life: .7, c: ['#ffd34d', '#ff7a3d', '#fff'][Math.floor(Math.random() * 3)], s: 5 });
      if (b.deadT > 1.6 && !g.exits.length) { g.exits.push({ x: (a.x0 + a.x1) / 2 - 24, y: fl - T * 2.2, w: T + 12, h: T * 2.2, troll: false, appear: 0 }); SFX.clear(); toast('The way forward is open!'); }
      return;
    }
    b.t += dt; b.inv = Math.max(0, b.inv - dt);
    const calm = g.calm > 0;
    if (calm && b.type !== 5) return; // the whistle calms creatures for a moment
    const toward = Math.sign((p.x + p.w / 2) - (b.x + b.w / 2)) || 1;
    if (b.type === 1) {
      if (b.state === 'intro' || b.state === 'recover') { if (b.t > (b.state === 'intro' ? 1 : .6)) { b.state = 'walk'; b.t = 0; } }
      else if (b.state === 'walk') { b.dir = toward; b.x += b.dir * (70 + (3 - b.hp) * 25) * dt; if (b.t > 1.5) { b.state = 'prep'; b.t = 0; } }
      else if (b.state === 'prep') { if (b.t > .55) { b.state = 'charge'; b.t = 0; b.vx = b.dir * (430 + (3 - b.hp) * 60); SFX.trap(); } }
      else if (b.state === 'charge') {
        b.x += b.vx * dt;
        if (b.x < a.x0 + T || b.x + b.w > a.x1) { b.x = clamp(b.x, a.x0 + T, a.x1 - b.w); b.state = 'stun'; b.t = 0; g.shake = 14; SFX.boom(); for (let i = 0; i < 3; i++) g.projectiles.push({ x: a.x0 + T * 3 + Math.random() * (a.x1 - a.x0 - T * 6), y: -20, vx: 0, vy: 60, r: 12, grav: 900, kind: 'rock', life: 4 }); }
      } else if (b.state === 'stun') { if (b.t > 2.2) { b.state = 'walk'; b.t = 0; } }
    } else if (b.type === 2) {
      if (b.state === 'intro' || b.state === 'recover') { if (b.t > .8) { b.state = 'idle'; b.t = 0; } }
      else if (b.state === 'idle') {
        if (b.hp <= 2 && b.t > .4 && !b.threw) { b.threw = true; [-1, 1].forEach((s) => g.projectiles.push({ x: b.x + b.w / 2, y: b.y + 10, vx: toward * 160 + s * 80, vy: -620, r: 13, grav: 1100, kind: 'rock', life: 4 })); }
        if (b.t > 1) { b.state = 'jump'; b.t = 0; b.threw = false; b.vx = clamp(((p.x + p.w / 2) - (b.x + b.w / 2)) / .95, -520, 520); b.vy = -1050; }
      } else if (b.state === 'jump') {
        b.vy += 2200 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.x = clamp(b.x, a.x0 + T, a.x1 - b.w);
        if (b.y >= fl - b.h) { b.y = fl - b.h; b.state = 'tired'; b.t = 0; g.shake = 16; SFX.boom(); [-1, 1].forEach((d) => g.waves.push({ x: b.x + b.w / 2, dir: d, life: 1.6 })); }
      } else if (b.state === 'tired') { if (b.t > 1.5) { b.state = 'idle'; b.t = 0; } }
    } else if (b.type === 3) {
      if (b.state === 'intro' || b.state === 'recover' || b.state === 'hover') {
        if (b.state !== 'hover' && b.t > .6) { b.state = 'hover'; b.t = 0; }
        b.x += Math.cos(b.t * 1.3) * 160 * dt * (b.t > 0 ? 1 : 0) + toward * 40 * dt; b.y = lerp(b.y, 110 + Math.sin(b.t * 2.4) * 30, .05);
        b.x = clamp(b.x, a.x0 + T, a.x1 - b.w);
        if (b.state === 'hover' && Math.floor(b.t * 2.2) !== Math.floor((b.t - dt) * 2.2)) g.projectiles.push({ x: b.x + b.w / 2, y: b.y + b.h, vx: 0, vy: 80, r: 9, grav: 700, kind: 'crystal', life: 3 });
        if (b.state === 'hover' && b.t > 2.6 - (4 - b.hp) * .3) { b.state = 'dive'; b.t = 0; b.tx = p.x + p.w / 2 - b.w / 2; }
      } else if (b.state === 'dive') {
        b.x = lerp(b.x, b.tx, .06); b.y += 520 * dt;
        if (b.y > fl - b.h - 10) { b.y = fl - b.h - 10; b.state = 'rise'; b.t = 0; g.shake = 8; }
      } else if (b.state === 'rise') { if (b.t > .9) b.y -= 260 * dt; if (b.y < 120) { b.state = 'hover'; b.t = 0; } }
    } else if (b.type === 4) {
      const pits = [a.x0 + 9 * T, a.x0 + 24 * T];
      if (b.state === 'intro' || b.state === 'sink' || b.state === 'recover') { b.y = lerp(b.y, fl + 60, .1); if (b.t > 1) { b.state = 'bubble'; b.t = 0; b.pit = Math.abs(p.x - pits[0]) > Math.abs(p.x - pits[1]) ? 0 : 1; b.x = pits[b.pit] + 2 * T - b.w / 2; } }
      else if (b.state === 'bubble') { if (Math.random() < .5) g.particles.push({ x: b.x + Math.random() * b.w, y: fl, vx: 0, vy: -120, life: .5, c: '#ffb04d', s: 5 }); if (b.t > 1.1) { b.state = 'rise'; b.t = 0; SFX.boom(); } }
      else if (b.state === 'rise') { b.y = lerp(b.y, fl - 120, .12); if (b.t > .6) { b.state = 'spit'; b.t = 0; b.shots = 0; } }
      else if (b.state === 'spit') {
        if (b.t > .35 * (b.shots + 1) && b.shots < 3 + (4 - b.hp)) { b.shots++; const dx = (p.x - b.x), vx = clamp(dx / 1.1, -420, 420); g.projectiles.push({ x: b.x + b.w / 2, y: b.y + 20, vx, vy: -560, r: 11, grav: 1000, kind: 'fire', life: 3 }); tone(200, .15, 'sawtooth', .06, 0, -80); }
        if (b.t > 1.8) { b.state = 'exposed'; b.t = 0; b.y = fl - 90; }
      } else if (b.state === 'exposed') { if (b.t > 1.9) { b.state = 'sink'; b.t = 0; } }
    } else if (b.type === 5) {
      if (b.state === 'intro' || b.state === 'recover') { if (b.t > .8) { b.state = 'blink'; b.t = 0; } }
      else if (b.state === 'blink') {
        if (b.t > .45) {
          const spots = [[a.x0 + 3 * T, fl - PH], [a.x1 - 4 * T, fl - PH], [a.x0 + 7 * T, 9 * T - PH], [a.x0 + 18 * T, 8 * T - PH], [a.x0 + 30 * T, 9 * T - PH]];
          const sp2 = spots[Math.floor(Math.random() * spots.length)]; b.x = sp2[0]; b.y = sp2[1]; b.state = 'throw'; b.t = 0;
          for (let i = 0; i < 14; i++) g.particles.push({ x: b.x + 15, y: b.y + 27, vx: (Math.random() - .5) * 300, vy: (Math.random() - .5) * 300, life: .5, c: '#7b3cff', s: 4 });
        }
      } else if (b.state === 'throw') {
        b.dir = toward;
        if (b.t > .5 && !b.thrown) { b.thrown = true; g.projectiles.push({ x: b.x + b.w / 2, y: b.y + 32, vx: b.dir * 520, vy: 0, r: 9, grav: 0, kind: 'shadow', life: 2.5 }); SFX.yoyo(); if (b.hp <= 3) for (let k = 0; k < 3; k++) { const cx = Math.floor((a.x0 + T * 2 + Math.random() * (a.x1 - a.x0 - T * 4)) / T); g.risers.push({ x: cx * T, y: 12 * T, w: T, h: T, up: 0, armed: true, warn: .7, temp: 2.4 }); } }
        if (b.t > 1.1) { b.state = 'tired'; b.t = 0; b.thrown = false; }
      } else if (b.state === 'tired') { if (b.t > 1.3) { b.state = 'blink'; b.t = 0; } }
    }
    // contact
    if (!g.dead && overlap(p, { x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 8 })) {
      const fromAbove = p.vy > 0 && p.y + p.h - b.y < 26;
      if (bossVulnerable(b) && fromAbove) { hurtBoss(g, b); p.vy = -640; SFX.stomp(); if (b.type === 4) p.vx = (Math.sign((p.x + p.w / 2) - (b.x + b.w / 2)) || 1) * 330; }
      else if (!bossVulnerable(b) && !(b.type === 4 && b.state !== 'exposed' && b.state !== 'spit')) killPlayer(b.name + ' got you');
      else if (bossVulnerable(b)) { p.vx = -toward * 380; p.vy = -420; }
    }
  }

  // ---------------- Player ----------------
  function killPlayer(reason) {
    const g = game; if (!g || g.dead || g.won) return;
    g.dead = true; g.deadT = 0; g.deaths++; save.deaths++; writeSave(); SFX.death(); g.shake = 12; g.flash = .25;
    const p = g.player;
    for (let i = 0; i < 6; i++) g.particles.push({ x: p.x + p.w / 2, y: p.y + 10 + i * 8, vx: (Math.random() - .5) * 420, vy: -Math.random() * 520 - 100, life: 1.1, c: 'limb', s: 14, a: Math.random() * 6, va: (Math.random() - .5) * 18 });
    toast(reason || 'Ouch!', 1.4);
  }
  function startWhistle(g) {
    if (g.whistleCd > 0) { toast('Whistle ready in ' + Math.ceil(g.whistleCd) + 's', 1); return; }
    g.whistleCd = WHISTLE_COOLDOWN; g.whistle = WHISTLE_TIME; g.whistleSolid = WHISTLE_TIME + 2.5; g.calm = CALM_TIME;
    whistleMelody(); if (audio) music.duck = audio.currentTime + 8.2;
    g.player.pose = 'whistle'; g.player.poseT = .9;
    g.waves.push({ ring: true, x: g.player.x + PW / 2, y: g.player.y + 14, r: 8, life: 1 });
    save.hints.whistle = 1;
  }
  function throwYoyo(g) {
    const p = g.player, y = p.yoyo;
    let skip = null;
    if (y.state === 'hooked') { skip = y.hook; releaseHook(g, true); }
    if (y.state !== 'ready' && y.state !== 'return') return;
    const hx = p.x + p.w / 2 + p.facing * 10, hy = p.y + 28;
    let best = null, bd = 330;
    g.hooks.forEach((h) => { if (h === skip) return; const dx = h.x - hx, dy = h.y - hy, d = Math.hypot(dx, dy); if (d < bd && dx * p.facing > -30 && dy < 40) { bd = d; best = h; } });
    if (!best && !skip) g.hooks.forEach((h) => { if (h === skip) return; const d = Math.hypot(h.x - hx, h.y - hy); if (d < 230 && h.y - hy < 40 && d < bd) { bd = d; best = h; } });
    if (!best && skip) return;
    y.x = hx; y.y = hy; y.t = 0; SFX.yoyo();
    if (best) { y.state = 'toHook'; y.hook = best; }
    else { y.state = 'out'; y.vx = p.facing * 900; y.vy = input.up ? -500 : 0; y.d = 0; }
    save.hints.yoyo = 1;
  }
  function releaseHook(g, jump) {
    const p = g.player, y = p.yoyo;
    y.state = 'return'; y.hook = null;
    if (jump) { p.vy = Math.min(p.vy, -560); p.vx += p.facing * 60; }
  }
  function updatePlayer(g, dt) {
    const p = g.player, y = p.yoyo;
    p.poseT = Math.max(0, (p.poseT || 0) - dt);
    if (input.whistleP) startWhistle(g);
    if (input.yoyoP) throwYoyo(g);
    // horizontal control
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir) p.facing = dir;
    if (y.state === 'hooked' && y.hook) {
      const h = y.hook, cx = p.x + p.w / 2, cy = p.y + 20, dx = h.x - cx, dy = h.y - cy, d = Math.hypot(dx, dy) || 1;
      const sp = 760; p.vx = lerp(p.vx, dx / d * sp, .2); p.vy = lerp(p.vy, dy / d * sp, .2);
      y.t += dt; y.x = h.x; y.y = h.y;
      if (input.jumpP) { releaseHook(g, true); input.jumpP = false; }
      else if (d < 34 || y.t > 1.1) { releaseHook(g, false); p.vy = Math.min(p.vy, -260); p.vx = clamp(p.vx * 1.15, -480, 480); }
    } else {
      const acc = p.onGround ? ACC : AIR_ACC;
      if (dir) p.vx = clamp(p.vx + dir * acc * dt, -Math.max(RUN, Math.abs(p.vx) * (p.onGround ? 0 : 1)), Math.max(RUN, Math.abs(p.vx) * (p.onGround ? 0 : 1)));
      else { const f = (p.onGround ? FRIC : 900) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
      if (p.onGround) p.vx = clamp(p.vx, -RUN * 1.05, RUN * 1.05);
      // jump
      if (input.jumpP) p.buffer = BUFFER;
      p.buffer = Math.max(0, p.buffer - dt); p.coyote = p.onGround ? COYOTE : Math.max(0, p.coyote - dt);
      if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP_V; p.buffer = 0; p.coyote = 0; p.onGround = false; p.squash = .75; SFX.jump(); dust(g, p.x + p.w / 2, p.y + p.h, 4); }
      if (!input.jump && p.vy < -320) p.vy = -320;
      p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);
    }
    // carry by moving platform
    if (p.carried) { p.x += p.carried.dx; p.y += p.carried.dy; }
    const wasGround = p.onGround; p.onGround = false; p.carried = null;
    moveX(g, p, p.vx * dt);
    const hit = moveY(g, p, p.vy * dt, true);
    if (hit && hit.hit === 1) { p.onGround = true; onLand(g, hit); if (!wasGround && p.vy >= 0) { p.squash = 1.25; dust(g, p.x + p.w / 2, p.y + p.h, 3); } }
    // movers (top collision)
    g.movers.forEach((m) => {
      if (p.vy >= 0 && p.x + p.w > m.x + 2 && p.x < m.x + m.w - 2 && p.y + p.h >= m.y - 2 && p.y + p.h - p.vy * dt <= m.y + 8 + Math.abs(m.dy) * 2) { p.y = m.y - p.h; p.vy = 0; p.onGround = true; p.carried = m; }
    });
    // springs
    g.springs.forEach((s) => { if (p.vy >= 0 && overlap(p, s) && p.y + p.h - s.y < 20) { p.vy = -1300; p.onGround = false; s.squash = 1; SFX.spring(); p.squash = .7; } });
    // walls / falls
    p.x = clamp(p.x, 0, g.w - p.w);
    if (g.boss && g.boss.active && !g.boss.dead) p.x = clamp(p.x, g.arena.x0 + 2, g.arena.x1 - p.w);
    if (p.y > H + 40) killPlayer('You fell!');
    // hazards
    const cx0 = Math.floor((p.x + 4) / T), cx1 = Math.floor((p.x + p.w - 4) / T), cy0 = Math.floor((p.y + 6) / T), cy1 = Math.floor((p.y + p.h - 2) / T);
    for (let ty = cy0; ty <= cy1; ty++) for (let tx = cx0; tx <= cx1; tx++) {
      const c = tileAt(g, tx, ty);
      if (c === '^' && p.y + p.h > ty * T + T * .45) killPlayer('Spikes!');
      if (c === 'v' && p.y < (ty + 1) * T - T * .45) killPlayer('Spikes!');
      if (c === 'L' && p.y + p.h > ty * T + 10) killPlayer(g.world.deco === 'lava' ? 'Too hot!' : 'Splash!');
    }
    // animation pose
    p.squash = lerp(p.squash, 1, .2);
    if (p.poseT > 0) p.pose = 'whistle';
    else if (y.state === 'hooked') p.pose = 'swing';
    else if (!p.onGround) p.pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 20) p.pose = 'run'; else p.pose = 'idle';
    p.anim += dt * (p.pose === 'run' ? Math.abs(p.vx) / 28 : 3);
    // yoyo flight
    const hand = { x: p.x + p.w / 2 + p.facing * 12, y: p.y + 30 };
    if (y.state === 'toHook' && y.hook) {
      const dx = y.hook.x - y.x, dy = y.hook.y - y.y, d = Math.hypot(dx, dy);
      if (d < 26) { y.state = 'hooked'; y.t = 0; SFX.hook(); p.vy = Math.min(p.vy, 0); for (let i = 0; i < 8; i++) g.particles.push({ x: y.hook.x, y: y.hook.y, vx: (Math.random() - .5) * 200, vy: (Math.random() - .5) * 200, life: .35, c: '#fff1a8', s: 3 }); }
      else { y.x += dx / d * 1500 * dt; y.y += dy / d * 1500 * dt; }
    } else if (y.state === 'out') {
      y.x += y.vx * dt; y.y += y.vy * dt; y.d += Math.hypot(y.vx, y.vy) * dt; y.t += dt;
      const tx = Math.floor(y.x / T), ty = Math.floor(y.y / T), c = tileAt(g, tx, ty);
      if (c === '?') { headBump(g, tx, ty, c); y.state = 'return'; }
      else if (isSolid(g, c) || y.d > 300) y.state = 'return';
    } else if (y.state === 'return') {
      const dx = hand.x - y.x, dy = hand.y - y.y, d = Math.hypot(dx, dy);
      if (d < 22) y.state = 'ready'; else { y.x += dx / d * 1150 * dt; y.y += dy / d * 1150 * dt; }
    }
    if (y.state === 'ready') { y.x = hand.x; y.y = hand.y + 6 + Math.sin(g.time * 6) * 6; }
    // yoyo hits
    if (y.state === 'out' || y.state === 'return' || y.state === 'toHook') {
      const yb = { x: y.x - 9, y: y.y - 9, w: 18, h: 18 };
      g.enemies.forEach((e) => { if (e.alive && overlap(yb, e)) { defeatEnemy(g, e); if (y.state === 'out') y.state = 'return'; } });
      g.coinsList = g.coinsList.filter((c) => { if (Math.hypot(c.x - y.x, c.y - y.y) < 20) { g.takenCoins.add(c.id); collectCoin(g, c.x, c.y); return false; } return true; });
      if (g.boss && !g.boss.dead && g.boss.active && overlap(yb, g.boss) && bossVulnerable(g.boss)) { hurtBoss(g, g.boss); y.state = 'return'; }
    }
  }
  function onLand(g, hit) {
    // crumbling blocks and fake floors react to being stood on
    const p = g.player, l = Math.floor(p.x / T), r = Math.floor((p.x + p.w - 1) / T), ty = hit.ty;
    for (let tx = l; tx <= r; tx++) {
      const c = tileAt(g, tx, ty);
      if (c === 'X') { g.crumbles = g.crumbles || []; if (!g.crumbles.some((k) => k.tx === tx && k.ty === ty)) g.crumbles.push({ tx, ty, t: .38 }); }
    }
  }
  function dust(g, x, y, n) { for (let i = 0; i < n; i++) g.particles.push({ x, y, vx: (Math.random() - .5) * 120, vy: -Math.random() * 60, life: .35, c: 'rgba(230,220,200,.8)', s: 4 }); }
  function defeatEnemy(g, e) {
    e.alive = false; SFX.stomp(); g.shake = 4;
    for (let i = 0; i < 10; i++) g.particles.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, vx: (Math.random() - .5) * 300, vy: -Math.random() * 260, life: .5, c: e.type === 'bat' ? '#6b4c9a' : e.type === 'spiker' ? '#c0392b' : '#3b7a2a', s: 4 });
    g.particles.push({ x: e.x + e.w / 2, y: e.y, vx: 0, vy: -90, life: .7, c: 'text', s: 0, text: '+100' });
  }

  // ---------------- World update ----------------
  function updateGame(g, dt) {
    g.time += dt;
    g.whistle = Math.max(0, g.whistle - dt); g.whistleSolid = Math.max(0, (g.whistleSolid || 0) - dt); g.whistleCd = Math.max(0, g.whistleCd - dt); g.calm = Math.max(0, g.calm - dt);
    g.shake = Math.max(0, g.shake - dt * 40); g.flash = Math.max(0, g.flash - dt);
    if (g.dead) {
      g.deadT += dt; updateParticles(g, dt);
      if (g.deadT > .9) { const cp = g.checkpoint; loadLevel(g.index, true); game.checkpoint = cp; }
      return;
    }
    if (g.won) { g.wonT += dt; updateParticles(g, dt); g.player.y = lerp(g.player.y, g.wonY, .1); if (g.wonT > 1.4) finishLevel(g); return; }
    updatePlayer(g, dt);
    const p = g.player;
    // movers
    g.movers.forEach((m) => { m.t += dt; const ox = m.x, oy = m.y; if (m.kind === 'M') m.x = m.ox + Math.sin(m.t * 1.1) * 4 * T; else m.y = m.oy + Math.sin(m.t * 1.3) * 3 * T; m.dx = m.x - ox; m.dy = m.y - oy; });
    // crumbles & fake floors (Level Devil style)
    (g.crumbles || []).forEach((k) => { k.t -= dt; if (k.t <= 0 && g.rows[k.ty][k.tx] === 'X') { g.rows[k.ty][k.tx] = '.'; g.falling.push({ x: k.tx * T, y: k.ty * T, vy: 0, c: 'X' }); SFX.trap(); } });
    g.crumbles = (g.crumbles || []).filter((k) => k.t > 0);
    const pcx = p.x + p.w / 2;
    for (let tx = Math.floor((pcx - T * 1.1) / T); tx <= Math.floor((pcx + T * 1.1) / T); tx++) for (let ty = 0; ty < ROWS; ty++) {
      if (tileAt(g, tx, ty) === 'x' && Math.abs((tx + .5) * T - pcx) < T * 1.05 && p.y + p.h <= ty * T + 6 && p.y + p.h > ty * T - T * 2.5) {
        // drop the whole fake column/row piece
        const drop = [[tx, ty]]; for (let yy = ty + 1; yy < ROWS && g.rows[yy][tx] === 'x'; yy++) drop.push([tx, yy]);
        for (let xx = tx - 1; xx >= 0 && g.rows[ty][xx] === 'x'; xx--) drop.push([xx, ty]);
        for (let xx = tx + 1; xx < g.rows[0].length && g.rows[ty][xx] === 'x'; xx++) drop.push([xx, ty]);
        drop.forEach(([a, b2]) => { g.rows[b2][a] = '.'; g.falling.push({ x: a * T, y: b2 * T, vy: 60, c: 'x' }); });
        SFX.trap(); g.shake = 5; save.hints.troll = 1; if (!save.hints.trollSeen) { save.hints.trollSeen = 1; toast('Watch out... not every floor is real!', 2.4); }
      }
    }
    g.falling.forEach((f) => { f.vy += GRAV * dt; f.y += f.vy * dt; }); g.falling = g.falling.filter((f) => f.y < H + 60);
    // bonus block bump animation
    (g.bumps || []).forEach((b) => { b.t -= dt; }); g.bumps = (g.bumps || []).filter((b) => b.t > 0);
    // pop-up spikes
    g.risers.forEach((r) => {
      if (r.temp !== undefined) { r.warn -= dt; r.temp -= dt; if (r.warn <= 0) r.up = Math.min(1, r.up + dt * 8); return; }
      if (!r.armed && pcx > r.x - T * 1.6 && pcx < r.x + T * 3 && p.y + p.h > r.y - T) { r.armed = true; SFX.trap(); }
      if (r.armed) r.up = Math.min(1, r.up + dt * 9);
    });
    g.risers = g.risers.filter((r) => r.temp === undefined || r.temp > 0);
    g.risers.forEach((r) => { if (r.up > .5 && overlap(p, { x: r.x + 6, y: r.y + T * (1 - r.up) + 6, w: T - 12, h: T * r.up })) killPlayer('Surprise spikes!'); });
    // droppers
    g.droppers.forEach((d) => {
      if (d.state === 'wait' && Math.abs(pcx - (d.x + d.w / 2)) < T * 1.3 && p.y > d.y) { d.state = 'shake'; d.t = .18; }
      else if (d.state === 'shake') { d.t -= dt; if (d.t <= 0) { d.state = 'fall'; SFX.trap(); } }
      else if (d.state === 'fall') {
        d.vy += 2600 * dt; d.y += d.vy * dt;
        const ty = Math.floor((d.y + d.h) / T), tx = Math.floor((d.x + d.w / 2) / T);
        if (isSolid(g, tileAt(g, tx, ty)) || d.y > H) { d.y = ty * T - d.h; d.state = 'down'; g.shake = 8; SFX.boom(); }
      }
      if (d.state === 'fall' && overlap(p, d)) killPlayer('Squashed!');
      if (d.state === 'down' && p.vy >= 0 && p.x + p.w > d.x && p.x < d.x + d.w && Math.abs(p.y + p.h - d.y) < 8) { p.y = d.y - p.h; p.vy = 0; p.onGround = true; }
      else if (d.state === 'down' && overlap(p, d)) { if (p.x + p.w / 2 < d.x + d.w / 2) p.x = d.x - p.w; else p.x = d.x + d.w; }
    });
    // enemies
    g.enemies.forEach((e) => {
      if (!e.alive) return;
      e.t += dt;
      const calm = g.calm > 0;
      if (!calm) {
        if (e.type === 'bat') { e.x = e.ox + Math.sin(e.t * 1.2) * 3 * T; e.y = e.oy + Math.sin(e.t * 3) * 18; }
        else {
          e.vy = Math.min(900, e.vy + GRAV * dt);
          const side = moveX(g, e, e.vx * dt); if (side) e.vx = -side * Math.abs(e.vx);
          moveY(g, e, e.vy * dt, false);
          const ahead = e.vx > 0 ? e.x + e.w + 2 : e.x - 2, below = Math.floor((e.y + e.h + 4) / T);
          if (!isSolid(g, tileAt(g, Math.floor(ahead / T), below)) && tileAt(g, Math.floor(ahead / T), below) !== '-') e.vx = -e.vx;
          if (e.y > H) e.alive = false;
        }
      }
      if (overlap(p, e)) {
        const stomp = p.vy > 60 && p.y + p.h - e.y < 22;
        if (stomp && e.type !== 'spiker') { defeatEnemy(g, e); p.vy = input.jump ? -700 : -480; }
        else if (!calm) killPlayer(e.type === 'spiker' ? 'Ouch, spiky! Use the yo-yo' : 'Bumped by a critter');
      }
    });
    // coins & shards
    g.coinsList = g.coinsList.filter((c) => { if (Math.abs(c.x - pcx) < 22 && Math.abs(c.y - (p.y + p.h / 2)) < 34) { g.takenCoins.add(c.id); collectCoin(g, c.x, c.y); return false; } return true; });
    g.shardsList = g.shardsList.filter((s) => {
      if (Math.abs(s.x - pcx) < 26 && Math.abs(s.y - (p.y + p.h / 2)) < 38) {
        g.shards[s.n] = true; SFX.shard(); g.flash = .15; toast(`Odyssey Shard ${g.shards.filter(Boolean).length}/3`, 1.6);
        for (let i = 0; i < 20; i++) g.particles.push({ x: s.x, y: s.y, vx: Math.cos(i) * 260, vy: Math.sin(i) * 260, life: .6, c: '#9ff3ff', s: 4 });
        return false;
      } return true;
    });
    // checkpoints
    g.checks.forEach((c) => {
      if (!c.active && overlap(p, c)) {
        c.active = true; g.checkpoint = { x: c.x + 1, y: c.y + c.h - PH }; g.coinsAtCheck = g.coins; g.takenCoinsAtCheck = new Set(g.takenCoins); SFX.check(); toast('Checkpoint!', 1.4);
        for (let i = 0; i < 14; i++) g.particles.push({ x: c.x + 12, y: c.y, vx: (Math.random() - .5) * 240, vy: -Math.random() * 300, life: .7, c: '#7dffb0', s: 4 });
      }
    });
    // exits
    g.exits.forEach((x) => {
      if (x.troll) {
        if (x.state === 'wait' && pcx > x.x - T * 3.2) { x.state = 'run'; SFX.laugh(); toast('Hee hee! Catch me!', 1.5); }
        if (x.state === 'run') { x.x += 380 * dt; x.hop = (x.hop || 0) + dt; if (x.x > g.w + 60) x.state = 'gone'; }
        return;
      }
      if (x.appear !== undefined) x.appear = Math.min(1, x.appear + dt * 1.5);
      if (overlap(p, { x: x.x + 10, y: x.y, w: x.w - 20, h: x.h }) && (x.appear === undefined || x.appear >= 1)) {
        g.won = true; g.wonT = 0; g.wonY = x.y + x.h - PH; SFX.clear(); g.player.vx = 0; g.player.vy = 0;
        for (let i = 0; i < 30; i++) g.particles.push({ x: x.x + x.w / 2, y: x.y + x.h / 2, vx: (Math.random() - .5) * 500, vy: (Math.random() - .5) * 500, life: .9, c: ['#ffd34d', '#9ff3ff', '#fff'][i % 3], s: 4 });
      }
    });
    // boss
    if (g.boss) updateBoss(g, g.boss, dt);
    // projectiles & ground waves
    g.projectiles.forEach((q) => {
      q.vy += (q.grav || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      if (q.y > 13 * T - q.r && q.grav) { q.life = 0; if (q.kind === 'fire') for (let i = 0; i < 6; i++) g.particles.push({ x: q.x, y: q.y, vx: (Math.random() - .5) * 200, vy: -Math.random() * 200, life: .4, c: '#ff8a3d', s: 4 }); }
      if (q.life > 0 && Math.hypot(q.x - pcx, q.y - (p.y + p.h / 2)) < q.r + 14) { killPlayer('Hit!'); q.life = 0; }
    });
    g.projectiles = g.projectiles.filter((q) => q.life > 0);
    g.waves.forEach((wv) => {
      wv.life -= dt;
      if (wv.ring) { wv.r += 420 * dt; return; }
      wv.x += wv.dir * 330 * dt;
      if (Math.abs(wv.x - pcx) < 20 && p.y + p.h > 13 * T - 22 && p.onGround) killPlayer('Shockwave! Jump over it');
    });
    g.waves = g.waves.filter((wv) => wv.life > 0);
    updateParticles(g, dt);
    // camera
    let target = p.x + p.w / 2 - W * .42 + p.facing * 60;
    if (g.boss && g.boss.active && !g.boss.dead) target = clamp(target, g.arena.x0, g.arena.x1 + T - W);
    g.cam = clamp(lerp(g.cam, target, Math.min(1, dt * 5)), 0, g.w - W);
    // contextual hints
    if (!save.hints.yoyo && g.hooks.some((h) => Math.abs(h.x - pcx) < 300)) setHint(g, 'Press X (or 🪀) near a ring to grab it with your yo-yo!');
    else if (!save.hints.whistle && hiddenNear(g, pcx)) setHint(g, 'Press C (or 🎵) to whistle: it reveals hidden paths and calms creatures.');
    else if (g.enemies.some((e) => e.alive && e.type === 'spiker' && Math.abs(e.x - pcx) < 320) && !save.hints.spiker) { setHint(g, 'Spiky critters can only be beaten with the yo-yo (X)!'); save.hints.spiker = 1; }
    g.hintT = Math.max(0, g.hintT - dt);
  }
  function hiddenNear(g, px) { const c = Math.floor(px / T); for (let y = 0; y < ROWS; y++) for (let x = c - 4; x <= c + 6; x++) if (tileAt(g, x, y) === 'h') return true; return false; }
  function setHint(g, text) { g.hint = text; g.hintT = 3; }
  function updateParticles(g, dt) {
    g.particles.forEach((q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.c === 'text' ? 0 : 900) * dt; q.life -= dt; if (q.a !== undefined) q.a += q.va * dt; });
    g.particles = g.particles.filter((q) => q.life > 0);
  }
  function finishLevel(g) {
    const s = lvlSave(g.index), first = !s.done;
    s.done = true; s.shards = s.shards.map((v, i) => v || g.shards[i]);
    if (!s.best || g.time < s.best) s.best = g.time;
    save.unlocked = Math.max(save.unlocked, Math.min(DATA.LEVELS.length - 1, g.index + 1));
    writeSave();
    result = { index: g.index, time: g.time, coins: g.coins, shards: g.shards.filter(Boolean).length, deaths: g.deaths, first, boss: !!g.L.boss };
    mode = (g.index === DATA.LEVELS.length - 1) ? 'ending' : 'clear'; menuSel = 0;
    try { if (window.Arcade && first) window.Arcade.recordPlay('stickman-odyssey'); } catch (e) { /* */ }
  }
  let result = null, menuSel = 0;

  // ---------------- Drawing: backgrounds ----------------
  function drawSky(world, camX, t) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, world.sky[0]); gr.addColorStop(1, world.sky[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const deco = world.deco;
    // sun / moon / glow
    if (deco === 'jungle' || deco === 'desert' || deco === 'sky') { ctx.fillStyle = deco === 'desert' ? 'rgba(255,240,200,.9)' : 'rgba(255,255,230,.85)'; ctx.beginPath(); ctx.arc(780 - camX * .02, 90, 46, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,230,.18)'; ctx.beginPath(); ctx.arc(780 - camX * .02, 90, 80, 0, 7); ctx.fill(); }
    if (deco === 'cave') { for (let i = 0; i < 40; i++) { const x = ((hash(i, 3) * 2400 - camX * .1) % 1000 + 1000) % 1000 - 20, y = hash(i, 7) * 300; ctx.fillStyle = `rgba(160,220,255,${.25 + .25 * Math.sin(t * 2 + i)})`; ctx.fillRect(x, y, 2, 2); } }
    if (deco === 'lava') { for (let i = 0; i < 26; i++) { const x = ((hash(i, 5) * 2000 - camX * .3) % 1000 + 1000) % 1000, y = H - ((t * 40 * (1 + hash(i, 9)) + hash(i, 2) * H) % H); ctx.fillStyle = 'rgba(255,150,60,.7)'; ctx.fillRect(x, y, 3, 3); } }
    // clouds
    if (deco !== 'cave' && deco !== 'lava') for (let i = 0; i < 6; i++) { const x = ((i * 260 - camX * .12 - t * 6) % 1300 + 1300) % 1300 - 160, y = 50 + hash(i, 1) * 120; cloudShape(x, y, .8 + hash(i, 4) * .6, deco === 'desert' ? 'rgba(255,250,235,.7)' : 'rgba(255,255,255,.85)'); }
    // far layer
    layer(world.far, camX * .2, 330, 70, deco, 1);
    layer(world.mid, camX * .45, 380, 55, deco, 2);
  }
  function cloudShape(x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, 60 * s, 22 * s, 0, 0, 7); ctx.ellipse(x - 34 * s, y + 6 * s, 34 * s, 16 * s, 0, 0, 7); ctx.ellipse(x + 36 * s, y + 6 * s, 38 * s, 17 * s, 0, 0, 7); ctx.fill(); }
  function layer(color, off, base, amp, deco, n) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
    const f = (x) => { const X = x + off; return base - Math.abs(Math.sin(X / (180 + n * 70))) * amp - Math.sin(X / (63 + n * 20)) * amp * .25; };
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, deco === 'cave' && n === 1 ? base + 40 : f(x));
    ctx.lineTo(W, H); ctx.fill();
    // decorative silhouettes
    const step = n === 1 ? 300 : 190;
    const first = Math.floor(off / step) - 1;
    for (let k = first; k < first + W / step + 3; k++) {
      const x = k * step - off + hash(k, n) * 80, y = f(x), r = hash(k, n + 9);
      ctx.fillStyle = color;
      if (deco === 'jungle') { ctx.fillRect(x - 4, y - 60, 8, 62); ctx.beginPath(); ctx.ellipse(x, y - 70, 38 + r * 20, 26, 0, 0, 7); ctx.fill(); }
      else if (deco === 'desert' && r > .4) { ctx.beginPath(); ctx.moveTo(x - 60, y + 4); ctx.lineTo(x, y - 70 - r * 40); ctx.lineTo(x + 60, y + 4); ctx.fill(); }
      else if (deco === 'cave') { ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x, 60 + r * 120); ctx.lineTo(x + 30, 0); ctx.fill(); if (n === 2) { ctx.fillStyle = 'rgba(127,214,255,.35)'; ctx.beginPath(); ctx.moveTo(x + 40, y + 10); ctx.lineTo(x + 52, y - 40 - r * 30); ctx.lineTo(x + 64, y + 10); ctx.fill(); } }
      else if (deco === 'lava' && r > .5) { ctx.beginPath(); ctx.moveTo(x - 90, y + 10); ctx.lineTo(x - 18, y - 90); ctx.lineTo(x + 18, y - 90); ctx.lineTo(x + 90, y + 10); ctx.fill(); ctx.fillStyle = 'rgba(255,120,40,.5)'; ctx.fillRect(x - 14, y - 92, 28, 6); }
      else if (deco === 'sky') { ctx.beginPath(); ctx.ellipse(x, y - 30, 70, 16, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 60, y - 30); ctx.lineTo(x, y + 30); ctx.lineTo(x + 60, y - 30); ctx.fill(); }
    }
  }

  // ---------------- Drawing: tiles ----------------
  function drawTiles(g) {
    const w = g.world, x0 = Math.floor(g.cam / T), x1 = Math.min(g.rows[0].length - 1, x0 + Math.ceil(W / T) + 1);
    for (let ty = 0; ty < ROWS; ty++) for (let tx = x0; tx <= x1; tx++) {
      const c = g.rows[ty][tx]; if (c === '.') continue;
      const x = tx * T, y = ty * T;
      if (c === '#' || c === 'x') {
        ctx.fillStyle = w.ground; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 3; k++) ctx.fillRect(x + hash(tx, ty * 3 + k) * 30, y + hash(ty, tx * 5 + k) * 30, 4, 4);
        const above = tileAt(g, tx, ty - 1);
        if (!(above === '#' || above === 'x')) {
          ctx.fillStyle = w.top; ctx.fillRect(x, y, T, 10);
          if (w.deco === 'jungle' || w.deco === 'sky') for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + k * 9, y + 10); ctx.lineTo(x + k * 9 + 4, y + 15 + hash(tx, k) * 4); ctx.lineTo(x + k * 9 + 9, y + 10); ctx.fill(); }
          ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, T, 2);
        }
        if (c === 'x' && g.whistle > 0) { ctx.strokeStyle = `rgba(255,60,60,${.5 + .4 * Math.sin(g.time * 12)})`; ctx.lineWidth = 3; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6); }
      } else if (c === '=' || c === 'X') {
        const shake = c === 'X' && (g.crumbles || []).some((k) => k.tx === tx && k.ty === ty) ? (Math.random() - .5) * 4 : 0;
        ctx.fillStyle = w.block; ctx.fillRect(x + shake, y, T, T);
        ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + shake, y, T, 4); ctx.fillRect(x + shake, y, 4, T);
        ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x + shake, y + T - 4, T, 4); ctx.fillRect(x + T - 4 + shake, y, 4, T);
        if (c === 'X') { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 8 + shake, y + 4); ctx.lineTo(x + 16 + shake, y + 16); ctx.lineTo(x + 10 + shake, y + 30); ctx.moveTo(x + 16 + shake, y + 16); ctx.lineTo(x + 28 + shake, y + 20); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 8, y + 8, 4, 4); ctx.fillRect(x + T - 12, y + T - 12, 4, 4); }
      } else if (c === '?' || c === 'U') {
        const b = (g.bumps || []).find((k) => k.tx === tx && k.ty === ty), dy = b ? -Math.sin(b.t / .2 * Math.PI) * 8 : 0;
        ctx.fillStyle = c === '?' ? '#f5b82e' : '#9c7a4a'; roundRect(x + 1, y + 1 + dy, T - 2, T - 2, 5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 4, y + 4 + dy, T - 8, 3);
        ctx.strokeStyle = 'rgba(80,40,0,.5)'; ctx.lineWidth = 2; roundRect(x + 1, y + 1 + dy, T - 2, T - 2, 5); ctx.stroke();
        if (c === '?') { ctx.fillStyle = '#7a3d00'; ctx.font = '900 22px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', x + T / 2, y + 27 + dy + Math.sin(g.time * 4 + tx) * 1.5); }
      } else if (c === '-') {
        ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x, y, T, 10); ctx.fillStyle = '#b07a43'; ctx.fillRect(x, y, T, 4);
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + T - 2, y, 2, 10);
      } else if (c === 'h') {
        if (g.whistleSolid > 0) { const a = Math.min(1, g.whistleSolid / 1.2); ctx.globalAlpha = a; ctx.fillStyle = '#9ff3ff'; roundRect(x + 2, y + 2, T - 4, T - 4, 6); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
        else { ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.strokeRect(x + 4, y + 4, T - 8, T - 8); ctx.setLineDash([]); }
      } else if (c === '^' || c === 'v') {
        ctx.fillStyle = '#c9ced8'; ctx.strokeStyle = '#5b6170'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); if (c === '^') { ctx.moveTo(x + k * 12, y + T); ctx.lineTo(x + k * 12 + 6, y + T * .42); ctx.lineTo(x + k * 12 + 12, y + T); } else { ctx.moveTo(x + k * 12, y); ctx.lineTo(x + k * 12 + 6, y + T * .58); ctx.lineTo(x + k * 12 + 12, y); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      } else if (c === 'L') {
        const top = tileAt(g, tx, ty - 1) !== 'L';
        ctx.fillStyle = w.liquid; ctx.globalAlpha = .9; ctx.fillRect(x, y + (top ? 10 : 0), T, T - (top ? 10 : 0));
        if (top) { ctx.beginPath(); ctx.moveTo(x, y + 12); for (let k = 0; k <= T; k += 6) ctx.lineTo(x + k, y + 10 + Math.sin((x + k) / 14 + g.time * 3) * 3); ctx.lineTo(x + T, y + 14); ctx.lineTo(x, y + 14); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y + 10 + Math.sin(x / 14 + g.time * 3) * 3, T, 2); }
        ctx.globalAlpha = 1;
        if (w.deco === 'lava' && top) { ctx.fillStyle = 'rgba(255,200,80,.25)'; ctx.fillRect(x, y - 10, T, 20); }
      }
    }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // ---------------- Drawing: Tamer (same look as the original) ----------------
  function drawTamer(x, y, pose, anim, facing, squash, alpha = 1, shadow = false) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(x, y + PH); ctx.scale(facing * (2 - squash), squash); ctx.translate(0, -PH);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const s = Math.sin(anim);
    let la = [-12, 35], ra = [12, 35], ll = [-9, 55], rl = [9, 55];
    if (pose === 'run') { ll = [-9 + s * 11, 55]; rl = [9 - s * 11, 55]; la = [-12 - s * 6, 33]; ra = [12 + s * 6, 33]; }
    if (pose === 'jump') { la = [-14, 18]; ra = [14, 18]; ll = [-10, 50]; rl = [8, 54]; }
    if (pose === 'fall') { la = [-16, 24]; ra = [16, 24]; ll = [-7, 55]; rl = [11, 52]; }
    if (pose === 'swing') { ra = [10, 6]; la = [-12, 32]; ll = [-6, 54]; rl = [10, 50]; }
    if (pose === 'whistle') { ra = [5, 14]; la = [-12, 35]; }
    if (pose === 'idle') { const b = Math.sin(anim * .7) * 1.2; la = [-12, 35 + b]; ra = [12, 35 + b]; }
    const path = () => { ctx.beginPath(); ctx.arc(0, 10, 9, 0, Math.PI * 2); ctx.moveTo(0, 19); ctx.lineTo(0, 39); ctx.moveTo(0, 26); ctx.lineTo(la[0], la[1]); ctx.moveTo(0, 26); ctx.lineTo(ra[0], ra[1]); ctx.moveTo(0, 39); ctx.lineTo(ll[0], ll[1]); ctx.moveTo(0, 39); ctx.lineTo(rl[0], rl[1]); };
    ctx.strokeStyle = shadow ? 'rgba(160,80,255,.45)' : 'rgba(255,248,219,.38)'; ctx.lineWidth = 8; path(); ctx.stroke();
    ctx.strokeStyle = shadow ? '#120a22' : '#050403'; ctx.lineWidth = 5; path(); ctx.stroke();
    ctx.fillStyle = shadow ? '#ff4d6d' : '#f0c36a'; ctx.font = '900 8px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.scale(facing, 1); ctx.fillText('Y', 0, 33);
    if (shadow) { ctx.fillStyle = '#ff4d6d'; ctx.fillRect(-4 * facing - 1, 8, 3, 3); }
    ctx.restore();
  }
  function drawYoyo(g) {
    const p = g.player, y = p.yoyo, hx = p.x + p.w / 2 + p.facing * 12, hy = p.y + 30;
    ctx.strokeStyle = y.state === 'hooked' ? '#fff2bf' : 'rgba(255,248,219,.85)'; ctx.lineWidth = y.state === 'hooked' ? 2.4 : 1.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(y.x, y.y); ctx.stroke();
    ctx.fillStyle = '#d99a2b'; ctx.beginPath(); ctx.arc(y.x, y.y, y.state === 'ready' ? 6 : 8, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff4be'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#7a4a10'; ctx.beginPath(); ctx.moveTo(y.x - 5 * Math.cos(g.time * 20), y.y - 5 * Math.sin(g.time * 20)); ctx.lineTo(y.x + 5 * Math.cos(g.time * 20), y.y + 5 * Math.sin(g.time * 20)); ctx.stroke();
  }

  // ---------------- Drawing: entities ----------------
  function drawEntities(g) {
    const t = g.time, inView = (x, w = 80) => x + w > g.cam - 40 && x < g.cam + W + 40;
    g.hooks.forEach((h) => { if (!inView(h.x)) return; const near = Math.hypot(h.x - g.player.x, h.y - g.player.y) < 330; ctx.strokeStyle = near ? '#fff1a8' : 'rgba(255,241,168,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(h.x, h.y, 13 + (near ? Math.sin(t * 6) * 1.5 : 0), 0, 7); ctx.stroke(); ctx.fillStyle = '#4b3320'; ctx.beginPath(); ctx.arc(h.x, h.y, 5, 0, 7); ctx.fill(); if (near) { ctx.fillStyle = 'rgba(255,241,168,.15)'; ctx.beginPath(); ctx.arc(h.x, h.y, 26, 0, 7); ctx.fill(); } });
    g.coinsList.forEach((c) => { if (!inView(c.x)) return; const s = Math.cos(t * 4 + c.t); ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(c.x, c.y + Math.sin(t * 3 + c.t) * 2, Math.max(2, Math.abs(s) * 10), 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff2a8'; ctx.fillRect(c.x - Math.abs(s) * 3, c.y - 6, Math.max(1, Math.abs(s) * 3), 12); });
    g.shardsList.forEach((s) => {
      if (!inView(s.x)) return; ctx.save(); ctx.translate(s.x, s.y + Math.sin(t * 2.5 + s.n) * 4); ctx.rotate(Math.sin(t * 1.5) * .25);
      ctx.fillStyle = 'rgba(159,243,255,.25)'; ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(t * 5) * 3, 0, 7); ctx.fill();
      ctx.fillStyle = s.saved ? 'rgba(159,243,255,.45)' : '#9ff3ff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(11, 0); ctx.lineTo(0, 16); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(4, -2); ctx.lineTo(0, 4); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill(); ctx.restore();
    });
    g.movers.forEach((m) => { if (!inView(m.x, m.w)) return; ctx.fillStyle = '#5a6578'; roundRect(m.x, m.y, m.w, m.h, 6); ctx.fill(); ctx.fillStyle = '#8fa0bb'; ctx.fillRect(m.x + 4, m.y + 2, m.w - 8, 4); for (let k = 10; k < m.w - 6; k += 20) { ctx.fillStyle = Math.sin(t * 6 + k) > 0 ? '#7dffb0' : '#2d6b4a'; ctx.fillRect(m.x + k, m.y + 9, 6, 3); } });
    g.springs.forEach((s) => { s.squash = Math.max(0, s.squash - .08); const h = 16 - s.squash * 8; ctx.fillStyle = '#e74c3c'; ctx.fillRect(s.x, s.y + 16 - h, s.w, 5); ctx.strokeStyle = '#bbb'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(s.x + 4, s.y + 16 - h + 5 + k * (h - 5) / 4); ctx.lineTo(s.x + s.w - 4, s.y + 16 - h + 5 + (k + .5) * (h - 5) / 4); } ctx.stroke(); ctx.fillStyle = '#555'; ctx.fillRect(s.x, s.y + 13, s.w, 3); });
    g.droppers.forEach((d) => {
      if (!inView(d.x)) return; const sh = d.state === 'shake' ? (Math.random() - .5) * 4 : 0;
      ctx.fillStyle = '#7d8597'; roundRect(d.x + sh, d.y, d.w, d.h, 4); ctx.fill(); ctx.fillStyle = '#5b6170'; ctx.fillRect(d.x + 4 + sh, d.y + d.h - 6, d.w - 8, 4);
      ctx.fillStyle = '#fff'; ctx.fillRect(d.x + 7 + sh, d.y + 11, 8, 7); ctx.fillRect(d.x + d.w - 15 + sh, d.y + 11, 8, 7); ctx.fillStyle = '#111'; ctx.fillRect(d.x + 10 + sh, d.y + 14, 4, 4); ctx.fillRect(d.x + d.w - 12 + sh, d.y + 14, 4, 4);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(d.x + 6 + sh, d.y + 8); ctx.lineTo(d.x + 15 + sh, d.y + 11); ctx.moveTo(d.x + d.w - 6 + sh, d.y + 8); ctx.lineTo(d.x + d.w - 15 + sh, d.y + 11); ctx.stroke();
    });
    g.risers.forEach((r) => {
      if (r.temp !== undefined && r.warn > 0) { ctx.fillStyle = `rgba(255,60,60,${.3 + .3 * Math.sin(t * 30)})`; ctx.fillRect(r.x, r.y + T - 6, T, 6); }
      if (!r.armed && r.temp === undefined) { if (g.whistle > 0) { ctx.strokeStyle = `rgba(255,60,60,${.5 + .4 * Math.sin(t * 12)})`; ctx.lineWidth = 2; ctx.strokeRect(r.x + 3, r.y + 3, T - 6, T - 6); } return; }
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, T, T); ctx.clip(); ctx.translate(0, T * (1 - r.up));
      ctx.fillStyle = '#e04a4a'; ctx.strokeStyle = '#6b1010'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(r.x + k * 12, r.y + T); ctx.lineTo(r.x + k * 12 + 6, r.y + 4); ctx.lineTo(r.x + k * 12 + 12, r.y + T); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    });
    g.checks.forEach((c) => { ctx.strokeStyle = '#ddd'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c.x + 4, c.y + c.h); ctx.lineTo(c.x + 4, c.y); ctx.stroke(); ctx.fillStyle = c.active ? '#3ddc84' : '#e74c3c'; ctx.beginPath(); ctx.moveTo(c.x + 6, c.y + 2); ctx.lineTo(c.x + 30 + Math.sin(t * 6) * 3, c.y + 10); ctx.lineTo(c.x + 6, c.y + 20); ctx.fill(); if (c.active) { ctx.fillStyle = '#f0c36a'; ctx.font = '900 9px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Y', c.x + 15, c.y + 14); } });
    g.exits.forEach((x) => drawPortal(x, t, g));
    g.falling.forEach((f) => { ctx.fillStyle = f.c === 'X' ? g.world.block : g.world.ground; ctx.fillRect(f.x, f.y, T, T); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(f.x, f.y + T - 5, T, 5); if (f.c === 'x') { ctx.fillStyle = g.world.top; ctx.fillRect(f.x, f.y, T, 8); } });
    g.enemies.forEach((e) => { if (e.alive && inView(e.x)) drawEnemy(e, t, g.calm > 0); });
  }
  function drawPortal(x, t, g) {
    const a = x.appear === undefined ? 1 : x.appear, cx = x.x + x.w / 2, cy = x.y + x.h / 2;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy + (x.state === 'run' ? -Math.abs(Math.sin(x.hop * 14)) * 14 : 0));
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, x.w * .7); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(159,243,255,.7)'); gr.addColorStop(1, 'rgba(124,92,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, x.w * .55, x.h * .5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f0c36a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, x.w * .45, x.h * .46, 0, 0, 7); ctx.stroke();
    for (let k = 0; k < 3; k++) { ctx.strokeStyle = `rgba(255,255,255,${.5 - k * .12})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, x.w * (.32 - k * .08), x.h * (.36 - k * .09), t * (2 + k), 0, 4.2); ctx.stroke(); }
    if (x.state === 'run') { ctx.strokeStyle = '#111'; ctx.lineWidth = 3; const s = Math.sin(x.hop * 20) * 8; ctx.beginPath(); ctx.moveTo(-8, x.h * .45); ctx.lineTo(-8 + s, x.h * .45 + 16); ctx.moveTo(8, x.h * .45); ctx.lineTo(8 - s, x.h * .45 + 16); ctx.stroke(); ctx.fillStyle = '#111'; ctx.font = '900 12px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('hee!', 0, -x.h * .55); }
    ctx.restore();
  }
  function drawEnemy(e, t, calm) {
    ctx.save(); ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
    if (calm) { ctx.fillStyle = '#fff'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪', 0, -e.h); }
    if (e.type === 'walker') {
      const step = Math.sin(t * 10) * 3; ctx.scale(e.vx > 0 ? -1 : 1, 1);
      ctx.strokeStyle = '#1d3b12'; ctx.lineWidth = 3; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 8, 6); ctx.lineTo(k * 8 + (k % 2 ? step : -step), 15); ctx.stroke(); }
      ctx.fillStyle = '#3b7a2a'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 12, 0, Math.PI, 0); ctx.lineTo(15, 6); ctx.lineTo(-15, 6); ctx.fill();
      ctx.fillStyle = '#5fb24a'; ctx.beginPath(); ctx.ellipse(-2, -4, 9, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-10, -2, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-11, -2, 2, 0, 7); ctx.fill();
    } else if (e.type === 'spiker') {
      ctx.scale(e.vx > 0 ? -1 : 1, 1);
      ctx.fillStyle = '#7a2a1a'; for (let k = 0; k < 7; k++) { const a = Math.PI + k * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a - .2) * 12, Math.sin(a - .2) * 12); ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.lineTo(Math.cos(a + .2) * 12, Math.sin(a + .2) * 12); ctx.fill(); }
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(0, 2, 14, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-8, 0, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-9, 0, 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#222'; ctx.fillRect(-10, 12, 6, 3); ctx.fillRect(4, 12, 6, 3);
    } else if (e.type === 'bat') {
      const f = Math.sin(t * 16) * 8;
      ctx.fillStyle = '#4a2d6e'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-14, -12 - f, -26, -2 + f * .3); ctx.quadraticCurveTo(-14, 0, 0, 6); ctx.quadraticCurveTo(14, 0, 26, -2 + f * .3); ctx.quadraticCurveTo(14, -12 - f, 0, 0); ctx.fill();
      ctx.fillStyle = '#6b4c9a'; ctx.beginPath(); ctx.arc(0, 2, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffde59'; ctx.fillRect(-5, 0, 3, 3); ctx.fillRect(2, 0, 3, 3);
    }
    ctx.restore();
  }
  function drawBoss(g, b) {
    if (!b) return;
    const t = g.time, flick = b.inv > 0 && Math.floor(t * 20) % 2;
    if (flick) return;
    ctx.save();
    const vul = bossVulnerable(b);
    if (b.dead) ctx.globalAlpha = Math.max(0, 1 - b.deadT / 1.6);
    if (b.type === 1) {
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(b.dir > 0 ? -1 : 1, b.state === 'stun' ? -1 : 1);
      if (b.state === 'prep') ctx.translate((Math.random() - .5) * 4, 0);
      ctx.strokeStyle = '#1b2a0e'; ctx.lineWidth = 5; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 22, 18); ctx.lineTo(k * 22 + Math.sin(t * 14 + k) * 8, 34); ctx.stroke(); }
      ctx.fillStyle = '#2f5d1f'; ctx.beginPath(); ctx.ellipse(6, 4, 46, 30, 0, Math.PI, 0); ctx.lineTo(52, 18); ctx.lineTo(-40, 18); ctx.fill();
      ctx.fillStyle = '#4c8a32'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-20 + k * 14, -20 + Math.abs(k - 2) * 4); ctx.lineTo(-14 + k * 14, -38 + Math.abs(k - 2) * 6); ctx.lineTo(-8 + k * 14, -20 + Math.abs(k - 2) * 4); ctx.fill(); }
      ctx.fillStyle = '#1f3a14'; ctx.beginPath(); ctx.arc(-38, 6, 16, 0, 7); ctx.fill();
      ctx.fillStyle = vul ? '#fff' : '#ff3b3b'; ctx.beginPath(); ctx.arc(-44, 2, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#d8d0a0'; ctx.beginPath(); ctx.moveTo(-52, 10); ctx.lineTo(-74, 0); ctx.lineTo(-52, 2); ctx.fill();
      if (b.state === 'stun') { ctx.scale(1, -1); ctx.fillStyle = '#ffd34d'; ctx.font = '900 16px sans-serif'; ctx.fillText('★', -10 + Math.cos(t * 8) * 18, -46); ctx.fillText('★', -10 + Math.cos(t * 8 + 3) * 18, -46); }
    } else if (b.type === 2) {
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.fillStyle = '#b08850'; roundRect(-40, -30, 80, 80, 12); ctx.fill(); ctx.fillStyle = '#9a7442'; roundRect(-34, -55, 68, 34, 10); ctx.fill();
      ctx.fillStyle = '#8a6438'; roundRect(-60, -20, 22, 56, 8); ctx.fill(); roundRect(38, -20, 22, 56, 8); ctx.fill();
      ctx.fillStyle = vul ? `rgba(255,${200 + Math.sin(t * 20) * 55},120,1)` : '#3a2a18'; ctx.fillRect(-20, -44, 12, 8); ctx.fillRect(8, -44, 12, 8);
      if (vul) { ctx.fillStyle = 'rgba(255,230,120,.35)'; ctx.beginPath(); ctx.arc(0, -40, 34, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-10, 18); ctx.lineTo(14, 4); ctx.stroke();
    } else if (b.type === 3) {
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2); const f = Math.sin(t * 12) * 14;
      ctx.fillStyle = '#3a2a6e'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-40, -30 - f, -78, -4 + f * .4); ctx.quadraticCurveTo(-40, 4, 0, 14); ctx.quadraticCurveTo(40, 4, 78, -4 + f * .4); ctx.quadraticCurveTo(40, -30 - f, 0, 0); ctx.fill();
      ctx.fillStyle = '#5a4aa0'; ctx.beginPath(); ctx.arc(0, 6, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#9ff3ff'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 10 - 5, -12); ctx.lineTo(k * 10, -30 - (k === 0 ? 8 : 0)); ctx.lineTo(k * 10 + 5, -12); ctx.fill(); }
      ctx.fillStyle = vul ? '#fff' : '#ffde59'; ctx.fillRect(-9, 2, 5, 5); ctx.fillRect(4, 2, 5, 5);
    } else if (b.type === 4) {
      ctx.translate(b.x + b.w / 2, b.y);
      ctx.fillStyle = '#b8321a'; ctx.beginPath(); ctx.moveTo(-30, 200); ctx.quadraticCurveTo(-40 + Math.sin(t * 3) * 10, 90, -22, 30); ctx.lineTo(22, 30); ctx.quadraticCurveTo(40 + Math.sin(t * 3) * 10, 90, 30, 200); ctx.fill();
      ctx.fillStyle = '#e8743a'; for (let k = 0; k < 6; k++) ctx.fillRect(-14, 50 + k * 22, 28, 6);
      ctx.fillStyle = '#d2431f'; ctx.beginPath(); ctx.ellipse(0, 22, 34, 26, 0, 0, 7); ctx.fill();
      ctx.fillStyle = vul ? '#fff' : '#ffd34d'; ctx.beginPath(); ctx.arc(-13, 14, 6, 0, 7); ctx.arc(13, 14, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a0f05'; ctx.beginPath(); ctx.ellipse(0, 34, 14, b.state === 'spit' ? 8 : 3, 0, 0, 7); ctx.fill();
    } else if (b.type === 5) {
      if (b.state === 'blink') ctx.globalAlpha = .3 + .3 * Math.sin(t * 40);
      drawTamer(b.x + b.w / 2, b.y, b.state === 'throw' ? 'swing' : vul ? 'fall' : 'idle', t * 4, b.dir || -1, 1, ctx.globalAlpha, true);
      if (vul) { ctx.fillStyle = '#ffd34d'; ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★ ★', b.x + b.w / 2 + Math.sin(t * 8) * 6, b.y - 8); }
    }
    ctx.restore();
  }
  function drawProjectiles(g) {
    g.projectiles.forEach((q) => {
      ctx.save(); ctx.translate(q.x, q.y);
      if (q.kind === 'rock') { ctx.fillStyle = '#7a6550'; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(-4, -4, q.r * .4, 0, 7); ctx.fill(); }
      else if (q.kind === 'crystal') { ctx.fillStyle = '#9ff3ff'; ctx.beginPath(); ctx.moveTo(0, q.r * 1.6); ctx.lineTo(q.r * .7, -q.r); ctx.lineTo(-q.r * .7, -q.r); ctx.fill(); }
      else if (q.kind === 'fire') { const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, q.r * 1.6); gr.addColorStop(0, '#fff6a0'); gr.addColorStop(.5, '#ff8a1f'); gr.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, q.r * 1.6, 0, 7); ctx.fill(); }
      else if (q.kind === 'shadow') { ctx.fillStyle = '#7b3cff'; ctx.beginPath(); ctx.arc(0, 0, q.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.restore();
    });
    g.waves.forEach((wv) => {
      if (wv.ring) { ctx.strokeStyle = `rgba(255,244,190,${Math.max(0, wv.life)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.r, 0, 7); ctx.stroke(); return; }
      ctx.fillStyle = 'rgba(220,180,110,.9)'; ctx.beginPath(); ctx.moveTo(wv.x - 18, 13 * T); ctx.quadraticCurveTo(wv.x, 13 * T - 30, wv.x + 18, 13 * T); ctx.fill();
    });
  }
  function drawParticles(g) {
    g.particles.forEach((q) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life * 2));
      if (q.c === 'limb') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.strokeStyle = '#050403'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke(); ctx.restore(); }
      else if (q.c === 'coin') { ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 6, 9, 0, 0, 7); ctx.fill(); }
      else if (q.c === 'text') { ctx.fillStyle = '#fff'; ctx.font = '900 13px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(q.text, q.x, q.y); }
      else { ctx.fillStyle = q.c; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
    });
    ctx.globalAlpha = 1;
  }

  // ---------------- HUD ----------------
  function drawHUD(g) {
    ctx.save();
    // top bar
    const glass = (x, y, w, h) => { ctx.fillStyle = 'rgba(10,12,24,.55)'; roundRect(x, y, w, h, 12); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.stroke(); };
    glass(12, 10, 300, 40);
    ctx.fillStyle = '#f0c36a'; ctx.font = '900 13px Orbitron, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(g.L.boss ? `W${g.L.world} · BOSS` : `WORLD ${g.L.world}-${g.L.index}`, 24, 35);
    ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(150, 30, 7, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 15px Inter, sans-serif'; ctx.fillText('× ' + g.coins, 162, 35);
    for (let k = 0; k < 3; k++) { const x = 230 + k * 24, have = g.shards[k] || lvlSave(g.index).shards[k]; ctx.fillStyle = g.shards[k] ? '#9ff3ff' : have ? 'rgba(159,243,255,.35)' : 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x + 7, 30); ctx.lineTo(x, 40); ctx.lineTo(x - 7, 30); ctx.closePath(); ctx.fill(); }
    glass(W - 236, 10, 224, 40);
    ctx.fillStyle = '#fff'; ctx.font = '700 13px Inter, sans-serif'; ctx.textAlign = 'right';
    const mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
    ctx.fillText(`☠ ${g.deaths}    ⏱ ${mm}:${String(ss).padStart(2, '0')}`, W - 92, 35);
    // whistle meter
    const ready = g.whistleCd <= 0; ctx.fillStyle = ready ? '#7dffb0' : 'rgba(255,255,255,.25)'; ctx.font = '700 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪', W - 64, 36);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W - 52, 27, 30, 6); ctx.fillStyle = ready ? '#7dffb0' : '#f0c36a'; ctx.fillRect(W - 52, 27, 30 * (1 - g.whistleCd / WHISTLE_COOLDOWN), 6);
    // boss bar
    if (g.boss && g.boss.active && !g.boss.dead) {
      const b = g.boss; glass(W / 2 - 170, H - 54, 340, 40);
      ctx.fillStyle = '#fff'; ctx.font = '900 12px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.name.toUpperCase(), W / 2, H - 38);
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W / 2 - 150, H - 30, 300, 8); ctx.fillStyle = '#ff4d6d'; ctx.fillRect(W / 2 - 150, H - 30, 300 * b.hp / b.max, 8);
    }
    // toast & hint
    if (toastT > 0) { const a = Math.min(1, toastT * 3); ctx.globalAlpha = a; ctx.font = '900 20px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(toastMsg, W / 2, 92); ctx.fillStyle = '#fff4d2'; ctx.fillText(toastMsg, W / 2, 92); ctx.globalAlpha = 1; }
    if (g.hintT > 0) { ctx.globalAlpha = Math.min(1, g.hintT * 2); glass(W / 2 - 280, H - 104, 560, 36); ctx.fillStyle = '#fff'; ctx.font = '700 14px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.hint, W / 2, H - 81); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  // ---------------- Screens ----------------
  function drawButton(label, x, y, w, h, sel) {
    ctx.fillStyle = sel ? '#f0c36a' : 'rgba(10,12,24,.6)'; roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#fff4d2' : 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = sel ? '#1b1206' : '#fff'; ctx.font = '900 15px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    return { x, y, w, h };
  }
  const hit = (r) => clickPt && clickPt.x >= r.x && clickPt.x <= r.x + r.w && clickPt.y >= r.y && clickPt.y <= r.y + r.h;
  let titleT = 0;
  function drawTitle(dt) {
    titleT += dt;
    drawSky(DATA.WORLDS[0], titleT * 40, titleT);
    ctx.fillStyle = DATA.WORLDS[0].ground; ctx.fillRect(0, 430, W, 110); ctx.fillStyle = DATA.WORLDS[0].top; ctx.fillRect(0, 430, W, 12);
    // title
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = '900 64px Orbitron, sans-serif'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(20,14,6,.75)'; ctx.strokeText('STICKMAN', W / 2, 150); ctx.strokeText('ODYSSEY', W / 2, 220);
    const gr = ctx.createLinearGradient(0, 100, 0, 230); gr.addColorStop(0, '#fff6d2'); gr.addColorStop(.5, '#f0c36a'); gr.addColorStop(1, '#d9862b');
    ctx.fillStyle = gr; ctx.fillText('STICKMAN', W / 2, 150); ctx.fillText('ODYSSEY', W / 2, 220);
    ctx.font = '700 16px Inter, sans-serif'; ctx.fillStyle = '#20351c'; ctx.fillText('5 worlds · 20 levels · 5 bosses · one yo-yo and a whistle', W / 2, 256);
    ctx.restore();
    drawTamer(W / 2 - 120, 430 - PH, 'idle', titleT * 3, 1, 1);
    // yoyo bobbing
    const yy = 430 - 24 + Math.sin(titleT * 4) * 18; ctx.strokeStyle = '#fff2bf'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W / 2 - 108, 430 - 24); ctx.lineTo(W / 2 - 108, yy); ctx.stroke(); ctx.fillStyle = '#d99a2b'; ctx.beginPath(); ctx.arc(W / 2 - 108, yy, 7, 0, 7); ctx.fill();
    const btns = [];
    const hasSave = save.unlocked > 0 || Object.keys(save.levels).length;
    btns.push(['PLAY', () => { mode = 'map'; mapWorld = DATA.LEVELS[save.unlocked].world - 1; mapSel = save.unlocked % 4; SFX.select(); }]);
    if (hasSave) btns.push(['NEW GAME', () => { if (confirm('Start a new game? Your progress will be reset.')) { save = blankSave(); writeSave(); mode = 'map'; mapWorld = 0; mapSel = 0; } }]);
    btns.forEach(([label, fn], i) => { const r = drawButton(label, W / 2 - 100, 296 + i * 58, 200, 46, menuSel === i); if (hit(r)) { menuSel = i; fn(); } });
    if (input.down || input.up) { /* handled below */ }
    if (input.okP) btns[Math.min(menuSel, btns.length - 1)][1]();
    navMenu(btns.length);
    ctx.fillStyle = 'rgba(20,30,18,.85)'; ctx.font = '600 13px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Move: ← →   Jump: Space / ↑   Yo-yo: X   Whistle: C   Pause: P   Sound: M', W / 2, 512);
    playMusic(0);
  }
  let navCool = 0;
  function navMenu(n) {
    navCool -= 1 / 60;
    if (navCool > 0) return;
    if (input.down || input.right) { menuSel = (menuSel + 1) % n; navCool = .18; SFX.select(); }
    else if (input.up || input.left) { menuSel = (menuSel - 1 + n) % n; navCool = .18; SFX.select(); }
  }
  function drawMap(dt) {
    titleT += dt;
    const world = DATA.WORLDS[mapWorld];
    drawSky(world, titleT * 20, titleT);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 14px Orbitron, sans-serif'; ctx.fillText(`WORLD ${mapWorld + 1} / 5`, W / 2, 56);
    ctx.fillStyle = '#fff'; ctx.font = '900 38px Orbitron, sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(world.name.toUpperCase(), W / 2, 100); ctx.fillText(world.name.toUpperCase(), W / 2, 100);
    // world arrows
    const left = { x: 30, y: 230, w: 60, h: 80 }, right = { x: W - 90, y: 230, w: 60, h: 80 };
    const canLeft = mapWorld > 0, canRight = mapWorld < 4 && save.unlocked >= (mapWorld + 1) * 4;
    ctx.font = '900 48px sans-serif'; ctx.fillStyle = canLeft ? '#fff' : 'rgba(255,255,255,.2)'; ctx.fillText('‹', 60, 285); ctx.fillStyle = canRight ? '#fff' : 'rgba(255,255,255,.2)'; ctx.fillText('›', W - 60, 285);
    if (hit(left) && canLeft) { mapWorld--; mapSel = 0; SFX.select(); } if (hit(right) && canRight) { mapWorld++; mapSel = 0; SFX.select(); }
    // path
    const nodes = [0, 1, 2, 3].map((k) => ({ x: 190 + k * 195, y: 300 + Math.sin(k * 1.7) * 50, i: mapWorld * 4 + k }));
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 6; ctx.setLineDash([10, 12]); ctx.beginPath(); nodes.forEach((n, k) => k ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y)); ctx.stroke(); ctx.setLineDash([]);
    nodes.forEach((n, k) => {
      const locked = n.i > save.unlocked, s = save.levels[lvlKey(n.i)], sel = k === mapSel, boss = k === 3;
      const r = boss ? 42 : 34;
      if (sel) { ctx.fillStyle = 'rgba(240,195,106,.35)'; ctx.beginPath(); ctx.arc(n.x, n.y, r + 14 + Math.sin(titleT * 5) * 3, 0, 7); ctx.fill(); }
      ctx.fillStyle = locked ? '#4a4a55' : s && s.done ? '#3ddc84' : '#f0c36a'; ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = locked ? '#aaa' : '#1b1206'; ctx.font = `900 ${boss ? 30 : 22}px Orbitron, sans-serif`; ctx.fillText(locked ? '🔒' : boss ? '☠' : `${mapWorld + 1}-${k + 1}`, n.x, n.y + (boss ? 11 : 8));
      if (s) for (let q = 0; q < 3 && !boss; q++) { ctx.fillStyle = s.shards[q] ? '#9ff3ff' : 'rgba(255,255,255,.25)'; ctx.beginPath(); const sx = n.x - 18 + q * 18, sy = n.y + r + 18; ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 5, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 5, sy); ctx.fill(); }
      if (hit({ x: n.x - r, y: n.y - r, w: r * 2, h: r * 2 })) { if (mapSel === k && !locked) startLevel(n.i); mapSel = k; SFX.select(); }
    });
    // info panel
    const sel = nodes[mapSel], s = save.levels[lvlKey(sel.i)], locked = sel.i > save.unlocked;
    ctx.fillStyle = 'rgba(10,12,24,.65)'; roundRect(W / 2 - 220, 410, 440, 92, 16); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 18px Orbitron, sans-serif'; ctx.fillText(mapSel === 3 ? `BOSS: ${world.boss.toUpperCase()}` : `LEVEL ${mapWorld + 1}-${mapSel + 1}`, W / 2, 440);
    ctx.font = '600 14px Inter, sans-serif'; ctx.fillStyle = '#dfe3ff';
    ctx.fillText(locked ? 'Locked: clear the previous level first' : s && s.done ? `Cleared · best ${fmt(s.best)} · shards ${s.shards.filter(Boolean).length}/3` : 'Not cleared yet', W / 2, 466);
    ctx.fillStyle = '#f0c36a'; ctx.fillText(locked ? '' : 'Press Enter / Jump to play', W / 2, 490);
    const total = Object.values(save.levels).reduce((a, l) => a + l.shards.filter(Boolean).length, 0);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '800 14px Inter, sans-serif'; ctx.fillText(`◆ Shards ${total}/48    ☠ ${save.deaths}    ● ${save.coins}`, 24, 30);
    const back = drawButton('TITLE', W - 130, 14, 110, 36, false); if (hit(back) || input.backP) { mode = 'title'; menuSel = 0; }
    // keyboard
    navCool -= 1 / 60;
    if (navCool <= 0) {
      if (input.right) { if (mapSel < 3) mapSel++; else if (canRight) { mapWorld++; mapSel = 0; } navCool = .18; SFX.select(); }
      else if (input.left) { if (mapSel > 0) mapSel--; else if (canLeft) { mapWorld--; mapSel = 3; } navCool = .18; SFX.select(); }
    }
    if (input.okP && !locked) startLevel(sel.i);
    playMusic(world.music);
  }
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function startLevel(i) { levelIndex = i; transition = 1; transitionTo = () => loadLevel(i, false); SFX.select(); }
  function drawClear() {
    drawPlayScene(game);
    ctx.fillStyle = 'rgba(5,6,16,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10,12,24,.85)'; roundRect(W / 2 - 230, 90, 460, 360, 22); ctx.fill(); ctx.strokeStyle = 'rgba(240,195,106,.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 34px Orbitron, sans-serif'; ctx.fillText(result.boss ? 'BOSS DEFEATED!' : 'LEVEL CLEAR!', W / 2, 150);
    ctx.font = '700 18px Inter, sans-serif'; ctx.fillStyle = '#fff';
    [['Time', fmt(result.time)], ['Coins', result.coins], ['Shards', `${result.shards} / 3`], ['Deaths', result.deaths]].forEach(([k, v], i) => { ctx.textAlign = 'left'; ctx.fillStyle = '#9aa0c3'; ctx.fillText(k, W / 2 - 150, 205 + i * 34); ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(v, W / 2 + 150, 205 + i * 34); });
    const opts = [['NEXT', () => { const n = Math.min(DATA.LEVELS.length - 1, result.index + 1); startLevel(n); }], ['REPLAY', () => startLevel(result.index)], ['MAP', () => { mode = 'map'; mapWorld = DATA.LEVELS[Math.min(save.unlocked, 19)].world - 1; mapSel = Math.min(save.unlocked, 19) % 4; }]];
    opts.forEach(([l, fn], i) => { const r = drawButton(l, W / 2 - 210 + i * 145, 370, 130, 50, menuSel === i); if (hit(r)) fn(); });
    navMenu(opts.length); if (input.okP) opts[menuSel][1]();
  }
  function drawEnding(dt) {
    titleT += dt; drawSky(DATA.WORLDS[4], titleT * 30, titleT);
    for (let i = 0; i < 4; i++) if (Math.random() < .3) { /* sparkle */ }
    ctx.textAlign = 'center'; ctx.font = '900 46px Orbitron, sans-serif'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.strokeText('THE ODYSSEY IS COMPLETE!', W / 2, 150); ctx.fillStyle = '#fff6d2'; ctx.fillText('THE ODYSSEY IS COMPLETE!', W / 2, 150);
    ctx.font = '700 18px Inter, sans-serif'; ctx.fillStyle = '#1b2a55';
    const total = Object.values(save.levels).reduce((a, l) => a + l.shards.filter(Boolean).length, 0);
    ctx.fillText(`Tamer defeated the Shadow and brought light back to all five worlds.`, W / 2, 200);
    ctx.fillText(`Shards found: ${total} / 48   ·   Total deaths: ${save.deaths}`, W / 2, 232);
    drawTamer(W / 2, 330, 'whistle', titleT * 3, 1, 1);
    ctx.fillStyle = '#1b2a55'; ctx.fillText('♪', W / 2 + 20 + Math.sin(titleT * 3) * 10, 320 - (titleT * 30 % 60));
    const r = drawButton('BACK TO MAP', W / 2 - 110, 420, 220, 50, true); if (hit(r) || input.okP) { mode = 'map'; mapWorld = 4; mapSel = 3; }
  }
  function drawPause() {
    drawPlayScene(game); ctx.fillStyle = 'rgba(5,6,16,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 36px Orbitron, sans-serif'; ctx.fillText('PAUSED', W / 2, 140);
    const opts = [['RESUME', () => { mode = 'play'; }], ['RESTART LEVEL', () => startLevel(game.index)], [soundOn ? 'SOUND: ON' : 'SOUND: OFF', toggleSound], ['WORLD MAP', () => { mode = 'map'; mapWorld = game.L.world - 1; mapSel = (game.L.index - 1); }], ['← ALL GAMES', () => { location.href = 'games.html'; }]];
    opts.forEach(([l, fn], i) => { const r = drawButton(l, W / 2 - 120, 168 + i * 60, 240, 46, menuSel === i); if (hit(r)) fn(); });
    navMenu(opts.length); if (input.okP) opts[menuSel][1](); if (input.pauseP) mode = 'play';
  }
  function drawPlayScene(g) {
    ctx.save();
    const sx = g.shake ? (Math.random() - .5) * g.shake : 0, sy = g.shake ? (Math.random() - .5) * g.shake : 0;
    drawSky(g.world, g.cam, g.time);
    ctx.translate(-Math.round(g.cam) + sx, sy);
    drawTiles(g); drawEntities(g); drawBoss(g, g.boss); drawProjectiles(g);
    const p = g.player;
    if (!g.dead) {
      if (p.yoyo.state !== 'ready' || true) drawYoyo(g);
      drawTamer(p.x + p.w / 2, p.y, p.pose, p.anim, p.facing, p.squash);
      if (p.pose === 'whistle') { ctx.fillStyle = '#fff4be'; ctx.font = '700 16px sans-serif'; ctx.fillText('♪', p.x + p.w / 2 + p.facing * 14, p.y - 4 - (g.time * 40 % 20)); ctx.fillText('♫', p.x + p.w / 2 + p.facing * 26, p.y + 6 - (g.time * 30 % 24)); }
    }
    drawParticles(g);
    ctx.restore();
    if (g.whistle > 0) { ctx.fillStyle = `rgba(159,243,255,${.06 * Math.min(1, g.whistle)})`; ctx.fillRect(0, 0, W, H); }
    if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${g.flash * 2})`; ctx.fillRect(0, 0, W, H); }
    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, H * .9); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    drawHUD(g);
  }

  // ---------------- Main loop ----------------
  let last = 0;
  function frame(now) {
    const dt = Math.min(.033, last ? (now - last) / 1000 : 0); last = now;
    pollPad();
    toastT = Math.max(0, toastT - dt);
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    if (transition > 0 && transitionTo) {
      transition -= dt * 2.6;
      if (transition <= .5 && transitionTo) { const f = transitionTo; transitionTo = null; f(); transition = .5; }
    } else if (transition > 0) transition -= dt * 2.6;
    if (mode === 'play' && game) {
      if (input.pauseP) { mode = 'pause'; menuSel = 0; input.pauseP = false; }
      else { const steps = 2; for (let i = 0; i < steps; i++) { updateGame(game, dt / steps); if (i === 0) { input.jumpP = false; input.yoyoP = false; input.whistleP = false; } } }
      if (mode === 'play') drawPlayScene(game);
    }
    if (mode === 'pause') drawPause();
    else if (mode === 'title') drawTitle(dt);
    else if (mode === 'map') drawMap(dt);
    else if (mode === 'clear') drawClear();
    else if (mode === 'ending') drawEnding(dt);
    // iris transition
    if (transition > 0) { const r = Math.abs(transition - .5) * 2 * Math.hypot(W, H); ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0, r), 0, 7, true); ctx.fill(); }
    if (mode !== 'play' && toastT > 0) { ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '800 16px Inter, sans-serif'; ctx.fillText(toastMsg, W / 2, H - 20); }
    rotCheck();
    touchUI.classList.toggle('playing', mode === 'play');
    input.jumpP = false; input.yoyoP = false; input.whistleP = false; input.okP = false; input.backP = false; input.pauseP = false; clickPt = null;
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);
  // test hooks
  window.__odyssey = { get mode() { return mode; }, get game() { return game; }, start: (i) => loadLevel(i, false), save: () => save, set mode(m) { mode = m; } };
})();
