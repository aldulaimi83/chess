// Youooo Chess engine: legal move generation, notation and an alpha-beta AI.
// Used by chess.html directly and as a Web Worker (for the AI search).
(function (root) {
  'use strict';
  const FILES = 'abcdefgh';
  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  // Piece-square tables (white's view, index 0 = a8).
  const PST = {
    P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    KE: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };
  const KNIGHT = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  const KINGD = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  const DIAG = [[-1,-1],[-1,1],[1,-1],[1,1]], ORTH = [[-1,0],[1,0],[0,-1],[0,1]];

  const isWhite = p => p && p === p.toUpperCase();
  const colorOf = p => p ? (isWhite(p) ? 'w' : 'b') : null;
  const sq = (r, c) => r * 8 + c;
  const name = i => FILES[i % 8] + (8 - Math.floor(i / 8));

  function initial() {
    const b = new Array(64).fill(null), back = 'RNBQKBNR';
    for (let c = 0; c < 8; c++) { b[c] = back[c].toLowerCase(); b[8 + c] = 'p'; b[48 + c] = 'P'; b[56 + c] = back[c]; }
    return { b, turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0, full: 1 };
  }
  const clone = s => ({ b: s.b.slice(), turn: s.turn, castle: { ...s.castle }, ep: s.ep, half: s.half, full: s.full });

  function attacked(s, i, by) {
    const r = Math.floor(i / 8), c = i % 8, b = s.b;
    const pawnDir = by === 'w' ? 1 : -1;               // white pawns attack upward (from higher rows)
    for (const dc of [-1, 1]) { const rr = r + pawnDir, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[sq(rr, cc)]; if (p === (by === 'w' ? 'P' : 'p')) return true; } }
    for (const [dr, dc] of KNIGHT) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[sq(rr, cc)] === (by === 'w' ? 'N' : 'n')) return true; }
    for (const [dr, dc] of KINGD) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[sq(rr, cc)] === (by === 'w' ? 'K' : 'k')) return true; }
    const slide = (dirs, kinds) => { for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[sq(rr, cc)]; if (p) { if (colorOf(p) === by && kinds.includes(p.toUpperCase())) return true; break; } rr += dr; cc += dc; } } return false; };
    return slide(DIAG, 'BQ') || slide(ORTH, 'RQ');
  }
  const kingSq = (s, col) => s.b.indexOf(col === 'w' ? 'K' : 'k');
  const inCheck = (s, col) => attacked(s, kingSq(s, col), col === 'w' ? 'b' : 'w');

  function pseudo(s, capturesOnly) {
    const out = [], b = s.b, me = s.turn, them = me === 'w' ? 'b' : 'w';
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p || colorOf(p) !== me) continue;
      const r = Math.floor(i / 8), c = i % 8, t = p.toUpperCase();
      const push = (to, extra) => { const cap = b[to]; if (capturesOnly && !cap && !(extra && (extra.flag === 'ep' || extra.promo))) return; out.push({ from: i, to, piece: p, capture: cap, ...extra }); };
      if (t === 'P') {
        const dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
        const one = sq(r + dir, c);
        if (r + dir >= 0 && r + dir < 8 && !b[one]) {
          if (r + dir === last) ['Q', 'R', 'B', 'N'].forEach(pr => push(one, { promo: pr }));
          else if (!capturesOnly) { push(one); if (r === start && !b[sq(r + 2 * dir, c)]) push(sq(r + 2 * dir, c), { flag: 'double' }); }
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc, rr = r + dir; if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue;
          const to = sq(rr, cc);
          if (b[to] && colorOf(b[to]) === them) { if (rr === last) ['Q', 'R', 'B', 'N'].forEach(pr => push(to, { promo: pr })); else push(to); }
          else if (to === s.ep) out.push({ from: i, to, piece: p, capture: me === 'w' ? 'p' : 'P', flag: 'ep' });
        }
      } else if (t === 'N' || t === 'K') {
        for (const [dr, dc] of (t === 'N' ? KNIGHT : KINGD)) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const to = sq(rr, cc); if (!b[to] || colorOf(b[to]) === them) push(to); }
        if (t === 'K' && !capturesOnly) {
          const home = me === 'w' ? 60 : 4, K = me === 'w' ? 'K' : 'k', Q = me === 'w' ? 'Q' : 'q';
          if (i === home && !attacked(s, home, them)) {
            if (s.castle[K] && !b[home + 1] && !b[home + 2] && b[home + 3] === (me === 'w' ? 'R' : 'r') && !attacked(s, home + 1, them) && !attacked(s, home + 2, them)) out.push({ from: i, to: home + 2, piece: p, capture: null, flag: 'castleK' });
            if (s.castle[Q] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === (me === 'w' ? 'R' : 'r') && !attacked(s, home - 1, them) && !attacked(s, home - 2, them)) out.push({ from: i, to: home - 2, piece: p, capture: null, flag: 'castleQ' });
          }
        }
      } else {
        const dirs = t === 'B' ? DIAG : t === 'R' ? ORTH : DIAG.concat(ORTH);
        for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const to = sq(rr, cc); if (b[to]) { if (colorOf(b[to]) === them) push(to); break; } push(to); rr += dr; cc += dc; } }
      }
    }
    return out;
  }

  function make(s, m) {
    const n = clone(s), b = n.b, me = s.turn;
    b[m.to] = m.promo ? (me === 'w' ? m.promo : m.promo.toLowerCase()) : m.piece; b[m.from] = null;
    if (m.flag === 'ep') b[m.to + (me === 'w' ? 8 : -8)] = null;
    if (m.flag === 'castleK') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
    if (m.flag === 'castleQ') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
    n.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
    if (m.piece === 'K') { n.castle.K = n.castle.Q = false; } if (m.piece === 'k') { n.castle.k = n.castle.q = false; }
    [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(([corner, right]) => { if (m.from === corner || m.to === corner) n.castle[right] = false; });
    n.half = (m.piece.toUpperCase() === 'P' || m.capture) ? 0 : s.half + 1;
    if (me === 'b') n.full++;
    n.turn = me === 'w' ? 'b' : 'w';
    return n;
  }
  function legal(s, capturesOnly) { return pseudo(s, capturesOnly).filter(m => !inCheck(make(s, m), s.turn)); }

  function san(s, m) {
    if (m.flag === 'castleK') return 'O-O' + suffix(s, m);
    if (m.flag === 'castleQ') return 'O-O-O' + suffix(s, m);
    const t = m.piece.toUpperCase(); let out = '';
    if (t === 'P') { if (m.capture) out += FILES[m.from % 8] + 'x'; out += name(m.to); if (m.promo) out += '=' + m.promo; }
    else {
      out += t;
      const others = legal(s).filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      if (others.length) {
        const sameFile = others.some(o => o.from % 8 === m.from % 8), sameRank = others.some(o => Math.floor(o.from / 8) === Math.floor(m.from / 8));
        out += !sameFile ? FILES[m.from % 8] : !sameRank ? (8 - Math.floor(m.from / 8)) : name(m.from);
      }
      if (m.capture) out += 'x'; out += name(m.to);
    }
    return out + suffix(s, m);
  }
  function suffix(s, m) { const n = make(s, m); if (!inCheck(n, n.turn)) return ''; return legal(n).length ? '+' : '#'; }

  const posKey = s => s.b.map(p => p || '.').join('') + s.turn + (s.castle.K ? 'K' : '') + (s.castle.Q ? 'Q' : '') + (s.castle.k ? 'k' : '') + (s.castle.q ? 'q' : '') + s.ep;

  function insufficient(s) {
    const pcs = s.b.filter(p => p && p.toUpperCase() !== 'K');
    if (!pcs.length) return true;
    if (pcs.length === 1 && 'NB'.includes(pcs[0].toUpperCase())) return true;
    return false;
  }
  // status: {over, result:'1-0'|'0-1'|'1/2-1/2', reason}
  function status(s, history) {
    const moves = legal(s);
    if (!moves.length) return inCheck(s, s.turn) ? { over: true, result: s.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate' } : { over: true, result: '1/2-1/2', reason: 'stalemate' };
    if (insufficient(s)) return { over: true, result: '1/2-1/2', reason: 'insufficient material' };
    if (s.half >= 100) return { over: true, result: '1/2-1/2', reason: '50-move rule' };
    if (history) { const k = posKey(s); if (history.filter(h => h === k).length >= 3) return { over: true, result: '1/2-1/2', reason: 'threefold repetition' }; }
    return { over: false };
  }

  // ---------- Evaluation & search ----------
  function evaluate(s) {
    let score = 0, minor = 0;
    for (let i = 0; i < 64; i++) { const p = s.b[i]; if (p && 'QRBN'.includes(p.toUpperCase())) minor += VAL[p.toUpperCase()]; }
    const endgame = minor <= 1600;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue;
      const t = p.toUpperCase(), w = isWhite(p), idx = w ? i : (7 - Math.floor(i / 8)) * 8 + (i % 8);
      const table = t === 'K' && endgame ? PST.KE : PST[t];
      const v = VAL[t] + table[idx];
      score += w ? v : -v;
    }
    return s.turn === 'w' ? score : -score;
  }
  const MATE = 100000;
  function order(ms) { return ms.sort((a, b) => ((b.capture ? VAL[b.capture.toUpperCase()] * 10 - VAL[b.piece.toUpperCase()] : 0) + (b.promo ? 800 : 0)) - ((a.capture ? VAL[a.capture.toUpperCase()] * 10 - VAL[a.piece.toUpperCase()] : 0) + (a.promo ? 800 : 0))); }

  function search(s, opts) {
    const deadline = Date.now() + (opts.timeMs || 800), maxDepth = opts.maxDepth || 4;
    let nodes = 0, stop = false;
    function quiesce(st, alpha, beta, qd) {
      if ((++nodes & 1023) === 0 && Date.now() > deadline) stop = true;
      const stand = evaluate(st);
      if (stand >= beta) return beta; if (stand > alpha) alpha = stand;
      if (qd > 6) return alpha;
      for (const m of order(legal(st, true))) { const v = -quiesce(make(st, m), -beta, -alpha, qd + 1); if (stop) return alpha; if (v >= beta) return beta; if (v > alpha) alpha = v; }
      return alpha;
    }
    function negamax(st, depth, alpha, beta, ply) {
      if ((++nodes & 1023) === 0 && Date.now() > deadline) stop = true;
      const ms = legal(st);
      if (!ms.length) return inCheck(st, st.turn) ? -MATE + ply : 0;
      if (st.half >= 100) return 0;
      if (depth <= 0) return quiesce(st, alpha, beta, 0);
      let best = -Infinity;
      for (const m of order(ms)) {
        const v = -negamax(make(st, m), depth - 1, -beta, -alpha, ply + 1);
        if (stop) return best === -Infinity ? 0 : best;
        if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
      }
      return best;
    }
    let rootMoves = order(legal(s)), bestMove = rootMoves[0], scored = [];
    for (let d = 1; d <= maxDepth; d++) {
      const results = [];
      let alpha = -Infinity;
      for (const m of rootMoves) {
        const v = opts.noise ? -negamax(make(s, m), d - 1, -Infinity, Infinity, 1) : -negamax(make(s, m), d - 1, -Infinity, -alpha, 1);
        if (stop) break;
        results.push({ m, v }); if (v > alpha) alpha = v;
      }
      if (stop && results.length < rootMoves.length) break;
      results.sort((a, b) => b.v - a.v);
      scored = results; bestMove = results[0].m;
      rootMoves = results.map(x => x.m);
      if (Math.abs(results[0].v) > MATE - 100) break;
    }
    // Easy levels: pick randomly among near-best moves
    if (opts.noise && scored.length > 1) {
      const top = scored[0].v, pool = scored.filter(x => x.v >= top - opts.noise);
      bestMove = pool[Math.floor(Math.random() * pool.length)].m;
    }
    return { move: bestMove, nodes };
  }

  const api = { initial, clone, legal, make, san, status, inCheck, posKey, search, name, colorOf, evaluate };
  root.ChessEngine = api;

  // Worker mode
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = e => { const { state, opts, id } = e.data; const res = search(state, opts); root.postMessage({ id, move: res.move, nodes: res.nodes }); };
  }
})(typeof self !== 'undefined' ? self : this);
