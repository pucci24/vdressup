/* ==========================================================================
   store.js — where the closet lives.
   cloud : inside a claude.ai artifact (db + assets), synced to the account
   local : IndexedDB in this browser (standalone / home-screen app)
   memory: storage blocked; nothing survives a reload
   ========================================================================== */
const Store = (() => {
  let mode = 'memory';
  let db = null, assets = null, uid = null, idb = null;
  const urls = new Map();       // item id -> display URL
  const pics = new Map();       // item id -> its picture, held in memory (this browser's closet only)
  const mem = { items: new Map(), looks: new Map(), state: null };
  const chains = new Map();

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9-]/g, '');
  const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg || 'timeout')), ms))]);
  function serial(key, fn) {
    const prev = chains.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    chains.set(key, next);
    return next;
  }
  const clean = o => JSON.parse(JSON.stringify(o));
  // outlines on a piece (what goes behind the body, its side edges) are lists inside lists: kept as text
  const OUTLINES = ['bk', 'sd'];
  const packed = o => { const c = clean(o); for (const k of OUTLINES) if (c[k] && typeof c[k] === 'object') c[k] = JSON.stringify(c[k]); return c; };
  const opened = o => { for (const k of OUTLINES) if (typeof o[k] === 'string') { try { o[k] = JSON.parse(o[k]); } catch (e) { delete o[k]; } } return o; };

  /* ---------- IndexedDB ---------- */
  function idbOpen() {
    return new Promise((res, rej) => {
      let r;
      try { r = indexedDB.open('dressup26', 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('items', { keyPath: 'id' });
        d.createObjectStore('looks', { keyPath: 'id' });
        d.createObjectStore('kv');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    });
  }
  function tx(store, rw, fn) {
    return new Promise((res, rej) => {
      const t = idb.transaction(store, rw ? 'readwrite' : 'readonly');
      const req = fn(t.objectStore(store));
      let out;
      if (req) req.onsuccess = () => { out = req.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Storage write was cancelled'));
    });
  }

  /* ---------- cloud refs ---------- */
  const stateRef = () => db.doc(`data/users/${uid}/state`);
  const itemsCol = () => db.doc(`data/users/${uid}/closet`).collection('items');
  const looksCol = () => db.doc(`data/users/${uid}/closet`).collection('looks');

  async function init() {
    if (window.claude && typeof window.claude.use === 'function') {
      try {
        const [d, a, u] = await withTimeout(Promise.all([claude.use('db'), claude.use('assets'), claude.use('user')]), 12000);
        const id = u ? await u.id() : null;
        if (d && a && id) { db = d; assets = a; uid = id; mode = 'cloud'; return mode; }
      } catch (e) { /* fall through to local */ }
    }
    try {
      if (!window.indexedDB) throw new Error('no idb');
      idb = await withTimeout(idbOpen(), 6000);
      mode = 'local';
      try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
    } catch (e) { mode = 'memory'; }
    return mode;
  }

  /* ---------- load everything ---------- */
  async function loadAll() {
    if (mode === 'cloud') {
      const [st, it, lk] = await withTimeout(Promise.all([stateRef().get(), itemsCol().get(), looksCol().get()]), 15000, 'Your saved closet did not answer in time.');
      const items = it.docs.map(d => opened({ id: d.id, ...clean(d.data()) }));
      for (const i of items) urls.set(i.id, '/_blob/' + i.asset);
      const looks = lk.docs.map(d => ({ id: d.id, ...clean(d.data()) }));
      return { state: st.exists ? clean(st.data()) : null, items: sortNew(items), looks: sortNew(looks) };
    }
    if (mode === 'local') {
      const [state, items, looks] = await Promise.all([
        tx('kv', false, s => s.get('state')),
        tx('items', false, s => s.getAll()),
        tx('looks', false, s => s.getAll()),
      ]);
      const out = (items || []).map(({ blob, ...meta }) => opened(meta));
      await Promise.all((items || []).map(r => r.blob && hold(r.id, r.blob)));
      return { state: state || null, items: sortNew(out), looks: sortNew(looks || []) };
    }
    return { state: mem.state, items: [...mem.items.values()], looks: [...mem.looks.values()] };
  }
  const sortNew = a => a.sort((x, y) => (y.created || 0) - (x.created || 0));

  /* ---------- items ---------- */
  async function addItem(meta, blob) {
    const id = 'u' + uuid().slice(0, 18);
    const item = { ...meta, id, created: Date.now() };
    if (mode === 'cloud') {
      const up = await assets.upload(blob, { type: blob.type || 'image/png' });
      item.asset = up.id;
      const { id: _, ...doc } = item;
      await serial(id, () => itemsCol().doc(id).set(packed(doc)));
      urls.set(id, up.url || '/_blob/' + up.id);
    } else if (mode === 'local') {
      await tx('items', true, s => s.put({ ...packed(item), blob }));
      show(id, blob);
    } else {
      mem.items.set(id, item);
      urls.set(id, URL.createObjectURL(blob));
    }
    return item;
  }
  async function updateItem(item) {
    const { id, ...doc } = item;
    if (mode === 'cloud') return serial(id, () => itemsCol().doc(id).set(packed(doc)));
    if (mode === 'local') {
      // read and written in one step, so a picture saved meanwhile (in another tab) isn't lost and a deleted piece stays deleted
      return tx('items', true, s => { const q = s.get(id); q.onsuccess = () => {
        if (!q.result) return;
        const was = q.result.blob, held = pics.get(id);
        s.put({ ...packed(item), blob: held && (!was || was.size === held.size) ? held : was });
      }; });
    }
    if (mem.items.has(id)) mem.items.set(id, clean(item));
  }
  async function replaceImage(item, blob) {
    if (mode === 'cloud') {
      const up = await assets.upload(blob, { type: blob.type || 'image/png' });
      const oldAsset = item.asset;
      item.asset = up.id;
      await updateItem(item);
      urls.set(item.id, up.url || '/_blob/' + up.id);
      if (oldAsset) assets.delete(oldAsset).catch(() => {});
      return item;
    }
    if (mode === 'local') await tx('items', true, s => s.put({ ...packed(item), blob }));
    show(item.id, blob);
    return item;
  }
  async function deleteItem(item) {
    if (mode === 'cloud') {
      await serial(item.id, () => itemsCol().doc(item.id).delete());
      if (item.asset) await assets.delete(item.asset).catch(() => {});
    } else if (mode === 'local') {
      await tx('items', true, s => s.delete(item.id));
    } else mem.items.delete(item.id);
    const u = urls.get(item.id);
    if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
    urls.delete(item.id); pics.delete(item.id);
  }
  const imageURL = id => urls.get(id) || '';
  // Safari deletes a stored picture's file as soon as its record is written again, and everything drawn from it
  // goes missing. So pictures are read into memory once, shown from there, and written back from there.
  async function hold(id, blob) {
    for (let k = 0; k < 2; k++) {
      try { const b = new Blob([await blob.arrayBuffer()], { type: blob.type || 'image/png' }); if (b.size) { show(id, b); return true; } } catch (e) { }
      await new Promise(r => setTimeout(r, 120));
      try { const again = await tx('items', false, s => s.get(id)); if (again && again.blob) blob = again.blob; } catch (e) { }
    }
    return false;
  }
  function show(id, blob) {
    const old = urls.get(id);
    pics.set(id, blob); urls.set(id, URL.createObjectURL(blob));
    if (old && old.startsWith('blob:')) URL.revokeObjectURL(old);
  }

  /* ---------- looks ---------- */
  async function addLook(look) {
    const id = 'l' + uuid().slice(0, 18);
    const rec = { ...clean(look), id, created: Date.now() };
    if (mode === 'cloud') { const { id: _, ...doc } = rec; await serial(id, () => looksCol().doc(id).set(doc)); }
    else if (mode === 'local') await tx('looks', true, s => s.put(rec));
    else mem.looks.set(id, rec);
    return rec;
  }
  async function updateLook(rec) {
    const { id, ...doc } = clean(rec);
    if (mode === 'cloud') return serial(id, () => looksCol().doc(id).set(doc));
    if (mode === 'local') return tx('looks', true, st => st.put(clean(rec)));
    mem.looks.set(id, clean(rec));
  }
  async function deleteLook(id) {
    if (mode === 'cloud') await serial(id, () => looksCol().doc(id).delete());
    else if (mode === 'local') await tx('looks', true, s => s.delete(id));
    else mem.looks.delete(id);
  }

  /* ---------- state (doll, outfit, settings) ---------- */
  async function saveState(state) {
    const s = clean(state);
    if (mode === 'cloud') return serial('state', () => stateRef().set(s));
    if (mode === 'local') return tx('kv', true, st => st.put(s, 'state'));
    mem.state = s;
  }

  /* ---------- helpers ---------- */
  async function blobFor(id) {
    const u = urls.get(id);
    if (!u) return null;
    const r = await fetch(u);
    if (!r.ok) throw new Error('Could not load a closet photo');
    return r.blob();
  }

  return {
    init, loadAll, addItem, updateItem, replaceImage, deleteItem, imageURL, addLook, updateLook, deleteLook, saveState, blobFor,
    get mode() { return mode; },
  };
})();
