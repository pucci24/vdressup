/* ==========================================================================
   logo.js — the vdressup title graphic: tube lettering, no font needed. The
   "d" curls into a hanger hook. Used in the header, the tour, look cards and
   (through build.js) the app icon and the link preview.
   ========================================================================== */
const LOGO = (() => {
  // each letter: its centre line, where the light catches it, and any thinner stroke (baseline 150, small letters from 76)
  const V = ['M32 74 L66 150 L100 74', 'M31 80 L50 122'];
  const HANGER = 'M47 21 C47 0 84 0 84 20 C84 35 65 32 65 45 L4 74 L126 74 Z';
  const LETTERS = [
    ['M210 113 A36 36 0 1 1 138 113 A36 36 0 1 1 210 113 M210 149 L210 24', 'M146 98 A32 32 0 0 1 166 82 M206 28 L206 62'],   // d
    ['M250 149 L250 78 M250 108 C252 88 268 78 288 84', 'M246 82 L246 116'],                                                  // r
['M376 104 A37 37 0 1 0 366 141', 'M307 98 A33 33 0 0 1 325 80', 'M305 119 L375 108'],                                   // e, with a thinner crossbar
    ['M460 91 C450 70 410 70 411 93 C412 114 463 106 463 129 C463 155 418 155 408 134', 'M415 84 A24 18 0 0 1 432 75'],        // s
    ['M536 91 C526 70 486 70 487 93 C488 114 539 106 539 129 C539 155 494 155 484 134', 'M491 84 A24 18 0 0 1 508 75'],        // s
    ['M568 78 L568 116 C568 161 626 161 626 116 L626 78 M626 116 L626 149', 'M564 82 L564 114'],                               // u
    ['M664 80 L664 206 M664 113 A36 36 0 1 1 736 113 A36 36 0 1 1 664 113', 'M660 86 L660 104 M680 87 A32 32 0 0 1 700 77'],   // p
  ];
  const star = (x, y, r, k = .42, n = 5) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return d + 'Z'; };
  const st = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x}/>`;
  const INK = '#1c0b29', DEFS = `<defs><linearGradient id="lgp" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="190"><stop offset="0" stop-color="#ff9ed0"/><stop offset=".45" stop-color="#ff4fae"/><stop offset="1" stop-color="#e01d86"/></linearGradient><linearGradient id="lgy" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="160"><stop offset="0" stop-color="#fff6b0"/><stop offset=".5" stop-color="#ffe45c"/><stop offset="1" stop-color="#ffb62e"/></linearGradient></defs>`;
  const BOX = [-28, -20, 818, 262];
  // the lettering, in its own 818 × 262 box
  // each copy on a page gets its own gradient names, so hiding one never blanks another
  const art = (key = '') => {
    const all = LETTERS.map(l => l[0]).join(' '), first = `<g transform="translate(-8 0)">${st(HANGER + ' ' + V[0], INK, 41)}</g>`;
    const letter = ([d, hi, thin], c) => st(d, INK, 39) + st(d, c, 24) + (thin ? st(thin, INK, 27) + st(d, c, 24) + st(thin, c, 13) : '') + st(hi, '#fff', 5, ' opacity=".9"');
    return (DEFS + `<g transform="translate(6 8)">${st(all, INK, 41)}${first}</g>${st(all, INK, 41)}${first}` + `<circle cx="392" cy="124" r="9" fill="${INK}"/>` + LETTERS.map(l => letter(l, 'url(#lgp)')).join('') +
      `<g transform="translate(-8 0)">${st(HANGER, INK, 25)}${st(HANGER, '#ff8cc6', 11)}${letter(V, 'url(#lgy)')}</g>` +
      `<g class="tw"><path d="${star(752, 40, 24)}" fill="#ffe45c" stroke="${INK}" stroke-width="14" stroke-linejoin="round" paint-order="stroke"/></g>` +
      `<path d="${star(270, 44, 13, .3, 4)}" fill="#fff" stroke="${INK}" stroke-width="10" stroke-linejoin="round" paint-order="stroke"/>` +
      `<path d="${star(597, 58, 10, .3, 4)}" fill="#fff" stroke="${INK}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/>`).replace(/\blg([py])\b/g, `lg$1${key}`);
  };
  const svg = (attrs = '', key = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(' ')}" ${attrs}>${art(key)}</svg>`;
  // the app icon: a yellow V hung on a pink hanger
  const icon = () => {
    const hook = 'M214 118 C214 72 288 70 288 116 C288 146 252 146 252 178', bar = 'M252 178 L92 276 C76 288 84 306 104 306 L400 306 C420 306 428 288 412 276 Z', v = 'M168 306 L252 446 L336 306';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><pattern id="s" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><rect width="48" height="48" fill="#5a1f8f"/><rect width="24" height="48" fill="#6b28a6"/></pattern><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9ed0"/><stop offset="1" stop-color="#ff2f98"/></linearGradient><linearGradient id="y" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="460"><stop offset="0" stop-color="#fff2a0"/><stop offset="1" stop-color="#ffbe2e"/></linearGradient></defs>` +
      `<rect width="512" height="512" fill="url(#s)"/><g transform="translate(4 0)"><g transform="translate(7 10)" opacity=".55">${st(hook + ' ' + bar + ' ' + v, INK, 62)}</g>${st(hook + ' ' + bar, INK, 52)}${st(hook, '#ff8cc6', 28)}${st(bar, 'url(#p)', 28)}${st(v, INK, 76)}${st(v, 'url(#y)', 48)}` +
      `${st('M168 298 L214 374', '#fff', 8, ' opacity=".9"')}${st('M118 280 L206 224', '#fff', 6, ' opacity=".8"')}</g><path d="${star(414, 118, 40)}" fill="#ffe45c" stroke="${INK}" stroke-width="16" stroke-linejoin="round" paint-order="stroke"/></svg>`;
  };
  return { svg, art, icon, star, BOX };
})();
if (typeof module === 'object' && module.exports) module.exports = LOGO;
