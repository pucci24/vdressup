/* Sound effects, synthesized on the fly with Web Audio (no sound files).
   Cute bubbly pops for dressing, sparkly bells for saving, whooshes for sheets.
   Pieces put on one after another climb a little pentatonic scale, so dressing plays a tune. */
const SFX = (() => {
  let ctx = null, out = null, noiseBuf = null, enabled = true;
  const last = {};
  // C major pentatonic, C5 … A6
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  let step = 0, stepT = 0;

  function ac() {
    if (!enabled) return null;
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) { enabled = false; return null; }
        ctx = new C();
        out = ctx.createGain(); out.gain.value = .9;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        out.connect(comp); comp.connect(ctx.destination);
        const n = Math.floor(ctx.sampleRate * .6);
        noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => { });
      return ctx;
    } catch (e) { return null; }
  }
  // the first tap anywhere wakes the audio (browsers only allow sound after a gesture)
  const wake = () => { if (enabled) ac(); };
  window.addEventListener('pointerdown', wake, { capture: true, passive: true });
  window.addEventListener('keydown', wake, { capture: true, passive: true });

  // a single voice: frequency sweep f → f2, quick attack, exponential fade
  function tone({ f = 440, f2 = 0, t = 0, d = .15, type = 'sine', v = .3, a = .006, wob = 0, wobF = 16 }) {
    const t0 = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d * .9);
    if (wob) {   // vibrato (the boing in a boing)
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = wobF; lg.gain.setValueAtTime(wob, t0); lg.gain.exponentialRampToValueAtTime(1, t0 + d);
      l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + d + .05);
    }
    g.gain.setValueAtTime(.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(out);
    o.start(t0); o.stop(t0 + d + .05);
  }
  // filtered noise: whooshes, shutters, crumples
  function hiss({ t = 0, d = .2, v = .2, f = 1500, f2 = 0, q = 1.2, type = 'bandpass', a = .01 }) {
    const t0 = ctx.currentTime + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t0);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    s.connect(fl); fl.connect(g); g.connect(out);
    s.start(t0, Math.random() * .3); s.stop(t0 + d + .05);
  }
  // a glassy little bell: a pure tone with a soft overtone
  function bell(f, t = 0, d = .45, v = .22) {
    tone({ f, t, d, v, a: .004 });
    tone({ f: f * 2.76, t, d: d * .35, v: v * .22, a: .002 });
    tone({ f: f * 4.07, t, d: d * .18, v: v * .1, a: .002 });
  }
  const note = i => SCALE[Math.max(0, Math.min(SCALE.length - 1, i))];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const SOUNDS = {
    // putting a piece on: a bubbly pop that climbs the scale while you keep dressing
    wear() {
      const now = performance.now();
      step = now - stepT < 1600 ? (step + 1) % 8 : 0; stepT = now;
      const f = note(step + 1);
      tone({ f: f * .5, f2: f, d: .09, v: .32, type: 'sine', a: .003 });
      tone({ f: f * 2, t: .035, d: .12, v: .07, type: 'triangle' });
    },
    // taking it off: a soft drop
    off() { tone({ f: 740, f2: 330, d: .11, v: .2, type: 'sine', a: .003 }); },
    // tabs and arrows: a tiny tick
    tick() { tone({ f: 1900, f2: 1500, d: .035, v: .14, type: 'triangle', a: .002 }); },
    group() { tone({ f: 620, f2: 930, d: .07, v: .14 }); tone({ f: 930, t: .05, d: .08, v: .1, type: 'triangle' }); },
    // cycling to the next piece with the arrows
    swipe() { hiss({ d: .09, v: .07, f: 1200, f2: 3200, q: 2 }); SOUNDS.wear(); },
    // sheets sliding open and shut
    open() { hiss({ d: .2, v: .09, f: 500, f2: 2600, q: 1.4 }); tone({ f: 520, f2: 780, t: .04, d: .12, v: .1 }); },
    close() { hiss({ d: .16, v: .13, f: 2600, f2: 600, q: 1.4 }); tone({ f: 700, f2: 480, d: .08, v: .06 }); },
    // makeup and colours: a quick shimmer
    shimmer() {
      tone({ f: 1200, f2: 2400, d: .14, v: .07, type: 'triangle' });
      [2093, 2637, 3136].forEach((f, i) => bell(f, .04 + i * .045, .22, .07));
    },
    // SAVE LOOK: camera click, then a sparkly arpeggio
    sparkle() {
      hiss({ d: .04, v: .25, f: 5000, type: 'highpass', q: .7, a: .001 });
      hiss({ t: .055, d: .05, v: .18, f: 3500, type: 'highpass', q: .7, a: .001 });
      [1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => bell(f, .1 + i * .07, .6, .17));
      for (let i = 0; i < 5; i++) bell(pick([2637, 3136, 3520, 4186]), .38 + i * .05 + Math.random() * .03, .25, .045);
    },
    // AUTO DRESS: whoosh, slot-machine blips, ta-da
    shuffle() {
      hiss({ d: .32, v: .12, f: 400, f2: 4200, q: 1.1 });
      for (let i = 0; i < 7; i++) tone({ f: note(Math.floor(Math.random() * 7) + 2), t: .05 + i * .045, d: .05, v: .1, type: 'square', a: .002 });
      [783.99, 1046.5, 1318.51].forEach(f => bell(f, .4, .55, .11));
      bell(2093, .46, .5, .08);
    },
    // UNDRESS: a whoosh down and a boing
    undress() {
      hiss({ d: .28, v: .1, f: 3800, f2: 380, q: 1.1 });
      tone({ f: 190, f2: 330, t: .12, d: .38, v: .22, type: 'triangle', wob: 45, wobF: 14 });
    },
    // fit saved, done: ding-ding
    ding() { bell(1567.98, 0, .4, .17); bell(2093, .09, .55, .17); },
    // photos added: a little fanfare
    fanfare() {
      [[523.25, 0], [659.25, .09], [783.99, .18]].forEach(([f, t]) => { tone({ f, t, d: .14, v: .12, type: 'square', a: .004 }); bell(f * 2, t, .25, .08); });
      [1046.5, 1318.51, 1567.98].forEach(f => bell(f, .3, .8, .12));
      for (let i = 0; i < 4; i++) bell(pick([2637, 3136, 4186]), .45 + i * .06, .3, .05);
    },
    // automatic things (auto-match, auto-fit, straighten): a rising magic glissando
    magic() { [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => bell(note(i + 2), i * .035, .3, .08)); },
    // a dot or corner landing in place
    snap() { tone({ f: 2400, f2: 1600, d: .03, v: .13, type: 'sine', a: .001 }); tone({ f: 3200, t: .02, d: .04, v: .05, type: 'triangle' }); },
    // flip / turn: whoop up and back
    flip() { tone({ f: 500, f2: 1100, d: .09, v: .12 }); tone({ f: 1100, f2: 600, t: .08, d: .09, v: .1 }); },
    zoomIn() { tone({ f: 420, f2: 900, d: .12, v: .12, type: 'triangle' }); },
    zoomOut() { tone({ f: 900, f2: 420, d: .12, v: .12, type: 'triangle' }); },
    // deleting: a crumple and a drop
    trash() {
      for (let i = 0; i < 4; i++) hiss({ t: i * .035, d: .05, v: .12, f: 900 + Math.random() * 1800, q: 3 });
      tone({ f: 520, f2: 140, t: .06, d: .22, v: .14, type: 'triangle' });
    },
    // picture saved
    camera() {
      hiss({ d: .035, v: .3, f: 5500, type: 'highpass', q: .7, a: .001 });
      tone({ f: 1800, t: .01, d: .04, v: .06, type: 'square' });
      hiss({ t: .07, d: .06, v: .22, f: 4000, type: 'highpass', q: .7, a: .001 });
    },
    // something didn't work: a soft bonk
    bonk() { tone({ f: 240, f2: 150, d: .2, v: .18, type: 'triangle' }); tone({ f: 120, d: .12, v: .12 }); },
    // the sound switch itself
    toggle() { tone({ f: 1046.5, d: .08, v: .14 }); tone({ f: 1567.98, t: .06, d: .12, v: .14 }); },
  };

  function play(name) {
    if (!enabled || !SOUNDS[name] || document.hidden) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 45) return;   // a double event never doubles the sound
    last[name] = now;
    if (!ac()) return;
    try { SOUNDS[name](); } catch (e) { }
  }
  // the runway show's music: a four-on-the-floor loop, scheduled one beat at a time
  let beatT = 0;
  function beat(on) {
    clearInterval(beatT); beatT = 0;
    if (!on) return;
    const BASS = [65.41, 65.41, 77.78, 65.41, 58.27, 58.27, 87.31, 77.78], STAB = [[523.25, 622.25, 783.99], [466.16, 587.33, 698.46]];
    let i = 0;
    const bar = () => {
      if (!enabled || document.hidden || !ac()) return;
      tone({ f: 150, f2: 45, d: .16, v: .34, type: 'sine', a: .002 });
      hiss({ t: .235, d: .05, v: .07, f: 8000, type: 'highpass', q: .7, a: .001 });
      tone({ f: BASS[i % 8], t: .235, d: .18, v: .17, type: 'sawtooth', a: .006 });
      if (i % 2) hiss({ d: .1, v: .13, f: 1900, q: .8, a: .001 });
      if (i % 8 === 0 || i % 8 === 3) STAB[Math.floor(i / 8) % 2].forEach(f => tone({ f, t: .235, d: .13, v: .035, type: 'square', a: .004 }));
      i++;
    };
    bar(); beatT = setInterval(bar, 470);
  }
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled && ctx && ctx.state === 'running') ctx.suspend().catch(() => { });
  }
  // render one sound off-screen and measure it (for testing): { peak, rms, ms }
  async function measure(name) {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!O || !SOUNDS[name]) return null;
    const keep = [ctx, out, noiseBuf], sr = 22050, off = new O(1, sr * 1.6, sr);
    try {
      ctx = off; out = off.createGain(); out.gain.value = .9; out.connect(off.destination);
      noiseBuf = off.createBuffer(1, sr * .6, sr);
      const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      SOUNDS[name]();
    } finally { [ctx, out, noiseBuf] = keep; }
    const d = (await off.startRendering()).getChannelData(0);
    let peak = 0, sum = 0, endI = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; if (a > .003) endI = i; }
    return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), ms: Math.round(endI / sr * 1000) };
  }
  return { play, beat, setEnabled, measure, names: Object.keys(SOUNDS), get enabled() { return enabled; } };
})();
