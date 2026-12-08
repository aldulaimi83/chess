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
