/* ==========================================================================
   sizes.js — the model's measurements, clothing sizes, and what they do to the
   way a piece sits. Everything is in centimetres. The drawn doll, untouched, is
   BASE: every piece was fitted to it, so on that body a piece in "her" size
   draws exactly as fitted.
   ========================================================================== */
const Sizes = (() => {
  const BASE = { h: 175, bust: 88, waist: 66, hips: 94 };
  const LIMITS = { h: [140, 205], bust: [70, 150], waist: [50, 140], hips: [75, 155] };
  // body measurements each size is cut for: bust, waist, hips
  const LETTER = { XXS: [78, 58, 84], XS: [83, 62, 89], S: [88, 66, 94], M: [94, 73, 100], L: [101, 81, 107], XL: [109, 90, 115], '2XL': [118, 100, 124], '3XL': [128, 111, 133], '4XL': [138, 122, 143] };
  const US = { '00': [79, 59, 85], 0: [81.5, 61, 87.5], 2: [84, 63.5, 90], 4: [87, 66, 93], 6: [89.5, 68.5, 95.5], 8: [92, 71, 98], 10: [95, 74, 101], 12: [99, 78, 105], 14: [103, 82, 109], 16: [108, 88, 114], 18: [114, 94, 120], 20: [120, 101, 126], 22: [126, 108, 131], 24: [132, 115, 137] };
  const JEAN = { 22: '00', 23: '00', 24: 0, 25: 0, 26: 2, 27: 4, 28: 6, 29: 8, 30: 10, 31: 12, 32: 14, 33: 16, 34: 18, 35: 20, 36: 22 };
  const WORDS = { 'extra small': 'XS', 'x-small': 'XS', 'x small': 'XS', small: 'S', medium: 'M', med: 'M', large: 'L', 'x-large': 'XL', 'x large': 'XL', 'xx-large': '2XL', 'xx large': '2XL', 'xxx-large': '3XL', 'xx-small': 'XXS', 'xx small': 'XXS', 'extra large': 'XL', xxl: '2XL', xxxl: '3XL', '1x': 'XL', '1xl': 'XL', '2x': '2XL', '3x': '3XL', '4x': '4XL', xxxxl: '4XL', petite: '', tall: '' };
  const SIZED = ['tops', 'jackets', 'dresses', 'bottoms'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Read a size as shops write it: M, "S/M", "US 6", "EU 38", "UK 10", "27", "27/32", "One size".
     Resolves { label, b: [bust, waist, hips], len? } or null; b is null for one-size pieces. */
  function parse(text, cat) {
    const t = String(text == null ? '' : text).trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(size|taille|größe|talla)[ :]+/, '');
    if (!t || t.length > 28) return null;
    if (/^(o\/?s|one ?-?size|onesize|one size fits (all|most)|taille unique|tu|unique|osfa|os)$/.test(t)) return { label: 'One size', b: null };
    const letter = s => { const w = s.replace(/\.$/, ''); if (WORDS[w]) return WORDS[w]; const u = w.toUpperCase(); return LETTER[u] ? u : null; };
    const L = letter(t); if (L) return { label: L, b: LETTER[L] };
    let m = /^([a-z0-9 -]+?)\s*[\/–-]\s*([a-z0-9 -]+)$/.exec(t);
    if (m && letter(m[1]) && letter(m[2])) { const a = LETTER[letter(m[1])], b = LETTER[letter(m[2])]; return { label: letter(m[1]) + '/' + letter(m[2]), b: a.map((v, i) => (v + b[i]) / 2) }; }
    // a letter with something after it: "M (8-10)", "S - Petite"
    m = /^(xxs|xs|s|m|l|xl|xxl|xxxl|[1-4]xl|[1-4]x)\b\s*[(\-–,:]/.exec(t); if (m) { const k = letter(m[1]); if (k) return { label: k, b: LETTER[k] }; }
    const S = 'us|usa|uk|gb|au|eu|eur|fr|it|de|w|t';
    let sys = '', n = '';
    m = new RegExp(`^(${S})\\s*[-.]?\\s*(\\d{1,2})\\b`).exec(t); if (m) [, sys, n] = m;
    else if ((m = new RegExp(`^(\\d{1,2})\\s*(${S})$`).exec(t))) [, n, sys] = m;
    else {
      const q = /^(\d{1,2})(?:\s*[\/x-]\s*(\d{1,2})l?)?$/.exec(t); if (!q) return null;
      n = q[1];
      if (q[2] && +n >= 22 && +n <= 40 && +q[2] >= 24) { const r = jean(+n); return r && { ...r, label: `W${n} L${q[2]}`, inseam: Math.round(+q[2] * 2.54) }; }
    }
    if (sys === 'usa') sys = 'us'; if (sys === 't') sys = 'fr';
    const v = +n;
    if (sys === 'w' || (!sys && v >= 22 && v <= 36 && (cat === 'bottoms' || v % 2))) return jean(v);
    const us = !sys ? (v >= 32 ? v - 32 : v) : sys === 'us' ? v : sys === 'uk' || sys === 'gb' || sys === 'au' ? v - 4 : sys === 'it' ? v - 36 : v - 32;
    const b = usBody(n === '00' && !sys ? -1 : us); if (!b) return null;
    const name = !sys ? (v >= 32 ? 'EU ' + v : 'US ' + n) : (sys === 'gb' ? 'UK' : sys === 'eur' ? 'EU' : sys.toUpperCase()) + ' ' + n;
    return { label: name, b };
  }
  const usBody = v => { if (v < 0) return v >= -4 ? US['00'] : null; if (v > 24) return null; if (US[v]) return US[v]; const a = US[v - 1], b = US[v + 1]; return a && b ? a.map((x, i) => (x + b[i]) / 2) : null; };
  const jean = v => JEAN[v] == null ? null : { label: 'Waist ' + v, b: US[JEAN[v]] };

  // a body with every number in range
  function body(b) { const o = {}; for (const k of Object.keys(BASE)) { const v = +(b && b[k]); o[k] = Number.isFinite(v) && v > 0 ? clamp(v, ...LIMITS[k]) : BASE[k]; } return o; }
  const isBase = b => Object.keys(BASE).every(k => Math.abs(b[k] - BASE[k]) < .3);
  const WEIGH = { tops: [.8, .2, 0], jackets: [.85, .15, 0], dresses: [.5, .25, .25], bottoms: [0, .5, .5] };
  const arr = b => [b.bust, b.waist, b.hips];
  // the size a body would pick, by the chart (cat: what it is for)
  function pick(b, cat, table = LETTER) {
    const w = WEIGH[cat] || [.34, .33, .33], B = arr(b); let best = null, bd = Infinity;
    for (const k of Object.keys(table)) { const d = table[k].reduce((s, v, i) => s + w[i] * Math.abs(v / B[i] - 1), 0); if (d < bd - 1e-9) { bd = d; best = k; } }
    return best;
  }
  const usOf = (b, cat) => pick(b, cat, US);

  /* How the figure is drawn: s, its height against the drawn doll; sx, how much wider than tall it is made.
     A photo model is never reshaped, only shown at its height. */
  function figure(b, photo) {
    const s = clamp(b.h / BASE.h, .78, 1.18), round = (b.bust / BASE.bust + b.waist / BASE.waist + b.hips / BASE.hips) / 3;
    return { s, sx: photo ? 1 : clamp(Math.pow(round, .68) / Math.pow(s, .68), .88, 1.34) };
  }

  /* What size does to a piece, in the drawn doll's own space: kx wider about the middle, ky longer from the
     shoulders or the waistband down (ay). box: { top, bot } of the piece as fitted. spec: { size, len, meas }. */
  const EASE = { tops: 8, jackets: 16, dresses: 6 }, GRADE = { tops: 1.2, jackets: 1.4, dresses: 1.6, bottoms: .8 }, SHOULDER = 194, CROTCH = 528, HEM = 940;
  function effect(cat, box, spec, b) {
    if (!SIZED.includes(cat) || !box || !(box.bot > box.top)) return null;
    const sp = spec || {}, me = sp.meas || {}, B = arr(b), w = WEIGH[cat], sz = sp.size ? parse(sp.size, cat) : null, own = !sz || !sz.b, G = own ? null : sz.b;
    // across: real measurements win over the size's chart; nothing given means the model wears their own size
    const real = cat === 'bottoms' ? [null, me.waist && me.waist / (B[1] + 2), me.hips && me.hips / (B[2] + 5)] : [me.chest && me.chest / (B[0] + EASE[cat]), me.waist && me.waist / (B[1] + EASE[cat] + 4), me.hips && me.hips / (B[2] + EASE[cat])];
    let r = 0, n = 0; const at = [null, null, null];
    for (let i = 0; i < 3; i++) { const v = real[i] || (G && !real.some(Boolean) ? G[i] / B[i] : 0); if (!v) continue; at[i] = v; const k = Math.max(w[i], real[i] ? .1 : 0); r += v * k; n += k; }
    r = n ? r / n : 1;
    let kx = clamp(r >= 1 ? 1 + (r - 1) * 1.2 : 1 - (1 - r) * .5, .93, 1.26);
    // down: clothes are cut to a length, so the same piece reaches lower on a shorter model
    const ay = cat === 'bottoms' ? box.top : clamp(box.top, SHOULDER, 330), L0 = Math.max(20, box.bot - ay), per = (947 - 46) / BASE.h, full = cat === 'bottoms' ? 523 : cat === 'dresses' ? 700 : 300;
    const steps = ((G || LETTER[pick(b, cat)])[cat === 'bottoms' ? 2 : 0] - (cat === 'bottoms' ? BASE.hips : BASE.bust)) / 6.5;
    let cm, exact = false;
    if (me.length) { cm = +me.length; exact = true; }
    else if (cat === 'bottoms' && (me.inseam || (sz && sz.inseam)) && box.bot > CROTCH + 25) { cm = (CROTCH - ay) / per + (me.inseam || sz.inseam); exact = true; }
    else cm = L0 / per + GRADE[cat] * steps + (sp.len === 'petite' ? -1 : sp.len === 'tall' ? 1 : 0) * (cat === 'bottoms' ? 7 : cat === 'dresses' ? 7 : 4) * Math.min(1, L0 / full);
    const pull = BASE.h / b.h, ratio = cm * per / L0;
    let ky = ratio * (exact ? pull : 1 + (pull - 1) * .7);
    ky = clamp(ky, .6, 1.6); if (ay + L0 * ky > HEM) ky = Math.max(Math.min(1, ky), (HEM - ay) / L0);
    // a piece that turns out much longer than its picture suggested was fitted too small all over: fill it out a little too
    // (only pieces the player added: the collection's were fitted by hand)
    if (exact && !sp.shop && !sp.builtin && r > .97 && cat !== 'bottoms' && ky > 1.05) kx = Math.min(1.26, kx * Math.pow(ky, .38));
    return { kx, ky, ay, r, at, hem: ay + L0 * ky, was: box.bot, sized: !own || real.some(Boolean), size: sz ? sz.label : '' };
  }
  const SAME = e => !e || (Math.abs(e.kx - 1) < .004 && Math.abs(e.ky - 1) < .004);

  /* ---------- in words ---------- */
  const across = r => r < .94 ? 'too tight' : r < .98 ? 'snug' : r <= 1.035 ? 'true to size' : r <= 1.09 ? 'relaxed' : r <= 1.18 ? 'roomy' : 'oversized';
  function lands(cat, y) {
    if (cat === 'tops' || cat === 'jackets') { if (y < 335) return 'ends above the waist'; if (y < 392) return 'ends at the waist'; if (y < 452) return 'ends at the high hip'; if (y < 520) return 'ends at the hips'; }
    return y < 545 ? 'ends at the top of the thigh' : y < 640 ? 'ends mid-thigh' : y < 668 ? 'ends just above the knee' : y < 716 ? 'ends at the knee' : y < 800 ? 'ends mid-calf' : y < 870 ? 'ends above the ankle' : y < 918 ? 'ends at the ankle' : 'reaches the floor';
  }
  function words(cat, e) {
    if (!e) return '';
    const parts = [];
    if (e.sized) {
      const names = ['bust', 'waist', 'hips'], bad = e.at.map((v, i) => v && Math.abs(v - e.r) > .06 && across(v) !== across(e.r) ? `${across(v)} at the ${names[i]}` : '').filter(Boolean);
      parts.push(across(e.r) + (bad.length ? ` (${bad.join(', ')})` : ''));
    } else parts.push('true to size');
    parts.push(lands(cat, e.hem));
    const s = parts.join(', '); return s[0].toUpperCase() + s.slice(1) + '.';
  }
  const inch = cm => cm / 2.54;
  const feet = cm => { const t = Math.round(inch(cm)), f = Math.floor(t / 12); return `${f}′${t - f * 12}″`; };
  const show = (cm, unit, tall) => unit === 'in' ? tall ? feet(cm) : `${Math.round(inch(cm) * 2) / 2}″` : `${Math.round(cm)} cm`;

  /* Measurements a shop writes in its description: "Length: 62 cm", "26.5" inseam", "Chest 40in". Numbers that
     can't be a garment's are left out. */
  function readMeas(text) {
    const t = String(text || '').replace(/<[^>]+>/g, ' ').replace(/&quot;|&#34;|″|”|“/g, '"').replace(/&#39;|’|′/g, "'").replace(/&nbsp;|\s+/g, ' ');
    const WHAT = { length: /(?:total |body |garment |overall |back |front )?length|longueur/, chest: /chest|bust|poitrine|pit to pit/, waist: /waist|taille/, hips: /hips?|hanches/, inseam: /inseam|inside leg|entrejambe/, sleeve: /sleeve(?: length)?|manches?/ };
    const OK = { length: [25, 165], chest: [60, 180], waist: [50, 160], hips: [70, 180], inseam: [5, 95], sleeve: [10, 90] }, out = {};
    for (const k of Object.keys(WHAT)) {
      const N = '(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*(cm|centimet\\w+|in\\b|inch\\w*|")', w = WHAT[k].source;
      const m = new RegExp(`\\b(?:${w})\\b[^\\d.;|]{0,28}?${N}`, 'i').exec(t) || new RegExp(`${N}\\s*(?:${w})\\b`, 'i').exec(t); if (!m) continue;
      let v = +m[1].replace(',', '.'); if (!/^c/i.test(m[2])) v *= 2.54;
      if (k === 'chest' && v < 66 && v > 32) v *= 2;   // measured flat, one side
      if (v >= OK[k][0] && v <= OK[k][1]) out[k] = Math.round(v * 2) / 2;
    }
    return out;
  }
  return { BASE, LIMITS, LETTER, US, SIZED, parse, body, isBase, pick, usOf, figure, effect, same: SAME, words, show, feet, readMeas };
})();
if (typeof module !== 'undefined') module.exports = Sizes;
