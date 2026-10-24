// ====================== AUDIO – procedural 3D sound engine (Web Audio, no asset files) ======================
// Positional HRTF panning, air absorption + speed-of-sound delay for distant sounds, outdoor reverb,
// layered weapon synthesis, explosions, footsteps by surface, engines and ambience.

const GUNS = {
  //          crack  body(freq, decay)  thump(f0, decay)  gain  reverb
  pistol:  { crack: .7, bf: 2600, bd: .09, tf: 160, td: .07, g: .55, rv: .25 },
  smg:     { crack: .6, bf: 2200, bd: .08, tf: 140, td: .06, g: .5, rv: .22 },
  ar:      { crack: .9, bf: 1800, bd: .13, tf: 120, td: .1, g: .7, rv: .3 },
  shotgun: { crack: .8, bf: 1100, bd: .22, tf: 90, td: .16, g: .85, rv: .38 },
  sniper:  { crack: 1.1, bf: 1500, bd: .28, tf: 70, td: .2, g: 1, rv: .5 }
};

export function createAudio() {
  let ac = null, master, sfxBus, reverbIn, white, brown, ir, windGain, windFilter, planeGain, planeOsc, vehGain, vehOsc, vehFilter;
  let volume = 1, birdT = 4, ready = false;
  const L = { x: 0, y: 0, z: 0 };

  function makeNoise(seconds, brownian) {
    const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brownian) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  // outdoor impulse response: short early reflections + ~2.4s diffuse tail
  function makeIR() {
    const len = ac.sampleRate * 2.4, b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) { const t = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (t < 0.08 ? 0.6 : 0.35); }
      for (const [t, g] of [[0.011, .5], [0.023, .35], [0.041, .25], [0.067, .2]]) d[Math.floor(t * ac.sampleRate) + c * 7] += g;
    }
    return b;
  }

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.2;
      master = ac.createGain(); master.gain.value = volume; master.connect(comp); comp.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.connect(master);
      const conv = ac.createConvolver(); conv.buffer = ir = makeIR();
      reverbIn = ac.createGain(); reverbIn.gain.value = 0.6; reverbIn.connect(conv); conv.connect(master);
      white = makeNoise(1.5, false); brown = makeNoise(2, true);
      // wind bed
      const ws = ac.createBufferSource(); ws.buffer = brown; ws.loop = true;
      windFilter = ac.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
      windGain = ac.createGain(); windGain.gain.value = 0;
      ws.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); ws.start();
      // plane drone (two detuned saws through a lowpass)
      planeGain = ac.createGain(); planeGain.gain.value = 0;
      const pf = ac.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 380; pf.connect(planeGain); planeGain.connect(master);
      planeOsc = [55, 55.7, 110.4].map(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(pf); o.start(); return o; });
      // vehicle engine
      vehGain = ac.createGain(); vehGain.gain.value = 0;
      vehFilter = ac.createBiquadFilter(); vehFilter.type = 'lowpass'; vehFilter.frequency.value = 600; vehFilter.connect(vehGain); vehGain.connect(master);
      vehOsc = [0, 1].map(i => { const o = ac.createOscillator(); o.type = i ? 'square' : 'sawtooth'; o.frequency.value = 40; o.connect(vehFilter); o.start(); return o; });
      ready = true;
    } catch (e) { ac = null; }
  }

  // ---------- routing helpers ----------
  // returns an input node placed at (x,y,z); handles distance, air absorption, delay and reverb send
  function spatial(x, y, z, { gain = 1, rv = .25, ref = 4, at = 0 } = {}) {
    const d = Math.hypot(x - L.x, y - L.y, z - L.z), t = ac.currentTime + at + Math.min(d / 343, 1.5);
    const input = ac.createGain(), air = ac.createBiquadFilter(), out = ac.createGain();
    air.type = 'lowpass'; air.frequency.value = Math.max(700, 18000 / (1 + d / 45));
    out.gain.value = gain * volume;
    input.connect(air);
    if (d < 1.5) air.connect(out);
    else {
      const p = ac.createPanner();
      p.panningModel = d < 60 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.1; p.maxDistance = 3000;
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
      air.connect(p); p.connect(out);
    }
    out.connect(sfxBus);
    const send = ac.createGain(); send.gain.value = rv * Math.min(1, 0.4 + d / 150); out.connect(send); send.connect(reverbIn);
    return { input, t, d };
  }
  function noiseHit(dest, t, { f = 2000, type = 'lowpass', q = 0.7, g = 1, a = 0.002, dur = 0.15, buf = white, rate = 1 }) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), e = ac.createGain();
    s.buffer = buf; s.loop = true; s.playbackRate.value = rate; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    s.connect(fl); fl.connect(e); e.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + a + dur + 0.05);
    return fl;
  }
  function tone(dest, t, { f0 = 200, f1 = 50, type = 'sine', g = 1, a = 0.003, dur = 0.12 }) {
    const o = ac.createOscillator(), e = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    o.connect(e); e.connect(dest); o.start(t); o.stop(t + a + dur + 0.05);
  }

  // ---------- sound recipes ----------
  function gun(kind, x, y, z, mine) {
    const G = GUNS[kind] || GUNS.ar, { input, t, d } = spatial(x, y, z, { gain: G.g, rv: G.rv, ref: mine ? 6 : 5 });
    const far = d > 120;
    if (!far) noiseHit(input, t, { f: 3500, type: 'highpass', g: G.crack, dur: 0.035, a: 0.001 });
    noiseHit(input, t, { f: G.bf * (far ? 0.4 : 1), g: 0.9, dur: G.bd * (far ? 1.6 : 1), a: 0.001 });
    tone(input, t, { f0: G.tf, f1: 38, g: far ? 0.5 : 1, dur: G.td + (far ? 0.1 : 0) });
    if (kind === 'shotgun') noiseHit(input, t + 0.01, { f: 600, g: 0.6, dur: 0.3, buf: brown });
    if (mine) {
      noiseHit(input, t + 0.035, { f: 5000, type: 'bandpass', q: 3, g: 0.12, dur: 0.03 }); // action cycling
      if (kind === 'sniper' || kind === 'shotgun') { noiseHit(input, t + 0.45, { f: 3000, type: 'bandpass', q: 4, g: 0.25, dur: 0.05 }); noiseHit(input, t + 0.62, { f: 2200, type: 'bandpass', q: 4, g: 0.25, dur: 0.05 }); }
    }
    // slap-back echo off distant terrain
    noiseHit(input, t + 0.25 + Math.random() * 0.2, { f: 900, g: far ? 0.35 : 0.18, dur: 0.25, buf: brown });
  }
  function explosion(x, y, z) {
    const { input, t, d } = spatial(x, y, z, { gain: 1.6, rv: 0.7, ref: 10 });
    tone(input, t, { f0: 90, f1: 22, g: 1.2, dur: 1.4, a: 0.005 });
    noiseHit(input, t, { f: d < 80 ? 3500 : 900, g: 1, dur: 0.12, a: 0.001 });
    noiseHit(input, t, { f: 420, g: 1.1, dur: 1.6, a: 0.01, buf: brown });
    noiseHit(input, t + 0.05, { f: 1500, type: 'bandpass', q: 0.5, g: 0.4, dur: 0.9 });
    for (let i = 0; i < 8; i++) noiseHit(input, t + 0.15 + Math.random() * 0.9, { f: 2500 + Math.random() * 3000, type: 'bandpass', q: 5, g: 0.08, dur: 0.03 }); // debris crackle
    noiseHit(input, t + 0.6 + Math.random() * 0.4, { f: 300, g: 0.45, dur: 1.2, buf: brown }); // terrain echo
  }
  function footstep(x, y, z, surface, mine) {
    const { input, t } = spatial(x, y, z, { gain: mine ? 0.35 : 0.5, rv: 0.05, ref: 2 });
    if (surface === 'water') { noiseHit(input, t, { f: 1200, type: 'bandpass', q: 0.8, g: 0.6, dur: 0.18 }); noiseHit(input, t + 0.05, { f: 3000, type: 'highpass', g: 0.25, dur: 0.12 }); return; }
    tone(input, t, { f0: 110, f1: 60, g: 0.5, dur: 0.05 });
    if (surface === 'road') noiseHit(input, t, { f: 2500, type: 'bandpass', q: 1.5, g: 0.35, dur: 0.04 });
    else if (surface === 'floor') noiseHit(input, t, { f: 1600, type: 'bandpass', q: 2, g: 0.4, dur: 0.05 });
    else { noiseHit(input, t, { f: 4500, type: 'highpass', g: 0.25, dur: 0.09 }); noiseHit(input, t + 0.03, { f: 1800, type: 'bandpass', q: 1, g: 0.2, dur: 0.07 }); }
  }
  function ui(kind) {
    const out = ac.createGain(); out.gain.value = volume; out.connect(sfxBus);
    const t = ac.currentTime;
    if (kind === 'hit') tone(out, t, { f0: 2400, f1: 1800, type: 'triangle', g: 0.25, dur: 0.05 });
    else if (kind === 'head') { tone(out, t, { f0: 3200, f1: 3000, type: 'sine', g: 0.3, dur: 0.25 }); tone(out, t, { f0: 4800, f1: 4700, type: 'sine', g: 0.12, dur: 0.18 }); }
    else if (kind === 'kill') { tone(out, t, { f0: 880, f1: 860, type: 'triangle', g: 0.3, dur: 0.2 }); tone(out, t + 0.09, { f0: 1320, f1: 1300, type: 'triangle', g: 0.3, dur: 0.35 }); }
    else if (kind === 'pickup') { noiseHit(out, t, { f: 3000, type: 'bandpass', q: 2, g: 0.25, dur: 0.05 }); tone(out, t + 0.02, { f0: 600, f1: 1200, type: 'triangle', g: 0.15, dur: 0.1 }); }
    else if (kind === 'hurt') { tone(out, t, { f0: 140, f1: 60, g: 0.6, dur: 0.18 }); noiseHit(out, t, { f: 700, g: 0.3, dur: 0.12, buf: brown }); }
    else if (kind === 'empty') noiseHit(out, t, { f: 4000, type: 'bandpass', q: 6, g: 0.3, dur: 0.02 });
    else if (kind === 'beep') tone(out, t, { f0: 1000, f1: 1000, type: 'square', g: 0.08, dur: 0.12 });
    else if (kind === 'zone') { tone(out, t, { f0: 520, f1: 520, type: 'triangle', g: 0.2, dur: 0.3 }); tone(out, t + 0.35, { f0: 390, f1: 390, type: 'triangle', g: 0.2, dur: 0.45 }); }
  }
  function reload(dur) {
    const out = ac.createGain(); out.gain.value = volume * 0.7; out.connect(sfxBus);
    const t = ac.currentTime;
    const clk = (at, f, g = .35) => noiseHit(out, t + at, { f, type: 'bandpass', q: 5, g, dur: 0.035 });
    clk(0.15, 2200); noiseHit(out, t + 0.2, { f: 900, type: 'bandpass', q: 2, g: 0.2, dur: 0.12 }); // mag out
    clk(dur * 0.6, 1800, .45); clk(dur * 0.6 + 0.05, 3200);                                   // mag in
    clk(dur - 0.25, 2600, .5); clk(dur - 0.12, 3600, .4);                                     // charging handle
  }
  function chirp(x, y, z) {
    const { input, t } = spatial(x, y, z, { gain: 0.12, rv: 0.4, ref: 8 });
    const n = 2 + Math.floor(Math.random() * 4), base = 2500 + Math.random() * 2500;
    for (let i = 0; i < n; i++) tone(input, t + i * 0.11, { f0: base * (1 + Math.random() * .3), f1: base * .7, type: 'sine', g: 0.5, dur: 0.07 });
  }

  return {
    init,
    get ready() { return ready; },
    setVolume(v) { volume = v; if (master) master.gain.value = v; },
    // kind: gun:<type> | explosion | step:<surface> | reload | ui kinds | whoosh | chute | splash | pin | bounce | throw
    play(kind, x, y, z, opt = {}) {
      if (!ac) return;
      if (kind.startsWith('gun:')) return gun(kind.slice(4), x, y, z, opt.mine);
      if (kind === 'explosion') return explosion(x, y, z);
      if (kind.startsWith('step:')) return footstep(x, y, z, kind.slice(5), opt.mine);
      if (kind === 'reload') return reload(opt.dur || 2);
      if (['hit', 'head', 'kill', 'pickup', 'hurt', 'empty', 'beep', 'zone'].includes(kind)) return ui(kind);
      const { input, t } = spatial(x, y, z, { gain: 0.6, rv: 0.2, ref: 3 });
      if (kind === 'whoosh') noiseHit(input, t, { f: 500, g: 0.6, dur: 0.6, a: 0.15, buf: brown });
      else if (kind === 'chute') { for (let i = 0; i < 3; i++) noiseHit(input, t + i * 0.07, { f: 800, type: 'bandpass', q: 0.7, g: 0.6, dur: 0.1, buf: brown }); }
      else if (kind === 'splash') { noiseHit(input, t, { f: 1500, type: 'bandpass', q: 0.6, g: 0.7, dur: 0.35 }); noiseHit(input, t + 0.1, { f: 4000, type: 'highpass', g: 0.2, dur: 0.3 }); }
      else if (kind === 'pin') { tone(input, t, { f0: 3800, f1: 3600, type: 'triangle', g: 0.25, dur: 0.15 }); noiseHit(input, t + 0.12, { f: 5000, type: 'bandpass', q: 6, g: 0.25, dur: 0.03 }); }
      else if (kind === 'throw') noiseHit(input, t, { f: 900, type: 'bandpass', q: 0.8, g: 0.4, dur: 0.25, a: 0.06 });
      else if (kind === 'bounce') { tone(input, t, { f0: 1700, f1: 1500, type: 'triangle', g: 0.25 * (opt.g || 1), dur: 0.06 }); noiseHit(input, t, { f: 2500, type: 'bandpass', q: 3, g: 0.2 * (opt.g || 1), dur: 0.04 }); }
      else if (kind === 'impact') noiseHit(input, t, { f: 2000 + Math.random() * 2000, type: 'bandpass', q: 2, g: 0.25, dur: 0.05 });
    },
    // per-frame: listener pose + continuous sources
    update(cam, dt, s) {
      if (!ac) return;
      const e = cam.matrixWorld.elements, l = ac.listener, t = ac.currentTime;
      L.x = cam.position.x; L.y = cam.position.y; L.z = cam.position.z;
      if (l.positionX) {
        l.positionX.setTargetAtTime(L.x, t, 0.02); l.positionY.setTargetAtTime(L.y, t, 0.02); l.positionZ.setTargetAtTime(L.z, t, 0.02);
        l.forwardX.setTargetAtTime(-e[8], t, 0.02); l.forwardY.setTargetAtTime(-e[9], t, 0.02); l.forwardZ.setTargetAtTime(-e[10], t, 0.02);
        l.upX.setTargetAtTime(e[4], t, 0.02); l.upY.setTargetAtTime(e[5], t, 0.02); l.upZ.setTargetAtTime(e[6], t, 0.02);
      } else { l.setPosition(L.x, L.y, L.z); l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
      windGain.gain.setTargetAtTime(s.wind * volume, t, 0.2); windFilter.frequency.setTargetAtTime(350 + s.wind * 900, t, 0.3);
      const pd = s.plane ? Math.hypot(s.plane.x - L.x, s.plane.y - L.y, s.plane.z - L.z) : 1e9;
      planeGain.gain.setTargetAtTime(s.onPlane ? 0.16 * volume : Math.min(0.12, 40 / (pd + 1)) * volume, t, 0.3);
      vehGain.gain.setTargetAtTime(s.vehicle !== null ? (0.06 + Math.min(0.08, Math.abs(s.vehicle) * 0.004)) * volume : 0, t, 0.1);
      if (s.vehicle !== null) { const f = 32 + Math.abs(s.vehicle) * 2.6; vehOsc[0].frequency.setTargetAtTime(f, t, 0.1); vehOsc[1].frequency.setTargetAtTime(f * 0.5, t, 0.1); vehFilter.frequency.setTargetAtTime(300 + Math.abs(s.vehicle) * 40, t, 0.1); }
      // birds in the countryside when nothing is shooting
      if (s.ground && (birdT -= dt) <= 0) { birdT = 3 + Math.random() * 9; const a = Math.random() * 6.28, r = 15 + Math.random() * 40; chirp(L.x + Math.cos(a) * r, L.y + 6, L.z + Math.sin(a) * r); }
    },
    quiet() { birdT = 8; }
  };
}
