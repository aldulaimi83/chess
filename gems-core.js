// Gems Crush game core: pure game logic with no drawing, so the same code runs the
// browser game and the level-balancing simulator (Node).
(function (root) {
  'use strict';
  const N = 8;
  const key = (r, c) => r * N + c;
  const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N;

  function RNG(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // ---------------------------------------------------------------------------
  // Level design. Every level is built from its number, so there is no end.
  // ---------------------------------------------------------------------------
  const JELLY_SHAPES = [
    (r, c) => r >= 2 && r <= 5 && c >= 2 && c <= 5,                          // center block
    (r, c) => r === 0 || r === 7 || c === 0 || c === 7,                      // frame
    (r, c) => r === c || r + c === 7,                                        // X
    (r, c) => r >= 5,                                                        // bottom rows
    (r, c) => (r + c) % 2 === 0,                                             // checker
    (r, c) => c === 1 || c === 6 || r === 3 || r === 4,                      // hash
    (r, c) => Math.abs(r - 3.5) + Math.abs(c - 3.5) <= 3,                    // diamond
    () => true                                                               // whole board
  ];
  const CRATE_SHAPES = [
    (r, c) => r === 7 && c >= 1 && c <= 6,
    (r, c) => r >= 6 && (c === 0 || c === 1 || c === 6 || c === 7),
    (r, c) => r === 5 && c % 2 === 0,
    (r, c) => (r === 6 || r === 7) && c >= 2 && c <= 5,
    (r, c) => r >= 6 && (c + r) % 2 === 0,
    (r, c) => (r === 4 || r === 7) && c >= 2 && c <= 5
  ];
  const ICE_SHAPES = [
    (r, c) => r === 3 || r === 4,
    (r, c) => c === 3 || c === 4,
    (r, c) => (r === 1 || r === 6) && c >= 1 && c <= 6,
    (r, c) => r >= 2 && r <= 5 && (c === 0 || c === 7),
    (r, c) => (r + c) % 3 === 0 && r > 0
  ];
  // Calibrated by tools (see MOVES table) — falls back to the formula when missing.
  let MOVES = null;

  function levelSpec(n) {
    n = Math.max(1, Math.floor(n));
    const rnd = RNG(n * 7919 + 13);
    const d = Math.floor((n - 1) / 10);           // difficulty tier
    const step = (n - 1) % 10;
    // Teach one idea at a time in the first world, then mix.
    const intro = ['score', 'collect', 'score', 'jelly', 'collect', 'jelly', 'crates', 'ice', 'nuts', 'boss'];
    const loop = ['collect', 'jelly', 'score', 'crates', 'nuts', 'jelly+collect', 'ice', 'crates+collect', 'jelly2', 'boss'];
    const kind = (n <= 10 ? intro : loop)[step];
    const colors = n <= 3 ? 4 : n <= 12 ? 5 : (n % 7 === 0 ? 5 : 6);
    const spec = { n, kind, colors, moves: 0, goals: {}, jelly: [], crates: [], ice: [], nuts: 0, seed: n * 104729 };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const cells = (fn) => { const out = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fn(r, c)) out.push([r, c]); return out; };
    const scale = (base, per) => Math.round(base + per * d);
    const addJelly = (layers) => { const shape = n <= 10 ? JELLY_SHAPES[0] : pick(JELLY_SHAPES.slice(0, d > 2 ? 8 : 7)); spec.jelly = cells(shape).map(([r, c]) => [r, c, layers]); };
    const addCrates = (hp) => { spec.crates = cells(n <= 10 ? CRATE_SHAPES[0] : pick(CRATE_SHAPES)).map(([r, c]) => [r, c, hp]); };
    const addIce = (hp) => { spec.ice = cells(n <= 10 ? ICE_SHAPES[0] : pick(ICE_SHAPES)).map(([r, c]) => [r, c, hp]); };
    const addCollect = (count, kinds) => { const types = []; while (types.length < kinds) { const t = Math.floor(rnd() * colors); if (!types.includes(t)) types.push(t); } spec.goals.collect = {}; types.forEach((t) => { spec.goals.collect[t] = count; }); };
    switch (kind) {
      case 'score': spec.goals.score = 0; break; // filled in from moves below
      case 'collect': addCollect(Math.min(32, scale(16, 2.5)), n < 15 ? 1 : 2); break;
      case 'jelly': addJelly(1); spec.goals.jelly = true; break;
      case 'jelly2': addJelly(d >= 3 ? 2 : 1); spec.goals.jelly = true; break;
      case 'crates': addCrates(d >= 2 ? 2 : 1); spec.goals.crates = true; break;
      case 'ice': addIce(d >= 5 ? 2 : 1); spec.goals.ice = true; break;
      case 'nuts': spec.nuts = Math.min(4, 2 + Math.floor(d / 3)); spec.goals.nuts = spec.nuts; break;
      case 'jelly+collect': addJelly(1); spec.goals.jelly = true; addCollect(Math.min(26, scale(12, 2)), 1); break;
      case 'crates+collect': addCrates(1); spec.goals.crates = true; addCollect(Math.min(26, scale(12, 2)), 1); break;
      case 'boss':
        addJelly(1); spec.goals.jelly = true;
        if (n > 10) { addCrates(d >= 4 ? 2 : 1); spec.goals.crates = true; spec.crates = spec.crates.filter(([r, c]) => !spec.jelly.some(([jr, jc]) => jr === r && jc === c)); }
        break;
    }
    // Crates never sit on the same cell as ice.
    if (spec.ice.length && spec.crates.length) spec.ice = spec.ice.filter(([r, c]) => !spec.crates.some(([a, b]) => a === r && b === c));
    const base = { score: 20, collect: 22, jelly: 24, jelly2: 26, crates: 22, ice: 20, nuts: 22, 'jelly+collect': 26, 'crates+collect': 26, boss: 30 }[kind];
    const row = MOVES && (MOVES[n] || (n > 200 && MOVES[101 + ((n - 101) % 100)]));
    spec.moves = (row && row.moves) || base;
    if (kind === 'score') spec.goals.score = (row && row.score) || spec.moves * 260;
    const st = row && row.stars;
    spec.stars = st || [spec.goals.score || spec.moves * 250, Math.round((spec.goals.score || spec.moves * 250) * 1.6), Math.round((spec.goals.score || spec.moves * 250) * 2.3)];
    if (kind !== 'score' && !st) spec.stars = [1, spec.moves * 280, spec.moves * 420];
    return spec;
  }

  // ---------------------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------------------
  function Game(spec, seed) {
    this.spec = spec;
    this.rnd = RNG(seed == null ? (Math.random() * 4294967296) >>> 0 : seed);
    this.colors = spec.colors;
    this.moves = spec.moves;
    this.score = 0;
    this.nextId = 1;
    this.cascade = 0;
    this.jelly = Array.from({ length: N }, () => Array(N).fill(0));
    spec.jelly.forEach(([r, c, l]) => { this.jelly[r][c] = l; });
    this.collected = {};
    this.nuts = { total: spec.nuts || 0, spawned: 0, done: 0 };
    this.cratesLeft = 0; this.iceLeft = 0; this.jellyLeft = 0;
    this.buildBoard();
    this.recount();
  }
  const G = Game.prototype;

  G.piece = function (kind, type, extra) { return Object.assign({ id: this.nextId++, kind, type, special: null, ice: 0, hp: 0 }, extra || {}); };
  G.randType = function () { return Math.floor(this.rnd() * this.colors); };

  G.buildBoard = function () {
    for (let tries = 0; tries < 200; tries++) {
      this.grid = Array.from({ length: N }, () => Array(N).fill(null));
      this.spec.crates.forEach(([r, c, hp]) => { this.grid[r][c] = this.piece('crate', -2, { hp }); });
      if (this.nuts.total) {
        const cols = [1, 6, 3, 4];
        for (let i = 0; i < Math.min(2, this.nuts.total); i++) { const c = cols[i]; if (!this.grid[0][c]) { this.grid[0][c] = this.piece('nut', -3); this.nuts.spawned++; } }
      }
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (this.grid[r][c]) continue;
        let t, guard = 0;
        do { t = this.randType(); guard++; } while (guard < 30 && this.wouldMatch(r, c, t));
        this.grid[r][c] = this.piece('gem', t);
      }
      this.spec.ice.forEach(([r, c, hp]) => { const p = this.grid[r][c]; if (p && p.kind === 'gem') p.ice = hp; });
      if (!this.findMatches().cells.size && this.findMove()) return;
      this.nuts.spawned = 0;
    }
  };
  G.wouldMatch = function (r, c, t) {
    const at = (rr, cc) => { const p = inb(rr, cc) && this.grid[rr][cc]; return p && p.kind === 'gem' ? p.type : -9; };
    if (at(r, c - 1) === t && at(r, c - 2) === t) return true;
    if (at(r - 1, c) === t && at(r - 2, c) === t) return true;
    if (at(r - 1, c) === t && at(r - 1, c - 1) === t && at(r, c - 1) === t) return true;
    return false;
  };
  G.recount = function () {
    let crates = 0, ice = 0, jelly = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = this.grid[r][c];
      if (p && p.kind === 'crate') crates += p.hp;
      if (p && p.ice) ice += p.ice;
      jelly += this.jelly[r][c];
    }
    this.cratesLeft = crates; this.iceLeft = ice; this.jellyLeft = jelly;
  };

  // ---------------------------------------------------------------------------
  // Goals
  // ---------------------------------------------------------------------------
  G.goalStatus = function () {
    const g = this.spec.goals, out = [];
    if (g.score) out.push({ kind: 'score', need: g.score, left: Math.max(0, g.score - this.score) });
    if (g.collect) Object.entries(g.collect).forEach(([t, need]) => out.push({ kind: 'collect', type: +t, need, left: Math.max(0, need - (this.collected[t] || 0)) }));
    if (g.jelly) out.push({ kind: 'jelly', left: this.jellyLeft });
    if (g.crates) out.push({ kind: 'crates', left: this.cratesLeft });
    if (g.ice) out.push({ kind: 'ice', left: this.iceLeft });
    if (g.nuts) out.push({ kind: 'nuts', need: g.nuts, left: Math.max(0, g.nuts - this.nuts.done) });
    return out;
  };
  G.won = function () { return this.goalStatus().every((g) => g.left <= 0); };
  G.stars = function () { const s = this.spec.stars; return this.won() ? (this.score >= s[2] ? 3 : this.score >= s[1] ? 2 : 1) : 0; };

  // ---------------------------------------------------------------------------
  // Matching
  // ---------------------------------------------------------------------------
  const matchable = (p) => p && p.kind === 'gem' && p.type >= 0;
  const swappable = (p) => p && (p.kind === 'gem' || p.kind === 'nut') && !p.ice;
  G.findMatches = function (swapCells) {
    const g = this.grid, runs = [], squares = [];
    for (let r = 0; r < N; r++) { let c = 0; while (c < N) { const p = g[r][c]; let e = c + 1; if (matchable(p)) { while (e < N && matchable(g[r][e]) && g[r][e].type === p.type) e++; if (e - c >= 3) runs.push({ dir: 'h', type: p.type, cells: Array.from({ length: e - c }, (_, i) => [r, c + i]) }); } c = e; } }
    for (let c = 0; c < N; c++) { let r = 0; while (r < N) { const p = g[r][c]; let e = r + 1; if (matchable(p)) { while (e < N && matchable(g[e][c]) && g[e][c].type === p.type) e++; if (e - r >= 3) runs.push({ dir: 'v', type: p.type, cells: Array.from({ length: e - r }, (_, i) => [r + i, c]) }); } r = e; } }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) {
      const p = g[r][c]; if (!matchable(p)) continue;
      if ([g[r][c + 1], g[r + 1][c], g[r + 1][c + 1]].every((q) => matchable(q) && q.type === p.type)) squares.push({ type: p.type, cells: [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]] });
    }
    const cells = new Set();
    runs.forEach((m) => m.cells.forEach(([r, c]) => cells.add(key(r, c))));
    squares.forEach((m) => m.cells.forEach(([r, c]) => cells.add(key(r, c))));
    // Group touching matched cells of the same colour into shapes.
    const parent = new Map(); const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    cells.forEach((k) => parent.set(k, k));
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent.set(a, b); };
    [...runs, ...squares].forEach((m) => { const k0 = key(m.cells[0][0], m.cells[0][1]); m.cells.forEach(([r, c]) => union(k0, key(r, c))); });
    const groups = new Map();
    const add = (m, isSquare) => { const root = find(key(m.cells[0][0], m.cells[0][1])); if (!groups.has(root)) groups.set(root, { runs: [], squares: [], cells: new Set() }); const gr = groups.get(root); (isSquare ? gr.squares : gr.runs).push(m); m.cells.forEach(([r, c]) => gr.cells.add(key(r, c))); };
    runs.forEach((m) => add(m, false)); squares.forEach((m) => add(m, true));
    const creates = [];
    groups.forEach((gr) => {
      const maxRun = gr.runs.reduce((a, m) => Math.max(a, m.cells.length), 0);
      const hasH = gr.runs.some((m) => m.dir === 'h'), hasV = gr.runs.some((m) => m.dir === 'v');
      let special = null;
      if (maxRun >= 5) special = 'color';
      else if (hasH && hasV) special = 'bomb';
      else if (maxRun === 4) special = gr.runs.find((m) => m.cells.length === 4).dir === 'h' ? 'col' : 'row';
      else if (gr.squares.length) special = 'fish';
      if (!special) return;
      let pos = null;
      if (swapCells) pos = swapCells.find(([r, c]) => gr.cells.has(key(r, c)));
      if (!pos && special === 'bomb') { const counts = new Map(); gr.runs.forEach((m) => m.cells.forEach(([r, c]) => counts.set(key(r, c), (counts.get(key(r, c)) || 0) + 1))); for (const [k, v] of counts) if (v > 1) { pos = [Math.floor(k / N), k % N]; break; } }
      if (!pos) { const src = gr.runs.length ? gr.runs.reduce((a, m) => (m.cells.length > a.cells.length ? m : a)) : gr.squares[0]; pos = src.cells[Math.floor((src.cells.length - 1) / 2)]; }
      const t = this.grid[pos[0]][pos[1]].type;
      creates.push({ r: pos[0], c: pos[1], type: special === 'color' ? -1 : t, special });
    });
    return { cells, creates };
  };

  G.findMove = function () {
    const moves = this.allMoves(true);
    return moves.length ? moves[0] : null;
  };
  G.allMoves = function (firstOnly) {
    const out = [], g = this.grid;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc; if (!inb(r2, c2)) continue;
      const a = g[r][c], b = g[r2][c2];
      if (!swappable(a) || !swappable(b)) continue;
      let ok = false;
      if ((a.special && b.special) || a.special === 'color' || b.special === 'color') ok = a.kind === 'gem' && b.kind === 'gem';
      if (!ok) { this.swapCells([r, c], [r2, c2]); ok = this.matchAt([r, c]) || this.matchAt([r2, c2]); this.swapCells([r, c], [r2, c2]); }
      if (ok) { out.push([[r, c], [r2, c2]]); if (firstOnly) return out; }
    }
    return out;
  };
  // Quick local check: does the gem at p form a line of 3 or a 2x2 square?
  G.matchAt = function ([r, c]) {
    const p = this.grid[r][c]; if (!matchable(p)) return false;
    const same = (rr, cc) => inb(rr, cc) && matchable(this.grid[rr][cc]) && this.grid[rr][cc].type === p.type;
    let h = 1, v = 1;
    for (let i = c - 1; same(r, i); i--) h++; for (let i = c + 1; same(r, i); i++) h++;
    for (let i = r - 1; same(i, c); i--) v++; for (let i = r + 1; same(i, c); i++) v++;
    if (h >= 3 || v >= 3) return true;
    for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) { const r0 = r + dr, c0 = c + dc; if (same(r0, c0) && same(r0, c0 + 1) && same(r0 + 1, c0) && same(r0 + 1, c0 + 1)) return true; }
    return false;
  };
  G.swapCells = function (a, b) { const t = this.grid[a[0]][a[1]]; this.grid[a[0]][a[1]] = this.grid[b[0]][b[1]]; this.grid[b[0]][b[1]] = t; };

  // ---------------------------------------------------------------------------
  // Clearing, specials and chain reactions
  // ---------------------------------------------------------------------------
  G.newPhase = function () { return { cleared: [], effects: [], hits: [], created: [], collected: [], cascade: this.cascade, gain: 0 }; };

  // Pick where a fish flies: things that still count toward the goals first.
  G.fishTarget = function (avoid) {
    const goals = this.spec.goals, cand = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (avoid.has(key(r, c))) continue;
      const p = this.grid[r][c]; let w = 1;
      if (goals.jelly && this.jelly[r][c]) w += 6 * this.jelly[r][c];
      if (p && p.kind === 'crate') w += goals.crates ? 8 : 3;
      if (p && p.ice) w += goals.ice ? 8 : 3;
      if (goals.collect && p && p.kind === 'gem' && goals.collect[p.type] && (this.collected[p.type] || 0) < goals.collect[p.type]) w += 4;
      if (goals.nuts && p && p.kind === 'nut') { if (r + 1 < N && this.grid[r + 1][c] && this.grid[r + 1][c].kind !== 'nut') { cand.push({ r: r + 1, c, w: w + 5 }); } continue; }
      if (p && p.kind === 'nut') continue;
      cand.push({ r, c, w });
    }
    if (!cand.length) return null;
    const max = Math.max(...cand.map((x) => x.w)), best = cand.filter((x) => x.w >= max - 1);
    return best[Math.floor(this.rnd() * best.length)];
  };

  // Clear a set of cells, set off any specials inside it (and in turn theirs), apply
  // hits to jelly, ice and crates, then place newly made specials.
  G.blast = function (phase, startCells, opts) {
    opts = opts || {};
    const set = new Set(), queue = [], done = new Set();
    const creates = (opts.creates || []).filter((cr) => { const p = this.grid[cr.r][cr.c]; return !(p && p.special); });
    const createKeys = new Set(creates.map((cr) => key(cr.r, cr.c)));
    const addCell = (r, c) => { if (!inb(r, c)) return; const k = key(r, c); if (!set.has(k)) { set.add(k); queue.push(k); } };
    startCells.forEach((k) => addCell(Math.floor(k / N), k % N));
    const effectFor = (p, r, c) => {
      const sp = p.special;
      if (sp === 'row') { phase.effects.push({ kind: 'row', r, c }); for (let i = 0; i < N; i++) addCell(r, i); }
      else if (sp === 'col') { phase.effects.push({ kind: 'col', r, c }); for (let i = 0; i < N; i++) addCell(i, c); }
      else if (sp === 'bomb') { phase.effects.push({ kind: 'bomb', r, c, radius: 1 }); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) addCell(r + dr, c + dc); }
      else if (sp === 'fish') {
        const t = this.fishTarget(set);
        if (t) { phase.effects.push({ kind: 'fish', r, c, to: [t.r, t.c] }); addCell(t.r, t.c); if (p.carry) this.carryAt(phase, p.carry, t.r, t.c, addCell); }
      } else if (sp === 'color') {
        const counts = {}; for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) { const q = this.grid[rr][cc]; if (matchable(q)) counts[q.type] = (counts[q.type] || 0) + 1; }
        const t = +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
        phase.effects.push({ kind: 'color', r, c, type: t, cells: [] });
        for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) { const q = this.grid[rr][cc]; if (matchable(q) && q.type === t) { addCell(rr, cc); phase.effects[phase.effects.length - 1].cells.push([rr, cc]); } }
      }
    };
    while (queue.length) {
      const k = queue.shift(); if (done.has(k)) continue; done.add(k);
      const r = Math.floor(k / N), c = k % N, p = this.grid[r][c];
      if (!p || p.ice || p.kind !== 'gem' || !p.special || createKeys.has(k) || opts.skip === k) continue;
      this.score += 60;
      effectFor(p, r, c);
    }
    // Crates next to a normal match get hit too.
    const crateHit = new Set();
    if (opts.matched) opts.matched.forEach((k) => { const r = Math.floor(k / N), c = k % N; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && this.grid[rr][cc] && this.grid[rr][cc].kind === 'crate') crateHit.add(key(rr, cc)); }); });
    set.forEach((k) => { const r = Math.floor(k / N), c = k % N; if (this.grid[r][c] && this.grid[r][c].kind === 'crate') crateHit.add(k); });
    const mult = Math.min(this.cascade, 6);
    let gain = 0;
    crateHit.forEach((k) => {
      const r = Math.floor(k / N), c = k % N, p = this.grid[r][c];
      p.hp--; gain += 40; phase.hits.push({ r, c, kind: 'crate', left: p.hp });
      if (p.hp <= 0) { phase.cleared.push({ id: p.id, r, c, type: -2, kind: 'crate' }); this.grid[r][c] = null; }
    });
    set.forEach((k) => {
      const r = Math.floor(k / N), c = k % N, p = this.grid[r][c];
      if (this.jelly[r][c] > 0 && (!p || p.kind !== 'crate' || crateHit.has(k))) { this.jelly[r][c]--; gain += 40; phase.hits.push({ r, c, kind: 'jelly', left: this.jelly[r][c] }); }
      if (!p || p.kind === 'crate' || p.kind === 'nut') return;
      if (p.ice) { p.ice--; gain += 40; phase.hits.push({ r, c, kind: 'ice', left: p.ice }); return; }
      if (createKeys.has(k)) return;
      gain += 20 * Math.max(1, mult);
      if (p.type >= 0) this.collected[p.type] = (this.collected[p.type] || 0) + 1;
      phase.cleared.push({ id: p.id, r, c, type: p.type, special: p.special });
      this.grid[r][c] = null;
    });
    creates.forEach((cr) => {
      const old = this.grid[cr.r][cr.c];
      if (old && old.ice) return;
      if (old) { if (old.type >= 0) this.collected[old.type] = (this.collected[old.type] || 0) + 1; phase.cleared.push({ id: old.id, r: cr.r, c: cr.c, type: old.type, special: old.special, merged: true }); }
      const p = this.piece('gem', cr.type, { special: cr.special });
      this.grid[cr.r][cr.c] = p; gain += 60;
      phase.created.push({ id: p.id, r: cr.r, c: cr.c });
    });
    this.score += gain; phase.gain += gain;
  };
  // A fish that carries a line or bomb sets it off where it lands.
  G.carryAt = function (phase, carry, r, c, addCell) {
    if (carry === 'row' || carry === 'col') { const dir = carry; phase.effects.push({ kind: dir, r, c }); for (let i = 0; i < N; i++) dir === 'row' ? addCell(r, i) : addCell(i, c); }
    if (carry === 'bomb') { phase.effects.push({ kind: 'bomb', r, c, radius: 1 }); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) addCell(r + dr, c + dc); }
  };

  G.gravity = function (phase) {
    for (let c = 0; c < N; c++) {
      let write = N - 1;
      for (let r = N - 1; r >= 0; r--) { const p = this.grid[r][c]; if (p) { this.grid[r][c] = null; this.grid[write][c] = p; write--; } }
      for (let r = write; r >= 0; r--) {
        let p;
        const nutsOnBoard = this.countKind('nut');
        if (this.nuts.spawned < this.nuts.total && nutsOnBoard < 2 && this.rnd() < 0.25) { p = this.piece('nut', -3); this.nuts.spawned++; }
        else p = this.piece('gem', this.randType());
        this.grid[r][c] = p;
        phase.spawned = phase.spawned || []; phase.spawned.push({ id: p.id, c, r, from: r - (write + 1) });
      }
    }
  };
  G.countKind = function (kind) { let n = 0; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c] && this.grid[r][c].kind === kind) n++; return n; };
  G.collectNuts = function (phase) {
    let any = false;
    for (let c = 0; c < N; c++) { const p = this.grid[N - 1][c]; if (p && p.kind === 'nut') { phase.collected.push({ id: p.id, r: N - 1, c }); this.grid[N - 1][c] = null; this.nuts.done++; this.score += 1000; phase.gain += 1000; any = true; } }
    return any;
  };

  G.snapshot = function () {
    return {
      grid: this.grid.map((row) => row.map((p) => (p ? { id: p.id, kind: p.kind, type: p.type, special: p.special, ice: p.ice, hp: p.hp } : null))),
      jelly: this.jelly.map((row) => row.slice()),
      score: this.score, moves: this.moves, goals: this.goalStatus()
    };
  };
  // After the first clear, keep dropping and matching until the board is still.
  G.settle = function (phases, first) {
    let phase = first;
    for (let guard = 0; guard < 60; guard++) {
      this.gravity(phase);
      while (this.collectNuts(phase)) this.gravity(phase);
      this.recount(); phase.snap = this.snapshot(); phases.push(phase);
      const m = this.findMatches(null);
      if (!m.cells.size) break;
      this.cascade++; phase = this.newPhase();
      this.blast(phase, m.cells, { matched: m.cells, creates: m.creates });
    }
    if (!this.won() && !this.findMove()) { this.shuffle(); const p = this.newPhase(); p.shuffle = true; this.recount(); p.snap = this.snapshot(); phases.push(p); }
    return phases;
  };

  // ---------------------------------------------------------------------------
  // Player actions. Each returns { ok, phases } for the renderer to animate.
  // ---------------------------------------------------------------------------
  G.swap = function (a, b, free) {
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return { ok: false };
    const pa = this.grid[a[0]][a[1]], pb = this.grid[b[0]][b[1]];
    if (!swappable(pa) || !swappable(pb)) return { ok: false, reason: (pa && pa.ice) || (pb && pb.ice) ? 'ice' : 'block' };
    if (this.moves <= 0 && !free) return { ok: false };
    this.cascade = 1;
    const phases = [];
    const bothSpecial = pa.kind === 'gem' && pb.kind === 'gem' && pa.special && pb.special;
    const colorSwap = pa.kind === 'gem' && pb.kind === 'gem' && (pa.special === 'color' || pb.special === 'color');
    if (bothSpecial || colorSwap) {
      this.swapCells(a, b);
      if (!free) this.moves--;
      const phase = this.newPhase(); phase.swap = [a, b];
      this.combo(phase, pa, pb, b, a);
      return { ok: true, phases: this.settle(phases, phase) };
    }
    this.swapCells(a, b);
    const m = this.findMatches([a, b]);
    if (!m.cells.size) {
      if (free) { const phase = this.newPhase(); phase.swap = [a, b]; this.recount(); phase.snap = this.snapshot(); phases.push(phase); if (!this.findMove()) this.settle(phases, this.newPhase()); return { ok: true, phases }; }
      this.swapCells(a, b); return { ok: false, reason: 'nomatch' };
    }
    if (!free) this.moves--;
    const phase = this.newPhase(); phase.swap = [a, b];
    this.blast(phase, m.cells, { matched: m.cells, creates: m.creates });
    return { ok: true, phases: this.settle(phases, phase) };
  };

  // Two specials swapped together (pa moved to `at`).
  G.combo = function (phase, pa, pb, at, from) {
    const [r, c] = at, cells = new Set();
    const A = pa.special, B = pb.special, has = (s) => A === s || B === s;
    const lines = (s) => s === 'row' || s === 'col';
    // Remove both pieces first so they don't fire twice.
    const clearPiece = (pos) => { const p = this.grid[pos[0]][pos[1]]; if (p) { phase.cleared.push({ id: p.id, r: pos[0], c: pos[1], type: p.type, special: p.special }); if (p.type >= 0) this.collected[p.type] = (this.collected[p.type] || 0) + 1; this.grid[pos[0]][pos[1]] = null; } };
    if (A === 'color' && B === 'color') {
      phase.effects.push({ kind: 'mega', r, c }); phase.banner = 'MEGA BLAST!';
      clearPiece(at); clearPiece(from);
      for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) cells.add(key(rr, cc));
      this.score += 2000; phase.gain += 2000;
    } else if (has('color')) {
      const other = A === 'color' ? pb : pa, t = other.type;
      clearPiece(at); clearPiece(from);
      const eff = { kind: 'color', r, c, type: t, cells: [] }; phase.effects.push(eff);
      for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) {
        const q = this.grid[rr][cc];
        if (!matchable(q) || q.type !== t || q.ice) continue;
        if (other.special && other.special !== 'color') q.special = lines(other.special) ? (this.rnd() < 0.5 ? 'row' : 'col') : other.special;
        cells.add(key(rr, cc)); eff.cells.push([rr, cc]);
      }
      phase.banner = other.special ? 'Rainbow Power!' : 'Rainbow!';
      this.score += 500; phase.gain += 500;
    } else {
      clearPiece(at); clearPiece(from);
      const addRow = (rr) => { if (rr >= 0 && rr < N) { phase.effects.push({ kind: 'row', r: rr, c }); for (let i = 0; i < N; i++) cells.add(key(rr, i)); } };
      const addCol = (cc) => { if (cc >= 0 && cc < N) { phase.effects.push({ kind: 'col', r, c: cc }); for (let i = 0; i < N; i++) cells.add(key(i, cc)); } };
      const area = (rad) => { phase.effects.push({ kind: 'bomb', r, c, radius: rad }); for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) if (inb(r + dr, c + dc)) cells.add(key(r + dr, c + dc)); };
      if (lines(A) && lines(B)) { addRow(r); addCol(c); phase.banner = 'Cross Blast!'; }
      else if ((lines(A) && B === 'bomb') || (A === 'bomb' && lines(B))) { addRow(r - 1); addRow(r); addRow(r + 1); addCol(c - 1); addCol(c); addCol(c + 1); phase.banner = 'Giant Cross!'; }
      else if (A === 'bomb' && B === 'bomb') { area(2); phase.banner = 'Mega Bomb!'; }
      else if (has('fish')) {
        const other = A === 'fish' ? B : A;
        const n = other === 'fish' ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const t = this.fishTarget(cells);
          if (!t) break;
          phase.effects.push({ kind: 'fish', r, c, to: [t.r, t.c] });
          cells.add(key(t.r, t.c));
          if (other !== 'fish') this.carryAt(phase, other, t.r, t.c, (rr, cc) => { if (inb(rr, cc)) cells.add(key(rr, cc)); });
        }
        phase.banner = other === 'fish' ? 'Fish Party!' : 'Smart Fish!';
      }
      this.score += 300; phase.gain += 300;
    }
    this.blast(phase, cells, {});
  };

  G.hammer = function (p) {
    const piece = this.grid[p[0]][p[1]];
    if (!piece) return { ok: false };
    this.cascade = 1; const phase = this.newPhase(); phase.effects.push({ kind: 'hammer', r: p[0], c: p[1] });
    if (piece.kind === 'nut') return { ok: false, reason: 'nut' };
    if (piece.ice) piece.ice = 1; // hammer breaks ice in one hit
    if (piece.kind === 'crate') piece.hp = 1;
    this.blast(phase, new Set([key(p[0], p[1])]), {});
    return { ok: true, phases: this.settle([], phase) };
  };
  G.shuffle = function () {
    const spots = [], pieces = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const p = this.grid[r][c]; if (p && p.kind === 'gem' && !p.ice) { spots.push([r, c]); pieces.push(p); } }
    for (let tries = 0; tries < 300; tries++) {
      for (let i = pieces.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
      spots.forEach(([r, c], i) => { this.grid[r][c] = pieces[i]; });
      if (!this.findMatches(null).cells.size && this.findMove()) return;
    }
    // Last resort: repaint plain gems until a move exists.
    for (let tries = 0; tries < 200 && !this.findMove(); tries++) spots.forEach(([r, c]) => { const p = this.grid[r][c]; if (!p.special) { let t, g = 0; do { t = this.randType(); g++; } while (g < 20 && this.wouldMatch(r, c, t)); p.type = t; } });
  };
  G.addSpecialRandom = function (special) {
    const spots = [];
    for (let r = 1; r < N; r++) for (let c = 0; c < N; c++) { const p = this.grid[r][c]; if (p && p.kind === 'gem' && !p.special && !p.ice) spots.push(p); }
    if (!spots.length) return null;
    const p = spots[Math.floor(this.rnd() * spots.length)];
    p.special = special === 'line' ? (this.rnd() < 0.5 ? 'row' : 'col') : special;
    if (special === 'color') p.type = -1;
    return p;
  };
  // Leftover moves become line gems that go off, then every special on the board fires.
  G.bonusBlast = function (maxTurns) {
    const phases = [];
    let turns = Math.min(this.moves, maxTurns || 12);
    while (turns-- > 0) {
      const p = this.addSpecialRandom('line'); this.moves--;
      if (!p) break;
      this.cascade = 1; const phase = this.newPhase(); phase.bonus = true;
      let pos = null; for (let r = 0; r < N && !pos; r++) for (let c = 0; c < N; c++) if (this.grid[r][c] === p) { pos = [r, c]; break; }
      this.score += 300; phase.gain += 300;
      this.blast(phase, new Set([key(pos[0], pos[1])]), {});
      this.settle(phases, phase);
    }
    for (let guard = 0; guard < 10; guard++) {
      const sp = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const p = this.grid[r][c]; if (p && p.special && !p.ice) sp.push(key(r, c)); }
      if (!sp.length) break;
      this.cascade = 1; const phase = this.newPhase(); phase.bonus = true;
      this.blast(phase, new Set(sp), {});
      this.settle(phases, phase);
    }
    if (this.moves > 0) { this.score += this.moves * 250; this.moves = 0; }
    return phases;
  };

  // ---------------------------------------------------------------------------
  // Simple player used by the level balancer (and the in-game hint).
  // ---------------------------------------------------------------------------
  G.clone = function () {
    const g = Object.create(Game.prototype);
    Object.assign(g, this);
    g.grid = this.grid.map((row) => row.map((p) => (p ? Object.assign({}, p) : null)));
    g.jelly = this.jelly.map((row) => row.slice());
    g.collected = Object.assign({}, this.collected);
    g.nuts = Object.assign({}, this.nuts);
    const seed = (this.rnd() * 4294967296) >>> 0; g.rnd = RNG(seed);
    return g;
  };
  G.progressValue = function () {
    let v = this.score * 0.02;
    this.goalStatus().forEach((s) => {
      if (s.kind === 'score') v += Math.min(s.need, s.need - s.left) * 0.05;
      else if (s.kind === 'collect') v += (s.need - s.left) * 40;
      else if (s.kind === 'nuts') v += (s.need - s.left) * 400;
      else v -= s.left * 50;
    });
    if (this.goalStatus().some((s) => s.kind === 'nuts')) {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c] && this.grid[r][c].kind === 'nut') v += r * 25;
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const p = this.grid[r][c]; if (p && p.special) v += p.special === 'color' ? 120 : 45; }
    return v;
  };
  G.bestMove = function () {
    const moves = this.allMoves(false);
    if (!moves.length) return null;
    const base = this.progressValue();
    let best = null, bestV = -Infinity;
    for (const m of moves) {
      const g = this.clone();
      const res = g.swap(m[0], m[1]);
      if (!res.ok) continue;
      const v = g.progressValue() - base + (g.won() ? 1e6 : 0) + this.rnd() * 2;
      if (v > bestV) { bestV = v; best = m; }
    }
    return best || moves[0];
  };

  const api = { N, RNG, Game, levelSpec, setMoves: (t) => { MOVES = t; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GemsCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
