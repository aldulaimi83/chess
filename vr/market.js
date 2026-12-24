// The living market behind the Juice Rush stall. Everything moves from one clock and is drawn in few calls, so an older Quest 2 keeps up.
import { T, V, canvasTex } from './core.js?v=5';
const M = new T.Matrix4(), O = new T.Object3D(), C = new T.Color();
const glow = (o = {}) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, ...o });

function peopleTex() { // 4 shoppers, 2 walking frames each
  return canvasTex(1024, 512, (g) => {
    const P = [['#2f6f8f', '#e9d9b8', 0], ['#8a2f52', '#8a2f52', 1], ['#d8d2c4', '#c23b3b', 2], ['#3e7a4a', '#2a2233', 3]], skin = ['#c98f62', '#d9a57a', '#a8703f', '#e0b088'];
    P.forEach(([robe, head, k], i) => { for (let f = 0; f < 2; f++) {
      g.save(); g.translate(i * 256 + 128, f * 256); const s = f ? 1 : -1;
      g.fillStyle = '#1a1216'; g.beginPath(); g.ellipse(-16 * s - 4, 244, 17, 8, 0, 0, 7); g.ellipse(18 * s + 4, 244, 17, 8, 0, 0, 7); g.fill();
      g.fillStyle = robe; g.beginPath(); g.moveTo(-26, 78); g.quadraticCurveTo(0, 62, 26, 78); g.lineTo(38 + 6 * s, 238); g.lineTo(-38 + 6 * s, 238); g.fill(); g.fillStyle = '#0002'; g.beginPath(); g.moveTo(4, 90); g.lineTo(16 * s, 238); g.lineTo(16 * s + 14, 238); g.fill();
      g.strokeStyle = robe; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 90); g.lineTo(-30 - 8 * s, 146); g.moveTo(20, 90); g.lineTo(34 - 6 * s, 140); g.stroke(); g.fillStyle = skin[i]; g.beginPath(); g.arc(-30 - 8 * s, 154, 8, 0, 7); g.arc(34 - 6 * s, 148, 8, 0, 7); g.fill();
      g.beginPath(); g.arc(0, 46, 22, 0, 7); g.fill(); g.fillStyle = head;
      if (k === 1) { g.beginPath(); g.arc(0, 44, 28, Math.PI * .85, Math.PI * 2.15); g.lineTo(27, 80); g.lineTo(-27, 80); g.fill(); g.fillStyle = skin[i]; g.beginPath(); g.ellipse(4, 48, 14, 17, 0, 0, 7); g.fill(); }
      else if (k === 2) { g.beginPath(); g.arc(0, 42, 25, Math.PI, 0); g.lineTo(26, 74); g.lineTo(12, 40); g.lineTo(-22, 40); g.lineTo(-28, 74); g.fill(); g.fillStyle = '#111'; g.fillRect(-25, 32, 50, 6); }
      else if (k === 3) { g.beginPath(); g.arc(0, 40, 23, Math.PI, 0); g.fill(); }
      else { g.beginPath(); g.ellipse(0, 28, 25, 13, 0, 0, 7); g.fill(); }
      if (k === 0) { g.fillStyle = '#b5793a'; g.beginPath(); g.arc(-38, 160, 17, 0, Math.PI); g.fill(); ['#ff9420', '#e02a35', '#f7de22'].forEach((c, q) => { g.fillStyle = c; g.beginPath(); g.arc(-48 + q * 10, 156, 7, 0, 7); g.fill(); }); }
      g.restore(); } });
  });
}
const uvCell = (geo, x0, y0, w, h) => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, x0 + u.getX(i) * w, y0 + u.getY(i) * h); return geo; };

export function market(world) {
  const parts = [];
  // --- shoppers strolling past, on two lanes ---
  const pt = peopleTex(), pm = new T.MeshBasicMaterial({ map: pt, transparent: true, alphaTest: .4, side: T.DoubleSide, color: '#b9a4c4' }), walkers = [];
  for (let i = 0; i < 9; i++) {
    const k = i % 4, frames = [0, 1].map((f) => { const m = new T.Mesh(uvCell(new T.PlaneGeometry(1.7, 1.7), k / 4, f ? 0 : .5, .25, .5), pm); world.add(m); return m; });
    walkers.push({ frames, z: -5.2 - (i % 3) * 1.1, sp: (i % 2 ? 1 : -1) * (.42 + (i * 37 % 10) * .035), x0: i * 2.35, h: .94 + (i * 13 % 5) * .03 });
  }
  parts.push((t) => { for (const w of walkers) { const W = 21, x = (((w.x0 + t * w.sp) % W) + W) % W - W / 2, step = t * 2.6 * Math.abs(w.sp) / .5 + w.x0, on = Math.floor(step) & 1; w.frames.forEach((m, f) => { m.visible = f === on; if (f === on) { m.position.set(x, .85 * w.h + Math.abs(Math.sin(step * Math.PI)) * .03, w.z); m.scale.set(w.sp > 0 ? w.h : -w.h, w.h, 1); } }); } });

  // --- shops across the street, with awnings and warm windows ---
  const shopT = canvasTex(1024, 256, (g) => { for (let i = 0; i < 4; i++) { g.save(); g.translate(i * 256, 0); g.fillStyle = ['#4a2c3f', '#2f3a5c', '#5a3a26', '#2e4a44'][i]; g.fillRect(0, 0, 256, 256); const l = g.createRadialGradient(128, 170, 10, 128, 170, 130); l.addColorStop(0, '#ffdf94'); l.addColorStop(1, '#c4662a'); g.fillStyle = l; g.fillRect(28, 96, 200, 130); g.fillStyle = '#5a2f18'; g.fillRect(16, 190, 224, 66);
    for (let r = 0; r < 2; r++) for (let q = 0; q < 9; q++) { g.fillStyle = [['#ff9420', '#e02a35', '#f7de22'], ['#d94f9a', '#5ac8e8', '#ffd23d'], ['#c98a3a', '#e8c27a', '#8a4a22'], ['#7ed321', '#d9264a', '#ff9277']][i][(q + r) % 3]; g.beginPath(); g.arc(34 + q * 23, 184 - r * 34, 11, 0, 7); g.fill(); }
    for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#fff3dc' : ['#d42f3d', '#2f77c9', '#e08a1f', '#2fa06a'][i]; g.beginPath(); g.moveTo(q * 32, 48); g.lineTo(q * 32 + 32, 48); g.lineTo(q * 32 + 32, 92); g.arc(q * 32 + 16, 92, 16, 0, Math.PI); g.fill(); } g.restore(); } });
  const shopM = new T.MeshBasicMaterial({ map: shopT, color: '#a893b0' }); for (let i = 0; i < 7; i++) { const m = new T.Mesh(uvCell(new T.PlaneGeometry(2.9, 2.9), (i % 4) / 4, 0, .25, 1), shopM), a = (i - 3) * .33; m.position.set(Math.sin(a) * 9.6, 1.45, -Math.cos(a) * 9.6); m.rotation.y = -a; world.add(m); }

  // --- paper lanterns drifting up into the night ---
  const NL = 22, lan = new T.InstancedMesh(new T.CylinderGeometry(.15, .1, .3, 8), glow({ transparent: false, depthWrite: true }), NL); lan.frustumCulled = false; world.add(lan); const L = [];
  for (let i = 0; i < NL; i++) { L.push({ a: (i / NL - .5) * 3.6, r: 7.5 + (i * 29 % 10) * .55, o: i * 1.73 % 10, v: .16 + (i * 7 % 5) * .03 }); lan.setColorAt(i, C.set(['#ffb14a', '#ff8a3d', '#ffd27a'][i % 3])); }
  parts.push((t) => { L.forEach((l, i) => { const y = (l.o + t * l.v) % 10, a = l.a + Math.sin(t * .13 + i) * .06; O.position.set(Math.sin(a) * l.r, y - .4, -Math.cos(a) * l.r); O.rotation.set(Math.sin(t * .7 + i) * .1, 0, Math.cos(t * .6 + i) * .1); O.scale.setScalar(Math.min(1, y * .8, (10 - y) * .8)); O.updateMatrix(); lan.setMatrixAt(i, O.matrix); }); lan.instanceMatrix.needsUpdate = true; });

  // --- coloured lamps swinging under the awning ---
  const lamps = [-1.5, -.95, .95, 1.5].map((x, i) => { const p = new T.Group(), c = ['#35c8ff', '#ff5fa2', '#4dff88', '#ffb81f'][i], s = new T.Mesh(new T.CylinderGeometry(.004, .004, .3, 4), new T.MeshBasicMaterial({ color: '#c9a25a' })), b = new T.Mesh(new T.SphereGeometry(.075, 10, 8), new T.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: .7 })); s.position.y = -.15; b.position.y = -.36; b.scale.y = 1.35; p.add(s, b); p.position.set(x, 2.72, -1.75); world.add(p); return p; });
  parts.push((t) => lamps.forEach((p, i) => { p.rotation.z = Math.sin(t * 1.1 + i * 1.7) * .16; p.rotation.x = Math.cos(t * .8 + i) * .08; }));

  // --- a flying carpet crossing the sky ---
  const cg = new T.PlaneGeometry(1.7, .95, 10, 1); cg.rotateX(-Math.PI / 2); const cp = cg.attributes.position, carpet = new T.Group();
  carpet.add(new T.Mesh(cg, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, map: canvasTex(256, 144, (g, w, h) => { g.fillStyle = '#b3202e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd23d'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#2f77c9'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 44, 40); g.lineTo(58 + i * 44, 72); g.lineTo(40 + i * 44, 104); g.lineTo(22 + i * 44, 72); g.fill(); } }) })));
  const rider = new T.Mesh(uvCell(new T.PlaneGeometry(1.1, 1.1), 0, .5, .25, .5), new T.MeshBasicMaterial({ map: pt, transparent: true, alphaTest: .4, side: T.DoubleSide, fog: false })); rider.position.y = .5; carpet.add(rider); world.add(carpet);
  parts.push((t) => { const u = (t % 34) / 34, a = (u - .5) * 3.2; carpet.visible = u < .97; carpet.position.set(Math.sin(a) * 8.5, 4.3 + Math.sin(t * .8) * .35, -Math.cos(a) * 8.5); carpet.rotation.set(0, -a, Math.sin(t * .8 + 1) * .08); for (let i = 0; i < cp.count; i++) cp.setY(i, Math.sin(cp.getX(i) * 4 - t * 6) * .06); cp.needsUpdate = true; });

  // --- a flock of birds ---
  const NB = 9, wing = new T.BufferGeometry(); wing.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, -.07, 0, 0, .09, .34, 0, .03]), 3)); const birds = new T.InstancedMesh(wing, new T.MeshBasicMaterial({ color: '#d8c8f0', side: T.DoubleSide, fog: false }), NB * 2); birds.frustumCulled = false; world.add(birds);
  parts.push((t) => { const a0 = t * .11; for (let i = 0; i < NB; i++) { const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, a = Math.sin(a0) * 1.7 - Math.sign(Math.cos(a0)) * row * .055, r = 11 + sd * row * .32; for (let s = 0; s < 2; s++) { O.position.set(Math.sin(a) * r, 6 + Math.sin(t * .5 + row) * .25, -Math.cos(a) * r); O.rotation.set(0, -a - Math.sign(Math.cos(a0)) * Math.PI / 2, 0); O.scale.set(s ? 1 : -1, 1, 1); O.updateMatrix(); M.makeRotationZ((s ? 1 : 1) * Math.sin(t * 9 + i) * .6); O.matrix.multiply(M); birds.setMatrixAt(i * 2 + s, O.matrix); } } birds.instanceMatrix.needsUpdate = true; });

  // --- steam from the tea pot, and a sleepy cat with a moving tail ---
  const pot = new T.MeshPhongMaterial({ color: '#d9a544', shininess: 90 }), pb = new T.Mesh(new T.SphereGeometry(.085, 14, 10), pot), pl = new T.Mesh(new T.ConeGeometry(.045, .09, 10), pot), ps = new T.Mesh(new T.CylinderGeometry(.012, .02, .14, 8), pot); pb.position.set(.42, .74, -1.62); pl.position.set(.42, .85, -1.62); ps.position.set(.52, .78, -1.62); ps.rotation.z = -.8; world.add(pb, pl, ps);
  const NS = 7, puffs = new T.InstancedMesh(new T.IcosahedronGeometry(.03, 1), glow({ color: '#ffffff', opacity: .16 }), NS); puffs.frustumCulled = false; world.add(puffs);
  parts.push((t) => { for (let i = 0; i < NS; i++) { const k = (t * .28 + i / NS) % 1; O.position.set(.57 + Math.sin(t + i * 2) * .025 * k, .84 + k * .42, -1.62); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.sin(k * Math.PI) * (1 + k * 1.4)); O.updateMatrix(); puffs.setMatrixAt(i, O.matrix); } puffs.instanceMatrix.needsUpdate = true; });
  const fur = new T.MeshLambertMaterial({ color: '#d98a3a' }), cat = new T.Group(), add = (geo, x, y, z, sx, sy, sz, p = cat) => { const m = new T.Mesh(geo, fur); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; }, ball = new T.SphereGeometry(1, 12, 9), ear = new T.ConeGeometry(.026, .05, 4);
  const body = add(ball, 0, .07, 0, .15, .075, .085), hd = new T.Group(); hd.position.set(-.15, .12, .03); cat.add(hd); add(ball, 0, 0, 0, .06, .055, .055, hd); add(ear, -.03, .055, 0, 1, 1, 1, hd); add(ear, .03, .055, 0, 1, 1, 1, hd); const eyeM = new T.MeshBasicMaterial({ color: '#caff5a' }), eyes = [-.022, .022].map((x) => { const e = new T.Mesh(ball, eyeM); e.position.set(x, .008, .05); e.scale.set(.01, .012, .006); hd.add(e); return e; });
  const tail = [0, 1, 2, 3].reduce((l, i) => { const g = new T.Group(); g.position.set(i ? .055 : .13, i ? 0 : .06, 0); (i ? l[i - 1] : cat).add(g); add(ball, .03, 0, 0, .04, .016, .016, g); l.push(g); return l; }, []); cat.position.set(-1.0, .66, -1.52); world.add(cat);
  parts.push((t) => { body.scale.y = .075 + Math.sin(t * 1.8) * .004; tail.forEach((g, i) => { g.rotation.z = .3 + Math.sin(t * 1.6 - i * .7) * .28; }); hd.rotation.y = Math.sin(t * .35) * .6; const bl = t % 4.2 < .16 ? .1 : 1; eyes.forEach((e) => { e.scale.y = .012 * bl; }); });

  // --- fireworks, for big combos and new records ---
  const NF = 160, fw = new T.InstancedMesh(new T.IcosahedronGeometry(.06, 0), glow({ transparent: false, depthWrite: true }), NF), F = Array.from({ length: NF }, () => ({ p: V(), v: V(), l: 0 })); let fi = 0; fw.frustumCulled = false; O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < NF; i++) { fw.setMatrixAt(i, O.matrix); fw.setColorAt(i, C.set('#fff')); } fw.visible = false; world.add(fw); let lastT = 0;
  parts.push((t) => { const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t; if (!fw.visible) return; let any = false; F.forEach((f, i) => { if (f.l <= 0) return; f.l -= dt; any = true; f.v.y -= 1.6 * dt; f.v.multiplyScalar(1 - dt * .9); f.p.addScaledVector(f.v, dt); O.position.copy(f.p); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(0, Math.min(1, f.l * 1.4))); O.updateMatrix(); fw.setMatrixAt(i, O.matrix); }); fw.instanceMatrix.needsUpdate = true; fw.visible = any; });
  return {
    update(t) { for (const f of parts) f(t); },
    firework(n = 1) { const cols = ['#ff4d6d', '#ffd23d', '#4dff88', '#58c9ef', '#c14bf0']; for (let k = 0; k < n; k++) { const a = (Math.random() - .5) * 1.5, c = cols[Math.floor(Math.random() * 5)], x = Math.sin(a) * 9, y = 4.6 + Math.random() * 1.6, z = -Math.cos(a) * 9; for (let i = 0; i < 40; i++) { const j = fi++ % NF, f = F[j], u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), b = Math.random() * 6.283; f.p.set(x, y, z); f.v.set(Math.cos(b) * q, u, Math.sin(b) * q).multiplyScalar(2 + Math.random() * .5); f.l = 1.1 + Math.random() * .5; fw.setColorAt(j, C.set(c)); } } fw.instanceColor.needsUpdate = true; fw.visible = true; }
  };
}
