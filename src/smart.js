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
    worker = null; ready.clear(); studied = null;
    for (const j of jobs.values()) j.rej(err || new Error('stopped'));
    jobs.clear();
  }
  function start() {
    worker = new Worker('ai/cut.js');
    worker.onmessage = e => {
      const m = e.data, j = jobs.get(m.id); for (const o of jobs.values()) o.alive();   // (jobs wait their turn)
      if (!j) return;
      if (m.loading != null) return j.note({ loading: m.loading, mb: m.mb });
      if (m.working) { ready.add(j.model); return j.note({ working: true }); }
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
    return send(model, { px }, [px.buffer], note, model === 'fine' ? 90000 : 40000);
  }
  function send(model, msg, hand, note, wait) {
    clearTimeout(idle);
    if (!worker) start();
    return new Promise((res, rej) => {
      const id = ++seq; let t = 0;
      const done = f => v => { clearTimeout(t); clearTimeout(idle); idle = setTimeout(() => { if (!jobs.size) stop(); }, IDLE); f(v); };
      // no answer and no progress for a while: give up on it, so an import never hangs
      const alive = () => { clearTimeout(t); t = setTimeout(() => { broken++; stop(new Error('The smart cut-out took too long')); }, wait); };
      jobs.set(id, { model, note, alive, res: done(res), rej: done(rej) });
      alive();
      worker.postMessage({ id, model, ...msg }, hand);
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

  /* ---------- one piece out of a photo of someone wearing it ----------
     The player draws a loop around it. SlimSAM is asked about points inside the loop and just outside it, and
     gives several guesses (just the sleeve, the jacket, the whole person). Colour picks among them: the
     piece's own colours against those of everything outside the loop, which is where the face, hair and other
     clothes are. Then it is asked again about whatever still looks wrong, and the guesses vote.
     All of this happens on a small copy (at most GRID across); the outline is drawn on the full photo at the end. */
  const GRID = 400, C3 = 4096, shade = (d, i) => (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4);
  // the point deepest inside an area, and how deep it is
  function deepest(m, w, h) {
    const d = new Float32Array(w * h); let best = 0, bp = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (m[p]) d[p] = x && y ? Math.min(d[p - 1] + 1, d[p - w] + 1, d[p - w - 1] + 1.4, x < w - 1 ? d[p - w + 1] + 1.4 : 1) : 1; }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const p = y * w + x; if (!d[p]) continue;
      d[p] = x < w - 1 && y < h - 1 ? Math.min(d[p], d[p + 1] + 1, d[p + w] + 1, d[p + w + 1] + 1.4, x ? d[p + w - 1] + 1.4 : 1) : 1;
      if (d[p] > best) { best = d[p]; bp = p; }
    }
    return [bp % w, Math.floor(bp / w), best];
  }
  // up to k points well inside an area, away from each other
  function pointsIn(m, w, h, k, min = 2) {
    const c = Uint8Array.from(m), out = [];
    while (out.length < k) {
      const [x, y, d] = deepest(c, w, h); if (d < min) break;
      out.push([x, y]); const r = Math.max(d * .9, 4), r2 = r * r;
      for (let yy = Math.max(0, Math.ceil(y - r)); yy < Math.min(h, y + r); yy++) for (let xx = Math.max(0, Math.ceil(x - r)); xx < Math.min(w, x + r); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 < r2) c[yy * w + xx] = 0;
    }
    return out;
  }
  // k points all round, a little outside the loop
  function pointsRound(L, w, h, k, r) {
    let cx = 0, cy = 0, n = 0; for (let p = 0; p < L.length; p++) if (L[p]) { cx += p % w; cy += Math.floor(p / w); n++; } cx /= n; cy /= n;
    const out = [];
    for (let i = 0; i < k; i++) {
      const a = i / k * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a); let far = 0;
      for (let t = 0; t < w + h; t++) { const x = Math.round(cx + dx * t), y = Math.round(cy + dy * t); if (x < 0 || y < 0 || x >= w || y >= h) break; if (L[y * w + x]) far = t; }
      const x = Math.round(cx + dx * (far + r)), y = Math.round(cy + dy * (far + r)); if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && !L[y * w + x]) out.push([x, y]);
    }
    return out;
  }
  // the average of a small square around every point
  function soften(s, w, h, r) {
    const W = w + 1, I = new Float64Array(W * (h + 1)), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += s[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1); o[y * w + x] = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0)); }
    return o;
  }
  // -1 (a colour from around the piece) to 1 (one of the piece's own), for every point in the loop
  function colours(d, core, L, far) {
    const a = new Float32Array(C3), b = Float32Array.from(far.H); let na = 0, nb = far.n;
    for (let p = 0; p < L.length; p++) { if (core[p]) { a[shade(d, p * 4)]++; na++; } else if (!L[p]) { b[shade(d, p * 4)]++; nb++; } }
    for (const H of [a, b]) for (const s of [1, 16, 256]) { const o = H.slice(); for (let i = 0; i < C3; i++) { const k = Math.floor(i / s) % 16; H[i] = o[i] * .5 + (k ? o[i - s] : o[i]) * .25 + (k < 15 ? o[i + s] : o[i]) * .25; } }
    const T = new Float32Array(C3), s = new Float32Array(L.length);
    for (let i = 0; i < C3; i++) T[i] = Math.max(-1, Math.min(1, Math.log((a[i] / (na || 1) + 1e-5) / (b[i] / (nb || 1) + 1e-5)) / 2));
    for (let p = 0; p < L.length; p++) if (L[p]) s[p] = T[shade(d, p * 4)];
    return s;
  }
  /* Studying a photo takes most of the time and answering about it very little, so the last part studied is
     kept: another loop there is answered at once. ahead() starts on it while the player is still drawing. */
  const NEAR = 3.8;
  let studied = null;
  const around = (w, h, b, k) => { const p = Math.round(Math.max(b.w, b.h) * k), x = Math.max(0, b.x - p), y = Math.max(0, b.y - p); return { x, y, w: Math.min(w, b.x + b.w + p) - x, h: Math.min(h, b.y + b.h + p) - y }; };
  // can what was studied answer for a loop with the outer box b? Not when the piece would be too small in it.
  function serves(s, cv, b) {
    if (!s || s.cv !== cv) return false;
    const w = cv.width, h = cv.height, want = around(w, h, b, .45), need = around(w, h, b, .1);
    return Math.max(s.w, s.h) <= Math.max(want.w, want.h) * NEAR && s.x <= need.x && s.y <= need.y && s.x + s.w >= need.x + need.w && s.y + s.h >= need.y + need.h;
  }
  function study(cv, b) {
    const big = Math.max(b.w, b.h), c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(cv, b.x, b.y, b.w, b.h, 0, 0, b.w * 1024 / big, b.h * 1024 / big);
    const px = x.getImageData(0, 0, 1024, 1024).data, s = studied = { cv, ...b, note: null };
    s.done = send('see', { px }, [px.buffer], n => s.note && s.note(n), 120000); s.done.catch(() => { if (studied === s) studied = null; });
    return s;
  }
  function ahead(cv, mask) {
    if (!can() || saver) return;
    // (all of it, so any piece in it can be looped; a small thing in a big photo is studied closer up)
    const w = cv.width, h = cv.height, all = { x: 0, y: 0, w, h }, m = boxOf([mask], w, h, 127, .3), b = m && Math.max(w, h) > Math.max(m.w, m.h) * 1.6 ? m : all;
    if (!studied || studied.cv !== cv) try { study(cv, b); } catch (e) { studied = null; }
  }
  /* cv, img: the photo; loop: 1 inside what was drawn. Resolves the piece as a mask, or null when nothing stood out. */
  async function inside(cv, img, loop, { note = () => { } } = {}) {
    if (!can()) throw new Error('unavailable');
    const w = cv.width, h = cv.height; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let p = 0; p < loop.length; p++) if (loop[p]) { const x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return null;
    // the part of the photo around the loop, seen up close
    const lb = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, part = serves(studied, cv, lb) ? studied : study(cv, around(w, h, lb, .45));
    part.note = note; x0 = part.x; y0 = part.y; x1 = x0 + part.w; y1 = y0 + part.h;
    const bw = x1 - x0, bh = y1 - y0, big = Math.max(bw, bh), k = Math.min(1, GRID / big), gw = Math.max(8, Math.round(bw * k)), gh = Math.max(8, Math.round(bh * k)), N = gw * gh;
    const view = (W, H, dw, dh) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(cv, x0, y0, bw, bh, 0, 0, dw, dh); return x.getImageData(0, 0, W, H).data; };
    const d = view(gw, gh, gw, gh), L = new Uint8Array(N); let LN = 0;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (loop[(y0 + Math.min(bh - 1, Math.floor((y + .5) / k))) * w + x0 + Math.min(bw - 1, Math.floor((x + .5) / k))]) { L[y * gw + x] = 1; LN++; }
    if (LN < 60) return null;
    const far = { H: new Float32Array(C3), n: 0 };
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (x < x0 || y < y0 || x >= x1 || y >= y1) { far.H[shade(img.data, (y * w + x) * 4)]++; far.n++; }
    const near = 9 * k * k; for (let i = 0; i < C3; i++) far.H[i] *= near; far.n *= near;   // counted on the small copy's scale
    await part.done;

    const all = [], to = big * k / 1024, over = (m, n) => { let i = 0, u = 0; for (let p = 0; p < N; p++) { const a = m[p] > .5, b = n[p] > .5; if (a && b) i++; if (a || b) u++; } return i / (u || 1); };
    async function ask(on, off) {
      const pts = [...on.map(p => [...p, 1]), ...off.map(p => [...p, 0])]; if (!on.length) return;
      const r = await send('tap', { points: pts.flatMap(p => [(p[0] + .5) / to, (p[1] + .5) / to]), labels: pts.map(p => p[2]) }, [], note, 30000);
      const f = 256 / gridSide, top = 254.999;
      for (let g = 0; g < 3; g++) {
        const z = soften3(r.m.subarray(g * 65536, (g + 1) * 65536)), m = new Float32Array(N); let n = 0;
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          const p = y * gw + x; if (!L[p]) continue;
          const u = Math.max(0, Math.min(top, (x + .5) * f - .5)), v = Math.max(0, Math.min(top, (y + .5) * f - .5)), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b, i = b * 256 + a;
          m[p] = 1 / (1 + Math.exp(-.8 * ((z[i] * (1 - s) + z[i + 1] * s) * (1 - t) + (z[i + 256] * (1 - s) + z[i + 257] * s) * t))); if (m[p] > .5) n++;
        }
        if (n > LN * .06) all.push({ m, sure: r.sure[g], fill: over(m, L) });
      }
    }
    const gridSide = Math.max(gw, gh), round = pointsRound(L, gw, gh, 6, gridSide * .02 + 2), first = pointsIn(L, gw, gh, 3);
    await ask(first, round); await ask(first.slice(0, 1), round);
    if (!all.length) return null;
    // where most guesses agree, the ones that fill the loop counting for more
    const core = new Uint8Array(N); { const v = new Float32Array(N); let t = 0; for (const c of all) { const q = c.fill * c.fill * c.sure; t += q; for (let p = 0; p < N; p++) if (c.m[p] > .5) v[p] += q; } for (let p = 0; p < N; p++) core[p] = v[p] >= t * .75 ? 1 : 0; }
    const s = colours(d, core, L, far);
    const worth = c => { if (c.v == null) { let a = 0; for (let p = 0; p < N; p++) if (L[p]) a += c.m[p] > .5 ? s[p] : -s[p]; c.v = a / LN + c.sure * .4 + Math.min(c.fill, .6) * .5; } return c.v; };
    const best = () => all.reduce((a, b) => worth(b) > worth(a) ? b : a);
    const lim = Math.max(2, Math.sqrt(LN) * .03), own = pointsIn(core, gw, gh, 3);
    let b = best();
    for (let r = 0; r < 2 && own.length; r++) {
      const wrong = new Uint8Array(N), gone = new Uint8Array(N);
      for (let p = 0; p < N; p++) if (L[p]) { if (b.m[p] > .5) wrong[p] = s[p] < -.35 ? 1 : 0; else gone[p] = s[p] > .35 ? 1 : 0; }
      const off = pointsIn(wrong, gw, gh, 3, lim), on = pointsIn(gone, gw, gh, 2, lim * 1.5); if (!off.length && !on.length) break;
      await ask([...own, ...on], [...off, ...round]); if (off.length) await ask(own.slice(0, 2), [...off, ...round]);
      const was = b; b = best(); if (b === was) break;
    }
    // the guesses vote, the better ones louder; colour settles what they disagree on
    const loud = all.map(c => Math.exp((worth(c) - worth(b)) * 12)), sum = loud.reduce((x, y) => x + y, 0), soft = soften(s, gw, gh, Math.max(1, Math.round(Math.sqrt(LN) * .006))), P = new Float32Array(N);
    all.forEach((c, i) => { const q = loud[i] / sum; if (q > 1e-4) for (let p = 0; p < N; p++) P[p] += c.m[p] * q; });
    let g = new Uint8ClampedArray(N), n = 0; for (let p = 0; p < N; p++) if (L[p]) { g[p] = 255 * Math.max(0, Math.min(1, P[p] + soft[p] * .3)); if (g[p] > 127) n++; }
    if (n < LN * .06) return null;
    g = tidy(g, gw, gh, n);
    // onto the full photo, with the outline drawn along the photo's own edges
    const sm = document.createElement('canvas'); sm.width = gw; sm.height = gh; const sx = sm.getContext('2d'), sd = sx.createImageData(gw, gh); for (let p = 0; p < N; p++) sd.data[p * 4 + 3] = g[p]; sx.putImageData(sd, 0, 0);
    const lg = document.createElement('canvas'); lg.width = w; lg.height = h; const lx = lg.getContext('2d', { willReadFrequently: true }); lx.imageSmoothingQuality = 'high'; lx.drawImage(sm, x0, y0, bw, bh);
    const o = lx.getImageData(0, 0, w, h).data, guide = new Uint8ClampedArray(w * h); for (let p = 0; p < guide.length; p++) guide[p] = o[p * 4 + 3];
    // (gently, then smoothed: next to a hand or an arm, following every edge makes a ragged outline)
    const step = big / 256, r = Math.max(1, Math.round(step * .5)), e = soften(soften(Cutout.refine(img, guide, step * .6), w, h, r), w, h, r), mask = new Uint8ClampedArray(w * h);
    for (let p = 0; p < mask.length; p++) if (loop[p]) mask[p] = e[p] > 168 ? 255 : e[p] < 88 ? 0 : (e[p] - 88) * 3.2;
    return Cutout.keepMain(mask, w, h, .03);
  }
  // the model's answers carry a faint checker pattern: smoothed away
  function soften3(m) {
    const o = new Float32Array(65536);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const l = x ? -1 : 0, r = x < 255 ? 1 : 0, u = y ? -256 : 0, d = y < 255 ? 256 : 0, p = y * 256 + x;
      o[p] = (m[p] * 4 + (m[p + l] + m[p + r] + m[p + u] + m[p + d]) * 2 + m[p + u + l] + m[p + u + r] + m[p + d + l] + m[p + d + r]) / 16;
    }
    return o;
  }
  // crumbs go, pinholes close. A sleeve cut off by a crossed arm is big enough to stay.
  function tidy(g, w, h, n) { return Cutout.fillHoles(Cutout.keepMain(g, w, h, .03), w, h, Math.max(4, Math.round(n * .002))); }

  return { cut, inside, ahead, can, stop };
})();
