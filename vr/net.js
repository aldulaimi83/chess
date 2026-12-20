// Shared worlds for VR games: positions, events and friends-only voice, over the Firebase Realtime Database.
// Open rooms carry movement and game events only. Voice exists only in private rooms that friends join by code.
import { initializeApp, getDatabase, ref, set, update, onValue, onChildAdded, onChildRemoved, onDisconnect, remove, get, push, serverTimestamp, query, limitToLast } from './firebase-db.js';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', num = (x, lo, hi) => { x = +x; return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : 0; };
export class Net {
  constructor(game, o = {}) {
    this.app = initializeApp({ databaseURL: window.OR_DB_WS || 'https://youooo-chess-default-rtdb.firebaseio.com' }); this.db = getDatabase(this.app); this.game = game; this.max = o.max || 8; this.id = 'p' + Math.random().toString(36).slice(2, 11); this.offset = 0; this.players = new Map(); this.code = null; this.priv = false; this.seq = 0; this.sent = 0; this.unsub = []; this.on = o; this.voice = null; this.born = 0;
    onValue(ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; }); onValue(ref(this.db, '.info/connected'), (s) => { this.up = !!s.val(); if (this.up && this.code) this.hello(); });
  }
  now() { return Date.now() + this.offset; }
  r(p = '') { return ref(this.db, `rooms/${this.game}/${this.code}${p ? '/' + p : ''}`); }
  static clean(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }
  async count(code) { const s = (await get(ref(this.db, `rooms/${this.game}/${code}/p`))).val() || {}, t = this.now(); return Object.values(s).filter((p) => p && t - (p.t || 0) < 20000).length; }
  async joinOpen() { for (let i = 1; i <= 30; i++) if ((await this.count('OPEN' + i)) < this.max) return this.join('OPEN' + i, false); throw new Error('full'); }
  async create() { let c = ''; for (let i = 0; i < 5; i++) c += ABC[Math.floor(Math.random() * ABC.length)]; await set(ref(this.db, `rooms/${this.game}/${c}/created`), serverTimestamp()); return this.join(c, true); }
  async joinCode(raw) { const c = Net.clean(raw); if (c.length !== 5 || c.startsWith('OPEN')) throw new Error('code'); if (!(await get(ref(this.db, `rooms/${this.game}/${c}/created`))).exists()) throw new Error('missing'); if ((await this.count(c)) >= this.max) throw new Error('full'); return this.join(c, true); }
  hello() { const me = this.r('p/' + this.id); onDisconnect(me).remove(); update(me, { t: serverTimestamp(), s: this.last || '' }).catch(() => {}); if (this.priv) onDisconnect(this.r('v/' + this.id)).remove(); }
  async join(code, priv) {
    this.leave(); this.code = code; this.priv = priv; this.born = Date.now(); this.hello();
    const upd = (s) => { const id = s.key, v = s.val(); if (id === this.id || !v || typeof v.s !== 'string' || v.s.length > 320) return; let p = this.players.get(id); if (!p) { p = { id, s: '', at: 0 }; this.players.set(id, p); } if (v.s !== p.s) { p.s = v.s; p.at = performance.now(); if (v.s && this.on.state) this.on.state(p, v.s.split(',')); } };
    const list = this.r('p'); this.unsub.push(onValue(list, (s) => { s.forEach(upd); }), onChildRemoved(list, (s) => this.drop(s.key)));
    this.unsub.push(onChildAdded(query(this.r('e'), limitToLast(12)), (s) => { const e = s.val(); if (e && e.f !== this.id && Date.now() - this.born > 1500 && Math.abs(this.now() - (e.t || 0)) < 6000 && this.on.event) this.on.event(e); }));
    this.beat = setInterval(() => { update(this.r('p/' + this.id), { t: serverTimestamp() }).catch(() => {}); const n = performance.now(); this.players.forEach((p) => { if (n - p.at > 9000) this.drop(p.id); }); }, 5000); return this;
  }
  drop(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); if (this.voice) this.voice.close(id); if (this.on.gone) this.on.gone(p); }
  // about 7 updates a second while others are here, a slow heartbeat when you are alone
  send(make) { if (!this.code || !this.up) return; const n = performance.now(); if (n - this.sent < (this.players.size ? (this.on.rate || 140) : 1500)) return; this.sent = n; this.last = `${this.seq = (this.seq + 1) % 1000},${make()}`; set(this.r(`p/${this.id}/s`), this.last).catch(() => {}); }
  event(k, d) { if (!this.code || !this.up) return; const e = push(this.r('e'), { f: this.id, t: serverTimestamp(), k, d }); setTimeout(() => remove(e).catch(() => {}), 5000); }
  leave() { this.unsub.forEach((f) => f()); this.unsub = []; clearInterval(this.beat); if (this.voice) this.voice.stop(); this.voice = null; [...this.players.keys()].forEach((k) => this.drop(k)); if (this.code) { remove(this.r('p/' + this.id)).catch(() => {}); if (this.priv) remove(this.r('v/' + this.id)).catch(() => {}); } this.code = null; }
  async startVoice(ctx) { if (!this.priv) return false; const v = new Voice(this, ctx); await v.open(); this.voice = v; return true; }
}
// Voice between friends: direct browser-to-browser audio, placed where each friend stands.
class Voice {
  constructor(net, ctx) { this.net = net; this.ctx = ctx; this.peers = new Map(); this.muted = false; }
  async open() { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); const box = this.net.r('v/' + this.net.id); await remove(box); this.net.unsub.push(onChildAdded(box, (s) => { const m = s.val(); remove(s.ref).catch(() => {}); if (m && typeof m.f === 'string') this.got(m).catch((e) => console.warn('voice', e.message)); })); this.timer = setInterval(() => this.net.players.forEach((p) => { if (!this.peers.has(p.id) && this.net.id < p.id) this.call(p.id); }), 1500); }
  say(to, k, d) { push(this.net.r('v/' + to), { f: this.net.id, k, d: JSON.stringify(d) }).catch(() => {}); }
  peer(id) {
    let p = this.peers.get(id); if (p) return p; const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] }); p = { pc, ice: [], level: 0 }; this.peers.set(id, p); this.mic.getTracks().forEach((t) => pc.addTrack(t, this.mic)); pc.onicecandidate = (e) => { if (e.candidate) this.say(id, 'c', e.candidate.toJSON()); }; pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.close(id); };
    pc.ontrack = (e) => { const st = e.streams[0]; p.el = new Audio(); p.el.muted = true; p.el.srcObject = st; p.el.play().catch(() => {}); const src = this.ctx.createMediaStreamSource(st); p.pan = this.ctx.createPanner(); p.pan.panningModel = 'HRTF'; p.pan.refDistance = 2; p.pan.rolloffFactor = .7; p.an = this.ctx.createAnalyser(); p.an.fftSize = 256; p.buf = new Uint8Array(128); src.connect(p.an); src.connect(p.pan).connect(this.ctx.destination); p.ok = true; }; return p;
  }
  async call(id) { const p = this.peer(id), o = await p.pc.createOffer(); await p.pc.setLocalDescription(o); this.say(id, 'o', o); }
  got(m) { const p = this.peer(m.f); p.q = (p.q || Promise.resolve()).then(() => this.take(m, p)).catch((e) => console.warn('voice', e.message)); return p.q; } // one message at a time, in order
  async take(m, p) { const d = JSON.parse(m.d), st = p.pc.signalingState; if (st === 'closed') return; if (m.k === 'c') { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d); else p.ice.push(d); return; } if (m.k === 'a' && st !== 'have-local-offer') return; if (m.k === 'o') { if (p.lastOffer === d.sdp || st !== 'stable') return; p.lastOffer = d.sdp; } await p.pc.setRemoteDescription(d); for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c); if (m.k === 'o') { const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); this.say(m.f, 'a', a); } }
  place(id, x, y, z) { const p = this.peers.get(id); if (!p || !p.pan) return 0; p.pan.positionX.value = x; p.pan.positionY.value = y; p.pan.positionZ.value = z; p.an.getByteFrequencyData(p.buf); let s = 0; for (let i = 2; i < 40; i++) s += p.buf[i]; p.level += (Math.min(1, s / 3800) - p.level) * .4; return p.level; }
  mute(v) { this.muted = v; this.mic.getAudioTracks().forEach((t) => { t.enabled = !v; }); }
  close(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); try { p.pc.close(); } catch (e) { /* already closed */ } }
  stop() { clearInterval(this.timer); [...this.peers.keys()].forEach((k) => this.close(k)); if (this.mic) this.mic.getTracks().forEach((t) => t.stop()); }
}
export { num };
