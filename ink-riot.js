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

  // ---------------- World data ----------------
  const WORLDS = [
    { name: 'THE LINED PAGE', paper: '#f3eee1', style: 'lined', tune: 0 },
    { name: 'GRAPH DISTRICT', paper: '#eef0e5', style: 'grid', tune: 1 },
    { name: 'STAPLE YARDS', paper: '#e8dcc2', style: 'kraft', tune: 2 },
    { name: 'SKETCH ALLEY', paper: '#ebe6dd', style: 'sketch', tune: 3 },
    { name: "THE EDITOR'S DESK", paper: '#e6ddd0', style: 'manuscript', tune: 4 }
  ];
  const FOES = {
    scribble: { name: 'Scribble', w: 20, h: 28, hp: 2, spd: 250, dmg: 6 },
    brute: { name: 'Doodle Brute', w: 46, h: 72, hp: 16, spd: 92, dmg: 14 },
    knight: { name: 'Ruler Knight', w: 30, h: 58, hp: 9, spd: 125, dmg: 10 },
    sniper: { name: 'Pencil Sniper', w: 22, h: 52, hp: 4, spd: 160, dmg: 9 },
    bomber: { name: 'Ink Bomber', w: 30, h: 34, hp: 3, spd: 175, dmg: 16 }
  };
  const BOSSES = {
    eraser: { name: 'THE ERASER', hp: 55, w: 96, h: 74, tip: 'It erases the floor. Draw a ramp (draw twice) over the holes.' },
    highlighter: { name: 'HIGHLIGHTER', hp: 50, w: 44, h: 120, fly: true, tip: 'Stand still and draw an ink WALL to block the laser.' },
    stapler: { name: 'STAPLER', hp: 70, w: 116, h: 70, tip: 'Grab the staples stuck in the floor and throw them back.' },
    twins: { name: 'SHARPIE TWINS', hp: 32, w: 30, h: 62, tip: 'Hit one and the other gets angry. Split them up.' },
    editor: { name: 'THE EDITOR', hp: 110, w: 70, h: 130, fly: true, tip: 'He rewrites the rules. Read the banner and adapt.' }
  };
  const BOSS_ORDER = ['eraser', 'highlighter', 'stapler', 'twins', 'editor'];
  const WEAPONS = {
    spear: { name: 'PENCIL SPEAR', uses: 16 },
    sword: { name: 'RULER SWORD', uses: 18 },
    pistol: { name: 'INK PISTOL', uses: 14 },
    shield: { name: 'ERASER SHIELD', uses: 14 },
    stapler: { name: 'STAPLER GUN', uses: 10 }
  };
  const RANKS = [['D', 'DULL', 0], ['C', 'COOL', 110], ['B', 'BRUTAL', 280], ['A', 'ANARCHIC', 520], ['S', 'SAVAGE', 800], ['INSANE', 'INSANE', 1120]];
  const rankOf = (s) => { let r = 0; RANKS.forEach((k, i) => { if (s >= k[2]) r = i; }); return r; };
  const P1 = [[200, 340, 150], [610, 340, 150]], P2 = [[110, 360, 130], [415, 290, 130], [720, 360, 130]], P3 = [[60, 330, 120], [420, 250, 120], [780, 330, 120]];
  // Story: 5 worlds x 4 stages. Waves are lists of "type*count".
  const STAGES = [
    { name: 'Rough Draft', waves: ['scribble*3', 'scribble*5', 'scribble*4,scribble*3'], weapons: [['spear', 760]], props: ['book', 'book'] },
    { name: 'Margin Brawl', plats: P1, waves: ['scribble*4', 'brute', 'scribble*4,brute'], props: ['book', 'inkpot'] },
    { name: 'The Shredder', shred: true, waves: ['scribble*5', 'brute,scribble*3', 'brute*2,scribble*3'], weapons: [['sword', 180]], props: ['book'] },
    { name: 'BOSS: The Eraser', boss: 'eraser', tiles: true, weapons: [['sword', 160]] },
    { name: 'Ruler Gate', waves: ['knight*2', 'knight*2,scribble*3', 'knight*3'], weapons: [['sword', 480]], props: ['book', 'book'] },
    { name: 'Graphite Rain', plats: P2, waves: ['sniper*2,scribble*2', 'sniper*2,knight', 'sniper*3,scribble*3'], weapons: [['pistol', 480]], props: ['inkpot'] },
    { name: 'Grid Lock', shred: true, plats: P1, waves: ['knight*2,sniper', 'brute,sniper*2', 'knight*2,brute,scribble*3'], weapons: [['spear', 140]], props: ['book'] },
    { name: 'BOSS: Highlighter', boss: 'highlighter', plats: P3, weapons: [['pistol', 480]] },
    { name: 'Ink Bombs', waves: ['bomber*3', 'bomber*3,scribble*3', 'bomber*2,brute'], weapons: [['shield', 480]], props: ['book', 'inkpot'] },
    { name: 'Off The Page', edges: true, waves: ['scribble*5', 'bomber*2,knight*2', 'brute*2,bomber*2'], props: ['book', 'book'] },
    { name: 'Paper Cuts', edges: true, shred: true, plats: P1, waves: ['sniper*2,bomber*2', 'knight*2,brute', 'bomber*3,sniper*2,scribble*3'], weapons: [['spear', 300]], props: ['inkpot'] },
    { name: 'BOSS: Stapler', boss: 'stapler', weapons: [['shield', 760]] },
    { name: 'Sketch Alley', waves: ['knight*2,sniper*2,scribble*3', 'brute*2,bomber*2', 'knight*3,sniper*2'], weapons: [['stapler', 480]], props: ['book', 'inkpot'] },
    { name: 'Crosshatch', edges: true, plats: P2, waves: ['scribble*6,bomber*2', 'knight*2,sniper*3', 'brute*2,knight*2'], weapons: [['sword', 480]], props: ['book'] },
    { name: 'Smudge Riot', edges: true, shred: true, waves: ['bomber*4,scribble*4', 'brute*2,sniper*2', 'knight*3,bomber*2', 'brute*3,scribble*4'], weapons: [['pistol', 200], ['spear', 760]], props: ['inkpot', 'book'] },
    { name: 'BOSS: Sharpie Twins', boss: 'twins', plats: P1, weapons: [['sword', 480]] },
    { name: 'Red Margins', plats: P3, waves: ['knight*3,sniper*3', 'brute*2,bomber*3', 'scribble*8,knight*2'], weapons: [['stapler', 480]], props: ['book', 'inkpot'] },
    { name: 'Correction Fluid', edges: true, shred: true, plats: P1, waves: ['sniper*4,bomber*2', 'brute*3', 'knight*4,scribble*4', 'brute*2,sniper*2,bomber*2'], weapons: [['shield', 300], ['spear', 660]], props: ['book'] },
    { name: 'Final Draft', shred: true, plats: P2, waves: ['scribble*8', 'knight*3,sniper*3', 'brute*3,bomber*2', 'knight*3,brute*2', 'brute*2,knight*2,sniper*2,bomber*2'], weapons: [['sword', 160], ['pistol', 800]], props: ['book', 'inkpot'] },
    { name: 'BOSS: The Editor', boss: 'editor', plats: P1, weapons: [['spear', 480]] }
  ];
  const LEVELS = STAGES.length;
  const parseWave = (s) => s.split(',').flatMap((part) => { const [t, n] = part.split('*'); return Array(+(n || 1)).fill(t); });

  // ---------------- Level building ----------------
  let mode = 'title', game = null, menuSel = 0, transition = 0, transitionTo = null, last = 0, titleT = 0;
  function buildArena(def, wi, seed) {
    const g = {
      def, wi, world: WORLDS[wi], rng: rngFrom(seed || 1), solids: [], shreds: [], edges: !!def.edges,
      enemies: [], shots: [], pickups: [], props: [], ink: [], puddles: [], particles: [], decals: [], texts: [], waves: [], chains: [], lasers: [],
      time: 0, hitstop: 0, slowmo: 0, shake: 0, flash: 0, flashC: '#fff', zoom: 0, zoomX: W / 2, zoomY: H / 2,
      rage: 0, oc: 0, inkM: 100, style: 0, styleT: 9, recent: [], rankI: 0, bestRank: 0, hits: 0, comboT: 0, kos: 0, dmgTaken: 0,
      waveI: -1, waveT: 0, spawnQ: [], banner: null, rules: { gflip: false, swap: false, mirror: false }, ruleName: '',
      won: false, wonT: 0, failed: false, failT: 0, bossList: [], boil: 0
    };
    const L = def.edges ? 104 : -60, R = def.edges ? W - 104 : W + 60;
    if (def.tiles) { for (let i = 0; i < 8; i++) g.solids.push({ x: i * 120, y: GY, w: 120, h: 200, kind: 'floor', tile: true, off: 0, warn: 0 }); }
    else if (def.shred) { g.solids.push({ x: L, y: GY, w: 420 - L, h: 200, kind: 'floor' }); g.solids.push({ x: 540, y: GY, w: R - 540, h: 200, kind: 'floor' }); g.shreds.push({ x: 420, w: 120 }); }
    else g.solids.push({ x: L, y: GY, w: R - L, h: 200, kind: 'floor' });
    if (!def.edges) { g.solids.push({ x: -60, y: -400, w: 60, h: 1200, kind: 'wall' }); g.solids.push({ x: W, y: -400, w: 60, h: 1200, kind: 'wall' }); }
    (def.plats || []).forEach(([x, y, w]) => g.solids.push({ x, y, w, h: 14, kind: 'plat' }));
    g.solids.push({ x: -100, y: -300, w: W + 200, h: 300 + CEIL, kind: 'ceil' });
    (def.weapons || []).forEach(([k, x]) => { if (k === 'stapler' && !save.beat.stapler) k = 'pistol'; g.pickups.push({ kind: k, x, y: GY - 30, bob: Math.random() * 6 }); });
    (def.props || []).forEach((k, i) => spawnProp(g, k, def.edges ? 250 + i * 460 : 120 + i * 700, GY));
    return g;
  }
  function newPlayer(x) {
    return { x, y: GY - PH - 200, w: PW, h: PH, vx: 0, vy: 0, onGround: false, coyote: 0, buffer: 0, jumps: 0, facing: 1, anim: 0, squash: 1, pose: 'idle', inv: 0, dash: 0, dashCd: 0, runT: 0,
      atk: null, atkCd: 0, combo: 0, comboWin: 0, queued: 0, pound: false, yoyo: { state: 'ready', x: 0, y: 0, vx: 0, vy: 0, d: 0, hit: new Set() }, hp: 100, max: 100, weapon: null, held: null,
      blockT: 9, counter: 0, grabbedBy: null, mash: 0, pinned: 0, gs: 1, throwT: 0, grabT: 0, drawT: 0, lastDraw: null, poseT: 0, slow: 0 };
  }
  function spawnProp(g, kind, x, groundY) {
    const d = kind === 'book' ? { w: 36, h: 16 } : { w: 18, h: 24 };
    g.props.push({ kind, x: x - d.w / 2, y: groundY - d.h, w: d.w, h: d.h, vx: 0, vy: 0, onGround: false, held: false, thrown: false, hit: new Set(), dead: false });
  }
  function spawnEnemy(g, type, x, y) {
    const f = FOES[type], e = { type, f, x: x - f.w / 2, y: y == null ? -60 : y - f.h, w: f.w, h: f.h, vx: 0, vy: 0, hp: f.hp, max: f.hp, dir: x < W / 2 ? 1 : -1, st: 'walk', t: Math.random() * 3, at: 0, cd: .6 + Math.random() * .8, hurt: 0, stun: 0, alive: true, onGround: false, held: false, thrown: false, hit: new Set(), flashT: 0, fuse: 0, spawnT: .35 };
    g.enemies.push(e); return e;
  }
  function makeBoss(g, kind, hpMul = 1) {
    const B = BOSSES[kind];
    const mk = (x, extra) => {
      const b = Object.assign({ boss: true, kind, f: { name: B.name, dmg: 14 }, x: x - B.w / 2, y: B.fly ? 120 : GY - B.h - 260, w: B.w, h: B.h, vx: 0, vy: 0, hp: Math.round(B.hp * hpMul), max: Math.round(B.hp * hpMul), dir: -1, st: 'intro', t: 0, at: 0, cd: 1, hurt: 0, stun: 0, alive: true, onGround: false, flashT: 0, hit: new Set(), spawnT: 0, rage: 0, phase: 1 }, extra || {});
      g.enemies.push(b); g.bossList.push(b); return b;
    };
    if (kind === 'twins') { mk(W * .7, { twin: 0, name: 'INKY' }); mk(W * .85, { twin: 1, name: 'REDD' }); }
    else mk(kind === 'highlighter' || kind === 'editor' ? W * .7 : W * .72);
    g.bossName = B.name; g.bossTip = B.tip;
  }
  // which mode each game is: story stage, endless arena, daily riot or boss rush
  function startRun(kind, arg) { transition = 1; transitionTo = () => loadRun(kind, arg); SFX.select(); }
  function loadRun(kind, arg) {
    window.ytrack && ytrack(kind === 'story' ? 'stage-' + (arg + 1) : kind);
    let g;
    if (kind === 'story') {
      const def = STAGES[arg], wi = Math.floor(arg / 4);
      g = buildArena(def, wi, 1000 + arg * 7919); g.si = arg;
      g.waveList = (def.waves || []).map(parseWave);
      if (def.boss) g.bossKind = def.boss;
    } else if (kind === 'arena') {
      g = buildArena({ plats: P1, props: ['book', 'inkpot'], weapons: [['spear', 160]] }, 0, (Math.random() * 1e9) | 0); g.endless = true; g.waveList = [];
    } else if (kind === 'daily') {
      const n = dailyNum(), r = rngFrom(n * 104729 + 7), layouts = [{ plats: P1 }, { shred: true }, { edges: true, plats: P2 }, { shred: true, plats: P3 }, { edges: true, shred: true }];
      const def = Object.assign({ props: ['book', 'inkpot', 'book'], weapons: [[pick(r, ['spear', 'sword', 'pistol', 'shield']), 480]] }, layouts[(n - 1) % layouts.length]);
      g = buildArena(def, (n - 1) % 5, n * 104729 + 7); g.daily = n; g.endless = true; g.waveList = []; g.timeLeft = 90; g.dailySeed = rngFrom(n * 31337);
    } else {
      g = buildArena({ plats: P1 }, 0, 77); g.rush = 0; g.rushT = 0; g.bossKind = BOSS_ORDER[0]; g.waveList = [];
      g.solids = g.solids.filter((s) => s.kind !== 'plat');
    }
    g.kind = kind;
    g.p = newPlayer(W * .25); g.p.y = GY - PH;
    game = g; mode = 'play'; menuSel = 0;
    if (g.bossKind) beginBoss(g, g.bossKind, kind === 'rush' ? .8 : 1);
    else nextWave(g);
    playMusic(g.world.tune);
  }
  function beginBoss(g, kind, mul) {
    const wi = BOSS_ORDER.indexOf(kind);
    if (g.kind === 'rush') {
      g.world = WORLDS[wi]; g.wi = wi; const def = { tiles: kind === 'eraser', plats: kind === 'highlighter' ? P3 : kind === 'twins' || kind === 'editor' ? P1 : null };
      const fresh = buildArena(def, wi, 99 + wi); g.solids = fresh.solids; g.shreds = fresh.shreds; g.edges = false; g.ink = []; g.shots = []; g.puddles = [];
      playMusic(WORLDS[wi].tune);
    }
    g.bossList = []; makeBoss(g, kind, mul);
    g.banner = { title: BOSSES[kind].name, sub: BOSSES[kind].tip, t: 3.2 };
    SFX.bell();
  }
  function nextWave(g) {
    g.waveI++;
    let list;
    if (g.endless) list = genWave(g, g.waveI);
    else list = g.waveList[g.waveI];
    if (!list) return false;
    if (list === 'boss') return true;
    const n = list.length;
    list.forEach((t, i) => {
      const fromLeft = g.edges ? g.rng() < .5 : i % 2 === 0;
      const x = g.edges ? 140 + g.rng() * (W - 280) : fromLeft ? 40 + g.rng() * 60 : W - 40 - g.rng() * 60;
      g.spawnQ.push({ type: t, x, t: .35 + i * .28 });
    });
    if (!g.daily) g.banner = { title: g.endless ? `WAVE ${g.waveI + 1}` : `WAVE ${g.waveI + 1} / ${g.waveList.length}`, sub: n > 6 ? 'RIOT INCOMING' : '', t: 1.4 };
    return true;
  }
  function genWave(g, n) {
    const r = g.daily ? g.dailySeed : g.rng;
    if (g.kind === 'arena' && n > 0 && n % 8 === 7) { makeBoss(g, BOSS_ORDER[Math.floor(n / 8) % 5], .6 + n * .02); g.banner = { title: `BOSS WAVE: ${g.bossName}`, sub: g.bossTip, t: 2.6 }; return 'boss'; }
    let budget = 3 + n * 1.7;
    const pool = [['scribble', 1, 0], ['bomber', 1.6, 1], ['sniper', 2, 2], ['knight', 2.5, 2], ['brute', 4, 3]].filter((k) => n >= k[2]);
    const out = [];
    while (budget > 0.9 && out.length < 12) { const k = pick(r, pool); if (k[1] > budget + .5) { if (budget < 1.5) break; continue; } out.push(k[0]); budget -= k[1]; }
    return out.length ? out : ['scribble', 'scribble'];
  }

  // ---------------- Effects ----------------
  function sparks(g, x, y, c, n, sp = 260) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (.3 + Math.random()); g.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: .35 + Math.random() * .25, c, s: 2 + Math.random() * 3 }); } }
  function splat(g, x, y, n, dir = 0, red = .25) {
    red *= .55;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 360; g.particles.push({ blob: true, x, y, vx: Math.cos(a) * v + dir * 180, vy: Math.sin(a) * v - 160, life: .5 + Math.random() * .5, c: Math.random() < red ? '#c8141c' : '#111', s: 3 + Math.random() * 5 }); }
    if (g.decals.length > 70) g.decals.shift();
    g.decals.push({ x: x + dir * 30 + (Math.random() - .5) * 40, y: GY + 2, r: 6 + Math.random() * 16 * Math.min(1, n / 10), red: Math.random() < red, seed: Math.random() * 99 });
  }
  function floatText(g, x, y, s, c = '#111', size = 22) { g.texts.push({ x, y, s, c, life: .9, size }); }
  function addStyle(g, move, pts) {
    const rep = g.recent.filter((m) => m === move).length, mult = rep === 0 ? 1.25 : 1 / (1 + rep * .7);
    g.style = Math.min(1500, g.style + pts * mult * (g.oc > 0 ? 1.4 : 1)); g.styleT = 0;
    g.recent.push(move); if (g.recent.length > 6) g.recent.shift();
    const r = rankOf(g.style);
    if (r > g.rankI) { g.rankPop = .5; if (r >= 3) SFX.rank(); }
    g.rankI = r; g.bestRank = Math.max(g.bestRank, r);
  }
  function addRage(g, n) { if (g.oc > 0) return; const was = g.rage; g.rage = Math.min(100, g.rage + n); if (was < 100 && g.rage >= 100) { floatText(g, cx(g.p), g.p.y - 30, 'RAGE READY', '#c8141c', 24); tone(880, .2, 'square', .06); } }
  function explode(g, x, y, r, dmgP, dmgE, by) {
    SFX.boom(); g.shake = Math.max(g.shake, 16); g.flash = .12; g.flashC = '#fff';
    splat(g, x, y, 26, 0, .35); g.waves.push({ ring: true, x, y, r: 10, max: r, life: .4 });
    addPuddle(g, x, 150);
    const p = g.p;
    if (dmgP && Math.hypot(cx(p) - x, cy(p) - y) < r + 10) hurtPlayer(g, dmgP, x, { blast: true });
    g.enemies.forEach((e) => { if (e.alive && e !== by && !e.held && Math.hypot(cx(e) - x, cy(e) - y) < r + e.w / 2) hitEnemy(g, e, e.boss ? dmgE * .6 : dmgE, 520, Math.sign(cx(e) - x) || 1, 'blast'); });
    g.props.forEach((o) => { if (!o.dead && !o.held && Math.hypot(cx(o) - x, cy(o) - y) < r) { o.vx = Math.sign(cx(o) - x) * 500; o.vy = -500; } });
  }
  function addPuddle(g, x, w) { if (!g.solids.some((s) => s.kind === 'floor' && !s.off && x > s.x && x < s.x + s.w)) return; g.puddles.push({ x: x - w / 2, w, life: 6 }); if (g.puddles.length > 6) g.puddles.shift(); }
  const inPuddle = (g, o) => o.onGround && g.puddles.some((d) => cx(o) > d.x && cx(o) < d.x + d.w && o.y + o.h > GY - 6);

  // ---------------- Combat ----------------
  const ATTACKS = {
    jab: { dur: .19, act: [.04, .12], dmg: 1, kb: 170, pose: 'jab', box: [4, 14, 40, 22] },
    cross: { dur: .21, act: [.05, .13], dmg: 1.5, kb: 230, pose: 'cross', box: [4, 14, 44, 22] },
    kick: { dur: .32, act: [.08, .2], dmg: 2.5, kb: 520, pose: 'kick', box: [4, 22, 52, 30], launch: true },
    air: { dur: .34, act: [.03, .26], dmg: 2, kb: 320, pose: 'airkick', box: [0, 24, 46, 34] },
    pound: { dur: 9, act: [0, 9], dmg: 2, kb: 300, pose: 'pound', box: [-14, 40, 28, 24] },
    finisher: { dur: .4, act: [.08, .24], dmg: 8, kb: 950, pose: 'kick', box: [0, 6, 74, 46], launch: true },
    stab: { dur: .26, act: [.06, .16], dmg: 2.5, kb: 300, pose: 'stab', box: [4, 16, 96, 16] },
    swing: { dur: .3, act: [.06, .18], dmg: 3, kb: 420, pose: 'swing', box: [-26, -8, 110, 72] },
    bash: { dur: .3, act: [.05, .16], dmg: 2, kb: 680, pose: 'cross', box: [2, 8, 42, 44] }
  };
  function attackBox(p) {
    const a = ATTACKS[p.atk.name], [ox, oy, w, h] = a.box, mid = cx(p), top = p.gs < 0 ? p.y + p.h - oy - h : p.y + oy;
    if (p.atk.name === 'pound') return { x: mid + ox, y: p.gs < 0 ? p.y - 20 : p.y + oy, w, h };
    return { x: p.facing > 0 ? mid + ox : mid - ox - w, y: top, w, h };
  }
  function startAttack(g) {
    const p = g.p;
    if (p.atk || p.atkCd > 0) { if (p.atk && p.atk.name !== 'pound') p.queued = .2; return; }
    const air = !p.onGround;
    let name;
    if (p.counter > 0) { name = 'finisher'; p.counter = 0; }
    else if (air && input.down) { name = 'pound'; p.vy = 1000 * p.gs; p.pound = true; }
    else if (p.weapon && (p.weapon.kind === 'pistol' || p.weapon.kind === 'stapler')) { fireWeapon(g); return; }
    else if (p.weapon && !air) { name = { spear: 'stab', sword: 'swing', shield: 'bash' }[p.weapon.kind]; useWeapon(g); }
    else if (air) name = 'air';
    else { name = ['jab', 'cross', 'kick'][p.combo % 3]; p.combo++; }
    p.atk = { name, t: 0, hit: new Set() }; p.comboWin = .45; SFX.swish();
    if (name === 'kick' || name === 'finisher') p.vx += p.facing * 160;
    if (name === 'finisher') { g.slowmo = .5; g.zoom = .6; g.zoomX = cx(p) + p.facing * 40; g.zoomY = cy(p); floatText(g, cx(p), p.y - 30, 'COUNTER!', '#c8141c', 28); }
  }
  function useWeapon(g) { const w = g.p.weapon; if (!w) return; w.uses--; if (w.uses <= 0) { floatText(g, cx(g.p), g.p.y - 20, `${WEAPONS[w.kind].name} BROKE`, '#555', 16); sparks(g, cx(g.p), cy(g.p), '#111', 10); g.p.weapon = null; } }
  function fireWeapon(g) {
    const p = g.p, w = p.weapon, sl = w.kind === 'stapler';
    p.atkCd = sl ? .34 : .2; p.throwT = .15; SFX.shoot();
    const n = sl ? 3 : 1;
    for (let i = 0; i < n; i++) g.shots.push({ mine: true, kind: sl ? 'staple' : 'ink', x: cx(p) + p.facing * 20, y: p.gs < 0 ? p.y + p.h - 26 : p.y + 26, vx: p.facing * (sl ? 900 : 1100), vy: sl ? (i - 1) * 90 : 0, r: sl ? 7 : 6, dmg: sl ? 2 : 2, life: .9, delay: i * .05 });
    p.vx -= p.facing * 60; useWeapon(g);
  }
  // Hit an enemy (or a boss). Returns true when the hit landed.
  function hitEnemy(g, e, dmg, kb, dir, src, move) {
    if (!e.alive || e.spawnT > 0) return false;
    const p = g.p;
    if (e.boss && e.inv > 0) return false;
    // Ruler Knights block anything from the front that is not a throw, a blast, a pound or a finisher
    if (e.type === 'knight' && e.stun <= 0 && e.hurt <= 0 && !e.held && !e.thrown && ['melee', 'yoyo', 'shot'].includes(src) && move !== 'finisher' && Math.sign(dir) === -e.dir && e.st !== 'rec') {
      SFX.block(); sparks(g, e.dir > 0 ? e.x + e.w : e.x, e.y + 20, '#555', 8); floatText(g, cx(e), e.y - 12, 'BLOCKED', '#555', 16);
      if (src === 'melee') { p.vx = -dir * 260; g.hitstop = .04; }
      e.guardHits = (e.guardHits || 0) + 1; if (e.guardHits >= 4) { e.guardHits = 0; e.stun = 1; floatText(g, cx(e), e.y - 28, 'GUARD BROKEN', '#c8141c', 18); }
      return false;
    }
    let d = dmg * (g.oc > 0 ? 1.5 : 1);
    if (e.boss && e.kind === 'twins') { const o = g.bossList.find((b) => b !== e && b.alive); if (o) { o.rage = 3; } }
    e.hp -= d; e.flashT = .1; e.hurt = e.boss ? 0 : Math.max(e.hurt, .22 + Math.min(.3, dmg * .04));
    if (!e.boss || e.stagger) { e.vx = dir * kb * (e.type === 'brute' ? .45 : 1); if (kb > 380 || move === 'kick') e.vy = -kb * .5; if (e.st !== 'grabbing') e.st = 'walk'; }
    if (e.type === 'brute' && e.st === 'grabbing') { e.st = 'walk'; releasePlayer(g); }
    const heavy = d >= 2.5;
    g.hitstop = Math.max(g.hitstop, heavy ? .085 : .045); g.shake = Math.max(g.shake, heavy ? 9 : 4);
    heavy ? SFX.heavy() : SFX.hit();
    splat(g, cx(e) + dir * 6, cy(e), heavy ? 10 : 5, dir, .3);
    g.hits++; g.comboT = 1.6;
    addStyle(g, move || src, { jab: 8, cross: 10, kick: 16, air: 15, pound: 22, finisher: 70, stab: 14, swing: 16, bash: 16, yoyo: 12, throw: 40, slash: 26, spike: 30, blast: 24, shot: 9, chain: 30, prop: 30 }[move || src] || 10);
    addRage(g, d * 3.2 + 1);
    if (e.hp <= 0) killEnemy(g, e, src === 'throw' ? 'thrown' : move === 'finisher' ? 'finisher' : 'ko', dir);
    if (g.oc > 0 && e.hp <= 0 && src !== 'chain') chainNext(g, e);
    return true;
  }
  function chainNext(g, from) {
    let best = null, bd = 380;
    g.enemies.forEach((o) => { if (o.alive && o !== from && !o.held && o.spawnT <= 0) { const d = Math.hypot(cx(o) - cx(from), cy(o) - cy(from)); if (d < bd) { bd = d; best = o; } } });
    if (best) { g.chains.push({ x0: cx(from), y0: cy(from), x1: cx(best), y1: cy(best), life: .3 }); setTimeoutGame(g, .07, () => hitEnemy(g, best, 3, 380, Math.sign(cx(best) - cx(from)) || 1, 'chain', 'chain')); }
  }
  function setTimeoutGame(g, t, f) { (g.timers = g.timers || []).push({ t, f }); }
  function killEnemy(g, e, how, dir) {
    if (!e.alive) return;
    const p = g.p;
    if (e.boss) {
      e.alive = false; e.dead = true; e.deadT = 0; g.kos++;
      g.slowmo = 1.2; g.zoom = 1; g.zoomX = cx(e); g.zoomY = cy(e); g.flash = .3; g.flashC = '#c8141c'; SFX.ko(); SFX.boom();
      splat(g, cx(e), cy(e), 50, 0, .5); addStyle(g, 'bosskill', 300);
      floatText(g, cx(e), e.y - 30, `${e.name || BOSSES[e.kind].name} DOWN!`, '#c8141c', 30);
      if (e.kind === 'twins') { const o = g.bossList.find((b) => b.alive); if (o) { o.rage = 999; g.banner = { title: `${o.name} IS FURIOUS`, sub: '', t: 1.6 }; } }
      return;
    }
    e.alive = false; g.kos++; save.kos = (save.kos || 0) + 1;
    if (p.held === e) p.held = null;
    SFX.ko(); g.shake = Math.max(g.shake, 10);
    splat(g, cx(e), cy(e), 18, dir || 0, .4);
    g.particles.push({ corpse: true, type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, vx: (dir || 1) * 380, vy: -520, rot: 0, vr: (dir || 1) * 14, life: 1.1, dir: e.dir });
    const word = how === 'shred' ? 'SHREDDED!' : how === 'page' ? 'OFF THE PAGE!' : how === 'finisher' ? 'DESTROYED!' : how === 'thrown' ? 'TOSSED!' : g.oc > 0 ? 'OVERKILL!' : pick(g.rng, ['KO!', 'INKED!', 'SMASHED!', 'ERASED!', 'K.O.!']);
    floatText(g, cx(e), e.y - 18, word, how === 'shred' || how === 'page' ? '#c8141c' : '#111', how === 'ko' ? 22 : 26);
    addStyle(g, 'ko-' + how, how === 'shred' ? 100 : how === 'page' ? 80 : 30);
    addRage(g, 6);
    if (e.type === 'bomber') setTimeoutGame(g, .15, () => explode(g, cx(e), cy(e), 95, 14, 6, e));
    const left = g.enemies.filter((o) => o.alive).length + g.spawnQ.length;
    if (left === 0 && !g.bossList.some((b) => b.alive)) { g.slowmo = .9; g.zoom = .8; g.zoomX = cx(e); g.zoomY = cy(e); }
    if (g.rng() < .07 && g.pickups.length < 3) { const ks = ['spear', 'sword', 'pistol', 'shield']; if (save.beat.stapler) ks.push('stapler'); g.pickups.push({ kind: pick(g.rng, ks), x: clamp(cx(e), 120, W - 120), y: GY - 30, bob: 0 }); }
    if (g.rng() < .12) g.pickups.push({ kind: 'heal', x: clamp(cx(e), 60, W - 60), y: GY - 26, bob: 0 });
  }
  // Damage the player. Blocking soaks most of it; blocking at the last moment is a perfect parry.
  function hurtPlayer(g, dmg, fromX, o = {}) {
    const p = g.p;
    if (g.failed || g.won || p.inv > 0 || p.dash > 0) return 'none';
    const facingIt = Math.sign(fromX - cx(p)) === p.facing || Math.abs(fromX - cx(p)) < 8;
    const shield = p.weapon && p.weapon.kind === 'shield';
    if (input.block && facingIt && !o.unblockable && !p.grabbedBy) {
      if (p.blockT < (shield ? PARRY_WIN * 2 : PARRY_WIN)) {
        SFX.parry(); g.hitstop = .28; g.flash = .18; g.flashC = '#fff'; g.slowmo = .5; p.counter = 1.5; p.inv = .35;
        floatText(g, cx(p), p.y - 26, 'PERFECT PARRY!', '#c8141c', 26); sparks(g, cx(p) + p.facing * 16, p.y + 24, '#c8141c', 18, 420);
        addStyle(g, 'parry', 90); addRage(g, 18);
        if (o.src && o.src.alive !== undefined && !o.src.boss) { o.src.stun = 1.5; o.src.st = 'walk'; o.src.vx = p.facing * 260; }
        if (o.src && o.src.boss) { o.src.stun = .9; }
        return 'parry';
      }
      SFX.block(); p.hp -= dmg * (shield ? 0 : .15); p.vx = -p.facing * 240; g.shake = Math.max(g.shake, 4); sparks(g, cx(p) + p.facing * 14, p.y + 24, '#777', 6);
      if (shield) useWeapon(g);
      if (p.hp <= 0) playerDie(g);
      return 'block';
    }
    p.hp -= dmg; g.dmgTaken += dmg; p.inv = .7; g.flash = .15; g.flashC = '#c8141c'; g.shake = Math.max(g.shake, 12); g.hitstop = .07;
    SFX.hurt(); splat(g, cx(p), cy(p), 10, -Math.sign(fromX - cx(p)), .6);
    p.vx = -Math.sign(fromX - cx(p) || 1) * 330; p.vy = -300 * p.gs; p.atk = null; p.pound = false;
    if (p.held && !p.held.kind) dropHeld(g);
    g.style = Math.max(0, g.style - 220); g.rankI = rankOf(g.style); g.hits = 0;
    addRage(g, dmg * 1.2);
    if (p.hp <= 0) playerDie(g);
    return 'hit';
  }
  function playerDie(g) { const p = g.p; p.hp = 0; if (g.failed) return; window.ytrack && ytrack(g.kind === 'story' ? 'died-stage-' + (g.si + 1) : 'died-' + g.kind); g.failed = true; g.failT = 0; SFX.death(); splat(g, cx(p), cy(p), 30, 0, .6); g.slowmo = 1; releasePlayer(g); }
  function releasePlayer(g) { const p = g.p; if (p.grabbedBy) { p.grabbedBy.st = 'rec'; p.grabbedBy.at = 0; p.grabbedBy.cd = 1.4; } p.grabbedBy = null; p.mash = 0; }
  function throwYoyo(g) {
    const p = g.p, yo = p.yoyo; if (yo.state !== 'ready') return;
    let tx = p.facing, ty = 0, best = 440;
    g.enemies.forEach((e) => { if (!e.alive || e.spawnT > 0) return; const dx = cx(e) - cx(p), dy = cy(e) - (p.y + 26), d = Math.hypot(dx, dy); if (d < best && Math.sign(dx) === p.facing && Math.abs(dy) < Math.abs(dx) * 1.2 + 40) { best = d; tx = dx / d; ty = dy / d; } });
    yo.state = 'out'; yo.x = cx(p) + p.facing * 12; yo.y = p.y + 30; yo.vx = tx * 1100; yo.vy = ty * 1100; yo.d = 0; yo.hit = new Set(); SFX.throw(); p.throwT = .15;
  }
  // Grab the nearest thing in front (enemy, prop, staple, low-HP boss) or throw what you hold.
  function tryGrab(g) {
    const p = g.p;
    if (p.held) { throwHeld(g); return; }
    const reach = { x: p.facing > 0 ? cx(p) - 6 : cx(p) - 60, y: p.y - 10, w: 66, h: p.h + 20 };
    let target = null;
    for (const e of g.enemies) {
      if (!e.alive || e.held || e.spawnT > 0 || !overlapR(reach, e)) continue;
      if (e.boss && e.hp > e.max * .3) { floatText(g, cx(e), e.y - 10, 'TOO HEAVY (wear it down)', '#555', 14); continue; }
      if (e.boss && BOSSES[e.kind].fly && !e.onGround) continue;
      target = e; break;
    }
    if (!target) target = g.props.find((o) => !o.dead && !o.held && overlapR(reach, o));
    if (target) {
      p.held = target; target.held = true; target.thrown = false; target.heldT = 0; if (target.st === 'grabbing') releasePlayer(g);
      if (target.boss) { target.st = 'held'; target.stagger = true; }
      SFX.grab(); p.grabT = .2; floatText(g, cx(target), target.y - 14, 'GRAB!', '#111', 16); addStyle(g, 'grab', 8);
      return;
    }
    if (p.weapon) { // no target: throw your weapon
      const w = p.weapon; p.weapon = null;
      g.shots.push({ mine: true, kind: 'weapon', wk: w.kind, x: cx(p), y: p.y + 24, vx: p.facing * 950, vy: -60, r: 14, dmg: 4, life: 1, spin: 0 });
      SFX.throw(); p.throwT = .2; return;
    }
    p.grabT = .2;
  }
  function throwHeld(g) {
    const p = g.p, e = p.held; if (!e) return; p.held = null; e.held = false; e.thrown = true; e.thrownT = 0; e.hit = new Set();
    const up = input.down ? 0 : 1;
    e.vx = p.facing * (e.boss ? 700 : 820); e.vy = -(e.boss ? 300 : 260) * up * p.gs; e.x = cx(p) + p.facing * 10 - e.w / 2; e.y = p.y - e.h * .4;
    p.throwT = .25; SFX.throw(); g.shake = Math.max(g.shake, 5);
    if (!e.kind || e.boss) addStyle(g, 'throw', 20);
  }
  function dropHeld(g) { const p = g.p, e = p.held; if (!e) return; p.held = null; e.held = false; e.thrown = false; e.vx = -p.facing * 150; e.vy = -200; if (e.boss) e.st = 'walk'; }
  // Draw-to-kill ink: still = wall, running = slash, in the air = spike, draw twice fast = ramp.
  function drawInk(g) {
    const p = g.p, now = g.time;
    if (p.lastDraw && now - p.lastDraw.t < .35 && p.lastDraw.o.kind === 'wall' && p.lastDraw.o.life > 0 && g.inkM >= 5) { // second tap: turn the wall into a ramp
      const w = p.lastDraw.o; w.life = 0; g.inkM += 10;
      const x0 = p.facing > 0 ? cx(p) + 10 : cx(p) - 230;
      const r = { kind: 'ramp', x0, x1: x0 + 220, y0: p.facing > 0 ? GY - 4 : GY - 150, y1: p.facing > 0 ? GY - 150 : GY - 4, life: 6, grow: 0, dir: p.facing };
      g.ink.push(r); p.lastDraw = null; SFX.draw(); g.inkM -= 25; addStyle(g, 'ramp', 6); return;
    }
    const kind = !p.onGround ? 'spike' : Math.abs(p.vx) > 120 ? 'slash' : 'wall';
    const cost = { wall: 25, slash: 30, spike: 35 }[kind];
    if (g.inkM < cost) { floatText(g, cx(p), p.y - 16, 'OUT OF INK', '#555', 15); tone(150, .1, 'square', .05); return; }
    g.inkM -= cost; SFX.draw(); p.drawT = .18;
    if (kind === 'wall') {
      const x = p.facing > 0 ? cx(p) + 26 : cx(p) - 26 - 14, base = p.gs < 0 ? p.y : p.y + p.h, top = p.gs < 0 ? base : base - 96;
      const o = { kind: 'wall', x, y: top, w: 14, h: 96, life: 4.5, grow: 0, hp: 6 }; g.ink.push(o); g.solids.push(Object.assign(o, { solid: true })); p.lastDraw = { t: now, o };
    } else if (kind === 'slash') {
      const y = p.y + (p.gs < 0 ? p.h - 26 : 26), x0 = cx(p), x1 = clamp(x0 + p.facing * 320, 0, W);
      g.ink.push({ kind: 'slash', x0, x1, y, life: .45, grow: 0 });
      const box = { x: Math.min(x0, x1), y: y - 34, w: Math.abs(x1 - x0), h: 68 };
      g.enemies.forEach((e) => { if (e.alive && overlapR(box, e)) hitEnemy(g, e, 3, 420, p.facing, 'slash', 'slash'); });
      g.shots.forEach((s) => { if (!s.mine && overlapR(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) { s.life = 0; sparks(g, s.x, s.y, '#111', 6); } });
      p.vx = p.facing * 620; p.inv = Math.max(p.inv, .18); g.hitstop = .03;
    } else {
      const x = cx(p); g.ink.push({ kind: 'spike', x, y0: p.y + p.h, y1: GY, life: .7, grow: 0, hitDone: false });
      p.vy = -380 * p.gs;
    }
  }
  function startOverclock(g) {
    if (g.rage < 100 || g.oc > 0) return;
    g.rage = 0; g.oc = 6; SFX.rage(); g.flash = .3; g.flashC = '#c8141c'; g.shake = 18; g.hitstop = .2;
    g.banner = { title: 'OVERCLOCK', sub: 'every kill chains to the next one', t: 1.2, red: true };
    addStyle(g, 'overclock', 60);
  }

  // ---------------- Physics ----------------
  function moveBody(g, b, dt, plats = true, gs = 1) {
    b.onGround = false; b.hitWall = false;
    b.x += b.vx * dt;
    for (const s of g.solids) {
      if (s.off || s.kind === 'plat' || (s.solid && s.life <= 0)) continue;
      if (overlapR(b, s)) { if (b.vx > 0) b.x = s.x - b.w; else if (b.vx < 0) b.x = s.x + s.w; else continue; b.hitWall = true; b.wallS = s; }
    }
    const prevBottom = b.y + b.h, prevTop = b.y;
    b.y += b.vy * dt;
    for (const s of g.solids) {
      if (s.off || (s.solid && s.life <= 0)) continue;
      if (s.kind === 'plat') {
        if (!plats || gs < 0 || b.vy < 0 || b.dropT > 0) continue;
        if (prevBottom <= s.y + 2 && b.y + b.h >= s.y && b.x + b.w > s.x + 2 && b.x < s.x + s.w - 2) { b.y = s.y - b.h; b.vy = 0; b.onGround = true; }
        continue;
      }
      if (!overlapR(b, s)) continue;
      if (b.vy > 0 || prevBottom <= s.y + 1) { b.y = s.y - b.h; b.vy = 0; if (gs > 0) b.onGround = true; }
      else if (b.vy < 0 || prevTop >= s.y + s.h - 1) { b.y = s.y + s.h; b.vy = 0; if (gs < 0) b.onGround = true; }
    }
  }
  const floorAt = (g, x, y) => g.solids.some((s) => (s.kind === 'floor' || s.kind === 'plat') && !s.off && x >= s.x && x <= s.x + s.w && y >= s.y - 3 && y <= s.y + 10);
  const overShred = (g, x) => g.shreds.some((s) => x > s.x && x < s.x + s.w);
  function safeSpot(g) {
    const fl = g.solids.filter((s) => s.kind === 'floor' && !s.off && !s.warn).sort((a, b) => Math.abs(a.x + a.w / 2 - W / 2) - Math.abs(b.x + b.w / 2 - W / 2))[0];
    return fl ? clamp(W / 2, fl.x + 30, fl.x + fl.w - 30) : W / 2;
  }

  // ---------------- Player ----------------
  function updatePlayer(g, dt) {
    const p = g.p, yo = p.yoyo;
    p.inv = Math.max(0, p.inv - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.atkCd = Math.max(0, p.atkCd - dt); p.queued = Math.max(0, p.queued - dt);
    p.throwT = Math.max(0, p.throwT - dt); p.grabT = Math.max(0, p.grabT - dt); p.drawT = Math.max(0, p.drawT - dt); p.counter = Math.max(0, p.counter - dt); p.dropT = Math.max(0, (p.dropT || 0) - dt);
    p.comboWin = Math.max(0, p.comboWin - dt); if (p.comboWin <= 0 && !p.atk) p.combo = 0;
    p.blockT += dt; if (input.blockP) p.blockT = 0;
    p.gs = g.rules.gflip ? -1 : 1;
    // held by a Doodle Brute: mash any button to break free
    if (p.grabbedBy) {
      const e = p.grabbedBy;
      if (input.anyP) { p.mash += .12; e.shakeT = .1; tone(300 + p.mash * 400, .04, 'square', .04); }
      p.mash = Math.max(0, p.mash - dt * .12);
      p.x = cx(e) + e.dir * (e.w / 2 + 4) - p.w / 2; p.y = e.y + 4; p.vx = 0; p.vy = 0; p.pose = 'grabbed'; p.anim += dt * 12;
      if (p.mash >= 1) { e.stun = 1.4; e.st = 'walk'; e.vx = -e.dir * 200; releasePlayer(g); p.vx = e.dir * 400; p.vy = -400; p.inv = .6; floatText(g, cx(p), p.y - 20, 'BROKE FREE!', '#c8141c', 22); addStyle(g, 'escape', 50); SFX.heavy(); }
      return;
    }
    if (p.pinned > 0) {
      p.pinned -= dt + (input.anyP ? .1 : 0); p.vx = 0; p.vy = 0; p.pose = 'pinned';
      if (p.pinned <= 0) { floatText(g, cx(p), p.y - 16, 'UNSTAPLED', '#111', 16); sparks(g, cx(p), cy(p), '#888', 8); }
      return;
    }
    if (input.rageP) startOverclock(g);
    if (input.yoyoP) throwYoyo(g);
    if (input.drawP) drawInk(g);
    if (input.grabP) tryGrab(g);
    else if (input.atkP && p.held) throwHeld(g);
    else if (input.atkP) startAttack(g);
    else if (p.queued > 0 && !p.atk && p.atkCd <= 0) { p.queued = 0; startAttack(g); }
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0); if (g.rules.swap) dir = -dir;
    const blocking = input.block && !p.atk && !p.held && p.dash <= 0;
    if (dir && (!p.atk || p.atk.name === 'air')) p.facing = dir;
    if (input.dashP && p.dashCd <= 0 && !p.pound) {
      let d = input.dashP === 'facing' ? p.facing : input.dashP === 'left' ? -1 : 1; if (g.rules.swap && input.dashP !== 'facing') d = -d;
      p.facing = d; p.dash = DASH_T; p.dashCd = .45; p.inv = Math.max(p.inv, .16); SFX.swish(); p.atk = null;
    }
    const slow = inPuddle(g, p) && g.oc <= 0 ? .5 : 1;
    if (p.dash > 0) {
      p.dash -= dt; p.vx = p.facing * DASH_V; p.vy = 0;
      if (Math.random() < .7) g.particles.push({ ghost: true, x: p.x, y: p.y, facing: p.facing, life: .2, pose: 'dash', anim: p.anim, gs: p.gs });
    } else {
      if (dir && p.onGround) p.runT += dt; else if (!dir) p.runT = 0;
      const top = (p.runT > .5 ? SPRINT : RUN) * slow * (blocking && p.onGround ? 0 : 1);
      const atkSlow = p.atk && p.onGround && !['kick', 'finisher'].includes(p.atk.name) ? .2 : 1;
      const acc = (p.onGround ? ACC : AIR_ACC) * atkSlow;
      if (dir && !(blocking && p.onGround)) p.vx = clamp(p.vx + dir * acc * dt, -top, top);
      else { const f = (p.onGround ? FRIC : 1000) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
      if (p.onGround && Math.abs(p.vx) > Math.max(top, 1) && !p.atk) p.vx = Math.sign(p.vx) * Math.max(top, Math.abs(p.vx) - FRIC * dt);
      if (input.jumpP && input.down && p.onGround && g.solids.some((s) => s.kind === 'plat' && Math.abs(s.y - (p.y + p.h)) < 3 && cx(p) > s.x && cx(p) < s.x + s.w)) { p.dropT = .25; input.jumpP = false; }
      if (input.jumpP) p.buffer = BUFFER;
      p.buffer = Math.max(0, p.buffer - dt); p.coyote = p.onGround ? COYOTE : Math.max(0, p.coyote - dt);
      if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP_V * p.gs; p.buffer = 0; p.coyote = 0; p.jumps = 1; p.squash = .75; SFX.jump(); }
      else if (p.buffer > 0 && !p.onGround && p.jumps < 2) { p.vy = -JUMP_V * .9 * p.gs; p.buffer = 0; p.jumps = 2; p.flip = .35; tone(440, .1, 'square', .05, 0, 440); }
      if (!input.jump && p.vy * p.gs < -330 && p.jumps === 1) p.vy = -330 * p.gs;
      if (!p.pound) p.vy = clamp(p.vy + GRAV * p.gs * dt, -MAX_FALL, MAX_FALL);
    }
    const wasGround = p.onGround;
    moveBody(g, p, dt, true, p.gs);
    // drawn ramps are walkable slopes
    if (p.gs > 0 && !input.down) g.ink.forEach((r) => {
      if (r.kind !== 'ramp' || r.life <= 0) return; const c = cx(p); if (c < r.x0 || c > r.x1) return;
      const sy = r.y0 + (r.y1 - r.y0) * (c - r.x0) / (r.x1 - r.x0), feet = p.y + p.h;
      if (p.vy >= 0 && feet >= sy - 6 && feet <= sy + 26) { p.y = sy - p.h; p.vy = 0; p.onGround = true; }
    });
    if (p.onGround) {
      p.jumps = 0;
      if (!wasGround) p.squash = 1.2;
      if (p.pound) {
        p.pound = false; p.atk = null; g.shake = 14; SFX.heavy(); splat(g, cx(p), p.gs > 0 ? p.y + p.h : p.y, 8, 0, .1);
        g.waves.push({ ring: true, x: cx(p), y: p.gs > 0 ? p.y + p.h : p.y, r: 10, max: 120, life: .35 });
        g.enemies.forEach((e) => { if (e.alive && !e.held && Math.abs(cx(e) - cx(p)) < 120 && Math.abs((e.y + e.h) - (p.y + p.h)) < 70) hitEnemy(g, e, 3, 340, Math.sign(cx(e) - cx(p)) || 1, 'pound', 'pound'); });
      }
    }
    // off the page or into the shredder
    if (p.y > H + 60 && !g.failed) {
      const shred = overShred(g, cx(p));
      if (shred) { SFX.shred(); splat(g, cx(p), GY, 20, 0, .8); }
      p.inv = 0; p.dash = 0;
      const r = hurtPlayer(g, shred ? 22 : 15, cx(p), { unblockable: true });
      if (!g.failed) { floatText(g, W / 2, 200, shred ? 'SHREDDED!' : 'OFF THE PAGE!', '#c8141c', 30); p.x = safeSpot(g) - p.w / 2; p.y = CEIL + 10; p.vx = 0; p.vy = 0; p.inv = 1.4; }
      void r;
    }
    if (!g.edges) p.x = clamp(p.x, 0, W - p.w);
    // attacks
    if (p.atk) {
      const a = ATTACKS[p.atk.name]; p.atk.t += dt;
      if (p.atk.t >= a.act[0] && p.atk.t <= a.act[1]) {
        const box = attackBox(p);
        g.enemies.forEach((e) => { if (e.alive && !e.held && !p.atk.hit.has(e) && overlapR(box, e)) { p.atk.hit.add(e); hitEnemy(g, e, a.dmg, a.kb, p.facing, 'melee', p.atk.name); } });
        g.props.forEach((o) => { if (!o.dead && !o.held && !p.atk.hit.has(o) && overlapR(box, o)) { p.atk.hit.add(o); o.vx = p.facing * 520; o.vy = -300; o.thrown = true; o.thrownT = 0; o.hit = new Set(); SFX.hit(); } });
        g.shots.forEach((s) => { if (!s.mine && s.life > 0 && overlapR(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) { s.life = 0; sparks(g, s.x, s.y, '#111', 8); floatText(g, s.x, s.y - 10, 'SMASHED', '#111', 14); addStyle(g, 'smash', 14); if (s.kind === 'bigstaple') landStaple(g, s); } });
        g.ink.forEach((w) => { if (w.kind === 'wall' && w.life > 0 && p.atk.name !== 'pound' && overlapR(box, w) && !p.atk.hit.has(w)) { p.atk.hit.add(w); } });
      }
      if (p.atk && p.atk.name !== 'pound' && p.atk.t >= a.dur) { const n = p.atk.name; p.atk = null; p.atkCd = n === 'kick' || n === 'finisher' ? .16 : .03; if (n === 'kick') p.combo = 0; }
      if (p.atk && p.atk.name === 'air' && p.onGround) p.atk = null;
    }
    // pose
    p.squash += (1 - p.squash) * .2; p.flip = Math.max(0, (p.flip || 0) - dt);
    if (p.atk) p.pose = ATTACKS[p.atk.name].pose;
    else if (p.throwT > 0) p.pose = 'throw';
    else if (p.drawT > 0) p.pose = 'draw';
    else if (p.held) p.pose = Math.abs(p.vx) > 20 && p.onGround ? 'carryrun' : 'carry';
    else if (p.grabT > 0) p.pose = 'grab';
    else if (p.dash > 0) p.pose = 'dash';
    else if (blocking) p.pose = 'block';
    else if (!p.onGround) p.pose = p.vy * p.gs < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 20) p.pose = 'run'; else p.pose = 'idle';
    p.anim += dt * (p.pose === 'run' || p.pose === 'carryrun' ? Math.abs(p.vx) / 26 : 3);
    // yo-yo: hits and pulls enemies toward you
    const hand = { x: cx(p) + p.facing * 12, y: p.gs < 0 ? p.y + p.h - 30 : p.y + 30 };
    if (yo.state === 'out') {
      yo.x += yo.vx * dt; yo.y += yo.vy * dt; yo.d += 1100 * dt;
      const yb = { x: yo.x - 11, y: yo.y - 11, w: 22, h: 22 };
      g.enemies.forEach((e) => {
        if (!e.alive || e.held || yo.hit.has(e) || yo.state !== 'out' || !overlapR(yb, e)) return;
        yo.hit.add(e); const d = Math.sign(yo.vx) || p.facing;
        if (hitEnemy(g, e, 1, 0, d, 'yoyo', 'yoyo') && !e.boss && e.alive) { e.vx = -d * (e.type === 'brute' ? 260 : 520); e.vy = -260; e.hurt = .35; floatText(g, cx(e), e.y - 12, 'GET OVER HERE', '#111', 13); }
        yo.state = 'back';
      });
      g.props.forEach((o) => { if (!o.dead && !o.held && yo.state === 'out' && overlapR(yb, o)) { o.vx = -Math.sign(yo.vx) * 400; o.vy = -300; yo.state = 'back'; } });
      if (yo.d > 440 || g.solids.some((s) => (s.kind === 'wall' || s.kind === 'floor' || s.kind === 'ceil') && !s.off && overlapR(yb, s))) yo.state = 'back';
    } else if (yo.state === 'back') {
      const dx = hand.x - yo.x, dy = hand.y - yo.y, d = Math.hypot(dx, dy);
      if (d < 26) yo.state = 'ready'; else { yo.x += dx / d * 1300 * dt; yo.y += dy / d * 1300 * dt; }
    }
    if (yo.state === 'ready') { yo.x = hand.x; yo.y = hand.y + 6; }
    // pickups
    g.pickups = g.pickups.filter((k) => {
      k.bob += dt;
      if (Math.abs(k.x - cx(p)) > 26 || Math.abs(k.y - cy(p)) > 44) return true;
      if (k.kind === 'heal') { if (p.hp >= p.max) return true; p.hp = Math.min(p.max, p.hp + 25); SFX.pickup(); floatText(g, k.x, k.y - 20, '+25 INK', '#c8141c', 18); return false; }
      if (p.weapon && p.weapon.kind === k.kind) { p.weapon.uses = WEAPONS[k.kind].uses; SFX.pickup(); return false; }
      p.weapon = { kind: k.kind, uses: WEAPONS[k.kind].uses }; SFX.pickup(); floatText(g, k.x, k.y - 22, WEAPONS[k.kind].name, '#111', 18); return false;
    });
  }

  // ---------------- Held and thrown things (enemies, props, bosses) ----------------
  function updateCarried(g, o, dt) {
    const p = g.p;
    if (o.held) {
      o.heldT += dt; o.x = cx(p) - o.w / 2; o.y = p.gs < 0 ? p.y + p.h - 4 : p.y - o.h + 6; o.vx = 0; o.vy = 0;
      const lim = o.boss ? 1.6 : o.kind ? 99 : o.type === 'brute' ? 1.4 : 2.4;
      if (o.heldT > lim) { o.held = false; p.held = null; o.vx = -p.facing * 240; o.vy = -420; if (o.hurt !== undefined) o.hurt = .3; if (o.boss) { o.st = 'walk'; o.stagger = false; } floatText(g, cx(o), o.y - 10, 'escaped!', '#555', 15); }
      return;
    }
    o.thrownT += dt; o.vy = Math.min(1100, o.vy + GRAV * .6 * dt);
    const dir = Math.sign(o.vx) || 1;
    moveBody(g, o, dt, false);
    let impact = o.hitWall || (o.onGround && o.thrownT > .05) || o.thrownT > 1.8;
    const pad = { x: o.x - 6, y: o.y - 8, w: o.w + 12, h: o.h + 16 };
    const dmgTo = o.kind === 'staple' ? 8 : o.kind === 'book' ? 5 : o.kind === 'inkpot' ? 3 : o.boss ? 6 : 3;
    g.enemies.forEach((e) => {
      if (e === o || !e.alive || e.held || o.hit.has(e) || !overlapR(pad, e)) return;
      o.hit.add(e); hitEnemy(g, e, e.boss ? dmgTo : Math.max(dmgTo, 3), 540, dir, 'throw', o.kind ? 'prop' : 'throw');
      floatText(g, cx(e), e.y - 26, o.kind === 'staple' ? 'STAPLED!' : 'STRIKE!', '#c8141c', 20); g.hitstop = .08; impact = true;
    });
    if (o.y > H + 40) {
      const sh = overShred(g, cx(o));
      if (sh) { SFX.shred(); splat(g, cx(o), GY + 10, 24, 0, .7); g.shake = 16; }
      if (o.boss) { o.hp -= 12; o.flashT = .2; floatText(g, cx(o), 300, sh ? 'SHREDDED! -12' : 'OFF THE PAGE! -12', '#c8141c', 26); addStyle(g, 'bosshazard', 120); o.thrown = false; o.x = W / 2 - o.w / 2; o.y = CEIL + 10; o.vy = 0; o.st = 'walk'; o.stagger = false; o.stun = 1; if (o.hp <= 0) killEnemy(g, o, 'shred', dir); return; }
      if (o.kind) { o.dead = true; return; }
      killEnemy(g, o, sh ? 'shred' : 'page', dir); return;
    }
    if (impact) {
      o.thrown = false; g.shake = Math.max(g.shake, 8);
      if (o.kind) {
        if (o.kind === 'inkpot') { o.dead = true; splat(g, cx(o), cy(o), 16, 0, .2); addPuddle(g, cx(o), 130); SFX.splat(); g.enemies.forEach((e) => { if (e.alive && !e.held && Math.hypot(cx(e) - cx(o), cy(e) - cy(o)) < 80) hitEnemy(g, e, 2, 300, Math.sign(cx(e) - cx(o)) || 1, 'blast', 'prop'); }); }
        else if (o.kind === 'staple' && o.hit.size) o.dead = true;
        o.vx = 0; return;
      }
      if (o.type === 'bomber') { o.alive = false; g.kos++; floatText(g, cx(o), o.y - 20, 'INK BOMB!', '#c8141c', 22); addStyle(g, 'bombthrow', 70); explode(g, cx(o), cy(o), 110, 0, 8, o); return; }
      if (o.boss) { o.st = 'walk'; o.stagger = false; o.stun = .9; hitEnemy(g, o, 4, 0, -dir, 'throw', 'throw'); return; }
      o.hurt = 0; hitEnemy(g, o, 2, 160, -dir, 'throw', 'throw'); o.st = 'rec'; o.at = 0;
    }
  }
  function updateProps(g, dt) {
    g.props.forEach((o) => {
      if (o.dead) return;
      if (o.held || o.thrown) { updateCarried(g, o, dt); return; }
      o.vy = Math.min(1000, o.vy + GRAV * dt); o.vx *= Math.pow(.05, dt); moveBody(g, o, dt);
      if (o.y > H + 40) o.dead = true;
      if (o.kind === 'staple') { o.life = (o.life || 9) - dt; if (o.life <= 0) o.dead = true; }
    });
    g.props = g.props.filter((o) => !o.dead || o.held);
  }

  // ---------------- Enemies ----------------
  function enemyStrike(g, e, box, dmg) { const p = g.p; if (overlapR(box, p) && !e.struck) { const r = hurtPlayer(g, dmg, cx(e), { src: e }); if (r !== 'none') e.struck = true; return r; } return 'none'; }
  function updateEnemies(g, rdt) {
    const p = g.p, dt = rdt * (g.oc > 0 ? .45 : 1);
    g.bossList.forEach((b) => { if (b.dead) b.deadT += rdt; });
    g.enemies.forEach((e) => {
      if (!e.alive) return;
      e.flashT = Math.max(0, e.flashT - rdt);
      if (e.boss) { updateBoss(g, e, dt); return; }
      if (e.held || e.thrown) { updateCarried(g, e, dt); return; }
      const f = e.f;
      e.t += dt; e.at += dt; e.cd = Math.max(0, e.cd - dt); e.hurt = Math.max(0, e.hurt - dt); e.stun = Math.max(0, e.stun - dt); e.spawnT = Math.max(0, e.spawnT - dt);
      const ecx = cx(e), dx = cx(p) - ecx, adx = Math.abs(dx), dy = (p.y + p.h) - (e.y + e.h), face = Math.sign(dx) || 1;
      const spd = f.spd * (inPuddle(g, e) ? .45 : 1);
      e.vy = Math.min(1000, e.vy + GRAV * dt);
      if (e.hurt > 0 || e.spawnT > 0) e.vx *= Math.pow(.02, dt);
      else if (e.stun > 0) { e.vx *= Math.pow(.01, dt); if (e.st === 'grabbing') releasePlayer(g); e.st = 'walk'; e.fuse = e.type === 'bomber' ? e.fuse : 0; }
      else if (g.failed) e.vx = 0;
      else if (e.type === 'scribble') {
        if (e.st === 'walk') { e.dir = face; e.vx = e.dir * spd * (adx > 70 ? 1 : .25); if (e.onGround && g.rng() < dt * .8) e.vy = -380; if (adx < 120 && Math.abs(dy) < 70 && e.cd <= 0 && e.onGround) { e.st = 'wind'; e.at = 0; e.struck = false; } }
        else if (e.st === 'wind') { e.vx = 0; if (e.at > .24) { e.st = 'act'; e.at = 0; e.vy = -380; e.vx = e.dir * 520; tone(900, .06, 'square', .03, 0, 300); } }
        else if (e.st === 'act') { enemyStrike(g, e, e, f.dmg); if (e.onGround && e.at > .12) { e.st = 'rec'; e.at = 0; e.cd = .7 + g.rng() * .8; } }
        else { e.vx *= .8; if (e.at > .35) e.st = 'walk'; }
      } else if (e.type === 'brute') {
        if (e.st === 'walk') { e.dir = face; e.vx = adx > 60 ? e.dir * spd : 0; if (adx < 130 && Math.abs(dy) < 60 && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.struck = false; } }
        else if (e.st === 'wind') { e.vx = 0; if (e.at > .55) { e.st = 'act'; e.at = 0; tone(120, .2, 'sawtooth', .06, 0, 80); } }
        else if (e.st === 'act') {
          e.vx = e.dir * 360;
          const box = { x: e.dir > 0 ? e.x + e.w - 6 : e.x - 26, y: e.y + 10, w: 32, h: 50 };
          if (overlapR(box, p) && !e.struck && p.dash <= 0 && p.inv <= 0) {
            e.struck = true; const r = hurtPlayer(g, 5, ecx, { src: e });
            if (r === 'hit' && !g.failed) { p.grabbedBy = e; p.mash = 0; e.st = 'grabbing'; e.gt = 0; e.vx = 0; floatText(g, cx(p), p.y - 24, 'MASH TO ESCAPE!', '#c8141c', 20); }
            else if (r === 'block') { e.st = 'rec'; e.at = 0; e.cd = 1.2; e.vx = 0; }
          }
          if (e.st === 'act' && (e.at > .4 || e.hitWall)) { e.st = 'rec'; e.at = 0; e.cd = 1.4; }
        } else if (e.st === 'grabbing') {
          e.vx = 0; e.gt += dt; const before = Math.floor((e.gt - dt) / .7), now = Math.floor(e.gt / .7);
          if (now > before && e.gt < 2.4) { p.hp -= 4; g.dmgTaken += 4; SFX.hurt(); splat(g, cx(p), cy(p), 5, 0, .6); g.shake = 6; if (p.hp <= 0) playerDie(g); }
          if (e.gt > 2.4 && p.grabbedBy === e) { releasePlayer(g); p.vx = e.dir * 620; p.vy = -560; p.hp -= 10; g.dmgTaken += 10; p.inv = .8; SFX.heavy(); g.shake = 16; floatText(g, cx(p), p.y - 20, 'THROWN!', '#c8141c', 22); if (p.hp <= 0) playerDie(g); }
          if (p.grabbedBy !== e) { e.st = 'rec'; e.at = 0; e.cd = 1.6; }
        } else { e.vx = 0; if (e.at > .7) e.st = 'walk'; }
      } else if (e.type === 'knight') {
        if (e.st === 'walk') { e.dir = face; e.vx = adx > 64 ? e.dir * spd : 0; if (adx < 80 && Math.abs(dy) < 50 && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.struck = false; } }
        else if (e.st === 'wind') { e.vx = 0; e.dir = face; if (e.at > .42) { e.st = 'act'; e.at = 0; SFX.swish(); } }
        else if (e.st === 'act') { e.vx = e.dir * 80; enemyStrike(g, e, { x: e.dir > 0 ? e.x + e.w - 4 : e.x - 50, y: e.y + 6, w: 54, h: 40 }, f.dmg); if (e.at > .2) { e.st = 'rec'; e.at = 0; e.cd = 1.1; } }
        else { e.vx = 0; if (e.at > .8) e.st = 'walk'; }
      } else if (e.type === 'sniper') {
        if (e.st === 'walk') {
          e.dir = face; const want = adx < 240 ? -1 : adx > 470 ? 1 : 0; e.vx = want * e.dir * spd;
          if (adx < 620 && e.cd <= 0 && e.onGround) { e.st = 'wind'; e.at = 0; e.aimX = cx(p); e.aimY = cy(p); }
        } else if (e.st === 'wind') {
          e.vx = 0; e.dir = face; if (e.at < .6) { e.aimX = lerp(e.aimX, cx(p), .2); e.aimY = lerp(e.aimY, cy(p), .2); }
          if (e.at > .78) { const sx = ecx + e.dir * 14, sy = e.y + 18, ax = e.aimX - sx, ay = e.aimY - sy, d = Math.hypot(ax, ay) || 1; g.shots.push({ kind: 'graphite', x: sx, y: sy, vx: ax / d * 950, vy: ay / d * 950, r: 6, dmg: f.dmg, life: 2, src: e }); SFX.shoot(); e.st = 'rec'; e.at = 0; e.cd = 1.5 + g.rng() * 1; }
        } else { e.vx = 0; if (e.at > .5) e.st = 'walk'; }
      } else if (e.type === 'bomber') {
        if (e.fuse > 0) { e.vx = 0; e.fuse -= dt; if (e.fuse <= 0) { e.alive = false; explode(g, ecx, cy(e), 95, f.dmg, 6, e); return; } }
        else { e.dir = face; e.vx = e.dir * spd; if (adx < 70 && Math.abs(dy) < 50) { e.fuse = .9; tone(1200, .5, 'square', .04, 0, 400); } }
      }
      e.hitWall = false; moveBody(g, e, dt);
      if (e.hitWall && e.hurt <= 0 && e.st === 'walk') e.vy = e.onGround ? -560 : e.vy;
      if (e.onGround && e.hurt <= 0 && e.stun <= 0 && e.st !== 'act' && !g.failed) { const ahead = e.dir > 0 ? e.x + e.w + 4 : e.x - 4; if (!floorAt(g, ahead, e.y + e.h)) e.vx = 0; }
      if (e.y > H + 40) killEnemy(g, e, overShred(g, ecx) ? 'shred' : 'page', Math.sign(e.vx) || 1);
      if (overShred(g, ecx) && e.y + e.h > GY + 4 && e.alive) { SFX.shred(); splat(g, ecx, GY + 8, 20, 0, .7); killEnemy(g, e, 'shred', Math.sign(e.vx) || 1); }
    });
    g.enemies = g.enemies.filter((e) => e.alive || (e.boss && e.deadT < 3));
  }

  // ---------------- Bosses ----------------
  function bossTouch(g, b, dmg) { const p = g.p; if (b.stun > 0 || b.st === 'held' || b.st === 'intro') return; if (overlapR({ x: b.x + 8, y: b.y + 8, w: b.w - 16, h: b.h - 8 }, p) && p.dash <= 0) { const r = hurtPlayer(g, dmg, cx(b), { src: b }); if (r === 'hit') p.vx = Math.sign(cx(p) - cx(b)) * 420; } }
  function groundShock(g, x, dmg) { g.shake = Math.max(g.shake, 16); SFX.boom(); [-1, 1].forEach((d) => g.waves.push({ x, dir: d, life: 1.4, gy: GY, dmg })); splat(g, x, GY - 4, 10, 0, .1); }
  function updateBoss(g, b, dt) {
    const p = g.p;
    if (b.dead) return;
    if (b.held || b.thrown) { updateCarried(g, b, dt); return; }
    b.t += dt; b.at += dt; b.cd = Math.max(0, b.cd - dt); b.stun = Math.max(0, b.stun - dt); b.inv = Math.max(0, (b.inv || 0) - dt);
    if (b.rage > 0 && b.rage < 900) b.rage = Math.max(0, b.rage - dt);
    const ph2 = b.hp < b.max / 2, dx = cx(p) - cx(b), face = Math.sign(dx) || 1;
    const B = BOSSES[b.kind];
    if (b.st === 'intro') {
      if (B.fly) { b.y = lerp(b.y, 120, dt * 3); if (b.t > 1.4) { b.st = 'walk'; b.at = 0; } }
      else { b.vy = Math.min(1200, b.vy + GRAV * dt); moveBody(g, b, dt, false); if (b.onGround && b.t > .3 && !b.landed) { b.landed = true; groundShock(g, cx(b), 0); } if (b.t > 1.4) { b.st = 'walk'; b.at = 0; } }
      return;
    }
    if (b.stun > 0) { b.vx *= Math.pow(.02, dt); if (!B.fly || b.onGround) { b.vy = Math.min(1200, b.vy + GRAV * dt); moveBody(g, b, dt, false); } else { b.y = Math.min(b.y + 60 * dt, GY - b.h); } return; }
    if (g.failed) return;
    const fn = BOSS_AI[b.kind]; fn(g, b, dt, ph2, dx, face);
    if (!B.fly || b.grounded) {
      if (b.y > H + 40) { b.hp -= 8; b.flashT = .2; floatText(g, W / 2, 300, `${B.name} FELL! -8`, '#c8141c', 24); b.x = W / 2 - b.w / 2; b.y = CEIL + 10; b.vy = 0; if (b.hp <= 0) killEnemy(g, b, 'page', 1); }
      if (b.kind !== 'highlighter' && b.kind !== 'editor') b.x = clamp(b.x, 0, W - b.w);
    }
  }
  const BOSS_AI = {
    eraser(g, b, dt, ph2, dx, face) {
      const p = g.p, sp = ph2 ? 150 : 110;
      b.vy = Math.min(1200, b.vy + GRAV * dt);
      if (b.st === 'walk') { b.dir = face; b.vx = face * sp; if (b.at > (ph2 ? 1.2 : 1.8)) { const r = g.rng(); b.st = r < .38 ? 'cwind' : r < .66 ? 'jwind' : 'ewind'; b.at = 0; b.vx = 0; } }
      else if (b.st === 'cwind') { b.vx = 0; b.shakeT = .1; if (b.at > .55) { b.st = 'charge'; b.at = 0; b.struck = false; SFX.charge(); } }
      else if (b.st === 'charge') { b.vx = b.dir * (ph2 ? 720 : 620); if (Math.random() < .5) splat(g, b.dir > 0 ? b.x : b.x + b.w, GY - 4, 1, -b.dir, 0); if (b.hitWall || b.at > 1.6) { b.st = 'walk'; b.at = 0; b.stun = 1.3; g.shake = 14; SFX.heavy(); floatText(g, cx(b), b.y - 20, 'DIZZY!', '#111', 22); } }
      else if (b.st === 'jwind') { b.vx = 0; if (b.at > .35) { b.st = 'jump'; b.at = 0; b.vy = -980; b.vx = clamp(dx * 1.1, -440, 440); } }
      else if (b.st === 'jump') { if (b.onGround && b.at > .15) { b.st = 'walk'; b.at = 0; b.vx = 0; groundShock(g, cx(b), 10); } }
      else if (b.st === 'ewind') {
        b.vx = 0;
        if (b.at > .45) {
          const tiles = g.solids.filter((s) => s.tile && !s.off && !s.warn);
          const under = tiles.find((s) => cx(p) >= s.x && cx(p) < s.x + s.w) || tiles[Math.floor(g.rng() * tiles.length)];
          const marks = [under]; if (ph2 && under) { const n = tiles.find((s) => s.x === under.x + 120 * (g.rng() < .5 ? 1 : -1)); if (n) marks.push(n); }
          marks.forEach((s) => { if (s && !(cx(b) >= s.x && cx(b) < s.x + s.w)) s.warn = .9; });
          SFX.erase(); floatText(g, cx(b), b.y - 24, 'ERASE!', '#c8141c', 24); b.st = 'walk'; b.at = -.3;
        }
      }
      moveBody(g, b, dt, false);
      bossTouch(g, b, b.st === 'charge' ? 16 : 9);
    },
    highlighter(g, b, dt, ph2, dx, face) {
      const p = g.p; b.dir = face;
      if (b.st === 'walk') {
        b.grounded = false; const tx = clamp(cx(p) + (cx(b) > cx(p) ? 230 : -230), 60, W - 60) - b.w / 2;
        b.x = lerp(b.x, tx, dt * 1.6); b.y = lerp(b.y, 110 + Math.sin(b.t * 2) * 30, dt * 3);
        if (b.at > (ph2 ? 1.3 : 1.9)) { b.cycle = (b.cycle || 0) + 1; const r = g.rng(); b.st = b.cycle % 4 === 0 ? 'summon' : r < .5 ? 'lwind' : r < .8 ? 'dwind' : 'rain'; b.at = 0; }
      } else if (b.st === 'lwind') {
        if (b.at === dt || !b.aim) { const a = Math.atan2(cx(p) - cx(b), GY - (b.y + b.h)); const s = g.rng() < .5 ? 1 : -1; b.aim = { a0: a - .85 * s, a1: a + .85 * s }; SFX.laser(); }
        if (b.at > .8) { b.st = 'laser'; b.at = 0; }
      } else if (b.st === 'laser') {
        const T = ph2 ? 1.1 : 1.4, a = lerp(b.aim.a0, b.aim.a1, Math.min(1, b.at / T));
        const ox = cx(b), oy = b.y + b.h, sx = Math.sin(a), sy = Math.cos(a);
        let ex = ox, ey = oy, hitP = false, blocked = false;
        for (let d = 0; d < 1000; d += 8) {
          ex = ox + sx * d; ey = oy + sy * d;
          if (ey >= GY && floorAt(g, ex, GY)) break; if (ey > H) break;
          if (g.ink.some((w) => w.kind === 'wall' && w.life > 0 && ex > w.x - 4 && ex < w.x + w.w + 4 && ey > w.y && ey < w.y + w.h)) { blocked = true; break; }
          if (ex > p.x - 4 && ex < p.x + p.w + 4 && ey > p.y && ey < p.y + p.h) hitP = true;
        }
        b.beam = { ox, oy, ex, ey, blocked };
        if (blocked && Math.random() < .4) sparks(g, ex, ey, '#d7ff1f', 2, 200);
        if (hitP) hurtPlayer(g, 12, ox, { src: b, laser: true });
        if (b.at > T) { b.st = 'walk'; b.at = 0; b.beam = null; b.aim = null; }
      } else if (b.st === 'dwind') { b.shakeT = .1; if (b.at > .5) { b.st = 'dive'; b.at = 0; const tx = cx(p) - cx(b), ty = (p.y + p.h) - (b.y + b.h), d = Math.hypot(tx, ty) || 1; b.vx = tx / d * 900; b.vy = ty / d * 900; b.struck = false; SFX.charge(); } }
      else if (b.st === 'dive') {
        b.x += b.vx * dt; b.y += b.vy * dt; bossTouch(g, b, 13);
        if (b.y + b.h >= GY && floorAt(g, cx(b), GY)) { b.y = GY - b.h; b.st = 'stuck'; b.at = 0; b.grounded = true; b.onGround = true; g.shake = 12; SFX.heavy(); floatText(g, cx(b), b.y - 20, 'STUCK! HIT IT', '#111', 20); }
        else if (b.y > H || b.at > 1.4) { b.st = 'walk'; b.at = 0; b.y = Math.min(b.y, GY - b.h); }
        b.x = clamp(b.x, 0, W - b.w);
      } else if (b.st === 'stuck') { b.onGround = true; if (b.at > (ph2 ? 1.3 : 1.8)) { b.st = 'walk'; b.at = 0; b.onGround = false; b.grounded = false; } }
      else if (b.st === 'rain') {
        const n = ph2 ? 7 : 5;
        for (let k = 0; k < n; k++) if (!b['r' + k] && b.at > k * .16) { b['r' + k] = true; g.shots.push({ kind: 'drop', x: clamp(cx(p) + (g.rng() - .5) * 360, 20, W - 20), y: CEIL + 4, vx: 0, vy: 120, grav: 900, r: 9, dmg: 8, life: 3, src: b }); tone(1600, .05, 'sine', .03); }
        if (b.at > n * .16 + .5) { b.st = 'walk'; b.at = 0; for (let k = 0; k < 8; k++) b['r' + k] = false; }
      } else if (b.st === 'summon') { if (b.at > .4) { const n = g.enemies.filter((e) => e.alive && !e.boss).length; if (n < 3) { spawnEnemy(g, 'scribble', 80, CEIL + 2 + 28); spawnEnemy(g, ph2 ? 'sniper' : 'scribble', W - 80, CEIL + 2 + 52); } floatText(g, cx(b), b.y - 20, 'BACKUP!', '#111', 18); b.st = 'walk'; b.at = 0; } }
    },
    stapler(g, b, dt, ph2, dx, face) {
      const p = g.p; b.vy = Math.min(1200, b.vy + GRAV * dt);
      if (b.st === 'walk') { b.dir = face; b.vx = Math.abs(dx) > 90 ? face * (ph2 ? 130 : 95) : 0; if (b.at > (ph2 ? 1.1 : 1.6)) { const r = g.rng(); b.st = r < .4 ? 'cwind' : r < .82 ? 'volley' : 'swind'; b.at = 0; b.vx = 0; b.shots = 0; } }
      else if (b.st === 'cwind') { b.vx = 0; b.jaw = Math.min(1, b.at / .5); if (b.at > .5) { b.st = 'chomp'; b.at = 0; b.struck = false; SFX.charge(); } }
      else if (b.st === 'chomp') { b.vx = b.dir * 560; b.jaw = Math.max(0, 1 - b.at * 3); enemyStrike(g, b, { x: b.dir > 0 ? b.x + b.w - 40 : b.x - 10, y: b.y, w: 50, h: b.h }, 16); if (b.at > .42 || b.hitWall) { b.st = 'walk'; b.at = 0; b.jaw = 0; if (b.hitWall) { b.stun = .9; g.shake = 12; SFX.heavy(); } } }
      else if (b.st === 'volley') {
        b.vx = 0; b.dir = face; b.jaw = .3; const n = ph2 ? 5 : 3;
        if (b.shots < n && b.at > .35 + b.shots * .22) {
          b.shots++; const sx = b.dir > 0 ? b.x + b.w : b.x, sy = b.y + 24, tx = cx(p) - sx, d = Math.abs(tx) || 1;
          g.shots.push({ kind: 'bigstaple', x: sx, y: sy, vx: Math.sign(tx) * 760, vy: clamp(((p.y + 20) - sy) / d * 760, -200, 200) - 120 + g.rng() * 140, grav: 420, r: 10, dmg: 8, life: 2.5, src: b }); SFX.shoot(); noise(.05, .2, 4000);
        }
        if (b.at > .6 + n * .22) { b.st = 'walk'; b.at = 0; b.jaw = 0; }
      } else if (b.st === 'swind') { b.vx = 0; if (b.at > .35) { b.st = 'slam'; b.at = 0; b.vy = -900; b.vx = clamp(dx, -380, 380); } }
      else if (b.st === 'slam') { if (b.onGround && b.at > .15) { b.st = 'walk'; b.at = 0; b.vx = 0; groundShock(g, cx(b), 11); } }
      moveBody(g, b, dt, false);
      bossTouch(g, b, 8);
    },
    twins(g, b, dt, ph2, dx, face) {
      const p = g.p, mad = b.rage > 0, sp = (mad ? 1.5 : 1), other = g.bossList.find((o) => o !== b && o.alive);
      b.vy = Math.min(1200, b.vy + GRAV * dt);
      if (b.twin === 0 && other) { g.swapT = (g.swapT || 0) + dt; if (g.swapT > 5.5) { g.swapT = 0; const ax = b.x, ay = b.y; splat(g, cx(b), cy(b), 10, 0, .2); splat(g, cx(other), cy(other), 10, 0, .5); b.x = other.x; b.y = other.y; other.x = ax; other.y = ay; b.inv = .3; other.inv = .3; floatText(g, W / 2, 140, 'SWAP!', '#c8141c', 24); SFX.erase(); } }
      if (b.st === 'walk') {
        b.dir = face; const want = b.twin === 1 && other ? 160 : 60; b.vx = Math.abs(dx) > want ? face * 230 * sp : Math.abs(dx) < want - 50 ? -face * 150 : 0;
        if (b.at > (mad ? .6 : 1.2) / (ph2 ? 1.2 : 1)) { const r = g.rng(); b.st = Math.abs(dx) < 140 && r < .55 ? 'swind' : r < .75 ? 'kwind' : 'dart'; b.at = 0; b.n = 0; b.struck = false; }
      } else if (b.st === 'swind') { b.vx = 0; if (b.at > .26 / sp) { b.st = 'slash'; b.at = 0; b.n = 0; } }
      else if (b.st === 'slash') {
        b.vx = b.dir * 200; const k = Math.floor(b.at / .17);
        if (k > b.n) { b.n = k; b.struck = false; SFX.swish(); }
        enemyStrike(g, b, { x: b.dir > 0 ? b.x + b.w - 4 : b.x - 46, y: b.y + 10, w: 50, h: 36 }, mad ? 11 : 9);
        if (b.at > .51) { b.st = 'rec'; b.at = 0; }
      } else if (b.st === 'kwind') { b.vx = 0; if (b.at > .3 / sp) { b.st = 'kick'; b.at = 0; b.vy = -720; b.vx = clamp(dx * 1.6, -520, 520); b.struck = false; } }
      else if (b.st === 'kick') { enemyStrike(g, b, b, mad ? 12 : 10); if (b.onGround && b.at > .15) { b.st = 'rec'; b.at = 0; } }
      else if (b.st === 'dart') {
        b.vx = 0; b.dir = face;
        if (b.at > .3 && !b.fired) { b.fired = true; const sy = b.y + 20, tx = cx(p) - cx(b), ty = cy(p) - sy, d = Math.hypot(tx, ty) || 1; [-.08, 0, .08].slice(0, mad ? 3 : 1).forEach((o) => g.shots.push({ kind: 'dart', x: cx(b), y: sy, vx: (tx / d) * 820 + o * 820 * (ty / d), vy: (ty / d) * 820 - o * 820 * (tx / d), r: 7, dmg: 7, life: 1.6, src: b, red: b.twin === 1 })); SFX.shoot(); }
        if (b.at > .6) { b.st = 'walk'; b.at = 0; b.fired = false; }
      } else { b.vx *= .8; if (b.at > (mad ? .2 : .45)) { b.st = 'walk'; b.at = 0; } }
      moveBody(g, b, dt);
    },
    editor(g, b, dt, ph2, dx, face) {
      const p = g.p; b.dir = face;
      // rewriting the rules of the page
      g.ruleT = (g.ruleT == null ? 4 : g.ruleT) - dt;
      if (g.ruleT <= 0) {
        const on = g.ruleName;
        g.rules = { gflip: false, swap: false, mirror: false };
        if (on) { g.ruleName = ''; g.ruleT = 3; g.banner = { title: 'RULES RESTORED', sub: '', t: 1 }; if (p.gs < 0) { p.vy = 200; } }
        else {
          const opts = ['gflip', 'swap', 'mirror'].filter((k) => k !== g.lastRule), k = pick(g.rng, opts);
          g.rules[k] = true; g.ruleName = k; g.lastRule = k; g.ruleT = ph2 ? 6 : 7;
          g.banner = { title: 'RULE REWRITTEN', sub: { gflip: 'GRAVITY IS UPSIDE DOWN', swap: 'LEFT IS RIGHT. RIGHT IS LEFT.', mirror: 'THE PAGE IS MIRRORED' }[k], t: 2, red: true };
          SFX.erase(); g.flash = .2; g.flashC = '#c8141c';
        }
      }
      if (b.st === 'walk') {
        b.grounded = false; const tx = clamp(cx(p) + (cx(b) > cx(p) ? 260 : -260), 70, W - 70) - b.w / 2;
        b.x = lerp(b.x, tx, dt * 1.2); b.y = lerp(b.y, 100 + Math.sin(b.t * 1.5) * 24, dt * 2.5);
        if (b.at > (ph2 ? 1.1 : 1.6)) { b.cyc = (b.cyc || 0) + 1; const r = g.rng(); b.st = b.cyc % 5 === 0 ? 'summon' : b.cyc % 3 === 0 ? 'descend' : r < .55 ? 'strike' : 'circle'; b.at = 0; b.lines = null; }
      } else if (b.st === 'strike') {
        if (!b.lines) { const ys = [cy(p)]; if (ph2) ys.push(cy(p) + (cy(p) > 300 ? -110 : 110)); b.lines = ys.map((y) => ({ y: clamp(y, CEIL + 30, GY - 20) })); SFX.charge(); }
        if (b.at > .85 && !b.cut) {
          b.cut = true; SFX.swish(); noise(.2, .3, 6000); g.shake = 10;
          b.lines.forEach((l) => { g.ink.push({ kind: 'redslash', x0: 0, x1: W, y: l.y, life: .35, grow: 0 }); if (p.y < l.y + 10 && p.y + p.h > l.y - 10) hurtPlayer(g, 13, cx(b), { src: b }); });
        }
        if (b.at > 1.2) { b.st = 'walk'; b.at = 0; b.cut = false; b.lines = null; }
      } else if (b.st === 'circle') {
        if (!b.ring) { b.ring = { x: cx(p), y: cy(p), r: ph2 ? 90 : 72 }; SFX.charge(); }
        if (b.at > .9) { const r = b.ring; g.waves.push({ ring: true, x: r.x, y: r.y, r: 10, max: r.r + 20, life: .3, red: true }); SFX.boom(); g.shake = 12; if (Math.hypot(cx(p) - r.x, cy(p) - r.y) < r.r) hurtPlayer(g, 12, r.x, { src: b }); b.ring = null; b.st = 'walk'; b.at = 0; }
      } else if (b.st === 'summon') { if (b.at > .5) { const n = g.enemies.filter((e) => e.alive && !e.boss).length; if (n < 4) { const t = ['scribble', 'knight', 'sniper', 'bomber', 'brute']; spawnEnemy(g, pick(g.rng, t.slice(0, ph2 ? 5 : 3)), 90, CEIL + 2 + 60); spawnEnemy(g, pick(g.rng, t.slice(0, 3)), W - 90, CEIL + 2 + 60); } floatText(g, cx(b), b.y - 20, 'EDIT: MORE ENEMIES', '#c8141c', 18); b.st = 'walk'; b.at = 0; } }
      else if (b.st === 'descend') {
        b.y = Math.min(GY - b.h, b.y + 700 * dt); b.x = lerp(b.x, clamp(cx(p) - b.w / 2, 0, W - b.w), dt * 2);
        if (b.y >= GY - b.h - 1) { b.st = 'grounded'; b.at = 0; b.grounded = true; b.onGround = true; groundShock(g, cx(b), 11); floatText(g, cx(b), b.y - 20, 'HE IS DOWN HERE — HIT HIM', '#111', 16); }
      } else if (b.st === 'grounded') { b.onGround = true; bossTouch(g, b, 8); if (b.at > (ph2 ? 2 : 2.6)) { b.st = 'walk'; b.at = 0; b.grounded = false; b.onGround = false; } }
    }
  };

  // ---------------- Shots, ink, hazards ----------------
  function landStaple(g, s) { const x = clamp(s.x, 30, W - 30); if (!floorAt(g, x, GY)) return; g.props.push({ kind: 'staple', x: x - 13, y: GY - 12, w: 26, h: 12, vx: 0, vy: 0, held: false, thrown: false, hit: new Set(), dead: false, life: 9 }); }
  function updateShots(g, rdt) {
    const p = g.p;
    g.shots.forEach((s) => {
      const dt = s.mine ? rdt : rdt * (g.oc > 0 ? .45 : 1);
      if (s.delay > 0) { s.delay -= dt; return; }
      if (s.grav) s.vy += s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.spin !== undefined) s.spin += dt * 20;
      const sb = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
      if (g.ink.some((w) => w.kind === 'wall' && w.life > 0 && overlapR(sb, w)) && !s.mine) { s.life = 0; sparks(g, s.x, s.y, '#111', 6); if (s.kind === 'bigstaple') landStaple(g, { x: s.x - Math.sign(s.vx) * 20 }); return; }
      if (s.y > GY - s.r && floorAt(g, s.x, GY)) { s.life = 0; if (s.kind === 'bigstaple') landStaple(g, s); else sparks(g, s.x, GY - 4, '#111', 5); return; }
      if (s.x < -40 || s.x > W + 40 || s.y > H + 40) { s.life = 0; return; }
      if (s.mine) {
        for (const e of g.enemies) {
          if (!e.alive || e.held || e.spawnT > 0 || !overlapR(sb, e)) continue;
          hitEnemy(g, e, s.dmg, s.kind === 'weapon' ? 500 : 140, Math.sign(s.vx) || 1, 'shot', s.kind === 'weapon' ? 'prop' : 'shot'); s.life = 0; break;
        }
      } else if (s.life > 0 && overlapR(sb, { x: p.x - 2, y: p.y, w: p.w + 4, h: p.h })) {
        const r = hurtPlayer(g, s.dmg, s.x - s.vx * .05, { src: s.src, proj: true });
        if (r === 'parry') { s.mine = true; s.vx = -s.vx * 1.3; s.vy = -s.vy; s.dmg = Math.max(4, s.dmg / 2); s.grav = 0; s.life = 1.2; floatText(g, s.x, s.y - 16, 'REFLECTED!', '#c8141c', 18); addStyle(g, 'reflect', 60); }
        else if (r !== 'none') { s.life = 0; if (r === 'hit' && s.kind === 'bigstaple' && !g.failed) { p.pinned = .9; floatText(g, cx(p), p.y - 22, 'STAPLED! MASH', '#c8141c', 20); } else if (r === 'block' && s.kind === 'bigstaple') landStaple(g, { x: s.x - Math.sign(s.vx) * 30 }); }
      }
    });
    g.shots = g.shots.filter((s) => s.life > 0);
  }
  function updateInk(g, dt) {
    g.inkM = Math.min(100, g.inkM + dt * (g.oc > 0 ? 30 : 12));
    g.ink.forEach((o) => {
      o.life -= dt; o.grow = Math.min(1, o.grow + dt * 7);
      if (o.kind === 'spike' && !o.hitDone && o.grow >= 1) {
        o.hitDone = true; g.shake = Math.max(g.shake, 8); SFX.heavy();
        g.enemies.forEach((e) => { if (e.alive && !e.held && Math.abs(cx(e) - o.x) < 80 && e.y + e.h > GY - 90) { if (hitEnemy(g, e, 4, 200, Math.sign(cx(e) - o.x) || 1, 'spike', 'spike') && !e.boss) e.vy = -680; } });
        splat(g, o.x, GY - 4, 8, 0, .1);
      }
    });
    g.ink = g.ink.filter((o) => o.life > 0);
    g.solids = g.solids.filter((s) => !s.solid || s.life > 0);
    g.puddles.forEach((d) => { d.life -= dt; }); g.puddles = g.puddles.filter((d) => d.life > 0);
    // erased floor tiles (Eraser fight)
    g.solids.forEach((s) => {
      if (!s.tile) return;
      if (s.warn > 0) { s.warn -= dt; if (s.warn <= 0) { s.warn = 0; s.off = 5.5; splat(g, s.x + 60, GY, 6, 0, 0); } }
      else if (s.off > 0) { s.off -= dt; if (s.off <= 0) { s.off = 0; const p = g.p; if (overlapR(p, s)) p.y = s.y - p.h; } }
    });
  }
  function updateWaves(g, dt) {
    const p = g.p;
    g.waves.forEach((w) => {
      w.life -= dt;
      if (w.ring) { w.r += (w.max || 200) * 3 * dt; return; }
      w.x += w.dir * 380 * dt;
      if (!floorAt(g, w.x, GY)) { w.life = 0; return; }
      if (w.dmg && Math.abs(w.x - cx(p)) < 20 && p.onGround && p.gs > 0 && Math.abs(p.y + p.h - w.gy) < 6) hurtPlayer(g, w.dmg, w.x - w.dir * 30, { unblockable: true });
    });
    g.waves = g.waves.filter((w) => w.life > 0);
  }
  function updateFx(g, dt) {
    g.particles.forEach((q) => {
      q.life -= dt; if (q.ghost) return;
      if (q.corpse) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 1600 * dt; q.rot += q.vr * dt; if (q.y + q.h > GY && floorAt(g, q.x + q.w / 2, GY)) { q.y = GY - q.h; q.vy *= -.3; q.vx *= .6; q.vr *= .5; } return; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 1100 * dt;
      if (q.blob && q.y > GY && floorAt(g, q.x, GY)) { q.life = 0; if (Math.random() < .25 && g.decals.length < 90) g.decals.push({ x: q.x, y: GY + 1, r: q.s * .9, red: q.c !== '#111', seed: Math.random() * 99 }); }
    });
    g.particles = g.particles.filter((q) => q.life > 0);
    g.texts.forEach((t) => { t.y -= 46 * dt; t.life -= dt; }); g.texts = g.texts.filter((t) => t.life > 0);
    g.chains.forEach((c) => { c.life -= dt; }); g.chains = g.chains.filter((c) => c.life > 0);
  }

  // ---------------- Game step ----------------
  function updateGame(g, dt, rdt) {
    g.time += dt; g.boil += dt;
    g.shake = Math.max(0, g.shake - dt * 45); g.flash = Math.max(0, g.flash - dt); g.zoom = Math.max(0, g.zoom - rdt * 1.4);
    g.comboT = Math.max(0, g.comboT - dt); if (g.comboT <= 0) g.hits = 0;
    g.styleT += dt; if (g.styleT > 1.8) { g.style = Math.max(0, g.style - (30 + g.style * .08) * dt); g.rankI = rankOf(g.style); }
    g.rankPop = Math.max(0, (g.rankPop || 0) - dt);
    if (g.banner) { g.banner.t -= rdt; if (g.banner.t <= 0) g.banner = null; }
    if (g.oc > 0) { g.oc -= rdt; if (g.oc <= 0) { g.oc = 0; toast('Overclock over'); } }
    if (g.timers) { g.timers.forEach((t) => { t.t -= dt; if (t.t <= 0) { t.done = true; t.f(); } }); g.timers = g.timers.filter((t) => !t.done); }
    if (g.failed) { g.failT += rdt; updateEnemies(g, dt * .5); updateFx(g, dt); if (g.failT > 1.6) finishRun(g, false); return; }
    if (g.won) { g.wonT += rdt; updateFx(g, dt); updateProps(g, dt); if (g.wonT > 1.8) finishRun(g, true); return; }
    if (g.timeLeft != null) { g.timeLeft -= dt; if (g.timeLeft <= 0) { g.timeLeft = 0; g.won = true; g.wonT = 0; SFX.bell(); g.banner = { title: "TIME'S UP", sub: `${g.kos} KOs`, t: 2 }; return; } }
    if (g.p.hp <= 0) { playerDie(g); return; }
    updatePlayer(g, dt);
    updateEnemies(g, dt);
    updateProps(g, dt);
    updateShots(g, dt);
    updateInk(g, dt);
    updateWaves(g, dt);
    updateFx(g, dt);
    // spawning and wave flow
    g.spawnQ.forEach((s) => { s.t -= dt; if (s.t <= 0) { const e = spawnEnemy(g, s.type, s.x, CEIL + 2 + FOES[s.type].h); e.dir = s.x < W / 2 ? 1 : -1; splat(g, s.x, CEIL + 30, 6, 0, 0); s.done = true; } });
    g.spawnQ = g.spawnQ.filter((s) => !s.done);
    const alive = g.enemies.filter((e) => e.alive && !e.boss).length, bossAlive = g.bossList.some((b) => b.alive);
    const bossDone = g.bossList.length && !bossAlive && g.bossList.every((b) => b.deadT > 1.6);
    if (g.daily) {
      if (alive + g.spawnQ.length < 3) { g.waveT += dt; if (g.waveT > .6) { g.waveT = 0; nextWave(g); } }
    } else if (g.kind === 'rush') {
      if (bossDone && alive === 0) {
        g.rush++; g.enemies = g.enemies.filter((e) => e.alive);
        if (g.rush >= BOSS_ORDER.length) win(g);
        else { g.p.hp = Math.min(g.p.max, g.p.hp + 25); floatText(g, cx(g.p), g.p.y - 30, '+25 INK', '#c8141c', 18); g.rules = { gflip: false, swap: false, mirror: false }; g.ruleName = ''; g.ruleT = null; beginBoss(g, BOSS_ORDER[g.rush], .8); }
      }
    } else if (!bossAlive && alive === 0 && g.spawnQ.length === 0) {
      if (g.bossList.length && !g.endless) { if (bossDone) { g.enemies = g.enemies.filter((e) => e.alive); win(g); } }
      else {
        g.waveT += dt;
        if (g.waveT > (g.endless ? 1.3 : .9)) {
          g.waveT = 0; if (g.bossList.length) { g.bossList = []; g.enemies = g.enemies.filter((e) => e.alive); }
          if (g.endless && g.waveI >= 0) { g.p.hp = Math.min(g.p.max, g.p.hp + 12); }
          if (!nextWave(g)) win(g);
        }
      }
    }
    if (g.kind === 'rush') g.rushT += dt;
    if (g.ruleName && !g.bossList.some((b) => b.alive && b.kind === 'editor')) { g.rules = { gflip: false, swap: false, mirror: false }; g.ruleName = ''; g.ruleT = null; g.banner = { title: 'RULES RESTORED', sub: '', t: 1 }; }
  }
  function win(g) { if (g.won) return; window.ytrack && ytrack(g.kind === 'story' ? 'clear-stage-' + (g.si + 1) : 'clear-' + g.kind); g.won = true; g.wonT = 0; SFX.clear(); g.rules = { gflip: false, swap: false, mirror: false }; g.banner = { title: g.kind === 'rush' ? 'ALL BOSSES DOWN' : 'RIOT CLEARED', sub: `RANK ${RANKS[g.bestRank][0]}`, t: 2.2 }; }
  let result = null;
  function finishRun(g, won) {
    result = { kind: g.kind, won, kos: g.kos, rank: g.bestRank, dmg: Math.round(g.dmgTaken), time: g.kind === 'rush' ? g.rushT : g.time, wave: g.waveI + 1, si: g.si };
    if (g.kind === 'story') {
      if (won) {
        const prev = save.ranks[g.si]; save.ranks[g.si] = prev == null ? g.bestRank : Math.max(prev, g.bestRank);
        save.unlocked = Math.max(save.unlocked, Math.min(LEVELS - 1, g.si + 1));
        if (STAGES[g.si].boss) save.beat[STAGES[g.si].boss] = true;
        if (STAGES[g.si].boss === 'stapler') result.unlock = 'STAPLER GUN unlocked: it now drops from enemies.';
        writeSave(); mode = g.si === LEVELS - 1 ? 'ending' : 'clear';
      } else mode = 'fail';
    } else if (g.kind === 'arena') {
      result.best = save.arenaBest; result.newBest = g.waveI + 1 > (save.arenaBest || 0);
      save.arenaBest = Math.max(save.arenaBest || 0, g.waveI + 1); save.arenaKos = Math.max(save.arenaKos || 0, g.kos); writeSave(); mode = 'arenaover';
    } else if (g.kind === 'daily') {
      const n = g.daily, r = dailyRec(n);
      if (!r.done) {
        Object.assign(r, { done: true, kos: g.kos, rank: g.bestRank, dmg: Math.round(g.dmgTaken), alive: won });
        save.dailyStreak = save.dailyLast === n - 1 ? (save.dailyStreak || 0) + 1 : save.dailyLast === n ? (save.dailyStreak || 1) : 1;
        save.dailyLast = n;
        Object.keys(save.daily).forEach((k) => { if (+k < n - 30) delete save.daily[k]; });
      }
      r.bestKos = Math.max(r.bestKos || 0, g.kos); writeSave(); mode = 'daily'; shareMsgT = 0;
    } else {
      if (won && (!save.rushBest || g.rushT < save.rushBest)) { save.rushBest = g.rushT; result.newBest = true; }
      writeSave(); mode = won ? 'rushover' : 'fail';
    }
    menuSel = 0; playMusic(5);
  }

  // ---------------- Drawing ----------------
  const INK = '#111', RED = '#c8141c', MARK = "'Permanent Marker', Impact, 'Arial Black', sans-serif";
  const font = (px, w = 900) => `${w} ${px}px Inter, sans-serif`;
  const mfont = (px) => `${px}px ${MARK}`;
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // hand-drawn wobble that "boils" a few times a second
  let boilK = 0;
  const wob = (i, a = 1.4) => (hash(i, boilK) - .5) * a * 2;
  function sketchLine(x0, y0, x1, y1, w = 3, c = INK, seed = 0) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    ctx.moveTo(x0 + wob(seed), y0 + wob(seed + 1)); ctx.quadraticCurveTo((x0 + x1) / 2 + wob(seed + 2, 2.5), (y0 + y1) / 2 + wob(seed + 3, 2.5), x1 + wob(seed + 4), y1 + wob(seed + 5)); ctx.stroke();
  }
  function sketchRect(x, y, w, h, lw = 3, c = INK, seed = 0) { sketchLine(x, y, x + w, y, lw, c, seed); sketchLine(x + w, y, x + w, y + h, lw, c, seed + 7); sketchLine(x + w, y + h, x, y + h, lw, c, seed + 14); sketchLine(x, y + h, x, y, lw, c, seed + 21); }
  function splatShape(x, y, r, seed, c) {
    ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, rr = r * (.7 + hash(seed, i) * .5); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .45); }
    ctx.fill();
    for (let i = 0; i < 4; i++) { const a = hash(seed, i + 20) * 6.283, d = r * (1.1 + hash(seed, i + 30) * .8); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .45, 1.5 + hash(seed, i + 40) * r * .18, 0, 7); ctx.fill(); }
  }

  // Backgrounds are drawn once per world and cached.
  const bgCache = {};
  function paperBg(wi) {
    if (bgCache[wi]) return bgCache[wi];
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), w = WORLDS[wi];
    x.fillStyle = w.paper; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(80,60,40,${hash(i, wi) * .05})`; x.fillRect(hash(i, 9) * W, hash(i, 11) * H, 2, 2); }
    if (w.style === 'lined' || w.style === 'manuscript') { x.strokeStyle = 'rgba(70,120,200,.25)'; x.lineWidth = 1.2; for (let y = 96; y < GY; y += 30) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } x.strokeStyle = 'rgba(210,50,50,.35)'; x.beginPath(); x.moveTo(74, 0); x.lineTo(74, H); x.stroke(); }
    if (w.style === 'grid') { x.strokeStyle = 'rgba(40,140,120,.16)'; x.lineWidth = 1; for (let i = 0; i < W; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let i = 0; i < H; i += 24) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); } x.strokeStyle = 'rgba(40,140,120,.3)'; for (let i = 0; i < W; i += 120) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } }
    if (w.style === 'kraft') { for (let i = 0; i < 500; i++) { x.strokeStyle = `rgba(90,60,30,${.05 + hash(i, 3) * .08})`; x.lineWidth = 1; const a = hash(i, 4) * 6.28, X = hash(i, 5) * W, Y = hash(i, 6) * H; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * 14, Y + Math.sin(a) * 14); x.stroke(); } }
    if (w.style === 'sketch') { x.strokeStyle = 'rgba(60,60,60,.07)'; x.lineWidth = 1; for (let i = 0; i < 260; i++) { const X = hash(i, 7) * W, Y = hash(i, 8) * H; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(X + k * 4, Y); x.lineTo(X + k * 4 + 14, Y - 14); x.stroke(); } } }
    if (w.style === 'manuscript') { x.fillStyle = 'rgba(40,40,40,.13)'; x.font = '16px Georgia, serif'; for (let y = 120; y < 420; y += 30) for (let X = 90; X < W - 40;) { const len = 30 + hash(X, y) * 90; x.fillRect(X, y - 8, len, 3); X += len + 14; } x.strokeStyle = 'rgba(200,20,28,.28)'; x.lineWidth = 3; for (let i = 0; i < 16; i++) { const X = 100 + hash(i, 1) * 760, Y = 120 + Math.floor(hash(i, 2) * 10) * 30 - 6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 60 + hash(i, 3) * 80, Y + (hash(i, 9) - .5) * 4); x.stroke(); } }
    // the notebook city skyline, faint pencil
    x.strokeStyle = 'rgba(30,30,30,.16)'; x.lineWidth = 2; x.fillStyle = 'rgba(30,30,30,.035)';
    for (let i = 0, X = -10; X < W; i++) { const bw = 50 + hash(i, wi + 40) * 70, bh = 80 + hash(i, wi + 50) * 200; x.fillRect(X, GY - bh, bw, bh); x.strokeRect(X, GY - bh, bw, bh);
      for (let wy = GY - bh + 14; wy < GY - 20; wy += 22) for (let wx = X + 10; wx < X + bw - 14; wx += 18) if (hash(wx, wy) < .55) x.strokeRect(wx, wy, 7, 10);
      X += bw + 6 + hash(i, 77) * 20; }
    bgCache[wi] = c; return c;
  }
  function drawArena(g) {
    ctx.drawImage(paperBg(g.wi), 0, 0);
    if (g.edges) { // paper torn at both ends: beyond is the dark desk
      ctx.fillStyle = '#2b211a';
      [[0, 86], [W - 86, 86]].forEach(([x, w]) => { ctx.fillRect(x, 0, w, H); });
      ctx.fillStyle = g.world.paper;
      ctx.beginPath(); ctx.moveTo(86, 0); for (let y = 0; y <= H; y += 18) ctx.lineTo(86 + hash(y, 1) * 14, y); ctx.lineTo(86, H); ctx.fill();
      ctx.beginPath(); ctx.moveTo(W - 86, 0); for (let y = 0; y <= H; y += 18) ctx.lineTo(W - 86 - hash(y, 2) * 14, y); ctx.lineTo(W - 86, H); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = mfont(15); ctx.textAlign = 'center'; ctx.save(); ctx.translate(42, H / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('OFF THE PAGE', 0, 0); ctx.restore(); ctx.save(); ctx.translate(W - 42, H / 2); ctx.rotate(Math.PI / 2); ctx.fillText('OFF THE PAGE', 0, 0); ctx.restore();
    }
    // puddles and ink decals on the floor
    g.puddles.forEach((d) => { ctx.globalAlpha = Math.min(1, d.life); ctx.fillStyle = 'rgba(10,10,14,.85)'; ctx.beginPath(); ctx.ellipse(d.x + d.w / 2, GY + 2, d.w / 2, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(d.x + d.w * .35, GY, d.w * .12, 2, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
    // floor
    g.solids.forEach((s, i) => {
      if (s.kind !== 'floor') return;
      if (s.off > 0) { ctx.fillStyle = '#2b211a'; ctx.fillRect(s.x, GY, s.w, H - GY); ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.setLineDash([6, 6]); ctx.strokeRect(s.x + 2, GY, s.w - 4, H - GY); ctx.setLineDash([]); return; }
      ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.fillRect(s.x, GY, s.w, H - GY);
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.2;
      for (let x = Math.ceil(s.x / 14) * 14; x < s.x + s.w; x += 14) { ctx.beginPath(); ctx.moveTo(x, GY + 6); ctx.lineTo(Math.min(x + 22, s.x + s.w), GY + 28); ctx.stroke(); }
      sketchLine(s.x, GY, s.x + s.w, GY, 4, s.warn > 0 && Math.floor(g.time * 12) % 2 ? RED : INK, i * 31);
      if (s.warn > 0) { ctx.fillStyle = 'rgba(200,20,28,.25)'; ctx.fillRect(s.x, GY - 6, s.w, H - GY + 6); }
    });
    g.decals.forEach((d) => splatShape(d.x, d.y, d.r, d.seed | 0, d.red ? 'rgba(200,20,28,.8)' : 'rgba(10,10,10,.85)'));
    // the shredder
    g.shreds.forEach((s) => {
      ctx.fillStyle = '#1a1410'; ctx.fillRect(s.x, GY, s.w, H - GY);
      for (let k = 0; k < 2; k++) { const y = GY + 30 + k * 22; ctx.fillStyle = '#555'; ctx.fillRect(s.x + 6, y - 7, s.w - 12, 14); ctx.fillStyle = '#ddd'; for (let t = 0; t < 8; t++) { const x = s.x + 10 + ((t * 14 + g.time * (k ? -160 : 160)) % (s.w - 20) + (s.w - 20)) % (s.w - 20); ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 5, y - 13); ctx.lineTo(x + 10, y - 7); ctx.fill(); } }
      ctx.fillStyle = '#f2c200'; for (let x = s.x; x < s.x + s.w; x += 20) { ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x + 10, GY); ctx.lineTo(x + 4, GY + 8); ctx.lineTo(x - 6, GY + 8); ctx.fill(); }
      ctx.fillStyle = RED; ctx.font = mfont(14); ctx.textAlign = 'center'; ctx.fillText('SHREDDER', s.x + s.w / 2, H - 14);
    });
    // platforms: rulers
    g.solids.forEach((s, i) => {
      if (s.kind !== 'plat') return;
      ctx.fillStyle = '#efe3b8'; ctx.fillRect(s.x, s.y, s.w, s.h); sketchRect(s.x, s.y, s.w, s.h, 2.5, INK, i * 13);
      ctx.strokeStyle = INK; ctx.lineWidth = 1; for (let x = s.x + 6; x < s.x + s.w - 2; x += 8) { ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x, s.y + ((x - s.x) % 40 < 8 ? 8 : 4)); ctx.stroke(); }
    });
  }
  function drawInkObjs(g) {
    g.ink.forEach((o, i) => {
      const a = Math.min(1, o.life * 3);
      ctx.globalAlpha = a;
      if (o.kind === 'wall') {
        const h = o.h * o.grow; ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(o.x + wob(i), o.y + o.h - h); ctx.lineTo(o.x + o.w + wob(i + 1), o.y + o.h - h + 4); ctx.lineTo(o.x + o.w + wob(i + 2), o.y + o.h); ctx.lineTo(o.x + wob(i + 3), o.y + o.h); ctx.fill();
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(o.x + 3 + k * 4, o.y + o.h - h + 10 + hash(i, k) * h * .7, 2.5, 0, 7); ctx.fill(); }
        if (o.life < 1 && Math.floor(o.life * 10) % 2) { ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.strokeRect(o.x - 2, o.y, o.w + 4, o.h); }
      } else if (o.kind === 'ramp') {
        const x1 = o.x0 + (o.x1 - o.x0) * o.grow, y1 = o.y0 + (o.y1 - o.y0) * o.grow;
        sketchLine(o.x0, o.y0, x1, y1, 6, INK, i * 5); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; for (let k = .1; k < o.grow; k += .1) { const x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, GY); ctx.stroke(); }
      } else if (o.kind === 'slash' || o.kind === 'redslash') {
        const x1 = o.x0 + (o.x1 - o.x0) * Math.min(1, o.grow * 2);
        ctx.strokeStyle = o.kind === 'redslash' ? RED : INK; ctx.lineWidth = o.kind === 'redslash' ? 10 : 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(o.x0, o.y + 4); ctx.lineTo(x1, o.y - 4); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x0, o.y + 12); ctx.lineTo(x1, o.y + 2); ctx.stroke();
      } else if (o.kind === 'spike') {
        const y = o.y0 + (o.y1 - o.y0) * Math.min(1, o.grow * 1.6);
        sketchLine(o.x, o.y0, o.x, y, 5, INK, i);
        if (o.hitDone) { ctx.fillStyle = INK; for (let k = -3; k <= 3; k++) { const x = o.x + k * 22, hh = 26 + (3 - Math.abs(k)) * 14; ctx.beginPath(); ctx.moveTo(x - 7, GY); ctx.lineTo(x + wob(i + k), GY - hh * Math.min(1, (.7 - o.life) * 8 + .3)); ctx.lineTo(x + 7, GY); ctx.fill(); } }
      }
      ctx.globalAlpha = 1;
    });
  }

  // Tamer — the same stickman as Stickman Math Quest, in black ink with a red Y.
  function drawTamer(p, x, y, pose, anim, facing, squash, alpha = 1, gs = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    if (gs < 0) { ctx.translate(0, 2 * y + PH); ctx.scale(1, -1); }
    ctx.translate(x, y + PH); ctx.scale(facing * (2 - squash), squash); ctx.translate(0, -PH);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const s = Math.sin(anim);
    let la = [-12, 35], ra = [12, 35], ll = [-9, 55], rl = [9, 55], tilt = 0, head = [0, 10];
    if (pose === 'run') { ll = [-9 + s * 13, 55]; rl = [9 - s * 13, 55]; la = [-13 - s * 8, 31]; ra = [13 + s * 8, 31]; tilt = .14; }
    if (pose === 'jump') { la = [-14, 18]; ra = [14, 18]; ll = [-10, 50]; rl = [8, 54]; }
    if (pose === 'fall') { la = [-16, 24]; ra = [16, 24]; ll = [-7, 55]; rl = [11, 52]; }
    if (pose === 'idle') { const b = Math.sin(anim * .7) * 1.2; la = [8, 22 + b]; ra = [16, 26 + b]; ll = [-11, 55]; rl = [10, 55]; tilt = .05; }
    if (pose === 'jab') { ra = [32, 24]; la = [8, 26]; ll = [-11, 55]; rl = [10, 55]; tilt = .1; }
    if (pose === 'cross') { la = [32, 25]; ra = [6, 28]; ll = [-12, 55]; rl = [12, 55]; tilt = .16; }
    if (pose === 'kick') { rl = [36, 36]; ll = [-8, 55]; la = [-16, 24]; ra = [-6, 30]; tilt = -.18; }
    if (pose === 'airkick') { rl = [36, 46]; ll = [-6, 46]; la = [-16, 22]; ra = [-8, 20]; tilt = -.12; }
    if (pose === 'pound') { ll = [-10, 46]; rl = [10, 46]; la = [-8, 46]; ra = [8, 46]; }
    if (pose === 'stab') { ra = [34, 26]; la = [20, 27]; ll = [-14, 55]; rl = [12, 55]; tilt = .2; }
    if (pose === 'swing') { ra = [30, 12]; la = [22, 18]; ll = [-13, 55]; rl = [13, 55]; tilt = .12; }
    if (pose === 'carry' || pose === 'carryrun') { la = [-9, 2]; ra = [9, 2]; if (pose === 'carryrun') { ll = [-9 + s * 13, 55]; rl = [9 - s * 13, 55]; tilt = .08; } }
    if (pose === 'throw') { ra = [32, 16]; la = [-16, 28]; ll = [-12, 55]; rl = [12, 55]; tilt = .2; }
    if (pose === 'grab') { ra = [30, 28]; la = [26, 32]; ll = [-11, 55]; rl = [10, 55]; tilt = .12; }
    if (pose === 'draw') { ra = [28, 42]; la = [-14, 30]; ll = [-12, 55]; rl = [12, 55]; tilt = .1; }
    if (pose === 'dash') { la = [-22, 30]; ra = [-18, 32]; ll = [-16, 52]; rl = [8, 53]; tilt = .38; }
    if (pose === 'block') { la = [14, 14]; ra = [16, 26]; ll = [-12, 55]; rl = [9, 55]; tilt = -.06; }
    if (pose === 'grabbed' || pose === 'pinned') { la = [-18 + s * 6, 14]; ra = [18 - s * 6, 14]; ll = [-12 + s * 8, 52]; rl = [12 - s * 8, 52]; }
    ctx.translate(0, 39); ctx.rotate(tilt); ctx.translate(0, -39);
    const path = () => { ctx.beginPath(); ctx.arc(head[0], head[1], 9, 0, Math.PI * 2); ctx.moveTo(0, 19); ctx.lineTo(0, 39); ctx.moveTo(0, 26); ctx.lineTo(la[0], la[1]); ctx.moveTo(0, 26); ctx.lineTo(ra[0], ra[1]); ctx.moveTo(0, 39); ctx.lineTo(ll[0], ll[1]); ctx.moveTo(0, 39); ctx.lineTo(rl[0], rl[1]); };
    ctx.strokeStyle = 'rgba(255,250,235,.7)'; ctx.lineWidth = 9; path(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; path(); ctx.stroke();
    // headband tails (Tamer's riot look)
    ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, 7); ctx.lineTo(8, 7); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-8, 7); ctx.quadraticCurveTo(-16, 4 + s * 3, -22, 10 + s * 4); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-15, 10, -20, 16 + s * 3); ctx.stroke();
    if (pose === 'jab' || pose === 'cross') { const f = pose === 'jab' ? ra : la; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(f[0], f[1], 4.5, 0, 7); ctx.fill(); }
    // weapon in hand
    const w = p && p.weapon && p.weapon.kind, hx = ra[0], hy = ra[1];
    if (w === 'spear') { ctx.strokeStyle = '#e0b040'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx - 30, hy + 2); ctx.lineTo(hx + 34, hy - 2); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.moveTo(hx + 34, hy - 5); ctx.lineTo(hx + 50, hy - 2); ctx.lineTo(hx + 34, hy + 2); ctx.fill(); }
    if (w === 'sword') { ctx.save(); ctx.translate(hx, hy); ctx.rotate(pose === 'swing' ? -.9 : -.5); ctx.fillStyle = '#efe3b8'; ctx.fillRect(0, -4, 46, 9); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(0, -4, 46, 9); for (let k = 4; k < 46; k += 5) { ctx.beginPath(); ctx.moveTo(k, -4); ctx.lineTo(k, -1); ctx.stroke(); } ctx.restore(); }
    if (w === 'pistol' || w === 'stapler') { ctx.fillStyle = w === 'stapler' ? '#333' : INK; ctx.fillRect(hx - 2, hy - 6, w === 'stapler' ? 22 : 16, 8); ctx.fillRect(hx - 2, hy - 2, 6, 10); if (w === 'stapler') { ctx.fillStyle = RED; ctx.fillRect(hx + 2, hy - 8, 16, 3); } }
    if (w === 'shield') { ctx.fillStyle = '#e8a0a8'; roundRect(hx - 2, hy - 18, 12, 34, 3); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = RED; ctx.font = '900 9px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.scale(facing, 1); ctx.fillText('Y', 0, 34);
    ctx.restore();
  }
  // ---- enemies ----
  function eyes(x, y, d, c = RED, r = 2.2, angry = true) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + d * 7, y, r, 0, 7); ctx.fill();
    if (angry) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 4, y - 6 + (d > 0 ? 0 : 2)); ctx.lineTo(x + 3, y - 3); ctx.moveTo(x + d * 7 + 4 * d, y - 6); ctx.lineTo(x + d * 7 - 3 * d, y - 3); ctx.stroke(); }
  }
  function drawFoeBody(type, e, t, flash) {
    const ink = flash ? '#fff' : INK, d = e.dir || 1;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (type === 'scribble') {
      const w = e.w, h = e.h;
      ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * 2.4 + boilK * .7, r = 9 + hash(i, boilK) * 4; ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 - 3 + Math.sin(a) * r * .9); }
      ctx.stroke();
      const s = Math.sin(t * 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(w / 2 - 3, h / 2 + 6); ctx.lineTo(w / 2 - 6 + s * 4, h); ctx.moveTo(w / 2 + 3, h / 2 + 6); ctx.lineTo(w / 2 + 6 - s * 4, h); ctx.stroke();
      eyes(w / 2 - 3 + d * 2, h / 2 - 5, 1, RED, 2, true);
    } else if (type === 'brute') {
      const w = e.w, h = e.h, up = e.st === 'wind' || e.st === 'grabbing';
      ctx.fillStyle = flash ? '#fff' : '#f6f1e4'; ctx.strokeStyle = ink; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(6, 22); ctx.quadraticCurveTo(w / 2, -2 + wob(3), w - 6, 22); ctx.quadraticCurveTo(w + 4, h * .6, w - 10, h - 16); ctx.lineTo(10, h - 16); ctx.quadraticCurveTo(-4, h * .6, 6, 22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2 + d * 6, 14, 8, 0, 7); ctx.fill(); ctx.stroke();
      eyes(w / 2 + d * 6 - 3, 13, 1, RED, 1.8, true);
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w / 2 + d * 16, 30); ctx.lineTo(w / 2 + d * (up ? 34 : 26), up ? 8 : 52); ctx.moveTo(w / 2 - d * 16, 30); ctx.lineTo(w / 2 - d * (up ? 24 : 26), up ? 10 : 52); ctx.stroke();
      ctx.lineWidth = 6; const s = Math.sin(t * 6); ctx.beginPath(); ctx.moveTo(14, h - 16); ctx.lineTo(12 + s * 5, h); ctx.moveTo(w - 14, h - 16); ctx.lineTo(w - 12 - s * 5, h); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(12 + k * 6, 34 + k * 3); ctx.lineTo(18 + k * 6, 46 + k * 3); ctx.stroke(); }
    } else if (type === 'knight') {
      const w = e.w, h = e.h, s = Math.sin(t * 8) * (Math.abs(e.vx) > 10 ? 1 : 0);
      ctx.strokeStyle = ink; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(w / 2, 10, 8, 0, 7); ctx.moveTo(w / 2, 18); ctx.lineTo(w / 2, 38); ctx.moveTo(w / 2, 38); ctx.lineTo(w / 2 - 8 + s * 8, h); ctx.moveTo(w / 2, 38); ctx.lineTo(w / 2 + 8 - s * 8, h); ctx.stroke();
      ctx.fillStyle = ink; ctx.fillRect(w / 2 - 9, 2, 18, 6); ctx.fillStyle = RED; ctx.fillRect(w / 2 - 2, -6, 4, 8);
      const sw = e.st === 'act' ? 1 : e.st === 'wind' ? -1 : 0;
      ctx.save(); ctx.translate(w / 2 - d * 4, 26); ctx.rotate(-d * (sw > 0 ? -.2 : sw < 0 ? 2.2 : 1.2)); ctx.fillStyle = flash ? '#fff' : '#efe3b8'; ctx.fillRect(0, -3, 38, 7); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.strokeRect(0, -3, 38, 7); ctx.restore();
      if (e.stun <= 0 && e.st !== 'rec') { ctx.fillStyle = flash ? '#fff' : '#efe3b8'; const sx = d > 0 ? w - 4 : -8; ctx.fillRect(sx, 12, 12, 40); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(sx, 12, 12, 40); ctx.lineWidth = 1; for (let k = 16; k < 50; k += 5) { ctx.beginPath(); ctx.moveTo(sx, k); ctx.lineTo(sx + (k % 10 ? 4 : 7), k); ctx.stroke(); } }
      eyes(w / 2 - 3 + d * 2, 9, 1, RED, 1.6, false);
    } else if (type === 'sniper') {
      const w = e.w, h = e.h;
      ctx.fillStyle = flash ? '#fff' : '#f2d37a'; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2 + 8, 14); ctx.lineTo(w / 2 + 8, 40); ctx.lineTo(w / 2 - 8, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#f0c7a0'; ctx.beginPath(); ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + 8, 14); ctx.fill(); ctx.stroke(); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(w / 2 - 3, 5); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + 3, 5); ctx.fill();
      ctx.fillStyle = INK; ctx.fillRect(w / 2 - 9, 18, 18, 6); ctx.fillStyle = RED; ctx.fillRect(w / 2 + d * 2 - 2, 19, 5, 4);
      const s = Math.sin(t * 10) * (Math.abs(e.vx) > 10 ? 1 : 0); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 - 4, 40); ctx.lineTo(w / 2 - 6 + s * 6, h); ctx.moveTo(w / 2 + 4, 40); ctx.lineTo(w / 2 + 6 - s * 6, h); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 30); ctx.lineTo(w / 2 + d * 30, 28); ctx.stroke();
    } else if (type === 'bomber') {
      const w = e.w, h = e.h, blink = e.fuse > 0 && Math.floor(e.fuse * 14) % 2;
      ctx.fillStyle = flash || blink ? (blink ? RED : '#fff') : INK; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      roundRect(3, 8, w - 6, h - 14, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#444'; ctx.fillRect(w / 2 - 5, 2, 10, 7);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 2); ctx.quadraticCurveTo(w / 2 + 8, -8, w / 2 + 4, -12); ctx.stroke();
      if (e.fuse > 0 || Math.floor(t * 8) % 2) { ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.arc(w / 2 + 4 + wob(1, 1), -12 + wob(2, 1), 3.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.fillText('INK', w / 2, h - 12);
      eyes(w / 2 - 4 + d * 2, 17, 1, '#fff', 2.2, false);
      const s = Math.sin(t * 14); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 - 6, h - 6); ctx.lineTo(w / 2 - 7 + s * 4, h); ctx.moveTo(w / 2 + 6, h - 6); ctx.lineTo(w / 2 + 7 - s * 4, h); ctx.stroke();
    }
  }
  function drawEnemy(g, e) {
    if (e.boss) { drawBoss(g, e); return; }
    ctx.save();
    const sh = e.shakeT > 0 ? (Math.random() - .5) * 4 : 0; e.shakeT = Math.max(0, (e.shakeT || 0) - .016);
    ctx.translate(e.x + sh, e.y);
    if (e.spawnT > 0) ctx.globalAlpha = 1 - e.spawnT / .35;
    if (e.st === 'wind' && Math.floor(g.time * 16) % 2) { ctx.fillStyle = 'rgba(200,20,28,.2)'; ctx.beginPath(); ctx.ellipse(e.w / 2, e.h / 2, e.w * .8, e.h * .7, 0, 0, 7); ctx.fill(); }
    if (e.held) { ctx.translate(e.w / 2, e.h / 2); ctx.rotate(Math.sin(g.time * 18) * .3); ctx.translate(-e.w / 2, -e.h / 2); }
    if (e.thrown) { ctx.translate(e.w / 2, e.h / 2); ctx.rotate(e.thrownT * 14 * Math.sign(e.vx || 1)); ctx.translate(-e.w / 2, -e.h / 2); }
    drawFoeBody(e.type, e, e.t, e.flashT > 0);
    if (e.stun > 0) { ctx.strokeStyle = RED; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { const a = g.time * 6 + k * 2.1; ctx.beginPath(); ctx.arc(e.w / 2 + Math.cos(a) * 14, -8 + Math.sin(a) * 4, 3, 0, 7); ctx.stroke(); } }
    ctx.restore();
    if (e.type === 'sniper' && e.st === 'wind') {
      ctx.strokeStyle = `rgba(200,20,28,${.35 + e.at * .6})`; ctx.lineWidth = e.at > .6 ? 2.5 : 1.2; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(cx(e) + e.dir * 14, e.y + 18); ctx.lineTo(e.aimX, e.aimY); ctx.stroke(); ctx.setLineDash([]);
    }
    if (e.hp < e.max && e.alive && !e.held) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(e.x, e.y - 10, e.w, 4); ctx.fillStyle = RED; ctx.fillRect(e.x, e.y - 10, e.w * Math.max(0, e.hp / e.max), 4); }
  }
  function drawBoss(g, b) {
    const f = b.flashT > 0, ink = f ? '#fff' : INK, d = b.dir || -1, t = b.t;
    ctx.save();
    const sh = b.shakeT > 0 ? (Math.random() - .5) * 6 : 0; b.shakeT = Math.max(0, (b.shakeT || 0) - .016);
    ctx.translate(b.x + sh, b.y);
    if (b.dead) { ctx.globalAlpha = Math.max(0, 1 - b.deadT / 1.6); ctx.translate(b.w / 2, b.h); ctx.rotate(d * Math.min(1.5, b.deadT * 2)); ctx.translate(-b.w / 2, -b.h); }
    if (b.held || b.thrown) { ctx.translate(b.w / 2, b.h / 2); ctx.rotate(b.thrown ? b.thrownT * 10 : Math.sin(g.time * 14) * .25); ctx.translate(-b.w / 2, -b.h / 2); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (b.kind === 'eraser') {
      const w = b.w, h = b.h;
      ctx.fillStyle = f ? '#fff' : '#eba3ab'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(w - 4, 0); ctx.lineTo(w, h - 10); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = f ? '#fff' : '#6c88c4'; ctx.fillRect(w * .52, 2, w * .44, h - 12); ctx.strokeRect(w * .52, 2, w * .44, h - 12);
      ctx.fillStyle = '#fff'; ctx.font = '900 12px Inter'; ctx.textAlign = 'center'; ctx.fillText('ERASE', w * .74, h / 2 + 4);
      const ex = d > 0 ? w * .62 : w * .14; eyes(ex, 22, 1, RED, 4, true);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex - 4, 42); ctx.lineTo(ex + 14, 38); ctx.stroke();
      const s = Math.sin(t * 9); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(w * .3, h - 2); ctx.lineTo(w * .3 + s * 8, h + 2); ctx.moveTo(w * .7, h - 4); ctx.lineTo(w * .7 - s * 8, h + 2); ctx.stroke();
    } else if (b.kind === 'highlighter') {
      const w = b.w, h = b.h; ctx.translate(w / 2, h / 2); ctx.rotate(b.st === 'dive' ? Math.atan2(b.vy, b.vx) - Math.PI / 2 : Math.sin(t * 2) * .12); ctx.translate(-w / 2, -h / 2);
      ctx.fillStyle = f ? '#fff' : '#d7ff1f'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      roundRect(4, 26, w - 8, h - 46, 8); ctx.fill(); ctx.stroke();
      if (b.st !== 'stuck') { ctx.fillStyle = f ? '#fff' : '#b8dc10'; roundRect(2, 0, w - 4, 32, 6); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(10, h - 20); ctx.lineTo(w - 10, h - 20); ctx.lineTo(w / 2 + 6, h); ctx.lineTo(w / 2 - 6, h); ctx.fill();
      eyes(w / 2 - 4, 48, 1, RED, 3, true);
      ctx.fillStyle = INK; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.save(); ctx.translate(w / 2, 80); ctx.rotate(-Math.PI / 2); ctx.fillText('NEON', 0, 3); ctx.restore();
      if (b.st === 'lwind' && Math.floor(g.time * 14) % 2) { ctx.fillStyle = 'rgba(215,255,31,.6)'; ctx.beginPath(); ctx.arc(w / 2, h, 14, 0, 7); ctx.fill(); }
    } else if (b.kind === 'stapler') {
      const w = b.w, h = b.h, jaw = (b.jaw || 0) * .5;
      ctx.save(); if (d > 0) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = f ? '#fff' : '#2a2a2e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      roundRect(0, h - 22, w, 22, 6); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(w - 8, h - 22); ctx.rotate(jaw); ctx.fillStyle = f ? '#fff' : RED; roundRect(-w + 8, -34, w - 4, 34, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ddd'; ctx.fillRect(-w + 14, -6, 20, 6);
      eyes(-w + 40, -22, 1, '#fff', 3.5, true); ctx.restore();
      ctx.restore();
      const s = Math.sin(t * 7); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(24, h); ctx.lineTo(20 + s * 6, h + 2); ctx.moveTo(w - 24, h); ctx.lineTo(w - 20 - s * 6, h + 2); ctx.stroke();
    } else if (b.kind === 'twins') {
      const w = b.w, h = b.h, col = b.twin ? RED : INK, s = Math.sin(t * 12) * (Math.abs(b.vx) > 20 ? 1 : 0);
      if (b.rage > 0) { ctx.fillStyle = 'rgba(200,20,28,.18)'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w, h * .7, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = f ? '#fff' : col; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      roundRect(w / 2 - 9, 14, 18, 28, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = f ? '#fff' : (b.twin ? '#8a0d13' : '#333'); roundRect(w / 2 - 8, 0, 16, 16, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(w / 2 - 9, 26, 18, 5);
      eyes(w / 2 - 4 + d * 2, 7, 1, '#fff', 2, true);
      ctx.strokeStyle = col; ctx.lineWidth = 4; const atk = b.st === 'slash';
      ctx.beginPath(); ctx.moveTo(w / 2, 22); ctx.lineTo(w / 2 + d * (atk ? 30 : 14), atk ? 18 : 34); ctx.moveTo(w / 2, 22); ctx.lineTo(w / 2 - d * 12, 34); ctx.moveTo(w / 2 - 4, 42); ctx.lineTo(w / 2 - 6 + s * 8, h); ctx.moveTo(w / 2 + 4, 42); ctx.lineTo(w / 2 + 6 - s * 8, h); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '900 8px Inter'; ctx.textAlign = 'center'; ctx.fillText(b.name, w / 2, -6);
    } else if (b.kind === 'editor') {
      const w = b.w, h = b.h;
      ctx.fillStyle = f ? '#fff' : '#1b1b1f'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w / 2, 24); ctx.lineTo(w + 6 + Math.sin(t * 3) * 4, h); ctx.lineTo(-6 - Math.sin(t * 3) * 4, h); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = f ? '#fff' : '#f3eee1'; ctx.beginPath(); ctx.arc(w / 2, 18, 16, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w / 2 - 8, 10); ctx.lineTo(w / 2 + 8, 26); ctx.moveTo(w / 2 + 8, 10); ctx.lineTo(w / 2 - 8, 26); ctx.stroke();
      ctx.save(); ctx.translate(w / 2 + d * 26, 60); ctx.rotate(d * (b.st === 'strike' && b.at > .8 ? 1.6 : .5)); ctx.fillStyle = RED; roundRect(-6, -60, 12, 80, 5); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-6, 20); ctx.lineTo(6, 20); ctx.lineTo(0, 34); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(200,20,28,.8)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(8 + k * 18, h + 6 + ((t * 60 + k * 17) % 30), 2.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.fillText('EDITOR', w / 2, h - 16);
    }
    if (b.stun > 0 && !b.dead) { ctx.strokeStyle = RED; ctx.lineWidth = 2.5; for (let k = 0; k < 3; k++) { const a = g.time * 6 + k * 2.1; ctx.beginPath(); ctx.arc(b.w / 2 + Math.cos(a) * 22, -10 + Math.sin(a) * 5, 4, 0, 7); ctx.stroke(); } }
    ctx.restore();
    // boss telegraphs
    if (b.kind === 'highlighter' && b.st === 'lwind' && b.aim) { ctx.strokeStyle = 'rgba(160,200,0,.6)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(cx(b), b.y + b.h); ctx.lineTo(cx(b) + Math.sin(b.aim.a0) * 500, b.y + b.h + Math.cos(b.aim.a0) * 500); ctx.stroke(); ctx.setLineDash([]); }
    if (b.beam) { const m = b.beam; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(215,255,31,.45)'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(m.ox, m.oy); ctx.lineTo(m.ex, m.ey); ctx.stroke(); ctx.strokeStyle = '#efff8a'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
    if (b.kind === 'editor' && b.lines && !b.cut) b.lines.forEach((l) => { ctx.strokeStyle = `rgba(200,20,28,${.3 + b.at * .6})`; ctx.lineWidth = 2 + b.at * 3; ctx.setLineDash([18, 10]); ctx.beginPath(); ctx.moveTo(0, l.y); ctx.lineTo(W, l.y); ctx.stroke(); ctx.setLineDash([]); });
    if (b.kind === 'editor' && b.ring) { const r = b.ring; ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(r.x, r.y, r.r, g.time * 3, g.time * 3 + 6.283); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = `rgba(200,20,28,${b.at * .25})`; ctx.fill(); }
  }
  function drawProps(g) {
    g.props.forEach((o) => {
      if (o.dead) return;
      ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); if (o.thrown) ctx.rotate(o.thrownT * 12 * Math.sign(o.vx || 1));
      if (o.kind === 'book') { ctx.fillStyle = '#7a1f22'; ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h); ctx.fillStyle = '#f3eee1'; ctx.fillRect(-o.w / 2 + 3, -o.h / 2 + 3, o.w - 6, 3); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h); }
      else if (o.kind === 'inkpot') { ctx.fillStyle = INK; roundRect(-o.w / 2, -o.h / 2 + 5, o.w, o.h - 5, 4); ctx.fill(); ctx.fillStyle = '#555'; ctx.fillRect(-5, -o.h / 2, 10, 6); ctx.fillStyle = '#fff'; ctx.font = '900 7px Inter'; ctx.textAlign = 'center'; ctx.fillText('INK', 0, 5); }
      else if (o.kind === 'staple') { ctx.strokeStyle = '#9aa0a8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(-12, -4); ctx.lineTo(12, -4); ctx.lineTo(12, 6); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); if (!o.held && Math.floor(g.time * 4) % 2) { ctx.fillStyle = RED; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.fillText('GRAB', 0, -12); } }
      ctx.restore();
    });
    g.pickups.forEach((k) => {
      const y = k.y + Math.sin(k.bob * 3) * 4;
      ctx.strokeStyle = k.kind === 'heal' ? RED : INK; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(k.x, y, 18, g.time, g.time + 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.translate(k.x, y);
      if (k.kind === 'heal') { ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(10, 2, 0, 10); ctx.quadraticCurveTo(-10, 2, 0, -11); ctx.fill(); }
      else if (k.kind === 'spear') { ctx.rotate(-.6); ctx.fillStyle = '#e0b040'; ctx.fillRect(-16, -3, 26, 6); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(18, 0); ctx.lineTo(10, 4); ctx.fill(); }
      else if (k.kind === 'sword') { ctx.rotate(-.6); ctx.fillStyle = '#efe3b8'; ctx.fillRect(-16, -4, 32, 8); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-16, -4, 32, 8); }
      else if (k.kind === 'pistol' || k.kind === 'stapler') { ctx.fillStyle = INK; ctx.fillRect(-10, -6, 20, 8); ctx.fillRect(-10, -2, 7, 11); if (k.kind === 'stapler') { ctx.fillStyle = RED; ctx.fillRect(-8, -9, 16, 3); } }
      else if (k.kind === 'shield') { ctx.fillStyle = '#e8a0a8'; roundRect(-7, -12, 14, 24, 3); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.restore();
    });
  }
  function drawShots(g) {
    g.shots.forEach((s) => {
      if (s.delay > 0) return;
      ctx.save(); ctx.translate(s.x, s.y);
      if (s.kind === 'graphite') { ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -4); ctx.lineTo(-8, 4); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-30, 0); ctx.stroke(); }
      else if (s.kind === 'bigstaple' || s.kind === 'staple') { ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.strokeStyle = s.mine ? RED : '#8d939b'; ctx.lineWidth = s.kind === 'staple' ? 3 : 5; const k = s.kind === 'staple' ? 6 : 12; ctx.beginPath(); ctx.moveTo(-k, -k * .6); ctx.lineTo(k, -k * .6); ctx.lineTo(k, k * .6); ctx.lineTo(-k, k * .6); ctx.stroke(); }
      else if (s.kind === 'ink') { ctx.fillStyle = s.mine ? INK : RED; ctx.beginPath(); ctx.arc(0, 0, s.r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(-Math.sign(s.vx) * 10, 0, s.r * .6, 0, 7); ctx.fill(); }
      else if (s.kind === 'drop') { ctx.fillStyle = '#b8dc10'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -s.r * 1.6); ctx.quadraticCurveTo(s.r, 0, 0, s.r); ctx.quadraticCurveTo(-s.r, 0, 0, -s.r * 1.6); ctx.fill(); ctx.stroke(); }
      else if (s.kind === 'dart') { ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.fillStyle = s.red ? RED : INK; ctx.fillRect(-12, -3, 18, 6); ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(14, 0); ctx.lineTo(6, 3); ctx.fill(); }
      else if (s.kind === 'weapon') { ctx.rotate(s.spin || 0); ctx.fillStyle = INK; ctx.fillRect(-14, -3, 28, 6); }
      if (s.mine && s.kind !== 'ink' && s.kind !== 'staple' && s.kind !== 'weapon') { ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, s.r + 4, 0, 7); ctx.stroke(); }
      ctx.restore();
    });
  }
  function drawYoyo(g) {
    const p = g.p, y = p.yoyo; if (y.state === 'ready' && (p.held || p.grabbedBy)) return;
    const hx = cx(p) + p.facing * 12, hy = p.gs < 0 ? p.y + p.h - 30 : p.y + 30;
    ctx.strokeStyle = 'rgba(17,17,17,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(y.x, y.y); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(y.x, y.y, y.state === 'ready' ? 5 : 8, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function drawFx(g) {
    g.waves.forEach((w) => {
      if (w.ring) { ctx.strokeStyle = w.red ? RED : INK; ctx.globalAlpha = Math.max(0, w.life * 2.5); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; return; }
      ctx.fillStyle = INK; const h = 26 * Math.min(1, w.life); ctx.beginPath(); ctx.moveTo(w.x - 14, w.gy); ctx.lineTo(w.x - 4, w.gy - h); ctx.lineTo(w.x + 4, w.gy - h * .6); ctx.lineTo(w.x + 14, w.gy); ctx.fill();
    });
    g.chains.forEach((c) => { ctx.strokeStyle = RED; ctx.lineWidth = 5 * c.life / .3; ctx.beginPath(); ctx.moveTo(c.x0, c.y0); for (let k = 1; k < 6; k++) ctx.lineTo(lerp(c.x0, c.x1, k / 6) + wob(k, 8), lerp(c.y0, c.y1, k / 6) + wob(k + 9, 8)); ctx.lineTo(c.x1, c.y1); ctx.stroke(); });
    g.particles.forEach((q) => {
      if (q.ghost) { drawTamer(null, q.x + PW / 2, q.y, q.pose, q.anim, q.facing, 1, q.life * 2, q.gs || 1); return; }
      if (q.corpse) { ctx.save(); ctx.globalAlpha = Math.min(1, q.life * 2); ctx.translate(q.x + q.w / 2, q.y + q.h / 2); ctx.rotate(q.rot); ctx.translate(-q.w / 2, -q.h / 2); drawFoeBody(q.type, { w: q.w, h: q.h, dir: q.dir, st: 'walk', fuse: 0, stun: 1, vx: 0 }, 0, false); ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(q.w / 2 - 6, 4); ctx.lineTo(q.w / 2 + 6, 14); ctx.moveTo(q.w / 2 + 6, 4); ctx.lineTo(q.w / 2 - 6, 14); ctx.stroke(); ctx.restore(); return; }
      ctx.globalAlpha = Math.min(1, q.life * 3); ctx.fillStyle = q.c;
      if (q.blob) { ctx.beginPath(); ctx.ellipse(q.x, q.y, q.s, q.s * .8, Math.atan2(q.vy, q.vx), 0, 7); ctx.fill(); } else ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
      ctx.globalAlpha = 1;
    });
    g.texts.forEach((t) => {
      ctx.globalAlpha = Math.min(1, t.life * 2.5); ctx.font = mfont(t.size); ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,250,235,.9)'; ctx.strokeText(t.s, t.x, t.y); ctx.fillStyle = t.c; ctx.fillText(t.s, t.x, t.y); ctx.globalAlpha = 1;
    });
  }
  function drawWorld(g) {
    drawArena(g); drawInkObjs(g); drawProps(g);
    g.enemies.forEach((e) => drawEnemy(g, e));
    const p = g.p;
    if (!(p.inv > 0 && !g.failed && Math.floor(g.time * 20) % 2 && !p.grabbedBy)) {
      if (g.oc > 0) { ctx.save(); ctx.globalAlpha = .5; drawTamer(p, cx(p) - 4, p.y, p.pose, p.anim, p.facing, p.squash, .4, p.gs); ctx.restore(); }
      drawTamer(p, cx(p), p.y, p.pose, p.anim + (p.flip ? p.flip * 20 : 0), p.facing, p.squash, g.failed ? Math.max(0, 1 - g.failT) : 1, p.gs);
      if (p.counter > 0) { ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx(p), cy(p), 34 + Math.sin(g.time * 20) * 3, 0, 7); ctx.stroke(); }
      if (input.block && p.pose === 'block') { ctx.strokeStyle = p.blockT < PARRY_WIN ? RED : 'rgba(17,17,17,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx(p) + p.facing * 4, cy(p), 30, p.facing > 0 ? -1.1 : Math.PI - 1.1, p.facing > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke(); }
    }
    if (p.grabbedBy) { ctx.fillStyle = RED; ctx.fillRect(cx(p) - 30, p.y - 22, 60 * Math.min(1, p.mash), 6); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(cx(p) - 30, p.y - 22, 60, 6); ctx.fillStyle = INK; ctx.font = mfont(14); ctx.textAlign = 'center'; ctx.fillText(isTouch ? 'TAP FAST!' : 'MASH ANY KEY!', cx(p), p.y - 28); }
    if (p.pinned > 0) { ctx.strokeStyle = '#8d939b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx(p) - 16, p.y + 18); ctx.lineTo(cx(p) - 16, p.y + 8); ctx.lineTo(cx(p) + 16, p.y + 8); ctx.lineTo(cx(p) + 16, p.y + 18); ctx.stroke(); }
    drawYoyo(g); drawShots(g); drawFx(g);
  }
  function bar(x, y, w, h, v, c, label, blink) {
    ctx.fillStyle = 'rgba(255,250,235,.8)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = c; ctx.fillRect(x, y, w * clamp(v, 0, 1), h);
    if (blink) { ctx.fillStyle = `rgba(255,255,255,${.3 + Math.sin(performance.now() / 80) * .3})`; ctx.fillRect(x, y, w, h); }
    sketchRect(x, y, w, h, 2.5, INK, x + y);
    if (label) { ctx.fillStyle = INK; ctx.font = font(11, 900); ctx.textAlign = 'left'; ctx.fillText(label, x + 4, y + h - 3); }
  }
  function drawHUD(g) {
    const p = g.p;
    bar(16, 14, 220, 16, p.hp / p.max, RED, `INK ${Math.max(0, Math.ceil(p.hp))}`);
    bar(16, 36, 160, 11, g.oc > 0 ? g.oc / 6 : g.rage / 100, g.oc > 0 ? '#ff2a36' : '#5a0d10', g.oc > 0 ? 'OVERCLOCK' : g.rage >= 100 ? (isTouch ? 'RAGE READY: 🔥' : 'RAGE READY: R') : 'RAGE', g.rage >= 100 || g.oc > 0);
    bar(16, 52, 110, 8, g.inkM / 100, '#333', '');
    ctx.fillStyle = INK; ctx.font = font(10, 800); ctx.textAlign = 'left'; ctx.fillText('DRAW INK', 132, 60);
    if (p.weapon) { ctx.font = mfont(14); ctx.fillStyle = INK; ctx.fillText(`${WEAPONS[p.weapon.kind].name} ×${p.weapon.uses}`, 16, 80); }
    // style rank
    const r = RANKS[g.rankI], pop = g.rankPop > 0 ? 1 + g.rankPop * .6 : 1, insane = g.rankI === 5;
    ctx.save(); ctx.translate(W - 70, 52); ctx.scale(pop, pop); ctx.rotate(-.08 + (insane ? Math.sin(performance.now() / 40) * .05 : 0));
    ctx.font = mfont(insane ? 30 : 52); ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,250,235,.9)'; ctx.strokeText(r[0], 0, 10); ctx.fillStyle = g.rankI >= 4 ? RED : INK; ctx.fillText(r[0], 0, 10);
    ctx.restore();
    ctx.font = mfont(13); ctx.textAlign = 'center'; ctx.fillStyle = INK; if (!insane) ctx.fillText(r[1], W - 70, 82);
    const nx = RANKS[g.rankI + 1], prog = nx ? (g.style - r[2]) / (nx[2] - r[2]) : 1; ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(W - 112, 88, 84, 4); ctx.fillStyle = RED; ctx.fillRect(W - 112, 88, 84 * clamp(prog, 0, 1), 4);
    if (g.hits > 2) { ctx.font = mfont(18); ctx.fillStyle = INK; ctx.fillText(`${g.hits} HITS`, W - 70, 112); }
    // center
    ctx.textAlign = 'center';
    const boss = g.bossList.filter((b) => !b.dead || b.deadT < 1.2);
    if (boss.length) {
      const hp = boss.reduce((a, b) => a + Math.max(0, b.hp), 0), mx = boss.reduce((a, b) => a + b.max, 0);
      bar(W / 2 - 180, 20, 360, 14, hp / mx, RED, ''); ctx.font = mfont(16); ctx.fillStyle = INK; ctx.fillText(g.bossName, W / 2, 52);
    } else if (g.daily) { ctx.font = mfont(26); ctx.fillStyle = g.timeLeft < 10 ? RED : INK; ctx.fillText(fmtTime(Math.ceil(g.timeLeft)), W / 2, 36); ctx.font = mfont(14); ctx.fillStyle = INK; ctx.fillText(`DAILY RIOT #${g.daily} · ${g.kos} KOs`, W / 2, 56); }
    else if (g.kind === 'arena') { ctx.font = mfont(18); ctx.fillStyle = INK; ctx.fillText(`WAVE ${g.waveI + 1} · ${g.kos} KOs`, W / 2, 30); }
    else if (g.kind === 'story') { ctx.font = mfont(15); ctx.fillStyle = INK; ctx.fillText(`${STAGES[g.si].name.toUpperCase()} · WAVE ${Math.max(1, g.waveI + 1)}/${g.waveList.length || 1}`, W / 2, 28); }
    if (g.kind === 'rush') { ctx.font = mfont(15); ctx.fillStyle = INK; ctx.fillText(`BOSS RUSH ${g.rush + 1}/5 · ${fmtTime(g.rushT)}`, W / 2, 72); }
    if (g.ruleName) { ctx.font = mfont(14); ctx.fillStyle = RED; ctx.fillText(`RULE: ${{ gflip: 'GRAVITY FLIPPED', swap: 'CONTROLS SWAPPED', mirror: 'MIRRORED' }[g.ruleName]} (${Math.ceil(g.ruleT)})`, W / 2, boss.length ? 72 : 90); }
    if (g.banner) {
      const b = g.banner, a = Math.min(1, b.t * 3);
      ctx.globalAlpha = a; ctx.fillStyle = b.red ? 'rgba(200,20,28,.92)' : 'rgba(17,17,17,.88)'; ctx.save(); ctx.translate(W / 2, 200); ctx.rotate(-.03); ctx.fillRect(-W / 2 - 20, -40, W + 40, b.sub ? 92 : 70); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = mfont(40); ctx.fillText(b.title, W / 2, 205); if (b.sub) { ctx.font = font(16, 800); ctx.fillText(b.sub, W / 2, 236); } ctx.globalAlpha = 1;
    }
    if (g.time < 5 && g.kind === 'story' && g.si === 0) { ctx.font = font(14, 800); ctx.fillStyle = INK; ctx.fillText(isTouch ? '👊 attack · ⤒ jump · 🛡 block (tap just before a hit = PARRY) · ✏️ draw · 🤚 grab' : 'X attack · Z jump · Q block (just before a hit = PARRY) · E draw · F grab · C yo-yo · Shift dash', W / 2, H - 20); }
  }
  function drawPlay(g) {
    boilK = Math.floor(g.boil * 8);
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - .5) * g.shake, (Math.random() - .5) * g.shake);
    if (g.zoom > 0) { const z = 1 + Math.min(1, g.zoom) * .14; ctx.translate(g.zoomX, g.zoomY); ctx.scale(z, z); ctx.translate(-g.zoomX, -g.zoomY); }
    if (g.rules.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(g);
    ctx.restore();
    if (g.oc > 0) { ctx.fillStyle = `rgba(200,20,28,${.06 + Math.sin(g.time * 10) * .02})`; ctx.fillRect(0, 0, W, H); const gr = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 640); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,0,6,.35)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    if (g.flash > 0) { ctx.globalAlpha = Math.min(.5, g.flash * 2.5); ctx.fillStyle = g.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    drawHUD(g);
  }

  // ---------------- Menus ----------------
  let items = [], shareRect = null, shareMsg = '', shareMsgT = 0, sharedAt = 0, mapSel = 0, introStep = 0;
  function paperScreen(wi = 0) { ctx.drawImage(paperBg(wi), 0, 0); ctx.fillStyle = 'rgba(243,238,225,.55)'; ctx.fillRect(0, 0, W, H); }
  function title(s, y, size = 56, c = INK) { ctx.font = mfont(size); ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,250,235,.9)'; ctx.strokeText(s, W / 2, y); ctx.fillStyle = c; ctx.fillText(s, W / 2, y); }
  function button(label, x, y, w, h, sel, red) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(sel ? -.015 : 0);
    ctx.fillStyle = sel ? (red ? RED : INK) : 'rgba(255,250,235,.85)'; ctx.fillRect(-w / 2, -h / 2, w, h);
    sketchRect(-w / 2, -h / 2, w, h, 3, INK, x + y);
    ctx.fillStyle = sel ? '#fff' : INK; ctx.font = mfont(Math.min(24, h * .5)); ctx.textAlign = 'center'; ctx.fillText(label, 0, h * .18);
    ctx.restore();
  }
  // a vertical list of buttons; keyboard, mouse and touch all work
  function menu(list, y0, gap = 58, w = 340, h = 46, x0 = W / 2 - w / 2) {
    items = list;
    list.forEach((it, i) => { it.r = { x: x0, y: y0 + i * gap, w, h }; button(it.label, x0, y0 + i * gap, w, h, menuSel === i, it.red); });
  }
  function handleMenu(dirKeys = true) {
    if (!items.length) return;
    if (clickPt) { const i = items.findIndex((it) => it.r && clickPt.x >= it.r.x && clickPt.x <= it.r.x + it.r.w && clickPt.y >= it.r.y && clickPt.y <= it.r.y + it.r.h); if (i >= 0) { menuSel = i; SFX.select(); items[i].act(); return; } }
    if (input.okP || input.atkP) { const it = items[menuSel]; if (it) { SFX.select(); it.act(); } }
    void dirKeys;
  }
  window.addEventListener('keydown', (e) => {
    if (mode === 'play' || mode === 'map') return;
    const n = items.length || 1;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { menuSel = (menuSel + 1) % n; SFX.select(); }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { menuSel = (menuSel + n - 1) % n; SFX.select(); }
    if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) setTimeout(() => { mode = 'play'; }, 0);
  });
  window.addEventListener('keydown', (e) => {
    if (mode !== 'map') return;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') mapSel = Math.min(LEVELS - 1, mapSel + 1);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') mapSel = Math.max(0, mapSel - 1);
    if (e.code === 'ArrowDown' || e.code === 'KeyS') mapSel = Math.min(LEVELS - 1, mapSel + 4);
    if (e.code === 'ArrowUp' || e.code === 'KeyW') mapSel = Math.max(0, mapSel - 4);
    if (e.code === 'Escape') { mode = 'title'; menuSel = 0; }
  });
  function drawTitle(dt) {
    titleT += dt; boilK = Math.floor(titleT * 8);
    paperScreen(0);
    // attract: Tamer kicking a scribble around
    const t = titleT, kx = 620 + Math.sin(t * 1.3) * 20;
    drawTamer(null, 300, GY - PH - 10, ['jab', 'cross', 'kick', 'idle'][Math.floor(t * 3) % 4], t * 3, 1, 1);
    ctx.save(); ctx.translate(340 + ((t * 120) % 200), GY - 30 - Math.abs(Math.sin(t * 3)) * 26); ctx.rotate(t * 8); ctx.translate(-10, -14); drawFoeBody('scribble', { w: 20, h: 28, dir: -1 }, t, false); ctx.restore();
    ctx.save(); ctx.translate(kx, GY - 82); drawFoeBody('brute', { w: 46, h: 72, dir: -1, st: Math.floor(t) % 3 === 0 ? 'wind' : 'walk' }, t, false); ctx.restore();
    ctx.save(); ctx.translate(760, GY - 58); drawFoeBody('knight', { w: 30, h: 58, dir: -1, st: 'walk', stun: 0, vx: 20 }, t, false); ctx.restore();
    sketchLine(0, GY, W, GY, 4, INK, 3);
    for (let i = 0; i < 6; i++) splatShape(120 + i * 150, GY + 2, 10 + hash(i, 1) * 14, i, i % 3 ? 'rgba(10,10,10,.8)' : 'rgba(200,20,28,.8)');
    ctx.save(); ctx.translate(W / 2, 92); ctx.rotate(-.04);
    ctx.font = mfont(92); ctx.textAlign = 'left'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,250,235,.95)';
    const w1 = ctx.measureText('INK ').width, w2 = ctx.measureText('RIOT').width, x0 = -(w1 + w2) / 2;
    ctx.strokeText('INK RIOT', x0, 0); ctx.fillStyle = INK; ctx.fillText('INK', x0, 0); ctx.fillText('RIOT', x0 + w1 + 4, 4); ctx.fillStyle = RED; ctx.fillText('RIOT', x0 + w1, 0); ctx.restore();
    splatShape(W / 2 + 190, 70, 14, 7, RED);
    ctx.font = font(15, 800); ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.fillText('The Editor is erasing the notebook. Tamer has ink and a bad attitude.', W / 2, 132);
    const n = dailyNum(), dr = save.daily && save.daily[n];
    menu([
      { label: save.unlocked > 0 ? 'STORY — CONTINUE' : 'STORY', act: () => { mapSel = Math.min(save.unlocked, LEVELS - 1); if (!save.seenIntro) { mode = 'intro'; introStep = 0; } else mode = 'map'; menuSel = 0; } },
      { label: `DAILY RIOT #${n}${dr && dr.done ? ' ✓' : ''}`, red: true, act: () => { if (dr && dr.done) { result = { kind: 'daily', kos: dr.kos, rank: dr.rank, dmg: dr.dmg, again: true }; game = { daily: n }; mode = 'daily'; menuSel = 0; } else startRun('daily'); } },
      { label: `ARENA${save.arenaBest ? ` · BEST WAVE ${save.arenaBest}` : ''}`, act: () => startRun('arena') },
      { label: `BOSS RUSH${save.rushBest ? ` · ${fmtTime(save.rushBest)}` : ''}`, act: () => startRun('rush') }
    ], 160, 56, 380, 44);
    ctx.font = font(12, 700); ctx.fillStyle = 'rgba(17,17,17,.65)'; ctx.textAlign = 'center';
    ctx.fillText(isTouch ? 'Tap a mode · stylized ink action, no gore' : '↑↓ + Enter · X attack · Z jump · Q block/parry · E draw · F grab · C yo-yo · R rage · M sound', W / 2, H - 14);
    if (save.kos) { ctx.textAlign = 'right'; ctx.fillText(`${save.kos} total KOs`, W - 14, 24); }
    handleMenu();
  }
  function drawIntro() {
    paperScreen(4); boilK = Math.floor(performance.now() / 125);
    const lines = [
      ['THE NOTEBOOK CITY', 'Every doodle, every scribble, every stickman lives on these pages.'],
      ['THE EDITOR', 'Somebody with a red pen decided the notebook is "a draft". He is erasing it. Page by page.'],
      ['TAMER', 'One stickman with a yo-yo, a pencil and a very bad attitude. Time to start a riot.']
    ];
    const [h, s] = lines[introStep];
    title(h, 200, 54, introStep === 1 ? RED : INK);
    ctx.font = font(18, 700); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(s, W / 2, 250);
    if (introStep === 2) drawTamer(null, W / 2, 300, 'idle', performance.now() / 300, 1, 1);
    if (introStep === 1) { ctx.save(); ctx.translate(W / 2 - 35, 290); drawBoss({ time: 0 }, { kind: 'editor', x: 0, y: 0, w: 70, h: 130, t: performance.now() / 1000, dir: 1, flashT: 0, stun: 0, st: 'walk' }); ctx.restore(); }
    menu([{ label: introStep < 2 ? 'NEXT' : "LET'S RIOT", red: introStep === 2, act: () => { introStep++; if (introStep > 2) { save.seenIntro = true; writeSave(); mode = 'map'; menuSel = 0; } } }], 450, 56, 260, 46);
    handleMenu();
  }
  function drawMap() {
    paperScreen(Math.floor(mapSel / 4)); boilK = Math.floor(performance.now() / 125);
    title('STORY', 52, 44);
    const cw = 196, ch = 74, gx = 16, gy = 10, x0 = W / 2 - (cw * 4 + gx * 3) / 2 + 60, y0 = 70;
    let hit = -1;
    WORLDS.forEach((w, wi) => {
      ctx.font = mfont(13); ctx.textAlign = 'right'; ctx.fillStyle = wi * 4 <= save.unlocked ? INK : 'rgba(0,0,0,.3)'; ctx.fillText(w.name, x0 - 10, y0 + wi * (ch + gy) + ch / 2 + 5);
      for (let k = 0; k < 4; k++) {
        const i = wi * 4 + k, x = x0 + k * (cw + gx), y = y0 + wi * (ch + gy), lock = i > save.unlocked, sel = i === mapSel, st = STAGES[i];
        ctx.fillStyle = sel ? INK : lock ? 'rgba(0,0,0,.06)' : 'rgba(255,250,235,.9)'; ctx.fillRect(x, y, cw, ch); sketchRect(x, y, cw, ch, sel ? 4 : 2.5, st.boss ? RED : INK, i * 9);
        ctx.textAlign = 'left'; ctx.font = font(11, 900); ctx.fillStyle = sel ? '#fff' : lock ? 'rgba(0,0,0,.35)' : st.boss ? RED : '#555'; ctx.fillText(`${wi + 1}-${k + 1}${st.boss ? ' BOSS' : ''}`, x + 10, y + 18);
        ctx.font = mfont(16); ctx.fillStyle = sel ? '#fff' : lock ? 'rgba(0,0,0,.35)' : INK; ctx.fillText(lock ? '🔒 locked' : st.name.replace('BOSS: ', ''), x + 10, y + 44);
        const rk = save.ranks[i]; if (rk != null) { ctx.textAlign = 'right'; ctx.font = mfont(26); ctx.fillStyle = rk >= 4 ? RED : sel ? '#fff' : INK; ctx.fillText(RANKS[rk][0] === 'INSANE' ? '!!' : RANKS[rk][0], x + cw - 10, y + 62); }
        if (clickPt && clickPt.x >= x && clickPt.x <= x + cw && clickPt.y >= y && clickPt.y <= y + ch) hit = i;
      }
    });
    menu([{ label: '← BACK', act: () => { mode = 'title'; menuSel = 0; } }], 500, 0, 150, 34, 30);
    ctx.font = font(13, 700); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(isTouch ? 'Tap a page to fight · ranks: D C B A S INSANE' : 'Arrows + Enter · ranks: D C B A S INSANE (!!)', W / 2 + 60, 522);
    if (hit >= 0) { if (hit === mapSel && hit <= save.unlocked) startRun('story', hit); else { mapSel = hit; SFX.select(); } clickPt = null; }
    else if ((input.okP || input.atkP) && mapSel <= save.unlocked) startRun('story', mapSel);
    else handleMenu();
  }
  function overlay() { ctx.fillStyle = 'rgba(243,238,225,.86)'; ctx.fillRect(0, 0, W, H); }
  function drawPause() {
    overlay(); title('PAUSED', 140, 56);
    menu([
      { label: 'RESUME', act: () => { mode = 'play'; } },
      { label: 'RESTART', act: () => { const g = game; startRun(g.kind, g.si); } },
      { label: soundOn ? 'SOUND: ON' : 'SOUND: OFF', act: () => toggleSound() },
      { label: 'QUIT TO MENU', act: () => { mode = 'title'; menuSel = 0; playMusic(5); } }
    ], 190, 58);
  }
  function statLines(lines, y) { ctx.font = font(18, 800); ctx.fillStyle = INK; ctx.textAlign = 'center'; lines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * 28)); }
  function bigRank(r, y) { const k = RANKS[r]; ctx.save(); ctx.translate(W / 2, y); ctx.rotate(-.06); ctx.font = mfont(k[0] === 'INSANE' ? 64 : 96); ctx.textAlign = 'center'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(255,250,235,.95)'; ctx.strokeText(k[0], 0, 0); ctx.fillStyle = r >= 4 ? RED : INK; ctx.fillText(k[0], 0, 0); ctx.restore(); ctx.font = mfont(18); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(`${k[1]} STYLE`, W / 2, y + 26); }
  function drawClear() {
    overlay(); const r = result;
    title('RIOT CLEARED', 70, 52, RED); ctx.font = mfont(20); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(STAGES[r.si].name, W / 2, 102);
    bigRank(r.rank, 200);
    statLines([`${r.kos} KOs · ${r.dmg} damage taken · ${fmtTime(r.time)}`, r.unlock || ''], 262);
    menu([
      { label: 'NEXT PAGE →', red: true, act: () => startRun('story', Math.min(LEVELS - 1, r.si + 1)) },
      { label: 'REPLAY FOR A BETTER RANK', act: () => startRun('story', r.si) },
      { label: 'STORY MAP', act: () => { mode = 'map'; mapSel = Math.min(save.unlocked, LEVELS - 1); menuSel = 0; } }
    ], 320, 56);
    handleMenu();
  }
  function drawFail() {
    overlay(); title('TAMER GOT ERASED', 150, 50, RED);
    statLines([`${result.kos} KOs before going down`, 'Tip: block just before a hit lands for a PERFECT PARRY.'], 210);
    menu([
      { label: 'TRY AGAIN', red: true, act: () => { const g = game; startRun(g.kind, g.si); } },
      { label: game && game.kind === 'story' ? 'STORY MAP' : 'MENU', act: () => { mode = game && game.kind === 'story' ? 'map' : 'title'; menuSel = 0; } }
    ], 300, 58);
    handleMenu();
  }
  function drawArenaOver() {
    overlay(); title('ARENA OVER', 90, 52, RED);
    ctx.font = mfont(64); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(`WAVE ${result.wave}`, W / 2, 180);
    statLines([`${result.kos} KOs · best rank ${RANKS[result.rank][0]}`, result.newBest ? 'NEW BEST!' : `Best: wave ${save.arenaBest}`], 226);
    menu([{ label: 'AGAIN', red: true, act: () => startRun('arena') }, { label: 'MENU', act: () => { mode = 'title'; menuSel = 0; } }], 310, 58);
    handleMenu();
  }
  function drawRushOver() {
    overlay(); title('BOSS RUSH DONE', 90, 52, RED);
    ctx.font = mfont(64); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(fmtTime(result.time), W / 2, 180);
    statLines([`5 bosses · ${result.dmg} damage taken · rank ${RANKS[result.rank][0]}`, result.newBest ? 'NEW RECORD!' : `Record: ${fmtTime(save.rushBest)}`], 226);
    menu([{ label: 'AGAIN', red: true, act: () => startRun('rush') }, { label: 'MENU', act: () => { mode = 'title'; menuSel = 0; } }], 310, 58);
    handleMenu();
  }
  function shareText() {
    const n = game && game.daily, r = n && save.daily && save.daily[n];
    if (!r || !r.done) return '';
    const sk = streakNow(), rk = RANKS[r.rank || 0][0];
    const strip = RANKS.map((_, i) => (i <= (r.rank || 0) ? '🟥' : '⬛')).join('');
    return `INK RIOT Daily #${n} 🖋️\n💥 ${r.kos} KOs · rank ${rk} · ${r.dmg === 0 ? '0 damage 😤' : `${r.dmg} damage taken`}\n${strip}${sk > 1 ? `  🔥 ${sk}-day streak` : ''}\nBeat me: https://game.youooo.com/ink-riot.html?daily`;
  }
  function copyFallback(t) { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; } }
  function shareNow() {
    if (performance.now() - sharedAt < 800) return; sharedAt = performance.now();
    const t = shareText(); if (!t) return;
    const done = (msg) => { shareMsg = msg; shareMsgT = 3; };
    if (isTouch && navigator.share) { navigator.share({ text: t }).then(() => done('Shared! 🔥')).catch(() => { done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not share'); }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done('Copied! Paste it to a friend 📋')).catch(() => done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not copy'));
    else done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not copy');
  }
  // sharing has to happen inside the tap itself (phones block it from the draw loop)
  canvas.addEventListener('click', (e) => {
    if (!shareRect || mode !== 'daily') return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (x >= shareRect.x && x <= shareRect.x + shareRect.w && y >= shareRect.y && y <= shareRect.y + shareRect.h) shareNow();
  });
  window.addEventListener('keydown', (e) => { if (mode === 'daily' && menuSel === 0 && ['Enter', 'Space', 'KeyX', 'KeyJ'].includes(e.code)) shareNow(); });
  function drawDaily(dt) {
    overlay(); shareMsgT = Math.max(0, shareMsgT - dt);
    const n = game.daily, r = save.daily[n] || {};
    title(`DAILY RIOT #${n}`, 70, 46, RED);
    ctx.font = mfont(66); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(`${r.kos || 0} KOs`, W / 2, 150);
    bigRank(r.rank || 0, 236);
    const sk = streakNow();
    statLines([`${r.dmg === 0 ? '0 damage. Untouchable.' : `${r.dmg || 0} damage taken`}${sk > 1 ? ` · 🔥 ${sk}-day streak` : ''}`, `Official result is your first run today${r.bestKos > (r.kos || 0) ? ` · best practice run: ${r.bestKos} KOs` : ''}`, `New riot in ${fmtTime(msToMidnight() / 1000 / 60)} h`], 290);
    menu([
      { label: shareMsgT > 0 ? shareMsg : 'SHARE MY RESULT', red: true, act: () => {} },
      { label: 'PRACTICE RUN', act: () => startRun('daily') },
      { label: 'MENU', act: () => { mode = 'title'; menuSel = 0; } }
    ], 384, 50, 360, 42);
    shareRect = items[0].r;
    if (!(clickPt && shareRect && clickPt.x >= shareRect.x && clickPt.x <= shareRect.x + shareRect.w && clickPt.y >= shareRect.y && clickPt.y <= shareRect.y + shareRect.h)) handleMenu();
  }
  function drawEnding() {
    paperScreen(4); boilK = Math.floor(performance.now() / 125);
    title('THE EDITOR IS DONE', 110, 52, RED);
    ctx.font = font(18, 700); ctx.fillStyle = INK; ctx.textAlign = 'center';
    ['His red pen snapped. The notebook city is safe — messy, smudged, and alive.', 'Nobody erases Tamer.', '', 'Keep rioting: Daily Riot, endless Arena and Boss Rush are waiting.'].forEach((l, i) => ctx.fillText(l, W / 2, 170 + i * 30));
    drawTamer(null, W / 2, 300, ['jab', 'cross', 'kick', 'idle'][Math.floor(performance.now() / 300) % 4], performance.now() / 300, 1, 1);
    menu([{ label: 'BOSS RUSH', red: true, act: () => startRun('rush') }, { label: 'MENU', act: () => { mode = 'title'; menuSel = 0; } }], 390, 56);
    handleMenu();
  }

  // ---------------- Main loop ----------------
  function frame(now) {
    const rdt = Math.min(.033, last ? (now - last) / 1000 : 0); last = now;
    toastT = Math.max(0, toastT - rdt);
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.miterLimit = 2;
    if (transition > 0 && transitionTo) { transition -= rdt * 2.6; if (transition <= .5) { const f = transitionTo; transitionTo = null; f(); transition = .5; } }
    else if (transition > 0) transition -= rdt * 2.6;
    items = [];
    if (mode === 'play' && game) {
      if (input.pauseP) { mode = 'pause'; menuSel = 0; input.pauseP = false; }
      else if (game.hitstop > 0) game.hitstop -= rdt;
      else {
        let dt = rdt; if (game.slowmo > 0) { game.slowmo -= rdt; dt *= .3; }
        for (let k = 0; k < 2; k++) { updateGame(game, dt / 2, rdt / 2); if (k === 0) clearPress(); }
      }
      if (mode === 'play') drawPlay(game);
    }
    if (mode === 'pause') { if (game) drawPlay(game); drawPause(); handleMenu(); }
    else if (mode === 'title') drawTitle(rdt);
    else if (mode === 'intro') drawIntro();
    else if (mode === 'map') drawMap();
    else if (mode === 'clear') drawClear();
    else if (mode === 'fail') drawFail();
    else if (mode === 'arenaover') drawArenaOver();
    else if (mode === 'rushover') drawRushOver();
    else if (mode === 'daily') drawDaily(rdt);
    else if (mode === 'ending') drawEnding();
    if (toastT > 0) { ctx.globalAlpha = Math.min(1, toastT * 3); ctx.fillStyle = INK; ctx.font = font(14, 800); const tw = ctx.measureText(toastMsg).width + 30; ctx.fillRect(W / 2 - tw / 2, H - 70, tw, 32); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(toastMsg, W / 2, H - 49); ctx.globalAlpha = 1; }
    if (transition > 0) { const r = Math.abs(transition - .5) * 2 * Math.hypot(W, H); ctx.fillStyle = INK; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0, r), 0, 7, true); ctx.fill(); }
    if (mode !== 'daily') shareRect = null;
    if (mode !== 'play') playMusic(5); else if (game && game.world) playMusic(game.world.tune);
    rotCheck();
    touchUI.classList.toggle('playing', mode === 'play');
    clearPress(); clickPt = null;
    requestAnimationFrame(frame);
  }
  // phones held upright: ask to turn sideways while fighting
  const rotAsk = document.getElementById('rotask');
  let rotSkipped = (() => { try { return sessionStorage.getItem('inkRotSkip') === '1'; } catch (e) { return false; } })(), rotPaused = false;
  document.getElementById('rotskip')?.addEventListener('click', () => { rotSkipped = true; try { sessionStorage.setItem('inkRotSkip', '1'); } catch (e) { /* storage off */ } });
  function rotCheck() {
    if (!rotAsk) return;
    const upright = isTouch && window.innerHeight > window.innerWidth;
    const want = upright && !rotSkipped && (mode === 'play' || rotPaused);
    if (want && mode === 'play') { mode = 'pause'; menuSel = 0; rotPaused = true; }
    if (!want && rotPaused) { rotPaused = false; if (mode === 'pause') mode = 'play'; }
    rotAsk.hidden = !want;
  }
  if (/[?&]daily\b/.test(location.search)) menuSel = 1;
  resize();
  requestAnimationFrame(frame);
  window.__ink = {
    get mode() { return mode; }, get game() { return game; }, get result() { return result; }, save: () => save, input, STAGES, BOSS_ORDER,
    start: (kind, arg) => loadRun(kind, arg), spawn: (t, x) => spawnEnemy(game, t, x, GY), killAll: () => game.enemies.forEach((e) => { if (e.alive) { e.hp = 0; killEnemy(game, e, 'ko', 1); } }),
    hurtBoss: (n) => game.bossList.forEach((b) => { if (b.alive) { b.hp -= n; if (b.hp <= 0) killEnemy(game, b, 'ko', 1); } }), shareText: () => shareText(), unlockAll: () => { save.unlocked = LEVELS - 1; writeSave(); }
  };
})();
