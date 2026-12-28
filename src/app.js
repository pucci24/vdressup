/* ==========================================================================
   app.js — UI: stage, category bar, closet drawer, fitting, import flow,
   looks, settings, backup.
   ========================================================================== */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = n => Math.round(n * 10) / 10;
  const clone = o => JSON.parse(JSON.stringify(o));
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rid = p => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // Sections, in four groups. Only one group is unfolded in the strip at a time.
  const GROUPS = [['base', 'BASE'], ['clothes', 'CLOTHES'], ['accents', 'ACCENTS'], ['glam', 'GLAM'], ['scene', 'SCENE']];
  const CATS = [
    { id: 'body', label: 'BODY', one: 'Body', g: 'base' },
    { id: 'hair', label: 'HAIR', one: 'Hair', g: 'base' },
    { id: 'bras', label: 'BRAS', one: 'Bra', g: 'base' },
    { id: 'panties', label: 'PANTIES', one: 'Panties', g: 'base' },
    { id: 'tops', label: 'TOPS', one: 'Top', g: 'clothes' },
    { id: 'bottoms', label: 'BOTTOMS', one: 'Bottoms', g: 'clothes' },
    { id: 'jackets', label: 'JACKETS', one: 'Jacket', g: 'clothes' },
    { id: 'dresses', label: 'DRESSES', one: 'Dress', g: 'clothes' },
    { id: 'shoes', label: 'SHOES', one: 'Shoes', g: 'accents' },
    { id: 'socks', label: 'SOCKS', one: 'Socks', g: 'accents' },
    { id: 'bags', label: 'BAGS', one: 'Bag', g: 'accents' },
    { id: 'glasses', label: 'GLASSES', one: 'Glasses', g: 'accents' },
    { id: 'hats', label: 'HATS', one: 'Hat', g: 'accents' },
    { id: 'jewelry', label: 'JEWELRY', one: 'Jewelry', g: 'accents' },
    { id: 'rings', label: 'RINGS', one: 'Ring', g: 'accents' },
    { id: 'eyes', label: 'EYES', one: 'Eyes', g: 'glam', mk: ['eyes', 'liner'] },
    { id: 'face', label: 'FACE', one: 'Face', g: 'glam', mk: ['cheeks'] },
    { id: 'lips', label: 'LIPS', one: 'Lips', g: 'glam', mk: ['lips'] },
    { id: 'nails', label: 'NAILS', one: 'Nails', g: 'glam', mk: ['nails', 'toes'] },
    { id: 'room', label: 'ROOM', one: 'Room', g: 'scene' },
    { id: 'closet', label: 'CLOSET', one: 'Closet', g: 'scene' },
    { id: 'backdrop', label: 'BACKDROP', one: 'Backdrop', g: 'scene' },
  ];
  const isGlam = c => !!(CATS.find(x => x.id === c) || {}).mk;
  const glamOf = t => (CATS.find(c => c.mk && c.mk.includes(t)) || { id: 'lips' }).id;
  // the window behind the closet tiles
  const CLOSETS = [['grape', 'Grape'], ['bubblegum', 'Bubblegum'], ['cherry', 'Cherry'], ['ocean', 'Ocean'], ['mint', 'Mint'], ['midnight', 'Midnight'], ['leopard', 'Leopard'], ['chrome', 'Chrome'], ['holo', 'Holo'], ['sunset', 'Sunset'], ['zebra', 'Zebra'], ['gingham', 'Gingham'], ['denim', 'Denim'], ['polka', 'Polka Dot'], ['mustard', 'Mustard'], ['velvet', 'Velvet'], ['blackvelvet', 'Black Velvet'], ['camo', 'Camo']];
  // the page behind everything
  const BACKDROPS = [['leopard', 'Leopard'], ['pinkleo', 'Pink leopard'], ['snowleo', 'Snow leopard'], ['lilacleo', 'Lilac leopard'], ['zebra', 'Zebra'], ['cow', 'Cow'], ['hearts', 'Hearts'], ['checker', 'Checkers'], ['plaid', 'Plaid'], ['gingham', 'Gingham'], ['polka', 'Polka'], ['grape', 'Grape'], ['bubblegum', 'Bubblegum'], ['cherry', 'Cherry'], ['ocean', 'Ocean'], ['mint', 'Mint'], ['mustard', 'Mustard'], ['midnight', 'Midnight'], ['chrome', 'Chrome'], ['holo', 'Holo'], ['sunset', 'Sunset'], ['denim', 'Denim'], ['velvet', 'Velvet'], ['blackvelvet', 'Black velvet'], ['camo', 'Camo']];
  // outfit slots; "hair" is a photo hairstyle worn instead of the drawn one
  const CLOTHING = ['tops', 'jackets', 'bottoms', 'dresses', 'socks', 'shoes', 'bags', 'hats', 'glasses', 'jewelry', 'rings', 'hair'];
  // kinds of photo someone can add ("model" = a full-length photo used instead of the drawn doll)
  const PHOTO_TYPES = [...CLOTHING, 'model'];
  const catInfo = id => CATS.find(c => c.id === id) || (id === 'model' ? { id: 'model', label: 'MODEL', one: 'Model' } : id === 'makeup' ? { id: 'makeup', label: 'MAKEUP', one: 'Makeup' } : id === 'search' ? { id: 'search', label: 'SEARCH', one: 'Search' } : CATS.find(c => c.id === 'tops'));
  const MK = [['eyes', 'Eyes'], ['liner', 'Liner'], ['cheeks', 'Cheeks'], ['lips', 'Lips'], ['nails', 'Nails'], ['toes', 'Toes']];
  const NAIL_LENS = [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']];
  const SUBS = [['neck', 'Neck'], ['ears', 'Ears'], ['wrist', 'Wrist'], ['hair', 'Hair']];

  const ICON = {
    hanger: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 6.4a2.4 2.4 0 1 1 3.6 2.1c-.8.5-1.2 1-1.2 2L21 16.4c1.2.8.8 2.6-.7 2.6H3.7c-1.5 0-1.9-1.8-.7-2.6L12 10.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    none: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M6.5 17.5 17.5 6.5" stroke="currentColor" stroke-width="2.6"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
    photos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m5 17 5-5 3 3 2-2 4 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="9" r="1.8" fill="currentColor"/></svg>',
    ruler: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15.5 15.5 3 21 8.5 8.5 21zM7 11.5l2 2M10 8.5l2.7 2.7M13 5.5l2 2" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>',
    star: `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${ART.starPath(20, 21, 18, 8)}" fill="currentColor"/></svg>`,
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.2 2.5 12 2.5 8.200A4.800 4.800 0 0 1 12 6.600 4.800 4.800 0 0 1 21.500 8.200C21.500 12 19 15.200 12 20.500z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.500 11V8a4.500 4.500 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.600"/><rect x="5" y="11" width="14" height="9.500" rx="2" fill="currentColor"/></svg>',
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 4 9l4 4M4.500 9H14a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    redo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 5 4 4-4 4M19.500 9H10a5 5 0 0 0 0 10h5" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    zoom: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="m15 15 5 5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5c1.3 1 1.3 6 0 7M18.6 6c2.6 2.2 2.6 9.8 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    zoomOut: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="m15 15 5 5M7 10h6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shrink: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tuck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 4 6l2 3 2-1v6h8V8l2 1 2-3-4-3c-1 1.5-5 1.5-6 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 13h12v8h-4l-2-4-2 4H6z" fill="currentColor" opacity=".9"/></svg>',
    boot: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h6v10l5 3c1.5 1 1.5 3 0 3H7z" fill="currentColor" opacity=".9"/><path d="M3 3h4M3 7h4M3 11h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".6"/></svg>',
    palette: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="7.5" cy="11" r="1.6" fill="currentColor"/><circle cx="10" cy="7" r="1.6" fill="currentColor"/><circle cx="15" cy="7" r="1.6" fill="currentColor"/></svg>',
  };

  const DEFAULT_STATE = () => ({
    v: 1,
    avatar: { body: null, skin: 2, hair: 'long', hairColor: '#3b2219', eyes: '#6b4426', base: '#f1e4ff', bra: 'auto', braColor: '#f1e4ff', panty: 'auto', pantyColor: '#f1e4ff', room: 'pink', model: 'doll', nailLen: 'medium', nailShape: 'round', pmk: { on: false, dy: 0, sx: 1, op: .8 } },
    outfit: { tops: 'b-cami-lilac', jackets: null, bottoms: 'b-flare-light', dresses: null, socks: null, shoes: 'b-sneaker-white', bags: null, hats: null, glasses: null, jewelry: ['b-hoops-gold'], rings: null, hair: null, tuck: false, shoesOver: false },
    makeup: { eyes: 'm-eyes-0', liner: 'm-liner-0', cheeks: 'm-cheeks-0', lips: 'm-lips-1', nails: null, toes: null },
    shades: [],
    // every setting needs a line here: loading keeps only the names listed
    settings: { starter: true, tour: false, closet: 'grape', backdrop: 'leopard', unit: null, sizes: null, packs: null, sound: true, shop: true, fits: null, backs: null, learn: null, faves: [], keep: [] },
  });
  // saves from before bras/panties had one "base" colour for both: carry it over
  function underColors(av, saved) {
    if (saved && saved.base && !saved.braColor) av.braColor = av.pantyColor = saved.base;
    return av;
  }
  function merge(base, over) {
    if (!over || typeof over !== 'object') return base;
    for (const k of Object.keys(base)) {
      if (!(k in over)) continue;
      const b = base[k], o = over[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && o && typeof o === 'object' && !Array.isArray(o)) base[k] = merge(b, o);
      else if (o !== undefined) base[k] = o;
    }
    return base;
  }

  let S = DEFAULT_STATE();
  let ITEMS = [];
  let LOOKS = [];
  const BUILTIN = new Map(ART.CATALOG.map(i => [i.id, i]));
  const ui = { group: undefined, lastIn: {}, cat: 'tops', mk: 'lips', btab: 'model', htab: 'style', zoom: null, fitting: null, ready: false };

  const stageEl = $('#stage'), screenEl = $('#screen'), drawerIn = $('#drawerInner'), catsEl = $('#cats');
  // Clipped frames must never scroll; the browser can still move them programmatically, which
  // leaves the drawer's tiles shifted and cut off. Snap them back if that ever happens.
  for (const el of [$('.drawer'), drawerIn, screenEl]) el.addEventListener('scroll', () => {
    const cs = getComputedStyle(el);
    if (cs.overflowX === 'hidden' && el.scrollLeft) el.scrollLeft = 0;
    if (cs.overflowY === 'hidden' && el.scrollTop) el.scrollTop = 0;
  });

  /* ---------- lookups ---------- */
  /* The brand collection: photo pieces that come with the page (pack/brands/brands.json, when there is one).
     They hang beside the starter rack, grouped by style, and are never copied into the player's own closet.
     A fit the player changes is kept in settings.fits. */
  let SHOP = [], SHOP_STYLES = [];
  const SHOPBY = new Map();
  const shopOn = () => SHOP.length > 0 && S.settings.shop !== false;
  const shopRack = cat => shopOn() ? SHOP.filter(i => i.cat === cat) : [];
  const imageURL = id => { const s = SHOPBY.get(id); return s ? s.src : Store.imageURL(id); };
  // The closet's tiles use small copies. The full picture is fetched as a finger or the mouse reaches a tile;
  // if a piece is on the doll before it is here, the small one stands in for that moment.
  const sharp = new Set(), coming = new Set();
  const SMALL_TILES = true;   // (build.js turns this off for the claude.ai page, which can't hold that many files)
  const tileURL = id => { const s = SHOPBY.get(id); return s ? s.small || s.src : Store.imageURL(id); };
  function sharpen(it) {
    if (!it || !it.small || sharp.has(it.id) || coming.has(it.id)) return;
    coming.add(it.id); const i = new Image();
    i.onload = () => { coming.delete(it.id); sharp.add(it.id); for (const n of $$('image', stageEl)) if (n.getAttribute('href') === it.small) n.setAttribute('href', it.src); };
    i.onerror = () => coming.delete(it.id);
    i.src = it.src;
  }
  const wornURL = it => { if (!it.small || sharp.has(it.id)) return imageURL(it.id); sharpen(it); return it.small; };
  const itemById = id => ITEMS.find(i => i.id === id) || SHOPBY.get(id) || BUILTIN.get(id) || null;
  const fullName = it => it.brand ? `${it.name} · ${it.brand}` : it.name;
  const allShades = t => [...ART.MAKEUP.filter(m => m.type === t), ...S.shades.filter(s => s.type === t)];
  const shadeById = id => ART.MAKEUP.find(m => m.id === id) || S.shades.find(s => s.id === id) || null;
  const idsWorn = (cat, outfit = S.outfit) => { const v = outfit[cat]; return Array.isArray(v) ? v : (v ? [v] : []); };
  const isWorn = id => S.avatar.model === id || CLOTHING.some(c => idsWorn(c).includes(id));
  const modelItem = (av = S.avatar) => (av && av.model && av.model !== 'doll' && ITEMS.find(i => i.id === av.model && i.cat === 'model')) || null;
  function unwear(id) {
    for (const c of CLOTHING) { if (Array.isArray(S.outfit[c])) S.outfit[c] = S.outfit[c].filter(x => x !== id); else if (S.outfit[c] === id) S.outfit[c] = null; }
    if (S.avatar.model === id) S.avatar.model = 'doll';
  }
  const isFave = id => S.settings.faves.includes(id), isKept = id => S.settings.keep.includes(id) && isWorn(id);
  const flip = (list, id) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
  const HEART = '<i class="fave" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.6A5 5 0 0 1 22 8c0 4-3 7.5-10 13z"/></svg></i>';
  function toggleFave(id) {
    const it = itemById(id); if (!it) return;
    S.settings.faves = flip(S.settings.faves, id);
    const on = isFave(id); sfx(on ? 'sparkle' : 'off');
    $$('[data-wear]', drawerIn).filter(t => t.dataset.wear === id).forEach(t => { const c = t.closest('.cell'), h = $('.fave', c); if (on && !h) c.insertAdjacentHTML('beforeend', HEART); else if (!on && h) h.remove(); });
    scheduleSave();
    return on;
  }
  // One item in the closet strip: a square tile with its name underneath.
  const cell = (inner, name, extra = '') => `<div class="cell">${inner}${extra}<span class="tname">${esc(name)}</span></div>`;
  const editBtn = i => `<button type="button" class="tile-edit" data-edit="${i.id}" aria-label="Edit ${esc(i.name)}">${ICON.pencil}</button>`;
  const photoTile = (i, on, attr = 'data-wear') => cell(`<button type="button" class="tile photo${on ? ' on' : ''}" ${attr}="${i.id}" aria-label="${esc(fullName(i))}" aria-pressed="${on}">${tileURL(i.id) ? `<img src="${esc(tileURL(i.id))}" alt="" loading="lazy" decoding="async" draggable="false">` : `<span class="ic">${ICON.photos}</span>`}</button>`, i.name, editBtn(i) + (isFave(i.id) ? HEART : ''));
  const iconTile = (attrs, icon, name, on = false, cls = 'add') => cell(`<button type="button" class="tile ${cls}${on ? ' on' : ''}" ${attrs} aria-label="${esc(name)}"${cls === 'none' ? ` aria-pressed="${on}"` : ''}><span class="ic">${icon}</span></button>`, name);
  const svgTile = (attrs, vb, svg, name, on, cls = '', extra = '') => cell(`<button type="button" class="tile${cls ? ' ' + cls : ''}${on ? ' on' : ''}" ${attrs} aria-label="${esc(name)}" aria-pressed="${on}"><svg viewBox="${vb}" aria-hidden="true">${svg}</svg></button>`, name, extra);
  const swatchTile = (key, name, c, v) => { const on = String(S.avatar[key]) === String(v); return cell(`<button type="button" class="tile swatch-tile${on ? ' on' : ''}" data-av="${key}" data-v="${esc(v)}" aria-label="${esc(name)}" aria-pressed="${on}"><span class="swdot" style="--c:${c}"></span></button>`, name); };
  const groupLabel = t => `<div class="grid-label">${t}</div>`;
  const note = html => `<p class="grid-note">${html}</p>`;
  const dhead = (title, right = '') => `<div class="dhead"><span class="px dtitle">${title}</span>${right}</div>`;
  function wornList(outfit = S.outfit) {
    const out = [];
    for (const cat of CLOTHING) for (const id of idsWorn(cat, outfit)) {
      const it = itemById(id);
      if (it) out.push({ item: it, url: it.builtin ? '' : wornURL(it) });
    }
    return out;
  }
  const pmkOf = av => av && av.pmk && av.pmk.on ? av.pmk : null;   // makeup over a photo model's face
  function makeupObj(mk = S.makeup) { const o = {}; for (const [t] of MK) o[t] = mk && mk[t] ? shadeById(mk[t]) : null; return o; }
  const pool = cat => [...ITEMS.filter(i => i.cat === cat), ...shopRack(cat), ...(S.settings.starter ? ART.CATALOG.filter(i => i.cat === cat) : [])];

  /* ---------- default placement for photo pieces (doll coordinates) ---------- */
  function defaultFit(cat, sub, iw, ih) {
    const a = ih / Math.max(1, iw);
    const byW = (w, cx, top) => ({ cx, cy: top + w * a / 2, w, h: w * a });
    const byH = (h, cx, top) => ({ cx, cy: top + h / 2, w: h / a, h });
    let r;
    switch (cat) {
      case 'tops': r = byH(205, 200, 205); if (r.w > 310) r = byW(310, 200, 205); if (r.w < 170) r = byW(170, 200, 205); break;
      case 'jackets': r = byH(265, 200, 198); if (r.w > 340) r = byW(340, 200, 198); if (r.w < 205) r = byW(205, 200, 198); break;
      case 'dresses': r = byW(196, 200, 205); if (r.h > 700) r = byH(700, 200, 205); if (r.h < 300) r = byH(330, 200, 205); break;
      case 'bottoms': r = a > 1.5 ? { cx: 200, cy: 617, w: 185, h: 535 } : byW(185, 200, 350); break;
      case 'socks': r = byW(92, 200, 0); if (r.h > 400) r = byH(400, 200, 0); r.cy = 950 - r.h / 2; break;
      case 'shoes': r = byW(106, 200, 0); if (r.h > 200) r = byH(200, 200, 0); r.cy = 958 - r.h / 2; break;
      case 'hats': r = byW(124, 200, 0); if (r.h > 104) r = byH(104, 200, 0); r.cy = 84 - r.h / 2 + r.h * .15; break;
      case 'glasses': r = byW(93, 200, 0); r.cy = 107; break;
      case 'rings': r = byW(12, 328, 0); r.cy = 575; break;
      case 'bags': r = byW(80, 72, 0); if (r.h > 110) r = byH(110, 72, 0); return { cx: f1(r.cx), cy: f1(572 + r.h / 2), w: f1(r.w), h: f1(r.h), r: 0, z: 0, g: 1 };
      case 'hair': r = byW(118, 200, 32); if (r.h > 400) r = byH(400, 200, 32); break;
      case 'model': r = byH(921, 200, 34); break;
      case 'jewelry':
        if (sub === 'ears') { r = byH(25, 159, 118); if (r.w > 21) r = byW(21, 159, 118); }
        else if (sub === 'wrist') { r = byW(26, 74, 503); }
        else if (sub === 'hair') { r = byW(28, 176, 53); }
        else {   // a loop laid flat: its top runs behind the neck, so it must reach the neck's sides
          r = byW(58, 200, 165); if (r.h > 102) r = byH(102, 200, 165);
          // a long narrow chain is opened up at the top; the pendant keeps its shape
          if (r.w < 48) { const w = (45 + r.w * .5) / 1.4; r.tp = -Math.min(.5, +((50 / w - 1) * 2).toFixed(3)); r.w = w; }
          return { cx: f1(r.cx), cy: f1(r.cy), w: f1(r.w), h: f1(r.h), r: 0, z: 0, g: 1, ...(r.tp ? { tp: r.tp } : {}) };
        }
        break;
      default: r = byW(150, 200, 300);
    }
    return { cx: f1(r.cx), cy: f1(r.cy), w: f1(r.w), h: f1(r.h), r: 0, z: 0 };
  }

  /* ---------- learning from the player ----------
     Type corrections: the shape of each photo whose type the player changed, so a close match is typed
     the same way next time. Fit corrections: per type, a running average of how the player moved and sized
     pieces away from the automatic fit; new pieces start with it applied. (Turn and camera-angle fixes
     belong to one photo, so they aren't carried over.) */
  const learnStore = () => S.settings.learn || (S.settings.learn = { types: [], fit: {} });
  const learnTypes = () => (S.settings.learn && S.settings.learn.types) || [];
  const learnOf = cat => S.settings.learn && S.settings.learn.fit && S.settings.learn.fit[cat];
  function learnType(v, cat) {
    const L = learnStore(), list = L.types || (L.types = []);
    // a near-identical shape typed differently before is replaced, not kept alongside
    const same = list.findIndex(x => x && Array.isArray(x.v) && x.v.length === v.length && x.v.every((q, i) => Math.abs(q - v[i]) < .02));
    if (same >= 0) list.splice(same, 1);
    list.push({ v, c: cat });
    if (list.length > 80) list.splice(0, list.length - 80);
    scheduleSave();
  }
  const FIT_LEARN = [['dw', -1.2, 1.2], ['dh', -1.2, 1.2], ['dx', -1, 1], ['dy', -1, 1]];
  function fitDelta(a, f) {
    if (!a || !f || !(a.w > 0) || !(a.h > 0) || !(f.w > 0) || !(f.h > 0)) return null;
    return { dw: Math.log(f.w / a.w), dh: Math.log(f.h / a.h), dx: (f.cx - a.cx) / a.w, dy: (f.cy - a.cy) / a.h };
  }
  function learnFit(it) {
    if (!it || it.builtin || it.cat === 'model' || !it.fitAuto) return;
    const d = fitDelta(it.fitAuto, it.fit); if (!d) return;
    const moved = Math.abs(d.dw) > .03 || Math.abs(d.dh) > .03 || Math.abs(d.dx) > .03 || Math.abs(d.dy) > .02;
    if (!moved) return;
    const all = learnStore().fit || (learnStore().fit = {}), L = all[it.cat] || (all[it.cat] = { n: 0 });
    L.n = Math.min(L.n + 1, 8);
    for (const [k, lo, hi] of FIT_LEARN) { const v = Math.max(lo, Math.min(hi, d[k])); L[k] = +((L[k] || 0) + (v - (L[k] || 0)) / L.n).toFixed(4); }
    scheduleSave();
  }
  // the automatic fit with the player's usual corrections for this type applied (more weight with more examples)
  function learnedFit(cat, f) {
    const L = learnOf(cat);
    if (!L || !L.n || !f) return f && { ...f };   // (a copy: the automatic fit is kept for Reset)
    const k = L.n / (L.n + 1), o = { ...f };
    o.w = f1(f.w * Math.exp((L.dw || 0) * k)); o.h = f1(f.h * Math.exp((L.dh || 0) * k));
    o.cx = f1(f.cx + (L.dx || 0) * f.w * k); o.cy = f1(f.cy + (L.dy || 0) * f.h * k);
    return o;
  }

  // Size and place a cut-out on the doll from its shape: a top by the body of the garment (not its
  // sleeves), bottoms by the waistband, dresses by the bust, shoes and socks by the pair. A single shoe
  // or sock goes on the left foot and is mirrored onto the right one.
  function smartFit(cat, sub, out) {
    const base = defaultFit(cat, sub, out.width, out.height);
    let f = null, m;
    try {
      const g = Cutout.getData(out), d = g.data, N = out.width * out.height; m = new Uint8ClampedArray(N);
      for (let p = 0; p < N; p++) m[p] = d[p * 4 + 3];
      f = Cutout.analyze(m, out.width, out.height, g);
    } catch (e) { }
    if (!f) return base;
    const W = out.width, H = out.height;
    const lim = (s, a, b) => Math.max(a / W, Math.min(b / W, s));
    const rel = (px, units) => px > W * .12 ? units / px : 0;   // doll units per photo pixel
    const put = (s, cx, top) => ({ cx: f1(cx), cy: f1(top + H * s / 2), w: f1(W * s), h: f1(H * s), r: 0, z: 0 });
    // set it down on the shoulders, however far a collar or hood stands up above them; a strapless piece goes across the bust
    const middle = () => { const a = []; for (let y = .03; y < .5; y += .02) { const q = f.runsAt(y); if (q.length) a.push((q[0][0] + q[q.length - 1][1]) / 2); } a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : W / 2; };
    const seat = r => {
      const xm = middle(), topAt = x => { const c = Math.round(xm + (x - 200) * W / r.w); if (c < 0 || c >= W) return null; for (let y = 0; y < H * .45; y++) if (m[y * W + c] > 127 && m[Math.min(H - 1, y + 2) * W + c] > 127) return y * r.h / H; return null; };
      const G = [], T = []; for (let k = 26; k <= 52; k += 2) for (const sg of [-1, 1]) { const t = topAt(200 + sg * k); if (t == null) continue; T.push(t); G.push(t - (k < 50 ? 190 + (k - 24) * 12 / 26 : 202 + (k - 50) * .25)); }
      if (G.length < 8) return r;
      const sorted = a => [...a].sort((x, y) => x - y), g = sorted(G), t = sorted(T), mid = topAt(200), out = topAt(140), out2 = topAt(260);
      r.cx = f1(200 + (W / 2 - xm) * r.w / W);
      const w0 = f.widthAt(.03), flat = t[t.length - 1] - t[0] < 10 && mid != null && Math.abs(mid - t[t.length >> 1]) < 10 && w0 > f.widthAt(.2) * .82 && f.widthAt(.35) < w0 * 1.15 && (out == null || out - t[0] < 14) && (out2 == null || out2 - t[0] < 14);
      const straps = t[t.length - 1] - t[0] > 34;   // only the straps reach the shoulders
      const top = flat ? 240 - t[t.length >> 1] : -2 - g[Math.floor(g.length * (straps ? .08 : .25))];
      r.cy = f1(Math.max(150, Math.min(262, top)) + r.h / 2);
      return r;
    };
    let s;
    switch (cat) {
      case 'tops': case 'jackets': case 'dresses': {
        // the width comes from its outline, sleeves and all; the doll is a long-legged fashion figure, so clothes are drawn a little longer
        const wide = Math.max(118, Math.min(560, Cutout.wornWidth(f, cat) || 0)); if (!(wide > 118)) return base;
        s = wide / f.W;
        const r = put(s, 200, 198), h = Math.min(Math.max(cat === 'dresses' ? 700 : 660, H * s * .8), H * s * { tops: 1.05, jackets: 1.1, dresses: 1.27 }[cat]);
        return seat({ ...r, h: f1(h) });
      }
      case 'bottoms': {
        // width from the waistband; length from how long the piece is for its waist, measured on the
        // doll's long legs (full length reaches the ankle, shorts stop on the thigh)
        // wide enough for the waist and for the doll's hips (jeans are cut much straighter than she is)
        const waist = f.widthAt(.03), hip = Math.max(...[.08, .14, .2, .26, .32].map(y => f.widthAt(y)));
        s = Math.max(rel(waist, 114), rel(hip, 178)); if (!s) return base;
        s = lim(s, 120, 330);
        const h = Math.max(H * s, Math.min(1.05, (H / waist) / 2.7) * 535);
        return { cx: 200, cy: f1(350 + h / 2), w: f1(W * s), h: f1(h), r: 0, z: 0 };
      }
      case 'shoes': case 'socks': {
        const shoe = cat === 'shoes', bottom = shoe ? 958 : 950;
        const single = !f.pair && f.parts === 1 && f.runsAt(.3).length < 2 && f.runsAt(.7).length < 2;
        if (single) { s = (shoe ? 46 : 40) / W; return { ...put(s, 172, bottom - H * s), pair: true }; }
        s = (shoe ? 106 : 92) / W; return put(s, 200, bottom - H * s);
      }
      default: return base;
    }
  }
  // a bag placed at the hand before bags hung from it does so now
  const inGrip = it => { if (it.cat === 'bags' && it.fit && !it.fit.g && ART.heldBag(it)) it.fit.g = 1; return it; };
  async function imageCanvas(it) {
    const img = await loadImg(imageURL(it.id));
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c;
  }

  /* ---------- sound effects ---------- */
  const sfx = name => SFX.play(name);
  function updateSoundBtn() {
    const on = S.settings.sound !== false, b = $('#sndBtn');
    SFX.setEnabled(on);
    if (!b) return;
    b.innerHTML = on ? ICON.soundOn : ICON.soundOff;
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Sound effects on' : 'Sound effects off');
    const o = $('#optSound'); if (o) o.checked = on;
  }
  function setSound(on) { S.settings.sound = !!on; updateSoundBtn(); if (on) sfx('toggle'); scheduleSave(); }

  /* ---------- undo and redo ----------
     Every saved change to the outfit, makeup or doll is one step. Quick runs (a slider) count as one. */
  const past = [], future = [];
  let nowSnap = null, stepAt = 0;
  const snapshot = () => JSON.stringify({ outfit: S.outfit, makeup: S.makeup, avatar: S.avatar });
  function track() {
    const s = snapshot(), t = performance.now();
    if (nowSnap !== null && s !== nowSnap) {
      if (t - stepAt > 250 || !past.length) { past.push(nowSnap); if (past.length > 80) past.shift(); }
      stepAt = t; future.length = 0;
    }
    nowSnap = s; updateUndo();
  }
  function startHistory() { past.length = future.length = 0; nowSnap = snapshot(); updateUndo(); }
  function updateUndo() { const u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.hidden = !past.length; if (r) r.hidden = !future.length; }
  function stepHistory(from, to) {
    if (!from.length || ui.fitting || !ui.ready) return false;
    to.push(nowSnap); Object.assign(S, JSON.parse(from.pop()));
    // pieces deleted since then are left off
    for (const c of CLOTHING) { const v = S.outfit[c]; if (Array.isArray(v)) S.outfit[c] = v.filter(itemById); else if (v && !itemById(v)) S.outfit[c] = null; }
    if (!modelItem()) S.avatar.model = 'doll';
    underSig = null; tidyOutfit(); autoUnder(); nowSnap = snapshot(); stepAt = 0;
    sfx('flip'); renderAll(); applyVB(true); scheduleSave(); updateUndo();
    return true;
  }
  const undo = () => stepHistory(past, future), redo = () => stepHistory(future, past);

  /* ---------- status + toast ---------- */
  function setStatus(kind) {
    const labels = { loading: 'LOADING CLOSET…', saving: 'SAVING…', saved: Store.mode === 'cloud' ? 'SAVED TO ACCOUNT' : 'SAVED ON DEVICE', error: 'NOT SAVED', memory: 'NOT SAVING' };
    const led = $('#led');
    led.dataset.s = kind; led.title = labels[kind] || '';
    $('#saveStatus').textContent = labels[kind] || '';
  }
  let toastT = 0;
  const BAD_MSG = /couldn[’']t|can[’']t|isn[’']t|wasn[’']t|not saved|failed|blocking|try again/i;
  let heldToast = null, lastToast = null;
  function toast(msg, opt = {}) {
    if (tourI >= 0) { heldToast = [msg, opt]; return; }   // shown when the tour closes
    if (opt.bad || (opt.bad !== false && BAD_MSG.test(msg))) sfx('bonk');
    lastToast = [msg, opt];
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>` + (opt.action ? `<button type="button">${esc(opt.action)}</button>` : '');
    t.hidden = false;
    if (opt.action) t.querySelector('button').onclick = () => { t.hidden = true; opt.onAction(); };
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, opt.ms || (opt.action ? 5000 : 2800));
  }
  function errMsg(e) {
    const code = e && e.code;
    if (code === 'quota_or_state' || code === 'quota_exceeded') return 'Your closet storage is full. Delete a few pieces and try again.';
    if (code === 'too_large') return 'That photo is too large to save. Try a smaller one.';
    if (code === 'rate_limited' || code === 'resource_exhausted') return 'Saving too fast. Wait a moment and try again.';
    if (e && e.name === 'QuotaExceededError') return 'This device is out of storage for the closet. Delete a few pieces and try again.';
    return (e && e.message) || 'Something went wrong. Try again.';
  }

  /* ---------- saving ---------- */
  let saveTimer = 0, savePending = false;
  function scheduleSave() {
    if (!ui.ready) return;
    track();
    savePending = true;
    setStatus(Store.mode === 'memory' ? 'memory' : 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 900);
  }
  async function flushSave() {
    clearTimeout(saveTimer);
    if (!savePending || !ui.ready) return;
    savePending = false;
    try { await Store.saveState(S); setStatus(Store.mode === 'memory' ? 'memory' : 'saved'); }
    catch (e) { savePending = true; setStatus('error'); toast(errMsg(e)); }   // tried again with the next change, on leaving, or back online
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
  window.addEventListener('online', flushSave);

  /* ---------- stage ---------- */
  const FULL = [ART.VB.x, ART.VB.y, ART.VB.w, ART.VB.h];
  // (FULL is one array, compared by identity; a tall hat moves its top edge up)
  const fullVB = () => { FULL.splice(0, 4, ...ART.viewFor(wornList(), modelItem(), ui.fitting ? null : S.avatar)); return FULL; };
  let vbCur = FULL.slice(), vbRaf = 0;
  const curWarp = () => { const m = modelItem(); return m && m.anchors ? ART.makeWarp(m.anchors) : null; };
  function faceBox() {
    const w = curWarp();
    if (!w) return [125, 28.5, 150, 150];
    const c = w.headPt(200, 103.5), z = 150 * w.hs;
    return [c[0] - z / 2, c[1] - z / 2, z, z];
  }
  // where to look for nails on a photo model: around a marked group, else where hands/feet usually are
  function nailBox(it, part) {
    const A = { ...ART.ANCHORS0, ...(it.anchors || {}) }, kneeY = A.knL[1];
    const pts = (it.nailPts || []).map(n => nailStage(it, n)).filter(p => part === 'toes' ? p[1] > kneeY : part === 'left' ? p[1] <= kneeY && p[0] < A.waL[0] + (A.waR[0] - A.waL[0]) / 2 : part === 'right' ? p[1] <= kneeY && p[0] >= A.waL[0] + (A.waR[0] - A.waL[0]) / 2 : p[1] <= kneeY);
    if (pts.length) {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), z = Math.max(70, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.6;
      return [(Math.min(...xs) + Math.max(...xs)) / 2 - z / 2, (Math.min(...ys) + Math.max(...ys)) / 2 - z / 2, z, z];
    }
    const hy = A.hiL[1] + (A.knL[1] - A.hiL[1]) * .42, z = (A.knL[1] - A.hiL[1]) * .55;
    if (part === 'right' && it.anchors && it.anchors.ring) { const [x, y] = it.anchors.ring, zz = Math.max(70, z); return [x - zz / 2, y - zz * .4, zz, zz]; }
    if (part === 'toes') { const zz = Math.abs(A.anR[0] - A.anL[0]) * 2.4 + 60; return [(A.anL[0] + A.anR[0]) / 2 - zz / 2, A.anL[1] + 30 - zz / 2, zz, zz]; }
    const x = part === 'right' ? A.hiR[0] + 38 : A.hiL[0] - 38;
    return [x - z / 2, hy - z / 2, z, z];
  }
  function wantVB() {
    if (ui.fitting && ui.fitting.mode === 'nails' && ui.fitting.nview && ui.fitting.nview !== 'all') { const it = fitItem(); if (it) return nailBox(it, ui.fitting.nview); }
    if (ui.fitting) {
      const it = fitItem();
      if (it && it.cat !== 'model') {
        const f = ART.displayFit(it, curWarp()), s = Math.max(f.w, f.h) * 2.3;
        if (s < ART.VB.h * .75) { const z = Math.max(200, s); return [f.cx - z / 2, f.cy - z / 2, z, z]; }
      }
      return fullVB();
    }
    const zoomed = ui.zoom == null ? isGlam(ui.cat) || ui.cat === 'rings' : ui.zoom;
    const mi = modelItem(), on = (v, head) => ART.figView(v, S.avatar, mi, head);
    if (zoomed && isGlam(ui.cat) && mi && (ui.mk === 'nails' || ui.mk === 'toes') && (mi.nailPts || []).length) return on(nailBox(mi, ui.mk === 'toes' ? 'toes' : 'hands'));
    // rings sit on the left hand's ring finger: the hand on the right of the screen
    if (zoomed && ui.cat === 'rings') return on(mi ? nailBox(mi, 'right') : [283, 513, 92, 92]);
    if (zoomed && isGlam(ui.cat) && !mi) {
      if (ui.mk === 'nails') return on([12, 482, 130, 130]);
      if (ui.mk === 'toes') return on([120, 840, 160, 130]);
    }
    return zoomed ? on(faceBox(), true) : fullVB();
  }
  function applyVB(animate) {
    const to = wantVB();
    const zoomed = to !== FULL;
    const zb = $('#zoomBtn');
    zb.innerHTML = zoomed ? ICON.zoomOut : ICON.zoom;
    zb.setAttribute('aria-label', zoomed ? 'Show whole doll' : 'Zoom in on face');
    cancelAnimationFrame(vbRaf);
    if (!animate || reduceMotion) { vbCur = to.slice(); stageEl.setAttribute('viewBox', vbCur.map(f1).join(' ')); return; }
    const from = vbCur.slice(), t0 = performance.now(), dur = 320;
    const step = now => {
      const t = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - t, 3);   // (a frame's clock can start before t0)
      vbCur = from.map((v, i) => v + (to[i] - v) * e);
      stageEl.setAttribute('viewBox', vbCur.map(f1).join(' '));
      if (t < 1) vbRaf = requestAnimationFrame(step);
    };
    vbRaf = requestAnimationFrame(step);
  }
  let stageWide = false;
  const isWide = () => stageEl.clientWidth > stageEl.clientHeight * 1.6;
  function renderStage() {
    const m = modelItem(), fi = fitItem();
    stageEl.innerHTML = ART.doll(S.avatar, makeupObj(), wornList(), {
      fitId: ui.fitting && ui.fitting.id, neutral: !!ui.fitting, withRoom: true, wide: stageWide = isWide(), photoMakeup: pmkOf(S.avatar),
      nailMarks: !!(fi && fi.cat === 'model' && ui.fitting.mode === 'nails'), nailSel: ui.fitting ? ui.fitting.nsel : -1,
      model: m ? { item: m, url: imageURL(m.id) } : null,
      guide: fi ? (fi.cat === 'model' ? true : 'faint') : false,
      layers: { tuck: !!S.outfit.tuck, shoesOver: !!S.outfit.shoesOver },
    }) + (fi && fi.cat === 'model' && ui.fitting.mode === 'points' ? handlesSVG(fi) : '') + (fi && fi.cat !== 'model' && ui.fitting.pins && !ART.isHeadItem(fi) ? pinsSVG(fi) : '');
    updateLabel();
    const top = FULL[1]; if (!ui.fitting && fullVB()[1] !== top && wantVB() === FULL) applyVB(true);   // a tall hat went on or off
  }
  function updateLabel() {
    const c = catInfo(ui.cat);
    let txt = '';
    if (ui.cat === 'hair') {
      const ph = S.outfit.hair && itemById(S.outfit.hair);
      txt = ph ? ph.name : modelItem() ? 'Own hair' : ((ART.HAIR[S.avatar.hair] || {}).name || '');
    } else if (CLOTHING.includes(ui.cat)) {
      const ids = idsWorn(ui.cat);
      txt = ids.length ? ids.map(itemById).filter(Boolean).map(fullName).join(' + ') : 'Nothing on';
    } else if (ui.cat === 'search') {
      const q = (ui.q || '').trim();
      txt = q || ui.qc ? `${[ui.qc, q && `“${q}”`].filter(Boolean).join(' ')} · ${searchHits(q).length} found` : 'Type a color, print or piece';
    } else if (ui.cat === 'room') {
      txt = (ART.ROOMS.find(r => r.id === S.avatar.room) || ART.ROOMS.find(r => r.id === 'pink')).name;
    } else if (ui.cat === 'closet') {
      txt = (CLOSETS.find(c => c[0] === S.settings.closet) || CLOSETS[0])[1];
    } else if (ui.cat === 'backdrop') {
      txt = (BACKDROPS.find(c => c[0] === S.settings.backdrop) || BACKDROPS[0])[1];
    } else if (isGlam(ui.cat)) {
      const sh = S.makeup[ui.mk] && shadeById(S.makeup[ui.mk]);
      txt = MK.find(m => m[0] === ui.mk)[1] + ' · ' + (sh ? sh.name : 'none');
    } else if (ui.cat === 'bras' || ui.cat === 'panties') {
      const key = ui.cat === 'bras' ? 'bra' : 'panty', st = ui.cat === 'bras' ? ART.BRA_STYLES : ART.PANTY_STYLES;
      const pick = ART.underChoice(S.avatar, wornList())[key];
      txt = modelItem() ? 'Photo model' : (st.find(x => x[0] === pick) || ['', pick])[1];
    } else { const m = modelItem(); txt = m ? m.name : 'Drawn doll'; }
    $('#stageCat').textContent = ui.fitting ? 'FITTING' : c.label;
    $('#stageItem').textContent = txt;
    const n = wornList().length; $('#btnOutfit').hidden = !!ui.fitting; $('#outfitCount').textContent = n || '';
  }
  // A little shower of stars over a piece as it goes on (or over the whole doll for a new look).
  const FX_COLORS = ['#ffd84a', '#ffffff', '#ff4fae', '#7fc4ff', '#c3a6ff'];
  function burst(cat, big) {
    if (reduceMotion) return;
    requestAnimationFrame(() => {
      const sr = screenEl.getBoundingClientRect();
      let x = sr.width / 2, y = sr.height * .46, r = sr.width * .3;
      if (cat) {
        let b = null;
        for (const el of stageEl.querySelectorAll(`[data-cat="${cat}"]`)) {
          const q = el.getBoundingClientRect(); if (!q.width && !q.height) continue;
          b = b ? { l: Math.min(b.l, q.left), t: Math.min(b.t, q.top), r: Math.max(b.r, q.right), b: Math.max(b.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom };
        }
        if (!b) return;
        const l = Math.max(b.l, sr.left), t = Math.max(b.t, sr.top), rr = Math.min(b.r, sr.right), bb = Math.min(b.b, sr.bottom);
        if (rr <= l || bb <= t) return;
        x = (l + rr) / 2 - sr.left; y = (t + bb) / 2 - sr.top; r = Math.max(22, Math.min(sr.width * .32, Math.max(rr - l, bb - t) * .55));
      }
      const fx = document.createElement('div');
      fx.className = 'fx'; fx.setAttribute('aria-hidden', 'true');
      const n = big ? 16 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * .6, d = r * (.55 + Math.random() * .6), st = document.createElement('i');
        st.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--s:${(.55 + Math.random() * .8).toFixed(2)};--w:${(i * 18 + Math.random() * 60).toFixed(0)}ms;--c:${FX_COLORS[i % FX_COLORS.length]}`;
        fx.appendChild(st);
      }
      screenEl.appendChild(fx);
      setTimeout(() => fx.remove(), 1200);
    });
  }
  function flash() {
    if (reduceMotion) return;
    screenEl.classList.remove('flash'); void screenEl.offsetWidth; screenEl.classList.add('flash');
  }

  /* ---------- category bar ---------- */
  function renderCats() {
    if (ui.group === undefined) ui.group = catInfo(ui.cat).g;
    const here = catInfo(ui.cat).g;
    catsEl.innerHTML = GROUPS.map(([g, label]) => {
      const open = ui.group === g;
      let h = `<button type="button" class="grp${open ? ' open' : ''}${g === here ? ' here' : ''}" data-grp="${g}" aria-expanded="${open}">${label}<i class="caret" aria-hidden="true">${open ? '◂' : '▸'}</i></button>`;
      if (open) h += `<span class="kids" role="tablist" aria-label="${label}">` + CATS.filter(c => c.g === g).map(c => {
        let has = false;
        if (CLOTHING.includes(c.id)) has = idsWorn(c.id).length > 0;
        else if (c.mk) has = c.mk.some(t => S.makeup[t]);
        return `<button type="button" role="tab" class="cat${c.id === ui.cat ? ' on' : ''}" aria-selected="${c.id === ui.cat}" data-cat="${c.id}">${c.label}${has ? '<i class="dot" aria-hidden="true">✦</i>' : ''}</button>`;
      }).join('') + '</span>';
      return h;
    }).join('');
    revealIn(catsEl, catsEl.querySelector('.cat.on') || catsEl.querySelector('.grp.open'));
  }
  // tap a group: unfold it (folding the open one) and go to the section last used in it; tap it again to fold it
  function openGroup(g) {
    if (ui.group === g) { ui.group = null; return renderCats(); }
    ui.group = g;
    setCat(ui.lastIn[g] || CATS.find(c => c.g === g).id);
  }
  function applyCloset() {
    const v = CLOSETS.some(c => c[0] === S.settings.closet) ? S.settings.closet : 'grape';
    for (const [id] of CLOSETS) document.body.classList.toggle('th-' + id, id === v);
  }
  // The leopard artwork in other colours: [background, spots, ink], each made the first time it is needed
  const LEOS = { leopard: ['img'], pinkleo: ['pink', '#ffb3dc', '#ff62b5', '#3a0d2b'], snowleo: ['snow', '#f1eff5', '#bab4c8', '#3b3644'], lilacleo: ['lilac', '#dcc6ff', '#a27be8', '#2b1450'] };
  function leoArt(id) {
    const L = LEOS[id]; if (!L || L.done || typeof CHEETAH !== 'object') return;
    L.done = true;
    let body = CHEETAH.body;
    if (L[1]) { const to = { '#ffd4a2': L[1], '#ce964d': L[2], '#20131a': L[3] }; body = body.replace(/#ffd4a2|#ce964d|#20131a/g, c => to[c]); }
    document.documentElement.style.setProperty('--leo-' + L[0], `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${CHEETAH.vb}">${body}</svg>`)}")`);
  }
  // the zebra, cow, camo, water and night prints for the page and the closet
  function printArt() {
    for (const [k, bg, ...inks] of [['zebra', '#fbf7f2', '#1d1420'], ['cow', '#fffdfa', '#231a1e'], ['camo', '#a39a6b', '#5f6b3a', '#5b4630', '#23241c'], ['water', '#2f8fdc', '#1f78cc', '#5fb2ea', '#eafaff'], ['night', 'none', '#a99be0', '#c9b0ff', '#fffdf4', '#ffe07a']]) {
      const art = [].concat(PRINTS[k]).map((d, i) => `<path fill-rule="evenodd" d="${d}" fill="${inks[i]}"/>`).join('');
      document.documentElement.style.setProperty('--print-' + k, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="${bg}"/>${art}</svg>`)}")`);
    }
  }
  function applyBackdrop(id) {
    const v = BACKDROPS.some(c => c[0] === (id || S.settings.backdrop)) ? id || S.settings.backdrop : 'leopard', el = document.documentElement;
    leoArt(v);
    for (const [k] of BACKDROPS) el.classList.toggle('bd-' + k, k === v);
    if (!id) try { localStorage.setItem('dressup26.backdrop', v); } catch (e) { }
  }
  // An iPhone can lay a Home Screen app out shorter than the screen, by exactly the height of its status bar.
  function fitScreen() {
    const el = document.documentElement, top = parseFloat(getComputedStyle(el).paddingTop) || 0, a = screen.width, b = screen.height;
    const full = innerHeight > innerWidth ? Math.max(a, b) : Math.min(a, b);
    el.classList.toggle('short', navigator.standalone === true && top > 0 && Math.abs(full - innerHeight - top) < 3);
  }
  // Scroll one box so `el` shows, and nothing else. scrollIntoView also scrolls clipped
  // (overflow:hidden) ancestors such as the drawer frame, which leaves the tiles shifted and cut off.
  function revealIn(box, el, center) {
    if (!box || !el) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), behavior = reduceMotion ? 'auto' : 'smooth', cs = getComputedStyle(box);
    if (box.scrollWidth > box.clientWidth + 1 && cs.overflowX !== 'hidden') {
      const dx = center ? (r.left + r.width / 2) - (b.left + b.width / 2) : r.left < b.left ? r.left - b.left - 6 : r.right > b.right ? r.right - b.right + 6 : 0;
      if (Math.abs(dx) > 1) box.scrollBy({ left: dx, behavior });
    }
    if (box.scrollHeight > box.clientHeight + 1 && cs.overflowY !== 'hidden') {
      const dy = r.top < b.top ? r.top - b.top - 6 : r.bottom > b.bottom ? r.bottom - b.bottom + 6 : 0;
      if (Math.abs(dy) > 1) box.scrollBy({ top: dy, behavior });
    }
  }
  function setCat(cat) {
    if (ui.fitting) endFit(true);
    ui.cat = cat; ui.zoom = null; ui.panel = null;
    const info = catInfo(cat);
    if (info.g) { ui.group = info.g; ui.lastIn[info.g] = cat; }
    if (info.mk && !info.mk.includes(ui.mk)) ui.mk = info.mk[0];
    if (cat !== 'search') try { localStorage.setItem('dressup26.cat', cat); } catch (e) { }
    $('#btnSearch').setAttribute('aria-pressed', cat === 'search');
    document.body.classList.toggle('searching', cat === 'search');
    renderCats(); renderDrawer(); updateLabel(); applyVB(true);
    drawerIn.scrollTop = 0;
  }

  /* ---------- drawer ---------- */
  // Re-render the drawer, keeping the strip's scroll position when the same view is redrawn.
  function renderDrawer() {
    const key = [ui.cat, ui.fitting ? ui.fitting.mode || 'fit' : '', ui.panel ? ui.panel.id : ''].join('|');
    const g0 = $('.grid', drawerIn);
    const keep = g0 && drawerIn.dataset.key === key ? [g0.scrollLeft, g0.scrollTop, drawerIn.scrollTop] : null;
    document.body.classList.toggle('is-sizing', !!ui.panel);
    if (ui.fitting) renderFitPanel();
    else if (ui.panel) renderSizes();
    else if (isGlam(ui.cat)) renderMakeup(catInfo(ui.cat).mk);
    else if (ui.cat === 'room') renderRoom();
    else if (ui.cat === 'closet') renderClosetTheme();
    else if (ui.cat === 'backdrop') renderBackdrop();
    else if (ui.cat === 'body') renderBody();
    else if (ui.cat === 'hair') renderHair();
    else if (ui.cat === 'bras' || ui.cat === 'panties') renderUnder(ui.cat);
    else if (ui.cat === 'search') renderSearch();
    else renderCloset(ui.cat);
    drawerIn.dataset.key = key;
    if (!keep && !reduceMotion) { const g = $('.grid', drawerIn); if (g) g.classList.add('enter'); }
    if (keep) { const g = $('.grid', drawerIn); if (g) { g.scrollLeft = keep[0]; g.scrollTop = keep[1]; } drawerIn.scrollTop = keep[2]; }
  }
  const measureG = () => $('#measure');
  function vbFor(item) {
    if (item.vb) return item.vb;
    const g = measureG();
    g.innerHTML = item.svg;
    let b = null;
    try { b = g.getBBox(); } catch (e) { }
    g.innerHTML = '';
    if (!b || !b.width) return '100 100 200 200';
    const size = Math.max(b.width, b.height) * 1.12 + 6, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    item.vb = `${f1(cx - size / 2)} ${f1(cy - size / 2)} ${f1(size)} ${f1(size)}`;
    return item.vb;
  }
  const starterTile = (i, on) => i.icon ? svgTile(`data-wear="${i.id}"`, i.icon.vb, i.icon.svg, i.name, on, '', isFave(i.id) ? HEART : '')
    : svgTile(`data-wear="${i.id}"`, vbFor(i), i.svg.replace(/ clip-path="url\(#noarms\)"/g, ''), i.name, on, '', isFave(i.id) ? HEART : '');
  const itemTile = (i, on) => i.builtin ? starterTile(i, on) : photoTile(i, on);
  // Search the whole closet: every piece whose name (or section) holds all the words typed.
  const Q_TRY = ['holiday', 'runway', '2026', 'original', 'leopard', 'pink', 'pearl', 'plaid', 'satin', 'fuzzy', 'boots', 'sequin', 'denim', 'strawberry', 'gold'];
  // built-in collections, newest first; each piece's it.era names its collection
  const ERAS = [['holiday', 'HOLIDAY'], ['2026', '2026 RUNWAY'], ['2019', '2019 RUNWAY'], ['2016', '2016 RUNWAY'], ['orig', 'ORIGINALS']];
  const ERA_WORDS = { holiday: 'holiday christmas winter new year party', 2026: '2026 runway', 2019: '2019 runway', 2016: '2016 runway', orig: 'original originals' };
  // Colours: a piece belongs to the colours named in its title, or else to the one its photo mostly is.
  const COLORS = [['black', '#1d1a20', /black|noir|onyx|midnight/], ['white', '#ffffff', /white|ivory|cream|snow|pearl|cloud|oat|ecru|eggshell/], ['grey', '#9a9aa3', /gr[ae]y|charcoal|silver|chrome|slate|heather/], ['brown', '#7a4a2c', /brown|chocolate|espresso|camel|tan\b|cognac|mocha|suede|toffee|caramel|tortoise|walnut|cinnamon/], ['beige', '#e0cba8', /beige|sand|oatmeal|linen|stone|khaki|straw|nude|taupe/], ['red', '#d3202e', /\bred\b|cherry|ruby|scarlet|crimson|strawberry|garnet/], ['burgundy', '#6e1329', /burgundy|wine|oxblood|bordeaux|merlot|maroon/], ['pink', '#ff8cc6', /pink|rose|blush|bubblegum|fuchsia|peony/], ['orange', '#f08a3c', /orange|apricot|peach|coral|terracotta|rust|tangerine/], ['yellow', '#ffd84a', /yellow|butter|lemon|mustard|gold|honey/], ['green', '#3f8a4f', /green|olive|sage|moss|forest|emerald|mint|lime|pistachio|evergreen/], ['blue', '#3a68c8', /blue|navy|denim|sky|cobalt|indigo|teal|turquoise|midnight/], ['purple', '#8d55d6', /purple|lilac|lavender|violet|grape|plum|aubergine/]];
  function colorsOf(i) {
    if (i.cset && i.csetN === i.name) return i.cset;
    const n = i.name.toLowerCase(); let c = COLORS.filter(x => x[2].test(n)).map(x => x[0]);
    if (!c.length && /^#[0-9a-f]{6}$/i.test(i.col || '')) {
      const p = h => [1, 3, 5].map(k => parseInt(h.substr(k, 2), 16)), a = p(i.col), d = b => { const m = (a[0] + b[0]) / 2; return (2 + m / 256) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (2 + (255 - m) / 256) * (a[2] - b[2]) ** 2; };
      c = [COLORS.map(x => [d(p(x[1])), x[0]]).sort((x, y) => x[0] - y[0])[0][1]];
    }
    Object.defineProperty(i, 'cset', { value: c, writable: true, configurable: true }); Object.defineProperty(i, 'csetN', { value: i.name, writable: true, configurable: true });
    return c;
  }
  function searchHits(q, color = ui.qc) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length && !color) return [];
    const all = [...ITEMS.filter(i => CLOTHING.includes(i.cat)), ...(shopOn() ? SHOP : []), ...(S.settings.starter ? ART.CATALOG : [])];
    return all.filter(i => { const c = catInfo(i.cat), t = `${i.name} ${c.label} ${c.one} ${ERA_WORDS[i.era] || ''} ${i.words || ''}`.toLowerCase(); return (!color || colorsOf(i).includes(color)) && words.every(w => t.includes(w) || (COLORS.some(x => x[0] === w) && colorsOf(i).includes(w))); });
  }
  function searchResults() {
    const q = ui.q || '', colors = `<div class="qcolors" role="group" aria-label="Color">${COLORS.map(([k, c]) => `<button type="button" class="qcol${ui.qc === k ? ' on' : ''}" data-qc="${k}" style="--c:${c}" title="${k}" aria-label="${k}" aria-pressed="${ui.qc === k}"></button>`).join('')}</div>`;
    if (!q.trim() && !ui.qc) return groupLabel('COLOR') + colors + groupLabel('TRY') + [...(shopOn() ? SHOP_STYLES.map(x => x[1].toLowerCase()) : []), ...Q_TRY].map(w => `<button type="button" class="qchip" data-q="${w}">${w}</button>`).join('');
    const hits = searchHits(q), worn = new Set(CLOTHING.flatMap(c => idsWorn(c))), cap = ui.qMax || 120;
    const what = [ui.qc, q.trim() && `“${q.trim()}”`].filter(Boolean).join(' ');
    if (!hits.length) return colors + note(`Nothing ${esc(ui.qc && !q.trim() ? what : 'called ' + what)} yet. Try a color, a print or a kind of piece.`);
    // one flowing set, in section order (names already say what each piece is)
    const list = CATS.flatMap(c => hits.filter(i => i.cat === c.id));
    return colors + groupLabel(`${hits.length} FOUND`) + list.slice(0, cap).map(i => itemTile(i, worn.has(i.id))).join('') + (list.length > cap ? iconTile('data-qmore="1"', ICON.plus, `${list.length - cap} more`) : '');
  }
  function renderSearch() {
    const had = document.activeElement && document.activeElement.id === 'qIn';
    drawerIn.innerHTML = `<div class="dhead qhead"><label class="qbox">${ICON.zoom}<input id="qIn" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search the closet…" aria-label="Search the closet" value="${esc(ui.q || '')}"></label><button type="button" class="qdone" data-qdone="1">Done</button></div><div class="grid" id="qGrid">${searchResults()}</div>`;
    const inp = $('#qIn', drawerIn);
    let t = 0;
    inp.addEventListener('input', () => { ui.q = inp.value; ui.qMax = 0; clearTimeout(t); t = setTimeout(() => { $('#qGrid', drawerIn).innerHTML = searchResults(); $('#qGrid', drawerIn).scrollLeft = 0; updateLabel(); }, 90); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeSearch(); } else if (e.key === 'Enter') inp.blur(); });
    if (had) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
  function openSearch() {
    if (ui.cat === 'search') { const i = $('#qIn', drawerIn); if (i) i.focus(); return; }
    ui.prevCat = ui.cat;
    setCat('search');
    const i = $('#qIn', drawerIn); if (i) i.focus();
  }
  function closeSearch() { setCat(ui.prevCat && ui.prevCat !== 'search' ? ui.prevCat : 'tops'); }
  // Racks: the Styles tile narrows every section to one style until it is changed back.
  const racks = () => [['all', 'All styles'], ['fave', 'Favorites'], ['mine', 'My closet'], ...(shopOn() ? SHOP_STYLES.map(([k, l]) => ['s:' + k, l]) : []), ...(S.settings.starter ? [['holiday', 'Holiday'], ['runway', 'Runway'], ['starter', 'Starter']] : [])];
  const inRack = (i, r) => r === 'all' || (r === 'fave' && isFave(i.id)) || r !== 'fave' && (r === 'mine' ? !i.shop && !i.builtin : r === 'runway' ? !!i.era && i.era !== 'holiday' : r === 'holiday' ? i.era === 'holiday' : r === 'starter' ? !!i.builtin && !i.era : !!i.shop && 's:' + i.style === r);
  const rack = () => { const r = ui.rack || 'all'; return racks().some(x => x[0] === r) ? r : 'all'; };
  function rackTile(r, label, cat, on) {
    if (r === 'all') return iconTile('data-rack="all"', ICON.star, label, on, 'none');
    const i = pool(cat).find(x => inRack(x, r)), pic = !i ? `<span class="ic">${r === 'mine' ? ICON.photos : r === 'fave' ? ICON.heart : ICON.none}</span>` : i.builtin ? `<svg viewBox="${vbFor(i)}" aria-hidden="true">${i.svg.replace(/ clip-path="url\(#noarms\)"/g, '')}</svg>` : `<img src="${esc(tileURL(i.id))}" alt="" loading="lazy" draggable="false">`;
    return cell(`<button type="button" class="tile${i && !i.builtin ? ' photo' : i ? '' : ' none'}${on ? ' on' : ''}" data-rack="${r}" aria-label="${esc(label)}" aria-pressed="${on}">${pic}</button>`, label);
  }
  function renderCloset(cat) {
    const r = rack(), show = i => inRack(i, r);
    if (ui.rackOpen) {
      drawerIn.innerHTML = '<div class="grid">' + groupLabel('STYLES') + racks().map(([k, l]) => rackTile(k, l, cat, k === r)).join('') + '</div>';
      return;
    }
    const mine = ITEMS.filter(i => i.cat === cat && show(i));
    const starter = (S.settings.starter ? ART.CATALOG.filter(i => i.cat === cat) : []).filter(show);
    const worn = new Set(idsWorn(cat));
    let h = '<div class="grid">';
    h += cell(`<button type="button" class="tile toggle rack${r !== 'all' ? ' on' : ''}" data-racks="1" aria-label="Choose a style"><span class="ic">${ICON.hanger}</span></button>`, r === 'all' ? 'Styles' : racks().find(x => x[0] === r)[1]);
    if (cat === 'tops' || cat === 'shoes') {
      const key = cat === 'tops' ? 'tuck' : 'shoesOver', on = !!S.outfit[key];
      const name = cat === 'tops' ? (on ? 'Tucked in' : 'Tuck in') : (on ? 'Over pants' : 'Under pants');
      h += cell(`<button type="button" class="tile toggle${on ? ' on' : ''}" data-layer="${key}" data-v="${on ? 0 : 1}" aria-pressed="${on}" aria-label="${cat === 'tops' ? 'Tuck tops into bottoms' : 'Wear shoes over pants'}"><span class="ic">${cat === 'tops' ? ICON.tuck : ICON.boot}</span></button>`, name);
    }
    if (r === 'all' || r === 'mine') h += groupLabel('MY CLOSET') + iconTile(`data-add="${cat}"`, ICON.plus, 'Add photos');
    h += iconTile(`data-none="${cat}"`, ICON.none, 'None', !worn.size, 'none');
    h += mine.map(i => photoTile(i, worn.has(i.id))).join('');
    const shop = shopRack(cat).filter(show);
    for (const [k, label] of SHOP_STYLES) { const e = shop.filter(i => i.style === k); if (e.length) h += groupLabel(label.toUpperCase()) + e.map(i => photoTile(i, worn.has(i.id))).join(''); }
    if (r === 'fave' && !mine.length && !shop.length && !starter.length) h += note(`No favorite ${esc(catInfo(cat).label.toLowerCase())} yet. Press and hold a piece (or right-click it) to give it a heart.`);
    else if (r !== 'all' && r !== 'mine' && r !== 'fave' && !shop.length && !starter.length) h += note(`No ${esc(racks().find(x => x[0] === r)[1])} ${esc(catInfo(cat).label.toLowerCase())} yet. Tap the hanger for another style.`);
    for (const [era, label] of ERAS) { const e = starter.filter(i => i.era === era); if (e.length) h += groupLabel(label) + e.map(i => starterTile(i, worn.has(i.id))).join(''); }
    const plain = starter.filter(i => !i.era);
    if (plain.length) h += groupLabel('STARTER') + plain.map(i => starterTile(i, worn.has(i.id))).join('');
    drawerIn.innerHTML = h + '</div>';
  }
  // a fingertip (or big toe) pointing down, as on the doll, with its nail growing toward the tip
  function nailIcon(s, len = 'medium', shape = 'round', toe = false) {
    const nat = '#f6d2cf', col = s && s.color && !s.french ? s.color : nat;
    const ext = toe ? 0 : { short: 0, medium: 5, long: 10 }[len] || 0;
    const hw = toe ? 9.5 : 6.5, y0 = toe ? 15 : 10, bed = toe ? 15 : 17, L = bed + ext;
    const digit = toe ? 'M13 -2 L13 18 C13 37 47 37 47 18 L47 -2 Z' : 'M19 -2 L19 16 C19 31 41 31 41 16 L41 -2 Z';
    const french = s && s.french ? `<path d="${ART.nailD(hw, L, shape)}" fill="#fff"/><path d="M${-hw} 1.1 Q${-hw} -.3 0 -.3 Q${hw} -.3 ${hw} 1.1 L${hw} ${L - ext - 4} Q0 ${L - ext - 7} ${-hw} ${L - ext - 4} Z" fill="${nat}"/>` : '';
    const shine = s && s.gloss ? `<path d="M${-hw * .4} 3 L${-hw * .4} ${Math.max(6, L * .55)}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>` : '';
    return `<svg viewBox="0 0 60 44" aria-hidden="true"><path d="${digit}" fill="#f2c9a8" stroke="#b07e62" stroke-width="2"/><g transform="translate(30 ${y0})"><path d="${ART.nailD(hw, L, shape)}" fill="${col}" stroke="${ART.dk(col, .35)}" stroke-width="1.2"/>${french}${shine}</g></svg>`;
  }
  function mkIcon(t, s) {
    const c = s.color || '#ffc2d8';
    if (t === 'eyes') return `<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M8 26 C14 8 46 4 54 24 C56 12 44 4 30 4 C18 4 8 12 8 26Z" fill="${c}"/><path d="M10 26 C18 14 42 12 52 26 C42 36 18 36 10 26Z" fill="#fff"/><circle cx="31" cy="26" r="7" fill="#5a3a2a"/><circle cx="33" cy="23" r="2" fill="#fff"/><path d="M8 26 C16 12 44 10 54 26" fill="none" stroke="#1d0f1a" stroke-width="3" stroke-linecap="round"/></svg>`;
    if (t === 'liner') return `<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M10 28 C18 14 42 12 52 28 C42 38 18 38 10 28Z" fill="#fff"/><circle cx="31" cy="28" r="7" fill="#5a3a2a"/><path d="M6 28 C14 10 44 8 54 26 L58 14 L50 26 C44 16 16 16 6 28Z" fill="${c}" stroke="${c === '#ffffff' ? '#bbb' : c}" stroke-width="1"/></svg>`;
    if (t === 'cheeks') return `<svg viewBox="0 0 60 44" aria-hidden="true"><circle cx="30" cy="22" r="19" fill="#f6cfb5"/><circle cx="30" cy="22" r="12" fill="${c}" opacity=".75"/><circle cx="25" cy="17" r="4" fill="#fff" opacity=".35"/></svg>`;
    if (t === 'nails') return nailIcon(s, S.avatar.nailLen, S.avatar.nailShape);
    if (t === 'toes') return nailIcon(s, 'short', 'round', true);
    return `<svg viewBox="0 0 60 44" aria-hidden="true"><path d="M8 22 C16 10 26 8 30 14 C34 8 44 10 52 22 C42 25 18 25 8 22Z" fill="${ART.dk(c, .12)}"/><path d="M8 22 C18 40 42 40 52 22 C42 27 18 27 8 22Z" fill="${c}"${s.color ? '' : ' opacity=".55"'}/>${s.gloss ? '<ellipse cx="36" cy="30" rx="6" ry="2" fill="#fff" opacity=".7"/>' : ''}</svg>`;
  }
  // one glam section: its makeup types in one swipeable row, each with its own group
  function renderMakeup(types) {
    let h = '<div class="grid">';
    if (modelItem() && !types.includes('nails')) {
      const pm = S.avatar.pmk || {};
      h += `<div class="grid-note pmk"><div class="chips"><button type="button" class="chip${pm.on ? ' on' : ''}" data-pmk="on" aria-pressed="${!!pm.on}">${pm.on ? '✓ ' : ''}Makeup on my photo</button></div>` +
        (pm.on ? `<p>Eyes, liner, blush and lips are blended over your face. If it sits off, line it up:</p>
          <label class="slider"><span>Up / down</span><input type="range" class="pmk-r" data-k="dy" min="-30" max="30" step="1" value="${+pm.dy || 0}"></label>
          <label class="slider"><span>Width</span><input type="range" class="pmk-r" data-k="sx" min=".75" max="1.35" step=".01" value="${+pm.sx || 1}"></label>
          <label class="slider"><span>Strength</span><input type="range" class="pmk-r" data-k="op" min=".2" max="1" step=".05" value="${pm.op == null ? .8 : pm.op}"></label>`
          : '<p>Makeup is drawn on the doll\'s face. Turn this on to blend it over the face in your photo too.</p>') + '</div>';
    }
    h += iconTile('data-add="makeup"', ICON.camera, 'From a photo');
    for (const [t, label] of MK.filter(([t]) => types.includes(t))) {
      const cur = S.makeup[t];
      h += groupLabel(label.toUpperCase());
      if (t === 'toes' && (S.outfit.shoes || S.outfit.socks)) h += note('Shoes and socks cover the toes. Take them off to see the polish.');
      if (t === 'nails' && modelItem()) {
        const n = (modelItem().nailPts || []).length;
        h += `<div class="grid-note pmk"><p>${n ? `${n} nail${n > 1 ? 's' : ''} marked on your photo. Polish is tinted onto them.` : 'Mark the nails on your photo to see polish on them.'}</p><div class="chips"><button type="button" class="chip" data-marknails="1">${n ? 'Edit nail marks' : 'Mark my nails'}</button></div></div>`;
      }
      h += iconTile(`data-shade="" data-mtype="${t}"`, ICON.none, 'None', !cur, 'none');
      h += allShades(t).map(sh => cell(`<button type="button" class="tile swatch${cur === sh.id ? ' on' : ''}" data-shade="${sh.id}" data-mtype="${t}" aria-label="${esc(sh.name)}" aria-pressed="${cur === sh.id}">${mkIcon(t, sh)}</button>`, sh.name,
        sh.builtin ? '' : `<button type="button" class="tile-edit x" data-delshade="${sh.id}" aria-label="Delete ${esc(sh.name)}">✕</button>`)).join('');
      h += cell(`<label class="tile add" aria-label="Mix a ${label.toLowerCase()} color"><input type="color" class="vh mix" data-mtype="${t}" value="#ff6fb5"><span class="ic">${ICON.palette}</span></label>`, 'Mix a color');
      if (t === 'nails') {
        const av = S.avatar, sh = S.makeup.nails && shadeById(S.makeup.nails);
        h += groupLabel('NAIL LENGTH') + NAIL_LENS.map(([k, l]) => cell(`<button type="button" class="tile swatch${av.nailLen === k ? ' on' : ''}" data-av="nailLen" data-v="${k}" aria-pressed="${av.nailLen === k}">${nailIcon(sh, k, av.nailShape)}</button>`, l)).join('');
        h += groupLabel('NAIL SHAPE') + ART.NAIL_SHAPES.map(k => cell(`<button type="button" class="tile swatch${av.nailShape === k ? ' on' : ''}" data-av="nailShape" data-v="${k}" aria-pressed="${av.nailShape === k}">${nailIcon(sh, 'long', k)}</button>`, k[0].toUpperCase() + k.slice(1))).join('');
      }
    }
    drawerIn.innerHTML = h + '</div>';
    $$('input.pmk-r', drawerIn).forEach(inp => inp.addEventListener('input', () => {
      S.avatar.pmk = { ...S.avatar.pmk, [inp.dataset.k]: +inp.value }; renderStage(); scheduleSave();
    }));
    $$('input.mix', drawerIn).forEach(inp => inp.addEventListener('change', e => {
      const t = inp.dataset.mtype, color = e.target.value;
      const sh = { id: rid('s'), type: t, name: `My ${MK.find(m => m[0] === t)[1].toLowerCase()} ${color.toUpperCase()}`, color, gloss: t === 'lips', shimmer: false };
      S.shades.push(sh); S.makeup[t] = sh.id; ui.mk = t;
      changed(true); applyVB(true);
    }));
  }
  function renderBody() {
    const av = S.avatar, m = modelItem(), models = ITEMS.filter(i => i.cat === 'model');
    let h = '<div class="grid">' + groupLabel('MODEL');
    h += svgTile('data-model="doll"', '56 14 288 300', ART.headOnly(av, makeupObj()), 'Drawn doll', !m);
    h += iconTile('data-add="model"', ICON.camera, 'Add photo');
    h += models.map(i => photoTile(i, !!m && m.id === i.id, 'data-model')).join('');
    if (!m) {
      h += groupLabel('SKIN') + ART.SKIN.map((c, i) => swatchTile('skin', 'Tone ' + (i + 1), c, i)).join('');
      h += groupLabel('EYES') + ART.EYE_COLORS.map(([n, c]) => swatchTile('eyes', n, c, c)).join('');
    }
    const bd = curBody(); h += groupLabel('SIZE') + iconTile('data-panel="body"', ICON.ruler, `${Sizes.show(bd.h, unit(), true)} · ${Sizes.pick(bd)}`);
    if (m) h += note('To line your photo up again, tap its pencil and choose <b>Adjust fit on doll</b>.');
    drawerIn.innerHTML = h + '</div>';
  }
  /* ---------- measurements and sizes ---------- */
  const unit = () => S.settings.unit || (/^en-(US|LR|MM)/i.test(navigator.language || '') ? 'in' : 'cm');
  const curBody = () => ART.bodyOf(S.avatar, modelItem());
  // a piece's size, length and measurements: kept on an added piece, and by id for the collection and the drawn ones
  function setSpec(it, spec) {
    for (const k of ['size', 'len', 'meas']) { const v = spec[k]; if (v && (typeof v !== 'object' || Object.keys(v).length)) it[k] = v; else delete it[k]; }
    if (!it.shop && !it.builtin) return Store.updateItem(it).catch(e => toast(errMsg(e)));
    const all = S.settings.sizes || (S.settings.sizes = {}), o = {};
    for (const k of ['size', 'len', 'meas']) if (it[k]) o[k] = clone(it[k]);
    if (Object.keys(o).length) all[it.id] = o; else delete all[it.id];
    scheduleSave();
  }
  function cleanSpec(o) {
    const out = {}; if (!o || typeof o !== 'object') return out;
    if (typeof o.size === 'string' && Sizes.parse(o.size)) out.size = o.size.slice(0, 28);
    if (o.len === 'petite' || o.len === 'tall') out.len = o.len;
    if (o.meas && typeof o.meas === 'object') { const m = {}; for (const [k] of MEAS) if (+o.meas[k] > 0 && +o.meas[k] < 250) m[k] = +o.meas[k]; if (Object.keys(m).length) out.meas = m; }
    return out;
  }
  function pieceSizes() { for (const [id, o] of Object.entries(S.settings.sizes || {})) { const it = SHOPBY.get(id) || BUILTIN.get(id); if (it) Object.assign(it, cleanSpec(o)); } }
  const MEAS = [['chest', 'Chest', ['tops', 'jackets', 'dresses']], ['waist', 'Waist', ['dresses', 'bottoms']], ['hips', 'Hips', ['dresses', 'bottoms']], ['length', 'Length', ['tops', 'jackets', 'dresses', 'bottoms']], ['inseam', 'Inseam', ['bottoms']]];
  const canSize = it => !!it && Sizes.SIZED.includes(it.cat);
  const sizeName = it => { const p = it.size && Sizes.parse(it.size, it.cat); return p ? p.label : it.meas ? 'Measured' : 'My size'; };
  function openPanel(panel) {
    if (ui.fitting) endFit(true);
    if (panel.id !== 'body') { const it = itemById(panel.id); if (!canSize(it)) return; if (!isWorn(it.id)) wearDirect(it); ui.cat = it.cat; ui.group = catInfo(it.cat).g; } else { ui.cat = 'body'; ui.group = 'base'; }
    ui.panel = panel; ui.zoom = false;
    renderCats(); renderDrawer(); renderStage(); applyVB(true); drawerIn.scrollTop = 0;
  }
  function closePanel() { ui.panel = null; ui.zoom = null; sfx('ding'); renderDrawer(); renderStage(); applyVB(true); }
  const unitSeg = () => `<div class="seg sm" role="group" aria-label="Units">${['cm', 'in'].map(u => `<button type="button" data-unit="${u}" class="${unit() === u ? 'on' : ''}" aria-pressed="${unit() === u}">${u}</button>`).join('')}</div>`;
  function renderSizes() {
    if (ui.panel.id === 'body') renderBodySizes();
    else { const it = itemById(ui.panel.id); if (!canSize(it)) { ui.panel = null; return renderDrawer(); } renderPieceSize(it); }
    // on a phone the sizes are one long row: bring the picked one into sight
    const row = $('.measure .chips', drawerIn), on = row && $('.on', row); if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }
  function renderBodySizes() {
    const m = modelItem(), b = curBody(), names = { h: 'Height', bust: 'Bust', waist: 'Waist', hips: 'Hips' };
    const say = b => { const t = Sizes.pick(b, 'tops'), l = Sizes.pick(b, 'bottoms'); return t === l ? `Wears a size <b>${t}</b> (US ${Sizes.usOf(b)}).` : `Wears a <b>${t}</b> on top and a <b>${l}</b> below.`; };
    drawerIn.innerHTML = `<div class="fit measure">
      <div class="fit-title"><span class="px">MEASUREMENTS</span>${unitSeg()}<button type="button" class="chip on" data-pdone="1">Done</button></div>
      <p class="fit-hint say" id="bdSay" aria-live="polite">${say(b)}</p>
      <div class="chips" id="bdSet">${Object.entries(Sizes.LETTER).filter(([k]) => k !== '4XL').map(([k, v]) => `<button type="button" class="chip${['bust', 'waist', 'hips'].every((q, i) => Math.abs(b[q] - v[i]) < .6) ? ' on' : ''}" data-bset="${k}">${k}</button>`).join('')}</div>
      ${Object.keys(names).map(k => `<label class="slider val"><span>${names[k]}</span><input type="range" id="bd_${k}" min="${Sizes.LIMITS[k][0]}" max="${Sizes.LIMITS[k][1]}" step="1" value="${Math.round(b[k])}"><output id="bo_${k}">${Sizes.show(b[k], unit(), k === 'h')}</output></label>`).join('')}
      <div class="fit-row"><button type="button" class="chip" data-breset="1">Back to standard</button></div>
      <p class="fit-hint">${m ? 'Your photo is never reshaped: height sets how tall you stand in the room, and the rest decides how each size fits.' : 'The doll takes this height and build, and clothes sit by their size.'}</p>
    </div>`;
    let raf = 0;
    const put = nb => { if (m) m.body = nb; else S.avatar.body = nb; };
    for (const k of Object.keys(names)) {
      const el = $('#bd_' + k);
      el.addEventListener('input', () => {
        const nb = { ...curBody(), [k]: +el.value }; put(nb); $('#bo_' + k).textContent = Sizes.show(nb[k], unit(), k === 'h'); $('#bdSay').innerHTML = say(nb);
        $$('#bdSet .chip').forEach(c => c.classList.toggle('on', ['bust', 'waist', 'hips'].every((q, i) => Math.abs(nb[q] - Sizes.LETTER[c.dataset.bset][i]) < .6)));
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderStage(); applyVB(false); });
      });
      el.addEventListener('change', saveBody);
    }
  }
  function saveBody() { const m = modelItem(); if (m) { Store.updateItem(m).catch(e => toast(errMsg(e))); renderStage(); } else changed(false); applyVB(false); }
  function renderPieceSize(it) {
    const b = curBody(), e = ART.sizeOf(it, b), p = it.size && Sizes.parse(it.size, it.cat), cur = p ? p.label : '';
    const list = (it.sizes || []).map(s => [s, (Sizes.parse(s, it.cat) || {}).label || s]), offered = list.length ? list : Object.keys(Sizes.LETTER).map(k => [k, k]);
    const listed = offered.some(o => o[1] === cur), u = unit(), num = v => v ? u === 'in' ? Math.round(v / 2.54 * 4) / 4 : v : '';
    drawerIn.innerHTML = `<div class="fit measure">
      <div class="fit-title"><span class="px">SIZE</span><b>${esc(it.name)}</b><button type="button" class="chip on" data-pdone="1">Done</button></div>
      <p class="fit-hint say" aria-live="polite">On this model: <b>${esc(Sizes.words(it.cat, e))}</b></p>
      <div class="chips">${[['', `My size (${Sizes.pick(b, it.cat)})`], ...offered].map(([v, l]) => `<button type="button" class="chip${(v ? l === cur : !cur && !it.meas) ? ' on' : ''}" data-psize="${esc(v)}">${esc(l)}</button>`).join('')}
        <input class="chip-in${cur && !listed ? ' on' : ''}" id="szIn" maxlength="24" autocomplete="off" autocapitalize="characters" placeholder="US 6, EU 38, 27/32" aria-label="Another size" value="${cur && !listed ? esc(cur) : ''}"></div>
      <div class="field-label">LENGTH</div>
      <div class="seg sm">${[['petite', 'Petite'], ['', 'Regular'], ['tall', 'Tall']].map(([k, l]) => `<button type="button" data-plen="${k}" class="${(it.len || '') === k ? 'on' : ''}" aria-pressed="${(it.len || '') === k}">${l}</button>`).join('')}</div>
      <details class="fit-angle"${it.meas || ui.panel.open ? ' open' : ''}><summary class="field-label">MEASURED THE PIECE ITSELF?</summary>
        <p class="fit-hint">Measure all the way around for chest, waist and hips, and from the ${it.cat === 'bottoms' ? 'waistband' : 'shoulder'} down for length. Fill in what you know; it counts more than the size.</p>
        <div class="meas">${MEAS.filter(x => x[2].includes(it.cat)).map(([k, l]) => `<label><span>${l}</span><input type="number" inputmode="decimal" min="0" step="any" id="ms_${k}" data-ms="${k}" value="${num(it.meas && it.meas[k])}"><i>${u}</i></label>`).join('')}${unitSeg()}</div>
      </details>
    </div>`;
    const put = spec => { setSpec(it, { size: it.size, len: it.len, meas: it.meas, ...spec }); renderStage(); renderDrawer(); };
    const inp = $('#szIn');
    inp.addEventListener('change', () => {
      const v = inp.value.trim(); if (!v) return put({ size: '' });
      if (!Sizes.parse(v, it.cat)) { toast('That size isn’t one I know. Try M, US 6, EU 38, UK 10 or 27/32.'); return; }
      sfx('tick'); put({ size: v });
    });
    $$('[data-ms]', drawerIn).forEach(el => el.addEventListener('change', () => {
      const m = { ...it.meas }, v = parseFloat(el.value); if (v > 0) m[el.dataset.ms] = Math.min(240, u === 'in' ? Math.round(v * 25.4) / 10 : v); else delete m[el.dataset.ms];
      ui.panel.open = true; put({ meas: m });
    }));
  }
  function panelClick(b) {
    if (b.dataset.panel) { sfx('group'); openPanel({ id: b.dataset.panel }); return true; }
    if (!ui.panel) return false;
    if (b.dataset.pdone) { closePanel(); return true; }
    if (b.dataset.unit) { S.settings.unit = b.dataset.unit; sfx('tick'); scheduleSave(); renderDrawer(); return true; }
    const m = modelItem(), put = nb => { if (m) { if (nb) m.body = nb; else delete m.body; } else S.avatar.body = nb; };
    if (b.dataset.bset) { const v = Sizes.LETTER[b.dataset.bset]; sfx('wear'); put({ h: curBody().h, bust: v[0], waist: v[1], hips: v[2] }); saveBody(); renderDrawer(); return true; }
    if (b.dataset.breset) { sfx('flip'); put(null); saveBody(); renderDrawer(); return true; }
    const it = itemById(ui.panel.id); if (!canSize(it)) return false;
    const spec = s => { sfx('tick'); setSpec(it, { size: it.size, len: it.len, meas: it.meas, ...s }); renderStage(); renderDrawer(); return true; };
    if (b.dataset.psize !== undefined) return spec(b.dataset.psize ? { size: b.dataset.psize } : { size: '', meas: null });
    if (b.dataset.plen !== undefined) return spec({ len: b.dataset.plen });
    return false;
  }
  function renderRoom() {
    const av = S.avatar;
    drawerIn.innerHTML = '<div class="grid">' + groupLabel('ROOM') + ART.ROOMS.map(r => svgTile(`data-av="room" data-v="${r.id}"`, '0 0 100 100', r.scene ? `<svg x="0" y="0" width="100" height="100" viewBox="-160 230 720 720">${ART.room({ room: r.id })}</svg>` : `<rect width="100" height="100" fill="${r.thumb || r.wall}"/><ellipse cx="50" cy="84" rx="40" ry="10" fill="${r.rug}" stroke="#3a1d3f" stroke-opacity=".3"/>`, r.name, av.room === r.id, 'room')).join('') + '</div>';
  }
  function renderClosetTheme() {
    const cur = S.settings.closet || 'grape';
    drawerIn.innerHTML = '<div class="grid">' + groupLabel('CLOSET') + CLOSETS.map(([id, n]) => cell(`<button type="button" class="tile swatch-tile${cur === id ? ' on' : ''}" data-closet="${id}" aria-label="${esc(n)}" aria-pressed="${cur === id}"><span class="th-prev th-${id}"></span></button>`, n)).join('') + '</div>';
  }
  function renderBackdrop() {
    const cur = S.settings.backdrop || 'leopard';
    Object.keys(LEOS).forEach(leoArt);
    drawerIn.innerHTML = '<div class="grid">' + groupLabel('BACKDROP') + BACKDROPS.map(([id, n]) => cell(`<button type="button" class="tile swatch-tile${cur === id ? ' on' : ''}" data-backdrop="${id}" aria-label="${esc(n)}" aria-pressed="${cur === id}"><span class="th-prev bd-prev bd-${id}"></span></button>`, n)).join('') + '</div>';
  }
  // Bras and panties: a style and a colour. The style is picked for the outfit whenever the outfit
  // changes (see autoUnder), and any other style can still be chosen by hand.
  const UNDER_VB = { bras: '108 196 184 150', panties: '104 345 192 220' };
  function renderUnder(kind) {
    const av = S.avatar, m = modelItem(), bra = kind === 'bras';
    let h = '<div class="grid">';
    if (m) { drawerIn.innerHTML = h + note('Your photo model wears what’s in the photo. Switch to the drawn doll in <b>Body</b> to choose underwear.') + '</div>'; return; }
    const key = bra ? 'bra' : 'panty', cur = ART.underChoice(av, wornList())[key];
    const styles = bra ? ART.BRA_STYLES : ART.PANTY_STYLES;
    h += groupLabel('STYLE') + styles.map(([id, n]) => svgTile(`data-av="${key}" data-v="${id}"`, UNDER_VB[kind], ART.underIcon(av, kind, id), n, cur === id)).join('');
    h += groupLabel('COLOR') + ART.UNDER_COLORS.map(([n, c]) => swatchTile(bra ? 'braColor' : 'pantyColor', n, c, c)).join('');
    drawerIn.innerHTML = h + '</div>';
  }
  // When the clothes change in a way that changes which underwear suits them, re-pick both styles.
  let underSig = null;
  function autoUnder() {
    if (modelItem()) return;
    const worn = wornList(), f = ART.underFit(worn), sig = f.braOk + '|' + f.pantyOk;
    const re = underSig !== null && sig !== underSig;
    underSig = sig;
    const pick = ART.underChoice({ ...S.avatar, bra: 'auto', panty: 'auto' }, worn);
    if (re || (S.avatar.bra || 'auto') === 'auto') S.avatar.bra = pick.bra;
    if (re || (S.avatar.panty || 'auto') === 'auto') S.avatar.panty = pick.panty;
  }
  function renderHair() {
    const av = S.avatar, m = modelItem(), mine = ITEMS.filter(i => i.cat === 'hair'), cur = S.outfit.hair;
    let h = '<div class="grid">' + groupLabel('MY PHOTOS');
    h += iconTile('data-add="hair"', ICON.plus, 'Add photos');
    if (m) h += iconTile('data-none="hair"', ICON.none, 'Own hair', !cur, 'none');
    h += mine.map(i => photoTile(i, cur === i.id)).join('');
    if (m) h += note('Your photo model keeps its own hair until you put a hair photo on.');
    else {
      h += groupLabel('DRAWN') + Object.entries(ART.HAIR).map(([k, hh]) => svgTile(`data-av="hair" data-v="${k}"`, '56 14 288 300', ART.headOnly({ ...av, hair: k }, makeupObj()), hh.name, !cur && av.hair === k)).join('');
      h += groupLabel('COLOR') + ART.HAIR_COLORS.map(([n, c]) => swatchTile('hairColor', n, c, c)).join('');
    }
    drawerIn.innerHTML = h + '</div>';
  }

  /* ---------- wearing ---------- */
  // jewelry is worn one piece per spot (ears, choker, necklace, wrist, hair); clips and hats share the hair
  const notIn = (ids, slot) => ids.filter(id => { const j = itemById(id); return !j || ART.jewelSlot(j) !== slot; });
  function tidyOutfit(o = S.outfit) {
    const seen = new Set(o.hats ? ['hair'] : []), keep = [];
    for (const id of (o.jewelry || []).slice().reverse()) {
      const j = itemById(id), slot = j && ART.jewelSlot(j);
      if (slot && seen.has(slot)) continue;
      if (slot) seen.add(slot);
      keep.unshift(id);
    }
    o.jewelry = keep;
  }
  function wearDirect(it) {
    const cat = it.cat;
    if (cat === 'model') { S.avatar.model = it.id; return; }
    if (cat === 'jewelry') {
      const slot = ART.jewelSlot(it);
      S.outfit.jewelry = [...notIn(S.outfit.jewelry, slot), it.id];
      if (slot === 'hair') S.outfit.hats = null;
      return;
    }
    S.outfit[cat] = it.id;
    if (cat === 'hats') S.outfit.jewelry = notIn(S.outfit.jewelry, 'hair');
    if (cat === 'dresses') { S.outfit.tops = null; S.outfit.bottoms = null; }
    if (cat === 'tops' || cat === 'bottoms') S.outfit.dresses = null;
  }
  function toggleWear(id) {
    const it = itemById(id);
    if (!it) return;
    if (it.cat === 'jewelry') {
      if (S.outfit.jewelry.includes(id)) S.outfit.jewelry = S.outfit.jewelry.filter(x => x !== id);
      else wearDirect(it);
    } else if (S.outfit[it.cat] === id) S.outfit[it.cat] = null;
    else wearDirect(it);
    try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.isActive)) navigator.vibrate(8); } catch (e) { }
    changed();
    sfx(isWorn(id) ? 'wear' : 'off');
    if (isWorn(id)) burst(it.cat);
  }
  function changed(full) {
    tidyOutfit(); autoUnder(); renderStage(); renderCats();
    if (full) renderDrawer(); else updateSelection();
    scheduleSave();
  }
  function updateSelection() {
    if (ui.fitting) return;
    if (ui.cat === 'search') {   // never redraw here: that would drop the search box's focus
      const worn = new Set(CLOTHING.flatMap(c => idsWorn(c)));
      $$('[data-wear]', drawerIn).forEach(t => { const on = worn.has(t.dataset.wear); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
      return updateLabel();
    }
    if (CLOTHING.includes(ui.cat) && ui.cat !== 'hair') {
      const worn = new Set(idsWorn(ui.cat));
      $$('[data-wear]', drawerIn).forEach(t => { const on = worn.has(t.dataset.wear); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
      const n = $('[data-none]', drawerIn); if (n) { n.classList.toggle('on', !worn.size); n.setAttribute('aria-pressed', !worn.size); }
    } else renderDrawer();
  }
  function cycle(dir) {
    if (ui.fitting || ui.cat === 'search') return;
    sfx('swipe');
    const cat = ui.cat;
    if (cat === 'room' || cat === 'closet' || cat === 'backdrop' || cat === 'bras' || cat === 'panties') {
      const under = cat === 'bras' || cat === 'panties', key = cat === 'room' || cat === 'closet' || cat === 'backdrop' ? cat : cat === 'bras' ? 'bra' : 'panty';
      const obj = cat === 'closet' || cat === 'backdrop' ? S.settings : S.avatar;
      const list = cat === 'room' ? ART.ROOMS.map(r => r.id) : cat === 'closet' ? CLOSETS.map(c => c[0]) : cat === 'backdrop' ? BACKDROPS.map(c => c[0]) : (cat === 'bras' ? ART.BRA_STYLES : ART.PANTY_STYLES).map(x => x[0]);
      const cur = under ? ART.underChoice(S.avatar, wornList())[key] : obj[key];
      obj[key] = list[(Math.max(0, list.indexOf(cur)) + dir + list.length) % list.length];
      if (cat === 'closet') applyCloset();
      if (cat === 'backdrop') applyBackdrop();
      return changed(true);
    }
    if (isGlam(cat)) {
      const list = [null, ...allShades(ui.mk).map(s => s.id)];
      const i = list.indexOf(S.makeup[ui.mk] || null);
      S.makeup[ui.mk] = list[(i + dir + list.length) % list.length];
      return changed();
    }
    if (cat === 'body') {
      const ids = ['doll', ...ITEMS.filter(i => i.cat === 'model').map(i => i.id)];
      if (ids.length > 1) { const i = Math.max(0, ids.indexOf(S.avatar.model || 'doll')); S.avatar.model = ids[(i + dir + ids.length) % ids.length]; }
      else S.avatar.skin = (S.avatar.skin + dir + ART.SKIN.length) % ART.SKIN.length;
      return changed(true);
    }
    if (cat === 'hair') {
      const photos = ITEMS.filter(i => i.cat === 'hair').map(i => 'p:' + i.id);
      const list = modelItem() ? ['own', ...photos] : [...Object.keys(ART.HAIR).map(k => 's:' + k), ...photos];
      const cur = S.outfit.hair ? 'p:' + S.outfit.hair : modelItem() ? 'own' : 's:' + S.avatar.hair;
      const next = list[(Math.max(0, list.indexOf(cur)) + dir + list.length) % list.length];
      if (next.startsWith('p:')) S.outfit.hair = next.slice(2);
      else { S.outfit.hair = null; if (next.startsWith('s:')) S.avatar.hair = next.slice(2); }
      return changed(true);
    }
    const inR = pool(cat).filter(i => inRack(i, rack())), list = [null, ...(inR.length ? inR : pool(cat)).map(i => i.id)];
    const cur = idsWorn(cat).at(-1) || null;
    const next = list[(list.indexOf(cur) + dir + list.length) % list.length];
    if (cat === 'jewelry') { S.outfit.jewelry = S.outfit.jewelry.filter(x => x !== cur); if (next) wearDirect(itemById(next)); }   // the other pieces stay on
    else if (next) wearDirect(itemById(next)); else S.outfit[cat] = null;
    changed();
    const t = next ? $(`[data-wear="${next}"]`, drawerIn) : $('[data-none]', drawerIn);
    if (t) { revealIn(t.closest('.grid'), t, true); revealIn(drawerIn, t); }
  }
  // AUTO DRESS picks a style each time, then fills the outfit with pieces (and makeup) whose names suit it.
  // Your own pieces come first when they fit; a section with nothing that suits the style falls back to anything.
  const VIBES = [
    { name: 'Y2K', re: /velour|low-rise|baby tee|tube|tint|butterfly|platform|jelly|shield|chrome|halter|denim mini|bucket|star|heart|cargo|crossbody|baguette/i, p: { glasses: .55, bags: .55, jewelry: 2 },
      mk: { eyes: /ice|lilac|silver|shimmer|pink/i, liner: /white|blue|purple|pink/i, lips: /frost|gloss|clear|lavender|bubblegum/i, nails: /chrome|holo|baby|lime|sky/i } },
    { name: 'Preppy', re: /plaid|pleated|blazer|cardigan|loafer|mary jane|pearl|headband|argyle|vest|tennis|knee socks|turtleneck|beret|gingham|bow|tote|wire frames|square/i, p: { socks: .55, jackets: .5, hats: .35 },
      mk: { eyes: /peach|champagne|rose gold/i, liner: /brown|black/i, lips: /nude|mocha|brick|clear|cherry/i, nails: /french|nude|cherry/i } },
    { name: 'Party', re: /sequin|satin|gold|chrome|silver|slip|tube|sandal|hoops|pearl|tiara|party|gown|lamé|thigh|cat-eye|baguette|cushion|choker|drops|heart ring/i, p: { dresses: .55, bags: .6, rings: .75, jewelry: 3, glasses: .1 },
      mk: { eyes: /glitter|gold|silver|champagne|shimmer/i, liner: /black|gold/i, lips: /cherry|red carpet|berry|gloss/i, nails: /glitter|chrome|gold|cherry/i } },
    { name: 'Cozy', re: /fuzzy|fur|puffer|sweater|beanie|warmer|track|velour|cardigan|turtleneck|fluffy|crew|tote|wide-leg|shrug|cord/i, p: { jackets: .7, hats: .5, socks: .5, glasses: .1 },
      mk: { eyes: /peach|bronze|champagne|gold/i, cheeks: /peach|bronze|apricot/i, lips: /nude|mocha|peach/i, nails: /nude|mint|peach/i } },
    { name: 'Grunge', re: /black|leather|moto|fishnet|camo|cargo|boots|red plaid|thigh|choker|chains|square|beanie|tights|stripe|zebra/i, p: { jackets: .6, socks: .55, dresses: .15 },
      mk: { eyes: /smoky|navy|grape/i, liner: /black/i, lips: /berry|black cherry|grape|mocha|brick/i, nails: /black|navy/i } },
    { name: 'Sweet', re: /gingham|strawberry|floral|polka|bow|ruffle|babydoll|pink|cherry|heart|puff sleeve|mary jane|flats|pearl|lilac|butterfly/i, p: { dresses: .45, hats: .45, socks: .45 },
      mk: { eyes: /pink|peach|lilac|rose/i, cheeks: /pink|peach|rose/i, lips: /bubblegum|pink|peach|clear/i, nails: /bubblegum|lilac|baby|french|hot pink/i } },
    { name: 'Western', re: /cowgirl|denim|leopard|cow|plaid|boots|flares|bandana|suede|gold hoops|turquoise/i, p: { hats: .65, jackets: .4, dresses: .15 },
      mk: { eyes: /bronze|gold|peach|sunset/i, lips: /brick|mocha|cherry|red|coral/i, nails: /cherry|red|coral/i } },
    { name: '2026 Runway', era: '2026', p: { jackets: .5, glasses: .4, bags: .65, jewelry: 1.5, dresses: .3 },
      mk: { eyes: /bronze|champagne|gold|peach/i, lips: /cherry|brick|mocha|berry/i, nails: /cherry|nude|french/i } },
    { name: '2019 Runway', era: '2019', p: { jackets: .45, hats: .45, glasses: .5, bags: .6, jewelry: 1, dresses: .25 },
      mk: { eyes: /lilac|pink|shimmer|peach/i, lips: /gloss|peach|nude|clear/i, nails: /lime|lilac|baby|sky/i } },
    { name: '2016 Runway', era: '2016', p: { jackets: .5, glasses: .4, hats: .3, bags: .5, jewelry: 1, dresses: .25 },
      mk: { eyes: /bronze|smoky|champagne/i, lips: /mocha|nude|berry|brick/i, nails: /nude|black|navy/i } },
    { name: 'Holiday', era: 'holiday', p: { jackets: .4, hats: .65, glasses: .05, bags: .5, socks: .45, jewelry: 2, dresses: .5 },
      mk: { eyes: /gold|champagne|glitter|shimmer/i, liner: /black|gold/i, cheeks: /rose|pink/i, lips: /cherry|red carpet|berry/i, nails: /cherry|gold|glitter/i } },
    { name: 'Originals', era: 'orig', p: { jackets: .4, hats: .45, glasses: .5, bags: .55, socks: .45, jewelry: 1.5, dresses: .35 },
      mk: { eyes: /glitter|lilac|shimmer|ice/i, lips: /gloss|bubblegum|lavender|frost/i, nails: /holo|chrome|glitter|lilac/i } },
    { name: 'Anything goes', re: null, p: {}, mk: {} },
  ];
  // one per style of the brand collection
  const STYLE_VIBES = [
    { style: 'staples', p: { jackets: .4, bags: .6, glasses: .3, hats: .15, jewelry: 1, dresses: .2 }, mk: { eyes: /champagne|peach/i, lips: /nude|clear|mocha/i, nails: /nude|french/i } },
    { style: 'academia', p: { jackets: .65, bags: .6, glasses: .3, hats: .25, socks: .3, jewelry: 1, dresses: .25 }, mk: { eyes: /bronze|smoky|champagne/i, liner: /brown|black/i, lips: /brick|berry|mocha|black cherry/i, nails: /cherry|nude|black/i } },
    { style: 'boho', p: { jackets: .35, bags: .65, glasses: .3, hats: .45, socks: .05, jewelry: 2, dresses: .45 }, mk: { eyes: /bronze|gold|peach|sunset/i, cheeks: /bronze|peach|apricot/i, lips: /nude|peach|coral|mocha/i, nails: /nude|peach|coral/i } },
    { style: 'cottage', p: { jackets: .35, bags: .6, glasses: .05, hats: .45, socks: .2, jewelry: 1, dresses: .5 }, mk: { eyes: /peach|pink|rose/i, cheeks: /pink|peach|rose/i, lips: /pink|peach|clear|cherry/i, nails: /baby|french|mint|peach/i } },
    { style: 'downtown', p: { jackets: .6, bags: .7, glasses: .5, hats: .2, socks: .1, jewelry: 1, dresses: .35 }, mk: { eyes: /smoky|bronze|champagne/i, liner: /black/i, lips: /cherry|red carpet|mocha|brick/i, nails: /cherry|black|chrome/i } },
    { style: 'brooklyn', p: { jackets: .5, bags: .55, glasses: .45, hats: .5, socks: .45, jewelry: 1, dresses: .25 }, mk: { eyes: /ice|lilac|grape|shimmer/i, liner: /blue|white|black/i, lips: /gloss|clear|mocha/i, nails: /lime|sky|chrome|black/i } },
    { style: 'montreal', p: { jackets: .9, bags: .6, glasses: .15, hats: .65, socks: .3, jewelry: 1, dresses: .1 }, mk: { eyes: /champagne|bronze|navy/i, cheeks: /rose|pink/i, lips: /berry|nude|brick/i, nails: /navy|nude|cherry/i } },
    { style: 'coquette', p: { jackets: .4, bags: .55, glasses: .1, hats: .3, socks: .5, jewelry: 2, dresses: .45 }, mk: { eyes: /pink|lilac|glitter|rose/i, cheeks: /pink|rose/i, lips: /bubblegum|gloss|pink|frost/i, nails: /bubblegum|french|baby|hot pink/i } },
  ];
  let lastVibe = null;
  function shuffle() {
    sfx('shuffle');
    const before = clone({ outfit: S.outfit, makeup: S.makeup });
    const rand = a => a[Math.floor(Math.random() * a.length)];
    // with a style picked on the hanger tile, stay in it; otherwise the brand styles come up a little more often
    const styles = shopOn() ? STYLE_VIBES.filter(v => SHOP_STYLES.some(x => x[0] === v.style)) : [], picked = styles.find(v => 's:' + v.style === rack());
    let from = picked ? [picked] : styles.length && Math.random() < .6 ? styles : VIBES;
    // pieces marked "keep on" stay, and set the style when they come from one
    const kept = CLOTHING.filter(c => c !== 'hair').flatMap(c => idsWorn(c)).filter(isKept).map(itemById).filter(Boolean), K = cat => (kept.find(i => i.cat === cat) || {}).id || null;
    const near = !picked && kept.length ? styles.filter(v => kept.some(i => i.style === v.style)) : []; if (near.length) from = near;
    let V; do V = rand(from); while (V === lastVibe && from.length > 1);
    lastVibe = V;
    const vName = V.style ? SHOP_STYLES.find(x => x[0] === V.style)[1] : V.name, P = { dresses: .25, socks: .4, jackets: .35, hats: .3, glasses: .3, bags: .4, rings: .3, jewelry: 2, ...V.p };
    const suits = i => V.style ? i.style === V.style : V.era ? i.era === V.era : !V.re || V.re.test(i.name);
    // must: always fill this section; otherwise leave it empty when nothing suits the style
    const pick = (cat, must) => {
      if (K(cat)) return K(cat);
      const shop = shopRack(cat);
      if (V.style) {   // a thin rail is filled out with the everyday staples
        const own = shop.filter(suits), base = shop.filter(i => i.style === 'staples');
        const p = own.length >= (must ? 3 : 1) ? own : must ? [...own, ...own, ...base] : [];
        if (p.length || !must) return p.length ? rand(p).id : null;
      }
      const mine = ITEMS.filter(i => i.cat === cat), st = [...shop, ...(S.settings.starter ? ART.CATALOG.filter(i => i.cat === cat) : [])];
      const mV = mine.filter(suits), sV = st.filter(suits);
      let p = mV.length && (Math.random() < .7 || !sV.length) ? mV : sV;
      if (!p.length && must) p = mine.length && (Math.random() < .7 || !st.length) ? mine : st;
      return p.length ? rand(p).id : null;
    };
    const maybe = cat => K(cat) || Math.random() < P[cat] ? pick(cat, !V.re && !V.era && !V.style) : null;
    const o = { tops: null, jackets: null, bottoms: null, dresses: null, socks: null, shoes: null, bags: null, hats: null, glasses: null, jewelry: [], rings: null, hair: S.outfit.hair, tuck: Math.random() < .3, shoesOver: Math.random() < .3 };
    if (K('dresses') || (!K('tops') && !K('bottoms') && pool('dresses').length && (Math.random() < P.dresses || !pool('tops').length))) o.dresses = pick('dresses', true);
    else { o.tops = pick('tops', true); o.bottoms = pick('bottoms', true); }
    o.shoes = pick('shoes', true);
    for (const c of ['socks', 'jackets', 'hats', 'glasses', 'bags', 'rings']) o[c] = maybe(c);
    if (o.shoesOver && (o.dresses || !o.bottoms || /skirt|mini|midi|maxi|dress|tutu/i.test((itemById(o.bottoms) || {}).name || ''))) o.shoesOver = false;   // boots go over trousers, not over a hem
    const jp = pool('jewelry').filter(suits), jAll = jp.length ? jp : pool('jewelry'), jk = kept.filter(i => i.cat === 'jewelry');
    if (jk.some(i => ART.jewelSlot(i) === 'hair')) o.hats = null;
    const slots = new Set(o.hats ? ['hair'] : []); for (const j of jk) { slots.add(ART.jewelSlot(j)); o.jewelry.push(j.id); }
    for (let i = 0, n = Math.floor(Math.random() * (P.jewelry + 1)); i < n && jAll.length; i++) {
      const j = rand(jAll), slot = ART.jewelSlot(j);
      if (!slots.has(slot)) { slots.add(slot); o.jewelry.push(j.id); }
    }
    S.outfit = o;
    const mk = (t, p) => { if (Math.random() >= p) return null; const all = allShades(t), re = V.mk[t], m = re ? all.filter(x => re.test(x.name)) : []; return all.length ? rand(m.length ? m : all).id : null; };
    S.makeup = { eyes: mk('eyes', .8), liner: mk('liner', .6), cheeks: mk('cheeks', .8), lips: mk('lips', .9), nails: mk('nails', .6), toes: mk('toes', .5) };
    flash();
    changed(true);
    burst(null, true);
    toast(V.re || V.era || V.style ? `${vName} look!` : 'New look!', { action: 'Undo', onAction: () => { S.outfit = before.outfit; S.makeup = before.makeup; changed(true); } });
  }
  // wear a piece, keep it on, and dress the rest around it
  function dressAround(it) {
    if (!isWorn(it.id)) wearDirect(it);
    if (!S.settings.keep.includes(it.id)) S.settings.keep = [...S.settings.keep.filter(isWorn), it.id];
    shuffle();
  }
  function undress() {
    const before = clone(S.outfit);
    S.outfit = { tops: null, jackets: null, bottoms: null, dresses: null, socks: null, shoes: null, bags: null, hats: null, glasses: null, jewelry: [], rings: null, hair: S.outfit.hair, tuck: S.outfit.tuck, shoesOver: S.outfit.shoesOver };
    sfx('undress');
    changed(true);
    toast('Undressed', { action: 'Undo', onAction: () => { S.outfit = before; changed(true); } });
  }

  /* ---------- fitting a photo piece / aligning a photo model ---------- */
  function fitItem() { return ui.fitting ? ITEMS.find(i => i.id === ui.fitting.id) || SHOPBY.get(ui.fitting.id) || null : null; }
  const keepAspect = it => { if (it.cat === 'model' && it.fit) it.fit.h = it.fit.w * it.ih / it.iw; };   // models never stretch
  function startFit(it) {
    ui.panel = null;
    if (!isWorn(it.id)) wearDirect(it);
    if (!it.fit) it.fit = defaultFit(it.cat, it.sub, it.iw, it.ih);
    keepAspect(it);
    const isModel = it.cat === 'model';
    ui.fitting = { id: it.id, orig: clone(it.fit), origA: it.anchors ? clone(it.anchors) : null, origN: clone(it.nailPts || []), mode: isModel && it.anchors ? 'points' : 'photo', sym: true, drag: null, nsel: -1, nview: 'left' };
    ui.cat = isModel ? 'body' : it.cat;
    screenEl.classList.add('fitting'); document.body.classList.add('is-fitting');
    setFull(false);
    renderCats(); renderStage(); renderDrawer(); applyVB(true);
    scheduleSave();
    if (isModel && !it.anchors) runAutoMatch(it, true);
  }
  function endFit(save) {
    const it = fitItem(), f = ui.fitting;
    ui.fitting = null;
    fptr.clear();
    screenEl.classList.remove('fitting'); document.body.classList.remove('is-fitting');
    if (it && f) {
      if (!save) { it.fit = clone(f.orig); if (f.origA) it.anchors = clone(f.origA); else delete it.anchors; it.nailPts = clone(f.origN || []); }
      if (save && it.shop) { (S.settings.fits || (S.settings.fits = {}))[it.id] = it.fv ? { ...clone(it.fit), v: it.fv } : clone(it.fit); sfx('ding'); scheduleSave(); }
      else if (save) { learnFit(it); sfx('ding'); Store.updateItem(it).catch(e => toast(errMsg(e))); }
      else sfx('off');
    }
    renderCats(); renderStage(); renderDrawer(); applyVB(true);
  }
  const cancelFit = () => endFit(false);
  async function runAutoMatch(it, quiet) {
    // dots the player placed for the top of the head and the ankles are kept, and the rest are read between them
    const mv = (ui.fitting && ui.fitting.moved) || {}, A0 = it.anchors;
    const ref = A0 && (mv.crown || mv.anL || mv.anR) ? { crown: A0.crown, an: [A0.anL, A0.anR] } : null;
    const a = await autoMatch(it, ref);
    if (a && ref) { a.crown = clone(A0.crown); if (mv.anL || mv.anR) { a.anL = clone(A0.anL); a.anR = clone(A0.anR); } }
    if (!ui.fitting || fitItem() !== it) return;
    if (a) {
      if (it.anchors && it.anchors.ring) a.ring = it.anchors.ring;
      // arm joints the outline couldn't show (arms against the body) keep where the player put them
      for (const k of ARM_KEYS) if (!a[k] && it.anchors && it.anchors[k]) a[k] = it.anchors[k];
      it.anchors = a; ui.fitting.mode = 'points';
      sfx('magic');
    }
    renderStage(); renderDrawer();
    if (a && ref && !quiet) toast('Matched the body between your head and ankle dots. Drag any dot that\'s off.', { ms: 4500 });
    else if (!quiet || !a) toast(a ? 'Body points placed from your photo. Drag any dot that\'s off.' : 'Couldn\'t read the outline. Drag the dots into place.', { ms: 4500 });
    else toast('Check the pink dots sit on your body, then tap SAVE FIT.', { ms: 5000 });
  }
  // keep body points attached to the photo while it moves, scales or turns
  function moveAnchors(it, f0, a0) {
    if (!a0) return;
    const sc = it.fit.h / f0.h, dr = ((it.fit.r || 0) - (f0.r || 0)) * Math.PI / 180, c = Math.cos(dr), sn = Math.sin(dr), out = {};
    for (const k of Object.keys(a0)) { const dx = (a0[k][0] - f0.cx) * sc, dy = (a0[k][1] - f0.cy) * sc; out[k] = [f1(it.fit.cx + dx * c - dy * sn), f1(it.fit.cy + dx * sn + dy * c)]; }
    it.anchors = out;
  }
  // the model photo's see-through mask, kept while lining it up, and the mapping between it and the stage
  const alphaCache = new Map();
  async function modelAlpha(it) {
    const key = it.id + ':' + (it.iw || 0) + 'x' + (it.ih || 0);
    if (!alphaCache.has(key)) alphaCache.set(key, (async () => {
      const img = await loadImg(imageURL(it.id));
      const cw = img.naturalWidth, ch = img.naturalHeight;
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const cx2 = cv.getContext('2d', { willReadFrequently: true }); cx2.drawImage(img, 0, 0);
      const d = cx2.getImageData(0, 0, cw, ch).data, a = new Uint8Array(cw * ch);
      for (let p = 0; p < a.length; p++) a[p] = d[p * 4 + 3];
      return { a, cw, ch };
    })().catch(e => { alphaCache.delete(key); throw e; }));
    const { a, cw, ch } = await alphaCache.get(key);
    const f = it.fit, flip = !!f.flip, rr = (f.r || 0) * Math.PI / 180, cs = Math.cos(rr), sn = Math.sin(rr);
    return {
      cw, ch, A: (u, v) => a[v * cw + u],
      toStage: (u, v) => { const lx = ((flip ? cw - u : u) / cw - .5) * f.w, ly = (v / ch - .5) * f.h; return [f.cx + lx * cs - ly * sn, f.cy + lx * sn + ly * cs]; },
      toPhoto: (x, y) => { const dx = x - f.cx, dy = y - f.cy, lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs, u = (lx / f.w + .5) * cw; return [flip ? cw - u : u, (ly / f.h + .5) * ch]; },
    };
  }
  // slide a side body point along its row onto the nearest edge of the cut-out (within reach)
  async function snapToOutline(it, key) {
    if (!it.anchors || !it.anchors[key]) return false;
    let m; try { m = await modelAlpha(it); } catch (e) { return false; }
    const [u0, v0] = m.toPhoto(...it.anchors[key]), v = Math.round(v0);
    if (v < 0 || v >= m.ch) return false;
    // only edges whose inside faces the partner dot count: the body's own side, not a hand hanging beside it
    const pk = key.slice(0, -1) + (key.slice(-1) === 'L' ? 'R' : 'L'), partner = it.anchors[pk];
    const inward = partner ? Math.sign(m.toPhoto(...partner)[0] - u0) || 1 : 1;
    const reach = Math.max(6, Math.round(m.cw * .08)), on = u => u >= 0 && u < m.cw && m.A(u, v) > 40;
    const edge = u => inward > 0 ? !on(u) && on(u + 1) : on(u) && !on(u + 1);
    let best = null;
    for (let d = 0; d <= reach && best == null; d++) for (const u of [Math.round(u0) - d, Math.round(u0) + d]) if (edge(u)) { best = u + .5; break; }
    if (best == null) return false;
    it.anchors[key] = m.toStage(best, v).map(f1);
    return true;
  }
  // the solid stretches of the cut-out along photo row v: [[start, end], ...]
  function runsOn(m, v, min = 3) {
    const out = []; let st = -1;
    for (let u = 0; u <= m.cw; u++) {
      const on = u < m.cw && m.A(u, v) > 40;
      if (on && st < 0) st = u;
      if (!on && st >= 0) { if (u - st >= min) out.push([st, u - 1]); st = -1; }
    }
    return out;
  }
  // centre an elbow or wrist dot across the arm it was dropped on (only on a stretch narrow enough to be an arm)
  async function snapToArm(it, key) {
    if (!it.anchors || !it.anchors[key]) return false;
    let m; try { m = await modelAlpha(it); } catch (e) { return false; }
    const [u0, v0] = m.toPhoto(...it.anchors[key]), v = Math.round(v0);
    if (v < 0 || v >= m.ch) return false;
    const reach = Math.round(m.cw * .05), A = allPoints(it), body = Math.abs(m.toPhoto(...A.hiR)[0] - m.toPhoto(...A.hiL)[0]) || m.cw / 2;
    const run = runsOn(m, v).find(r => r[0] - reach <= u0 && r[1] + reach >= u0 && r[1] - r[0] < body * .45);
    if (!run) return false;
    it.anchors[key] = m.toStage((run[0] + run[1]) / 2, v).map(f1);
    return true;
  }
  // Read the cut-out photo's outline to place the body points. With `ref`, the head-top and ankle dots
  // the player placed set the body's length (a photo taken from above or below) instead of the cut-out's ends.
  async function autoMatch(it, ref) {
    try {
      const { cw, ch, A, toStage, toPhoto } = await modelAlpha(it);
      const rowHas = v => { for (let u = 0; u < cw; u += 2) if (A(u, v) > 40) return true; return false; };
      let top = 0; while (top < ch - 1 && !rowHas(top)) top++;
      let bot = ch - 1; while (bot > top && !rowHas(bot)) bot--;
      const H = bot - top; if (H < 20) return null;
      let rowAt = y => Math.max(0, Math.min(ch - 1, Math.round(top + (y - 34) / 921 * H)));
      if (ref && ref.crown && ref.an[0] && ref.an[1]) {
        const vC = toPhoto(...ref.crown)[1], vA = (toPhoto(...ref.an[0])[1] + toPhoto(...ref.an[1])[1]) / 2;
        if (vA - vC > 20) rowAt = y => Math.max(0, Math.min(ch - 1, Math.round(vC + (y - 46) / (880 - 46) * (vA - vC))));
      }
      const vw = rowAt(357); let sum = 0, n = 0;
      for (let u = 0; u < cw; u++) if (A(u, vw) > 40) { sum += u; n++; }
      const mid = n ? Math.round(sum / n) : Math.round(cw / 2), ppu = (rowAt(880) - rowAt(46)) / (880 - 46) || H / 921;
      const out = (v, dir) => { let u = mid; while (u > 0 && u < cw - 1 && A(u, v) <= 40) u += dir; while (u > 0 && u < cw - 1 && A(u + dir, v) > 40) u += dir; return u; };
      const inward = (v, dir) => { let u = dir > 0 ? 0 : cw - 1; while (u > 0 && u < cw - 1 && A(u, v) <= 40) u += dir; return u; };
      const res = {};
      // level, canonical y, scan, canonical half width, sane range
      for (const [k, y, scan, half, lo, hi] of [['sh', 240, 'out', 103, .6, 1.5], ['wa', 357, 'out', 51, .55, 1.5], ['hi', 480, 'out', 85, .6, 1.35], ['kn', 683, 'in', 63, .5, 1.7], ['an', 880, 'in', 43, .45, 1.8]]) {
        const v = rowAt(y);
        let L = scan === 'out' ? out(v, -1) : inward(v, 1), R = scan === 'out' ? out(v, 1) : inward(v, -1);
        const exp = half * ppu, dl = mid - L, dr = R - mid;
        // one side caught a hand or a hole in the cut-out: trust the side nearer the usual width
        if (Math.max(dl, dr) > Math.min(dl, dr) * 1.25) { const h = Math.abs(dl - exp) < Math.abs(dr - exp) ? dl : dr; L = mid - h; R = mid + h; }
        const got = (R - L) / 2;
        if (!(got > exp * lo && got < exp * hi)) { L = mid - exp; R = mid + exp; }
        const pL = toStage(L, v), pR = toStage(R, v), [l, r] = pL[0] <= pR[0] ? [pL, pR] : [pR, pL];
        res[k + 'L'] = l.map(f1); res[k + 'R'] = r.map(f1);
      }
      res.crown = toStage(mid, rowAt(46)).map(f1);
      res.chin = toStage(mid, rowAt(161)).map(f1);
      // elbows and wrists: where an arm hangs clear of the body, the middle of its own stretch on that row
      const m = { cw, ch, A }, bodyW = Math.abs(toPhoto(...res.hiR)[0] - toPhoto(...res.hiL)[0]) || cw / 2;
      for (const [k, y] of [['el', 360], ['wr', 519]]) {
        const v = rowAt(y), runs = runsOn(m, v), mi = runs.findIndex(r => r[0] <= mid && r[1] >= mid);
        if (mi < 0) continue;
        const arm = r => r && r[1] - r[0] < bodyW * .45 && r[1] - r[0] > bodyW * .06;
        const l = arm(runs[0]) && mi > 0 ? runs[0] : null, r = arm(runs[runs.length - 1]) && mi < runs.length - 1 ? runs[runs.length - 1] : null;
        const pts = [l, r].filter(Boolean).map(q => toStage((q[0] + q[1]) / 2, v));
        if (pts.length === 2) { pts.sort((a, b) => a[0] - b[0]); res[k + 'L'] = pts[0].map(f1); res[k + 'R'] = pts[1].map(f1); }
        else if (pts.length === 1) { const c = toStage(mid, v)[0], p = pts[0]; res[k + (p[0] < c ? 'L' : 'R')] = p.map(f1); }
      }
      return res;
    } catch (e) { return null; }
  }
  const PAIRS = [['shL', 'shR', 'Shoulders'], ['waL', 'waR', 'Waist'], ['hiL', 'hiR', 'Hips'], ['knL', 'knR', 'Knees'], ['anL', 'anR', 'Ankles']];
  // the ring-finger point: where it was marked, else where rings land by the body points
  const ringPoint = it => (it.anchors && it.anchors.ring) || ART.makeWarp(it.anchors).W(...ART.RING0).map(f1);
  // every body point, the arm joints included (where they aren't placed yet: where the arms land now)
  const allPoints = it => ART.makeWarp(it.anchors).A;
  const ARM_KEYS = Object.keys(ART.ARM0), isArmKey = k => ARM_KEYS.includes(k);
  function handlesSVG(it) {
    const A = allPoints(it), k = stageScale() || 1, r = 9 / k, fs = 11 / k;
    const dot = key => `<circle cx="${f1(A[key][0])}" cy="${f1(A[key][1])}" r="${f1(r)}" fill="#ff2f9a" fill-opacity=".9" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
    const ln = (a, b) => `<line x1="${f1(A[a][0])}" y1="${f1(A[a][1])}" x2="${f1(A[b][0])}" y2="${f1(A[b][1])}" stroke="#ff2f9a" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>`;
    const label = (x, y, t, anchor) => `<text x="${f1(x)}" y="${f1(y + fs * .35)}" text-anchor="${anchor}" font-size="${f1(fs)}" font-family="Rubik, system-ui, sans-serif" font-weight="700" fill="#fff" stroke="#2b0e47" stroke-width="${f1(3 / k)}" paint-order="stroke">${t}</text>`;
    let out = '<g pointer-events="none">' + ln('crown', 'chin');
    // a left-side label goes past any arm dot on its row, so the two never sit on each other
    const leftOf = key => Math.min(A[key][0], ...['elL', 'wrL'].filter(k => Math.abs(A[k][1] - A[key][1]) < 22 && A[k][0] < A[key][0] + r).map(k => A[k][0] - r * .4));
    for (const [a, b, name] of PAIRS) out += ln(a, b) + dot(a) + dot(b) + label(leftOf(a) - r * 1.8, A[a][1], name, 'end');
    out += dot('crown') + dot('chin') + label(A.crown[0] + r * 1.8, A.crown[1], 'Top of head', 'start') + label(A.chin[0] + r * 1.8, A.chin[1], 'Chin', 'start');
    // arms: shoulder → elbow → wrist, in teal; hollow until the player (or Auto-match) places them
    const set = key => !!(it.anchors && it.anchors[key]);
    const tl = (a, b) => `<line x1="${f1(A[a][0])}" y1="${f1(A[a][1])}" x2="${f1(A[b][0])}" y2="${f1(A[b][1])}" stroke="#16c2b0" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`;
    const tdot = key => `<circle cx="${f1(A[key][0])}" cy="${f1(A[key][1])}" r="${f1(r * .85)}" fill="${set(key) ? '#16c2b0' : '#fff'}" fill-opacity=".92" stroke="${set(key) ? '#fff' : '#16c2b0'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
    for (const sd of ['L', 'R']) out += tl('sh' + sd, 'el' + sd) + tl('el' + sd, 'wr' + sd) + tdot('el' + sd) + tdot('wr' + sd);
    out += label(A.elR[0] + r * 1.6, A.elR[1], 'Elbow', 'start') + label(A.wrR[0] + r * 1.6, A.wrR[1], 'Wrist', 'start');
    const rp = ringPoint(it);
    // the ring label drops below its dot when the wrist label would be on the same line
    const ry = Math.abs(rp[1] - A.wrR[1]) < fs * 1.4 && Math.abs(rp[0] - A.wrR[0]) < 60 ? Math.max(rp[1], A.wrR[1]) + fs * 1.3 : rp[1];
    out += `<circle cx="${f1(rp[0])}" cy="${f1(rp[1])}" r="${f1(r * .75)}" fill="#ffd84a" fill-opacity=".95" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>` + label(rp[0] + r * 1.6, ry, 'Ring', 'start');
    return out + '</g>';
  }
  // corner pins for a piece shot at an angle: drag a corner to where that corner of the piece should sit
  const pinFit = it => ART.displayFit(it, curWarp());
  function pinsSVG(it) {
    const q = ART.quadCorners(pinFit(it)), k = stageScale() || 1, r = 10 / k;
    return '<g pointer-events="none">' + q.map(p => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r)}" fill="#7a3cff" fill-opacity=".85" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`).join('') + '</g>';
  }
  function nearestPin(it, x, y) {
    const ctm = stageEl.getScreenCTM(); let best = -1, bd = 34;
    ART.quadCorners(pinFit(it)).forEach((c, i) => { const p = stageEl.createSVGPoint(); p.x = c[0]; p.y = c[1]; const m = p.matrixTransform(ctm), d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function movePin(it, i, pt) {
    const f = pinFit(it), r = -(f.r || 0) * Math.PI / 180, dx = pt[0] - f.cx, dy = pt[1] - f.cy;
    let x = dx * Math.cos(r) - dy * Math.sin(r); const y = dx * Math.sin(r) + dy * Math.cos(r);
    if (f.flip) x = -x;
    const base = ART.cornersLocal(f, false)[i], q = Array.isArray(it.fit.q) && it.fit.q.length === 8 ? it.fit.q : (it.fit.q = [0, 0, 0, 0, 0, 0, 0, 0]);
    q[i * 2] = +Math.max(-1, Math.min(1, (x - base[0]) / f.w)).toFixed(4);
    q[i * 2 + 1] = +Math.max(-1, Math.min(1, (y - base[1]) / f.h)).toFixed(4);
  }
  const NAIL_VIEWS = [['left', 'Left hand'], ['right', 'Right hand'], ['toes', 'Feet'], ['all', 'Whole photo']];
  function nailPanel(it) {
    const n = (it.nailPts || [])[ui.fitting.nsel], count = (it.nailPts || []).length;
    return `<p class="fit-hint">Tap each nail on your photo to mark it, then drag the mark onto the nail. Polish from MAKEUP is tinted onto every marked nail (toenails use the Toes shade).</p>
      <div class="chips">${NAIL_VIEWS.map(([k, l]) => `<button type="button" class="chip${ui.fitting.nview === k ? ' on' : ''}" data-nview="${k}">${l}</button>`).join('')}</div>
      ${n ? `<label class="slider"><span>Size</span><input type="range" id="nSize" min="3" max="40" step=".5" value="${f1(n.s * it.fit.h)}"></label>
      <label class="slider"><span>Angle</span><input type="range" id="nTurn" min="-180" max="180" step="1" value="${Math.round(n.a || 0)}"></label>` : ''}
      <div class="fit-row">${n ? '<button type="button" class="chip" data-ndel="1">Remove this nail</button>' : ''}${count ? `<button type="button" class="chip" data-nclear="1">Clear all ${count}</button>` : ''}</div>`;
  }
  // a nail mark's centre in stage space, and a stage point → the photo's own frame
  function nailStage(it, n) {
    const f = it.fit, r = (f.r || 0) * Math.PI / 180, x = n.u * f.w * (f.flip ? -1 : 1), y = n.v * f.h;
    return [f.cx + x * Math.cos(r) - y * Math.sin(r), f.cy + x * Math.sin(r) + y * Math.cos(r)];
  }
  function stageToPhoto(it, p) {
    const f = it.fit, r = -(f.r || 0) * Math.PI / 180, dx = p[0] - f.cx, dy = p[1] - f.cy;
    const x = dx * Math.cos(r) - dy * Math.sin(r), y = dx * Math.sin(r) + dy * Math.cos(r);
    return { u: (f.flip ? -x : x) / f.w, v: y / f.h };
  }
  function renderFitPanel() {
    const it = fitItem();
    if (!it) { ui.fitting = null; return renderDrawer(); }
    let raf = 0;
    const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; renderStage(); }); };
    if (it.cat === 'model') {
      const mode = ui.fitting.mode;
      drawerIn.innerHTML = `<div class="fit">
        <div class="fit-title"><span class="px">ALIGN</span><div class="seg sm" id="fMode" role="tablist"><button type="button" role="tab" data-fmode="photo" class="${mode === 'photo' ? 'on' : ''}">Photo</button><button type="button" role="tab" data-fmode="points" class="${mode === 'points' ? 'on' : ''}">Body points</button><button type="button" role="tab" data-fmode="nails" class="${mode === 'nails' ? 'on' : ''}">Nails</button></div></div>
        ${mode === 'nails' ? nailPanel(it) : mode === 'photo' ? `
        <p class="fit-hint">Drag and pinch the photo so your head and feet meet the dashed outline. It keeps its shape.</p>
        <label class="slider"><span>Size</span><input type="range" id="fSize" min="300" max="1800" value="${Math.round(it.fit.h)}"></label>
        <label class="slider"><span>Turn</span><input type="range" id="fTurn" min="-20" max="20" step=".5" value="${Math.round((it.fit.r || 0) * 2) / 2}"></label>
        <div class="fit-row"><button type="button" class="chip" data-auto="1">Auto-match body points</button><button type="button" class="chip" data-flip="1">Flip sideways</button></div>`
        : `
        <p class="fit-hint">Drag the pink dots onto your photo: head, chin, shoulders, waist, hips, knees, ankles. Drag the teal dots onto the middle of your elbows and wrists so sleeves, bracelets and bags follow your arms. Clothes follow the dots. Put the yellow dot on the ring finger of the hand on the right: rings go there. Photo taken from above or below? Place the head-top and ankle dots, then tap Auto-match to fit the rest between them.</p>
        <div class="fit-row"><label class="toggle sm"><input type="checkbox" id="fSym"${ui.fitting.sym ? ' checked' : ''}><span>Move left and right together</span></label></div>
        <div class="fit-row"><label class="toggle sm"><input type="checkbox" id="fSnap"${ui.fitting.snap !== false ? ' checked' : ''}><span>Snap side dots to my outline</span></label></div>
        <div class="fit-row"><button type="button" class="chip" data-auto="1">Auto-match</button><button type="button" class="chip" data-resetpts="1">Reset dots</button></div>`}
      </div>`;
      const size = $('#fSize'), turn = $('#fTurn'), sym = $('#fSym');
      if (size) size.addEventListener('input', e => { const f0 = clone(it.fit), a0 = it.anchors && clone(it.anchors); it.fit.h = +e.target.value; it.fit.w = it.fit.h * it.iw / it.ih; moveAnchors(it, f0, a0); redraw(); });
      if (turn) turn.addEventListener('input', e => { const f0 = clone(it.fit), a0 = it.anchors && clone(it.anchors); it.fit.r = +e.target.value; moveAnchors(it, f0, a0); redraw(); });
      if (sym) sym.addEventListener('change', e => { ui.fitting.sym = e.target.checked; });
      const snap = $('#fSnap'); if (snap) snap.addEventListener('change', e => { ui.fitting.snap = e.target.checked; });
      for (const [id, k] of [['nSize', 's'], ['nTurn', 'a']]) {
        const el = $('#' + id); if (!el) continue;
        el.addEventListener('input', e => { const n = (it.nailPts || [])[ui.fitting.nsel]; if (!n) return; n[k] = k === 's' ? +e.target.value / it.fit.h : +e.target.value; redraw(); });
      }
      return;
    }
    const asp0 = it.ih / it.iw, stretch = Math.round((it.fit.h / it.fit.w) / asp0 * 100);
    const zl = it.cat === 'tops' ? ['Tucked in', 'Normal', 'Over all'] : it.cat === 'hair' ? ['Behind', 'Wrap head', 'Over face'] : ['Behind', 'Normal', 'In front'];
    drawerIn.innerHTML = `<div class="fit">
      <div class="fit-title"><span class="px">FIT</span><b>${esc(it.name)}</b></div>
      <p class="fit-hint">Drag to move, pinch to resize and turn. The dashed outline shows the doll's body; pieces snap to its centre.</p>
      <label class="slider"><span>Size</span><input type="range" id="fSize" min="12" max="480" value="${Math.round(it.fit.w)}"></label>
      <label class="slider"><span>Stretch</span><input type="range" id="fStretch" min="40" max="260" value="${Math.max(40, Math.min(260, stretch))}"></label>
      <label class="slider"><span>Turn</span><input type="range" id="fTurn" min="-90" max="90" value="${Math.round(it.fit.r || 0)}"></label>
      <details class="fit-angle"${ART.isBent(it.fit) || ui.fitting.pins ? ' open' : ''}><summary class="field-label">PHOTO TAKEN AT AN ANGLE?</summary>
      <p class="fit-hint">Straighten a piece shot from the side, above or below. Lean slides the top across, Taper widens the top or the bottom, Side turn makes one side taller. Corner pins let you drag each corner into place.</p>
      <label class="slider"><span>Lean</span><input type="range" id="fLean" min="-30" max="30" step=".5" value="${f1(it.fit.sk || 0)}"></label>
      <label class="slider"><span>Taper</span><input type="range" id="fTaper" min="-50" max="50" value="${Math.round((it.fit.tp || 0) * 100)}"></label>
      <label class="slider"><span>Side turn</span><input type="range" id="fSide" min="-50" max="50" value="${Math.round((it.fit.tl || 0) * 100)}"></label>
      <div class="fit-row">${ART.isHeadItem(it) ? '' : `<button type="button" class="chip${ui.fitting.pins ? ' on' : ''}" data-pins="1" aria-pressed="${!!ui.fitting.pins}">Corner pins</button>`}<button type="button" class="chip" data-square="1">Square up</button></div>
      </details>
      <div class="field-label">LAYER</div>
      <div class="seg sm" id="fLayer">${[-15, 0, 15].map((z, i) => `<button type="button" data-z="${z}" class="${(it.fit.z || 0) === z ? 'on' : ''}">${zl[i]}</button>`).join('')}</div>
      ${['tops', 'jackets', 'dresses', 'bottoms'].includes(it.cat) ? `<div class="field-label">DOLL'S ARMS</div>
      <div class="seg sm" id="fArms"><button type="button" data-arms="1" class="${ART.armsFront(it) ? 'on' : ''}">In front of it</button><button type="button" data-arms="0" class="${ART.armsFront(it) ? '' : 'on'}">Behind it</button></div>` : ''}
      <div class="fit-row"><button type="button" class="chip" data-autofit="1">Auto-fit to body</button><button type="button" class="chip" data-flip="1">Flip sideways</button>${it.cat === 'shoes' || it.cat === 'socks' ? `<button type="button" class="chip${it.fit.pair ? ' on' : ''}" data-pair="1" aria-pressed="${!!it.fit.pair}">One ${it.cat === 'shoes' ? 'shoe' : 'sock'} on both feet</button>` : ''}</div>
    </div>`;
    $('#fSize').addEventListener('input', e => { const ratio = it.fit.h / it.fit.w; it.fit.w = +e.target.value; it.fit.h = it.fit.w * ratio; redraw(); });
    $('#fStretch').addEventListener('input', e => { it.fit.h = it.fit.w * asp0 * (+e.target.value) / 100; redraw(); });
    $('#fTurn').addEventListener('input', e => { it.fit.r = +e.target.value; redraw(); });
    $('#fLean').addEventListener('input', e => { it.fit.sk = +e.target.value; redraw(); });
    $('#fTaper').addEventListener('input', e => { it.fit.tp = +e.target.value / 100; redraw(); });
    $('#fSide').addEventListener('input', e => { it.fit.tl = +e.target.value / 100; redraw(); });
  }
  function syncFitSliders() {
    const it = fitItem(); if (!it) return;
    const s = $('#fSize'), st = $('#fStretch'), tu = $('#fTurn');
    if (s) s.value = Math.round(it.cat === 'model' ? it.fit.h : it.fit.w);
    if (st) st.value = Math.round((it.fit.h / it.fit.w) / (it.ih / it.iw) * 100);
    if (tu) tu.value = Math.round(it.fit.r || 0);
  }
  // gestures on the screen while fitting
  const fptr = new Map();
  let fbase = null, fraf = 0;
  const stageScale = () => { const m = stageEl.getScreenCTM(); return m ? m.a : 1; };
  const toStage = (x, y) => { const p = stageEl.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(stageEl.getScreenCTM().inverse()); return [q.x, q.y]; };
  const redrawStage = () => { if (!fraf) fraf = requestAnimationFrame(() => { fraf = 0; renderStage(); }); };
  function fitBase() { const it = fitItem(); if (!it) return; fbase = { fit: clone(it.fit), anchors: it.anchors ? clone(it.anchors) : null, p: [...fptr.values()].map(q => ({ ...q })) }; }
  function fitApply() {
    const it = fitItem(); if (!it || !fbase) return;
    const k = stageScale(), p = [...fptr.values()], sc = ART.itemScale(it, curWarp()), kx = k * sc[0], ky = k * sc[1];
    if (p.length === 1 && fbase.p.length === 1) {
      it.fit.cx = fbase.fit.cx + (p[0].x - fbase.p[0].x) / kx;
      it.fit.cy = fbase.fit.cy + (p[0].y - fbase.p[0].y) / ky;
      const centred = it.cat !== 'model' && !it.fit.pair && !(it.cat === 'jewelry' && (it.sub === 'ears' || it.sub === 'wrist'));
      if (centred && Math.abs(it.fit.cx - 200) < 4) it.fit.cx = 200;
    } else if (p.length >= 2 && fbase.p.length >= 2) {
      const [a0, b0] = fbase.p, [a, b] = p;
      const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, d = Math.hypot(b.x - a.x, b.y - a.y);
      const sz = Math.max(.15, Math.min(6, d / d0));
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x)) * 180 / Math.PI;
      it.fit.w = Math.max(8, fbase.fit.w * sz); it.fit.h = Math.max(8, fbase.fit.h * sz);
      let r = (fbase.fit.r || 0) + ang; while (r > 180) r -= 360; while (r < -180) r += 360;
      it.fit.r = it.cat === 'model' ? Math.max(-20, Math.min(20, r)) : r;
      it.fit.cx = fbase.fit.cx + ((a.x + b.x) / 2 - (a0.x + b0.x) / 2) / kx;
      it.fit.cy = fbase.fit.cy + ((a.y + b.y) / 2 - (a0.y + b0.y) / 2) / ky;
    }
    if (it.cat === 'model') { keepAspect(it); moveAnchors(it, fbase.fit, fbase.anchors); }
    redrawStage();
  }
  function nearestPoint(it, x, y) {
    const A = { ...allPoints(it), ring: ringPoint(it) }, ctm = stageEl.getScreenCTM();
    let best = null, bd = 40;
    for (const key of Object.keys(A)) {
      const p = stageEl.createSVGPoint(); p.x = A[key][0]; p.y = A[key][1];
      const q = p.matrixTransform(ctm), dd = Math.hypot(q.x - x, q.y - y);
      if (dd < bd) { bd = dd; best = key; }
    }
    return best;
  }
  screenEl.addEventListener('pointerdown', e => {
    if (!ui.fitting || e.target.closest('button')) return;
    const it = fitItem();
    if (it && it.cat === 'model' && ui.fitting.mode === 'nails') {
      e.preventDefault();
      try { screenEl.setPointerCapture(e.pointerId); } catch (_) { }
      const nails = it.nailPts || (it.nailPts = []), ctm = stageEl.getScreenCTM();
      let best = -1, bd = Math.max(9, Math.min(22, (nails[ui.fitting.nsel] || nails[0] || { s: 5 / it.fit.h }).s * it.fit.h * stageScale() * .6));
      nails.forEach((n, i) => { const s = nailStage(it, n), q = stageEl.createSVGPoint(); q.x = s[0]; q.y = s[1]; const m = q.matrixTransform(ctm), d = Math.hypot(m.x - e.clientX, m.y - e.clientY); if (d < bd) { bd = d; best = i; } });
      if (best < 0) {
        const p = stageToPhoto(it, toStage(e.clientX, e.clientY)), prev = nails[nails.length - 1];
        nails.push({ u: +p.u.toFixed(5), v: +p.v.toFixed(5), s: prev ? prev.s : 5 / it.fit.h, a: prev ? prev.a : 0 });
        sfx('snap');
        best = nails.length - 1;
      }
      ui.fitting.nsel = best; ui.fitting.drag = { nail: best, pid: e.pointerId };
      renderFitPanel(); return redrawStage();
    }
    if (it && it.cat !== 'model' && ui.fitting.pins && !ART.isHeadItem(it)) {
      const ci = nearestPin(it, e.clientX, e.clientY);
      if (ci >= 0) {
        e.preventDefault();
        try { screenEl.setPointerCapture(e.pointerId); } catch (_) { }
        ui.fitting.drag = { pin: ci, pid: e.pointerId };
        return;
      }
    }
    if (it && it.cat === 'model' && ui.fitting.mode === 'points') {
      const key = nearestPoint(it, e.clientX, e.clientY);
      if (!key) return;
      e.preventDefault();
      try { screenEl.setPointerCapture(e.pointerId); } catch (_) { }
      if (!it.anchors) it.anchors = clone(ART.ANCHORS0);
      if (isArmKey(key)) { const A = allPoints(it), sd = key.slice(-1), o = sd === 'L' ? 'R' : 'L'; for (const k of [key, key.slice(0, -1) + o]) if (!it.anchors[k]) it.anchors[k] = clone(A[k]); }
      ui.fitting.drag = { key, pid: e.pointerId, a0: clone(it.anchors) };
      modelAlpha(it).catch(() => { });   // ready for snapping on release
      return;
    }
    e.preventDefault();
    try { screenEl.setPointerCapture(e.pointerId); } catch (_) { }
    fptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    fitBase();
  });
  screenEl.addEventListener('pointermove', e => {
    if (!ui.fitting) return;
    const dr = ui.fitting.drag;
    if (dr && dr.pid === e.pointerId && dr.pin != null) {
      const it = fitItem(); if (!it) return;
      movePin(it, dr.pin, toStage(e.clientX, e.clientY));
      return redrawStage();
    }
    if (dr && dr.pid === e.pointerId && dr.nail != null) {
      const it = fitItem(), n = it && (it.nailPts || [])[dr.nail]; if (!n) return;
      const p = stageToPhoto(it, toStage(e.clientX, e.clientY)); n.u = +p.u.toFixed(5); n.v = +p.v.toFixed(5);
      return redrawStage();
    }
    if (dr && dr.pid === e.pointerId) {
      const it = fitItem(), p = toStage(e.clientX, e.clientY).map(f1);
      it.anchors[dr.key] = p;
      const side = dr.key.slice(-1), other = dr.key.slice(0, -1) + (side === 'L' ? 'R' : 'L');
      if (ui.fitting.sym && (side === 'L' || side === 'R') && dr.a0[other]) {
        const c = (dr.a0[dr.key][0] + dr.a0[other][0]) / 2;
        it.anchors[other] = [f1(2 * c - p[0]), p[1]];
      }
      return redrawStage();
    }
    if (!fptr.has(e.pointerId)) return;
    const p = fptr.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
    fitApply();
  });
  const fitUp = e => {
    if (ui.fitting && ui.fitting.drag && ui.fitting.drag.pid === e.pointerId) {
      const dr = ui.fitting.drag, it = fitItem(); ui.fitting.drag = null;
      if (dr.key && it) {
        const mv = ui.fitting.moved || (ui.fitting.moved = {}), side = dr.key.slice(-1), other = dr.key.slice(0, -1) + (side === 'L' ? 'R' : 'L');
        const keys = [dr.key]; if (ui.fitting.sym && (side === 'L' || side === 'R') && dr.a0[other]) keys.push(other);
        for (const k of keys) mv[k] = 1;
        if (ui.fitting.snap !== false) {
          const sides = keys.filter(k => /^(sh|wa|hi|kn|an)[LR]$/.test(k)), arms = keys.filter(isArmKey);
          if (sides.length || arms.length) Promise.all([...sides.map(k => snapToOutline(it, k)), ...arms.map(k => snapToArm(it, k))]).then(r => { if (r.some(Boolean) && fitItem() === it) { sfx('snap'); redrawStage(); } });
        }
      }
      if (dr.pin != null) sfx('snap');
      return;
    }
    if (!fptr.has(e.pointerId)) return;
    fptr.delete(e.pointerId); fitBase(); syncFitSliders();
  };
  screenEl.addEventListener('pointerup', fitUp);
  screenEl.addEventListener('pointercancel', fitUp);
  screenEl.addEventListener('wheel', e => {
    const it = fitItem(); if (!it || (it.cat === 'model' && ui.fitting.mode !== 'photo')) return;
    e.preventDefault();
    const sz = Math.exp(-e.deltaY * .0015), f0 = clone(it.fit), a0 = it.anchors && clone(it.anchors);
    it.fit.w = Math.max(8, it.fit.w * sz); it.fit.h = Math.max(8, it.fit.h * sz);
    if (it.cat === 'model') { keepAspect(it); moveAnchors(it, f0, a0); }
    renderStage(); syncFitSliders();
  }, { passive: false });

  // a window wider than the rooms are drawn: the room is carried on at the sides (see ART's room)
  new ResizeObserver(() => { if (isWide() !== stageWide) renderStage(); }).observe(stageEl);

  /* ---------- full-screen preview ---------- */
  function setFull(on) {
    const was = document.body.classList.contains('full-preview');
    if (on === was) return;
    document.body.classList.toggle('full-preview', on);
    const b = $('#fsBtn');
    b.innerHTML = on ? ICON.shrink : ICON.expand;
    b.setAttribute('aria-label', on ? 'Exit full-screen preview' : 'Full-screen preview');
    try {
      if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { });
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { });
    } catch (e) { }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('full-preview')) setFull(false); });

  /* ---------- sheets ---------- */
  let sheetFrom = null;
  function openSheet(title, build) {
    const sh = $('#sheet');
    sh.innerHTML = `<div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheet-head"><h2 id="sheetTitle">${esc(title)}</h2><button type="button" class="x" data-close aria-label="Close">✕</button></div><div class="sheet-body"></div></div>`;
    if (sh.hidden) { sfx('open'); sheetFrom = document.activeElement; }
    sh.hidden = false; $('#app').inert = true;
    sh.onclick = e => { if (e.target === sh || e.target.closest('[data-close]')) closeSheet(); };
    build($('.sheet-body', sh));
    const x = $('[data-close]', sh); if (x) x.focus({ preventScroll: true });
  }
  function closeSheet() {
    const sh = $('#sheet');
    if (sh.hidden) return;
    sfx('close');
    sh.hidden = true; sh.innerHTML = ''; $('#app').inert = false;
    if (sheetFrom && sheetFrom.isConnected && sheetFrom !== document.body) sheetFrom.focus({ preventScroll: true });
    sheetFrom = null;
    imp.entries = []; imp.body = null; imp.run++;
  }

  /* ---------- adding photos ----------
     Every picked photo becomes an entry that is cut out, typed and sized automatically in the
     background. One photo opens straight into its review; several show a grid to check at a glance. */
  const imp = { entries: [], view: 'start', i: 0, type: 'auto', added: [], shades: 0, body: null, run: 0 };
  const TYPE_CHOICES = [...PHOTO_TYPES, 'makeup'];
  const BIG_BATCH = 6;   // past this many photos, full-size images are re-read from the file when needed
  const isPhotoFile = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name || '');
  const typeName = c => c === 'auto' ? 'Auto-detect' : catInfo(c).one;
  const live = () => imp.entries.filter(e => !e.removed);
  function openAdd(cat) {
    if (!ui.ready) { toast('Your closet is still loading. Try again in a moment.'); return; }
    imp.type = cat && TYPE_CHOICES.includes(cat) ? cat : 'auto';
    imp.entries = []; imp.added = []; imp.shades = 0; imp.view = 'start'; imp.i = 0; imp.run++; imp.link = null; imp.linkSay = imp.linkText = ''; imp.picked = false;
    openSheet('Add to your closet', body => { imp.body = body; renderImp(); });
  }
  function renderImp() {
    const body = imp.body; if (!body || $('#sheet').hidden) return;
    body.onclick = null;
    if (imp.view === 'grid') renderBatch(body);
    else if (imp.view === 'detail') renderDetail(body);
    else if (imp.view === 'done') renderAddDone(body);
    else renderAddStart(body);
  }
  function renderAddStart(body) {
    const L = imp.link;
    body.innerHTML = `
      <p class="lede">Add photos of your clothes, or a link from a shop. Each piece is cut out from its background, sorted by type and sized to the doll for you, and you can check it before it goes in your closet.</p>
      <form class="linkbox" id="linkForm" novalidate><label class="field"><span>LINK FROM A SHOP</span><input id="linkIn" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste a link to one piece" value="${esc(imp.linkText || '')}"></label><button type="submit" class="btn pink">Get it</button></form>
      <p class="hint-line" id="linkSay" role="status"${imp.linkSay ? '' : ' hidden'}>${esc(imp.linkSay || '')}</p>
      ${L ? linkCard(L) : ''}
      <div class="field-label">WHAT ARE YOU ADDING?</div>
      <div class="chips" id="impType">${['auto', ...TYPE_CHOICES].map(c => `<button type="button" class="chip${c === imp.type ? ' on' : ''}" data-type="${c}">${typeName(c)}</button>`).join('')}</div>
      <div class="pick-row">
        <label class="bigbtn pink"><span class="ic">${ICON.photos}</span><span>Choose photos</span><input type="file" id="pickLib" accept="image/*" multiple class="vh"></label>
        <label class="bigbtn"><span class="ic">${ICON.camera}</span><span>Take a photo</span><input type="file" id="pickCam" accept="image/*" capture="environment" class="vh"></label>
      </div>
      <div class="tips"><div class="px">TIPS FOR CLEAN CUTOUTS</div><ul>
        <li>One piece per photo, laid flat or hung on a plain background that contrasts with it. Shoes can be a pair or a single shoe.</li>
        <li>Is someone wearing it? Add the photo anyway, tap <b>Draw around it</b> and loop just the piece. Photos taken from the front fit best.</li>
        <li><b>Auto-detect</b> guesses each photo's type from its shape and file name. Pick a type first if they're all the same.</li>
        <li><b>Model</b> is a full-length photo of you to dress up instead of the drawn doll. <b>Makeup</b> takes the color of a lipstick or eyeshadow.</li>
      </ul></div>`;
    const onPick = e => { const files = [...e.target.files]; e.target.value = ''; if (files.length) startQueue(files); };
    $('#pickLib', body).addEventListener('change', onPick);
    $('#pickCam', body).addEventListener('change', onPick);
    $('#linkForm', body).addEventListener('submit', e => { e.preventDefault(); getLink($('#linkIn', body).value); });
    $('#linkIn', body).addEventListener('input', e => { imp.linkText = e.target.value; });
    const lp = $('#linkPic', body); if (lp) lp.addEventListener('change', onPick);
    body.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.type) { imp.type = b.dataset.type; imp.picked = true; return renderImp(); }
      if (b.dataset.a === 'clip') return pasteFromClipboard();
      if (b.dataset.a === 'nolink') { imp.link = null; imp.linkSay = ''; imp.linkText = ''; return renderImp(); }
    };
  }
  /* ---------- a piece from a link ----------
     The shop's page gives the name, brand, sizes and pictures; the picture of just the piece is picked and
     cut out like any other photo. When the pictures can't be read, the player copies one over by hand
     and what the link said is filled in. */
  const canClip = !window.claude && !!(navigator.clipboard && navigator.clipboard.read);
  function linkCard(L) {
    const pics = (L.images || []).slice(0, 8);
    return `<div class="linkcard"><p><b>${esc(L.name || 'Your piece')}</b><br><span class="dim">${esc(L.brand)}</span></p>
      <p class="hint-line">${pics.length ? 'Right-click a picture below (or press and hold it) and copy it, then paste it here.' : 'Copy the picture on the shop’s page (right-click it, or press and hold), then paste it here.'} A saved picture or a screenshot works too. ${L.name ? 'The name and shop' : 'The shop'} will be filled in for you.</p>
      ${pics.length ? `<div class="linkpics copy-me">${pics.map(i => `<img src="${esc(i.src)}" alt="${esc(L.name)}" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div>` : ''}
      <div class="btn-row">${canClip ? '<button type="button" class="btn pink" data-a="clip">Paste picture</button>' : ''}<label class="btn filebtn">Choose the saved picture<input type="file" id="linkPic" accept="image/*" class="vh"></label><button type="button" class="linkbtn" data-a="nolink">Never mind</button></div></div>`;
  }
  async function pasteFromClipboard() {
    try {
      for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => /^image\//.test(x)); if (t) return startQueue([new File([await it.getType(t)], 'pasted.' + t.split('/')[1].replace('jpeg', 'jpg'), { type: t })]); }
      toast('There’s no picture copied yet. Copy one, then tap Paste picture again.');
    } catch (e) { toast('Your browser didn’t allow that. Press ⌘V or Ctrl+V here, or choose a saved picture.'); }
  }
  async function getLink(text) {
    const url = Links.find(text);
    if (!url) { imp.linkSay = 'That doesn’t look like a web link. Copy the address of the page for one piece and paste it here.'; return renderImp(); }
    const run = imp.run, still = () => run === imp.run && imp.view === 'start' && imp.linkJob === job, job = imp.linkJob = {};
    const say = t => { if (!still()) return; imp.linkSay = t; const el = $('#linkSay', imp.body); if (el) { el.hidden = false; el.textContent = t; } };
    const byHand = (p, why) => { if (!still()) return; imp.link = p; imp.linkSay = why; renderImp(); };
    imp.link = null; imp.linkText = text; imp.linkSay = 'Opening the link…'; renderImp();
    const btn = $('#linkForm button', imp.body); btn.disabled = true; btn.textContent = 'Reading…';
    const shop = Links.fromAddress(url);
    if (window.claude) return byHand(shop, 'This private copy of the game can’t open other websites, so the picture has to be copied over by hand. (The public page can read many shops by itself.)');
    if (navigator.onLine === false) { imp.linkSay = 'You’re offline. Links need a connection.'; return renderImp(); }
    let p; try { p = await Links.read(url, say); } catch (e) { return byHand(shop, `${shop.brand} doesn’t let other apps read its pages.`); }
    if (!still()) return;
    if (p.picture) {
      try { const f = new File([await Links.picture(p.picture)], decodeURIComponent(new URL(p.picture).pathname.split('/').pop() || 'picture.jpg')); if (still()) startQueue([f], { url: '', brand: '', name: '', images: [], sizes: [], meas: {} }); }
      catch (e) { byHand({ ...shop, name: '', images: [{ src: p.picture }] }, 'That website doesn’t let other apps use its pictures directly.'); }
      return;
    }
    if (!p.images.length) return byHand(p, `Found it at ${p.brand}, but without a picture.`);
    say('Picking the best picture…');
    const c = await Links.choose(p.images); if (!still()) return;
    if (!c.best) return byHand(p, `Found it, but ${p.brand} doesn’t let other apps use its pictures directly.`);
    try {
      const blob = await Links.picture(c.best.src); if (!still()) return;
      startQueue([new File([blob], 'link.jpg', { type: blob.type })], { ...p, pics: c.list, at: c.best.src, worn: c.best.worn });
    } catch (e) { byHand(p, 'The picture didn’t load. Try again, or copy it over by hand.'); }
  }
  // the shop's other pictures, its sizes and where it came from, on the photo's page
  function linkRows(e) {
    const L = e.link; if (!L) return '';
    const b = curBody(), sized = Sizes.SIZED.includes(e.cat);
    return `${L.pics && L.pics.length > 1 ? `<div class="field-label">PICTURE</div>${L.worn ? '<p class="note">This shop shows it on someone. Pick a picture of just the piece if there is one, or draw around it below.</p>' : ''}<div class="linkpics">${L.pics.map((i, k) => `<button type="button" data-lpic="${k}" class="${i.src === L.at ? 'on' : ''}" aria-pressed="${i.src === L.at}" aria-label="Picture ${k + 1}"><img src="${esc(Links.sized(i.src, 160))}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}
      ${sized && L.sizes && L.sizes.length ? `<div class="field-label">YOUR SIZE</div><div class="chips" id="linkSizes">${[['', `My size (${Sizes.pick(b, e.cat)})`], ...L.sizes.map(s => [s, s])].map(([v, l]) => `<button type="button" class="chip${(L.size || '') === v ? ' on' : ''}" data-lsize="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : ''}`;
  }
  // brand, link, sizes and measurements a piece may carry, checked
  function cleanTags(o) {
    const t = {}; if (!o) return t;
    if (typeof o.brand === 'string' && o.brand.trim()) t.brand = o.brand.trim().slice(0, 40);
    if (typeof o.url === 'string' && /^https:\/\/[^\s"'<>]+$/.test(o.url) && o.url.length < 600) t.url = o.url;
    if (Array.isArray(o.sizes)) { const s = o.sizes.filter(x => typeof x === 'string' && Sizes.parse(x)).map(x => x.slice(0, 28)).slice(0, 24); if (s.length) t.sizes = s; }
    if (o.body && typeof o.body === 'object') t.body = Sizes.body(o.body);
    return { ...t, ...cleanSpec(o) };
  }
  async function startQueue(files, link = null) {
    files = files.filter(isPhotoFile);
    if (!files.length) { toast('Those files are not photos. Pick JPG, PNG or HEIC images.'); return; }
    const fixed = imp.type !== 'auto' ? imp.type : null;
    for (const file of files) imp.entries.push({ file, status: 'wait', cat: fixed, auto: !fixed, sub: null, mkType: fixed === 'makeup' ? ui.mk : 'lips', name: '', cut: true, tol: 30 });
    link = link || imp.link; imp.link = null; imp.linkSay = ''; imp.linkText = '';
    if (link && files.length === 1) { const e = imp.entries[imp.entries.length - 1], t = imp.picked && fixed ? null : Cutout.wordType(link.name) || Cutout.wordType(link.kind); e.link = { ...link }; e.name = link.name || ''; if (t && t !== 'makeup') { e.cat = t; e.auto = true; e.said = true; } }
    const n = live().length;
    if (n === 1) { imp.view = 'detail'; imp.i = imp.entries.indexOf(live()[0]); } else imp.view = 'grid';
    renderImp();
    processQueue();
  }
  let processing = false;
  async function processQueue() {
    if (processing) return;
    processing = true;
    const run = imp.run;
    try {
      for (;;) {
        const e = imp.entries.find(x => x.status === 'wait' && !x.removed);
        if (!e || run !== imp.run) break;
        e.status = 'busy'; updateEntry(e);
        await nextFrame();
        try { await prepEntry(e); e.status = 'ok'; } catch (err) { e.status = 'err'; e.err = errMsg(err); }
        if (run !== imp.run) break;
        updateEntry(e);
      }
    } finally { processing = false; }
    if (run !== imp.run && imp.entries.some(x => x.status === 'wait' && !x.removed)) processQueue();   // the sheet was closed and photos added anew meanwhile
  }
  const jewelSub = name => /earring|stud|hoop/i.test(name) ? 'ears' : /bracelet|bangle|watch|cuff/i.test(name) ? 'wrist' : /clip|scrunchie|barrette|bow/i.test(name) ? 'hair' : 'neck';
  // cut out, guess the type, pick a makeup colour and make a thumbnail
  async function prepEntry(e) {
    const canvas = await Cutout.loadFile(e.file, 1000);
    const data = Cutout.getData(canvas);
    const simple = Cutout.autoMask(data); let { mask, ok, tol, clear } = simple;
    // the smart cut-out, unless the photo is see-through already or the simple one was asked for
    e.how = clear ? 'clear' : 'simple'; e.unsure = false;
    if (!clear && e.cat !== 'makeup' && e.want !== 'simple' && Smart.can()) {
      try {
        const r = await Smart.cut(canvas, data, { want: e.want, simple, note: n => tellEntry(e, n) });
        if (r.ok) { mask = r.mask; ok = true; e.how = r.fine ? 'fine' : 'smart'; e.unsure = r.unsure; }
      } catch (err) { if (e.want) toast(navigator.onLine === false ? 'The smart cut-out needs a connection the first time. Used the simple one.' : 'The smart cut-out didn’t work here, so the simple one was used.'); }
      e.note = '';
    }
    e.w = canvas.width; e.h = canvas.height; e.ok = ok; e.cut = ok; e.tol = tol;
    // drop stray bits around the piece; anything at least a quarter its size stays (the other shoe of a pair)
    e.mask = ok ? Cutout.keepMain(mask, e.w, e.h, .25) : mask;
    let pic = canvas, pdata = data;
    // a piece shot at a slant is turned upright (it can be undone on the photo's page)
    e.rot = 0;
    if (ok && e.cat !== 'makeup' && !e.noStraighten && !(e.link && e.link.worn)) {   // (someone leaning isn't a crooked photo)
      const up = Cutout.uprightAngle(e.mask, e.w, e.h);
      if (up.angle) {
        const t = Cutout.turn(canvas, e.mask, up.angle);
        pic = t.canvas; e.mask = t.mask; e.w = pic.width; e.h = pic.height; e.rot = up.angle; pdata = Cutout.getData(pic);
      }
    }
    const f = ok ? Cutout.analyze(e.mask, e.w, e.h, pdata) : null;
    e.feat = Cutout.features(f); e.worn = Cutout.onPerson(f); e.looped = false;
    e.guess = e.said ? e.cat : Cutout.guess(f, e.file.name, learnTypes());
    e.pairCut = f && f.pair ? f.pairCut : 0;
    if (!e.cat) e.cat = e.guess;
    if (!e.sub) e.sub = jewelSub((e.link && e.link.name) || e.file.name || '');
    e.color = Cutout.dominant(pdata, ok ? e.mask : new Uint8ClampedArray(e.w * e.h).fill(255));
    e.canvas = pic; e.bkMine = false; entryBack(e);
    e.thumb = thumbFor(e);
    if (imp.entries.length > BIG_BATCH && imp.entries[imp.i] !== e && !e.pinned) e.canvas = null;
  }
  // the touch-up Lasso's helper: picks the piece out of a loop, also when someone is wearing it
  const findIn = Smart.can() ? (cv, img, loop, note) => Smart.can() ? Smart.inside(cv, img, loop, { note }) : null : null;
  if (findIn) findIn.ahead = Smart.ahead;
  const fullMask = e => new Uint8ClampedArray(e.w * e.h).fill(255);
  /* What goes behind the body: on a garment laid flat, the inside of the back shows at the neck (lining,
     label, the back of a collar). It is found on every top, jacket and dress that is added; e.bk / it.bk
     holds its outlines in parts of the picture. Trousers and skirts can have it marked by hand. */
  const TUCKS = ['tops', 'jackets', 'dresses'], canTuck = cat => TUCKS.includes(cat) || cat === 'bottoms';
  function findBack(img, mask, cat, sure = .5) {
    if (!TUCKS.includes(cat)) return [];
    try { const r = Cutout.neckBack(img, mask, { cat }); return r && r.conf >= sure ? [r.poly] : []; } catch (e) { return []; }
  }
  function entryBack(e) {
    if (e.bkMine || !e.canvas) return;
    e.bk = e.cut && e.ok ? findBack(Cutout.getData(e.canvas), e.mask, e.cat) : [];
  }
  const alphaOf = c => { const d = Cutout.getData(c), m = new Uint8ClampedArray(c.width * c.height); for (let p = 0; p < m.length; p++) m[p] = d.data[p * 4 + 3]; return { data: d, mask: m }; };
  // the side edges of a top or jacket: trousers and skirts under it stay inside them
  function sidesOf(cat, c, mask) {
    if (cat !== 'tops' && cat !== 'jackets') return null;
    try { return cleanSides(Cutout.sides(mask || alphaOf(c).mask, c.width, c.height)); } catch (e) { return null; }
  }
  function outlinesFor(it, bk, sd) { if (bk && bk.length) it.bk = bk; else delete it.bk; if (sd) it.sd = sd; else delete it.sd; it.bkV = 1; }
  // pink over what goes behind, for previews
  function tintBack(cv, polys) {
    if (!polys || !polys.length) return;
    const x = cv.getContext('2d'); x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .6; x.fillStyle = '#ff3ea5';
    for (const P of polys) { x.beginPath(); P.forEach(([u, v], i) => i ? x.lineTo(u * cv.width, v * cv.height) : x.moveTo(u * cv.width, v * cv.height)); x.closePath(); x.fill(); }
    x.restore();
  }
  function thumbFor(e) {
    const c = e.cat === 'makeup' || !e.cut ? Cutout.render(e.canvas, fullMask(e), 240) : Cutout.render(e.canvas, e.mask, 240);
    return c ? c.toDataURL('image/png') : '';
  }
  async function canvasFor(e) {
    if (!e.canvas) { const c = await Cutout.loadFile(e.file, 1000); e.canvas = e.rot ? Cutout.turn(c, null, e.rot).canvas : c; }
    return e.canvas;
  }
  // while the smart cut-out works on a photo: what it is doing, in place of "Cutting out…"
  const waitText = e => e.note || 'Cutting out…';
  function tellEntry(e, n) {
    const t = n.loading != null ? `Getting the cut-out helper (${n.mb} MB, once): ${n.loading}%` : 'Cutting out…';
    if (t === e.note) return;
    e.note = t;
    const i = imp.entries.indexOf(e), el = imp.body && (imp.view === 'detail' ? imp.i === i && $('#triWait', imp.body) : $(`.bcell[data-i="${i}"] .btype.wait`, imp.body));
    if (el) el.textContent = imp.view === 'detail' ? t.toUpperCase() : n.loading != null ? `Helper ${n.loading}%` : t;
  }
  // refresh just what an entry shows, without redrawing the whole sheet
  function updateEntry(e) {
    if (!imp.body || $('#sheet').hidden) return;
    if (imp.view === 'detail' && imp.entries[imp.i] === e) return renderImp();
    if (imp.view !== 'grid') return;
    const cell = $(`.bcell[data-i="${imp.entries.indexOf(e)}"]`, imp.body);
    if (cell) cell.outerHTML = cardHTML(e, imp.entries.indexOf(e));
    batchStatus();
  }
  const subLabel = s => (SUBS.find(x => x[0] === s) || SUBS[0])[1];
  function cardHTML(e, i) {
    const st = e.status, ready = st === 'ok';
    const pic = e.thumb ? `<img src="${e.thumb}" alt="">` : st === 'err' ? '<span class="bmsg">Can’t open</span>' : '<div class="spinner sm" aria-hidden="true"></div>';
    const warn = st === 'err' || (ready && !e.ok && e.cat !== 'makeup') ? `<span class="bbad" title="${st === 'err' ? esc(e.err || '') : 'Background not removed: tap to touch up'}">!</span>` : '';
    const opts = TYPE_CHOICES.map(c => `<option value="${c}"${c === e.cat ? ' selected' : ''}>${typeName(c)}${c === e.cat && e.auto ? ' (auto)' : ''}</option>`).join('');
    return `<div class="bcell" data-i="${i}">
      <button type="button" class="bcard${ready ? '' : ' busy'}" data-open="${i}" aria-label="Review photo ${i + 1}"${ready ? '' : ' disabled'}><span class="bthumb checker">${pic}${warn}</span></button>
      ${ready ? `<select class="btype${e.auto ? ' auto' : ''}" data-type="${i}" aria-label="Type of photo ${i + 1}">${opts}</select>${e.cat === 'jewelry' ? `<span class="bsub">${subLabel(e.sub)}</span>` : ''}` : `<span class="btype wait">${st === 'err' ? 'Skipped' : 'Cutting out…'}</span>`}
      <button type="button" class="bx" data-rm="${i}" aria-label="Remove photo ${i + 1}">✕</button></div>`;
  }
  function batchStatus() {
    const es = live(), ready = es.filter(e => e.status === 'ok').length, left = es.filter(e => e.status === 'wait' || e.status === 'busy').length;
    const c = $('#bCount', imp.body); if (c) c.textContent = left ? `CUTTING OUT ${es.length - left + 1} OF ${es.length}` : `${ready} READY`;
    const b = $('[data-a="addall"]', imp.body);
    if (b && !b.dataset.busy) { b.disabled = !ready; b.textContent = ready ? `Add ${ready} to closet` : 'Add to closet'; }
  }
  function renderBatch(body) {
    const es = imp.entries;
    body.innerHTML = `
      <div class="tri-head"><span class="px">${live().length} PHOTOS</span><span class="px dim" id="bCount"></span></div>
      <p class="hint-line">Check each type, then add them all. Tap a photo to fix its cutout, color or name.</p>
      <div class="bgrid">${es.map((e, i) => e.removed ? '' : cardHTML(e, i)).join('')}
        <label class="bmore"><input type="file" accept="image/*" multiple class="vh" id="bMore"><span class="ic">${ICON.plus}</span><span>More photos</span></label></div>
      <div class="sheet-actions sticky-actions"><button type="button" class="btn" data-a="cancel">Cancel</button><button type="button" class="btn pink" data-a="addall" disabled>Add to closet</button></div>`;
    batchStatus();
    $('#bMore', body).addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; if (files.length) startQueue(files); });
    body.onchange = e => {
      const s = e.target.closest('select[data-type]'); if (!s) return;
      const en = imp.entries[+s.dataset.type]; en.cat = s.value; en.auto = false; if (en.canvas) { en.thumb = thumbFor(en); entryBack(en); } else en.bkLate = true;
      updateEntry(en);
    };
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b || !body.contains(b)) return;
      if (b.dataset.open) { imp.i = +b.dataset.open; imp.view = 'detail'; return renderImp(); }
      if (b.dataset.rm) { imp.entries[+b.dataset.rm].removed = true; if (!live().length) { imp.view = 'start'; } return renderImp(); }
      if (b.dataset.a === 'cancel') return closeSheet();
      if (b.dataset.a === 'addall') return addAll(b);
    };
  }
  async function addAll(btn) {
    const run = imp.run; btn.dataset.busy = '1'; btn.disabled = true;
    while (processing) { btn.textContent = 'Finishing cutouts…'; await new Promise(r => setTimeout(r, 120)); }
    const list = live().filter(e => e.status === 'ok' && !e.saved);
    let n = 0, fails = 0;
    for (const e of list) {
      btn.textContent = `Saving ${++n} of ${list.length}…`;
      try { await saveEntry(e); } catch (err) { fails++; }
      await nextFrame();
    }
    if (fails) toast(`${fails} photo${fails > 1 ? 's' : ''} couldn't be saved. Try touching ${fails > 1 ? 'them' : 'it'} up and adding again.`, { ms: 6000 });
    added(run);
  }
  // saved: on to the summary, or, when the sheet was closed meanwhile, just into the closet
  function added(run) {
    if (run === imp.run) { imp.view = 'done'; return renderImp(); }
    if (!ui.fitting) { renderDrawer(); renderCats(); }
  }
  // what the shop said, kept with the piece. A length is kept only when it is believable for the picture.
  function linkTags(meta, L) {
    Object.assign(meta, cleanTags({ brand: L.brand, url: L.url, sizes: L.sizes, size: L.size || '' }));
    if (!Sizes.SIZED.includes(meta.cat)) { delete meta.sizes; delete meta.size; return; }
    const m = meta.cat === 'bottoms' && L.meas && L.meas.inseam ? { inseam: L.meas.inseam } : L.meas && L.meas.length ? { length: L.meas.length } : null; if (!m) return;
    const e = ART.sizeOf({ ...meta, meas: m }, Sizes.body()); if (e && e.ky > .7 && e.ky < 1.56) meta.meas = m;
  }
  async function saveEntry(e) {
    if (e.cat === 'makeup') {
      if (!e.color) throw new Error('Pick a color first.');
      const t = e.mkType || 'lips';
      const sh = { id: rid('s'), type: t, name: e.name.trim() || `${MK.find(m => m[0] === t)[1]} ${e.color.toUpperCase()}`, color: e.color, gloss: t === 'lips', shimmer: false };
      S.shades.push(sh); S.makeup[t] = sh.id; imp.shades++; e.saved = true;
      changed();
      return;
    }
    const canvas = await canvasFor(e);
    let mask = e.cut ? e.mask : fullMask(e);
    // earrings are drawn on both ears from one earring: from a photo of a pair, keep the left one
    if (e.cat === 'jewelry' && (e.sub || 'neck') === 'ears' && e.pairCut && e.cut) { mask = mask.slice(); for (let y = 0; y < e.h; y++) mask.fill(0, y * e.w + e.pairCut, (y + 1) * e.w); }
    const out = Cutout.render(canvas, mask, e.cat === 'model' ? 1000 : 820);
    if (!out) throw new Error('Nothing is left after the cutout. Tap Touch up and restore the piece.');
    const blob = await Cutout.toBlob(out);
    const sub = e.cat === 'jewelry' ? e.sub || 'neck' : null;
    const raw = smartFit(e.cat, sub, out);
    const meta = { cat: e.cat, sub, name: e.name.trim() || defaultName(e.cat), iw: out.width, ih: out.height, fit: learnedFit(e.cat, raw), fitAuto: raw, fitV: 2, ...(e.color ? { col: e.color } : {}) };
    if (e.link) linkTags(meta, e.link);
    if (e.bkLate) { e.bkLate = false; entryBack(e); }
    if (canTuck(e.cat)) outlinesFor(meta, e.cut ? cleanBack(Cutout.cropPolys(e.bk, out.crop)) : null, sidesOf(e.cat, out));
    const item = await Store.addItem(meta, blob);
    if (e.feat && e.guess && e.cat !== e.guess) learnType(e.feat, e.cat);
    ITEMS.unshift(item); imp.added.push(item); e.saved = true;
    if (imp.entries.length > BIG_BATCH && !e.pinned) e.canvas = null;
  }
  // One photo, up close: cutout, type, name.
  async function renderDetail(body) {
    const e = imp.entries[imp.i]; if (!e) { imp.view = 'grid'; return renderImp(); }
    const batch = live().length > 1, pos = live().indexOf(e) + 1;
    const head = `<div class="tri-head">${batch ? `<button type="button" class="linkbtn" data-a="back">‹ All photos</button>` : ''}<span class="px">PHOTO ${pos} OF ${live().length}</span>${imp.added.length + imp.shades ? `<span class="px dim">${imp.added.length + imp.shades} ADDED</span>` : ''}</div>`;
    if (e.status === 'wait' || e.status === 'busy') { body.innerHTML = head + `<div class="tri-preview loading"><div class="spinner" aria-hidden="true"></div><span class="px" id="triWait">${esc(waitText(e).toUpperCase())}</span></div>`; bindDetail(body, e); return; }
    if (e.status === 'err') {
      body.innerHTML = head + `<p class="note">${esc(e.err)}</p><div class="sheet-actions"><button type="button" class="btn pink" data-a="${batch ? 'remove' : 'skip'}">${batch ? 'Remove photo' : 'Next photo'}</button></div>`;
      bindDetail(body, e); return;
    }
    await canvasFor(e);
    if (imp.entries[imp.i] !== e || imp.view !== 'detail') return;
    const cat = e.cat, isMk = cat === 'makeup';
    body.innerHTML = head + `
      <div class="tri-preview${isMk ? ' pickable' : ' checker'}"><canvas id="triCanvas"></canvas>${isMk ? '<div class="tri-tap px">TAP THE COLOR YOU WANT</div>' : ''}</div>
      ${isMk ? `<div class="tri-row"><span class="pick-sw" style="--c:${e.color || 'transparent'}"></span><span>${e.color ? 'Colour ' + e.color.toUpperCase() + ' (tap the photo to change it)' : 'No color picked yet'}</span></div>`
        : `<div class="tri-row"><div class="seg" id="triCut"><button type="button" data-cut="1" class="${e.cut ? 'on' : ''}">Cut out</button><button type="button" data-cut="0" class="${e.cut ? '' : 'on'}">Whole photo</button></div><button type="button" class="btn" data-a="touch">Touch up</button></div>
           ${e.cut && e.ok && (e.rot || e.noStraighten) ? `<div class="tri-row"><span class="dim">${e.rot ? `Turned ${Math.abs(e.rot)}° to stand it up straight.` : 'Left at the angle it was taken.'}</span><button type="button" class="chip" data-straight="${e.rot ? 0 : 1}">${e.rot ? 'Undo' : 'Straighten'}</button></div>` : ''}
           ${e.cut && e.how !== 'clear' && Smart.can() ? `<div class="tri-row how"><span class="dim">${e.unsure ? 'This one was tricky. <b>Extra careful</b> may do better.' : 'Not quite right? Try another way:'}</span><div class="seg sm" id="triHow">${[['simple', 'Simple'], ['smart', 'Smart'], ['fine', 'Extra careful']].map(([k, l]) => `<button type="button" data-how="${k}" class="${e.how === k ? 'on' : ''}" aria-pressed="${e.how === k}">${l}</button>`).join('')}</div></div>` : ''}
           ${!e.ok && e.cut ? '<p class="note">The background wasn’t plain enough to cut out automatically. Tap <b>Touch up</b> and draw a <b>Lasso</b> around the piece, or tap the background with <b>Erase area</b>.</p>' : ''}`}
      ${!isMk && !e.looped && (e.worn || cat === 'model' || (e.link && e.link.worn)) ? `<div class="tri-row onme"><span>${cat === 'model' ? 'Want just one piece from this photo?' : 'Is someone wearing it?'}</span><button type="button" class="btn" data-a="around">Draw around it</button></div>` : ''}
      ${linkRows(e)}
      ${canTuck(cat) && e.cut && e.ok ? `<div class="tri-row"><span>${e.bk && e.bk.length ? '<i class="tuck-sw" aria-hidden="true"></i>Pink parts go behind the body.' : cat === 'bottoms' ? 'Nothing goes behind the body.' : 'No back collar or lining found.'}</span><button type="button" class="chip" data-a="tuck">${e.bk && e.bk.length ? 'Change' : 'Mark it'}</button></div>` : ''}
      <div class="field-label">WHAT IS IT?${e.auto && e.guess === cat ? ' <span class="autotag">AUTO</span>' : ''}</div>
      <div class="chips" id="triCat">${TYPE_CHOICES.map(c => `<button type="button" class="chip${c === cat ? ' on' : ''}" data-c="${c}">${catInfo(c).one}</button>`).join('')}</div>
      ${cat === 'jewelry' ? `<div class="field-label">WEAR IT ON</div><div class="chips">${SUBS.map(([k, l]) => `<button type="button" class="chip${k === e.sub ? ' on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>` : ''}
      ${cat === 'hair' ? '<p class="note">Tap <b>Touch up</b> and erase the face so only the hair is left. It wraps around the doll\'s head.</p>' : ''}
      ${cat === 'model' ? '<p class="note">A full-length photo against a plain wall works best. After adding it you\'ll line up its body points so clothes land in the right places.</p>' : ''}
      ${isMk ? `<div class="field-label">MAKEUP TYPE</div><div class="chips">${MK.map(([k, l]) => `<button type="button" class="chip${k === e.mkType ? ' on' : ''}" data-mk="${k}">${l}</button>`).join('')}</div>` : ''}
      <label class="field"><span>NAME (OPTIONAL)</span><input id="triName" maxlength="60" autocomplete="off" placeholder="${isMk ? 'e.g. Cherry lip gloss' : 'e.g. Black cardigan'}" value="${esc(e.name)}"></label>
      <div class="sheet-actions">${batch ? `<button type="button" class="btn" data-a="remove">Remove</button><button type="button" class="btn pink" data-a="back">Done</button>`
        : `<button type="button" class="btn" data-a="skip">Cancel</button><button type="button" class="btn pink" data-a="add"${isMk && !e.color ? ' disabled' : ''}>${isMk ? 'Add color' : 'Add to closet'}</button>`}</div>`;
    const cv = $('#triCanvas', body), src = isMk || !e.cut ? e.canvas : (e.preview || (e.preview = Cutout.render(e.canvas, e.mask, 640)));
    if (src) { cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); if (!isMk && e.cut && src.crop && canTuck(cat)) tintBack(cv, Cutout.cropPolys(e.bk, src.crop)); }
    if (isMk) cv.addEventListener('click', ev => {
      // the canvas is letterboxed with object-fit: contain
      const r = cv.getBoundingClientRect(), cw = e.canvas.width, ch = e.canvas.height;
      const k = Math.min(r.width / cw, r.height / ch), ox = (r.width - cw * k) / 2, oy = (r.height - ch * k) / 2;
      const x = (ev.clientX - r.left - ox) / k, y = (ev.clientY - r.top - oy) / k;
      if (x < 0 || y < 0 || x >= cw || y >= ch) return;
      const c = Cutout.sample(e.canvas, x, y, 3);
      if (c) { keepName(); e.color = c; renderImp(); }
    });
    const keepName = () => { const i = $('#triName', body); if (i) e.name = i.value; };
    $('#triName', body).addEventListener('input', ev => { e.name = ev.target.value; });
    bindDetail(body, e, keepName);
  }
  function bindDetail(body, e, keepName = () => { }) {
    body.onclick = async ev => {
      const b = ev.target.closest('button'); if (!b || !body.contains(b)) return;
      if (b.dataset.c) { keepName(); sfx('tick'); e.cat = b.dataset.c; e.auto = false; e.thumb = e.canvas ? thumbFor(e) : e.thumb; entryBack(e); return renderImp(); }
      if (b.dataset.sub) { keepName(); e.sub = b.dataset.sub; return renderImp(); }
      if (b.dataset.mk) { keepName(); e.mkType = b.dataset.mk; return renderImp(); }
      if (b.dataset.cut) { keepName(); e.cut = b.dataset.cut === '1'; e.thumb = thumbFor(e); return renderImp(); }
      if (b.dataset.lsize !== undefined) { sfx('tick'); e.link.size = b.dataset.lsize; $$('[data-lsize]', body).forEach(x => x.classList.toggle('on', x === b)); return; }
      if (b.dataset.lpic) {
        const p = e.link.pics[+b.dataset.lpic]; if (!p || p.src === e.link.at) return;
        keepName(); sfx('tick'); e.status = 'busy'; e.note = 'Getting that picture…'; renderImp();
        try { const bl = await Links.picture(p.src); e.file = new File([bl], 'link.jpg', { type: bl.type }); e.link.at = p.src; e.link.worn = p.worn; Object.assign(e, { canvas: null, preview: null, pinned: false, bkMine: false, noStraighten: false, cut: true }); if (!e.said && e.auto) e.cat = null; }
        catch (err) { toast('That picture didn’t load.'); }
        e.note = ''; e.status = 'wait'; renderImp(); processQueue(); return;
      }
      if (b.dataset.straight) {
        keepName(); e.noStraighten = b.dataset.straight === '0'; sfx(e.noStraighten ? 'flip' : 'magic'); e.canvas = null; e.preview = null; e.pinned = false;
        e.status = 'wait'; renderImp(); processQueue(); return;
      }
      if (b.dataset.how) {
        if (b.dataset.how === e.how) return;
        keepName(); sfx('magic'); e.want = b.dataset.how; e.canvas = null; e.preview = null; e.pinned = false; e.bkMine = false;
        e.status = 'wait'; renderImp(); processQueue(); return;
      }
      const a = b.dataset.a;
      if (a === 'touch' || a === 'tuck' || a === 'around') {
        keepName();
        const res = await Cutout.openEditor(await canvasFor(e), e.cut ? e.mask : fullMask(e), { tol: e.tol, cat: e.cat, back: canTuck(e.cat) ? e.bk || [] : null, start: a === 'tuck' ? 'back' : a === 'around' ? 'loop' : 'cut', find: findIn });
        if (res) {
          if (res.canvas) { e.canvas = res.canvas; e.w = res.canvas.width; e.h = res.canvas.height; e.pinned = true; }
          e.mask = res.mask; e.tol = res.tol; e.cut = true; e.ok = true; e.preview = null;
          const f = Cutout.analyze(e.mask, e.w, e.h, Cutout.getData(e.canvas));
          e.pairCut = f && f.pair ? f.pairCut : 0; e.feat = Cutout.features(f);
          if (e.cat !== 'makeup') e.color = Cutout.dominant(Cutout.getData(e.canvas), e.mask) || e.color;
          if (res.looped) e.looped = true;
          // one piece taken off someone isn't a model any more
          if (e.auto && !e.said || e.looped && e.cat === 'model') { const g = Cutout.guess(f, e.file.name, learnTypes(), e.looped); e.guess = g; e.cat = g; e.auto = true; }
          // what the player marked stays; otherwise it is looked for again on the new cut-out
          if (res.back && (res.backTouched || e.bkMine)) { e.bk = res.back; e.bkMine = true; } else if (e.looped && e.worn) e.bk = []; else entryBack(e);
          e.thumb = thumbFor(e);
        }
        return renderImp();
      }
      if (a === 'back') { keepName(); imp.view = 'grid'; return renderImp(); }
      if (a === 'remove') { e.removed = true; imp.view = live().length ? 'grid' : 'start'; return renderImp(); }
      if (a === 'skip') { closeSheet(); return; }
      if (a === 'add') {
        keepName();
        const label = b.textContent, run = imp.run; b.disabled = true; b.textContent = 'Saving…';
        try { await saveEntry(e); added(run); }
        catch (err) { b.disabled = false; b.textContent = label; toast(errMsg(err)); }
      }
    };
  }
  const defaultName = cat => `${catInfo(cat).one} ${ITEMS.filter(i => i.cat === cat).length + 1}`;
  function renderAddDone(body) {
    const n = imp.added.length, m = imp.shades;
    if (n || m) sfx('fanfare');
    const parts = [];
    if (n) parts.push(`${n} piece${n > 1 ? 's' : ''}`);
    if (m) parts.push(`${m} makeup color${m > 1 ? 's' : ''}`);
    const one = n === 1 && imp.added[0].cat !== 'model' ? imp.added[0] : null;
    body.innerHTML = `<div class="done"><div class="done-star">${ICON.star}</div><h3>${parts.length ? 'Added ' + parts.join(' and ') : 'Nothing added this time'}</h3>
      ${n ? `<div class="done-strip checker">${imp.added.slice(-12).map(i => `<img src="${esc(imageURL(i.id))}" alt="">`).join('')}</div>` : ''}
      ${n ? '<p class="hint-line">Each piece was sized to the doll from its shape. You can fine-tune any of them with its pencil.</p>' : ''}
      <div class="sheet-actions"><button type="button" class="btn" data-a="more">Add more</button>${one ? '<button type="button" class="btn" data-a="fit">Fine-tune fit</button>' : ''}<button type="button" class="btn pink" data-a="see">${n ? (n > 1 ? 'Try them on' : 'Try it on') : 'Close'}</button></div></div>`;
    body.onclick = e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'more') { imp.added = []; imp.shades = 0; imp.entries = []; imp.view = 'start'; imp.run++; return renderImp(); }
      const added = imp.added.slice(), shades = imp.shades;
      closeSheet();
      if (added.length) { for (const it of added) wearDirect(it); const last = added[added.length - 1]; ui.cat = last.cat === 'model' ? 'body' : last.cat; ui.group = catInfo(ui.cat).g; ui.zoom = null; }
      else if (shades) { ui.cat = glamOf(ui.mk); ui.group = 'glam'; }
      renderCats(); renderDrawer(); renderStage(); applyVB(true); scheduleSave();
      const newModel = added.filter(i => i.cat === 'model').pop();
      if (newModel) startFit(newModel);
      else if (b.dataset.a === 'fit' && one) startFit(one);
    };
  }

  /* ---------- the outfit list ---------- */
  const picOf = it => it.builtin ? (it.icon ? `<svg viewBox="${it.icon.vb}" aria-hidden="true">${it.icon.svg}</svg>` : `<svg viewBox="${vbFor(it)}" aria-hidden="true">${it.svg.replace(/ clip-path="url\(#noarms\)"/g, '')}</svg>`) : `<img src="${esc(imageURL(it.id))}" alt="">`;
  const heartBtn = it => `<button type="button" class="rbtn heart${isFave(it.id) ? ' on' : ''}" data-a="fave" data-id="${it.id}" aria-pressed="${isFave(it.id)}" aria-label="${isFave(it.id) ? 'Remove from favorites' : 'Add to favorites'}">${ICON.heart}</button>`;
  function openOutfit() {
    if (ui.fitting) return;
    openSheet('What you’re wearing', body => {
      const draw = () => {
        const worn = wornList().map(w => w.item);
        body.innerHTML = worn.length ? `<p class="hint-line">Tap the lock on a piece to keep it on when <b>Auto Dress</b> picks the rest.</p><ul class="wlist">${worn.map(it => `
          <li><button type="button" class="wpic" data-a="go" data-id="${it.id}" aria-label="Go to ${esc(it.name)}">${picOf(it)}</button>
            <div class="wname"><b>${esc(it.name)}</b><span>${esc(it.brand ? it.brand : catInfo(it.cat).one)}${/^https:/.test(it.url || '') ? ` · <a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">shop</a>` : ''}</span></div>
            ${canSize(it) ? `<button type="button" class="chip sz" data-a="size" data-id="${it.id}" aria-label="Size of ${esc(it.name)}: ${esc(sizeName(it))}">${esc(sizeName(it))}</button>` : ''}
            ${heartBtn(it)}<button type="button" class="rbtn lock${isKept(it.id) ? ' on' : ''}" data-a="keep" data-id="${it.id}" aria-pressed="${isKept(it.id)}" aria-label="Keep ${esc(it.name)} on for Auto Dress">${ICON.lock}</button>
            <button type="button" class="rbtn" data-a="off" data-id="${it.id}" aria-label="Take off ${esc(it.name)}">✕</button></li>`).join('')}</ul>
          <div class="sheet-actions"><button type="button" class="btn" data-a="dress">Auto Dress the rest</button><button type="button" class="btn pink" data-a="save">Save look</button></div>`
          : `<div class="empty"><div class="done-star">${ICON.star}</div><p><b>Nothing on yet.</b></p><p>Pick pieces from the closet, or let Auto Dress choose.</p><div class="btn-row center"><button type="button" class="btn pink" data-a="dress">Auto Dress</button></div></div>`;
      };
      draw();
      body.onclick = e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const a = b.dataset.a, id = b.dataset.id;
        if (a === 'fave') { toggleFave(id); draw(); }
        else if (a === 'keep') { S.settings.keep = flip(S.settings.keep.filter(isWorn), id); sfx('tick'); scheduleSave(); draw(); }
        else if (a === 'off') { unwear(id); sfx('off'); changed(true); draw(); }
        else if (a === 'go') { const it = itemById(id); closeSheet(); ui.rack = 'all'; setCat(it.cat); const t = $$('[data-wear]', drawerIn).find(x => x.dataset.wear === id); if (t) { revealIn(t.closest('.grid'), t, true); revealIn(drawerIn, t); } }
        else if (a === 'size') { closeSheet(); openPanel({ id }); }
        else if (a === 'dress') { closeSheet(); shuffle(); }
        else if (a === 'save') { closeSheet(); saveLook(); }
      };
    });
  }

  /* ---------- editing a photo piece ---------- */
  function openShopItem(it) {
    openSheet('About this piece', body => {
      body.innerHTML = `
        <div class="item-preview checker"><img src="${esc(it.src)}" alt=""></div>
        <p class="shop-name"><b>${esc(it.name)}</b><br>${esc(it.brand)} · ${esc((SHOP_STYLES.find(x => x[0] === it.style) || ['', ''])[1])}</p>
        ${it.url ? `<p class="dim"><a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">See it at ${esc(it.brand)}</a></p>` : ''}
        <div class="btn-row"><button type="button" class="btn" data-a="around">Dress around it</button><button type="button" class="btn" data-a="fave" aria-pressed="${isFave(it.id)}">${isFave(it.id) ? '♥ Favorite' : '♡ Favorite'}</button></div>
        ${canSize(it) ? `<div class="btn-row"><button type="button" class="btn" data-a="size">Size: ${esc(sizeName(it))}</button></div>` : ''}<div class="btn-row"><button type="button" class="btn" data-a="fit">Adjust fit on doll</button>${canTuck(it.cat) ? '<button type="button" class="btn" data-a="tuck">What goes behind</button>' : ''}</div>
        <div class="sheet-actions"><button type="button" class="btn" data-close>Close</button><button type="button" class="btn pink" data-a="wear">${isWorn(it.id) ? 'Take it off' : 'Wear it'}</button></div>`;
      body.onclick = e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        if (b.dataset.a === 'fave') { const on = toggleFave(it.id); b.textContent = on ? '♥ Favorite' : '♡ Favorite'; b.setAttribute('aria-pressed', on); return; }
        closeSheet();
        if (b.dataset.a === 'around') return dressAround(it);
        if (b.dataset.a === 'size') return openPanel({ id: it.id });
        if (b.dataset.a === 'fit') startFit(it); else if (b.dataset.a === 'tuck') tuckShopItem(it).catch(err => toast(errMsg(err))); else toggleWear(it.id);
      };
    });
  }
  function openItem(id) {
    if (SHOPBY.has(id)) return openShopItem(SHOPBY.get(id));
    const it = ITEMS.find(i => i.id === id);
    if (!it) return;
    let cat = it.cat, sub = it.sub || 'neck';
    openSheet('Edit piece', body => {
      const draw = () => {
        const name = $('#itName', body) ? $('#itName', body).value : it.name;
        body.innerHTML = `
          <div class="item-preview checker"><img src="${esc(imageURL(it.id))}" alt=""></div>
          <label class="field"><span>NAME</span><input id="itName" maxlength="60" autocomplete="off" value="${esc(name)}"></label>
          ${it.brand || it.url ? `<p class="dim">${esc(it.brand || '')}${/^https:/.test(it.url || '') ? `${it.brand ? ' · ' : ''}<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">See it at the shop</a>` : ''}</p>` : ''}
          <div class="field-label">WHAT IS IT?</div>
          <div class="chips">${PHOTO_TYPES.map(c => `<button type="button" class="chip${c === cat ? ' on' : ''}" data-c="${c}">${catInfo(c).one}</button>`).join('')}</div>
          ${cat === 'jewelry' ? `<div class="field-label">WEAR IT ON</div><div class="chips">${SUBS.map(([k, l]) => `<button type="button" class="chip${k === sub ? ' on' : ''}" data-sub="${k}">${l}</button>`).join('')}</div>` : ''}
          ${it.cat === 'model' ? '' : `<div class="btn-row"><button type="button" class="btn" data-a="around">Dress around it</button><button type="button" class="btn" data-a="fave" aria-pressed="${isFave(it.id)}">${isFave(it.id) ? '♥ Favorite' : '♡ Favorite'}</button></div>`}
          ${Sizes.SIZED.includes(cat) || cat === 'model' ? `<div class="btn-row"><button type="button" class="btn" data-a="size">${cat === 'model' ? 'Height and measurements' : 'Size: ' + esc(sizeName(it))}</button></div>` : ''}
          <div class="btn-row"><button type="button" class="btn" data-a="fit">Adjust fit on doll</button><button type="button" class="btn" data-a="touch">Touch up cutout</button>${canTuck(cat) ? '<button type="button" class="btn" data-a="tuck">What goes behind</button>' : ''}</div>
          <div class="del-zone" id="delZone"><button type="button" class="btn ghost-danger" data-a="del">Delete from closet</button></div>
          <div class="sheet-actions"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn pink" data-a="save">Save</button></div>`;
      };
      draw();
      const apply = async () => {
        const name = ($('#itName', body).value || '').trim() || it.name;
        const moved = cat !== it.cat || (cat === 'jewelry' && sub !== it.sub);
        if (moved) {
          const wasWorn = isWorn(it.id);
          if (wasWorn) unwear(it.id);
          it.cat = cat; it.sub = cat === 'jewelry' ? sub : null;
          it.fit = defaultFit(it.cat, it.sub, it.iw, it.ih); delete it.fitAuto; delete it.anchors;
          if (it.cat !== 'model') try { it.fitAuto = smartFit(it.cat, it.sub, await imageCanvas(it)); it.fit = learnedFit(it.cat, it.fitAuto); } catch (e) { }
          if (canTuck(cat)) try { await autoBack(it); } catch (e) { }
          if (wasWorn) wearDirect(it);
        }
        it.name = name;
        await Store.updateItem(it);
        if (moved) scheduleSave();
      };
      body.onclick = async e => {
        const b = e.target.closest('button'); if (!b || b.hasAttribute('data-close')) return;
        if (b.dataset.c) { cat = b.dataset.c; return draw(); }
        if (b.dataset.sub) { sub = b.dataset.sub; return draw(); }
        const a = b.dataset.a;
        try {
          if (a === 'save') { b.disabled = true; await apply(); closeSheet(); renderAll(); toast('Saved'); }
          else if (a === 'fave') { toggleFave(it.id); draw(); }
          else if (a === 'around') { await apply(); closeSheet(); renderAll(); if (it.cat !== 'model') dressAround(it); }
          else if (a === 'size') { await apply(); closeSheet(); if (it.cat === 'model') { S.avatar.model = it.id; changed(true); openPanel({ id: 'body' }); } else openPanel({ id: it.id }); }
          else if (a === 'fit') { await apply(); closeSheet(); startFit(it); }
          else if (a === 'touch' || a === 'tuck') { await apply(); await touchUpItem(it, a === 'tuck'); renderAll(); draw(); }
          else if (a === 'del') {
            $('#delZone', body).innerHTML = `<p>Delete “${esc(it.name)}”? The photo is removed from your closet and from any saved looks.</p><div class="btn-row"><button type="button" class="btn" data-a="keep">Keep it</button><button type="button" class="btn danger" data-a="really">Delete</button></div>`;
          } else if (a === 'keep') draw();
          else if (a === 'really') {
            b.disabled = true;
            await Store.deleteItem(it);
            sfx('trash');
            ITEMS = ITEMS.filter(i => i.id !== it.id);
            unwear(it.id);
            S.settings.faves = S.settings.faves.filter(x => x !== it.id);
            closeSheet(); renderAll(); scheduleSave(); toast('Deleted from your closet');
            dropFromLooks(it.id);
          }
        } catch (err) { b.disabled = false; toast(errMsg(err)); }
      };
    });
  }
  async function dropFromLooks(id) {
    for (const look of LOOKS) {
      const o = look.outfit || {}; let hit = !!(look.avatar && look.avatar.model === id);
      if (hit) look.avatar.model = 'doll';
      for (const c of Object.keys(o)) { if (Array.isArray(o[c]) && o[c].includes(id)) { o[c] = o[c].filter(x => x !== id); hit = true; } else if (o[c] === id) { o[c] = null; hit = true; } }
      if (hit) await freshLook(look);
    }
  }
  async function freshLook(look) { try { look.thumb = (await renderLookCanvas(look, 200)).toDataURL('image/jpeg', .8); await Store.updateLook(look); } catch (e) { } }
  async function touchUpItem(it, tuck) {
    const blob = await Store.blobFor(it.id);
    if (!blob) throw new Error('Could not open this photo.');
    const canvas = await Cutout.loadFile(blob, 1000), mask = alphaOf(canvas).mask;
    const res = await Cutout.openEditor(canvas, mask, { tol: 30, cat: it.cat, back: canTuck(it.cat) ? it.bk || [] : null, start: tuck ? 'back' : 'cut', find: findIn });
    if (!res) return;
    if (!res.cutTouched) {   // the picture itself is unchanged
      if (res.backTouched) { outlinesFor(it, cleanBack(res.back), it.sd); await Store.updateItem(it); }
      return;
    }
    const out = Cutout.render(res.canvas || canvas, res.mask, 820);
    if (!out) throw new Error('Nothing is left after the cutout, so the photo was kept as it was.');
    const nb = await Cutout.toBlob(out), f = it.fit, c = out.crop;
    if (f && !res.canvas) {
      const dx = (c.x + c.w / 2 - .5) * f.w * (f.flip ? -1 : 1), dy = (c.y + c.h / 2 - .5) * f.h, a = (f.r || 0) * Math.PI / 180;
      f.cx = f1(f.cx + dx * Math.cos(a) - dy * Math.sin(a)); f.cy = f1(f.cy + dx * Math.sin(a) + dy * Math.cos(a)); f.w = f1(f.w * c.w); f.h = f1(f.h * c.h);
      if (Array.isArray(it.nailPts)) it.nailPts = it.nailPts.map(n => ({ ...n, u: (n.u - (c.x + c.w / 2 - .5)) / c.w, v: (n.v - (c.y + c.h / 2 - .5)) / c.h, s: n.s / c.h }));
    } else if (f) { const k = f.w / it.iw; f.w = out.width * k; f.h = out.height * k; }   // (it was turned)
    if (it.fitAuto) it.fitAuto = smartFit(it.cat, it.sub, out);
    if (it.col) it.col = Cutout.dominant(Cutout.getData(res.canvas || canvas), res.mask) || it.col;
    it.iw = out.width; it.ih = out.height;
    delete it.wb; delete it.ct;   // (known only for the picture it came with)
    if (canTuck(it.cat)) outlinesFor(it, cleanBack(Cutout.cropPolys(res.back, out.crop)), sidesOf(it.cat, out));
    await Store.replaceImage(it, nb);
    dataURLCache.delete(it.id);
    freshLooks(it.id);
  }
  // saved looks that show a piece get new pictures when it changes
  async function freshLooks(id) { for (const l of LOOKS.filter(l => (l.avatar && l.avatar.model === id) || Object.values(l.outfit || {}).flat().includes(id))) { await nextFrame(); await freshLook(l); } }
  // find a closet piece's back collar, lining and side edges from its picture; true when it has a back
  async function autoBack(it, sure) {
    const blob = await Store.blobFor(it.id); if (!blob) return false;
    const c = await Cutout.loadFile(blob, 1000), { data, mask } = alphaOf(c);
    outlinesFor(it, cleanBack(findBack(data, mask, it.cat, sure)), sidesOf(it.cat, c, mask));
    return !!it.bk;
  }
  // pieces added before this existed are looked at once, quietly, one at a time
  async function tuckOlder() {
    if (!ui.ready) return;
    // (a pack's own pieces were cut by hand: only their side edges are measured)
    const fromPack = new Set(Object.values(S.settings.packs || {}).flatMap(o => Object.values(o || {}))); let n = 0, worn = false;
    for (const it of ITEMS.filter(i => TUCKS.includes(i.cat) && !i.bkV)) {
      await new Promise(r => setTimeout(r, 60));
      if (ui.fitting || !$('#sheet').hidden || !$('#editor').hidden) return;   // busy; the rest wait for the next visit
      try { if (await autoBack(it, fromPack.has(it.id) ? 2 : .55)) n++; worn = worn || isWorn(it.id); await Store.updateItem(it); } catch (e) { }
    }
    if (worn) renderStage();
    if (n) toast(`Tucked the back collar behind your doll on ${n} piece${n > 1 ? 's' : ''}. Change it with the piece's pencil.`, { ms: 6000 });
  }
  // the same marks on a collection piece, kept with the player's settings
  async function tuckShopItem(it) {
    const img = await loadImg(it.src), c = document.createElement('canvas'), k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const res = await Cutout.openEditor(c, alphaOf(c).mask, { cat: it.cat, back: it.bk || [], start: 'back', only: true });
    if (!res || !res.backTouched) return;
    const bk = cleanBack(res.back); if (bk) it.bk = bk; else delete it.bk;
    (S.settings.backs || (S.settings.backs = {}))[it.id] = JSON.stringify(bk || []);
    scheduleSave(); renderAll();
  }

  /* ---------- looks ---------- */
  const dataURLCache = new Map();
  const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not draw this look.')); i.src = src; });
  async function urlToDataURL(u) {
    try { const r = await fetch(u); if (r.ok) return await blobToDataURL(await r.blob()); } catch (e) { }
    const img = await loadImg(u);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  }
  async function photoDataURL(id) {
    let u = dataURLCache.get(id);
    if (!u) u = await urlToDataURL(imageURL(id));
    // the 60 used last are kept
    dataURLCache.delete(id); dataURLCache.set(id, u);
    if (dataURLCache.size > 60) dataURLCache.delete(dataURLCache.keys().next().value);
    return u;
  }
  async function renderLookCanvas(look, width, { room = true } = {}) {
    const worn = [];
    for (const w of wornList(look.outfit)) {
      if (w.item.builtin) worn.push(w);
      else { try { worn.push({ item: w.item, url: await photoDataURL(w.item.id) }); } catch (e) { } }
    }
    const mi = modelItem(look.avatar);
    let model = null;
    if (mi) { try { model = { item: mi, url: await photoDataURL(mi.id) }; } catch (e) { } }
    const av = { ...look.avatar, body: S.avatar.body };
    const inner = ART.doll(av, makeupObj(look.makeup), worn, { withRoom: room, model, photoMakeup: pmkOf(look.avatar), layers: { tuck: !!look.outfit.tuck, shoesOver: !!look.outfit.shoesOver } }).replace(/<image href=/g, '<image xlink:href=');
    const vb = ART.viewFor(worn, mi, av), height = Math.round(width * ART.VB.h / ART.VB.w);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${vb.map(f1).join(' ')}"><defs>${ART.DEFS}</defs>${inner}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = await loadImg(url);
      const c = document.createElement('canvas'); c.width = width; c.height = height;
      const ctx = c.getContext('2d'); if (room) { ctx.fillStyle = '#ffc6e4'; ctx.fillRect(0, 0, width, height); }
      ctx.drawImage(img, 0, 0, width, height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  const currentLook = () => ({ outfit: clone(S.outfit), makeup: clone(S.makeup), avatar: clone(S.avatar) });
  function nextLookName() { let n = LOOKS.length + 1; const has = k => LOOKS.some(l => l.name === `Look ${String(k).padStart(2, '0')}`); while (has(n)) n++; return `Look ${String(n).padStart(2, '0')}`; }
  async function saveLook() {
    if (!ui.ready) return toast('Your closet is still loading. Try again in a moment.');
    const btn = $('#saveLookBtn'); btn.disabled = true;
    try {
      const look = { ...currentLook(), name: nextLookName() };
      try { look.thumb = (await renderLookCanvas(look, 200)).toDataURL('image/jpeg', .8); } catch (e) { look.thumb = ''; }
      const rec = await Store.addLook(look);
      LOOKS.unshift(rec); updateLooksCount(); flash(); sfx('sparkle');
      toast(`Saved “${rec.name}”`, { action: 'See looks', onAction: openLooks });
    } catch (e) { toast(errMsg(e)); }
    finally { btn.disabled = false; }
  }
  async function saveFile(blob, name) {
    if (window.claude && typeof window.claude.use === 'function') {
      try {
        const dl = await claude.use('downloads');
        if (dl) { await dl.save({ filename: name, data: blob }); return toast('Saved'); }
      } catch (e) {
        if (e && e.code === 'declined') return;
        if (e && e.code === 'host_unavailable') return toast('This app can’t save files here. Open the page in a browser to save it.');
      }
    }
    try {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  async function saveLookImage(look) {
    toast('Drawing your look…');
    const c = await renderLookCanvas(look, 880);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    sfx('camera');
    await saveFile(blob, `${(look.name || 'my-look').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
  }
  const svgImg = async svg => { const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); } };
  // a picture to share: the look, its name, what is in it and the title graphic
  async function saveLookCard(look) {
    toast('Making your card…');
    const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
    await Promise.all(['400 60px "Bagel Fat One"', '500 28px Rubik', '700 30px Rubik', '400 34px VT323'].map(f => document.fonts ? document.fonts.load(f).catch(() => { }) : 0));
    x.fillStyle = '#5a1f8f'; x.fillRect(0, 0, W, H); x.save(); x.rotate(-.42); x.fillStyle = '#6b28a6'; for (let y = -200; y < 2200; y += 84) x.fillRect(-900, y, 2600, 42); x.restore();
    const panel = (a, b, w, h, r, fill, line) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); x.fillStyle = fill; x.fill(); if (line) { x.lineWidth = 6; x.strokeStyle = line; x.stroke(); } };
    const lg = await svgImg(LOGO.svg('width="818" height="262"', 'c')); x.drawImage(lg, 36, 22, 440, 141);
    const pw = 516, ph = Math.round(pw * ART.VB.h / ART.VB.w), py = H - ph - 44, pic = await renderLookCanvas(look, pw);
    panel(40, py, pw, ph, 30, '#ffc6e4'); x.save(); x.beginPath(); x.roundRect ? x.roundRect(40, py, pw, ph, 30) : x.rect(40, py, pw, ph); x.clip(); x.drawImage(pic, 40, py, pw, ph); x.restore();
    x.beginPath(); x.roundRect ? x.roundRect(40, py, pw, ph, 30) : x.rect(40, py, pw, ph); x.lineWidth = 8; x.strokeStyle = '#ffe45c'; x.stroke();
    const X = 596, CW = W - X - 40, wrap = (t, w, n) => { const out = []; let l = ''; for (const q of String(t).split(/\s+/)) { if (x.measureText(l + ' ' + q).width > w && l) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } out.push(l); if (out.length > n) { out.length = n; out[n - 1] = out[n - 1].replace(/.{1,2}$/, '…'); } return out; };
    let y = py + 10;
    x.textBaseline = 'top'; x.font = '400 58px "Bagel Fat One", Rubik, sans-serif'; x.fillStyle = '#ffe45c';
    for (const l of wrap(look.name || 'My look', CW, 2)) { x.fillText(l, X, y); y += 62; }
    y += 22;
    const worn = wornList(look.outfit).map(w => w.item), room = H - 44 - y, rowH = Math.min(118, Math.max(92, Math.floor(room / Math.max(1, worn.length)))), n = Math.min(worn.length, Math.floor(room / rowH));
    for (let i = 0; i < n; i++) {
      const it = worn[i], h = rowH - 12; panel(X, y, CW, h, 20, 'rgba(255,249,240,.96)', '#1c0b29');
      if (i === n - 1 && worn.length > n) { x.fillStyle = '#1c0b29'; x.font = '700 28px Rubik, sans-serif'; x.fillText(`+ ${worn.length - n + 1} more pieces`, X + 24, y + h / 2 - 15); break; }
      try {
        const im = it.builtin ? await svgImg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="160" height="160" viewBox="${it.icon ? it.icon.vb : vbFor(it)}"><defs>${ART.DEFS}</defs>${it.icon ? it.icon.svg : it.svg.replace(/ clip-path="url\(#noarms\)"/g, '')}</svg>`) : await loadImg(await photoDataURL(it.id));
        const b = h - 16, k = Math.min(b / im.width, b / im.height), w = im.width * k, q = im.height * k; x.drawImage(im, X + 10 + (b - w) / 2, y + 8 + (b - q) / 2, w, q);
      } catch (e) { }
      const tx = X + h + 6, tw = CW - h - 18; x.fillStyle = '#1c0b29'; x.font = '700 25px Rubik, sans-serif';
      const nm = wrap(it.name, tw, it.brand && h < 100 ? 1 : 2), lines = nm.length * 28 + (it.brand ? 25 : 0); let ty = y + (h - lines) / 2;
      for (const l of nm) { x.fillText(l, tx, ty); ty += 28; }
      if (it.brand) { x.font = '500 21px Rubik, sans-serif'; x.fillStyle = '#b3126e'; x.fillText(wrap(it.brand, tw, 1)[0], tx, ty); }
      y += rowH;
    }
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
    sfx('camera');
    await saveFile(blob, `vdressup-${(look.name || 'my-look').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`);
  }
  // every saved look walks the runway, one after another
  function openShow(from = 0) {
    if (!LOOKS.length || $('#show')) return;
    const list = LOOKS.slice(), cache = new Map(), el = document.createElement('div');
    let i = from, timer = 0, playing = true, token = 0;
    const back = document.activeElement;
    el.id = 'show'; el.className = 'show'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Runway show');
    const vb = ART.VB, B = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, PAUSE = B('M6 4h4v16H6zM14 4h4v16h-4z'), PLAY = B('M7 4l13 8-13 8z');
    el.innerHTML = `<svg viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART.room({ room: 'runway' }, true)}</svg><div class="show-stage"></div><div class="show-flash"></div>
      <div class="show-logo">${LOGO.svg('aria-hidden="true"', 'r')}</div><div class="show-name" aria-live="polite"></div>
      <div class="show-bar"><button type="button" data-s="prev" aria-label="Previous look">${B('M17 4 6 12l11 8z')}</button><button type="button" data-s="play" aria-label="Pause">${PAUSE}</button><button type="button" data-s="next" aria-label="Next look">${B('M7 4l11 8-11 8z')}</button><button type="button" class="wear" data-s="wear" aria-label="Wear this look">Wear</button></div>
      <button type="button" class="show-x" data-s="close" aria-label="Close the show">${B('M5 3 12 10 19 3l2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z')}</button>`;
    document.body.appendChild(el); $('#app').inert = true; $('#toast').hidden = true;
    const stage = $('.show-stage', el), svg = $('svg', el);
    const fit = () => { svg.setAttribute('preserveAspectRatio', innerWidth / innerHeight > vb.w / vb.h ? 'xMidYMid meet' : 'xMidYMax slice'); svg.style.overflow = 'visible'; };
    fit(); window.addEventListener('resize', fit);
    const get = k => { const l = list[k]; if (!cache.has(k)) { cache.set(k, renderLookCanvas(l, Math.round(Math.min(900, innerHeight * 1.5 * vb.w / vb.h)), { room: false }).catch(() => null)); for (const o of cache.keys()) if (cache.size > 5 && Math.abs(o - k) > 2 && o !== 0) cache.delete(o); } return cache.get(k); };
    const go = async k => {
      i = (k + list.length) % list.length; const my = ++token; clearTimeout(timer);
      const c = await get(i); if (my !== token || !el.isConnected) return;
      for (const o of [...stage.children]) { o.className = 'out'; setTimeout(() => o.remove(), 480); }
      if (c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); n.className = 'in'; stage.appendChild(n); }
      $('.show-name', el).innerHTML = `${esc(list[i].name)}<small>${i + 1} of ${list.length}</small>`;
      setTimeout(() => { if (my === token && el.isConnected) { const f = $('.show-flash', el); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); sfx('camera'); } }, 1500);
      get((i + 1) % list.length);
      if (playing) timer = setTimeout(() => go(i + 1), 4200);
    };
    const close = () => { clearTimeout(timer); token++; SFX.beat(false); window.removeEventListener('resize', fit); document.removeEventListener('keydown', key, true); el.remove(); $('#app').inert = !$('#sheet').hidden; if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const setPlay = on => { playing = on; const b = $('[data-s="play"]', el); b.innerHTML = on ? PAUSE : PLAY; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); SFX.beat(on); clearTimeout(timer); if (on) timer = setTimeout(() => go(i + 1), 2500); };
    const act = a => { if (a === 'close') close(); else if (a === 'prev') go(i - 1); else if (a === 'next') go(i + 1); else if (a === 'play') setPlay(!playing); else if (a === 'wear') { const l = list[i]; close(); closeSheet(); wearLook(l); } };
    const key = e => { const a = { Escape: 'close', ArrowLeft: 'prev', ArrowRight: 'next', ' ': 'play' }[e.key]; if (e.key === 'Tab') { const b = $$('button', el), k = b.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); return b[(k + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } if (!a || (a === 'play' && document.activeElement.closest && document.activeElement.closest('#show button'))) return; e.preventDefault(); e.stopPropagation(); act(a); };
    document.addEventListener('keydown', key, true);
    el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) act(b.dataset.s); });
    $('[data-s="play"]', el).focus({ preventScroll: true });
    SFX.beat(true); go(i);
  }
  function wearLook(look) {
    const before = currentLook();
    S.outfit = merge(DEFAULT_STATE().outfit, clone(look.outfit));
    S.makeup = merge(DEFAULT_STATE().makeup, clone(look.makeup));
    if (look.avatar) { const body = S.avatar.body; S.avatar = underColors(merge(DEFAULT_STATE().avatar, clone(look.avatar)), look.avatar); S.avatar.body = body; }   // (whose measurements they are doesn't change with the clothes)
    if (!modelItem()) S.avatar.model = 'doll';
    if (look.avatar) underSig = null;
    flash(); sfx('magic'); changed(true);
    toast(`Wearing “${look.name}”`, { action: 'Undo', onAction: () => { Object.assign(S, before); underSig = null; changed(true); } });
  }
  function updateLooksCount() { $('#looksCount').textContent = LOOKS.length ? LOOKS.length : ''; }
  function openLooks() {
    openSheet('Saved looks', body => {
      const draw = () => {
        if (!LOOKS.length) {
          body.innerHTML = `<div class="empty"><div class="done-star">${ICON.star}</div><p><b>No saved looks yet.</b></p><p>Dress your doll, then tap <span class="kbd">SAVE LOOK</span> on the screen. Your looks collect here so you can wear them again or save them as pictures.</p><div class="btn-row center"><button type="button" class="btn" data-a="img-now">Save current look as picture</button></div></div>`;
          return;
        }
        body.innerHTML = `<div class="btn-row"><button type="button" class="btn pink" data-a="show">▶ Runway show</button><button type="button" class="btn" data-a="img-now">Save what’s on as a card</button></div><div class="looks">${LOOKS.map(l => `
          <div class="look" data-id="${esc(l.id)}">
            <button type="button" class="look-img" data-a="wear" aria-label="Wear ${esc(l.name)}">${l.thumb ? `<img src="${esc(l.thumb)}" alt="">` : ICON.star}</button>
            <div class="look-meta"><button type="button" class="look-name" data-a="rename" aria-label="Rename ${esc(l.name)}">${esc(l.name)}${ICON.pencil}</button><span>${new Date(l.created).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
            <div class="look-acts"><button type="button" class="mini" data-a="wear">Wear</button><button type="button" class="mini" data-a="card">Card</button><button type="button" class="mini" data-a="img">Picture</button><button type="button" class="mini danger" data-a="del" aria-label="Delete ${esc(l.name)}">✕</button></div>
          </div>`).join('')}</div>`;
      };
      draw();
      body.onclick = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const card = b.closest('.look'), look = card && LOOKS.find(l => l.id === card.dataset.id);
        const a = b.dataset.a;
        try {
          if (a === 'show') return openShow();
          if (a === 'img-now') { b.disabled = true; await saveLookCard({ ...currentLook(), name: 'My look' }); b.disabled = false; return; }
          if (!look) return;
          if (a === 'wear') {
            closeSheet(); wearLook(look);
          } else if (a === 'rename') {
            const meta = card.querySelector('.look-meta');
            meta.innerHTML = `<input class="look-input" maxlength="40" value="${esc(look.name)}" aria-label="Look name">`;
            const inp = meta.querySelector('input');
            inp.focus(); inp.select();
            let committed = false;
            const commit = async () => {
              if (committed) return;
              committed = true; inp.onblur = null;
              const v = inp.value.trim().slice(0, 40);
              if (v && v !== look.name) { look.name = v; try { await Store.updateLook(look); } catch (err) { toast(errMsg(err)); } }
              draw();
            };
            inp.onblur = commit; inp.onchange = commit;
            inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); commit(); } else if (ev.key === 'Escape') { ev.stopPropagation(); committed = true; draw(); } };
          } else if (a === 'img') { b.disabled = true; await saveLookImage(look); b.disabled = false; }
          else if (a === 'card') { b.disabled = true; await saveLookCard(look); b.disabled = false; }
          else if (a === 'del') {
            card.querySelector('.look-acts').innerHTML = `<span class="confirm">Delete?</span><button type="button" class="mini" data-a="keep">Keep</button><button type="button" class="mini danger" data-a="really">Delete</button>`;
          } else if (a === 'keep') draw();
          else if (a === 'really') { sfx('trash'); await Store.deleteLook(look.id); LOOKS = LOOKS.filter(l => l.id !== look.id); updateLooksCount(); draw(); }
        } catch (err) { b.disabled = false; toast(errMsg(err)); }
      };
    });
  }

  /* ---------- settings & backup ---------- */
  const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function openMenu() {
    openSheet('Closet settings', body => {
      const modeTxt = {
        cloud: 'Your closet is saved to your Claude account. Open this page on your phone or your computer and everything is there.',
        local: 'Your closet is saved in this browser on this device. Add the app to your home screen so the browser keeps it, and save a backup now and then.',
        memory: 'This browser is blocking storage (private browsing can do this), so anything you add disappears when you close the page.',
      }[Store.mode];
      body.innerHTML = `
        <section class="menu-sec"><div class="field-label">STORAGE</div><p>${modeTxt}</p><p class="dim">${ITEMS.length} photo piece${ITEMS.length === 1 ? '' : 's'} · ${LOOKS.length} saved look${LOOKS.length === 1 ? '' : 's'} · ${S.shades.length} custom color${S.shades.length === 1 ? '' : 's'}</p></section>
        <section class="menu-sec"><label class="toggle"><input type="checkbox" id="optSound"${S.settings.sound !== false ? ' checked' : ''}><span>Sound effects</span></label></section>
        <section class="menu-sec"><label class="toggle"><input type="checkbox" id="optStarter"${S.settings.starter ? ' checked' : ''}><span>Show the starter rack of built-in clothes</span></label></section>
        ${SHOP.length ? `<section class="menu-sec"><label class="toggle"><input type="checkbox" id="optShop"${S.settings.shop !== false ? ' checked' : ''}><span>Show the brand collection (${SHOP.length} pieces)</span></label></section>` : ''}
        <section class="menu-sec"><div class="field-label">BACKUP</div><p>Save your whole closet (photos, looks and colors) as one file, or load a backup onto this device. Loading adds to what's here and deletes nothing.</p>
          <div class="btn-row"><button type="button" class="btn" data-a="export">Save backup</button><label class="btn">Load backup<input type="file" id="importFile" accept="application/json,.json" class="vh"></label></div><div id="importZone"></div></section>
        ${Store.mode === 'local' && !isStandalone() ? `<section class="menu-sec"><div class="field-label">INSTALL ON YOUR PHONE</div><p><b>iPhone:</b> tap Share, then <i>Add to Home Screen</i>.<br><b>Android:</b> open the browser menu and tap <i>Install app</i>.</p></section>` : ''}
        <section class="menu-sec"><div class="field-label">HELP</div><div class="btn-row"><button type="button" class="btn" data-a="tour">Replay the tour</button><button type="button" class="btn" data-a="resetdoll">Reset doll's look</button></div></section>`;
      $('#optSound', body).addEventListener('change', e => setSound(e.target.checked));
      $('#optStarter', body).addEventListener('change', e => { S.settings.starter = e.target.checked; renderDrawer(); scheduleSave(); });
      if ($('#optShop', body)) $('#optShop', body).addEventListener('change', e => { S.settings.shop = e.target.checked; ui.rackOpen = false; renderDrawer(); scheduleSave(); });
      $('#importFile', body).addEventListener('change', async e => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        let data;
        try { data = JSON.parse(await f.text()); if (!data || !['dressup26', 'vdressup'].includes(data.app)) throw new Error(); }
        catch (err) { return toast('That file isn’t a vdressup backup.'); }
        const z = $('#importZone', body);
        z.innerHTML = `<div class="confirm-box"><p>Add ${(data.items || []).length} pieces, ${(data.looks || []).length} looks and ${((data.state || {}).shades || []).length} colors from this backup?</p><div class="btn-row"><button type="button" class="btn" data-a="imp-no">Cancel</button><button type="button" class="btn pink" data-a="imp-yes">Add them</button></div></div>`;
        z.onclick = async ev => {
          const b = ev.target.closest('[data-a]'); if (!b) return;
          if (b.dataset.a === 'imp-no') { z.innerHTML = ''; return; }
          b.disabled = true; b.textContent = 'Adding…';
          try { const n = await importBackup(data, (i, t) => { b.textContent = `Adding ${i} of ${t}…`; }); z.innerHTML = `<p class="dim">${n ? `Added ${n} piece${n > 1 ? 's' : ''}.` : 'Every piece in this backup was already in your closet.'}</p>`; renderAll(); }
          catch (err) { b.disabled = false; b.textContent = 'Add them'; toast(errMsg(err)); }
        };
      });
      body.onclick = async e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        if (b.dataset.a === 'export') {
          b.disabled = true; b.textContent = 'Packing…';
          try { await exportBackup(); } catch (err) { toast(errMsg(err)); }
          b.disabled = false; b.textContent = 'Save backup';
        }
        if (b.dataset.a === 'tour') { closeSheet(); return startTour(); }
        if (b.dataset.a === 'resetdoll') {
          const before = clone(S.avatar);
          S.avatar = DEFAULT_STATE().avatar; changed(true);
          toast('Doll reset', { action: 'Undo', onAction: () => { S.avatar = before; changed(true); } });
        }
      };
    });
  }
  async function exportBackup() {
    const items = [];
    for (const it of ITEMS) {
      const b = await Store.blobFor(it.id);
      const { asset, vb, cset, csetN, ...meta } = it;
      items.push({ ...meta, image: b ? await blobToDataURL(b) : await urlToDataURL(imageURL(it.id)) });
    }
    const data = { app: 'vdressup', version: 1, exported: new Date().toISOString(), state: S, items, looks: LOOKS };
    await saveFile(new Blob([JSON.stringify(data)], { type: 'application/json' }), `vdressup-backup-${new Date().toISOString().slice(0, 10)}.json`);
  }
  function dataURLToBlob(u) {
    const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(u || '');
    if (!m) throw new Error('A photo in the backup is damaged.');
    const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: m[1] });
  }
  async function importBackup(data, progress) {
    const map = new Map(), items = data.items || [], sizes = new Map();
    const sizeOf = async it => { if (!sizes.has(it.id)) { const b = await Store.blobFor(it.id).catch(() => null); sizes.set(it.id, b ? b.size : -1); } return sizes.get(it.id); };
    let n = 0, i = 0, bad = 0;
    // oldest first, so the newest ends up at the front again
    for (const raw of [...items].reverse()) {
      progress(++i, items.length);
      if (!raw || !PHOTO_TYPES.includes(raw.cat) || !raw.image) continue;
      let blob; try { blob = dataURLToBlob(raw.image); (await createImageBitmap(blob)).close(); } catch (e) { bad++; continue; }
      let same = null; for (const it of ITEMS) if (it.cat === raw.cat && it.name === raw.name && it.iw === raw.iw && it.ih === raw.ih && await sizeOf(it) === blob.size) { same = it; break; }
      if (same) { map.set(raw.id, same.id); continue; }
      const meta = { cat: raw.cat, sub: raw.sub || null, name: String(raw.name || defaultName(raw.cat)).slice(0, 60), iw: +raw.iw || 400, ih: +raw.ih || 400, fit: raw.fit || defaultFit(raw.cat, raw.sub, +raw.iw || 400, +raw.ih || 400) };
      const bk = cleanBack(raw.bk), sd = cleanSides(raw.sd); if (bk) meta.bk = bk; if (sd) meta.sd = sd; if (raw.bkV) meta.bkV = 1; const ft = cleanFeet(raw.ft), wb = cleanWaist(raw.wb); if (ft) meta.ft = ft; if (wb) meta.wb = wb; if (raw.ct > 0 && raw.ct < 1) meta.ct = +raw.ct;
      Object.assign(meta, cleanTags(raw));
      if (raw.fitV) meta.fitV = +raw.fitV || 2;
      if (raw.fitAuto && ['cx', 'cy', 'w', 'h'].every(k => Number.isFinite(raw.fitAuto[k]))) meta.fitAuto = clone(raw.fitAuto);
      if (/^#[0-9a-f]{6}$/i.test(raw.col || '')) meta.col = raw.col;
      if (raw.cat === 'model') { const a = cleanAnchors(raw.anchors); if (a) meta.anchors = a; if (Array.isArray(raw.nailPts)) meta.nailPts = raw.nailPts.slice(0, 40).filter(q => q && ['u', 'v', 's'].every(k => Number.isFinite(q[k]))).map(q => ({ u: q.u, v: q.v, s: q.s, a: +q.a || 0 })); }
      const it = await Store.addItem(meta, blob);
      ITEMS.unshift(it); map.set(raw.id, it.id); n++;
    }
    const shades = ((data.state || {}).shades || []).filter(s => s && s.id && /^#[0-9a-f]{6}$/i.test(s.color || '') && MK.some(m => m[0] === s.type));
    for (const s of shades) if (!S.shades.some(x => x.id === s.id)) S.shades.push({ id: s.id, type: s.type, name: String(s.name || 'Color').slice(0, 60), color: s.color, gloss: !!s.gloss, shimmer: !!s.shimmer });
    const remap = id => (id && (id.startsWith('b-') || SHOPBY.has(id))) ? id : (map.get(id) || null);
    const keyOf = l => l.name + '|' + CLOTHING.map(c => l.outfit[c] || '').join('|'), have = new Set(LOOKS.filter(l => l.outfit).map(keyOf));
    for (const l of [...(data.looks || [])].reverse()) {
      if (!l || !l.outfit) continue;
      const outfit = {};
      for (const c of CLOTHING) outfit[c] = c === 'jewelry' ? (l.outfit.jewelry || []).map(remap).filter(Boolean) : remap(l.outfit[c]);
      outfit.tuck = !!l.outfit.tuck; outfit.shoesOver = !!l.outfit.shoesOver;
      if (have.has(keyOf({ name: String(l.name || 'Look').slice(0, 60), outfit }))) continue;
      const thumb = typeof l.thumb === 'string' && l.thumb.startsWith('data:image/') ? l.thumb : '';
      const avatar = l.avatar ? { ...l.avatar, model: l.avatar.model && l.avatar.model !== 'doll' ? (map.get(l.avatar.model) || 'doll') : 'doll' } : clone(S.avatar);
      const rec = await Store.addLook({ name: String(l.name || 'Look').slice(0, 60), outfit, makeup: l.makeup || {}, avatar, thumb });
      LOOKS.unshift(rec);
    }
    // hearts, and fits and edits on collection pieces, where there are none here yet
    const old = (data.state || {}).settings || {};
    S.settings.faves = [...new Set([...S.settings.faves, ...(Array.isArray(old.faves) ? old.faves : []).map(remap).filter(Boolean)])];
    for (const k of ['fits', 'backs', 'sizes']) if (old[k] && typeof old[k] === 'object') S.settings[k] = { ...old[k], ...(S.settings[k] || {}) };
    shopFits();
    scheduleSave(); updateLooksCount();
    if (bad) toast(`${bad} photo${bad > 1 ? 's' : ''} in this backup ${bad > 1 ? 'are' : 'is'} damaged and couldn’t be added. Everything else was.`, { ms: 6000 });
    return n;
  }

  // the parts of a photo piece that go behind the body: polygons in fractions of the picture's size
  function cleanBack(b) {
    if (!Array.isArray(b)) return null;
    const ok = b.slice(0, 40).filter(P => Array.isArray(P) && P.length > 2 && P.length < 600 && P.every(q => Array.isArray(q) && q.length === 2 && q.every(v => Number.isFinite(v) && v > -2 && v < 3))).map(P => P.map(q => [q[0], q[1]]));
    return ok.length ? ok : null;
  }
  // a photo model's own shoes, outlined on a photo of the size s (left out while other shoes are worn)
  function cleanFeet(f) {
    const p = f && typeof f === 'object' && Array.isArray(f.s) && f.s.length === 2 && f.s.every(Number.isFinite) ? cleanBack(f.p) : null;
    if (!p) return null;
    const h = Array.isArray(f.hem) ? cleanBack([f.hem]) : null;
    return { s: [f.s[0], f.s[1]], p, ...(h ? { hem: h[0] } : {}) };
  }
  // the side edges of trousers or a skirt near the waist: [height, left, right], in the same fractions
  function cleanWaist(w) { return Array.isArray(w) && w.length > 1 && w.length < 30 && w.every((q, i) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite) && q[2] - q[1] > .05 && (!i || q[0] > w[i - 1][0])) ? w.map(q => [q[0], q[1], q[2]]) : null; }
  // a top's own side edges, in the same fractions
  function cleanSides(s) {
    if (!s || typeof s !== 'object') return null;
    const ok = l => Array.isArray(l) && l.length > 1 && l.length < 200 && l.every(q => Array.isArray(q) && q.length === 2 && q.every(v => Number.isFinite(v) && v > -1 && v < 2)) ? l.map(q => [q[0], q[1]]) : null, L = ok(s.L), R = ok(s.R);
    return L || R ? { L, R } : null;
  }
  // a photo model's body points from a pack or a backup: only the known points, as two finite numbers each
  function cleanAnchors(a) {
      if (!a || typeof a !== 'object') return null;
      const out = {};
      for (const k of Object.keys(ART.ANCHORS0)) { const v = a[k]; if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite)) return null; out[k] = [f1(v[0]), f1(v[1])]; }
      for (const k of ['ring', ...Object.keys(ART.ARM0)]) if (Array.isArray(a[k]) && a[k].length === 2 && a[k].every(Number.isFinite)) out[k] = [f1(a[k][0]), f1(a[k][1])];
      return out;
  }
  /* ---------- the brand collection ---------- */
  async function loadShop() {
    let d;
    try { const r = await fetch('pack/brands/brands.json', { cache: 'no-cache' }); if (!r.ok) return; d = await r.json(); } catch (e) { return; }
    if (!d || !Array.isArray(d.pieces) || !Array.isArray(d.styles)) return;
    const styles = d.styles.filter(x => Array.isArray(x) && /^[a-z]+$/.test(x[0]) && typeof x[1] === 'string'), list = [];
    for (const p of d.pieces) {
      const f = p && p.fit;
      if (!f || !/^[\w-]+$/.test(p.id || '') || !/^[\w-]+\.(webp|png|jpe?g)$/i.test(p.file || '') || !CLOTHING.includes(p.cat) || !styles.some(x => x[0] === p.style)) continue;
      if (![f.cx, f.cy, f.w, f.h, p.iw, p.ih].every(Number.isFinite)) continue;
      const fit = { cx: f.cx, cy: f.cy, w: f.w, h: f.h, r: +f.r || 0, z: +f.z || 0 };
      if (f.pair) fit.pair = true;
      if (f.flip) fit.flip = true;
      if (Number.isFinite(f.tp)) fit.tp = f.tp;
      if (p.cat === 'bags' || p.cat === 'jewelry' && (p.sub || 'neck') === 'neck') fit.g = 1;
      const brand = String(p.brand || '').slice(0, 40), it = { id: 's-' + p.id, shop: true, cat: p.cat, sub: p.cat === 'jewelry' ? p.sub || 'neck' : null, name: String(p.name || '').slice(0, 60), brand, style: p.style, iw: p.iw, ih: p.ih, fit, fit0: clone(fit), fitV: 2,
        src: 'pack/brands/' + p.file, small: SMALL_TILES ? 'pack/brands/t/' + p.file : '', url: /^https:\/\//.test(p.url || '') ? p.url : '', words: `${brand} ${brand.normalize('NFD').replace(/[\u0300-\u036f]/g, '')} ${styles.find(x => x[0] === p.style)[1]}` };
      if (/^#[0-9a-f]{6}$/i.test(p.col || '')) it.col = p.col;
      if (Array.isArray(p.ends) && p.ends.length === 2 && p.ends.every(Number.isFinite)) it.ends = p.ends;
      const bk = cleanBack(p.bk); if (bk) it.bk = bk;
      const wb = cleanWaist(p.wb); if (wb) it.wb = wb;
      if (p.hm > 0 && p.hm < 1) it.hm = p.hm;
      if (Number.isFinite(p.fv)) it.fv = p.fv;   // (a piece with a new picture: fits kept for the old one no longer apply)
      if (Number.isFinite(p.ct) && p.ct > 0 && p.ct < 1) it.ct = p.ct;
      const sd = cleanSides(p.sd); if (sd) it.sd = sd;
      if (p.sl && typeof p.sl === 'object') { const ok = l => Array.isArray(l) && l.length > 1 && l.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)); it.sl = { L: ok(p.sl.L) ? p.sl.L : null, R: ok(p.sl.R) ? p.sl.R : null }; if (p.sb && typeof p.sb === 'object') it.sb = { L: Number.isFinite(p.sb.L) ? p.sb.L : null, R: Number.isFinite(p.sb.R) ? p.sb.R : null }; }
      list.push(it); SHOPBY.set(it.id, it);
    }
    SHOP = list; SHOP_STYLES = styles.filter(x => list.some(i => i.style === x[0]));
  }
  // fits the player changed on collection pieces
  function shopFits() {
    pieceSizes();
    for (const [id, t] of Object.entries(S.settings.backs || {})) { const it = SHOPBY.get(id); if (!it) continue; try { const bk = cleanBack(JSON.parse(t)); if (bk) it.bk = bk; else delete it.bk; } catch (e) { } }
    const m = S.settings.fits; if (!m || typeof m !== 'object') return;
    for (const [id, f] of Object.entries(m)) { const it = SHOPBY.get(id); if (it && f && (f.v || 0) !== (it.fv || 0)) { delete m[id]; continue; } if (it && f && ['cx', 'cy', 'w', 'h'].every(k => Number.isFinite(f[k]))) it.fit = clone(f); }
  }

  /* ---------- starter uploads ----------
     A pack (pack/pack.json beside the page, when there is one) holds photo pieces that are added to
     the closet once, as if they had been uploaded, plus saved looks made from them. What was added is
     remembered per piece, so deleting one keeps it deleted and new pieces in a later pack still arrive. */
  async function seedPack() {
    if (!ui.ready) return;
    let pack;
    try { const r = await fetch('pack/pack.json', { cache: 'no-cache' }); if (!r.ok) return; pack = await r.json(); } catch (e) { return; }
    if (!pack || typeof pack.id !== 'string' || !Array.isArray(pack.pieces)) return;
    const all = S.settings.packs || (S.settings.packs = {});
    const done = all[pack.id] || (all[pack.id] = {});
    const pieces = pack.pieces.filter(p => p && typeof p.id === 'string' && !done[p.id] && PHOTO_TYPES.includes(p.cat) && /^[\w-]+\.(webp|png|jpe?g)$/i.test(p.file || ''));
    const looks = (Array.isArray(pack.looks) ? pack.looks : []).filter(l => l && typeof l.id === 'string' && !done['look:' + l.id] && Array.isArray(l.items));
    const anchorsOf = cleanAnchors;
    // Pieces the pack has since re-fitted (its "was" lists the fits it gave before): move them, but only
    // while they still sit where the pack put them, so a player's own adjustments are kept.
    const near = (a, b) => Math.abs(a - b) < .6;
    const sameFit = (f, w) => f && w && ['cx', 'cy', 'w', 'h'].every(k => !Number.isFinite(w[k]) || near(f[k], w[k])) && near(f.r || 0, w.r || 0);
    // (arm joints the old points didn't have must still be missing: once placed, by the pack or the player, they stay)
    const sameAnchors = (a, w) => !w || (a && Object.keys(w).every(k => Array.isArray(a[k]) && near(a[k][0], w[k][0]) && near(a[k][1], w[k][1])) && Object.keys(ART.ARM0).every(k => w[k] || !a[k]));
    for (const p of pack.pieces) {
      // a pack piece whose saved picture can't be read any more gets it again
      const m = p && done[p.id] && ITEMS.find(i => i.id === done[p.id]); if (!m || Store.imageURL(m.id) || !/^[\w-]+\.(webp|png|jpe?g)$/i.test(p.file || '')) continue;
      try { const r = await fetch('pack/' + p.file); if (!r.ok) continue; const b = await r.blob(), i = await createImageBitmap(b); if (Math.abs(i.width / i.height - m.iw / m.ih) < .01) { await Store.replaceImage(m, b); renderAll(); } i.close(); } catch (e) { }
    }
    const refitted = [], shapeOf = (p, it) => {
      const x = {}; if (p.cat === 'model') { const ft = cleanFeet(p.ft); if (ft) x.ft = ft; }
      if (p.iw === it.iw && p.ih === it.ih) { const wb = cleanWaist(p.wb); if (wb) x.wb = wb; if (p.ct > 0 && p.ct < 1) x.ct = p.ct; }
      return x;
    };
    for (const p of pack.pieces) {
      const it = p && typeof p.id === 'string' && done[p.id] && ITEMS.find(i => i.id === done[p.id]);
      if (!it || !p.fit || typeof p.fit !== 'object' || !p.was) continue;
      const was = [].concat(p.was).find(w => w && sameFit(it.fit, w.fit) && sameAnchors(it.anchors, w.anchors));
      if (!was) continue;
      for (const k of ['cx', 'cy', 'w', 'h']) if (Number.isFinite(p.fit[k])) it.fit[k] = p.fit[k];
      if (it.cat === 'model') { it.fit.h = it.fit.w * it.ih / it.iw; const a = anchorsOf(p.anchors); if (a) it.anchors = a; }
      try {
        // a cleaned-up picture of the same size comes along with the new fit
        let blob = null;
        if (was.file && was.file !== p.file && /^[\w-]+\.(webp|png|jpe?g)$/i.test(p.file || '')) { const r = await fetch('pack/' + p.file); if (r.ok) blob = await r.blob(); }
        if (blob) { delete it.bk; delete it.sd; delete it.bkV; delete it.wb; delete it.ct; if (p.iw > 0 && p.ih > 0) { it.iw = p.iw; it.ih = p.ih; } await Store.replaceImage(it, blob); } else await Store.updateItem(it);
        refitted.push(it);
      } catch (e) { }
    }
    for (const p of pack.pieces) {
      // what the pack knows about the shape of a piece's picture (only while it still has that picture)
      const m = p && done[p.id] && ITEMS.find(i => i.id === done[p.id]); if (!m) continue;
      const x = shapeOf(p, m); if (!Object.keys(x).some(k => JSON.stringify(x[k]) !== JSON.stringify(m[k]))) continue;
      Object.assign(m, x); try { await Store.updateItem(m); } catch (e) { }
      renderStage();
    }
    if (refitted.length) {
      // saved looks that show a re-fitted piece or model get fresh pictures
      const ids = new Set(refitted.map(i => i.id));
      for (const look of LOOKS) {
        if (!(look.avatar && ids.has(look.avatar.model)) && !Object.values(look.outfit || {}).flat().some(id => ids.has(id))) continue;
        await freshLook(look);
      }
      if (!pieces.length && !looks.length) { renderAll(); applyVB(true); toast(`${String(pack.title || 'Pack').slice(0, 60)}: updated the fit of ${refitted.length > 1 ? refitted.length + ' pieces' : 'a piece'}`, { ms: 4000 }); return; }
    }
    if (!pieces.length && !looks.length) return;
    let added = 0, made = 0, newModel = null;
    const fresh = !past.length && JSON.stringify(S.outfit) === JSON.stringify(DEFAULT_STATE().outfit);   // nothing chosen yet
    for (const p of pieces) {
      try {
        const r = await fetch('pack/' + p.file); if (!r.ok) continue;
        const blob = await r.blob(), url = URL.createObjectURL(blob);
        let img; try { img = await loadImg(url); } finally { URL.revokeObjectURL(url); }
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
        const sub = p.cat === 'jewelry' ? p.sub || 'neck' : null;
        const fit = p.fit && typeof p.fit === 'object' ? { r: 0, z: 0, ...p.fit } : smartFit(p.cat, sub, c);
        const meta = { cat: p.cat, sub, name: String(p.name || defaultName(p.cat)).slice(0, 60), iw: c.width, ih: c.height, fit, fitV: 2 };
        if (p.cat === 'model') { fit.h = fit.w * c.height / c.width; const a = anchorsOf(p.anchors); if (a) meta.anchors = a; }
        Object.assign(meta, shapeOf(p, meta));
        const it = await Store.addItem(inGrip(meta), blob);
        ITEMS.unshift(it); done[p.id] = it.id;
        if (it.cat === 'model') newModel = it; else added++;
        scheduleSave();
      } catch (e) { /* skip this piece; it is tried again next time */ }
    }
    // looks: worn by the pack's photo model when there is one by that name
    const want = String(pack.model || '').toLowerCase();
    const model = want ? ITEMS.find(i => i.cat === 'model' && String(i.name || '').toLowerCase().includes(want)) : null;
    for (const l of looks) {
      // a look names the pack's own pieces, or built-in pieces by their catalog id (b-…)
      const find = id => ITEMS.find(i => i.id === id) || ART.CATALOG.find(i => i.id === id);
      const ids = l.items.map(pid => /^b-[\w-]+$/.test(pid) ? pid : done[pid]).filter(id => id && find(id) && CLOTHING.includes(find(id).cat));
      if (ids.length < l.items.length) continue;   // a piece is missing; try again when it has arrived
      const outfit = { ...clone(DEFAULT_STATE().outfit), tops: null, bottoms: null, shoes: null, jewelry: [], tuck: !!l.tuck, shoesOver: !!l.shoesOver };
      for (const id of ids) { const it = find(id); if (it.cat === 'jewelry') outfit.jewelry.push(id); else outfit[it.cat] = id; }
      const look = { name: String(l.name || 'Look').slice(0, 60), outfit, makeup: clone(S.makeup), avatar: { ...clone(S.avatar), model: model ? model.id : (S.avatar.model || 'doll') } };
      try { look.thumb = (await renderLookCanvas(look, 200)).toDataURL('image/jpeg', .8); } catch (e) { look.thumb = ''; }
      try { const rec = await Store.addLook(look); LOOKS.unshift(rec); done['look:' + l.id] = rec.id; made++; } catch (e) { }
    }
    if (newModel) {
      // the pack's looks saved before its model arrived were on the drawn doll: move them onto the model
      for (const [k, lid] of Object.entries(done)) {
        const look = k.startsWith('look:') && LOOKS.find(x => x.id === lid);
        if (!look || !look.avatar || (look.avatar.model && look.avatar.model !== 'doll')) continue;
        look.avatar = { ...look.avatar, model: newModel.id };
        try { look.thumb = (await renderLookCanvas(look, 200)).toDataURL('image/jpeg', .8); } catch (e) { }
        try { await Store.updateLook(look); } catch (e) { }
      }
      if (!modelItem()) S.avatar.model = newModel.id;
      const first = fresh && LOOKS.find(l => l.id === done['look:' + (pack.first || (looks[0] || {}).id)]);
      if (first) S.outfit = merge(DEFAULT_STATE().outfit, clone(first.outfit));
    }
    scheduleSave(); updateLooksCount();
    if (newModel || refitted.length) { renderAll(); applyVB(true); } else { renderDrawer(); renderStage(); }
    const title = String(pack.title || 'New pieces').slice(0, 60), parts = [];
    if (newModel) parts.push('a photo model');
    if (added) parts.push(`${added} piece${added > 1 ? 's' : ''}`);
    if (made) parts.push(`${made} look${made > 1 ? 's' : ''}`);
    const list = parts.length > 2 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts.join(' and ');
    if (parts.length) toast(`${title}: added ${list}`, made ? { action: 'See looks', onAction: openLooks, ms: 6000 } : { ms: 5000 });
  }

  /* ---------- events ---------- */
  catsEl.addEventListener('click', e => {
    const g = e.target.closest('[data-grp]'); if (g) { sfx('group'); return openGroup(g.dataset.grp); }
    const b = e.target.closest('[data-cat]'); if (b) { sfx('tick'); setCat(b.dataset.cat); }
  });
  drawerIn.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (panelClick(b)) return;
    if (b.dataset.wear) return toggleWear(b.dataset.wear);
    if (b.dataset.q) { ui.q = b.dataset.q; ui.qMax = 0; const i = $('#qIn', drawerIn); if (i) i.value = ui.q; $('#qGrid', drawerIn).innerHTML = searchResults(); return updateLabel(); }
    if (b.dataset.qdone) return closeSearch();
    if (b.dataset.qc) { ui.qc = ui.qc === b.dataset.qc ? null : b.dataset.qc; ui.qMax = 0; sfx('tick'); $('#qGrid', drawerIn).innerHTML = searchResults(); return updateLabel(); }
    if (b.dataset.qmore) { ui.qMax = (ui.qMax || 120) + 120; $('#qGrid', drawerIn).innerHTML = searchResults(); return; }
    if (b.dataset.edit) return openItem(b.dataset.edit);
    if (b.dataset.racks) { ui.rackOpen = true; sfx('group'); return renderDrawer(); }
    if (b.dataset.rack) { ui.rack = b.dataset.rack; ui.rackOpen = false; sfx('tick'); return renderDrawer(); }
    if (b.dataset.add) return openAdd(b.dataset.add);
    if (b.dataset.none) { const c = b.dataset.none; S.outfit[c] = c === 'jewelry' ? [] : null; sfx('off'); return changed(); }
    if (b.dataset.mk) { ui.mk = b.dataset.mk; sfx('tick'); renderDrawer(); return updateLabel(); }
    if (b.dataset.btab) { ui.btab = b.dataset.btab; sfx('tick'); return renderDrawer(); }
    if (b.dataset.htab) { ui.htab = b.dataset.htab; sfx('tick'); return renderDrawer(); }
    if (b.dataset.shade !== undefined) { const t = b.dataset.mtype || ui.mk, v = b.dataset.shade || null; ui.mk = t; S.makeup[t] = S.makeup[t] === v ? null : v; sfx(S.makeup[t] ? 'shimmer' : 'off'); changed(true); return applyVB(true); }
    if (b.dataset.fmode) { ui.fitting.mode = b.dataset.fmode; sfx('tick'); renderDrawer(); renderStage(); return applyVB(true); }
    if (b.dataset.nview) { ui.fitting.nview = b.dataset.nview; renderFitPanel(); return applyVB(true); }
    if (b.dataset.ndel) { const it = fitItem(); if (it && it.nailPts) { it.nailPts.splice(ui.fitting.nsel, 1); ui.fitting.nsel = -1; renderFitPanel(); renderStage(); } return; }
    if (b.dataset.nclear) { const it = fitItem(); if (it) { it.nailPts = []; ui.fitting.nsel = -1; renderFitPanel(); renderStage(); } return; }
    if (b.dataset.marknails) { const m = modelItem(); if (m) { startFit(m); ui.fitting.mode = 'nails'; renderDrawer(); renderStage(); applyVB(true); } return; }
    if (b.dataset.auto) { const it = fitItem(); if (it) { b.disabled = true; b.textContent = 'Reading photo…'; runAutoMatch(it); } return; }
    if (b.dataset.resetpts) { const it = fitItem(); if (it) { it.anchors = null; if (ui.fitting) ui.fitting.moved = {}; renderStage(); } return; }
    if (b.dataset.delshade) { const id = b.dataset.delshade; sfx('trash'); S.shades = S.shades.filter(s => s.id !== id); for (const [t] of MK) if (S.makeup[t] === id) S.makeup[t] = null; return changed(true); }
    if (b.dataset.backdrop) { S.settings.backdrop = b.dataset.backdrop; applyBackdrop(); sfx('group'); return changed(true); }
    if (b.dataset.closet) { S.settings.closet = b.dataset.closet; applyCloset(); sfx('group'); return changed(true); }
    if (b.dataset.model) { S.avatar.model = b.dataset.model; sfx('wear'); return changed(true); }
    if (b.dataset.pmk) { sfx('shimmer'); S.avatar.pmk = { dy: 0, sx: 1, op: .8, ...S.avatar.pmk, on: !(S.avatar.pmk && S.avatar.pmk.on) }; return changed(true); }
    if (b.dataset.av) { const k = b.dataset.av; sfx(k.startsWith('nail') || k === 'skin' || k === 'eyes' ? 'shimmer' : 'wear'); S.avatar[k] = k === 'skin' ? +b.dataset.v : b.dataset.v; if (k === 'hair') S.outfit.hair = null; if (k.startsWith('nail')) { ui.mk = 'nails'; applyVB(true); } return changed(true); }
    if (b.dataset.layer) { S.outfit[b.dataset.layer] = b.dataset.v === '1'; sfx('flip'); return changed(true); }
    if (b.dataset.arms !== undefined) { const it = fitItem(); sfx('tick'); if (it) { it.fit.arms = b.dataset.arms === '1'; $$('#fArms button').forEach(x => x.classList.toggle('on', x === b)); renderStage(); } return; }
    if (b.dataset.flip) { const it = fitItem(); if (it) { it.fit.flip = !it.fit.flip; sfx('flip'); renderStage(); } return; }
    if (b.dataset.pins) { sfx('tick'); if (ui.fitting) { ui.fitting.pins = !ui.fitting.pins; renderFitPanel(); renderStage(); } return; }
    if (b.dataset.square) { const it = fitItem(); sfx('flip'); if (it) { delete it.fit.sk; delete it.fit.tp; delete it.fit.tl; delete it.fit.q; renderFitPanel(); renderStage(); } return; }
    if (b.dataset.autofit) {
      const it = fitItem(); if (!it) return;
      if (it.shop) { it.fit = clone(it.fit0); sfx('magic'); renderStage(); renderFitPanel(); applyVB(true); return toast('Back to how it came.'); }
      b.disabled = true;
      imageCanvas(it).then(c => {
        if (fitItem() !== it) return;
        const raw = smartFit(it.cat, it.sub, c), nf = learnedFit(it.cat, raw), L = learnOf(it.cat);
        it.fitAuto = raw;
        it.fit = { ...nf, z: it.fit.z || 0, flip: it.fit.flip, arms: it.fit.arms };
        sfx('magic'); renderStage(); renderFitPanel(); applyVB(true); toast(L && L.n ? 'Sized from its shape and how you fit your other pieces.' : 'Sized to the doll from its shape.');
      }).catch(() => { b.disabled = false; toast('Couldn\'t read this photo.'); });
      return;
    }
    if (b.dataset.pair) {
      const it = fitItem(); if (!it) return;
      const f = it.fit, k = f.pair ? 1 / .45 : .45, bottom = f.cy + f.h / 2;
      sfx('flip'); f.pair = !f.pair; f.w *= k; f.h *= k; f.cx = f.pair ? 172 : 200; f.cy = bottom - f.h / 2;
      renderStage(); renderFitPanel(); return;
    }
    if (b.dataset.z !== undefined) { const it = fitItem(); sfx('tick'); if (it) { it.fit.z = +b.dataset.z; $$('#fLayer button').forEach(x => x.classList.toggle('on', x === b)); renderStage(); } return; }
  });
  // press and hold (or right-click) a piece to give it a heart
  let holdT = 0, held = false;
  for (const n of ['pointerover', 'pointerdown', 'focusin']) drawerIn.addEventListener(n, e => { const t = e.target.closest('[data-wear]'); if (t) sharpen(SHOPBY.get(t.dataset.wear)); }, { passive: true });
  const wearTile = e => { const c = e.target.closest('.cell'); return c && $('[data-wear]', c); };
  const holdFave = t => { const on = toggleFave(t.dataset.wear), it = itemById(t.dataset.wear); if (it) toast(on ? `♥ ${it.name} is a favorite` : `${it.name} is no longer a favorite`, { ms: 1800 }); };
  drawerIn.addEventListener('pointerdown', e => { held = false; clearTimeout(holdT); const t = e.pointerType !== 'mouse' && wearTile(e); if (t) holdT = setTimeout(() => { held = true; holdFave(t); }, 480); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) drawerIn.addEventListener(n, () => clearTimeout(holdT));
  drawerIn.addEventListener('scroll', () => clearTimeout(holdT), true);
  drawerIn.addEventListener('click', e => { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
  drawerIn.addEventListener('contextmenu', e => { const t = wearTile(e); if (!t) return; e.preventDefault(); if (e.pointerType === 'mouse' || !e.pointerType) holdFave(t); });
  $('#fitBar').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'), it = fitItem();
    if (!b || !it) return;
    if (b.dataset.f === 'reset') { sfx('flip'); it.fit = it.shop ? clone(it.fit0) : it.fitAuto ? { z: 0, r: 0, ...clone(it.fitAuto) } : defaultFit(it.cat, it.sub, it.iw, it.ih); if (it.cat === 'model') { it.anchors = null; runAutoMatch(it, true); } renderStage(); renderFitPanel(); applyVB(true); }
    if (b.dataset.f === 'cancel') cancelFit();
    if (b.dataset.f === 'save') { endFit(true); toast('Fit saved'); }
  });
  stageEl.addEventListener('click', e => {
    if (ui.fitting) return;
    const g = e.target.closest('[data-cat]');
    if (g && g.dataset.cat !== ui.cat) { sfx('tick'); setCat(g.dataset.cat); }
  });
  $('#prevBtn').addEventListener('click', () => cycle(-1));
  $('#nextBtn').addEventListener('click', () => cycle(1));
  $('#zoomBtn').addEventListener('click', () => { const zoomed = wantVB() !== FULL; if (ui.fitting) return; ui.zoom = !zoomed; sfx(zoomed ? 'zoomOut' : 'zoomIn'); applyVB(true); });
  $('#fsBtn').innerHTML = ICON.expand;
  $('#fsBtn').addEventListener('click', () => { const on = !document.body.classList.contains('full-preview'); sfx(on ? 'zoomIn' : 'zoomOut'); setFull(on); });
  $('#sndBtn').addEventListener('click', () => setSound(S.settings.sound === false));
  $('#undoBtn').innerHTML = ICON.undo; $('#redoBtn').innerHTML = ICON.redo;
  $('#undoBtn').addEventListener('click', undo); $('#redoBtn').addEventListener('click', redo);
  $('#btnOutfit').addEventListener('click', openOutfit); $('#stageItem').addEventListener('click', openOutfit);
  $('#shuffleBtn').addEventListener('click', () => shuffle());
  $('#clearBtn').addEventListener('click', undress);
  $('#saveLookBtn').addEventListener('click', saveLook);
  $('#btnLooks').addEventListener('click', openLooks);
  $('#btnAdd').addEventListener('click', () => openAdd(ui.cat === 'body' ? 'model' : isGlam(ui.cat) ? 'makeup' : 'auto'));
  $('#btnMenu').addEventListener('click', openMenu);
  $('#btnSearch').addEventListener('click', () => ui.cat === 'search' ? closeSearch() : openSearch());
  document.addEventListener('keydown', e => {
    if (tourI >= 0) {
      if (e.key === 'Escape') endTour();
      else if (e.key === 'ArrowRight') tourStep(1);
      else if (e.key === 'ArrowLeft') tourStep(-1);
      return;
    }
    if (e.key === 'Escape' && document.body.classList.contains('full-preview')) return setFull(false);
    if (e.key === 'Escape') { if (e.target.closest && e.target.closest('input')) return; if (!$('#editor').hidden) return; if (!$('#sheet').hidden) return closeSheet(); if (ui.fitting) return cancelFit(); if (ui.panel) return closePanel(); }
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (!$('#editor').hidden && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); const u = $('#editor [data-a="undo"]'); if (u) u.click(); return; }
    if (!$('#sheet').hidden || !$('#editor').hidden) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return void (e.shiftKey ? redo() : undo()); }
    if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); return void redo(); }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowLeft') cycle(-1);
    if (e.key === 'ArrowRight') cycle(1);
    if (e.key === '/') { e.preventDefault(); openSearch(); }
  });

  /* ---------- first-time tour ---------- */
  const TOUR = [
    { title: 'Welcome to vdressup', logo: true, text: 'This is your closet computer. Dress the doll from the starter rack, then fill the closet with photos of your own clothes.', next: 'Show me around' },
    { target: '#screen', title: 'Your doll', text: 'Tap anything the doll is wearing to jump to it. The arrows flip through pieces, <b>OUTFIT</b> lists everything that’s on, and the curved arrow undoes your last change.' },
    { target: '#cats', title: 'Closet sections', text: 'Sections come in groups. Tap <b>BASE</b>, <b>CLOTHES</b>, <b>ACCENTS</b>, <b>GLAM</b> or <b>SCENE</b> to unfold one; <b>SCENE</b> changes the room, the closet colors and the page\'s backdrop. <b>BODY</b> in Base changes the doll, or swaps it for a full-length photo of you.' },
    { target: '.drawer', title: 'Try things on', text: 'Swipe the row sideways to see more. Tap a piece to put it on and tap it again to take it off; the yellow star marks what\'s on. Press and hold a piece to give it a heart. The first tile on Tops and Shoes tucks tops in or puts boots over pants.' },
    { target: '#btnAdd', title: 'Add your own clothes', text: 'Choose photos, or paste a link from a shop. Each piece is cut out from its background and hung in your closet. Tap the pencil on a piece to set its size or adjust how it fits.' },
    { target: '#btnSearch', title: 'Find anything', text: 'Search the whole closet by name, color or print: try <b>leopard</b>, <b>pearl</b> or <b>boots</b>. On a keyboard, press <b>/</b>.' },
    { target: '.chin-set.dress', title: 'Make looks', text: '<b>AUTO DRESS</b> picks a surprise outfit in a style: Party, Preppy, Cozy, Y2K and more. <b>SAVE LOOK</b> keeps the one you made, and <b>LOOKS</b> holds them all: wear one again, save it as a card, or watch them in a runway show.' },
    { title: 'You\'re all set', text: 'Everything you change saves by itself. You can replay this tour from the <b>⋯</b> menu.', next: 'Start dressing' },
  ];
  let tourI = -1;
  function startTour() {
    if (ui.fitting) cancelFit();
    if (!$('#toast').hidden) { heldToast = lastToast; $('#toast').hidden = true; }   // it would sit under the tour
    tourI = 0;
    $('#tour').hidden = false;
    showTour();
  }
  function endTour() {
    $('#tour').hidden = true;
    tourI = -1;
    if (heldToast) { const [m, o] = heldToast; heldToast = null; toast(m, o); }
    if (!S.settings.tour) { S.settings.tour = true; scheduleSave(); }
  }
  function tourStep(d) {
    const n = tourI + d;
    if (n < 0) return;
    if (n >= TOUR.length) return endTour();
    tourI = n; showTour();
  }
  function showTour() {
    const st = TOUR[tourI], card = $('#tourCard');
    card.innerHTML = `<div class="tour-top"><span class="px tour-step">${tourI + 1} / ${TOUR.length}</span>${tourI < TOUR.length - 1 ? '<button type="button" class="tour-skip" data-t="skip">Skip tour</button>' : ''}</div>
      ${st.logo ? `<div class="tour-logo">${LOGO.svg('aria-hidden="true"', 't')}</div>` : st.target ? '' : `<div class="done-star">${ICON.star}</div>`}
      <h3 id="tourTitle">${esc(st.title)}</h3><p>${st.text}</p>
      <div class="tour-acts">${tourI > 0 ? '<button type="button" class="btn" data-t="back">Back</button>' : '<span></span>'}<button type="button" class="btn pink" data-t="next">${esc(st.next || 'Next')}</button></div>`;
    placeTour();
    const nb = $('[data-t="next"]', card); if (nb) nb.focus({ preventScroll: true });
  }
  function placeTour() {
    if (tourI < 0) return;
    const st = TOUR[tourI], hole = $('#tourHole'), card = $('#tourCard');
    const el = st.target && $(st.target);
    card.style.top = ''; card.style.bottom = ''; card.style.left = ''; card.style.right = ''; card.style.width = ''; card.classList.remove('mid');
    if (!el) { hole.classList.add('none'); card.classList.add('mid'); return; }
    if (el.scrollIntoView && st.target === '.chin-set.dress') el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(), pad = 6, vh = window.innerHeight;
    hole.classList.remove('none');
    Object.assign(hole.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    const ch = card.offsetHeight, below = r.bottom + pad + 12, above = r.top - pad - 12;
    const vw = window.innerWidth, cw = Math.min(380, vw - 32);
    const side = x => { card.style.width = cw + 'px'; card.style.left = x + 'px'; card.style.right = 'auto'; card.style.top = Math.max(16, Math.min(vh - card.offsetHeight - 16, r.top + r.height / 2 - card.offsetHeight / 2)) + 'px'; };
    if (vh - below >= ch + 10) card.style.top = below + 'px';
    else if (above >= ch + 10) card.style.top = (above - ch) + 'px';
    else if (r.left >= cw + 36) side(r.left - cw - 20);
    else if (vw - r.right >= cw + 36) side(r.right + 20);
    else card.style.bottom = 'calc(env(safe-area-inset-bottom, 0px) + 14px)';
  }
  $('#tour').addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    sfx(b.dataset.t === 'skip' ? 'close' : 'tick');
    if (b.dataset.t === 'skip') endTour();
    else tourStep(b.dataset.t === 'back' ? -1 : 1);
  });
  window.addEventListener('resize', placeTour);

  /* ---------- pasting, dropping and sharing pictures and links ---------- */
  const adding = () => !$('#sheet').hidden && imp.body && imp.body.isConnected && imp.view !== 'done';
  const typing = el => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!(el && el.isContentEditable);
  const editorOpen = () => !!document.querySelector('.editor:not([hidden])');
  // what was pasted or dropped: pictures, or a link
  function takeIn(dt, e, quiet) {
    if (!dt || editorOpen() || !$('#tour').hidden) return false;
    const files = [...(dt.files || [])].filter(isPhotoFile), text = dt.getData('text/uri-list') || dt.getData('text/plain') || '';
    const src = !files.length && /<img[^>]+src="(https:[^"]+)"/i.exec(dt.getData('text/html') || ''), url = src ? src[1].replace(/&amp;/g, '&') : Links.find(text);
    if (!files.length && !url) return false;
    if (!$('#sheet').hidden && !adding()) return false;
    if (quiet) return true;
    e.preventDefault();
    if (!adding()) { openAdd(); if (!imp.body) return true; }
    if (files.length) { startQueue(files); return true; }
    if (imp.view !== 'start') return true;
    imp.linkText = url; getLink(url);
    return true;
  }
  document.addEventListener('paste', e => { const dt = e.clipboardData; if (typing(e.target) && !(dt && [...dt.files].some(isPhotoFile)) && e.target.id !== 'linkIn') return; takeIn(dt, e); });
  let ownDrag = false;   // a picture dragged from the game itself
  document.addEventListener('dragstart', () => { ownDrag = true; }); document.addEventListener('dragend', () => { ownDrag = false; });
  const dragged = e => !ownDrag && e.dataTransfer && [...e.dataTransfer.types].some(t => t === 'Files' || t === 'text/uri-list');
  document.addEventListener('dragover', e => { if (dragged(e) && !editorOpen()) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('dropping'); } });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', e => { document.body.classList.remove('dropping'); if (dragged(e)) { e.preventDefault(); takeIn(e.dataTransfer, e); } });
  // shared from another app to the installed game: the link is put in the box, ready to get
  function takeShared() {
    const q = new URLSearchParams(location.search), url = Links.find(q.get('share_url')) || Links.find(q.get('share_text')); if (!q.has('share_url') && !q.has('share_text')) return;
    history.replaceState(null, '', location.pathname);
    if (!url) return;
    openAdd(); imp.linkText = url; imp.linkSay = 'Tap Get it to add this piece.'; renderImp();
  }

  /* ---------- boot ---------- */
  function renderAll() { renderCats(); renderDrawer(); renderStage(); updateLooksCount(); applyVB(false); }
  function registerSW() {
    try {
      if ('serviceWorker' in navigator && !window.claude && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && document.querySelector('link[rel="manifest"]')) navigator.serviceWorker.register('sw.js').catch(() => { });
    } catch (e) { }
  }
  async function boot() {
    $('#defs').insertAdjacentHTML('afterbegin', `<defs>${ART.DEFS}</defs>`);
    // the page background this browser showed last, before the closet has loaded (the leopard until then)
    leoArt('leopard'); printArt();
    let bd = 'leopard'; try { bd = localStorage.getItem('dressup26.backdrop') || bd; } catch (e) { }
    applyBackdrop(bd);
    applyCloset();
    fitScreen(); window.addEventListener('resize', fitScreen); window.addEventListener('pageshow', fitScreen);
    renderAll();
    updateSoundBtn();
    setStatus('loading');
    // the collection loads alongside the closet; a slow connection doesn't hold the closet up
    let shopIn = false;
    const shopP = loadShop().then(() => { shopIn = true; });
    const mode = await Store.init();
    try {
      const data = await Store.loadAll();
      if (data.state) { S = merge(DEFAULT_STATE(), data.state); underColors(S.avatar, data.state.avatar); }
      ITEMS = data.items || [];
      ITEMS.forEach(inGrip);
      for (const it of ITEMS) { const bk = cleanBack(it.bk), sd = cleanSides(it.sd); if (bk) it.bk = bk; else delete it.bk; if (sd) it.sd = sd; else delete it.sd; const ft = cleanFeet(it.ft), wb = cleanWaist(it.wb); if (ft) it.ft = ft; else delete it.ft; if (wb) it.wb = wb; else delete it.wb; }
      LOOKS = data.looks || [];
      pieceSizes();
      updateSoundBtn();
      ui.ready = true;
      setStatus(mode === 'memory' ? 'memory' : 'saved');
      if (mode === 'memory') toast('This browser is blocking storage, so changes won’t be kept after you close the page.', { ms: 6000 });
    } catch (e) {
      setStatus('error');
      toast((e && e.message) || 'Could not load your closet. Reload to try again.', { ms: 7000 });
    }
    await Promise.race([shopP, new Promise(r => setTimeout(r, 3000))]);
    if (shopIn) shopFits(); else shopP.then(() => { shopFits(); underSig = null; autoUnder(); renderAll(); applyVB(true); });
    try { const c = localStorage.getItem('dressup26.cat'); if (c && CATS.some(x => x.id === c)) ui.cat = c; } catch (e) { }
    tidyOutfit(); underSig = null; autoUnder(); ui.group = undefined; applyCloset(); applyBackdrop(); renderAll();
    startHistory();
    registerSW();
    if (ui.ready && /[?&]share_(url|text)=/.test(location.search)) takeShared();
    else if (ui.ready && !S.settings.tour) setTimeout(startTour, 350);
    seedPack().catch(() => { }).then(() => {
      startHistory(); setTimeout(tuckOlder, 1500);
      const lost = ui.ready ? ITEMS.filter(i => !Store.imageURL(i.id)).length : 0;
      if (lost) toast(`${lost > 1 ? lost + ' of your photos' : 'One of your photos'} couldn’t be read from this browser. Reload to try again.`, { ms: 7000 });
    });
  }

  window.__dressup = { Smart, imp, saveLookCard, openShow, get looks() { return LOOKS; },  get state() { return S; }, get shop() { return SHOP; }, shuffle, get items() { return ITEMS; }, startQueue: (files, type = 'auto') => { openAdd(type); return startQueue(files); }, smartFit, openItem, startFit, defaultFit, renderLookCanvas, refresh: () => { renderAll(); applyVB(true); } };
  boot();
})();
