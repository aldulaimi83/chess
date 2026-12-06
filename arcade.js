// Shared helpers for the standalone arcade games: sound, best scores,
// overlays, toasts, swipe input and play tracking for the platform dashboard.
(function () {
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ } }
  };

  // ---------- Sound (generated, no audio files) ----------
  let ctx = null;
  let muted = store.get('arcade_muted', false);
  const tones = {
    tap:    [[660, .05, 'triangle', .08]],
    eat:    [[520, .06, 'square', .06], [780, .08, 'square', .06]],
    move:   [[300, .05, 'triangle', .07]],
    capture:[[220, .07, 'sawtooth', .06], [160, .09, 'sawtooth', .05]],
    match:  [[523, .07, 'triangle', .08], [659, .07, 'triangle', .08], [784, .1, 'triangle', .08]],
    merge:  [[392, .06, 'sine', .1], [587, .12, 'sine', .1]],
    drop:   [[200, .05, 'sine', .08]],
    bad:    [[180, .12, 'square', .06], [120, .18, 'square', .06]],
    win:    [[523, .1, 'triangle', .09], [659, .1, 'triangle', .09], [784, .1, 'triangle', .09], [1047, .25, 'triangle', .09]],
    over:   [[392, .14, 'triangle', .08], [330, .14, 'triangle', .08], [262, .3, 'triangle', .08]],
    level:  [[659, .08, 'triangle', .08], [880, .16, 'triangle', .08]]
  };
  function play(name) {
    if (muted || !tones[name]) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      let t = ctx.currentTime;
      tones[name].forEach(([freq, dur, type, vol]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + dur + 0.02);
        t += dur * 0.85;
      });
    } catch (e) { /* audio unavailable */ }
  }
  function bindSoundButton(btn) {
    if (!btn) return;
    const paint = () => { btn.textContent = muted ? '🔇' : '🔊'; btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); btn.setAttribute('aria-pressed', String(!muted)); };
    paint();
    btn.addEventListener('click', () => { muted = !muted; store.set('arcade_muted', muted); paint(); if (!muted) play('tap'); });
  }

  // ---------- Overlay panels ----------
  function overlay(el, html) {
    if (!el) return;
    if (html === null) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = `<div class="ag-panel" role="dialog" aria-modal="true">${html}</div>`;
    el.hidden = false;
    const first = el.querySelector('button');
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }

  // ---------- Toast ----------
  let toastEl = null, toastTimer = 0;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'ag-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
  }

  // ---------- Swipe ----------
  function onSwipe(el, cb, min = 24) {
    let sx = 0, sy = 0, active = false;
    el.addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; active = true; }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (!active) return;
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
      cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      sx = t.clientX; sy = t.clientY;
    }, { passive: true });
    el.addEventListener('touchend', () => { active = false; }, { passive: true });
  }

  // ---------- Play tracking (feeds the platform dashboard) ----------
  function recordPlay(id) {
    const key = 'youooo_platform_state_v1';
    let state = store.get(key, null);
    if (!state || typeof state !== 'object') state = { favorites: [], recent: [], plays: [], xp: 0 };
    state.plays = Array.isArray(state.plays) ? state.plays : [];
    state.recent = Array.isArray(state.recent) ? state.recent : [];
    state.plays.unshift({ id, at: new Date().toISOString() });
    state.plays = state.plays.slice(0, 200);
    state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 6);
    state.xp = (state.xp || 0) + 10;
    store.set(key, state);
  }

  // Fit a canvas to its CSS size at device pixel ratio.
  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  }


  // ---------- Phones ----------
  // Space left for the board under the sticky header (CSS pixels).
  function space(extra) {
    const bar = document.querySelector('.ag-bar');
    return window.innerHeight - (bar ? bar.offsetHeight : 0) - (extra || 0);
  }
  // While a game is running (its overlay is hidden), scroll the board into view and,
  // when it fits on screen, stop the page from scrolling under the player's finger.
  function phoneMode() {
    const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (!touch) return;
    document.documentElement.classList.add('ag-touch');
    const stage = document.querySelector('.ag-stage'), ov = stage && stage.querySelector('.ag-overlay');
    if (!stage || !ov) return;
    const update = () => {
      const playing = ov.hidden, html = document.documentElement;
      if (!playing) { html.classList.remove('ag-lock'); return; }
      const bar = document.querySelector('.ag-bar'), barH = bar ? bar.offsetHeight : 0;
      const top = stage.getBoundingClientRect().top + window.scrollY - barH - 6;
      const fits = stage.offsetHeight + barH + 6 <= window.innerHeight + 2;
      html.classList.remove('ag-lock');
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
      if (fits) html.classList.add('ag-lock');
    };
    new MutationObserver(update).observe(ov, { attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('resize', () => setTimeout(update, 150));
    window.addEventListener('orientationchange', () => setTimeout(update, 350));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', phoneMode); else setTimeout(phoneMode, 0);

  window.Arcade = { space, store, play, bindSoundButton, overlay, toast, onSwipe, recordPlay, fitCanvas,
    get muted() { return muted; } };
})();
