// The bar's sound: a slow, smoky jazz trio (piano, upright bass, brushes) and rain, made live in the browser,
// so there are no audio files to host or license. To use a real recording instead, set JAZZ_FILE below.
(function () {
  'use strict';
  const JAZZ_FILE = null;               // e.g. 'audio/jazz-loop.mp3' (a seamless loop); null = play the built-in trio
  const BPM = 66;
  const BEAT = 60 / BPM;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // eight bars, two beats of "A" and "B" where a bar holds two chords: [root (bass), piano voicing, scale for the horn]
  const CH = {
    Dm9: [38, [53, 57, 60, 64], [62, 64, 65, 67, 69, 72, 74]],
    G13: [43, [53, 59, 64, 69], [62, 65, 67, 69, 71, 72, 74]],
    Cmaj9: [36, [52, 55, 59, 62], [64, 67, 69, 71, 72, 74, 76]],
    A7b13: [45, [55, 61, 65, 71], [61, 64, 65, 69, 70, 72, 73]],
    Em7: [40, [50, 55, 59, 64], [64, 66, 67, 71, 74, 76, 79]],
    A7: [45, [55, 61, 64, 67], [61, 64, 67, 69, 71, 73, 76]]
  };
  const BARS = [['Dm9'], ['G13'], ['Cmaj9'], ['A7b13'], ['Dm9'], ['G13'], ['Em7', 'A7'], ['Dm9', 'G13']];

  function createEngine(ctx, dest, opts) {
    opts = opts || {};
    const reverb = ctx.createConvolver();
    {   // a small, dark room
      const len = Math.floor(ctx.sampleRate * 2.2), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      reverb.buffer = buf;
    }
    const wet = ctx.createGain(); wet.gain.value = .3; reverb.connect(wet); wet.connect(dest);
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(dest); bus.connect(reverb);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    function env(g, t, a, peak, decay) {
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
    }
    // electric piano: a sine pair with a bell-like attack
    function piano(t, midi, vel) {
      const f = mtof(midi), car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), out = ctx.createGain(), lp = ctx.createBiquadFilter();
      car.type = 'sine'; mod.type = 'sine'; car.frequency.value = f; mod.frequency.value = f * 2;
      mg.gain.setValueAtTime(f * .9, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + .5);
      mod.connect(mg); mg.connect(car.frequency); car.connect(out); lp.type = 'lowpass'; lp.frequency.value = 2600; out.connect(lp); lp.connect(bus);
      env(out, t, .006, vel, 1.5 + (midi < 56 ? .4 : 0)); car.start(t); mod.start(t); car.stop(t + 2.2); mod.stop(t + 2.2);
    }
    function bass(t, midi, vel, len) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = mtof(midi); o2.frequency.value = mtof(midi);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + .35);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(bus); env(g, t, .012, vel, len); o.start(t); o2.start(t); o.stop(t + len + .1); o2.stop(t + len + .1);
    }
    function brush(t, kind, vel) {                  // filtered noise: a swish for the snare, a tick for the ride
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; f.type = kind === 'swish' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 'swish' ? 4200 : 7200; f.Q.value = .7;
      s.connect(f); f.connect(g); g.connect(bus);
      if (kind === 'swish') { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vel, t + .09); g.gain.exponentialRampToValueAtTime(.0001, t + .26); } else env(g, t, .002, vel, .09);
      s.start(t, Math.random()); s.stop(t + .3);
    }
    function horn(t, midi, vel, dur) {
      const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = mtof(midi); lfo.frequency.value = 5; lg.gain.value = mtof(midi) * .006; lfo.connect(lg); lg.connect(o.frequency);
      lp.type = 'lowpass'; lp.frequency.value = 1700; o.connect(lp); lp.connect(g); g.connect(bus);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vel, t + .09); g.gain.setValueAtTime(vel, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.start(t); lfo.start(t); o.stop(t + dur + .05); lfo.stop(t + dur + .05);
    }

    let bar = 0, lastHorn = 64;
    // schedule one bar starting at time t0 (a bar is 4 beats; the swing makes the off-beat land two thirds of the way)
    function scheduleBar(t0, n) {
      const spec = BARS[n % BARS.length], nextSpec = BARS[(n + 1) % BARS.length];
      const sw = k => t0 + k * BEAT;                      // beat k of the bar
      const off = k => t0 + (k + 2 / 3) * BEAT;           // the swung "and" after beat k
      for (let b = 0; b < 4; b++) {
        const cn = spec[Math.min(spec.length - 1, Math.floor(b / (4 / spec.length)))], [root] = CH[cn];
        const next = CH[(b < 3 ? cn : nextSpec[0])][0];
        // walking bass: root, a chord tone, the fifth, then a half-step up or down to the next root
        const tones = [0, 3, 7, 10, 4], pick = b === 0 ? 0 : b === 1 ? tones[1 + (n % 2)] : b === 2 ? 7 : (next > root ? next - 1 : next + 1) - root;
        let m = root + pick; while (m > 52) m -= 12; while (m < 33) m += 12;
        bass(sw(b), m, b === 0 ? .26 : .2, BEAT * .85);
        // ride: ding, ding-a-ding
        brush(sw(b), 'tick', .035); if (b === 1 || b === 3) brush(off(b), 'tick', .02);
        if (b === 1 || b === 3) brush(sw(b), 'swish', .05);
      }
      // piano comping: a soft hit on one, a swung hit in the middle, sometimes one on the "and" of four
      const comp = (t, cname, vel) => { const [, v] = CH[cname]; v.forEach((m, i) => piano(t + i * .014 + Math.random() * .006, m, vel * (1 - i * .06))); };
      comp(sw(0) + .02, spec[0], .11);
      if (Math.random() < .75) comp(off(1), spec[spec.length > 1 ? 0 : 0], .08);
      if (spec.length > 1) comp(sw(2) + .02, spec[1], .1);
      if (Math.random() < .5) comp(off(3), spec[spec.length - 1], .07);
      // a muted horn, now and then
      if (n % 2 === 0 || Math.random() < .3) {
        const scale = CH[spec[0]][2]; let at = Math.random() < .5 ? 1 : 0, cnt = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < cnt && at < 3.5; i++) {
          let idx = scale.findIndex(x => x >= lastHorn - 2); if (idx < 0) idx = 3; idx = Math.max(0, Math.min(scale.length - 1, idx + (Math.random() < .5 ? -1 : 1) * (Math.random() < .7 ? 1 : 2)));
          const m = scale[idx] + 0, dur = BEAT * (.7 + Math.random() * 1.2); lastHorn = m;
          horn(t0 + at * BEAT, m, .05, dur); at += dur / BEAT + (Math.random() < .4 ? .5 : 0);
        }
      }
      bar++;
    }
    let nextBarTime = null;
    return {
      bus,
      scheduleUntil(until, startAt) {
        if (nextBarTime === null) nextBarTime = startAt;
        while (nextBarTime < until) { scheduleBar(nextBarTime, bar); nextBarTime += BEAT * 4; }
      }
    };
  }

  // ----- live playback -----
  let ctx = null, master = null, musicGain = null, rainGain = null, engine = null, timer = 0, startedAt = 0;
  let muted = localStorage.getItem('party_muted') === '1', volume = Number(localStorage.getItem('party_volume') || .7), duck = false, jazzEl = null;
  const listeners = [];
  const emit = () => listeners.forEach(f => f({ muted, volume }));
  const target = () => (muted ? 0 : volume * (duck ? .3 : 1));
  function applyGain(slow) { if (master) master.gain.setTargetAtTime(target(), ctx.currentTime, slow ? 1.2 : .08); }

  function startRain() {
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; d[i] = (b0 + b1 + b2 + w * .05) * 3.2; } }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = .4;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    rainGain = ctx.createGain(); rainGain.gain.value = .18;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .08; lg.gain.value = .03; lfo.connect(lg); lg.connect(rainGain.gain);
    src.connect(bp); bp.connect(hp); hp.connect(rainGain); rainGain.connect(master); src.start(); lfo.start();
  }

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; master.connect(comp); comp.connect(ctx.destination);
    startRain();
    musicGain = ctx.createGain(); musicGain.gain.value = .9; musicGain.connect(master);
    if (JAZZ_FILE) { jazzEl = new Audio(JAZZ_FILE); jazzEl.loop = true; ctx.createMediaElementSource(jazzEl).connect(musicGain); jazzEl.play().catch(() => {}); }
    else {
      engine = createEngine(ctx, musicGain); startedAt = ctx.currentTime + .25;
      const tick = () => engine.scheduleUntil(ctx.currentTime + 1.5, startedAt);
      tick(); timer = setInterval(tick, 400);
    }
    master.gain.setValueAtTime(0, ctx.currentTime); applyGain(true);
    ctx.resume();
  }

  function click() {                  // a warm two-note chime for the menu button
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    [[659.3, 0], [987.8, .07]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(master);
      g.gain.setValueAtTime(.0001, t + d); g.gain.linearRampToValueAtTime(.28, t + d + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d + .6); o.start(t + d); o.stop(t + d + .7);
    });
  }

  window.PartyAudio = {
    start, click,
    isStarted: () => !!ctx,
    setMuted(m) { muted = !!m; localStorage.setItem('party_muted', muted ? '1' : '0'); applyGain(); emit(); },
    toggle() { this.setMuted(!muted); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); localStorage.setItem('party_volume', String(volume)); applyGain(); emit(); },
    setDuck(d) { duck = !!d; applyGain(true); },
    state: () => ({ muted, volume }),
    onChange(f) { listeners.push(f); },
    _engine: createEngine                // used by the offline test
  };
})();
