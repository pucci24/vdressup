/* Runs the cut-out models away from the page's own thread, so the closet stays smooth meanwhile.
   Everything it needs is in this folder; photos never leave the device. See LICENSES.md for the models. */
importScripts('ort.wasm.min.js');
const MODELS = {
  // U2-Netp: small and quick, good at finding the piece
  quick: { files: ['u2netp.bin'], bytes: 4574861, n: 320, mean: [.485, .456, .406], std: [.229, .224, .225] },
  // ORMBG: ten times bigger, sharper on chains, handles and straps (two files, joined here)
  fine: { files: ['ormbg-1.bin', 'ormbg-2.bin'], bytes: 44315205, n: 1024, mean: [0, 0, 0], std: [1, 1, 1] },
  // SlimSAM: finds one thing among others (a jacket on someone) from a few points on it and beside it.
  // The first part looks at the photo once, the second answers for any set of points.
  see: { files: ['slimsam-see.bin'], bytes: 8882165 },
  tap: { files: ['slimsam-tap.bin'], bytes: 4903810 },
};
const RUNTIME = 14848852, sessions = {};
let seen = null;   // what 'see' made of the last photo
let wasm = null;
async function fetchAll(files, tell) {
  const parts = []; let got = 0;
  for (const f of files) {
    const r = await fetch(f); if (!r.ok) throw new Error('Could not load ' + f);
    if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); parts.push(b); got += b.length; tell(got); continue; }
    const rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; tell(got); }
  }
  const out = new Uint8Array(got); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
// also: another model that will be needed right after, fetched along with this one
async function session(model, id, also) {
  if (sessions[model]) { if (also) await session(also, id); return sessions[model]; }
  const m = MODELS[model], extra = also && !sessions[also] ? MODELS[also] : null, total = m.bytes + (extra ? extra.bytes : 0) + (wasm ? 0 : RUNTIME); let base = 0, last = -1;
  const tell = got => { const pc = Math.min(99, Math.floor((base + got) / total * 100)); if (pc !== last) { last = pc; postMessage({ id, loading: pc, mb: Math.round(total / 1e6) }); } };
  if (!wasm) {
    wasm = await fetchAll(['ort-wasm-simd-threaded.wasm'], tell); base = wasm.length;
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = './'; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.logLevel = 'error';
  }
  const make = async bytes => ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const bytes = await fetchAll(m.files, tell);
  if (extra) { base += m.bytes; sessions[also] = await make(await fetchAll(extra.files, tell)); }
  return sessions[model] = await make(bytes);
}
const norm = (px, N, mean, std) => { const x = new Float32Array(N * 3); for (let i = 0; i < N; i++) if (px[i * 4 + 3]) for (let k = 0; k < 3; k++) x[k * N + i] = (px[i * 4 + k] / 255 - mean[k]) / std[k]; return x; };
async function see({ id, px }) {
  const s = await session('see', id, 'tap'), n = 1024;
  postMessage({ id, working: true });
  seen = null; seen = await s.run({ pixel_values: new ort.Tensor('float32', norm(px, n * n, [.485, .456, .406], [.229, .224, .225]), [1, 3, n, n]) });
  postMessage({ id, ok: true });
}
// points: x, y, x, y… in the 1024 square; labels: 1 on the piece, 0 beside it. Answers with three guesses of 256 × 256.
async function tap({ id, points, labels }) {
  if (!seen) throw new Error('nothing to look at');
  const s = await session('tap', id), k = labels.length;
  const o = await s.run({ ...seen, input_points: new ort.Tensor('float32', Float32Array.from(points), [1, 1, k, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(labels, BigInt), [1, 1, k]) });
  const m = o.pred_masks.data.slice(); postMessage({ id, m, sure: Array.from(o.iou_scores.data) }, [m.buffer]);
}
let line = Promise.resolve();   // one job at a time, in order: two at once would fetch the same model twice
onmessage = e => { line = line.then(() => work(e)); };
async function work(e) {
  const { id, model, px } = e.data;
  try {
    if (model === 'see') return await see(e.data);
    if (model === 'tap') return await tap(e.data);
    const s = await session(model, id), { n, mean, std } = MODELS[model], N = n * n, x = new Float32Array(N * 3);
    postMessage({ id, working: true });
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) x[k * N + i] = (px[i * 4 + k] / 255 - mean[k]) / std[k];
    const out = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, n, n]) }))[s.outputNames[0]].data;
    // the answer as see-through values 0-255
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < N; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    const a = new Uint8ClampedArray(N), k = 255 / (hi - lo || 1);
    for (let i = 0; i < N; i++) a[i] = (out[i] - lo) * k;
    postMessage({ id, a, n, peak: hi }, [a.buffer]);
  } catch (err) { postMessage({ id, err: String(err && err.message || err) }); }
}
