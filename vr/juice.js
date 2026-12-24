// Juice Rush VR: the same rules as juice-rush.js, with a blade in each hand at a night-market juice stall.
// Shares XP, level and chosen blade with the normal game. VR scores are kept apart.
import { T, V, clamp, rand, seeded, store, track, today, tone, noise, canvasTex, Sign, Texts, Bits, boot } from './core.js?v=5';
import { market } from './market.js?v=2';
const FONT = 'Inter, system-ui, sans-serif';
const FRUITS = [
  { id: 'melon', r: .125, skin: '#2f8f3a', flesh: '#ff3b55', rind: '#e9f7c9', juice: '#ff2d4b', seeds: '#1b1b1b', w: 3 }, { id: 'orange', r: .085, skin: '#ff9420', flesh: '#ffa53d', rind: '#fff1d6', juice: '#ff9a1f', seg: 1, leaf: 1, w: 5 },
  { id: 'apple', r: .085, skin: '#e02a35', flesh: '#fff3cf', rind: '#fff3cf', juice: '#ffe9b0', seeds: '#5a3112', leaf: 1, w: 5 }, { id: 'lemon', r: .075, skin: '#f7de22', flesh: '#fff59a', rind: '#fffbe0', juice: '#fff06b', seg: 1, long: 1.3, w: 4 },
  { id: 'kiwi', r: .072, skin: '#86602f', flesh: '#7ed321', rind: '#c6f08a', juice: '#9be15d', seeds: '#111', kiwi: 1, long: 1.2, w: 4 }, { id: 'plum', r: .07, skin: '#7a3fcf', flesh: '#ffd166', rind: '#ffe8a8', juice: '#b26bff', pit: '#8a5a2b', leaf: 1, w: 4 },
  { id: 'peach', r: .082, skin: '#ff9277', flesh: '#ffc24d', rind: '#ffe0a3', juice: '#ffb347', pit: '#9a4a2a', leaf: 1, w: 4 }, { id: 'pine', r: .1, skin: '#e0a526', flesh: '#ffe66b', rind: '#fff6c4', juice: '#ffe14d', pine: 1, long: 1.3, w: 2 },
  { id: 'pom', r: .092, skin: '#d9264a', flesh: '#f7d7c4', rind: '#fff0dc', juice: '#e0103a', pom: 1, w: 3 } ];
const SPECIAL = { gold: { r: .105, skin: '#ffc91f', flesh: '#fff1a6', rind: '#fff8d6', juice: '#ffd23d', label: 'GOLDEN' }, ice: { r: .088, skin: '#58c9ef', flesh: '#e8fbff', rind: '#fff', juice: '#8be9ff', label: 'FREEZE' }, frenzy: { r: .088, skin: '#c14bf0', flesh: '#ffd1f4', rind: '#fff', juice: '#ff5fd2', label: 'FRENZY' }, double: { r: .088, skin: '#2fd072', flesh: '#d9ffe3', rind: '#fff', juice: '#4dff88', label: 'x2' } };
const BLADES = { classic: ['#eaf6ff', '#8fd0ff'], fire: ['#ffb04a', '#ff5a1a'], ice: ['#bdf4ff', '#35c8ff'], neon: ['#ff8df6', '#ff2de6'], gold: ['#ffe27a', '#ffb81f'], rainbow: ['#ffffff', '#ff5fa2'] };
const BLADE_LV = [['classic', 1], ['fire', 3], ['ice', 5], ['neon', 8], ['gold', 12], ['rainbow', 16]];
const levelOf = (xp) => { let l = 1, need = 100; while (xp >= need) { xp -= need; l++; need = 100 + (l - 1) * 40; } return l; };
const VRKEY = 'juicerush_vr_v1', save = store.get(VRKEY, { best: { classic: 0, rush: 0, daily: 0 }, dailyBest: {}, dist: 1, feel: 1 }), shared = () => store.get('juicerush_v1', { xp: 0, blade: 'classic' });
const SFX = {
  swish: (p) => noise(.12, 3000, 700, .09, 'bandpass', 0, p), slice: (p) => { noise(.09, 1800, 400, .35, 'bandpass', 0, p); noise(.16, 500, 120, .4, 'lowpass', 0, p); },
  combo: (n) => { for (let i = 0; i < Math.min(n, 7); i++) tone(520 * 1.122 ** (i * 2), .14, 'triangle', .1, i * .05); }, boom: () => { noise(.7, 900, 40, .8, 'lowpass'); tone(55, .6, 'sine', .5); },
  gold: (n) => tone(880 + n * 40, .12, 'sine', .12), ice: () => { for (let i = 0; i < 5; i++) tone(1400 + i * 260, .25, 'sine', .05, i * .04); }, power: () => [392, 587, 784].forEach((f, i) => tone(f, .14, 'square', .06, i * .08)), miss: () => tone(150, .25, 'square', .08), tick: () => tone(1000, .05, 'square', .05), toss: (p) => noise(.1, 300, 900, .08, 'bandpass', 0, p)
};

// ---------- Fruit models ----------
const skinTex = {}, capTex = {};
function skin(d) {
  return skinTex[d.id || d.label] || (skinTex[d.id || d.label] = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = d.skin; g.fillRect(0, 0, w, h);
    if (d.id === 'melon') { g.fillStyle = '#17561f'; for (let i = 0; i < 9; i++) { g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(i * w / 9 + 5 + Math.sin(y * .25 + i) * 4, y); for (let y = h; y >= 0; y -= 8) g.lineTo(i * w / 9 + 17 + Math.sin(y * .3 + i) * 4, y); g.fill(); } }
    else if (d.pine) { g.strokeStyle = '#8a5408'; g.lineWidth = 3; for (let i = -8; i < 20; i++) { g.beginPath(); g.moveTo(i * 18, 0); g.lineTo(i * 18 + 70, h); g.moveTo(i * 18 + 70, 0); g.lineTo(i * 18, h); g.stroke(); } }
    else if (d.label) { g.fillStyle = '#ffffff55'; for (let i = 0; i < 6; i++) g.fillRect(i * w / 6, 0, 10, h); }
    else { for (let i = 0; i < 240; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#00000014'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, d.kiwi ? 2.5 : 1.6, 0, 7); g.fill(); } if (d.id === 'apple' || d.id === 'peach') { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#ffd23d00'); q.addColorStop(.5, '#ffd23d66'); q.addColorStop(1, '#ffd23d00'); g.fillStyle = q; g.fillRect(0, 0, w, h); } }
  }));
}
function cap(d) {
  return capTex[d.id || d.label] || (capTex[d.id || d.label] = canvasTex(128, 128, (g) => {
    const c = 64, disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }; disc(64, d.skin); disc(60, d.rind); disc(d.id === 'melon' ? 50 : 54, d.flesh);
    if (d.seg) { g.strokeStyle = d.rind; g.lineWidth = 4; for (let i = 0; i < 9; i++) { const a = i * .698; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * 54, c + Math.sin(a) * 54); g.stroke(); } }
    if (d.pom) for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 7 * Math.sqrt(i) + 3; g.fillStyle = i % 3 ? '#c40f35' : '#e8315a'; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 5.5, 0, 7); g.fill(); }
    if (d.seeds) { g.fillStyle = d.seeds; const n = d.kiwi ? 18 : d.id === 'melon' ? 13 : 5, r = d.kiwi ? 24 : d.id === 'melon' ? 32 : 13; for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.save(); g.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 5, 2.6, 0, 0, 7); g.fill(); g.restore(); } }
    if (d.kiwi) disc(13, '#f4ffe0'); if (d.pit) disc(18, d.pit);
  }));
}
const G = { ball: new T.SphereGeometry(1, 24, 16), half: new T.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), disc: new T.CircleGeometry(1, 28), leaf: new T.SphereGeometry(1, 8, 6), stem: new T.CylinderGeometry(.06, .06, .35, 6), cone: new T.ConeGeometry(.16, .7, 5), ring: new T.RingGeometry(1.15, 1.28, 32) };
G.disc.rotateX(Math.PI / 2); // faces down, so it closes the bottom of a half
const mats = {}; const mat = (k, f) => mats[k] || (mats[k] = f());
const skinMat = (d) => mat('s' + (d.id || d.label), () => new T.MeshPhongMaterial({ map: skin(d), shininess: d.kiwi || d.pine ? 5 : 60, specular: d.kiwi ? '#111' : '#666', emissive: d.label ? d.skin : '#000', emissiveIntensity: d.label ? .35 : 0 }));
const capMat = (d) => mat('c' + (d.id || d.label), () => new T.MeshLambertMaterial({ map: cap(d), emissive: '#fff', emissiveMap: cap(d), emissiveIntensity: .25, side: T.DoubleSide }));
const green = new T.MeshLambertMaterial({ color: '#3cb34a' }), brown = new T.MeshLambertMaterial({ color: '#5a3a1a' }), white = new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, side: T.DoubleSide });
function model(d, kind) {
  const g = new T.Group();
  if (kind === 'bomb') {
    g.add(new T.Mesh(G.ball, mat('bomb', () => new T.MeshPhongMaterial({ color: '#08090c', shininess: 90, specular: '#778', emissive: '#000' })))); const x = mat('x', () => new T.MeshBasicMaterial({ color: '#ff2638' }));
    for (const s of [1, -1]) for (const z of [1, -1]) { const b = new T.Mesh(G.stem, x); b.scale.set(3, 3.6, 3); b.position.z = z * .98; b.rotation.z = s * .785; g.add(b); }
    const f = new T.Mesh(G.stem, brown); f.position.set(.3, 1.05, 0); f.rotation.z = -.5; g.add(f); const sp = new T.Mesh(G.leaf, mat('spark', () => new T.MeshBasicMaterial({ color: '#ffd23d' }))); sp.scale.setScalar(.16); sp.position.set(.42, 1.28, 0); g.add(sp); g.spark = sp; return g;
  }
  const b = new T.Mesh(G.ball, skinMat(d)); if (d.long) b.scale.set(1, d.long, 1); g.add(b);
  if (d.leaf) { const s = new T.Mesh(G.stem, brown); s.position.y = 1.08; g.add(s); const l = new T.Mesh(G.leaf, green); l.scale.set(.36, .06, .17); l.position.set(.32, 1.14, 0); l.rotation.z = .4; g.add(l); }
  if (d.pine) for (let i = 0; i < 6; i++) { const c = new T.Mesh(G.cone, green); c.position.set(Math.cos(i * 1.05) * .2, 1.5, Math.sin(i * 1.05) * .2); c.rotation.set(Math.sin(i * 1.05) * .45, 0, -Math.cos(i * 1.05) * .45); g.add(c); }
  if (d.pom) for (let i = 0; i < 5; i++) { const c = new T.Mesh(G.cone, skinMat(d)); c.scale.set(.6, .45, .6); c.position.set(Math.cos(i * 1.257) * .16, 1.06, Math.sin(i * 1.257) * .16); g.add(c); }
  if (d.label) { const r = new T.Mesh(G.ring, white); g.ring = r; g.add(r); }
  return g;
}

// ---------- Game ----------
let app, world, bits, texts, board, S = null, state = 'menu', rnd = Math.random, menu = [], halves = [], overT = 0, result = null, bulbs, hue = 0;
const blades = [], GRAV = 2.9, tmp = V(), tmp2 = V(), a0 = V(), a1 = V(), b0 = V(), b1 = V(), q = new T.Quaternion(), UP = V(0, 1, 0);
// How far away the fruit peaks (metres), and how eagerly bare hands cut: slowest swing that cuts, extra reach around the blade, blade length, prediction (seconds).
const DIST = [['NEAR', .72], ['MEDIUM', .95], ['FAR', 1.15]], FEEL = [['NORMAL', .9, .05, 1, .01], ['HIGH', .5, .08, 1.12, .02], ['MAX', .25, .12, 1.25, .03]];
const reachD = () => (DIST[save.dist] || DIST[1])[1], feel = () => FEEL[save.feel] || FEEL[1], stallZ = () => -(reachD() - .72); let stall, life, notice, unseen = 0, seenT = 0, waiting = false, pad, padT = 0, clock = 0;
const dayNum = () => Math.round(new Date(today() + 'T12:00:00').getTime() / 864e5);
const eyeY = () => app.eye;
function newGame(mode) {
  rnd = mode === 'daily' ? seeded(dayNum() * 7919 + 3) : Math.random; clearMenu(); if (S) S.items.forEach((i) => world.remove(i.m));
  S = { mode, t: 0, score: 0, lives: 3, time: mode === 'classic' ? 0 : 60, items: [], next: 1, slow: 0, frenzy: 0, ft: 0, double: 0, sliced: 0, maxCombo: 0, gold: 0, bombs: 0, burst: 0 };
  blades.forEach((b) => { b.n = 0; b.comboT = 0; }); state = 'play'; track('vr-start-' + mode);
}
const pickFruit = () => { let x = rnd() * FRUITS.reduce((a, f) => a + f.w, 0); for (const f of FRUITS) { x -= f.w; if (x <= 0) return f; } return FRUITS[0]; };
function spawn(kind, side) {
  const d = kind === 'fruit' ? pickFruit() : kind === 'bomb' ? { r: .08 } : SPECIAL[kind], m = model(d, kind); m.scale.setScalar(d.r); world.add(m);
  const p = V(), v = V(), reach = -reachD() - rnd() * .12, z0 = -1.35 + stallZ(), apex = eyeY() * (.82 + rnd() * .3);
  if (side) { const l = rnd() < .5 ? -1 : 1; p.set(l * 1.7, eyeY() * .75, reach); v.set(-l * (1.7 + rnd() * .7), 1 + rnd() * .9, 0); }
  else { const x = (rnd() - .5) * 1.5, tx = (rnd() - .5) * .9; p.set(x, .55, z0); v.y = Math.sqrt(2 * GRAV * Math.max(.3, apex - .55)); const up = v.y / GRAV; v.x = (tx - x) / up; v.z = (reach - p.z) / up * (kind === 'bomb' ? .95 : 1); }
  if (d.label) { const s = new Sign(.34, .085, 256); s.draw(d.label, (g, w, h) => { g.font = `900 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#000b'; g.strokeText(d.label, w / 2, h / 2); g.fillStyle = '#fff'; g.fillText(d.label, w / 2, h / 2); }); m.tag = s.mesh; world.add(s.mesh); }
  m.position.copy(p); S.items.push({ kind, d, m, r: d.r, p, v, rv: V(rand(-3, 3), rand(-2, 2), rand(-3, 3)), hits: 0, pin: 0, cool: 0, dead: false }); SFX.toss(p);
}
function wave() {
  const c = S.mode === 'classic', prog = c ? Math.min(1, S.score / 220) : Math.min(1, (60 - S.time) / 50); let n = 1 + Math.floor(rnd() * (2 + prog * 2.6)); if (!c) n++;
  const bomb = c ? (S.score < 12 ? 0 : .1 + prog * .12) : .13 + prog * .09; for (let i = 0; i < n; i++) spawn(rnd() < bomb && i > 0 ? 'bomb' : 'fruit');
  if (S.t > 6 && rnd() < (c ? .08 : .13)) { const pool = c ? ['gold', 'double', 'ice'] : ['gold', 'ice', 'frenzy', 'double'], k = pool[Math.floor(rnd() * pool.length)]; if (!S.items.some((i) => i.kind === k)) spawn(k); }
  S.next = (c ? 2.1 - prog * .95 : 1.45 - prog * .45) * (.85 + rnd() * .3);
}
function remove(it) { it.dead = true; world.remove(it.m); if (it.m.tag) { world.remove(it.m.tag); it.m.tag.material.map.dispose(); it.m.tag.material.dispose(); it.m.tag.geometry.dispose(); } }
function split(d, r, p, v, n) { // n: direction the blade pushes the two halves apart
  for (const s of [1, -1]) {
    const g = new T.Group(), h = new T.Mesh(G.half, skinMat(d)), c = new T.Mesh(G.disc, capMat(d)); if (d.long) g.scale.set(r, r * 1.1, r); else g.scale.setScalar(r); g.add(h, c); g.position.copy(p).addScaledVector(n, s * .01); g.quaternion.setFromUnitVectors(UP, tmp.copy(n).multiplyScalar(s)); world.add(g);
    halves.push({ g, v: v.clone().multiplyScalar(.5).addScaledVector(n, s * rand(.5, .9)).add(V(0, .4, 0)), ax: V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rv: rand(2, 6) });
  }
  while (halves.length > 26) world.remove(halves.shift().g);
  bits.burst(p, d.juice, 16 + r * 120, 1.7);
}
const worldN = () => { const n = b1.clone().sub(b0).cross(tmp2).normalize(); return n.lengthSq() > .5 ? n : V(1, 0, 0); };
function cutItem(it, bl, n) {
  if (it.kind === 'gold') {
    if (it.cool > 0) return; it.cool = .09; it.hits++; S.gold++; if (!it.pin) { it.pin = 2.4; it.v.multiplyScalar(.06); } const pts = 3 * (S.double > 0 ? 2 : 1); S.score += pts; bits.burst(it.p, '#ffd23d', 9, 1.6); SFX.gold(it.hits); bl.h.pulse(.6, 25); texts.pop('+' + pts, tmp.copy(it.p).add(V(rand(-.15, .15), .16, 0)), '#ffd23d', .6); return;
  }
  if (it.kind === 'bomb') return boom(it, bl);
  split(it.d, it.r, it.p, it.v, n); remove(it); SFX.slice(it.p); bl.h.pulse(.75, 45); bl.glow = .16; // bare hands can't feel a rumble, so the blade flashes
  if (it.kind === 'ice') { S.slow = 4.5; SFX.ice(); texts.pop('FREEZE!', it.p, '#8be9ff', 1.2); } else if (it.kind === 'frenzy') { S.frenzy = 4; SFX.power(); texts.pop('FRUIT FRENZY!', it.p, '#ff7ad9', 1.2); } else if (it.kind === 'double') { S.double = 8; SFX.power(); texts.pop('DOUBLE POINTS!', it.p, '#4dff88', 1.2); }
  S.score += S.double > 0 ? 2 : 1; S.sliced++; bl.n++; bl.comboT = .32; bl.at.copy(it.p);
}
function boom(it, bl) {
  remove(it); S.bombs++; SFX.boom(); bl.h.pulse(1, 250); bits.burst(it.p, '#ffb347', 40, 3); bits.burst(it.p, '#555', 24, 2); flash('#ff6a3d');
  if (S.mode === 'classic') { S.lives--; texts.pop('BOOM! -1 life', it.p, '#ff5a5a', 1.2); S.items.forEach((o) => { if (!o.dead) { bits.burst(o.p, '#777', 5, 1); remove(o); } }); if (S.lives <= 0) gameOver(); } else { S.score = Math.max(0, S.score - 10); S.time = Math.max(0, S.time - 3); texts.pop('BOOM! -10', it.p, '#ff5a5a', 1.2); }
}
function endCombo(bl) {
  if (bl.n >= 3 && state === 'play') { const x = bl.n * (S.double > 0 ? 2 : 1); S.score += x; S.maxCombo = Math.max(S.maxCombo, bl.n); texts.pop(`${bl.n} FRUIT COMBO +${x}`, tmp.copy(bl.at).add(V(0, .18, -.2)), bl.n >= 5 ? '#ffd23d' : '#fff', 1.2); SFX.combo(bl.n); bl.h.pulse(.5, 90); if (bl.n >= 4) S.burst = .4; if (bl.n >= 4) life.firework(1); } bl.n = 0;
}
function gameOver() {
  if (state !== 'play') return; state = 'over'; overT = 1.6; S.items.forEach((i) => { if (!i.dead) remove(i); }); S.items = [];
  const m = S.mode, best = S.score > (save.best[m] || 0); if (best) save.best[m] = S.score; if (m === 'daily') save.dailyBest = { [today()]: Math.max(save.dailyBest[today()] || 0, S.score) }; store.set(VRKEY, save);
  const p = shared(), l0 = levelOf(p.xp), xp = Math.round(S.score / 2) + 5; p.xp += xp; store.set('juicerush_v1', p); const l1 = levelOf(p.xp), un = BLADE_LV.filter(([, l]) => l > l0 && l <= l1).map(([n]) => n);
  result = { score: S.score, best, xp, up: l1 > l0 ? l1 : 0, un, sliced: S.sliced, combo: S.maxCombo, mode: m }; SFX.combo(best ? 6 : 3); if (best && S.score) life.firework(4); track('vr-over-' + m);
}

// ---------- Menu: slice a fruit to choose ----------
function clearMenu() { menu.forEach((m) => { world.remove(m.m); world.remove(m.s.mesh); }); menu = []; }
function showMenu() {
  clearMenu(); state = 'menu'; S = null; const y = eyeY() * .84;
  const bare = app.hands.some((h) => h.bare) || !app.hands.some((h) => h.on), r0 = reachD() + .02, D = SPECIAL;
  const opts = [['classic', 'CLASSIC', '3 lives', FRUITS[0], -.42, 0, 1], ['rush', 'RUSH', '60 seconds', FRUITS[1], 0, 0, 1], ['daily', 'DAILY JUICE', 'same fruit for everyone', FRUITS[8], .42, 0, 1],
    ['blade', 'BLADE: ' + (shared().blade || 'classic').toUpperCase(), 'slice to change', D.gold, -.86, 0, .8], ['dist', 'FRUIT: ' + (DIST[save.dist] || DIST[1])[0], 'slice to change distance', D.ice, .86, bare ? .17 : 0, .8]];
  if (bare) opts.push(['feel', 'HANDS: ' + feel()[0], 'slice to change sensitivity', D.double, .86, -.19, .8]);
  opts.forEach(([id, t1, t2, d, ax, dy, k]) => { // on an arc, so everything is the same distance from you
    const x = Math.sin(ax / r0) * r0, z = -Math.cos(ax / r0) * r0, m = model(d), r = .1 * k; if (m.ring) m.ring.visible = false; m.scale.setScalar(r); m.position.set(x, y + dy, z); world.add(m); const s = new Sign(.39 * k, .135 * k, 420); s.mesh.position.set(x, y + dy - .2 * k, z); s.mesh.rotation.y = -ax / r0;
    s.draw(t1, (g, w, h) => { g.fillStyle = '#1a0f08d9'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 26); g.fill(); g.textAlign = 'center'; g.fillStyle = '#ffd23d'; let f = 50; g.font = `900 ${f}px ${FONT}`; const q = g.measureText(t1).width; if (q > w - 30) g.font = `900 ${f * (w - 30) / q}px ${FONT}`; g.fillText(t1, w / 2, h * .5); g.fillStyle = '#fff'; g.font = `700 30px ${FONT}`; g.fillText(t2 + (save.best[id] ? ` · best ${save.best[id]}` : ''), w / 2, h * .82, w - 24); }); world.add(s.mesh); menu.push({ id, m, s, d, r, p: m.position, y: y + dy, armed: clock + .8 });
  });
}
function chooseMenu(m, n) {
  if (m.id === 'dist' || m.id === 'feel') { const l = m.id === 'dist' ? DIST : FEEL; split(m.d, m.r, m.p.clone(), V(), n); SFX.slice(m.p); save[m.id] = ((save[m.id] ?? 1) + 1) % l.length; store.set(VRKEY, save); placeStall(); showMenu(); return; }
  split(m.d, m.r, m.p.clone(), V(), n); SFX.slice(m.p);
  if (m.id === 'blade') { const p = shared(), lv = levelOf(p.xp), own = BLADE_LV.filter(([, l]) => l <= lv).map(([b]) => b); p.blade = own[(own.indexOf(p.blade) + 1) % own.length] || 'classic'; store.set('juicerush_v1', p); paintBlades(); showMenu(); if (own.length < 2) texts.pop('Level 3 unlocks the Fire blade', m.p, '#ffd23d', 1.1); } else newGame(m.id);
}

// ---------- Blades ----------
const BL = .78, TR = 9;
function makeBlade(h) {
  const g = new T.Group(); g.rotation.x = -.62; const steel = new T.MeshPhongMaterial({ color: '#fff', emissive: '#8fd0ff', emissiveIntensity: .45, shininess: 100 });
  const b = new T.Mesh(new T.BoxGeometry(.012, .045, BL - .1), steel); b.position.z = -BL / 2 - .05; const tip = new T.Mesh(new T.ConeGeometry(.0225, .09, 4), steel); tip.scale.x = .28; tip.rotation.x = -Math.PI / 2; tip.position.z = -BL - .045; const grd = new T.Mesh(new T.BoxGeometry(.03, .12, .022), new T.MeshPhongMaterial({ color: '#d9a544', shininess: 80 })); grd.position.z = -.09; const hd = new T.Mesh(new T.CylinderGeometry(.017, .019, .19, 10), new T.MeshLambertMaterial({ color: '#7a1620' })); hd.rotation.x = Math.PI / 2; g.add(b, tip, grd, hd); h.grip.add(g); const gm = new T.MeshLambertMaterial({ color: '#ffd9b0', emissive: '#ff9a3d', emissiveIntensity: .25 }), dots = new T.InstancedMesh(G.leaf, gm, 25), bones = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7, 1, true), gm, 24); dots.frustumCulled = bones.frustumCulled = dots.visible = bones.visible = false; world.add(dots, bones);
  const geo = new T.BufferGeometry(), pos = new Float32Array(TR * 2 * 3), col = new Float32Array(TR * 2 * 4), idx = []; for (let i = 0; i < TR - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4)); geo.setIndex(idx);
  const trail = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); trail.frustumCulled = false; world.add(trail);
  const o = { h, g, steel, trail, pos, col, hist: [], base: V(), tip: V(), pb: V(), pt: V(), n: 0, comboT: 0, at: V(), c: new T.Color(), sw: 0, fresh: true, grd, hd, dots, bones, bare: false, hp: V(), hq: new T.Quaternion(), hv: V(), dq: new T.Quaternion(), lost: 9, gap: 0, fast: 0, glow: 0, side: '' }; blades.push(o); return o;
}
const go = new T.Object3D(), ja = V(), jb = V(), PARENT = [0, 0, 1, 2, 3, 0, 5, 6, 7, 8, 0, 10, 11, 12, 13, 0, 15, 16, 17, 18, 0, 20, 21, 22, 23];
function glove(b, on) { // draw your real fingers, so you can see that the game sees them
  b.dots.visible = b.bones.visible = on; if (!on) return; const m = b.h.jmat, at = (v, i) => v.set(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]), rad = (i) => clamp(b.h.jrad[i] || .009, .007, .022) * 1.25;
  for (let i = 0; i < 25; i++) { at(ja, i); go.position.copy(ja); go.quaternion.identity(); go.scale.setScalar(rad(i)); go.updateMatrix(); b.dots.setMatrixAt(i, go.matrix); if (!i) continue; at(jb, PARENT[i]); tmp.copy(ja).sub(jb); const l = tmp.length() || .001; go.position.copy(ja).add(jb).multiplyScalar(.5); go.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l)); go.scale.set(rad(i) * .9, l, rad(i) * .9); go.updateMatrix(); b.bones.setMatrixAt(i - 1, go.matrix); }
  b.dots.instanceMatrix.needsUpdate = b.bones.instanceMatrix.needsUpdate = true;
}
let rainbow = false;
function paintBlades() { const id = shared().blade, c = BLADES[id] || BLADES.classic; rainbow = id === 'rainbow'; blades.forEach((b) => { b.steel.color.set(c[0]); b.steel.emissive.set(c[1]); b.c.set(c[1]); }); }
function segDist(p, a, b) { const ab = tmp.copy(b).sub(a), t = clamp(tmp2.copy(p).sub(a).dot(ab) / (ab.lengthSq() || 1), 0, 1); return tmp2.copy(a).addScaledVector(ab, t).distanceTo(p); }
// Bare hands: smooth when still, instant when fast, a little ahead of the camera lag, and it keeps swinging through short tracking gaps.
const qi = new T.Quaternion(), qo = new T.Quaternion(), IDQ = new T.Quaternion();
function followHand(b, dt) { // returns 'on', 'coast' (guessing) or null (hidden)
  const h = b.h; b.cut = false;
  if (h.on && h.seen) {
    if (b.side !== h.side || b.lost > .35 || b.fresh) { b.hp.copy(h.pos); b.hq.copy(h.q); b.hv.set(0, 0, 0); b.dq.identity(); b.fresh = true; b.side = h.side; b.lost = 0; return 'on'; }
    const gap = b.lost > 0, sp = h.vel.length(), k = gap ? 1 : 1 - Math.exp(-dt * (22 + sp * 90)); qo.copy(b.hq); b.hq.slerp(h.q, k); if (!gap) b.dq.slerp(qi.copy(qo).invert().premultiply(b.hq), .5); b.hp.lerp(tmp.copy(h.pos).addScaledVector(h.vel, feel()[4] * clamp(sp - .3, 0, 1)), k); if (!gap) b.hv.copy(h.vel); b.gap = gap ? b.lost : 0; b.lost = 0; return gap ? 'coast' : 'on';
  }
  b.lost += dt; b.gap = 0; if (b.fresh || b.lost > .18) return null; b.hv.multiplyScalar(1 - Math.min(1, dt * 5)); b.hp.addScaledVector(b.hv, dt); b.dq.slerp(IDQ, Math.min(1, dt * 6)); b.hq.premultiply(b.dq); return 'coast';
}
function bladeUpdate(b, dt, t) {
  const bare = b.h.bare; if (b.bare !== bare) { b.bare = bare; (bare ? world : b.h.grip).add(b.g); b.g.position.set(0, 0, 0); b.g.quaternion.identity(); if (!bare) b.g.rotation.x = -.62; b.g.scale.set(1, 1, 1); b.grd.visible = b.hd.visible = !bare; b.fresh = true; }
  let how = b.h.on ? 'on' : null; if (bare) { how = followHand(b, dt); if (how) { b.g.position.copy(b.hp); b.g.quaternion.copy(b.hq); b.g.scale.set(1, 1, feel()[3]); } }
  if (b.glow > 0) b.glow -= dt; b.steel.emissiveIntensity = .45 + Math.max(0, b.glow) * 5; glove(b, bare && b.h.on && b.h.seen);
  b.g.visible = b.trail.visible = !!how; if (!how) { if (!bare || b.lost > .35) b.fresh = true; b.fast = 0; if (b.comboT > 0) { b.comboT -= dt; if (b.comboT <= 0) endCombo(b); } return; }
  b.pb.copy(b.base); b.pt.copy(b.tip); b.g.updateWorldMatrix(true, false); b.base.set(0, 0, bare ? 0 : -.08).applyMatrix4(b.g.matrixWorld); b.tip.set(0, 0, -BL - .08).applyMatrix4(b.g.matrixWorld); if (b.fresh) { b.pb.copy(b.base); b.pt.copy(b.tip); b.hist = []; b.fresh = false; }
  const sp = dt > 0 ? b.tip.distanceTo(b.pt) / (dt + (bare ? b.gap : 0)) : 0; b.fast = Math.max(Math.min(sp, 4), (b.fast || 0) - dt * 20); if (sp > 5 && b.sw <= 0) { SFX.swish(b.tip); b.sw = .22; } b.sw -= dt;
  if (rainbow) b.c.setHSL((t * .4 + b.h.i * .5) % 1, 1, .6);
  b.hist.unshift([b.base.clone().lerp(b.tip, .45), b.tip.clone()]); if (b.hist.length > TR) b.hist.pop();
  for (let i = 0; i < TR; i++) { const k = b.hist[Math.min(i, b.hist.length - 1)], al = (1 - i / (TR - 1)) * clamp(sp / 9, 0, .6); k[0].toArray(b.pos, i * 6); k[1].toArray(b.pos, i * 6 + 3); b.col.set([b.c.r, b.c.g, b.c.b, 0, b.c.r, b.c.g, b.c.b, al], i * 8); } b.trail.geometry.attributes.position.needsUpdate = b.trail.geometry.attributes.color.needsUpdate = true;
  if (b.comboT > 0) { b.comboT -= dt; if (b.comboT <= 0) endCombo(b); }
  if (bare ? b.fast < (state === 'menu' ? 1 : feel()[1]) : sp < 1.3) return; // hand tracking arrives in small jumps, so remember a swing for a moment
  const targets = state === 'play' ? S.items : state === 'menu' ? menu.filter((m) => clock > m.armed) : []; if (!targets.length) return;
  const steps = Math.min(bare ? 16 : 8, 1 + Math.ceil(b.tip.distanceTo(b.pt) / .07));
  for (let s = 1; s <= steps; s++) { // sweep the whole blade between frames so fast swings never pass through fruit
    a0.lerpVectors(b.pb, b.base, s / steps); a1.lerpVectors(b.pt, b.tip, s / steps);
    for (const it of targets) { if (it.dead || (how === 'coast' && it.kind === 'bomb') || segDist(it.p, a0, a1) > it.r + (!bare ? .03 : it.kind === 'bomb' ? .01 : state === 'menu' ? .03 : feel()[2])) continue; b0.copy(b.base); b1.copy(b.tip); tmp2.copy(b.tip).sub(b.pt); const n = worldN(); if (state === 'menu') return chooseMenu(it, n); cutItem(it, b, n); if (state !== 'play') return; }
  }
}

// ---------- The juice stall ----------
let flashM; function flash(c) { flashM.material.color.set(c); flashM.material.opacity = .45; }
function placeStall() { stall.position.z = stallZ(); }
function build(a) {
  app = a; const root = new T.Group(); world = stall = new T.Group(); root.add(stall); app.scene.add(root); app.scene.background = new T.Color('#0b1030'); app.scene.fog = new T.Fog('#0b1030', 12, 40);
  world.add(new T.HemisphereLight('#cfe0ff', '#5a3a20', 1.7)); const sun = new T.DirectionalLight('#ffe2b0', 2.1); sun.position.set(1.5, 4, 3); world.add(sun);
  const wood = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#7a4722'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = ['#84502a', '#6f3f1d', '#7d4925'][i % 3]; g.fillRect(0, i * h / 6, w, h / 6 - 3); } g.strokeStyle = '#0002'; for (let i = 0; i < 60; i++) { const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 6, w * .6, y - 6, w, y + 2); g.stroke(); } });
  const woodM = new T.MeshLambertMaterial({ map: wood }), box = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); world.add(b); return b; };
  const floor = new T.Mesh(new T.CircleGeometry(16, 40), new T.MeshLambertMaterial({ map: canvasTex(512, 512, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2d3a5e' : '#26314f'; g.fillRect(x * 64, y * 64, 63, 63); } }) })); floor.material.map.wrapS = floor.material.map.wrapT = T.RepeatWrapping; floor.material.map.repeat.set(4, 4); floor.rotation.x = -Math.PI / 2; world.add(floor);
  box(3.6, .08, .7, 0, .62, -1.75, woodM); box(3.5, .6, .06, 0, .3, -1.42, new T.MeshLambertMaterial({ map: canvasTex(512, 96, (g, w, h) => { g.fillStyle = '#b3202e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23d'; g.fillRect(0, 6, w, 5); g.fillRect(0, h - 11, w, 5); g.font = `900 50px ${FONT}`; g.textAlign = 'center'; g.fillText('JUICE RUSH  ·  عصير', w / 2, 66); }) }));
  for (const x of [-1.9, 1.9]) box(.1, 3, .1, x, 1.5, -2.1, woodM);
  const aw = new T.Mesh(new T.PlaneGeometry(4.2, 1.5), new T.MeshLambertMaterial({ side: T.DoubleSide, map: canvasTex(512, 64, (g, w, h) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#fff3dc' : '#d42f3d'; g.fillRect(i * w / 12, 0, w / 12 + 1, h); } }) })); aw.position.set(0, 2.95, -2); aw.rotation.x = -1.15; world.add(aw);
  const crate = (x, d, n) => { box(.62, .2, .5, x, .76, -1.95, woodM); const m = model(d), kids = m.children.map((c) => { const im = new T.InstancedMesh(c.geometry, c.material, n); im.frustumCulled = false; world.add(im); return im; }); for (let i = 0; i < n; i++) { m.scale.setScalar(d.r * .95); m.position.set(x - .2 + (i % 4) * .135, .92 + (i > 7 ? .09 : 0), -2.08 + Math.floor(i % 8 / 4) * .16); m.rotation.set(i, i * 2, 0); m.updateMatrixWorld(true); kids.forEach((im, k) => im.setMatrixAt(i, m.children[k].matrixWorld)); } }; crate(-1.35, FRUITS[1], 9); crate(-.65, FRUITS[8], 8); crate(.65, FRUITS[3], 9); crate(1.35, FRUITS[2], 9);
  ['#ff9a1f', '#e0103a', '#9be15d', '#ffd23d'].forEach((c, i) => { const g = new T.Mesh(new T.CylinderGeometry(.05, .04, .17, 14), new T.MeshPhongMaterial({ color: c, transparent: true, opacity: .88, shininess: 100, emissive: c, emissiveIntensity: .25 })); g.position.set(-.2 + i * .135, .75, -1.62); world.add(g); });
  // the market behind: lit shop fronts and an old-city skyline
  const sky = new T.Mesh(new T.CylinderGeometry(15, 15, 11, 40, 1, true), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, map: canvasTex(2048, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#070b24'); s.addColorStop(.6, '#2a1b52'); s.addColorStop(1, '#6b2d4d'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 200; i++) { g.globalAlpha = Math.random(); g.fillRect(Math.random() * w, Math.random() * h * .5, 2, 2); } g.globalAlpha = 1;
    g.fillStyle = '#ffeec2'; g.beginPath(); g.arc(w * .34, 90, 34, 0, 7); g.fill(); g.fillStyle = '#0d102c'; g.beginPath(); g.arc(w * .34 + 15, 82, 30, 0, 7); g.fill();
    for (let i = 0; i < 34; i++) { const x = i * 61, b = 90 + (i * 53) % 110; g.fillStyle = i % 2 ? '#1b1440' : '#221848'; g.fillRect(x, h - b - 60, 60, b + 60); if (i % 6 === 2) { g.beginPath(); g.arc(x + 30, h - b - 60, 28, Math.PI, 0); g.fill(); g.fillRect(x + 28, h - b - 104, 4, 20); } if (i % 6 === 5) { g.fillRect(x + 22, h - b - 150, 16, 100); g.beginPath(); g.arc(x + 30, h - b - 150, 12, Math.PI, 0); g.fill(); } g.fillStyle = '#ffcf6b'; for (let k = 0; k < 6; k++) if ((i * 7 + k * 5) % 3) g.fillRect(x + 10 + (k % 2) * 24, h - b - 40 + Math.floor(k / 2) * 34, 12, 18); }
  }) })); sky.position.y = 4.4; world.add(sky);
  bulbs = new T.InstancedMesh(G.leaf, new T.MeshBasicMaterial(), 26); bulbs.frustumCulled = false; for (let i = 0; i < 26; i++) bulbs.setColorAt(i, new T.Color().setHSL(i * .13 % 1, 1, .65)); world.add(bulbs);
  board = new Sign(1.9, .62, 1024); board.mesh.position.set(0, 2.12, -2.3); world.add(board.mesh); life = market(world); world = root; placeStall();
  notice = new Sign(1.1, .3, 768, { depthTest: false }); notice.mesh.renderOrder = 25; notice.mesh.visible = false; world.add(notice.mesh); pad = new Sign(.2, .2, 256); pad.mesh.visible = false; world.add(pad.mesh);
  bits = new Bits(world); texts = new Texts(world, FONT); flashM = new T.Mesh(new T.SphereGeometry(.4, 12, 8), new T.MeshBasicMaterial({ color: '#f00', transparent: true, opacity: 0, side: T.BackSide, depthTest: false, depthWrite: false })); flashM.renderOrder = 30; app.scene.add(flashM);
  app.hands.forEach(makeBlade); paintBlades(); showMenu();
}
function drawBoard() {
  const sp = shared(), key = state === 'play' ? [S.score, S.lives, Math.ceil(S.time), S.double > 0, S.slow > 0, S.frenzy > 0].join() : state + JSON.stringify(result) + sp.xp + menu.length;
  board.draw(key, (g, w, h) => {
    g.fillStyle = '#1a0f08e8'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 34); g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffd23d'; g.stroke(); g.textAlign = 'center'; const tx = (s, x, y, f, c, mw) => { g.font = `900 ${f}px ${FONT}`; g.fillStyle = c; g.fillText(s, x, y, mw); };
    if (state === 'play') { tx('SCORE', w * .22, 78, 40, '#ffcf8a'); tx(S.score, w * .22, 210, 138, '#fff'); if (S.mode === 'classic') { tx('LIVES', w * .76, 78, 40, '#ffcf8a'); tx('♥'.repeat(S.lives) + '♡'.repeat(Math.max(0, 3 - S.lives)), w * .76, 192, 110, '#ff4d6d'); } else { const s = Math.ceil(S.time); tx('TIME', w * .76, 78, 40, '#ffcf8a'); tx(s, w * .76, 210, 138, s <= 10 ? '#ff5a5a' : '#fff'); } const tags = [S.double > 0 && 'x2 POINTS', S.slow > 0 && 'FREEZE', S.frenzy > 0 && 'FRENZY'].filter(Boolean); tx(tags.join('   ') || `best ${save.best[S.mode] || 0}`, w / 2, 292, 44, tags.length ? '#4dff88' : '#c9b193'); }
    else if (result) { tx(result.best && result.score ? 'NEW BEST!' : result.mode === 'classic' ? 'GAME OVER' : "TIME'S UP!", w / 2, 78, 56, '#ffd23d'); tx(result.score, w / 2, 198, 122, '#fff'); tx(`${result.sliced} sliced · best combo ${result.combo || '-'} · +${result.xp} XP`, w / 2, 250, 38, '#ffcf8a', w - 60); tx(result.up ? `LEVEL ${result.up}!${result.un.length ? ' Unlocked: ' + result.un.join(', ') + ' blade' : ''}` : 'Slice a fruit to play again', w / 2, 302, 40, result.up ? '#4dff88' : '#fff', w - 60); }
    else { tx('JUICE RUSH VR', w / 2, 130, 104, '#ffd23d'); tx('Slice a fruit to start', w / 2, 210, 54, '#fff'); tx('Look right to set fruit distance' + (menu.length > 5 ? ' and hand sensitivity' : ''), w / 2, 280, 38, '#ffcf8a', w - 60); }
  });
}
function handCheck(dt) { // no controllers needed: if both hands leave the cameras, the game waits for them
  if (!app.inVR) { notice.mesh.visible = false; return false; } const any = app.hands.some((h) => h.on && h.seen); if (any) { seenT += dt; if (seenT > .4) unseen = 0; } else { seenT = 0; unseen += dt; }
  waiting = unseen > 1.1; notice.mesh.visible = waiting; if (!waiting) return false;
  notice.draw('hands', (g, w, h) => { g.fillStyle = '#1a0f08ee'; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 30); g.fill(); g.textAlign = 'center'; g.fillStyle = '#ffd23d'; g.font = `900 62px ${FONT}`; g.fillText('Hold up your hands', w / 2, 92); g.fillStyle = '#fff'; g.font = `700 36px ${FONT}`; g.fillText('Paused until the headset sees them', w / 2, 154, w - 50); });
  tmp.set(0, 0, -1).applyQuaternion(app.headQ); notice.mesh.position.copy(app.head).addScaledVector(tmp, 1.1); notice.mesh.quaternion.copy(app.headQ); return true;
}
function padCheck(dt) { // bare hands have no buttons: hold a hand on the round MENU pad, low on your left
  const bare = app.hands.some((h) => h.bare); pad.mesh.visible = bare; if (!bare) return false; const p = pad.mesh.position.set(-.55, eyeY() - .55, -.38); pad.mesh.lookAt(app.head); const on = app.hands.some((h) => h.bare && h.on && h.seen && h.pos.distanceTo(p) < .17); padT = on ? padT + dt : 0;
  const k = Math.min(12, Math.floor(padT / .8 * 12)); pad.draw('p' + k, (g, w) => { const c = w / 2; g.fillStyle = '#1a0f08d9'; g.beginPath(); g.arc(c, c, 116, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = '#ffffff40'; g.beginPath(); g.arc(c, c, 106, 0, 7); g.stroke(); g.strokeStyle = '#ffd23d'; g.beginPath(); g.arc(c, c, 106, -1.57, -1.57 + k / 12 * 6.283); g.stroke(); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `900 54px ${FONT}`; g.fillText('MENU', c, c + 8); g.font = `700 28px ${FONT}`; g.fillStyle = '#ffcf8a'; g.fillText('hold hand here', c, c + 44, 170); });
  if (padT < .8) return false; padT = 0; return true;
}
function update(a, dt, t) {
  const real = dt; clock += dt; drawBoard();
  flashM.position.copy(app.head); flashM.material.opacity = Math.max(0, flashM.material.opacity - real * 1.4); flashM.visible = flashM.material.opacity > .01; for (let i = 0; i < 26; i++) { const x = -3 + i * .24; go.position.set(x, 2.62 + x * x * .05 + Math.sin(t * 1.3 + i * .5) * .015, -1.35); go.quaternion.identity(); go.scale.setScalar(.03 + .008 * Math.sin(t * 4 + i)); go.updateMatrix(); bulbs.setMatrixAt(i, go.matrix); } bulbs.instanceMatrix.needsUpdate = true; life.update(t);
  if (state !== 'play') { pad.mesh.visible = false; padT = 0; } menu.forEach((m, i) => { m.m.rotation.y = t * .9 + i; m.m.position.y = m.y + Math.sin(t * 2 + i) * .015; }); blades.forEach((b) => bladeUpdate(b, real, t));
  if (handCheck(real) && state === 'play') return;
  if (state === 'play') {
    if (padCheck(real) || app.hands.some((h) => h.menuP)) { S.items.forEach((i) => { if (!i.dead) remove(i); }); result = null; showMenu(); return; }
    if (S.burst > 0) { S.burst -= real; dt *= .35; } if (S.slow > 0) { S.slow -= real; dt *= .45; } S.t += dt;
    if (S.mode !== 'classic') { const b = Math.ceil(S.time); if (S.slow <= 0) S.time -= real; if (Math.ceil(S.time) !== b && S.time <= 5 && S.time > 0) SFX.tick(); if (S.time <= 0) { S.time = 0; gameOver(); } }
  }
  if (state === 'play') {
    if (S.frenzy > 0) { S.frenzy -= real; S.ft -= dt; if (S.ft <= 0) { spawn('fruit', true); S.ft = .2; } } if (S.double > 0) S.double -= real; S.next -= dt; if (S.next <= 0) wave();
    for (const it of S.items) {
      if (it.dead) continue; if (it.cool > 0) it.cool -= real; if (it.pin > 0) { it.pin -= real; if (it.pin <= 0) { split(it.d, it.r, it.p, V(), V(1, 0, 0)); if (it.hits >= 8) texts.pop(`GOLDEN x${it.hits}!`, it.p, '#ffd23d', 1.3); remove(it); continue; } } else { it.v.y -= GRAV * dt; if (it.v.y < 0) it.v.z *= 1 - Math.min(1, dt * 9); /* stop at the chosen distance, never drift into the face */ }
      it.p.addScaledVector(it.v, dt); it.m.position.copy(it.p); it.m.rotation.x += it.rv.x * dt; it.m.rotation.y += it.rv.y * dt; it.m.rotation.z += it.rv.z * dt; if (it.m.ring) { it.m.ring.scale.setScalar(1 + .08 * Math.sin(t * 8)); it.m.ring.quaternion.copy(it.m.quaternion).invert().multiply(app.headQ); } if (it.m.tag) { it.m.tag.position.copy(it.p); it.m.tag.position.y -= it.r + .07; it.m.tag.quaternion.copy(app.headQ); } if (it.m.spark) it.m.spark.scale.setScalar(.14 + .07 * Math.sin(t * 30));
      if (it.p.y < .2 && it.v.y < 0) { remove(it); if (S.mode === 'classic' && it.kind === 'fruit') { S.lives--; SFX.miss(); app.hands.forEach((h) => h.pulse(.3, 60)); texts.pop('✕ MISSED', tmp.copy(it.p).setY(.8), '#ff5a5a', .9); if (S.lives <= 0) { gameOver(); break; } } }
    }
    if (S) S.items = S.items.filter((i) => !i.dead);
  } else if (state === 'over') { overT -= real; if (overT <= 0) { showMenu(); } }
  for (const h of halves) { h.v.y -= GRAV * 1.3 * dt; h.g.position.addScaledVector(h.v, dt); q.setFromAxisAngle(h.ax, h.rv * dt); h.g.quaternion.premultiply(q); } halves = halves.filter((h) => h.g.position.y > -.2 || (world.remove(h.g), false));
  bits.update(dt); texts.update(real, app.head);
}
app = boot({ build, update, joints: true, onHand(h) { if (state === 'menu' && world && menu.length && h.bare !== menu.some((m) => m.id === 'feel')) showMenu(); }, onEnter() { paintBlades(); setTimeout(() => { if (state !== 'play') showMenu(); }, 400); }, onExit() { if (state === 'play') { S.items.forEach((i) => { if (!i.dead) remove(i); }); } result = null; showMenu(); } });
window.__vr = { app, get S() { return S; }, get state() { return state; }, get menu() { return menu; }, blades, newGame, spawn, showMenu, save, get waiting() { return waiting; }, get life() { return life; }, hold() { S.next = 1e9; } };
