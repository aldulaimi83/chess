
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
    if (hearts <= 0 && !checkpoint(g)) { g.failed = true; g.failT = 0; SFX.death(); }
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
