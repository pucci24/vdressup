/* ==========================================================================
   scenes.js — drawn rooms with a whole scene behind the doll. Coordinates are
   the doll's (she stands at x 200, floor line about y 958). Pictures and phones
   show roughly x -210…610; a wide screen shows -600…1000, so scenes run on.
   ========================================================================== */
const SCENES = (() => {
  const X0 = -600, X1 = 1000, f = n => +n.toFixed(1);
  const rnd = seed => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
  const box = (x, y, w, h, c, o = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}"${o}/>`;
  const p = (d, c, o = '') => `<path d="${d}" fill="${c}"${o}/>`;
  const ln = (d, c, w, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o}/>`;
  const dot = (x, y, r, c, o = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${o}/>`;
  const every = (step, fn, a = X0, b = X1) => { let s = '', i = 0; for (let x = a; x < b; x += step) s += fn(x, i++); return s; };
  const wall = c => box(X0, X0, X1 - X0, 2400, c), floor = (y, c) => box(X0, y, X1 - X0, 900, c);
  const planks = (y, c) => { let s = ''; for (let i = -14; i <= 14; i++) s += `M${200 + i * 52} ${y} L${200 + i * 118} ${y + 260} `; return ln(s, c, 2, ' opacity=".35"'); };
  const star = (x, y, r, k = .45, n = 5) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; d += (i ? 'L' : 'M') + f(x + Math.cos(a) * q) + ' ' + f(y + Math.sin(a) * q); } return d + 'Z'; };
  // a string of lights hung from hook to hook
  const bulbs = (y, sag, step, cols, r = 6, a = X0) => every(step, (x, i) => {
    const q = t => [x + step * t, y + sag * 4 * t * (1 - t)];
    return ln(`M${x} ${y} Q${x + step / 2} ${y + sag * 2} ${x + step} ${y}`, '#2b2230', 2.4) + [.1, .3, .5, .7, .9].map((t, j) => { const [u, v] = q(t), c = cols[(i * 5 + j) % cols.length]; return dot(u, v + r + 2, r * 2.3, c, ' opacity=".22"') + dot(u, v + r + 2, r, c); }).join('');
  }, a);
  const snow = (n, seed, top = -500, bot = 880) => { const r = rnd(seed); let s = ''; for (let i = 0; i < n; i++) s += dot(X0 + r() * 1600, top + r() * (bot - top), 2.4 + r() * 4.6, '#fff', ` opacity="${f(.55 + r() * .45)}"`); return s; };

  const DEFS = `
  <linearGradient id="sc-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#3b3a78"/><stop offset=".48" stop-color="#7d78b8"/><stop offset=".62" stop-color="#d9b7d3"/></linearGradient>
  <linearGradient id="sc-sun" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#5a3b94"/><stop offset=".42" stop-color="#e8629a"/><stop offset=".58" stop-color="#ffb36b"/><stop offset=".7" stop-color="#ffe0a0"/></linearGradient>
  <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#8fd0f5"/><stop offset=".6" stop-color="#e6f7ff"/></linearGradient>
  <linearGradient id="sc-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="sc-walk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b79cf0"/><stop offset=".5" stop-color="#fff7fd"/><stop offset="1" stop-color="#ffd3ec"/></linearGradient>
  <radialGradient id="sc-glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>`;

  /* ---------- the runway ---------- */
  function runway() {
    const r = rnd(11); let crowd = '';
    for (const [y, s, c] of [[800, .8, '#4a2470'], [862, 1, '#38185a'], [940, 1.25, '#270f42']]) for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
      const gap = 150 + (y - 780) * .55, x = 200 + side * (gap + i * 66 * s + r() * 14), h = 23 * s;
      crowd += dot(x, y - 54 * s, h, c) + p(`M${f(x - 40 * s)} ${y + 60} Q${f(x - 38 * s)} ${f(y - 26 * s)} ${f(x)} ${f(y - 28 * s)} Q${f(x + 38 * s)} ${f(y - 26 * s)} ${f(x + 40 * s)} ${y + 60} Z`, c);
      if (r() < .3) crowd += box(x - 9 * s, y - 92 * s, 18 * s, 13 * s, '#0a0312') + p(star(x, y - 86 * s, 16 * s, .28, 4), '#fff', ' opacity=".9"');
    }
    return wall('#1a0a2b') + every(80, x => box(x, -600, 40, 1400, '#220e38')) +
      box(X0, 700, 1600, 14, '#ff4fae', ' opacity=".55"') + floor(714, '#1f0c33') +
      [[-60, 60], [130, 160], [270, 240], [460, 340]].map(([a, b]) => p(`M${a - 14} -120 L${a + 14} -120 L${b + 130} 960 L${b - 130} 960 Z`, 'url(#sc-beam)', ' opacity=".35"') + dot(a, -118, 20, '#fff')).join('') +
      p('M120 714 L280 714 L420 1300 L-20 1300 Z', 'url(#sc-walk)') + ln('M120 714 L-20 1300 M280 714 L420 1300', '#ff4fae', 7) +
      every(40, y => { const t = (y - 720) / 580; return dot(120 - 140 * t, y, 4 + t * 4, '#fff6c8') + dot(280 + 140 * t, y, 4 + t * 4, '#fff6c8'); }, 730, 1290) + crowd;
  }
  /* ---------- the holiday room ---------- */
  function holiday() {
    const r = rnd(5), cols = ['#ff5a6e', '#ffd84a', '#7fd4ff', '#ff8cc6', '#a8ecd1'];
    let tree = box(438, 852, 34, 44, '#6b3f26');
    [[300, 118], [430, 158], [570, 196], [720, 232]].forEach(([y, w], i) => {
      tree += p(`M455 ${y - 130} Q${455 + w * .5} ${y + 10} ${455 + w * .72} ${y + 130} Q455 ${y + 172} ${455 - w * .72} ${y + 130} Q${455 - w * .5} ${y + 10} 455 ${y - 130} Z`, i % 2 ? '#2f7d4f' : '#286b43');
      tree += ln(`M${f(455 - w * .52)} ${y + 78} Q455 ${y + 140} ${f(455 + w * .56)} ${y + 66}`, '#ffe6a3', 5, ' opacity=".85" stroke-dasharray="1 13"');
      for (let k = 0; k < 5; k++) { const t = -.55 + k * .27 + r() * .06, cx = 455 + w * t, cy = y + 58 + r() * 60, c = cols[(i * 2 + k) % 5]; tree += dot(cx, cy, 12, c) + dot(cx - 4, cy - 4, 3.4, '#fff', ' opacity=".75"') + box(cx - 3, cy - 16, 6, 5, '#d9a93a'); }
    });
    tree += dot(455, 160, 60, 'url(#sc-glow)') + p(star(455, 160, 30), '#ffd84a', ' stroke="#c98a1e" stroke-width="3" stroke-linejoin="round"');
    const gift = (x, y, w, h, c, b) => box(x, y - h, w, h, c) + box(x + w * .42, y - h, w * .16, h, b) + box(x - 4, y - h - 10, w + 8, 14, c) + box(x + w * .42 - 2, y - h - 10, w * .16 + 4, 14, b) + ln(`M${x + w / 2} ${y - h - 10} C${x + w / 2 - 34} ${y - h - 44} ${x + w / 2 - 40} ${y - h - 6} ${x + w / 2} ${y - h - 10} C${x + w / 2 + 34} ${y - h - 44} ${x + w / 2 + 40} ${y - h - 6} ${x + w / 2} ${y - h - 10}`, b, 7);
    const win = x => box(x - 92, 210, 184, 300, '#f4e6cf') + box(x - 78, 224, 156, 272, '#2c3f78') + [[-50, 260], [-20, 330], [30, 280], [55, 390], [-40, 420], [10, 450], [48, 250]].map(([a, b]) => dot(x + a, b, 4.5, '#fff')).join('') + p(`M${x - 78} 496 L${x - 78} 474 Q${x - 30} 452 ${x + 10} 474 Q${x + 48} 460 ${x + 78} 478 L${x + 78} 496 Z`, '#eaf4ff') + box(x - 4, 224, 8, 272, '#f4e6cf') + box(x - 78, 354, 156, 8, '#f4e6cf');
    // a fireplace on the left, with stockings
    const fire = box(-190, 540, 220, 352, '#a9493f') + every(44, (y, i) => ln(`M-190 ${y} L30 ${y}`, '#c97a68', 3) + every(56, x => ln(`M${x} ${y} L${x} ${y + 44}`, '#c97a68', 3), -166 + (i % 2) * 28, 28), 560, 880) +
      p('M-140 892 L-140 720 Q-80 650 -20 720 L-20 892 Z', '#2a1018') + dot(-80, 850, 90, 'url(#sc-glow)') + p('M-116 884 Q-124 820 -92 790 Q-90 812 -78 770 Q-54 800 -58 826 Q-46 812 -42 800 Q-32 850 -46 884 Z', '#ff8a3c') + p('M-98 884 Q-102 840 -80 816 Q-60 844 -62 884 Z', '#ffe45c') + box(-208, 520, 256, 26, '#f4e6cf') +
      [[-160, '#d1213a'], [-90, '#2f7d4f'], [-20, '#d1213a']].map(([x, c]) => p(`M${x - 14} 560 L${x + 14} 560 L${x + 14} 612 Q${x + 34} 618 ${x + 34} 632 Q${x + 32} 648 ${x + 8} 646 Q${x - 16} 644 ${x - 14} 618 Z`, c, ' stroke="#3a1020" stroke-width="2"') + box(x - 18, 548, 36, 18, '#fff')).join('');
    return wall('#7a2338') + every(64, x => box(x, -600, 32, 1500, '#842a40')) + box(X0, 664, 1600, 232, '#f4e6cf') + box(X0, 656, 1600, 14, '#fffaf0') + every(96, x => box(x + 10, 694, 76, 172, 'none', ' stroke="#dcc7a4" stroke-width="4"')) +
      win(-330) + win(200) + win(780) + floor(892, '#8a5434') + planks(892, '#5a3018') + fire + tree + gift(330, 930, 92, 66, '#ff8cc6', '#fff') + gift(520, 940, 74, 90, '#4b4ee8', '#ffe45c') + gift(600, 930, 96, 56, '#d1213a', '#fff') + gift(-330, 930, 90, 80, '#2f7d4f', '#ffd84a') +
      p(`M${X0} -20 ` + every(200, x => `Q${x + 100} 110 ${x + 200} -20 `) + `L${X1} -60 ` + `L${X0} -60 Z`, '#286b43') + bulbs(-14, 66, 200, cols, 7);
  }
  /* ---------- Montréal, first snow ---------- */
  function montreal() {
    const cols = [['#a4493d', '#7d3229'], ['#5f7f8c', '#46616c'], ['#c98a5a', '#9d673d'], ['#7b5b8c', '#5c416b'], ['#4f8571', '#386353']];
    const lit = ['#ffe49a', '#ffd27a', '#54608f'];
    const win = (x, y, w, h, i) => box(x - 5, y - 5, w + 10, h + 10, '#fbf4ea') + box(x, y, w, h, lit[i % 3]) + box(x + w / 2 - 2, y, 4, h, '#fbf4ea') + p(`M${x - 9} ${y + h + 12} Q${x + w / 2} ${y + h - 6} ${x + w + 9} ${y + h + 12} Z`, '#fff');
    const house = (x, i) => { const [c, d] = cols[i % 5], dr = ['#ff8cc6', '#ffe45c', '#7fd4ff', '#ff5a6e', '#c3a6ff'][i % 5];
      return box(x, 250, 250, 640, c) + every(24, y => ln(`M${x} ${y} L${x + 250} ${y}`, d, 1.6, ' opacity=".5"'), 262, 890) + box(x - 6, 226, 262, 30, d) + every(26, a => box(a, 236, 12, 14, '#fff', ' opacity=".35"'), x + 6, x + 240) + p(`M${x - 10} 228 Q${x + 60} 200 ${x + 125} 214 Q${x + 200} 198 ${x + 260} 228 Z`, '#fff') +
        win(x + 26, 300, 62, 92, i) + win(x + 156, 300, 62, 92, i + 1) + win(x + 26, 500, 62, 92, i + 2) + win(x + 26, 716, 62, 92, i + 1) +
        // upstairs door, balcony and the winding outside stair
        box(x + 158, 490, 58, 116, dr, ' stroke="#fbf4ea" stroke-width="6"') + box(x + 168, 502, 38, 44, '#ffe49a') + box(x + 130, 606, 122, 11, '#2b2230') + p(`M${x + 128} 607 Q${x + 190} 592 ${x + 254} 607 Z`, '#fff') +
        every(13, a => ln(`M${a} 606 L${a} 562`, '#2b2230', 2.6), x + 134, x + 252) + ln(`M${x + 132} 562 L${x + 252} 562`, '#2b2230', 5) +
        ln(`M${x + 132} 612 C${x + 92} 690 ${x + 190} 760 ${x + 146} 884`, '#2b2230', 8) + ln(`M${x + 164} 616 C${x + 130} 690 ${x + 230} 768 ${x + 190} 884`, '#2b2230', 6) + ln(`M${x + 128} 566 C${x + 84} 650 ${x + 182} 716 ${x + 136} 830`, '#2b2230', 5) +
        [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const t = k / 8.6 + .05, b = (a0, a1, a2, a3) => (1 - t) ** 3 * a0 + 3 * (1 - t) ** 2 * t * a1 + 3 * (1 - t) * t * t * a2 + t ** 3 * a3, sx = b(132, 92, 190, 146), sy = b(612, 690, 760, 884); return box(x + sx - 2, sy, 42, 7, '#40354a') + box(x + sx, sy - 5, 38, 5, '#fff'); }).join(''); };
    return wall('url(#sc-dusk)') + dot(560, 90, 44, '#fff6da') + dot(578, 78, 40, '#4b4a86', ' opacity=".55"') + every(250, house) +
      p(`M${X0} 880 ` + every(200, x => `Q${x + 100} ${846} ${x + 200} 880 `) + `L${X1} 1600 L${X0} 1600 Z`, '#f3f6ff') + p(`M${X0} 960 ` + every(320, x => `Q${x + 160} 930 ${x + 320} 960 `) + `L${X1} 1600 L${X0} 1600 Z`, '#e2e8fb') +
      ln('M-120 900 L-120 420', '#2b2230', 11) + dot(-120, 400, 74, 'url(#sc-glow)') + dot(-120, 400, 24, '#fff3c4', ' stroke="#2b2230" stroke-width="5"') + ln('M540 900 L540 420', '#2b2230', 11) + dot(540, 400, 74, 'url(#sc-glow)') + dot(540, 400, 24, '#fff3c4', ' stroke="#2b2230" stroke-width="5"') + snow(230, 21);
  }
  /* ---------- a Brooklyn rooftop at sunset ---------- */
  function brooklyn() {
    const line = (seed, y, lo, hi, c, w0) => { const r = rnd(seed); let s = '', x = X0; while (x < X1) { const w = w0 + r() * w0, h = lo + r() * (hi - lo); s += box(x, y - h, w + 1, h + 400, c); if (r() < .3) s += ln(`M${f(x + w / 2)} ${f(y - h)} L${f(x + w / 2)} ${f(y - h - 50)}`, c, 5); for (let k = 0; k < 5; k++) if (r() < .7) s += box(x + 8 + r() * (w - 22), y - h + 14 + r() * (h - 20), 7, 11, '#ffe49a', ' opacity=".8"'); x += w; } return s; };
    const tower = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">` + ln('M-44 0 L-36 -110 M44 0 L36 -110 M-40 -50 L40 -104 M40 -50 L-40 -104', '#3d2036', 8) + box(-52, -230, 104, 122, '#8a4a3c') + every(17, a => ln(`M${a} -230 L${a} -108`, '#6b342b', 2.4), -44, 50) + ln('M-54 -200 L54 -200 M-54 -140 L54 -140', '#3d2036', 5) + p('M-64 -228 L0 -286 L64 -228 Z', '#4d2a3c') + '</g>';
    const pot = (x, c) => p(`M${x - 30} 900 L${x + 30} 900 L${x + 22} 958 L${x - 22} 958 Z`, c) + [[-34, 800], [-12, 770], [14, 764], [36, 804], [0, 820]].map(([a, b]) => ln(`M${x} 900 Q${x + a * .3} 850 ${x + a} ${b}`, '#2f7d4f', 7) + `<ellipse cx="${x + a}" cy="${b}" rx="15" ry="25" fill="#3f9a63" transform="rotate(${a} ${x + a} ${b})"/>`).join('');
    return wall('url(#sc-sun)') + dot(330, 560, 74, '#fff3c0') + dot(330, 560, 130, 'url(#sc-glow)') + line(3, 700, 90, 330, '#b0568f', 46) + line(8, 760, 60, 230, '#6e3a78', 62) +
      tower(-60, 792, 1.15) + tower(520, 792, .95) + tower(-460, 792, .9) + tower(860, 792, 1.2) +
      box(X0, 792, 1600, 110, '#a4493d') + every(22, (y, i) => ln(`M${X0} ${y} L${X1} ${y}`, '#7d3229', 2.4) + every(48, x => ln(`M${x} ${y} L${x} ${y + 22}`, '#7d3229', 2.4), X0 + (i % 2) * 24), 814, 900) + box(X0, 780, 1600, 18, '#e8d3c0') +
      floor(900, '#8d6a58') + planks(900, '#4d3026') + pot(-120, '#ff8cc6') + pot(480, '#4b4ee8') + pot(-400, '#ffe45c') + pot(760, '#ff8cc6') + bulbs(60, 70, 260, ['#fff0b8', '#ffd98a'], 8, -580);
  }
  /* ---------- a New York shopping street ---------- */
  function street() {
    const shop = (x, i) => { const c = ['#ffd3e8', '#d9ecff', '#fff0c4', '#dff5e6'][i % 4], a = ['#ff4fae', '#4b4ee8', '#e2562b', '#2f7d4f'][i % 4], w = 330;
      return box(x, -600, w, 1480, c) + every(76, y => [44, 136, 228].map(k => box(x + k, y, 56, 60, '#fff') + box(x + k + 5, y + 5, 46, 50, i % 2 ? '#7fb2e0' : '#8f86c9') + p(`M${x + k + 10} ${y + 50} L${x + k + 38} ${y + 8} L${x + k + 48} ${y + 8} L${x + k + 20} ${y + 50} Z`, '#fff', ' opacity=".35"')).join(''), 40, 420) + box(x - 4, 428, w + 8, 26, '#fffaf0') + box(x - 4, 450, w + 8, 8, 'rgba(60,20,60,.25)') +
        box(x + 14, 530, w - 28, 350, '#3a2440') + box(x + 28, 560, 180, 270, '#ffe9b8') + box(x + 222, 560, 82, 320, '#8c5bb8') + box(x + 234, 576, 58, 190, '#ffe9b8') + dot(x + 232, 730, 6, '#ffd84a') +
        // a dressed window: two mannequins
        [70, 160].map((k, j) => dot(x + k, 612, 13, '#c9b3a4') + p(`M${x + k - 18} 634 L${x + k + 18} 634 L${x + k + 13} 690 L${x + k + 34} 786 L${x + k - 34} 786 L${x + k - 13} 690 Z`, j ? a : '#fff', ' stroke="#3a2440" stroke-width="2"') + ln(`M${x + k} 786 L${x + k} 824`, '#8d7a70', 5)).join('') +
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => p(`M${x + 6 + k * 32} 478 L${x + 38 + k * 32} 478 L${x + 38 + k * 32} 546 Q${x + 22 + k * 32} 566 ${x + 6 + k * 32} 546 Z`, k % 2 ? '#fff' : a)).join('') + box(x + 2, 468, w - 4, 14, '#3a2440') + box(x + w - 3, -600, 6, 1480, 'rgba(60,20,60,.3)'); };
    const cab = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">` + p('M-150 -20 Q-154 -66 -110 -70 L-74 -76 L-44 -118 Q-38 -126 -26 -126 L52 -126 Q64 -126 72 -116 L100 -76 L134 -70 Q154 -66 152 -20 Z', '#ffc629', ' stroke="#2b2230" stroke-width="6" stroke-linejoin="round"') + p('M-58 -78 L-34 -110 L6 -110 L6 -78 Z M18 -78 L18 -110 L50 -110 L76 -78 Z', '#bfe3f7', ' stroke="#2b2230" stroke-width="4"') + every(20, (a, k) => box(a, k % 2 ? -52 : -62, 10, 10, '#2b2230') + box(a + 10, k % 2 ? -62 : -52, 10, 10, '#2b2230'), -130, 130) + box(-14, -146, 46, 20, '#fff', ' stroke="#2b2230" stroke-width="4"') + [-88, 92].map(a => dot(a, -18, 28, '#2b2230') + dot(a, -18, 12, '#d9d9e2')).join('') + dot(-142, -46, 8, '#fff6c8') + '</g>';
    return wall('#ffd3e8') + every(330, shop, -625) + floor(880, '#d9cfd6') + ln(`M${X0} 884 L${X1} 884`, '#a899a6', 8) + every(130, x => ln(`M${x} 884 L${x - (200 - x) * .5} 1100`, '#a899a6', 3), -540) + cab(-30, 936, 1) + cab(700, 936, 1) +
      ln('M470 930 L470 330 Q470 290 510 290', '#2f5a48', 12) + p('M496 290 L548 290 L536 326 L508 326 Z', '#2f5a48') + dot(522, 330, 16, '#fff3c4') + box(420, 410, 100, 30, '#2f7d4f', ' stroke="#fff" stroke-width="3"') + p(star(470, 425, 9), '#fff');
  }
  /* ---------- an old library ---------- */
  function library() {
    const cols = ['#7a2a2a', '#2f4a3a', '#8a6a2c', '#33405e', '#5e2f4a', '#a4783c', '#4a3426', '#c9b28a'];
    const shelf = (x, w, seed) => { const r = rnd(seed); let s = box(x, 90, w, 800, '#3a2417') + box(x + 12, 110, w - 24, 770, '#1f120b');
      for (let y = 226; y <= 880; y += 109) { let a = x + 14; while (a < x + w - 26) { const bw = 11 + r() * 15, bh = 62 + r() * 32, c = cols[Math.floor(r() * 8)]; if (r() < .07) { a += 24; continue; } s += box(a, y - bh, Math.min(bw, x + w - 14 - a), bh, c) + box(a, y - bh + 10, Math.min(bw, x + w - 14 - a), 4, '#e2c27a', ' opacity=".7"'); a += bw + 1; } s += box(x + 6, y, w - 12, 12, '#5a3a24'); }
      return s + box(x - 8, 66, w + 16, 28, '#5a3a24') + box(x - 3, 90, 9, 800, '#5a3a24') + box(x + w - 6, 90, 9, 800, '#5a3a24'); };
    const lamp = (x, y) => dot(x, y, 120, 'url(#sc-glow)') + ln(`M${x} -600 L${x} ${y - 34}`, '#c99a2e', 4) + p(`M${x - 48} ${y} Q${x - 40} ${y - 40} ${x} ${y - 40} Q${x + 40} ${y - 40} ${x + 48} ${y} Z`, '#2f6b4a', ' stroke="#c99a2e" stroke-width="4"') + dot(x, y + 2, 11, '#fff6d8');
    const arch = 'M70 640 L70 270 Q70 130 200 130 Q330 130 330 270 L330 640 Z';
    return wall('#4a3022') + [[-600, 190, 3], [-396, 200, 4], [-182, 214, 7], [368, 214, 9], [596, 200, 12], [810, 200, 15]].map(a => shelf(...a)).join('') +
      p(arch, '#5a3a24', ' stroke="#5a3a24" stroke-width="26"') + p(arch, '#a9bccb') + p('M70 640 L70 500 Q130 430 190 500 Q260 410 330 490 L330 640 Z', '#7f9382') + p('M200 130 L200 640 M70 270 L330 270 M70 400 L330 400 M70 520 L330 520 M135 150 L135 640 M265 150 L265 640', 'none', ' stroke="#5a3a24" stroke-width="7"') + box(48, 640, 304, 20, '#6b4529') + box(40, 660, 320, 230, '#4d3121') + [56, 210].map(x => box(x, 684, 134, 180, 'none', ' stroke="#6b4529" stroke-width="6"')).join('') +
      floor(890, '#5c3a26') + planks(890, '#2d190f') + ln('M420 896 L470 120 M474 896 L520 120', '#a4783c', 9) + every(70, y => { const t = (896 - y) / 776; return ln(`M${f(420 + 50 * t)} ${y} L${f(474 + 46 * t)} ${y}`, '#a4783c', 8); }, 180, 880) + lamp(-75, 210) + lamp(700, 210) + lamp(-500, 210);
  }
  /* ---------- a cottage meadow ---------- */
  function meadow() {
    const cloud = (x, y, s) => `<g fill="#fff" opacity=".95">${[[0, 0, 40], [44, -16, 52], [98, -4, 42], [50, 14, 46]].map(([a, b, r]) => dot(x + a * s, y + b * s, r * s, '#fff')).join('')}</g>`;
    const hill = (y, amp, step, c, off = 0) => p(`M${X0 - off} ${y} ` + every(step, x => `Q${x + step / 2} ${y - amp} ${x + step} ${y} `, X0 - off, X1 + step) + `L${X1 + step} 1700 L${X0 - off} 1700 Z`, c);
    const r = rnd(17); let fl = '';
    for (let i = 0; i < 150; i++) { const y = 800 + r() * 330, x = X0 + r() * 1600, s = .5 + (y - 780) / 330, c = ['#ff8cc6', '#fff', '#ffe45c', '#c3a6ff', '#ff5a6e'][Math.floor(r() * 5)]; if (Math.abs(x - 200) < 130 && y > 900) continue; fl += ln(`M${f(x)} ${f(y)} L${f(x)} ${f(y + 17 * s)}`, '#3f8a4f', 2.4 * s) + [0, 1, 2, 3, 4].map(k => dot(x + Math.cos(k * 1.257) * 5.4 * s, y + Math.sin(k * 1.257) * 5.4 * s, 4 * s, c)).join('') + dot(x, y, 3 * s, c === '#ffe45c' ? '#e2862b' : '#ffd84a'); }
    const cottage = p('M396 720 L396 596 L560 596 L560 720 Z', '#fff4e0') + p('M372 604 L478 508 L586 604 Z', '#b5654a') + box(530, 520, 22, 56, '#9a5440') + box(462, 648, 40, 72, '#6fa3c9') + [412, 520].map(x => box(x, 628, 32, 34, '#fff') + box(x + 4, 632, 24, 26, '#ffe49a')).join('') + ln('M541 512 C530 480 566 470 552 436', '#fff', 9, ' opacity=".8"');
    return wall('url(#sc-sky)') + dot(-90, 150, 56, '#ffe88a') + dot(-90, 150, 120, 'url(#sc-glow)') + cloud(30, 90, 1) + cloud(420, 200, 1.2) + cloud(-420, 260, 1.3) + cloud(760, 70, 1.1) + hill(700, 130, 420, '#bfe3b0', 90) + cottage + hill(740, 70, 520, '#9ed48f') +
      every(46, x => p(`M${x} 850 L${x} 762 L${x + 13} 744 L${x + 26} 762 L${x + 26} 850 Z`, '#fff', ' stroke="#c9d6c4" stroke-width="2"')) + box(X0, 776, 1600, 12, '#fff') + box(X0, 818, 1600, 12, '#fff') + hill(850, 26, 300, '#7cc274') + hill(960, 30, 480, '#69b364', 140) + fl;
  }

  const LIST = [
    { id: 'runway', name: 'Runway', scene: runway, bare: true },
    { id: 'holiday', name: 'Holiday Room', scene: holiday, rug: '#d1213a' },
    { id: 'montreal', name: 'Montréal Snow', scene: montreal, bare: true },
    { id: 'brooklyn', name: 'Brooklyn Rooftop', scene: brooklyn, rug: '#ff8cc6' },
    { id: 'street', name: 'New York Street', scene: street, bare: true },
    { id: 'library', name: 'Old Library', scene: library, rug: '#8a2a35' },
    { id: 'meadow', name: 'Cottage Meadow', scene: meadow, bare: true },
  ];
  const made = {};
  return { LIST, DEFS, draw: id => made[id] || (made[id] = LIST.find(s => s.id === id).scene()) };
})();
