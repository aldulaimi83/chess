// INK RIOT — Tamer the stickman fights the gangs of a torn-up notebook city. Original game by YouOOO Games.
// Same hero and move set as Stickman Math Quest, rebuilt as a fast fighting game.
(() => {
  'use strict';
  const W = 960, H = 540, PW = 22, PH = 54, GY = 468, CEIL = 96;
  const GRAV = 2300, JUMP_V = 840, RUN = 340, SPRINT = 470, ACC = 3600, AIR_ACC = 2100, FRIC = 3200, MAX_FALL = 1050;
  const COYOTE = .1, BUFFER = .13, DASH_V = 780, DASH_T = .17, PARRY_WIN = .17;
  const SAVE_KEY = 'youooo_inkriot_v1';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const touchUI = document.getElementById('touch');

  // ---------------- Save ----------------
  const blankSave = () => ({ unlocked: 0, ranks: {}, beat: {}, arenaBest: 0, arenaKos: 0, rushBest: 0, daily: {}, dailyLast: 0, dailyStreak: 0, kos: 0, seenIntro: false });
  let save = (() => { try { return Object.assign(blankSave(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return blankSave(); } })();
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage off */ } };

  // ---------------- Canvas sizing (phones held sideways keep the buttons in side strips) ----------------
  let scale = 1;
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const safeProbe = document.createElement('div');
  safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
  document.body.appendChild(safeProbe);
  function sideGutters(visW, visH) {
    if (!isTouch || visW <= visH) return 0;
    const cs = getComputedStyle(safeProbe), inset = Math.max(parseFloat(cs.paddingLeft) || 0, parseFloat(cs.paddingRight) || 0);
    const g = Math.max(104, Math.min(130, (visW - 0.72 * visH * 16 / 9) / 2 - inset));
    document.documentElement.style.setProperty('--gut', g + 'px');
    return 2 * (g + inset);
  }
  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const vv = window.visualViewport;
    const visH = Math.min(window.innerHeight, vv ? vv.height : Infinity, document.documentElement.clientHeight || Infinity);
    const visW = Math.min(window.innerWidth, vv ? vv.width : Infinity);
    const top = Math.max(0, box.top);
    const s = Math.max(0.1, Math.min(box.width / W, box.height / H, (visW - sideGutters(visW, visH)) / W, (visH - top) / H));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.floor(W * s) + 'px'; canvas.style.height = Math.floor(H * s) + 'px';
    canvas.width = Math.floor(W * s * dpr); canvas.height = Math.floor(H * s * dpr);
    scale = s * dpr; ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  window.addEventListener('resize', resize);
  const settle = () => [60, 250, 600, 1200].forEach((t) => setTimeout(resize, t));
  window.addEventListener('orientationchange', settle);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  window.addEventListener('pageshow', settle);

  // ---------------- Input ----------------
  const keys = {};
  const PRESS = ['jumpP', 'atkP', 'yoyoP', 'rageP', 'grabP', 'drawP', 'okP', 'pauseP', 'dashP', 'blockP', 'anyP'];
  const input = { left: false, right: false, down: false, jump: false, block: false };
  PRESS.forEach((k) => { input[k] = false; });
  const clearPress = () => PRESS.forEach((k) => { input[k] = false; });
  const lastTap = { left: 0, right: 0 };
  function dirPressed(d) { const now = performance.now(); if (now - lastTap[d] < 260) input.dashP = d; lastTap[d] = now; }
  const JUMP_KEYS = ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'];
  const BLOCK_KEYS = ['KeyQ', 'KeyI', 'KeyU'];
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio(); keys[e.code] = true; input.anyP = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = true; dirPressed('left'); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = true; dirPressed('right'); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = true;
    if (JUMP_KEYS.includes(e.code)) { input.jump = true; input.jumpP = true; }
    if (['KeyX', 'KeyJ'].includes(e.code)) input.atkP = true;
    if (['KeyC', 'KeyL'].includes(e.code)) input.yoyoP = true;
    if (['KeyR', 'KeyV', 'KeyG'].includes(e.code)) input.rageP = true;
    if (['KeyF', 'KeyH'].includes(e.code)) input.grabP = true;
    if (['KeyE', 'KeyB'].includes(e.code)) input.drawP = true;
    if (BLOCK_KEYS.includes(e.code)) { input.block = true; input.blockP = true; }
    if (['ShiftLeft', 'ShiftRight'].includes(e.code)) input.dashP = 'facing';
    if (['Enter', 'Space'].includes(e.code)) input.okP = true;
    if (['Escape', 'KeyP'].includes(e.code)) input.pauseP = true;
    if (e.code === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    input.left = !!(keys.ArrowLeft || keys.KeyA); input.right = !!(keys.ArrowRight || keys.KeyD); input.down = !!(keys.ArrowDown || keys.KeyS);
    input.jump = JUMP_KEYS.some((k) => keys[k]); input.block = BLOCK_KEYS.some((k) => keys[k]);
  });
  window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => { keys[k] = false; }); input.left = input.right = input.down = input.jump = input.block = false; });
  document.querySelectorAll('[data-btn]').forEach((b) => {
    const name = b.dataset.btn;
    const down = (e) => {
      e.preventDefault(); unlockAudio(); b.classList.add('on'); input.anyP = true;
      if (name === 'jump') { input.jump = true; input.jumpP = true; }
      if (name === 'attack') input.atkP = true;
      if (name === 'yoyo') input.yoyoP = true;
      if (name === 'rage') input.rageP = true;
      if (name === 'grab') input.grabP = true;
      if (name === 'draw') input.drawP = true;
      if (name === 'block') { input.block = true; input.blockP = true; }
      if (name === 'dash') input.dashP = 'facing';
      if (name === 'pause') input.pauseP = true;
    };
    const up = (e) => { e.preventDefault(); b.classList.remove('on'); if (name === 'jump') input.jump = false; if (name === 'block') input.block = false; };
    if (name === 'left' || name === 'right') return; // the slide pad below
    b.addEventListener('pointerdown', down);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, up));
  });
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
      if (L && !input.left) dirPressed('left'); if (R && !input.right) dirPressed('right');
      input.left = L; input.right = R;
      padEl.querySelector('[data-btn=left]').classList.toggle('on', L);
      padEl.querySelector('[data-btn=right]').classList.toggle('on', R);
    };
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((t) => padEl.addEventListener(t, padTouch, { passive: false }));
    padEl.querySelectorAll('[data-btn]').forEach((b) => {
      const d = b.dataset.btn;
      b.addEventListener('mousedown', () => { input[d] = true; dirPressed(d); b.classList.add('on'); });
      ['mouseup', 'mouseleave'].forEach((t) => b.addEventListener(t, () => { input[d] = false; b.classList.remove('on'); }));
    });
  }
  let clickPt = null;
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    const r = canvas.getBoundingClientRect();
    clickPt = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  });

  // ---------------- Audio ----------------
  let audio = null, soundOn = !(localStorage.getItem('inkriot_mute') === '1'), musicGain = null, sfxGain = null;
  function unlockAudio() {
    if (!audio) {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        musicGain = audio.createGain(); musicGain.gain.value = soundOn ? .07 : 0; musicGain.connect(audio.destination);
        sfxGain = audio.createGain(); sfxGain.gain.value = soundOn ? .5 : 0; sfxGain.connect(audio.destination);
      } catch (e) { return; }
    }
    if (audio.state === 'suspended') audio.resume();
  }
  function toggleSound() {
    soundOn = !soundOn; try { localStorage.setItem('inkriot_mute', soundOn ? '0' : '1'); } catch (e) { /* */ }
    if (musicGain) musicGain.gain.value = soundOn ? .07 : 0; if (sfxGain) sfxGain.gain.value = soundOn ? .5 : 0;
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
    const t = audio.currentTime + delay, len = Math.max(1, Math.floor(audio.sampleRate * d)), buf = audio.createBuffer(1, len, audio.sampleRate), dd = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = audio.createBufferSource(), fl = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = buf; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl).connect(g).connect(sfxGain); s.start(t);
  }
  const SFX = {
    jump: () => tone(330, .12, 'square', .06, 0, 300),
    swish: () => noise(.07, .12, 5000),
    hit: () => { noise(.09, .3, 1500); tone(140, .1, 'square', .1, 0, -60); },
    heavy: () => { noise(.18, .4, 900); tone(90, .2, 'sawtooth', .14, 0, -40); },
    block: () => { tone(320, .06, 'square', .08); noise(.05, .15, 3000); },
    parry: () => { tone(1760, .25, 'triangle', .12); tone(2637, .35, 'sine', .08, .03); noise(.06, .2, 8000); },
    ko: () => { noise(.3, .35, 700); tone(70, .35, 'sine', .25, 0, -30); tone(220, .2, 'sawtooth', .06, .02, -150); },
    splat: () => noise(.12, .22, 600),
    throw: () => { noise(.1, .15, 3000); tone(200, .12, 'triangle', .07, 0, 220); },
    grab: () => tone(180, .08, 'square', .08, 0, 60),
    shoot: () => { noise(.05, .2, 2500); tone(600, .07, 'square', .05, 0, -400); },
    draw: () => { noise(.16, .12, 7000); tone(900, .1, 'sine', .04, 0, 600); },
    rage: () => { tone(110, .9, 'sawtooth', .12, 0, 330); tone(220, .9, 'square', .06, .1, 660); noise(.5, .2, 1200, .1); },
    hurt: () => { noise(.15, .3, 1100); tone(196, .18, 'square', .09, 0, -100); },
    boom: () => { noise(.6, .35, 400); tone(60, .6, 'sine', .3, 0, -25); },
    laser: () => tone(1400, .5, 'sawtooth', .04, 0, -900),
    charge: () => tone(200, .5, 'sawtooth', .05, 0, 500),
    erase: () => { noise(.4, .2, 2500); tone(500, .3, 'triangle', .05, 0, -350); },
    shred: () => { for (let i = 0; i < 6; i++) noise(.05, .2, 2200, i * .05); tone(80, .4, 'sawtooth', .1, 0, -20); },
    rank: () => [784, 988, 1319].forEach((f, i) => tone(f, .12, 'square', .06, i * .06)),
    pickup: () => [660, 880, 1175].forEach((f, i) => tone(f, .1, 'triangle', .08, i * .05)),
    clear: () => [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone(f, .22, 'square', .07, i * .11)),
    death: () => { tone(392, .14, 'square', .09); tone(262, .16, 'square', .09, .14); tone(98, .5, 'sawtooth', .1, .3, -40); },
    select: () => tone(660, .06, 'square', .05),
    bell: () => { tone(523, .6, 'triangle', .1); tone(784, .6, 'triangle', .06, .02); }
  };
  // Music: a dark step sequencer, one riff per world plus the menu.
  const TUNES = [
    { bpm: 150, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 0, 5, 6], lead: [0, -1, 0, 3, -1, 4, 3, -1, 0, -1, 0, 6, -1, 5, 4, 3] },
    { bpm: 160, root: 47, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 5, 0, 6], lead: [7, -1, 6, -1, 4, -1, 3, 4, 7, -1, 8, -1, 7, 6, 4, -1] },
    { bpm: 140, root: 43, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 5, 4], lead: [0, 0, -1, 2, 3, -1, 2, 0, 4, 4, -1, 3, 2, -1, 1, 0] },
    { bpm: 170, root: 44, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0, 1, 0, 6], lead: [0, 2, 4, 2, 0, 2, 4, 5, 4, 2, 4, 2, 1, -1, 0, -1] },
    { bpm: 156, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], lead: [7, 6, 4, 6, 7, -1, 8, 7, 6, 4, 3, 4, 1, -1, 0, -1] },
    { bpm: 96, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], lead: [4, -1, -1, 3, 2, -1, -1, 0, 4, -1, 5, -1, 4, 3, 2, -1] }
  ];
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const music = { tune: -1, step: 0, next: 0, timer: null };
  function playMusic(i) {
    if (music.tune === i) return; music.tune = i; music.step = 0; music.next = 0;
    if (!music.timer) music.timer = setInterval(scheduleMusic, 30);
  }
  function scheduleMusic() {
    if (!audio || music.tune < 0 || !soundOn) return;
    const tu = TUNES[music.tune], sp = 60 / tu.bpm / 4 * 2;
    if (!music.next || music.next < audio.currentTime) music.next = audio.currentTime + .05;
    while (music.next < audio.currentTime + .15) {
      const s = music.step, bar = Math.floor(s / 16) % tu.prog.length, deg = tu.prog[bar], t = music.next;
      const note = (d2, oct) => { const sc = tu.scale, i = ((d2 % sc.length) + sc.length) % sc.length; return tu.root + sc[i] + 12 * (oct + Math.floor(d2 / sc.length)); };
      const play = (f, d, type, v) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(musicGain); o.start(t); o.stop(t + d + .02); };
      const menu = music.tune === 5;
      if (s % 2 === 0 || !menu) play(midi(note(deg, 0)), sp * .9, 'sawtooth', menu ? .45 : .55);
      if (s % 4 === 0) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(1.3, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(g).connect(musicGain); o.start(t); o.stop(t + .2); }
      if (s % 8 === 4 && !menu) { const len = Math.floor(audio.sampleRate * .09), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const src = audio.createBufferSource(), g = audio.createGain(); src.buffer = buf; g.gain.value = .7; src.connect(g).connect(musicGain); src.start(t); }
      const ld = tu.lead[s % 16]; if (ld >= 0 && (s % 32 >= 16 || menu)) play(midi(note(deg + ld, 2)), sp * .8, 'square', .22);
      music.step++; music.next += sp;
    }
  }

  // ---------------- Helpers ----------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const overlapR = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const cx = (o) => o.x + o.w / 2, cy = (o) => o.y + o.h / 2;
  function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  let toastMsg = '', toastT = 0;
  const toast = (m, t = 1.6) => { toastMsg = m; toastT = t; };
  // Daily Riot: one arena per day, the same for every player.
  const DAILY_EPOCH = Date.UTC(2026, 11, 8);
  const dailyNum = () => Math.max(1, Math.floor((Date.now() - DAILY_EPOCH) / 864e5) + 1);
  const msToMidnight = () => { const n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(); };
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const dailyRec = (n) => { save.daily = save.daily || {}; return (save.daily[n] = save.daily[n] || {}); };
  const streakNow = () => { const n = dailyNum(); return save.dailyLast === n || save.dailyLast === n - 1 ? save.dailyStreak || 0 : 0; };
