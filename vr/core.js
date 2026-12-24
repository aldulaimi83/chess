// Shared VR engine for the Youooo VR games (Meta Quest browser, WebXR).
// Handles the headset session, both hands or controllers, sound, signs, floating text and particles.
import * as T from './three-vr.js?v=2';
export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const seeded = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const store = {
  get(k, d) { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } }
};
export const track = (n) => { try { window.ytrack && window.ytrack(n); } catch (e) { /* ignore */ } };
export const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// ---------- Sound: generated, no files ----------
let ac = null, master = null;
export function audio() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .8; master.connect(g).connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume(); return ac;
}
function out(pos) { if (!pos || !ac.createStereoPanner) return master; const p = ac.createStereoPanner(); p.pan.value = clamp(pos.x / 1.6, -.9, .9); p.connect(master); return p; }
export function tone(f, d, type = 'triangle', v = .1, at = 0, slide = 0, pos) {
  if (!audio()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out(pos)); o.start(t); o.stop(t + d + .02);
}
export function noise(d, f0, f1, v, type = 'bandpass', at = 0, pos) {
  if (!audio()) return; const t = ac.currentTime + at, n = Math.max(1, Math.floor(ac.sampleRate * d)), b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0);
  for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.value = v; s.connect(f).connect(g).connect(out(pos)); s.start(t);
}

// ---------- Drawing helpers ----------
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
export class Sign { // a flat panel whose picture can be redrawn
  constructor(w, h, px = 512, o = {}) {
    this.c = document.createElement('canvas'); this.c.width = px; this.c.height = Math.round(px * h / w); this.g = this.c.getContext('2d'); this.tex = new T.CanvasTexture(this.c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: T.DoubleSide, ...o })); this.key = null;
  }
  draw(key, fn) { if (key === this.key) return; this.key = key; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.c.width, this.c.height); fn(this.g, this.c.width, this.c.height); this.tex.needsUpdate = true; }
}
export class Texts { // floating words that always face the player
  constructor(parent, font, n = 9) { this.font = font; this.i = 0; this.list = Array.from({ length: n }, () => { const s = new Sign(1.2, .3, 512, { depthTest: false }); s.mesh.renderOrder = 20; s.mesh.visible = false; parent.add(s.mesh); s.life = 0; return s; }); }
  pop(txt, pos, col = '#fff', size = 1, edge = 'rgba(0,0,0,.7)') {
    const s = this.list[this.i++ % this.list.length]; s.key = null;
    s.draw(txt, (g, w, h) => { let f = 92; g.font = `900 ${f}px ${this.font}`; const m = g.measureText(txt).width; if (m > w - 30) { f *= (w - 30) / m; g.font = `900 ${f}px ${this.font}`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = edge; g.strokeText(txt, w / 2, h / 2); g.fillStyle = col; g.fillText(txt, w / 2, h / 2); });
    s.mesh.position.copy(pos); s.size = size; s.life = 1.1; s.mesh.visible = true;
  }
  update(dt, head) { for (const s of this.list) { if (s.life <= 0) continue; s.life -= dt; s.mesh.position.y += dt * .25; const d = Math.max(.8, s.mesh.position.distanceTo(head)); s.mesh.scale.setScalar(s.size * d * .5 * Math.min(1, (1.1 - s.life) * 12)); s.mesh.material.opacity = Math.min(1, s.life * 2.5); s.mesh.lookAt(head); if (s.life <= 0) s.mesh.visible = false; } }
}
export class Bits { // juice and ink drops, drawn in one call
  constructor(parent, n = 420, r = .014) {
    this.n = n; this.m = new T.InstancedMesh(new T.IcosahedronGeometry(r, 0), new T.MeshBasicMaterial(), n); this.m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.m.frustumCulled = false; this.p = []; this.i = 0; this.o = new T.Object3D(); this.c = new T.Color(); this.low = 0;
    for (let i = 0; i < n; i++) { this.p.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }); this.m.setColorAt(i, this.c); this.hide(i); } parent.add(this.m);
  }
  hide(i) { this.o.scale.setScalar(0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }
  burst(pos, col, n, sp = 2, dir) { this.c.set(col); for (let k = 0; k < n; k++) { const i = this.i++ % this.n, p = this.p[i], a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = sp * (.25 + Math.random() * .9); p.x = pos.x; p.y = pos.y; p.z = pos.z; p.vx = Math.cos(a) * q * v + (dir ? dir.x : 0); p.vy = u * v + .5 + (dir ? dir.y : 0); p.vz = Math.sin(a) * q * v + (dir ? dir.z : 0); p.life = .45 + Math.random() * .55; p.s = .6 + Math.random() * 1.7; this.m.setColorAt(i, this.c); } this.m.instanceColor.needsUpdate = true; }
  update(dt) { for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { this.hide(i); continue; } p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.o.position.set(p.x, p.y, p.z); this.o.scale.setScalar(p.s * Math.min(1, p.life * 3)); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}

// ---------- The headset ----------
export function boot(o) { // { build(app), update(app, dt, t), pause(bool), onEnter(), onExit() }
  const canvas = document.getElementById('view'), ui = document.getElementById('ui'), btn = document.getElementById('enter'), msg = document.getElementById('msg');
  let renderer; try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { msg.textContent = 'This browser has 3D graphics turned off, so the VR scene can\u2019t show here.'; throw e; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(o.foveation === undefined ? 1 : o.foveation); if (o.sharp) renderer.xr.setFramebufferScaleFactor(o.sharp);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(70, 1, .05, 90); camera.position.set(0, 1.6, .6);
  const app = { renderer, scene, camera, head: V(0, 1.6, 0), headQ: new T.Quaternion(), eye: 1.6, hands: [], inVR: false, t: 0, session: null };
  const hands = app.hands = [0, 1].map((i) => {
    const h = { i, side: i ? 'right' : 'left', grip: renderer.xr.getControllerGrip(i), ray: renderer.xr.getController(i), pos: V(), prev: V(), vel: V(), q: new T.Quaternion(), trigger: false, squeeze: false, trigP: false, sqP: false, menuP: false, aP: false, _a: false, dir: V(0, 0, -1), on: false, bare: false, src: null, fresh: true, _m: false, seen: false, jp: V(), jq: new T.Quaternion(),
      pulse(s = .5, ms = 40) { try { const g = h.src && h.src.gamepad; const a = g && g.hapticActuators && g.hapticActuators[0]; if (a) a.pulse(s, ms); } catch (e) { /* no rumble */ } } };
    scene.add(h.grip); scene.add(h.ray);
    h.ray.addEventListener('connected', (e) => { h.src = e.data; h.side = e.data.handedness === 'left' ? 'left' : e.data.handedness === 'right' ? 'right' : i ? 'right' : 'left'; h.bare = !!e.data.hand; h.on = true; h.fresh = true; if (o.onHand) o.onHand(h); });
    h.ray.addEventListener('disconnected', () => { h.on = false; h.src = null; h.trigger = h.squeeze = false; });
    h.ray.addEventListener('selectstart', () => { if (h.bare) { h.trigger = h.trigP = h.squeeze = h.sqP = true; } }); h.ray.addEventListener('selectend', () => { if (h.bare) h.trigger = h.squeeze = false; });
    
    return h;
  });
  scene.add(camera); o.build(app);

  let base = null, needAlign = 0;
  function align(frame) { // the game always starts in front of you, wherever you stand or look
    const p = frame.getViewerPose(base); if (!p) return; const { position: s, orientation: r } = p.transform, yaw = Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.x * r.x + r.y * r.y));
    renderer.xr.setReferenceSpace(base.getOffsetReferenceSpace(new XRRigidTransform({ x: s.x, y: 0, z: s.z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }))); app.eye = clamp(s.y, .9, 2); needAlign = 0; hands.forEach((h) => { h.fresh = true; });
  }
  app.recenter = () => { needAlign = 2; };
  function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  let last = 0; const tmp = V(), rq = new T.Quaternion(), jx = V(), jy = V(), jz = V(), jm = new T.Matrix4();
  function readJoints(h, frame) { // palm position and pointing direction from the knuckles: steady with an open hand or a fist
    const hand = h.src && h.src.hand; if (!hand) return false; const ref = renderer.xr.getReferenceSpace(); if (h.jsrc !== hand) { h.jsrc = hand; h.js = [...hand.values()]; h.jmat = new Float32Array(400); h.jrad = new Float32Array(25).fill(.009); }
    try { if (!frame.fillPoses(h.js, ref, h.jmat)) return false; if (frame.fillJointRadii) frame.fillJointRadii(h.js, h.jrad); } catch (e) { return false; }
    const at = (v, i) => v.set(h.jmat[i * 16 + 12], h.jmat[i * 16 + 13], h.jmat[i * 16 + 14]); at(h.jp, 0); at(jz, 11).sub(h.jp); const len = jz.length(); if (!(len > .02 && len < .3)) return false; h.jp.addScaledVector(jz, .8);
    jz.multiplyScalar(-1 / len); at(jy, 6); at(jx, 21); jy.sub(jx); jx.crossVectors(jy, jz); if (jx.lengthSq() < 1e-8) return false; jx.normalize(); jy.crossVectors(jz, jx); h.jq.setFromRotationMatrix(jm.makeBasis(jx, jy, jz)); return true;
  }
  renderer.setAnimationLoop((ts, frame) => {
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; app.t += dt;
    if (frame && renderer.xr.isPresenting) {
      if (needAlign && --needAlign === 0) { if (!base) base = renderer.xr.getReferenceSpace(); align(frame); }
      const p = frame.getViewerPose(renderer.xr.getReferenceSpace()); if (p) { const a = p.transform; app.head.set(a.position.x, a.position.y, a.position.z); app.headQ.set(a.orientation.x, a.orientation.y, a.orientation.z, a.orientation.w); }
      for (const h of hands) {
        const joints = !!(o.joints && h.bare); h.seen = joints ? h.on && readJoints(h, frame) : h.on; if (joints && !h.seen) { h.fresh = true; h.menuP = h._m = false; continue; } // games that ask for joints get real finger data, and know when a hand is out of sight
        h.prev.copy(h.pos); if (joints) { h.pos.copy(h.jp); h.q.copy(h.jq); } else { h.grip.updateMatrixWorld(true); h.grip.getWorldPosition(h.pos); h.grip.getWorldQuaternion(h.q); } if (h.fresh) { h.prev.copy(h.pos); h.vel.set(0, 0, 0); h.fresh = false; }
        if (dt > 0) { tmp.copy(h.pos).sub(h.prev).divideScalar(dt); h.vel.lerp(tmp, .55); }
        const g = h.src && h.src.gamepad, m = joints ? !!(g && g.buttons[4] && g.buttons[4].pressed) : !!(g && !h.bare && ((g.buttons[4] && g.buttons[4].pressed) || (g.buttons[5] && g.buttons[5].pressed))); h.menuP = m && !h._m; h._m = m; h.dir.set(0, 0, -1).applyQuaternion(h.ray.getWorldQuaternion(rq));
        if (g && !h.bare) { // read the buttons directly: a light press counts, and nothing is missed
          const val = (k) => (g.buttons[k] ? Math.max(g.buttons[k].value || 0, g.buttons[k].pressed ? 1 : 0) : 0), tr = val(0) > (h.trigger ? .15 : .3), sq = val(1) > (h.squeeze ? .15 : .3), a = val(4) > .5; if (tr && !h.trigger) h.trigP = true; if (sq && !h.squeeze) h.sqP = true; h.trigger = tr; h.squeeze = sq; h.aP = a && !h._a; h._a = a;
        }
      }
    }
    const live = !app.session || app.session.visibilityState === 'visible';
    if (live) o.update(app, dt, app.t);
    hands.forEach((h) => { h.trigP = h.sqP = h.menuP = h.aP = false; });
    renderer.render(scene, camera);
  });

  async function enter() {
    audio(); btn.disabled = true;
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor', 'layers'] });
      app.session = s; base = null; await renderer.xr.setSession(s); app.inVR = true; needAlign = 12; ui.hidden = true; track('vr-enter');
      const rs = renderer.xr.getReferenceSpace(); if (rs && rs.addEventListener) rs.addEventListener('reset', () => { needAlign = 2; });
      s.addEventListener('end', () => { app.inVR = false; app.session = null; base = null; ui.hidden = false; btn.disabled = false; camera.position.set(0, 1.6, .6); camera.quaternion.set(0, 0, 0, 1); app.head.set(0, 1.6, 0); hands.forEach((h) => { h.on = false; }); resize(); if (o.onExit) o.onExit(app); });
      if (o.onEnter) o.onEnter(app);
    } catch (e) { btn.disabled = false; msg.textContent = 'VR could not start. Put the headset on, then press the button again.'; console.warn(e); }
  }
  btn.addEventListener('click', enter);
  const check = () => (navigator.xr ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false)).then((ok) => { btn.hidden = !ok; document.body.classList.toggle('no-vr', !ok); });
  check(); if (navigator.xr && navigator.xr.addEventListener) navigator.xr.addEventListener('devicechange', check);
  return app;
}
