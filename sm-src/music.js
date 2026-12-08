  const TUNES = [
    { bpm: 132, root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], lead: [0, 2, 4, 2, 5, 4, 2, 0, 1, 2, 4, 5, 4, 2, 1, 2] },
    { bpm: 118, root: 57, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 3, 0, 4], lead: [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 4, 2, 3, 2, 1, -1] },
    { bpm: 104, root: 55, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], lead: [4, -1, 2, -1, 3, 2, 0, -1, 4, -1, 5, 4, 3, -1, 2, -1] },
    { bpm: 146, root: 52, scale: [0, 1, 3, 5, 7, 8, 11], prog: [0, 0, 5, 4], lead: [0, 1, 2, 4, 2, 1, 0, 6, 0, 2, 4, 5, 4, 2, 1, 0] },
    { bpm: 124, root: 62, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], lead: [4, 5, 6, 4, 2, 4, 5, 2, 0, 2, 4, 6, 7, 6, 4, 2] }
  ];
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let music = { tune: -1, step: 0, next: 0, timer: null, duck: 0 };
  function playMusic(i) {
    if (music.tune === i) return; music.tune = i; music.step = 0; music.next = 0;
    if (!music.timer) music.timer = setInterval(scheduleMusic, 30);
  }
  function scheduleMusic() {
    if (!audio || music.tune < 0 || !soundOn) return;
    const tu = TUNES[music.tune], sp = 60 / tu.bpm / 2;
    if (!music.next || music.next < audio.currentTime) music.next = audio.currentTime + .05;
    while (music.next < audio.currentTime + .15) {
      const s = music.step, bar = Math.floor(s / 16) % tu.prog.length, deg = tu.prog[bar], t = music.next;
      const note = (deg2, oct) => { const sc = tu.scale, i = ((deg2 % sc.length) + sc.length) % sc.length; return tu.root + sc[i] + 12 * (oct + Math.floor(deg2 / sc.length)); };
      const duck = music.duck > audio.currentTime ? .25 : 1;
      const play = (f, d, type, v) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v * duck, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(musicGain); o.start(t); o.stop(t + d + .02); };
      if (s % 4 === 0) play(midi(note(deg, -1)), sp * 3.6, 'triangle', .9);
      if (s % 2 === 0) play(midi(note(deg + (s % 8 === 4 ? 2 : 4), 0)), sp * 1.6, 'square', .22);
      const ld = tu.lead[s % 16]; if (ld >= 0 && (music.tune !== 2 || s % 2 === 0)) play(midi(note(deg + ld, 1)), sp * .9, 'square', .32);
      if (s % 4 === 2) { const len = Math.floor(audio.sampleRate * .04), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const src = audio.createBufferSource(), g = audio.createGain(); src.buffer = buf; g.gain.value = .25 * duck; src.connect(g).connect(musicGain); src.start(t); }
      music.step++; music.next += sp;
    }
  }

  // ---------------- Helpers ----------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  let toastMsg = '', toastT = 0;
