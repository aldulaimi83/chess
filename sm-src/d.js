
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
