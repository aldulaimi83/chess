// Glowing hands drawn from the 25 real finger joints, plus a made-up open hand for controllers, screens and the demo.
import { T, V } from './core.js?v=5';
import { night, haloTex, add } from './cradle-sky.js?v=1';
const O = new T.Object3D(), a = V(), b = V(), c = V(), n = V(), UP = V(0, 1, 0); export const TIPS = [4, 9, 14, 19, 24];
const LINK = []; for (let f = 0; f < 5; f++) { const o = f ? 5 * f : 1; LINK.push([0, o]); for (let k = 0; k < (f ? 4 : 3); k++) LINK.push([o + k, o + k + 1]); } LINK.push([6, 11], [11, 16], [16, 21], [2, 6]);
const RAD = (i) => (i === 0 ? .025 : i < 5 ? .0145 - (i === 4 ? .004 : 0) : [.021, .0158, .0125, .0108, .0092][i % 5]);
export function fakeHand(J, p, dir, spread) { // open hand: palm at p, fingers along dir, thumb side along spread
  n.crossVectors(dir, spread); const at = (i, f, w) => { J[i * 3] = p.x + dir.x * f + spread.x * w; J[i * 3 + 1] = p.y + dir.y * f + spread.y * w; J[i * 3 + 2] = p.z + dir.z * f + spread.z * w; };
  at(0, -.075, 0); [[0, .035], [.03, .055], [.055, .07], [.078, .08]].forEach(([f, w], k) => at(1 + k, f - .035, w)); [[.028, .092], [.0095, .1], [-.0095, .094], [-.028, .074]].forEach(([w, l], k) => { const o = 5 + k * 5; at(o, -.03, w * .7); at(o + 1, .03, w); at(o + 2, .03 + l * .45, w * 1.12); at(o + 3, .03 + l * .75, w * 1.2); at(o + 4, .03 + l, w * 1.25); });
}
export class Hand {
  constructor(parent, side, body, rim) {
    const m = night(body, rim, { stars: 0, glow: .16 }); this.m = m; this.side = side; this.J = new Float32Array(75); this.S = new Float32Array(75); this.palm = V(); this.prev = V(); this.tip = V(); this.tprev = V(); this.vel = V(); this.sp = 0; this.peak = 0; this.ok = false; this.lost = 9; this.fresh = true; this.flash = 0;
    this.dots = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), m, 25); this.bones = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7, 1, true), m, 28); this.glow = new T.InstancedMesh(new T.PlaneGeometry(1, 1), add({ map: haloTex, color: rim, opacity: .8 }), 6); for (const x of [this.dots, this.bones, this.glow]) { x.frustumCulled = false; x.visible = false; parent.add(x); }
  }
  P(i, v) { return v.set(this.S[i * 3], this.S[i * 3 + 1], this.S[i * 3 + 2]); }
  get seen() { return this.ok || this.lost < .3; }
  update(dt) { // smooth when still, instant when fast; a short tracking gap keeps the swing going
    this.prev.copy(this.palm); this.tprev.copy(this.tip); this.flash = Math.max(0, this.flash - dt * 4);
    if (!this.ok) { this.lost += dt; if (this.lost < .16 && !this.fresh) { a.copy(this.vel).multiplyScalar(dt * (1 - this.lost / .16)); for (let i = 0; i < 75; i += 3) { this.S[i] += a.x; this.S[i + 1] += a.y; this.S[i + 2] += a.z; } this.palm.add(a); this.tip.add(a); } else { this.vel.set(0, 0, 0); this.sp = 0; } this.peak = Math.max(this.sp, this.peak - dt * 14); return; }
    const jump = this.fresh || this.lost > .3; a.set(this.J[33], this.J[34], this.J[35]); this.P(11, b); const sp = a.distanceTo(b) / (dt || .014), k = jump ? 1 : 1 - Math.exp(-dt * (24 + sp * 90)); for (let i = 0; i < 75; i++) this.S[i] += (this.J[i] - this.S[i]) * k;
    this.P(0, this.palm); this.P(11, b); this.palm.lerp(b, .65); this.P(14, this.tip); if (jump) { this.prev.copy(this.palm); this.tprev.copy(this.tip); this.vel.set(0, 0, 0); this.sp = 0; } else if (dt > 0) { b.copy(this.palm).sub(this.prev).lerp(c.copy(this.tip).sub(this.tprev), .5).divideScalar(dt + (this.lost < .3 ? this.lost : 0)); if (b.length() > 7) b.setLength(7); this.vel.lerp(b, 1 - Math.exp(-dt * 32)); this.sp = this.vel.length(); }
    this.peak = Math.max(this.sp, this.peak - dt * 14); this.fresh = false; this.lost = 0;
  }
  draw(head) {
    const on = this.seen; this.dots.visible = this.bones.visible = this.glow.visible = on; if (!on) return; this.m.u.uG.value = .16 + this.flash * .8;
    for (let i = 0; i < 25; i++) { this.P(i, O.position); O.quaternion.identity(); O.scale.setScalar(RAD(i)); O.updateMatrix(); this.dots.setMatrixAt(i, O.matrix); }
    LINK.forEach(([i, j], k) => { this.P(i, a); this.P(j, b); c.copy(b).sub(a); const l = c.length() || .001, r = (RAD(i) + RAD(j)) / 2; O.position.copy(a).add(b).multiplyScalar(.5); O.quaternion.setFromUnitVectors(UP, c.divideScalar(l)); O.scale.set(r, l, r); O.updateMatrix(); this.bones.setMatrixAt(k, O.matrix); });
    for (let k = 0; k < 6; k++) { if (k < 5) this.P(TIPS[k], O.position); else O.position.copy(this.palm); O.lookAt(head); O.scale.setScalar(k < 5 ? .06 : .3 + this.flash * .5); O.updateMatrix(); this.glow.setMatrixAt(k, O.matrix); } this.dots.instanceMatrix.needsUpdate = this.bones.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = true;
  }
}
