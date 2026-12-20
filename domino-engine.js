// Domino rules, no DOM. A game is fully described by (seed, config, list of moves).
// Moves: "tile:L" / "tile:R" to play, "N" for next hand (or a new match once one is won).
(function (root) {
  'use strict';
  const TILES = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) TILES.push([a, b]);
  const pips = (t) => TILES[t][0] + TILES[t][1], isDouble = (t) => TILES[t][0] === TILES[t][1];
  function rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function create(seed, cfg) { // cfg: { n, teams, target }
    const n = cfg.n, teams = !!cfg.teams && n === 4, sides = teams ? 2 : n;
    const side = (s) => (teams ? s % 2 : s);
    const g = { n, teams, sides, side, target: cfg.target, scores: Array(sides).fill(0), hand: 0, phase: 'play', events: [], starter: -1, step: 0 };
    function deal() {
      const r = rng((seed + g.hand * 7919) | 0), d = TILES.map((_, i) => i);
      for (let i = 27; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      g.hands = Array.from({ length: n }, () => d.splice(0, 7)); g.pile = d; g.chain = []; g.ends = null; g.must = null; g.lacks = Array.from({ length: n }, () => new Set()); g.phase = 'play'; g.result = null; g.last = null;
      if (g.starter < 0) { // first hand: the highest double opens
        let best = -1, who = 0, tile = 0;
        g.hands.forEach((h, s) => h.forEach((t) => { const v = (isDouble(t) ? 100 : 0) + pips(t) + TILES[t][1] / 10; if (v > best) { best = v; who = s; tile = t; } }));
        g.starter = who; g.must = tile;
      }
      g.turn = g.starter; g.hand++;
    }
    const fits = (t, e) => !g.ends || TILES[t].includes(g.ends[e === 'L' ? 0 : 1]);
    const options = (s, t) => { if (g.phase !== 'play' || g.turn !== s || !g.hands[s].includes(t)) return []; if (!g.ends) return g.must === null || g.must === t ? ['R'] : []; return ['L', 'R'].filter((e) => fits(t, e)); };
    const can = (s) => g.hands[s].some((t) => options(s, t).length);
    function endHand(win, blocked) {
      const left = g.hands.map((h) => h.reduce((a, t) => a + pips(t), 0)); let w = win;
      if (blocked) { // lowest hand wins a blocked game; in teams, the lowest team total
        const tot = Array(sides).fill(0); left.forEach((v, s) => { tot[side(s)] += v; });
        const min = Math.min(...tot), who = tot.map((v, i) => (v === min ? i : -1)).filter((i) => i >= 0);
        if (who.length > 1) w = -1; else { w = -1; left.forEach((v, s) => { if (side(s) === who[0] && (w < 0 || v < left[w])) w = s; }); }
      }
      const pts = w < 0 ? 0 : left.reduce((a, v, s) => a + (side(s) === side(w) ? 0 : v), 0);
      if (w >= 0) { g.scores[side(w)] += pts; g.starter = w; }
      g.result = { win: w, pts, blocked, left }; g.phase = w >= 0 && g.scores[side(w)] >= g.target ? 'match' : 'hand';
    }
    function advance() {
      for (let passes = 0; passes < n;) {
        g.turn = (g.turn + 1) % n; const s = g.turn; let drew = 0;
        while (!can(s) && g.pile.length) { g.hands[s].push(g.pile.pop()); drew++; }
        if (drew) { g.lacks[s].clear(); g.events.push({ s, drew, step: g.step }); }
        if (can(s)) return;
        g.ends.forEach((e) => g.lacks[s].add(e)); g.events.push({ s, pass: true, step: g.step }); passes++;
      }
      endHand(-1, true);
    }
    g.options = options;
    g.apply = (m) => { // returns false for anything illegal, so a stray move can never break a game
      if (m === 'N') { if (g.phase === 'play') return false; if (g.phase === 'match') { g.scores.fill(0); } g.step++; deal(); return true; }
      const [a, e] = String(m).split(':'), t = +a, s = g.turn; if (!options(s, t).includes(e)) return false;
      g.step++; const [x, y] = TILES[t]; g.hands[s].splice(g.hands[s].indexOf(t), 1); g.must = null;
      if (!g.ends) { g.chain.push({ t, a: x, b: y }); g.ends = [x, y]; }
      else if (e === 'R') { const near = g.ends[1], far = x === near ? y : x; g.chain.push({ t, a: near, b: far }); g.ends[1] = far; }
      else { const near = g.ends[0], far = x === near ? y : x; g.chain.unshift({ t, a: far, b: near }); g.ends[0] = far; }
      g.last = t; if (g.first === undefined || g.chain.length === 1) g.first = t;
      if (!g.hands[s].length) endHand(s, false); else advance();
      return true;
    };
    deal(); return g;
  }
  // The computer only uses what a player at that seat can see.
  function bot(g, level) {
    const s = g.turn, all = []; g.hands[s].forEach((t) => g.options(s, t).forEach((e) => all.push([t, e])));
    if (!all.length) return null;
    if (level === 'easy') { const [t, e] = all[Math.floor(Math.random() * all.length)]; return `${t}:${e}`; }
    let best = -1e9, pick = all[0];
    all.forEach(([t, e]) => {
      const [x, y] = TILES[t], rest = g.hands[s].filter((q) => q !== t); let ends = [x, y];
      if (g.ends) { const k = e === 'L' ? 0 : 1, far = x === g.ends[k] ? y : x; ends = [...g.ends]; ends[k] = far; }
      let v = pips(t) * .5 + (isDouble(t) ? 4 : 0) + rest.filter((q) => TILES[q].some((p) => ends.includes(p))).length * 2 + Math.random() * .5;
      const next = (s + 1) % g.n; ends.forEach((p) => { if (g.lacks[next].has(p)) v += 3; if (g.teams && g.lacks[(s + 2) % 4].has(p)) v -= 2; });
      if (v > best) { best = v; pick = [t, e]; }
    });
    return `${pick[0]}:${pick[1]}`;
  }
  const api = { TILES, create, bot, isDouble };
  if (typeof module !== 'undefined') module.exports = api; else root.Domino = api;
})(this);
