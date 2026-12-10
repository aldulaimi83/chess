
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
