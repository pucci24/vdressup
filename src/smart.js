/* ==========================================================================
   smart.js — the smart cut-out: small open-source models, run on the device,
   that find the piece in a photo. They are fetched the first time a photo needs
   them (see ai/). Without them the simple cut-out in cutout.js does the job.
   ========================================================================== */
const Smart = (() => {
  const IDLE = 45000;
  let worker = null, broken = 0, seq = 0, idle = 0;
  const jobs = new Map(), ready = new Set();
  // a phone has less memory: the big model runs there only when asked for
  const small = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || (navigator.deviceMemory || 8) <= 4;
  const saver = !!(navigator.connection && navigator.connection.saveData);
  const can = () => broken < 2 && typeof Worker === 'function' && typeof WebAssembly === 'object' && /^https?:|^blob:/.test(location.protocol);

  function stop(err) {
    if (worker) worker.terminate();
    worker = null; ready.clear();
    for (const j of jobs.values()) j.rej(err || new Error('stopped'));
    jobs.clear();
  }
  function start() {
    worker = new Worker('ai/cut.js');
    worker.onmessage = e => {
      const m = e.data, j = jobs.get(m.id); if (!j) return;
      if (m.loading != null) { j.alive(); return j.note({ loading: m.loading, mb: m.mb }); }
      if (m.working) { j.alive(); ready.add(j.model); return j.note({ working: true }); }
      jobs.delete(m.id);
      m.err ? j.rej(new Error(m.err)) : j.res(m);
    };
    worker.onerror = e => { e.preventDefault && e.preventDefault(); broken++; stop(new Error('The smart cut-out could not start')); };
  }
  // one look at a canvas (squeezed to the model's square): see-through values, n × n
  function look(model, cv, note = () => { }) {
    const n = model === 'fine' ? 1024 : 320, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, n, n);
    const px = x.getImageData(0, 0, n, n).data;
    clearTimeout(idle);
    if (!worker) start();
    return new Promise((res, rej) => {
      const id = ++seq; let t = 0;
      const done = f => v => { clearTimeout(t); clearTimeout(idle); idle = setTimeout(() => { if (!jobs.size) stop(); }, IDLE); f(v); };
      // no answer and no progress for a while: give up on it, so an import never hangs
      const alive = () => { clearTimeout(t); t = setTimeout(() => { broken++; stop(new Error('The smart cut-out took too long')); }, model === 'fine' ? 90000 : 40000); };
      jobs.set(id, { model, note, alive, res: done(res), rej: done(rej) });
      alive();
      worker.postMessage({ id, model, px }, [px.buffer]);
    });
  }
  // an answer spread over a w × h area
  function spread(m, w, h) {
    const s = document.createElement('canvas'); s.width = s.height = m.n;
    const d = s.getContext('2d').createImageData(m.n, m.n); for (let i = 0; i < m.a.length; i++) d.data[i * 4 + 3] = m.a[i]; s.getContext('2d').putImageData(d, 0, 0);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h);
    const o = x.getImageData(0, 0, w, h).data, a = new Uint8ClampedArray(w * h);
    for (let p = 0; p < a.length; p++) a[p] = o[p * 4 + 3];
    return a;
  }
  function boxOf(gs, w, h, min, pad) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (const g of gs) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return null;
    const m = Math.round(Math.max(x1 - x0, y1 - y0) * pad) + 6;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m + 1); y1 = Math.min(h, y1 + m + 1);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  // look again at just the part of the photo that holds the piece, where it fills the model's view
  async function lookIn(model, cv, b, note) {
    const c = document.createElement('canvas'); c.width = b.w; c.height = b.h; c.getContext('2d').drawImage(cv, -b.x, -b.y);
    const m = await look(model, c, note), part = spread(m, b.w, b.h), g = new Uint8ClampedArray(cv.width * cv.height);
    for (let y = 0; y < b.h; y++) g.set(part.subarray(y * b.w, (y + 1) * b.w), (y + b.y) * cv.width + b.x);
    return g;
  }
  // faint strands with nothing solid beside them (a line between floorboards): dropped when they are a small
  // part of what was found. A fine chain is all strands, so it stays.
  function wisps(m, w, h) {
    const S = new Int32Array((w + 1) * (h + 1)); let solid = 0;
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { if (m[y * w + x] >= 200) row++; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
    solid = S[S.length - 1]; const lone = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (!m[p] || m[p] >= 200) continue;
      const x0 = Math.max(0, x - 4), y0 = Math.max(0, y - 4), x1 = Math.min(w, x + 5), y1 = Math.min(h, y + 5);
      if (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0] < 3) lone.push(p);
    }
    if (lone.length < solid * .05) for (const p of lone) m[p] = 0;
  }
  const share = m => { let n = 0; for (let p = 0; p < m.length; p++) if (m[p] >= 128) n++; return n / m.length; };

  /* Cut the piece out of a photo. The quick model looks twice (the whole photo, then closer); where the two
     looks disagree or stay vague (a chain, a thin handle), the finer model looks too, on a computer by
     itself and on a phone when asked. want: 'fine' asks for it, 'smart' does without. simple: what the simple
     cut-out made of it, which has the last word on small gaps when the background is plain. Resolves { mask, ok, fine, unsure }. */
  async function cut(cv, img, { want = '', note, simple } = {}) {
    if (!can()) throw new Error('unavailable');
    const w = cv.width, h = cv.height, first = await look('quick', cv, note);
    const g1 = spread(first, w, h), b1 = boxOf([g1], w, h, 60, .1);
    const g2 = b1 ? await lookIn('quick', cv, b1, note) : g1;
    let both = 0, any = 0, vague = 0, solid = 0;
    for (let p = 0; p < g1.length; p++) { const a = g1[p], b = g2[p]; if (a < b) { both += a; any += b; } else { both += b; any += a; } if (b > 40 && b < 215) vague++; if (b > 128) solid++; }
    const unsure = first.peak < .5 || !any || both / any < .85 || vague > Math.max(60, solid) * .35;
    let g = g2, span = b1 ? Math.max(b1.w, b1.h) / 320 : 3, fine = false;
    if (want === 'fine' || (unsure && !want && !small && !saver)) {
      try {
        const b = boxOf([g1, g2], w, h, 26, .12) || { x: 0, y: 0, w, h }, f = await lookIn('fine', cv, b, note);
        if (share(f) > .002) { g = f; span = Math.max(b.w, b.h) / 1024; fine = true; }
      } catch (e) { if (want === 'fine') throw e; if (!can()) throw e; }
    }
    const mask = Cutout.refine(img, g, span);
    let s = null;
    if (simple && simple.ok && simple.plain) { let i = 0, u = 0; for (let p = 0; p < mask.length; p++) { const a = mask[p] >= 128, b = simple.mask[p] >= 128; if (a && b) i++; if (a || b) u++; } if (i > u * .86) s = simple.mask; }
    Cutout.openings(img, mask, fine ? [g, g] : [g1, g2], s);
    if (s) Cutout.closeGaps(mask, s, w, h);
    wisps(mask, w, h);
    const n = share(mask);
    return { mask, ok: n > .003 && n < .985, fine, unsure: unsure && !fine };
  }
  return { cut, can, wisps, small, has: m => ready.has(m), stop };
})();
