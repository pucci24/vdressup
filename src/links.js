/* ==========================================================================
   links.js — a piece from a shop's link. The shop is asked directly first (most
   small brands answer); a shop that won't answer another site is read through
   Jina Reader (r.jina.ai), which gets the product's address and nothing else.
   What comes back is only ever read as text: names, sizes and picture addresses.
   ========================================================================== */
const Links = (() => {
  const TRACK = /^(utm_|mc_|_ga|_gl|pk_|hsa_|srs|aff|cjevent|irclick|sessi|token|email|user|cust)|^(gclid|gbraid|wbraid|fbclid|msclkid|ttclid|epik|igsh|igshid|si|ref|referrer|source|cid|sid|click_?id)$/i;
  // the first web address in some text, without the parts that follow people around
  function find(text) {
    const m = /https?:\/\/[^\s<>"']+/i.exec(String(text || '')) || /^\s*((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s<>"']+)/i.exec(String(text || ''));
    if (!m) return null;
    try {
      const u = new URL(m[1] ? 'https://' + m[1] : m[0].replace(/[).,;!]+$/, ''));
      if (u.protocol === 'http:') u.protocol = 'https:';
      if (!/\.[a-z]{2,}$/i.test(u.hostname) || u.port || /\.(local|internal|localhost|test)$/i.test(u.hostname)) return null;
      u.username = u.password = ''; u.hash = '';
      for (const [k, v] of [...u.searchParams]) if (TRACK.test(k) || v.length > 60 || v.includes('@')) u.searchParams.delete(k);
      return u.href;
    } catch (e) { return null; }
  }
  const isPicture = u => /\.(jpe?g|png|webp|avif|gif)$/i.test(new URL(u).pathname);
  const web = (s, base) => { try { const u = new URL(s, base); if (u.protocol === 'http:') u.protocol = 'https:'; return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; } };
  const get = (u, ms, headers) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, { headers, signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(async r => { if (!r.ok) throw new Error('HTTP ' + r.status); return { type: r.headers.get('content-type') || '', text: await r.text() }; }).finally(() => clearTimeout(t)); };
  const plain = s => { const d = new DOMParser().parseFromString(String(s || '').replace(/<(br|\/p|\/li|\/div|\/tr)[^>]*>/gi, '. '), 'text/html'); return (d.body ? d.body.textContent : '').replace(/\s+/g, ' ').trim(); };
  // "STAUD FALL 2026 PREORDER" is a season's list, not a brand
  const brandName = s => plain(s).replace(/\s*\b(pre-?order|(pre-?)?(fall|spring|summer|winter|autumn|resort|holiday|cruise)\b.*|(ss|fw|aw|sp|fa|su|ho)\s?\d\d|20[2-3]\d)\b.*$/i, '').trim();
  const short = (s, n) => { s = plain(s).replace(/[®™©]/g, '').replace(/\s+\|\s+/g, ' - '); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
  const brandOf = host => { const p = host.replace(/^(www\d?|shop|store|us|uk|eu|ca|en|m|intl)\./, '').split('.')[0]; return p.length < 4 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1); };
  const SIZE = /size|taille|gr(ö|oe|o)(ß|ss)e|talla|taglia|maat|waist/i;
  const sizesOf = list => [...new Set(list.map(s => plain(s).slice(0, 28)).filter(s => s && Sizes.parse(s)))].sort((a, b) => { const p = Sizes.parse(a), q = Sizes.parse(b); return (p.b ? p.b[0] : 0) - (q.b ? q.b[0] : 0); }).slice(0, 24);

  // small brands (Shopify): the product as data, at the same address with .json on the end
  async function shopify(url) {
    const u = new URL(url), m = /^(.*?)(?:\/collections\/[^/]+)?\/products\/([^/]+?)(?:\.json|\.js)?\/?$/.exec(u.pathname); if (!m) return null;
    const r = await get(`${u.origin}${m[1]}/products/${m[2]}.json`, 9000), p = JSON.parse(r.text).product; if (!p || !p.title) return null;
    const v = u.searchParams.get('variant'), vs = Array.isArray(p.variants) ? p.variants : [], mine = v && vs.find(x => String(x.id) === v);
    const opts = Array.isArray(p.options) ? p.options : [], o = opts.find(o => /size|taille|gr(ö|oe|o)(ß|ss)e|talla|taglia|maat/i.test(o.name)) || opts.find(o => SIZE.test(o.name));
    let im = (p.images || []).map(i => ({ src: web(i.src, url), w: i.width, h: i.height, id: i.id, alt: i.alt || '' })).filter(i => i.src);
    // the picked colour's own pictures come first
    if (mine && mine.image_id) { const k = im.findIndex(i => i.id === mine.image_id); if (k > 0) im = [...im.slice(k), ...im.slice(0, k)]; }
    const text = plain(p.body_html);
    return { name: short(p.title, 60), brand: short(brandName(p.vendor), 40) || brandOf(u.hostname), kind: `${p.product_type || ''}`, sizes: o ? sizesOf(o.values || []) : sizesOf(vs.map(x => x.title)), meas: measOf(text), images: im.slice(0, 14), url: u.origin + m[1] + '/products/' + m[2] + (v ? '?variant=' + encodeURIComponent(v) : '') };
  }
  // lengths of the piece; "the model is 178 cm" and her bust, waist and hips are not the piece's
  function measOf(text) {
    const t = String(text || '').split(/(?<=[.;!])\s+|\s[•|]\s/).filter(s => !/model|mannequin|wearing|height/i.test(s)).join('. '), m = Sizes.readMeas(t), o = {};
    for (const k of ['length', 'inseam']) if (m[k]) o[k] = m[k];
    return o;
  }
  // any other page: what it tells search engines and social cards about its product
  function fromPage(html, url) {
    const d = new DOMParser().parseFromString(html, 'text/html'), u = new URL(url), found = [];
    const walk = (x, n = 0) => { if (!x || typeof x !== 'object' || n > 6) return; if (Array.isArray(x)) return x.slice(0, 60).forEach(y => walk(y, n + 1)); if (/^(Product|ProductGroup|IndividualProduct|ClothingStoreProduct)$/.test([].concat(x['@type'] || '')[0])) found.push(x); for (const k of ['@graph', 'mainEntity', 'hasVariant', 'itemListElement', 'item']) if (x[k]) walk(x[k], n + 1); };
    for (const s of d.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(s.textContent)); } catch (e) { } }
    const meta = n => { const e = d.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return e ? (e.getAttribute('content') || '').trim() : ''; };
    const p = found.find(x => x.image && x.name) || found[0] || {}, site = meta('og:site_name');
    let name = plain(p.name) || plain(meta('og:title')) || plain(d.title);
    if (!p.name) name = name.split(/\s+[|–—]\s+|\s+-\s+(?=[^-]*$)/).filter(x => x && x.toLowerCase() !== site.toLowerCase())[0] || name;
    const im = [], add = (s, alt) => { const v = s && web(typeof s === 'string' ? s : s.url || s.contentUrl || '', url); if (v && !/\.svg(\?|$)|sprite|logo|icon|placeholder|swatch/i.test(v) && !im.some(i => i.src.split('?')[0] === v.split('?')[0])) im.push({ src: v, alt: alt || '' }); };
    [].concat(p.image || []).forEach(s => add(s)); add(meta('og:image:secure_url') || meta('og:image'));
    // more pictures of the same product: from the same place, or named after it
    const hosts = new Set(im.map(i => new URL(i.src).hostname)), first = name.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
    for (const g of d.querySelectorAll('img')) {
      if (im.length >= 14) break;
      const alt = (g.getAttribute('alt') || '').trim(), set = (g.getAttribute('srcset') || g.getAttribute('data-srcset') || '').split(/,\s+/).pop().trim().split(/\s+/)[0], s = set || g.getAttribute('data-src') || g.getAttribute('src') || '';
      if (!s || /^data:/.test(s) || (g.getAttribute('width') > 0 && +g.getAttribute('width') < 160)) continue;
      const v = web(s, url); if (v && first.length > 3 && alt.toLowerCase().includes(first) && (!hosts.size || hosts.has(new URL(v).hostname))) add(v, alt);
    }
    const sz = found.flatMap(x => [].concat(x.size || [], ...[].concat(x.offers || []).map(o => (o && o.itemOffered && o.itemOffered.size) || []))).map(s => typeof s === 'string' ? s : s && s.name || '');
    const brand = typeof p.brand === 'string' ? p.brand : p.brand && p.brand.name || meta('product:brand') || meta('og:brand') || site;
    name = name.split(/\s+\|\s+/)[0];
    // not a product: a shop's front page or a list of things
    if (!name || (!found.length && !(im.length && (meta('og:type').includes('product') || /\/(p|pd|dp|prd|product|products|productpage|listing|item|itm)[/.]|[-/]\w*\d{4,}/i.test(u.pathname))))) return null;
    // a shop's "are you a robot?" page isn't a product
    if (/access denied|just a moment|robot|captcha|attention required|page not found|^404/i.test(name)) return null;
    return { name: short(name, 60), brand: short(brandName(brand), 40) || brandOf(u.hostname), kind: plain(typeof p.category === 'string' ? p.category : ''), sizes: sizesOf(sz), meas: measOf(plain(p.description || meta('og:description'))), images: im, url };
  }

  /* Read a link. say(text) is told what is happening. Resolves a product (images may be empty), or
     { picture: url } for a link straight to a picture; throws when nothing could be read. */
  async function read(url, say = () => { }) {
    if (isPicture(url)) return { picture: url };
    const host = new URL(url).hostname.replace(/^www\./, '');
    say(`Asking ${host}…`);
    try { const p = await shopify(url); if (p) return p; } catch (e) { }
    try { const r = await get(url, 7000); if (/^image\//.test(r.type)) return { picture: url }; const p = fromPage(r.text, url); if (p) return p; } catch (e) { }
    say(`${host} won’t answer directly, so Jina Reader is opening the page. It’s only sent this link.`);
    const r = await get('https://r.jina.ai/' + url, 40000, { Accept: 'application/json', 'X-Return-Format': 'html' });
    const j = JSON.parse(r.text), p = j && j.data && j.data.html ? fromPage(j.data.html, url) : null;
    if (!p) throw new Error('nothing there');
    return { ...p, via: 'jina' };
  }
  // what a link says by itself: the shop, and the piece's name when its words are in the address
  function fromAddress(url) {
    const u = new URL(url), parts = u.pathname.split('/').map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } }).map(s => s.replace(/\.(html?|aspx?|php|json)$/i, '').replace(/[™®]/g, ''));
    const words = parts.map(s => s.replace(/^(product|p)\./, '').replace(/[-_][a-z]?\d{4,}\w*$/i, '').replace(/[-_+]+/g, ' ').trim()).filter(s => /[a-z]{3}.* [a-z]{2}/i.test(s) && !/^\d+$/.test(s));
    const best = words.reverse().find(s => Cutout.wordType(s)) || words[0] || '', name = best.replace(/\b[a-z]/g, c => c.toUpperCase()).slice(0, 60);
    return { name, brand: brandOf(u.hostname), kind: '', sizes: [], meas: {}, images: [], url };
  }
  const sized = (src, w) => { if (!/cdn\.shopify\.com|\/cdn\/shop\//.test(src)) return src; const u = new URL(src); u.searchParams.set('width', w); return u.href; };
  async function picture(src, w = 1200, ms = 20000) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(sized(src, w), { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await r.blob(); if (!/^image\//.test(b.type)) throw new Error('not a picture'); return b; } finally { clearTimeout(t); }
  }
  /* Which picture shows just the piece? Plain background all round, nobody in it, whole, upright and even. */
  async function rate(blob) {
    const c = await Cutout.loadFile(blob, 220), img = Cutout.getData(c), a = Cutout.autoMask(img), { width: w, height: h } = img;
    if (!a.ok) return { s: -3 };
    const m = Cutout.keepMain(a.mask, w, h, .25), f = Cutout.analyze(m, w, h, img); if (!f) return { s: -3 };
    let edge = 0, n = 0; for (let x = 0; x < w; x++) { n += 2; if (m[x] >= 128) edge++; if (m[(h - 1) * w + x] >= 128) edge++; } for (let y = 0; y < h; y++) { n += 2; if (m[y * w] >= 128) edge++; if (m[y * w + w - 1] >= 128) edge++; }
    let on = 0, both = 0; const cx = f.x0 + f.x1; for (let y = f.y0; y <= f.y1; y += 2) for (let x = f.x0; x <= f.x1; x += 2) if (m[y * w + x] >= 128) { on++; const q = cx - x; if (q >= 0 && q < w && m[y * w + q] >= 128) both++; }
    const area = f.W * f.H / (w * h), even = both / Math.max(1, on), touch = edge / n;
    // a head and neck: much narrower at the top than just below, with skin or hair there
    const top = f.widthAt(.05) / f.W, sh = f.widthAt(.24) / f.W, person = f.a > 1.5 && top < .42 && sh > top * 1.25 && f.skin > .05;
    const s = (a.plain ? 2 : 0) - Math.min(3, touch * 22) + (even - .8) * 3 - (person ? 2.5 : 0) - (f.skin > .1 && f.skin < .6 ? .8 : 0) - (area < .12 ? 1.5 : 0) - (f.parts > 2 ? .8 : 0);
    return { s, person, touch, even, skin: f.skin, plain: a.plain };
  }
  // the pictures that can be read, best first at .best; none readable means the shop keeps them to itself
  async function choose(images) {
    let fails = 0;
    const got = await Promise.all(images.slice(0, 12).map(async (im, i) => { try { const b = await picture(im.src, 260, 12000); return { ...im, i, ...await rate(b) }; } catch (e) { fails++; return null; } }));
    const list = got.filter(Boolean); if (!list.length) return { list: [], best: null, blocked: fails > 0 };
    // on someone? when most of the others are, one seen from the side probably is too
    const people = list.filter(x => x.person).length; for (const x of list) { const side = !x.person && x.s < 1.6 && x.skin > .1 && people * 2 >= list.length; x.worn = !!x.person || x.s < .5 || side; if (side) x.s -= 2.7; }
    return { list, best: list.reduce((a, b) => b.s > a.s + .15 ? b : a), blocked: false };
  }
  return { find, read, fromAddress, picture, choose, rate, isPicture, sized, fromPage };
})();
