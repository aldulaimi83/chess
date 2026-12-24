// Starcradle sound: every note is made here, no audio files. Plucked light-strings, a hall echo, and a band that grows as creatures wake.
import { audio, clamp } from './core.js?v=5';
let ac = null, bus, send, muted = true, pluckB, step = 0, nextT = 0, walk = 4;
export const SCALES = [[0, 2, 4, 7, 9], [0, 2, 5, 7, 9], [0, 1, 4, 5, 7], [0, 3, 5, 7, 10], [0, 2, 4, 7, 11]], ROOTS = [57, 53, 55, 57, 53];
let scale = SCALES[0], root = ROOTS[0];
export const setKey = (w) => { scale = SCALES[w % 5]; root = ROOTS[w % 5]; };
export const note = (i) => root + scale[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
export function wake() {
  muted = false; const a = audio(); if (!a || ac) return; ac = a; bus = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .85; bus.connect(g).connect(ac.destination);
  const n = ac.sampleRate * 2.4, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .45; d[i] = lp * (1 - i / n) ** 3.2; } } const cv = ac.createConvolver(); cv.buffer = ir; send = ac.createGain(); send.gain.value = .55; send.connect(cv).connect(bus);
  const sr = ac.sampleRate, N = Math.round(sr / 220), len = Math.round(sr * 2.6); pluckB = ac.createBuffer(1, len, sr); const o = pluckB.getChannelData(0), r = new Float32Array(N); let q = 0; for (let i = 0; i < N; i++) { q += ((Math.random() * 2 - 1) - q) * .55; r[i] = q; } for (let i = 0, p = 0; i < len; i++) { const v = r[p], w = r[(p + 1) % N]; o[i] = v * Math.min(1, (len - i) / 4000); r[p] = (v + w) * .4985; p = (p + 1) % N; } let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < len; i++) o[i] /= m;
}
export const mute = (v) => { muted = v; };
const ok = () => ac && !muted;
function chain(x, v, wet = 1) { const g = ac.createGain(); g.gain.value = v; let e = g; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(x, -.8, .8); g.connect(p); e = p; } e.connect(bus); if (wet) { const s = ac.createGain(); s.gain.value = wet; e.connect(s).connect(send); } return g; }
export function pluck(midi, v = .5, x = 0, at = 0, bright = 4200) { if (!ok()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = pluckB; s.playbackRate.value = 2 ** ((midi - 57) / 12); f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(700, t + 1.4); s.connect(f).connect(chain(x, v)); s.start(t); }
export function osc(midi, d, { type = 'sine', v = .1, at = 0, a = .02, to = 0, x = 0, wet = 1, vib = 0 } = {}) { if (!ok()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = chain(x, 0, wet), f = 440 * 2 ** ((midi - 69) / 12); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(440 * 2 ** ((to - 69) / 12), t + d); if (vib) { const l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = 5; k.gain.value = f * .012 * vib; l.connect(k).connect(o.frequency); l.start(t); l.stop(t + d); } g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * .5)); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); o.start(t); o.stop(t + d + .03); }
export function hit(f0, f1, d, v, at = 0, x = 0) { if (!ok()) return; const t = ac.currentTime + at, n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f).connect(chain(x, v, .5)); s.start(t); }
export const FX = {
  bell(i, v = .12, at = 0, x = 0) { const m = note(i) + 24; osc(m, 1.1, { v, at, x, a: .004 }); osc(m + 19, .5, { v: v * .35, at, x, a: .004 }); },
  chord() { [0, 2, 3, 5, 7].forEach((i, k) => { pluck(note(i), .5, (k - 2) * .3, k * .07); FX.bell(i, .06, k * .07); }); },
  home(i) { FX.bell(i, .14); FX.bell(i + 2, .1, .09); FX.bell(i + 5, .08, .18); }, link() { for (let i = 0; i < 5; i++) pluck(note(i), .35, (i - 2) * .2, i * .06); }, snap() { osc(50, .25, { type: 'triangle', v: .12, to: 38 }); hit(900, 200, .12, .2); },
  drop() { osc(76, .5, { v: .09, to: 60, vib: 2 }); }, giggle(x = 0) { [84, 88, 86, 91].forEach((m, i) => osc(m, .09, { v: .05, at: i * .07, x, to: m + 3 })); }, clap() { hit(1800, 300, .25, .7); osc(40, .9, { v: .35, to: 30, a: .005 }); for (let i = 0; i < 5; i++) FX.bell(i + 3, .05, .05 + i * .04); }, pop() { osc(62, .14, { v: .22, to: 86, a: .004 }); hit(2500, 900, .06, .2); }, moth() { osc(48, .5, { type: 'triangle', v: .07, to: 43, vib: 5 }); }, shoo() { [79, 76, 81].forEach((m, i) => osc(m, .1, { type: 'triangle', v: .07, at: i * .06, to: m - 7 })); }, purr() { for (let i = 0; i < 5; i++) hit(140, 90, .07, .3, i * .09); FX.bell(7, .05); }, comet() { osc(96, .9, { v: .06, to: 72 }); },
  call(k) { if (k === 0) { osc(74, .3, { type: 'triangle', v: .14, to: 81 }); osc(79, .35, { type: 'triangle', v: .12, at: .3, to: 72 }); } else if (k === 1) { osc(45, 2.6, { v: .3, to: 57, a: .4, vib: 1 }); osc(57, 2.2, { v: .16, at: 1.8, to: 50, a: .5, vib: 2 }); } else if (k === 2) { osc(50, .9, { type: 'sawtooth', v: .07, to: 46, a: .1, vib: 3 }); osc(53, 1, { type: 'triangle', v: .13, at: .8, to: 48, vib: 3 }); } else if (k === 3) { for (let i = 0; i < 3; i++) osc(93 - i * 2, .3, { v: .08, at: i * .28, to: 86 - i * 2 }); } else { for (let i = 0; i < 9; i++) { FX.bell(i, .08, i * .09); pluck(note(i), .3, 0, i * .09); } osc(60, 2.4, { v: .16, to: 72, a: .3, vib: 2 }); } }
};
// the band: each awake creature adds its own part, always in the key of the sky you are in
export function band(awake, energy = 1) {
  if (!ok()) return; const S = 60 / 84 / 4, now = ac.currentTime; if (nextT < now - 1) nextT = now + .05;
  while (nextT < now + .16) { const at = nextT - now, k = step % 16, bar = Math.floor(step / 16) % 4, v = energy;
    if (step % 64 === 0) [0, 2, 5].forEach((i, q) => osc(note(i) - 12, S * 66, { v: .028 * v, at, a: 2.5, x: (q - 1) * .5 })); if (step % 64 === 32) [0, 3, 6].forEach((i, q) => osc(note(i) - 12, S * 34, { v: .024 * v, at, a: 1.6, x: (1 - q) * .5 }));
    if (awake[0]) { const p = { 0: 0, 3: 2, 6: 3, 10: 1, 12: 4 }[k]; if (p !== undefined) pluck(note(p + bar % 2 * 2), .13 * v, -.5, at, 1800); }
    if (awake[1] && k === 0) osc(note(bar === 3 ? 3 : 0) - 24, S * 15, { v: .13 * v, at, a: .15, wet: .4 });
    if (awake[2]) { if (k === 0 || k === 8) { osc(43, .3, { v: .24 * v, at, to: 33, a: .004, wet: .3 }); } else if (k === 2 || k === 6 || k === 12 || (bar === 3 && k > 12)) hit(2600, 1500, .07, .22 * v, at, .4); }
    if (awake[3] && k % 4 === 0 && (bar < 3 || k < 8)) { walk = clamp(walk + Math.floor(Math.random() * 5) - 2, 2, 11); osc(note(walk) + 12, S * 4.2, { v: .038 * v, at, a: .07, x: .5, vib: 1.4 }); }
    if (awake[4] && k % 2 === 0) FX.bell([0, 3, 5, 7, 8, 7, 5, 3][k / 2] + (bar % 2), .02 * v, at, Math.sin(step) * .7);
    nextT += S; step++; }
}
