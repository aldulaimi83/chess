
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
