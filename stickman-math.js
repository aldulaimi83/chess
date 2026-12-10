// Stickman Math Quest — Tamer runs, jumps and fights through worlds made of numbers.
// Solve each equation by hitting the right answer block (punch, kick or yo-yo). Original game by YouOOO Games.
(() => {
  'use strict';
  const W = 960, H = 540, PW = 22, PH = 54;
  const GRAV = 2300, JUMP_V = 830, RUN = 320, SPRINT = 450, ACC = 3300, AIR_ACC = 1900, FRIC = 3000, MAX_FALL = 1000;
  const COYOTE = .1, BUFFER = .13, DASH_V = 720, DASH_T = .17;
  const WHISTLE_CD = 10, STUN_T = 3.2;
  const SAVE_KEY = 'youooo_mathquest_v1';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const touchUI = document.getElementById('touch');

  // ---------------- Save ----------------
  const blankSave = () => ({ unlocked: 0, stars: {}, best: {}, solved: 0 });
  let save = (() => { try { return Object.assign(blankSave(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { return blankSave(); } })();
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage off */ } };
  // v2 save: worlds grew from 4 to 6 levels each, so move old progress to the new level numbers
  if (!save.v) {
    const map = (i) => Math.floor(i / 4) * 6 + (i % 4);
    const st = {}; Object.keys(save.stars || {}).forEach((k) => { st[map(+k)] = save.stars[k]; }); save.stars = st;
    save.unlocked = map(save.unlocked || 0); save.v = 2; writeSave();
  }

  // ---------------- Canvas sizing (fits the visible screen on phones too) ----------------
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
  const input = { left: false, right: false, down: false, jump: false, jumpP: false, atkP: false, yoyoP: false, whistleP: false, grabP: false, drawP: false, okP: false, pauseP: false, dashP: false };
  const lastTap = { left: 0, right: 0 };
  function dirPressed(d) { const now = performance.now(); if (now - lastTap[d] < 260) input.dashP = d; lastTap[d] = now; }
  const JUMP_KEYS = ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'];
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    unlockAudio(); keys[e.code] = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = true; dirPressed('left'); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = true; dirPressed('right'); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = true;
    if (JUMP_KEYS.includes(e.code)) { input.jump = true; input.jumpP = true; }
    if (['KeyX', 'KeyJ'].includes(e.code)) input.atkP = true;
    if (['KeyC', 'KeyL'].includes(e.code)) input.yoyoP = true;
    if (['KeyV', 'KeyG'].includes(e.code)) input.whistleP = true;
    if (['KeyF', 'KeyH'].includes(e.code)) input.grabP = true;
    if (['KeyE', 'KeyB'].includes(e.code)) input.drawP = true;
    if (['ShiftLeft', 'ShiftRight'].includes(e.code)) input.dashP = 'facing';
    if (['Enter', 'Space'].includes(e.code)) input.okP = true;
    if (['Escape', 'KeyP'].includes(e.code)) input.pauseP = true;
    if (e.code === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    input.left = !!(keys.ArrowLeft || keys.KeyA); input.right = !!(keys.ArrowRight || keys.KeyD); input.down = !!(keys.ArrowDown || keys.KeyS);
    input.jump = JUMP_KEYS.some((k) => keys[k]);
  });
  document.querySelectorAll('[data-btn]').forEach((b) => {
    const name = b.dataset.btn;
    const down = (e) => {
      e.preventDefault(); unlockAudio(); b.classList.add('on');
      if (name === 'jump') { input.jump = true; input.jumpP = true; input.okP = true; }
      if (name === 'attack') input.atkP = true;
      if (name === 'yoyo') input.yoyoP = true;
      if (name === 'whistle') input.whistleP = true;
      if (name === 'grab') input.grabP = true;
      if (name === 'draw') input.drawP = true;
      if (name === 'dash') input.dashP = 'facing';
      if (name === 'pause') input.pauseP = true;
    };
    const up = (e) => { e.preventDefault(); b.classList.remove('on'); if (name === 'jump') input.jump = false; };
    if (name === 'left' || name === 'right') return; // handled by the slide pad below
    b.addEventListener('pointerdown', down);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, up));
  });
  // left/right pad: a thumb can slide between arrows; double tap = dash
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
  // Shop link: phones only allow a new tab inside the tap itself, so the shirt button is handled here, not in the draw loop.
  const SHOP_URL = 'https://stickman-math-quest-shop.printify.me';
  let shopRect = null, shopOpenedAt = 0;
  function openShopNow() {
    if (performance.now() - shopOpenedAt < 800) return; shopOpenedAt = performance.now();
    let w = null; try { w = window.open(SHOP_URL, '_blank'); } catch (e) { /* blocked */ }
    if (w) { try { w.opener = null; } catch (e) { /* ignore */ } } else location.href = SHOP_URL;
  }
  canvas.addEventListener('click', (e) => {
    if (!shopRect) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (x >= shopRect.x && x <= shopRect.x + shopRect.w && y >= shopRect.y && y <= shopRect.y + shopRect.h) openShopNow();
  });
  // Daily Challenge share: copying and the phone share sheet are only allowed inside the tap itself.
  let shareRect = null, shareMsg = '', shareMsgT = 0, sharedAt = 0;
  function shareText() {
    const n = game && game.daily, r = n && save.daily && save.daily[n];
    if (!r || !r.done) return '';
    const st = '⭐'.repeat(r.stars) + '☆'.repeat(3 - r.stars), sk = streakNow();
    return `Stickman Math Quest Daily #${n} ${DAILY_ICON[(n - 1) % DAILY_ICON.length]}\n${r.gates}  ${st}\n⏱ ${fmtTime(r.time)}${sk > 1 ? `  🔥 ${sk}-day streak` : ''}\nCan you beat me? https://game.youooo.com/stickman-math.html?daily`;
  }
  function copyFallback(t) {
    try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
  }
  function shareNow() {
    if (performance.now() - sharedAt < 800) return; sharedAt = performance.now();
    const t = shareText(); if (!t) return;
    const done = (msg) => { shareMsg = msg; shareMsgT = 3; };
    if (isTouch && navigator.share) { navigator.share({ text: t }).then(() => done('Shared! 🎉')).catch(() => { done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not share'); }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done('Copied! Paste it to a friend 📋')).catch(() => done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not copy'));
    else done(copyFallback(t) ? 'Copied! Paste it to a friend 📋' : 'Could not copy');
  }
  canvas.addEventListener('click', (e) => {
    if (!shareRect) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (x >= shareRect.x && x <= shareRect.x + shareRect.w && y >= shareRect.y && y <= shareRect.y + shareRect.h) shareNow();
  });
  window.addEventListener('keydown', (e) => { if (mode === 'daily' && menuSel === 0 && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyX')) shareNow(); });
  let clickPt = null;
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    const r = canvas.getBoundingClientRect();
    clickPt = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  });

  // ---------------- Audio (same whistle voice and melody as Stickman Odyssey) ----------------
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
  const SFX2 = {
    punch: () => { noise(.05, .14, 1400); tone(180, .06, 'square', .06, 0, -60); },
    kick: () => { noise(.09, .2, 900); tone(120, .1, 'square', .08, 0, -50); },
    pound: () => { noise(.3, .3, 500); tone(80, .35, 'sine', .22, 0, -30); },
    dash: () => noise(.12, .1, 2600),
    right: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, .14, 'triangle', .09, i * .06)),
    wrong: () => { tone(220, .18, 'sawtooth', .08); tone(165, .3, 'sawtooth', .08, .14); },
    hurt: () => { tone(300, .1, 'square', .08, 0, -150); noise(.12, .15, 700); },
    heart: () => [784, 1047].forEach((f, i) => tone(f, .14, 'triangle', .09, i * .08))
  };

  // ---------------- Worlds & math ----------------
  const WORLDS = [
    { name: 'Notebook Meadow', topic: 'Addition', boss: 'The Sum Titan', paper: '#fbf6e6', line: 'rgba(80,130,220,.22)', margin: 'rgba(230,80,80,.35)', ground: '#6fbf5a', groundDark: '#3f8a35', ink: '#2a3550', glyph: 'rgba(42,53,80,.10)' },
    { name: 'Chalkboard Caves', topic: 'Subtraction', boss: 'The Minus Monarch', paper: '#1f3b2e', line: 'rgba(255,255,255,.08)', margin: null, ground: '#c9d6cf', groundDark: '#7f938a', ink: '#f2f2e8', glyph: 'rgba(255,255,255,.08)' },
    { name: 'Blueprint City', topic: 'Multiplication', boss: 'The Times Tyrant', paper: '#173d73', line: 'rgba(255,255,255,.12)', margin: null, ground: '#e7eefb', groundDark: '#8fb0de', ink: '#ffffff', glyph: 'rgba(255,255,255,.09)' },
    { name: 'Graph Desert', topic: 'Division', boss: 'The Divide Droid', paper: '#f6deb0', line: 'rgba(200,110,40,.22)', margin: null, ground: '#d98f45', groundDark: '#9c5a22', ink: '#4a2a10', glyph: 'rgba(120,60,20,.10)' },
    { name: 'Number Nebula', topic: 'Mixed & missing numbers', boss: 'The Equation Emperor', paper: '#160f2e', line: 'rgba(170,140,255,.10)', margin: null, ground: '#8b6cff', groundDark: '#4e35b8', ink: '#efe8ff', glyph: 'rgba(200,180,255,.09)' }
  ];
  const PER = 6, LEVELS = 30; // 5 worlds x 6
  const BOSS_LEVELS = new Set([LEVELS - 1]); // one boss: the Equation Emperor waits at the very end
  // ---- Daily Challenge: one level per day, the same for every player (seeded by the date) ----
  const DAILY = 100, DAILY_EPOCH = Date.UTC(2026, 11, 8);
  const DAILY_ICON = ['➕', '➖', '✖️', '➗', '🧮'];
  function dailyNum() { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAILY_EPOCH) / 86400000) + 1; }
  function msToMidnight() { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return m - d; }
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function dailyRec(n) { save.daily = save.daily || {}; return save.daily[n] || (save.daily[n] = { tries: 0 }); }
  function streakNow() { const n = dailyNum(); return (save.dailyLast === n || save.dailyLast === n - 1) ? (save.dailyStreak || 0) : 0; }
  // ---- the math-symbol fighters ----
  const FOES = {
    plus:   { g: '+', name: 'Plus',   c: '#ff5a4f', w: 34, h: 46, hp: 2, spd: 120, ai: 'charger' },
    pi:     { g: 'π', name: 'Pi',     c: '#ff9f1c', w: 38, h: 50, hp: 3, spd: 105, ai: 'brawler' },
    minus:  { g: '−', name: 'Minus',  c: '#8f5cf0', w: 46, h: 28, hp: 1, spd: 0,   ai: 'swooper', fly: true },
    times:  { g: '×', name: 'Times',  c: '#20b486', w: 36, h: 36, hp: 2, spd: 230, ai: 'spinner' },
    root:   { g: '√', name: 'Root',   c: '#2f9bf0', w: 38, h: 46, hp: 2, spd: 85,  ai: 'leaper' },
    divide: { g: '÷', name: 'Divide', c: '#e8437f', w: 36, h: 48, hp: 2, spd: 80,  ai: 'shooter' },
    equals: { g: '=', name: 'Equals', c: '#4b5bd6', w: 42, h: 46, hp: 3, spd: 80,  ai: 'guard' },
    inf:    { g: '∞', name: 'Infinity', c: '#26304f', w: 66, h: 44, hp: 5, spd: 170, ai: 'roller', heavy: true },
    chomp:  { g: '>', name: 'Chomp',  c: '#f2c230', w: 44, h: 42, hp: 3, spd: 95,  ai: 'chomper' },
    percent:{ g: '%', name: 'Percent', c: '#ff7ab6', w: 40, h: 46, hp: 2, spd: 115, ai: 'walker' },
    zero:   { g: '0', name: 'Zero',   c: '#ffb3d4', w: 22, h: 30, hp: 1, spd: 200, ai: 'scurry', mini: true },
    quest:  { g: '?', name: 'Question', c: '#00b8d9', w: 32, h: 48, hp: 2, spd: 80, ai: 'teleporter' },
    sigma:  { g: 'Σ', name: 'Sigma',  c: '#c0392b', w: 46, h: 54, hp: 4, spd: 65,  ai: 'slammer' }
  };
  const FOE_POOL = [
    ['plus', 'pi', 'minus', 'plus', 'pi', 'times', 'chomp', 'percent'],
    ['plus', 'pi', 'minus', 'times', 'root', 'chomp', 'percent', 'quest'],
    ['pi', 'times', 'root', 'divide', 'equals', 'minus', 'quest', 'sigma', 'chomp'],
    ['pi', 'divide', 'equals', 'root', 'inf', 'times', 'sigma', 'quest', 'percent'],
    ['pi', 'times', 'root', 'divide', 'equals', 'inf', 'minus', 'sigma', 'quest', 'chomp', 'percent']
  ];
  const pickFoe = (g) => { const pool = FOE_POOL[g.wi]; return pool[Math.floor(g.rng() * pool.length)]; };
  function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  function makeQuestion(world, step, rng) {
    let text, ans, near = [];
    const d = Math.min(3, step);
    if (world === 0) { const m = 6 + d * 6; const a = ri(rng, 1, m), b = ri(rng, 1, m); ans = a + b; text = `${a} + ${b}`; }
    else if (world === 1) { const a = ri(rng, 6, 12 + d * 8), b = ri(rng, 1, a); ans = a - b; text = `${a} − ${b}`; }
    else if (world === 2) { const a = ri(rng, 2, 4 + d * 2), b = ri(rng, 2, Math.min(12, 5 + d * 2)); ans = a * b; text = `${a} × ${b}`; near = [a * (b + 1), a * (b - 1)]; }
    else if (world === 3) { const b = ri(rng, 2, 4 + d * 2), q = ri(rng, 2, Math.min(12, 5 + d * 2)); ans = q; text = `${b * q} ÷ ${b}`; }
    else {
      const k = ri(rng, 0, 4);
      if (k === 0) { const b = ri(rng, 2, 15), c = b + ri(rng, 2, 20); ans = c - b; text = `? + ${b} = ${c}`; }
      else if (k === 1) { const b = ri(rng, 2, 9), q = ri(rng, 2, 9); ans = q; text = `${b} × ? = ${b * q}`; }
      else if (k === 2) { const a = ri(rng, 2, 9), b = a + ri(rng, 2, 9); ans = a - b; text = `${a} − ${b}`; }
      else if (k === 3) { const a = ri(rng, 2, 6), b = ri(rng, 2, 6), c = ri(rng, 1, 9); ans = a * b + c; text = `${a} × ${b} + ${c}`; }
      else { const a = ri(rng, 10, 40), b = ri(rng, 2, 9); ans = a - b * 2; text = `${a} − ${b} − ${b}`; }
    }
    const opts = new Set([ans]);
    near.filter((n) => n !== ans && n >= 0).forEach((n) => { if (opts.size < 3) opts.add(n); });
    let guard = 0;
    while (opts.size < 3 && guard++ < 50) { const o = ans + (rng() < .5 ? -1 : 1) * ri(rng, 1, 3 + Math.floor(Math.abs(ans) / 10)); if (world < 4 && o < 0) continue; opts.add(o); }
    const list = [...opts]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return { text: text.includes('=') ? text : text + ' = ?', ans, opts: list };
  }

  // ---------------- Level building (generated, the same every time for each level) ----------------
  const GY = 450; // base ground height
  function buildLevel(i) {
    const dn = i === DAILY ? dailyNum() : 0;
    const wi = dn ? (dn - 1) % WORLDS.length : Math.floor(i / PER), step = dn ? 3 : i % PER, boss = !dn && BOSS_LEVELS.has(i), rng = rngFrom(dn ? dn * 104729 + 7 : i * 7919 + 13), world = WORLDS[wi];
    const g = {
      i, daily: dn, wi, world, boss, rng, solids: [], gates: [], blocks: [], enemies: [], coins: [], hearts: [], particles: [], shots: [], waves: [], texts: [],
      time: 0, cam: 0, shake: 0, hitstop: 0, slowmo: 0, flash: 0, coinsGot: 0, wrong: 0, solvedHere: 0, combo: 0, comboT: 0, best: 0,
      whistleCd: 0, stun: 0, won: false, wonT: 0, failed: false, exit: null, bossObj: null, question: null, qStep: 0
    };
    const add = (x, y, w, h, kind = 'ground') => { g.solids.push({ x, y, w, h, kind }); };
    if (boss) {
      g.len = 1400; add(-40, 0, 40, H, 'wall'); add(1400, 0, 40, H, 'wall'); add(0, GY, 1400, 120);
      add(260, 330, 170, 18, 'float'); add(970, 330, 170, 18, 'float'); add(615, 240, 170, 18, 'float');
      g.start = { x: 120, y: GY - PH };
      g.bossObj = { x: 1040, y: GY - 176, w: 190, h: 176, vx: 0, vy: 0, hp: 16, max: 16, rounds: 4, state: 'intro', t: 0, shield: true, dir: -1, inv: 0, onGround: true, dizzy: 0, dead: false, deadT: 0 };
      newBossQuestion(g);
      return g;
    }
    const len = 3400 + wi * 260 + step * 200;
    g.len = len;
    const gateXs = [0.3, 0.6, 0.88].map((f) => Math.round(len * f));
    let x = 0, y = GY;
    add(-40, 0, 40, H, 'wall');
    add(0, y, 520, 140); x = 520;
    g.start = { x: 90, y: y - PH };
    const gapMax = 90 + wi * 18 + step * 8;
    while (x < len) {
      const nextGate = gateXs.find((gx) => gx > x + 20);
      const remaining = nextGate === undefined ? Infinity : nextGate - x;
      if (remaining < 700) {
        // flat arena for a math gate: the answer blocks hover before the wall
        const w = (nextGate - x) + 260; add(x, GY, w, 140);
        const gate = { x: nextGate, y: 0, w: 34, h: GY, open: 0, solved: false, q: makeQuestion(wi, step + g.gates.length, rng), idx: g.gates.length };
        g.gates.push(gate); g.solids.push(Object.assign(gate, { kind: 'gate' }));
        gate.q.opts.forEach((v, k) => g.blocks.push({ x: nextGate - 430 + k * 128, y: GY - 140 - (k === 1 ? 40 : 0), w: 64, h: 50, v, gate, dead: false, bob: rng() * 6, flash: 0 }));
        for (let c = 0; c < 4; c++) g.coins.push({ x: x + 40 + c * 34, y: GY - 40 });
        // math fighters guard every question
        const ax = Math.max(x + 60, nextGate - 600);
        spawnEnemy(g, pickFoe(g), ax, GY);
        if (wi >= 1 || g.gates.length > 1) spawnEnemy(g, pickFoe(g), nextGate - 60, GY);
        x += w; y = GY; continue;
      }
      const kind = rng();
      if (kind < .3) { // gap with a floating platform
        const gap = ri(rng, 70, gapMax);
        if (remaining - gap >= 760) {
          x += gap;
          if (gap > 120) { add(x - gap / 2 - 50, ri(rng, 330, 380), 100, 18, 'float'); g.coins.push({ x: x - gap / 2, y: 300 }); }
        }
      } else if (kind < .55) { // step up or down
        y = Math.max(GY - 110, Math.min(GY, y + (rng() < .5 ? -1 : 1) * ri(rng, 40, 80)));
      }
      const rem2 = nextGate === undefined ? Infinity : nextGate - x;
      const w = Math.max(160, Math.min(ri(rng, 260, 520), rem2 - 450)); add(x, y, w, H - y + 20);
      // enemies & pickups on this ground piece
      if (x > 700 && rng() < .92) {
        spawnEnemy(g, pickFoe(g), x + w * .6, y);
        if (w > 300 && rng() < .35 + wi * .06) spawnEnemy(g, pickFoe(g), x + w * .25, y);
      }
      if (rng() < .5) for (let c = 0; c < 3; c++) g.coins.push({ x: x + 60 + c * 36, y: y - 60 - (c === 1 ? 14 : 0) });
      if (rng() < .5) add(x + ri(rng, 40, Math.max(41, w - 160)), y - ri(rng, 110, 150), 120, 18, 'float');
      if (rng() < .13) g.hearts.push({ x: x + w / 2, y: y - 150 });
      x += w;
    }
    add(x, GY, 600, 140);
    g.exit = { x: x + 300, y: GY - 120, w: 70, h: 120 };
    g.len = x + 600;
    return g;
  }
  function spawnEnemy(g, type, x, groundY) {
    const f = FOES[type];
    const e = { type, f, x: x - f.w / 2, y: groundY - f.h, w: f.w, h: f.h, vx: 0, vy: 0, hp: f.hp, max: f.hp, t: g.rng() * 6, dir: -1, st: 'walk', at: 0, cd: .6 + g.rng(), hurt: 0, alive: true, ox: x - f.w / 2, oy: groundY - f.h };
    if (f.fly) { e.y = groundY - 150 - g.rng() * 30; e.oy = e.y; }
    g.enemies.push(e);
  }
  // the Equation Emperor: each round is a harder equation with a missing number
  function makeBossEq(round, rng) {
    let text, ans;
    const r = Math.min(3, round);
    if (r === 0) { const x = ri(rng, 3, 12), b = ri(rng, 3, 12); if (rng() < .5) { ans = x; text = `? + ${b} = ${x + b}`; } else { ans = x + b; text = `? − ${b} = ${x}`; } }
    else if (r === 1) { const a = ri(rng, 2, 9), x = ri(rng, 2, 9); ans = x; text = `${a} × ? = ${a * x}`; }
    else if (r === 2) { const a = ri(rng, 2, 6), x = ri(rng, 2, 9), b = ri(rng, 1, 9); ans = x; text = `${a} × ? + ${b} = ${a * x + b}`; }
    else { const x = ri(rng, 5, 12), b = ri(rng, 1, 4), a = ri(rng, 2, 4); ans = x; text = rng() < .5 ? `(? − ${b}) × ${a} = ${(x - b) * a}` : `${a * x} ÷ ? = ${a}`; }
    const opts = new Set([ans]); let guard = 0;
    while (opts.size < 3 && guard++ < 50) { const o = ans + (rng() < .5 ? -1 : 1) * ri(rng, 1, 3); if (o >= 0) opts.add(o); }
    const list = [...opts]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return { text, ans, opts: list };
  }
  function newBossQuestion(g) {
    const b = g.bossObj;
    const round = g.qStep++;
    g.question = makeBossEq(round, g.rng);
    if (b && round >= 1) { // the Emperor calls fighters to help
      const n = round >= 3 ? 2 : 1;
      for (let k = 0; k < n; k++) { const x = k === 0 ? 160 : 1240; spawnEnemy(g, pickFoe(g), x, GY); }
      toast(n > 1 ? 'The Emperor calls two fighters!' : 'The Emperor calls a fighter!', 1.6);
    }
    const spots = [[330, 260], [700, 170], [1050, 260]];
    g.blocks = g.question.opts.map((v, k) => ({ x: spots[k][0] - 32, y: spots[k][1] - 25, w: 64, h: 50, v, boss: true, dead: false, bob: k * 2, flash: 0 }));
    if (b) b.shield = true;
  }

  // ---------------- Physics ----------------
  function solidsNear(g, x0, x1) { return g.solids.filter((s) => s.x < x1 && s.x + s.w > x0 && !(s.kind === 'gate' && s.open >= 1)); }
  function moveBody(g, e, dt, oneWay = true) {
    e.onGround = false;
    e.x += e.vx * dt;
    let near = solidsNear(g, e.x - 40, e.x + e.w + 40);
    for (const s of near) {
      if (s.kind === 'float') continue;
      if (e.x < s.x + s.w && e.x + e.w > s.x && e.y < s.y + s.h && e.y + e.h > s.y) {
        if (e.vx > 0) e.x = s.x - e.w; else if (e.vx < 0) e.x = s.x + s.w; e.hitWall = true;
      }
    }
    const prevBottom = e.y + e.h;
    e.y += e.vy * dt;
    for (const s of near) {
      if (e.x < s.x + s.w && e.x + e.w > s.x && e.y < s.y + s.h && e.y + e.h > s.y) {
        if (s.kind === 'float') { if (oneWay && e.vy >= 0 && prevBottom <= s.y + 4 && !e.dropThrough) { e.y = s.y - e.h; e.vy = 0; e.onGround = true; } continue; }
        if (e.vy > 0) { e.y = s.y - e.h; e.vy = 0; e.onGround = true; } else if (e.vy < 0) { e.y = s.y + s.h; e.vy = 0; }
      }
    }
  }
  const overlapR = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // ---------------- Game state ----------------
  let mode = 'title', game = null, menuSel = 0, transition = 0, transitionTo = null, last = 0, levelIndex = 0, hearts = 3;
  if (/[?&]daily\b/.test(location.search)) menuSel = 1; // shared daily link: the Daily Challenge button is selected first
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
  function startLevel(i) { levelIndex = i; transition = 1; transitionTo = () => loadLevel(i); SFX.select(); }
  function loadLevel(i) {
    const g = buildLevel(i);
    g.li = i; window.ytrack && ytrack(g.daily ? 'daily' : 'level-' + (i + 1));
    g.p = { x: g.start.x, y: g.start.y, w: PW, h: PH, vx: 0, vy: 0, onGround: false, coyote: 0, buffer: 0, jumps: 0, facing: 1, anim: 0, squash: 1, pose: 'idle', inv: 0, dash: 0, dashCd: 0, runT: 0, atk: null, atkCd: 0, combo: 0, comboWin: 0, pound: false, yoyo: { state: 'ready', x: 0, y: 0, vx: 0, d: 0 } };
    g.safe = { x: g.start.x, y: g.start.y };
    hearts = 3; game = g; mode = 'play';
    playMusic(g.wi);
    if (g.daily) { const r = dailyRec(g.daily); r.tries++; writeSave(); }
    toast(g.daily ? `Daily Challenge #${g.daily}: ${g.world.topic}` : g.boss ? `${g.world.boss}!` : `${g.world.name} ${g.i % PER + 1}: ${g.world.topic}`, 2.6);
    if (i === 0 && !g.boss && !g.daily) setTimeout(() => { if (game === g) toast('NEW: grab a math fighter 🤚 and THROW it at others or at the answer!', 3.4); }, 2700);
  }

  // ---------------- Combat ----------------
  const ATTACKS = {
    jab: { dur: .16, act: [.04, .11], reach: 34, dmg: 1, kb: 160, pose: 'jab' },
    cross: { dur: .18, act: [.05, .12], reach: 38, dmg: 1, kb: 200, pose: 'cross' },
    kick: { dur: .3, act: [.08, .2], reach: 46, dmg: 2, kb: 420, pose: 'kick' },
    air: { dur: .32, act: [.04, .26], reach: 42, dmg: 2, kb: 320, pose: 'airkick' },
    pound: { dur: 9, act: [0, 9], reach: 30, dmg: 2, kb: 300, pose: 'pound' }
  };
  function startAttack(g) {
    const p = g.p;
    if (p.atk || p.atkCd > 0) { p.queued = .2; return; }
    let name;
    if (!p.onGround && input.down) { name = 'pound'; p.vy = 1100; p.vx = 0; p.pound = true; }
    else if (!p.onGround) name = 'air';
    else { name = p.comboWin > 0 ? (p.combo === 1 ? 'cross' : p.combo === 2 ? 'kick' : 'jab') : 'jab'; p.combo = name === 'jab' ? 1 : name === 'cross' ? 2 : 3; }
    p.atk = { name, t: 0, hit: new Set() };
    if (name === 'kick') { p.vx += p.facing * 160; SFX2.kick(); } else if (name === 'pound') SFX2.dash(); else SFX2.punch();
  }
  function attackBox(p) {
    const a = ATTACKS[p.atk.name];
    if (p.atk.name === 'pound') return { x: p.x - 18, y: p.y + p.h - 16, w: p.w + 36, h: 26 };
    const y = p.atk.name === 'kick' || p.atk.name === 'air' ? p.y + 26 : p.y + 14;
    return { x: p.facing > 0 ? p.x + p.w - 4 : p.x - a.reach + 4, y, w: a.reach, h: 24 };
  }
  function hitEnemy(g, e, dmg, kb, dir, src = 'melee', atkName = '') {
    if (!e.alive || e.hurt > 0 || e.held) return false;
    if (e.f.ai === 'guard' && (src === 'melee' || src === 'yoyo') && atkName !== 'kick' && e.dir === -dir && e.st !== 'rec') {
      e.hurt = .12; sparks(g, e.x + e.w / 2 - dir * 10, e.y + 20, '#9fb4ff', 8); tone(1200, .05, 'square', .05);
      floatText(g, e.x + e.w / 2, e.y - 8, 'BLOCKED!', '#9fb4ff');
      if (src === 'melee') g.p.vx = -dir * 260;
      if (!g.guardHint) { g.guardHint = true; toast('Equals blocks punches: KICK it or GRAB it 🤚', 2.4); }
      return true;
    }
    if (e.st === 'wind' || e.st === 'act') { e.st = 'rec'; e.at = 0; }
    e.hp -= dmg; e.hurt = .22; e.vx = dir * kb * (e.f.heavy ? .4 : 1); e.vy = e.f.fly ? -60 : -220;
    g.hitstop = .05; g.shake = Math.max(g.shake, 5 + dmg * 2); bumpCombo(g);
    sparks(g, e.x + e.w / 2, e.y + e.h / 2, '#fff3b0', 10);
    floatText(g, e.x + e.w / 2, e.y - 6, dmg > 1 ? 'POW!' : 'hit', '#fff');
    if (e.hp <= 0) {
      e.alive = false; const v = e.f.heavy ? 5 : 2; g.coinsGot += v; SFX.stomp(); sparks(g, e.x + e.w / 2, e.y + e.h / 2, '#ffd34d', 14);
      for (let k = 0; k < 6; k++) g.particles.push({ glyph: e.f.g, x: e.x + e.w / 2, y: e.y + e.h / 2, vx: (Math.random() - .5) * 460, vy: -Math.random() * 420, life: .8, c: e.f.c, s: 14 });
      floatText(g, e.x + e.w / 2, e.y - 20, '+' + v, '#ffd34d');
      if (g.rng() < .07) g.hearts.push({ x: e.x + e.w / 2, y: Math.min(e.y, GY - 60) });
      if (e.type === 'percent') { // % splits into two angry zeros
        [-1, 1].forEach((s) => { spawnEnemy(g, 'zero', e.x + e.w / 2 + s * 14, e.y + e.h); const z = g.enemies[g.enemies.length - 1]; z.vx = s * 260; z.vy = -380; z.hurt = .25; z.dir = s; });
        floatText(g, e.x + e.w / 2, e.y - 34, '% → 0 0', '#ffb3d4');
      }
    }
    return true;
  }
  function hitBlock(g, b) {
    if (b.dead) return;
    const q = b.boss ? g.question : b.gate.q;
    if (b.v === q.ans) {
      SFX2.right(); g.flash = .12; g.shake = 8; g.hitstop = .08; bumpCombo(g); bumpCombo(g);
      save.solved = (save.solved || 0) + 1; g.solvedHere++; writeSave();
      sparks(g, b.x + b.w / 2, b.y + b.h / 2, '#7dffb0', 26);
      floatText(g, b.x + b.w / 2, b.y - 10, 'CORRECT!', '#7dffb0');
      if (b.boss) {
        g.blocks.forEach((o) => { o.dead = true; });
        const bo = g.bossObj; bo.solvedText = q.text.replace('?', q.ans); bo.shield = false; bo.dizzy = 5.5; bo.state = 'dizzy'; bo.t = 0; bo.win = 0; toast('Shield down! Attack now!', 1.8);
      } else {
        g.blocks.filter((o) => o.gate === b.gate).forEach((o) => { o.dead = true; });
        b.gate.solved = true; g.coinsGot += 5; g.safe = { x: b.gate.x + 80, y: GY - PH };
        toast(`${q.text.replace('?', q.ans)}  ✔`, 1.8);
      }
    } else {
      SFX2.wrong(); b.flash = .5; g.wrong++; g.combo = 0; if (b.gate) b.gate.missed = true;
      floatText(g, b.x + b.w / 2, b.y - 10, 'Try again!', '#ff8a8a');
      b.dead = true; sparks(g, b.x + b.w / 2, b.y + b.h / 2, '#ff6b6b', 14);
      hurtPlayer(g, 'Wrong answer');
    }
  }
  // Checkpoints: after a math gate is solved, losing all hearts restarts you at that gate, not at the start of the level.
  function checkpoint(g) {
    const gate = g.gates.filter((gt) => gt.solved).sort((x, y) => y.x - x.x)[0];
    if (!gate || g.boss) return false;
    const p = g.p;
    hearts = 3; p.x = gate.x + gate.w + 40; p.y = GY - PH - 2; p.vx = 0; p.vy = 0; p.inv = 2.2; p.held = null;
    g.enemies.forEach((e) => { if (e.alive && Math.abs(e.x - p.x) < 360) e.alive = false; });
    g.safe = { x: p.x, y: GY - PH };
    g.flash = .3; toast('Back to your last gate ✔ — 3 hearts!', 2); SFX2.heart && SFX2.heart();
    return true;
  }
  function hitBoss(g, dmg) {
    const b = g.bossObj;
    if (!b || b.dead || b.inv > 0) return;
    if (b.shield) { sparks(g, b.x + b.w / 2, b.y + 40, '#9ff3ff', 6); floatText(g, b.x + b.w / 2, b.y - 10, 'Shielded! Solve it!', '#9ff3ff'); b.inv = .4; tone(900, .05, 'square', .04); return; }
    b.hp -= dmg; b.inv = .18; b.win = (b.win || 0) + dmg;
    if (b.win >= Math.ceil(b.max / (b.rounds || 3)) && b.hp > 0) { b.dizzy = Math.min(b.dizzy, .25); floatText(g, b.x + b.w / 2, b.y - 30, 'Shield coming back!', '#9ff3ff'); } g.hitstop = .07; g.shake = 9; bumpCombo(g); SFX.hit();
    sparks(g, b.x + b.w / 2, b.y + 50, '#fff3b0', 16); floatText(g, b.x + b.w / 2, b.y - 10, '-' + dmg, '#ffd34d');
    if (b.hp <= 0) { b.dead = true; b.deadT = 0; g.slowmo = 1.2; g.shake = 24; SFX.boom(); g.blocks = []; toast(`${g.world.boss} is defeated!`, 2.4); }
  }
  function bumpCombo(g) { g.combo++; g.comboT = 1.6; g.best = Math.max(g.best, g.combo); }
  function sparks(g, x, y, c, n) { for (let i = 0; i < n; i++) g.particles.push({ x, y, vx: (Math.random() - .5) * 520, vy: (Math.random() - .7) * 420, life: .45 + Math.random() * .3, c, s: 3 + Math.random() * 3 }); }
  function floatText(g, x, y, text, c) { g.texts.push({ x, y, text, c, life: .9 }); }
  function hurtPlayer(g, why) {
    const p = g.p;
    if (p.inv > 0 || g.won || g.failed) return;
    if (p.held) { const e = p.held; p.held = null; e.held = false; e.hurt = .3; e.vy = -320; e.vx = -p.facing * 120; }
    hearts--; p.inv = 1.3; p.vy = -420; p.vx = -p.facing * 260; g.shake = 12; g.flash = .2; SFX2.hurt(); g.combo = 0;
    toast(why, 1.2);
    if (hearts <= 0 && !checkpoint(g)) { window.ytrack && ytrack(g.daily ? 'died-daily' : 'died-level-' + (g.li + 1)); g.failed = true; g.failT = 0; SFX.death(); }
  }
  function startWhistle(g) {
    if (g.whistleCd > 0) { toast('Whistle ready in ' + Math.ceil(g.whistleCd) + 's', 1); return; }
    g.whistleCd = WHISTLE_CD; g.stun = STUN_T; whistleMelody(); if (audio) music.duck = audio.currentTime + 8.2;
    g.p.pose = 'whistle'; g.p.poseT = .8;
    g.waves.push({ ring: true, x: g.p.x + PW / 2, y: g.p.y + 14, r: 8, life: 1 });
    floatText(g, g.p.x + PW / 2, g.p.y - 16, 'STUN!', '#9ff3ff');
  }
  function tryGrab(g) {
    const p = g.p;
    if (p.held) { throwHeld(g); return; }
    if (p.atk || p.dash > 0) return;
    const box = { x: p.facing > 0 ? p.x + p.w - 8 : p.x - 44, y: p.y - 12, w: 52, h: p.h + 14 };
    const e = g.enemies.filter((o) => o.alive && !o.thrown && overlapR(box, o)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    p.grabT = .18;
    if (!e) { tone(300, .05, 'sine', .04); return; }
    if (e.f.heavy && e.hp > 2) { floatText(g, e.x + e.w / 2, e.y - 10, 'Too heavy! Hit it first', '#ffb0b0'); tone(140, .12, 'square', .05); return; }
    e.held = true; e.heldT = 0; e.st = 'walk'; e.at = 0; e.hurt = 0; e.vx = 0; e.vy = 0; p.held = e;
    g.hitstop = .06; g.shake = 5; bumpCombo(g); noise(.05, .12, 700); tone(520, .08, 'square', .05, 0, 200);
    floatText(g, e.x + e.w / 2, e.y - 14, 'GRAB!', '#fff');
  }
  function throwHeld(g) {
    const p = g.p, e = p.held; if (!e) return;
    p.held = null; e.held = false; e.thrown = true; e.thrownT = 0; e.hit = new Set();
    e.vx = p.facing * 900; e.vy = input.down ? 250 : -170;
    e.x = p.facing > 0 ? p.x + p.w + 2 : p.x - e.w - 2; e.y = Math.min(p.y + p.h - e.h, p.y + 6);
    p.throwT = .25; p.atkCd = .15; SFX2.kick(); g.shake = 6;
    floatText(g, p.x + p.w / 2, p.y - 20, 'THROW!', '#ffd34d');
  }
  function drawLine(g) {
    const p = g.p;
    if ((g.lineCd || 0) > 0) return;
    const fx = p.x + p.w / 2, fy = p.y + p.h, L = 230, R = 150;
    const a = { x: fx + p.facing * 6, y: fy }, b = { x: fx + p.facing * L, y: fy - R };
    const r = p.facing > 0 ? { x0: a.x, y0: a.y, x1: b.x, y1: b.y } : { x0: b.x, y0: b.y, x1: a.x, y1: a.y };
    r.life = 7; r.grow = 0; r.dir = p.facing;
    g.ramps = (g.ramps || []).filter((o) => o.life > 0).slice(-1); g.ramps.push(r);
    g.lineCd = 1.2; noise(.25, .08, 3000); tone(900, .2, 'triangle', .03, 0, 300);
    p.pose = 'whistle'; p.poseT = .2;
    if (!g.lineHint) { g.lineHint = true; floatText(g, fx, p.y - 20, 'Run up the line!', '#fff'); }
  }
  function throwYoyo(g) {
    const p = g.p, y = p.yoyo;
    if (y.state !== 'ready') return;
    y.state = 'out'; y.x = p.x + p.w / 2 + p.facing * 12; y.y = p.y + 28; y.d = 0; y.hit = new Set(); SFX.yoyo();
    // auto-aim at the nearest answer block / enemy / boss in front
    const cands = [];
    g.blocks.forEach((b) => { if (!b.dead) cands.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, pri: 0 }); });
    g.enemies.forEach((e) => { if (e.alive) cands.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, pri: 1 }); });
    if (g.bossObj && !g.bossObj.dead) cands.push({ x: g.bossObj.x + g.bossObj.w / 2, y: g.bossObj.y + 50, pri: 2 });
    let best = null, bd = 1e9;
    cands.forEach((c) => { const dx = c.x - y.x, dy = c.y - y.y, d = Math.hypot(dx, dy); if (dx * p.facing > 0 && d < 380 && dy > -300 && dy < 90 && d + c.pri * 60 < bd) { bd = d + c.pri * 60; best = c; } });
    if (best) { const dx = best.x - y.x, dy = best.y - y.y, d = Math.hypot(dx, dy) || 1; y.vx = dx / d * 1000; y.vy = dy / d * 1000; }
    else { y.vx = p.facing * 1000; y.vy = 0; }
  }

  // ---------------- Update ----------------
  const groundUnder = (g, x, y) => g.solids.some((s) => s.kind !== 'wall' && !(s.kind === 'gate' && s.open >= 1) && x >= s.x && x <= s.x + s.w && y >= s.y - 2 && y <= s.y + 10);
  function updatePlayer(g, dt) {
    const p = g.p, yo = p.yoyo;
    p.inv = Math.max(0, p.inv - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.atkCd = Math.max(0, p.atkCd - dt); p.poseT = Math.max(0, (p.poseT || 0) - dt); p.queued = Math.max(0, (p.queued || 0) - dt);
    p.comboWin = Math.max(0, p.comboWin - dt); if (p.comboWin <= 0 && !p.atk) p.combo = 0;
    if (input.whistleP) startWhistle(g);
    if (input.yoyoP) throwYoyo(g);
    p.grabT = Math.max(0, (p.grabT || 0) - dt); p.throwT = Math.max(0, (p.throwT || 0) - dt);
    if (input.drawP) drawLine(g);
    if (input.grabP) tryGrab(g);
    else if (input.atkP && p.held) throwHeld(g);
    else if (input.atkP) startAttack(g);
    else if (p.queued > 0 && !p.atk && p.atkCd <= 0) { p.queued = 0; startAttack(g); }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir && (!p.atk || p.atk.name === 'air')) p.facing = dir;
    if (input.dashP && p.dashCd <= 0 && !p.pound) {
      const d = input.dashP === 'facing' ? p.facing : input.dashP === 'left' ? -1 : 1;
      p.facing = d; p.dash = DASH_T; p.dashCd = .55; p.inv = Math.max(p.inv, .14); SFX2.dash(); p.atk = null;
    }
    if (p.dash > 0) {
      p.dash -= dt; p.vx = p.facing * DASH_V; p.vy = 0;
      if (Math.random() < .7) g.particles.push({ ghost: true, x: p.x, y: p.y, facing: p.facing, life: .22, pose: 'dash', anim: p.anim });
    } else {
      if (dir && p.onGround) p.runT += dt; else if (!dir) p.runT = 0;
      const top = p.runT > .55 ? SPRINT : RUN;
      const slow = p.atk && p.onGround && p.atk.name !== 'kick' ? .25 : 1;
      const acc = (p.onGround ? ACC : AIR_ACC) * slow;
      if (dir) p.vx = Math.max(-top, Math.min(top, p.vx + dir * acc * dt));
      else { const f = (p.onGround ? FRIC : 1000) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
      if (p.onGround && Math.abs(p.vx) > top) p.vx = Math.sign(p.vx) * top;
      if (input.jumpP) p.buffer = BUFFER;
      p.buffer = Math.max(0, p.buffer - dt); p.coyote = p.onGround ? COYOTE : Math.max(0, p.coyote - dt);
      if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP_V; p.buffer = 0; p.coyote = 0; p.jumps = 1; p.squash = .75; SFX.jump(); dust(g, p.x + p.w / 2, p.y + p.h, 5); }
      else if (p.buffer > 0 && !p.onGround && p.jumps < 2) { p.vy = -JUMP_V * .9; p.buffer = 0; p.jumps = 2; p.flip = .35; tone(440, .12, 'square', .06, 0, 440); sparks(g, p.x + p.w / 2, p.y + p.h, 'rgba(255,255,255,.8)', 6); }
      if (!input.jump && p.vy < -330 && p.jumps === 1) p.vy = -330;
      if (!p.pound) p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);
    }
    const wasGround = p.onGround, vyBefore = p.vy;
    moveBody(g, p, dt);
    // drawn number-line ramps: walkable slopes
    if (g.ramps && !input.down) g.ramps.forEach((r) => {
      if (r.life <= 0) return; const cx = p.x + p.w / 2; if (cx < r.x0 || cx > r.x1) return;
      const sy = r.y0 + (r.y1 - r.y0) * (cx - r.x0) / (r.x1 - r.x0), feet = p.y + p.h;
      if (p.vy >= 0 && feet >= sy - 6 && feet <= sy + 28) { p.y = sy - p.h; p.vy = 0; p.onGround = true; }
    });
    // head-bump an answer block from below
    if (vyBefore < 0) g.blocks.forEach((b) => {
      if (b.dead) return; const by = b.y + Math.sin(b.bob * 2.2) * 4;
      if (p.x + p.w > b.x + 6 && p.x < b.x + b.w - 6 && p.y < by + b.h && p.y > by + b.h - 30) { p.y = by + b.h; p.vy = 160; g.shake = 6; floatText(g, b.x + b.w / 2, by - 18, 'BONK!', '#fff'); hitBlock(g, b); }
    });
    if (p.onGround) {
      p.jumps = 0;
      if (!wasGround) { p.squash = 1.22; dust(g, p.x + p.w / 2, p.y + p.h, 3); }
      if (p.pound) {
        p.pound = false; p.atk = null; g.shake = 14; SFX2.pound(); dust(g, p.x + p.w / 2, p.y + p.h, 14);
        g.waves.push({ ring: true, x: p.x + p.w / 2, y: p.y + p.h, r: 10, life: .5, c: '#fff3b0' });
        g.enemies.forEach((e) => { if (e.alive && Math.abs((e.x + e.w / 2) - (p.x + p.w / 2)) < 110 && Math.abs((e.y + e.h) - (p.y + p.h)) < 60) hitEnemy(g, e, 2, 300, Math.sign(e.x - p.x) || 1, 'pound'); });
        const b = g.bossObj; if (b && !b.dead && Math.abs((b.x + b.w / 2) - (p.x + p.w / 2)) < 140) hitBoss(g, 2);
      }
    }
    if (p.y > H + 60 && !g.failed) { hurtPlayer(g, 'You fell!'); if (!g.failed) { p.x = g.safe.x; p.y = g.safe.y - 40; p.vx = 0; p.vy = 0; p.inv = 1.5; } }
    p.x = Math.max(0, p.x); if (g.boss) p.x = Math.min(p.x, g.len - p.w);
    // attacks
    if (p.atk) {
      const a = ATTACKS[p.atk.name]; p.atk.t += dt;
      if (p.atk.t >= a.act[0] && p.atk.t <= a.act[1]) {
        const box = attackBox(p);
        g.enemies.forEach((e) => { if (e.alive && !p.atk.hit.has(e) && overlapR(box, e)) { p.atk.hit.add(e); hitEnemy(g, e, a.dmg, a.kb, p.facing, 'melee', p.atk.name); } });
        g.blocks.forEach((b) => { if (!b.dead && !p.atk.hit.has(b) && overlapR(box, b)) { p.atk.hit.add(b); hitBlock(g, b); } });
        const bo = g.bossObj; if (bo && !bo.dead && !p.atk.hit.has(bo) && overlapR(box, bo)) { p.atk.hit.add(bo); hitBoss(g, a.dmg); }
      }
      if (p.atk && p.atk.name !== 'pound' && p.atk.t >= a.dur) { const n = p.atk.name; p.atk = null; p.comboWin = n === 'kick' ? 0 : .34; p.atkCd = n === 'kick' ? .2 : .03; if (n === 'kick') p.combo = 0; }
      if (p.atk && p.atk.name === 'air' && p.onGround) p.atk = null;
    }
    // pose
    p.squash += (1 - p.squash) * .2; p.flip = Math.max(0, (p.flip || 0) - dt);
    if (p.atk) p.pose = ATTACKS[p.atk.name].pose;
    else if (p.throwT > 0) p.pose = 'throw';
    else if (p.held) p.pose = Math.abs(p.vx) > 20 && p.onGround ? 'carryrun' : 'carry';
    else if (p.grabT > 0) p.pose = 'grab';
    else if (p.poseT > 0) p.pose = 'whistle';
    else if (p.dash > 0) p.pose = 'dash';
    else if (!p.onGround) p.pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 20) p.pose = 'run'; else p.pose = 'idle';
    p.anim += dt * (p.pose === 'run' || p.pose === 'carryrun' ? Math.abs(p.vx) / 26 : 3);
    // yo-yo
    const hand = { x: p.x + p.w / 2 + p.facing * 12, y: p.y + 30 };
    if (yo.state === 'out') {
      yo.x += yo.vx * dt; yo.y += yo.vy * dt; yo.d += Math.hypot(yo.vx, yo.vy) * dt;
      const yb = { x: yo.x - 10, y: yo.y - 10, w: 20, h: 20 };
      g.blocks.forEach((b) => { if (!b.dead && yo.state === 'out' && overlapR(yb, b)) { hitBlock(g, b); yo.state = 'back'; } });
      g.enemies.forEach((e) => { if (e.alive && !yo.hit.has(e) && overlapR(yb, e)) { yo.hit.add(e); hitEnemy(g, e, 1, 220, Math.sign(yo.vx) || p.facing, 'yoyo'); yo.state = 'back'; } });
      const bo = g.bossObj; if (bo && !bo.dead && yo.state === 'out' && overlapR(yb, bo)) { hitBoss(g, 1); yo.state = 'back'; }
      if (yo.d > 400 || solidsNear(g, yo.x - 2, yo.x + 2).some((s) => s.kind !== 'float' && overlapR(yb, s))) yo.state = 'back';
    } else if (yo.state === 'back') {
      const dx = hand.x - yo.x, dy = hand.y - yo.y, d = Math.hypot(dx, dy);
      if (d < 24) yo.state = 'ready'; else { yo.x += dx / d * 1250 * dt; yo.y += dy / d * 1250 * dt; }
    }
    if (yo.state === 'ready') { yo.x = hand.x; yo.y = hand.y + 6 + Math.sin(g.time * 6) * 6; }
  }
  function dust(g, x, y, n) { for (let i = 0; i < n; i++) g.particles.push({ x, y, vx: (Math.random() - .5) * 140, vy: -Math.random() * 70, life: .35, c: 'rgba(230,225,210,.8)', s: 4 }); }
  function enemyHits(g, e, box) { const p = g.p; if (overlapR(box, p) && p.dash <= 0) hurtPlayer(g, `${e.f.name} got you!`); }
  function updateHeldThrown(g, e, dt) {
    const p = g.p;
    if (e.held) {
      e.heldT += dt; e.x = p.x + p.w / 2 - e.w / 2; e.y = p.y - e.h + 4; e.t += dt;
      if (e.heldT > 2.6) { e.held = false; p.held = null; e.vx = -p.facing * 220; e.vy = -420; e.hurt = .3; floatText(g, e.x + e.w / 2, e.y - 10, 'escaped!', '#ffb0b0'); }
      return;
    }
    e.thrownT += dt; e.vy = Math.min(1100, e.vy + GRAV * .5 * dt); e.hitWall = false;
    const dir = Math.sign(e.vx) || 1;
    moveBody(g, e, dt);
    let impact = e.hitWall || (e.onGround && e.thrownT > .05) || e.thrownT > 1.6;
    g.enemies.forEach((o) => { if (o !== e && o.alive && !o.held && !e.hit.has(o) && overlapR({ x: e.x - 8, y: e.y - 10, w: e.w + 16, h: e.h + 20 }, o)) { e.hit.add(o); o.hurt = 0; hitEnemy(g, o, 3, 520, dir, 'throw'); floatText(g, o.x + o.w / 2, o.y - 26, 'STRIKE!', '#ffd34d'); g.hitstop = .08; impact = true; } });
    g.blocks.forEach((b) => { if (!b.dead && overlapR({ x: e.x - 6, y: e.y - 10, w: e.w + 12, h: e.h + 20 }, b)) { hitBlock(g, b); impact = true; } });
    const bo = g.bossObj; if (bo && !bo.dead && overlapR(e, bo)) { hitBoss(g, 3); impact = true; }
    if (e.y > H + 40) { e.alive = false; g.coinsGot += 2; return; }
    if (impact) { e.thrown = false; e.hurt = 0; g.shake = Math.max(g.shake, 10); dust(g, e.x + e.w / 2, e.y + e.h, 8); hitEnemy(g, e, 2, 160, -dir, 'throw'); e.st = 'rec'; e.at = 0; }
  }
  function updateEnemies(g, dt) {
    const p = g.p, stunned = g.stun > 0;
    g.enemies.forEach((e) => {
      if (!e.alive) return;
      if (e.held || e.thrown) { updateHeldThrown(g, e, dt); return; }
      const f = e.f;
      e.t += dt; e.at += dt; e.cd = Math.max(0, e.cd - dt); e.hurt = Math.max(0, e.hurt - dt);
      const ecx = e.x + e.w / 2, dx = (p.x + p.w / 2) - ecx, adx = Math.abs(dx), dy = (p.y + p.h) - (e.y + e.h), face = Math.sign(dx) || 1;
      const near = adx < 460 && Math.abs(dy) < 110;
      const patrol = (k = .6) => { e.vx = e.dir * f.spd * k; };
      if (f.fly) {
        if (e.hurt > 0) { e.x += e.vx * dt; e.vx *= .9; e.ox = e.x; e.st = 'walk'; }
        else if (!stunned) {
          if (e.st === 'walk') {
            e.ox += Math.sign(dx) * 50 * dt; e.x = e.ox + Math.sin(e.t * 1.2) * 90; e.y += ((e.oy + Math.sin(e.t * 2.6) * 18) - e.y) * Math.min(1, dt * 6); e.dir = face;
            if (adx < 250 && dy > 20 && e.cd <= 0) { e.st = 'wind'; e.at = 0; }
          } else if (e.st === 'wind') { if (e.at > .38) { e.st = 'act'; e.at = 0; const d = Math.hypot(dx, dy - 30) || 1; e.vx = dx / d * 600; e.vy = (dy - 30) / d * 600; tone(700, .15, 'sawtooth', .04, 0, -400); } }
          else if (e.st === 'act') { e.x += e.vx * dt; e.y += e.vy * dt; enemyHits(g, e, e); if (e.at > .75 || e.y + e.h > GY - 4) { e.st = 'rec'; e.at = 0; } }
          else { const tx = e.x, ty = e.oy; e.y += (ty - e.y) * Math.min(1, dt * 3); if (e.at > .7) { e.st = 'walk'; e.ox = tx - Math.sin(e.t * 1.2) * 90; e.cd = 1.4; } }
        }
      } else {
        e.vy = Math.min(1000, e.vy + GRAV * dt);
        if (e.hurt > 0) { e.vx *= Math.pow(.02, dt); }
        else if (stunned) { e.vx = 0; e.st = 'walk'; }
        else {
          const ai = f.ai;
          if (e.st === 'wind') { e.vx = 0; }
          if (ai === 'charger') {
            if (e.st === 'walk') { if (near) { e.dir = face; e.vx = e.dir * f.spd; } else patrol(); if (adx < 270 && Math.abs(dy) < 50 && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.dir = face; } }
            else if (e.st === 'wind') { if (e.at > .38) { e.st = 'act'; e.at = 0; tone(220, .2, 'sawtooth', .05, 0, 300); } }
            else if (e.st === 'act') { e.vx = e.dir * 620; if (e.at > .45 || e.hitWall) { e.st = 'rec'; e.at = 0; e.cd = 1.2; } }
            else { e.vx *= .85; if (e.at > .55) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'brawler' || ai === 'guard') {
            const reach = ai === 'guard' ? 58 : 64;
            if (e.st === 'walk') { if (near) { e.dir = face; e.vx = adx > reach - 14 ? e.dir * f.spd : 0; } else patrol(); if (adx < reach && Math.abs(dy) < 44 && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.dir = face; e.punches = 0; } }
            else if (e.st === 'wind') { if (e.at > (e.punches ? .2 : .34)) { e.st = 'act'; e.at = 0; noise(.04, .1, 1200); } }
            else if (e.st === 'act') {
              e.vx = e.dir * 60;
              enemyHits(g, e, { x: e.dir > 0 ? e.x + e.w - 4 : e.x - 34, y: e.y + 12, w: 38, h: 24 });
              if (e.at > .15) { e.punches++; if (ai === 'brawler' && e.punches < 3 && g.rng() < .55) { e.st = 'wind'; e.at = 0; } else { e.st = 'rec'; e.at = 0; e.cd = ai === 'guard' ? 1.3 : .9; } }
            } else { e.vx = 0; if (e.at > .5) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'spinner' || ai === 'scurry') {
            if (near && e.at > .6) { e.dir = face; e.at = 0; }
            e.vx = e.dir * f.spd * (near ? 1 : .6); e.st = 'walk';
            if (e.onGround && near && g.rng() < dt * .9) e.vy = -560;
          } else if (ai === 'leaper') {
            if (e.st === 'walk') { patrol(.5); if (adx < 400 && e.onGround && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.dir = face; } }
            else if (e.st === 'wind') { if (e.at > .4) { e.st = 'act'; e.at = 0; e.vy = -800; e.vx = Math.max(-460, Math.min(460, dx * 1.5)); tone(300, .2, 'square', .05, 0, 500); } }
            else if (e.st === 'act') { if (e.onGround && e.at > .15) { e.st = 'rec'; e.at = 0; e.cd = 1; e.vx = 0; dust(g, ecx, e.y + e.h, 8); g.shake = Math.max(g.shake, 4); } }
            else { e.vx = 0; if (e.at > .5) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'shooter') {
            if (e.st === 'walk') {
              if (adx < 560 && Math.abs(dy) < 160) { e.dir = face; e.vx = adx < 200 ? -e.dir * f.spd : adx > 380 ? e.dir * f.spd : 0; if (e.cd <= 0) { e.st = 'wind'; e.at = 0; } } else patrol();
            } else if (e.st === 'wind') { if (e.at > .42) { e.st = 'act'; e.at = 0; e.shot = 0; } }
            else if (e.st === 'act') {
              if (e.at > e.shot * .22 && e.shot < 2) {
                e.shot++; const sy = e.y + 16, tx = (p.x + p.w / 2) - ecx, ty = (p.y + p.h / 2) - sy, d = Math.hypot(tx, ty) || 1;
                g.shots.push({ flat: true, x: ecx + e.dir * 18, y: sy, vx: tx / d * 380, vy: ty / d * 380, r: 9, c: f.c, glyph: '', life: 3 }); tone(880, .07, 'square', .04, 0, -300);
              }
              if (e.at > .5) { e.st = 'rec'; e.at = 0; e.cd = 1.9; }
            } else { e.vx = 0; if (e.at > .4) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'walker') {
            if (near) { e.dir = face; e.vx = e.dir * f.spd; } else patrol(); e.st = 'walk';
          } else if (ai === 'chomper') {
            if (e.st === 'walk') { if (near) { e.dir = face; e.vx = e.dir * f.spd; } else patrol(); if (adx < 240 && Math.abs(dy) < 50 && e.cd <= 0) { e.st = 'wind'; e.at = 0; e.dir = face; } }
            else if (e.st === 'wind') { if (e.at > .36) { e.st = 'act'; e.at = 0; e.vy = -260; tone(160, .15, 'square', .06, 0, 200); } }
            else if (e.st === 'act') { e.vx = e.dir * 540; enemyHits(g, e, { x: e.dir > 0 ? e.x + e.w - 10 : e.x - 14, y: e.y, w: 24, h: e.h }); if (e.at > .38 || e.hitWall) { e.st = 'rec'; e.at = 0; e.cd = 1.3; } }
            else { e.vx *= .8; if (e.at > .55) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'teleporter') {
            if (e.st === 'walk') { if (near) { e.dir = face; e.vx = adx > 120 ? e.dir * f.spd : 0; } else patrol(); if (adx < 520 && Math.abs(dy) < 140 && e.cd <= 0 && p.onGround) { e.st = 'wind'; e.at = 0; } }
            else if (e.st === 'wind') { e.vx = 0; if (e.at > .5) {
              const side = -p.facing, nx = p.x + p.w / 2 + side * 46 - e.w / 2;
              if (groundUnder(g, nx + e.w / 2, p.y + p.h)) { sparks(g, ecx, e.y + e.h / 2, f.c, 10); e.x = nx; e.y = p.y + p.h - e.h; e.vy = 0; e.dir = -side; sparks(g, e.x + e.w / 2, e.y + e.h / 2, f.c, 10); tone(1200, .12, 'sine', .05, 0, -800); }
              e.st = 'act'; e.at = 0; } }
            else if (e.st === 'act') { e.vx = 0; if (e.at > .28 && e.at < .42) enemyHits(g, e, { x: e.dir > 0 ? e.x + e.w - 4 : e.x - 32, y: e.y + 12, w: 36, h: 24 }); if (e.at > .45) { e.st = 'rec'; e.at = 0; e.cd = 2.4; } }
            else { e.vx = 0; if (e.at > .5) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'slammer') {
            if (e.st === 'walk') { if (near) { e.dir = face; e.vx = adx > 90 ? e.dir * f.spd : 0; } else patrol(); if (adx < 300 && Math.abs(dy) < 60 && e.cd <= 0 && e.onGround) { e.st = 'wind'; e.at = 0; } }
            else if (e.st === 'wind') { if (e.at > .5) { e.st = 'act'; e.at = 0; e.vy = -620; } }
            else if (e.st === 'act') { e.vx = 0; if (e.onGround && e.at > .1) { e.st = 'rec'; e.at = 0; e.cd = 2.4; g.shake = Math.max(g.shake, 12); SFX.boom(); dust(g, ecx, e.y + e.h, 12); [-1, 1].forEach((d) => g.waves.push({ x: ecx, dir: d, life: .9, small: true, gy: e.y + e.h })); } }
            else { e.vx = 0; if (e.at > .7) { e.st = 'walk'; e.at = 0; } }
          } else if (ai === 'roller') {
            if (near && e.at > .9) { e.dir = face; e.at = 0; }
            e.vx = e.dir * f.spd * (near ? 1 : .5); e.st = 'walk';
          }
        }
        e.hitWall = false; moveBody(g, e, dt);
        if (e.hitWall && e.hurt <= 0 && e.st !== 'act') e.dir *= -1;
        if (e.onGround && e.hurt <= 0 && !stunned && e.st !== 'act') { const ahead = e.dir > 0 ? e.x + e.w + 4 : e.x - 4; if (!groundUnder(g, ahead, e.y + e.h)) { e.dir *= -1; if (e.vx * e.dir < 0) e.vx = 0; } }
        if (e.y > H + 40) e.alive = false;
      }
      if (!stunned && e.hurt <= 0 && p.dash <= 0 && overlapR(p, e)) {
        if (p.vy > 200 && p.y + p.h - e.y < 22) { hitEnemy(g, e, 2, 120, p.facing, 'stomp'); p.vy = -560; p.jumps = 1; }
        else hurtPlayer(g, `${e.f.name} got you!`);
      }
    });
  }
  function updateBoss(g, dt) {
    const b = g.bossObj, p = g.p; if (!b) return;
    b.inv = Math.max(0, b.inv - dt);
    if (b.dead) {
      b.deadT += dt;
      if (b.deadT < 1.8 && Math.random() < .6) g.particles.push({ glyph: '0123456789+−×÷='[Math.floor(Math.random() * 15)], x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - .5) * 400, vy: -Math.random() * 420, life: 1, c: '#ffd34d', s: 18 });
      if (b.deadT > 1.8 && !g.exit) { g.exit = { x: g.len / 2 - 35, y: GY - 120, w: 70, h: 120, appear: 0 }; SFX.clear(); }
      return;
    }
    if (g.stun > 0 && b.state !== 'dizzy') return;
    b.t += dt;
    const toward = Math.sign((p.x + p.w / 2) - (b.x + b.w / 2)) || 1, speed = (70 + g.wi * 14) * (b.hp < b.max / 2 ? 1.3 : 1);
    if (b.state === 'intro') { b.vx = 0; if (b.t > 1.2) { b.state = 'walk'; b.t = 0; } }
    else if (b.state === 'walk') { b.dir = toward; b.vx = toward * speed; if (b.t > 2.2) { b.state = g.rng() < .5 ? 'slamPrep' : 'throw'; b.t = 0; b.vx = 0; } }
    else if (b.state === 'slamPrep') { b.vx = 0; if (b.t > .45) { b.state = 'air'; b.t = 0; b.vy = -980; b.vx = Math.max(-420, Math.min(420, ((p.x + p.w / 2) - (b.x + b.w / 2)) / 1)); } }
    else if (b.state === 'air') { if (b.onGround && b.t > .1) { b.state = 'walk'; b.t = 0; b.vx = 0; g.shake = 18; SFX.boom(); [-1, 1].forEach((d) => g.waves.push({ x: b.x + b.w / 2, dir: d, life: 1.7 })); } }
    else if (b.state === 'throw') {
      b.vx = 0;
      const n = 2 + Math.min(2, g.wi);
      for (let k = 0; k < n; k++) if (!b['th' + k] && b.t > .35 + k * .28) {
        b['th' + k] = true; const dx = (p.x - b.x) + (g.rng() - .5) * 160;
        g.shots.push({ x: b.x + b.w / 2, y: b.y + 20, vx: Math.max(-560, Math.min(560, dx / 1.1)), vy: -620, r: 16, glyph: k % 2 ? '+−×÷'[ri(g.rng, 0, 3)] : String(ri(g.rng, 0, 9)), life: 4 }); tone(260, .1, 'square', .05, 0, -80);
      }
      if (b.t > .5 + n * .28 + .4) { b.state = 'walk'; b.t = 0; for (let k = 0; k < 4; k++) b['th' + k] = false; }
    } else if (b.state === 'dizzy') {
      b.vx = 0; b.dizzy -= dt;
      if (b.dizzy <= 0) { b.state = 'walk'; b.t = 0; newBossQuestion(g); toast('New question! Solve it to break the shield', 1.8); }
    }
    b.vy = Math.min(1200, b.vy + GRAV * dt); moveBody(g, b, dt, false);
    if (b.state !== 'dizzy' && overlapR({ x: b.x + 10, y: b.y + 10, w: b.w - 20, h: b.h - 10 }, p) && p.dash <= 0) { hurtPlayer(g, `${g.world.boss} hit you!`); p.vx = toward * 380; }
  }
  function updateGame(g, dt) {
    g.time += dt;
    g.whistleCd = Math.max(0, g.whistleCd - dt); g.lineCd = Math.max(0, (g.lineCd || 0) - dt);
    if (g.ramps) { g.ramps.forEach((r) => { r.life -= dt; r.grow = Math.min(1, r.grow + dt * 6); }); g.ramps = g.ramps.filter((r) => r.life > 0); } g.stun = Math.max(0, g.stun - dt);
    g.shake = Math.max(0, g.shake - dt * 40); g.flash = Math.max(0, g.flash - dt);
    g.comboT = Math.max(0, g.comboT - dt); if (g.comboT <= 0) g.combo = 0;
    if (g.failed) { g.failT += dt; updateFx(g, dt); if (g.failT > 1.1) { mode = 'fail'; menuSel = 0; } return; }
    if (g.won) { g.wonT += dt; updateFx(g, dt); if (g.wonT > 1.3) finishLevel(g); return; }
    updatePlayer(g, dt);
    updateEnemies(g, dt);
    updateBoss(g, dt);
    const p = g.p, pcx = p.x + p.w / 2;
    g.gates.forEach((gt) => { if (gt.solved && gt.open < 1) { gt.open = Math.min(1, gt.open + dt * 1.6); if (Math.random() < .5) g.particles.push({ x: gt.x + Math.random() * gt.w, y: GY - gt.h * (1 - gt.open), vx: (Math.random() - .5) * 120, vy: -Math.random() * 200, life: .5, c: '#7dffb0', s: 3 }); } });
    g.blocks.forEach((b) => { b.bob += dt; b.flash = Math.max(0, b.flash - dt); });
    g.coins = g.coins.filter((c) => { if (Math.abs(c.x - pcx) < 24 && Math.abs(c.y - (p.y + p.h / 2)) < 36) { g.coinsGot++; SFX.coin(); return false; } return true; });
    g.hearts = g.hearts.filter((h) => { if (Math.abs(h.x - pcx) < 26 && Math.abs(h.y - (p.y + p.h / 2)) < 40) { if (hearts < 3) hearts++; SFX2.heart(); floatText(g, h.x, h.y - 20, '+♥', '#ff6b8b'); return false; } return true; });
    // which question is on screen
    const gate = g.gates.find((gt) => !gt.solved && gt.x - pcx < 760 && gt.x - pcx > -40);
    g.activeQ = g.boss ? (g.bossObj && !g.bossObj.dead && g.bossObj.shield && g.bossObj.state !== 'intro' ? g.question : null) : gate ? gate.q : null;
    // shots & waves
    g.shots.forEach((s) => {
      if (!s.flat) s.vy += 1100 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.y > GY - s.r) { s.life = 0; sparks(g, s.x, GY - 4, '#ffd34d', 6); }
      if (s.life > 0 && Math.hypot(s.x - pcx, s.y - (p.y + p.h / 2)) < s.r + 14) { s.life = 0; hurtPlayer(g, 'Hit by a number!'); }
      if (s.life > 0 && p.atk && overlapR(attackBox(p), { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 })) { s.life = 0; sparks(g, s.x, s.y, '#fff', 10); floatText(g, s.x, s.y - 10, 'smash!', '#fff'); bumpCombo(g); }
    });
    g.shots = g.shots.filter((s) => s.life > 0);
    g.waves.forEach((w) => {
      w.life -= dt;
      if (w.ring) { w.r += 420 * dt; return; }
      w.x += w.dir * 360 * dt;
      if (Math.abs(w.x - pcx) < 22 && p.onGround && Math.abs(p.y + p.h - (w.gy || GY)) < 6) hurtPlayer(g, 'Shockwave! Jump over it');
    });
    g.waves = g.waves.filter((w) => w.life > 0);
    if (g.exit) {
      if (g.exit.appear !== undefined) g.exit.appear = Math.min(1, g.exit.appear + dt * 1.5);
      if (overlapR(p, { x: g.exit.x + 15, y: g.exit.y, w: g.exit.w - 30, h: g.exit.h }) && (g.exit.appear === undefined || g.exit.appear >= 1)) { g.won = true; g.wonT = 0; SFX.clear(); sparks(g, g.exit.x + 35, g.exit.y + 60, '#ffd34d', 30); }
    }
    updateFx(g, dt);
    let target = p.x + p.w / 2 - W * .4 + p.facing * 50;
    g.cam += (Math.max(0, Math.min(g.len - W, target)) - g.cam) * Math.min(1, dt * 6);
  }
  function updateFx(g, dt) {
    g.particles.forEach((q) => { q.life -= dt; if (q.ghost) return; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.glyph ? 500 : 900) * dt; });
    g.particles = g.particles.filter((q) => q.life > 0);
    g.texts.forEach((t) => { t.y -= 50 * dt; t.life -= dt; }); g.texts = g.texts.filter((t) => t.life > 0);
  }
  function finishLevel(g) {
    window.ytrack && ytrack(g.daily ? 'clear-daily' : 'clear-level-' + (g.li + 1));
    const stars = 1 + (g.wrong === 0 ? 1 : 0) + (hearts >= 2 ? 1 : 0);
    if (g.daily) {
      const n = g.daily, r = dailyRec(n);
      g.stars = stars; g.result = { stars, time: g.time, wrong: g.wrong, gates: g.gates.map((gt) => (gt.missed ? '🟨' : '🟩')).join('') };
      if (!r.done) { // the first finish is the official result, like Wordle
        Object.assign(r, g.result, { done: true });
        save.dailyStreak = save.dailyLast === n - 1 ? (save.dailyStreak || 0) + 1 : save.dailyLast === n ? (save.dailyStreak || 1) : 1;
        save.dailyLast = n;
        Object.keys(save.daily).forEach((k) => { if (+k < n - 30) delete save.daily[k]; });
      }
      r.bestTime = Math.min(r.bestTime || 1e9, g.time);
      writeSave(); mode = 'daily'; menuSel = 0; shareMsgT = 0; toastT = 0; return;
    }
    save.stars[g.i] = Math.max(save.stars[g.i] || 0, stars); save.unlocked = Math.max(save.unlocked, Math.min(LEVELS - 1, g.i + 1));
    writeSave(); g.stars = stars;
    mode = g.i === LEVELS - 1 ? 'ending' : 'clear'; menuSel = 0;
  }

  // ---------------- Drawing ----------------
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  // Tamer — same look as Stickman Odyssey, plus fighting poses
  const SKINS = [
    { name: 'Classic Black', c: '#050403' }, { name: 'Snow White', c: '#f4f4f4', light: true }, { name: 'Fire Red', c: '#e53935' },
    { name: 'Orange', c: '#fb8c00' }, { name: 'Gold', c: '#f0c36a', light: true }, { name: 'Leaf Green', c: '#2e9e44' },
    { name: 'Teal', c: '#00a3a3' }, { name: 'Ocean Blue', c: '#1e66d0' }, { name: 'Purple', c: '#7b3fe4' },
    { name: 'Pink', c: '#ff5fa2' }, { name: 'Chocolate', c: '#7a4a24' }, { name: 'Rainbow', rainbow: true }
  ];
  function skinOf(i) { const s = SKINS[i] || SKINS[0]; return { c: s.rainbow ? `hsl(${(performance.now() / 6) % 360},85%,55%)` : s.c, light: !!s.light, black: i === 0 || !SKINS[i] }; }
  function drawTamer(x, y, pose, anim, facing, squash, alpha = 1, light = false, skinIdx = save.skin || 0) {
    const sk = skinOf(skinIdx);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(x, y + PH); ctx.scale(facing * (2 - squash), squash); ctx.translate(0, -PH);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const s = Math.sin(anim);
    let la = [-12, 35], ra = [12, 35], ll = [-9, 55], rl = [9, 55], tilt = 0;
    if (pose === 'run') { ll = [-9 + s * 13, 55]; rl = [9 - s * 13, 55]; la = [-13 - s * 8, 31]; ra = [13 + s * 8, 31]; tilt = .12; }
    if (pose === 'jump') { la = [-14, 18]; ra = [14, 18]; ll = [-10, 50]; rl = [8, 54]; }
    if (pose === 'fall') { la = [-16, 24]; ra = [16, 24]; ll = [-7, 55]; rl = [11, 52]; }
    if (pose === 'whistle') { ra = [5, 14]; la = [-12, 35]; }
    if (pose === 'idle') { const b = Math.sin(anim * .7) * 1.2; la = [-12, 35 + b]; ra = [12, 35 + b]; }
    if (pose === 'jab') { ra = [30, 24]; la = [8, 30]; ll = [-11, 55]; rl = [10, 55]; tilt = .1; }
    if (pose === 'cross') { la = [30, 25]; ra = [6, 30]; ll = [-12, 55]; rl = [12, 55]; tilt = .14; }
    if (pose === 'kick') { rl = [34, 38]; ll = [-8, 55]; la = [-16, 26]; ra = [-6, 32]; tilt = -.16; }
    if (pose === 'airkick') { rl = [34, 46]; ll = [-6, 46]; la = [-16, 22]; ra = [-8, 20]; tilt = -.12; }
    if (pose === 'pound') { ll = [-10, 46]; rl = [10, 46]; la = [-8, 46]; ra = [8, 46]; }
    if (pose === 'carry' || pose === 'carryrun') { la = [-9, 2]; ra = [9, 2]; if (pose === 'carryrun') { ll = [-9 + s * 13, 55]; rl = [9 - s * 13, 55]; tilt = .08; } }
    if (pose === 'throw') { ra = [32, 16]; la = [-16, 28]; ll = [-12, 55]; rl = [12, 55]; tilt = .2; }
    if (pose === 'grab') { ra = [30, 28]; la = [26, 32]; ll = [-11, 55]; rl = [10, 55]; tilt = .12; }
    if (pose === 'dash') { la = [-22, 30]; ra = [-18, 32]; ll = [-16, 52]; rl = [8, 53]; tilt = .35; }
    ctx.translate(0, 39); ctx.rotate(tilt); ctx.translate(0, -39);
    const path = () => { ctx.beginPath(); ctx.arc(0, 10, 9, 0, Math.PI * 2); ctx.moveTo(0, 19); ctx.lineTo(0, 39); ctx.moveTo(0, 26); ctx.lineTo(la[0], la[1]); ctx.moveTo(0, 26); ctx.lineTo(ra[0], ra[1]); ctx.moveTo(0, 39); ctx.lineTo(ll[0], ll[1]); ctx.moveTo(0, 39); ctx.lineTo(rl[0], rl[1]); };
    ctx.strokeStyle = sk.black ? (light ? 'rgba(20,20,40,.35)' : 'rgba(255,248,219,.38)') : 'rgba(10,10,20,.75)'; ctx.lineWidth = sk.black ? 8 : 8.5; path(); ctx.stroke();
    ctx.strokeStyle = sk.c; ctx.lineWidth = 5; path(); ctx.stroke();
    if (pose === 'jab' || pose === 'cross') { const f = pose === 'jab' ? ra : la; ctx.fillStyle = sk.c; ctx.beginPath(); ctx.arc(f[0], f[1], 4.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = sk.light ? '#1b1206' : '#f0c36a'; ctx.font = '900 8px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.scale(facing, 1); ctx.fillText('Y', 0, 33);
    ctx.restore();
  }
  function drawYoyo(g) {
    const p = g.p, y = p.yoyo, hx = p.x + p.w / 2 + p.facing * 12, hy = p.y + 30;
    ctx.strokeStyle = g.world.paper < '#8' ? 'rgba(255,248,219,.85)' : 'rgba(40,40,60,.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(y.x, y.y); ctx.stroke();
    ctx.fillStyle = '#d99a2b'; ctx.beginPath(); ctx.arc(y.x, y.y, y.state === 'ready' ? 6 : 8, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff4be'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#7a4a10'; ctx.beginPath(); ctx.moveTo(y.x - 5 * Math.cos(g.time * 20), y.y - 5 * Math.sin(g.time * 20)); ctx.lineTo(y.x + 5 * Math.cos(g.time * 20), y.y + 5 * Math.sin(g.time * 20)); ctx.stroke();
  }
  const GLYPHS = '0123456789+−×÷=<>%';
  function drawBg(world, cam, t) {
    ctx.fillStyle = world.paper; ctx.fillRect(0, 0, W, H);
    const off = cam * .5;
    ctx.strokeStyle = world.line; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 30; y < H; y += 30) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    if (world !== WORLDS[0]) for (let x = -(off % 30); x < W; x += 30) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    ctx.stroke();
    if (world.margin) { ctx.strokeStyle = world.margin; ctx.lineWidth = 2; const mx = 70 - (cam * .5 % 1600); ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, H); ctx.moveTo(mx + 1600, 0); ctx.lineTo(mx + 1600, H); ctx.stroke(); }
    if (world === WORLDS[4]) { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 60; i++) { const sx = ((i * 197 - cam * .15) % W + W) % W, sy = (i * 113) % 400; ctx.fillRect(sx, sy, 2, 2); } }
    ctx.fillStyle = world.glyph; ctx.textAlign = 'center';
    for (let i = 0; i < 26; i++) {
      const px = ((i * 263 - cam * (.18 + (i % 3) * .08)) % (W + 200) + W + 200) % (W + 200) - 100, py = 60 + (i * 157) % 340 + Math.sin(t * .6 + i) * 8;
      ctx.font = `900 ${28 + (i % 4) * 16}px Orbitron, sans-serif`; ctx.fillText(GLYPHS[i % GLYPHS.length], px, py);
    }
  }
  function drawSolids(g) {
    const wd = g.world;
    g.solids.forEach((s) => {
      if (s.x > g.cam + W + 40 || s.x + s.w < g.cam - 40 || s.kind === 'wall') return;
      if (s.kind === 'gate') { drawGate(g, s); return; }
      if (s.kind === 'float') {
        ctx.fillStyle = wd.groundDark; roundRect(s.x, s.y + 3, s.w, s.h, 7); ctx.fill();
        ctx.fillStyle = wd.ground; roundRect(s.x, s.y, s.w, s.h - 4, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(s.x + 8, s.y + 3, s.w - 16, 3);
        return;
      }
      ctx.fillStyle = wd.groundDark; ctx.fillRect(s.x, s.y + 12, s.w, s.h);
      ctx.fillStyle = wd.ground; ctx.fillRect(s.x, s.y, s.w, 14);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(s.x, s.y, s.w, 3);
      // ruler ticks along the ground edge
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      for (let k = Math.ceil(s.x / 24) * 24; k < s.x + s.w; k += 24) ctx.fillRect(k, s.y + 14, 2, k % 120 === 0 ? 14 : 7);
    });
  }
  function drawGate(g, s) {
    const h = s.h * (1 - s.open);
    if (h <= 1) return;
    const y = GY - h;
    ctx.fillStyle = 'rgba(30,30,60,.85)'; ctx.fillRect(s.x, y, s.w, h);
    ctx.strokeStyle = '#9ff3ff'; ctx.lineWidth = 2; ctx.strokeRect(s.x + 2, y + 2, s.w - 4, h - 4);
    for (let k = y + 20; k < GY; k += 34) { ctx.fillStyle = `rgba(159,243,255,${.25 + .2 * Math.sin(g.time * 4 + k)})`; ctx.fillRect(s.x + 6, k, s.w - 12, 12); }
    ctx.save(); ctx.translate(s.x + s.w / 2, Math.max(y + 60, GY - 200)); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fff'; ctx.font = '900 18px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s.solved ? '✔' : '?', 0, 6); ctx.restore();
  }
  function drawBlocks(g) {
    g.blocks.forEach((b) => {
      if (b.dead) return;
      const y = b.y + Math.sin(b.bob * 2.2) * 4;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; roundRect(b.x + 3, y + 5, b.w, b.h, 10); ctx.fill();
      ctx.fillStyle = b.flash > 0 ? '#ff6b6b' : '#ffd34d'; roundRect(b.x, y, b.w, b.h, 10); ctx.fill();
      ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#2a1a05'; ctx.font = `900 ${String(b.v).length > 2 ? 18 : 22}px Orbitron, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.v, b.x + b.w / 2, y + b.h / 2 + 8);
    });
  }
  function drawFoe(f, st, t, dir, opts = {}) {
    // a math symbol with a face and stick limbs, drawn around (0,0) = centre of its box
    const w = f.w, h = f.h, legs = !f.fly && f.ai !== 'spinner' && f.ai !== 'roller';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const by = legs ? -8 : 0; // body centre
    if (legs) {
      const step = opts.still ? 0 : Math.sin(t * (f.spd > 100 ? 16 : 11)) * 6;
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3.5; ctx.beginPath();
      ctx.moveTo(-6, h / 2 - 16); ctx.lineTo(-7 + step, h / 2); ctx.moveTo(6, h / 2 - 16); ctx.lineTo(7 - step, h / 2); ctx.stroke();
      // arms
      let ax = 0, ay = 0;
      if (st === 'wind') { ax = -dir * 10; ay = -4; } else if (st === 'act') { ax = dir * 22; ay = -2; }
      ctx.beginPath(); ctx.moveTo(-w / 2 + 6, by + 4); ctx.lineTo(-w / 2 - 6 + (dir < 0 ? ax : 0), by + 12 + (dir < 0 ? ay : 0));
      ctx.moveTo(w / 2 - 6, by + 4); ctx.lineTo(w / 2 + 6 + (dir > 0 ? ax : 0), by + 12 + (dir > 0 ? ay : 0)); ctx.stroke();
      if (st === 'act' && (f.ai === 'brawler' || f.ai === 'guard')) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(dir * (w / 2 + 6) + ax, by + 12 + ay, 5, 0, 7); ctx.fill(); }
    }
    ctx.save(); ctx.translate(0, by);
    if (f.ai === 'spinner' && !opts.still) ctx.rotate(t * 11 * dir);
    if (f.fly) {
      const fl = opts.still ? 0 : Math.sin(t * 18) * 8;
      ctx.fillStyle = '#ffffffcc'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(s * 10, -4); ctx.quadraticCurveTo(s * 26, -18 - fl, s * 34, -6 + fl * .3); ctx.quadraticCurveTo(s * 22, -2, s * 10, 2); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = f.c; roundRect(-w / 2 + 4, -7, w - 8, 14, 7); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    } else if (f.ai === 'guard') {
      ctx.fillStyle = f.c; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
      roundRect(-w / 2, -16, w, 12, 6); ctx.fill(); ctx.stroke(); roundRect(-w / 2, 4, w, 12, 6); ctx.fill(); ctx.stroke();
    } else {
      const size = f.ai === 'roller' ? h * 1.55 : f.ai === 'spinner' ? h * 1.55 : h * 1.05;
      ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const gl = f.ai === 'chomper' ? (dir > 0 ? '<' : '>') : f.g;
      if (f.ai === 'chomper') ctx.scale(1, st === 'act' ? .7 + Math.abs(Math.sin(t * 30)) * .5 : 1 + Math.sin(t * 6) * .06);
      ctx.lineWidth = 7; ctx.strokeStyle = '#111'; ctx.strokeText(gl, 0, f.ai === 'roller' ? -2 : 2);
      ctx.fillStyle = f.c; ctx.fillText(gl, 0, f.ai === 'roller' ? -2 : 2);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
    // face (does not spin)
    const fy = f.fly ? -1 : f.ai === 'guard' ? by - 10 : f.ai === 'roller' ? 0 : f.ai === 'pi' || f.g === 'π' ? by - 8 : by - 4;
    const fx = f.ai === 'roller' ? [-15, 15] : f.ai === 'chomper' ? [-dir * 9] : [0];
    fx.forEach((cx) => {
      const r = f.ai === 'roller' ? 3.6 : 3.2;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - r * 1.25, fy, r, 0, 7); ctx.arc(cx + r * 1.25, fy, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - r * 1.25 + dir * 1.4, fy + .6, r * .55, 0, 7); ctx.arc(cx + r * 1.25 + dir * 1.4, fy + .6, r * .55, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - r * 2.4, fy - r * 1.5); ctx.lineTo(cx - r * .3, fy - r * .8); ctx.moveTo(cx + r * 2.4, fy - r * 1.5); ctx.lineTo(cx + r * .3, fy - r * .8); ctx.stroke();
    });
  }
  function drawEnemy(g, e) {
    const t = g.time, stunned = g.stun > 0 && !e.held && !e.thrown;
    ctx.save(); ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
    if (e.hurt > 0 && Math.floor(t * 30) % 2) ctx.globalAlpha = .5;
    if (stunned) { ctx.fillStyle = '#9ff3ff'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪ zzz', 0, -e.h / 2 - 8); }
    if (e.st === 'wind' && !stunned) {
      ctx.fillStyle = '#ff3b3b'; ctx.font = '900 22px "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', 0, -e.h / 2 - 10);
      ctx.translate(Math.sin(t * 70) * 2, 0);
    }
    if (e.f.ai === 'teleporter' && e.st === 'wind' && !stunned) ctx.globalAlpha = Math.max(.12, 1 - e.at / .5);
    if (e.thrown) ctx.rotate(e.thrownT * 16 * (Math.sign(e.vx) || 1));
    if (e.held) ctx.rotate(Math.sin(t * 28) * .25);
    drawFoe(e.f, stunned ? 'walk' : e.st, t + e.t, e.dir || -1, { still: stunned || e.held || e.thrown });
    if (e.held && e.heldT > 1.6) { ctx.fillStyle = '#fff'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!!', 0, -e.h / 2 - 6); }
    if (e.hp < e.max && !e.held) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-16, -e.h / 2 - 14, 32, 4); ctx.fillStyle = '#7dffb0'; ctx.fillRect(-16, -e.h / 2 - 14, 32 * Math.max(0, e.hp) / e.max, 4); }
    ctx.restore();
  }
  const OPS = ['+', '−', '×', '÷', '='];
  function drawBoss(g) {
    const b = g.bossObj; if (!b || (b.dead && b.deadT > 1.8)) return;
    const t = g.time;
    ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h);
    if (b.dead) { ctx.globalAlpha = Math.max(0, 1 - b.deadT / 1.8); ctx.rotate(Math.sin(b.deadT * 30) * .05); }
    if (b.inv > 0 && !b.shield && Math.floor(t * 30) % 2) ctx.globalAlpha = .55;
    const sq = b.state === 'slamPrep' ? .9 : 1; ctx.scale(1 / sq, sq);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // stick legs
    const st = b.state === 'walk' ? Math.sin(t * 9) * 14 : 0;
    ctx.strokeStyle = '#111'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(-36, -52); ctx.lineTo(-42 + st, 0); ctx.moveTo(36, -52); ctx.lineTo(42 - st, 0); ctx.stroke();
    // arms holding operator tiles
    const arm = b.state === 'throw' ? -50 : b.state === 'slamPrep' ? -70 : Math.sin(t * 4) * 10;
    ctx.beginPath(); ctx.moveTo(-92, -120); ctx.lineTo(-128, -82 + arm); ctx.moveTo(92, -120); ctx.lineTo(128, -82 + arm); ctx.stroke();
    [[-128, '+'], [128, '×']].forEach(([x, s]) => { ctx.fillStyle = '#ffd34d'; roundRect(x - 16, -98 + arm, 32, 32, 8); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#111'; ctx.font = '900 24px "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s, x, -73 + arm); });
    // the chalkboard body
    ctx.fillStyle = '#5b3a1e'; roundRect(-100, -176, 200, 128, 14); ctx.fill();
    ctx.fillStyle = '#1f3b2e'; roundRect(-90, -166, 180, 108, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; for (let y = -150; y < -60; y += 18) { ctx.beginPath(); ctx.moveTo(-86, y); ctx.lineTo(86, y); ctx.stroke(); }
    // angry eyes on the board
    const dz = b.state === 'dizzy';
    [-34, 34].forEach((x) => {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, -140, 15, 11, 0, 0, 7); ctx.fill();
      if (dz) { ctx.fillStyle = '#111'; ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('@', x, -134); }
      else { const lx = Math.max(-5, Math.min(5, ((g.p.x) - (b.x + b.w / 2 + x)) / 40)); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + lx, -139, 5.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 20 * Math.sign(x), -160); ctx.lineTo(x + 8 * Math.sign(x), -150); ctx.stroke(); }
    });
    // the equation written in chalk
    const q = g.question, text = dz && b.solvedText ? b.solvedText : q ? q.text : '';
    ctx.textAlign = 'center'; let fs = 30; ctx.font = `900 ${fs}px "Arial Black", Arial, sans-serif`;
    const tw = ctx.measureText(text).width; if (tw > 168) { fs = Math.floor(fs * 168 / tw); ctx.font = `900 ${fs}px "Arial Black", Arial, sans-serif`; }
    if (!dz && text.includes('?')) {
      const [l, r] = text.split('?'), wl = ctx.measureText(l).width, wq = ctx.measureText('?').width, wr = ctx.measureText(r).width, x0 = -(wl + wq + wr) / 2;
      ctx.textAlign = 'left'; ctx.fillStyle = '#f2f2e8'; ctx.fillText(l, x0, -92); ctx.fillText(r, x0 + wl + wq, -92);
      ctx.fillStyle = Math.floor(t * 4) % 2 ? '#ffd34d' : '#ff7a59'; ctx.fillText('?', x0 + wl, -92); ctx.textAlign = 'center';
    } else { ctx.fillStyle = dz ? '#7dffb0' : '#f2f2e8'; ctx.fillText(text, 0, -92); }
    ctx.fillStyle = '#c9d6cf'; ctx.font = '700 11px Inter, sans-serif'; ctx.fillText(dz ? 'SOLVED! HIT ME NOW' : 'SOLVE ME!', 0, -66);
    // crown of operators
    ctx.fillStyle = '#f0c36a'; ctx.beginPath(); ctx.moveTo(-60, -176); ctx.lineTo(-60, -200); ctx.lineTo(-30, -186); ctx.lineTo(0, -212); ctx.lineTo(30, -186); ctx.lineTo(60, -200); ctx.lineTo(60, -176); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#7a2a10'; ctx.font = '900 13px "Arial Black", sans-serif'; ['+', '−', '×', '÷'].forEach((s, k) => ctx.fillText(s, -45 + k * 30, -180));
    if (dz) for (let k = 0; k < 3; k++) { const a = t * 4 + k * 2.1; ctx.fillStyle = '#ffd34d'; ctx.font = '18px sans-serif'; ctx.fillText('★', Math.cos(a) * 70, -222 + Math.sin(a) * 10); }
    // shield
    if (b.shield && !b.dead) { ctx.strokeStyle = `rgba(159,243,255,${.55 + .25 * Math.sin(t * 6)})`; ctx.lineWidth = 4; ctx.fillStyle = 'rgba(159,243,255,.12)'; ctx.beginPath(); ctx.ellipse(0, -110, 150, 128, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function drawPortal(x, t) {
    const a = x.appear === undefined ? 1 : x.appear, cx = x.x + x.w / 2, cy = x.y + x.h / 2;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy);
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, x.w * .75); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.5, 'rgba(255,211,77,.7)'); gr.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, x.w * .6, x.h * .52, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f0c36a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, x.w * .48, x.h * .47, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#2a1a05'; ctx.font = '900 22px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('=', 0, 8 + Math.sin(t * 4) * 3);
    ctx.restore();
  }
  function drawPlay(g) {
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - .5) * g.shake, (Math.random() - .5) * g.shake);
    drawBg(g.world, g.cam, g.time);
    ctx.translate(-Math.round(g.cam), 0);
    drawSolids(g);
    g.coins.forEach((c) => { if (c.x < g.cam - 40 || c.x > g.cam + W + 40) return; const s = Math.cos(g.time * 4 + c.x); ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(c.x, c.y + Math.sin(g.time * 3 + c.x) * 2, Math.max(2, Math.abs(s) * 10), 11, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.5; ctx.stroke(); });
    g.hearts.forEach((h) => { ctx.fillStyle = '#ff5c7a'; ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♥', h.x, h.y + Math.sin(g.time * 3) * 4); });
    if (g.exit) drawPortal(g.exit, g.time);
    drawBlocks(g);
    g.enemies.forEach((e) => { if (e.alive && !e.held && e.x > g.cam - 80 && e.x < g.cam + W + 80) drawEnemy(g, e); });
    drawBoss(g);
    g.shots.forEach((s) => { if (s.flat) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * .45, 0, 7); ctx.fill(); return; } ctx.fillStyle = '#4a2a10'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd34d'; ctx.font = '900 16px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(s.glyph, s.x, s.y + 6); });
    g.waves.forEach((w) => {
      if (w.ring) { ctx.strokeStyle = w.c ? w.c : `rgba(159,243,255,${w.life})`; ctx.globalAlpha = Math.max(0, w.life); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; return; }
      const wy = w.gy || GY, wh = w.small ? 18 : 26; ctx.fillStyle = w.small ? 'rgba(232,80,60,.85)' : 'rgba(255,211,77,.85)'; ctx.beginPath(); ctx.moveTo(w.x - 16, wy); ctx.lineTo(w.x, wy - wh); ctx.lineTo(w.x + 16, wy); ctx.fill();
    });
    // pencil number-line ramps
    (g.ramps || []).forEach((r) => {
      const fade = r.life < 1.5 ? (Math.floor(r.life * 8) % 2 ? .35 : .9) : 1;
      const sx = r.dir > 0 ? r.x0 : r.x1, sy = r.dir > 0 ? r.y0 : r.y1, ex = r.dir > 0 ? r.x1 : r.x0, ey = r.dir > 0 ? r.y1 : r.y0;
      const tx = sx + (ex - sx) * r.grow, ty = sy + (ey - sy) * r.grow;
      ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(sx, sy + 3); ctx.lineTo(tx, ty + 3); ctx.stroke();
      ctx.strokeStyle = '#3b3f4a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
      const len = Math.hypot(ex - sx, ey - sy), nx = (ey - sy) / len, ny = -(ex - sx) / len;
      ctx.font = '900 11px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#3b3f4a'; ctx.lineWidth = 2;
      for (let k = 0; k <= 5; k++) { const f = k / 5; if (f > r.grow) break; const px = sx + (ex - sx) * f, py = sy + (ey - sy) * f; ctx.beginPath(); ctx.moveTo(px - nx * 6 * r.dir, py - ny * 6 * r.dir); ctx.lineTo(px + nx * 6 * r.dir, py + ny * 6 * r.dir); ctx.stroke(); ctx.fillText(k, px + 4 * r.dir, py + 18); }
      if (r.grow < 1) { ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(tx, ty, 5, 0, 7); ctx.fill(); }
      ctx.restore();
    });
    // player
    const p = g.p;
    g.particles.forEach((q) => { if (q.ghost) drawTamer(q.x + PW / 2, q.y, q.pose, q.anim, q.facing, 1, q.life * 1.6, true); });
    if (p.yoyo.state !== 'ready' || true) drawYoyo(g);
    if (!g.failed && !(p.inv > 0 && Math.floor(g.time * 20) % 2)) {
      ctx.save();
      if (p.flip > 0) { ctx.translate(p.x + p.w / 2, p.y + p.h / 2); ctx.rotate((1 - p.flip / .35) * Math.PI * 2 * p.facing); ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2)); }
      drawTamer(p.x + p.w / 2, p.y, p.pose, p.anim, p.facing, p.squash, 1, g.world.paper > '#8');
      ctx.restore();
    }
    if (p.held && p.held.alive) drawEnemy(g, p.held);
    if (p.atk && ['jab', 'cross', 'kick', 'air'].includes(p.atk.name)) { const a = ATTACKS[p.atk.name]; if (p.atk.t >= a.act[0] && p.atk.t <= a.act[1]) { const bx = attackBox(p); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx.x + bx.w / 2, bx.y + bx.h / 2, bx.w * .45, -1, 1); ctx.stroke(); } }
    g.particles.forEach((q) => {
      if (q.ghost) return;
      ctx.globalAlpha = Math.min(1, q.life * 2);
      if (q.glyph) { ctx.fillStyle = q.c; ctx.font = `900 ${q.s}px Orbitron, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(q.glyph, q.x, q.y); }
      else { ctx.fillStyle = q.c; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
      ctx.globalAlpha = 1;
    });
    g.texts.forEach((t) => { ctx.globalAlpha = Math.min(1, t.life * 2); ctx.font = '900 15px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.c; ctx.fillText(t.text, t.x, t.y); ctx.globalAlpha = 1; });
    ctx.restore();
    if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${g.flash * 2})`; ctx.fillRect(0, 0, W, H); }
    drawHUD(g);
  }
  function glass(x, y, w, h) { ctx.fillStyle = 'rgba(10,12,24,.62)'; roundRect(x, y, w, h, 12); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1; ctx.stroke(); }
  function drawHUD(g) {
    glass(12, 10, 270, 40);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ff5c7a'; ctx.font = '20px sans-serif';
    for (let k = 0; k < 3; k++) { ctx.globalAlpha = k < hearts ? 1 : .22; ctx.fillText('♥', 24 + k * 24, 37); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(118, 30, 7, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 15px Inter, sans-serif'; ctx.fillText('× ' + g.coinsGot, 130, 35);
    ctx.fillStyle = '#f0c36a'; ctx.font = '900 12px Orbitron, sans-serif'; ctx.fillText(g.daily ? `DAILY #${g.daily}` : g.boss ? 'FINAL BOSS' : `${g.wi + 1}-${g.i % PER + 1}`, 200, 35);
    glass(W - 150, 10, 138, 40);
    const ready = g.whistleCd <= 0; ctx.fillStyle = ready ? '#7dffb0' : 'rgba(255,255,255,.3)'; ctx.font = '700 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪', W - 128, 37);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W - 112, 27, 84, 7); ctx.fillStyle = ready ? '#7dffb0' : '#f0c36a'; ctx.fillRect(W - 112, 27, 84 * (1 - g.whistleCd / WHISTLE_CD), 7);
    // the question
    if (g.activeQ) {
      const q = g.activeQ, txt = q.text;
      ctx.font = '900 30px Orbitron, sans-serif'; const tw = Math.max(ctx.measureText(txt).width + 60, 400);
      glass(W / 2 - tw / 2, 58, tw, 62);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(txt, W / 2, 96);
      ctx.font = '700 12px Inter, sans-serif'; ctx.fillStyle = '#ffd34d'; ctx.fillText(g.boss ? 'Punch, BONK from below, yo-yo 🪀 or throw a fighter at the right answer!' : 'Punch it, BONK it from below, yo-yo it 🪀 or throw a fighter at it!', W / 2, 114);
    }
    if (g.combo >= 3) { ctx.save(); ctx.translate(W - 90, 96); ctx.rotate(-.08); ctx.font = `900 ${22 + Math.min(14, g.combo)}px Orbitron, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(g.combo + ' COMBO', 0, 0); ctx.fillStyle = '#ffd34d'; ctx.fillText(g.combo + ' COMBO', 0, 0); ctx.restore(); }
    if (g.bossObj && !g.bossObj.dead && g.bossObj.state !== 'intro') {
      const b = g.bossObj; glass(W / 2 - 170, H - 54, 340, 40);
      ctx.fillStyle = '#fff'; ctx.font = '900 12px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.world.boss.toUpperCase() + (b.shield ? '  🛡' : ''), W / 2, H - 38);
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W / 2 - 150, H - 30, 300, 8); ctx.fillStyle = b.shield ? '#9ff3ff' : '#ff4d6d'; ctx.fillRect(W / 2 - 150, H - 30, 300 * b.hp / b.max, 8);
    }
    if (toastT > 0) { ctx.globalAlpha = Math.min(1, toastT * 3); ctx.font = '900 20px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.55)'; const ty = g.activeQ ? 168 : 92; ctx.strokeText(toastMsg, W / 2, ty); ctx.fillStyle = '#fff4d2'; ctx.fillText(toastMsg, W / 2, ty); ctx.globalAlpha = 1; }
  }

  // ---------------- Screens ----------------
  function button(label, x, y, w, h, sel) {
    ctx.fillStyle = sel ? '#f0c36a' : 'rgba(10,12,24,.7)'; roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#fff4d2' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = sel ? '#1b1206' : '#fff'; ctx.font = '900 15px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    return { x, y, w, h };
  }
  const clicked = (r) => clickPt && clickPt.x >= r.x && clickPt.x <= r.x + r.w && clickPt.y >= r.y && clickPt.y <= r.y + r.h;
  let titleT = 0;
  function menu(items, y0, gap = 58) {
    const rects = items.map((it, k) => button(it[0], W / 2 - 130, y0 + k * gap, 260, 46, menuSel === k));
    rects.forEach((r, k) => { if (clicked(r)) { menuSel = k; items[k][1](); } });
    if (input.okP) items[menuSel] && items[menuSel][1]();
    return rects;
  }
  function drawTitle(dt) {
    titleT += dt; drawBg(WORLDS[Math.floor(titleT / 6) % 5], titleT * 60, titleT);
    ctx.fillStyle = 'rgba(5,6,13,.45)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 54px Orbitron, sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.strokeText('STICKMAN', W / 2, 110); ctx.fillText('STICKMAN', W / 2, 110);
    ctx.fillStyle = '#fff'; ctx.strokeText('MATH QUEST', W / 2, 170); ctx.fillText('MATH QUEST', W / 2, 170);
    ctx.font = '700 15px Inter, sans-serif'; ctx.fillStyle = '#e9ecff'; ctx.fillText('Run, jump and fight — hit the right answer to open the way!', W / 2, 202);
    drawTamer(W / 2 - 230, 300, ['run', 'jab', 'kick', 'jump'][Math.floor(titleT * 1.2) % 4], titleT * 12, 1, 1);
    drawTamer(W / 2 + 230, 300, ['idle', 'cross', 'airkick', 'run'][Math.floor(titleT * 1.2 + 2) % 4], titleT * 12, -1, 1);
    const dn = dailyNum(), dr = save.daily && save.daily[dn], sk = streakNow();
    const dRects = menu([['PLAY', () => { mode = 'map'; menuSel = Math.min(save.unlocked, LEVELS - 1); SFX.select(); }], [`📅 DAILY #${dn}${dr && dr.done ? '  ✔' : ''}`, () => startLevel(DAILY)], ['🎨 TAMER COLOR', () => { mode = 'skin'; menuSel = save.skin || 0; SFX.select(); }], ['← ALL GAMES', () => { location.href = 'games.html'; }]], 216, 52);
    if (!(dr && dr.done)) { const r = dRects[1], pulse = .5 + .5 * Math.sin(titleT * 5); ctx.fillStyle = `rgba(255,90,79,${.75 + .25 * pulse})`; roundRect(r.x + r.w - 40, r.y - 8, 52, 20, 10); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '900 10px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NEW', r.x + r.w - 14, r.y + 6); }
    if (sk > 0) { ctx.font = '800 13px Inter, sans-serif'; ctx.fillStyle = '#ffb35c'; ctx.textAlign = 'left'; ctx.fillText(`🔥 ${sk}`, dRects[1].x + dRects[1].w + 12, dRects[1].y + 28); ctx.textAlign = 'center'; }
    ctx.font = '700 13px Inter, sans-serif'; ctx.fillStyle = '#cfd3ff'; ctx.fillText(`Equations solved: ${save.solved || 0}   ·   Stars: ${Object.values(save.stars).reduce((a, b) => a + b, 0)} / ${LEVELS * 3}`, W / 2, 508);
    shopRect = button('👕 GET THE SHIRT', W - 214, 18, 196, 40, false);
    // the cast of math fighters marching along the bottom
    const cast = Object.values(FOES).filter((f) => !f.mini);
    cast.forEach((f, k) => { const sp = Math.min(96, 880 / (cast.length - 1)), x = W / 2 - (cast.length - 1) * sp / 2 + k * sp, y = 470 - f.h / 2 + (f.fly ? -24 : 0) + Math.abs(Math.sin(titleT * 4 + k)) * -4; ctx.save(); ctx.translate(x, y); drawFoe(f, 'walk', titleT + k, -1); ctx.restore(); });
    ctx.fillStyle = '#9aa0c3'; ctx.font = '600 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Keys: ← → move · Space jump · X attack · F grab/throw · E draw a line · C yo-yo · V whistle · Shift dash', W / 2, 530);
  }
  function drawSkin() {
    titleT += 1 / 60; drawBg(WORLDS[0], titleT * 40, titleT);
    ctx.fillStyle = 'rgba(5,6,13,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 26px Orbitron, sans-serif'; ctx.fillText('CHOOSE TAMER\'S COLOR', W / 2, 46);
    const cur = save.skin || 0;
    SKINS.forEach((s, k) => {
      const col = k % 6, row = Math.floor(k / 6), x = 60 + col * 145, y = 70 + row * 190, w = 125, h = 172;
      const sel = menuSel === k, on = cur === k;
      ctx.fillStyle = on ? 'rgba(240,195,106,.28)' : 'rgba(255,255,255,.07)'; roundRect(x, y, w, h, 14); ctx.fill();
      ctx.strokeStyle = sel ? '#fff4d2' : on ? '#f0c36a' : 'rgba(255,255,255,.18)'; ctx.lineWidth = sel ? 4 : 2; ctx.stroke();
      ctx.fillStyle = '#fbf6e6'; roundRect(x + 14, y + 12, w - 28, 104, 10); ctx.fill();
      drawTamer(x + w / 2, y + 30, sel ? 'jab' : 'idle', titleT * 6 + k, 1, 1, 1, false, k);
      ctx.fillStyle = '#fff'; ctx.font = '800 13px Inter, sans-serif'; ctx.fillText(s.name, x + w / 2, y + 140);
      if (on) { ctx.fillStyle = '#f0c36a'; ctx.font = '900 12px Orbitron, sans-serif'; ctx.fillText('✔ CHOSEN', x + w / 2, y + 160); }
      if (clicked({ x, y, w, h })) { menuSel = k; save.skin = k; writeSave(); SFX.select(); }
    });
    if (input.okP) { save.skin = menuSel; writeSave(); SFX.select(); }
    const done = button('✔ DONE', W / 2 - 90, H - 62, 180, 44, true); if (clicked(done)) { mode = 'title'; menuSel = 2; }
  }
  function drawMap() {
    drawBg(WORLDS[Math.floor(menuSel / PER)], menuSel * 120, performance.now() / 1000);
    ctx.fillStyle = 'rgba(5,6,13,.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 26px Orbitron, sans-serif'; ctx.fillText('CHOOSE A LEVEL', W / 2, 48);
    WORLDS.forEach((wd, wi) => {
      const y = 78 + wi * 78;
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 14px Orbitron, sans-serif'; ctx.fillText(`${wi + 1}. ${wd.name}`, 80, y + 14);
      ctx.fillStyle = '#9aa0c3'; ctx.font = '700 12px Inter, sans-serif'; ctx.fillText(wd.topic, 80, y + 32);
      for (let k = 0; k < PER; k++) {
        const i = wi * PER + k, x = 340 + k * 98, locked = i > save.unlocked, sel = menuSel === i;
        ctx.fillStyle = locked ? 'rgba(255,255,255,.08)' : sel ? '#f0c36a' : BOSS_LEVELS.has(i) ? 'rgba(120,20,20,.8)' : 'rgba(10,12,24,.75)'; roundRect(x, y, 88, 52, 12); ctx.fill();
        ctx.strokeStyle = sel ? '#fff4d2' : 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.textAlign = 'center'; ctx.fillStyle = locked ? 'rgba(255,255,255,.3)' : sel ? '#1b1206' : '#fff'; ctx.font = '900 14px Orbitron, sans-serif';
        ctx.fillText(locked ? '🔒' : BOSS_LEVELS.has(i) ? 'BOSS' : `${wi + 1}-${k + 1}`, x + 44, y + 24);
        const st = save.stars[i] || 0; ctx.font = '12px sans-serif'; ctx.fillStyle = sel ? '#1b1206' : '#ffd34d'; ctx.fillText('★'.repeat(st) + '☆'.repeat(3 - st), x + 44, y + 43);
        if (!locked && clicked({ x, y, w: 88, h: 52 })) { menuSel = i; startLevel(i); }
      }
    });
    const back = button('← BACK', 24, H - 62, 130, 42, false); if (clicked(back)) { mode = 'title'; menuSel = 0; }
    if (input.okP && menuSel <= save.unlocked) startLevel(menuSel);
  }
  function overlayDark() { ctx.fillStyle = 'rgba(5,6,13,.72)'; ctx.fillRect(0, 0, W, H); }
  function drawPause() {
    drawPlay(game); overlayDark();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 34px Orbitron, sans-serif'; ctx.fillText('PAUSED', W / 2, 130);
    menu([['RESUME', () => { mode = 'play'; }], ['RESTART LEVEL', () => startLevel(game.i)], [game.daily ? 'MAIN MENU' : 'LEVEL MAP', () => { if (game.daily) { mode = 'title'; menuSel = 1; } else { mode = 'map'; menuSel = game.i; } }], ['← ALL GAMES', () => { location.href = 'games.html'; }]], 170);
  }
  function drawClear() {
    drawPlay(game); overlayDark();
    const g = game; ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 36px Orbitron, sans-serif'; ctx.fillText(g.boss ? 'BOSS DEFEATED!' : 'LEVEL CLEAR!', W / 2, 110);
    ctx.font = '44px sans-serif'; ctx.fillStyle = '#ffd34d'; ctx.fillText('★'.repeat(g.stars) + '☆'.repeat(3 - g.stars), W / 2, 170);
    ctx.font = '700 15px Inter, sans-serif'; ctx.fillStyle = '#fff';
    ctx.fillText(`Coins ${g.coinsGot}  ·  Wrong answers ${g.wrong}  ·  Best combo ${g.best}  ·  Time ${Math.floor(g.time)}s`, W / 2, 205);
    ctx.fillStyle = '#9aa0c3'; ctx.font = '600 13px Inter, sans-serif'; ctx.fillText('★ finish   ★ no wrong answers   ★ finish with 2+ hearts', W / 2, 230);
    menu([['NEXT LEVEL', () => startLevel(Math.min(LEVELS - 1, g.i + 1))], ['PLAY AGAIN', () => startLevel(g.i)], ['LEVEL MAP', () => { mode = 'map'; menuSel = Math.min(LEVELS - 1, g.i + 1); }]], 262);
  }
  function drawDaily(dt) {
    drawPlay(game); overlayDark();
    const g = game, n = g.daily, r = (save.daily && save.daily[n]) || g.result;
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 32px Orbitron, sans-serif'; ctx.fillText(`DAILY #${n} COMPLETE!`, W / 2, 80);
    ctx.font = '40px sans-serif'; ctx.fillStyle = '#ffd34d'; ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), W / 2, 132);
    ctx.font = '30px sans-serif'; ctx.fillText(r.gates, W / 2, 174);
    ctx.font = '700 15px Inter, sans-serif'; ctx.fillStyle = '#fff';
    const sk = streakNow();
    ctx.fillText(`Time ${fmtTime(r.time)}  ·  Wrong answers ${r.wrong}${sk > 0 ? `  ·  🔥 ${sk}-day streak` : ''}`, W / 2, 206);
    if (g.result && g.result.time !== r.time) { ctx.fillStyle = '#9aa0c3'; ctx.font = '600 13px Inter, sans-serif'; ctx.fillText(`This run ${fmtTime(g.result.time)} — your first finish today is the one that counts`, W / 2, 228); }
    const rects = menu([['📋 SHARE MY RESULT', () => {}], ['PLAY AGAIN', () => startLevel(DAILY)], ['MAIN MENU', () => { mode = 'title'; menuSel = 1; }]], 246);
    shareRect = rects[0];
    if (shareMsgT > 0) { shareMsgT -= dt; ctx.globalAlpha = Math.min(1, shareMsgT * 2); ctx.fillStyle = '#7dffb0'; ctx.font = '900 16px Inter, sans-serif'; ctx.fillText(shareMsg, W / 2, 438); ctx.globalAlpha = 1; }
    const ms = msToMidnight(), hh = Math.floor(ms / 3600000), mm = Math.floor(ms / 60000) % 60;
    ctx.fillStyle = '#cfd3ff'; ctx.font = '700 13px Inter, sans-serif'; ctx.fillText(`Next daily challenge in ${hh}h ${String(mm).padStart(2, '0')}m — same level for every player today`, W / 2, 470);
  }
  function drawFail() {
    drawPlay(game); overlayDark();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff8a8a'; ctx.font = '900 34px Orbitron, sans-serif'; ctx.fillText('OUT OF HEARTS', W / 2, 130);
    ctx.fillStyle = '#fff'; ctx.font = '700 15px Inter, sans-serif'; ctx.fillText('Take your time on the questions — you can do it!', W / 2, 165);
    menu([['TRY AGAIN', () => startLevel(game.i)], [game.daily ? 'MAIN MENU' : 'LEVEL MAP', () => { if (game.daily) { mode = 'title'; menuSel = 1; } else { mode = 'map'; menuSel = game.i; } }]], 200);
  }
  function drawEnding() {
    drawBg(WORLDS[4], performance.now() / 30, performance.now() / 1000); overlayDark();
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c36a'; ctx.font = '900 34px Orbitron, sans-serif'; ctx.fillText('YOU ARE A MATH HERO!', W / 2, 130);
    ctx.fillStyle = '#fff'; ctx.font = '700 16px Inter, sans-serif'; ctx.fillText(`The Equation Emperor is defeated. Equations solved: ${save.solved}`, W / 2, 170);
    drawTamer(W / 2, 200, 'whistle', performance.now() / 100, 1, 1);
    shopRect = menu([['LEVEL MAP', () => { mode = 'map'; menuSel = 0; }], ['👕 GET THE SHIRT', () => { if (!clickPt) openShopNow(); }], ['← ALL GAMES', () => { location.href = 'games.html'; }]], 300)[1];
  }
  // keyboard navigation for menus
  window.addEventListener('keydown', (e) => {
    if (mode === 'play') return;
    if (mode === 'skin') {
      if (e.code === 'ArrowRight') menuSel = Math.min(11, menuSel + 1);
      if (e.code === 'ArrowLeft') menuSel = Math.max(0, menuSel - 1);
      if (e.code === 'ArrowDown') menuSel = Math.min(11, menuSel + 6);
      if (e.code === 'ArrowUp') menuSel = Math.max(0, menuSel - 6);
      if (e.code === 'Escape' || e.code === 'Backspace') { mode = 'title'; menuSel = 2; }
      return;
    }
    if (mode === 'map') {
      if (e.code === 'ArrowRight') menuSel = Math.min(save.unlocked, menuSel + 1);
      if (e.code === 'ArrowLeft') menuSel = Math.max(0, menuSel - 1);
      if (e.code === 'ArrowDown') menuSel = Math.min(save.unlocked, menuSel + PER);
      if (e.code === 'ArrowUp') menuSel = Math.max(0, menuSel - PER);
      if (e.code === 'Escape') { mode = 'title'; menuSel = 0; }
    } else {
      const n = mode === 'pause' ? 4 : mode === 'clear' ? 3 : mode === 'title' ? 4 : mode === 'ending' ? 3 : mode === 'daily' ? 3 : 2;
      if (e.code === 'ArrowDown') menuSel = (menuSel + 1) % n;
      if (e.code === 'ArrowUp') menuSel = (menuSel + n - 1) % n;
      if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { setTimeout(() => { mode = 'play'; }, 0); }
    }
  });

  // ---------------- Main loop ----------------
  function frame(now) {
    const rdt = Math.min(.033, last ? (now - last) / 1000 : 0); last = now;
    toastT = Math.max(0, toastT - rdt);
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    if (transition > 0 && transitionTo) { transition -= rdt * 2.6; if (transition <= .5) { const f = transitionTo; transitionTo = null; f(); transition = .5; } }
    else if (transition > 0) transition -= rdt * 2.6;
    if (mode === 'play' && game) {
      if (input.pauseP) { mode = 'pause'; menuSel = 0; input.pauseP = false; }
      else if (game.hitstop > 0) game.hitstop -= rdt;
      else {
        let dt = rdt; if (game.slowmo > 0) { game.slowmo -= rdt; dt *= .3; }
        for (let k = 0; k < 2; k++) { updateGame(game, dt / 2); if (k === 0) { input.jumpP = false; input.atkP = false; input.yoyoP = false; input.whistleP = false; input.grabP = false; input.drawP = false; input.dashP = false; } }
      }
      if (mode === 'play') drawPlay(game);
    }
    if (mode === 'pause') drawPause();
    else if (mode === 'title') drawTitle(rdt);
    else if (mode === 'map') drawMap();
    else if (mode === 'skin') drawSkin();
    else if (mode === 'clear') drawClear();
    else if (mode === 'fail') drawFail();
    else if (mode === 'daily') drawDaily(rdt);
    else if (mode === 'ending') drawEnding();
    if (transition > 0) { const r = Math.abs(transition - .5) * 2 * Math.hypot(W, H); ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0, r), 0, 7, true); ctx.fill(); }
    if (mode !== 'title' && mode !== 'ending') shopRect = null;
    if (mode !== 'daily') shareRect = null;
    rotCheck();
    touchUI.classList.toggle('playing', mode === 'play');
    input.jumpP = false; input.atkP = false; input.yoyoP = false; input.whistleP = false; input.grabP = false; input.drawP = false; input.dashP = false; input.okP = false; input.pauseP = false; clickPt = null;
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);
  window.__math = { get mode() { return mode; }, get game() { return game; }, get hearts() { return hearts; }, start: (i) => loadLevel(i), daily: () => loadLevel(DAILY), finish: () => finishLevel(game), shareText: () => shareText(), DAILY, save: () => save, unlockAll: () => { save.unlocked = LEVELS - 1; writeSave(); }, input, spawn: (t, x, y) => spawnEnemy(game, t, x, y) };
})();
