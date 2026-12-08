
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
