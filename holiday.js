// Seasonal Christmas / New Year theme for Youooo Games.
// Turns itself on from Dec 1 through Jan 2 and switches off automatically
// afterwards, so nothing needs to be removed by hand. Add ?holiday=0 / ?holiday=1
// to the URL to force it off / on for testing.
(function () {
  const params = new URLSearchParams(location.search);
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  let on = m === 11 || (m === 0 && d <= 2);
  if (params.get('holiday') === '1') on = true;
  if (params.get('holiday') === '0') on = false;
  if (!on) return;

  const isPortal = !!document.querySelector('script[src*="platform.js"]');
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('xmas');

  const css = `
  html.xmas body {
    background:
      radial-gradient(900px 500px at 85% -10%, rgba(214, 40, 57, .20), transparent 60%),
      radial-gradient(800px 520px at -10% 10%, rgba(32, 160, 90, .16), transparent 60%),
      #0c1020;
  }
  html.xmas { --accent: #e63946; --accent-2: #ffd166; --accent-ink: #fff; --teal: #2dc77a; --pink: #ff6b81; }
  .xmas-garland {
    position: fixed; left: 0; right: 0; top: env(safe-area-inset-top); height: 14px; z-index: 60; pointer-events: none;
    background: radial-gradient(circle at 10px 4px, #e63946 0 4px, transparent 5px) 0 0 / 80px 14px repeat-x,
                radial-gradient(circle at 30px 6px, #ffd166 0 4px, transparent 5px) 0 0 / 80px 14px repeat-x,
                radial-gradient(circle at 50px 4px, #2dc77a 0 4px, transparent 5px) 0 0 / 80px 14px repeat-x,
                radial-gradient(circle at 70px 6px, #4dabf7 0 4px, transparent 5px) 0 0 / 80px 14px repeat-x;
    animation: xmas-twinkle 1.6s steps(2) infinite;
  }
  .xmas-garland::before { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: linear-gradient(90deg, #1b5e3a, #2a7d4f, #1b5e3a); }
  @keyframes xmas-twinkle { 50% { filter: brightness(1.6) saturate(1.3); } }
  .xmas-snow { position: fixed; inset: 0; z-index: 1; pointer-events: none; }
  .xmas-hat { position: relative; display: inline-block; }
  .xmas-hat::after {
    content: "🎅"; position: absolute; top: -14px; left: -10px; font-size: 18px; transform: rotate(-18deg);
    filter: drop-shadow(0 2px 2px rgba(0,0,0,.4));
  }
  .xmas-banner {
    display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap;
    margin: 14px auto 0; padding: 10px 16px; border-radius: 14px; max-width: 1240px;
    background: linear-gradient(90deg, rgba(230,57,70,.18), rgba(45,199,122,.16));
    border: 1px solid rgba(255, 209, 102, .28); color: #fff; font-weight: 700; text-align: center;
  }
  .xmas-banner small { color: #ffd166; font-weight: 600; }
  html.xmas .hero { box-shadow: 0 0 0 1px rgba(255,209,102,.25), 0 18px 40px rgba(0,0,0,.35); }
  html.xmas .ag-bar { border-bottom: 3px solid #1b5e3a; box-shadow: 0 2px 0 #e63946; }
  @media (prefers-reduced-motion: reduce) { .xmas-garland { animation: none; } }
  `;
  const style = document.createElement('style');
  style.id = 'xmas-style'; style.textContent = css;
  document.head.appendChild(style);

  function decorate() {
    if (!document.querySelector('.xmas-garland')) {
      const g = document.createElement('div'); g.className = 'xmas-garland'; g.setAttribute('aria-hidden', 'true');
      document.body.appendChild(g);
    }
    const mark = document.querySelector('.brand-mark') || document.querySelector('.ag-title');
    if (mark && !mark.classList.contains('xmas-hat')) mark.classList.add('xmas-hat');
    if (isPortal) {
      const main = document.querySelector('.main') || document.querySelector('main');
      if (main && !document.querySelector('.xmas-banner')) {
        const newYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
        const b = document.createElement('div'); b.className = 'xmas-banner';
        b.innerHTML = `🎄 Happy Holidays from Youooo Games! <small>Have fun and a happy ${newYear} ✨</small>`;
        main.insertBefore(b, main.firstChild);
      }
    }
  }

  // Snow: portal pages only (never over a game board), and not for reduced-motion users.
  function snow() {
    if (!isPortal || reduced || document.querySelector('.xmas-snow')) return;
    const c = document.createElement('canvas'); c.className = 'xmas-snow'; c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
    const g = c.getContext('2d');
    let w, h, flakes = [];
    const resize = () => {
      w = c.width = innerWidth; h = c.height = innerHeight;
      const n = Math.min(90, Math.round(w * h / 18000));
      flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6, s: .3 + Math.random() * .9, o: Math.random() * 6.28 }));
    };
    resize(); addEventListener('resize', resize);
    (function tick() {
      if (!document.hidden) {
        g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.85)';
        for (const f of flakes) {
          f.y += f.s; f.o += .01; f.x += Math.sin(f.o) * .4;
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
          g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.283); g.fill();
        }
      }
      requestAnimationFrame(tick);
    })();
  }

  function start() {
    decorate(); snow();
    // The portal renders its markup with JavaScript, so decorate again once it appears.
    new MutationObserver(decorate).observe(document.body, { childList: true, subtree: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
