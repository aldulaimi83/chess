// The INK RIOT cast, drawn by the same code as ink-riot.js (copied from it), turned into paper cutouts for VR.
import { canvasTex } from './core.js?v=3';
let ctx = null, boilK = 0;
const INK = '#111', RED = '#c8141c';
const hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const wob = (i = 0, amp = 1.2) => (hash(i, boilK) - .5) * 2 * amp;
const roundRect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const cx = (o) => o.x + o.w / 2, W = 960, H = 540;
function eyes(x, y, d, c = RED, r = 2.2, angry = true) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + d * 7, y, r, 0, 7); ctx.fill();
  if (angry) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 4, y - 6 + (d > 0 ? 0 : 2)); ctx.lineTo(x + 3, y - 3); ctx.moveTo(x + d * 7 + 4 * d, y - 6); ctx.lineTo(x + d * 7 - 3 * d, y - 3); ctx.stroke(); }
}
function drawFoeBody(type, e, t, flash) {
  const ink = flash ? '#fff' : INK, d = e.dir || 1;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (type === 'scribble') {
    const w = e.w, h = e.h;
    ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * 2.4 + boilK * .7, r = 9 + hash(i, boilK) * 4; ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 - 3 + Math.sin(a) * r * .9); }
    ctx.stroke();
    const s = Math.sin(t * 22); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(w / 2 - 3, h / 2 + 6); ctx.lineTo(w / 2 - 6 + s * 4, h); ctx.moveTo(w / 2 + 3, h / 2 + 6); ctx.lineTo(w / 2 + 6 - s * 4, h); ctx.stroke();
    eyes(w / 2 - 3 + d * 2, h / 2 - 5, 1, RED, 2, true);
  } else if (type === 'brute') {
    const w = e.w, h = e.h, up = e.st === 'wind' || e.st === 'grabbing';
    ctx.fillStyle = flash ? '#fff' : '#f6f1e4'; ctx.strokeStyle = ink; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(6, 22); ctx.quadraticCurveTo(w / 2, -2 + wob(3), w - 6, 22); ctx.quadraticCurveTo(w + 4, h * .6, w - 10, h - 16); ctx.lineTo(10, h - 16); ctx.quadraticCurveTo(-4, h * .6, 6, 22); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2 + d * 6, 14, 8, 0, 7); ctx.fill(); ctx.stroke();
    eyes(w / 2 + d * 6 - 3, 13, 1, RED, 1.8, true);
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w / 2 + d * 16, 30); ctx.lineTo(w / 2 + d * (up ? 34 : 26), up ? 8 : 52); ctx.moveTo(w / 2 - d * 16, 30); ctx.lineTo(w / 2 - d * (up ? 24 : 26), up ? 10 : 52); ctx.stroke();
    ctx.lineWidth = 6; const s = Math.sin(t * 6); ctx.beginPath(); ctx.moveTo(14, h - 16); ctx.lineTo(12 + s * 5, h); ctx.moveTo(w - 14, h - 16); ctx.lineTo(w - 12 - s * 5, h); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(12 + k * 6, 34 + k * 3); ctx.lineTo(18 + k * 6, 46 + k * 3); ctx.stroke(); }
  } else if (type === 'knight') {
    const w = e.w, h = e.h, s = Math.sin(t * 8) * (Math.abs(e.vx) > 10 ? 1 : 0);
    ctx.strokeStyle = ink; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(w / 2, 10, 8, 0, 7); ctx.moveTo(w / 2, 18); ctx.lineTo(w / 2, 38); ctx.moveTo(w / 2, 38); ctx.lineTo(w / 2 - 8 + s * 8, h); ctx.moveTo(w / 2, 38); ctx.lineTo(w / 2 + 8 - s * 8, h); ctx.stroke();
    ctx.fillStyle = ink; ctx.fillRect(w / 2 - 9, 2, 18, 6); ctx.fillStyle = RED; ctx.fillRect(w / 2 - 2, -6, 4, 8);
    const sw = e.st === 'act' ? 1 : e.st === 'wind' ? -1 : 0;
    ctx.save(); ctx.translate(w / 2 - d * 4, 26); ctx.rotate(-d * (sw > 0 ? -.2 : sw < 0 ? 2.2 : 1.2)); ctx.fillStyle = flash ? '#fff' : '#efe3b8'; ctx.fillRect(0, -3, 38, 7); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.strokeRect(0, -3, 38, 7); ctx.restore();
    if (e.stun <= 0 && e.st !== 'rec') { ctx.fillStyle = flash ? '#fff' : '#efe3b8'; const sx = d > 0 ? w - 4 : -8; ctx.fillRect(sx, 12, 12, 40); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(sx, 12, 12, 40); ctx.lineWidth = 1; for (let k = 16; k < 50; k += 5) { ctx.beginPath(); ctx.moveTo(sx, k); ctx.lineTo(sx + (k % 10 ? 4 : 7), k); ctx.stroke(); } }
    eyes(w / 2 - 3 + d * 2, 9, 1, RED, 1.6, false);
  } else if (type === 'sniper') {
    const w = e.w, h = e.h;
    ctx.fillStyle = flash ? '#fff' : '#f2d37a'; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2 + 8, 14); ctx.lineTo(w / 2 + 8, 40); ctx.lineTo(w / 2 - 8, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#f0c7a0'; ctx.beginPath(); ctx.moveTo(w / 2 - 8, 14); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + 8, 14); ctx.fill(); ctx.stroke(); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(w / 2 - 3, 5); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 + 3, 5); ctx.fill();
    ctx.fillStyle = INK; ctx.fillRect(w / 2 - 9, 18, 18, 6); ctx.fillStyle = RED; ctx.fillRect(w / 2 + d * 2 - 2, 19, 5, 4);
    const s = Math.sin(t * 10) * (Math.abs(e.vx) > 10 ? 1 : 0); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 - 4, 40); ctx.lineTo(w / 2 - 6 + s * 6, h); ctx.moveTo(w / 2 + 4, 40); ctx.lineTo(w / 2 + 6 - s * 6, h); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 30); ctx.lineTo(w / 2 + d * 30, 28); ctx.stroke();
  } else if (type === 'bomber') {
    const w = e.w, h = e.h, blink = e.fuse > 0 && Math.floor(e.fuse * 14) % 2;
    ctx.fillStyle = flash || blink ? (blink ? RED : '#fff') : INK; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    roundRect(3, 8, w - 6, h - 14, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#444'; ctx.fillRect(w / 2 - 5, 2, 10, 7);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 2); ctx.quadraticCurveTo(w / 2 + 8, -8, w / 2 + 4, -12); ctx.stroke();
    if (e.fuse > 0 || Math.floor(t * 8) % 2) { ctx.fillStyle = '#ffb000'; ctx.beginPath(); ctx.arc(w / 2 + 4 + wob(1, 1), -12 + wob(2, 1), 3.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.fillText('INK', w / 2, h - 12);
    eyes(w / 2 - 4 + d * 2, 17, 1, '#fff', 2.2, false);
    const s = Math.sin(t * 14); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 - 6, h - 6); ctx.lineTo(w / 2 - 7 + s * 4, h); ctx.moveTo(w / 2 + 6, h - 6); ctx.lineTo(w / 2 + 7 - s * 4, h); ctx.stroke();
  }
}
function drawBoss(g, b) {
  const f = b.flashT > 0, ink = f ? '#fff' : INK, d = b.dir || -1, t = b.t;
  ctx.save();
  const sh = b.shakeT > 0 ? (Math.random() - .5) * 6 : 0; b.shakeT = Math.max(0, (b.shakeT || 0) - .016);
  ctx.translate(b.x + sh, b.y);
  if (b.dead) { ctx.globalAlpha = Math.max(0, 1 - b.deadT / 1.6); ctx.translate(b.w / 2, b.h); ctx.rotate(d * Math.min(1.5, b.deadT * 2)); ctx.translate(-b.w / 2, -b.h); }
  if (b.held || b.thrown) { ctx.translate(b.w / 2, b.h / 2); ctx.rotate(b.thrown ? b.thrownT * 10 : Math.sin(g.time * 14) * .25); ctx.translate(-b.w / 2, -b.h / 2); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (b.kind === 'eraser') {
    const w = b.w, h = b.h;
    ctx.fillStyle = f ? '#fff' : '#eba3ab'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(w - 4, 0); ctx.lineTo(w, h - 10); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f ? '#fff' : '#6c88c4'; ctx.fillRect(w * .52, 2, w * .44, h - 12); ctx.strokeRect(w * .52, 2, w * .44, h - 12);
    ctx.fillStyle = '#fff'; ctx.font = '900 12px Inter'; ctx.textAlign = 'center'; ctx.fillText('ERASE', w * .74, h / 2 + 4);
    const ex = d > 0 ? w * .62 : w * .14; eyes(ex, 22, 1, RED, 4, true);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex - 4, 42); ctx.lineTo(ex + 14, 38); ctx.stroke();
    const s = Math.sin(t * 9); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(w * .3, h - 2); ctx.lineTo(w * .3 + s * 8, h + 2); ctx.moveTo(w * .7, h - 4); ctx.lineTo(w * .7 - s * 8, h + 2); ctx.stroke();
  } else if (b.kind === 'highlighter') {
    const w = b.w, h = b.h; ctx.translate(w / 2, h / 2); ctx.rotate(b.st === 'dive' ? Math.atan2(b.vy, b.vx) - Math.PI / 2 : Math.sin(t * 2) * .12); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = f ? '#fff' : '#d7ff1f'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    roundRect(4, 26, w - 8, h - 46, 8); ctx.fill(); ctx.stroke();
    if (b.st !== 'stuck') { ctx.fillStyle = f ? '#fff' : '#b8dc10'; roundRect(2, 0, w - 4, 32, 6); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(10, h - 20); ctx.lineTo(w - 10, h - 20); ctx.lineTo(w / 2 + 6, h); ctx.lineTo(w / 2 - 6, h); ctx.fill();
    eyes(w / 2 - 4, 48, 1, RED, 3, true);
    ctx.fillStyle = INK; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.save(); ctx.translate(w / 2, 80); ctx.rotate(-Math.PI / 2); ctx.fillText('NEON', 0, 3); ctx.restore();
    if (b.st === 'lwind' && Math.floor(g.time * 14) % 2) { ctx.fillStyle = 'rgba(215,255,31,.6)'; ctx.beginPath(); ctx.arc(w / 2, h, 14, 0, 7); ctx.fill(); }
  } else if (b.kind === 'stapler') {
    const w = b.w, h = b.h, jaw = (b.jaw || 0) * .5;
    ctx.save(); if (d > 0) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = f ? '#fff' : '#2a2a2e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    roundRect(0, h - 22, w, 22, 6); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(w - 8, h - 22); ctx.rotate(jaw); ctx.fillStyle = f ? '#fff' : RED; roundRect(-w + 8, -34, w - 4, 34, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ddd'; ctx.fillRect(-w + 14, -6, 20, 6);
    eyes(-w + 40, -22, 1, '#fff', 3.5, true); ctx.restore();
    ctx.restore();
    const s = Math.sin(t * 7); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(24, h); ctx.lineTo(20 + s * 6, h + 2); ctx.moveTo(w - 24, h); ctx.lineTo(w - 20 - s * 6, h + 2); ctx.stroke();
  } else if (b.kind === 'twins') {
    const w = b.w, h = b.h, col = b.twin ? RED : INK, s = Math.sin(t * 12) * (Math.abs(b.vx) > 20 ? 1 : 0);
    if (b.rage > 0) { ctx.fillStyle = 'rgba(200,20,28,.18)'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w, h * .7, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = f ? '#fff' : col; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    roundRect(w / 2 - 9, 14, 18, 28, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f ? '#fff' : (b.twin ? '#8a0d13' : '#333'); roundRect(w / 2 - 8, 0, 16, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(w / 2 - 9, 26, 18, 5);
    eyes(w / 2 - 4 + d * 2, 7, 1, '#fff', 2, true);
    ctx.strokeStyle = col; ctx.lineWidth = 4; const atk = b.st === 'slash';
    ctx.beginPath(); ctx.moveTo(w / 2, 22); ctx.lineTo(w / 2 + d * (atk ? 30 : 14), atk ? 18 : 34); ctx.moveTo(w / 2, 22); ctx.lineTo(w / 2 - d * 12, 34); ctx.moveTo(w / 2 - 4, 42); ctx.lineTo(w / 2 - 6 + s * 8, h); ctx.moveTo(w / 2 + 4, 42); ctx.lineTo(w / 2 + 6 - s * 8, h); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '900 8px Inter'; ctx.textAlign = 'center'; ctx.fillText(b.name, w / 2, -6);
  } else if (b.kind === 'editor') {
    const w = b.w, h = b.h;
    ctx.fillStyle = f ? '#fff' : '#1b1b1f'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w / 2, 24); ctx.lineTo(w + 6 + Math.sin(t * 3) * 4, h); ctx.lineTo(-6 - Math.sin(t * 3) * 4, h); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f ? '#fff' : '#f3eee1'; ctx.beginPath(); ctx.arc(w / 2, 18, 16, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w / 2 - 8, 10); ctx.lineTo(w / 2 + 8, 26); ctx.moveTo(w / 2 + 8, 10); ctx.lineTo(w / 2 - 8, 26); ctx.stroke();
    ctx.save(); ctx.translate(w / 2 + d * 26, 60); ctx.rotate(d * (b.st === 'strike' && b.at > .8 ? 1.6 : .5)); ctx.fillStyle = RED; roundRect(-6, -60, 12, 80, 5); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-6, 20); ctx.lineTo(6, 20); ctx.lineTo(0, 34); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(200,20,28,.8)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(8 + k * 18, h + 6 + ((t * 60 + k * 17) % 30), 2.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = '900 9px Inter'; ctx.textAlign = 'center'; ctx.fillText('EDITOR', w / 2, h - 16);
  }
  if (b.stun > 0 && !b.dead) { ctx.strokeStyle = RED; ctx.lineWidth = 2.5; for (let k = 0; k < 3; k++) { const a = g.time * 6 + k * 2.1; ctx.beginPath(); ctx.arc(b.w / 2 + Math.cos(a) * 22, -10 + Math.sin(a) * 5, 4, 0, 7); ctx.stroke(); } }
  ctx.restore();
  // boss telegraphs
  if (b.kind === 'highlighter' && b.st === 'lwind' && b.aim) { ctx.strokeStyle = 'rgba(160,200,0,.6)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(cx(b), b.y + b.h); ctx.lineTo(cx(b) + Math.sin(b.aim.a0) * 500, b.y + b.h + Math.cos(b.aim.a0) * 500); ctx.stroke(); ctx.setLineDash([]); }
  if (b.beam) { const m = b.beam; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(215,255,31,.45)'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(m.ox, m.oy); ctx.lineTo(m.ex, m.ey); ctx.stroke(); ctx.strokeStyle = '#efff8a'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
  if (b.kind === 'editor' && b.lines && !b.cut) b.lines.forEach((l) => { ctx.strokeStyle = `rgba(200,20,28,${.3 + b.at * .6})`; ctx.lineWidth = 2 + b.at * 3; ctx.setLineDash([18, 10]); ctx.beginPath(); ctx.moveTo(0, l.y); ctx.lineTo(W, l.y); ctx.stroke(); ctx.setLineDash([]); });
  if (b.kind === 'editor' && b.ring) { const r = b.ring; ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(r.x, r.y, r.r, g.time * 3, g.time * 3 + 6.283); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = `rgba(200,20,28,${b.at * .25})`; ctx.fill(); }
}
export const TUNES = [
  { bpm: 150, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 0, 5, 6], lead: [0, -1, 0, 3, -1, 4, 3, -1, 0, -1, 0, 6, -1, 5, 4, 3] },
  { bpm: 160, root: 47, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 5, 0, 6], lead: [7, -1, 6, -1, 4, -1, 3, 4, 7, -1, 8, -1, 7, 6, 4, -1] },
  { bpm: 140, root: 43, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 5, 4], lead: [0, 0, -1, 2, 3, -1, 2, 0, 4, 4, -1, 3, 2, -1, 1, 0] },
  { bpm: 170, root: 44, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0, 1, 0, 6], lead: [0, 2, 4, 2, 0, 2, 4, 5, 4, 2, 4, 2, 1, -1, 0, -1] },
  { bpm: 156, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], lead: [7, 6, 4, 6, 7, -1, 8, 7, 6, 4, 3, 4, 1, -1, 0, -1] },
  { bpm: 96, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], lead: [4, -1, -1, 3, 2, -1, -1, 0, 4, -1, 5, -1, 4, 3, 2, -1] }
];
export const SIZE = { scribble: [20, 28], brute: [46, 72], knight: [30, 58], sniper: [22, 52], bomber: [30, 34], eraser: [96, 74], highlighter: [44, 120], stapler: [116, 70], twins: [30, 62], editor: [70, 130] };
export const PAD = 40;
const BOSS = { eraser: 1, highlighter: 1, stapler: 1, twins: 1, editor: 1 }, cache = {};
// frame: walk0, walk1, wind, act, hurt, stun. dir: which way the figure faces.
export function dropArt(type) { Object.keys(cache).forEach((k) => { if (k.startsWith(type)) { cache[k].dispose(); delete cache[k]; } }); }
export function art(type, frame, dir, twin = 0) {
  const key = type + frame + dir + twin; if (cache[key]) return cache[key];
  const [w, h] = SIZE[type], k = BOSS[type] ? 4.5 : 6.5, cw = Math.round((w + PAD * 2) * k), ch = Math.round((h + PAD * 2) * k);
  const a = document.createElement('canvas'); a.width = cw; a.height = ch; ctx = a.getContext('2d'); ctx.scale(k, k); ctx.translate(PAD, PAD); boilK = frame === 'walk1' ? 2 : 1;
  const t = { walk0: .05, walk1: .2 }[frame] || .1, flash = frame === 'hurt';
  if (BOSS[type]) drawBoss({ time: .05, rng: Math.random }, { kind: type, x: 0, y: 0, w, h, dir, t, flashT: flash ? 1 : 0, shakeT: 0, stun: frame === 'stun' ? 1 : 0, st: { wind: type === 'highlighter' ? 'lwind' : 'wind', act: type === 'editor' ? 'strike' : 'slash' }[frame] || 'idle', at: frame === 'act' ? 1 : 0, vx: 30, vy: 0, jaw: frame === 'wind' ? 1.6 : 0, rage: twin > 1 ? 1 : 0, twin: twin % 2, name: twin % 2 ? 'RED' : 'BLACK' });
  else { drawFoeBody(type, { w, h, dir, t, vx: 30, st: frame === 'wind' ? 'wind' : frame === 'act' ? 'act' : frame === 'stun' ? 'rec' : 'walk', stun: frame === 'stun' ? 1 : 0, fuse: frame === 'wind' ? .9 : 0 }, t, flash); if (frame === 'stun') { ctx.strokeStyle = RED; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w / 2 + (i - 1) * 12, -9 - (i === 1 ? 4 : 0), 3.5, 0, 7); ctx.stroke(); } } }
  return (cache[key] = canvasTex(cw, ch, (g) => { // white paper edge around the drawing, like a cutout
    const m = document.createElement('canvas'); m.width = cw; m.height = ch; const q = m.getContext('2d'); q.drawImage(a, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = flash ? RED : '#fffaf0'; q.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 16; i++) g.drawImage(m, Math.cos(i * .3927) * k * 2.6, Math.sin(i * .3927) * k * 2.6); g.drawImage(a, 0, 0);
  }));
}
