// Starcradle music room: a piano, a drum set and a xylophone you play with your bare fingers. Every sound is made here, no audio files.
import { T, V, clamp, audio, Sign } from './core.js?v=5';
const FONT = 'Inter, system-ui, sans-serif', a = V(), b = V(), c = V(), UP = V(0, 1, 0);
const LAM = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o }), PH = (color, o = {}) => new T.MeshPhongMaterial({ color, shininess: 60, ...o });

// ---------- sound ----------
let ac = null, bus = null, wet = null, noiseB = null, pedal = false, held = [];
function wake() {
  if (ac) return !!ac; ac = audio(); if (!ac) return false; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; const g = ac.createGain(); g.gain.value = .9; comp.connect(g).connect(ac.destination); bus = comp;
  const n = ac.sampleRate * 1.8, ir = ac.createBuffer(2, n, ac.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.5; } const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .22; wet.connect(cv).connect(bus);
  noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return true;
}
const ok = () => ac && ac.state === 'running';
function out(x, v, rev = 1) { const g = ac.createGain(); g.gain.value = v; let e = g; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(x * 1.4, -.85, .85); g.connect(p); e = p; } e.connect(bus); const s = ac.createGain(); s.gain.value = rev; e.connect(s).connect(wet); return g; }
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function env(g, t, v, d, at = .004) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d); }
function noise(dst, t, d, type, f0, f1, v, q = 1) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseB; s.loopStart = Math.random(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, d, .001); s.connect(f).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + d + .05); }
function tone(dst, t, type, f0, f1, d, v, at = .002) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + Math.min(d, .35)); env(g, t, v, d, at); o.connect(g).connect(dst); o.start(t); o.stop(t + d + .05); }
function metal(dst, t, d, hp, v) { const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; env(g, t, v, d, .001); f.connect(g).connect(dst); [2, 3, 4.16, 5.43, 6.79, 8.21].forEach((r) => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = 40 * r * 1.0; o.connect(f); o.start(t); o.stop(t + d + .05); }); }

function piano(m, v, x) { // a struck string: bright at first, then darker, longer in the bass
  if (!ok()) return null; const t = ac.currentTime, f = hz(m), o = out(x, 1), lp = ac.createBiquadFilter(), gg = ac.createGain(), dec = clamp(7.5 - (m - 48) * .14, 1.6, 8); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(14000, f * (5 + 14 * v)), t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.6, 350), t + dec * .5); gg.gain.setValueAtTime(.0001, t); gg.gain.linearRampToValueAtTime(.06 + .26 * v * v, t + .005); gg.gain.exponentialRampToValueAtTime(.12 * v + .02, t + .25); gg.gain.exponentialRampToValueAtTime(.0001, t + dec); lp.connect(gg).connect(o);
  const os = [[1, 1, 0], [1, .6, 4], [2, .42, -2], [3, .2, 3], [4, .11, 0], [5, .06, 6], [6, .035, 0]].map(([n, k, det]) => { const q = ac.createOscillator(), g = ac.createGain(); q.type = 'sine'; q.frequency.value = f * n * (1 + n * n * .00025); q.detune.value = det; g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(k * .02 + .0001, t + dec / (n * .8)); q.connect(g).connect(lp); q.start(t); q.stop(t + dec + .1); return q; });
  noise(o, t, .03, 'bandpass', Math.min(f * 5, 9000), Math.min(f * 5, 9000), .05 + .12 * v, 1.2);
  return { stop() { const u = ac.currentTime; gg.gain.cancelScheduledValues(u); gg.gain.setValueAtTime(Math.max(.0001, gg.gain.value), u); gg.gain.setTargetAtTime(.0001, u, .09); os.forEach((q) => { try { q.stop(u + .8); } catch (e) { /* stopped */ } }); } };
}
function xylo(m, v, x) { if (!ok()) return; const t = ac.currentTime, f = hz(m), o = out(x, .55 + .6 * v, .8), d = clamp(1.6 - (m - 72) * .03, .5, 1.6); tone(o, t, 'sine', f, f, d, .5); tone(o, t, 'sine', f * 3.98, f * 3.98, d * .25, .16); tone(o, t, 'sine', f * 9.6, f * 9.6, .05, .05); noise(o, t, .02, 'bandpass', 3500, 3500, .2, 1); }
const DRUM = {
  kick(v, x) { const t = ac.currentTime, o = out(x, .5 + .75 * v, .25); tone(o, t, 'sine', 160, 46, .5, 1, .001); tone(o, t, 'triangle', 90, 50, .12, .4, .001); noise(o, t, .025, 'lowpass', 3000, 900, .5); },
  snare(v, x) { const t = ac.currentTime, o = out(x, .4 + .7 * v, .6); tone(o, t, 'triangle', 210, 165, .13, .55, .001); noise(o, t, .22, 'highpass', 1400, 1400, .75); noise(o, t, .09, 'bandpass', 4200, 2800, .5, .8); },
  tom(v, x, f) { const t = ac.currentTime, o = out(x, .45 + .7 * v, .6); tone(o, t, 'sine', f * 1.35, f, .55, .9, .001); tone(o, t, 'sine', f * 2.1, f * 1.6, .18, .2, .001); noise(o, t, .05, 'bandpass', f * 6, f * 3, .2, 1); },
  hat(v, x) { const t = ac.currentTime, o = out(x, .25 + .45 * v, .3); metal(o, t, .06 + v * .03, 7000, .35); noise(o, t, .05, 'highpass', 8000, 8000, .25); },
  crash(v, x) { const t = ac.currentTime, o = out(x, .3 + .55 * v, .9); metal(o, t, 1.9, 4500, .22); noise(o, t, 2.1, 'highpass', 5000, 3000, .4); noise(o, t, .1, 'bandpass', 2000, 2000, .3); },
  ride(v, x) { const t = ac.currentTime, o = out(x, .25 + .5 * v, .7); metal(o, t, 1.2, 6000, .14); tone(o, t, 'sine', 1360, 1360, .9, .1); tone(o, t, 'sine', 2010, 2010, .5, .06); noise(o, t, .03, 'highpass', 6000, 6000, .2); }
};

// ---------- the instruments ----------
export function makeBand(world) {
  const root = new T.Group(); root.visible = false; world.add(root); const inst = {}, glows = [];
  const lightMat = (base, hot) => { const m = PH(base); m.userData = { base: new T.Color(base), hot: new T.Color(hot) }; return m; };

  // PIANO: three octaves, C3 to C6
  { const g = new T.Group(), keys = [], WW = .025, WL = .15, BW = .0145, BL = .095, Z0 = 0, low = 48, high = 84; let wi = 0; const whites = []; for (let m = low; m <= high; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m); const X0 = -whites.length * WW / 2;
    const wG = new T.BoxGeometry(WW - .0015, .022, WL), bG = new T.BoxGeometry(BW, .02, BL); wG.translate(0, -.011, WL / 2); bG.translate(0, -.01, BL / 2);
    for (let m = low; m <= high; m++) { const black = [1, 3, 6, 8, 10].includes(m % 12); let x0, x1, z1, top; if (!black) { x0 = X0 + wi * WW; x1 = x0 + WW; wi++; z1 = -WL; top = 0; } else { const cx = X0 + wi * WW; x0 = cx - BW / 2; x1 = cx + BW / 2; z1 = -WL; top = .012; }
      const mat = lightMat(black ? '#141416' : '#f6f3ea', black ? '#7a5cff' : '#ffd76a'), mesh = new T.Mesh(black ? bG : wG, mat); mesh.position.set((x0 + x1) / 2, top, z1); g.add(mesh); keys.push({ m, black, x0, x1, z0: black ? z1 + BL : Z0, z1, top, mesh, mat, d: 0, by: new Set(), h: null, lit: 0 }); }
    const W = whites.length * WW; const body = new T.Mesh(new T.BoxGeometry(W + .1, .09, .36), PH('#0c0b10', { shininess: 90 })); body.position.set(0, -.07, -.16); g.add(body); const back = new T.Mesh(new T.BoxGeometry(W + .1, .2, .05), PH('#0c0b10', { shininess: 90 })); back.position.set(0, .07, -.32); g.add(back); const felt = new T.Mesh(new T.BoxGeometry(W, .006, .012), LAM('#8a1830')); felt.position.set(0, .003, -WL - .006); g.add(felt);
    for (const s of [-1, 1]) { const cheek = new T.Mesh(new T.BoxGeometry(.05, .05, .2), PH('#0c0b10', { shininess: 90 })); cheek.position.set(s * (W / 2 + .025), .0, -.07); g.add(cheek); }
    const sign = new Sign(.3, .05, 512); sign.draw('p', (q, w, h) => { q.textAlign = 'center'; q.font = `800 52px ${FONT}`; q.fillStyle = '#e8d6a8'; q.fillText('S T A R C R A D L E', w / 2, 62); }); sign.mesh.position.set(0, .12, -.294); g.add(sign.mesh); root.add(g);
    inst.piano = { g, keys, z: -.26, cam: [.45, .42, -.16], width: W + .12 }; }

  // DRUMS: kick, snare, three toms, hi-hat, crash, ride
  { const g = new T.Group(), pads = [], shell = PH('#7a1424', { shininess: 110, specular: '#ffb0c0' }), chrome = PH('#c9ccd4', { shininess: 140, specular: '#ffffff' }), gold = PH('#d9a33a', { shininess: 120, specular: '#fff0c0', side: T.DoubleSide });
    const add = (name, snd, x, y, z, r, tilt, depth, cym, f) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.x = tilt; g.add(o); const n = V(0, 1, 0).applyAxisAngle(V(1, 0, 0), tilt); let head, mat;
      if (cym) { mat = lightMat('#d9a33a', '#fff2b0'); mat.side = T.DoubleSide; head = new T.Mesh(new T.ConeGeometry(r, .035, 40, 1, true), mat); head.position.y = -.018; o.add(head); const bell = new T.Mesh(new T.SphereGeometry(r * .18, 16, 8, 0, 7, 0, 1.4), gold); o.add(bell); if (name === 'hat') { const low = new T.Mesh(new T.ConeGeometry(r, .03, 40, 1, true), gold); low.rotation.x = Math.PI; low.position.y = -.05; o.add(low); } }
      else { mat = lightMat('#ece8dc', '#ffe9a8'); head = new T.Mesh(new T.CircleGeometry(r * .96, 40), mat); head.rotation.x = -Math.PI / 2; head.position.y = .001; o.add(head); const body = new T.Mesh(new T.CylinderGeometry(r, r, depth, 40, 1, true), shell); body.position.y = -depth / 2; body.material.side = T.DoubleSide; o.add(body); const rim = new T.Mesh(new T.CylinderGeometry(r * 1.02, r * 1.02, .016, 40, 1, true), chrome); o.add(rim); if (name !== 'kick') { const lug = new T.Mesh(new T.CylinderGeometry(r * 1.015, r * 1.015, .014, 40, 1, true), chrome); lug.position.y = -depth + .007; o.add(lug); } }
      const top = y - (cym ? .02 : depth), stand = new T.Mesh(new T.CylinderGeometry(.009, .009, 1, 8), chrome); stand.scale.y = top + 1.2; stand.position.set(x, top - stand.scale.y / 2, z + (cym ? 0 : .02)); g.add(stand);
      pads.push({ name, snd, f, c: V(x, y, z), n, r, o, head, mat, cym, cd: {}, lit: 0, wob: 0, sx: x }); };
    add('snare', 'snare', -.1, 0, -.3, .165, .18, .13); add('tom1', 'tom', -.14, .13, -.56, .12, .45, .2, false, 190); add('tom2', 'tom', .14, .13, -.56, .13, .45, .22, false, 150); add('floor', 'tom', .38, -.05, -.34, .18, .1, .38, false, 100); add('hat', 'hat', -.44, .1, -.32, .17, .12, 0, true); add('crash', 'crash', -.46, .36, -.62, .22, .5, 0, true); add('ride', 'ride', .56, .27, -.58, .25, .4, 0, true);
    { const k = new T.Group(), r = .27, d = .4; k.position.set(.04, -.38, -.5); g.add(k); const body = new T.Mesh(new T.CylinderGeometry(r, r, d, 48, 1, true), shell); body.material.side = T.DoubleSide; body.rotation.x = Math.PI / 2; body.position.z = -d / 2; k.add(body); const mat = lightMat('#2a2030', '#ff8fb0'); const head = new T.Mesh(new T.CircleGeometry(r * .97, 48), mat); head.position.z = .002; k.add(head); const logo = new Sign(.3, .08, 512); logo.draw('k', (q, w, h) => { q.textAlign = 'center'; q.font = `900 64px ${FONT}`; q.fillStyle = '#ffd76a'; q.fillText('YOUOOO', w / 2, 82); }); logo.mesh.position.z = .004; k.add(logo.mesh); const hoop = new T.Mesh(new T.CylinderGeometry(r * 1.02, r * 1.02, .03, 48, 1, true), chrome); hoop.rotation.x = Math.PI / 2; k.add(hoop); pads.push({ name: 'kick', snd: 'kick', c: V(.04, -.38, -.5), n: V(0, 0, 1), r, o: k, head, mat, cd: {}, lit: 0, wob: 0, sx: .04 }); }

    root.add(g); inst.drums = { g, pads, z: 0, cam: [.85, .7, -.35], width: 1.35 }; }

  // XYLOPHONE: two octaves and a note, with the sharps on a raised back row
  { const g = new T.Group(), bars = [], low = 72, high = 96, BW = .042, gap = .006, whites = []; for (let m = low; m <= high; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m); const X0 = -whites.length * (BW + gap) / 2; let wi = 0; const wood = (k) => lightMat(k ? '#7a3a1c' : '#9a4a22', '#ffd28a');
    for (let m = low; m <= high; m++) { const black = [1, 3, 6, 8, 10].includes(m % 12), len = .24 - (m - low) * .0042; let cx, cz, top; if (!black) { cx = X0 + wi * (BW + gap) + BW / 2; wi++; cz = -len / 2; top = 0; } else { cx = X0 + wi * (BW + gap) - gap / 2; cz = -.22 - len * .36; top = .05; } const mat = wood(black), mesh = new T.Mesh(new T.BoxGeometry(BW, .018, black ? len * .72 : len), mat); mesh.position.set(cx, top - .009, cz); g.add(mesh); const L = black ? len * .72 : len; bars.push({ m, black, x0: cx - BW / 2, x1: cx + BW / 2, z0: cz + L / 2, z1: cz - L / 2, top, mesh, mat, cd: {}, lit: 0, wob: 0 }); }
    const W = whites.length * (BW + gap); for (const [z, y] of [[-.04, -.025], [-.2, -.025], [-.27, .025], [-.38, .025]]) { const rail = new T.Mesh(new T.BoxGeometry(W + .06, .02, .02), LAM('#3a2a20')); rail.position.set(0, y, z); g.add(rail); }
    for (const s of [-1, 1]) for (const z of [-.04, -.38]) { const leg = new T.Mesh(new T.CylinderGeometry(.01, .01, .7, 8), PH('#888')); leg.position.set(s * (W / 2 + .02), -.38, z); g.add(leg); }
    root.add(g); inst.xylo = { g, bars, z: -.25, cam: [.6, .55, -.2], width: W + .1 }; }

  let cur = null, off = { y: 0, z: 0 }; const pts = new Map(), tip = new Map(), ptrs = new Map(), hold = new Set();
  const glow = (o, k) => { o.lit = Math.max(o.lit, k); };
  function fade(dt) { const run = (o) => { if (o.lit > 0) { o.lit = Math.max(0, o.lit - dt * 3.5); o.mat.color.copy(o.mat.userData.base).lerp(o.mat.userData.hot, Math.min(1, o.lit)); o.mat.emissive.copy(o.mat.userData.hot).multiplyScalar(o.lit * .35); } }; inst.piano.keys.forEach(run); inst.drums.pads.forEach((p) => { run(p); p.wob *= Math.exp(-dt * 5); if (p.cym) p.o.rotation.z = Math.sin(performance.now() / 70) * p.wob * .12; else p.head.scale.setScalar(1 - p.wob * .03); }); inst.xylo.bars.forEach((q) => { run(q); q.wob *= Math.exp(-dt * 9); q.mesh.position.y = q.top - .009 - q.wob * .004; }); }

  // ---------- piano keys ----------
  const keyAt = (x, z) => { const K = inst.piano.keys; for (const k of K) if (k.black && x >= k.x0 && x <= k.x1 && z <= k.z0 && z >= k.z1) return k; for (const k of K) if (!k.black && x >= k.x0 && x <= k.x1 && z <= k.z0 && z >= k.z1) return k; return null; };
  function down(k, id, v) { k.by.add(id); if (k.h) { k.h.stop(); k.h = null; } k.h = piano(k.m, v, (k.x0 + k.x1) / 2); glow(k, .6 + v * .4); }
  function up(k, id) { k.by.delete(id); if (k.by.size) return; if (k.h) { if (pedal) held.push(k.h); else k.h.stop(); k.h = null; } }
  function pianoTips(dt) {
    for (const [id, [p, q]] of pts) { if (id.endsWith('p')) continue; const st = tip.get(id) || {}; tip.set(id, st); const k = keyAt(p.x, p.z), inside = k && p.y < k.top - .004 && p.y > k.top - .07;
      if (inside && st.k !== k) { const fromAbove = q.y >= k.top - .004, slid = !!st.k; if (st.k) { up(st.k, id); st.k = null; } if (fromAbove || slid) { const v = clamp(.2 + Math.max(0, (q.y - p.y) / (dt || .014)) * .9, slid ? .45 : .2, 1); down(k, id, v); st.k = k; } }
      else if (st.k && (k !== st.k || p.y > st.k.top - .001)) { up(st.k, id); st.k = null; } }
    for (const [id, st] of tip) if (!pts.has(id) && st.k) { up(st.k, id); st.k = null; }
    for (const k of inst.piano.keys) { const t = k.by.size ? 1 : 0; k.d += (t - k.d) * Math.min(1, dt * (t ? 40 : 18)); k.mesh.rotation.x = k.d * (k.black ? .085 : .06); }
  }
  // ---------- drums and bars: a hit is a hand crossing the surface toward it, fast enough ----------
  function strike(o, kind, v, side) { if ((o.cd[side] || 0) > 0) return; o.cd[side] = .075; glow(o, .5 + v * .5); o.wob = 1; if (kind === 'bar') xylo(o.m, v, (o.x0 + o.x1) / 2); else DRUM[o.snd](v, o.sx, o.f); }
  function surfaces(dt) {
    const pads = cur === 'drums' ? inst.drums.pads : null, bars = cur === 'xylo' ? inst.xylo.bars : null; (pads || bars).forEach((o) => { for (const k in o.cd) o.cd[k] -= dt; });
    for (const [id, [p, q]] of pts) { const side = id[0];
      if (pads) for (const o of pads) { a.copy(p).sub(o.c); b.copy(q).sub(o.c); const d = a.dot(o.n), pd = b.dot(o.n); if (!(pd > 0 && d <= .004 && d > -.1)) continue; c.copy(a).addScaledVector(o.n, -d); if (c.length() > o.r * 1.06) continue; const sp = (pd - d) / (dt || .014); if (sp > .35) strike(o, 'pad', clamp(.12 + sp * .33, .12, 1), side); }
      if (bars) for (const o of bars) { if (!(q.y > o.top && p.y <= o.top + .004 && p.y > o.top - .08 && p.x >= o.x0 - .004 && p.x <= o.x1 + .004 && p.z <= o.z0 && p.z >= o.z1)) continue; const sp = (q.y - p.y) / (dt || .014); if (sp > .3) strike(o, 'bar', clamp(.15 + sp * .4, .15, 1), side); } }
  }

  // ---------- pointer and keyboard, for phones and computers ----------
  const prj = V(); function poly(list, cam, W, H) { return list.map((v) => { prj.copy(v).add(root.position).project(cam); return [(prj.x + 1) / 2 * W, (1 - prj.y) / 2 * H, prj.z]; }); }
  const inPoly = (x, y, P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = !s; } return s; };
  function pick(x, y, cam) { const W = innerWidth, H = innerHeight;
    if (cur === 'piano') { const ks = inst.piano.keys.slice().sort((p, q) => q.black - p.black); for (const k of ks) if (inPoly(x, y, poly([V(k.x0, k.top, k.z0), V(k.x1, k.top, k.z0), V(k.x1, k.top, k.z1), V(k.x0, k.top, k.z1)], cam, W, H))) return k; return null; }
    if (cur === 'xylo') { for (const k of inst.xylo.bars.slice().sort((p, q) => q.black - p.black)) if (inPoly(x, y, poly([V(k.x0, k.top, k.z0), V(k.x1, k.top, k.z0), V(k.x1, k.top, k.z1), V(k.x0, k.top, k.z1)], cam, W, H))) return k; return null; }
    let best = null, bd = 9; for (const o of inst.drums.pads) { const u = V(1, 0, 0), w = V().crossVectors(o.n, u).normalize(); u.crossVectors(w, o.n).normalize(); const ring = []; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; ring.push(o.c.clone().addScaledVector(u, Math.cos(t) * o.r).addScaledVector(w, Math.sin(t) * o.r)); } const P = poly(ring, cam, W, H); if (inPoly(x, y, P)) { const z = P.reduce((s, q) => s + q[2], 0) / 16; if (z < bd) { bd = z; best = o; } } } return best; }
  function press(o, id, v = .75) { if (!o) return; if (cur === 'piano') down(o, id, v); else if (cur === 'xylo') strike(o, 'bar', v, id); else strike(o, 'pad', v, id); }
  const KEYS = { piano: [..."zsxdcvgbhnjm,l.;/"].concat([..."q2w3er5t6y7ui9o0p[=]"]), drums: { ' ': 'kick', f: 'snare', j: 'snare', d: 'hat', s: 'hat', g: 'tom1', h: 'tom2', k: 'floor', a: 'crash', l: 'ride', ';': 'ride' } };
  function keyTarget(ch) { if (cur === 'drums') { const n = KEYS.drums[ch]; return n ? inst.drums.pads.find((o) => o.name === n) : null; } const i = KEYS.piano.indexOf(ch); if (i < 0) return null; const base = cur === 'piano' ? 60 : 72, m = i < 17 ? base + i : base + 12 + i - 17; return (cur === 'piano' ? inst.piano.keys : inst.xylo.bars).find((k) => k.m === m) || null; }

  return {
    root, get cur() { return cur; }, get pedal() { return pedal; }, off,
    enter(name) { wake(); cur = name; root.visible = true; for (const k in inst) inst[k].g.visible = k === name; pts.clear(); tip.clear(); },
    leave() { root.visible = false; cur = null; this.release(); },
    release() { for (const k of inst.piano.keys) { k.by.clear(); if (k.h) { k.h.stop(); k.h = null; } } held.forEach((h) => h.stop()); held = []; tip.clear(); ptrs.clear(); },
    setPedal(on) { pedal = on; if (!on) { held.forEach((h) => h.stop()); held = []; } },
    place(eye) { const I = inst[cur]; root.position.set(0, eye - .5 + off.y, (I ? I.z : 0) + off.z); },
    update(dt, list) { // list: [id, x, y, z] in world space, id like L0..L4 (fingertips) and Lp (palm)
      if (!cur) return; const seen = new Set(); for (const [id, x, y, z] of list) { a.set(x, y, z).sub(root.position); const e = pts.get(id); if (e) { e[1].copy(e[0]); e[0].copy(a); } else pts.set(id, [a.clone(), a.clone()]); seen.add(id); } for (const id of [...pts.keys()]) if (!seen.has(id)) pts.delete(id);
      if (cur === 'piano') pianoTips(dt); else surfaces(dt); fade(dt);
    },
    cam(cam, portrait) { const I = inst[cur]; if (!I) return; const [h, back, look] = I.cam, k = portrait ? 1.4 : 1; cam.position.set(0, root.position.y + h * k * .9, root.position.z + back * k); cam.lookAt(0, root.position.y, root.position.z + look); },
    tapDown(id, x, y, cam) { const o = pick(x, y, cam); if (!o) return false; ptrs.set(id, o); press(o, 'P' + id, .78); return true; },
    tapUp(id) { const o = ptrs.get(id); ptrs.delete(id); if (o && cur === 'piano') up(o, 'P' + id); },
    keyDown(ch) { if (hold.has(ch)) return false; const o = keyTarget(ch); if (!o) return false; hold.add(ch); press(o, 'K' + ch, .8); return true; },
    keyUp(ch) { if (!hold.delete(ch)) return; const o = keyTarget(ch); if (o && cur === 'piano') up(o, 'K' + ch); }
  };
}
