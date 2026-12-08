  let audio = null, soundOn = !(localStorage.getItem('odyssey_mute') === '1'), musicGain = null, sfxGain = null, whistleBus = null;
  function unlockAudio() {
    if (!audio) {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        musicGain = audio.createGain(); musicGain.gain.value = soundOn ? .055 : 0; musicGain.connect(audio.destination);
        sfxGain = audio.createGain(); sfxGain.gain.value = soundOn ? .5 : 0; sfxGain.connect(audio.destination);
      } catch (e) { return; }
    }
    if (audio.state === 'suspended') audio.resume();
  }
  function toggleSound() {
    soundOn = !soundOn; try { localStorage.setItem('odyssey_mute', soundOn ? '0' : '1'); } catch (e) { /* */ }
    if (musicGain) musicGain.gain.value = soundOn ? .055 : 0; if (sfxGain) sfxGain.gain.value = soundOn ? .5 : 0;
    toast(soundOn ? 'Sound on' : 'Sound off');
  }
  function tone(f, d, type = 'square', v = .12, delay = 0, slide = 0) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(sfxGain); o.start(t); o.stop(t + d + .02);
  }
  function noise(d, v = .15, f = 1200, delay = 0) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay, len = Math.floor(audio.sampleRate * d), buf = audio.createBuffer(1, len, audio.sampleRate), dd = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = audio.createBufferSource(), fl = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = buf; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl).connect(g).connect(sfxGain); s.start(t);
  }
  const SFX = {
    jump: () => tone(330, .14, 'square', .07, 0, 330),
    land: () => noise(.06, .08, 600),
    coin: () => { tone(988, .07, 'square', .06); tone(1319, .18, 'square', .06, .06); },
    shard: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .2, 'triangle', .09, i * .07)),
    stomp: () => { tone(220, .12, 'square', .1, 0, -120); noise(.08, .12, 900); },
    yoyo: () => tone(520, .08, 'triangle', .07, 0, 200),
    hook: () => { tone(880, .06, 'square', .06); tone(660, .12, 'triangle', .06, .05); },
    bump: () => tone(160, .08, 'square', .08),
    spring: () => tone(220, .3, 'triangle', .1, 0, 700),
    death: () => { tone(392, .12, 'square', .09); tone(262, .14, 'square', .09, .12); tone(131, .35, 'square', .09, .26, -40); },
    trap: () => { noise(.25, .2, 500); tone(110, .3, 'sawtooth', .07, 0, -50); },
    laugh: () => [523, 587, 523, 587, 523].forEach((f, i) => tone(f, .08, 'square', .05, i * .09)),
    check: () => [523, 659, 784].forEach((f, i) => tone(f, .12, 'triangle', .08, i * .08)),
    hit: () => { noise(.2, .25, 800); tone(150, .25, 'sawtooth', .08, 0, -80); },
    clear: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .22, 'square', .07, i * .12)),
    boom: () => { noise(.6, .3, 400); tone(70, .6, 'sine', .25, 0, -30); },
    select: () => tone(660, .06, 'square', .05)
  };
  // Tamer's whistle (same melody and voice as the original Stickman Odyssey)
  function getWhistleBus() {
    if (whistleBus) return whistleBus;
    const master = audio.createGain(), reverb = audio.createConvolver(), wet = audio.createGain();
    const length = Math.floor(audio.sampleRate * 1.15), impulse = audio.createBuffer(2, length, audio.sampleRate);
    for (let c = 0; c < 2; c++) { const d = impulse.getChannelData(c); for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2); }
    master.gain.value = .3; wet.gain.value = .14; reverb.buffer = impulse;
    reverb.connect(wet).connect(master); master.connect(sfxGain);
    whistleBus = { dry: master, reverb }; return whistleBus;
  }
  function whistleNote(frequency, duration, volume, delay = 0) {
    if (!audio || !soundOn) return;
    const start = audio.currentTime + delay, end = start + duration;
    const w = audio.createOscillator(), h = audio.createOscillator(), hg = audio.createGain(), env = audio.createGain(), vib = audio.createOscillator(), vd = audio.createGain();
    const bus = getWhistleBus();
    w.type = 'sine'; h.type = 'sine';
    w.frequency.setValueAtTime(frequency * .985, start); w.frequency.linearRampToValueAtTime(frequency, start + .06);
    h.frequency.setValueAtTime(frequency * 2, start); hg.gain.value = .08;
    vib.frequency.value = 5.6; vd.gain.value = frequency * .012; vib.connect(vd); vd.connect(w.frequency);
    env.gain.setValueAtTime(.0001, start); env.gain.exponentialRampToValueAtTime(volume, start + .05);
    env.gain.setValueAtTime(volume, end - .08); env.gain.exponentialRampToValueAtTime(.0001, end);
    w.connect(env); h.connect(hg).connect(env); env.connect(bus.dry); env.connect(bus.reverb);
    [w, h, vib].forEach((o) => { o.start(start); o.stop(end + .05); });
  }
  function whistleMelody() {
    const n = (f, d, s, v = .15) => whistleNote(f, d, v, s);
    n(659.25, .5, 0); n(783.99, .5, .5); n(880, 1, 1, .16);
    n(783.99, .5, 2); n(659.25, .5, 2.5); n(587.33, 1, 3, .14);
    n(659.25, .5, 4.5); n(783.99, .5, 5); n(987.77, 1, 5.5, .16);
    n(880, .5, 6.5); n(783.99, .5, 7); n(659.25, 1, 7.5, .145);
  }
  // Background music: a small step sequencer with one tune per world.
