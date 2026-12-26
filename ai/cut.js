/* Runs the cut-out models away from the page's own thread, so the closet stays smooth meanwhile.
   Everything it needs is in this folder; photos never leave the device. See LICENSES.md for the models. */
importScripts('ort.wasm.min.js');
const MODELS = {
  // U2-Netp: small and quick, good at finding the piece
  quick: { files: ['u2netp.bin'], bytes: 4574861, n: 320, mean: [.485, .456, .406], std: [.229, .224, .225] },
  // ORMBG: ten times bigger, sharper on chains, handles and straps (two files, joined here)
  fine: { files: ['ormbg-1.bin', 'ormbg-2.bin'], bytes: 44315205, n: 1024, mean: [0, 0, 0], std: [1, 1, 1] },
};
const RUNTIME = 14848852, sessions = {};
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
async function session(model, id) {
  if (sessions[model]) return sessions[model];
  const m = MODELS[model], total = m.bytes + (wasm ? 0 : RUNTIME); let base = 0, last = -1;
  const tell = got => { const pc = Math.min(99, Math.floor((base + got) / total * 100)); if (pc !== last) { last = pc; postMessage({ id, loading: pc, mb: Math.round(total / 1e6) }); } };
  if (!wasm) {
    wasm = await fetchAll(['ort-wasm-simd-threaded.wasm'], tell); base = wasm.length;
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = './'; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.logLevel = 'error';
  }
  const bytes = await fetchAll(m.files, tell);
  return sessions[model] = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
}
onmessage = async e => {
  const { id, model, px } = e.data;
  try {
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
};
