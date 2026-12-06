/* Background music for Mesopotamia Mahjong, in the style of the Iraqi maqam (chalghi Baghdadi) tradition.
   Original generative music made live with Web Audio: santur, oud and joza voices, a soft drone and
   frame-drum rhythms, playing in real Iraqi maqamat with their quarter tones. No recordings are used. */
(function () {
  'use strict';
  const cents = (base, c) => base * Math.pow(2, c / 1200);
  // Scale degrees in cents above the tonic (one octave). Quarter tones (150, 350, 1050) are what give the Iraqi sound.
  // Romantic ballad pieces (the default): slow, dramatic, oud and strings.
  const BALLADS = [
    { name: 'Nahawand', tonic: 146.83, steps: [0, 200, 300, 500, 700, 800, 1100], rest: [0, 4, 2], tempo: 66, rhythm: 'maqsum', seed: 11 },
    { name: 'Kurd', tonic: 146.83, steps: [0, 100, 300, 500, 700, 800, 1000], rest: [0, 3, 4], tempo: 62, rhythm: 'maqsum', seed: 23 },
    { name: 'Bayati', tonic: 146.83, steps: [0, 150, 300, 500, 700, 800, 1000], rest: [0, 3, 4], tempo: 64, rhythm: 'maqsum', seed: 37 },
    { name: 'Hijaz', tonic: 146.83, steps: [0, 100, 400, 500, 700, 800, 1000], rest: [0, 3, 4], tempo: 68, rhythm: 'maqsum', seed: 41 }
  ];
  const MAQAMAT = [
    { name: 'Bayati', tonic: 146.83, steps: [0, 150, 300, 500, 700, 800, 1000], rest: [0, 3, 4], tempo: 84, rhythm: 'jurjina' },
    { name: 'Hijaz', tonic: 146.83, steps: [0, 100, 400, 500, 700, 800, 1000], rest: [0, 3, 4], tempo: 96, rhythm: 'chobi' },
    { name: 'Saba', tonic: 146.83, steps: [0, 150, 300, 400, 700, 800, 1000], rest: [0, 2, 3], tempo: 76, rhythm: 'jurjina' },
    { name: 'Rast', tonic: 130.81, steps: [0, 200, 350, 500, 700, 900, 1050], rest: [0, 4, 2], tempo: 90, rhythm: 'chobi' }
  ];
  // Drum patterns in eighth notes: D = dum (low), T = tak (high), k = light jingle, . = rest
  const RHYTHMS = {
    jurjina: 'D.kTk.DkT.',      // Iraqi 10/8
    chobi: 'D.kTD.Tk',          // Iraqi dance 2/4 feel
    maqsum: 'DT.TD.T.'          // slow maqsum, the heartbeat of Arabic ballads
  };
  let style = 'ballad';

  let ctx = null, master = null, timer = 0, playing = false, nextT = 0, piece = 0, section = null, rng = Math.random;
  let volume = 1.25;

  function setup() {
    if (ctx) return true;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
    ctx = new C();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
    master = ctx.createGain(); master.gain.value = 0;
    // a little room: short feedback echo
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.22;
    const wet = ctx.createGain(); wet.gain.value = 0.25;
    master.connect(comp); master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(comp);
    comp.connect(ctx.destination);
    return true;
  }
  const M = () => style === 'ballad' ? BALLADS[piece % BALLADS.length] : MAQAMAT[piece % MAQAMAT.length];
  function freq(deg, oct) { // deg can run past 7 or below 0
    const m = M(), n = m.steps.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
    return cents(m.tonic * Math.pow(2, (oct || 0) + o), m.steps[i]);
  }

  // ---------- Instruments ----------
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function santur(f, t, dur, vel) {           // hammered dulcimer: bright, metallic, ringing
    const v = (vel || 1) * 0.10;
    [1, 1.004].forEach((det, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      o.type = k ? 'triangle' : 'sawtooth'; o.frequency.value = f * det;
      hp.type = 'highpass'; hp.frequency.value = 300;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 0.5);
      env(g, t, 0.004, v * (k ? 1 : 0.45), Math.min(1.6, dur * 2.2 + 0.4));
      o.connect(hp).connect(lp).connect(g).connect(master); o.start(t); o.stop(t + dur * 2.2 + 0.6);
    });
  }
  function oud(f, t, dur, vel) {              // plucked lute: warm, short, slight pitch drop
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(f * 1.006, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o2.frequency.value = f / 2;
    lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.35);
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    env(g, t, 0.006, (vel || 1) * (style === 'ballad' ? 0.22 : 0.16), Math.min(1.1, dur + 0.5));
    o.connect(lp); o2.connect(g2).connect(lp); lp.connect(g).connect(master);
    o.start(t); o2.start(t); o.stop(t + dur + 0.7); o2.stop(t + dur + 0.7);
  }
  function strings(f, t, dur, vel) {          // string section: three detuned bows, slow swell, vibrato
    const v = (vel || 1) * 0.07, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2300; lp.Q.value = 0.5;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg);
    const os = [-7, 0, 6].map((c) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * Math.pow(2, c / 1200); lg.connect(o.frequency); o.connect(lp); o.start(t); o.stop(t + dur + 0.9); return o; });
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.35, dur * 0.4)); g.gain.setValueAtTime(v, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    lfo.start(t); lfo.stop(t + dur + 0.9); lp.connect(g).connect(master);
  }
  function qanun(f, t, dur, vel) {            // zither: crisp pluck, tremolo on long notes
    const hits = dur > 0.6 ? Math.floor(dur / 0.09) : 1;
    for (let i = 0; i < hits; i++) {
      const tt = t + i * 0.09, o = ctx.createOscillator(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f; hp.type = 'highpass'; hp.frequency.value = 400;
      env(g, tt, 0.002, (vel || 1) * (i ? 0.045 : 0.08) * (1 - i / (hits + 2)), 0.35);
      o.connect(hp).connect(g).connect(master); o.start(tt); o.stop(tt + 0.45);
    }
  }
  function pad(degs, t, dur) {                // soft orchestral bed under the chorus
    degs.forEach((d) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = freq(d, -1) * 1.002; lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + 1.2); g.gain.setValueAtTime(0.022, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      o.connect(lp).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.7);
    });
  }
  let jozaVoice = null;
  function joza(f, t, dur, vel) {             // spike fiddle: bowed, nasal, with vibrato and slides
    if (!jozaVoice) {
      const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter(), bp2 = ctx.createBiquadFilter();
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.4; bp2.type = 'peaking'; bp2.frequency.value = 2600; bp2.gain.value = 6;
      lfo.frequency.value = 5.4; lg.gain.value = 0; lfo.connect(lg).connect(o.frequency);
      g.gain.value = 0.0001; o.connect(bp).connect(bp2).connect(g).connect(master); o.start(); lfo.start();
      jozaVoice = { o, g, lg };
    }
    const J = jozaVoice, v = (vel || 1) * 0.085;
    J.o.frequency.cancelScheduledValues(t); J.o.frequency.setTargetAtTime(f, t, 0.035);        // glide into the note
    J.lg.gain.cancelScheduledValues(t); J.lg.gain.setValueAtTime(0, t); J.lg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.5, dur * 0.6));
    J.g.gain.cancelScheduledValues(t); J.g.gain.setTargetAtTime(v, t, 0.06); J.g.gain.setTargetAtTime(v * 0.55, t + dur * 0.7, 0.12);
  }
  function jozaRest(t) { if (jozaVoice) { jozaVoice.g.gain.cancelScheduledValues(t); jozaVoice.g.gain.setTargetAtTime(0.0001, t, 0.15); } }
  let droneNodes = null;
  function drone(on, t) {
    if (on && !droneNodes) {
      const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.045, t, 1.2);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
      const os = [freq(0, -1), freq(4, -1), freq(0, -2)].map((f, i) => { const o = ctx.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.connect(lp); o.start(t); return o; });
      lp.connect(g).connect(master); droneNodes = { g, os };
    } else if (!on && droneNodes) {
      const d = droneNodes; droneNodes = null; d.g.gain.setTargetAtTime(0.0001, t, 0.6); d.os.forEach((o) => o.stop(t + 3));
    }
  }
  function noise(t, dur, f, q, v, type) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
    s.connect(fl).connect(g).connect(master); s.start(t);
  }
  function drum(kind, t, accent) {
    const a = (accent ? 1 : 0.7) * (style === 'ballad' ? 0.5 : 1);
    if (kind === 'D') {                       // dum: deep frame-drum hit
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(58, t + 0.25);
      env(g, t, 0.004, 0.32 * a, 0.35); o.connect(g).connect(master); o.start(t); o.stop(t + 0.45);
      noise(t, 0.04, 300, 1, 0.05 * a);
    } else if (kind === 'T') {                // tak: rim
      noise(t, 0.06, 2600, 2.5, (style === 'ballad' ? 0.09 : 0.16) * a); noise(t, 0.12, 7000, 1, (style === 'ballad' ? 0.015 : 0.04) * a, 'highpass');
    } else {                                  // riq jingles
      noise(t, 0.09, 8500, 0.8, 0.05 * a, 'highpass');
    }
  }

  // ---------- Composition ----------
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  function phrase(len, start, lo, hi) {      // stepwise melody in the maqam, ending on a resting degree
    const out = []; let d = start;
    for (let i = 0; i < len - 1; i++) {
      const r = rng(); d += r < 0.38 ? 1 : r < 0.76 ? -1 : r < 0.86 ? 2 : r < 0.94 ? -2 : 0;
      d = Math.max(lo, Math.min(hi, d)); out.push(d);
    }
    out.push(pick(M().rest)); return out;
  }
  function makeSection(kind) {
    const m = M(), beat = 60 / m.tempo / 2;   // eighth-note length
    const events = []; let t = 0;
    if (kind === 'taqsim') {                  // free, unmetered improvisation over the drone
      const voice = pick(['joza', 'santur', 'oud']);
      for (let p = 0; p < 4; p++) {
        const ph = phrase(5 + Math.floor(rng() * 4), p === 0 ? 0 : pick([2, 3, 4]), -2, p >= 2 ? 9 : 6);
        ph.forEach((d, i) => { const dur = (i === ph.length - 1 ? 1.8 : 0.32 + rng() * 0.55) * (voice === 'joza' ? 1.25 : 1); events.push({ t, f: freq(d, voice === 'oud' ? -1 : 0), dur, voice, vel: 0.8 + rng() * 0.3 }); t += dur; });
        if (voice === 'joza') events.push({ t, rest: true }); t += 0.6 + rng() * 0.5;
      }
      return { events, len: t + 0.5, drone: true, drums: false, beat };
    }
    // metered song: a motif, repeated with variation, santur lead and oud doubling an octave down
    const pattern = RHYTHMS[m.rhythm], bar = pattern.length, bars = 8;
    const motif = phrase(bar === 10 ? 7 : 6, 0, -1, 7), answer = phrase(motif.length, pick([3, 4]), 0, 8);
    const rhythmDur = bar === 10 ? [2, 1, 1, 2, 1, 1, 2] : [2, 1, 1, 2, 1, 1];
    for (let b = 0; b < bars; b++) {
      const line = (b % 4 === 3) ? answer.map((d, i) => i === answer.length - 1 ? 0 : d) : (b % 2 ? answer : motif);
      let u = 0;
      line.forEach((d, i) => {
        const units = rhythmDur[i % rhythmDur.length], tt = (b * bar + u) * beat, dur = units * beat;
        const dd = d + (b >= 4 && rng() < 0.15 ? pick([-1, 1]) : 0);  // ornament the second half
        events.push({ t: tt, f: freq(dd, 1), dur, voice: 'santur', vel: i === 0 ? 1 : 0.8 });
        if (dur > beat * 1.5 && rng() < 0.5) events.push({ t: tt + beat, f: freq(dd, 1), dur: beat, voice: 'santur', vel: 0.55 }); // santur roll
        if (i % 2 === 0) events.push({ t: tt, f: freq(dd, -1), dur, voice: 'oud', vel: 0.75 });
        u += units;
      });
      for (let k = 0; k < bar; k++) if (pattern[k] !== '.') events.push({ t: (b * bar + k) * beat, drum: pattern[k], accent: k === 0 });
    }
    return { events, len: bars * bar * beat, drone: false, drums: true, beat };
  }
  function seeded(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const RHY = [[3, 1, 2, 2], [2, 2, 4], [1, 1, 2, 4], [4, 2, 2], [2, 1, 1, 4], [6, 2]];
  let songCache = null;
  function ballad() {                         // the "song": a verse and a chorus, fixed per maqam
    const m = M(); if (songCache && songCache.m === m) return songCache;
    const keep = rng; rng = seeded(m.seed);
    const line = (start, lo, hi, end) => { const bars = []; let d = start; for (let b = 0; b < 4; b++) { const r = pick(RHY), notes = []; r.forEach((u, i) => { if (b === 3 && i === r.length - 1) d = end; else { const x = rng(); d = Math.max(lo, Math.min(hi, d + (x < 0.4 ? 1 : x < 0.8 ? -1 : x < 0.9 ? 2 : -2))); } notes.push([d, u]); }); bars.push(notes); } return bars; };
    const verseA = line(0, -2, 5, pick(m.rest.slice(1))), verseB = line(2, -1, 5, 0);
    const chorusA = line(4, 2, 10, 4), chorusB = line(7, 1, 10, 0);
    rng = keep;
    return (songCache = { m, verse: verseA.concat(verseB), chorus: chorusA.concat(chorusB) });
  }
  function makeBallad(kind) {
    const m = M(), beat = 60 / m.tempo / 2, bar = 8, events = [], song = ballad();
    if (kind === 'taqsim') return makeSection('taqsim');
    if (kind === 'intro') {                   // strings rise, oud answers
      const ph = song.chorus.slice(0, 2).flat();
      let u = 0; ph.forEach(([d, n]) => { events.push({ t: u * beat, f: freq(d, 0), dur: n * beat * 1.4, voice: 'strings', vel: 0.8 }); u += n * 1.4; });
      const len = u * beat; events.push({ t: 0, pad: [0, 4], dur: len });
      events.push({ t: len - beat * 2, f: freq(0, -1), dur: beat * 2, voice: 'oud' });
      return { events, len: len + beat * 2, drone: false, beat };
    }
    const bars = kind === 'chorus' ? song.chorus : song.verse, lead = kind === 'chorus' ? 'strings' : 'oud', oct = kind === 'chorus' ? 0 : 0;
    bars.forEach((notes, b) => {
      let u = 0;
      notes.forEach(([d, n], i) => {
        const tt = (b * bar + u) * beat, dur = n * beat;
        if (lead === 'oud') { events.push({ t: tt, f: freq(d, oct), dur, voice: 'oud', vel: i === 0 ? 1 : 0.85 }); if (n >= 4) for (let k = 1; k < n * 2; k++) events.push({ t: tt + k * beat / 2, f: freq(d, oct), dur: beat / 2, voice: 'oud', vel: 0.45 }); }   // oud tremolo on long notes
        else { events.push({ t: tt, f: freq(d, 0), dur, voice: 'strings', vel: 1 }); events.push({ t: tt, f: freq(d, 1), dur, voice: 'qanun', vel: 0.7 }); }
        u += n;
      });
      // qanun / oud answer in the gap at the end of each 2-bar phrase
      if (b % 2 === 1) { const last = notes[notes.length - 1][0]; [1, 0, -1].forEach((k, j) => events.push({ t: (b * bar + 6 + j * 0.66) * beat, f: freq(last + k, 1), dur: beat * 0.6, voice: lead === 'oud' ? 'qanun' : 'oud', vel: 0.6 })); }
      const pat = RHYTHMS.maqsum; for (let k = 0; k < bar; k++) if (pat[k] !== '.') events.push({ t: (b * bar + k) * beat, drum: pat[k], accent: k === 0 });
    });
    const len = bars.length * bar * beat;
    if (kind === 'chorus') events.push({ t: 0, pad: [0, 4], dur: len / 2 }, { t: len / 2, pad: [3, 0], dur: len / 2 });
    else events.push({ t: 0, pad: [0], dur: len });
    return { events, len, drone: false, beat };
  }
  let order = 0;
  function nextSection() {
    if (style === 'ballad') { const kinds = ['intro', 'verse', 'chorus', 'verse', 'chorus', 'taqsim', 'chorus']; return makeBallad(kinds[order++ % kinds.length]); }
    const kinds = ['taqsim', 'song', 'song', 'taqsim', 'song']; const k = kinds[order++ % kinds.length]; return makeSection(k);
  }

  function schedule() {
    if (!playing || !ctx) return;
    const ahead = ctx.currentTime + 0.6;
    while (playing) {
      if (!section) { section = nextSection(); section.start = Math.max(nextT, ctx.currentTime + 0.05); section.i = 0; drone(section.drone, section.start); }
      const s = section;
      while (s.i < s.events.length && s.start + s.events[s.i].t < ahead) {
        const e = s.events[s.i++], t = s.start + e.t;
        if (e.drum) drum(e.drum, t, e.accent);
        else if (e.rest) jozaRest(t);
        else if (e.voice === 'santur') santur(e.f, t, e.dur, e.vel);
        else if (e.pad) pad(e.pad, t, e.dur);
        else if (e.voice === 'oud') oud(e.f, t, e.dur, e.vel);
        else if (e.voice === 'strings') strings(e.f, t, e.dur, e.vel);
        else if (e.voice === 'qanun') qanun(e.f, t, e.dur, e.vel);
        else joza(e.f, t, e.dur, e.vel);
      }
      if (s.i >= s.events.length && s.start + s.len < ahead) { jozaRest(s.start + s.len - 0.2); nextT = s.start + s.len; section = null; continue; }
      break;
    }
  }

  const api = {
    get playing() { return playing; },
    get maqam() { return M().name; },
    play(n) {
      if (!setup()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (typeof n === 'number' && n % 4 !== piece % 4) { piece = n; songCache = null; section = null; drone(false, ctx.currentTime); jozaRest(ctx.currentTime); order = 0; nextT = ctx.currentTime + 0.3; }
      if (playing) return;
      playing = true; nextT = Math.max(nextT, ctx.currentTime + 0.1);
      master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(volume, ctx.currentTime, 0.8);
      clearInterval(timer); timer = setInterval(schedule, 120); schedule();
    },
    stop() {
      if (!ctx || !playing) return;
      playing = false; clearInterval(timer);
      const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0.0001, t, 0.4);
      drone(false, t); jozaRest(t); section = null; nextT = t + 1.2;
    },
    setVolume(v) { volume = v; if (ctx && playing) master.gain.setTargetAtTime(v, ctx.currentTime, 0.3); }
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (playing) ctx.resume(); });
  window.IraqiMusic = api;
})();
