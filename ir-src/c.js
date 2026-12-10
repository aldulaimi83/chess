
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
