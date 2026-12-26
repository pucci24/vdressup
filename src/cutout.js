/* ==========================================================================
   cutout.js — photo loading, automatic background removal, shape reading
   (type guess, pairs, garment width) and the touch-up editor (magic erase/keep,
   lasso, erase/restore brush, quick fixes, rotate, pinch zoom, undo).
   A mask is a Uint8ClampedArray of alpha values (255 keep, 0 removed).
   ========================================================================== */
const Cutout = (() => {
  function loadFile(file, max = 1000) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        const s = Math.min(1, max / Math.max(w, h));
        w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That file isn't a photo this browser can open. Try a JPG or PNG.")); };
      img.src = url;
    });
  }
  const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);

  // perceptual-ish distance², scaled so values compare to tol² on a 0..255 scale
  function d2(d, i, r, g, b) { const dr = d[i] - r, dg = d[i + 1] - g, db = d[i + 2] - b; return (2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9; }

  // the main background colours among some sample pixels (k-means), plus how much they vary
  function centersOf(d, S) {
    let C = [];
    for (let k = 0; k < 4; k++) { const i = S[Math.floor((k + .5) / 4 * S.length)] * 4; C.push([d[i], d[i + 1], d[i + 2], 0]); }
    for (let it = 0; it < 8; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const p of S) {
        const i = p * 4; let best = 0, bd = Infinity;
        for (let k = 0; k < C.length; k++) { const v = d2(d, i, C[k][0], C[k][1], C[k][2]); if (v < bd) { bd = v; best = k; } }
        const a = acc[best]; a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; a[3]++;
      }
      C = acc.map((a, k) => a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3], a[3]] : [C[k][0], C[k][1], C[k][2], 0]);
    }
    const keep = C.filter(c => c[3] >= S.length * .1);
    // how much the background itself varies (fabric, wood, noise): sets the default tolerance
    let dev = 0;
    for (const p of S) { const i = p * 4; let bd = Infinity; for (const c of keep) bd = Math.min(bd, d2(d, i, c[0], c[1], c[2])); dev += Math.sqrt(bd); }
    keep.spread = dev / S.length;
    return keep;
  }
  function borderSamples(w, h) {
    const S = [], step = Math.max(1, Math.floor((w + h) / 500));
    for (let x = 0; x < w; x += step) S.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += step) S.push(y * w, y * w + w - 1);
    return S;
  }

  function alphaMask(img) {
    const { width: w, height: h, data: d } = img, N = w * h;
    let clear = 0, n = 0;
    for (let x = 0; x < w; x += 4) { n += 2; if (d[x * 4 + 3] < 20) clear++; if (d[((h - 1) * w + x) * 4 + 3] < 20) clear++; }
    if (clear / n < .6) return null;
    const m = new Uint8ClampedArray(N);
    for (let p = 0; p < N; p++) m[p] = d[p * 4 + 3];
    return m;
  }

  /* Flood the background in from seed pixels S (the photo's border, or the line of a lasso loop).
     A pixel joins if it is close to a background colour, or if it continues a smooth shadow or lighting
     change; it never crosses a real edge. `allowed` (optional) keeps the flood inside a region.
     Returns the background map and the tolerance used. */
  function floodBackground(img, S, tol, allowed) {
    const { width: w, height: h, data: d } = img, N = w * h;
    const C = centersOf(d, S);
    if (!tol) tol = Math.round(Math.max(18, Math.min(34, 14 + C.spread * 2.2)));
    const T2 = tol * tol, Tl2 = (tol * .35) ** 2, Tw2 = (tol * 2.4) ** 2;
    // a lightly blurred copy: steps are judged over two pixels on it, so photo noise can't sneak the
    // background across a real edge (a white stripe on a beige sheet), while soft shadows still pass
    const bl = new Uint8ClampedArray(d.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
      const o = (y * w + x) * 4; bl[o] = r / n; bl[o + 1] = g / n; bl[o + 2] = b / n;
    }
    // distance of every pixel to the nearest background colour, worked out once
    const NR = new Float32Array(N);
    for (let p = 0; p < N; p++) { const i = p * 4; let bd = Infinity; for (let k = 0; k < C.length; k++) { const v = d2(d, i, C[k][0], C[k][1], C[k][2]); if (v < bd) bd = v; } NR[p] = bd; }
    const near = p => NR[p];
    const bg = new Uint8Array(N), q = new Int32Array(N);
    if (allowed) for (let p = 0; p < N; p++) if (!allowed[p]) bg[p] = 2;   // outside the region: off limits
    let qh = 0, qt = 0;
    for (const p of S) if (!bg[p] && near(p) < T2) { bg[p] = 1; q[qt++] = p; }
    while (qh < qt) {
      const p = q[qh++], x = p % w;
      for (let k = 0; k < 4; k++) {
        let n;
        if (k === 0) { if (x === 0) continue; n = p - 1; }
        else if (k === 1) { if (x === w - 1) continue; n = p + 1; }
        else if (k === 2) { if (p < w) continue; n = p - w; }
        else { if (p >= N - w) continue; n = p + w; }
        if (bg[n]) continue;
        const dn = near(n);
        if (dn < T2) { bg[n] = 1; q[qt++] = n; continue; }
        if (dn >= Tw2) continue;
        let back = 2 * p - n;   // the pixel behind the current one, in the direction of travel
        if (back < 0 || back >= N || (k < 2 && (back / w | 0) !== (p / w | 0))) back = p;
        const bi = back * 4;
        if (d2(bl, n * 4, bl[bi], bl[bi + 1], bl[bi + 2]) >= Tl2) continue;
        // and only through areas that are smooth in every direction (shadows, lighting), never along
        // the soft rim of an object's edge
        const nx = n % w, l = nx > 0 ? n - 1 : n, rr = nx < w - 1 ? n + 1 : n, u = n >= w ? n - w : n, dn2 = n < N - w ? n + w : n;
        if (d2(bl, l * 4, bl[rr * 4], bl[rr * 4 + 1], bl[rr * 4 + 2]) >= Tl2 || d2(bl, u * 4, bl[dn2 * 4], bl[dn2 * 4 + 1], bl[dn2 * 4 + 2]) >= Tl2) continue;
        bg[n] = 1; q[qt++] = n;
      }
    }
    // background showing through closed gaps (glasses lenses, hoops, straps): same colour, a sizeable patch
    const Th2 = T2 * .5, minHole = Math.max(150, N * .002), seen = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (bg[s] || seen[s] || near(s) >= Th2) continue;
      let qh2 = 0, qt2 = 0; q[qt2++] = s; seen[s] = 1;
      while (qh2 < qt2) {
        const p = q[qh2++], x = p % w;
        const ns = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < N - w ? p + w : -1];
        for (const n of ns) if (n >= 0 && !seen[n] && !bg[n] && near(n) < Th2) { seen[n] = 1; q[qt2++] = n; }
      }
      if (qt2 >= minHole) for (let i = 0; i < qt2; i++) bg[q[i]] = 1;
    }
    return { bg, tol, bl, spread: C.spread };
  }
  // the piece = everything that isn't background, tidied
  function pieceMask(bg, w, h) {
    const N = w * h, mask = new Uint8ClampedArray(N);
    for (let p = 0; p < N; p++) mask[p] = bg[p] ? 0 : 255;
    removeIslands(mask, w, h, Math.max(40, N * .003));
    mask.set(fillHoles(mask, w, h, Math.max(30, N * .0015)));
    return mask;
  }

  // tol: how far a colour may be from the background and still count as background.
  // Left out, it is chosen from how plain the background is (tight for a clean sheet, looser for texture).
  function autoMask(img, tol) {
    const pre = alphaMask(img);
    if (pre) return { mask: pre, ok: true, clear: true, tol: tol || 20 };
    const { width: w, height: h } = img, N = w * h, S = borderSamples(w, h);
    let r = floodBackground(img, S, tol), mask = pieceMask(r.bg, w, h);
    if (!tol && r.spread < 3) for (const t of [6, 11]) { const c = closerLook(img, S, mask, t); if (c) { r = c.r; mask = c.mask; break; } }
    let fg = 0;
    for (let p = 0; p < N; p++) if (mask[p]) fg++;
    const ratio = fg / N;
    if (ratio < .02 || ratio > .985) return { mask: new Uint8ClampedArray(N).fill(255), ok: false, tol: r.tol };
    return { mask, ok: true, tol: r.tol, plain: r.spread < 6 };
  }
  /* White or cream clothes on a white background: at the usual tolerance the background runs into the
     garment. Cut again with a much stricter one, and keep that when it finds a good deal more of the piece
     and the new outline is a real edge. Extra area with a soft outline is only a shadow, so it is left out. */
  function closerLook(img, S, m0, tol) {
    const { width: w, height: h } = img, r = floodBackground(img, S, tol), m = pieceMask(r.bg, w, h), bl = r.bl;
    let area = 0, more = 0, edge = 0, crisp = 0, rim = 0;
    const step = (p, o) => d2(bl, (p - o) * 4, bl[(p + o) * 4], bl[(p + o) * 4 + 1], bl[(p + o) * 4 + 2]) >= 64;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (!m[p]) continue;
      area++; if (!m0[p]) more++;
      if (!x || !y || x === w - 1 || y === h - 1) { rim++; continue; }
      if (m0[p] || (m[p - 1] && m[p + 1] && m[p - w] && m[p + w]) || x < 3 || y < 3 || x > w - 4 || y > h - 4) continue;
      edge++; if (step(p, 3) || step(p, 3 * w)) crisp++;
    }
    const add = more / Math.max(1, area), sharp = crisp / Math.max(1, edge);
    if (rim > (w + h) * .02 || area > w * h * .97) return null;   // the background itself was left in
    return (add >= .12 && sharp >= .75) || (add >= .4 && sharp >= .4) ? { r, mask: m } : null;
  }
  // Cut out again inside a loop someone drew around the piece: whatever lies along the loop is background.
  // Returns null when that would leave almost nothing (the loop cut through the piece).
  function recutInside(img, inside) {
    const { width: w, height: h } = img, N = w * h, S = [];
    let area = 0;
    for (let p = 0; p < N; p++) {
      if (!inside[p]) continue;
      area++;
      const x = p % w;
      if ((x > 0 && !inside[p - 1]) || (x < w - 1 && !inside[p + 1]) || (p >= w && !inside[p - w]) || (p < N - w && !inside[p + w])) S.push(p);
    }
    if (S.length < 8) return null;
    const step = Math.max(1, Math.floor(S.length / 1500)), Ss = step > 1 ? S.filter((_, i) => i % step === 0) : S;
    const { bg } = floodBackground(img, Ss, 0, inside);
    const mask = pieceMask(bg, w, h);
    let fg = 0;
    for (let p = 0; p < N; p++) if (mask[p]) fg++;
    return fg >= area * .08 ? mask : null;
  }

  /* ---------- the smart cut-out's outline ----------
     A model says roughly where the piece is (guide: 0-255 per pixel, soft, a few pixels off). Well inside
     and well outside are settled; along the edge each pixel is weighed against the nearest settled colours
     on both sides. step: how many photo pixels one of the model's pixels covers. */
  const RAYS = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6 + .13), Math.sin(k * Math.PI / 6 + .13)]);
  function refine(img, guide, step = 3) {
    const { width: w, height: h, data: d } = img, N = w * h, R = Math.max(2, Math.round(step * 1.3));
    // sums, so "is everything within R of here the same?" is quick to answer
    const all = test => {
      const S = new Int32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { if (test(guide[y * w + x])) row++; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
      return (x, y) => { const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(w, x + R + 1), y1 = Math.min(h, y + R + 1); return S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0] === (x1 - x0) * (y1 - y0); };
    };
    const inside = all(v => v >= 225), outside = all(v => v <= 26), T = new Uint8Array(N);   // 1 piece, 2 background, 0 to work out
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T[y * w + x] = inside(x, y) ? 1 : outside(x, y) ? 2 : 0;
    const mean = (x, y, t) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (T[q] !== t) continue; r += d[q * 4]; g += d[q * 4 + 1]; b += d[q * 4 + 2]; n++; }
      return [r / n, g / n, b / n];
    };
    const raw = new Float32Array(N), sure = new Float32Array(N), L = Math.max(24, R * 9);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (T[p]) { raw[p] = T[p] === 1 ? 1 : 0; sure[p] = 1; continue; }
      const Ir = d[p * 4], Ig = d[p * 4 + 1], Ib = d[p * 4 + 2], F = [], B = [], gp = guide[p] / 255;
      for (const [cx, cy] of RAYS) {
        let f = false, b = false;
        for (let s = 1; s <= L && !(f && b); s += s < 8 ? 1 : 2) {
          const xx = Math.round(x + cx * s), yy = Math.round(y + cy * s); if (xx < 0 || yy < 0 || xx >= w || yy >= h) break;
          const t = T[yy * w + xx];
          if (t === 1 && !f) { f = true; F.push([...mean(xx, yy, 1), s]); } else if (t === 2 && !b) { b = true; B.push([...mean(xx, yy, 2), s]); }
        }
      }
      if (!B.length || !F.length) {
        // a thin part with nothing settled inside it: how unlike the background is it?
        if (B.length) { let m = Infinity; for (const b of B) m = Math.min(m, Math.hypot(Ir - b[0], Ig - b[1], Ib - b[2])); raw[p] = gp < .12 ? 0 : Math.min(1, Math.max(0, gp * .5 + (m - 14) / 60)); sure[p] = .5; }
        else { raw[p] = gp; sure[p] = .2; }
        continue;
      }
      let best = Infinity, ba = gp, bs = 0;
      for (const f of F) for (const b of B) {
        const dr = f[0] - b[0], dg = f[1] - b[1], db = f[2] - b[2], D = dr * dr + dg * dg + db * db + .001;
        const a = Math.max(0, Math.min(1, ((Ir - b[0]) * dr + (Ig - b[1]) * dg + (Ib - b[2]) * db) / D));
        const er = Ir - b[0] - a * dr, eg = Ig - b[1] - a * dg, eb = Ib - b[2] - a * db, tell = D / (D + 900), aa = a * tell + gp * (1 - tell);
        const cost = (er * er + eg * eg + eb * eb) / 120 + (f[3] + b[3]) / L * .8 + (aa - gp) * (aa - gp) * 2.2;
        if (cost < best) { best = cost; ba = aa; bs = tell; }
      }
      raw[p] = ba; sure[p] = bs;
    }
    // even it out along like colours, and firm it up
    const out = new Uint8ClampedArray(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (T[p]) { out[p] = T[p] === 1 ? 255 : 0; continue; }
      let s = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx, e = Math.abs(d[p * 4] - d[q * 4]) + Math.abs(d[p * 4 + 1] - d[q * 4 + 1]) + Math.abs(d[p * 4 + 2] - d[q * 4 + 2]);
        const k = Math.exp(-e / 40 - (dx * dx + dy * dy) / 5) * (.15 + sure[q]); s += raw[q] * k; n += k;
      }
      out[p] = (s / n - .12) / .76 * 255;
    }
    return out;
  }
  /* Gaps the model painted over (inside a bag's handle, a necklace): the background's colour, a real edge
     nearly all round, and not something both looks were certain of. Taken out of the mask in place. */
  function openings(img, m, looks, simple) {
    const { width: w, height: h, data: d } = img, N = w * h, S = [];
    for (let y = 2; y < h; y += 5) for (let x = 2; x < w; x += 5) if (m[y * w + x] < 8) S.push(y * w + x);
    if (S.length < 60) return 0;
    const C = centersOf(d, S), tol = Math.max(10, Math.min(30, 8 + C.spread * 2)), T2 = tol * tol;
    const bl = new Float32Array(N * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      const o = (y * w + x) * 3; bl[o] = r / n; bl[o + 1] = g / n; bl[o + 2] = b / n;
    }
    const gap = (a, r, g, b) => { const dr = bl[a * 3] - r, dg = bl[a * 3 + 1] - g, db = bl[a * 3 + 2] - b; return (2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9; };
    const far = (a, b) => gap(a, bl[b * 3], bl[b * 3 + 1], bl[b * 3 + 2]) >= 196;
    const near = new Uint8Array(N), seen = new Uint8Array(N), q = new Int32Array(N);
    for (let p = 0; p < N; p++) if (m[p] >= 8) for (const c of C) if (gap(p, c[0], c[1], c[2]) < T2) { near[p] = 1; break; }
    let cut = 0;
    for (let s = 0; s < N; s++) {
      if (!near[s] || seen[s]) continue;
      let a = 0, z = 0, open = 0, rim = 0, crisp = 0, s1 = 0, s2 = 0, bare = 0; q[z++] = s; seen[s] = 1;
      while (a < z) {
        const p = q[a++], x = p % w, y = (p - x) / w; s1 += looks[0][p]; s2 += looks[1][p]; if (simple && simple[p] < 128) bare++;
        if (x < 3 || y < 3 || x > w - 4 || y > h - 4) { open++; continue; }
        let edge = false;
        for (const n of [p - 1, p + 1, p - w, p + w]) { if (near[n]) { if (!seen[n]) { seen[n] = 1; q[z++] = n; } } else { edge = true; if (m[n] < 8) open++; } }
        if (edge) { rim++; if (far(p - 3, p + 3) || far(p - 3 * w, p + 3 * w)) crisp++; }
      }
      if (z < Math.max(70, N * .0009) || !rim || crisp < rim * .8 || open > rim * .4 || (Math.min(s1, s2) / z > 217 && bare < z * .9)) continue;
      for (let i = 0; i < z; i++) m[q[i]] = 0;
      cut += z;
    }
    return cut;
  }

  function removeIslands(mask, w, h, min) {
    const N = w * h, lab = new Int32Array(N).fill(-1), q = new Int32Array(N);
    for (let s = 0; s < N; s++) {
      if (!mask[s] || lab[s] !== -1) continue;
      let qh = 0, qt = 0; q[qt++] = s; lab[s] = s;
      while (qh < qt) {
        const p = q[qh++], x = p % w;
        if (x > 0 && mask[p - 1] && lab[p - 1] === -1) { lab[p - 1] = s; q[qt++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && lab[p + 1] === -1) { lab[p + 1] = s; q[qt++] = p + 1; }
        if (p >= w && mask[p - w] && lab[p - w] === -1) { lab[p - w] = s; q[qt++] = p - w; }
        if (p < N - w && mask[p + w] && lab[p + w] === -1) { lab[p + w] = s; q[qt++] = p + w; }
      }
      if (qt < min) for (let i = 0; i < qt; i++) mask[q[i]] = 0;
    }
  }

  function magic(img, mask, x, y, tol, value = 0) {
    const { width: w, height: h, data: d } = img;
    x = Math.max(0, Math.min(w - 1, x | 0)); y = Math.max(0, Math.min(h - 1, y | 0));
    const p0 = y * w + x, i0 = p0 * 4, r = d[i0], g = d[i0 + 1], b = d[i0 + 2], T2 = tol * tol, N = w * h;
    const seen = new Uint8Array(N), q = new Int32Array(N);
    let qh = 0, qt = 0; q[qt++] = p0; seen[p0] = 1;
    let x0 = x, y0 = y, x1 = x, y1 = y;
    while (qh < qt) {
      const p = q[qh++], px = p % w, py = (p / w) | 0;
      mask[p] = value;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      const ns = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < N - w ? p + w : -1];
      for (const n of ns) { if (n < 0 || seen[n]) continue; seen[n] = 1; if (d2(d, n * 4, r, g, b) < T2) q[qt++] = n; }
    }
    return [x0, y0, x1 + 1, y1 + 1];
  }

  // Apply mask, soften the edge by a pixel, trim to content, cap size.
  function render(src, mask, max = 820) {
    const w = src.width, h = src.height, img = getData(src), d = img.data;
    // an outline that is already soft stays as it is; a hard one is softened over a pixel
    let half = 0, rim = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, m = mask[p]; if (m > 20 && m < 235) half++; else if (m && (!mask[p - 1] || !mask[p + 1] || !mask[p - w] || !mask[p + w])) rim++; }
    const isSoft = half > rim * .6, soft = isSoft ? mask : new Uint8ClampedArray(mask.length);
    if (!isSoft) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!mask[p]) continue;
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { s += 255; n++; continue; }
        s += mask[yy * w + xx]; n++;
      }
      soft[p] = Math.min(mask[p], s / n);
    }
    // see-through edge pixels still hold some of the old background: they take the colour just inside them
    const o = new Uint8ClampedArray(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, a = soft[p]; if (!a || a > 245 || o[p * 4 + 3] < 250) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx; if (soft[q] < 250) continue;
        const k = 1 / (dx * dx + dy * dy), i = q * 4; r += o[i] * k; g += o[i + 1] * k; b += o[i + 2] * k; n += k;
      }
      if (!n) continue;
      const k = Math.min(1, (255 - a) / 150), i = p * 4;
      d[i] += (r / n - d[i]) * k; d[i + 1] += (g / n - d[i + 1]) * k; d[i + 2] += (b / n - d[i + 2]) * k;
    }
    let minx = w, miny = h, maxx = -1, maxy = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, a = soft[p] * d[p * 4 + 3] / 255;
      d[p * 4 + 3] = a;
      if (a > 14) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    }
    if (maxx < 0) return null;
    const pad = 2;
    minx = Math.max(0, minx - pad); miny = Math.max(0, miny - pad); maxx = Math.min(w - 1, maxx + pad); maxy = Math.min(h - 1, maxy + pad);
    const cw = maxx - minx + 1, ch = maxy - miny + 1;
    const full = document.createElement('canvas'); full.width = w; full.height = h;
    full.getContext('2d').putImageData(img, 0, 0);
    const s = Math.min(1, max / Math.max(cw, ch));
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(cw * s)); out.height = Math.max(1, Math.round(ch * s));
    const ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full, minx, miny, cw, ch, 0, 0, out.width, out.height);
    out.crop = { x: minx / w, y: miny / h, w: cw / w, h: ch / h };   // which part of the photo this is
    return out;
  }

  function toBlob(canvas) {
    return new Promise(res => {
      canvas.toBlob(b => {
        if (b && b.type === 'image/webp') return res(b);
        canvas.toBlob(p => res(p), 'image/png');
      }, 'image/webp', .9);
    });
  }

  /* ---------- mask clean-up (each returns a new mask) ---------- */
  function components(mask, w, h) {
    const N = w * h, lab = new Int32Array(N).fill(-1), q = new Int32Array(N), comps = [];
    for (let s = 0; s < N; s++) {
      if (mask[s] < 128 || lab[s] !== -1) continue;
      const id = comps.length;
      let qh = 0, qt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
      q[qt++] = s; lab[s] = id;
      while (qh < qt) {
        const p = q[qh++], x = p % w, y = (p - x) / w;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && mask[p - 1] >= 128 && lab[p - 1] === -1) { lab[p - 1] = id; q[qt++] = p - 1; }
        if (x < w - 1 && mask[p + 1] >= 128 && lab[p + 1] === -1) { lab[p + 1] = id; q[qt++] = p + 1; }
        if (y > 0 && mask[p - w] >= 128 && lab[p - w] === -1) { lab[p - w] = id; q[qt++] = p - w; }
        if (y < h - 1 && mask[p + w] >= 128 && lab[p + w] === -1) { lab[p + w] = id; q[qt++] = p + w; }
      }
      comps.push({ id, area: qt, x0, y0, x1, y1 });
    }
    return { lab, comps };
  }
  // keep the biggest piece, plus any piece at least `frac` of its size (the other shoe of a pair)
  // a hole in the middle of a piece that the simple cut-out calls part of the piece (a white label in a black dress)
  function closeGaps(m, simple, w, h) {
    const N = w * h, seen = new Uint8Array(N), q = new Int32Array(N); let area = 0, filled = 0;
    for (let p = 0; p < N; p++) if (m[p] >= 200) area++;
    for (let s = 0; s < N; s++) {
      if (seen[s] || m[s] >= 200) continue;
      let a = 0, z = 0, out = false, on = 0; q[z++] = s; seen[s] = 1;
      while (a < z) {
        const p = q[a++], x = p % w, y = (p - x) / w; if (simple[p] >= 128) on++;
        if (!x || !y || x === w - 1 || y === h - 1) { out = true; continue; }
        for (const n of [p - 1, p + 1, p - w, p + w]) if (!seen[n] && m[n] < 200) { seen[n] = 1; q[z++] = n; }
      }
      if (out || on < z * .85 || z > area * .06) continue;
      for (let i = 0; i < z; i++) m[q[i]] = 255;
      filled += z;
    }
    return filled;
  }
  function keepMain(mask, w, h, frac = .3) {
    const { lab, comps } = components(mask, w, h), out = new Uint8ClampedArray(mask);
    if (comps.length < 2) return out;
    const big = Math.max(...comps.map(c => c.area)), keep = comps.map(c => c.area >= big * frac);
    const near = p => { const x = p % w, y = (p - x) / w; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const l = lab[yy * w + xx]; if (l >= 0 && keep[l]) return true; } return false; };
    for (let p = 0; p < out.length; p++) if (out[p] && (lab[p] < 0 ? !near(p) : !keep[lab[p]])) out[p] = 0;
    return out;
  }
  // fill see-through gaps the piece fully surrounds (up to maxArea pixels each)
  function fillHoles(mask, w, h, maxArea = Infinity) {
    const inv = new Uint8ClampedArray(mask.length);
    for (let p = 0; p < inv.length; p++) inv[p] = mask[p] < 128 ? 255 : 0;
    const { lab, comps } = components(inv, w, h), out = new Uint8ClampedArray(mask);
    const fill = comps.map(c => c.x0 > 0 && c.y0 > 0 && c.x1 < w - 1 && c.y1 < h - 1 && c.area <= maxArea);
    for (let p = 0; p < out.length; p++) if (lab[p] >= 0 && fill[lab[p]]) out[p] = 255;
    return out;
  }
  // 3×3 majority vote: rounds off jagged edges and drops stray pixels
  function smooth(mask, w, h) {
    const out = new Uint8ClampedArray(mask.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; n++; if (mask[yy * w + xx] >= 128) s++; }
      }
      out[y * w + x] = s * 2 > n ? 255 : 0;
    }
    return out;
  }
  // grow (dir 1) or shrink (dir -1) the kept area by a pixel
  function grow(mask, w, h, dir = 1) {
    const out = new Uint8ClampedArray(mask);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, on = mask[p] >= 128;
      if (dir > 0 ? on : !on) continue;
      const nb = (x > 0 && mask[p - 1] >= 128) + (x < w - 1 && mask[p + 1] >= 128) + (y > 0 && mask[p - w] >= 128) + (y < h - 1 && mask[p + w] >= 128);
      if (dir > 0 ? nb > 0 : nb < 4) out[p] = dir > 0 ? 255 : 0;
    }
    return out;
  }
  // a quarter turn clockwise, photo and mask together
  function rotate(src, mask) {
    const w = src.width, h = src.height, c = document.createElement('canvas');
    c.width = h; c.height = w;
    const ctx = c.getContext('2d');
    ctx.translate(h, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(src, 0, 0);
    const m = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[x * h + (h - 1 - y)] = mask[y * w + x];
    return { canvas: c, mask: m };
  }

  /* ---------- reading a cut-out's shape: what is it, and how big is its body ---------- */
  function analyze(mask, w, h, img) {
    const { comps } = components(mask, w, h);
    const total = comps.reduce((a, c) => a + c.area, 0);
    if (!total) return null;
    const big = comps.filter(c => c.area >= total * .06).sort((a, b) => b.area - a.area);
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (const c of big) { x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1); }
    const W = x1 - x0 + 1, H = y1 - y0 + 1, cx = x0 + W / 2, minRun = Math.max(2, W * .025);
    // solid stretches of the piece along one row (fy: 0 top … 1 bottom)
    const runsAt = fy => {
      const y = Math.round(y0 + Math.max(0, Math.min(1, fy)) * (H - 1)), runs = [];
      let s = -1;
      for (let x = x0; x <= x1 + 1; x++) {
        const on = x <= x1 && mask[y * w + x] >= 128;
        if (on && s < 0) s = x;
        if (!on && s >= 0) { if (x - s >= minRun) runs.push([s, x - 1]); s = -1; }
      }
      return runs;
    };
    const widthAt = fy => { const r = runsAt(fy); return r.length ? r[r.length - 1][1] - r[0][0] + 1 : 0; };
    // width of the stretch through the middle (a top's body without its sleeves)
    const centralRun = fy => {
      let best = 0, bd = Infinity;
      for (const q of runsAt(fy)) { const d = q[0] <= cx && q[1] >= cx ? 0 : Math.min(Math.abs(q[0] - cx), Math.abs(q[1] - cx)); if (d < bd) { bd = d; best = q[1] - q[0] + 1; } }
      return best;
    };
    let split = 0;   // rows in the lower half with a gap down the middle (trouser legs)
    for (let k = 0; k < 10; k++) {
      const r = runsAt(.55 + k * .045);
      if (!r.some(q => q[0] <= cx && q[1] >= cx) && r.some(q => q[1] < cx) && r.some(q => q[0] > cx)) split++;
    }
    // how far the top part leans to one side (a shoe from the side) versus sitting centred (a hat)
    let sx = 0, sn = 0;
    for (let y = y0; y <= y0 + H * .4; y += Math.max(1, Math.round(H / 60))) for (let x = x0; x <= x1; x += Math.max(1, Math.round(W / 80))) if (mask[y * w + x] >= 128) { sx += x; sn++; }
    const lean = sn ? Math.abs(sx / sn - cx) / W : 0;
    let pair = false, pairCut = 0;
    if (big.length >= 2) {
      const [a, b] = big, ov = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), vov = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      pair = b.area >= a.area * .45 && ov < Math.min(a.x1 - a.x0, b.x1 - b.x0) * .25 && vov > Math.min(a.y1 - a.y0, b.y1 - b.y0) * .4;
      if (pair) { const [l, r] = a.x0 < b.x0 ? [a, b] : [b, a]; pairCut = Math.round((l.x1 + r.x0) / 2); }   // a line between the two
    }
    let skin = 0, n = 0;
    if (img) {
      const d = img.data, st = Math.max(1, Math.round(Math.sqrt(W * H / 20000)));
      for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) {
        const p = y * w + x; if (mask[p] < 128) continue;
        n++; const i = p * 4, r = d[i], g = d[i + 1], b = d[i + 2];
        if (r > 95 && g > 40 && b > 20 && r > g && r > b && r - Math.min(g, b) > 15 && Math.abs(r - g) > 15) skin++;
      }
    }
    const pieceA = (big[0].y1 - big[0].y0 + 1) / (big[0].x1 - big[0].x0 + 1);
    const f = { x0, y0, x1, y1, W, H, a: H / W, fill: total / (W * H), parts: big.length, pair, pairCut, pieceA, split: split / 10, lean, skin: n ? skin / n : 0, runsAt, widthAt, centralRun };
    if (img) f.shape = shape(f, img, mask, w);
    return f;
  }
  /* ---------- straightening a piece photographed at a slant ----------
     Most clothes are mirror-symmetric when laid or hung straight. Try small turns and keep the one
     where the outline best matches its own mirror image; only when that match is clearly better. */
  // how well the piece, turned by deg about its centre, matches its own mirror image (0..1)
  function symmetryAt(mask, w, h, mx, my, R, deg) {
    const G = 64, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = R / (G / 2), grid = new Uint8Array(G * G);
    for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
      const X = (gx + .5 - G / 2) * k, Y = (gy + .5 - G / 2) * k;
      const x = Math.round(mx + X * c + Y * s), y = Math.round(my - X * s + Y * c);
      if (x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] >= 128) grid[gy * G + gx] = 1;
    }
    let both = 0, any = 0;
    for (let y = 0; y < G; y++) for (let x = 0; x < G / 2; x++) {
      const a1 = grid[y * G + x], a2 = grid[y * G + (G - 1 - x)];
      if (a1 && a2) both++; if (a1 || a2) any++;
    }
    return any ? both / any : 0;
  }
  // the turn (degrees, clockwise) that stands the piece up straight, or 0
  function uprightAngle(mask, w, h) {
    const st = Math.max(1, Math.round(Math.sqrt(w * h / 20000)));
    let mx = 0, my = 0, n = 0;
    for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (mask[y * w + x] >= 128) { mx += x; my += y; n++; }
    if (n < 60) return { angle: 0, score: 0 };
    mx /= n; my /= n;
    let R = 1;
    for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (mask[y * w + x] >= 128) R = Math.max(R, Math.hypot(x - mx, y - my));
    const sym = d => symmetryAt(mask, w, h, mx, my, R, d), s0 = sym(0);
    let best = 0, bs = s0;
    for (let d = -32; d <= 32; d += 2) { if (!d) continue; const v = sym(d); if (v > bs) { bs = v; best = d; } }
    for (let d = best - 1.5; d <= best + 1.5; d += .5) { const v = sym(d); if (v > bs) { bs = v; best = d; } }
    const ok = Math.abs(best) >= 3 && bs > .72 && bs - s0 > .05;
    if (ok || bs > .72) return { angle: ok ? best : 0, score: bs, before: s0 };
    // not mirror-symmetric (a shoe from the side, a bag at an angle): square it to its tightest box, sole flat
    const pts = [];
    for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (mask[y * w + x] >= 128) pts.push(x - mx, y - my);
    const box = d => {
      const a = d * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pts.length; i += 2) { const X = pts[i] * c - pts[i + 1] * sn, Y = pts[i] * sn + pts[i + 1] * c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
      return { area: (x1 - x0) * (y1 - y0), wide: (x1 - x0) / Math.max(1, y1 - y0) };
    };
    const b0 = box(0);
    let bd = 0, ba = b0.area;
    for (let d = -30; d <= 30; d += 1) { const v = box(d); if (v.area < ba) { ba = v.area; bd = d; } }
    const wide = box(bd).wide > 1.15;   // only lay flat what is wider than tall once squared (shoes, bags, glasses)
    return { angle: Math.abs(bd) >= 3 && wide && ba < b0.area * .9 ? bd : 0, score: bs, before: s0, box: true };
  }
  // turn a photo (and optionally its mask) by deg about its centre, growing the canvas to fit
  function turn(src, mask, deg) {
    const a = deg * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = src.width, h = src.height;
    const W = Math.round(w * c + h * s), H = Math.round(w * s + h * c);
    const draw = (from) => { const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.translate(W / 2, H / 2); x.rotate(a); x.drawImage(from, -w / 2, -h / 2); return o; };
    const canvas = draw(src);
    if (!mask) return { canvas };
    const mc = document.createElement('canvas'); mc.width = w; mc.height = h;
    const md = mc.getContext('2d').createImageData(w, h);
    for (let p = 0; p < mask.length; p++) { md.data[p * 4 + 3] = mask[p]; }
    mc.getContext('2d').putImageData(md, 0, 0);
    const rd = getData(draw(mc)).data, m = new Uint8ClampedArray(W * H);
    for (let p = 0; p < m.length; p++) { const a = rd[p * 4 + 3]; m[p] = a > 245 ? 255 : a < 10 ? 0 : a; }
    return { canvas, mask: m };
  }
  // a short description of a cut-out's shape, for matching it against pieces the player has typed before
  function features(f) {
    if (!f) return null;
    const mid = Math.max(1, f.widthAt(.5)), r = v => Math.round(v * 1000) / 1000;
    return [r(Math.log(f.a)), r(f.fill), f.parts > 1 ? 1 : 0, f.pair ? 1 : 0, r(f.split), r(f.lean), r(f.skin),
      r(f.widthAt(.05) / mid), r(f.widthAt(.95) / mid), Math.min(3, f.runsAt(.3).length) / 3, Math.min(3, f.runsAt(.75).length) / 3];
  }
  /* a fuller description, for the type and size models below: outline, fill, gaps, and how wide the whole
     piece and its middle stretch are at eight heights; seam: how strong a line runs down the front */
  function shape(f, img, mask, w) {
    const v = [Math.log(f.a), f.fill, f.pair ? 1 : 0, f.pieceA, f.split, f.lean, f.skin, Math.min(6, f.parts)];
    for (const y of [.02, .07, .15, .25, .38, .52, .68, .82, .95]) { const r = f.runsAt(y); v.push(f.widthAt(y) / f.W, f.centralRun(y) / f.W, Math.min(5, r.length)); }
    let wide = 0, at = 0; for (let k = 0; k <= 20; k++) { const q = f.widthAt(k / 20); if (q > wide) { wide = q; at = k / 20; } } v.push(at);
    // how many separate stretches of cloth a line down the middle crosses, and where it first meets the piece
    const xc = Math.round(f.x0 + f.W / 2); let top = 1, n = 0, on = false; for (let k = 0; k <= 60; k++) { const o = mask[Math.min(f.y1, Math.round(f.y0 + k / 60 * (f.H - 1))) * w + xc] >= 128; if (o && !on) n++; if (o && top === 1) top = k / 60; on = o; } v.push(top, Math.min(4, n));
    let a = 0, b = 0, na = 0, nb = 0, sat = 0, lum = 0, nl = 0; const d = img.data, L = p => .3 * d[p * 4] + .59 * d[p * 4 + 1] + .11 * d[p * 4 + 2], st = Math.max(1, Math.round(f.W / 110));
    for (let y = Math.round(f.y0 + f.H * .3); y < f.y0 + f.H * .85; y += Math.max(1, Math.round(f.H / 70))) {
      let best = 0; for (let x = Math.round(xc - f.W * .2); x < xc + f.W * .2; x += st) { const p = y * w + x; if (mask[p] < 128 || mask[p + st] < 128) continue; const g = Math.abs(L(p + st) - L(p)); if (Math.abs(x - xc) < f.W * .045) best = Math.max(best, g); else { b += g; nb++; } const mx = Math.max(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); sat += mx ? (mx - Math.min(d[p * 4], d[p * 4 + 1], d[p * 4 + 2])) / mx : 0; lum += L(p); nl++; }
      a += best; na++;
    }
    v.push(na ? Math.min(3, a / na / Math.max(2, nb ? b / nb : 2) / 3) : 0, nl ? sat / nl : 0, nl ? lum / nl / 255 : 0);
    return v;
  }
  /* learned from the outlines of 412 real product photos with known types and hand-checked sizes. Trees are
     [feature, limit, yes, no] or a number. TYPEM: which type; SIZEM: how wide a top, jacket or dress is
     drawn on the doll, sleeves and all (log of doll units). */
  const TYPEM = {"types":["bags","bottoms","dresses","glasses","hats","jackets","jewelry","shoes","socks","tops"],"base":[0.229,0.504,0.394,-0.476,-0.156,0.538,-0.588,-0.06,-1.078,0.694],"trees":[[[15,0.0727,[8,0.346,[18,0.161,1.23,0.0487],-0.162],[21,0.253,[11,0.329,1.31,-0.0434],[14,0.967,-0.153,0.0877]]],[12,0.0948,[18,0.168,[14,0.732,0.437,-0.171],[23,0.809,-0.159,-0.156]],[15,0.136,[27,0.842,-0.0807,0.451],[0,-0.369,-0.00328,-0.154]]],[15,0.0714,[11,0.544,[37,1.5,0.24,0.323],[17,0.771,-0.192,0.0543]],[37,1.5,[26,0.996,-0.151,0.37],[12,0.225,0.289,-0.125]]],[14,0.396,[21,0.261,[15,0.0761,0.262,0.319],[20,0.895,-0.0899,0.194]],[15,0.0708,[26,0.909,-0.18,0.281],[11,0.981,-0.128,0.27]]],[15,0.142,[36,0.142,[6,0.758,0.262,0.118],[1,0.469,0.227,-0.106]],[26,0.996,[6,0.995,-0.147,0.0238],[15,0.756,-0.156,0.664]]],[14,0.384,[15,0.115,[40,0.764,0.207,-0.137],[0,0.182,-0.162,0.115]],[37,1.5,[0,-0.384,0.137,-0.153],[40,0.271,0.221,-0.0399]]],[15,0.14,[11,0.596,[6,0.584,0.223,0.0321],[27,0.823,-0.152,-0.171]],[11,0.98,[18,0.213,0.199,-0.138],0.421]],[15,0.0798,[37,1.5,[1,0.475,0.186,-0.11],[33,0.301,-0.0156,0.188]],[26,0.994,[14,0.983,-0.124,0.204],[3,1.32,0.643,0.034]]],[15,0.14,[33,0.439,[40,0.696,0.0575,-0.194],[37,1.5,0.023,0.19]],[11,0.97,[26,0.997,-0.142,0.0909],0.285]],[12,0.106,[36,0.0667,[29,0.758,-0.038,0.175],[17,0.405,0.119,-0.141]],[26,0.994,[18,0.969,-0.126,0.203],[14,0.737,-0.152,0.255]]],[21,0.248,[30,0.94,[8,0.194,0.164,-0.0434],[30,0.953,0.23,0.175]],[18,0.0806,[26,0.929,0.0217,0.181],[0,-0.374,0.107,-0.125]]],[14,0.386,[18,0.217,[15,0.0708,0.141,0.199],[9,0.08,-0.154,-0.148]],[15,0.14,[26,0.969,0.0274,0.258],[14,0.967,-0.139,0.155]]],[14,0.376,[17,0.58,[11,0.288,0.167,0.0291],[5,0.0274,-0.177,-0.149]],[26,0.994,[38,0.556,0.0344,-0.133],[40,0.197,0.286,0.0367]]],[18,0.171,[14,0.732,[32,0.707,0.175,0.104],[27,0.8,-0.148,-0.166]],[39,0.00822,[18,0.848,-0.149,0.393],[26,0.994,-0.147,0.0637]]],[21,0.248,[11,0.331,[18,0.116,0.155,0.186],[33,0.66,-0.136,0.175]],[18,0.975,[40,0.194,0.018,-0.138],[39,0.0844,0.201,-0.146]]],[21,0.254,[33,0.473,[14,0.391,0.159,-0.118],[18,0.0882,0.152,0.164]],[16,1.5,[11,0.0279,-0.134,-0.136],[24,0.929,-0.066,0.174]]],[18,0.188,[11,0.543,[21,0.282,0.11,0.144],[27,0.802,-0.146,-0.158]],[25,2.5,[17,0.86,-0.147,-0.0624],[1,0.756,-0.146,0.307]]],[18,0.195,[40,0.567,[21,0.162,0.14,0.156],[20,0.849,0.0514,-0.182]],[39,0.00812,[23,0.927,-0.146,0.306],[26,0.99,-0.146,0.0966]]],[38,0.621,[27,0.762,[18,0.0312,0.143,-0.0946],[3,1.06,0.243,0.0733]],[14,0.0126,-0.0725,[37,1.5,-0.138,0.0608]]],[15,0.0798,[30,0.625,-0.0936,[11,0.544,0.147,-0.162]],[26,0.994,[37,2.5,-0.111,-0.152],[20,0.914,0.18,-0.159]]],[26,0.988,[14,0.967,[12,0.0891,0.0641,-0.115],[8,0.371,0.235,-0.145]],[25,2.5,[38,0.381,0.139,-0.0325],0.218]],[38,0.62,[33,0.47,[17,0.585,0.0935,-0.146],[35,0.825,0.171,0.0239]],[21,0.25,[29,0.947,0.0531,0.156],[33,0.0392,-0.179,-0.0828]]],[18,0.193,[26,0.927,[20,0.812,0.103,-0.102],[12,0.102,0.151,0.163]],[27,0.995,[27,0.99,-0.115,0.114],-0.093]],[15,0.372,[18,0.838,[17,0.603,0.104,-0.0815],0.181],[0,-0.528,[23,0.935,-0.145,0.165],[9,0.557,-0.145,-0.145]]],[37,1.5,[0,-0.369,[1,0.752,-0.145,0.198],[14,0.0315,0.124,-0.147]],[29,0.962,[14,0.393,0.149,-0.0243],[32,0.784,0.167,0.127]]],[14,0.967,[0,-0.514,[15,0.419,-0.145,0.195],[15,0.136,0.0681,-0.107]],[6,0.0831,0.205,-0.146]],[14,0.967,[18,0.193,[34,1.5,0.119,-0.0706],[22,2.5,-0.0979,0.132]],[12,0.248,0.174,-0.146]],[21,0.253,[29,0.923,[15,0.0733,0.136,-0.146],[0,0.141,0.115,0.15]],[3,0.734,[40,0.256,0.172,-0.0832],[8,0.0386,-0.112,-0.0848]]]],[[1,0.771,[9,0.414,[12,0.426,-0.161,-0.117],[1,0.698,-0.137,0.442]],[9,0.455,[27,0.539,0.994,-0.0155],[26,0.851,0.186,0.944]]],[12,0.635,[9,0.391,[0,-0.152,-0.0949,-0.156],[21,0.605,-0.16,0.41]],[9,0.552,[4,0.55,0.102,0.488],[23,0.785,-0.106,0.431]]],[12,0.627,[9,0.418,[21,0.782,-0.132,-0.158],[18,0.592,-0.161,0.321]],[26,0.754,[20,0.837,-0.162,-0.176],[9,0.181,0.00269,0.299]]],[8,0.552,[12,0.657,[8,0.377,-0.134,0.0193],[30,0.961,-0.045,0.586]],[36,0.0417,[23,0.674,-0.157,0.251],[0,-0.0719,-0.038,-0.16]]],[9,0.414,[6,4.63e-05,[11,0.571,-0.0997,0.0986],[12,0.668,-0.134,0.0853]],[26,0.755,[17,0.717,-0.152,-0.181],[3,1.49,0.0857,0.229]]],[9,0.538,[12,0.669,[18,0.767,-0.0794,-0.163],[35,0.775,-0.108,0.198]],[26,0.752,[5,0.118,-0.177,-0.149],[30,0.333,-0.0234,0.198]]],[9,0.383,[12,0.617,[9,0.0659,-0.0633,-0.141],[30,0.973,-0.0145,0.271]],[29,0.867,[34,1.5,-0.215,0.00425],[33,0.181,-0.0294,0.175]]],[9,0.498,[30,0.938,[4,0.95,-0.129,0.116],[9,0.348,-0.00825,0.143]],[11,0.891,[26,0.744,-0.162,0.156],-0.243]],[9,0.499,[1,0.805,[15,0.743,-0.0717,-0.132],[12,0.655,-0.171,0.142]],[18,0.657,[9,0.675,-0.147,-0.155],[18,0.703,0.298,0.127]]],[9,0.649,[12,0.428,[8,0.0578,0.036,-0.144],[24,0.416,0.407,0.0149]],[24,0.781,[32,0.83,-0.216,0.143],[23,0.829,0.209,0.148]]],[1,0.721,[4,0.95,[34,3.5,-0.143,0.139],[29,0.95,-0.148,0.363]],[21,0.783,[17,0.767,0.276,-0.0267],[12,0.592,-0.144,0.0582]]],[12,0.428,[9,0.0547,[3,0.841,0.542,-0.148],[15,0.44,-0.149,-0.151]],[4,0.75,[5,0.00966,-0.0721,0.0549],[9,0.332,0.445,0.16]]],[30,0.938,[27,0.471,[1,0.753,-0.00336,0.162],[12,0.644,-0.0768,-0.106]],[11,0.534,[8,0.371,-0.128,0.122],[29,0.972,0.0431,0.172]]],[8,0.604,[24,0.906,[24,0.853,-0.0576,0.104],[40,0.863,-0.107,-0.2]],[26,0.905,[24,0.848,0.0308,-0.243],[14,0.718,0.29,0.117]]],[1,0.718,[4,0.95,[18,0.716,-0.125,-0.159],[12,0.379,-0.146,0.319]],[21,0.763,[14,0.714,0.286,0.0188],[35,0.775,-0.0996,0.0379]]],[9,0.649,[24,0.937,[3,0.912,0.206,-0.0221],[11,0.639,-0.15,-0.125]],[15,0.814,[9,0.722,0.137,-0.157],[24,0.729,0.151,0.173]]],[1,0.706,[21,0.681,[27,0.452,-0.0209,-0.149],[1,0.676,-0.148,-0.151]],[20,0.783,[3,0.851,0.357,0.135],[23,0.857,-0.101,0.0443]]],[9,0.516,[32,0.891,[9,0.348,-0.0121,0.125],[9,0.399,-0.0869,-0.108]],[11,0.887,[40,0.762,0.0884,0.219],-0.207]],[3,1.47,[0,0.132,[12,0.616,-0.0238,0.104],[15,0.717,-0.124,-0.12]],[9,0.183,[40,0.0992,-0.197,-0.149],[29,0.85,-0.134,0.133]]],[12,0.567,[0,-0.152,[18,0.649,-0.148,0.261],[18,0.617,0.0338,-0.145]],[24,0.948,[27,0.752,0.00829,0.111],[20,0.945,-0.163,-0.0247]]],[12,0.627,[9,0.391,[9,0.0727,0.0615,-0.128],[11,0.498,0.109,0.0399]],[0,0.434,[15,0.79,0.0772,-0.117],[29,0.825,-0.157,0.12]]],[12,0.56,[14,0.599,[9,0.39,-0.0102,0.14],[9,0.392,-0.115,-0.176]],[33,0.986,[30,0.972,0.0291,0.169],[27,0.935,-0.232,-0.0144]]],[39,0.822,[1,0.849,[12,0.881,-0.0097,-0.198],[23,0.96,0.139,-0.00469]],[39,0.89,-0.325,[40,0.205,0.11,-0.15]]],[12,0.896,[12,0.434,[9,0.0547,0.0969,-0.149],[12,0.456,0.206,0.02]],-0.208],[12,0.764,[17,0.769,[6,2.46e-05,0.132,-0.0313],[39,0.821,-0.0673,-0.254]],[33,0.114,0.18,[9,0.21,-0.168,0.0813]]],[9,0.649,[15,0.901,[32,0.898,0.0363,-0.0808],[36,0.025,-0.179,-0.153]],[27,0.803,[27,0.634,0.127,-0.178],[26,0.893,0.162,0.154]]],[6,0.219,[1,0.873,[33,0.908,-0.0165,-0.132],[3,1.42,0.177,0.15]],[15,0.51,[27,0.536,-0.145,-0.147],[30,0.853,-0.00328,0.179]]],[0,-0.0923,[15,0.567,[0,-0.845,-0.144,-0.146],[5,0.0229,0.0909,0.332]],[3,1.49,[12,0.796,-0.084,-0.172],[29,0.906,-0.047,0.0868]]]],[[0,0.713,[23,0.742,[18,0.452,-0.135,0.274],[6,0.996,-0.133,0.263]],[36,0.025,[33,0.695,-0.142,0.422],[36,0.0417,0.614,1.07]]],[0,0.327,[26,0.49,0.26,[3,1.34,-0.154,-0.034]],[26,0.889,[27,0.481,-0.165,0.447],[36,0.0417,-0.0991,0.431]]],[0,0.354,[6,0.997,[8,0.491,-0.147,-0.0569],0.181],[4,0.05,[9,0.156,0.343,0.122],[20,0.685,0.0612,-0.16]]],[3,1.36,[22,2.5,[20,0.45,0.071,-0.149],[40,0.216,0.372,-0.155]],[36,0.025,[35,0.425,0.195,-0.0895],[21,0.414,-0.156,0.26]]],[9,0.0259,[6,0.113,[38,0.264,0.153,-0.178],[33,0.815,0.272,0.367]],[8,0.392,[29,0.514,0.196,-0.11],[4,0.05,0.183,-0.11]]],[3,1.33,[20,0.45,[14,0.4,-0.154,0.525],[23,0.513,0.215,-0.155]],[23,0.829,[4,0.05,0.211,-0.0591],[0,1.13,-0.0379,0.248]]],[33,0.684,[6,0.997,[32,0.62,-0.000319,-0.141],0.154],[0,0.439,[26,0.737,0.239,-0.0942],[18,0.297,-0.17,0.17]]],[0,0.289,[40,0.883,[29,0.536,0.0843,-0.149],[14,0.645,0.344,-0.153]],[36,0.025,[39,0.796,-0.0468,0.261],[18,0.361,-0.0807,0.174]]],[3,1.33,[40,0.883,[22,2.5,-0.147,0.132],[9,0.297,-0.153,0.334]],[4,0.05,[9,0.537,0.119,-0.107],[1,0.657,-0.058,-0.157]]],[22,2.5,[6,0.996,[9,0.0325,0.109,-0.0598],[21,0.784,0.239,0.00768]],[20,0.918,[21,0.506,-0.15,-0.169],[29,0.764,0.269,0.096]]],[8,0.4,[9,0.0325,[18,0.402,-0.107,0.16],[29,0.587,0.13,-0.104]],[39,0.563,[33,0.543,-0.065,0.0995],[34,1.5,0.284,-0.15]]],[3,1.33,[14,0.521,[12,0.447,-0.0668,0.232],[26,0.68,-0.156,-0.15]],[39,0.794,[36,0.025,-0.0343,0.096],[39,0.914,0.403,0.0123]]],[29,0.76,[12,0.594,[9,0.139,0.0802,-0.111],[20,0.885,0.0772,0.259]],[20,0.651,[21,0.397,-0.149,0.179],[26,0.736,0.187,-0.0784]]],[39,0.00553,[17,0.7,0.319,[23,0.854,0.174,-0.123]],[0,0.799,[20,0.64,0.0792,-0.0724],[39,0.665,0.0653,0.3]]],[8,0.403,[23,0.819,[17,0.688,-0.0158,0.115],[3,2.92,-0.156,0.17]],[33,0.589,[35,0.625,0.0953,-0.133],[32,0.6,0.459,0.0679]]],[8,0.392,[10,0.5,[6,0.0925,-0.0922,0.183],[0,0.766,-0.0687,-0.122]],[29,0.774,[1,0.714,0.0426,0.27],[17,0.603,0.194,-0.0242]]],[0,0.639,[11,0.766,[20,0.64,0.0897,-0.0532],[20,0.889,-0.19,0.0118]],[30,0.958,[9,0.242,0.121,-0.0702],[23,0.856,0.259,0.0773]]],[22,2.5,[6,0.997,[29,0.591,0.165,-0.0429],[26,0.907,0.186,0.00952]],[35,0.575,[20,0.954,0.192,0.139],[14,0.776,-0.148,-0.153]]],[39,0.0108,[14,0.735,[12,0.533,0.144,0.263],[5,0.0493,-0.0293,-0.145]],[39,0.374,[39,0.369,-0.0517,-0.3],[3,1.34,-0.148,0.105]]],[29,0.591,[1,0.68,[30,0.502,0.1,-0.156],0.238],[20,0.653,[8,0.224,-0.0121,0.138],[0,0.927,-0.0809,0.0705]]],[0,0.285,[21,0.483,[21,0.43,-0.113,0.106],[29,0.69,-0.155,-0.148]],[6,0.975,[6,0.19,0.0525,-0.0445],[9,0.123,0.214,0.0759]]],[0,0.639,[15,0.945,[29,0.588,0.152,-0.0713],0.153],[27,0.778,[33,0.781,0.017,-0.223],[39,0.636,0.0595,0.328]]],[0,0.3,[9,0.49,[26,0.69,-0.102,-0.118],[11,0.608,0.173,-0.146]],[6,0.986,[39,0.793,0.00908,0.231],[27,0.909,0.194,0.0504]]],[0,0.354,[6,0.996,[30,0.0685,-0.187,-0.101],0.103],[18,0.982,[15,0.553,-0.0369,0.0599],0.205]],[22,2.5,[39,0.0111,[14,0.73,0.195,-0.024],[14,0.755,0.0203,-0.074]],[0,0.389,[27,0.508,0.156,-0.149],[23,0.953,0.0968,0.175]]],[29,0.617,[18,0.633,[30,0.276,-0.165,-0.0267],[12,0.619,0.0708,0.224]],[3,1.89,[11,0.797,-0.036,-0.163],[40,0.122,0.133,0.019]]],[33,0.913,[23,0.735,[27,0.64,-0.0714,0.127],[33,0.904,-0.0682,-0.163]],[23,0.693,[21,0.492,0.13,-0.257],[5,0.0635,0.0745,0.182]]],[8,0.0317,[18,0.398,[14,0.113,0.0393,-0.171],[12,0.0299,0.169,0.122]],[26,0.735,[27,0.681,-0.0355,0.168],[15,0.93,-0.0313,-0.191]]]],[[3,0.429,[39,0.186,1.85,2.65],[21,0.981,-0.152,0.585]],[17,0.951,[20,0.984,[4,0.85,-0.152,-0.0897],0.251],[3,0.562,[35,0.275,0.307,0.427],[21,0.974,-0.15,-0.158]]],[3,0.4,[6,0.12,0.343,[33,0.212,0.275,0.228]],[21,0.981,[0,-0.789,-0.177,-0.15],[24,0.717,0.303,-0.157]]],[20,0.984,[4,0.85,[0,-0.693,-0.178,-0.149],[3,0.503,0.233,-0.148]],[0,-0.516,[12,0.248,0.288,0.229],-0.152]],[20,0.982,[3,0.419,0.134,[1,0.584,-0.147,-0.148]],[30,0.399,[17,0.971,0.258,0.206],[6,8.99e-05,-0.158,-0.151]]],[0,-0.807,[30,0.376,[39,0.445,0.243,0.189],0.022],[20,0.982,[21,0.372,-0.147,-0.148],[33,0.624,-0.156,-0.151]]],[0,-0.807,[30,0.379,[32,0.21,0.254,0.187],-0.0444],[1,0.584,[2,0.5,-0.147,-0.145],[9,0.508,-0.148,-0.146]]],[20,0.981,[14,0.979,[18,0.961,-0.147,0.14],0.141],[27,0.426,[34,1.5,0.277,0.176],[27,0.554,0.136,-0.15]]],[0,-0.685,[4,0.4,-0.164,[17,0.954,0.257,0.169]],[1,0.57,[3,1.34,-0.146,-0.145],[9,0.509,-0.147,-0.145]]],[0,-0.838,[32,0.686,[3,0.344,0.163,0.174],0.136],[3,1.66,[12,0.0734,-0.145,-0.146],[24,0.0784,-0.144,-0.146]]],[0,-0.807,[25,1.5,0.018,[9,0.212,0.161,0.214]],[18,0.51,[35,0.125,-0.147,-0.145],[20,0.982,-0.146,-0.15]]],[0,-0.809,[17,0.946,0.0351,[27,0.391,0.197,0.155]],[21,0.372,[18,0.336,-0.145,-0.146],[8,0.539,-0.146,-0.145]]],[3,0.503,[4,0.4,-0.158,[26,0.936,0.155,0.25]],[12,0.073,[36,0.0417,-0.144,-0.145],[21,0.982,-0.145,-0.148]]],[3,0.511,[23,0.954,[20,0.812,-0.155,0.154],0.216],[21,0.53,[17,0.482,-0.144,-0.145],[9,0.496,-0.145,-0.145]]],[3,0.503,[32,0.249,0.2,[25,1.5,-0.0448,0.152]],[18,0.525,[8,0.713,-0.145,-0.145],[8,0.543,-0.145,-0.145]]],[3,0.445,[12,0.342,[4,0.85,0.0369,0.15],0.171],[21,0.534,[18,0.0685,-0.144,-0.145],[8,0.618,-0.145,-0.145]]],[0,-0.689,[32,0.249,0.193,[14,0.678,-0.148,0.149]],[1,0.588,[37,1.5,-0.145,-0.144],[9,0.497,-0.145,-0.144]]],[3,0.506,[3,0.429,[30,0.371,0.149,0.00369],0.177],[22,1.5,[20,0.619,-0.144,-0.145],[16,1.5,-0.145,-0.145]]],[0,-0.689,[0,-0.874,[27,0.412,0.148,0.103],0.17],[21,0.619,[12,0.0918,-0.144,-0.145],[8,0.543,-0.145,-0.144]]],[20,0.997,[20,0.981,[3,0.419,0.0735,-0.145],[27,0.409,0.158,0.0119]],0.177],[17,0.927,[4,0.75,[21,0.372,-0.144,-0.145],[6,0.888,-0.144,0.14]],[11,0.329,0.167,[3,0.537,0.146,-0.145]]],[21,0.997,[3,0.445,[29,0.809,0.154,0.106],[21,0.372,-0.144,-0.144]],0.166],[3,0.445,[30,0.376,[17,0.956,0.152,0.146],-0.0194],[21,0.619,[21,0.394,-0.144,-0.144],[9,0.495,-0.144,-0.144]]],[0,-0.973,[26,0.903,0.145,0.145],[27,0.478,[20,0.984,-0.104,0.133],[3,0.549,-0.148,-0.144]]],[0,-0.689,[40,0.325,0.164,[18,0.447,-0.0134,0.146]],[18,0.561,[21,0.395,-0.144,-0.144],[9,0.471,-0.144,-0.144]]],[21,0.994,[24,0.469,[20,0.971,-0.0268,0.144],[0,-0.615,-0.0616,-0.144]],0.153],[20,0.981,[14,0.979,[0,-0.803,-0.114,-0.144],0.107],[32,0.21,0.149,[0,-0.604,0.145,-0.145]]],[3,0.445,[23,0.893,-0.0653,[20,0.982,0.149,0.145]],[21,0.638,[21,0.372,-0.144,-0.144],[21,0.983,-0.144,-0.145]]]],[[3,0.905,[26,0.942,[15,0.757,-0.0965,0.69],[16,1.5,1.77,-0.156]],[33,0.989,[3,0.986,0.077,-0.156],[26,0.943,-0.0488,1.14]]],[30,0.982,[0,-0.293,[14,0.445,0.704,0.0509],[27,0.958,-0.149,0.0536]],[0,0.193,[32,0.967,0.256,0.665],[35,0.875,-0.155,-0.164]]],[30,0.979,[0,-0.11,[11,0.582,0.228,-0.114],[27,0.355,-0.151,-0.153]],[4,0.05,[12,0.113,-0.166,0.315],[0,0.19,-0.159,-0.152]]],[27,0.952,[40,0.915,[29,0.997,-0.104,0.409],0.496],[21,0.952,[14,0.717,0.159,-0.158],0.317]],[3,1.03,[24,0.956,[30,0.979,-0.0235,0.305],[17,0.936,0.393,-0.153]],[11,0.313,[1,0.697,-0.151,0.247],[20,0.897,-0.153,-0.0676]]],[30,0.979,[21,0.947,[0,-0.336,0.127,-0.13],[8,0.0529,0.423,0.0479]],[3,1.2,[14,0.695,0.235,-0.173],[4,0.05,-0.163,-0.15]]],[17,0.479,[3,0.682,0.327,[32,0.989,-0.0627,0.257]],[33,0.81,[27,0.201,0.214,-0.0987],[0,0.14,0.232,-0.125]]],[3,0.952,[36,0.00833,[16,1.5,0.242,-0.149],[36,0.0417,0.0996,-0.109]],[14,0.343,[33,0.992,-0.148,0.231],[32,0.989,-0.15,0.0122]]],[0,0.0624,[36,0.00833,[16,1.5,0.26,-0.149],[33,0.804,-0.0306,0.201]],[33,0.993,[27,0.481,-0.147,-0.139],[3,1.21,0.188,-0.0739]]],[3,0.905,[40,0.189,[27,0.916,0.146,0.259],[1,0.538,0.226,0.0199]],[33,0.968,[3,0.94,-0.159,-0.125],[12,0.296,-0.175,0.187]]],[8,0.336,[1,0.765,[33,0.989,-0.0204,0.15],[39,0.085,0.281,0.0941]],[30,0.979,[3,1.03,-0.161,-0.147],[0,-0.0184,-0.177,-0.157]]],[3,0.97,[40,0.102,0.291,[27,0.951,-0.0196,0.156]],[30,0.997,[1,0.821,-0.131,0.102],0.107]],[0,-0.0108,[39,0.0842,[33,0.479,0.0738,0.229],[23,0.735,0.135,-0.031]],[14,0.343,[11,0.257,-0.155,0.183],[40,0.916,-0.124,0.119]]],[24,0.997,[30,0.979,[24,0.963,-0.102,0.117],[26,0.944,0.185,-0.00036]],0.195],[24,0.997,[11,0.615,[0,0.0624,0.0966,-0.0716],[24,0.659,-0.146,-0.155]],0.176],[27,0.952,[0,-0.443,[0,-0.837,-0.145,0.169],[3,0.924,-0.112,-0.0591]],[38,0.915,[3,1.17,0.149,-0.00946],[21,0.569,0.0849,-0.167]]],[24,0.997,[40,0.0403,0.2,[33,0.594,-0.127,0.0375]],0.161],[11,0.534,[33,0.989,[3,0.644,0.139,-0.00774],[12,0.257,-0.163,0.128]],[10,0.5,0.148,[26,0.997,-0.125,-0.184]]],[17,0.479,[15,0.32,[1,0.629,-0.145,-0.153],[11,0.323,0.177,0.0975]],[9,0.214,[26,0.996,-0.13,-0.185],[3,1.07,0.142,-0.12]]],[3,0.743,[1,0.541,0.181,[24,0.954,-0.0488,0.177]],[3,0.86,[18,0.892,-0.186,0.0885],[0,-0.0489,0.089,-0.0686]]],[33,0.979,[0,-0.287,[1,0.539,0.169,0.0518],[29,0.994,-0.0804,-0.199]],[0,0.16,[3,1.11,0.166,0.155],[17,0.461,0.144,-0.175]]],[1,0.819,[17,0.479,[0,-0.383,0.16,0.0623],[33,0.996,-0.0547,-0.191]],[14,0.71,0.27,[32,0.625,0.173,-0.071]]],[36,0.00833,[0,-0.0105,[29,0.976,0.107,0.181],[17,0.463,0.0873,-0.16]],[29,0.996,[27,0.199,0.156,-0.0649],[39,0.153,-0.165,-0.152]]],[36,0.025,[0,0.0624,[26,0.922,-0.038,0.158],[33,0.989,-0.146,0.0982]],[40,0.064,0.127,[29,0.994,-0.118,-0.164]]],[1,0.765,[17,0.447,[18,0.265,-0.149,0.147],[27,0.182,0.135,-0.123]],[3,1.07,[30,0.971,0.0684,0.186],[39,0.00233,0.159,-0.122]]],[39,0.775,[18,0.479,[15,0.32,-0.147,0.134],[3,0.693,-0.134,-0.0348]],[1,0.82,[35,0.825,-0.144,-0.145],0.229]],[14,0.665,[1,0.765,[21,0.724,0.0692,-0.15],[0,0.0563,0.154,-0.0472]],[30,0.993,[11,0.193,-0.198,-0.0523],[11,0.389,-0.258,-0.145]]],[39,0.772,[24,0.966,[33,0.967,-0.0601,0.0674],[3,0.752,0.159,-0.0456]],[6,0.0061,0.24,[9,0.0776,0.149,-0.144]]]],[[28,2.5,[14,0.712,[18,0.567,-0.169,0.234],[30,0.991,-0.134,0.406]],[38,1.23,[14,0.765,0.402,-0.169],[8,0.384,0.931,0.297]]],[24,0.807,[30,0.246,[21,0.65,-0.137,0.315],[31,2.5,-0.147,0.0645]],[11,0.562,[30,0.76,0.499,0.0772],[30,0.19,0.319,-0.129]]],[15,0.441,[31,1.5,[21,0.598,-0.16,-0.167],[17,0.745,-0.163,-0.155]],[8,0.402,[14,0.611,0.328,0.11],[24,0.906,-0.156,-0.0684]]],[18,0.568,[27,0.39,[3,2.02,-0.158,-0.151],[30,0.313,-0.179,-0.159]],[38,1.27,[30,0.768,0.0729,-0.109],[11,0.564,0.357,-0.0183]]],[24,0.842,[28,2.5,[0,0.0641,-0.0288,-0.147],[20,0.905,0.129,-0.188]],[38,1.12,[30,0.768,0.101,-0.0795],[11,0.623,0.278,-0.0761]]],[24,0.848,[38,1.92,[9,0.127,-0.159,-0.0449],[3,1.03,0.3,-0.102]],[38,1.08,[1,0.747,0.0454,-0.0875],[11,0.613,0.246,0.0074]]],[11,0.558,[15,0.453,[24,0.804,-0.152,-0.148],[38,0.922,0.0313,0.16]],[30,0.191,[32,0.986,-0.0806,0.349],[30,0.989,-0.143,0.196]]],[11,0.542,[15,0.435,[21,0.692,-0.15,-0.161],[29,0.747,0.231,0.0552]],[24,0.899,[25,1.5,-0.168,-0.0898],[15,0.93,-0.0203,0.813]]],[30,0.285,[30,0.141,[21,0.834,-0.197,0.236],[6,0.147,0.0171,0.265]],[38,1.33,[11,0.476,-0.00063,-0.13],[11,0.662,0.137,-0.155]]],[38,2.04,[6,0.0684,[3,1.34,-0.129,0.043],[15,0.441,-0.151,0.0798]],[11,0.547,[26,0.959,0.204,-0.0222],[1,0.717,0.229,-0.117]]],[33,0.27,[18,0.621,[17,0.597,-0.145,-0.0745],[14,0.733,0.124,0.0453]],[29,0.686,[33,0.613,-0.137,0.181],[11,0.383,0.0545,-0.118]]],[24,0.849,[33,0.235,[15,0.524,-0.118,0.062],[23,0.927,-0.113,0.0517]],[39,0.754,[36,0.0583,0.0874,-0.173],[27,0.954,-0.0425,-0.227]]],[23,0.853,[1,0.671,[21,0.689,-0.0983,0.1],[31,2.5,-0.113,-0.178]],[3,0.997,[26,0.942,-0.0402,-0.176],[9,0.402,0.0779,-0.11]]],[38,1.33,[6,0.0656,[15,0.961,-0.104,0.435],[30,0.288,0.101,-0.0297]],[33,0.246,[24,0.464,-0.187,0.164],[31,2.5,0.0258,-0.229]]],[9,0.139,[30,0.17,[18,0.662,-0.194,0.29],[33,0.175,-0.112,-0.109]],[11,0.501,[40,0.213,0.162,0.0166],[21,0.84,-0.147,0.0426]]],[12,0.306,[39,0.374,[31,2.5,-0.138,-0.217],[38,1.48,-0.0491,0.181]],[12,0.395,[6,0.675,0.0604,0.195],[40,0.855,-0.0281,0.14]]],[29,0.941,[33,0.613,[18,0.572,-0.148,-0.117],[23,0.885,-0.125,0.15]],[38,1.33,[8,0.231,0.0688,-0.051],[33,0.258,0.137,-0.0122]]],[38,2.05,[34,2.5,[8,0.363,0.0191,-0.0905],[33,0.313,-0.0489,-0.148]],[18,0.568,[39,0.244,-0.169,-0.156],[11,0.669,0.14,-0.154]]],[31,3.5,[36,0.025,[39,0.772,0.0321,-0.22],[30,0.17,0.138,-0.108]],[15,0.65,-0.162,0.212]],[24,0.849,[4,0.15,[24,0.845,-0.0848,-0.247],[40,0.875,-0.00589,0.229]],[3,1.0,[33,0.172,-0.267,-0.0925],[39,0.754,0.075,-0.148]]],[21,0.783,[9,0.196,[40,0.763,-0.0831,-0.2],[30,0.985,-0.000188,0.203]],[12,0.301,[9,0.247,-0.129,-0.206],[1,0.75,0.112,-0.0128]]],[15,0.93,[30,0.255,[23,0.95,0.0681,-0.174],[6,0.000134,-0.0894,0.0121]],[0,0.674,-0.151,0.349]],[32,0.996,[40,0.915,[11,0.501,0.0239,-0.0537],-0.19],[30,0.264,0.213,[39,0.437,0.15,-0.0813]]],[6,0.0701,[40,0.534,[28,2.5,-0.0272,0.128],[8,0.235,-0.198,-0.0655]],[12,0.3,[33,0.144,-0.109,-0.117],[12,0.593,0.0918,-0.0837]]],[36,0.025,[40,0.204,[1,0.76,0.131,-0.0187],[40,0.723,-0.0517,0.0803]],[38,1.36,[15,0.48,-0.146,-0.126],[33,0.185,0.151,-0.161]]],[39,0.766,[36,0.025,[12,0.501,0.0455,-0.0423],[17,0.745,-0.143,0.0166]],[15,0.651,[40,0.37,-0.147,0.144],[15,0.683,-0.196,-0.153]]],[24,0.892,[40,0.447,[33,0.163,0.0794,-0.0193],[31,2.5,-0.0717,-0.138]],[30,0.187,[14,0.787,0.0426,0.289],[26,0.811,0.164,0.00267]]],[6,0.0674,[40,0.534,[38,0.839,-0.127,0.0581],[15,0.489,0.0836,-0.162]],[6,0.0886,[29,0.961,0.0476,0.203],[9,0.11,-0.105,0.0572]]]],[[27,0.22,[35,0.675,2.74,-0.151],[40,0.765,[20,0.975,-0.133,0.0289],[17,0.964,0.0117,2.26]]],[1,0.331,[13,0.5,-0.149,0.37],[20,0.974,[24,0.313,0.379,-0.151],[20,0.977,2.06,0.12]]],[1,0.331,[14,0.388,-0.148,0.296],[37,2.5,[17,0.881,-0.141,0.0429],1.02]],[27,0.297,[21,0.282,[38,0.245,0.196,1.23],-0.164],[6,0.99,[5,0.000798,0.132,-0.122],[4,0.25,-0.156,0.791]]],[37,2.5,[23,0.99,[27,0.296,0.245,-0.129],[3,1.34,-0.159,0.307]],[34,1.5,0.156,0.28]],[27,0.296,[39,0.386,[18,0.149,0.16,-0.182],0.366],[24,0.99,[17,0.979,-0.136,0.147],[15,0.724,-0.15,0.308]]],[27,0.297,[24,0.382,[30,0.366,0.232,0.0148],-0.175],[37,2.5,[17,0.979,-0.111,0.165],0.313]],[27,0.297,[39,0.42,[24,0.132,0.148,-0.163],0.319],[23,0.969,[1,0.447,0.204,-0.148],[32,0.686,0.224,-0.151]]],[21,0.278,[8,0.211,[32,0.536,0.212,-0.15],[3,1.28,0.243,0.142]],[24,0.969,[33,0.0275,-0.167,-0.148],[17,0.871,-0.147,0.203]]],[21,0.278,[21,0.253,[6,0.958,0.0522,0.234],0.249],[24,0.989,[24,0.97,-0.148,0.0894],[0,0.183,-0.147,0.2]]],[20,0.959,[37,2.5,[4,0.85,-0.147,0.107],0.143],[40,0.544,[24,0.985,-0.149,0.154],[4,0.15,0.198,0.15]]],[29,0.434,0.143,[24,0.969,[21,0.278,0.0734,-0.147],[40,0.761,0.0688,0.183]]],[1,0.208,0.157,[37,2.5,[20,0.974,-0.105,0.0876],0.111]],[27,0.297,[27,0.257,[37,1.5,-0.151,0.151],0.203],[24,0.989,[37,2.5,-0.113,0.0981],[23,0.996,0.172,-0.159]]],[6,0.99,[1,0.208,0.153,[39,0.784,-0.0925,0.128]],[23,0.65,0.179,[12,0.523,-0.146,-0.149]]],[1,0.445,[29,0.937,[6,0.511,0.0478,0.169],[8,0.191,-0.145,-0.151]],[3,0.771,[0,-0.29,-0.146,0.179],[21,0.983,-0.11,-0.158]]],[21,0.278,[14,0.803,[40,0.743,-0.0437,0.155],0.186],[17,0.881,[11,0.951,-0.145,-0.151],[30,0.773,-0.146,0.122]]],[24,0.38,[15,0.783,[6,0.957,0.0295,0.165],0.185],[20,0.974,[30,0.0445,-0.149,-0.145],[14,0.95,-0.0306,0.16]]],[26,0.429,[20,0.897,0.0683,0.16],[14,0.976,[24,0.989,-0.0783,0.095],0.151]],[24,0.38,[15,0.792,[6,0.958,0.00872,0.163],0.18],[20,0.974,[30,0.0655,-0.147,-0.145],[27,0.925,-0.154,0.139]]],[27,0.297,[14,0.736,[25,1.5,-0.145,-0.148],[3,1.33,0.168,0.136]],[24,0.989,[37,2.5,-0.112,0.097],[3,1.28,-0.146,0.141]]],[22,1.5,[24,0.996,[24,0.99,-0.135,0.134],-0.166],[14,0.793,[23,0.472,0.137,-0.0342],[19,1.5,0.079,0.155]]],[21,0.277,[23,0.685,[12,0.0359,-0.0594,0.158],[14,0.705,-0.146,0.149]],[32,0.443,[1,0.781,-0.145,0.14],[15,0.968,-0.107,-0.162]]],[1,0.328,[9,0.036,-0.145,0.15],[23,0.973,[21,0.278,0.086,-0.145],[40,0.75,0.0248,0.15]]],[24,0.38,[15,0.783,[33,0.211,0.134,0.0201],0.155],[14,0.976,[23,0.99,-0.145,0.0822],0.133]],[32,0.46,[38,0.638,[32,0.433,0.126,0.153],[12,0.251,-0.146,-0.144]],[14,0.975,[6,0.99,-0.11,0.117],0.127]],[21,0.482,[15,0.805,[1,0.782,0.059,0.162],0.15],[39,0.784,[15,0.963,-0.145,-0.161],[39,0.801,0.15,-0.144]]],[20,0.96,[21,0.279,[14,0.797,0.0314,0.15],[24,0.97,-0.144,-0.145]],[40,0.715,[32,0.464,0.139,-0.15],0.159]]],[[36,0.867,[23,0.674,[5,0.115,-0.129,1.7],[20,0.771,0.00756,-0.153]],1.75],[5,0.117,[37,0.5,[30,0.375,0.64,0.386],[7,1.5,-0.13,0.564]],[1,0.525,0.207,[0,0.581,0.504,0.443]]],[5,0.131,[2,0.5,[30,0.0287,0.424,-0.114],[9,0.118,0.377,0.149]],[3,0.757,0.641,[13,1.5,0.3,0.0875]]],[5,0.108,[7,1.5,[3,2.26,-0.148,0.118],[12,0.256,0.29,-0.151]],[9,0.0324,0.0686,[15,0.144,0.163,0.325]]],[36,0.692,[20,0.715,[39,0.195,0.233,-0.0166],[16,2.5,-0.133,0.218]],[23,0.846,0.184,0.243]],[5,0.111,[2,0.5,[32,0.621,-0.0267,-0.143],[32,0.705,-0.0577,0.247]],[39,0.215,[20,0.55,0.202,0.358],[38,0.958,-0.0137,0.24]]],[2,0.5,[5,0.098,[39,0.0167,0.0642,-0.13],[38,0.921,0.0753,0.258]],[12,0.212,[5,0.0191,0.18,0.27],0.0926]],[5,0.15,[3,2.67,[40,0.127,0.17,-0.111],[11,0.541,0.737,-0.00224]],[9,0.0861,0.227,[20,0.491,0.18,0.115]]],[21,0.764,[40,0.128,[21,0.692,0.0609,1.1],[30,0.0439,0.338,0.0239]],[9,0.5,[17,0.984,-0.149,-0.146],[29,0.906,-0.148,-0.146]]],[5,0.0971,[7,1.5,[3,2.96,-0.116,0.411],[23,0.899,0.113,0.205]],[12,0.146,[38,0.966,-0.0137,0.177],[1,0.647,0.149,0.315]]],[7,1.5,[0,1.09,[5,0.108,-0.105,0.156],[9,0.197,-0.148,0.481]],[38,0.264,[39,0.214,0.191,0.165],0.0724]],[5,0.098,[3,2.23,[40,0.107,0.125,-0.136],[14,0.549,0.415,0.0339]],[38,1.26,[0,0.204,0.138,-0.0938],[26,0.649,0.159,0.288]]],[37,0.5,0.159,[5,0.0976,[28,1.5,-0.134,0.00706],[30,0.951,0.0585,0.178]]],[7,1.5,[5,0.111,[3,2.26,-0.119,0.0899],[29,0.922,0.16,0.0499]],[40,0.662,[33,0.273,0.161,0.179],0.0168]],[5,0.108,[2,0.5,[39,0.0171,0.134,-0.11],[1,0.597,0.0608,0.17]],[38,0.723,-0.0366,[12,0.388,0.119,0.185]]],[26,0.971,[5,0.167,[3,2.86,-0.0971,0.112],[9,0.203,0.158,0.151]],[0,0.802,[36,0.0417,-0.146,0.141],[20,0.888,0.338,-0.146]]],[23,0.788,[24,0.783,[1,0.724,-0.00464,0.173],0.497],[36,0.625,[26,0.971,-0.141,0.0403],[27,0.382,0.157,0.149]]],[38,1.01,[0,1.08,[2,0.5,-0.123,0.137],[12,0.265,-0.147,0.214]],[27,0.986,[38,1.04,0.272,0.0337],0.252]],[20,0.747,[40,0.123,[32,0.689,0.269,-0.0241],[5,0.108,-0.0739,0.121]],[36,0.617,[21,0.379,-0.00534,-0.146],[35,0.725,0.148,0.152]]],[31,2.5,[3,2.99,[7,1.5,-0.0625,0.121],[6,0.0102,0.206,-0.147]],[23,0.788,[8,0.247,-0.147,0.253],[20,0.735,-0.147,-0.145]]],[5,0.15,[32,0.621,[26,0.941,-0.0451,0.213],[7,1.5,-0.129,0.143]],[17,0.548,[5,0.21,0.086,0.151],0.159]],[26,0.971,[30,0.0312,0.141,[23,0.658,0.0743,-0.108]],[3,2.23,[5,0.0381,-0.145,0.134],[30,0.786,0.106,0.211]]],[5,0.0605,[26,0.993,[37,0.5,0.147,-0.11],[8,0.201,0.166,-0.0887]],[26,0.968,[13,1.5,0.121,-0.117],0.202]],[5,0.0494,[36,0.867,[3,3.04,-0.126,0.128],[11,0.64,0.145,0.147]],[38,1.09,[0,1.09,-0.0555,0.201],[20,0.743,0.185,-0.148]]],[5,0.166,[32,0.618,[0,0.808,0.0379,0.179],[2,0.5,-0.0911,0.139]],[24,0.477,0.147,0.153]],[39,0.0171,[3,1.14,0.257,[24,0.736,-0.144,-0.145]],[3,2.26,[23,0.703,0.0667,-0.116],[38,1.34,0.00717,0.18]]],[21,0.764,[26,0.941,[9,0.707,-0.0113,0.168],[40,0.128,0.215,0.0821]],[5,0.096,[4,0.75,-0.145,-0.144],-0.149]],[3,2.99,[5,0.0971,[27,0.501,0.0973,-0.106],[0,0.841,0.132,-0.165]],[6,0.019,0.192,[40,0.355,-0.146,-0.145]]]],[[7,1.5,[27,0.336,[38,1.44,-0.148,2.69],-0.148],[30,0.36,4.07,-0.148]],[29,0.821,[36,0.308,[18,0.324,0.166,-0.153],0.435],[2,0.5,[40,0.905,-0.148,-0.177],[6,0.249,-0.147,-0.347]]],[21,0.323,[21,0.311,[8,0.379,-0.147,-0.205],0.28],[24,0.365,-0.24,[30,0.179,-0.161,-0.147]]],[27,0.355,[40,0.643,[33,0.376,-0.153,-0.206],[36,0.0583,0.148,0.246]],[37,0.5,-0.218,[0,-0.12,-0.146,-0.147]]],[27,0.355,[40,0.646,[5,0.00278,-0.178,-0.152],[30,0.253,-0.176,0.204]],[38,0.0751,-0.191,[38,0.251,-0.202,-0.146]]],[27,0.355,[39,0.591,[9,0.253,-0.163,0.139],0.336],[38,0.073,-0.18,[2,0.5,-0.146,-0.253]]],[29,0.82,[36,0.325,[40,0.878,-0.158,0.152],0.275],[38,0.0349,-0.169,[7,1.5,-0.147,-0.227]]],[30,0.347,[36,0.325,[38,1.49,-0.0746,-0.159],0.284],[16,2.5,[30,0.353,0.103,-0.146],[3,1.72,-0.145,-0.217]]],[40,0.872,[7,1.5,[36,0.325,-0.149,0.11],[40,0.236,-0.145,-0.172]],[21,0.435,0.157,[27,0.578,-0.157,-0.145]]],[39,0.646,[30,0.0287,-0.19,[38,0.0232,-0.164,-0.112]],[36,0.242,[15,0.447,-0.145,-0.145],0.273]],[18,0.312,[18,0.302,[9,0.239,-0.148,0.157],0.233],[37,0.5,-0.161,[27,0.327,-0.167,-0.145]]],[24,0.0457,[5,0.0115,-0.144,0.155],[27,0.327,[15,0.719,-0.149,-0.164],[39,0.0141,0.0742,-0.135]]],[37,1.5,[38,0.0232,-0.153,[30,0.179,-0.148,-0.138]],[30,0.349,[30,0.282,-0.145,0.155],[1,0.638,-0.144,-0.145]]],[40,0.883,[18,0.324,[30,0.351,0.111,-0.146],[15,0.293,-0.151,-0.145]],[40,0.887,0.148,[6,0.0617,-0.144,-0.147]]],[27,0.355,[27,0.33,[1,0.578,-0.0299,-0.159],[24,0.396,0.146,0.197]],[36,0.858,[8,0.514,-0.145,-0.144],-0.15]],[39,0.646,[2,0.5,[12,0.0757,-0.144,-0.145],[29,0.839,0.151,-0.149]],[6,0.955,[6,0.00663,-0.145,-0.144],0.189]],[27,0.355,[6,0.906,[40,0.851,-0.152,0.138],0.183],[12,0.0747,[8,0.033,-0.144,-0.144],[37,0.5,-0.148,-0.144]]],[36,0.342,[18,0.318,[18,0.296,-0.145,0.133],[30,0.0319,-0.157,-0.145]],[38,1.09,[30,0.325,0.125,-0.146],0.172]],[36,0.325,[7,1.5,[9,0.765,-0.144,-0.155],0.125],[37,1.5,[38,0.0316,-0.146,-0.145],0.168]],[36,0.342,[30,0.043,-0.153,[21,0.327,0.0779,-0.144]],[37,1.5,[40,0.688,-0.145,0.0868],0.163]],[40,0.872,[36,0.375,[18,0.111,-0.144,-0.144],[40,0.664,-0.145,0.118]],[1,0.584,0.143,[27,0.581,-0.145,-0.144]]],[6,0.959,[2,0.5,[31,2.5,-0.144,-0.147],[12,0.201,-0.145,0.132]],[6,0.965,0.16,[20,0.944,-0.144,-0.144]]],[24,0.0457,0.144,[18,0.324,[38,1.13,-0.145,0.128],[18,0.354,-0.148,-0.144]]],[6,0.959,[40,0.871,[30,0.0287,-0.148,-0.144],[19,1.5,-0.144,0.139]],[6,0.965,0.159,[35,0.775,-0.144,-0.144]]],[27,0.355,[2,0.5,[27,0.33,-0.144,0.122],[5,0.0586,0.125,0.143]],[20,0.646,[21,0.327,-0.144,-0.144],[38,0.109,-0.145,-0.144]]],[39,0.646,[40,0.874,[30,0.0287,-0.147,-0.144],[3,1.7,-0.144,0.138]],[40,0.578,[6,0.00528,-0.144,-0.144],0.155]],[27,0.355,[40,0.667,[1,0.666,-0.0277,-0.146],[39,0.0712,0.144,0.151]],[12,0.093,[33,0.0425,-0.144,-0.144],[18,0.326,-0.145,-0.144]]],[27,0.355,[6,0.904,[2,0.5,-0.145,0.142],0.151],[21,0.619,[18,0.165,-0.144,-0.144],[0,0.62,-0.144,-0.144]]]],[[20,0.66,[17,0.653,[6,0.995,-0.175,0.0135],-0.0191],[33,0.169,[38,1.14,0.406,0.00895],[27,0.49,-0.175,0.0325]]],[3,1.54,[15,0.794,[34,1.5,-0.0668,0.156],[4,0.35,0.602,0.163]],[18,0.111,[18,0.0923,-0.142,0.551],[14,0.902,-0.16,0.012]]],[3,1.48,[6,0.0708,[17,0.696,-0.0227,0.218],[15,0.819,-0.0556,0.456]],[36,0.242,[25,2.5,-0.143,0.148],[21,0.78,-0.159,0.678]]],[0,0.564,[32,0.841,[26,0.689,0.173,-0.0796],[21,0.544,-0.094,0.153]],[11,0.913,[6,0.986,-0.156,-0.169],0.0506]],[29,0.992,[33,0.168,[4,0.25,0.241,0.0417],[15,0.863,-0.0622,0.16]],[34,1.5,[20,0.847,-0.175,0.367],[1,0.793,0.341,-0.089]]],[3,1.47,[0,-0.199,[12,0.564,-0.15,-0.191],[14,0.839,0.0497,0.328]],[15,0.358,[4,0.15,0.0701,-0.156],[31,2.5,-0.144,0.109]]],[21,0.625,[31,2.5,[30,0.144,0.0987,-0.151],0.237],[33,0.657,[23,0.716,0.316,0.0706],[36,0.258,-0.0796,0.397]]],[33,0.153,[40,0.561,[6,0.0298,0.143,-0.104],[36,0.0417,0.186,0.454]],[34,2.5,[40,0.889,-0.0393,0.255],[32,0.911,-0.0141,0.272]]],[33,0.143,[38,1.32,[38,0.287,-0.123,0.176],[17,0.587,0.317,-0.114]],[21,0.729,[31,2.5,-0.113,0.0847],[26,0.85,0.183,-0.00598]]],[33,0.153,[39,0.284,[40,0.87,0.166,-0.147],[38,1.47,0.0452,-0.18]],[29,0.996,[34,2.5,-0.0338,0.127],[29,0.997,0.4,0.00178]]],[21,0.756,[1,0.602,[21,0.575,-0.117,0.186],[30,0.941,-0.0508,-0.151]],[36,0.0583,[23,0.78,0.278,-0.0158],[0,-0.174,-0.139,0.205]]],[12,0.891,[40,0.27,[30,0.992,-0.0678,0.282],[31,2.5,0.0271,0.152]],0.317],[29,0.998,[14,0.623,[31,2.5,-0.0916,0.124],[3,1.57,0.0616,-0.0804]],0.253],[3,0.83,[24,0.77,[3,0.732,-0.159,0.115],[18,0.552,-0.156,-0.178]],[40,0.534,[39,0.849,-0.0115,0.242],[24,0.421,-0.151,0.0996]]],[14,0.796,[32,0.898,[40,0.896,-0.0723,0.199],[3,1.1,-0.0622,0.0803]],[4,0.55,[9,0.208,0.182,0.0373],[32,0.99,-0.155,0.124]]],[33,0.172,[0,0.462,[38,0.287,-0.175,0.105],[12,0.156,0.0113,-0.15]],[34,2.5,[11,0.788,-0.0625,0.121],[3,1.11,-0.0688,0.216]]],[33,0.153,[40,0.546,[24,0.811,-0.0652,0.0697],[24,0.795,0.215,-0.0181]],[26,0.917,[17,0.695,-0.082,0.0856],[0,0.127,-0.146,0.00239]]],[40,0.214,[27,0.575,[0,0.188,-0.209,-0.152],[4,0.05,-0.0802,0.114]],[6,0.0674,[3,1.35,0.133,-0.0461],[6,0.0905,-0.196,-0.000994]]],[0,0.564,[12,0.798,[14,0.576,-0.0489,0.0346],[21,0.894,0.234,0.0511]],[5,0.00257,[8,0.696,-0.155,0.259],[28,1.5,-0.147,-0.15]]],[39,0.0221,[0,0.128,-0.203,[23,0.832,0.0509,-0.161]],[29,0.991,[40,0.534,-0.032,0.0494],[14,0.602,-0.145,0.126]]],[26,0.896,[21,0.666,[39,0.367,0.0214,-0.157],[0,0.24,0.128,-0.0116]],[3,1.14,[40,0.0952,0.108,-0.093],[39,0.793,0.00468,0.186]]],[29,0.991,[24,0.788,[33,0.995,0.0312,0.262],[36,0.0583,-0.0612,0.091]],[33,0.668,[1,0.802,0.15,-0.223],[27,0.984,-0.161,0.218]]],[12,0.443,[18,0.698,[30,0.941,0.0634,-0.113],[14,0.689,0.136,0.0237]],[40,0.858,[30,0.238,0.0902,-0.0263],[39,0.0814,-0.0601,-0.217]]],[32,0.851,[32,0.172,[9,0.0956,0.251,0.042],[12,0.337,-0.0144,-0.0846]],[25,2.5,[33,0.127,0.106,0.000176],[1,0.635,-0.0522,0.17]]],[14,0.814,[38,1.94,[33,0.174,0.0547,-0.0346],[12,0.343,0.0255,-0.172]],[4,0.35,[20,0.866,0.184,0.0159],[14,0.832,-0.197,0.0205]]],[33,0.2,[38,1.42,[38,0.465,-0.106,0.104],[30,0.978,-0.0617,-0.226]],[14,0.798,[12,0.296,0.013,-0.0801],[21,0.881,0.148,-0.0667]]],[33,0.151,[24,0.956,[27,0.966,0.026,0.225],-0.142],[26,0.917,[33,0.164,-0.13,0.0266],[23,0.96,-0.0842,0.0631]]],[40,0.215,[6,0.000487,[27,0.983,-0.0213,0.238],[3,1.14,-0.145,-0.0763]],[14,0.575,[18,0.62,-0.0211,-0.168],[30,0.497,-0.0222,0.0688]]]]]};
  const SIZEM = {"base":5.5829,"trees":[[14,0.728,[3,1.92,[15,0.269,-0.0214,0.00939],[21,0.657,-0.00807,-0.0326]],[29,0.944,[11,0.789,-0.0182,-0.0427],[8,0.672,-0.00403,-0.0406]]],[14,0.728,[3,1.61,[18,0.347,-0.0376,0.00853],[24,0.786,-0.00571,-0.0276]],[4,0.15,[33,0.822,-0.0164,-0.0373],[21,0.857,0.00765,-0.00758]]],[11,0.644,[15,0.277,[17,0.66,-0.0143,-0.0428],[17,0.838,0.00776,-0.013]],[17,0.465,0.0179,[34,1.5,-0.0276,-0.00762]]],[11,0.693,[3,2.11,[17,0.839,0.00637,-0.0105],[5,0.0175,-0.00821,-0.0271]],[9,0.134,[20,0.692,-0.0158,-0.0334],[17,0.5,0.0162,-0.0179]]],[11,0.693,[15,0.234,[23,0.743,-0.00511,-0.0374],[21,0.805,0.00895,-0.0033]],[23,0.919,[23,0.625,-0.00189,-0.0282],[21,0.849,-0.0137,0.000632]]],[14,0.804,[0,0.472,[24,0.9,0.00811,-0.00459],[30,0.786,0.00134,-0.0197]],[40,0.126,0.00387,[18,0.829,-0.0309,-0.0152]]],[36,0.258,[30,0.618,[11,0.844,0.00746,-0.0309],[14,0.618,0.00398,-0.0103]],[38,1.27,[40,0.708,-0.0349,-0.032],-0.029]],[11,0.738,[31,1.5,[33,0.877,-0.000955,-0.0155],[20,0.767,0.0158,0.00297]],[24,0.621,0.00174,[18,0.891,-0.0239,-0.00254]]],[27,0.592,[20,0.852,[3,1.07,0.0235,0.0125],[40,0.16,0.0139,-0.00102]],[11,0.546,[20,0.816,0.00676,-0.00566],[17,0.465,0.0169,-0.0108]]],[33,0.816,[15,0.26,[20,0.675,-0.0126,-0.0254],[1,0.67,0.00978,0.000165]],[21,0.66,[24,0.611,-0.0079,0.013],[33,0.99,-0.0238,-0.0111]]],[11,0.554,[17,0.695,[21,0.621,0.00201,0.0117],[30,0.751,0.00523,-0.00815]],[24,0.549,[39,0.256,0.0199,0.0116],[20,0.839,-0.0119,-0.0039]]],[18,0.324,[18,0.231,[21,0.869,-0.0222,-0.0179],-0.0311],[1,0.762,[3,2.4,0.0042,-0.012],[26,0.935,-0.0171,-0.00518]]],[11,0.738,[30,0.797,[15,0.727,0.00654,-0.00276],[1,0.821,-0.00268,-0.0285]],[20,0.915,[11,0.797,-0.00957,-0.0195],[33,0.62,0.00902,-0.00465]]],[33,0.845,[36,0.258,[41,0.5,0.00548,-0.00144],[39,0.208,-0.0139,-0.024]],[20,0.662,[20,0.611,0.00269,0.0201],[32,0.944,-0.0203,-0.0109]]],[15,0.237,[20,0.644,[27,0.756,-0.00682,0.00336],[8,0.718,-0.0209,-0.014]],[1,0.72,[21,0.805,0.0072,-0.000641],[5,0.0183,-0.000446,-0.00854]]],[33,0.236,[24,0.506,[5,0.0428,0.0153,0.00375],[3,1.07,0.0064,-0.000536]],[41,0.5,[0,0.875,0.00263,-0.00945],[12,0.527,-0.00657,-0.0183]]],[15,0.236,[23,0.605,-0.00276,[3,2.36,-0.0172,-0.00883]],[1,0.762,[35,0.325,-0.0107,0.00398],[17,0.966,-0.00753,0.0117]]],[41,0.5,[33,0.846,[3,2.43,0.00509,-0.00629],[5,0.0512,-0.000117,-0.013]],[33,0.643,[32,0.867,-0.00776,0.0011],[35,0.275,-0.00768,-0.019]]],[15,0.236,[20,0.644,-0.00445,[24,0.766,-0.0158,-0.00991]],[24,0.53,[38,0.956,0.00714,0.0154],[17,0.695,0.00463,-0.00264]]],[27,0.494,[21,0.831,[35,0.575,0.00295,0.0178],-0.000415],[5,0.0397,[41,0.5,0.00338,-0.00396],[3,2.37,-0.00506,-0.0141]]],[27,0.522,[0,0.061,[5,0.0114,0.0183,0.0124],[24,0.734,0.00615,-0.00285]],[8,0.168,[29,0.947,-0.0114,-0.00175],[9,0.35,0.00104,-0.00545]]],[30,0.761,[8,0.15,[15,0.735,-0.00426,-0.0174],[27,0.446,0.0122,0.00187]],[5,0.00931,[17,0.966,-0.000335,0.0138],[17,0.556,0.00435,-0.00753]]],[17,0.695,[3,2.35,[23,0.91,0.00585,-0.0153],[8,0.03,-0.0176,-0.00282]],[33,0.81,[40,0.0789,0.0111,-0.00106],[18,0.86,-0.00753,-0.0308]]],[5,0.0414,[41,0.5,[35,0.325,-0.00736,0.00374],[34,1.5,-0.00722,0.00055]],[0,0.315,[30,0.528,0.002,-0.00488],[30,0.842,-0.0172,-0.00686]]],[20,0.743,[29,0.868,[39,0.39,0.00391,-0.00797],[27,0.553,0.0143,0.00427]],[33,0.81,[5,0.00425,0.00405,-0.00106],[17,0.874,-0.00732,-0.0254]]],[5,0.023,[41,0.5,[8,0.764,0.00429,-0.00836],[32,0.882,-0.00803,0.00143]],[0,0.324,[36,0.075,-0.000839,-0.0107],[10,1.5,-0.00892,-0.00148]]],[27,0.508,[21,0.826,[27,0.419,0.0165,0.00582],-0.00156],[18,0.324,[39,0.24,-0.00439,-0.0146],[17,0.445,0.0116,-0.00103]]],[24,0.53,[25,2.5,-0.00559,[33,0.164,0.00492,0.0123]],[8,0.161,[11,0.537,-0.00218,-0.00913],[17,0.601,0.00654,-0.000695]]],[15,0.9,[27,0.508,[1,0.67,0.00776,-0.00169],[5,0.0203,0.00111,-0.00306]],[9,0.189,0.0031,[17,0.902,-0.0223,-0.0123]]],[11,0.876,[15,0.234,[20,0.888,-0.00289,-0.0166],[15,0.499,0.00727,0.000142]],[15,0.862,[30,0.781,-0.00725,-0.00132],-0.0187]],[41,0.5,[27,0.968,[3,2.39,0.0021,-0.00506],[9,0.271,0.00287,0.0094]],[24,0.465,[22,1.5,0.00948,-0.00281],[12,0.876,-0.00259,-0.0173]]],[17,0.691,[11,0.545,[5,0.0367,0.00541,-0.00111],[17,0.468,0.0134,-0.00554]],[12,0.88,[30,0.762,0.00127,-0.00256],-0.0146]],[21,0.745,[15,0.433,[23,0.752,-0.00121,-0.0105],[14,0.887,0.00451,-0.0174]],[33,0.781,[5,0.00528,0.00266,-0.00174],[18,0.85,-0.00466,-0.0169]]],[27,0.508,[20,0.727,[11,0.359,0.0148,0.00636],[28,2.5,-0.00107,0.00413]],[8,0.163,[20,0.655,0.00309,-0.00614],[18,0.719,0.002,-0.00108]]],[5,0.00292,[12,0.196,0.0128,[20,0.603,-0.00386,0.00308]],[14,0.958,[5,0.098,-0.000627,-0.00954],-0.0155]],[24,0.981,[5,0.0297,[12,0.842,0.00175,-0.0101],[30,0.744,-1.89e-05,-0.00389]],[11,0.687,[0,0.192,-0.0198,-0.00547],-0.00026]],[5,0.042,[41,0.5,[18,0.893,0.00282,-0.0047],[32,0.884,-0.00544,0.000431]],[39,0.55,[17,0.644,0.00197,-0.00397],[23,0.867,-0.00951,-0.00321]]],[12,0.876,[5,0.0995,[21,0.733,0.00277,-0.000411],[24,0.791,-0.0113,-0.00366]],-0.0119],[41,0.5,[5,0.055,[24,0.782,0.00435,0.000935],[6,0.768,-0.00335,-0.00912]],[18,0.954,[35,0.925,-0.00303,0.00228],0.0107]],[5,0.0297,[41,0.5,[18,0.884,0.00269,-0.00485],[24,0.56,0.00654,-0.00159]],[0,0.117,[24,0.808,0.00512,-0.0023],[6,0.717,-0.00228,-0.00637]]],[8,0.163,[20,0.656,[32,0.898,0.000338,0.00713],[29,0.622,-0.0122,-0.00285]],[33,0.869,[9,0.22,0.00333,-0.000476],[9,0.311,-0.000667,-0.0101]]],[15,0.236,[24,0.733,[20,0.774,-0.00318,-0.011],[30,0.964,-0.00039,-0.00951]],[18,0.556,[33,0.766,0.00118,0.012],[20,0.641,-0.00954,0.000401]]],[15,0.219,[40,0.816,[20,0.887,-0.00325,-0.0105],[39,0.152,-0.0023,0.00554]],[21,0.432,0.0135,[18,0.972,7.66e-05,0.00772]]],[29,0.627,[3,1.08,[23,0.664,-0.0189,-0.00463],[15,0.77,-0.000708,0.00483]],[5,0.0228,[11,0.93,0.00157,-0.00473],[36,0.00833,-0.00632,-0.000606]]],[35,0.925,[33,0.845,[8,0.415,-0.00082,0.00261],[9,0.388,-0.0024,-0.0105]],[0,0.37,[18,0.741,0.00173,0.00655],[26,0.772,-0.00596,0.000861]]],[35,0.925,[17,0.959,[14,0.796,-0.000406,-0.00374],[0,0.32,0.00892,0.00309]],[26,0.908,[20,0.744,0.00487,-0.00279],[6,0.491,0.00665,-0.00318]]],[25,1.5,[38,0.387,[24,0.914,-0.00259,-0.0118],[15,0.869,-7.33e-05,-0.00458]],[40,0.332,[23,0.917,0.00975,0.00144],[41,0.5,0.00362,-0.00367]]],[27,0.445,[21,0.826,[5,0.0103,0.00979,0.00705],-0.000123],[14,0.967,[5,0.0995,-3.52e-05,-0.00803],-0.0158]],[32,0.644,[12,0.39,[18,0.827,-0.000452,0.00896],[38,0.767,-0.0109,-0.00189]],[3,1.06,[9,0.178,0.00687,-0.00052],[16,1.5,0.000421,-0.00336]]],[24,0.412,0.0104,[41,0.5,[9,0.36,0.00113,-0.00428],[20,0.713,0.00466,-0.00192]]],[27,0.47,[23,0.883,[1,0.574,0.00448,0.00764],-0.000503],[40,0.0788,0.00519,[40,0.0959,-0.00511,-5.62e-05]]],[24,0.53,[21,0.568,[9,0.24,0.00397,-0.0037],[33,0.163,0.00249,0.00789]],[5,0.003,[3,0.921,-0.00434,0.00283],[9,0.338,-0.000309,-0.00365]]],[5,0.00399,[23,0.602,-0.00407,[40,0.127,0.00673,0.00226]],[17,0.846,[24,0.791,0.00185,-0.000486],[13,1.5,-0.00485,0.00387]]],[24,0.981,[0,0.49,[8,0.416,0.000324,0.00336],[18,0.556,0.00261,-0.00359]],[17,0.797,-0.00145,[15,0.782,-0.014,-0.00585]]],[17,0.97,[18,0.923,[39,0.525,0.000356,-0.00199],[23,0.675,-0.0125,-0.00117]],0.00619],[25,2.5,[5,0.109,[39,0.177,0.00138,-0.000579],-0.00899],[24,0.417,0.00878,[8,0.408,0.000662,0.0059]]],[12,0.386,[23,0.912,[18,0.84,0.000953,0.00837],[20,0.9,-0.00747,0.000959]],[12,0.459,[1,0.714,-0.00109,-0.00742],[26,0.856,-0.00335,0.000965]]],[14,0.498,[15,0.458,[30,0.94,-0.00427,0.000791],[6,0.0979,0.000817,0.0101]],[23,0.852,[1,0.781,-0.000736,-0.00731],[3,1.21,-0.0012,0.00147]]],[18,0.972,[17,0.923,[15,0.894,0.000137,-0.00523],[35,0.275,0.0011,-0.0126]],0.00619],[27,0.981,[24,0.918,[1,0.821,0.000274,-0.00685],[33,0.121,0.00472,-0.0034]],[38,1.37,[33,0.19,0.000185,0.00463],0.00684]],[41,0.5,[0,0.491,[38,0.879,0.00302,0.000625],[17,0.417,0.0085,-0.00148]],[40,0.0782,0.00627,[23,0.916,-0.000244,-0.00365]]],[27,0.421,[17,0.758,0.00659,0.00155],[5,0.00288,[0,-0.0443,-0.00221,0.00233],[20,0.927,-0.000779,0.00193]]],[41,0.5,[0,0.905,[5,0.0437,0.0017,-0.0017],[6,0.00435,-0.00732,-0.0011]],[18,0.954,[24,0.968,-0.00116,-0.00809],0.00654]],[24,0.982,[23,0.952,[3,1.57,0.000549,-0.00184],[36,0.025,0.00393,0.000298]],[38,0.861,-0.0155,-0.00087]],[23,0.673,[0,-0.0427,-0.0118,[3,1.83,-0.00286,0.00324]],[26,0.595,0.00866,[12,0.679,0.000128,0.00281]]],[41,0.5,[40,0.0948,[40,0.0824,0.000514,-0.00822],[6,0.985,0.00128,-0.00355]],[17,0.953,[17,0.939,-0.001,-0.00987],0.00462]],[14,0.489,[15,0.458,[30,0.937,-0.00443,0.00221],[8,0.284,0.00652,0.0017]],[24,0.418,0.00724,[30,0.982,-0.000195,-0.00336]]],[18,0.959,[5,0.00365,[8,0.71,0.00217,-0.00385],[35,0.925,-0.00104,0.00109]],[24,0.726,0.00107,0.00668]],[6,0.784,[17,0.417,0.00657,[30,0.515,0.00168,-0.000413]],[14,0.7,[6,0.954,-0.0018,0.00271],[5,0.00577,-0.00111,-0.0046]]],[35,0.925,[17,0.794,[24,0.428,0.00641,-0.000147],[12,0.677,-0.003,0.00161]],[29,0.868,-0.00321,[11,0.76,0.00193,-0.00379]]]]};
  const runTrees = (base, trees, f) => { let v = base; for (const t of trees) { let n = t; while (Array.isArray(n)) n = f[n[0]] <= n[1] ? n[2] : n[3]; v += n; } return v; };
  function shapeType(v) {
    const z = TYPEM.types.map((c, i) => Math.exp(runTrees(TYPEM.base[i], TYPEM.trees[i], v))), sum = z.reduce((a, b) => a + b, 0), i = z.indexOf(Math.max(...z));
    return { type: TYPEM.types[i], sure: z[i] / sum };
  }
  // doll units for the whole width of the cut-out f (from analyze with its picture)
  const wornWidth = (f, cat) => f && f.shape ? Math.exp(runTrees(SIZEM.base, SIZEM.trees, [...f.shape, cat === 'tops' ? 1 : 0, cat === 'dresses' ? 1 : 0])) : 0;
  const FW = [2.2, 1.6, .6, 1.2, 1.2, 1, 1.4, 1, 1, .6, .6];
  function nearestType(v, examples) {
    if (!v || !examples || !examples.length) return null;
    let best = null, bd = Infinity;
    for (const ex of examples) {
      if (!ex || !Array.isArray(ex.v) || ex.v.length !== v.length) continue;
      let d = 0; for (let i = 0; i < v.length; i++) d += FW[i] * (v[i] - ex.v[i]) ** 2;
      if (d < bd) { bd = d; best = ex.c; }
    }
    return bd < .05 ? best : null;
  }
  const NAME_HINTS = [
    [/sneaker|\bboots?\b(?![- ]?cut)|booties?|\bheels?\b|loafer|sandal|trainers?\b|\bpumps?\b|shoes?\b|\bmules?\b|slipper|clogs?\b|slingback|mary ?janes?|\bflats\b|ballerinas?|espadrille|\boxfords?\b|chaussures?|bottes?\b|bottines?|souliers?/, 'shoes'],
    [/\bsocks?\b|tights|stocking|warmers?\b|pantyhose|chaussettes?|collants?/, 'socks'],
    [/dress(?:es)?\b(?! ?(?:shirt|pant|shoe|sock))|gown|romper|jumpsuit|playsuit|overalls?\b|dungarees|swimsuit|one[- ]piece|\brobe\b|combinaison|\b(?:midi|maxi|mini)\b(?! ?(?:skirt|jupe|bag|short|tote))/, 'dresses'],
    [/jeans?\b(?! ?jacket)|jeggings?|pants?\b|trousers?|skirts?\b|\bshorts\b|leggings?|cargos?\b|joggers?|chinos?|culottes?|\bskorts?\b|sweatpants?|capris?\b|bloomers?|bottoms?\b|\bjupes?\b|pantalons?/, 'bottoms'],
    [/jacket|coats?\b|coatigan|blazer|cardigan(?: sweater)?|\bcardi\b|hoodie(?: sweatshirt)?|puffer(?: vest)?|parka|bomber|trench|anorak|kimono|shacket|\bgilet|windbreaker|poncho|\bcape\b|manteau|\bveste\b|blouson/, 'jackets'],
    [/\bhats?\b|\bcaps?\b(?!-)|beanie|\bberets?\b|bucket|headbands?|tiara|fedora|headscarf|chapeau|casquette|\btuque|\btoque/, 'hats'],
    [/glasses|\bshades\b|sunnies|lunettes/, 'glasses'],
    [/\bbags?\b|handbag|purse|\btotes?\b|clutch|crossbody|baguette|backpack|satchel|\bhobo\b|\bsacs?\b|shopper|minaudi/, 'bags'],
    [/\brings?\b|engagement|solitaire|signet/, 'rings'],
    [/necklaces?|earrings?|bracelets?|bangles?|jewel|chains?\b|pendant|choker|anklet|\bhoops\b|hair ?(?:clip|pin|bow|tie|slide)|claw clip|barrette|scrunchie|brooch|collier|boucles? d/, 'jewelry'],
    [/\bwig\b|hairstyle|\bhair\b(?! ?(?:clip|pin|bow|tie|slide|band))/, 'hair'],
    [/lipstick|lip ?gloss|eyeshadow|blush\b|eyeliner|makeup|palette/, 'makeup'],
    [/\btops?\b(?! ?handle)|\btees?\b|shirts?\b(?! ?(?:dress|jacket))|blouses?|\bcamis?\b|camisole|tanks?\b|sweaters?\b|\bcrop\b|body ?suit|corset|bustier|\bvests?\b|polos?\b|jersey|pullover|jumpers?\b|turtleneck|tunic|henley|bralette|sweatshirt|button[- ]?(?:down|up)|\bknit\b|crewneck|half[- ]zip|quarter[- ]zip|chemise|chandail|\bpull\b|\bhaut\b|\bcol roul/, 'tops'],
  ].map(([re, c]) => [new RegExp(re.source, 'gi'), c]);
  // what a name says the piece is: the last word for a kind of clothing counts ("bootcut jeans", "shirt dress"),
  // before any "with…", "in…" or colour after a dash
  function wordType(name) {
    const nm = ' ' + String(name || '').replace(/\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i, '').replace(/[_-]+/g, m => m === '-' ? '-' : ' ') + ' ';
    const last = t => { let c = null, at = -1; for (const [re, k] of NAME_HINTS) for (const m of t.matchAll(re)) { const e = m.index + m[0].length; if (e > at) { at = e; c = k; } } return c; };
    const head = nm.split(/\s(?:with|in|and|by|for|avec|en)\s|\s[-–—|/·:]\s|,|\(/i)[0];
    return last(head) || last(nm);
  }
  // Best guess at what a cut-out is: a hint in the file name wins, otherwise its shape decides.
  // `learned` holds shapes the player has typed by hand; a close match to one of those wins over the rules.
  // piece: it was taken off someone, so it can't be the whole person
  function guess(f, name = '', learned = null, piece = false) {
    const said = wordType(name); if (said) return said;
    if (!f) return 'tops';
    const known = nearestType(features(f), learned);
    if (known && !(piece && known === 'model')) return known;
    const by = f.shape ? shapeType(f.shape) : null;
    // a person: tall, with some skin showing (a beige or pink dress is all "skin", or plainly dress-shaped)
    if (!piece && f.a > 2 && f.skin > .12 && f.skin < .62 && !(by && by.type === 'dresses' && by.sure > .7)) return 'model';
    if (by) return by.type;
    if (f.pair) return f.pieceA > 2.4 ? 'socks' : 'shoes';
    if (f.a < .6 && f.fill < .4) return 'glasses';
    if (f.split >= .5 && f.a > .7) return 'bottoms';
    const top = f.widthAt(.04), mid = f.widthAt(.5), bot = f.widthAt(.94);
    const lowMax = Math.max(f.widthAt(.6), f.widthAt(.7), f.widthAt(.8), f.widthAt(.9));
    // narrow on top, widest low down: a hat if it sits centred, a shoe seen from the side if it leans
    if (f.a < 1.05 && f.a > .22 && top < lowMax * .45) return f.lean > .1 ? 'shoes' : 'hats';
    if (f.a > 1.55) return 'dresses';
    if (f.a < 1.4 && top > bot * .45 && bot > mid * 1.08 && f.runsAt(.3).length === 1) return 'bottoms';
    if (f.a > .9 && f.runsAt(.75).length >= 3) return 'jackets';
    return 'tops';
  }
  // a head and neck on top: much narrower there than just below, with skin or hair
  function onPerson(f) { if (!f) return false; const top = f.widthAt(.05) / f.W; return f.a > 1.5 && top < .42 && f.widthAt(.24) / f.W > top * 1.25 && f.skin > .05; }
  // the piece's main colour: the most saturated quarter of its pixels (for makeup photos)
  function dominant(img, mask) {
    const d = img.data, N = mask.length, st = Math.max(1, Math.round(N / 40000)), px = [];
    for (let p = 0; p < N; p += st) {
      if (mask[p] < 128) continue;
      const i = p * 4, r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      px.push([mx ? (mx - mn) / mx : 0, r, g, b, mx]);
    }
    if (!px.length) return null;
    px.sort((a, b) => b[0] - a[0]);
    let use = px.slice(0, Math.max(1, Math.round(px.length * .25))).filter(q => q[4] > 40);
    if (!use.length) use = px;
    let R = 0, G = 0, B = 0;
    for (const q of use) { R += q[1]; G += q[2]; B += q[3]; }
    return '#' + [R, G, B].map(v => Math.round(v / use.length).toString(16).padStart(2, '0')).join('');
  }

  /* ---------- the inside back of a garment ----------
     A top, dress or coat photographed empty shows the inside of its back through the neck opening
     (label, lining, the back of the collar). Worn, all of that is behind the neck. This traces the front
     edge of the opening: the strongest edge that starts on the garment's top outline on both sides and
     meets in the middle (or, on an open coat, runs down to the hem). Everything above it is the back.
     Returns {poly: [[u, v]…] in parts of the picture's width and height, conf 0–1} or null.
     o: k [min, max] where it may start and v [min, max] how deep it may reach (both in parts of the
     garment's shoulder half-width), open: true for a coat that hangs open, pts: a rough line to follow
     ([[u, v]…], left to right). */
  // learned from about 240 hand-checked garments: small decision trees, [feature, limit, yes, no] or a number
  const RANK = {"base":0.3271,"trees":[[4,0.1316,[7,0.5558,[23,-0.01343,0.0035,-0.0098],[14,0.8434,0.018,0.0008]],[16,0.115,[23,0.1978,-0.012,-0.0229],[0,0.3821,0.0163,-0.0116]]],[22,-0.5,[16,0.13,[13,0.7197,-0.0202,-0.0091],[6,0.4636,-0.0061,0.0385]],[18,0.1443,[17,0.439,0.0162,0.0031],[6,0.3606,-0.0027,0.0105]]],[23,0.1734,[0,0.4906,[13,0.6126,0.0144,-0.015],[3,0.245,-0.0097,0.002]],[16,0.15,[10,0.01854,-0.0144,-0.0208],[19,0.01441,-0.0027,-0.0181]]],[22,-0.5,[16,0.13,[1,0.4749,-0.0188,-0.0149],[0,0.4729,0.0256,-0.0058]],[18,0.09275,[11,0.06596,0.0207,0.0046],[23,-0.03897,0.005,-0.0069]]],[22,-0.5,[23,-0.05351,[11,0.07509,0.0191,-0.017],[2,0.3909,-0.0169,-0.0125]],[2,0.1755,[2,0.0889,-0.0206,-0.0069],[18,0.1237,0.0137,0.0008]]],[22,-0.5,[16,0.13,[19,-0.1025,-0.0011,-0.0162],[0,0.4253,0.0334,-0.0045]],[0,0.4889,[13,0.62,0.0142,-0.0192],[18,0.1561,0.0065,-0.0046]]],[16,0.265,[18,0.09327,[22,-0.5,-0.0146,0.0097],[23,-0.06979,0.002,-0.0129]],[0,0.4453,[2,1.196,0.0227,-0.0117],[13,0.5129,0.0064,-0.0095]]],[22,-0.5,[16,0.1567,[5,0.2897,-0.0153,-0.0129],[18,0.06639,0.0191,-0.0043]],[0,0.5457,[11,0.06678,0.0136,0.002],[2,0.1745,-0.0146,0.0001]]],[23,0.1734,[2,0.2053,[2,0.1661,-0.0122,-0.0029],[7,0.5375,0.0018,0.0122]],[16,0.2517,[23,0.218,-0.0077,-0.0156],[16,0.2733,0.0188,-0.0101]]],[23,0.1734,[16,0.125,[2,0.3112,-0.0068,0.0034],[13,0.5032,0.0095,-0.0071]],[18,0.2078,[16,0.15,-0.0124,0.0024],[11,0.03873,-0.0104,-0.0162]]],[22,0.5,[16,0.2617,[18,0.1926,-0.0023,-0.0112],[23,-0.009644,0.0127,-0.0016]],[6,0.2788,[0,0.506,0.0139,0.0001],[3,0.2049,-0.0094,0.0195]]],[23,0.01954,[13,0.5105,[6,0.2652,0.0012,0.0125],[18,0.442,-0.0182,-0.0023]],[16,0.4883,[18,0.2039,-0.0032,-0.0129],[10,0.04319,0.0235,-0.002]]],[23,0.1734,[0,0.5002,[14,0.8697,0.0139,-0.002],[18,0.1134,0.0052,-0.004]],[10,0.09488,[17,0.6723,-0.0082,0.0118],[16,0.1367,-0.0111,-0.0177]]],[23,0.05532,[3,0.2053,[17,0.7537,-0.004,-0.012],[13,0.5301,0.0079,-0.0105]],[18,0.2112,[6,0.5066,-0.001,0.0197],[14,1.073,-0.0113,0.0085]]],[22,-0.5,[23,-0.05351,[4,-0.08421,-0.0068,0.0186],[23,0.1522,-0.0125,-0.0066]],[7,0.3158,[16,0.09667,-0.0098,0.0005],[18,0.348,0.0069,-0.0034]]],[23,-0.03897,[4,-0.1085,[23,-0.2574,-0.0223,-0.0028],[3,0.2739,-0.0008,0.0122]],[0,0.3804,[18,0.1999,0.0131,-0.0057],[11,0.0894,-0.0029,-0.0101]]],[0,0.4659,[13,0.6184,[22,-0.5,-0.0045,0.01],[10,0.04541,-0.0036,-0.0176]],[22,0.5,[18,0.1907,0.0006,-0.0076],[2,0.2955,-0.0083,0.0069]]],[23,-0.03897,[4,-0.1085,[12,1.011,-0.0022,-0.0182],[3,0.2483,-0.0021,0.0123]],[22,0.5,[11,0.089,-0.0026,-0.0111],[7,0.6107,-0.0002,0.0172]]],[16,0.265,[6,0.2683,[16,0.125,-0.0065,0.0004],[18,0.09275,0.0134,-0.002]],[11,0.08105,[19,0.1142,0.0113,-0.0115],[0,0.4506,0.0108,-0.006]]],[0,0.4758,[23,0.0693,[14,0.8442,0.0152,-0.0016],[16,0.2517,-0.008,0.0075]],[18,0.1134,[2,0.2904,-0.0062,0.007],[23,-0.06979,-0.0002,-0.0065]]],[16,0.265,[11,0.1721,[22,0.5,-0.0047,0.0043],[21,0.1414,-0.0092,-0.0167]],[2,1.197,[11,0.0835,0.0102,0.0006],[6,0.2537,-0.0149,-0.0044]]],[16,0.125,[23,-0.03987,[2,0.2932,-0.004,0.0049],[9,0.4918,-0.006,0.0213]],[11,0.04151,[8,0.1192,0.0129,-0.013],[2,1.187,0.0022,-0.0111]]],[23,-0.03897,[4,-0.1085,[5,0.5849,-0.0064,0.0023],[17,0.475,0.011,-0.0024]],[22,0.5,[18,0.2201,0.0008,-0.0088],[8,-0.01016,0.0128,-0.0051]]],[16,0.265,[6,0.261,[8,-0.009822,-0.0031,-0.0073],[18,0.09275,0.0115,-0.0016]],[2,1.257,[7,0.4718,0.0023,0.0099],[14,0.8528,-0.005,-0.0157]]],[11,0.08342,[8,-0.04337,[19,-0.1432,-0.0142,0.0125],[6,0.4863,-0.0009,0.0158]],[3,1.202,[22,0.5,-0.0052,0.0012],[23,0.04603,-0.0167,-0.0051]]],[23,0.01954,[0,0.508,[14,0.9024,0.0112,-0.0038],[4,-0.1414,-0.0065,0.0014]],[18,0.2112,[19,-0.0006221,0.0058,-0.003],[23,0.1079,-0.012,-0.0058]]],[16,0.265,[6,0.3678,[23,-0.06979,0.0001,-0.0055],[14,0.8257,0.0097,-0.0041]],[11,0.04169,[8,0.1188,0.012,-0.0143],[13,0.5032,0.003,-0.0092]]],[16,0.09667,[6,0.2933,[17,0.866,-0.0041,-0.0117],[3,0.5049,-0.0024,0.0088]],[2,1.197,[11,0.04169,0.0096,0.0013],[17,0.09,-0.0101,-0.0001]]],[18,0.08751,[11,0.06634,[9,0.01839,-0.0031,0.0133],[13,0.488,0.0022,-0.0126]],[2,0.3095,[8,0.03338,-0.0032,-0.0097],[22,0.5,-0.0023,0.0053]]],[18,0.09275,[13,0.6219,[11,0.08226,0.009,-0.0017],[23,0.1595,-0.0198,-0.0112]],[22,0.5,[0,0.3637,0.0054,-0.0038],[2,0.3112,-0.006,0.0059]]],[23,-0.2574,[3,0.1711,-0.0174,-0.0219],[13,0.6119,[7,0.3158,-0.0029,0.0023],[18,0.4294,-0.0112,0.0023]]],[2,0.1661,[5,0.7986,[2,0.07264,-0.0124,-0.0072],[8,-0.08368,-0.0126,0.0085]],[11,0.06675,[8,-0.04304,0.0106,0.0012],[9,0.07377,-0.0065,-0.0003]]],[7,0.3151,[19,0.06281,[21,0.06967,0.0041,-0.0037],[19,0.07249,-0.0139,-0.0068]],[2,1.456,[16,0.2633,-0.0002,0.0062],[7,0.548,-0.0072,-0.0164]]],[23,0.218,[0,0.5906,[11,0.03506,0.0084,0.001],[23,-0.2534,-0.0164,-0.0014]],[10,0.1278,[16,0.2517,-0.0067,0.0025],[7,0.5501,-0.0091,-0.0169]]],[23,-0.06979,[14,0.8908,[10,0.02212,-0.0079,0.0062],[22,0.5,-0.0007,-0.0092]],[11,0.1993,[16,0.4767,-0.0028,0.0037],[11,0.2708,-0.0144,-0.0056]]],[2,0.1753,[2,0.1026,[7,0.5617,-0.0074,-0.0153],[23,-0.2424,0.0117,-0.005]],[13,0.6119,[6,0.5726,0.0008,0.0143],[23,-0.04771,-0.0146,-0.0074]]],[18,0.3425,[16,0.125,[2,0.4475,-0.004,0.0024],[2,0.8902,0.0067,-0.0011]],[13,0.3542,[22,-0.5,-0.004,-0.0123],[23,-0.2574,-0.0169,-0.0012]]],[23,-0.2574,[3,0.1689,-0.0137,[4,-0.2164,-0.0172,-0.0212]],[11,0.06675,[2,0.3092,-0.0024,0.0041],[13,0.4897,-0.0007,-0.0067]]],[23,-0.06979,[4,-0.08027,[12,1.03,-0.0015,-0.0145],[2,0.2932,-0.0003,0.011]],[18,0.2287,[23,-0.06906,-0.0254,0.0009],[12,1.595,-0.0062,0.0058]]],[11,0.04248,[10,0.04667,[12,1.085,-0.0017,0.0096],[19,0.1034,0.0095,-0.0117]],[0,0.4659,[23,-0.2006,0.0131,-0.0007],[23,-0.2466,-0.0151,-0.0028]]],[7,0.3157,[17,0.9153,[8,0.071,-0.0014,-0.0094],[5,0.5033,-0.0064,-0.0159]],[23,0.218,[4,-0.1283,-0.0037,0.0035],[21,0.223,-0.0007,-0.0072]]],[13,0.5289,[2,0.445,[9,0.3213,-0.0011,-0.0081],[7,0.3441,-0.002,0.005]],[23,0.04094,[2,0.6438,-0.0008,-0.0123],[17,0.15,-0.0042,0.0195]]],[11,0.04166,[6,0.4909,[10,0.04522,-0.0017,0.0068],[10,0.02432,0.0266,0.0079]],[1,0.1813,[18,0.2589,-0.0199,-0.0081],[13,0.7034,-0.0011,-0.0124]]],[16,0.265,[19,-0.009788,[6,0.09936,-0.0089,0.0023],[3,0.4828,-0.0054,-0.0013]],[8,0.1309,[2,1.257,0.0045,-0.0072],[17,0.09667,-0.0124,-0.0014]]],[23,-0.2574,[3,0.2265,-0.0124,-0.0168],[11,0.0892,[16,0.2867,-0.0005,0.0047],[23,-0.06922,-0.0,-0.005]]],[18,0.06107,[11,0.1602,[13,0.4815,0.0083,-0.0013],[10,0.1562,-0.0157,-0.0026]],[13,0.2215,[23,-0.03814,-0.019,-0.0077],[19,-0.2556,-0.0128,-0.0003]]],[23,-0.06979,[13,0.3793,[23,-0.2574,-0.0156,0.0064],[23,-0.1295,-0.0028,0.0081]],[18,0.2021,[19,-0.01153,0.0048,-0.0017],[13,0.4067,-0.0058,-0.0009]]],[1,0.497,[2,0.1753,[23,-0.2424,0.0085,-0.0048],[8,-0.04361,0.0045,-0.0001]],[18,0.1246,[4,0.3209,0.0059,-0.0106],[12,1.011,-0.0051,-0.0116]]],[11,0.04143,[23,0.03922,[10,0.05729,0.0018,0.0122],[12,1.097,-0.0039,0.0083]],[0,0.4598,[10,0.2055,0.0002,0.015],[5,0.4602,-0.0011,-0.0048]]],[18,0.1561,[11,0.2047,[3,1.483,0.0037,-0.0085],[15,0.2051,-0.0047,-0.0146]],[8,-0.04311,[1,0.4945,0.0035,-0.0082],[5,0.5216,-0.0037,0.0008]]],[11,0.08889,[8,-0.03712,[19,-0.1717,-0.0182,0.007],[18,0.05219,0.0061,-0.0012]],[22,0.5,[10,0.2495,-0.0045,0.0058],[10,0.08996,-0.0055,0.0039]]],[14,0.8347,[7,0.7421,[2,0.3095,-0.0032,0.0018],[1,0.4932,0.0124,-0.0067]],[2,1.186,[12,1.431,-0.0018,0.0054],[21,0.5112,-0.0102,-0.0021]]],[23,-0.06979,[4,-0.05498,[23,-0.213,0.0015,-0.0037],[3,0.2048,-0.0029,0.0093]],[16,0.4883,[9,0.4918,-0.0029,0.0171],[10,0.0709,0.0091,-0.0011]]],[13,0.7018,[16,0.125,[6,0.3138,-0.0027,0.0025],[18,0.3457,0.0038,-0.0031]],[19,-0.04988,-0.0024,[7,0.4343,-0.0066,-0.0131]]],[2,0.09241,[7,0.5465,[22,0.5,-0.0019,-0.0102],[21,0.5827,-0.0112,-0.0192]],[18,0.1966,[11,0.06634,0.0043,-0.0012],[23,-0.01303,0.001,-0.0042]]],[23,-0.2574,[3,0.2987,-0.01,-0.0152],[23,-0.06979,[4,-0.1085,-0.0016,0.0052],[23,-0.06906,-0.0218,-0.0008]]],[13,0.217,[18,0.0613,0.0029,[10,0.03515,-0.0026,-0.0123]],[17,0.6437,[8,0.1152,0.0014,-0.0083],[16,0.29,-0.0061,0.002]]],[13,0.6184,[0,0.4906,[2,0.4439,0.0,0.0068],[15,0.2346,0.0002,-0.0035]],[22,-0.5,[18,0.2477,-0.0049,0.0053],[19,0.003424,-0.0122,0.0001]]],[0,0.7965,[14,0.8348,[2,0.445,-0.0007,0.0037],[19,-0.274,-0.0158,-0.0013]],[4,0.02703,[11,0.06761,-0.0104,-0.0006],[9,0.07887,0.0033,-0.005]]],[7,0.3082,[21,0.07675,[5,0.2226,0.0047,-0.0123],[2,1.016,-0.0025,-0.0092]],[15,0.2073,[11,0.01818,0.0103,0.0019],[23,0.01954,0.0015,-0.0035]]]]};
  const rank = f => runTrees(RANK.base, RANK.trees, f);
  function neckBack(img, mask, o = {}) {
    const w0 = img.width, h0 = img.height, d = img.data;
    let bx0 = w0, bx1 = -1, by0 = h0, by1 = -1;
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) if (mask[y * w0 + x] > 127) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
    if (bw < 24 || bh < 24) return null;
    // work on a small copy, 200 cells across the garment
    const st = bw / 200, W = 204, H = Math.min(o.open || o.pts ? 640 : 300, Math.ceil(bh / st) + 4), N = W * H;
    const C = [new Float32Array(N), new Float32Array(N), new Float32Array(N)], m = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const xa = bx0 + (x - 2) * st, ya = by0 + (y - 2) * st, n = Math.max(1, Math.min(4, Math.round(st)));
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const xx = Math.floor(xa + (i + .5) * st / n), yy = Math.floor(ya + (j + .5) * st / n);
        if (xx < 0 || yy < 0 || xx >= w0 || yy >= h0) continue;
        const p = yy * w0 + xx, al = mask[p]; if (al < 40) continue;
        r += d[p * 4] * al; g += d[p * 4 + 1] * al; b += d[p * 4 + 2] * al; a += al;
      }
      const q = y * W + x; if (a > 0) { C[0][q] = r / a; C[1][q] = g / a; C[2][q] = b / a; } m[q] = a > 110 * n * n ? 1 : 0;
    }
    const blur = (c, s) => {   // inside the garment only
      const R = Math.ceil(s * 2), K = Array.from({ length: R + 1 }, (_, i) => Math.exp(-i * i / (2 * s * s))), t = new Float32Array(N), u = new Float32Array(N);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (!m[p]) continue; let v = 0, z = 0; for (let i = -R; i <= R; i++) { const xx = x + i; if (xx < 0 || xx >= W || !m[p + i]) continue; const k = K[Math.abs(i)]; v += c[p + i] * k; z += k; } t[p] = v / z; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (!m[p]) continue; let v = 0, z = 0; for (let i = -R; i <= R; i++) { const yy = y + i; if (yy < 0 || yy >= H || !m[p + i * W]) continue; const k = K[Math.abs(i)]; v += t[p + i * W] * k; z += k; } u[p] = v / z; }
      return u;
    };
    const mag = s => {
      const e = new Float32Array(N);
      for (const c0 of C) { const c = blur(c0, s); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (!m[p]) continue; const at = q => m[q] ? c[q] : c[p], gx = at(p + 1) - at(p - 1), gy = at(p + W) - at(p - W); e[p] += gx * gx + gy * gy; } }
      for (let i = 0; i < N; i++) e[i] = Math.sqrt(e[i]); return e;
    };
    const e1 = mag(1), e2 = mag(2.2);
    // the middle line: halfway between the sides, over the upper half
    const mids = [], hws = []; let top = H;
    for (let y = 0; y < Math.min(H, 150); y++) { let l = -1, r = -1; for (let x = 0; x < W; x++) if (m[y * W + x]) { if (l < 0) l = x; r = x; } if (l >= 0) { if (top === H) top = y; mids.push((l + r) / 2); if (y > top + 14 && y < top + 44) hws.push((r - l) / 2); } }
    mids.sort((a, b) => a - b);
    const xc = o.xc != null ? 2 + (o.xc * w0 - bx0) / st : mids[mids.length >> 1], hs = hws.length ? Math.max(...hws) : 60;
    const K = Math.min(Math.floor(xc) - 1, W - 2 - Math.ceil(xc)), at = (k, y, sg) => y * W + Math.round(xc + sg * k);
    const roof = sg => { const t = new Int32Array(K + 1).fill(H); for (let k = 0; k <= K; k++) for (let y = 0; y < H; y++) if (m[at(k, y, sg)]) { t[k] = y; break; } return t; };
    const TL = roof(-1), TR = roof(1);
    const region = []; for (let k = 0; k < hs * .8; k++) for (let y = 0; y < Math.min(H, top + hs * 1.6); y++) for (const sg of [-1, 1]) { const p = at(k, y, sg); if (m[p]) region.push(p); }
    const pct = (e, q) => { const a = region.map(p => e[p]).sort((x, y) => x - y); return a[Math.floor(a.length * q)] || 1; };
    const n1 = pct(e1, .93) + 2, n2 = pct(e2, .93) + 1.5;
    const labels = [], E = new Float32Array(N); for (let i = 0; i < N; i++) E[i] = m[i] ? .5 * Math.min(1, e1[i] / n1) + .5 * Math.min(1, e2[i] / n2) : 0;
    // a sewn-in label, size tag or button is not an edge of the opening: small compact blobs near the middle are ignored
    {
      const B = C.map(c => blur(c, 6)), F = C.map(c => blur(c, .8)), odd = new Uint8Array(N), seen = new Uint8Array(N), lum = q => .3 * F[0][q] + .59 * F[1][q] + .11 * F[2][q];
      const xa = Math.max(1, Math.round(xc - hs * .42)), xb = Math.min(W - 2, Math.round(xc + hs * .42)), yb = Math.min(H - 2, Math.round(top + hs * 1.7));
      for (let y = top; y < yb; y++) for (let x = xa; x < xb; x++) { const q = y * W + x; if (m[q]) { let v = 0; for (let c = 0; c < 3; c++) v += (F[c][q] - B[c][q]) ** 2; odd[q] = v > 26 * 26 * 1.5 ? (lum(q) > .3 * B[0][q] + .59 * B[1][q] + .11 * B[2][q] ? 1 : 2) : 0; } }
      for (let y = top; y < yb; y++) for (let x = xa; x < xb; x++) {
        const q0 = y * W + x; if (!odd[q0] || seen[q0]) continue;
        const kind = odd[q0], st_ = [q0]; seen[q0] = 1; let x0 = x, x1 = x, y0 = y, y1 = y, n = 0;
        while (st_.length) { const q = st_.pop(), qx = q % W, qy = (q - qx) / W; n++; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy; for (const j of [q - 1, q + 1, q - W, q + W]) if (odd[j] === kind && !seen[j]) { seen[j] = 1; st_.push(j); } }
        const ww = x1 - x0 + 1, hh = y1 - y0 + 1; if (ww < 3 || hh < 3 || ww > 34 || hh > 26 || n < ww * hh * .58 || x0 <= xa || x1 >= xb - 1) continue;
        labels.push([(x0 + x1) / 2, (y0 + y1) / 2, ww * hh, kind]);
        for (let yy = Math.max(0, y0 - 3); yy <= Math.min(H - 1, y1 + 3); yy++) for (let xx = x0 - 3; xx <= x1 + 3; xx++) if (xx >= 0 && xx < W) E[yy * W + xx] = Math.min(E[yy * W + xx], .12);
      }
      // the inside lies in its own shadow: an edge that gets lighter going away from the opening counts more
      const G = blur(C[1], 1.6), oy = top + 2;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (!m[q] || !m[q + 1] || !m[q - 1] || !m[q + W] || !m[q - W]) continue; const out = (G[q + 1] - G[q - 1]) * (x - xc) + (G[q + W] - G[q - W]) * (y - oy); if (out < 0) E[q] *= .74; }
    }
    // cheapest path over the half plane k (steps from the middle) × y
    const KW = K + 1, DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DL = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
    function solve(ok, edge, starts) {
      const D = new Float64Array(KW * H).fill(1e9), Ln = new Float32Array(KW * H), P = new Int32Array(KW * H).fill(-1), Q = [];
      const push = (c, i) => { let j = Q.length; Q.push([c, i]); while (j > 0) { const p = (j - 1) >> 1; if (Q[p][0] <= Q[j][0]) break; [Q[p], Q[j]] = [Q[j], Q[p]]; j = p; } };
      const pop = () => { const r = Q[0], l = Q.pop(); if (Q.length) { Q[0] = l; let j = 0; for (;;) { let s = j, a = 2 * j + 1, b = a + 1; if (a < Q.length && Q[a][0] < Q[s][0]) s = a; if (b < Q.length && Q[b][0] < Q[s][0]) s = b; if (s === j) break; [Q[s], Q[j]] = [Q[j], Q[s]]; j = s; } } return r; };
      for (const [k, y, c] of starts) { const i = y * KW + k; if (c < D[i]) { D[i] = c; push(c, i); } }
      while (Q.length) {
        const [c, i] = pop(); if (c > D[i]) continue; const k = i % KW, y = (i - k) / KW;
        for (let n = 0; n < 8; n++) { const kk = k + DX[n], yy = y + DY[n]; if (kk < 0 || kk > K || yy < 0 || yy >= H || !ok(kk, yy)) continue; const j = yy * KW + kk, v = c + DL[n] * (1.04 - edge(kk, yy)); if (v < D[j]) { D[j] = v; Ln[j] = Ln[i] + DL[n]; P[j] = i; push(v, j); } }
      }
      return { D, Ln, back: i => { const r = []; while (i >= 0) { r.push([i % KW, Math.floor(i / KW)]); i = P[i]; } return r.reverse(); } };
    }
    const both = (k, y) => m[at(k, y, -1)] && m[at(k, y, 1)];
    if (o.pts) {   // follow a given line: its two halves, in cells
      const P = o.pts.map(([u, v]) => [2 + (u * w0 - bx0) / st, 2 + (v * h0 - by0) / st]);
      const dense = []; for (let i = 0; i + 1 < P.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]))); for (let j = 0; j < n; j++) dense.push([P[i][0] + (P[i + 1][0] - P[i][0]) * j / n, P[i][1] + (P[i + 1][1] - P[i][1]) * j / n]); } dense.push(P[P.length - 1]);
      return finish(follow(dense, o.r || 4), 1);
    }
    // Many possible lines are drawn (from different starting points, to different depths), each is measured,
    // and the one that most looks like a neckline by RANK (learned from hand-checked garments) is taken.
    const T0 = Math.max(TL[0], TR[0]); if (T0 >= H) return null;
    const es = (k, y) => { const a = E[at(k, y, -1)], b = E[at(k, y, 1)]; return .5 * Math.min(a, b) + .25 * (a + b); };
    const lid = (k, y) => y > Math.max(TL[k], TR[k]) + Math.max(0, 4 - k * .12), ok = (k, y) => both(k, y) && lid(k, y);
    const roofAt = k => (TL[k] + TR[k]) / 2, kMax = Math.min(K, Math.round(hs * .75)); let peak = 0; for (let k = Math.round(hs * .12); k <= kMax; k++) if (roofAt(k) < roofAt(peak || Math.round(hs * .12))) peak = k;
    const Cf = C.map(c => blur(c, 1.2)), sum = [0, 0, 0]; let cnt = 0; for (let i = 0; i < N; i += 3) if (m[i]) { cnt++; for (let c = 0; c < 3; c++) sum[c] += Cf[c][i]; }
    const lumAt = q => .3 * Cf[0][q] + .59 * Cf[1][q] + .11 * Cf[2][q], lumAll = (.3 * sum[0] + .59 * sum[1] + .11 * sum[2]) / Math.max(1, cnt);
    const cands = [], bands = [[.12, .2], [.18, .27], [.25, .34], [.32, .42], [.4, .51], [.49, .62]], deep = [[.07, .2], [.17, .32], [.29, .46], [.43, .65], [.62, .9], [.87, 1.2], [1.17, 1.6]];
    for (const [ka, kb] of bands) {
      const st0 = []; for (let k = Math.max(2, Math.round(ka * hs)); k <= Math.min(K, kb * hs); k++) { const y = Math.max(TL[k], TR[k]); if (y < H - 4 && Math.abs(TL[k] - TR[k]) < 12) st0.push([k, y, 0]); }
      if (!st0.length) continue;
      const S = solve(ok, es, st0);
      for (const [va, vb] of deep) {
        let bi = -1, bs = 1e9; for (let y = Math.round(T0 + va * hs); y <= Math.min(H - 3, T0 + vb * hs); y++) { const i = y * KW; if (!both(0, y) || S.D[i] > 1e8 || S.Ln[i] < 4) continue; const c = S.D[i] / S.Ln[i]; if (c < bs) { bs = c; bi = i; } }
        if (bi < 0) continue;
        const P = S.back(bi), f = measure(P, bs); if (f) cands.push({ P, f, score: RANK ? rank(f) : -bs });
      }
    }
    if (!cands.length) return null;
    const lineOf = P => [...P.map(([k, y]) => [xc - k, y]), ...P.slice().reverse().map(([k, y]) => [xc + k, y])];
    if (o.all) return cands.map(c => ({ f: c.f, ...finish(follow(lineOf(c.P), 5), 0) }));
    const best = cands.reduce((a, c) => c.score > a.score ? c : a);
    return finish(follow(lineOf(best.P), 5), Math.max(0, Math.min(1, best.score)));

    // what a line looks like: how clear the edge is, its shape, and how the cloth differs on its two sides
    function measure(P, s) {
      const n = P.length; if (n < 6) return null;
      const [k0] = P[0], [, y1] = P[n - 1], ev = P.map(([k, y]) => es(k, y)), so = [...ev].sort((a, b) => a - b), low = ev.slice(Math.floor(n * .66)), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
      const I = [0, 0, 0], O = [0, 0, 0]; let ni = 0, no = 0, li = 0, li2 = 0, lo = 0, lo2 = 0, turn = 0, kb = 0, half = 0;
      const yh = (roofAt(k0) + y1) / 2; let ymax = 0;
      for (let i = 0; i < n; i++) {
        const [k, y] = P[i], a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;   // points away from the opening
        kb = Math.max(kb, k); ymax = Math.max(ymax, y); if (y <= yh) half = Math.max(half, k);
        if (i > 5) { const c = P[i - 3], d = P[Math.max(0, i - 6)]; const v = Math.abs(Math.atan2(y - c[1], k - c[0]) - Math.atan2(c[1] - d[1], c[0] - d[0])); turn += Math.min(v, 2 * Math.PI - v); }
        for (const t of [2.5, 4, 6]) for (const sg of [-1, 1]) for (const io of [1, -1]) {
          const kk = Math.round(k + nx * t * io), yy = Math.round(y + ny * t * io); if (Math.abs(kk) > K || yy < 0 || yy >= H) continue;
          const q = yy * W + Math.round(xc + sg * kk); if (!m[q]) continue; const u = lumAt(q);
          if (io > 0) { no++; lo += u; lo2 += u * u; for (let c = 0; c < 3; c++) O[c] += Cf[c][q]; } else { ni++; li += u; li2 += u * u; for (let c = 0; c < 3; c++) I[c] += Cf[c][q]; }
        }
      }
      if (ni < 8 || no < 8) return null;
      li /= ni; lo /= no; const dv = Math.hypot(...I.map((v, c) => v / ni - O[c] / no)) / 255, top0 = Math.min(TL[k0], TR[k0]);
      let lin = 0, lout = 0; for (const [lx, ly, a, kd] of labels) { if (a < 26) continue; const k = Math.abs(lx - xc); if (k > hs * .3 || ly > T0 + hs * 1.6) continue; let y = 0; for (const p of P) if (Math.abs(p[0] - k) < 1.6) y = Math.max(y, p[1]); if (ly < y) lin += a / 300; else lout += a / 300 * (kd === 1 ? 1 : .6); }
      return [s, k0 / hs, (y1 - T0) / hs, (y1 - top0) / hs, (T0 - top0) / hs, avg(low), so[Math.floor(n * .2)], so[n >> 1], (li - lo) / 255, dv, Math.sqrt(Math.max(0, li2 / ni - li * li)) / 255, Math.sqrt(Math.max(0, lo2 / no - lo * lo)) / 255,
        half / Math.max(1, k0), kb / hs, P.length / Math.max(4, y1 - top0 + k0), turn / n, Math.min(2, lin), Math.min(2, lout), Math.abs(k0 - peak) / hs, (li - lumAll) / 255, (ymax - y1) / hs, ev[n - 1], o.cat === 'jackets' ? 1 : o.cat === 'dresses' ? -1 : 0, (T0 - roofAt(Math.min(K, Math.round(hs * .5)))) / hs];
    }
    // the strongest edge within r cells of a line, from end to end
    function follow(P, r) {
      const n = P.length, B = 2 * r + 1; let D = new Float32Array(B).fill(0); const Bk = [], pos = [];
      for (let i = 0; i < n; i++) {
        const a = P[Math.max(0, i - 4)], b = P[Math.min(n - 1, i + 4)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, row = [], nd = new Float32Array(B), bk = new Int8Array(B);
        for (let j = 0; j < B; j++) {
          const t = j - r, x = P[i][0] + nx * t, y = P[i][1] + ny * t, xi = Math.round(x), yi = Math.round(y), in_ = xi >= 0 && yi >= 0 && xi < W && yi < H && m[yi * W + xi];
          row.push([x, y]); let bj = j, v = D[j];
          if (j && D[j - 1] + .25 < v) { v = D[j - 1] + .25; bj = j - 1; } if (j < B - 1 && D[j + 1] + .25 < v) { v = D[j + 1] + .25; bj = j + 1; }
          nd[j] = v + (in_ ? 1.02 - E[yi * W + xi] : .9) + .05 * Math.abs(t) / r; bk[j] = bj;
        }
        D = nd; Bk.push(bk); pos.push(row);
      }
      let j = D.indexOf(Math.min(...D)); const out = [];
      for (let i = n - 1; i >= 0; i--) { out.push(pos[i][j]); j = Bk[i][j]; }
      out.reverse();
      return out.map((p, i) => { if (!i || i === n - 1) return p; let x = 0, y = 0, z = 0; for (let q = -2; q <= 2; q++) { const c = out[i + q]; if (!c) continue; const k = 3 - Math.abs(q); x += c[0] * k; y += c[1] * k; z += k; } return [x / z, y / z]; });
    }
    function finish(P, conf) {
      const uv = simplifyLine(easeLine(P), .22).map(([x, y]) => [(bx0 + (x - 2) * st) / w0, (by0 + (y - 2) * st) / h0].map(v => Math.round(v * 1e4) / 1e4));
      const a = uv[0], b = uv[uv.length - 1], up = -.02;
      return { poly: [...uv, [b[0], up], [a[0], up]], conf };
    }
  }
  /* The body's own side edges on a top or jacket (without the sleeves), from the bust down to where each
     side's hem is: {L: [[u, v]…], R: […]} in parts of the picture. Trousers and skirts worn under it are
     hidden outside these lines. sl: the sleeves' inner edges when known, in the same parts. */
  function sides(mask, w, h, sl) {
    const mids = []; for (let y = Math.round(h * .1); y < h * .6; y += Math.max(1, h / 60 | 0)) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (mask[y * w + x] > 127) { if (l < 0) l = x; r = x; } if (l >= 0) mids.push((l + r) / 2); }
    if (mids.length < 8) return null;
    mids.sort((a, b) => a - b); const xc = Math.round(mids[mids.length >> 1]), out = {}, st = h / 80;
    const lim = (P, v) => { if (!P || v < P[0][1] || v > P[P.length - 1][1]) return null; let i = 0; while (i < P.length - 2 && v > P[i + 1][1]) i++; const a = P[i], b = P[i + 1]; return a[0] + (b[0] - a[0]) * (v - a[1]) / Math.max(1e-6, b[1] - a[1]); };
    for (const [k, sg] of [['L', -1], ['R', 1]]) {
      const E = [];
      for (let y = h * .34; y < h; y += st) {
        const row = Math.round(y) * w; let x = xc, n = 0;
        while (n < w * .22 && x > 0 && x < w - 1 && mask[row + x] <= 127) { x += sg; n++; }
        if (!(mask[row + x] > 127)) break;
        const s = lim(sl && sl[k], y / h), end = s == null ? -1 : s * w;
        while (x > 0 && x < w - 1 && mask[row + x + sg] > 127 && (end < 0 || (end - x) * sg > 0)) x += sg;
        const e = Math.abs(x - xc) / w; if (E.length && E[E.length - 1][0] - e > .028) { let q = 0; for (let yy = y; yy < h && mask[Math.round(yy) * w + xc] > 127; yy += st) q += st; if (q < h * .17) break; E.length = 0; }   // (a short sleeve ends here; the body goes on)
        E.push([e, y / h]);
      }
      if (E.length > 5) out[k] = E.filter((q, i) => i % 2 === 0 || i === E.length - 1).map(([e, v]) => [Math.round((xc / w + sg * e) * 1e3) / 1e3, Math.round(v * 1e3) / 1e3]);
    }
    return out.L || out.R ? out : null;
  }
  /* Takes the wobble out of a traced line (in cells): averaged along its length, except close to real
     corners (the point of a V, the notch of a collar) and at its ends, which stay where they are. */
  function easeLine(P, amount = 1) {
    const Q = [P[0]]; let left = .5;   // evenly spaced points, half a cell apart
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left;
      for (; t <= L; t += .5) Q.push([a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]);
      left = t - L;
    }
    const n = Q.length; if (n < 24) return P;
    const turn = Q.map((q, i) => { const a = Q[Math.max(0, i - 14)], b = Q[Math.min(n - 1, i + 14)]; if (i < 8 || i > n - 9) return 0; const u = Math.atan2(q[1] - a[1], q[0] - a[0]), v = Math.atan2(b[1] - q[1], b[0] - q[0]); let d = Math.abs(u - v); if (d > Math.PI) d = 2 * Math.PI - d; return d; });
    const near = new Float32Array(n).fill(1e3);
    near[0] = near[n - 1] = 0;
    turn.forEach((t, i) => { if (t > .95 && t >= Math.max(...turn.slice(Math.max(0, i - 10), i + 11))) near[i] = 0; });
    for (let i = 1; i < n; i++) near[i] = Math.min(near[i], near[i - 1] + 1);
    for (let i = n - 2; i >= 0; i--) near[i] = Math.min(near[i], near[i + 1] + 1);
    return Q.map((q, i) => {
      const s = Math.min(9 * amount, near[i] * .45); if (s < .4) return q;
      let x = 0, y = 0, z = 0; const R = Math.min(Math.ceil(2 * s), i, n - 1 - i);
      for (let j = -R; j <= R; j++) { const k = Math.exp(-j * j / (2 * s * s)); x += Q[i + j][0] * k; y += Q[i + j][1] * k; z += k; }
      return [x / z, y / z];
    });
  }
  function simplifyLine(P, tol) {
    if (P.length < 3) return P;
    const a = P[0], b = P[P.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let w = -1, wd = tol;
    for (let i = 1; i < P.length - 1; i++) { const e = L < .01 ? Math.hypot(P[i][0] - a[0], P[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - P[i][1]) - (a[0] - P[i][0]) * (b[1] - a[1])) / L; if (e > wd) { wd = e; w = i; } }
    return w < 0 ? [a, b] : [...simplifyLine(P.slice(0, w + 1), tol).slice(0, -1), ...simplifyLine(P.slice(w), tol)];
  }

  /* ---------- the touch-up editor ---------- */
  /* ---------- the parts that go behind the body, as a painted area and as outlines ---------- */
  // outlines (in parts of the picture) to an area
  function fillPolys(polys, w, h) {
    const out = new Uint8Array(w * h); if (!polys || !polys.length) return out;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
    for (const P of polys) { x.beginPath(); P.forEach(([u, v], i) => i ? x.lineTo(u * w, v * h) : x.moveTo(u * w, v * h)); x.closePath(); x.fill(); }
    const a = x.getImageData(0, 0, w, h).data; for (let p = 0; p < out.length; p++) if (a[p * 4 + 3] > 127) out[p] = 1;
    return out;
  }
  // an area to outlines. Where it meets the edge of the piece it is carried a little past it, so no sliver of the front is left there.
  function tracePolys(area, mask, w, h) {
    const st = Math.max(1, Math.max(w, h) / 420), pad = 4, W = Math.ceil(w / st) + pad * 2, H = Math.ceil(h / st) + pad * 2, N = W * H, a = new Uint8Array(N), m = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const xx = Math.floor((x - pad + .5) * st), yy = Math.floor((y - pad + .5) * st); if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const p = yy * w + xx; m[y * W + x] = mask[p] > 60 ? 1 : 0; a[y * W + x] = area[p] && mask[p] > 60 ? 1 : 0; }
    let b = a; for (let k = 0; k < 3; k++) { const c = b.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (!b[p] && !m[p] && (b[p - 1] || b[p + 1] || b[p - W] || b[p + W])) c[p] = 1; } b = c; }
    const seen = new Uint8Array(N), out = [], on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && b[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!b[y * W + x] || seen[y * W + x]) continue;
      const q = [y * W + x]; seen[q[0]] = 1; for (let i = 0; i < q.length; i++) { const X = q[i] % W, Y = q[i] / W | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (on(X + dx, Y + dy) && !seen[(Y + dy) * W + X + dx]) { seen[(Y + dy) * W + X + dx] = 1; q.push((Y + dy) * W + X + dx); } }
      if (q.length < 14) continue;
      const own = new Uint8Array(N); for (const p of q) own[p] = 1; const is = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && own[Y * W + X];
      // walk round the outside, keeping the area on the right
      let cx = x, cy = y, dir = 0; const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], P = [];
      do {
        P.push([cx, cy]);
        const [fx, fy] = D[dir], fl = dir === 0 ? [cx, cy - 1] : dir === 1 ? [cx, cy] : dir === 2 ? [cx - 1, cy] : [cx - 1, cy - 1], fr = dir === 0 ? [cx, cy] : dir === 1 ? [cx - 1, cy] : dir === 2 ? [cx - 1, cy - 1] : [cx, cy - 1];
        if (is(...fl)) dir = (dir + 3) % 4; else if (!is(...fr)) dir = (dir + 1) % 4; else { cx += fx; cy += fy; }
      } while (!(cx === x && cy === y && dir === 0) && P.length < N);
      const L = P.filter((p, i) => !i || p[0] !== P[i - 1][0] || p[1] !== P[i - 1][1]), n = L.length, S = L.map((_, i) => { let X = 0, Y = 0, z = 0; for (let k = -3; k <= 3; k++) { const c = L[(i + k + n) % n], t = 4 - Math.abs(k); X += c[0] * t; Y += c[1] * t; z += t; } return [X / z, Y / z]; });
      const half = n >> 1, R = [...simplifyLine(S.slice(0, half + 1), .35), ...simplifyLine([...S.slice(half), S[0]], .35).slice(1, -1)];
      out.push(R.map(([X, Y]) => [(X - pad) * st / w, (Y - pad) * st / h].map(v => Math.round(v * 1e4) / 1e4)));
    }
    return out.sort((A, B) => B.length - A.length).slice(0, 24);
  }
  // outlines on a photo, moved onto the cropped cut-out made from it
  const cropPolys = (polys, c) => (polys || []).map(P => P.map(([u, v]) => [(u - c.x) / c.w, (v - c.y) / c.h].map(q => Math.round(q * 1e4) / 1e4))).filter(P => P.some(p => p[0] > 0 && p[0] < 1 && p[1] > 0 && p[1] < 1));

  /* back: outlines of what goes behind the body, or null when the piece has no such parts (shoes, bags…);
     cat: what the piece is; start: 'back' opens on that side, 'loop' with the Lasso in hand; only: hides the cut-out side;
     find(photo, img, loop, note): the smart way to find the piece in a loop (see Smart.inside), when there is one;
     find.ahead(photo, mask): lets it start on the photo before the loop is drawn */
  function openEditor(src0, mask0, { tol = 30, back: back0 = null, cat = '', start = 'cut', only = false, find = null } = {}) {
    return new Promise(resolve => {
      const ov = document.getElementById('editor');
      let src = src0, w = src.width, h = src.height, img = getData(src), out = null;
      let mask = new Uint8ClampedArray(mask0), undo = [], tool = start === 'back' ? 'neck' : start === 'loop' ? 'lasso' : 'magic', brush = 26, tolerance = tol;
      let side = back0 && start === 'back' ? 'back' : 'cut', back = back0 ? fillPolys(back0, w, h) : null, backTouched = false, cutTouched = false, looped = false, busy = false, shut = false;
      const TOOLS = [['magic', 'Erase area'], ['keep', 'Keep area'], ['lasso', 'Lasso'], ['erase', 'Erase'], ['restore', 'Restore']];
      const BTOOLS = [['neck', 'Trace neckline'], ['loop', 'Loop'], ['tuck', 'Paint'], ['untuck', 'Unpaint']], BFIXES = [['find', 'Find it for me'], ['none', 'Nothing behind']];
      const FIXES = [['auto', 'Auto cut'], ['main', 'Main piece'], ['holes', 'Fill holes'], ['smooth', 'Smooth edge'], ['grow', 'Grow'], ['shrink', 'Shrink'], ['rotate', 'Rotate'], ['all', 'Keep all']];
      ov.innerHTML = `
        <div class="ed-head">
          <button class="btn ghost" data-a="cancel" type="button">Cancel</button>
          <div class="ed-title">${only ? 'GOES BEHIND' : 'TOUCH UP'}</div>
          <button class="btn pink" data-a="done" type="button">Done</button>
        </div>
        ${back && !only ? `<div class="seg ed-side" role="group" aria-label="What to edit"><button type="button" data-side="cut">Cut-out</button><button type="button" data-side="back">Goes behind</button></div>` : ''}
        <div class="ed-stage checker" id="edStage"><div class="ed-wrap" id="edWrap"><canvas id="edCanvas"></canvas><canvas id="edLasso"></canvas></div></div>
        <div class="ed-hint" id="edHint"></div>
        <div class="ed-tools" id="edTools"></div>`;
      ov.hidden = false;
      const cv = ov.querySelector('#edCanvas'), lc = ov.querySelector('#edLasso'), wrap = ov.querySelector('#edWrap'), stage = ov.querySelector('#edStage');
      const ctx = cv.getContext('2d'), lctx = lc.getContext('2d');
      const hints = {
        magic: 'Tap the background to erase everything that colour around it. Pinch or scroll to zoom.',
        keep: 'Tap part of the piece that went missing to bring back everything that colour around it.',
        lasso: find ? 'Draw a loop around the piece, close to its edges. It’s picked out of the loop, even when someone is wearing it.' : 'Draw a loop around the piece with your finger. Everything outside it goes, and the background inside it is cut away too.',
        erase: 'Paint over anything that should go. Pinch or scroll to zoom.',
        restore: 'Paint to bring back parts of the photo. Faded areas are what you removed.',
        neck: 'Draw along the front neckline or collar, from one shoulder to the other. Everything above it goes behind the neck. Pink shows what’s behind.',
        loop: 'Draw a loop around a part that belongs behind the body: lining, a label, the back of a collar or hood.',
        tuck: 'Paint what goes behind the body. Pinch or scroll to zoom.',
        untuck: 'Paint what should stay in front.',
      };
      const say = t => { ov.querySelector('#edHint').textContent = t; }, hint = () => say(hints[tool]);
      function tools() {
        const cut = side === 'cut';
        ov.querySelector('#edTools').innerHTML = `
          <div class="seg ed-seg" role="group" aria-label="Tool">${(cut ? TOOLS : BTOOLS).map(([k, l]) => `<button type="button" data-t="${k}" class="${k === tool ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="ed-sliders">
            <label class="slider"><span>Brush</span><input id="edBrush" type="range" min="6" max="90" value="${brush}"></label>
            ${cut ? `<label class="slider"><span>Match</span><input id="edTol" type="range" min="6" max="80" value="${tolerance}"></label>` : ''}
          </div>
          <div class="ed-fixes" role="group" aria-label="Quick fixes"><button class="btn" type="button" data-a="undo">Undo</button>${(cut ? FIXES : BFIXES).map(([k, l]) => `<button type="button" class="chip" data-f="${k}">${l}</button>`).join('')}</div>`;
        ov.querySelectorAll('[data-side]').forEach(b => { b.classList.toggle('on', b.dataset.side === side); b.setAttribute('aria-pressed', b.dataset.side === side); });
        hint();
      }
      function draw(x0 = 0, y0 = 0, x1 = w, y1 = h) {
        if (!out) return;   // still opening
        x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1));
        const d = img.data, o = out.data, ghost = tool === 'restore' || tool === 'keep' ? 70 : tool === 'lasso' && !looped ? 110 : 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const p = y * w + x, i = p * 4;
          o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2];
          o[i + 3] = (mask[p] || ghost) * d[i + 3] / 255;
          if (side === 'back' && back[p] && mask[p]) { const t = (x + y) % 22 < 7 ? .74 : .52; o[i] += (255 - o[i]) * t; o[i + 1] += (62 - o[i + 1]) * t; o[i + 2] += (165 - o[i + 2]) * t; }
        }
        ctx.putImageData(out, 0, 0, x0, y0, x1 - x0, y1 - y0);
      }
      let view = { s: 1, tx: 0, ty: 0 };
      function layout() {
        const r = stage.getBoundingClientRect();
        const sc = Math.min(r.width / w, r.height / h);
        for (const c of [cv, lc]) { c.style.width = (w * sc) + 'px'; c.style.height = (h * sc) + 'px'; }
        wrap.style.left = ((r.width - w * sc) / 2) + 'px'; wrap.style.top = ((r.height - h * sc) / 2) + 'px';
        applyView();
      }
      function setup() {
        cv.width = lc.width = w; cv.height = lc.height = h;
        out = ctx.createImageData(w, h);
        draw(); layout(); zoomTo(); ahead();
      }
      const ahead = () => { if (find && find.ahead && tool === 'lasso') find.ahead(src, mask); };   // a head start, while the loop is being drawn
      // the neck is small on a full-length photo, so "Goes behind" starts zoomed in on the top of the piece
      function zoomTo() {
        view = { s: 1, tx: 0, ty: 0 };
        if (side === 'back') {
          let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (mask[y * w + x] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const r = stage.getBoundingClientRect(), k = cv.offsetWidth / w, wl = parseFloat(wrap.style.left) || 0, wt = parseFloat(wrap.style.top) || 0, s = Math.max(1, Math.min(4, Math.min(r.height / ((y1 - y0) * k * .46), r.width / ((x1 - x0) * k * .62))));
          if (x1 > x0 && s > 1.05) view = { s, tx: r.width / 2 - wl - (x0 + x1) / 2 * k * s, ty: 14 - wt - y0 * k * s };
        }
        applyView();
      }
      stage.addEventListener('wheel', e => {
        e.preventDefault(); const r = stage.getBoundingClientRect(), ox = e.clientX - r.left - (parseFloat(wrap.style.left) || 0), oy = e.clientY - r.top - (parseFloat(wrap.style.top) || 0), s = Math.max(1, Math.min(8, view.s * Math.exp(-e.deltaY * .002)));
        view = s === 1 ? { s: 1, tx: 0, ty: 0 } : { s, tx: ox - (ox - view.tx) * s / view.s, ty: oy - (oy - view.ty) * s / view.s }; applyView();
      }, { passive: false });
      const applyView = () => { wrap.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`; };
      const toImg = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / r.width * w, (cy - r.top) / r.height * h, w / r.width]; };
      const pushUndo = () => { undo.push(side === 'back' ? { back: back.slice() } : { mask: mask.slice(), looped }); if (undo.length > 20) undo.shift(); };
      const popUndo = () => { const u = undo.pop(); if (u && u.mask) { mask = u.mask; looped = u.looped; } if (u && u.back) back = u.back; return !!u; };

      function stamp(x, y, rad, val, box) {
        const r2 = rad * rad, xa = Math.max(0, Math.floor(x - rad)), xb = Math.min(w - 1, Math.ceil(x + rad)), ya = Math.max(0, Math.floor(y - rad)), yb = Math.min(h - 1, Math.ceil(y + rad));
        for (let yy = ya; yy <= yb; yy++) for (let xx = xa; xx <= xb; xx++) { const dx = xx - x, dy = yy - y; if (dx * dx + dy * dy <= r2) { if (side === 'back') back[yy * w + xx] = val ? 1 : 0; else mask[yy * w + xx] = val; } }
        box[0] = Math.min(box[0], xa); box[1] = Math.min(box[1], ya); box[2] = Math.max(box[2], xb + 1); box[3] = Math.max(box[3], yb + 1);
      }
      let lasso = null;
      function drawLasso() {
        lctx.clearRect(0, 0, w, h);
        if (!lasso || lasso.length < 2) return;
        const k = toImg(0, 0)[2] / view.s;
        lctx.beginPath(); lasso.forEach((p, i) => i ? lctx.lineTo(p[0], p[1]) : lctx.moveTo(p[0], p[1]));
        lctx.lineJoin = 'round'; lctx.lineCap = 'round';
        lctx.strokeStyle = '#2b0e47'; lctx.lineWidth = 5 * k; lctx.stroke();
        lctx.strokeStyle = '#ffe45c'; lctx.lineWidth = 2.5 * k; lctx.setLineDash([8 * k, 6 * k]); lctx.stroke(); lctx.setLineDash([]);
      }
      // cut out afresh inside the loop. false: nothing to go on, the loop is dropped
      async function applyLasso(L) {
        if (!L || L.length < 3) return false;
        const N = w * h, inside = fillPolys([L.map(([x, y]) => [x / w, y / h])], w, h);
        let area = 0, before = 0, after = 0; for (let p = 0; p < N; p++) if (inside[p]) { area++; if (mask[p]) before++; }
        if (area < N * .002) return false;
        if (find) {
          busy = true; ov.classList.add('busy'); say('Finding the piece…');
          let m = null; try { m = await find(src, img, inside, n => { if (!shut) say(n.loading != null ? `Getting the piece finder (${n.mb} MB, once): ${n.loading}%` : 'Finding the piece…'); }); } catch (e) { }
          if (shut) return true;
          busy = false; ov.classList.remove('busy');
          if (m) { mask = m; looped = true; draw(); say('Not quite it? Tap Undo and draw the loop closer, or fix spots with Erase and Restore.'); return true; }
        }
        // without it: whatever the loop runs over is background, and if that leaves too little (the loop
        // crossed the piece), just clear outside the loop
        const re = recutInside(img, inside); if (re) for (let p = 0; p < N; p++) if (re[p]) after++;
        if (re && after >= before * .3) mask = re; else for (let p = 0; p < N; p++) if (!inside[p]) mask[p] = 0;
        looped = true; draw(); hint(); return true;
      }

      const line = () => tool === 'lasso' || tool === 'neck' || tool === 'loop', brushing = () => ({ erase: 0, restore: 255, tuck: 255, untuck: 0 })[tool];
      function addBack(polys) { const f = fillPolys(polys, w, h); let n = 0; for (let p = 0; p < f.length; p++) if (f[p] && mask[p] && !back[p]) { back[p] = 1; n++; } return n; }
      function applyNeck() {
        if (!lasso || lasso.length < 3) return false;
        const L = lasso.map(([x, y]) => [x / w, y / h]);
        if (tool === 'loop') return addBack([L]) > 0;
        if (L[0][0] > L[L.length - 1][0]) L.reverse();
        // the line is pulled onto the seam next to it, and a new neckline takes the place of the old one
        let r = null; try { r = neckBack(img, mask, { pts: L, r: 5 }); } catch (e) { }
        const keep = back; back = new Uint8Array(w * h);
        if (addBack([r ? r.poly : [...L, [L[L.length - 1][0], -.02], [L[0][0], -.02]]])) return true;
        back = keep; return false;
      }
      const pts = new Map();
      let mode = null, last = null, gesture = null, moved = 0, downAt = null;
      stage.addEventListener('pointerdown', e => {
        if (busy || !out) return;
        try { stage.setPointerCapture(e.pointerId); } catch (_) { }
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 1) {
          mode = 'paint'; moved = 0; downAt = [e.clientX, e.clientY];
          pushUndo();
          last = toImg(e.clientX, e.clientY);
          if (line()) { lasso = [last.slice(0, 2)]; drawLasso(); }
          else if (brushing() != null) { const box = [w, h, 0, 0]; stamp(last[0], last[1], brush / 2 * last[2], brushing(), box); draw(...box); }
        } else if (pts.size === 2) {
          if (mode === 'paint' && popUndo()) draw();
          lasso = null; drawLasso();
          mode = 'gesture';
          const [a, b] = [...pts.values()];
          gesture = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, s: view.s, tx: view.tx, ty: view.ty };
        }
      });
      stage.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (mode === 'paint') {
          moved = Math.max(moved, Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]));
          const cur = toImg(e.clientX, e.clientY);
          if (line()) { const l = lasso[lasso.length - 1]; if (Math.hypot(cur[0] - l[0], cur[1] - l[1]) > 3 * cur[2]) { lasso.push(cur.slice(0, 2)); drawLasso(); } return; }
          if (brushing() == null) return;
          const rad = brush / 2 * cur[2];
          const box = [w, h, 0, 0], dist = Math.hypot(cur[0] - last[0], cur[1] - last[1]), steps = Math.max(1, Math.ceil(dist / Math.max(1, rad / 3)));
          for (let i = 1; i <= steps; i++) stamp(last[0] + (cur[0] - last[0]) * i / steps, last[1] + (cur[1] - last[1]) * i / steps, rad, brushing(), box);
          draw(...box); last = cur;
        } else if (mode === 'gesture' && pts.size >= 2) {
          const [a, b] = [...pts.values()];
          const dd = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          const s = Math.max(1, Math.min(8, gesture.s * dd / gesture.d));
          const r = stage.getBoundingClientRect(), wl = parseFloat(wrap.style.left) || 0, wt = parseFloat(wrap.style.top) || 0;
          // keep the point under the starting midpoint under the fingers
          const ox = gesture.mx - r.left - wl, oy = gesture.my - r.top - wt;
          const ix = (ox - gesture.tx) / gesture.s, iy = (oy - gesture.ty) / gesture.s;
          view = { s, tx: mx - r.left - wl - ix * s, ty: my - r.top - wt - iy * s };
          applyView();
        }
      });
      const end = e => {
        if (!pts.has(e.pointerId)) return;
        pts.delete(e.pointerId);
        if (mode === 'paint' && e.type === 'pointerup') {
          if (side === 'back') backTouched = true; else cutTouched = true;
          if ((tool === 'magic' || tool === 'keep') && moved < 10) {
            const p = toImg(e.clientX, e.clientY);
            draw(...magic(img, mask, p[0], p[1], tolerance, tool === 'magic' ? 0 : 255));
          } else if (tool === 'lasso') {
            const L = lasso; applyLasso(L).then(ok => { if (shut) return; if (!ok && undo.length) undo.pop(); lasso = null; drawLasso(); });
          } else if (tool === 'neck' || tool === 'loop') {
            if (applyNeck()) { draw(); hint(); } else { undo.pop(); say(tool === 'neck' ? 'That line didn’t cross the piece. Start on one shoulder and finish on the other.' : 'That loop didn’t cover any of the piece. Try again around the part to tuck behind.'); }
            lasso = null; drawLasso();
          } else if (tool === 'magic' || tool === 'keep') { if (undo.length) undo.pop(); }
        } else if (mode === 'paint' && (tool === 'magic' || tool === 'keep' || line())) { if (undo.length) undo.pop(); lasso = null; drawLasso(); }
        if (pts.size === 0) mode = null;
      };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);

      ov.oninput = e => { if (e.target.id === 'edBrush') brush = +e.target.value; else if (e.target.id === 'edTol') tolerance = +e.target.value; };
      const close = val => { shut = true; ov.classList.remove('busy'); ov.hidden = true; ov.innerHTML = ''; ov.onclick = ov.oninput = null; window.removeEventListener('resize', layout); resolve(val); };
      ov.onclick = e => {
        const b = e.target.closest('button'); if (!b || !ov.contains(b)) return;
        if (busy && b.dataset.a !== 'cancel') return;
        if (b.dataset.side) { if (side === b.dataset.side) return; side = b.dataset.side; tool = side === 'back' ? 'neck' : 'magic'; tools(); draw(); return zoomTo(); }
        if (b.dataset.t) { tool = b.dataset.t; tools(); draw(); return ahead(); }
        if (b.dataset.a === 'cancel') return close(null);
        if (b.dataset.a === 'done') return close({ mask, tol: tolerance, canvas: src !== src0 ? src : null, back: back ? tracePolys(back, mask, w, h) : null, backTouched, cutTouched, looped });
        if (b.dataset.a === 'undo') { if (popUndo()) draw(); return; }
        const f = b.dataset.f; if (!f) return;
        if (f === 'find') {
          let r = null; try { r = neckBack(img, mask, { cat }); } catch (err) { }
          pushUndo(); backTouched = true; back = new Uint8Array(w * h);
          if (r && r.conf >= .25 && addBack([r.poly])) { draw(); return say(r.conf >= .5 ? 'Found it. Pink shows what goes behind the neck.' : 'This is a guess. If it’s off, trace the neckline yourself.'); }
          popUndo(); return say('No back collar or lining stood out. Trace the neckline yourself if there is one.');
        }
        if (f === 'none') { pushUndo(); backTouched = true; back = new Uint8Array(w * h); return draw(); }
        cutTouched = true;
        if (f === 'rotate') {
          const r = rotate(src, mask); if (back) { const q = rotate(src, Uint8ClampedArray.from(back, v => v ? 255 : 0)).mask; back = Uint8Array.from(q, v => v > 127 ? 1 : 0); }
          src = r.canvas; mask = r.mask; w = src.width; h = src.height; img = getData(src); undo = [];
          return setup();
        }
        pushUndo();
        if (f === 'auto') mask = autoMask(img, tolerance).mask;
        else if (f === 'main') mask = keepMain(mask, w, h);
        else if (f === 'holes') mask = fillHoles(mask, w, h);
        else if (f === 'smooth') mask = smooth(smooth(mask, w, h), w, h);
        else if (f === 'grow') mask = grow(grow(mask, w, h, 1), w, h, 1);
        else if (f === 'shrink') mask = grow(grow(mask, w, h, -1), w, h, -1);
        else if (f === 'all') mask = new Uint8ClampedArray(w * h).fill(255);
        draw();
      };
      window.addEventListener('resize', layout);
      tools();
      requestAnimationFrame(setup);
    });
  }

  // Average colour of a small square around (x,y) — for picking makeup shades from photos.
  function sample(canvas, x, y, r = 3) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, Math.round(x - r)), y0 = Math.max(0, Math.round(y - r));
    const ww = Math.min(canvas.width - x0, r * 2 + 1), hh = Math.min(canvas.height - y0, r * 2 + 1);
    const d = ctx.getImageData(x0, y0, ww, hh).data;
    let R = 0, G = 0, B = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 20) continue; R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
    if (!n) return null;
    return '#' + [R / n, G / n, B / n].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  }

  return { loadFile, getData, autoMask, refine, openings, closeGaps, render, toBlob, openEditor, sample, analyze, guess, wordType, dominant, keepMain, fillHoles, uprightAngle, turn, features, onPerson, neckBack, sides, fillPolys, tracePolys, cropPolys, wornWidth };
})();
