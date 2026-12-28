/* ==========================================================================
   art.js — the doll, the starter wardrobe and every SVG pattern.
   All shapes share one coordinate space: a 400-wide body, head at the top
   (y≈58) and feet flat on the floor (y≈947). Garments are generated from the
   same outline tables as the body, so they always fit.
   ========================================================================== */
const ART = (() => {
  const W = 400;
  const VB = { x: -20, y: 14, w: 440, h: 966 };
  const f1 = n => Math.round(n * 10) / 10;
  const pt = p => f1(p[0]) + ' ' + f1(p[1]);
  const M = p => 'M' + pt(p);
  const L = p => ' L' + pt(p);
  const MIRROR = 'matrix(-1 0 0 1 400 0)';
  const mir = pts => pts.map(p => [W - p[0], p[1]]);
  const rev = a => a.slice().reverse();
  // Catmull-Rom spline through pts as cubic Béziers (current point = pts[0])
  // optional prev/next: unseen neighbours that set the tangent at each end, for joining onto another line
  function cr(pts, prev, next) {
    let s = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || prev || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || (i + 2 === pts.length ? next : null) || p2;
      s += ' C' + pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]) + ' ' +
        pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]) + ' ' + pt(p2);
    }
    return s;
  }
  function interp(t, y) {
    if (y <= t[0][1]) return t[0][0];
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i];
      if (y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
    }
    return t[t.length - 1][0];
  }

  /* ---------- colour helpers ---------- */
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16) || 0;
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  function mix(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  const dk = (c, t = .3) => mix(c, '#1a0820', t);
  const lt = (c, t = .3) => mix(c, '#ffffff', t);
  const INK = '#3a1d3f';

  /* ---------- body outline tables (left half; right is mirrored) ---------- */
  const OUT = [[186, 222], [186, 256], [166, 271], [140, 290], [146, 330], [144, 362], [152, 396], [160, 425], [150, 466], [138, 505], [141, 560], [149, 630], [156, 705], [154, 772], [166, 878]];
  const SIDE = OUT.slice(3);
  const INN = [[200, 553], [196, 600], [190, 705], [192, 780], [188, 878]];
  const ARM_O = [[140, 290], [124, 340], [114, 420], [106, 500], [100, 560]];
  const ARM_I = [[152, 332], [140, 362], [130, 430], [124, 500], [116, 560]];
  const LX = y => interp(SIDE, y), IX = y => interp(INN, y);
  const AO = y => interp(ARM_O, y), AI = y => interp(ARM_I, y);

  const BODY_D = (() => {
    const innL = rev(INN), innR = mir(INN).slice(1), R = mir(rev(OUT));
    return M(OUT[0]) + cr(OUT) + L(innL[0]) + cr([...innL, ...innR]) + L(R[0]) + cr(R) + ' Z';
  })();
  // hair cap with a centre part, shared by several styles
  const CAP_D = 'M200 44 C146 44 122 90 124 146 C125 168 128 184 132 194 C134 158 140 120 160 100 C176 88 190 84 200 84 C210 84 224 88 240 100 C260 120 266 158 268 194 C272 184 275 168 276 146 C278 90 254 44 200 44 Z';
  const HEAD_D = 'M200 58 C246 58 272 94 272 142 C272 186 258 212 237 230 C223 242 212 248 200 248 C188 248 177 242 163 230 C142 212 128 186 128 142 C128 94 154 58 200 58 Z';
  const EYE_D = 'M144 158 C152 140 180 136 193 161 C183 174 158 177 144 158 Z';
  // left eye group: scaled .86 about its centre (169,156) and moved 4.5 outward; both() mirrors it
  const EYE_T = `matrix(.86 0 0 .86 ${f1(169 * .14 - 4.5)} ${f1(156 * .14)})`;

  /* ---------- realistic body ----------
     Everything body-shaped (the body and all clothing) is drawn in "design"
     coordinates from the tables above, then mapped onto realistic adult
     fashion-figure proportions (about 8 heads tall) with D2C. Head art keeps its
     own space and is placed with HEAD_T. */
  // measured from a fashion paper doll: small head, long neck, narrow waist, long legs,
  // arms hanging close in a slight A, feet nearly together
  const OUT_C = [[178, 150], [176, 190], [150, 202], [117, 210], [105, 217], [100, 223], [98, 228], [131, 280], [132, 303], [142, 330], [149, 357], [133, 408], [116, 466], [114, 519], [124, 600], [137, 683], [134, 759], [157, 880]];
  const INN_C = [[200, 512], [193, 565], [192, 683], [187, 768], [187, 880]];
  const AO_D = [...ARM_O, [93, 585], [100, 620]], AI_D = [...ARM_I, [123, 590], [118, 620]];
  // The arm, read top to bottom: a rounded shoulder cap, the upper arm tapering to a narrow elbow
  // (about waist level), the forearm swelling just below the elbow, then slimming to a wrist
  // narrower than the hand. The drawn arm and the clothing mapping both use these.
  const ARM_OC = [[98, 228], [94, 242], [92, 258], [91.6, 280], [91.6, 305], [91, 330], [89.6, 356], [87.4, 380], [83.4, 400],
    [79, 420], [74.8, 440], [70.6, 460], [67.2, 480], [64.4, 505], [64, 519]];
  const ARM_IC = [[130, 281], [127.6, 303], [124, 330], [118.6, 356], [113.4, 380], [111.4, 400], [107.6, 420], [102.4, 440], [96.6, 460],
    [91, 480], [85.6, 505], [84, 519]];
  const AO_C = [...ARM_OC, [58, 548], [64, 588]];
  const AI_C = [...ARM_IC, [87, 554], [80, 588]];
  const YMAP = [[150, 90], [222, 150], [256, 190], [271, 203], [290, 228], [330, 280], [362, 303], [396, 330], [425, 357], [466, 408], [505, 466], [553, 512], [560, 519], [630, 600], [705, 683], [772, 759], [878, 880], [955, 955], [1000, 985]];
  // piecewise-linear lookup in [[in, out], ...], extrapolating past the ends
  function lerpTable(t, v) {
    let i = 0;
    while (i < t.length - 2 && v > t[i + 1][0]) i++;
    const a = t[i], b = t[i + 1];
    return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
  }
  const K_OUT = 1.35;
  function d2cHalf(x, y, bodyOnly) {
    const r = d2cZone(x, y, bodyOnly);
    if (y > 878) {   // below the ankle: keep the foot's shape, centred on the new ankle
      const fx = 172 + (x - 177) * 1.4, t = Math.min(1, (y - 878) / 14);
      r[0] += (fx - r[0]) * t;
    }
    return r;
  }
  // design feet/shoes are drawn almost touching; pull each one in so it stays on its own side
  const NARROW = (x, y) => { const t = Math.max(0, Math.min(1, (y - 878) / 26)); return [177 + (x - 177) * (1 - .28 * t), y]; };
  function d2cZone(x, y, bodyOnly) {
    const Y = lerpTable(YMAP, y), eo = interp(OUT, y), en = interp(OUT_C, Y);
    if (x >= eo) {
      if (y > 553) {
        const io = interp(INN, y), inn = interp(INN_C, Y);
        if (x >= io) return [200 - (200 - x) * (200 - inn) / Math.max(.5, 200 - io), Y];
        return [en + (x - eo) * (inn - en) / Math.max(.5, io - eo), Y];
      }
      return [200 - (200 - x) * (200 - en) / Math.max(.5, 200 - eo), Y];
    }
    if (!bodyOnly && y >= 286 && y <= 625) {          // arms and hands
      const ao = interp(AO_D, y), ai = interp(AI_D, y), ano = interp(AO_C, Y), ani = interp(AI_C, Y);
      if (x < ao) return [ano - (ao - x) * K_OUT, Y];
      // where the arm joins the body: clothing that hugs the body edge stays on the body
      // instead of being spread across the much wider canonical upper arm
      const joined = () => {
        const d = eo - x, w = eo - ao, b = 5;
        if (w < b + 2) return ano + (x - ao) * (en - ano) / Math.max(.5, w);
        if (d <= b) return en - d;
        const e = en - b;
        return e - (d - b) * (e - ano) / (w - b);
      };
      if (ai >= eo) return [joined(), Y];
      const apart = x >= ai ? ani + (x - ai) * (en - ani) / Math.max(.5, eo - ai) : ano + (x - ao) * (ani - ano) / Math.max(.5, ai - ao);
      const gap = eo - ai;
      if (gap >= 6) return [apart, Y];
      const t = gap / 6, wj = 1 - t * t * (3 - 2 * t);   // ease from joined to apart just under the armpit
      return [wj * joined() + (1 - wj) * apart, Y];
    }
    return [en - (eo - x) * K_OUT, Y];
  }
  // pieces marked data-fit="body" (skirts) follow the body edge only, not the arm mapping
  const D2C = (x, y, attrs) => {
    const b = !!attrs && attrs.includes('data-fit="body"');
    if (x <= 200) return d2cHalf(x, y, b);
    const p = d2cHalf(400 - x, y, b); return [400 - p[0], p[1]];
  };

  /* ---------- moving SVG geometry through a point mapping ---------- */
  const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
  function mapPathD(d, fn) {
    const out = [], re = /([MmLlCcQqSsTtHhVvAaZz])([^MmLlCcQqSsTtHhVvAaZz]*)/g;
    let m, cx = 0, cy = 0, sx = 0, sy = 0;
    const P = (x, y) => { const q = fn(x, y); return f1(q[0]) + ' ' + f1(q[1]); };
    while ((m = re.exec(d))) {
      const c = m[1], up = c.toUpperCase(), rel = c !== up, n = (m[2].match(NUM) || []).map(Number);
      if (up === 'Z') { out.push('Z'); cx = sx; cy = sy; continue; }
      if (up === 'H' || up === 'V') {
        for (const v of n) { if (up === 'H') cx = rel ? cx + v : v; else cy = rel ? cy + v : v; out.push('L' + P(cx, cy)); }
        continue;
      }
      if (up === 'A') {
        for (let i = 0; i + 7 <= n.length; i += 7) { let x = n[i + 5], y = n[i + 6]; if (rel) { x += cx; y += cy; } cx = x; cy = y; out.push('L' + P(x, y)); }
        continue;
      }
      const size = { M: 2, L: 2, T: 2, C: 6, S: 4, Q: 4 }[up];
      for (let i = 0; i + size <= n.length; i += size) {
        const pts = [];
        for (let k = 0; k < size; k += 2) { let x = n[i + k], y = n[i + k + 1]; if (rel) { x += cx; y += cy; } pts.push([x, y]); }
        out.push((up === 'M' && i > 0 ? 'L' : up) + pts.map(q => P(q[0], q[1])).join(' '));
        cx = pts[pts.length - 1][0]; cy = pts[pts.length - 1][1];
        if (up === 'M' && i === 0) { sx = cx; sy = cy; }
      }
    }
    return out.join(' ');
  }
  function localScale(fn, x, y) {
    const a = fn(x - 2, y), b = fn(x + 2, y), c = fn(x, y - 2), d = fn(x, y + 2);
    return [Math.hypot(b[0] - a[0], b[1] - a[1]) / 4, Math.hypot(d[0] - c[0], d[1] - c[1]) / 4];
  }
  function mapSVG(svg, fn) {
    return svg.replace(/<(path|circle|ellipse|rect)\b([^>]*?)\s*(\/?)>/g, (all, tag, attrs, sc) => {
      const a0 = attrs, F = (x, y) => fn(x, y, a0);
      const get = k => { const r = new RegExp(`\\s${k}="([^"]*)"`).exec(attrs); return r ? r[1] : null; };
      const set = (k, v) => { const r = new RegExp(`(\\s${k}=")[^"]*"`); attrs = r.test(attrs) ? attrs.replace(r, `$1${v}"`) : attrs + ` ${k}="${v}"`; };
      if (tag === 'path') { const d = get('d'); if (d) set('d', mapPathD(d, F)); }
      else if (tag === 'circle' || tag === 'ellipse') {
        const x = +get('cx') || 0, y = +get('cy') || 0, q = F(x, y), k = localScale(F, x, y);
        set('cx', f1(q[0])); set('cy', f1(q[1]));
        if (tag === 'circle') set('r', f1((+get('r') || 0) * (k[0] + k[1]) / 2));
        else { set('rx', f1((+get('rx') || 0) * k[0])); set('ry', f1((+get('ry') || 0) * k[1])); }
      } else {
        const x = +get('x') || 0, y = +get('y') || 0, w = +get('width'), h = +get('height');
        if (!w || !h) return all;
        const c = [F(x, y), F(x + w, y), F(x, y + h), F(x + w, y + h)];
        const x0 = Math.min(...c.map(q => q[0])), x1 = Math.max(...c.map(q => q[0])), y0 = Math.min(...c.map(q => q[1])), y1 = Math.max(...c.map(q => q[1]));
        set('x', f1(x0)); set('y', f1(y0)); set('width', f1(x1 - x0)); set('height', f1(y1 - y0));
        const rx = get('rx'); if (rx) { const k = localScale(F, x + w / 2, y + h / 2); set('rx', f1(+rx * (k[0] + k[1]) / 2)); }
      }
      return `<${tag}${attrs}${sc ? '/' : ''}>`;
    });
  }
  // turn both()'s mirrored groups into explicit right-side geometry, so non-symmetric maps work
  function flattenMirror(svg) {
    const open = `<g transform="${MIRROR}">`;
    let i;
    while ((i = svg.indexOf(open)) !== -1) {
      const re = /<g\b[^>]*>|<\/g>/g;
      re.lastIndex = i;
      let depth = 0, end = -1, m;
      while ((m = re.exec(svg))) { if (m[0] === '</g>') { if (--depth === 0) { end = m.index; break; } } else depth++; }
      if (end < 0) break;
      const inner = flattenMirror(svg.slice(i + open.length, end));
      svg = svg.slice(0, i) + mapSVG(inner, (x, y) => [W - x, y]) + svg.slice(end + 4);
    }
    return svg;
  }
  const toCanon = svg => mapSVG(flattenMirror(svg), D2C);
  // head art (design space: skull top 58, chin 248) → crown 46, chin 161, a slightly narrower oval
  const HEAD_SX = .57, HEAD_SY = 115 / 190, HEAD_TX = 200 - 200 * HEAD_SX, HEAD_TY = 46 - 58 * HEAD_SY;
  const HEAD_T = `translate(${f1(HEAD_TX)} ${HEAD_TY.toFixed(3)}) scale(${HEAD_SX} ${HEAD_SY.toFixed(5)})`;

  /* ---------- hands and feet, drawn straight in canonical space (left side; both() mirrors) ----------
     A relaxed hand seen from the front: fingers together and gently curled, the thumb a separate digit
     at the side. Points are (u across, v down the hand) from the wrist, then turned to follow the arm. */
  const HAND_O = [74, 516], HAND_A = 7 * Math.PI / 180;
  const handPt = (u, v) => [HAND_O[0] + u * Math.cos(HAND_A) - v * Math.sin(HAND_A), HAND_O[1] + u * Math.sin(HAND_A) + v * Math.cos(HAND_A)];
  const HP = pts => pts.map(p => handPt(p[0], p[1]));
  // outline: pinky side down, round the fingertips, up the thumb side
  // proportions: hand ≈ ¾ of the head's height, fingers ≈ 45% of the hand (knuckles near v 48),
  // middle finger longest, index and ring nearly level, pinky ending near the ring finger's last joint,
  // thumb tip level with the base of the index finger. Fingertips reach mid-thigh.
  const HAND_SIL = [[-11.3, -4], [-11.2, 4], [-11.6, 16], [-12.3, 28], [-12.3, 40], [-11.7, 50], [-10.9, 58], [-10.2, 64.5],
    [-9.5, 69.4], [-8.2, 71.9], [-6.6, 71.3], [-6.1, 70.2], [-5.5, 73.6], [-4.6, 79], [-3.2, 81.4], [-1.6, 80.6], [-1.1, 79.4],
    [-.7, 82.6], [.6, 85.6], [2.2, 86.4], [3.8, 85.2], [4.6, 81.2], [5, 78.6], [5.8, 80.2], [7.4, 81], [9.1, 79.4], [10, 75],
    [10.6, 66], [10.8, 58], [11.1, 50], [11.3, 44.4], [12.4, 50], [13.8, 55.4], [15.6, 57.6], [17.5, 55.4], [18.3, 47],
    [17.6, 35], [15, 23], [12.8, 12], [11.3, 4], [11.3, -4]];
  const ARM_END_O = ARM_OC.at(-1), ARM_END_I = ARM_IC.at(-1), ARM_PREV_O = ARM_OC.at(-2), ARM_PREV_I = ARM_IC.at(-2);
  const HAND_PTS = [ARM_END_O, ...HP(HAND_SIL.slice(2, -2)), ARM_END_I];
  const HAND_EDGE = M(ARM_END_O) + cr(HAND_PTS, ARM_PREV_O, ARM_PREV_I);
  const HAND_D = M(ARM_PREV_O) + L(ARM_END_O) + cr(HAND_PTS, ARM_PREV_O, ARM_PREV_I) + L(ARM_PREV_I) + ' Z';
  const crOpen = pts => { const p = HP(pts); return M(p[0]) + cr(p); };
  // the thumb parting from the hand, then the lines between the fingers, running from each notch up to the webbing
  const HAND_DETAIL = crOpen([[11.3, 44.4], [11.6, 38.5], [12.6, 33]]) + ' ' +
    crOpen([[-6.1, 70.2], [-6.6, 61], [-6.8, 52.5]]) + ' ' + crOpen([[-1.1, 79.4], [-1.4, 67], [-1.5, 54]]) + ' ' + crOpen([[5, 78.6], [4.9, 66.5], [4.6, 55]]);
  // A front-view foot standing flat on the floor: short below the ankle, the forefoot spreading and
  // turning out a little, toes resting on the ground (big toe on the inside). Starts at the body's
  // ankle corners (157,880) and (187,880) so the outline runs on without a step.
  const FOOT_SIDE_O = [[157, 880], [156.8, 886], [156, 893], [154.6, 903], [152.8, 914], [151.2, 924], [150.4, 932.4]];
  const FOOT_SIDE_I = [[191.6, 939.6], [192.4, 931], [191.8, 920], [190.4, 909], [189, 898], [187.9, 888], [187, 880]];
  const TOES = [[150.4, 156.8, 938.4], [156.8, 163.2, 941.6], [163.2, 170, 943.8], [170, 177.4, 945.4], [177.4, 191.6, 947]];
  const TOE_NOTCH = [932.4, 936, 938.6, 940.4, 941.2, 939.6];
  const FLOOR_Y = 947;
  const toesD = () => TOES.map(([a, b, tip], i) => {
    const n0 = TOE_NOTCH[i], n1 = TOE_NOTCH[i + 1], c = (8 * tip - n0 - n1) / 6;   // cubic peaks at tip
    return ` C${f1(a + (b - a) * .02)} ${f1(c)} ${f1(b - (b - a) * (i === 4 ? .02 : .02))} ${f1(c)} ${f1(b)} ${f1(n1)}`;
  }).join('');
  const LEG_PREV_O = [155.1, 870], LEG_PREV_I = [187, 870];   // the legs' lines just above the ankle
  const FOOT_EDGE = M(FOOT_SIDE_O[0]) + cr(FOOT_SIDE_O, LEG_PREV_O) + toesD() + cr(FOOT_SIDE_I, null, LEG_PREV_I);
  const FOOT_D = M([157.6, 878.3]) + L(FOOT_SIDE_O[0]) + cr(FOOT_SIDE_O, LEG_PREV_O) + toesD() + cr(FOOT_SIDE_I, null, LEG_PREV_I) + L([186.4, 878.3]) + ' Z';
  const FOOT_DETAIL = TOES.slice(0, 4).map(([, b], i) => `M${f1(b)} ${f1(TOE_NOTCH[i + 1])} L${f1(b - .3)} ${f1(TOE_NOTCH[i + 1] - 3.2)}`).join(' ');

  // garments are clipped around the arms down from the bust; the hand part follows the drawn hand
  // the arm and hand outline pushed out by pad (arm) and hp (hand)
  function armCut(pad, hp) {
    const band = p => p[1] >= 305 && p[1] < 519;
    const up = ARM_OC.filter(band).map(p => [p[0] - pad, p[1]]), down = ARM_IC.filter(band).reverse().map(p => [p[0] + pad, p[1]]);
    const hand = HAND_PTS.map((p, i) => {
      const a = HAND_PTS[Math.max(0, i - 1)], b = HAND_PTS[Math.min(HAND_PTS.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      return [p[0] - ty / l * hp, p[1] + tx / l * hp];
    });
    return [...up, ...hand, ...down];
  }
  const ARM_EX_PC = armCut(1.6, 1.2);
  function armExPath(fn) {
    const l = fn ? ARM_EX_PC.map(p => fn(p[0], p[1])) : ARM_EX_PC, r = fn ? mir(ARM_EX_PC).map(p => fn(p[0], p[1])) : mir(ARM_EX_PC);
    return M(l[0]) + cr(l) + ' Z ' + M(r[0]) + cr(r) + ' Z';
  }

  /* ---------- palettes ---------- */
  const SKIN = ['#fde4d3', '#f7cfb5', '#ebb894', '#d9a079', '#c08560', '#9e6745', '#7a4b31', '#573421'];
  const HAIR_COLORS = [['Black', '#1c1418'], ['Espresso', '#3b2219'], ['Chestnut', '#6b3a22'], ['Auburn', '#9a3b1e'], ['Copper', '#b4582b'], ['Honey', '#c98d4a'], ['Blonde', '#e8c77a'], ['Platinum', '#efe6d2'], ['Bubblegum', '#ff8cc6'], ['Lilac', '#b79cf0'], ['Electric Blue', '#3d6bff'], ['Hot Pink', '#ff4fae'], ['Cherry Red', '#c21f3a'], ['Rose Gold', '#e8a3a0'], ['Strawberry Blonde', '#e8a46a'], ['Mint', '#9fe8cf'], ['Silver', '#c9ccd6'], ['Violet', '#7a3fd0'], ['Teal', '#1f9a95']];
  const EYE_COLORS = [['Brown', '#6b4426'], ['Hazel', '#8a6a2c'], ['Green', '#3f8a4f'], ['Blue', '#3d7fd6'], ['Gray', '#7b8794'], ['Violet', '#8a4fd6'], ['Amber', '#b8741e'], ['Teal', '#1f9a95'], ['Ice', '#9fd0ec'], ['Pink', '#e05aa6'], ['Dark Brown', '#3b2219']];
  const BASE_COLORS = [['Lilac', '#f1e4ff'], ['White', '#ffffff'], ['Blush', '#ffd3e8'], ['Black', '#231628'], ['Sky', '#cfe7ff']];
  // the drawn scenes first (src/scenes.js), then the patterned walls
  const ROOMS = [
    ...SCENES.LIST,
    { id: 'pink', name: 'Pink Room', wall: '#ffc6e4', rug: 'url(#pat-zebra)' },
    { id: 'leopard', name: 'Leopard', wall: 'url(#pat-cheetah-room)', thumb: 'url(#pat-cheetah)', rug: '#ff7fc3' },
    { id: 'stars', name: 'Starry', wall: 'url(#pat-stars)', rug: '#fff7fb' },
    { id: 'mint', name: 'Mint Check', wall: 'url(#pat-check)', rug: '#c9a6ff' },
    { id: 'zebra', name: 'Zebra', wall: 'url(#pat-zebra-room)', thumb: 'url(#pat-zebra)', glow: .3, rug: '#ff4fae' },
    { id: 'hearts', name: 'Hearts', wall: 'url(#pat-hearts)', rug: '#ffffff' },
    { id: 'gingham', name: 'Gingham', wall: 'url(#pat-gingham)', rug: '#7fc4ff' },
    { id: 'plaid', name: 'Lilac Plaid', wall: 'url(#pat-plaid-l)', rug: '#fff27a' },
    { id: 'polka', name: 'Mint Dots', wall: 'url(#pat-polka-m)', rug: '#ff8cc6' },
    { id: 'strawb', name: 'Strawberry', wall: 'url(#pat-strawb)', rug: '#a8ecd1' },
    { id: 'candy', name: 'Candy Stripe', wall: 'url(#pat-candy)', rug: '#c9a6ff' },
    { id: 'floral', name: 'Flower Garden', wall: 'url(#pat-floral)', rug: '#a8ecd1' },
    { id: 'sunset', name: 'Sunset', wall: 'url(#sunset)', rug: '#ff8cc6' },
    { id: 'chrome', name: 'Chrome', wall: 'url(#silver)', rug: '#231a27' },
    { id: 'blackvelvet', name: 'Black Velvet', wall: 'url(#velvet-black)', thumb: 'url(#velvet-black-s)', glow: 0, rug: '#ff8cc6' },
    { id: 'cow', name: 'Cow Print', wall: 'url(#pat-cow-room)', thumb: 'url(#pat-cow)', glow: .3, rug: '#ffc6e4' },
  ];

  /* ---------- seeded random for patterns ---------- */
  function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

  /* ---------- defs: gradients, patterns, filters ---------- */
  function leoTile(size, bg, ring, fill, seed) {
    const r = rng(seed); let s = `<rect width="${size}" height="${size}" fill="${bg}"/>`;
    const spots = [];
    for (let i = 0; i < 9; i++) spots.push([r() * size, r() * size, 5 + r() * 4]);
    for (const [x0, y0, rad] of spots) {
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        const x = x0 + dx, y = y0 + dy;
        if (x < -14 || y < -14 || x > size + 14 || y > size + 14) continue;
        s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rad)}" ry="${f1(rad * .8)}" fill="${fill}"/>`;
        let d = '';
        const n = 3 + ((x0 * 7 | 0) % 2);
        for (let k = 0; k < n; k++) {
          const a0 = (k / n) * Math.PI * 2 + x0, a1 = a0 + (Math.PI * 2 / n) * .62;
          const R = rad + 1.5;
          d += `M${f1(x + Math.cos(a0) * R)} ${f1(y + Math.sin(a0) * R * .8)} A${f1(R)} ${f1(R * .8)} 0 0 1 ${f1(x + Math.cos(a1) * R)} ${f1(y + Math.sin(a1) * R * .8)} `;
        }
        s += `<path d="${d}" stroke="${ring}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
      }
    }
    for (let i = 0; i < 6; i++) s += `<circle cx="${f1(r() * size)}" cy="${f1(r() * size)}" r="${f1(1.4 + r() * 1.6)}" fill="${ring}"/>`;
    return s;
  }
  function starPath(cx, cy, R, r, n = 5, rot = -90) {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const rad = i % 2 ? r : R, a = (rot + i * 180 / n) * Math.PI / 180;
      d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rad) + ' ' + f1(cy + Math.sin(a) * rad) + ' ';
    }
    return d + 'Z';
  }
  function heartPath(cx, cy, s) {
    return `M${f1(cx)} ${f1(cy + s * .9)} C${f1(cx - s * 1.4)} ${f1(cy)} ${f1(cx - s * .9)} ${f1(cy - s * 1.1)} ${f1(cx)} ${f1(cy - s * .4)} C${f1(cx + s * .9)} ${f1(cy - s * 1.1)} ${f1(cx + s * 1.4)} ${f1(cy)} ${f1(cx)} ${f1(cy + s * .9)} Z`;
  }
  function plaid(id, bg, dark, light, thin) {
    return `<pattern id="${id}" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="${bg}"/>` +
      `<rect width="36" height="9" fill="${dark}" opacity=".5"/><rect width="9" height="36" fill="${dark}" opacity=".5"/>` +
      `<rect y="20" width="36" height="2.2" fill="${light}" opacity=".7"/><rect x="20" width="2.2" height="36" fill="${light}" opacity=".7"/>` +
      `<rect y="29" width="36" height="1.4" fill="${thin}" opacity=".9"/><rect x="29" width="1.4" height="36" fill="${thin}" opacity=".9"/></pattern>`;
  }
  function polka(id, bg, dot, size = 14) {
    const r = size * .17;
    return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${bg}"/><circle cx="${size / 4}" cy="${size / 4}" r="${f1(r)}" fill="${dot}"/><circle cx="${size * .75}" cy="${size * .75}" r="${f1(r)}" fill="${dot}"/></pattern>`;
  }
  function stripes(id, bg, fg, size, band, rot = 0) {
    return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"${rot ? ` patternTransform="rotate(${rot})"` : ''}><rect width="${size}" height="${size}" fill="${bg}"/><rect width="${size}" height="${band}" fill="${fg}"/></pattern>`;
  }
  function gingham(id, c) {
    return `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="16" fill="${c}" opacity=".45"/><rect width="16" height="8" fill="${c}" opacity=".45"/></pattern>`;
  }
  function flower(x, y, r, c) {
    let s = '';
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; s += `<circle cx="${f1(x + Math.cos(a) * r * .6)}" cy="${f1(y + Math.sin(a) * r * .6)}" r="${f1(r * .45)}" fill="${c}"/>`; }
    return s + `<circle cx="${x}" cy="${y}" r="${f1(r * .32)}" fill="#ffd84a"/>`;
  }
  function berry(x, y) {
    return `<path d="M${x - 5} ${y - 2} Q${x} ${y - 5} ${x + 5} ${y - 2} Q${x + 5} ${y + 5} ${x} ${y + 8} Q${x - 5} ${y + 5} ${x - 5} ${y - 2} Z" fill="#e0263f"/>` +
      `<path d="M${x - 4} ${y - 3} L${x} ${y - 1} L${x + 4} ${y - 3} L${x} ${y - 6} Z" fill="#3fae5a"/>` +
      `<circle cx="${x - 2}" cy="${y + 1}" r=".6" fill="#ffe9a0"/><circle cx="${x + 2}" cy="${y + 2}" r=".6" fill="#ffe9a0"/><circle cx="${x}" cy="${y + 4.5}" r=".6" fill="#ffe9a0"/>`;
  }
  function fur(id, bg, hi, lo) {
    return `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${bg}"/><path d="M2 3 l2 -3 M8 6 l2 -3 M4 10 l2 -3 M10 12 l2 -3" stroke="${hi}" stroke-width="1.6" stroke-linecap="round" opacity=".75"/><path d="M6 2 l-1 -2 M1 8 l-1 -2" stroke="${lo}" stroke-width="1.4" stroke-linecap="round"/></pattern>`;
  }
  function velour(id, bg, hi, lo) {
    return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${bg}"/><circle cx="3" cy="3" r="2.6" fill="${hi}" opacity=".6"/><circle cx="8" cy="8" r="2.2" fill="${lo}" opacity=".5"/></pattern>`;
  }
  // a quilted puffer channel: shaded tube, seam at the bottom
  function puffPat(k, stops, seam) {
    return `<linearGradient id="puff-ch-${k}" x1="0" y1="0" x2="0" y2="1">${stops.map((c, i) => `<stop offset="${[0, .2, .5, .84, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>` +
      `<pattern id="pat-puff-${k}" width="40" height="23" patternUnits="userSpaceOnUse" y="6"><rect width="40" height="23" fill="url(#puff-ch-${k})"/><path d="M0 22.6 H40" stroke="${seam}" stroke-width="1.1" opacity=".75"/></pattern>`;
  }
  function suede(id, bg, hi, lo) {
    return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="${bg}"/><circle cx="2" cy="3" r=".9" fill="${hi}" opacity=".8"/><circle cx="7" cy="7.5" r="1" fill="${lo}" opacity=".7"/><circle cx="6.5" cy="2" r=".6" fill="${hi}" opacity=".6"/><circle cx="2.5" cy="8" r=".6" fill="${lo}" opacity=".6"/></pattern>`;
  }
  // embossed croc: rounded scales in rows
  function croc(id, bg, ln) {
    return `<pattern id="${id}" width="12" height="9" patternUnits="userSpaceOnUse"><rect width="12" height="9" fill="${bg}"/><rect x=".7" y=".7" width="10.6" height="7.6" rx="3" fill="none" stroke="${ln}" stroke-width=".8"/><rect x="2.5" y="2" width="4" height="2" rx="1" fill="#fff" opacity=".25"/></pattern>`;
  }
  function grad(id, stops, x2 = 1, y2 = 1) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
      stops.map((c, i) => `<stop offset="${f1(i / (stops.length - 1) * 100)}%" stop-color="${c}"/>`).join('') + '</linearGradient>';
  }
  function starsTile() {
    let s = '<rect width="90" height="90" fill="#d7c4ff"/>';
    const r = rng(5);
    for (let i = 0; i < 6; i++) {
      const x = r() * 90, y = r() * 90, R = 3 + r() * 6;
      s += `<path d="${starPath(x, y, R, R * .45)}" fill="${i % 2 ? '#fff6b8' : '#ffffff'}" opacity=".85"/>`;
    }
    return s;
  }

  const DEFS = `
  <linearGradient id="vol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#240830" stop-opacity=".26"/><stop offset=".24" stop-color="#240830" stop-opacity="0"/><stop offset=".76" stop-color="#240830" stop-opacity="0"/><stop offset="1" stop-color="#240830" stop-opacity=".26"/></linearGradient>
  <linearGradient id="volL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#240830" stop-opacity=".24"/><stop offset=".3" stop-color="#240830" stop-opacity="0"/></linearGradient>
  <linearGradient id="volR" x1="0" y1="0" x2="1" y2="0"><stop offset=".7" stop-color="#240830" stop-opacity="0"/><stop offset="1" stop-color="#240830" stop-opacity=".24"/></linearGradient>
  <linearGradient id="fadeY" gradientUnits="userSpaceOnUse" x1="0" y1="214" x2="0" y2="300"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <mask id="volfade" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1600" height="2400"><rect x="-600" y="-600" width="1600" height="2400" fill="url(#fadeY)"/></mask>
  <linearGradient id="neckSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1d3f" stop-opacity=".26"/><stop offset=".55" stop-color="#3a1d3f" stop-opacity=".08"/><stop offset="1" stop-color="#3a1d3f" stop-opacity="0"/></linearGradient>
  <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="iris" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <radialGradient id="pearl" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2e9e6"/><stop offset="1" stop-color="#c9bbb6"/></radialGradient>
  ${grad('satin-c', ['#efd6b8', '#fff4e6', '#dcbc98', '#fbe6cd', '#e3c5a2'])}
  ${grad('satin-l', ['#c4a9f0', '#f1e7ff', '#b195e6', '#e6d8ff', '#bea2ee'])}
  ${grad('satin-b', ['#221824', '#5b4a60', '#1b121d', '#463a4a', '#201722'])}
  ${grad('silver', ['#c3c9d4', '#ffffff', '#9aa3b2', '#eef1f6', '#b5bcc8'])}
  ${grad('gold', ['#fbe38a', '#c99a2e', '#ffeaa0', '#b88a24'])}
  ${grad('irid', ['#ff9de2', '#9ee7ff', '#c3a6ff', '#fff3a6'], 1, 0)}
  ${grad('lilac-puff', ['#e2d2ff', '#b99af0', '#efe6ff', '#a888e6'], 0, 1)}
  <linearGradient id="puff-ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ab8ce2"/><stop offset=".2" stop-color="#c8aef4"/><stop offset=".5" stop-color="#ebe2ff"/><stop offset=".84" stop-color="#c4a9f2"/><stop offset="1" stop-color="#a586df"/></linearGradient>
  <pattern id="pat-puff" width="40" height="23" patternUnits="userSpaceOnUse" y="6"><rect width="40" height="23" fill="url(#puff-ch)"/><path d="M0 22.6 H40" stroke="#7a5cc0" stroke-width="1.1" opacity=".75"/></pattern>
  <clipPath id="eyeclip"><path d="${EYE_D}"/></clipPath>
  <clipPath id="noarms" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-600 -600 H1000 V1600 H-600 Z ${armExPath()}"/></clipPath>
  <filter id="inkblack" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter>
  <clipPath id="capclip" clipPathUnits="userSpaceOnUse"><path d="${CAP_D}"/></clipPath>
  <clipPath id="headclip" clipPathUnits="userSpaceOnUse"><path d="${HEAD_D}" transform="${HEAD_T}"/></clipPath>
  <clipPath id="hairtop" clipPathUnits="userSpaceOnUse"><rect x="-600" y="-600" width="1600" height="${(600 + HEAD_TY + 110 * HEAD_SY).toFixed(1)}"/></clipPath>
  <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4.5"/></filter>
  <filter id="rim" x="-40%" y="-10%" width="180%" height="120%"><feGaussianBlur stdDeviation="3.2"/></filter>
  <filter id="rimS" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="1.8"/></filter>
  <clipPath id="faceclip" clipPathUnits="userSpaceOnUse"><path d="${HEAD_D}"/></clipPath>
  <pattern id="pat-leo" width="64" height="64" patternUnits="userSpaceOnUse">${leoTile(64, '#e2b06c', '#2d190f', '#b8702e', 7)}</pattern>
  ${typeof CHEETAH === 'object'
    ? `<pattern id="pat-cheetah" patternUnits="userSpaceOnUse" width="230" height="230" viewBox="${CHEETAH.vb}">${CHEETAH.body}</pattern>`
    : '<pattern id="pat-cheetah" href="#pat-leo" xlink:href="#pat-leo"/>'}
  <pattern id="pat-cheetah-room" href="#pat-cheetah" xlink:href="#pat-cheetah" width="600" height="600"/>
  <pattern id="pat-zebra" width="88" height="88" patternUnits="userSpaceOnUse" viewBox="0 0 240 240"><rect x="-2" y="-2" width="244" height="244" fill="#fbf7f2"/><path d="${PRINTS.zebra}" fill="#1b1418"/></pattern>
  <pattern id="pat-zebra-room" href="#pat-zebra" xlink:href="#pat-zebra" width="360" height="360"/>
  ${SCENES.DEFS}
  ${stripes('pat-cane', '#ffffff', '#d1213a', 22, 11, 45)}
  ${grad('pat-velvet-r', ['#a3122b', '#c62a45', '#8c0d24', '#b51d38', '#7d0a1f'])}
  ${grad('pat-velvet-g', ['#1f5a40', '#37805d', '#174833', '#2a6b4c', '#123b29'])}
  <pattern id="pat-sequin-m" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#11143a"/><circle cx="2" cy="2" r="2.1" fill="#2a3278"/><circle cx="6" cy="6" r="2.1" fill="#1d2458"/><circle cx="1.4" cy="1.4" r=".7" fill="#b9c4ff"/></pattern>
  ${plaid('pat-plaid-y', '#f3c42f', '#2b2118', '#ffffff', '#b8312f')}
  ${plaid('pat-plaid-r', '#b3202e', '#1d1a2e', '#f4d35e', '#2f6b4a')}
  ${plaid('pat-plaid-p', '#ffb3d6', '#b0418a', '#ffffff', '#7b4fd0')}
  <pattern id="pat-denim" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#7299cc"/><path d="M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5" stroke="#b4cbea" stroke-width="1.1" opacity=".6"/></pattern>
  <pattern id="pat-denim-lw" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#a9bdd3"/><path d="M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5" stroke="#dde7f2" stroke-width="1.1" opacity=".7"/></pattern>
  <pattern id="pat-crinkle-c" width="9" height="22" patternUnits="userSpaceOnUse"><rect width="9" height="22" fill="#f7f0de"/><path d="M2 0 Q4 5.5 2 11 Q0 16.5 2 22 M6.5 0 Q8.5 5.5 6.5 11 Q4.5 16.5 6.5 22" stroke="#e3d6b8" stroke-width=".9" fill="none"/></pattern>
  <pattern id="pat-crinkle-p" width="9" height="22" patternUnits="userSpaceOnUse"><rect width="9" height="22" fill="#ffe3e8"/><path d="M2 0 Q4 5.5 2 11 Q0 16.5 2 22 M6.5 0 Q8.5 5.5 6.5 11 Q4.5 16.5 6.5 22" stroke="#f3c4cd" stroke-width=".9" fill="none"/></pattern>
  <pattern id="pat-lace-c" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fcf8ee"/><circle cx="2" cy="2" r="1.2" fill="none" stroke="#cbb88e" stroke-width=".7"/><circle cx="6" cy="6" r="1.2" fill="none" stroke="#cbb88e" stroke-width=".7"/><path d="M0 4 Q2 2.6 4 4 Q6 5.4 8 4" stroke="#d8c8a2" stroke-width=".6" fill="none"/></pattern>
  <pattern id="pat-lace-p" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fff3f5"/><circle cx="2" cy="2" r="1.2" fill="none" stroke="#e2a5b3" stroke-width=".7"/><circle cx="6" cy="6" r="1.2" fill="none" stroke="#e2a5b3" stroke-width=".7"/><path d="M0 4 Q2 2.6 4 4 Q6 5.4 8 4" stroke="#ebbcc7" stroke-width=".6" fill="none"/></pattern>
  <pattern id="pat-felt" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#2b282d"/><circle cx="1.5" cy="2" r=".7" fill="#3e3a41"/><circle cx="5" cy="5.4" r=".8" fill="#201d21"/><circle cx="5.5" cy="1.2" r=".5" fill="#48444c"/></pattern>
  <pattern id="pat-denim-dk" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#2f4d7e"/><path d="M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5" stroke="#5f7fb4" stroke-width="1.1" opacity=".6"/></pattern>
  <pattern id="pat-gingham" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="16" fill="#ff8cc6" opacity=".45"/><rect width="16" height="8" fill="#ff8cc6" opacity=".45"/></pattern>
  <pattern id="pat-stripe" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#ffffff"/><rect width="16" height="8" fill="#ff4fae"/></pattern>
  <pattern id="pat-argyle" width="28" height="36" patternUnits="userSpaceOnUse"><rect width="28" height="36" fill="#7a2235"/><path d="M14 0 L28 18 L14 36 L0 18 Z" fill="#a8344a"/><path d="M0 0 L28 36 M28 0 L0 36" stroke="#f4d35e" stroke-width="1" opacity=".8"/></pattern>
  <pattern id="pat-fur" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#ffb3da"/><path d="M2 3 l2 -3 M8 6 l2 -3 M4 10 l2 -3 M10 12 l2 -3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M6 2 l-1 -2 M1 8 l-1 -2" stroke="#e57ab6" stroke-width="1.4" stroke-linecap="round"/></pattern>
  <pattern id="pat-fur-tan" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#d8b48a"/><path d="M2 3 l2 -3 M8 6 l2 -3 M4 10 l2 -3 M10 12 l2 -3" stroke="#f3e0c6" stroke-width="1.6" stroke-linecap="round" opacity=".8"/><path d="M6 2 l-1 -2 M1 8 l-1 -2" stroke="#a9845e" stroke-width="1.4" stroke-linecap="round"/></pattern>
  <pattern id="pat-velour" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#ff7ec2"/><circle cx="3" cy="3" r="2.6" fill="#ff9dd1" opacity=".6"/><circle cx="8" cy="8" r="2.2" fill="#f065ae" opacity=".5"/></pattern>
  <pattern id="pat-stars" width="90" height="90" patternUnits="userSpaceOnUse">${starsTile()}</pattern>
  <pattern id="pat-check" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cdf6e6"/><rect width="20" height="20" fill="#a9ecd4"/><rect x="20" y="20" width="20" height="20" fill="#a9ecd4"/></pattern>
  ${grad('satin-r', ['#b5122e', '#f26a7e', '#9a0f27', '#e0465c', '#a8122c'])}
  ${grad('satin-p', ['#ff9cc9', '#ffe3f0', '#f27bb4', '#ffd0e6', '#f58cbf'])}
  ${grad('satin-e', ['#11684a', '#4fc497', '#0d5a3f', '#3aa97f', '#0f6146'])}
  ${grad('satin-s', ['#8fc4f2', '#e6f4ff', '#79b2e6', '#cfe8ff', '#86bdee'])}
  <radialGradient id="pearl-p" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#fff4f9"/><stop offset=".6" stop-color="#ffc9e0"/><stop offset="1" stop-color="#d98cad"/></radialGradient>
  <radialGradient id="pearl-k" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#8a8292"/><stop offset=".55" stop-color="#2e2833"/><stop offset="1" stop-color="#141016"/></radialGradient>
  <linearGradient id="sunset" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3d6"/><stop offset=".55" stop-color="#ffc59a"/><stop offset="1" stop-color="#fff0a6"/></linearGradient>
  ${polka('pat-polka-r', '#e0263f', '#fff')}
  ${polka('pat-polka-p', '#ff9ccf', '#fff')}
  ${polka('pat-polka-k', '#231a27', '#fff')}
  ${polka('pat-polka-m', '#bff0dc', '#fff', 26)}
  ${stripes('pat-breton', '#ffffff', '#253a7a', 12, 4)}
  ${stripes('pat-stripe-bw', '#ffffff', '#1d1520', 16, 8)}
  ${stripes('pat-candy', '#ffffff', '#ff8cc6', 40, 20, 45)}
  ${stripes('pat-pinstripe', '#2f3038', '#b9bac6', 8, 1, 90)}
  <pattern id="pat-tiedye" width="150" height="150" x="-25" y="-45" patternUnits="userSpaceOnUse"><rect width="150" height="150" fill="#ffc6e3"/>${[[75, 75, 8], [0, 0, 3], [150, 0, 3], [0, 150, 3], [150, 150, 3]].map(([x, y, n]) => Array.from({ length: n }, (_, k) => `<circle cx="${x}" cy="${y}" r="${(n - k) * 9.5}" fill="${['#ffc6e3', '#d4bdff', '#a8e4ff', '#fff2a8'][(n - k) % 4]}"/>`).join('')).join('')}<path d="${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + .3; return `M${f1(75 + 8 * Math.cos(a))} ${f1(75 + 8 * Math.sin(a))} Q${f1(75 + 40 * Math.cos(a + .35))} ${f1(75 + 40 * Math.sin(a + .35))} ${f1(75 + 76 * Math.cos(a + .2))} ${f1(75 + 76 * Math.sin(a + .2))}`; }).join(' ')}" stroke="#fff" stroke-width="3" fill="none" opacity=".35"/></pattern>
  ${suede('pat-suede-tan', '#b98552', '#cfa070', '#9e6c40')}
  ${suede('pat-suede-choc', '#6b4226', '#82553a', '#56331c')}
  <pattern id="pat-mesh" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0 L4 4 M4 0 L0 4" stroke="#1b1220" stroke-width=".6"/></pattern>
  <pattern id="pat-python" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="#efe4ca"/><path d="M3 5 C9 1 16 4 15 10 C14 16 6 15 3 5 Z M21 20 C27 16 34 19 33 26 C32 32 23 31 21 20 Z M24 2 C28 1 31 4 29 7 C27 9 23 6 24 2 Z M4 25 C8 23 12 27 9 31 C6 33 2 29 4 25 Z" fill="#c4ab78" stroke="#6b5a3e" stroke-width="1.1"/><path d="${(() => { let d = ''; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = i * 6 + 3, y = j * 6 + 3; d += `M${x} ${y - 3} L${x + 3} ${y} L${x} ${y + 3} L${x - 3} ${y} Z `; } return d; })()}" fill="none" stroke="#8a7350" stroke-width=".45" opacity=".75"/></pattern>
  ${croc('pat-croc-p', '#ff9ac9', '#d9669f')}
  <pattern id="pat-disco" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#eef1f6"/><rect x="4" width="4" height="4" fill="#a9b1bf"/><rect y="4" width="4" height="4" fill="#c7cdd8"/><rect x="4" y="4" width="4" height="4" fill="#f9fbff"/><path d="M0 0 H8 M0 4 H8 M0 0 V8 M4 0 V8" stroke="#7d8594" stroke-width=".4"/><circle cx="5.4" cy="5.2" r=".7" fill="#fff"/><circle cx="1.4" cy="1.2" r=".5" fill="#ffd6ee"/></pattern>
  <pattern id="pat-starlight" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#1e2252"/>${(() => { const r = rng(26); let t = ''; for (let i = 0; i < 15; i++) { const x = r() * 60, y = r() * 60; t += i % 3 ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(.5 + r() * .7)}" fill="#fff" opacity="${f1(.5 + r() * .5)}"/>` : `<path d="${starPath(x, y, 2.8, 1.1)}" fill="#ffe9a0"/>`; } return t; })()}</pattern>
  <pattern id="pat-ditsy" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#fbf3e4"/>${flower(5, 5, 3.2, '#6b8fd6')}${flower(15, 15, 2.8, '#e0566b')}<circle cx="14.5" cy="5" r=".9" fill="#7fae6a"/><circle cx="5" cy="14.5" r=".9" fill="#7fae6a"/></pattern>
  ${polka('pat-polka-choc', '#5a3522', '#f3e6d0', 18)}
  ${stripes('pat-rib-lime', '#b8f03a', '#a3db22', 5, 2, 90)}
  <pattern id="pat-teddy" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#d4a878"/><circle cx="2" cy="2" r="1.6" fill="none" stroke="#ecc99e" stroke-width="1"/><circle cx="6" cy="6" r="1.6" fill="none" stroke="#b98a5c" stroke-width="1"/><circle cx="6" cy="2" r=".8" fill="#ecc99e"/><circle cx="2" cy="6" r=".7" fill="#c4956a"/></pattern>
  <pattern id="pat-dots-k" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.3" fill="#1b1220"/><circle cx="7.5" cy="7.5" r="1.3" fill="#1b1220"/></pattern>
  <pattern id="pat-knit-p" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#ffbcd6"/><path d="M1.5 0 V6 M4.5 0 V6" stroke="#f7a1c4" stroke-width="1.3"/></pattern>
  <pattern id="pat-glitter-p" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#ff86c2"/><circle cx="1.5" cy="1.5" r=".9" fill="#ffd6ec"/><circle cx="4.4" cy="4" r=".8" fill="#fff"/><circle cx="4.6" cy="1.2" r=".6" fill="#e0559f"/><circle cx="1.6" cy="4.6" r=".6" fill="#ffb3da"/></pattern>
  ${puffPat('s', ['#7fb2e6', '#a9d0ff', '#eaf5ff', '#a9d0ff', '#7fb2e6'], '#4f86c0')}
  ${grad('rosegold', ['#e9b8a2', '#fff0e8', '#cf957d', '#f8dccf', '#dca490'])}
  ${grad('satin-butter', ['#f0d77e', '#fff6d0', '#e5c866', '#fbedb2', '#ecd179'])}
  ${grad('holo', ['#ffb3e6', '#b9f0ff', '#d7c2ff', '#fff6b8', '#ffc2e8', '#b5ffe0'])}
  ${grad('aurora', ['#ffc2dc', '#d9c4ff', '#b9ecff', '#c6ffe4'], 0, 1)}
  ${grad('mirror', ['#57c7ff', '#9b8cff', '#ff8fd0', '#ffb36b'])}
  <linearGradient id="dusk-v" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#8f74ff" stop-opacity="0"/><stop offset="1" stop-color="#a78bff" stop-opacity=".6"/></linearGradient>
  ${gingham('pat-gingham-b', '#6fa8ff')}
  ${gingham('pat-gingham-r', '#e0263f')}
  ${plaid('pat-plaid-g', '#2f6b4a', '#14301f', '#f4d35e', '#b3202e')}
  ${plaid('pat-plaid-l', '#d8c4ff', '#8a63d2', '#ffffff', '#ff8cc6')}
  <pattern id="pat-floral" width="34" height="34" patternUnits="userSpaceOnUse"><rect width="34" height="34" fill="#fff4f9"/>${flower(9, 9, 5, '#ff8cc6')}${flower(26, 24, 4.4, '#c3a6ff')}${flower(25, 4, 3, '#ffd84a')}${flower(6, 28, 3.4, '#7fc4ff')}</pattern>
  <pattern id="pat-floral-k" width="34" height="34" patternUnits="userSpaceOnUse"><rect width="34" height="34" fill="#231a27"/>${flower(9, 9, 5, '#ff8cc6')}${flower(26, 24, 4.4, '#fff4f9')}${flower(25, 4, 3, '#ffd84a')}${flower(6, 28, 3.4, '#c3a6ff')}</pattern>
  <pattern id="pat-strawb" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#ffd3e8"/>${berry(8, 9)}${berry(23, 23)}<circle cx="23" cy="7" r="1.3" fill="#fff"/><circle cx="7" cy="24" r="1.3" fill="#fff"/></pattern>
  <pattern id="pat-hearts" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#ffc6e4"/><path d="${heartPath(7, 8, 4.5)}" fill="#ff4fae"/><path d="${heartPath(21, 22, 4.5)}" fill="#fff"/></pattern>
  <pattern id="pat-camo" width="124" height="124" patternUnits="userSpaceOnUse" viewBox="0 0 240 240"><rect x="-2" y="-2" width="244" height="244" fill="#a39a6b"/>${['#5f6b3a', '#5b4630', '#23241c'].map((c, i) => `<path fill-rule="evenodd" d="${PRINTS.camo[i]}" fill="${c}"/>`).join('')}</pattern>
  <pattern id="pat-cow" width="116" height="116" patternUnits="userSpaceOnUse" viewBox="0 0 240 240"><rect x="-2" y="-2" width="244" height="244" fill="#fffdfa"/><path d="${PRINTS.cow}" fill="#1d1520"/></pattern>
  <pattern id="pat-cow-room" href="#pat-cow" xlink:href="#pat-cow" width="430" height="430"/>
  <pattern id="pat-sequin" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c77dff"/><circle cx="2" cy="2" r="2.2" fill="#f0d6ff"/><circle cx="6" cy="6" r="2.2" fill="#e2b6ff"/><circle cx="1.4" cy="1.4" r=".8" fill="#fff"/></pattern>
  <pattern id="pat-sequin-g" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c99a2e"/><circle cx="2" cy="2" r="2.2" fill="#ffe9a0"/><circle cx="6" cy="6" r="2.2" fill="#f0cc6a"/><circle cx="1.4" cy="1.4" r=".8" fill="#fff"/></pattern>
  <pattern id="pat-fishnet" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0 L7 7 M7 0 L0 7" stroke="#1b1220" stroke-width="1"/></pattern>
  <pattern id="pat-cord" width="5" height="10" patternUnits="userSpaceOnUse"><rect width="5" height="10" fill="#9a6a3e"/><rect width="2" height="10" fill="#b98653"/></pattern>
  <pattern id="pat-denim-w" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f6f4f0"/><path d="M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5" stroke="#d8d6e2" stroke-width="1.1" opacity=".8"/></pattern>
  ${fur('pat-fur-w', '#fbf6f2', '#ffffff', '#d8cfd6')}
  ${fur('pat-fur-l', '#d2bcff', '#f1e7ff', '#a888e6')}
  ${fur('pat-fur-k', '#2a2030', '#5a4d60', '#120c14')}
  ${velour('pat-velour-l', '#b99af0', '#d2bcff', '#a17fe0')}
  ${velour('pat-velour-k', '#2a2030', '#41354a', '#1b141f')}
  ${puffPat('k', ['#151016', '#2a2030', '#4a3f52', '#2a2030', '#151016'], '#6d6075')}
  ${puffPat('p', ['#e85ea6', '#ff8cc6', '#ffd0e6', '#ff8cc6', '#e85ea6'], '#b0417f')}
  <radialGradient id="gem-champ" cx=".42" cy=".4" r=".7"><stop offset="0" stop-color="#f8e0bc"/><stop offset=".45" stop-color="#d6a46c"/><stop offset=".8" stop-color="#a8733f"/><stop offset="1" stop-color="#7a4f2a"/></radialGradient>
  <radialGradient id="gem-white" cx=".42" cy=".4" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6eaf0"/><stop offset="1" stop-color="#aeb6c3"/></radialGradient>
  <radialGradient id="velvet-black" gradientUnits="userSpaceOnUse" cx="110" cy="200" r="1000"><stop offset="0" stop-color="#37313d"/><stop offset=".75" stop-color="#0d0b10"/></radialGradient>
  <radialGradient id="velvet-black-s" cx=".3" cy=".15" r=".95"><stop offset="0" stop-color="#4a4352"/><stop offset=".75" stop-color="#100d13"/></radialGradient>
  <radialGradient id="spot" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  `;

  /* ---------- garment helpers ---------- */
  function g(d, fill, o = {}) {
    const stroke = o.stroke || (String(fill).startsWith('url') ? INK : dk(fill, .45));
    const op = (o.op != null ? ` opacity="${o.op}"` : '') + (o.rule ? ' fill-rule="evenodd"' : '');
    return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${o.sw || 2}" stroke-linejoin="round"${op}/>` +
      (o.flat ? '' : `<path d="${d}" fill="url(#vol)"${op}/>`) +
      (o.gloss ? `<path d="${d}" fill="url(#gloss)"${op}/>` : '');
  }
  const both = s => s + `<g transform="${MIRROR}">${s}</g>`;
  const armclip = s => `<g clip-path="url(#noarms)">${s}</g>`;
  // marks a pair of sleeves, so a dress that is cut around the arms keeps its sleeves on them
  const sleeves = s => '\x3c!--slv--\x3e' + s + '\x3c!--/slv--\x3e';
  // a part drawn on a different layer than the rest of the piece (e.g. a collar behind the neck)
  const backPart = s => `<g data-part="back">${s}</g>`;
  const line = (d, c, w = 1.6, op = .6, extra = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${op}"${extra}/>`;

  function sideL(y0, y1, pad, flare = 0) {
    const ys = [y0, ...[330, 362, 396, 425, 466, 505].filter(y => y > y0 + 8 && y < y1 - 8), y1];
    return ys.map(y => [(y <= 505 ? LX(y) : LX(505) - flare * (y - 505) / 100) - pad, y]);
  }
  const hemQ = (b, y) => ` Q200 ${f1(y)} ${pt(b)}`;

  function torsoD({ hem = 470, neck = 'crew', pad = 3, flare = 0 }) {
    if (neck === 'bandeau' || neck === 'cami') {
      const top = neck === 'bandeau' ? 318 : 322;
      const s = sideL(top, hem, pad, flare), R = mir(rev(s));
      return M(s[0]) + cr(s) + hemQ(R[0], s.at(-1)[1] + 6) + cr(R) + ` Q200 ${neck === 'bandeau' ? top - 9 : top + 28} ${pt(s[0])} Z`;
    }
    if (neck === 'halter') {
      const s = sideL(345, hem, pad, flare), r = mir(s);
      return M([186, 245]) + L([214, 245]) + ` C222 282 257 322 ${pt(r[0])}` + cr(r) + hemQ(s.at(-1), s.at(-1)[1] + 6) + cr(rev(s)) + ' C143 322 178 282 186 245 Z';
    }
    if (neck === 'vest') {
      const left = [[183, 258], [166, 270], [151, 283], [149, 316], [LX(345) - pad, 345], ...sideL(345, hem, pad, flare).slice(1)];
      const right = mir(rev(left));
      return M(left[0]) + cr(left) + hemQ(right[0], hem + 6) + cr(right) + L([200, 338]) + ' Z';
    }
    const nx = { crew: 182, scoop: 172, v: 180, turtle: 183, wide: 160 }[neck] || 182;
    const left = [[nx, 258 + (nx < 175 ? 5 : 0)], [nx < 175 ? 152 : 162, nx < 175 ? 276 : 270], [137 - pad + 3, 287], ...sideL(322, hem, pad, flare)];
    const right = mir(rev(left));
    const depth = { crew: 276, scoop: 314, v: 334, turtle: 268, wide: 300 }[neck] || 276;
    return M(left[0]) + cr(left) + hemQ(right[0], hem + 6) + cr(right) +
      (neck === 'v' ? L([200, depth]) + ' Z' : ` Q200 ${depth} ${pt(left[0])} Z`);
  }
  // Every sleeve outline drawn is noted here; add() files them with the item being built, so bags
  // can tuck behind the sleeve's real shape.
  const SLV = [];
  function sleeveD(len, { pad = 3, puff = 0, bell = 0 } = {}) {
    const o = ARM_O.filter(p => p[1] < len - 6).map(p => [p[0] - pad - (p[1] < 360 ? puff : 0), p[1]]);
    o.push([AO(len) - pad - bell, len]);
    const i = ARM_I.filter(p => p[1] < len - 6).map(p => [p[0] + pad, p[1]]);
    i.push([AI(len) + pad + bell * .4, len]);
    const top = [158, 279];
    const d = M(top) + cr([top, ...o]) + L(i.at(-1)) + cr(rev(i)) + ' Z';
    SLV.push(d);
    return d;
  }
  function pantsD({ waist = 446, hem = 888, flare = 0, wide = 0, pad = 3, barrel = 0 }) {
    const Bw = y => barrel * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - 520) / (hem - 520))));
    const Wd = y => wide * Math.max(0, y - 505) / 380 + Bw(y);
    const F = y => y > 705 ? flare * (y - 705) / Math.max(1, hem - 705) : 0;
    const oys = [466, 505, 560, 630, 705, 772, 840].filter(y => y > waist + 8 && y < hem - 8);
    const outer = [[LX(waist) - pad, waist], ...oys.map(y => [LX(y) - pad - Wd(y) - F(y), y]), [LX(Math.min(hem, 878)) - pad - Wd(hem) - F(hem), hem]];
    const ix = y => Math.min(199, IX(Math.min(y, 878)) + pad + (Wd(y) - Bw(y) * .8) * .5 + F(y) * .55);
    const iys = [840, 772, 705, 630, 600].filter(y => y < hem - 8 && y > 568);
    const inner = [[ix(hem), hem], ...iys.map(y => [ix(y), y]), [200, 562]];
    const innerR = mir(rev(inner)).slice(1);
    return M(outer[0]) + cr(outer) + L(inner[0]) + cr([...inner, ...innerR]) + L(mir([outer.at(-1)])[0]) + cr(mir(rev(outer))) + ` Q200 ${waist + 7} ${pt(outer[0])} Z`;
  }
  function skirtD({ waist = 432, hem = 575, flare = 24, pad = 3 }) {
    const k = [[LX(waist) - pad, waist]];
    if (waist < 458 && hem > 480) k.push([LX(466) - pad, 466]);
    if (hem > 520) { k.push([LX(505) - pad - flare * .12, 505]); k.push([LX(505) - pad - flare, hem]); }
    else k.push([LX(hem) - pad - flare, hem]);
    // Resample the side evenly: a few far-apart points make the curve hook back up under the
    // waist. Over the hips it keeps its distance from the body; below them it runs straight.
    const p = [k[0]];
    for (let i = 1; i < k.length; i++) {
      const a = k[i - 1], b = k[i], n = Math.max(1, Math.round((b[1] - a[1]) / 16)), hug = b[1] <= 505;
      for (let j = 1; j <= n; j++) {
        const t = j / n, y = a[1] + (b[1] - a[1]) * t;
        p.push([hug ? LX(y) - ((LX(a[1]) - a[0]) * (1 - t) + (LX(b[1]) - b[0]) * t) : a[0] + (b[0] - a[0]) * t, y]);
      }
    }
    const R = mir(rev(p));
    return M(p[0]) + cr(p) + ` Q200 ${hem + 9} ${pt(R[0])}` + cr(R) + ` Q200 ${waist + 6} ${pt(p[0])} Z`;
  }
  function pleats(waist, hem, flare, n, color, op = .55) {
    let d = '';
    const y0 = Math.max(waist + 26, 472), x0 = LX(y0) - 3, x1 = LX(505) - 3 - flare;
    for (let i = 1; i < n; i++) {
      const t = i / n, a = x0 + (W - 2 * x0) * t, b = x1 + (W - 2 * x1) * t;
      const yb = hem + 8.5 * (1 - Math.pow(2 * t - 1, 2));
      d += `M${f1(a)} ${y0} L${f1(b)} ${f1(yb - 1)} `;
    }
    return line(d, color, 1.6, op);
  }
  function bandD(y, h, pad) {
    return M([LX(y) - pad, y]) + ` Q200 ${y + 6} ${pt([W - LX(y) + pad, y])}` + L([W - LX(y + h) + pad, y + h]) + ` Q200 ${y + h + 6} ${pt([LX(y + h) - pad, y + h])} Z`;
  }
  /* ---------- garment builders ---------- */
  function top({ fill, stroke, hem = 470, neck = 'crew', sleeve = 0, puff = 0, bell = 0, pad = 3, gloss = false, extra = '' }) {
    const st = stroke || (String(fill).startsWith('url') ? INK : dk(fill, .45));
    let s = '';
    if (sleeve) s += sleeves(both(g(sleeveD(sleeve, { pad, puff, bell }), fill, { stroke: st, gloss })));
    s += armclip(g(torsoD({ hem, neck, pad }), fill, { stroke: st, gloss }));
    if (neck === 'cami') s += both(`<path d="M163 329 L173 262" stroke="${st}" stroke-width="3.2" stroke-linecap="round"/>`);
    if (neck === 'turtle') s += g('M183 224 L217 224 L218 262 Q200 270 182 262 Z', fill, { stroke: st }) + line('M184 236 L216 236 M184 248 L216 248', dk(fill === '#ffffff' ? '#d8d0e0' : fill, .25), 1.4, .7);
    return s + extra;
  }
  function skirt({ fill, stroke, waist = 432, hem = 575, flare = 24, pleat = 0, band = true, gloss = false, extra = '' }) {
    const st = stroke || (String(fill).startsWith('url') ? INK : dk(fill, .45));
    let s = g(skirtD({ waist, hem, flare }), fill, { stroke: st, gloss });
    if (pleat) s += pleats(waist, hem, flare, pleat, st);
    if (band) s += g(bandD(waist, 11, 3), fill, { stroke: st, flat: true });
    return (s + extra).replace(/<path /g, '<path data-fit="body" ');
  }
  function jacket({ fill, stroke, hem = 520, pad = 5, lapel = 'notch', closed = false, sleeve = 556, flare = 0, puff = 0, gloss = false, extra = '' }) {
    const st = stroke || (String(fill).startsWith('url') ? INK : dk(fill, .45));
    let s = backPart(g('M174 244 Q200 232 226 244 L228 272 Q200 262 172 272 Z', String(fill).startsWith('url') ? fill : dk(fill, .12), { stroke: st, flat: true }));
    s += both(g(sleeveD(sleeve, { pad: pad + puff * .3, puff }), fill, { stroke: st, gloss }));
    let body = '';
    const side = sideL(322, hem, pad, flare);
    const ex = closed ? 203 : 177;
    const panel = M([184, 254]) + cr([[184, 254], [162, 268], [137 - pad + 3, 286], ...side]) +
      ` Q${f1((side.at(-1)[0] + ex) / 2)} ${hem + 6} ${pt([ex, hem])}` + L([ex, closed ? 384 : 372]) + L([186, 257]) + ' Z';
    body += both(g(panel, fill, { stroke: st, gloss }));
    if (lapel === 'notch') body += both(g('M186 257 L158 300 L171 311 L177 372 Z', String(fill).startsWith('url') ? fill : dk(fill, .1), { stroke: st, flat: true }) + line('M171 311 L177 372', st, 1.2, .5));
    if (lapel === 'collar') body += both(g('M186 254 L158 288 L181 296 Z', String(fill).startsWith('url') ? fill : dk(fill, .08), { stroke: st, flat: true }));
    return s + armclip(body) + extra;
  }

  /* ---------- the starter wardrobe ---------- */
  const C = [];
  const BACK_Z = { jackets: 5, glasses: 79, bags: 65 };   // (a held bag's handle: over the clothes, cut by the hand in inHand)
  const BACK_RE = /<g data-part="back">([\s\S]*?)<\/g>/;
  const add = (cat, id, name, svg, z) => {
    const it = { id: 'b-' + id, cat, name, svg, builtin: true, z };
    const sl = SLV.splice(0);
    if (sl.length && (cat === 'tops' || cat === 'dresses' || cat === 'jackets')) it.slv = both(sl.map(d => `<path d="${d}"/>`).join(''));
    const m = BACK_RE.exec(svg);
    if (m) it.parts = [{ z: BACK_Z[cat] || 5, svg: m[1] }, { z: z || 0, svg: svg.replace(m[0], '') }];
    C.push(it);
  };

  // TOPS
  add('tops', 'tee-pink', 'Baby Tee · Pink', top({ fill: '#ff9ccf', hem: 404, sleeve: 348, extra: `<path d="${heartPath(200, 330, 9)}" fill="#ff4fae"/>` }));
  add('tops', 'tee-white', 'Baby Tee · White', top({ fill: '#fffaf6', stroke: '#9a8aa6', hem: 404, sleeve: 348, extra: `<path d="${starPath(200, 334, 13, 6)}" fill="#ffd84a" stroke="#c99a2e" stroke-width="1.2"/>` }));
  add('tops', 'tee-blue', 'Baby Tee · Sky', top({ fill: '#9fd4ff', hem: 404, sleeve: 348 }));
  add('tops', 'tube-leo', 'Tube Top · Leopard', top({ fill: 'url(#pat-cheetah)', neck: 'bandeau', hem: 402 }));
  add('tops', 'tube-pink', 'Tube Top · Hot Pink', top({ fill: '#ff4fae', neck: 'bandeau', hem: 402, extra: line('M146 336 Q200 330 254 336', '#fff', 2, .35) }));
  add('tops', 'tube-silver', 'Tube Top · Chrome', top({ fill: 'url(#silver)', stroke: '#6d7686', neck: 'bandeau', hem: 400 }));
  add('tops', 'cami-lilac', 'Satin Cami · Lilac', top({ fill: 'url(#satin-l)', stroke: '#7b5bb8', neck: 'cami', hem: 452, gloss: true, extra: `<path d="M190 340 L200 348 L210 340" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>` }));
  add('tops', 'cami-black', 'Satin Cami · Black', top({ fill: 'url(#satin-b)', stroke: '#0e0910', neck: 'cami', hem: 452, gloss: true }));
  add('tops', 'halter-red', 'Halter · Cherry', top({ fill: '#e0263f', neck: 'halter', hem: 414 }));
  add('tops', 'halter-zebra', 'Halter · Zebra', top({ fill: 'url(#pat-zebra)', neck: 'halter', hem: 414 }));
  add('tops', 'vest-argyle', 'Sweater Vest', top({ fill: 'url(#pat-argyle)', stroke: '#3d0f1a', neck: 'vest', hem: 478, extra: g(bandD(466, 12, 4), '#7a2235', { stroke: '#3d0f1a', flat: true }) }));
  add('tops', 'turtle-white', 'Turtleneck · White', top({ fill: '#ffffff', stroke: '#9a8aa6', neck: 'turtle', hem: 470, sleeve: 552 }));
  add('tops', 'turtle-black', 'Turtleneck · Black', top({ fill: '#221a26', neck: 'turtle', hem: 470, sleeve: 552 }));
  add('tops', 'puff-gingham', 'Puff Sleeve Top', top({ fill: 'url(#pat-gingham)', stroke: '#c0508e', neck: 'scoop', hem: 420, sleeve: 352, puff: 12 }));

  // JACKETS
  add('jackets', 'blazer-plaid', 'Plaid Blazer', jacket({ fill: 'url(#pat-plaid-y)', stroke: '#4a3410', hem: 522, extra: armclip(both('<circle cx="171" cy="414" r="3.4" fill="#2b2118" stroke="#f3c42f" stroke-width=".8"/><circle cx="171" cy="452" r="3.4" fill="#2b2118" stroke="#f3c42f" stroke-width=".8"/>' + line('M138 474 L162 474', '#2b2118', 2, .8))) }));
  add('jackets', 'denim', 'Denim Jacket', jacket({ fill: 'url(#pat-denim)', stroke: '#2c4a78', hem: 446, lapel: 'collar', extra: both(g('M150 330 L174 330 L174 352 L162 358 L150 352 Z', 'url(#pat-denim)', { stroke: '#2c4a78', flat: true }) + '<circle cx="162" cy="340" r="2.2" fill="#c9a24a"/>' + g(M([LX(432) - 6, 432]) + L([177, 432]) + L([177, 446]) + L([LX(446) - 6, 446]) + ' Z', 'url(#pat-denim)', { stroke: '#2c4a78', flat: true })) }));
  add('jackets', 'fur-pink', 'Faux Fur Coat', jacket({ fill: 'url(#pat-fur)', stroke: '#c05a96', hem: 648, pad: 8, flare: 14, lapel: 'none', extra: both(line('M186 256 L178 300 L178 648', '#ffd6ec', 13, 1, ' stroke-linejoin="round"') + line('M95 548 L125 548', '#ffd6ec', 14, 1)) }));
  add('jackets', 'moto', 'Moto Jacket', jacket({ fill: '#221a26', stroke: '#0b070c', hem: 456, gloss: true, extra: both(line('M177 372 L177 456', '#c9ced8', 2, .9) + '<circle cx="154" cy="300" r="2.6" fill="#c9ced8"/>' + line('M146 420 L170 414', '#c9ced8', 1.6, .8)) }));
  // quilted channels come from the pattern; a stand collar, zip tape and elastic cuffs finish it
  const pufCuff = p => g(M([AO(542) - p, 542]) + L([AI(542) + p, 542]) + L([AI(556) + p, 556]) + L([AO(556) - p, 556]) + ' Z', '#a98ae6', { stroke: '#6f52a8', flat: true });
  add('jackets', 'puffer', 'Cropped Puffer', jacket({ fill: 'url(#pat-puff)', stroke: '#6f52a8', hem: 444, pad: 9, lapel: 'none', puff: 4,
    extra: both(pufCuff(11) + line('M177 372 L177 444 M186 257 L177 372', '#8d70d4', 3, .9, ' stroke-linejoin="round"') + line('M178.4 300 L178.4 440', '#e9e0fb', .9, .8)) }));
  add('jackets', 'cardigan', 'Mint Cardigan', jacket({ fill: '#a8ecd1', stroke: '#4f9f84', hem: 486, lapel: 'none', closed: true, extra: g(bandD(474, 12, 5), '#a8ecd1', { stroke: '#4f9f84', flat: true }) + [396, 420, 444, 466].map(y => `<circle cx="200" cy="${y}" r="3.6" fill="#fff" stroke="#4f9f84" stroke-width="1.2"/>`).join('') }));

  // BOTTOMS
  const jeansBits = (w, st) => both(line(`M166 ${w + 12} Q168 ${w + 34} ${f1(LX(w + 40) - 2)} ${w + 42}`, st, 1.6, .7)) + line(`M200 ${w + 12} L200 528 Q201 540 210 534`, st, 1.6, .7) + `<circle cx="206" cy="${w + 6}" r="2.6" fill="#c9a24a"/>`;
  add('bottoms', 'pleat-plaid-y', 'Pleated Mini · Yellow Plaid', skirt({ fill: 'url(#pat-plaid-y)', stroke: '#4a3410', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'pleat-plaid-r', 'Pleated Mini · Red Plaid', skirt({ fill: 'url(#pat-plaid-r)', stroke: '#3a0d14', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'pleat-pink', 'Pleated Mini · Pink', skirt({ fill: '#ff8cc6', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'pleat-black', 'Pleated Mini · Black', skirt({ fill: '#251c29', hem: 572, flare: 26, pleat: 9, stroke: '#0b070c' }));
  add('bottoms', 'flare-light', 'Low-Rise Flares · Light', g(pantsD({ waist: 462, hem: 905, flare: 24, pad: 6.5 }), 'url(#pat-denim)', { stroke: '#2c4a78' }) + g(bandD(462, 11, 3), 'url(#pat-denim)', { stroke: '#2c4a78', flat: true }) + jeansBits(462, '#2c4a78'));
  add('bottoms', 'flare-dark', 'Low-Rise Flares · Dark', g(pantsD({ waist: 462, hem: 905, flare: 24, pad: 6.5 }), 'url(#pat-denim-dk)', { stroke: '#121f38' }) + g(bandD(462, 11, 3), 'url(#pat-denim-dk)', { stroke: '#121f38', flat: true }) + jeansBits(462, '#c9a24a'));
  add('bottoms', 'cargo', 'Cargo Pants', g(pantsD({ waist: 446, hem: 892, wide: 16, pad: 6.5 }), '#8a8a5c') + g(bandD(446, 11, 3), '#8a8a5c', { flat: true }) + both(g('M140 640 L170 640 L170 690 L140 690 Z', '#7d7d50', { flat: true }) + line('M140 652 L170 652', '#4f4f30', 1.4, .7)) + line('M200 458 L200 530', '#4f4f30', 1.6, .7));
  add('bottoms', 'track-pink', 'Velour Track Pants', g(pantsD({ waist: 452, hem: 898, flare: 10, pad: 6.5 }), 'url(#pat-velour)', { stroke: '#b0417f' }) + g(bandD(452, 12, 3), '#ff9dd1', { stroke: '#b0417f', flat: true }) + both(line(`M${f1(LX(470) - 1)} 470 L${f1(LX(505) - 1)} 505 L${f1(LX(705) - 2)} 705 L${f1(LX(878) - 12)} 896`, '#fff', 3.5, .85)));
  add('bottoms', 'denim-mini', 'Denim Mini', skirt({ fill: 'url(#pat-denim)', stroke: '#2c4a78', waist: 452, hem: 560, flare: 8, extra: line('M200 463 L200 560', '#2c4a78', 1.6, .7) + both(line('M168 464 Q170 480 152 486', '#2c4a78', 1.4, .6)) }));
  add('bottoms', 'maxi-satin', 'Satin Maxi Skirt', skirt({ fill: 'url(#satin-c)', stroke: '#a3805c', waist: 432, hem: 900, flare: 44, gloss: true, extra: line('M180 520 Q176 700 170 896 M222 520 Q228 700 234 896', '#a3805c', 1.4, .35) }));
  add('bottoms', 'shorts-denim', 'Denim Shorts', g(pantsD({ waist: 452, hem: 596, wide: 0, pad: 4 }), 'url(#pat-denim)', { stroke: '#2c4a78' }) + g(bandD(452, 11, 4), 'url(#pat-denim)', { stroke: '#2c4a78', flat: true }) + jeansBits(452, '#2c4a78') + both(line(`M${f1(LX(596) - 4)} 594 L196 594`, '#e7f0ff', 3, .7)));

  // DRESSES
  add('dresses', 'slip-champ', 'Slip Dress · Champagne', top({ fill: 'url(#satin-c)', stroke: '#a3805c', neck: 'cami', hem: 446, gloss: true }) + skirt({ fill: 'url(#satin-c)', stroke: '#a3805c', waist: 436, hem: 770, flare: 24, band: false, gloss: true }));
  add('dresses', 'slip-black', 'Slip Dress · Black', top({ fill: 'url(#satin-b)', stroke: '#0b070c', neck: 'cami', hem: 446, gloss: true }) + skirt({ fill: 'url(#satin-b)', stroke: '#0b070c', waist: 436, hem: 770, flare: 24, band: false, gloss: true }));
  add('dresses', 'leo-mini', 'Leopard Mini Dress', top({ fill: 'url(#pat-cheetah)', neck: 'halter', hem: 440 }) + skirt({ fill: 'url(#pat-cheetah)', waist: 430, hem: 590, flare: 14, band: false }));
  add('dresses', 'babydoll', 'Babydoll Dress', skirt({ fill: 'url(#pat-gingham)', stroke: '#c0508e', waist: 392, hem: 612, flare: 52, band: false, pleat: 7 }) + top({ fill: 'url(#pat-gingham)', stroke: '#c0508e', neck: 'scoop', hem: 400, sleeve: 352, puff: 12 }) + g(bandD(392, 8, 4), '#ff8cc6', { stroke: '#c0508e', flat: true }));
  add('dresses', 'pinafore', 'Plaid Pinafore', top({ fill: '#ffffff', stroke: '#9a8aa6', neck: 'crew', hem: 440, sleeve: 352, puff: 6 }) + skirt({ fill: 'url(#pat-plaid-r)', stroke: '#3a0d14', waist: 420, hem: 600, flare: 22, band: false, pleat: 8 }) + g(M([166, 340]) + L([234, 340]) + L([238, 430]) + L([162, 430]) + ' Z', 'url(#pat-plaid-r)', { stroke: '#3a0d14' }) + both(line('M170 342 L176 268', '#3a0d14', 7, 1) + line('M170 342 L176 268', '#b3202e', 4.5, 1)));

  /* ---------- footwear, drawn straight on the canonical feet (left foot; both() mirrors) ---------- */
  const yC = y => lerpTable(YMAP, y);   // design y → canonical y
  const legO = y => y < 880 ? interp(OUT_C, y) : interp(FOOT_SIDE_O, y);
  const legI = y => Math.min(199.6, y < 880 ? interp(INN_C, y) : interp(rev(FOOT_SIDE_I), y));
  // the foot (and leg from canonical y top) grown by pad; the open top edge bows down by dip
  function bootD(top, pad, dip = 0, fp = pad) {
    const ys = []; for (let y = top; y < 926; y += 14) ys.push(y);
    const o = ys.map(y => [legO(y) - pad, y]), i = rev(ys).map(y => [legI(y) + pad, y]);
    const front = [[150.4 - fp, 931 + fp * .2], [153.6 - fp * .7, 938.6 + fp * .5], [162.6, 944 + fp * .85], [173, 946.4 + fp], [183.6, 947.8 + fp], [190.2 + fp * .6, 944.8 + fp * .6], [192.6 + fp, 936 + fp * .2]];
    const q = [...o, ...front, ...i];
    return M(q[0]) + cr(q) + ` Q${f1((q[0][0] + q.at(-1)[0]) / 2)} ${f1(top + dip)} ${pt(q[0])} Z`;
  }
  // a sole seen from the front: follows the toe box, flat on the floor
  function soleD(pad, h) {
    const t = [[149.6 - pad, 932 + pad * .3], [157.6, 940.4 + pad * .7], [171, 944.6 + pad], [183.6, 945.8 + pad], [193.4 + pad, 937 + pad * .3]];
    const G = FLOOR_Y + .8 + pad + h;
    const bt = [[194.4 + pad, G - 3.2], [184, G], [166, G], [148.6 - pad, G - 3.2]];
    return M(t[0]) + cr(t) + L(bt[0]) + cr(bt) + ' Z';
  }
  // a band across the leg or foot at canonical y, curving down by bow in the middle
  function strapC(y, h, pad, bow = 3) {
    const a = legO(y) - pad, b = legI(y) + pad, a2 = legO(y + h) - pad, b2 = legI(y + h) + pad;
    return `M${f1(a)} ${f1(y)} Q${f1((a + b) / 2)} ${f1(y + bow)} ${f1(b)} ${f1(y)} L${f1(b2)} ${f1(y + h)} Q${f1((a2 + b2) / 2)} ${f1(y + h + bow)} ${f1(a2)} ${f1(y + h)} Z`;
  }
  const strapLine = (y, pad, bow = 2) => { const a = legO(y) - pad, b = legI(y) + pad; return `M${f1(a)} ${f1(y)} Q${f1((a + b) / 2)} ${f1(y + bow)} ${f1(b)} ${f1(y)}`; };
  const DC = svg => toCanon(mapSVG(svg, NARROW));   // a design-space fragment → canonical
  const addC = (cat, id, name, svg) => { add(cat, id, name, flattenMirror(svg)); C.at(-1).canon = true; };
  function socks({ fill, stroke, top = 690, pad = 2, cuff = true, op, extra = '' }) {
    const st = stroke || (String(fill).startsWith('url') ? INK : dk(fill, .4)), T = yC(top);
    let s = g(bootD(T, pad, 2, pad + .6), fill, { stroke: st, sw: 1.8, op });
    if (cuff) s += g(strapC(T, 13, pad + .4, 2), fill, { stroke: st, flat: true, op }) + line(strapLine(T + 4.5, pad - 2.4) + ' ' + strapLine(T + 9, pad - 2.4), st, 1, .35);
    return both(s + extra);
  }

  // SOCKS
  addC('socks', 'knee-white', 'Knee Socks · White', socks({ fill: '#ffffff', stroke: '#a99bb5', top: 690 }));
  addC('socks', 'knee-black', 'Knee Socks · Black', socks({ fill: '#231a27', top: 690 }));
  addC('socks', 'knee-pink', 'Knee Socks · Pink', socks({ fill: '#ffa8d4', top: 690 }));
  addC('socks', 'ankle-ruffle', 'Ruffle Ankle Socks', (() => {
    const T = yC(846), a = legO(T) - 2, b = legI(T) + 2;
    return socks({ fill: '#ffffff', stroke: '#a99bb5', top: 846, cuff: false, extra: [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${f1(a + i * (b - a) / 5)}" cy="${f1(T + Math.sin(i / 5 * Math.PI) * 1.6)}" r="5" fill="#fff" stroke="#a99bb5" stroke-width="1.2"/>`).join('') });
  })());
  addC('socks', 'thigh-stripe', 'Striped Thigh-Highs', socks({ fill: 'url(#pat-stripe)', stroke: '#9b2a6b', top: 592 }));
  add('socks', 'warmers', 'Fluffy Leg Warmers', both(g(M([LX(700) - 6, 700]) + cr([[LX(700) - 6, 700], [LX(772) - 7, 772], [LX(860) - 8, 878]]) + L([IX(878) + 3, 878]) + cr([[IX(878) + 3, 878], [IX(772) + 3, 772], [IX(700) + 3, 700]]) + ' Z', 'url(#pat-fur)', { stroke: '#c05a96' }) + line(`M${f1(LX(712) - 6)} 712 L${f1(IX(712) + 2)} 712 M${f1(LX(866) - 8)} 866 L${f1(IX(866) + 2)} 866`, '#c05a96', 1.4, .5)));
  addC('socks', 'tights', 'Sheer Tights', both(g(bootD(yC(556), 1.5, 0, 1.5), '#1b1220', { stroke: '#0b070c', sw: 1.2, op: .5, flat: true })) + DC(g('M150 556 Q200 548 250 556 L252 566 L148 566 Z', '#1b1220', { flat: true, op: .5, stroke: '#0b070c', sw: .8 })));

  // SHOES (left foot, mirrored), shaped round the flat feet
  const FX = 171.5;   // middle of the left foot
  const sneaker = (c, sole) => both(
    g(soleD(3.4, 10), sole, { stroke: dk(sole, .45), flat: true }) + line(`M147.4 ${FLOOR_Y - 3} Q${FX} ${FLOOR_Y + 15} 196 ${FLOOR_Y - 2}`, dk(sole, .3), 1.6, .6) +
    g(bootD(884, 3.2, 3), c) + g(bootD(925, 3.2, 3), lt(c, .35), { flat: true }) +
    `<ellipse cx="${FX}" cy="885" rx="10" ry="3.6" fill="${dk(c, .35)}"/>` + line([893, 900, 907, 914].map(y => `M${FX - 8} ${y} L${FX + 8} ${y + 1}`).join(' '), dk(c, .5), 2.2, .8) +
    `<path d="${starPath(156.6, 916, 4.6, 2)}" fill="#ffd84a"/>`);
  const maryjane = c => both(
    g(soleD(2.6, 6), dk(c, .35), { flat: true, stroke: dk(c, .55) }) +
    g(bootD(912, 2.6, 6), c, { gloss: true }) +
    g(strapC(895, 5, 1.4, 2.5), c, { flat: true }) + `<circle cx="${f1(legO(897.5) + .4)}" cy="897.5" r="2.4" fill="#e9d48a"/>` +
    `<ellipse cx="165" cy="933" rx="5" ry="2.6" fill="#fff" opacity=".4"/>`);
  const boots = (c, top, stroke) => { const T = yC(top), st = stroke || dk(c, .5); return both(
    g(soleD(5.6, 7), dk(c, .5), { flat: true, stroke: st }) + g(bootD(T, 5, 2, 5.4), c, { stroke: st }) +
    g(strapC(T, 9, 5.8, 2), dk(c, .12), { stroke: st, flat: true }) + line(`M${f1(legO(T + 30) + 1)} ${f1(T + 30)} L${f1(legO(866) + 1)} 866`, '#fff', 3, .35)); };
  addC('shoes', 'sneaker-white', 'Platform Sneakers', sneaker('#ffffff', '#f4eef8'));
  addC('shoes', 'sneaker-pink', 'Platform Sneakers · Pink', sneaker('#ff9ccf', '#ffffff'));
  addC('shoes', 'mj-black', 'Mary Janes · Black', maryjane('#1d1520'));
  addC('shoes', 'mj-red', 'Mary Janes · Cherry', maryjane('#d1213a'));
  addC('shoes', 'boots-white', 'Knee Boots · White', boots('#f7f3fb', 690, '#a49bb0'));
  addC('shoes', 'boots-black', 'Knee Boots · Black', boots('#1d1520', 690));
  // platform sandals: the toes and polish stay on show
  addC('shoes', 'sandals', 'Platform Sandals', both(
    g(soleD(1.6, 13), '#9d5cf0', { stroke: '#5a2aa0' }) + line(`M149 ${FLOOR_Y - 4} Q${FX} ${FLOOR_Y + 9} 194.4 ${FLOOR_Y - 5}`, '#d6b8ff', 2, .7) +
    g(strapC(881, 6, 1.6, 2), '#9d5cf0', { stroke: '#5a2aa0', flat: true }) + line(`M${FX} 888 L${FX} 921`, '#9d5cf0', 4, 1) +
    g(strapC(919, 7, 1.8, 3.5), '#9d5cf0', { stroke: '#5a2aa0', flat: true })));
  addC('shoes', 'fluffy', 'Fluffy Boots', (() => { const T = yC(780), a = legO(T) - 10, b = legI(T) + 10; return both(
    g(soleD(9.5, 6), '#8c6a48', { flat: true, stroke: '#6b4f34' }) + g(bootD(T, 9, 2, 9.5), 'url(#pat-fur-tan)', { stroke: '#8c6a48' }) +
    Array.from({ length: 7 }, (_, i) => `<circle cx="${f1(a + i * (b - a) / 6)}" cy="${f1(T + Math.sin(i / 6 * Math.PI) * 2)}" r="8" fill="#f3e0c6" stroke="#c9a782" stroke-width="1.2"/>`).join('')); })());
  addC('shoes', 'flats', 'Ballet Flats', both(
    g(soleD(2.2, 3), '#c0508e', { flat: true }) +
    g(bootD(916, 2.2, 7), '#ffb3d6', { stroke: '#c0508e' }) +
    `<path d="M${FX - 6} 919 L${FX} 923 L${FX - 6} 927 Z M${FX + 6} 919 L${FX} 923 L${FX + 6} 927 Z" fill="#ff4fae"/>`));
  addC('shoes', 'loafers', 'Chunky Loafers', both(
    g(soleD(3, 9), '#141015', { flat: true, stroke: '#0b070c' }) + line([152, 159, 166, 173, 180, 187, 193].map(x => `M${x} ${FLOOR_Y + 9} L${x} ${FLOOR_Y + 12}`).join(' '), '#4a3f4d', 2, 1) +
    g(bootD(898, 2.8, 4), '#2a1d24', { gloss: true }) +
    g(strapC(911, 7, 2.6, 3), '#3a2a33', { flat: true }) + `<rect x="${FX - 5}" y="914" width="10" height="3.4" rx="1.5" fill="#141015"/>`));

  // HATS
  add('hats', 'bucket-denim', 'Bucket Hat · Denim', g('M126 98 C124 58 156 26 200 26 C244 26 276 58 274 98 Z', 'url(#pat-denim)', { stroke: '#2c4a78' }) + g('M124 92 L276 92 C296 98 312 112 316 126 C280 136 120 136 84 126 C88 112 104 98 124 92 Z', 'url(#pat-denim)', { stroke: '#2c4a78' }) + line('M98 122 C150 130 250 130 302 122', '#e7f0ff', 1.6, .8, ' stroke-dasharray="4 4"'));
  add('hats', 'bucket-leo', 'Bucket Hat · Leopard', g('M126 98 C124 58 156 26 200 26 C244 26 276 58 274 98 Z', 'url(#pat-cheetah)') + g('M124 92 L276 92 C296 98 312 112 316 126 C280 136 120 136 84 126 C88 112 104 98 124 92 Z', 'url(#pat-cheetah)') + line('M98 122 C150 130 250 130 302 122', '#2d190f', 1.4, .6, ' stroke-dasharray="4 4"'));
  add('hats', 'bucket-fuzzy', 'Fuzzy Bucket Hat', g('M124 98 C122 56 156 22 200 22 C244 22 278 56 276 98 Z', 'url(#pat-fur)', { stroke: '#c05a96', sw: 3 }) + g('M122 90 L278 90 C298 96 314 110 318 126 C282 138 118 138 82 126 C86 110 102 96 122 90 Z', 'url(#pat-fur)', { stroke: '#c05a96', sw: 3 }));
  add('hats', 'beret-red', 'Beret · Red', g('M118 92 C100 58 150 28 214 30 C280 32 312 62 300 86 C290 102 250 104 210 100 C170 98 130 104 118 92 Z', '#d1213a') + g('M136 92 C170 102 236 102 270 90 L270 99 C236 112 170 112 136 102 Z', dk('#d1213a', .2), { flat: true }) + '<path d="M218 32 l4 -10" stroke="#8a1424" stroke-width="4" stroke-linecap="round"/>');
  add('hats', 'beret-black', 'Beret · Black', g('M118 92 C100 58 150 28 214 30 C280 32 312 62 300 86 C290 102 250 104 210 100 C170 98 130 104 118 92 Z', '#231a27') + g('M136 92 C170 102 236 102 270 90 L270 99 C236 112 170 112 136 102 Z', '#110c13', { flat: true }) + '<path d="M218 32 l4 -10" stroke="#110c13" stroke-width="4" stroke-linecap="round"/>');
  add('hats', 'cowboy', 'Cowgirl Hat', g('M146 94 C140 50 160 24 182 28 C192 30 196 40 200 40 C204 40 208 30 218 28 C240 24 260 50 254 94 Z', '#ff8cc6') + g('M147 82 L253 82 L254 95 L146 95 Z', '#ff4fae', { flat: true }) + `<path d="${starPath(200, 88, 6, 2.6)}" fill="#ffd84a"/>` + g('M58 82 C80 100 110 106 146 102 L254 102 C290 106 320 100 342 82 C338 104 320 120 290 124 C240 130 160 130 110 124 C80 120 62 104 58 82 Z', '#ff8cc6'));
  add('hats', 'cap', 'Baseball Cap', g('M130 104 C126 60 158 30 200 30 C242 30 274 60 270 104 Z', '#ffffff', { stroke: '#9a8aa6' }) + line('M200 31 L200 104 M164 38 C150 60 146 84 148 104 M236 38 C250 60 254 84 252 104', '#c8bcd4', 1.4, .9) + '<circle cx="200" cy="31" r="4" fill="#ff4fae"/>' + g('M128 100 C160 90 240 90 272 100 C268 118 236 127 200 127 C164 127 132 118 128 100 Z', '#ff4fae', { stroke: '#b0417f' }));
  add('hats', 'headband', 'Fuzzy Headband', line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', '#ff8cc6', 17, 1) + line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', '#ffd6ec', 5, .9, ' stroke-dasharray="2 7"'));
  add('hats', 'tiara', 'Tiara', g('M150 86 L160 60 L172 78 L186 48 L200 72 L214 48 L228 78 L240 60 L250 86 Q200 76 150 86 Z', 'url(#silver)', { stroke: '#6d7686', flat: true }) + '<circle cx="186" cy="52" r="3.4" fill="#9ee7ff"/><circle cx="214" cy="52" r="3.4" fill="#9ee7ff"/><circle cx="200" cy="74" r="4.2" fill="#ff8cc6"/><circle cx="160" cy="64" r="2.6" fill="#c3a6ff"/><circle cx="240" cy="64" r="2.6" fill="#c3a6ff"/>');

  // GLASSES
  const temple = c => backPart(line('M141 150 L127 148 M259 150 L273 148', c, 3, 1));
  add('glasses', 'cat-black', 'Cat-Eye Shades', temple('#1d1520') + both(`<g transform="translate(-5 0)">` + g('M142 150 C150 136 182 136 196 150 C198 168 186 180 168 180 C150 180 140 168 142 150 Z', '#2a1d30', { stroke: '#120c14', sw: 4, flat: true, op: .9 }) + '<path d="M142 150 L128 134 L152 141 Z" fill="#120c14"/>' + line('M152 150 C158 144 168 143 174 145', '#fff', 2.4, .5) + '</g>') + line('M191 154 Q200 147 209 154', '#120c14', 3.4, 1));
  const ovals = (c, name, id) => add('glasses', id, name, temple('#d9c36a') + both(`<ellipse cx="165" cy="158" rx="22" ry="13.5" fill="${c}" opacity=".55" stroke="#d9c36a" stroke-width="2"/>` + line('M151 153 C157 149 165 148 171 149', '#fff', 2, .6)) + line('M187 156 Q200 150 213 156', '#d9c36a', 2, 1));
  ovals('#ff8cc6', 'Tiny Tints · Pink', 'oval-pink');
  ovals('#ffd84a', 'Tiny Tints · Yellow', 'oval-yellow');
  ovals('#7fc4ff', 'Tiny Tints · Blue', 'oval-blue');
  add('glasses', 'round-gold', 'Round Wire Frames', temple('#c99a2e') + both('<circle cx="165" cy="158" r="21" fill="#fff" fill-opacity=".14" stroke="url(#gold)" stroke-width="2.6"/>') + line('M186 156 Q200 149 214 156', '#c99a2e', 2.2, 1));
  add('glasses', 'shield', 'Chrome Shield Shades', temple('#9aa3b2') + g('M128 142 C160 132 240 132 272 142 C274 164 258 184 232 184 C214 184 206 172 200 172 C194 172 186 184 168 184 C142 184 126 164 128 142 Z', 'url(#irid)', { stroke: '#9aa3b2', sw: 2.4, flat: true, op: .88 }) + line('M140 146 C170 140 230 140 260 146', '#fff', 2, .6));
  add('glasses', 'heart-red', 'Heart Shades', temple('#d1213a') + both(`<path d="${heartPath(165, 158, 23)}" fill="#d1213a" fill-opacity=".7" stroke="#8a1424" stroke-width="3" stroke-linejoin="round"/>` + line('M152 146 C156 141 162 140 166 143', '#fff', 2.2, .55)) + line('M187 152 Q200 144 213 152', '#8a1424', 3, 1));

  // JEWELRY (z set per piece)
  add('jewelry', 'choker', 'Velvet Choker', g('M183 242 Q200 249 217 242 L217 253 Q200 260 183 253 Z', '#1b1220', { flat: true, stroke: '#0b070c', sw: 1 }) + `<path d="${heartPath(200, 262, 5)}" fill="url(#silver)" stroke="#6d7686" stroke-width=".8"/>`, 56);
  add('jewelry', 'pearls', 'Pearl Necklace', (() => {
    // Pearls evenly spaced along the strand (by arc length), just touching rather than stacked.
    const P = t => [(1 - t) * (1 - t) * 177 + 2 * (1 - t) * t * 200 + t * t * 223, (1 - t) * (1 - t) * 184 + 2 * (1 - t) * t * 250 + t * t * 184];
    const pts = [], len = [0]; for (let i = 0; i <= 200; i++) { pts.push(P(i / 200)); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const N = 13, L = len[200]; let s = '', j = 0;
    for (let k = 0; k < N; k++) { const d = L * k / (N - 1); while (j < 199 && len[j + 1] < d) j++; const u = (d - len[j]) / ((len[j + 1] - len[j]) || 1), x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u;
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="3.2" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".6"/>`; }
    return s; })(), 56);
  C.at(-1).canon = true;   // already drawn on the realistic body
  add('jewelry', 'heart-chain', 'Heart Pendant', line('M185 258 Q200 326 215 258', '#c99a2e', 1.6, 1) + `<path d="${heartPath(200, 300, 7)}" fill="url(#gold)" stroke="#9a7420" stroke-width="1"/>`, 56);
  add('jewelry', 'hoops-gold', 'Gold Hoops', both('<circle cx="127" cy="192" r="13" fill="none" stroke="url(#gold)" stroke-width="3.2"/>'), 86);
  add('jewelry', 'hoops-silver', 'Silver Hoops', both('<circle cx="127" cy="196" r="17" fill="none" stroke="url(#silver)" stroke-width="3"/>'), 86);
  add('jewelry', 'star-drops', 'Star Drops', both(line('M129 180 L129 196', '#c9ced8', 1.4, 1) + `<path d="${starPath(129, 204, 9, 4)}" fill="#ffd84a" stroke="#c99a2e" stroke-width="1"/>`), 86);
  add('jewelry', 'bangles', 'Jelly Bangles', '<ellipse cx="109" cy="537" rx="11.5" ry="4.2" fill="none" stroke="#ff4fae" stroke-width="3.4" opacity=".85"/><ellipse cx="109" cy="545" rx="11.5" ry="4.2" fill="none" stroke="#7fc4ff" stroke-width="3.4" opacity=".85"/><ellipse cx="109" cy="553" rx="11.5" ry="4.2" fill="none" stroke="#ffd84a" stroke-width="3.4" opacity=".9"/>', 64);
  add('jewelry', 'butterflies', 'Butterfly Clips', [[150, 96, -30, '#ff8cc6'], [172, 76, -12, '#9ee7ff'], [228, 76, 12, '#c3a6ff'], [250, 96, 30, '#ffd84a']].map(([x, y, r, c]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse cx="-6" cy="-4" rx="6.5" ry="5" fill="${c}" stroke="${dk(c, .4)}" stroke-width="1"/><ellipse cx="6" cy="-4" rx="6.5" ry="5" fill="${c}" stroke="${dk(c, .4)}" stroke-width="1"/><ellipse cx="-4.5" cy="4" rx="4.5" ry="3.6" fill="${lt(c, .3)}" stroke="${dk(c, .4)}" stroke-width="1"/><ellipse cx="4.5" cy="4" rx="4.5" ry="3.6" fill="${lt(c, .3)}" stroke="${dk(c, .4)}" stroke-width="1"/><rect x="-1.2" y="-8" width="2.4" height="15" rx="1.2" fill="${dk(c, .5)}"/></g>`).join(''), 88);

  // BAGS, drawn on the body as it stands: hanging from the left hand, over the left shoulder, or
  // across to the right hip. The arms pass in front of anything slung beside them (armclip).
  const addBag = (id, name, svg, vb) => { add('bags', id, name, svg); Object.assign(C.at(-1), { canon: true, vb }); };   // vb: the closet tile frames the bag, not its long strap
  const shade = d => `<path d="${d}" fill="#1a0a14" opacity=".14"/>`;
  // a little top-handle purse; its handle runs up behind the fingers, so the hand holds it
  const PURSE = 'M47 600 L96 600 Q104 601 105 611 L107 644 Q107 654 97 654 L46 654 Q36 654 36 644 L38 611 Q39 601 47 600 Z';
  const PURSE_FLAP = 'M43 600 L100 600 Q104 601 104 606 L104 619 Q71.5 634 39 619 L39 606 Q39 601 43 600 Z';
  const purse = (fill, st, handle, extra = '') => backPart(`<path d="M55 606 C50 572 62 548 71.5 548 C81 548 93 572 88 606" fill="none" stroke="${handle}" stroke-width="4.6" stroke-linecap="round"/>`) +
    g(PURSE, fill, { stroke: st, gloss: true }) + extra + g(PURSE_FLAP, fill, { stroke: st, flat: true }) + shade(PURSE_FLAP) +
    `<circle cx="71.5" cy="626" r="3.8" fill="url(#gold)" stroke="#9a7420" stroke-width=".8"/>`;
  // crossbody: the strap runs from the left shoulder across the chest to a bag at the right hip
  const CROSS = 'M252 426 L302 426 Q312 426 312 436 L312 472 Q312 482 302 482 L252 482 Q242 482 242 472 L242 436 Q242 426 252 426 Z';
  const CROSS_FLAP = 'M242 436 Q242 426 252 426 L302 426 Q312 426 312 436 L312 450 Q277 466 242 450 Z';
  const crossbody = (fill, st, strap) => armclip(`<path d="M122 212 C150 292 216 380 266 428" fill="none" stroke="${strap}" stroke-width="5" stroke-linecap="round"/>` +
    g(CROSS, fill, { stroke: st }) + g(CROSS_FLAP, fill, { stroke: st, flat: true }) + shade(CROSS_FLAP) +
    `<rect x="271" y="452" width="12" height="7" rx="2" fill="url(#gold)" stroke="#9a7420" stroke-width=".8"/>`);
  // baguette: tucked under the left arm on a short strap
  const BAG_B = 'M100 334 L166 334 Q174 334 174 344 L174 364 Q174 374 164 374 L102 374 Q92 374 92 364 L92 344 Q92 334 100 334 Z';
  const baguette = (fill, st, strap) => armclip(`<path d="M154 336 C146 292 130 246 117 215" fill="none" stroke="${strap}" stroke-width="4.4" stroke-linecap="round"/>` +
    g(BAG_B, fill, { stroke: st, gloss: true }) + shade('M92 344 Q92 334 100 334 L166 334 Q174 334 174 344 L174 352 L92 352 Z') +
    `<rect x="146" y="349" width="14" height="8" rx="2.4" fill="url(#silver)" stroke="#6d7686" stroke-width=".8"/>`);
  // tote: over the left shoulder, hanging at the hip in front of the arm
  const TOTE = 'M50 400 L150 400 L156 506 Q156 515 147 515 L53 515 Q44 515 44 506 Z';
  const tote = (fill, st, strap, extra = '') => `<path d="M98 402 C101 330 104 262 106 217 M126 402 C124 330 121 262 118 217" fill="none" stroke="${strap}" stroke-width="5.2" stroke-linecap="round"/>` +
    g(TOTE, fill, { stroke: st }) + line('M50 412 L150 412', st, 1.4, .5) + extra;
  addBag('purse-pink', 'Mini Purse · Pink', purse('#ff8cc6', '#b0417f', '#ff4fae'), '18 538 108 122');
  addBag('purse-black', 'Quilted Mini Purse', purse('#231a27', '#0b070c', '#c99a2e', line('M44 652 L72 622 L101 652 M38 636 L58 616 M106 636 L86 616 M58 652 L72 638 L86 652', '#4a3f4d', 1.2, .9)), '18 538 108 122');
  addBag('cross-leo', 'Crossbody · Leopard', crossbody('url(#pat-cheetah)', '#5a3a1f', '#2d190f'), '222 380 110 110');
  addBag('cross-cherry', 'Crossbody · Cherry', crossbody('#d1213a', '#8a1424', '#8a1424'), '222 380 110 110');
  addBag('baguette-lilac', 'Baguette · Lilac', baguette('#c3a6ff', '#6f4fb0', '#c3a6ff'), '82 300 104 104');
  addBag('baguette-denim', 'Baguette · Denim', baguette('url(#pat-denim)', '#2c4a78', '#2c4a78'), '82 300 104 104');
  addBag('tote-canvas', 'Canvas Tote', tote('#f3ead8', '#a89a80', '#e2d5ba', `<path d="${starPath(132, 462, 11, 5)}" fill="#ff4fae" stroke="#b0417f" stroke-width="1.2"/>`), '30 330 140 192');
  addBag('tote-fuzzy', 'Fuzzy Tote', tote('url(#pat-fur)', '#c05a96', '#ff8cc6'), '30 330 140 192');


  /* ---------- the bigger wardrobe: more of everything ---------- */
  const smiley = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd84a" stroke="#c99a2e" stroke-width="1.2"/><circle cx="${x - r * .35}" cy="${y - r * .2}" r="${f1(r * .12)}" fill="#2b2118"/><circle cx="${x + r * .35}" cy="${y - r * .2}" r="${f1(r * .12)}" fill="#2b2118"/>` + line(`M${f1(x - r * .5)} ${f1(y + r * .2)} Q${x} ${f1(y + r * .7)} ${f1(x + r * .5)} ${f1(y + r * .2)}`, '#2b2118', 1.4, 1);
  const cherries = (x, y, s = 1) => line(`M${x - 5 * s} ${y + 4 * s} Q${x - 3 * s} ${y - 8 * s} ${x + 2 * s} ${y - 12 * s} M${x + 5 * s} ${y + 4 * s} Q${x + 4 * s} ${y - 6 * s} ${x + 2 * s} ${y - 12 * s}`, '#3fae5a', 1.4 * s, 1) +
    `<circle cx="${x - 5 * s}" cy="${y + 6 * s}" r="${4.5 * s}" fill="#d0213b" stroke="#8a1424" stroke-width="${.8 * s}"/><circle cx="${x + 5 * s}" cy="${y + 6 * s}" r="${4.5 * s}" fill="#d0213b" stroke="#8a1424" stroke-width="${.8 * s}"/><circle cx="${x - 6.4 * s}" cy="${y + 4.6 * s}" r="${1.2 * s}" fill="#fff" opacity=".7"/>`;

  // TOPS
  add('tops', 'tee-lilac', 'Baby Tee · Lilac', top({ fill: '#c9a6ff', hem: 404, sleeve: 348, extra: `<path d="${heartPath(200, 330, 9)}" fill="#fff"/>` }));
  add('tops', 'tee-black', 'Baby Tee · Cherry', top({ fill: '#231a27', hem: 404, sleeve: 348, extra: cherries(200, 326) }));
  add('tops', 'tee-lemon', 'Baby Tee · Smiley', top({ fill: '#fff27a', stroke: '#b59a1a', hem: 404, sleeve: 348, extra: smiley(200, 332, 10) }));
  add('tops', 'tee-mint', 'Baby Tee · Mint', top({ fill: '#a8ecd1', hem: 404, sleeve: 348, extra: `<path d="${starPath(200, 334, 12, 5.4)}" fill="#fff"/>` }));
  add('tops', 'breton', 'Striped Long Sleeve', top({ fill: 'url(#pat-breton)', stroke: '#1a2a5c', hem: 452, sleeve: 552 }));
  add('tops', 'camo-tee', 'Camo Tee', top({ fill: 'url(#pat-camo)', stroke: '#33361f', neck: 'v', hem: 470, sleeve: 360 }));
  add('tops', 'tube-polka', 'Tube Top · Polka Dot', top({ fill: 'url(#pat-polka-r)', stroke: '#8a1424', neck: 'bandeau', hem: 402 }));
  add('tops', 'tube-gold', 'Tube Top · Gold Lamé', top({ fill: 'url(#gold)', stroke: '#9a7420', neck: 'bandeau', hem: 400, gloss: true }));
  add('tops', 'tube-cow', 'Tube Top · Cow', top({ fill: 'url(#pat-cow)', stroke: '#1d1520', neck: 'bandeau', hem: 402 }));
  add('tops', 'tube-candy', 'Tube Top · Candy Stripe', top({ fill: 'url(#pat-candy)', stroke: '#c0508e', neck: 'bandeau', hem: 402 }));
  add('tops', 'cami-pink', 'Satin Cami · Pink', top({ fill: 'url(#satin-p)', stroke: '#c0508e', neck: 'cami', hem: 452, gloss: true }));
  add('tops', 'cami-red', 'Satin Cami · Red', top({ fill: 'url(#satin-r)', stroke: '#6a0a1c', neck: 'cami', hem: 452, gloss: true }));
  add('tops', 'cami-emerald', 'Satin Cami · Emerald', top({ fill: 'url(#satin-e)', stroke: '#083a29', neck: 'cami', hem: 452, gloss: true }));
  add('tops', 'cami-floral', 'Floral Cami', top({ fill: 'url(#pat-floral)', stroke: '#c0508e', neck: 'cami', hem: 440 }));
  add('tops', 'halter-floral', 'Halter · Floral', top({ fill: 'url(#pat-floral)', stroke: '#c0508e', neck: 'halter', hem: 414 }));
  add('tops', 'halter-sequin', 'Sequin Halter', top({ fill: 'url(#pat-sequin)', stroke: '#7b3fc0', neck: 'halter', hem: 414, gloss: true }));
  add('tops', 'halter-strawb', 'Halter · Strawberry', top({ fill: 'url(#pat-strawb)', stroke: '#b0417f', neck: 'halter', hem: 414 }));
  add('tops', 'vest-plaid', 'Plaid Sweater Vest', top({ fill: 'url(#pat-plaid-g)', stroke: '#14301f', neck: 'vest', hem: 478, extra: g(bandD(466, 12, 4), '#2f6b4a', { stroke: '#14301f', flat: true }) }));
  add('tops', 'turtle-pink', 'Turtleneck · Pink', top({ fill: '#ffb3d6', neck: 'turtle', hem: 470, sleeve: 552 }));
  add('tops', 'turtle-red', 'Turtleneck · Red', top({ fill: '#d1213a', neck: 'turtle', hem: 470, sleeve: 552 }));
  add('tops', 'puff-floral', 'Puff Sleeve · Floral', top({ fill: 'url(#pat-floral)', stroke: '#c0508e', neck: 'scoop', hem: 420, sleeve: 352, puff: 12 }));
  add('tops', 'puff-strawb', 'Puff Sleeve · Strawberry', top({ fill: 'url(#pat-strawb)', stroke: '#b0417f', neck: 'scoop', hem: 420, sleeve: 352, puff: 12 }));
  add('tops', 'off-white', 'Off-Shoulder · White', top({ fill: '#fffaf6', stroke: '#9a8aa6', neck: 'wide', hem: 430, sleeve: 360, puff: 8 }));
  add('tops', 'off-gingham', 'Off-Shoulder · Blue Gingham', top({ fill: 'url(#pat-gingham-b)', stroke: '#3a63b0', neck: 'wide', hem: 430, sleeve: 360, puff: 8 }));
  add('tops', 'bell-lilac', 'Bell Sleeve Blouse', top({ fill: '#e2d2ff', stroke: '#8a63d2', neck: 'scoop', hem: 452, sleeve: 540, bell: 16 }));
  add('tops', 'tank-white', 'Tank · White', top({ fill: '#ffffff', stroke: '#9a8aa6', neck: 'scoop', hem: 446 }));
  add('tops', 'tank-black', 'Tank · Black', top({ fill: '#231a27', neck: 'scoop', hem: 446 }));
  add('tops', 'tank-baby', 'Tank · Baby Blue', top({ fill: '#9fd4ff', neck: 'scoop', hem: 446 }));

  // JACKETS
  const denimJ = (pat, st, btn = '#c9a24a') => jacket({ fill: pat, stroke: st, hem: 446, lapel: 'collar', extra: both(g('M150 330 L174 330 L174 352 L162 358 L150 352 Z', pat, { stroke: st, flat: true }) + `<circle cx="162" cy="340" r="2.2" fill="${btn}"/>` + g(M([LX(432) - 6, 432]) + L([177, 432]) + L([177, 446]) + L([LX(446) - 6, 446]) + ' Z', pat, { stroke: st, flat: true })) });
  const furCoat = (fill, st, trim) => jacket({ fill, stroke: st, hem: 648, pad: 8, flare: 14, lapel: 'none', extra: both(line('M186 256 L178 300 L178 648', trim, 13, 1, ' stroke-linejoin="round"') + line('M95 548 L125 548', trim, 14, 1)) });
  const moto = (fill, st, metal = '#c9ced8') => jacket({ fill, stroke: st, hem: 456, gloss: true, extra: both(line('M177 372 L177 456', metal, 2, .9) + `<circle cx="154" cy="300" r="2.6" fill="${metal}"/>` + line('M146 420 L170 414', metal, 1.6, .8)) });
  const puffer = (k, st, cuff, zip, hi) => jacket({ fill: `url(#pat-puff-${k})`, stroke: st, hem: 444, pad: 9, lapel: 'none', puff: 4,
    extra: both(g(M([AO(542) - 11, 542]) + L([AI(542) + 11, 542]) + L([AI(556) + 11, 556]) + L([AO(556) - 11, 556]) + ' Z', cuff, { stroke: st, flat: true }) + line('M177 372 L177 444 M186 257 L177 372', zip, 3, .9, ' stroke-linejoin="round"') + line('M178.4 300 L178.4 440', hi, .9, .8)) });
  const cardi = (fill, st, btn = '#fff') => jacket({ fill, stroke: st, hem: 486, lapel: 'none', closed: true, extra: g(bandD(474, 12, 5), fill, { stroke: st, flat: true }) + [396, 420, 444, 466].map(y => `<circle cx="200" cy="${y}" r="3.6" fill="${btn}" stroke="${st}" stroke-width="1.2"/>`).join('') });
  const blazerBtns = (c, ring) => armclip(both(`<circle cx="171" cy="414" r="3.4" fill="${c}" stroke="${ring}" stroke-width=".8"/><circle cx="171" cy="452" r="3.4" fill="${c}" stroke="${ring}" stroke-width=".8"/>` + line('M138 474 L162 474', c, 2, .8)));
  add('jackets', 'blazer-lilac', 'Lilac Plaid Blazer', jacket({ fill: 'url(#pat-plaid-l)', stroke: '#5a3a9a', hem: 522, extra: blazerBtns('#5a3a9a', '#fff') }));
  add('jackets', 'blazer-pink', 'Pink Plaid Blazer', jacket({ fill: 'url(#pat-plaid-p)', stroke: '#7a2a5a', hem: 522, extra: blazerBtns('#7a2a5a', '#fff') }));
  add('jackets', 'blazer-black', 'Black Blazer', jacket({ fill: '#231a27', stroke: '#0b070c', hem: 522, extra: blazerBtns('#c99a2e', '#ffe9a0') }));
  add('jackets', 'blazer-white', 'White Blazer', jacket({ fill: '#fbf8f4', stroke: '#9a8aa6', hem: 522, extra: blazerBtns('#c99a2e', '#ffe9a0') }));
  add('jackets', 'denim-dark', 'Dark Denim Jacket', denimJ('url(#pat-denim-dk)', '#121f38'));
  add('jackets', 'denim-white', 'White Denim Jacket', denimJ('url(#pat-denim-w)', '#8f8aa0', '#b8bcc8'));
  add('jackets', 'fur-white', 'Faux Fur Coat · White', furCoat('url(#pat-fur-w)', '#a89ca8', '#ffffff'));
  add('jackets', 'fur-leo', 'Leopard Coat', furCoat('url(#pat-cheetah)', '#5a3a1f', '#2d190f'));
  add('jackets', 'fur-lilac', 'Faux Fur Coat · Lilac', furCoat('url(#pat-fur-l)', '#7b5bb8', '#f1e7ff'));
  add('jackets', 'moto-red', 'Moto Jacket · Red', moto('#b5122e', '#5a0714'));
  add('jackets', 'moto-white', 'Moto Jacket · White', moto('#f7f3fb', '#8f8aa0', '#9aa3b2'));
  add('jackets', 'moto-pink', 'Moto Jacket · Pink', moto('#ff7ec2', '#9b2a6b', '#ffffff'));
  add('jackets', 'puffer-black', 'Cropped Puffer · Black', puffer('k', '#0b070c', '#2a2030', '#4a3f52', '#8a7f92'));
  add('jackets', 'puffer-pink', 'Cropped Puffer · Pink', puffer('p', '#b0417f', '#ff8cc6', '#e85ea6', '#fff0f7'));
  add('jackets', 'cardi-pink', 'Pink Cardigan', cardi('#ffb3d6', '#c0508e'));
  add('jackets', 'cardi-lilac', 'Lilac Cardigan', cardi('#c9a6ff', '#7b5bb8', '#ffd84a'));
  add('jackets', 'cardi-cream', 'Cream Cardigan', cardi('#f3ead8', '#a89a80', '#8a6a48'));
  add('jackets', 'trench', 'Trench Coat', jacket({ fill: '#d9b98a', stroke: '#8a6a48', hem: 660, flare: 18, extra: armclip(g(bandD(446, 12, 6), '#c9a87a', { stroke: '#8a6a48', flat: true })) + armclip(both('<circle cx="171" cy="396" r="3.2" fill="#6b4f34"/><circle cx="171" cy="420" r="3.2" fill="#6b4f34"/>')) }));
  add('jackets', 'shrug', 'Fuzzy Shrug', jacket({ fill: 'url(#pat-fur)', stroke: '#c05a96', hem: 380, pad: 6, lapel: 'none' }));
  add('jackets', 'camo-jacket', 'Camo Jacket', jacket({ fill: 'url(#pat-camo)', stroke: '#33361f', hem: 500, lapel: 'collar' }));

  // BOTTOMS
  const cargo = (fill, pocket, st) => g(pantsD({ waist: 446, hem: 892, wide: 16, pad: 6.5 }), fill, { stroke: st }) + g(bandD(446, 11, 3), fill, { stroke: st, flat: true }) + both(g('M140 640 L170 640 L170 690 L140 690 Z', pocket, { stroke: st, flat: true }) + line('M140 652 L170 652', st, 1.4, .7)) + line('M200 458 L200 530', st, 1.6, .7);
  const track = (pat, band, st, stripe = '#fff') => g(pantsD({ waist: 452, hem: 898, flare: 10, pad: 6.5 }), pat, { stroke: st }) + g(bandD(452, 12, 3), band, { stroke: st, flat: true }) + both(line(`M${f1(LX(470) - 1)} 470 L${f1(LX(505) - 1)} 505 L${f1(LX(705) - 2)} 705 L${f1(LX(878) - 12)} 896`, stripe, 3.5, .85));
  const flares = (fill, st, bits) => g(pantsD({ waist: 462, hem: 905, flare: 24, pad: 6.5 }), fill, { stroke: st }) + g(bandD(462, 11, 3), fill, { stroke: st, flat: true }) + jeansBits(462, bits || st);
  add('bottoms', 'pleat-plaid-l', 'Pleated Mini · Lilac Plaid', skirt({ fill: 'url(#pat-plaid-l)', stroke: '#5a3a9a', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'pleat-plaid-g', 'Pleated Mini · Green Plaid', skirt({ fill: 'url(#pat-plaid-g)', stroke: '#14301f', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'tennis', 'Tennis Skirt', skirt({ fill: '#ffffff', stroke: '#9a8aa6', hem: 560, flare: 30, pleat: 12 }));
  add('bottoms', 'pleat-gingham', 'Pleated Mini · Gingham', skirt({ fill: 'url(#pat-gingham)', stroke: '#c0508e', hem: 572, flare: 26, pleat: 9 }));
  add('bottoms', 'mini-leo', 'Leopard Mini', skirt({ fill: 'url(#pat-cheetah)', stroke: '#5a3a1f', waist: 446, hem: 550, flare: 8 }));
  add('bottoms', 'mini-leather', 'Leather Mini', skirt({ fill: '#231a27', stroke: '#0b070c', waist: 446, hem: 545, flare: 6, gloss: true }));
  add('bottoms', 'mini-sequin', 'Sequin Mini', skirt({ fill: 'url(#pat-sequin)', stroke: '#7b3fc0', waist: 446, hem: 548, flare: 8, gloss: true }));
  add('bottoms', 'mini-gold', 'Gold Sequin Mini', skirt({ fill: 'url(#pat-sequin-g)', stroke: '#8a6414', waist: 446, hem: 548, flare: 8, gloss: true }));
  add('bottoms', 'midi-floral', 'Floral Midi Skirt', skirt({ fill: 'url(#pat-floral)', stroke: '#c0508e', waist: 432, hem: 730, flare: 36 }));
  add('bottoms', 'midi-polka', 'Polka Dot Midi', skirt({ fill: 'url(#pat-polka-k)', stroke: '#0b070c', waist: 432, hem: 730, flare: 36 }));
  add('bottoms', 'maxi-black', 'Satin Maxi · Black', skirt({ fill: 'url(#satin-b)', stroke: '#0b070c', waist: 432, hem: 900, flare: 44, gloss: true }));
  add('bottoms', 'maxi-lilac', 'Satin Maxi · Lilac', skirt({ fill: 'url(#satin-l)', stroke: '#7b5bb8', waist: 432, hem: 900, flare: 44, gloss: true }));
  add('bottoms', 'flare-white', 'Low-Rise Flares · White', flares('url(#pat-denim-w)', '#8f8aa0', '#c9a24a'));
  add('bottoms', 'flare-pink', 'Low-Rise Flares · Pink', flares('#ff9ccf', '#b0417f'));
  add('bottoms', 'cord', 'Corduroy Flares', flares('url(#pat-cord)', '#5a3a1f', '#c9a24a'));
  add('bottoms', 'cargo-black', 'Cargo Pants · Black', cargo('#2a2430', '#1d1922', '#0b070c'));
  add('bottoms', 'cargo-camo', 'Cargo Pants · Camo', cargo('url(#pat-camo)', 'url(#pat-camo)', '#33361f'));
  add('bottoms', 'track-lilac', 'Velour Track Pants · Lilac', track('url(#pat-velour-l)', '#d2bcff', '#6f52a8'));
  add('bottoms', 'track-black', 'Velour Track Pants · Black', track('url(#pat-velour-k)', '#41354a', '#0b070c', '#ff8cc6'));
  add('bottoms', 'wide-cream', 'Wide-Leg Trousers', g(pantsD({ waist: 440, hem: 900, wide: 34, pad: 6.5 }), '#efe3cf', { stroke: '#a3906c' }) + g(bandD(440, 12, 3), '#efe3cf', { stroke: '#a3906c', flat: true }) + both(line('M164 470 L158 896', '#a3906c', 1.4, .5)));
  add('bottoms', 'wide-black', 'Wide-Leg Trousers · Black', g(pantsD({ waist: 440, hem: 900, wide: 34, pad: 6.5 }), '#231a27', { stroke: '#0b070c' }) + g(bandD(440, 12, 3), '#231a27', { stroke: '#0b070c', flat: true }) + both(line('M164 470 L158 896', '#5a4d60', 1.4, .6)));
  add('bottoms', 'shorts-dark', 'Denim Shorts · Dark', g(pantsD({ waist: 452, hem: 596, pad: 4 }), 'url(#pat-denim-dk)', { stroke: '#121f38' }) + g(bandD(452, 11, 4), 'url(#pat-denim-dk)', { stroke: '#121f38', flat: true }) + jeansBits(452, '#c9a24a') + both(line(`M${f1(LX(596) - 4)} 594 L196 594`, '#8fa8d4', 3, .7)));
  add('bottoms', 'bike', 'Bike Shorts', g(pantsD({ waist: 446, hem: 610, pad: 1.5 }), '#231a27', { stroke: '#0b070c', gloss: true }) + g(bandD(446, 12, 1.5), '#231a27', { stroke: '#0b070c', flat: true }));

  // DRESSES
  const slip = (fill, st) => top({ fill, stroke: st, neck: 'cami', hem: 446, gloss: true }) + skirt({ fill, stroke: st, waist: 436, hem: 770, flare: 24, band: false, gloss: true });
  const babydoll = (fill, st, band) => skirt({ fill, stroke: st, waist: 392, hem: 612, flare: 52, band: false, pleat: 7 }) + top({ fill, stroke: st, neck: 'scoop', hem: 400, sleeve: 352, puff: 12 }) + g(bandD(392, 8, 4), band, { stroke: st, flat: true });
  const pinafore = (fill, st, strap) => top({ fill: '#ffffff', stroke: '#9a8aa6', neck: 'crew', hem: 440, sleeve: 352, puff: 6 }) + skirt({ fill, stroke: st, waist: 420, hem: 600, flare: 22, band: false, pleat: 8 }) + g(M([166, 340]) + L([234, 340]) + L([238, 430]) + L([162, 430]) + ' Z', fill, { stroke: st }) + both(line('M170 342 L176 268', st, 7, 1) + line('M170 342 L176 268', strap, 4.5, 1));
  add('dresses', 'slip-red', 'Slip Dress · Red', slip('url(#satin-r)', '#6a0a1c'));
  add('dresses', 'slip-lilac', 'Slip Dress · Lilac', slip('url(#satin-l)', '#7b5bb8'));
  add('dresses', 'slip-emerald', 'Slip Dress · Emerald', slip('url(#satin-e)', '#083a29'));
  add('dresses', 'slip-sky', 'Slip Dress · Sky', slip('url(#satin-s)', '#3a6aa0'));
  add('dresses', 'zebra-mini', 'Zebra Mini Dress', top({ fill: 'url(#pat-zebra)', neck: 'halter', hem: 440 }) + skirt({ fill: 'url(#pat-zebra)', waist: 430, hem: 590, flare: 14, band: false }));
  add('dresses', 'babydoll-polka', 'Babydoll · Polka Dot', babydoll('url(#pat-polka-p)', '#c0508e', '#ffffff'));
  add('dresses', 'babydoll-floral', 'Babydoll · Floral', babydoll('url(#pat-floral)', '#c0508e', '#c3a6ff'));
  add('dresses', 'babydoll-strawb', 'Babydoll · Strawberry', babydoll('url(#pat-strawb)', '#b0417f', '#e0263f'));
  add('dresses', 'pinafore-denim', 'Denim Pinafore', pinafore('url(#pat-denim)', '#2c4a78', '#7299cc'));
  add('dresses', 'pinafore-y', 'Yellow Plaid Pinafore', pinafore('url(#pat-plaid-y)', '#4a3410', '#f3c42f'));
  add('dresses', 'tube-sequin', 'Sequin Tube Dress', top({ fill: 'url(#pat-sequin)', stroke: '#7b3fc0', neck: 'bandeau', hem: 446, gloss: true }) + skirt({ fill: 'url(#pat-sequin)', stroke: '#7b3fc0', waist: 436, hem: 600, flare: 10, band: false, gloss: true }));
  add('dresses', 'party-gold', 'Gold Party Dress', top({ fill: 'url(#pat-sequin-g)', stroke: '#8a6414', neck: 'bandeau', hem: 446, gloss: true }) + skirt({ fill: 'url(#pat-sequin-g)', stroke: '#8a6414', waist: 436, hem: 600, flare: 10, band: false, gloss: true }));
  add('dresses', 'tee-dress', 'T-Shirt Dress', top({ fill: '#9fd4ff', hem: 446, sleeve: 360, extra: `<path d="${starPath(200, 334, 13, 6)}" fill="#fff"/>` }) + skirt({ fill: '#9fd4ff', waist: 436, hem: 640, flare: 18, band: false }));
  add('dresses', 'sweater-dress', 'Sweater Dress', top({ fill: '#f3ead8', stroke: '#a89a80', neck: 'turtle', hem: 446, sleeve: 552 }) + skirt({ fill: '#f3ead8', stroke: '#a89a80', waist: 436, hem: 660, flare: 8, band: false }));
  add('dresses', 'maxi-floral', 'Floral Maxi Dress', top({ fill: 'url(#pat-floral-k)', stroke: '#0b070c', neck: 'halter', hem: 440 }) + skirt({ fill: 'url(#pat-floral-k)', stroke: '#0b070c', waist: 430, hem: 900, flare: 40, band: false }));
  add('dresses', 'gown-pink', 'Princess Gown', skirt({ fill: 'url(#satin-p)', stroke: '#c0508e', waist: 420, hem: 905, flare: 84, band: false, pleat: 9, gloss: true }) + top({ fill: 'url(#satin-p)', stroke: '#c0508e', neck: 'cami', hem: 430, gloss: true }) + g(bandD(420, 9, 4), '#ffffff', { stroke: '#c0508e', flat: true }));
  add('dresses', 'gingham-sun', 'Gingham Sundress', top({ fill: 'url(#pat-gingham-r)', stroke: '#8a1424', neck: 'cami', hem: 430 }) + skirt({ fill: 'url(#pat-gingham-r)', stroke: '#8a1424', waist: 420, hem: 680, flare: 40, band: false, pleat: 6 }));

  // SOCKS
  const ruffle = (fill, st) => { const T = yC(846), a = legO(T) - 2, b = legI(T) + 2;
    return socks({ fill, stroke: st, top: 846, cuff: false, extra: [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${f1(a + i * (b - a) / 5)}" cy="${f1(T + Math.sin(i / 5 * Math.PI) * 1.6)}" r="5" fill="${fill}" stroke="${st}" stroke-width="1.2"/>`).join('') }); };
  const tights = (fill, op, st = '#0b070c') => both(g(bootD(yC(556), 1.5, 0, 1.5), fill, { stroke: st, sw: 1.2, op, flat: true })) + DC(g('M150 556 Q200 548 250 556 L252 566 L148 566 Z', fill, { flat: true, op, stroke: st, sw: .8 }));
  const warmers = (pat, st) => both(g(M([LX(700) - 6, 700]) + cr([[LX(700) - 6, 700], [LX(772) - 7, 772], [LX(860) - 8, 878]]) + L([IX(878) + 3, 878]) + cr([[IX(878) + 3, 878], [IX(772) + 3, 772], [IX(700) + 3, 700]]) + ' Z', pat, { stroke: st }) + line(`M${f1(LX(712) - 6)} 712 L${f1(IX(712) + 2)} 712 M${f1(LX(866) - 8)} 866 L${f1(IX(866) + 2)} 866`, st, 1.4, .5));
  addC('socks', 'knee-lilac', 'Knee Socks · Lilac', socks({ fill: '#c9a6ff', top: 690 }));
  addC('socks', 'knee-navy', 'Knee Socks · Navy', socks({ fill: '#2b3a6b', top: 690 }));
  addC('socks', 'knee-cherry', 'Knee Socks · Cherry', socks({ fill: '#d1213a', top: 690 }));
  addC('socks', 'knee-argyle', 'Argyle Knee Socks', socks({ fill: 'url(#pat-argyle)', stroke: '#3d0f1a', top: 690 }));
  addC('socks', 'ankle-pink', 'Ruffle Ankle Socks · Pink', ruffle('#ffb3d6', '#c0508e'));
  addC('socks', 'ankle-lilac', 'Ruffle Ankle Socks · Lilac', ruffle('#d8c4ff', '#7b5bb8'));
  addC('socks', 'crew-white', 'Crew Socks', socks({ fill: '#ffffff', stroke: '#a99bb5', top: 790 }));
  addC('socks', 'crew-polka', 'Polka Dot Crew Socks', socks({ fill: 'url(#pat-polka-p)', stroke: '#c0508e', top: 790 }));
  addC('socks', 'thigh-black', 'Thigh-Highs · Black', socks({ fill: '#231a27', top: 592 }));
  addC('socks', 'thigh-white', 'Thigh-Highs · White', socks({ fill: '#ffffff', stroke: '#a99bb5', top: 592 }));
  addC('socks', 'thigh-bw', 'Thigh-Highs · Black Stripe', socks({ fill: 'url(#pat-stripe-bw)', stroke: '#1d1520', top: 592 }));
  addC('socks', 'thigh-leo', 'Thigh-Highs · Leopard', socks({ fill: 'url(#pat-cheetah)', stroke: '#5a3a1f', top: 592 }));
  addC('socks', 'tights-black', 'Opaque Tights · Black', tights('#1b1220', .92));
  addC('socks', 'tights-pink', 'Tights · Pink', tights('#ff9ccf', .85, '#c0508e'));
  addC('socks', 'tights-white', 'Tights · White', tights('#ffffff', .9, '#a99bb5'));
  addC('socks', 'fishnet', 'Fishnet Tights', tights('#1b1220', .22) + tights('url(#pat-fishnet)', 1, '#1b1220'));
  add('socks', 'warmers-lilac', 'Fluffy Leg Warmers · Lilac', warmers('url(#pat-fur-l)', '#7b5bb8'));
  add('socks', 'warmers-white', 'Fluffy Leg Warmers · White', warmers('url(#pat-fur-w)', '#a89ca8'));

  // SHOES
  const flatsS = (c, st, bow) => both(g(soleD(2.2, 3), st, { flat: true }) + g(bootD(916, 2.2, 7), c, { stroke: st }) + `<path d="M${FX - 6} 919 L${FX} 923 L${FX - 6} 927 Z M${FX + 6} 919 L${FX} 923 L${FX + 6} 927 Z" fill="${bow}"/>`);
  const loafers = (c, sole, strap) => both(g(soleD(3, 9), sole, { flat: true, stroke: '#0b070c' }) + line([152, 159, 166, 173, 180, 187, 193].map(x => `M${x} ${FLOOR_Y + 9} L${x} ${FLOOR_Y + 12}`).join(' '), lt(sole, .25), 2, 1) + g(bootD(898, 2.8, 4), c, { gloss: true }) + g(strapC(911, 7, 2.6, 3), strap, { flat: true }) + `<rect x="${FX - 5}" y="914" width="10" height="3.4" rx="1.5" fill="${sole}"/>`);
  const sandals = (c, st, hi) => both(g(soleD(1.6, 13), c, { stroke: st }) + line(`M149 ${FLOOR_Y - 4} Q${FX} ${FLOOR_Y + 9} 194.4 ${FLOOR_Y - 5}`, hi, 2, .7) + g(strapC(881, 6, 1.6, 2), c, { stroke: st, flat: true }) + line(`M${FX} 888 L${FX} 921`, c, 4, 1) + g(strapC(919, 7, 1.8, 3.5), c, { stroke: st, flat: true }));
  const fluffy = (pat, sole, puff, ring) => { const T = yC(780), a = legO(T) - 10, b = legI(T) + 10; return both(g(soleD(9.5, 6), sole, { flat: true, stroke: dk(sole, .3) }) + g(bootD(T, 9, 2, 9.5), pat, { stroke: sole }) +
    Array.from({ length: 7 }, (_, i) => `<circle cx="${f1(a + i * (b - a) / 6)}" cy="${f1(T + Math.sin(i / 6 * Math.PI) * 2)}" r="8" fill="${puff}" stroke="${ring}" stroke-width="1.2"/>`).join('')); };
  addC('shoes', 'sneaker-black', 'Platform Sneakers · Black', sneaker('#231a27', '#ffffff'));
  addC('shoes', 'sneaker-lilac', 'Platform Sneakers · Lilac', sneaker('#c9a6ff', '#ffffff'));
  addC('shoes', 'sneaker-mint', 'Platform Sneakers · Mint', sneaker('#a8ecd1', '#ffffff'));
  addC('shoes', 'sneaker-red', 'Platform Sneakers · Red', sneaker('#d1213a', '#f4eef8'));
  addC('shoes', 'mj-white', 'Mary Janes · White', maryjane('#f7f3fb'));
  addC('shoes', 'mj-pink', 'Mary Janes · Pink Patent', maryjane('#ff8cc6'));
  addC('shoes', 'mj-silver', 'Mary Janes · Silver', maryjane('#c3c9d4'));
  addC('shoes', 'boots-pink', 'Knee Boots · Pink', boots('#ff8cc6', 690));
  addC('shoes', 'boots-red', 'Knee Boots · Red', boots('#d1213a', 690));
  addC('shoes', 'boots-thigh', 'Thigh Boots · Black', boots('#1d1520', 600));
  addC('shoes', 'boots-ankle', 'Ankle Boots · Black', boots('#1d1520', 846));
  addC('shoes', 'boots-ankle-w', 'Ankle Boots · White', boots('#f7f3fb', 846, '#a49bb0'));
  addC('shoes', 'boots-cowgirl', 'Cowgirl Boots', boots('#c98a4a', 760));
  addC('shoes', 'flats-black', 'Ballet Flats · Black', flatsS('#231a27', '#0b070c', '#ffffff'));
  addC('shoes', 'flats-red', 'Ballet Flats · Red', flatsS('#d1213a', '#8a1424', '#ffd3e8'));
  addC('shoes', 'loafers-burg', 'Chunky Loafers · Burgundy', loafers('#6a1a2e', '#141015', '#7d2638'));
  addC('shoes', 'loafers-white', 'Chunky Loafers · White', loafers('#f7f3fb', '#231a27', '#e2dbe8'));
  addC('shoes', 'sandals-pink', 'Platform Sandals · Pink', sandals('#ff6fb5', '#b0417f', '#ffd0e6'));
  addC('shoes', 'sandals-silver', 'Platform Sandals · Silver', sandals('#c3c9d4', '#6d7686', '#ffffff'));
  addC('shoes', 'fluffy-pink', 'Fluffy Boots · Pink', fluffy('url(#pat-fur)', '#c05a96', '#ffd6ec', '#e57ab6'));
  addC('shoes', 'fluffy-white', 'Fluffy Boots · White', fluffy('url(#pat-fur-w)', '#a89ca8', '#ffffff', '#d8cfd6'));

  // HATS
  const BUCKET_TOP = 'M126 98 C124 58 156 26 200 26 C244 26 276 58 274 98 Z', BUCKET_BRIM = 'M124 92 L276 92 C296 98 312 112 316 126 C280 136 120 136 84 126 C88 112 104 98 124 92 Z';
  const bucket = (fill, st, dash) => g(BUCKET_TOP, fill, { stroke: st }) + g(BUCKET_BRIM, fill, { stroke: st }) + line('M98 122 C150 130 250 130 302 122', dash, 1.6, .8, ' stroke-dasharray="4 4"');
  const beret = (c, stem) => g('M118 92 C100 58 150 28 214 30 C280 32 312 62 300 86 C290 102 250 104 210 100 C170 98 130 104 118 92 Z', c) + g('M136 92 C170 102 236 102 270 90 L270 99 C236 112 170 112 136 102 Z', dk(c, .2), { flat: true }) + `<path d="M218 32 l4 -10" stroke="${stem || dk(c, .4)}" stroke-width="4" stroke-linecap="round"/>`;
  const cowboy = (c, band, star) => g('M146 94 C140 50 160 24 182 28 C192 30 196 40 200 40 C204 40 208 30 218 28 C240 24 260 50 254 94 Z', c) + g('M147 82 L253 82 L254 95 L146 95 Z', band, { flat: true }) + `<path d="${starPath(200, 88, 6, 2.6)}" fill="${star}"/>` + g('M58 82 C80 100 110 106 146 102 L254 102 C290 106 320 100 342 82 C338 104 320 120 290 124 C240 130 160 130 110 124 C80 120 62 104 58 82 Z', c);
  const capH = (c, brim, st, btn) => g('M130 104 C126 60 158 30 200 30 C242 30 274 60 270 104 Z', c, { stroke: st }) + line('M200 31 L200 104 M164 38 C150 60 146 84 148 104 M236 38 C250 60 254 84 252 104', lt(st, .3), 1.4, .9) + `<circle cx="200" cy="31" r="4" fill="${btn}"/>` + g('M128 100 C160 90 240 90 272 100 C268 118 236 127 200 127 C164 127 132 118 128 100 Z', brim, { stroke: st });
  const bandH = (c, dots) => line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', c, 17, 1) + line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', dots, 5, .9, ' stroke-dasharray="2 7"');
  const beanie = (c, st, pom) => g('M128 106 C124 56 158 26 200 26 C242 26 276 56 272 106 Z', c, { stroke: st }) + line('M164 34 C152 60 150 86 152 100 M200 26 L200 100 M236 34 C248 60 250 86 248 100', st, 1.4, .45) +
    g('M124 96 C160 88 240 88 276 96 L278 120 C240 112 160 112 122 120 Z', c, { stroke: st, flat: true }) + line('M140 97 L139 117 M160 93 L159 113 M180 91 L180 111 M200 90 L200 110 M220 91 L220 111 M240 93 L241 113 M260 97 L261 117', st, 1.3, .45) +
    `<circle cx="200" cy="20" r="15" fill="${pom}" stroke="${st}" stroke-width="1.6"/>` + line('M192 14 l4 3 M204 12 l-2 4 M196 26 l3 -3 M207 24 l-4 -2', '#fff', 1.6, .6);
  const bow = (fill, st, x = 252, y = 64, rot = 18) => `<g transform="translate(${x} ${y}) rotate(${rot})">` + g('M0 0 C-14 -18 -34 -16 -36 -2 C-38 12 -18 16 0 0 Z M0 0 C14 -18 34 -16 36 -2 C38 12 18 16 0 0 Z', fill, { stroke: st, flat: true }) +
    g('M-3 2 L-12 30 L-4 26 Z M3 2 L12 30 L4 26 Z', fill, { stroke: st, flat: true }) + `<ellipse cx="0" cy="0" rx="6" ry="7" fill="${String(fill).startsWith('url') ? st : dk(fill, .15)}" stroke="${st}" stroke-width="1.6"/></g>`;
  add('hats', 'bucket-plaid', 'Bucket Hat · Lilac Plaid', bucket('url(#pat-plaid-l)', '#5a3a9a', '#fff'));
  add('hats', 'bucket-zebra', 'Bucket Hat · Zebra', bucket('url(#pat-zebra)', INK, '#ff4fae'));
  add('hats', 'bucket-camo', 'Bucket Hat · Camo', bucket('url(#pat-camo)', '#33361f', '#e7e0c4'));
  add('hats', 'bucket-white', 'Bucket Hat · White Fuzzy', bucket('url(#pat-fur-w)', '#a89ca8', '#ff8cc6'));
  add('hats', 'beret-pink', 'Beret · Pink', beret('#ff8cc6'));
  add('hats', 'beret-lilac', 'Beret · Lilac', beret('#b99af0'));
  add('hats', 'beret-cream', 'Beret · Cream', beret('#f3ead8', '#8a6a48'));
  add('hats', 'cowboy-white', 'Cowgirl Hat · White', cowboy('#fbf8f4', '#c3a6ff', '#ff4fae'));
  add('hats', 'cowboy-black', 'Cowgirl Hat · Black', cowboy('#231a27', '#c3c9d4', '#ffd84a'));
  add('hats', 'cowboy-leo', 'Cowgirl Hat · Leopard', cowboy('url(#pat-cheetah)', '#2d190f', '#ffd84a'));
  add('hats', 'cap-black', 'Baseball Cap · Black', capH('#231a27', '#231a27', '#0b070c', '#ff4fae'));
  add('hats', 'cap-pink', 'Baseball Cap · Pink', capH('#ffb3d6', '#ffffff', '#c0508e', '#ff4fae'));
  add('hats', 'cap-denim', 'Baseball Cap · Denim', capH('url(#pat-denim)', 'url(#pat-denim)', '#2c4a78', '#c9a24a'));
  add('hats', 'beanie-lilac', 'Beanie · Lilac', beanie('#c9a6ff', '#6f4fb0', '#ffffff'));
  add('hats', 'beanie-pink', 'Beanie · Pink', beanie('#ff8cc6', '#b0417f', '#ffd6ec'));
  add('hats', 'beanie-black', 'Beanie · Black', beanie('#2a2030', '#0b070c', '#ff4fae'));
  add('hats', 'band-lilac', 'Fuzzy Headband · Lilac', bandH('#c9a6ff', '#f1e7ff'));
  add('hats', 'band-black', 'Velvet Headband', bandH('#231a27', '#5a4d60'));
  add('hats', 'band-pearl', 'Pearl Headband', bandH('#fbf6f2', '#d8cfd6') + Array.from({ length: 9 }, (_, i) => { const t = .1 + i * .1, a = Math.PI * (1 - t); return `<circle cx="${f1(200 + 76 * Math.cos(a))}" cy="${f1(110 - 64 * Math.sin(a))}" r="4.2" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".6"/>`; }).join(''));
  add('hats', 'bow-pink', 'Hair Bow · Pink', bow('#ff8cc6', '#b0417f'));
  add('hats', 'bow-black', 'Hair Bow · Black Velvet', bow('#231a27', '#0b070c'));
  add('hats', 'bow-gingham', 'Hair Bow · Gingham', bow('url(#pat-gingham)', '#c0508e'));
  add('hats', 'bow-red', 'Big Red Bow', bow('#d1213a', '#8a1424', 200, 34, 0));
  add('hats', 'tiara-gold', 'Gold Tiara', g('M150 86 L160 60 L172 78 L186 48 L200 72 L214 48 L228 78 L240 60 L250 86 Q200 76 150 86 Z', 'url(#gold)', { stroke: '#9a7420', flat: true }) + '<circle cx="186" cy="52" r="3.4" fill="#ff4fae"/><circle cx="214" cy="52" r="3.4" fill="#ff4fae"/><circle cx="200" cy="74" r="4.2" fill="#9ee7ff"/><circle cx="160" cy="64" r="2.6" fill="#fff"/><circle cx="240" cy="64" r="2.6" fill="#fff"/>');

  // GLASSES
  const catEye = (fill, frame, op = .9) => temple(frame) + both(`<g transform="translate(-5 0)">` + g('M142 150 C150 136 182 136 196 150 C198 168 186 180 168 180 C150 180 140 168 142 150 Z', fill, { stroke: frame, sw: 4, flat: true, op }) + `<path d="M142 150 L128 134 L152 141 Z" fill="${frame}"/>` + line('M152 150 C158 144 168 143 174 145', '#fff', 2.4, .5) + '</g>') + line('M191 154 Q200 147 209 154', frame, 3.4, 1);
  const heartShades = (c, frame) => temple(c) + both(`<path d="${heartPath(165, 158, 23)}" fill="${c}" fill-opacity=".7" stroke="${frame}" stroke-width="3" stroke-linejoin="round"/>` + line('M152 146 C156 141 162 140 166 143', '#fff', 2.2, .55)) + line('M187 152 Q200 144 213 152', frame, 3, 1);
  ovals('#7fe0a8', 'Tiny Tints · Green', 'oval-green');
  ovals('#c3a6ff', 'Tiny Tints · Purple', 'oval-purple');
  ovals('#ff9a5a', 'Tiny Tints · Orange', 'oval-orange');
  add('glasses', 'cat-white', 'Cat-Eye Shades · White', catEye('#3a2a40', '#fbf8f4'));
  add('glasses', 'cat-red', 'Cat-Eye Shades · Red', catEye('#3a1018', '#d1213a'));
  add('glasses', 'cat-pink', 'Cat-Eye Shades · Pink', catEye('#ff8cc6', '#c0508e', .6));
  add('glasses', 'round-silver', 'Round Wire Frames · Silver', temple('#9aa3b2') + both('<circle cx="165" cy="158" r="21" fill="#fff" fill-opacity=".14" stroke="url(#silver)" stroke-width="2.6"/>') + line('M186 156 Q200 149 214 156', '#9aa3b2', 2.2, 1));
  add('glasses', 'round-rose', 'Rose-Tinted Rounds', temple('#c99a2e') + both('<circle cx="165" cy="158" r="21" fill="#ff8cc6" fill-opacity=".45" stroke="url(#gold)" stroke-width="2.6"/>') + line('M186 156 Q200 149 214 156', '#c99a2e', 2.2, 1));
  add('glasses', 'square-black', 'Square Frames', temple('#1d1520') + both(`<rect x="143" y="143" width="44" height="31" rx="6" fill="#fff" fill-opacity=".14" stroke="#1d1520" stroke-width="4"/>` + line('M150 150 L162 148', '#fff', 2, .5)) + line('M187 154 Q200 148 213 154', '#1d1520', 3.4, 1));
  add('glasses', 'heart-pink', 'Heart Shades · Pink', heartShades('#ff4fae', '#b0417f'));
  add('glasses', 'heart-black', 'Heart Shades · Black', heartShades('#231a27', '#0b070c'));
  add('glasses', 'star-shades', 'Star Shades', temple('#c99a2e') + both(`<path d="${starPath(165, 159, 25, 12)}" fill="#ffd84a" fill-opacity=".75" stroke="#c99a2e" stroke-width="2.6" stroke-linejoin="round"/>`) + line('M188 154 Q200 147 212 154', '#c99a2e', 3, 1));
  add('glasses', 'shield-gold', 'Gold Shield Shades', temple('#c99a2e') + g('M128 142 C160 132 240 132 272 142 C274 164 258 184 232 184 C214 184 206 172 200 172 C194 172 186 184 168 184 C142 184 126 164 128 142 Z', 'url(#gold)', { stroke: '#9a7420', sw: 2.4, flat: true, op: .85 }) + line('M140 146 C170 140 230 140 260 146', '#fff', 2, .6));

  // JEWELRY
  const choker = (c, st, charm) => g('M183 242 Q200 249 217 242 L217 253 Q200 260 183 253 Z', c, { flat: true, stroke: st, sw: 1 }) + charm;
  const pearlStrand = (fill, st, n = 13, y1 = 250) => {
    const P = t => [(1 - t) * (1 - t) * 177 + 2 * (1 - t) * t * 200 + t * t * 223, (1 - t) * (1 - t) * 184 + 2 * (1 - t) * t * y1 + t * t * 184];
    const pts = [], len = [0]; for (let i = 0; i <= 200; i++) { pts.push(P(i / 200)); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    let s = '', j = 0; const Ln = len[200];
    for (let k = 0; k < n; k++) { const d = Ln * k / (n - 1); while (j < 199 && len[j + 1] < d) j++; const u = (d - len[j]) / ((len[j + 1] - len[j]) || 1);
      s += `<circle cx="${f1(pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u)}" cy="${f1(pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u)}" r="3.2" fill="${fill}" stroke="${st}" stroke-width=".6"/>`; }
    return s;
  };
  add('jewelry', 'choker-pink', 'Velvet Choker · Pink', choker('#ff8cc6', '#b0417f', `<path d="${heartPath(200, 262, 5)}" fill="url(#gold)" stroke="#9a7420" stroke-width=".8"/>`), 56);
  add('jewelry', 'choker-star', 'Star Choker', choker('#231a27', '#0b070c', `<path d="${starPath(200, 260, 6, 2.6)}" fill="#ffd84a" stroke="#c99a2e" stroke-width=".8"/>`), 56);
  add('jewelry', 'choker-cherry', 'Cherry Choker', choker('#d1213a', '#8a1424', `<circle cx="200" cy="262" r="3.6" fill="#fff" stroke="#8a1424" stroke-width=".8"/>`), 56);
  add('jewelry', 'pearls-pink', 'Pink Pearls', pearlStrand('url(#pearl-p)', '#c98aa6'), 56); C.at(-1).canon = true;
  add('jewelry', 'pearls-black', 'Black Pearls', pearlStrand('url(#pearl-k)', '#0b070c'), 56); C.at(-1).canon = true;
  add('jewelry', 'pearls-long', 'Long Pearl Rope', pearlStrand('url(#pearl)', '#bfb0aa', 13) + pearlStrand('url(#pearl)', '#bfb0aa', 19, 300), 56); C.at(-1).canon = true;
  add('jewelry', 'heart-silver', 'Silver Heart Pendant', line('M185 258 Q200 326 215 258', '#9aa3b2', 1.6, 1) + `<path d="${heartPath(200, 300, 7)}" fill="url(#silver)" stroke="#6d7686" stroke-width="1"/>`, 56);
  add('jewelry', 'star-pendant', 'Star Pendant', line('M185 258 Q200 326 215 258', '#c99a2e', 1.6, 1) + `<path d="${starPath(200, 302, 9, 4)}" fill="url(#gold)" stroke="#9a7420" stroke-width="1"/>`, 56);
  add('jewelry', 'chains', 'Layered Gold Chains', line('M184 256 Q200 290 216 256', '#c99a2e', 1.6, 1) + line('M181 260 Q200 320 219 260', '#e8c15a', 1.4, 1) + line('M178 262 Q200 352 222 262', '#c99a2e', 1.8, 1) + `<circle cx="200" cy="306" r="3" fill="url(#gold)"/>`, 56);
  add('jewelry', 'hoops-big', 'Big Gold Hoops', both('<circle cx="126" cy="202" r="22" fill="none" stroke="url(#gold)" stroke-width="3"/>'), 86);
  add('jewelry', 'hoops-pink', 'Pink Hoops', both('<circle cx="127" cy="194" r="15" fill="none" stroke="#ff4fae" stroke-width="3.6"/>'), 86);
  add('jewelry', 'studs-pearl', 'Pearl Studs', both('<circle cx="129" cy="184" r="4.2" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".6"/>'), 86);
  add('jewelry', 'heart-drops', 'Heart Drops', both(line('M129 180 L129 194', '#c99a2e', 1.4, 1) + `<path d="${heartPath(129, 200, 8)}" fill="#ff4fae" stroke="#b0417f" stroke-width="1"/>`), 86);
  add('jewelry', 'cherry-ears', 'Cherry Earrings', both(cherries(129, 196, .8)), 86);
  add('jewelry', 'pearl-drops', 'Pearl Drops', both(line('M129 180 L129 196', '#c99a2e', 1.4, 1) + '<circle cx="129" cy="202" r="6" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".7"/>'), 86);
  add('jewelry', 'bangles-gold', 'Gold Bangles', '<ellipse cx="109" cy="537" rx="11.5" ry="4.2" fill="none" stroke="url(#gold)" stroke-width="3"/><ellipse cx="109" cy="544" rx="11.5" ry="4.2" fill="none" stroke="#e8c15a" stroke-width="2.4"/><ellipse cx="109" cy="551" rx="11.5" ry="4.2" fill="none" stroke="url(#gold)" stroke-width="3"/>', 64);
  add('jewelry', 'cuff-chrome', 'Chrome Cuff', '<path d="M97 534 Q109 540 121 534 L121 550 Q109 556 97 550 Z" fill="url(#silver)" stroke="#6d7686" stroke-width="1"/>', 64);
  add('jewelry', 'bracelet-pearl', 'Pearl Bracelet', Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI; return `<circle cx="${f1(109 - 11 * Math.cos(a))}" cy="${f1(545 + 4 * Math.sin(a))}" r="2.6" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".5"/>`; }).join(''), 64);
  add('jewelry', 'star-clips', 'Star Clips', [[152, 92, '#ffd84a'], [170, 74, '#ff8cc6'], [230, 74, '#9ee7ff'], [248, 92, '#ffd84a']].map(([x, y, c]) => `<path d="${starPath(x, y, 8, 3.6)}" fill="${c}" stroke="${dk(c, .4)}" stroke-width="1"/>`).join(''), 88);
  add('jewelry', 'pearl-clips', 'Pearl Barrettes', both(`<rect x="146" y="80" width="34" height="7" rx="3.5" fill="#fbf6f2" stroke="#bfb0aa" stroke-width=".8" transform="rotate(-24 163 83)"/>` + [0, 1, 2, 3].map(i => `<circle cx="${f1(150 + i * 8.6)}" cy="${f1(90.6 - i * 3.8)}" r="3" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".5"/>`).join('')), 88);

  // BAGS
  addBag('purse-lilac', 'Mini Purse · Lilac', purse('#c9a6ff', '#6f4fb0', '#b99af0'), '18 538 108 122');
  addBag('purse-white', 'Mini Purse · White', purse('#fbf8f4', '#a89ca8', '#c99a2e'), '18 538 108 122');
  addBag('purse-cherry', 'Mini Purse · Cherry', purse('#d1213a', '#8a1424', '#8a1424', cherries(56, 636, .6)), '18 538 108 122');
  addBag('purse-leo', 'Mini Purse · Leopard', purse('url(#pat-cheetah)', '#5a3a1f', '#2d190f'), '18 538 108 122');
  addBag('purse-sequin', 'Sequin Mini Purse', purse('url(#pat-sequin)', '#7b3fc0', '#c3c9d4'), '18 538 108 122');
  addBag('cross-black', 'Crossbody · Black', crossbody('#231a27', '#0b070c', '#0b070c'), '222 380 110 110');
  addBag('cross-denim', 'Crossbody · Denim', crossbody('url(#pat-denim)', '#2c4a78', '#2c4a78'), '222 380 110 110');
  addBag('cross-zebra', 'Crossbody · Zebra', crossbody('url(#pat-zebra)', INK, '#ff4fae'), '222 380 110 110');
  addBag('cross-pink', 'Crossbody · Pink Quilt', crossbody('#ff8cc6', '#b0417f', '#c99a2e'), '222 380 110 110');
  addBag('baguette-fur', 'Fuzzy Baguette', baguette('url(#pat-fur)', '#c05a96', '#ff8cc6'), '82 300 104 104');
  addBag('baguette-chrome', 'Chrome Baguette', baguette('url(#silver)', '#6d7686', '#c3c9d4'), '82 300 104 104');
  addBag('baguette-leo', 'Baguette · Leopard', baguette('url(#pat-cheetah)', '#5a3a1f', '#2d190f'), '82 300 104 104');
  addBag('baguette-black', 'Satin Baguette · Black', baguette('url(#satin-b)', '#0b070c', '#231a27'), '82 300 104 104');
  addBag('tote-denim', 'Denim Tote', tote('url(#pat-denim)', '#2c4a78', '#2c4a78'), '30 330 140 192');
  addBag('tote-plaid', 'Plaid Tote', tote('url(#pat-plaid-y)', '#4a3410', '#2b2118'), '30 330 140 192');
  addBag('tote-stripe', 'Striped Beach Tote', tote('url(#pat-breton)', '#1a2a5c', '#d9b98a'), '30 330 140 192');
  addBag('tote-strawb', 'Strawberry Tote', tote('url(#pat-strawb)', '#b0417f', '#ff8cc6'), '30 330 140 192');

  /* ---------- RINGS, worn on the ring finger of the doll's left hand (the hand on the right of the screen) ----------
     Drawn in the finger's own frame (x across the finger, y toward the fingertip) and mapped straight into
     canonical points, so a photo model's body points carry the ring along with the hand. */
  const RING_AT = [-4, 59];   // hand space: the ring finger, between the knuckle and the middle joint
  const ringP = (x, y) => { const p = handPt(RING_AT[0] + x, RING_AT[1] + y); return [W - p[0], p[1]]; };
  const RING0 = ringP(0, 0);   // where a ring sits on the drawn doll
  const r2 = n => Math.round(n * 100) / 100;
  const P2 = p => r2(p[0]) + ' ' + r2(p[1]);
  const idMap = (x, y) => [x, y];
  const polyD = (pts, m) => 'M' + pts.map(p => P2(m(p[0], p[1]))).join(' L') + ' Z';
  // a cushion outline: a squircle, so the sides bow out and the corners stay soft
  const squircle = (cx, cy, h, n, rot = 0, e = 3.6) => Array.from({ length: n }, (_, i) => {
    const t = rot + i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    return [cx + h * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), cy + h * Math.sign(s) * Math.pow(Math.abs(s), 2 / e)];
  });
  const sparkle = (p, R) => `<path d="${starPath(r2(p[0]), r2(p[1]), r2(R), r2(R * .22), 4, 0)}" fill="#fff" opacity=".95"/>`;
  // A cushion-cut stone seen face up. 'brilliant': a modern cushion, a starburst of light and dark spokes
  // round a bright table. 'oldmine': an antique cushion, a high crown of big chunky facets and a small culet.
  function cushion(m, cx, cy, s, kind) {
    const h = s / 2, sw = r2(s * .012), champ = kind === 'brilliant';
    const G = squircle(cx, cy, h, 64), line = champ ? '#fff4e2' : '#ffffff', dark = champ ? '#4a2810' : '#4d5566', light = champ ? '#fff2de' : '#ffffff';
    let o = `<path d="${polyD(G, m)}" fill="url(#${champ ? 'gem-champ' : 'gem-white'})" stroke="${champ ? '#7a5230' : '#8d95a3'}" stroke-width="${r2(sw * 1.6)}" stroke-linejoin="round"/>`;
    if (champ) {
      const n = 16, R = squircle(cx, cy, h * .985, n, Math.PI / n), T = squircle(cx, cy, h * .46, 8, Math.PI / 8, 2.4);
      for (let i = 0; i < n; i++) o += `<path d="${polyD([[cx, cy], R[i], R[(i + 1) % n]], m)}" fill="${i % 2 ? dark : light}" opacity="${i % 2 ? .42 : .4}"/>`;
      for (let i = 0; i < 8; i++) o += `<path d="${polyD([T[i], R[(2 * i + 1) % n], T[(i + 1) % 8]], m)}" fill="${i % 2 ? light : dark}" opacity="${i % 2 ? .3 : .22}"/>`;
      o += `<path d="${polyD(T, m)}" fill="${light}" opacity=".3" stroke="${line}" stroke-width="${sw}" stroke-opacity=".7"/>`;
      let d = ''; for (let i = 0; i < n; i++) d += `M${P2(m(cx, cy))} L${P2(m(R[i][0], R[i][1]))} `;
      o += `<path d="${d}" stroke="${line}" stroke-width="${sw}" opacity=".45" fill="none"/>`;
      o += sparkle(m(cx + h * .1, cy + h * .14), h * .32) + sparkle(m(cx - h * .5, cy - h * .48), h * .14);
    } else {
      const n = 8, R = squircle(cx, cy, h * .985, n * 2, 0), T = squircle(cx, cy, h * .5, n, Math.PI / n, 2.2);
      // R[2j+1] lines up with table corner T[j]: each girdle edge rises to its nearest corner, and the
      // gaps between neighbouring corners close down to the girdle
      for (let i = 0; i < n * 2; i++) o += `<path d="${polyD([T[Math.floor(i / 2)], R[i], R[(i + 1) % (n * 2)]], m)}" fill="${i % 3 ? light : dark}" opacity="${i % 3 ? .45 : .32}"/>`;
      for (let j = 0; j < n; j++) o += `<path d="${polyD([T[j], R[(2 * j + 2) % (n * 2)], T[(j + 1) % n]], m)}" fill="${j % 2 ? dark : light}" opacity="${j % 2 ? .3 : .5}"/>`;
      o += `<path d="${polyD(T, m)}" fill="#f4f6fa" opacity=".75" stroke="#9aa3b2" stroke-width="${sw}"/>`;
      // the pavilion seen through the small table: a dark bow and a white culet
      o += `<path d="${polyD([[cx, cy - h * .42], [cx + h * .42, cy], [cx, cy + h * .42], [cx - h * .42, cy]], m)}" fill="#5d6678" opacity=".5"/>`;
      o += `<path d="${polyD([[cx - h * .08, cy - h * .08], [cx + h * .08, cy - h * .08], [cx + h * .08, cy + h * .08], [cx - h * .08, cy + h * .08]], m)}" fill="#fff" opacity=".7"/>`;
      let d = ''; for (let j = 0; j < n; j++) for (const k of [2 * j, 2 * j + 1, 2 * j + 2]) d += `M${P2(m(T[j][0], T[j][1]))} L${P2(m(R[k % (n * 2)][0], R[k % (n * 2)][1]))} `;
      o += `<path d="${d}" stroke="#7c8698" stroke-width="${sw}" opacity=".55" fill="none"/>`;
      o += sparkle(m(cx - h * .35, cy - h * .3), h * .22) + sparkle(m(cx + h * .4, cy + h * .38), h * .12);
    }
    return o;
  }
  // a bullet (shield) side stone: flat against the centre stone, pointed toward the shank
  function bullet(m, x0, cy, len, ht, dir) {
    const X = t => x0 + dir * len * t;
    const pts = [[X(0), cy - ht / 2], [X(.66), cy - ht * .44], [X(1), cy], [X(.66), cy + ht * .44], [X(0), cy + ht / 2]];
    const sw = r2(ht * .03);
    return `<path d="${polyD(pts, m)}" fill="url(#gem-white)" stroke="#8d95a3" stroke-width="${r2(sw * 1.4)}" stroke-linejoin="round"/>` +
      `<path d="${polyD([[X(.12), cy - ht * .28], [X(.6), cy - ht * .25], [X(.82), cy], [X(.6), cy + ht * .25], [X(.12), cy + ht * .28]], m)}" fill="#ffffff" opacity=".6" stroke="#9aa3b2" stroke-width="${sw}"/>` +
      `<path d="M${P2(m(X(.12), cy))} L${P2(m(X(.82), cy))}" stroke="#7c8698" stroke-width="${sw}" opacity=".5"/>`;
  }
  // The three-stone ring in the photos: cushion centre, bullet side stones, four claws, a knife-edge platinum shank.
  // At icon scale (s 34) it is drawn whole, flat; on the finger the shank is hidden round the back.
  function threeStone(m, cx, cy, s, kind, icon) {
    const h = s / 2, bl = s * .34, bh = s * .32, gap = s * .02;
    let o = '';
    if (icon) {
      const sh = [[cx - h - bl - s * .44, cy - bh * .32], [cx - h - bl + s * .02, cy - bh * .5], [cx - h - bl + s * .02, cy + bh * .5], [cx - h - bl - s * .44, cy + bh * .26]];
      const shank = pts => `<path d="${polyD(pts, m)}" fill="url(#silver)" stroke="#6d7686" stroke-width=".7" stroke-linejoin="round"/>`;
      o += shank(sh) + shank(sh.map(([x, y]) => [2 * cx - x, y]));
      o += `<path d="M${P2(m(sh[0][0], cy - bh * .03))} L${P2(m(sh[1][0], cy))} M${P2(m(2 * cx - sh[0][0], cy - bh * .03))} L${P2(m(2 * cx - sh[1][0], cy))}" stroke="#fff" stroke-width=".9" opacity=".8"/>`;
    }
    // platinum seats round the side stones, and the basket that shows above and below the centre stone
    const seat = dir => polyD([[cx + dir * (h - s * .04), cy - bh * .62], [cx + dir * (h + bl * .72), cy - bh * .56], [cx + dir * (h + bl + s * .05), cy], [cx + dir * (h + bl * .72), cy + bh * .56], [cx + dir * (h - s * .04), cy + bh * .62]], m);
    o += `<path d="${seat(1)}" fill="url(#silver)" stroke="#6d7686" stroke-width="${r2(s * .012)}"/><path d="${seat(-1)}" fill="url(#silver)" stroke="#6d7686" stroke-width="${r2(s * .012)}"/>`;
    o += `<path d="${polyD(squircle(cx, cy, h * 1.06, 48), m)}" fill="url(#silver)" stroke="#6d7686" stroke-width="${r2(s * .012)}"/>`;
    o += bullet(m, cx + h + gap, cy, bl, bh, 1) + bullet(m, cx - h - gap, cy, bl, bh, -1);
    o += cushion(m, cx, cy, s, kind);
    // four claws on the corners
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = m(cx + sx * h * .8, cy + sy * h * .8);
      o += `<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="${r2(s * .062)}" fill="url(#silver)" stroke="#6d7686" stroke-width="${r2(s * .012)}"/>`;
    }
    return o;
  }
  // the band across the front of the finger
  const fingerBand = (fill, st, y = 0, t = .9, half = 2.55) => {
    const xs = Array.from({ length: 9 }, (_, i) => -half + i * half / 4), bow = x => .28 * (1 - (x / half) ** 2);
    const pts = [...xs.map(x => [x, y - t / 2 + bow(x)]), ...xs.slice().reverse().map(x => [x, y + t / 2 + bow(x)])];
    return `<path d="${polyD(pts, ringP)}" fill="${fill}" stroke="${st}" stroke-width=".12" stroke-linejoin="round"/>` +
      `<path d="M${xs.map(x => P2(ringP(x, y - t * .12 + bow(x)))).join(' L')}" stroke="#fff" stroke-width=".16" opacity=".55" fill="none"/>`;
  };
  // a ring seen at three-quarters for the closet tile: a band, then whatever sits on top
  const bandIcon = (fill, st, cy = 60, rx = 30, ry = 13, w = 7) => `<ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${st}" stroke-width="${w + 2}"/><ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${fill}" stroke-width="${w}"/>` +
    `<path d="M${50 - rx * .8} ${cy + ry * .55} Q50 ${cy + ry * 1.25} ${50 + rx * .8} ${cy + ry * .55}" fill="none" stroke="#fff" stroke-width="1.6" opacity=".55"/>`;
  const addRing = (id, name, svg, icon) => { add('rings', id, name, svg); Object.assign(C.at(-1), { canon: true, icon: { vb: '0 0 100 100', svg: icon } }); };
  addRing('cushion-champ', 'Champagne Cushion Ring', fingerBand('url(#silver)', '#6d7686') + threeStone(ringP, 0, 0, 3.8, 'brilliant'), threeStone(idMap, 50, 50, 34, 'brilliant', true));
  addRing('cushion-oldmine', 'Old Mine Cushion Ring', fingerBand('url(#silver)', '#6d7686') + threeStone(ringP, 0, 0, 3.8, 'oldmine'), threeStone(idMap, 50, 50, 34, 'oldmine', true));
  addRing('band-gold', 'Gold Band', fingerBand('url(#gold)', '#9a7420', 0, 1.1), bandIcon('url(#gold)', '#9a7420'));
  addRing('stack', 'Stacked Bands', fingerBand('url(#gold)', '#9a7420', -.85, .62) + fingerBand('#e8a3a0', '#a8605c', 0, .62) + fingerBand('url(#silver)', '#6d7686', .85, .62),
    bandIcon('url(#silver)', '#6d7686', 70, 28, 11, 5) + bandIcon('#e8a3a0', '#a8605c', 60, 28, 11, 5) + bandIcon('url(#gold)', '#9a7420', 50, 28, 11, 5));
  addRing('heart-pink', 'Pink Heart Ring', fingerBand('url(#gold)', '#9a7420') + (() => { const c = ringP(0, .1); return `<path d="${heartPath(r2(c[0]), r2(c[1]), 2.7)}" fill="#ff6fb5" stroke="#b0417f" stroke-width=".18"/>` + sparkle(ringP(-.6, -.4), .5); })(),
    bandIcon('url(#gold)', '#9a7420', 64) + `<path d="${heartPath(50, 46, 22)}" fill="#ff6fb5" stroke="#b0417f" stroke-width="2" stroke-linejoin="round"/>` + sparkle([43, 40], 5));
  addRing('pearl', 'Pearl Ring', fingerBand('url(#gold)', '#9a7420') + (() => { const c = ringP(0, 0); return `<circle cx="${r2(c[0])}" cy="${r2(c[1])}" r="1.55" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".14"/>`; })(),
    bandIcon('url(#gold)', '#9a7420', 64) + '<circle cx="50" cy="46" r="15" fill="url(#pearl)" stroke="#bfb0aa" stroke-width="1.4"/>');

  // a ruby step-cut square in a gold bezel
  addRing('ruby-square', 'Ruby Square Ring', fingerBand('url(#gold)', '#9a7420', 0, .8) + (() => {
    const sq = h => [[-h, -h], [h, -h], [h, h], [-h, h]];
    let o = `<path d="${polyD(sq(1.75), ringP)}" fill="url(#gold)" stroke="#9a7420" stroke-width=".14" stroke-linejoin="round"/>`;
    o += `<path d="${polyD(sq(1.42), ringP)}" fill="#a10f2b" stroke="#5e0716" stroke-width=".1"/><path d="${polyD(sq(.8), ringP)}" fill="#e0405a" opacity=".85"/>`;
    let d = ''; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) d += `M${P2(ringP(sx * 1.42, sy * 1.42))} L${P2(ringP(sx * .8, sy * .8))} `;
    return o + `<path d="${d}" stroke="#ff9aa8" stroke-width=".1" opacity=".7"/>` + sparkle(ringP(-.5, -.55), .55);
  })(), bandIcon('url(#gold)', '#9a7420', 64) + '<rect x="33" y="25" width="34" height="34" rx="2.5" fill="url(#gold)" stroke="#9a7420" stroke-width="1.6"/><rect x="38" y="30" width="24" height="24" fill="#a10f2b" stroke="#5e0716" stroke-width="1"/><rect x="44" y="36" width="12" height="12" fill="#e0405a" opacity=".85"/><path d="M38 30 L44 36 M62 30 L56 36 M62 54 L56 48 M38 54 L44 48" stroke="#ff9aa8" stroke-width="1" opacity=".7"/>' + sparkle([44, 38], 6));
  // a wide gold signet engraved with a sunburst
  addRing('signet-star', 'Star Signet Ring', fingerBand('url(#gold)', '#9a7420', 0, 1.6) + (() => {
    const face = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return [2.05 * Math.cos(a), 1.75 * Math.sin(a)]; });
    let o = `<path d="${polyD(face, ringP)}" fill="url(#gold)" stroke="#8a6414" stroke-width=".16"/>`, d = '';
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; d += `M${P2(ringP(.35 * Math.cos(a), .35 * Math.sin(a)))} L${P2(ringP(1.25 * Math.cos(a), 1.1 * Math.sin(a)))} `; }
    const c = ringP(0, 0);
    return o + `<path d="${d}" stroke="#7a5a14" stroke-width=".22" stroke-linecap="round" opacity=".85"/><circle cx="${r2(c[0])}" cy="${r2(c[1])}" r=".3" fill="#7a5a14"/>` +
      `<path d="M${P2(ringP(-1.5, -.9))} Q${P2(ringP(-.6, -1.6))} ${P2(ringP(.5, -1.55))}" stroke="#fff6d0" stroke-width=".22" fill="none" opacity=".75"/>`;
  })(), bandIcon('url(#gold)', '#9a7420', 66, 30, 13, 10) + '<ellipse cx="50" cy="42" rx="26" ry="22" fill="url(#gold)" stroke="#8a6414" stroke-width="1.8"/>' +
    Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `<path d="M${f1(50 + 4.5 * Math.cos(a))} ${f1(42 + 4 * Math.sin(a))} L${f1(50 + 16 * Math.cos(a))} ${f1(42 + 13.5 * Math.sin(a))}" stroke="#7a5a14" stroke-width="2.4" stroke-linecap="round"/>`; }).join('') + '<circle cx="50" cy="42" r="3" fill="#7a5a14"/>');
  // a dark oval stone between two gold leaves, with a small pearl
  addRing('onyx-pearl', 'Onyx & Pearl Ring', fingerBand('url(#gold)', '#9a7420', 0, .8) + (() => {
    const leaf = sx => `<path d="${polyD([[sx * .9, .5], [sx * 2.1, -.2], [sx * 2.4, .9], [sx * 1.4, 1.5]], ringP)}" fill="url(#gold)" stroke="#8a6414" stroke-width=".12" stroke-linejoin="round"/>`;
    const oval = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [1.05 * Math.cos(a), 1.35 * Math.sin(a)]; });
    const hl = ringP(-.35, -.55), pp = ringP(1.35, -1.25);
    return leaf(-1) + leaf(1) + `<path d="${polyD(oval.map(([x, y]) => [x * 1.25, y * 1.18]), ringP)}" fill="url(#gold)" stroke="#8a6414" stroke-width=".12"/>` +
      `<path d="${polyD(oval, ringP)}" fill="#1a1016" stroke="#000" stroke-width=".08"/><ellipse cx="${r2(hl[0])}" cy="${r2(hl[1])}" rx=".32" ry=".2" fill="#fff" opacity=".7"/>` +
      `<circle cx="${r2(pp[0])}" cy="${r2(pp[1])}" r=".62" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".1"/>`;
  })(), bandIcon('url(#gold)', '#9a7420', 64) + '<path d="M37 50 L17 40 L13 57 L30 63 Z M63 50 L83 40 L87 57 L70 63 Z" fill="url(#gold)" stroke="#8a6414" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<ellipse cx="50" cy="46" rx="16" ry="19" fill="url(#gold)" stroke="#8a6414" stroke-width="1.4"/><ellipse cx="50" cy="46" rx="12.5" ry="15.5" fill="#1a1016"/><ellipse cx="45" cy="39" rx="4" ry="2.5" fill="#fff" opacity=".7"/><circle cx="69" cy="29" r="7.5" fill="url(#pearl)" stroke="#bfb0aa" stroke-width="1.2"/>');

  /* A gold necklace of three openwork fans on a fine chain, drawn on the canonical body. Each fan hangs from its
     straight top edge; five slots are cut through it (even-odd) so the skin shows between the ribs. */
  function fanPendant(cx, cy, rot, w = 10.4, h = 5.8) {
    const rx = w / 2, R = rot * Math.PI / 180, c = Math.cos(R), s = Math.sin(R);
    const m = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
    const E = (deg, k) => { const a = deg * Math.PI / 180; return [rx * k * Math.cos(a), h * k * Math.sin(a)]; };
    const arc = (k, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => E(a0 + (a1 - a0) * i / n, k));
    let d = polyD([[-rx, 0], [0, -.35], [rx, 0], ...arc(1, 0, 180, 24).slice(1, -1)], m);
    for (let i = 0; i < 5; i++) { const a0 = 8 + i * 32.8 + 3.4, a1 = a0 + 26; d += ' ' + polyD([...arc(.34, a0, a1, 3), ...arc(.78, a1, a0, 6)], m); }
    let o = `<path d="${d}" fill="url(#gold)" fill-rule="evenodd" stroke="#8a6414" stroke-width=".22" stroke-linejoin="round"/>`;
    for (let i = 0; i < 9; i++) { const p = m(...E(12 + i * 19.5, .89)); o += `<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r=".32" fill="#fff3c4" opacity=".75"/>`; }
    const q = m(0, .5);
    return o + `<circle cx="${r2(q[0])}" cy="${r2(q[1])}" r=".7" fill="#fff3c4" stroke="#8a6414" stroke-width=".15"/>`;
  }
  const fanChain = (() => {
    const d = `M184.5 209 Q179.2 200.5 177 184 M215.5 209 Q220.8 200.5 223 184`;
    return `<path d="${d}" fill="none" stroke="url(#gold)" stroke-width=".85" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7a5a14" stroke-width=".85" stroke-dasharray=".55 .55" opacity=".45"/>` +
      '<circle cx="194.45" cy="213.6" r=".6" fill="none" stroke="url(#gold)" stroke-width=".45"/><circle cx="205.55" cy="213.6" r=".6" fill="none" stroke="url(#gold)" stroke-width=".45"/>';
  })();
  add('jewelry', 'fan-gold', 'Gold Fan Necklace', fanChain + fanPendant(189.3, 211, 22) + fanPendant(200, 214.2, 0) + fanPendant(210.7, 211, -22), 56);
  Object.assign(C.at(-1), { canon: true, vb: '170 178 60 60' });

  // LACE & RUFFLES: a crinkled blouse with puff cap sleeves, a ruffled V placket, tiers of ruffles
  // over the bust and lace bands below it (design space, left half mirrored)
  function laceBlouse({ fill, lace, st, hem = 540, crop = false }) {
    const vx = y => 180 + (y - 258) * 20 / 76;     // left edge of the V opening
    const reach = { 276: 160, 294: 151, 312: 149, 330: 150 };
    let r = '';
    for (const y of [276, 294, 312, 330]) {
      const x0 = Math.min(198, vx(y) + 1.5), x1 = reach[y], n = 6;
      let d = `M${f1(x0)} ${y} L${x1} ${y + 3} L${x1 - .5} ${y + 14}`;
      for (let i = 0; i < n; i++) { const a = x1 - .5 + (x0 - x1 + .5) * i / n, b = x1 - .5 + (x0 - x1 + .5) * (i + 1) / n; d += ` Q${f1((a + b) / 2)} ${y + 20} ${f1(b)} ${y + 14}`; }
      r += g(d + ' Z', fill, { stroke: st, sw: 1.2, flat: true }) +
        line(Array.from({ length: n - 1 }, (_, i) => { const x = x1 + (x0 - x1) * (i + 1) / n; return `M${f1(x)} ${y + 5} L${f1(x + 1)} ${y + 16}`; }).join(' '), st, .9, .4);
    }
    // a scalloped frill standing along the V
    let fr = `M${f1(vx(256) - 3)} 256 L${f1(vx(336) - 3)} 336`;
    for (let i = 0; i < 8; i++) { const y1 = 336 - i * 10, y2 = y1 - 10, ym = (y1 + y2) / 2; fr += ` Q${f1(vx(ym) + 5.2)} ${ym} ${f1(vx(y2) + .8)} ${y2}`; }
    r += g(fr + ' Z', lace, { stroke: st, sw: .9, flat: true });
    let mid = '';
    for (const [y, h] of crop ? [[380, 6]] : [[372, 7], [398, 7], [436, 7]]) mid += g(bandD(y, h, 3), lace, { stroke: st, sw: 1, flat: true });
    if (!crop) mid += line(`M${f1(LX(386) - 3)} 386 Q200 392 ${f1(W - LX(386) + 3)} 386 M${f1(LX(414) - 3)} 414 Q200 420 ${f1(W - LX(414) + 3)} 414 M${f1(LX(462) - 3)} 462 Q200 468 ${f1(W - LX(462) + 3)} 462`, st, .9, .45);
    // the placket and its buttons; a long blouse opens into a slit below the hips
    const bot = crop ? 394 : hem - 34;
    mid += line(`M200 334 L200 ${bot}` + (crop ? '' : ` M200 ${bot} L195 ${hem + 4} M200 ${bot} L205 ${hem + 4}`), st, 1.3, .7);
    for (let y = 344; y < bot; y += 22) mid += `<circle cx="200" cy="${y}" r="2" fill="${lace}" stroke="${st}" stroke-width=".8"/>`;
    if (crop) {
      // the fronts knotted at the middle, two tails hanging
      mid += g('M188 394 Q200 386 212 394 Q214 407 200 411 Q186 407 188 394 Z', fill, { stroke: st, sw: 1.3 }) +
        g('M193 407 Q186 419 181 434 L189 436 Q194 423 199 410 Z', fill, { stroke: st, sw: 1.1 }) + g('M207 407 Q214 419 219 434 L211 436 Q206 423 201 410 Z', fill, { stroke: st, sw: 1.1 }) +
        line('M194 397 Q200 402 206 397', st, .9, .5);
    }
    return top({ fill, stroke: st, neck: 'v', hem: crop ? 402 : hem, sleeve: 345, puff: 10, extra: armclip(both(r) + mid) });
  }
  add('tops', 'lace-ruffle', 'Lace Ruffle Blouse', laceBlouse({ fill: 'url(#pat-crinkle-c)', lace: 'url(#pat-lace-c)', st: '#ad9a72' }));
  add('tops', 'lace-ruffle-blush', 'Lace Ruffle Blouse · Blush', laceBlouse({ fill: 'url(#pat-crinkle-p)', lace: 'url(#pat-lace-p)', st: '#c48593' }));
  add('tops', 'lace-tie', 'Tie-Front Lace Crop', laceBlouse({ fill: 'url(#pat-crinkle-c)', lace: 'url(#pat-lace-c)', st: '#ad9a72', crop: true }));
  // light-wash straight jeans, faded over the thighs and knees, stacking a little at the hem
  add('bottoms', 'straight-light', 'Straight-Leg Jeans · Light', g(pantsD({ waist: 446, hem: 905, wide: 5, pad: 5 }), 'url(#pat-denim-lw)', { stroke: '#4f6f96' }) +
    g(bandD(446, 11, 3), 'url(#pat-denim-lw)', { stroke: '#4f6f96', flat: true }) + jeansBits(446, '#4f6f96') +
    both(`<ellipse cx="${f1((LX(600) + IX(600)) / 2 - 3)}" cy="604" rx="10" ry="34" fill="#fff" opacity=".22" filter="url(#soft)"/><ellipse cx="${f1((LX(725) + IX(725)) / 2 - 3)}" cy="728" rx="8" ry="24" fill="#fff" opacity=".18" filter="url(#soft)"/>` +
      line('M190 562 L174 552 M191 574 L177 568', '#fff', 1.2, .5) + line(`M${f1(LX(878) - 9)} 878 Q170 884 ${f1(IX(878) + 4)} 878 M${f1(LX(878) - 10)} 891 Q170 897 ${f1(IX(878) + 5)} 891`, '#4f6f96', 1.1, .45)));
  // black felt slippers with a striped cat lying across each toe, its tail curling up the side
  addC('shoes', 'cat-slippers', 'Cat Slippers', both(
    g(soleD(2.6, 4), '#1b181c', { flat: true, stroke: '#0c0a0d' }) +
    g(bootD(896, 3, 4), 'url(#pat-felt)', { stroke: '#141215' }) +
    line(`M${f1(legO(897) - 3)} 897 Q${FX} 903 ${f1(legI(897) + 3)} 897`, '#5a555f', 1.8, .8) +
    '<ellipse cx="174" cy="926" rx="9.5" ry="4.6" fill="#f3efe6" stroke="#bdb6a8" stroke-width=".7"/>' +
    line('M170.2 922.2 L169.4 929.7 M173.6 921.6 L172.9 930.3 M177 921.9 L176.5 930 M180.2 923 L180 929', '#c9b23c', 1.6, 1) +
    '<path d="M183 925 Q189.4 922 187.6 915 Q187 911.6 184.6 912.6" fill="none" stroke="#f3efe6" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M157.6 918.6 L158.4 912.4 L162 916.6 Z M161.4 916.4 L164.6 912.2 L165.4 918.2 Z" fill="#f3efe6" stroke="#bdb6a8" stroke-width=".6"/>' +
    '<circle cx="161.4" cy="921" r="4.7" fill="#f3efe6" stroke="#bdb6a8" stroke-width=".7"/>' +
    '<circle cx="159.8" cy="920.4" r=".6" fill="#2a2629"/><circle cx="163" cy="920.4" r=".6" fill="#2a2629"/><circle cx="161.4" cy="922.4" r=".55" fill="#e889a0"/>' +
    '<ellipse cx="168.6" cy="930.4" rx="1.9" ry="1.2" fill="#f3efe6"/><ellipse cx="179.4" cy="930.4" rx="1.9" ry="1.2" fill="#f3efe6"/>'));
  // tiny gold hoops that hug the earlobe
  add('jewelry', 'huggies-gold', 'Gold Huggie Hoops', both('<circle cx="127.5" cy="184.6" r="5.4" fill="none" stroke="url(#gold)" stroke-width="2.6"/><path d="M123.3 182 A5.4 5.4 0 0 1 128.8 179.4" stroke="#fff6c8" stroke-width=".9" fill="none" opacity=".8"/>'), 86);
  Object.assign(C.at(-1), { icon: { vb: '0 0 100 100', svg: [30, 70].map(x => `<circle cx="${x}" cy="52" r="15" fill="none" stroke="url(#gold)" stroke-width="7"/><path d="M${x - 11} 45 A15 15 0 0 1 ${x + 4} 37.6" stroke="#fff6c8" stroke-width="2.4" fill="none" opacity=".8"/>`).join('') } });
  // a hand-tied bouquet: hydrangea, pink roses and yellow mums in kraft paper; the hand grips the wrap
  addBag('bouquet', 'Flower Bouquet', (() => {
    const hyd = (x, y, r) => { let s = `<circle cx="${x}" cy="${y}" r="${r}" fill="#f1eee6" stroke="#cfc8b8" stroke-width=".8"/>`; const R = rng(x * 7 + y); for (let i = 0; i < 9; i++) { const a = R() * Math.PI * 2, d = R() * r * .72, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d; s += `<path d="M${f1(cx - 2.2)} ${f1(cy)} L${f1(cx + 2.2)} ${f1(cy)} M${f1(cx)} ${f1(cy - 2.2)} L${f1(cx)} ${f1(cy + 2.2)}" stroke="#d9d2c2" stroke-width="1.6" stroke-linecap="round"/><circle cx="${f1(cx)}" cy="${f1(cy)}" r=".6" fill="#b9c79a"/>`; } return s; };
    const rose = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4a6b9" stroke="#c4627b" stroke-width=".9"/><path d="M${x - r * .5} ${y} Q${x} ${y - r * .7} ${x + r * .5} ${y} Q${x} ${y + r * .55} ${x - r * .25} ${y - r * .05} Q${x} ${y - r * .3} ${x + r * .2} ${y}" fill="none" stroke="#c4627b" stroke-width=".9"/>`;
    const mum = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6d34a" stroke="#c99a18" stroke-width=".8"/>` + line(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return `M${f1(x + Math.cos(a) * r * .35)} ${f1(y + Math.sin(a) * r * .35)} L${f1(x + Math.cos(a) * r * .92)} ${f1(y + Math.sin(a) * r * .92)}`; }).join(' '), '#c99a18', .8, .8);
    const leaf = (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="3.6" fill="#5f8f4e" stroke="#3f6a33" stroke-width=".7" transform="rotate(${a} ${x} ${y})"/>`;
    const wrap = backPart(g('M44 566 L100 566 L80 652 L64 652 Z', '#dcc6a2', { stroke: '#a88a5e', sw: 1.2 }) + line('M72 566 L71 652', '#a88a5e', 1, .5) +
      g('M64 612 L80 612 L79 620 L65 620 Z', '#f4a6b9', { stroke: '#c4627b', sw: .8, flat: true }));
    return wrap + leaf(40, 556, -30) + leaf(104, 556, 30) + leaf(52, 528, -60) +
      hyd(56, 548, 15) + hyd(90, 546, 14) + hyd(73, 520, 14) + rose(72, 550, 9) + rose(44, 532, 7) + rose(100, 527, 7) +
      mum(85, 563, 7) + mum(58, 566, 6.5) + mum(64, 505, 6) + rose(92, 506, 6);
  })(), '20 490 110 175');


  /* ---------- RUNWAY: pieces after the silhouettes, prints and colours that defined the 2016, 2019 and 2026
     collections (no names, logos or monograms), and a set of originals. it.era groups them in the closet. ---------- */
  const inEra = (era, fn) => { const n = C.length; fn(); for (let i = n; i < C.length; i++) C[i].era = era; };
  const fitBody = s => s.replace(/<path /g, '<path data-fit="body" ');
  // a shape written round (0, 0), moved to (x, y) and scaled; absolute M/L/C/Q pairs only, so it maps like any path
  const xf = (d, x, y, s = 1) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${f1(x + a * s)} ${f1(y + b * s)}`);
  const miniBow = (x, y, s, fill, st) =>
    g(xf('M0 0 C-6 -8 -15 -7 -15 -1 C-15 5 -7 6 0 0 Z M0 0 C6 -8 15 -7 15 -1 C15 5 7 6 0 0 Z', x, y, s), fill, { stroke: st, sw: 1.1, flat: true }) +
    g(xf('M-1.5 1 L-6 13 L-2 11.5 Z M1.5 1 L6 13 L2 11.5 Z', x, y, s), fill, { stroke: st, sw: .9, flat: true }) +
    `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(2.8 * s)}" ry="${f1(3.2 * s)}" fill="${String(fill).startsWith('url') ? st : dk(fill, .12)}" stroke="${st}" stroke-width=".9"/>`;
  const qpt = (p0, c, p2, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p2[1]];
  // n points evenly spaced (by length) along a quadratic curve, each with the curve's direction there
  function alongQ(p0, c, p2, n) {
    const pts = [], len = [0];
    for (let i = 0; i <= 100; i++) { pts.push(qpt(p0, c, p2, i / 100)); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const out = []; let j = 0;
    for (let k = 0; k < n; k++) {
      const d = len[100] * k / (n - 1); while (j < 99 && len[j + 1] < d) j++;
      const u = (d - len[j]) / ((len[j + 1] - len[j]) || 1), a = pts[j], b = pts[j + 1];
      out.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) });
    }
    return out;
  }
  // the left edge of a skirt from skirt() at height y (below the hips it runs straight out to the hem)
  const skX = (y, hem, flare) => y <= 505 ? LX(y) - 3 : LX(505) - 3 - flare * (.12 + .88 * (y - 505) / Math.max(1, hem - 505));
  // a sleeve that starts partway down the arm, for off-the-shoulder styles
  function sleeveFrom(y0, len, { pad = 3, puff = 0 } = {}) {
    const o = [[AO(y0) - pad - puff, y0], ...ARM_O.filter(p => p[1] > y0 + 8 && p[1] < len - 6).map(p => [p[0] - pad - (p[1] < 380 ? puff : 0), p[1]]), [AO(len) - pad, len]];
    const iy = Math.max(y0 + 14, 336);
    const i = [[AI(iy) + pad, iy], ...ARM_I.filter(p => p[1] > iy + 8 && p[1] < len - 6).map(p => [p[0] + pad, p[1]]), [AI(len) + pad, len]];
    const d = M(o[0]) + cr(o) + L(i.at(-1)) + cr(rev(i)) + ' Z';
    SLV.push(d);
    return d;
  }
  const cuffD = (y, h, p) => M([AO(y) - p, y]) + L([AI(y) + p, y]) + L([AI(y + h) + p - .5, y + h]) + L([AO(y + h) - p + .5, y + h]) + ' Z';
  const hemLine = (y, p, dip = 6) => `M${f1(LX(y) - p)} ${y} Q200 ${y + dip} ${f1(W - LX(y) + p)} ${y}`;

  /* ----- 2016: souvenir bombers, off-the-shoulder ruffles, pyjama satin, metallic pleats, sock boots, 90s chokers ----- */
  inEra('2016', () => {
    function bomber({ fill, st, rib, stripe, hem = 446, extra = '', sleeveArt = '' }) {
      const y1 = hem - 14, r1 = y1 + 5.5, r2 = y1 + 10;
      return backPart(g('M174 244 Q200 232 226 244 L228 272 Q200 262 172 272 Z', rib, { stroke: st, flat: true })) +
        both(g(sleeveD(534, { pad: 8, puff: 3 }), fill, { stroke: st, gloss: true }) + g(cuffD(528, 16, 7), rib, { stroke: st, flat: true }) +
          line(`M${f1(AO(533) - 6.5)} 533 L${f1(AI(533) + 6.5)} 533 M${f1(AO(538) - 6.5)} 538 L${f1(AI(538) + 6.5)} 538`, stripe, 1.5, .95) + sleeveArt) +
        armclip(g(torsoD({ hem: hem - 6, neck: 'crew', pad: 7 }), fill, { stroke: st, gloss: true }) +
          g(bandD(y1, 15, 6), rib, { stroke: st, flat: true }) + line(hemLine(r1, 6) + ' ' + hemLine(r2, 6), stripe, 1.8, .95) +
          g('M181 254 Q200 271 219 254 L218 262 Q200 280 182 262 Z', rib, { stroke: st, flat: true }) + line('M181.5 258 Q200 275 218.5 258', stripe, 1.4, .9) +
          line(`M200 272 L200 ${y1}`, '#d9b45a', 2, .95) + '<rect x="197.6" y="271" width="4.8" height="8" rx="1.4" fill="#d9b45a" stroke="#8a6414" stroke-width=".5"/>' + extra);
    }
    const rose = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e8436e" stroke="#9c1f45" stroke-width=".9"/>` +
      line(`M${x - r * .55} ${y} Q${x} ${y - r * .85} ${x + r * .55} ${y} Q${x + r * .1} ${y + r * .6} ${x - r * .3} ${y + r * .15} Q${x} ${y - r * .3} ${x + r * .2} ${y}`, '#9c1f45', 1, .85);
    const leaf = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#4fa36a" stroke="#2c6b40" stroke-width=".7"/>`;
    add('jackets', 'bomber-souvenir', 'Embroidered Satin Bomber', bomber({ fill: 'url(#satin-b)', st: '#0b070c', rib: '#2a1d30', stripe: '#e8436e',
      extra: leaf(157, 351, 5, 2.6) + leaf(176, 352, 5, 2.6) + rose(166, 342, 7.5) + rose(156, 332, 4.6) +
        `<path d="${starPath(234, 330, 6.5, 2.8)}" fill="#f3c94f" stroke="#a37a1c" stroke-width=".7"/><path d="${starPath(245, 346, 4, 1.8)}" fill="#f3c94f" stroke="#a37a1c" stroke-width=".6"/><path d="${starPath(228, 350, 3, 1.3)}" fill="#ffd0e0"/>`,
      sleeveArt: `<path d="${heartPath(125, 402, 5.5)}" fill="#e8436e" stroke="#9c1f45" stroke-width=".8"/>` }));

    // off-the-shoulder: a gathered flounce across the upper arms over a fitted bodice
    function bardot(fill, st, hem = 430) {
      const x0 = AO(304) - 6, x1 = AO(350) - 10, n = 12;
      const yb = x => 350 + 9 * (1 - Math.pow((x - 200) / (200 - x1), 2));
      let d = `M${f1(x0)} 304 Q200 314 ${f1(W - x0)} 304 L${f1(W - x1)} ${f1(yb(W - x1))}`;
      for (let i = 0; i < n; i++) {
        const a = W - x1 - (W - 2 * x1) * i / n, b = W - x1 - (W - 2 * x1) * (i + 1) / n, m = (a + b) / 2;
        d += ` Q${f1(m)} ${f1(yb(m) + 8)} ${f1(b)} ${f1(yb(b))}`;
      }
      let folds = '';
      for (let i = 1; i < n; i++) { const t = i / n, xt = x0 + (W - 2 * x0) * t, xb = x1 + (W - 2 * x1) * t; folds += `M${f1(xt)} ${f1(306 + 20 * t * (1 - t))} L${f1(xb)} ${f1(yb(xb) + 3)} `; }
      return armclip(g(torsoD({ hem, neck: 'bandeau', pad: 3 }), fill, { stroke: st })) +
        sleeves(both(g(sleeveFrom(322, 372, { pad: 5, puff: 6 }), fill, { stroke: st }))) +
        g(d + ' Z', fill, { stroke: st }) + line(folds, st, 1.1, .4) + line(`M${f1(x0 + 2)} 307 Q200 317 ${f1(W - x0 - 2)} 307`, st, 1.3, .45);
    }
    add('tops', 'bardot-stripe', 'Bardot Ruffle Top · Stripe', bardot('url(#pat-breton)', '#1a2a5c'));

    // an oversized hoodie: the hood lies behind the neck, kangaroo pocket, white drawcords
    function hoodie(fill, st, rib) {
      return backPart(g('M150 290 C146 258 164 232 200 230 C236 232 254 258 250 290 Q200 270 150 290 Z', dk(fill, .1), { stroke: st })) +
        both(g(sleeveD(546, { pad: 8, puff: 2 }), fill, { stroke: st }) + g(cuffD(540, 16, 6), rib, { stroke: st, flat: true }) +
          line(`M${f1(AO(546) - 5)} 546 L${f1(AI(546) + 5)} 546 M${f1(AO(551) - 5)} 551 L${f1(AI(551) + 5)} 551`, st, .9, .35)) +
        armclip(g(torsoD({ hem: 490, neck: 'crew', pad: 9 }), fill, { stroke: st }) + g(bandD(482, 15, 8), rib, { stroke: st, flat: true }) +
          g('M164 418 L236 418 Q243 446 248 474 Q200 480 152 474 Q157 446 164 418 Z', fill, { stroke: st }) + line('M166 422 Q162 446 155 466 M234 422 Q238 446 245 466', st, 1.2, .5) +
          g('M182 258 Q200 276 218 258 L219 265 Q200 285 181 265 Z', dk(fill, .06), { stroke: st, flat: true }) +
          line('M190 270 Q189 300 188 326 M210 270 Q211 300 212 328', '#ffffff', 2.2, .95) +
          `<rect x="186.3" y="324" width="3.4" height="7" rx="1" fill="#f4f0f6" stroke="${st}" stroke-width=".6"/><rect x="210.3" y="326" width="3.4" height="7" rx="1" fill="#f4f0f6" stroke="${st}" stroke-width=".6"/>`);
    }
    add('tops', 'hoodie-rose', 'Oversized Hoodie · Rose', hoodie('#f2b8c4', '#b0707e', '#eaa8b6'));

    // pyjama satin with contrast piping
    add('tops', 'piped-satin', 'Piped Satin Shirt · Emerald', jacket({ fill: 'url(#satin-e)', stroke: '#083a29', hem: 470, pad: 5, lapel: 'notch', closed: true, sleeve: 548, gloss: true,
      extra: both(line('M186 257 L158 300 L171 311 L177 372', '#fff', 1.8, .95, ' stroke-linejoin="round"') + line(`M${f1(AO(538) - 5)} 538 L${f1(AI(538) + 5)} 538`, '#fff', 1.8, .95)) +
        armclip(both(line(`M${f1(LX(470) - 5)} 470 Q${f1((LX(470) - 5 + 203) / 2)} 476 203 470`, '#fff', 1.8, .95)) + line('M203 384 L203 470', '#fff', 1.6, .9) +
          [400, 426, 452].map(y => `<circle cx="200" cy="${y}" r="2.6" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".6"/>`).join('') +
          line('M222 336 L240 336 L240 354 Q231 358 222 354 Z', '#fff', 1.6, .95)) }));

    add('bottoms', 'midi-metallic', 'Metallic Pleated Midi · Rose Gold', skirt({ fill: 'url(#rosegold)', stroke: '#9a6a58', waist: 432, hem: 735, flare: 34, pleat: 16, gloss: true }));

    // straight jeans cropped above the ankle, frayed hem, knees ripped through to white threads
    add('bottoms', 'jeans-frayed', 'Frayed Hem Jeans', g(pantsD({ waist: 446, hem: 852, wide: 6, pad: 5 }), 'url(#pat-denim)', { stroke: '#2c4a78' }) +
      g(bandD(446, 11, 3), 'url(#pat-denim)', { stroke: '#2c4a78', flat: true }) + jeansBits(446, '#2c4a78') +
      both(`<ellipse cx="173" cy="702" rx="9.5" ry="5.6" fill="#eef3fa" stroke="#9fb6d6" stroke-width=".8"/>` + line('M165 699 L181 699 M164.5 702 L181.5 702 M165 705 L181 705', '#ffffff', 1.1, .95) +
        line(Array.from({ length: 17 }, (_, i) => { const x = 154 + i * 2.6; return `M${f1(x)} 851 L${f1(x + (i % 3 - 1) * .8)} ${857 + (i % 2) * 2}`; }).join(' '), '#dfe9f6', 1.1, .9) +
        line('M153.5 849 L196 849', '#b4cbea', 1.6, .7)));

    // a sleek stretch-knit boot that hugs the ankle
    addC('shoes', 'sockboots', 'Sock Boots · Black', (() => { const T = yC(800), xs = (y, k) => legO(y) - 2.6 + k * (legI(y) - legO(y) + 5.2); return both(
      g(soleD(3.2, 4), '#141015', { flat: true, stroke: '#0b070c' }) + g(bootD(T, 2.6, 2, 3.2), '#2a2030', { stroke: '#0b070c' }) +
      line([.22, .42, .62, .82].map(k => `M${f1(xs(T + 4, k))} ${f1(T + 4)} L${f1(xs(878, k))} 878`).join(' '), '#4a3f52', 1.1, .8) +
      line(strapLine(T + 3, 2.4, 2), '#5a4d60', 2, .9) + `<ellipse cx="165" cy="930" rx="5" ry="2.4" fill="#fff" opacity=".3"/>`); })());

    // a fluffy band across the foot on a flat slide; the toes stay out
    addC('shoes', 'slides-fur', 'Fur Slide Mules · Pink', (() => {
      const puffs = (y, r, n) => Array.from({ length: n }, (_, i) => { const a = legO(y) - 5, b = legI(y) + 5, x = a + i * (b - a) / (n - 1); return `<circle cx="${f1(x)}" cy="${f1(y + Math.sin(i / (n - 1) * Math.PI) * 2.4)}" r="${r}" fill="#ffd0e6" stroke="#e58cb8" stroke-width="1"/>`; }).join('');
      return both(g(soleD(2, 5), '#f6dbe7', { flat: true, stroke: '#c99aae' }) + g(strapC(898, 25, 5, 4), 'url(#pat-fur)', { stroke: '#c05a96' }) + puffs(898, 5, 7) + puffs(922, 4.4, 7));
    })());

    addC('shoes', 'flats-laceup', 'Lace-Up Ballet Flats', both(
      g(soleD(2.2, 3), '#d98aa4', { flat: true, stroke: '#a85a76' }) + g(bootD(916, 2.2, 7), '#f9c9d6', { stroke: '#c0708c', gloss: true }) +
      line((() => { let d = ''; for (let y = 908; y > 850; y -= 15) d += `M${f1(legO(y) + 1)} ${y} L${f1(legI(y - 15) - 1)} ${y - 15} M${f1(legI(y) - 1)} ${y} L${f1(legO(y - 15) + 1)} ${y - 15} `; return d; })(), '#e88aa6', 2.8, 1) +
      miniBow((legO(845) + legI(845)) / 2, 845, .8, '#f2a7ba', '#c0708c')));

    // the stretchy 90s lattice choker
    add('jewelry', 'choker-tattoo', 'Tattoo Choker', (() => {
      const top = x => { const t = (x - 183) / 34; return 242.5 + 14 * t * (1 - t); }, h = 9.5;
      let a = '', b = '';
      for (let i = 0; i <= 12; i++) { const x = 183 + 34 * i / 12; a += (i ? 'L' : 'M') + f1(x) + ' ' + f1(top(x) + (i % 2 ? h : 0)) + ' '; b += (i ? 'L' : 'M') + f1(x) + ' ' + f1(top(x) + (i % 2 ? 0 : h)) + ' '; }
      return line(a + b, '#1b1220', 1.1, 1) + line(`M183 242.5 Q200 249.5 217 242.5 M183 ${242.5 + h} Q200 ${249.5 + h} 217 ${242.5 + h}`, '#1b1220', 1.4, 1);
    })(), 56);

    add('glasses', 'aviator-mirror', 'Mirrored Aviators', temple('#c99a2e') + both('<path d="M142 149 C155 142 180 142 191 148 C194 163 186 181 168 181 C152 181 139 167 142 149 Z" fill="url(#mirror)" opacity=".92" stroke="#c99a2e" stroke-width="1.8"/>' +
      line('M150 152 C158 147 170 146 178 148', '#fff', 2, .6)) + line('M190 149 Q200 144 210 149', '#c99a2e', 1.8, 1) + line('M191 155 L209 155', '#c99a2e', 1.4, 1));

    addBag('cross-patch', 'Patch Crossbody', crossbody('#231a27', '#0b070c', '#0b070c') + armclip(
      `<path d="${heartPath(257, 469, 6.5)}" fill="#ff4fae" stroke="#ffd6ec" stroke-width="1" stroke-dasharray="1.6 1.2"/>` +
      `<path d="${starPath(298, 439, 7.5, 3.2)}" fill="#ffd84a" stroke="#c99a2e" stroke-width="1"/>` + smiley(291, 471, 6.5) +
      '<path d="M256 432 L262 432 L258.5 439 L263 439 L254.5 450 L257 441.5 L252.5 441.5 Z" fill="#7fc4ff" stroke="#2c6aa0" stroke-width=".7"/>'), '222 380 110 110');

    add('hats', 'felt-hat', 'Wide-Brim Felt Hat', g('M148 98 C142 60 160 32 200 33 C240 32 258 60 252 98 Z', '#2a2030', { stroke: '#0b070c' }) + line('M180 38 Q200 50 220 38', '#0b070c', 2, .55) +
      g('M147 82 L253 82 L253 98 L147 98 Z', '#c9a87a', { stroke: '#7a5a3a', flat: true }) +
      g('M32 104 C70 90 140 94 200 94 C260 94 330 90 368 104 C358 122 290 133 200 133 C110 133 42 122 32 104 Z', '#2a2030', { stroke: '#0b070c' }) + line('M52 108 C100 118 300 118 348 108', '#5a4d60', 1.6, .7));

    add('dresses', 'bardot-gingham', 'Bardot Midi Dress · Gingham', skirt({ fill: 'url(#pat-gingham-r)', stroke: '#8a1424', waist: 430, hem: 745, flare: 34, band: false, pleat: 6 }) +
      bardot('url(#pat-gingham-r)', '#8a1424', 440) + g(bandD(428, 9, 4), '#e0263f', { stroke: '#8a1424', flat: true }));
  });

  /* ----- 2019: neon, tie-dye, prairie dresses, padded headbands, dad sneakers, micro bags, chunky chains ----- */
  inEra('2019', () => {
    add('bottoms', 'bike-neon', 'Bike Shorts · Neon Lime', g(pantsD({ waist: 440, hem: 630, pad: 1.5 }), '#c6f432', { stroke: '#6f8f10', gloss: true }) +
      g(bandD(440, 13, 1.5), '#b5e61d', { stroke: '#6f8f10', flat: true }) + both(line(`M${f1(LX(470) - 1)} 470 L${f1(LX(624) - 1.5)} 624`, '#ffffff', 1.4, .45)));
    add('bottoms', 'slip-leo', 'Leopard Slip Skirt', skirt({ fill: 'url(#pat-cheetah)', stroke: '#5a3a1f', waist: 436, hem: 775, flare: 20, band: false, gloss: true,
      extra: line('M182 470 Q178 620 174 770 M222 470 Q226 620 230 770', '#fff', 2.2, .22) }));
    add('jackets', 'blazer-oversize', 'Oversized Blazer · Lavender', jacket({ fill: '#c8b6e8', stroke: '#6f5a9a', hem: 600, pad: 9, puff: 4, sleeve: 562,
      extra: armclip(both('<circle cx="171" cy="430" r="3.6" fill="#6f5a9a" stroke="#fff" stroke-width=".8"/><circle cx="171" cy="470" r="3.6" fill="#6f5a9a" stroke="#fff" stroke-width=".8"/>' +
        g('M136 520 L168 520 L168 530 L135 530 Z', '#bba6e0', { stroke: '#6f5a9a', flat: true }))) }));
    add('tops', 'tee-tiedye', 'Tie-Dye Tee', top({ fill: 'url(#pat-tiedye)', stroke: '#a9619f', hem: 462, sleeve: 376, pad: 6 }));

    // the prairie dress: ruffled high collar, big puff sleeves, a tiered midi skirt
    add('dresses', 'prairie', 'Prairie Dress · Ditsy Floral', (() => {
      const fill = 'url(#pat-ditsy)', st = '#5f73a6', hem = 795, waist = 410, flare = 46;
      const tier = y => { const x = skX(y, hem, flare); return `M${f1(x)} ${y} Q200 ${y + 9} ${f1(W - x)} ${y}`; };
      let frill = 'M182 258 Q200 276 218 258 L219 250';
      for (let i = 0; i < 8; i++) { const a = 219 - 38 * i / 8, b = 219 - 38 * (i + 1) / 8; frill += ` Q${f1((a + b) / 2)} 243 ${f1(b)} 250`; }
      return skirt({ fill, stroke: st, waist, hem, flare, band: false, extra: line(tier(575) + ' ' + tier(688), st, 1.4, .6) }) +
        top({ fill, stroke: st, neck: 'crew', hem: waist + 10, sleeve: 372, puff: 14 }) + g(bandD(waist, 8, 4), '#e0566b', { stroke: '#8a2a3a', flat: true }) +
        g(frill + ' Z', fill, { stroke: st, sw: 1.2, flat: true }) + sleeves(both(g(cuffD(364, 8, 3), '#fbf3e4', { stroke: st, flat: true })));
    })());

    add('hats', 'band-padded', 'Padded Headband · Pearl', (() => {
      const HB = 'M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142';
      return line(HB, '#140c18', 31, 1) + line(HB, '#33243a', 26, 1) + line('M134 108 C142 72 172 54 200 54', '#fff', 6, .2) +
        Array.from({ length: 11 }, (_, i) => { const t = .06 + i * .088, a = Math.PI * (1 - t); return `<circle cx="${f1(200 + 76 * Math.cos(a))}" cy="${f1(110 - 64 * Math.sin(a))}" r="${i % 2 ? 3.4 : 4.6}" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".6"/>`; }).join('');
    })());

    addC('shoes', 'sneaker-dad', 'Chunky Dad Sneakers', both(
      g(soleD(6.5, 17), '#f7f4fa', { stroke: '#a49bb0', flat: true }) +
      line(`M143 ${FLOOR_Y + 8} Q${FX} ${FLOOR_Y + 22} 200 ${FLOOR_Y + 8}`, '#b9a6ff', 3.4, .95) + line(`M144 ${FLOOR_Y + 15} Q${FX} ${FLOOR_Y + 27} 199 ${FLOOR_Y + 15}`, '#9ad8ff', 2, .85) +
      g(bootD(876, 5.6, 3, 6.4), '#ffffff', { stroke: '#a49bb0' }) + g(bootD(922, 5.6, 3, 6.4), '#e4dff0', { stroke: '#a49bb0', flat: true }) +
      g(strapC(901, 10, 6, 3), '#c7b6ff', { stroke: '#8a74d6', flat: true }) + `<ellipse cx="${FX}" cy="877.5" rx="12" ry="4.2" fill="#d9d2e6"/>` +
      line([885, 892].map(y => `M${FX - 7} ${y} L${FX + 7} ${y + 1}`).join(' '), '#8f86a0', 2.2, .9)));

    addC('shoes', 'sandals-puffy', 'Puffy Padded Sandals · Lime', (() => { const c = '#a6e22e', st = '#5f8a10', seam = (y, h, pad) => { const a = legO(y + h / 2) - pad, b = legI(y + h / 2) + pad; return line([.25, .5, .75].map(k => `M${f1(a + (b - a) * k)} ${f1(y + 1.5)} L${f1(a + (b - a) * k)} ${f1(y + h + 1)}`).join(' '), st, 1, .5); };
      return both(g(soleD(1.8, 6), '#2b2430', { flat: true, stroke: '#0b070c' }) + g(strapC(881, 5, 1.6, 2), c, { stroke: st, flat: true }) +
        g(strapC(895, 13, 4.2, 3.5), c, { stroke: st, gloss: true }) + seam(895, 13, 4.2) + g(strapC(915, 12, 4.6, 4), c, { stroke: st, gloss: true }) + seam(915, 12, 4.6)); })());

    addC('shoes', 'boots-snake', 'Snakeskin Ankle Boots', (() => { const T = yC(838); return both(
      g(soleD(4.4, 5), '#3a2f22', { flat: true, stroke: '#1e1810' }) + g(bootD(T, 4, 2, 4.4), 'url(#pat-python)', { stroke: '#5a4a30' }) +
      g(strapC(T, 6, 4.6, 2), '#8a7350', { stroke: '#5a4a30', flat: true }) + line(`M${f1(legO(T + 24) + 1)} ${f1(T + 24)} L${f1(legO(870) + 1)} 870`, '#fff', 2.4, .3)); })());

    addBag('micro-croc', 'Micro Bag · Pink Croc', backPart('<path d="M62 603 C57 574 64 556 71.5 556 C79 556 86 574 81 603" fill="none" stroke="#e0559f" stroke-width="3.2" stroke-linecap="round"/>') +
      g('M59 600 L84 600 Q88.5 600 89 605 L90 626 Q90 631 85 631 L58 631 Q53 631 53 626 L54 605 Q54.5 600 59 600 Z', 'url(#pat-croc-p)', { stroke: '#b0417f', gloss: true }) +
      g('M56 600 L87 600 Q89 600 89 603 L89 611 Q71.5 619 54 611 L54 603 Q54 600 56 600 Z', 'url(#pat-croc-p)', { stroke: '#b0417f', flat: true }) +
      '<circle cx="71.5" cy="613" r="2.4" fill="url(#gold)" stroke="#9a7420" stroke-width=".6"/>', '38 546 68 92');

    addBag('pouch-mint', 'Cloud Pouch · Mint', backPart(g('M61 600 C59 588 64 578 71.5 578 C79 578 84 588 82 600 Z', '#9fe3c6', { stroke: '#4f9f84', flat: true })) +
      g('M40 614 C36 600 54 595 71.5 598 C89 595 107 600 103 614 C109 636 98 656 71.5 657 C45 656 34 636 40 614 Z', '#a8ecd1', { stroke: '#4f9f84', gloss: true }) +
      line('M64 600 Q54 612 46 628 M68 600 Q63 620 60 646 M75 600 Q80 620 83 646 M79 600 Q89 612 97 628', '#4f9f84', 1.3, .55), '26 568 92 96');

    add('jewelry', 'chain-chunky', 'Chunky Chain Necklace', alongQ([181, 255], [200, 302], [219, 255], 13).map(({ x, y, ang }, i) => {
      const rx = 4.2, ry = i % 2 ? 1.1 : 2.7; let d = '';
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, u = rx * Math.cos(a), v = ry * Math.sin(a); d += (k ? 'L' : 'M') + f1(x + u * Math.cos(ang) - v * Math.sin(ang)) + ' ' + f1(y + u * Math.sin(ang) + v * Math.cos(ang)) + ' '; }
      return `<path d="${d}Z" fill="none" stroke="#c99a2e" stroke-width="${i % 2 ? 2.6 : 2.1}"/><path d="${d}Z" fill="none" stroke="#ffe9a0" stroke-width=".7" opacity=".8"/>`;
    }).join(''), 56);

    add('glasses', 'rect-tiny', 'Tiny Rectangle Shades', backPart(line('M147 153 L127 149 M253 153 L273 149', '#1d1520', 3, 1)) +
      both('<rect x="147" y="150" width="38" height="15" rx="3" fill="#1d1520" fill-opacity=".9" stroke="#0b070c" stroke-width="2"/>' + line('M152 153.5 L164 152.5', '#fff', 1.6, .5)) + line('M185 156 Q200 151 215 156', '#0b070c', 2.4, 1));

    add('bottoms', 'paperbag-leather', 'Paperbag Leather Pants', (() => {
      const w = 424, x0 = LX(410) - 6;
      let gath = ''; for (let i = 1; i < 14; i++) { const x = x0 + (W - 2 * x0) * i / 14; gath += `M${f1(x)} ${f1(411 - 3 * Math.sin(i / 14 * Math.PI))} L${f1(x + (x < 200 ? 1.5 : -1.5))} ${w + 2} `; }
      return g(pantsD({ waist: w, hem: 884, pad: 4 }), '#3b2418', { stroke: '#1e1008' }) +
        g(`M${f1(x0)} 410 Q200 404 ${f1(W - x0)} 410 L${f1(W - LX(w) + 4)} ${w} Q200 ${w + 7} ${f1(LX(w) - 4)} ${w} Z`, '#3b2418', { stroke: '#1e1008', flat: true }) +
        line(gath, '#1e1008', 1, .5) + g(bandD(w, 11, 4), '#2e1a10', { stroke: '#1e1008', flat: true }) + miniBow(200, w + 8, 1, '#8a5a3a', '#3a2010') +
        both(line('M174 520 L172 880', '#6b4a36', 1.3, .5) + line('M150 560 Q146 700 160 860', '#a07a60', 2.4, .35));
    })());
  });

  /* ----- 2026: boho suede and fringe, butter yellow, chocolate, polka dots, bubble hems, barrel jeans, capris,
     mesh flats, jellies, kitten heels, slouchy bags, charms, sporty wraps ----- */
  inEra('2026', () => {
    add('jackets', 'suede-fringe', 'Suede Fringe Jacket', (() => {
      let f = '';
      for (let x = 152; x <= 176; x += 2.6) { const y = 331 + (x - 150) * .14; f += `M${f1(x)} ${f1(y)} L${f1(x - .6)} ${f1(y + 30)} `; }
      for (let x = LX(470) - 4; x <= 176; x += 2.6) f += `M${f1(x)} 474 L${f1(x - .8)} 503 `;
      let sf = ''; for (let y = 334; y <= 530; y += 5.5) sf += `M${f1(AO(y) - 6)} ${y} L${f1(AO(y) - 15)} ${y + 9} `;
      return jacket({ fill: 'url(#pat-suede-tan)', stroke: '#6b4a2a', hem: 470, pad: 6, lapel: 'collar', sleeve: 552,
        extra: both(line(sf, '#6b4a2a', 2, .9) + line(sf, '#e2b887', 1.1, 1)) + armclip(both(line('M150 330 Q164 336 177 334', '#6b4a2a', 1.4, .8) + line(f, '#6b4a2a', 2, .9) + line(f, '#e2b887', 1.1, 1))) });
    })());

    add('jackets', 'coat-furcollar', 'Fur Collar Coat · Chocolate', jacket({ fill: '#5a3522', stroke: '#2e1a10', hem: 700, pad: 8, flare: 16, lapel: 'none', closed: true, sleeve: 560,
      extra: armclip(g(bandD(446, 12, 9), '#4a2a1a', { stroke: '#2e1a10', flat: true }) + '<rect x="192" y="444" width="16" height="16" rx="2" fill="none" stroke="#c9a24a" stroke-width="2.4"/>' +
        line('M203 460 L203 700', '#2e1a10', 1.2, .5)) +
        both(g('M188 250 C168 249 146 262 138 286 C134 306 142 334 160 347 C166 326 177 305 196 293 C201 289 203 268 188 250 Z', 'url(#pat-fur-w)', { stroke: '#b8ab9c' })) }));

    add('jackets', 'track-retro', 'Retro Track Jacket · Burgundy', (() => {
      const fill = '#7a1e2e', st = '#3e0a14', pipe = '#f3e6d0';
      const pp = k => line(M([AO(296) - 4 + k, 296]) + cr([[AO(296) - 4 + k, 296], [AO(380) - 4 + k, 380], [AO(460) - 4 + k, 460], [AO(536) - 4 + k, 536]]), pipe, 1.8, .95);
      return both(g(sleeveD(546, { pad: 4 }), fill, { stroke: st, gloss: true }) + g(cuffD(536, 12, 3.5), dk(fill, .12), { stroke: st, flat: true }) + pp(4.5) + pp(8)) +
        armclip(g(torsoD({ hem: 452, neck: 'crew', pad: 4 }), fill, { stroke: st, gloss: true }) + g(bandD(440, 13, 3.5), dk(fill, .12), { stroke: st, flat: true }) +
          both(line('M142 318 Q170 310 196 314', pipe, 1.8, .9)) + line('M200 262 L200 446', '#c9ced8', 2, .9)) +
        g('M181 262 L182 238 Q200 245 218 238 L219 262 Q200 274 181 262 Z', fill, { stroke: st, flat: true }) + line('M182.5 241 Q200 248 217.5 241', pipe, 1.5, .9) +
        '<rect x="197.8" y="252" width="4.4" height="8" rx="1.3" fill="#c9ced8" stroke="#6d7686" stroke-width=".5"/>';
    })());

    add('tops', 'peplum-cherry', 'Peplum Top · Cherry', top({ fill: '#c8102e', stroke: '#6a0a1c', neck: 'scoop', hem: 432, gloss: true }) +
      '\x3c!--tuck--\x3e' + armclip(skirt({ fill: '#c8102e', stroke: '#6a0a1c', waist: 426, hem: 488, flare: 22, band: false, pleat: 7 })) + '\x3c!--/tuck--\x3e' +
      armclip(g(bandD(424, 7, 3), '#a50d26', { stroke: '#6a0a1c', flat: true })));

    add('tops', 'waistcoat-pin', 'Pinstripe Waistcoat', top({ fill: 'url(#pat-pinstripe)', stroke: '#16161c', neck: 'vest', hem: 474,
      extra: armclip([352, 378, 404, 430, 456].map(y => `<circle cx="200" cy="${y}" r="2.7" fill="#16161c" stroke="#9a9aa6" stroke-width=".7"/>`).join('') +
        both(line('M156 422 L178 420', '#16161c', 2.2, .85))) }));

    // boho: a wide ruffled neckline, blouson sleeves, ties with little tassels
    add('tops', 'peasant-cloud', 'Peasant Blouse · Cloud', (() => {
      const fill = '#fbf8f1', st = '#b5aa96', P0 = [160, 263], Cc = [200, 300], P2 = [240, 263], n = 12;
      const tp = Array.from({ length: n + 1 }, (_, i) => qpt(P0, Cc, P2, i / n)), bt = tp.map(p => [p[0], p[1] + 14]).reverse();
      let d = `M${pt(tp[0])} Q200 300 ${pt(tp[n])} L${pt(bt[0])}`;
      for (let i = 0; i < n; i++) { const a = bt[i], b = bt[i + 1]; d += ` Q${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2 + 6)} ${pt(b)}`; }
      return top({ fill, stroke: st, neck: 'wide', hem: 462, sleeve: 548, puff: 10, bell: 6 }) + g(d + ' Z', fill, { stroke: st, sw: 1.2, flat: true }) +
        line(tp.slice(1, -1).map((p, i) => `M${f1(p[0])} ${f1(p[1] + 2)} L${f1(p[0] + (i - 5) * .3)} ${f1(p[1] + 14)}`).join(' '), st, .9, .45) +
        line('M197 300 Q194 314 191 330 M203 300 Q206 314 209 332', st, 1.4, .9) + '<circle cx="191" cy="332" r="2.4" fill="#e0b85a"/><circle cx="209" cy="334" r="2.4" fill="#e0b85a"/>';
    })());

    add('dresses', 'bubble-butter', 'Bubble Hem Mini Dress · Butter', (() => {
      const fill = 'url(#satin-butter)', st = '#a8892c';
      const p = [[LX(436) - 3, 436], [LX(466) - 8, 466], [LX(505) - 19, 512], [LX(505) - 23, 546], [LX(505) - 14, 580], [LX(505) - 2, 596]], R = mir(rev(p));
      const d = M(p[0]) + cr(p) + ` Q200 608 ${pt(R[0])}` + cr(R) + ` Q200 442 ${pt(p[0])} Z`;
      return fitBody(g(d, fill, { stroke: st, gloss: true }) + line(`M${f1(LX(505) - 6)} 586 Q200 600 ${f1(W - LX(505) + 6)} 586`, st, 1.3, .5) +
        both(line('M128 584 Q132 570 130 554 M146 591 Q148 575 144 559 M163 595 Q164 580 160 564 M181 598 Q182 584 179 568', st, 1.1, .45))) +
        top({ fill, stroke: st, neck: 'bandeau', hem: 442, gloss: true }) + g(bandD(434, 6, 3), '#ecd179', { stroke: st, flat: true });
    })());

    add('dresses', 'dropwaist-polka', 'Drop-Waist Dress · Polka', skirt({ fill: 'url(#pat-polka-choc)', stroke: '#2e1a10', waist: 496, hem: 728, flare: 40, band: false, pleat: 8 }) +
      top({ fill: 'url(#pat-polka-choc)', stroke: '#2e1a10', neck: 'scoop', hem: 500 }) + g(bandD(494, 8, 3.5), '#4a2a1a', { stroke: '#2e1a10', flat: true }) +
      miniBow(LX(498) + 14, 499, .75, '#4a2a1a', '#2e1a10'));

    add('bottoms', 'jeans-barrel', 'Barrel Jeans', g(pantsD({ waist: 446, hem: 890, wide: 6, barrel: 20, pad: 6 }), 'url(#pat-denim)', { stroke: '#2c4a78' }) +
      g(bandD(446, 11, 3), 'url(#pat-denim)', { stroke: '#2c4a78', flat: true }) + jeansBits(446, '#2c4a78') +
      both(line('M168 512 Q150 700 165 884', '#2c4a78', 1.3, .45) + line(`M${f1(LX(878) - 12)} 878 Q170 884 197 878`, '#b4cbea', 1.4, .6)));

    add('bottoms', 'capri-black', 'Capri Pants · Black', g(pantsD({ waist: 440, hem: 800, pad: 3 }), '#231a27', { stroke: '#0b070c' }) +
      g(bandD(440, 12, 3), '#231a27', { stroke: '#0b070c', flat: true }) + both(line(`M${f1(LX(799) - 2)} 799 L${f1(LX(782) - 1.5)} 782 M166 470 L162 796`, '#5a4d60', 1.3, .7)));

    addC('shoes', 'flats-mesh', 'Mesh Ballet Flats', both(
      g(soleD(2.2, 3), '#141015', { flat: true, stroke: '#0b070c' }) + g(bootD(914, 2.2, 7), '#1b1220', { stroke: '#0b070c', op: .22, flat: true }) +
      g(bootD(914, 2.2, 7), 'url(#pat-mesh)', { stroke: '#0b070c', flat: true }) +
      line(`M${f1(legO(914) - 2.2)} 914 Q${f1((legO(914) + legI(914)) / 2)} 921 ${f1(legI(914) + 2.2)} 914`, '#141015', 2.6, 1) +
      g(strapC(897, 3.4, 1.4, 2), '#141015', { flat: true, stroke: '#0b070c', sw: 1 }) + `<circle cx="${f1(legO(898.7) + .6)}" cy="898.7" r="1.8" fill="#c9ced8"/>`));

    addC('shoes', 'jelly-pink', 'Jelly Sandals · Pink', (() => { const c = '#ff8cc6', st = '#d0549a';
      return both(g(soleD(1.8, 7), c, { stroke: st, op: .8, flat: true }) +
        [[881, 5, 1.6, 2], [896, 6, 2, 2.5], [908, 6, 2.2, 3], [920, 6, 2.4, 3.5]].map(([y, h, p, b]) => g(strapC(y, h, p, b), c, { stroke: st, op: .62, gloss: true })).join('') +
        line(`M${FX} 886 L${FX} 926`, c, 4.6, .7) + line(strapLine(898, 0, 2.5) + ' ' + strapLine(910, 0, 3), '#fff', 1.2, .6)); })());

    addC('shoes', 'kitten-cherry', 'Kitten Heel Slingbacks · Cherry', both(
      g(soleD(1.6, 2), '#5e0716', { flat: true, stroke: '#3a0410' }) + g(strapC(882, 3, 1, -2.5), '#c8102e', { stroke: '#6a0a1c', flat: true, sw: 1 }) +
      g(bootD(906, 2, 10), '#c8102e', { stroke: '#6a0a1c', gloss: true }) + '<ellipse cx="164" cy="933" rx="5" ry="2.4" fill="#fff" opacity=".45"/>'));

    addBag('hobo-choc', 'Slouchy Hobo · Chocolate Suede', armclip('<path d="M164 340 C154 292 134 246 118 215" fill="none" stroke="#56331c" stroke-width="6" stroke-linecap="round"/>' +
      g('M84 334 C110 324 160 324 184 334 C188 366 164 400 134 400 C104 400 80 366 84 334 Z', 'url(#pat-suede-choc)', { stroke: '#3a2010' }) +
      line('M100 346 Q134 366 170 346', '#3a2010', 1.4, .5) + line('M108 384 Q134 392 160 384', '#3a2010', 1.1, .35)), '74 300 120 110');

    add('jewelry', 'charms', 'Charm Necklace', (() => {
      const pts = alongQ([184, 256], [200, 330], [216, 256], 7).slice(1, -1);
      const charm = [
        (x, y) => `<path d="${starPath(x, y, 4.2, 1.9)}" fill="url(#gold)" stroke="#9a7420" stroke-width=".5"/>`,
        (x, y) => cherries(x, y - 2.5, .42),
        (x, y) => `<path d="${heartPath(x, y, 3.6)}" fill="#ff6fb5" stroke="#9a7420" stroke-width=".6"/>`,
        (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.7" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".5"/>`,
        (x, y) => `<path d="M${f1(x - 1.6)} ${f1(y - 1.6)} C${f1(x - 1.6)} ${f1(y - 5)} ${f1(x + 1.6)} ${f1(y - 5)} ${f1(x + 1.6)} ${f1(y - 1.6)}" fill="none" stroke="#c99a2e" stroke-width="1"/><rect x="${f1(x - 2.6)}" y="${f1(y - 1.8)}" width="5.2" height="4.6" rx=".8" fill="url(#gold)" stroke="#9a7420" stroke-width=".5"/>`,
      ];
      return line('M184 256 Q200 330 216 256', '#c99a2e', 1.1, 1) + pts.map((p, i) => line(`M${f1(p.x)} ${f1(p.y)} L${f1(p.x)} ${f1(p.y + 3)}`, '#c99a2e', .8, 1) + charm[i](p.x, p.y + 6.5)).join('');
    })(), 56);

    add('glasses', 'wrap-sport', 'Sporty Wrap Shades', backPart(line('M128 151 L120 149 M272 151 L280 149', '#2a2f3a', 3, 1)) +
      g('M124 148 C150 138 250 138 276 148 C276 162 256 172 230 170 C214 168 207 163 200 163 C193 163 186 168 170 170 C144 172 124 162 124 148 Z', 'url(#mirror)', { stroke: '#2a2f3a', sw: 2.2, flat: true, op: .92 }) +
      line('M138 150 C160 144 240 144 262 150', '#fff', 2, .55));
  });

  inEra('2019', () => {
    add('tops', 'tank-rib-neon', 'Ribbed Crop Tank · Neon', top({ fill: 'url(#pat-rib-lime)', stroke: '#5f8a10', neck: 'scoop', hem: 410 }));
    add('tops', 'puff-lavender', 'Puff Sleeve Blouse · Lavender', top({ fill: '#d9c8f5', stroke: '#7b5bb8', neck: 'wide', hem: 432, sleeve: 376, puff: 16,
      extra: both(g(cuffD(368, 8, 3), '#cbb6f0', { stroke: '#7b5bb8', flat: true })) + armclip([300, 326, 352, 378, 404].map(y => `<circle cx="200" cy="${y}" r="2.2" fill="url(#pearl)" stroke="#9a8ab8" stroke-width=".5"/>`).join('')) }));
    // the teddy coat: a long, nubbly bouclé with patch pockets
    add('jackets', 'teddy-camel', 'Teddy Coat · Camel', jacket({ fill: 'url(#pat-teddy)', stroke: '#8a6440', hem: 610, pad: 10, puff: 3, sleeve: 560,
      extra: armclip(both(g('M134 520 L166 520 L166 562 Q150 566 134 562 Z', 'url(#pat-teddy)', { stroke: '#8a6440', flat: true }))) }));
  });
  inEra('2026', () => {
    add('hats', 'bow-butter', 'Big Satin Bow · Butter', `<g transform="translate(200 44) scale(1.8) translate(-200 -44)">${bow('url(#satin-butter)', '#a8892c', 200, 44, 0)}</g>`);
    addC('socks', 'tights-polka', 'Polka Dot Sheer Tights', tights('#1b1220', .28) + tights('url(#pat-dots-k)', 1, '#1b1220'));
  });

  /* ----- ORIGINALS ----- */
  // the holiday rail
  inEra('holiday', () => {
    const FUR = 'url(#pat-fur-w)', FST = '#a89ca8', st = '#5a0a18';
    const hemX = LX(505) - 25;   // where the party dress's hem ends
    const cuff = both(g(M([AO(522) - 8, 522]) + L([AI(522) + 7, 523]) + L([AI(545) + 7, 545]) + L([AO(545) - 8, 544]) + ' Z', FUR, { stroke: FST, flat: true }));
    // a Fair Isle jumper: rows of stitches, hearts and little trees across the chest
    const isle = (id, name, fill, c1, c2) => {
      const row = (y, fn, n = 9) => Array.from({ length: n }, (_, i) => fn(200 + (i - (n - 1) / 2) * 15, y)).join('');
      add('tops', id, name, top({ fill, neck: 'turtle', hem: 478, sleeve: 552, pad: 5, extra: armclip(
        line('M140 300 Q200 308 260 300 M139 352 Q200 360 261 352', c1, 3, .95) + row(312, (x, y) => `<path d="M${x} ${y - 6} L${x + 5} ${y} L${x} ${y + 6} L${x - 5} ${y} Z" fill="${c2}"/>`) +
        row(332, (x, y) => `<path d="M${x} ${y - 9} L${x + 6} ${y} L${x + 3} ${y} L${x + 7} ${y + 7} L${x - 7} ${y + 7} L${x - 3} ${y} L${x - 6} ${y} Z" fill="${c1}"/>`, 7) + row(372, (x, y) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${c1}"/><circle cx="${x + 7}" cy="${y + 8}" r="1.9" fill="${c1}"/>`) +
        g(bandD(464, 14, 5), dk(fill, .12), { stroke: dk(fill, .45), flat: true })) }));
    };
    isle('isle-red', 'Fair Isle Jumper · Red', '#c4283c', '#fff6ea', '#ffd84a');
    isle('isle-pine', 'Fair Isle Jumper · Pine', '#2b5f49', '#fff6ea', '#ff8cc6');
    add('tops', 'cami-velvet-green', 'Velvet Cami · Evergreen', top({ fill: 'url(#pat-velvet-g)', stroke: '#0c2a1c', neck: 'cami', hem: 452, extra: miniBow(200, 348, .9, '#ffd84a', '#a8761e') }));
    add('dresses', 'velvet-fur', 'Red Velvet Party Dress', skirt({ fill: 'url(#pat-velvet-r)', stroke: st, waist: 420, hem: 604, flare: 22, band: false }) + fitBody(g(M([hemX + 2, 588]) + ` Q200 598 ${pt([W - hemX - 2, 588])}` + L([W - hemX + 6, 606]) + ` Q200 618 ${pt([hemX - 6, 606])} Z`, FUR, { stroke: FST, flat: true })) +
      top({ fill: 'url(#pat-velvet-r)', stroke: st, neck: 'scoop', hem: 436, sleeve: 552 }) + cuff + g(bandD(424, 14, 4), '#1d1520', { stroke: '#0b070c', flat: true }) + `<rect x="190" y="424" width="20" height="18" rx="3" fill="none" stroke="url(#gold)" stroke-width="3.4"/>`);
    add('dresses', 'sequin-midnight', 'Midnight Sequin Dress', top({ fill: 'url(#pat-sequin-m)', stroke: '#0c0f30', neck: 'halter', hem: 446, gloss: true }) + skirt({ fill: 'url(#pat-sequin-m)', stroke: '#0c0f30', waist: 436, hem: 640, flare: 8, band: false, gloss: true }));
    add('bottoms', 'velvet-midi', 'Velvet Midi Skirt · Evergreen', skirt({ fill: 'url(#pat-velvet-g)', stroke: '#0c2a1c', waist: 432, hem: 740, flare: 40 }));
    add('jackets', 'fur-red-coat', 'Red Wool Coat', jacket({ fill: '#c4283c', hem: 648, pad: 7, flare: 16, lapel: 'none', closed: true, extra: both(g('M184 246 C164 250 148 270 142 292 C158 306 176 304 196 288 L190 254 Z', FUR, { stroke: FST, flat: true })) +
      [372, 420, 470, 522].map(y => `<circle cx="190" cy="${y}" r="5" fill="url(#gold)" stroke="#9a7420" stroke-width="1"/><circle cx="212" cy="${y}" r="5" fill="url(#gold)" stroke="#9a7420" stroke-width="1"/>`).join('') + both(line('M120 548 L146 548', '#7a1424', 2.4, .8)) }));
    addC('socks', 'candy-cane', 'Candy Cane Knee Socks', socks({ fill: 'url(#pat-cane)', stroke: '#8a1424', top: 690 }));
    addC('shoes', 'boots-ruby', 'Knee Boots · Ruby', boots('#b3172f', 690, st));
    add('hats', 'santa-hat', 'Santa Hat', g('M130 98 C132 50 170 12 218 10 C268 10 304 44 312 100 C300 92 286 74 268 64 C274 78 274 88 272 100 Z', 'url(#pat-velvet-r)', { stroke: st }) + line('M218 14 C246 26 264 44 270 64', st, 2, .5) +
      g('M124 88 Q200 74 276 88 Q286 100 276 114 Q200 100 124 114 Q114 100 124 88 Z', FUR, { stroke: FST, flat: true }) + `<circle cx="314" cy="108" r="14" fill="${FUR}" stroke="${FST}" stroke-width="2"/>`);
    add('hats', 'antlers', 'Reindeer Antlers', both(line('M160 62 C150 40 132 34 122 12 M148 44 C136 44 126 40 118 34 M154 50 C156 36 152 24 150 14', '#5a3418', 11, 1, ' stroke-linejoin="round"') + line('M160 62 C150 40 132 34 122 12 M148 44 C136 44 126 40 118 34 M154 50 C156 36 152 24 150 14', '#a4703c', 6.5, 1, ' stroke-linejoin="round"')) +
      line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', '#8a1424', 11, 1) + line('M124 142 C120 80 160 46 200 46 C240 46 280 80 276 142', '#d1213a', 7, 1) + both(`<circle cx="160" cy="62" r="6" fill="url(#gold)" stroke="#9a7420" stroke-width="1"/>`));
    add('hats', 'earmuffs', 'Fluffy Earmuffs', line('M122 150 C116 78 158 42 200 42 C242 42 284 78 278 150', '#b0417f', 9, 1) + line('M122 150 C116 78 158 42 200 42 C242 42 284 78 278 150', '#ff8cc6', 5.4, 1) + both(`<circle cx="123" cy="152" r="21" fill="${FUR}" stroke="${FST}" stroke-width="2"/>`));
    add('jewelry', 'baubles', 'Bauble Earrings', both(line('M129 180 L129 192', '#c99a2e', 1.4, 1) + '<path d="M126 192 L132 192 L132 197 L126 197 Z" fill="url(#gold)"/><circle cx="129" cy="205" r="8.6" fill="#d1213a" stroke="#6a0a1c" stroke-width="1"/><circle cx="126" cy="202" r="2.4" fill="#fff" opacity=".8"/>'), 86);
add('jewelry', 'snowflake', 'Snowflake Pendant', line('M185 258 Q200 326 215 258', '#aab4c4', 1.6, 1) + '<circle cx="200" cy="302" r="11" fill="#5f8fd6" stroke="#dbe3f0" stroke-width="1.6"/>' + line([0, 60, 120].map(a => { const q = (x, y) => { const t = a * Math.PI / 180; return `${f1(200 + x * Math.cos(t) - y * Math.sin(t))} ${f1(302 + x * Math.sin(t) + y * Math.cos(t))}`; }; return `M${q(0, -8.4)} L${q(0, 8.4)} M${q(-2.6, -7)} L${q(0, -4.6)} L${q(2.6, -7)} M${q(-2.6, 7)} L${q(0, 4.6)} L${q(2.6, 7)}`; }).join(' '), '#ffffff', 1.5, 1), 56);
    addBag('gift', 'Gift Box Bag', backPart('<path d="M55 606 C50 572 62 548 71.5 548 C81 548 93 572 88 606" fill="none" stroke="#c99a2e" stroke-width="4.6" stroke-linecap="round"/>') + g('M38 606 L106 606 L104 662 L40 662 Z', '#ff8cc6', { stroke: '#b0417f' }) + g('M34 596 L110 596 L110 611 L34 611 Z', '#ff8cc6', { stroke: '#b0417f', flat: true }) + g('M66 596 L78 596 L78 662 L66 662 Z', '#fff', { stroke: '#b0417f', sw: 1.2, flat: true }) + miniBow(72, 594, 1.25, '#fff', '#b0417f'), '18 538 108 130');
  });
  inEra('orig', () => {
    // a holographic corset whose sweetheart top is a pair of butterfly wings
    add('tops', 'corset-butterfly', 'Holo Butterfly Corset', (() => {
      const st = '#9a6bc9', s = sideL(316, 448, 3), R = mir(rev(s));
      const d = M(s[0]) + cr(s) + ` Q172 458 200 466 Q228 458 ${pt(R[0])}` + cr(R) +
        ` C${f1(W - 141)} 300 ${f1(W - 150)} 288 ${f1(W - 168)} 289 C${f1(W - 186)} 290 202 308 200 326 C198 308 186 290 168 289 C150 288 141 300 ${pt(s[0])} Z`;
      let lace = ''; for (let y = 334; y < 452; y += 13) lace += `M196 ${y} L204 ${y + 13} M204 ${y} L196 ${y + 13} `;
      return armclip(g(d, 'url(#holo)', { stroke: st, gloss: true }) + both(line('M161 334 L163 452 M180 330 L184 458', st, 1.1, .45) +
        line('M197 322 C186 304 172 298 156 302 M195 330 C180 318 164 316 150 323 M196 338 C182 334 168 338 158 348', '#fff', 1.2, .7)) +
        line(lace, st, 1, .8) + [334, 347, 360, 373, 386, 399, 412, 425, 438, 451].map(y => `<circle cx="196" cy="${y}" r="1.1" fill="#fff"/><circle cx="204" cy="${y}" r="1.1" fill="#fff"/>`).join('') +
        `<path d="${starPath(172, 312, 4, 1.5, 4)}" fill="#fff" opacity=".85"/><path d="${starPath(232, 404, 3.4, 1.3, 4)}" fill="#fff" opacity=".8"/>`);
    })());

    add('tops', 'halter-heart', 'Chrome Heart Halter', armclip(g(torsoD({ neck: 'halter', hem: 418, pad: 3 }) + ' ' + heartPath(200, 332, 19), 'url(#silver)', { stroke: '#6d7686', gloss: true, rule: true })) +
      `<path d="${heartPath(200, 332, 19)}" fill="none" stroke="#6d7686" stroke-width="1.6"/><path d="${heartPath(200, 332, 22)}" fill="none" stroke="#ffffff" stroke-width="1" opacity=".7"/>`);

    add('jackets', 'puffer-cloud', 'Cloud Puffer', (() => {
      const puff = (x, y, r) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="#f4faff" stroke="#8fb4dc" stroke-width="1.2"/>`;
      const hem = []; for (let i = 0; i <= 4; i++) { const x = LX(444) - 9 + (177 - LX(444) + 9) * i / 4; hem.push(puff(x, 447 + Math.sin(i / 4 * Math.PI) * 2, 7.5)); }
      const front = []; for (let y = 286; y <= 436; y += 15) front.push(puff(y < 372 ? 186 - (y - 257) * 9 / 115 + 1 : 178, y, 6.5));
      const cuff = []; for (let i = 0; i <= 3; i++) cuff.push(puff(AO(544) - 11 + (AI(544) - AO(544) + 22) * i / 3, 545, 6.5));
      return jacket({ fill: 'url(#pat-puff-s)', stroke: '#4f86c0', hem: 444, pad: 11, lapel: 'none', puff: 6, sleeve: 540,
        extra: both(cuff.join('')) + armclip(both(hem.join('') + front.join(''))) });
    })());

    add('jackets', 'cardi-strawb', 'Strawberry Milk Cardigan', jacket({ fill: 'url(#pat-knit-p)', stroke: '#c0508e', hem: 432, lapel: 'none', closed: true, puff: 3, sleeve: 552,
      extra: both(g(cuffD(540, 12, 6), '#ffffff', { stroke: '#c0508e', flat: true })) +
        armclip(g(bandD(420, 12, 5), '#ffffff', { stroke: '#c0508e', flat: true }) + both(line('M186 257 L200 362', '#fff', 3.2, .95)) +
          berry(200, 374) + berry(200, 398) + berry(168, 340) + berry(234, 352)) }));

    add('bottoms', 'mini-petal', 'Rose Petal Mini', (() => {
      const hem = 556, flare = 20, rows = [[452, 40, 7, '#ffd6e4'], [480, 44, 8, '#ffb3ca'], [510, 50, 8, '#ff8fb3']];
      let pet = '';
      for (const [y, h, n, c] of rows) {
        const xl = skX(y + h * .5, hem, flare) - 2, w = (W - 2 * xl) / n * .62;
        const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
        for (const i of order) {
          const xc = xl + (W - 2 * xl) * (i + .5) / n, yy = y + 8 * (1 - Math.pow((xc - 200) / (200 - xl), 2));
          pet += g(`M${f1(xc - w)} ${f1(yy)} C${f1(xc - w)} ${f1(yy + h * .55)} ${f1(xc - w * .45)} ${f1(yy + h)} ${f1(xc)} ${f1(yy + h)} C${f1(xc + w * .45)} ${f1(yy + h)} ${f1(xc + w)} ${f1(yy + h * .55)} ${f1(xc + w)} ${f1(yy)} Z`, c, { stroke: '#c0507a', sw: 1.1, flat: true }) +
            line(`M${f1(xc)} ${f1(yy + h * .25)} L${f1(xc)} ${f1(yy + h * .8)}`, '#fff', 1, .5);
        }
      }
      return skirt({ fill: '#ffc2d6', stroke: '#c0507a', waist: 442, hem, flare, band: true, extra: pet });
    })());

    add('bottoms', 'cargo-satin-bow', 'Satin Bow Cargos · Lilac', g(pantsD({ waist: 448, hem: 892, wide: 12, pad: 6 }), 'url(#satin-l)', { stroke: '#7b5bb8', gloss: true }) +
      g(bandD(448, 12, 3), 'url(#satin-l)', { stroke: '#7b5bb8', flat: true }) +
      both(g('M140 632 L170 632 L170 686 Q155 692 140 686 Z', 'url(#satin-l)', { stroke: '#7b5bb8', flat: true, gloss: true }) + miniBow(155, 633, .75, '#ffb3d6', '#c0508e') +
        line(`M${f1(LX(878) - 14)} 878 Q172 884 197 878`, '#7b5bb8', 1.3, .55) + line('M150 880 L149 890 M158 881 L158 891 M166 882 L166 892 M174 882 L175 892 M184 881 L185 891', '#7b5bb8', 1, .45) +
        miniBow(LX(878) - 8, 879, .7, '#ffb3d6', '#c0508e')));

    add('dresses', 'gown-starlight', 'Starlight Tulle Gown', skirt({ fill: 'url(#pat-starlight)', stroke: '#141838', waist: 430, hem: 910, flare: 92, band: false, pleat: 11,
      extra: g(skirtD({ waist: 430, hem: 910, flare: 92 }), 'url(#dusk-v)', { stroke: 'none', flat: true }) + g(skirtD({ waist: 430, hem: 770, flare: 72 }), '#c3b6ff', { op: .16, stroke: '#c3b6ff', flat: true }) }) +
      top({ fill: 'url(#pat-starlight)', stroke: '#141838', neck: 'cami', hem: 438, gloss: true }) + g(bandD(428, 8, 4), 'url(#gold)', { stroke: '#9a7420', flat: true }));

    add('dresses', 'slip-aurora', 'Aurora Slip Dress', slip('url(#aurora)', '#8a6fc0') +
      `<path d="M${f1(LX(322) - 3)} 322 Q200 350 ${f1(W - LX(322) + 3)} 322" fill="none" stroke="url(#pat-lace-p)" stroke-width="7"/>` + line(`M${f1(LX(322) - 3)} 326 Q200 354 ${f1(W - LX(322) + 3)} 326`, '#c48593', 1, .6) +
      fitBody(`<path d="M${f1(skX(770, 770, 24))} 768 Q200 777 ${f1(W - skX(770, 770, 24))} 768" fill="none" stroke="url(#pat-lace-p)" stroke-width="9"/>`));

    addC('shoes', 'mj-pearl', 'Pearl Platform Mary Janes', both(
      g(soleD(3, 15), 'url(#pearl)', { stroke: '#bfb0aa', flat: true }) + line(`M148 ${FLOOR_Y + 6} Q${FX} ${FLOOR_Y + 19} 195 ${FLOOR_Y + 6}`, '#e9ddd8', 1.6, .9) +
      g(bootD(910, 2.8, 6), 'url(#pat-glitter-p)', { stroke: '#b0417f', gloss: true }) +
      Array.from({ length: 8 }, (_, i) => { const a = legO(895) - 1.4, b = legI(895) + 1.4, x = a + i * (b - a) / 7; return `<circle cx="${f1(x)}" cy="${f1(895 + Math.sin(i / 7 * Math.PI) * 2.2)}" r="2.3" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".5"/>`; }).join('') +
      `<path d="${heartPath(171, 928, 3.2)}" fill="#fff" opacity=".85"/>`));

    addC('socks', 'sheer-bow', 'Sheer Bow Socks', (() => { const T = yC(700);
      return socks({ fill: '#ffffff', stroke: '#cfc6dc', top: 700, op: .5, cuff: false,
        extra: g(strapC(T, 9, 2.4, 2), 'url(#pat-lace-p)', { stroke: '#e2a5b3', flat: true }) + miniBow(legO(T + 4) + 6, T + 4, .55, '#ffb3d6', '#c0508e') }); })());

    add('hats', 'disco-cowgirl', 'Disco Cowgirl Hat', cowboy('url(#pat-disco)', '#ff8cc6', '#ffffff'));

    add('glasses', 'butterfly-shades', 'Butterfly Shades', temple('#c77dff') + both('<path d="M190 152 C183 135 157 131 146 139 C138 147 143 160 156 162 C146 167 147 181 160 181 C172 181 184 171 190 160 Z" fill="url(#holo)" opacity=".8" stroke="#a14fe0" stroke-width="2.2" stroke-linejoin="round"/>' +
      line('M152 142 C160 139 170 140 178 145', '#fff', 1.8, .65)) + line('M189 154 Q200 148 211 154', '#a14fe0', 2.4, 1));

    addBag('moon', 'Moon Bag · Midnight', backPart('<path d="M48 606 C49 580 62 558 71.5 553 C81 558 94 580 95 606" fill="none" stroke="#c99a2e" stroke-width="2.4" stroke-dasharray="3 1.6" stroke-linecap="round"/>') +
      g('M44 604 C38 638 56 658 71.5 658 C87 658 105 638 99 604 C97 626 85 636 71.5 636 C58 636 46 626 44 604 Z', '#262a5c', { stroke: '#11143a', gloss: true }) +
      [[52, 640, 3.4], [71.5, 650, 2.6], [91, 640, 3.4], [60, 648, 1.6], [83, 648, 1.6]].map(([x, y, r]) => `<path d="${starPath(x, y, r, r * .45)}" fill="#f3d27a"/>`).join(''), '28 540 88 124');

    add('jewelry', 'choker-pearlbow', 'Pearl Bow Choker', (() => {
      const top = x => { const t = (x - 183) / 34; return 244 + 14 * t * (1 - t); };
      let s = '';
      for (const dy of [0, 4.6]) for (let i = 0; i <= 10; i++) { const x = 183 + 3.4 * i; s += `<circle cx="${f1(x)}" cy="${f1(top(x) + dy)}" r="2.2" fill="url(#pearl)" stroke="#bfb0aa" stroke-width=".5"/>`; }
      return s + miniBow(200, top(200) + 4, .55, '#ffb3d6', '#c0508e');
    })(), 56);
  });

  // Bottoms and dresses pass behind the arms; a dress's own sleeves stay on top of them.
  const gBal = s => (s.match(/<g[\s>]/g) || []).length === (s.match(/<\/g>/g) || []).length;
  function armclipBody(svg) {
    const ch = svg.split(/(\x3c!--slv--\x3e[\s\S]*?\x3c!--\/slv--\x3e)/);
    if (ch.length < 2 || !ch.every(gBal)) return armclip(svg);
    return ch.map((c, i) => i % 2 || !c ? c : armclip(c)).join('');
  }
  for (const it of C) if (it.cat === 'bottoms' || it.cat === 'dresses') it.svg = armclipBody(it.svg);
  const HEAD_BUILTIN = new Set(['b-hoops-gold', 'b-hoops-silver', 'b-star-drops', 'b-butterflies', 'b-hoops-big', 'b-hoops-pink', 'b-studs-pearl', 'b-heart-drops', 'b-cherry-ears', 'b-pearl-drops', 'b-star-clips', 'b-pearl-clips', 'b-huggies-gold']);
  for (const it of C) {
    it.anchor = it.cat === 'hats' || it.cat === 'glasses' || HEAD_BUILTIN.has(it.id) || (it.cat === 'jewelry' && it.z === 86) ? 'head' : 'body';
    if (it.anchor === 'body' && !it.canon) {
      if (it.cat === 'shoes' || it.cat === 'socks') it.svg = mapSVG(it.svg, NARROW);
      it.svg = toCanon(it.svg);
      if (it.parts) it.parts = it.parts.map(p => ({ z: p.z, svg: toCanon(p.svg) }));
      if (it.slv) it.slv = toCanon(it.slv);
    }
  }

  /* ---------- makeup shades ---------- */
  const SHADES = {
    eyes: [['Pink Shimmer', '#ff8fcf', 1], ['Lilac', '#b68cff', 0], ['Ice Blue', '#8fd3ff', 1], ['Gold', '#e8c15a', 1], ['Smoky', '#5a4a5e', 0], ['Teal', '#2fb5a5', 0], ['Peach', '#ffb38a', 0], ['Grape Glitter', '#8a3fd1', 1], ['Rose Gold', '#e8a3a0', 1], ['Emerald', '#1f8a5b', 0], ['Silver Glitter', '#d9dee8', 1], ['Hot Pink', '#ff4fae', 0], ['Sunset', '#ff8a3d', 0], ['Navy', '#2b3a6b', 0], ['Champagne', '#f3dcb0', 1], ['Lime', '#bff05a', 0]],
    liner: [['Black Wing', '#1a1020'], ['Brown', '#5b3420'], ['Electric Blue', '#2f6bff'], ['Purple', '#7c2fd6'], ['White', '#ffffff'], ['Hot Pink', '#ff4fae'], ['Teal', '#1f9a95'], ['Gold', '#c99a2e'], ['Green', '#2f9a4f'], ['Silver', '#c3c9d4']],
    cheeks: [['Pink', '#ff7fae'], ['Peach', '#ff9f7a'], ['Berry', '#c8487a'], ['Bronze', '#b8754a'], ['Coral', '#ff6f61'], ['Rose', '#e0607e'], ['Lilac Glow', '#c3a6ff'], ['Apricot', '#ffb36b'], ['Plum', '#8e3a6a'], ['Highlighter', '#fff1d6']],
    nails: [['Bubblegum', '#ff6fb5', 1], ['Cherry', '#d0213b', 1], ['Lilac', '#b68cff', 0], ['Baby Blue', '#8fd3ff', 0], ['French Tip', '', 0, 1], ['Black', '#1a1020', 1], ['Chrome', '#d9dee8', 1], ['Nude', '#e2ab98', 0], ['Lime', '#bff05a', 0], ['Gold Glitter', '#e8c15a', 1], ['Mint', '#a8ecd1', 0], ['Navy', '#2b3a6b', 1], ['Holo', '#c3a6ff', 1], ['Peach', '#ffb38a', 0], ['Red Glitter', '#e0263f', 1], ['White', '#fffdfb', 0], ['Hot Pink', '#ff4fae', 1], ['Sky', '#9fd4ff', 1]],
    toes: [['Bubblegum', '#ff6fb5', 1], ['Cherry', '#d0213b', 1], ['Lilac', '#b68cff', 0], ['Baby Blue', '#8fd3ff', 0], ['French Tip', '', 0, 1], ['Black', '#1a1020', 1], ['Coral', '#ff6f61', 0], ['Nude', '#e2ab98', 0], ['Lime', '#bff05a', 0], ['Gold Glitter', '#e8c15a', 1], ['Mint', '#a8ecd1', 0], ['Hot Pink', '#ff4fae', 1], ['Chrome', '#d9dee8', 1]],
    lips: [['Nude Gloss', '#c98a7a', 1], ['Bubblegum', '#ff6fb5', 1], ['Cherry', '#d0213b', 0], ['Berry', '#8e2a52', 0], ['Mocha', '#7a4535', 0], ['Frosty Lilac', '#c9a6e8', 1], ['Grape', '#6a2a8a', 0], ['Clear Gloss', '', 1], ['Coral', '#ff6f61', 1], ['Red Carpet', '#b5122e', 0], ['Pink Frost', '#ffb3d6', 1], ['Black Cherry', '#4a0f22', 0], ['Peach', '#ffa07a', 1], ['Blue Raspberry', '#3d6bff', 1], ['Brick', '#a2452e', 0], ['Lavender', '#b99af0', 1]],
  };
  const MAKEUP = [];
  for (const type of Object.keys(SHADES)) SHADES[type].forEach(([name, color, gl, fr], i) => MAKEUP.push({ id: `m-${type}-${i}`, type, name, color, gloss: !!gl, shimmer: !!gl, french: !!fr, builtin: true }));

  /* ---------- hair ---------- */
  const capCenter = c => `<path d="${CAP_D}" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` + line('M200 46 L200 84', c.d, 1.6, .7) + line('M156 70 C170 58 186 54 194 55', c.l, 5, .5);
  const capBack = c => `<ellipse cx="200" cy="146" rx="79" ry="94" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>`;
  const longBack = (c, bottom = 470, wide = 0) => `<path d="M200 40 C128 40 ${106 - wide} 100 ${110 - wide} 170 C${113 - wide} 240 ${100 - wide} 360 ${110 - wide} ${bottom} C138 ${bottom + 12} 160 ${bottom + 6} 176 ${bottom - 4} L200 ${bottom + 2} L224 ${bottom - 4} C240 ${bottom + 6} 262 ${bottom + 12} ${290 + wide} ${bottom} C${300 + wide} 360 ${287 + wide} 240 ${290 + wide} 170 C${294 + wide} 100 272 40 200 40 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` + line(`M150 250 C146 320 148 400 150 ${bottom - 10} M250 250 C254 320 252 400 250 ${bottom - 10}`, c.d, 2, .45);
  function curlCircle(x, y, r, c) {
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` + line(`M${f1(x - r * .45)} ${f1(y + r * .1)} A${f1(r * .42)} ${f1(r * .42)} 0 1 1 ${f1(x + r * .25)} ${f1(y + r * .35)}`, c.d, 1.6, .55);
  }
  const HAIR = {
    long: {
      name: 'Long & Sleek', back: c => longBack(c),
      front: c => `<path d="M200 42 C142 42 116 88 118 150 C119 200 122 250 112 310 C126 318 142 312 152 298 C142 250 134 200 136 160 C138 118 166 84 200 78 C234 84 262 118 264 160 C266 200 258 250 248 298 C258 312 274 318 288 310 C278 250 281 200 282 150 C284 88 258 42 200 42 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
        line('M200 80 C176 88 156 112 150 150 M200 80 C224 88 244 112 250 150 M128 130 C124 190 126 250 118 300 M272 130 C276 190 274 250 282 300', c.d, 1.8, .55) + line('M150 70 C166 54 186 50 196 52', c.l, 5, .55),
    },
    bob: {
      name: 'Bob & Bangs', back: c => `<path d="M200 42 C126 42 110 100 112 170 C112 215 116 245 124 258 C160 268 240 268 276 258 C284 245 288 215 288 170 C290 100 274 42 200 42 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>`,
      front: c => `<path d="M200 42 C140 42 114 90 116 150 C116 200 120 238 128 256 C138 262 148 256 152 246 C144 210 138 170 140 126 C152 120 162 116 172 118 C182 112 192 118 200 113 C208 118 218 112 228 118 C238 116 250 120 260 126 C262 170 256 210 248 246 C252 256 262 262 272 256 C280 238 284 200 284 150 C286 90 260 42 200 42 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
        line('M172 60 C166 80 164 100 166 116 M200 56 L200 110 M228 60 C234 80 236 100 234 116 M130 140 C128 180 132 220 140 250 M270 140 C272 180 268 220 260 250', c.d, 1.6, .5) + line('M150 66 C166 52 186 48 196 50', c.l, 5, .55),
    },
    pony: {
      name: 'High Pony',
      back: c => capBack(c) + `<path d="M192 44 C250 18 314 60 306 150 C302 222 280 292 266 352 C252 322 244 272 242 222 C240 152 236 92 192 44 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` + line('M250 60 C282 90 290 160 274 290 M236 80 C262 120 266 200 258 300', c.d, 1.8, .5),
      front: c => `<path d="M200 46 C146 46 122 92 124 146 C124 164 127 176 131 184 C134 150 142 116 164 98 C184 86 216 86 236 98 C258 116 266 150 269 184 C273 176 276 164 276 146 C278 92 254 46 200 46 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
        line('M164 98 C170 80 186 62 198 50 M236 98 C230 80 214 62 202 50 M200 88 L200 52', c.d, 1.6, .5) + `<ellipse cx="200" cy="46" rx="16" ry="9" fill="#ff4fae" stroke="#b0417f" stroke-width="2"/>` + line('M150 76 C162 62 176 56 186 55', c.l, 5, .5),
    },
    curls: {
      name: 'Big Curls',
      back: c => { let s = `<ellipse cx="200" cy="172" rx="120" ry="130" fill="${c.c}"/>`; for (let a = -214; a <= 34; a += 15.5) { const r = a * Math.PI / 180; s += curlCircle(200 + 122 * Math.cos(r), 168 + 130 * Math.sin(r), 31, c); } return s; },
      front: c => { let s = ''; for (let a = -168; a <= -12; a += 13) { const r = a * Math.PI / 180; s += curlCircle(200 + 80 * Math.cos(r), 150 + 96 * Math.sin(r), 19, c); } return s + curlCircle(124, 170, 17, c) + curlCircle(276, 170, 17, c); },
    },
    buns: {
      name: 'Space Buns', back: c => longBack(c, 430, -6),
      front: c => capCenter(c) + curlCircle(146, 58, 31, c) + curlCircle(254, 58, 31, c) + `<path d="M134 140 C126 176 128 214 138 244 C140 214 140 176 142 144 Z M266 140 C274 176 272 214 262 244 C260 214 260 176 258 144 Z" fill="${c.c}" stroke="${c.d}" stroke-width="1.6"/>`,
    },
    pixie: {
      name: 'Pixie', back: c => capBack(c),
      front: c => `<path d="M200 44 C142 44 118 90 120 148 C120 168 124 182 130 192 C132 168 134 146 142 128 C166 120 200 104 230 100 C246 110 258 124 266 140 C268 160 270 176 270 190 C278 176 281 160 280 146 C282 88 258 44 200 44 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
        line('M150 120 C170 106 200 96 230 100 M160 70 C180 80 200 84 230 80 M240 60 C250 80 260 100 266 130', c.d, 1.6, .5) + line('M156 64 C170 54 186 50 196 51', c.l, 5, .5),
    },
    braids: {
      name: 'Twin Braids', back: c => capBack(c),
      front: c => {
        // each braid starts behind the ear and falls over the shoulder, clear of the face
        const route = [[120, 190], [123, 236], [132, 280], [140, 324], [145, 368], [148, 432]];
        let s = capCenter(c), b = '';
        for (let i = 0; i < 11; i++) { const y = 196 + i * 22, x = interp(route, y); b += `<ellipse cx="${f1(x + (i % 2 ? -2.5 : 2.5))}" cy="${y}" rx="13" ry="15" fill="${c.c}" stroke="${c.d}" stroke-width="1.8"/>` + line(`M${f1(x - 7.5)} ${y - 6} L${f1(x + 6.5)} ${y + 6}`, c.d, 1.4, .5); }
        const tx = interp(route, 428);
        b += `<rect x="${f1(tx - 8)}" y="420" width="16" height="8" rx="3" fill="#ff4fae"/><path d="M${f1(tx - 8)} 428 L${f1(tx - 14)} 460 L${f1(tx)} 448 L${f1(tx + 12)} 462 L${f1(tx + 8)} 428 Z" fill="${c.c}" stroke="${c.d}" stroke-width="1.6"/>`;
        return s + both(b);
      },
    },
  };

  // A single plait: outlined strand with a woven texture along it.
  function plait(pts, c, w = 7) {
    const d = M(pts[0]) + cr(pts);
    return `<path d="${d}" fill="none" stroke="${c.d}" stroke-width="${f1(w + 2.4)}" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${c.c}" stroke-width="${w}" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${c.d}" stroke-width="${f1(w * .9)}" stroke-dasharray="2.2 3.2" opacity=".5"/>` +
      `<path d="${d}" fill="none" stroke="${c.l}" stroke-width="1.3" stroke-dasharray="1.6 3.8" opacity=".55"/>`;
  }
  HAIR.boxbraids = {
    name: 'Box Braids',
    // waist-length braids down the back, showing past the shoulders and arms
    back: c => {
      let s = `<path d="M200 40 C128 40 104 100 108 170 C110 260 100 400 104 556 L296 556 C300 400 290 260 292 170 C296 100 272 40 200 40 Z" fill="${c.d}"/>`;
      // each braid starts at the crown, so its top is hidden behind the head and cap
      const OUT_B = [[188, 44], [150, 50], [122, 72], [108, 120], [104, 180], [102, 260], [104, 360], [106, 460], [108, 556]];
      const IN_B = [[196, 62], [172, 70], [148, 96], [134, 140], [130, 196], [134, 264], [140, 344], [146, 436], [150, 540]];
      const n = 10;
      for (let j = 0; j < n; j++) {
        const t = j / (n - 1), drop = (j % 3) * 16;
        const b = OUT_B.map((p, i) => [p[0] + (IN_B[i][0] - p[0]) * t, p[1] + (IN_B[i][1] - p[1]) * t - (i === OUT_B.length - 1 ? drop : 0)]);
        s += plait(b, c, 7) + plait(mir(b), c, 7);
      }
      return s;
    },
    // Centre part; a top layer of braids starts at the part, sweeps over the crown and
    // down past the temples (outside the face), then hangs over the shoulders.
    front: c => {
      let cap = `<path d="${CAP_D}" fill="${c.d}"/>`, k = '';
      for (let i = 0; i < 8; i++) {
        const y0 = 48 + i * 5.5;
        const b = [[198, y0], [180, y0 + 9 + i * 2], [160, y0 + 28 + i * 4], [142, y0 + 58 + i * 5], [128, y0 + 100 + i * 5], [122, y0 + 150]];
        k += plait(b, c, 7.5) + plait(mir(b), c, 7.5);
      }
      cap += `<g clip-path="url(#capclip)">${k}</g>`;
      // outermost and innermost routes; the braids in between are blended from these
      const OUTER = [[194, 46], [172, 50], [150, 62], [134, 84], [124, 116], [118, 156], [114, 200], [113, 250], [116, 326], [120, 410], [122, 490]];
      const INNER = [[194, 80], [182, 83], [166, 93], [151, 107], [140, 126], [133, 152], [128, 190], [128, 240], [133, 320], [140, 410], [146, 496]];
      const n = 5;
      let top = '';
      for (let j = 0; j < n; j++) {
        const t = j / (n - 1);
        const pts = OUTER.map((p, i) => [p[0] + (INNER[i][0] - p[0]) * t, p[1] + (INNER[i][1] - p[1]) * t - (i === OUTER.length - 1 ? (j % 2) * 14 : 0)]);
        top += plait(pts, c, 7.5);
      }
      return cap + both(top) + line('M200 44 L200 88', c.s, 2.2, .9);
    },
  };

  HAIR.topknot = {
    name: 'Top Knot', back: c => capBack(c),
    front: c => capCenter(c) + curlCircle(200, 30, 30, c) + `<ellipse cx="200" cy="58" rx="14" ry="5" fill="#ff8cc6" stroke="#b0417f" stroke-width="1.6"/>`,
  };
  HAIR.pigtails = {
    name: 'Pigtails', back: c => capBack(c),
    front: c => capCenter(c) + both(`<path d="M128 150 C96 170 86 236 96 300 C100 330 112 352 122 362 C122 330 130 300 136 270 C142 236 144 196 140 160 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
      line('M120 180 C108 220 106 270 114 330 M132 190 C126 230 124 280 120 340', c.d, 1.6, .5) + `<ellipse cx="134" cy="158" rx="10" ry="7" fill="#ff4fae" stroke="#b0417f" stroke-width="1.6" transform="rotate(-30 134 158)"/>`),
  };
  HAIR.halfup = {
    name: 'Half-Up', back: c => longBack(c),
    front: c => HAIR.long.front(c) + curlCircle(200, 36, 22, c),
  };
  HAIR.waves = {
    name: 'Long Waves',
    back: c => `<path d="M200 40 C128 40 104 100 108 170 C112 240 92 300 104 360 C114 410 96 450 110 490 C140 500 170 494 200 498 C230 494 260 500 290 490 C304 450 286 410 296 360 C308 300 288 240 292 170 C296 100 272 40 200 40 Z" fill="${c.c}" stroke="${c.d}" stroke-width="2"/>` +
      line('M140 250 C128 300 148 340 134 390 C124 430 140 460 132 484 M260 250 C272 300 252 340 266 390 C276 430 260 460 268 484', c.d, 2, .45),
    front: c => HAIR.long.front(c),
  };

  /* ---------- doll rendering ---------- */
  function hairColors(hex, skin) { return { c: hex, d: dk(hex, .35), l: lt(hex, .45), s: skin || SKIN[2] }; }
  function face(av, mk) {
    const skin = SKIN[av.skin] || SKIN[2];
    const shade = dk(skin, .18), line2 = dk(skin, .45);
    const hc = hairColors(av.hairColor);
    let eye = '';
    if (mk.eyes) eye += `<path d="M141 157 C148 137 181 131 195 160 C198 144 188 122 166 121 C148 122 138 138 141 157 Z" fill="${mk.eyes.color}" opacity=".85"/>` + (mk.eyes.shimmer ? line('M150 140 C160 128 178 128 186 136', '#fff', 3, .55) : '');
    eye += line('M147 145 C158 131 182 130 194 147', shade, 1.6, .6);
    eye += `<path d="${EYE_D}" fill="#fffdfb"/>`;
    eye += `<g clip-path="url(#eyeclip)"><circle cx="171" cy="158" r="14" fill="${av.eyes}"/><circle cx="171" cy="158" r="14" fill="url(#iris)"/><circle cx="171" cy="158" r="6.5" fill="#160a12"/><circle cx="176" cy="152" r="3.6" fill="#fff"/><circle cx="166" cy="164" r="1.7" fill="#fff" opacity=".8"/></g>`;
    eye += `<path d="M141 157 C149 138 181 132 195 160" fill="none" stroke="#1d0f1a" stroke-width="4.2" stroke-linecap="round"/>`;
    eye += line('M146 151 L135 145 M149 146 L139 137 M154 142 L147 132 M160 139 L156 129', '#1d0f1a', 2.2, 1);
    if (mk.liner) eye += `<path d="M140 158 C148 136 182 130 196 160 C182 141 152 141 140 158 Z M141 156 L125 142 L149 150 Z" fill="${mk.liner.color}"/>`;
    eye += line('M150 167 C160 176 181 177 191 165', '#1d0f1a', 1.4, .45);
    eye += `<path d="M139 131 C149 113 178 108 196 120 C180 117 156 119 142 135 Z" fill="${dk(hc.c, .2)}"/>`;
    const cheek = mk.cheeks ? mk.cheeks.color : mix(skin, '#ff6f8a', .5);
    const cheekOp = mk.cheeks ? .55 : .22;
    const lc = mk.lips && mk.lips.color ? mk.lips.color : mix(skin, '#c0506a', .42);
    const gloss = mk.lips ? mk.lips.gloss : false;
    // blush and eye makeup are clipped to the face so nothing spills past its edge
    return both(`<g clip-path="url(#faceclip)"><ellipse cx="156" cy="196" rx="15" ry="9" fill="${cheek}" opacity="${cheekOp}" filter="url(#soft)"/><g transform="${EYE_T}">${eye}</g></g>`) +
      line('M195 196 C197 201 203 201 205 196', line2, 2, .55) + line('M198 186 L199 192', lt(skin, .5), 2, .4) +
      `<path d="M178 214 C185 205 194 203 200 208 C206 203 215 205 222 214 C212 217 188 217 178 214 Z" fill="${dk(lc, .12)}"/>` +
      `<path d="M178 214 C187 229 213 229 222 214 C211 219 189 219 178 214 Z" fill="${lc}"/>` +
      line('M180 214 C190 217 210 217 220 214', dk(lc, .5), 1.4, .9) +
      (gloss ? '<ellipse cx="205" cy="221" rx="7" ry="2.4" fill="#fff" opacity=".6"/><ellipse cx="193" cy="210" rx="3" ry="1.4" fill="#fff" opacity=".45"/>' : '');
  }
  function head(av, mk) {
    const skin = SKIN[av.skin] || SKIN[2], ol = dk(skin, .5);
    return both(`<ellipse cx="130" cy="166" rx="10" ry="16" fill="${skin}" stroke="${ol}" stroke-width="2"/>` + line('M130 158 C126 164 127 172 131 176', ol, 1.4, .5)) +
      `<path d="${HEAD_D}" fill="${skin}" stroke="${ol}" stroke-width="2.2"/>` + face(av, mk);
  }
  // body geometry in canonical space (computed once)
  const toC = (x, y) => { const p = NARROW(x, y); return D2C(p[0], p[1]); };
  const BODY_C = mapPathD(BODY_D, toC);
  // the body's sides without the ankle and neck closures, for edge shading
  const BODY_EDGE_C = (() => {
    const innL = rev(INN), innR = mir(INN).slice(1), R = mir(rev(OUT));
    const top = OUT.slice(0, 4), side = OUT.slice(4), Rtop = mir(rev(top)), Rside = mir(rev(side));
    const down = [AO(320), 320];
    return mapPathD(M(top[0]) + cr(top, null, down) + ' ' + M(side[0]) + cr(side, OUT[3]) + ' ' + M(innL[0]) + cr([...innL, ...innR]) + ' ' +
      M(Rside[0]) + cr(Rside, null, mir([OUT[3]])[0]) + ' ' + M(Rtop[0]) + cr(Rtop, mir([down])[0]), toC);
  })();
  // drawn straight from the canonical tables, running on into the shoulder line and the hand without a step;
  // the top closes over the shoulder inside the body, so no seam shows where the arm joins
  const ARM_LINE_C = M(ARM_OC[0]) + cr(ARM_OC, [100, 223], HAND_PTS[1]) + ' ' + M(ARM_IC.at(-1)) + cr(rev(ARM_IC), HAND_PTS.at(-2));
  const ARM_C = M(ARM_OC[0]) + cr(ARM_OC, [100, 223], HAND_PTS[1]) + L(ARM_IC.at(-1)) + cr(rev(ARM_IC), HAND_PTS.at(-2)) +
    ' C134 264 116 238 98 228 Z';
  function body(av) {
    const skin = SKIN[av.skin] || SKIN[2], ol = dk(skin, .5), sh = dk(skin, .16), rimC = mix(skin, '#5a1838', .55);
    const lw = (d, c, w, op) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
    // Shading follows the edges: a soft blurred band inside each outline, so it never ends in a straight line.
    const torso = both(`<ellipse cx="172" cy="${FLOOR_Y - 1}" rx="25" ry="4.6" fill="#2a0f30" opacity=".16" filter="url(#rimS)"/>`) +
      `<path d="${BODY_C}" fill="${skin}"/>` + lw(BODY_EDGE_C, ol, 2.2, 1) +
      both(`<path d="${FOOT_D}" fill="${skin}"/>`) +
      `<clipPath id="bodyRimClip"><path d="${BODY_C}"/><path d="${FOOT_D}"/><path d="${FOOT_D}" transform="${MIRROR}"/></clipPath>` +
      `<g clip-path="url(#bodyRimClip)" mask="url(#volfade)"><g filter="url(#rim)" opacity=".34">${lw(BODY_EDGE_C, rimC, 13, 1)}${both(lw(FOOT_EDGE, rimC, 11, 1))}</g></g>` +
      both(lw(FOOT_EDGE, ol, 2, 1) + lw(FOOT_DETAIL, ol, 1.1, .35)) +
      `<path d="${mapPathD('M186 224 L214 224 L214 248 C206 251 194 251 186 248 Z', toC)}" fill="url(#neckSh)"/>` +   // soft shadow under the jaw
      lw(mapPathD('M198 448 Q200 452 202 448', toC), sh, 1.6, .8);
    // arms over the body, hands over the arms, then one shading pass over arm and hand together
    const arm = `<path d="${ARM_C}" fill="${skin}"/><path d="${HAND_D}" fill="${skin}"/>` +
      `<clipPath id="armRimClip"><path d="${ARM_C}"/><path d="${HAND_D}"/><path d="M98 228 C100 222 116 216 132 222 L140 270 L130 281 Z"/></clipPath>` +
      `<g clip-path="url(#armRimClip)"><g filter="url(#rim)" opacity=".34">${lw(ARM_LINE_C, rimC, 12, 1)}${lw(HAND_EDGE, rimC, 9, 1)}</g>` +
      `<g filter="url(#rimS)" opacity=".22">${lw(HAND_DETAIL, rimC, 3, 1)}</g></g>` +
      lw(ARM_LINE_C, ol, 2.2, 1) + lw(HAND_EDGE, ol, 2, 1) + lw(HAND_DETAIL, ol, 1.1, .45);
    return torso + both(arm);
  }
  /* ---------- nails ----------
     One nail per finger and toe. Fingernails take a length and a tip shape; polish comes from the
     nails / toes makeup shades (a shade with french: true paints only the tip). */
  const NAIL_EXT = { short: .3, medium: 2.6, long: 5.6 };
  const NAIL_SHAPES = ['round', 'square', 'almond', 'stiletto'];
  // nail outline: cuticle at y 0, free edge at y L, half-width hw; +y points along the finger
  function nailD(hw, L, shape) {
    const c = ` M${f1(-hw)} 1.1 Q${f1(-hw)} -.3 0 -.3 Q${f1(hw)} -.3 ${f1(hw)} 1.1`;
    let tip;
    if (shape === 'square') tip = ` L${f1(hw)} ${f1(L - .5)} Q${f1(hw)} ${f1(L)} ${f1(hw - .5)} ${f1(L)} L${f1(-hw + .5)} ${f1(L)} Q${f1(-hw)} ${f1(L)} ${f1(-hw)} ${f1(L - .5)}`;
    else if (shape === 'almond') tip = ` L${f1(hw)} ${f1(L - hw * 1.7)} Q${f1(hw * .9)} ${f1(L - .2)} 0 ${f1(L + .5)} Q${f1(-hw * .9)} ${f1(L - .2)} ${f1(-hw)} ${f1(L - hw * 1.7)}`;
    else if (shape === 'stiletto') tip = ` L${f1(hw)} ${f1(L - hw * 2.8)} Q${f1(hw * .5)} ${f1(L - .8)} 0 ${f1(L + 1.4)} Q${f1(-hw * .5)} ${f1(L - .8)} ${f1(-hw)} ${f1(L - hw * 2.8)}`;
    else tip = ` L${f1(hw)} ${f1(L - hw)} C${f1(hw)} ${f1(L + hw * .35)} ${f1(-hw)} ${f1(L + hw * .35)} ${f1(-hw)} ${f1(L - hw)}`;
    return c + tip + ' Z';
  }
  function nailSVG(hw, L, shape, sh, natural, ext) {
    const col = sh && sh.color && !sh.french ? sh.color : natural, st = dk(col, .38);
    let s = `<path d="${nailD(hw, L, shape)}" fill="${col}" stroke="${st}" stroke-width=".45" stroke-linejoin="round"/>`;
    if (sh && sh.french) {   // white free edge over a natural nail
      const tipH = Math.max(1.3, ext + 1.1);
      s += `<path d="${nailD(hw, L, shape)}" fill="#fffdfb" stroke="#d9cfd6" stroke-width=".4"/><path d="M${f1(-hw)} 1.1 Q${f1(-hw)} -.3 0 -.3 Q${f1(hw)} -.3 ${f1(hw)} 1.1 L${f1(hw)} ${f1(L - tipH)} Q0 ${f1(L - tipH - hw * .7)} ${f1(-hw)} ${f1(L - tipH)} Z" fill="${natural}"/>`;
    }
    if (sh && (sh.gloss || sh.shimmer)) s += `<path d="M${f1(-hw * .35)} 1 L${f1(-hw * .35)} ${f1(Math.max(1.6, L * .55))}" stroke="#fff" stroke-width="${f1(hw * .38)}" stroke-linecap="round" opacity=".6"/>`;
    else if (!sh) s += `<path d="M${f1(-hw * .3)} 1.2 L${f1(-hw * .3)} ${f1(Math.max(1.6, L * .45))}" stroke="#fff" stroke-width="${f1(hw * .3)}" stroke-linecap="round" opacity=".35"/>`;
    return s;
  }
  // fingertips in hand space: [u, v at the tip, half-width, lean in degrees]
  const FINGER_TIPS = [[15.5, 57.2, 1.55, 8], [7.4, 80.6, 1.45, 2], [2.2, 86, 1.45, 0], [-3.2, 81, 1.38, -1], [-8.2, 71.5, 1.15, -3]];
  function nails(av, mk) {
    const skin = SKIN[av.skin] || SKIN[2], natural = mix(skin, '#ffe1ea', .5);
    const len = NAIL_EXT[av.nailLen] != null ? av.nailLen : 'medium', ext = NAIL_EXT[len];
    const shape = NAIL_SHAPES.includes(av.nailShape) ? av.nailShape : 'round';
    let hand = '';
    for (const [u, v, hw, a] of FINGER_TIPS) {
      const r = (HAND_A * 180 / Math.PI) + a, rad = a * Math.PI / 180, bed = hw * 3.3;
      const b = handPt(u + Math.sin(rad) * bed, v - Math.cos(rad) * bed);
      hand += `<g transform="translate(${f1(b[0])} ${f1(b[1])}) rotate(${f1(r)})">${nailSVG(hw, bed + ext, shape, mk.nails, natural, ext)}</g>`;
    }
    let feet = '';
    TOES.forEach(([a, b, tip], i) => {
      const big = i === 4, hw = big ? 2.9 : 1.15, cx = (a + b) / 2 + (big ? .5 : 0), bed = big ? 4 : 2.6;
      feet += `<g transform="translate(${f1(cx)} ${f1(tip - bed - .4)})">${nailSVG(hw, bed, 'round', mk.toes, natural, 0)}</g>`;
    });
    return { hand: both(hand), feet: both(feet) };
  }
  /* ---------- underwear: bras and panties ----------
     Drawn in design space under every piece of clothing, so a style that doesn't suit the outfit
     shows (straps above a tube top, a waistband over low-rise jeans). */
  const BRA_STYLES = [['standard', 'Standard'], ['strapless', 'Strapless'], ['halter', 'Halter'], ['bralette', 'Bralette'], ['sports', 'Sports'], ['none', 'None']];
  const PANTY_STYLES = [['bikini', 'Bikini'], ['brief', 'Brief'], ['highwaist', 'High-Waist'], ['boyshort', 'Boyshort'], ['thong', 'Thong']];
  const UNDER_COLORS = [['Lilac', '#f1e4ff'], ['White', '#ffffff'], ['Blush', '#ffd3e8'], ['Nude', '#e7c3a6'], ['Mocha', '#a47454'], ['Cocoa', '#6a4330'], ['Hot Pink', '#ff4fae'], ['Cherry', '#d1213a'], ['Black', '#231628'], ['Sky', '#cfe7ff'], ['Mint', '#a8ecd1'], ['Butter', '#fff1a6'], ['Peach', '#ffc4a3'], ['Lavender', '#b99af0'], ['Navy', '#2b3a6b'], ['Emerald', '#1f8a5b']];
  const ux = y => f1(LX(y) - 1), uxR = y => f1(W - LX(y) + 1);
  const underSt = c => dk(c === '#ffffff' ? '#d8d0e0' : c, .35);
  function braSVG(style, c) {
    const st = underSt(c), fill = `fill="${c}" stroke="${st}" stroke-width="1.6" stroke-linejoin="round"`;
    const sideUp = (y1, y0) => { const pts = []; for (let y = y1; y >= y0; y -= 12) pts.push([LX(y) - 1, y]); if (pts.at(-1)[1] !== y0) pts.push([LX(y0) - 1, y0]); return cr(pts); };
    const strap = (x0, y0, x1, y1, w) => `<path d="M${x0} ${y0} L${x1} ${y1}" stroke="${st}" stroke-width="${w + 1.6}" stroke-linecap="round"/><path d="M${x0} ${y0} L${x1} ${y1}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    if (style === 'none') return '';
    if (style === 'strapless') {
      const side = [328, 344, 360, 374, 388].map(y => [LX(y) - 1, y]), sideR = mir(side);
      return `<path d="${M(side[0])} Q200 352 ${pt(sideR[0])}${cr(sideR)} Q200 398 ${pt(side.at(-1))}${cr(rev(side))} Z" ${fill}/>` +
        `<path d="M200 344 L200 392" stroke="${st}" stroke-width="1.2" opacity=".45"/>`;
    }
    if (style === 'standard') {
      const half = strap(173, 322, 169, 273, 2.6) +
        `<path d="M${ux(336)} 336 C156 328 166 321 173 321 C183 334 193 350 199 362 L199 386 C188 393 168 393 ${ux(388)} 388${sideUp(388, 336)} Z" ${fill}/>` +
        `<path d="M${ux(384)} 384 Q186 389 199 387 L199 397 Q186 399 ${ux(397)} 397 Z" ${fill}/>` +
        `<path d="M173 323 C176 346 184 367 197 382" fill="none" stroke="${st}" stroke-width="1.1" opacity=".5"/>`;
      return both(half) + `<circle cx="200" cy="381" r="2.6" fill="${lt(c, .4)}" stroke="${st}" stroke-width="1"/>`;
    }
    if (style === 'halter' || style === 'bralette') {
      const lace = style === 'bralette';
      const top = lace ? strap(176, 320, 169, 273, 1.6) : `<path d="M177 318 C182 296 186 272 190 247" fill="none" stroke="${st}" stroke-width="4.2" stroke-linecap="round"/><path d="M177 318 C182 296 186 272 190 247" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
      const cup = `<path d="M${ux(352)} 352 C160 340 170 329 177 318 C186 336 194 354 199 368 L199 382 L${ux(382)} 382${sideUp(382, 352)} Z" ${fill}/>`;
      const band = `<path d="M${ux(380)} 380 L200 380 L200 ${lace ? 392 : 388} L${ux(lace ? 392 : 388)} ${lace ? 392 : 388} Z" ${fill}/>`;
      const trim = lace ? `<path d="M${ux(352)} 352 C160 340 170 329 177 318 C186 336 194 354 199 368" fill="none" stroke="${lt(c, .55)}" stroke-width="2" stroke-dasharray="1.5 2.5" stroke-linecap="round"/>` +
        [0, 1, 2, 3, 4].map(i => { const x = 199 - i * 10.5; return `<path d="M${f1(x)} 392 Q${f1(x - 5.2)} 398 ${f1(x - 10.5)} 392" fill="${c}" stroke="${st}" stroke-width="1.2"/>`; }).join('') : '';
      return both(top + cup + band + trim);
    }
    if (style === 'sports') {
      const half = `<path d="M${ux(346)} 346 C154 326 159 298 165 275 L180 266 C182 300 189 338 200 351 L200 405 L${ux(405)} 405${sideUp(405, 346)} Z" ${fill}/>` +
        `<path d="M${ux(392)} 392 Q186 397 200 397" fill="none" stroke="${st}" stroke-width="1.2" opacity=".6"/>` +
        `<path d="M167 277 L179 270" fill="none" stroke="${lt(c, .45)}" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
      return both(half);
    }
    return '';
  }
  function pantySVG(style, c) {
    const st = underSt(c), fill = `fill="${c}" stroke="${st}" stroke-width="1.6" stroke-linejoin="round"`;
    const band = (y, dip) => `<path d="M${ux(y)} ${y} Q200 ${y + dip} ${uxR(y)} ${y}" fill="none" stroke="${st}" stroke-width="1.1" opacity=".5"/>`;
    if (style === 'brief') return `<path d="M${ux(452)} 452 L${ux(492)} 492 Q181 520 199 562 L201 562 Q219 520 ${uxR(492)} 492 L${uxR(452)} 452 Q200 459 ${ux(452)} 452 Z" ${fill}/>` + band(458, 7);
    if (style === 'highwaist') return `<path d="M${ux(420)} 420 L${ux(442)} 442 L${ux(492)} 492 Q181 520 199 562 L201 562 Q219 520 ${uxR(492)} 492 L${uxR(442)} 442 L${uxR(420)} 420 Q200 425 ${ux(420)} 420 Z" ${fill}/>` + band(427, 5);
    if (style === 'boyshort') return `<path d="M${ux(466)} 466 L${ux(526)} 526 L${ux(584)} 584 Q172 590 197.5 587 L200 562 L202.5 587 Q228 590 ${uxR(584)} 584 L${uxR(526)} 526 L${uxR(466)} 466 Q200 472 ${ux(466)} 466 Z" ${fill}/>` +
      band(472, 6) + `<path d="M${ux(578)} 578 Q172 584 197 581 M${uxR(578)} 578 Q228 584 203 581" fill="none" stroke="${st}" stroke-width="1.1" opacity=".5"/>`;
    if (style === 'thong') {
      const str = `<path d="M${ux(474)} 474 Q160 478 177 479" fill="none" stroke="${st}" stroke-width="4.4" stroke-linecap="round"/><path d="M${ux(474)} 474 Q160 478 177 479" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`;
      return both(str) + `<path d="M176 477 Q200 482 224 477 Q213 520 201 561 L199 561 Q187 520 176 477 Z" ${fill}/>`;
    }
    return `<path d="M${ux(470)} 470 L${ux(500)} 500 Q178 522 199 562 L201 562 Q222 522 ${uxR(500)} 500 L${uxR(470)} 470 Q200 477 ${ux(470)} 470 Z" ${fill}/>`;
  }
  // What each starter piece allows underneath. neck: covered (default) | strapless | halter | thin | vneck;
  // rise: low (sits under the hip bones); fit: fitted (clingy fabric, lines would show).
  const UNDER_TAGS = {
    'b-tube-leo': { neck: 'strapless' }, 'b-tube-pink': { neck: 'strapless' }, 'b-tube-silver': { neck: 'strapless' },
    'b-cami-lilac': { neck: 'thin' }, 'b-cami-black': { neck: 'thin' },
    'b-halter-red': { neck: 'halter' }, 'b-halter-zebra': { neck: 'halter' },
    'b-vest-argyle': { neck: 'vneck' },
    'b-slip-champ': { neck: 'thin', fit: 'fitted' }, 'b-slip-black': { neck: 'thin', fit: 'fitted' },
    'b-leo-mini': { neck: 'halter', fit: 'fitted' },
    'b-flare-light': { rise: 'low' }, 'b-flare-dark': { rise: 'low' },
    'b-maxi-satin': { fit: 'fitted' },
    'b-tube-polka': { neck: 'strapless' }, 'b-tube-gold': { neck: 'strapless' }, 'b-tube-cow': { neck: 'strapless' }, 'b-tube-candy': { neck: 'strapless' },
    'b-off-white': { neck: 'strapless' }, 'b-off-gingham': { neck: 'strapless' },
    'b-cami-pink': { neck: 'thin' }, 'b-cami-red': { neck: 'thin' }, 'b-cami-emerald': { neck: 'thin' }, 'b-cami-floral': { neck: 'thin' },
    'b-halter-floral': { neck: 'halter' }, 'b-halter-sequin': { neck: 'halter' }, 'b-halter-strawb': { neck: 'halter' },
    'b-vest-plaid': { neck: 'vneck' }, 'b-camo-tee': { neck: 'vneck' },
    'b-slip-red': { neck: 'thin', fit: 'fitted' }, 'b-slip-lilac': { neck: 'thin', fit: 'fitted' }, 'b-slip-emerald': { neck: 'thin', fit: 'fitted' }, 'b-slip-sky': { neck: 'thin', fit: 'fitted' },
    'b-zebra-mini': { neck: 'halter', fit: 'fitted' }, 'b-maxi-floral': { neck: 'halter' },
    'b-tube-sequin': { neck: 'strapless', fit: 'fitted' }, 'b-party-gold': { neck: 'strapless', fit: 'fitted' },
    'b-gown-pink': { neck: 'thin' }, 'b-gingham-sun': { neck: 'thin' },
    'b-flare-white': { rise: 'low' }, 'b-flare-pink': { rise: 'low' }, 'b-cord': { rise: 'low' },
    'b-maxi-black': { fit: 'fitted' }, 'b-maxi-lilac': { fit: 'fitted' }, 'b-mini-leather': { fit: 'fitted' }, 'b-bike': { fit: 'fitted' },
  };
  const BRA_OK = {
    strapless: ['strapless', 'none'], halter: ['halter', 'strapless', 'none'],
    thin: ['strapless', 'none'], vneck: ['standard', 'strapless', 'bralette', 'sports', 'none'],
  };
  const NECK_WHY = { strapless: 'is strapless', halter: 'ties at the neck', thin: 'has thin straps', vneck: 'has a deep V-neck' };
  const BRA_PREF = ['standard', 'strapless', 'halter', 'bralette', 'sports', 'none'];
  const PANTY_PREF = ['bikini', 'thong', 'brief', 'highwaist', 'boyshort'];
  // which bra and panty styles suit what's worn; photo pieces have no tags, so they allow anything
  function underFit(worn) {
    let braOk = BRA_PREF.slice(), pantyOk = PANTY_PREF.slice(), braWhy = '', pantyWhy = '';
    for (const w of worn) {
      const it = w.item || w, t = it.builtin ? UNDER_TAGS[it.id] || {} : null;
      if (!t) continue;
      if (t.neck && BRA_OK[t.neck] && (it.cat === 'tops' || it.cat === 'dresses')) {
        braOk = braOk.filter(b => BRA_OK[t.neck].includes(b)); braWhy = `${it.name} ${NECK_WHY[t.neck]}`;
      }
      if (it.cat === 'bottoms' && pantyOk.includes('highwaist')) { pantyOk = pantyOk.filter(p => p !== 'highwaist'); pantyWhy = pantyWhy || `${it.name} sits below the waist`; }
      if (t.rise === 'low') { pantyOk = pantyOk.filter(p => p === 'bikini' || p === 'thong'); pantyWhy = `${it.name} sits low on the hips`; }
      if (t.fit === 'fitted') { pantyOk = pantyOk.filter(p => p === 'thong'); pantyWhy = `${it.name} is clingy, so lines would show`; }
    }
    return { braOk, pantyOk, braWhy, pantyWhy };
  }
  function underChoice(av, worn) {
    const f = underFit(worn);
    const bra = av.bra && av.bra !== 'auto' ? av.bra : f.braOk[0] || 'none';
    const panty = av.panty && av.panty !== 'auto' ? av.panty : f.pantyOk[0] || 'thong';
    return { bra, panty };
  }
  function base(av, worn = []) {
    const u = underChoice(av, worn), b0 = av.base || BASE_COLORS[0][1];
    return braSVG(u.bra, av.braColor || b0) + pantySVG(u.panty, av.pantyColor || b0);
  }
  // closet tile: the torso with just this piece on
  function underIcon(av, kind, style) {
    const b0 = av.base || BASE_COLORS[0][1];
    const piece = kind === 'bras' ? braSVG(style, av.braColor || b0) : pantySVG(style, av.pantyColor || b0);
    return cached('body' + av.skin, () => body(av)) + toCanon(piece);
  }

  const CAT_Z = { socks: 20, shoes: 30, bottoms: 40, dresses: 45, tops: 50, jewelry: 56, jackets: 60, rings: 62, bags: 66, glasses: 90, hats: 95 };
  const SUB_Z = { neck: 56, ears: 86, wrist: 64, hair: 88 };

  // Rooms are 1600 wide (x -600…1000). In a wider window they go on as their own mirror image on both sides.
  let wideN = 0;
  const WIDER = g => {
    const id = 'wd' + (++wideN).toString(36);
    return `<clipPath id="${id}c" clipPathUnits="userSpaceOnUse"><rect x="-600" y="-600" width="1600" height="2400"/></clipPath><g id="${id}" clip-path="url(#${id}c)">${g}</g>` +
      `<use href="#${id}" transform="translate(-1199 0) scale(-1 1)"/><use href="#${id}" transform="translate(1999 0) scale(-1 1)"/>`;
  };
  function room(av, wide) {
    const go = wide ? WIDER : g => g;
    const r = ROOMS.find(x => x.id === av.room) || ROOMS.find(x => x.id === 'pink');
    if (r.scene) return `<g class="scene">${go(SCENES.draw(r.id))}</g>` + (r.bare ? '<ellipse cx="200" cy="952" rx="104" ry="15" fill="#2a1030" opacity=".22"/>' :
      `<ellipse cx="200" cy="958" rx="168" ry="30" fill="${r.rug}" stroke="${INK}" stroke-opacity=".3" stroke-width="2"/><ellipse cx="200" cy="958" rx="150" ry="22" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-dasharray="3 6"/>`);
    return go(`<rect x="-600" y="-600" width="1600" height="2400" fill="${r.wall}"/><rect x="-600" y="-600" width="1600" height="2400" fill="url(#spot)" opacity="${r.glow ?? 1}"/>`) +
      `<ellipse cx="200" cy="958" rx="168" ry="30" fill="${r.rug}" stroke="${INK}" stroke-opacity=".25" stroke-width="2"/>` +
      `<ellipse cx="200" cy="958" rx="150" ry="22" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="3 6"/>` +
      (r.glow === 0 ? '' : `<path d="${starPath(36, 120, 14, 6)}" fill="#fff" opacity=".7"/><path d="${starPath(372, 260, 10, 4.5)}" fill="#fff" opacity=".7"/><path d="${starPath(350, 70, 6, 2.6)}" fill="#fff" opacity=".8"/>`);
  }

  /* ---------- body points: the realistic body → a photo model's proportions ---------- */
  const ANCHORS0 = { crown: [200, 46], chin: [200, 161], shL: [97, 240], shR: [303, 240], waL: [149, 357], waR: [251, 357], hiL: [115, 480], hiR: [285, 480], knL: [137, 683], knR: [263, 683], anL: [157, 880], anR: [243, 880] };
  // Arm joints (the middle of the arm, not its edge): narrowest point of the elbow and the wrist.
  // Optional on a model: without them the arms follow the body rows as before.
  const ARM0 = { elL: [104, 360], elR: [296, 360], wrL: [74, 519], wrR: [326, 519] };
  const ARM_KEYS = Object.keys(ARM0);
  const okPt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  // how much a canonical left-side point belongs to the arm rather than the torso (0..1): left of the
  // gap between the arm's inner edge and the torso's outline, below the shoulder cap
  function armShare(x, y) {
    if (y < 250 || y > 660) return 0;
    const g = (interp(OUT_C, y) + interp(AI_C, Math.min(y, 588))) / 2;
    const side = Math.max(0, Math.min(1, (g - x) / 8 + .5)), top = Math.max(0, Math.min(1, (y - 250) / 35)), bot = Math.max(0, Math.min(1, (660 - y) / 30));
    return side * top * top * (3 - 2 * top) * bot;
  }
  function makeWarp(anchors) {
    const A = {};
    for (const k of Object.keys(ANCHORS0)) A[k] = (anchors && anchors[k]) || ANCHORS0[k];
    const vx = A.chin[0] - A.crown[0], vy = A.chin[1] - A.crown[1];
    const hs = Math.max(.2, Math.hypot(vx, vy) / 115), ha = Math.atan2(-vx, vy) * 180 / Math.PI;
    const rad = ha * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    const headT = `translate(${f1(A.crown[0])} ${f1(A.crown[1])}) rotate(${f1(ha)}) scale(${hs.toFixed(4)}) translate(-200 -46)`;
    const headTinv = `translate(200 46) scale(${(1 / hs).toFixed(4)}) rotate(${f1(-ha)}) translate(${f1(-A.crown[0])} ${f1(-A.crown[1])})`;
    const headPt = (x, y) => { const dx = (x - 200) * hs, dy = (y - 46) * hs; return [A.crown[0] + dx * cos - dy * sin, A.crown[1] + dx * sin + dy * cos]; };
    const my = (a, b) => (A[a][1] + A[b][1]) / 2;
    // canonical y, canonical left edge, model left x, model right x, model y
    const lv = [
      [161, 178, A.chin[0] - 22 * hs, A.chin[0] + 22 * hs, A.chin[1]],
      [240, 97, A.shL[0], A.shR[0], my('shL', 'shR')],
      [357, 149, A.waL[0], A.waR[0], my('waL', 'waR')],
      [480, 115, A.hiL[0], A.hiR[0], my('hiL', 'hiR')],
      [683, 137, A.knL[0], A.knR[0], my('knL', 'knR')],
      [880, 157, A.anL[0], A.anR[0], my('anL', 'anR')],
    ];
    const yp = [[46, A.crown[1]], ...lv.map(l => [l[0], l[4]])];
    // below the ankles: the whole figure's height scale (the knee-to-ankle span alone is too sensitive to
    // where the knee points sit, and would lift or sink the feet)
    yp.push([FLOOR_Y, lv[5][4] + (FLOOR_Y - 880) * (lv[5][4] - A.crown[1]) / (880 - 46)]);
    function Wbody(x, y) {
      const Y = lerpTable(yp, y);
      let i = 0;
      while (i < lv.length - 2 && y > lv[i + 1][0]) i++;
      const a = lv[i], b = lv[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
      const eC = a[1] + (b[1] - a[1]) * t, eL = a[2] + (b[2] - a[2]) * t, eR = a[3] + (b[3] - a[3]) * t, c = (eL + eR) / 2;
      return x <= 200 ? [c - (200 - x) * (c - eL) / (200 - eC), Y] : [c + (x - 200) * (eR - c) / (200 - eC), Y];
    }
    // Arms: where a model marks its elbows or wrists, points on the arm ride along the bones
    // shoulder → elbow → wrist (→ hand), blended at the elbow and into the torso at the armpit.
    for (const k of ARM_KEYS) A[k] = anchors && okPt(anchors[k]) ? anchors[k] : Wbody(...ARM0[k]).map(f1);
    const bones = {};
    for (const sd of ['L', 'R']) {
      if (!anchors || !(okPt(anchors['el' + sd]) || okPt(anchors['wr' + sd]))) continue;
      // the right arm is worked mirrored, in the left arm's canonical space, and mirrored back
      const m = sd === 'L' ? p => p : p => [400 - p[0], p[1]];
      bones[sd] = { s0: ANCHORS0.shL, e0: ARM0.elL, w0: ARM0.wrL, s1: m(A['sh' + sd]), e1: m(A['el' + sd]), w1: m(A['wr' + sd]) };
    }
    const frame = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return { u: [dx / L, dy / L], n: [-dy / L, dx / L], L }; };
    // canonical point (left-side space) through one bone: along-bone distance scaled to the new bone, across scaled with the body
    const viaBone = (P, a0, b0, a1, b1, along) => {
      const f0 = frame(a0, b0), f1_ = frame(a1, b1), dx = P[0] - a0[0], dy = P[1] - a0[1];
      const t = dx * f0.u[0] + dy * f0.u[1], d = dx * f0.n[0] + dy * f0.n[1], tt = along == null ? t * f1_.L / f0.L : t * along;
      return [a1[0] + f1_.u[0] * tt + f1_.n[0] * d * hs, a1[1] + f1_.u[1] * tt + f1_.n[1] * d * hs];
    };
    function armPt(b, P) {
      // forearm side of the elbow? (projection onto the forearm bone)
      const fF = frame(b.e0, b.w0), tF = ((P[0] - b.e0[0]) * fF.u[0] + (P[1] - b.e0[1]) * fF.u[1]) / fF.L;
      const up = viaBone(P, b.s0, b.e0, b.s1, b.e1);
      let lo;
      if (tF > 1) {   // the hand keeps its own size, turned with the forearm
        const fw = frame(b.e1, b.w1), dx = P[0] - b.w0[0], dy = P[1] - b.w0[1];
        const t = dx * fF.u[0] + dy * fF.u[1], d = dx * fF.n[0] + dy * fF.n[1];
        lo = [b.w1[0] + (fw.u[0] * t + fw.n[0] * d) * hs, b.w1[1] + (fw.u[1] * t + fw.n[1] * d) * hs];
      } else lo = viaBone(P, b.e0, b.w0, b.e1, b.w1);
      const k = Math.max(0, Math.min(1, (tF + .15) / .3)), w = k * k * (3 - 2 * k);
      return [up[0] + (lo[0] - up[0]) * w, up[1] + (lo[1] - up[1]) * w];
    }
    function Wf(x, y) {
      const q = Wbody(x, y), sd = x <= 200 ? 'L' : 'R', b = bones[sd];
      if (!b) return q;
      const P = sd === 'L' ? [x, y] : [400 - x, y], w = armShare(P[0], P[1]);
      if (w <= 0) return q;
      const a = armPt(b, P), r = sd === 'L' ? a : [400 - a[0], a[1]];
      return [q[0] + (r[0] - q[0]) * w, q[1] + (r[1] - q[1]) * w];
    }
    // body half-width at canonical row y: [drawn figure, this model]
    function halfW(y) {
      let i = 0;
      while (i < lv.length - 2 && y > lv[i + 1][0]) i++;
      const a = lv[i], b = lv[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
      return [200 - (a[1] + (b[1] - a[1]) * t), ((a[3] - a[2]) + ((b[3] - b[2]) - (a[3] - a[2])) * t) / 2];
    }
    // A photo piece covering canonical rows y0..y1: its top and bottom land where those rows land, and
    // it widens by the ratio of the widest body rows it covers. Clothes hang from the shoulders or the
    // hips, so the drawn figure's narrow waist must not set their width.
    function span(y0, y1) {
      const lo = Math.max(161, y0), hi = Math.min(880, y1), n = hi > lo ? 16 : 0;
      let c = 0, m = 0;
      for (let k = 0; k <= n; k++) {
        const h = halfW(n ? lo + (hi - lo) * k / n : Math.max(161, Math.min(880, (y0 + y1) / 2)));
        c = Math.max(c, h[0]); m = Math.max(m, h[1]);
      }
      return { top: lerpTable(yp, y0), bot: lerpTable(yp, y1), kx: c > 0 ? m / c : 1 };
    }
    // canonical point → the model's arm, for one side (null when that arm's joints are not marked)
    const armMap = sd => bones[sd] ? (x, y) => { const a = armPt(bones[sd], [sd === 'L' ? x : 400 - x, y]); return sd === 'L' ? a : [400 - a[0], a[1]]; } : null;
    // A photo's hands rarely hang where the drawn doll's do, so a model may mark its ring finger: rings
    // are then drawn there whole, sized like the head, instead of being bent along with the body.
    const ring = anchors && Array.isArray(anchors.ring) && anchors.ring.length === 2 && anchors.ring.every(Number.isFinite) ? anchors.ring : null;
    const ringT = ring ? `translate(${f1(ring[0])} ${f1(ring[1])}) scale(${hs.toFixed(4)}) translate(${f1(-RING0[0])} ${f1(-RING0[1])})` : '';
    return { A, W: Wf, B: Wbody, scale: (x, y) => localScale(Wf, x, y), span, armMap, headT, headTinv, headPt, hs, ha, ring, ringT };
  }
  /* A drawn garment on a photo model: only its sleeves (and what is drawn on them) follow the model's arms.
     A skirt, a hem or a coat's side can be just as far out as the arm, but hangs from the body. */
  function wearSVG(svg, it, warp) {
    if (it.cat === 'bottoms' || (it.cat === 'dresses' && !it.slv)) return mapSVG(svg, warp.B);
    if (it.cat !== 'tops' && it.cat !== 'dresses' && it.cat !== 'jackets') return mapSVG(svg, warp.W);
    const pick = new Map(), which = a => {   // (a known sleeve shape, or a part that stays beside the arm below the armpit)
      if (!pick.has(a)) {
        const d = /\sd="([^"]*)"/.exec(a), n = d ? (d[1].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number) : []; let on = 0, all = 0;
        for (let i = 0; i + 1 < n.length; i += 2) if (n[i + 1] > 288) { all++; if (armShare(n[i] <= 200 ? n[i] : W - n[i], n[i + 1]) > .5) on++; }
        pick.set(a, !all || (d && it.slv && it.slv.includes(d[0])) || on / all > .7 ? warp.W : warp.B);
      }
      return pick.get(a);
    };
    return svg.split(/(\x3c!--slv--\x3e[\s\S]*?\x3c!--\/slv--\x3e)/).map((c, i) => mapSVG(c, i % 2 ? warp.W : (x, y, a) => which(a)(x, y))).join('');
  }
  const isHeadItem = it => it.anchor === 'head' || it.cat === 'hats' || it.cat === 'glasses' || it.cat === 'hair' || (it.cat === 'jewelry' && !it.builtin && (it.sub === 'ears' || it.sub === 'hair'));
  // The closet's photo bags are stiff things held in the hand: they keep their own shape and hang from the
  // model's hand, where clothes stretch with the body. GRIP is that spot in the drawn figure's hand.
  // Necklaces do the same from the base of the neck: a real neck is wider than the doll's, like a real head.
  // (fit.g marks both; pieces placed before this existed keep their place)
  // → [the spot on the drawn figure, the same spot on the model], or null for everything else
  const GRIP = [74, 572], NAPE = [200, 190];
  function hangOf(it, warp) {
    if (!it.fit || !it.fit.g) return null;
    if (it.cat === 'bags') return [GRIP, warp.W(...GRIP)];
    if (!isNecklace(it)) return null;
    const A = warp.A, t = .28, sx = (A.shL[0] + A.shR[0]) / 2, sy = (A.shL[1] + A.shR[1]) / 2;
    return [NAPE, [A.chin[0] + (sx - A.chin[0]) * t, A.chin[1] + (sy - A.chin[1]) * t]];
  }
  // where a photo piece actually shows on screen, given the model's body points
  function displayFit(it, warp) {
    const f = it.fit;
    if (!warp || !f || it.cat === 'model') return f;
    if (isHeadItem(it)) { const p = warp.headPt(f.cx, f.cy); return { ...f, cx: p[0], cy: p[1], w: f.w * warp.hs, h: f.h * warp.hs, r: (f.r || 0) + warp.ha }; }
    const hang = hangOf(it, warp);
    if (hang) { const [a, g] = hang, k = warp.hs; return { ...f, cx: g[0] + (f.cx - a[0]) * k, cy: g[1] + (f.cy - a[1]) * k, w: f.w * k, h: f.h * k }; }
    // (a bracelet keeps its place on the arm, its own proportions, and turns with the wrist)
    if (it.cat === 'jewelry' && it.sub === 'wrist') {
      const sd = f.cx <= 200 ? 'L' : 'R', a = warp.armMap(sd);
      if (a) { const p = a(f.cx, f.cy), q = a(f.cx, f.cy - 24), o = ARM0['wr' + sd], e = ARM0['el' + sd], t0 = Math.atan2(o[0] - e[0], o[1] - e[1]), t1 = Math.atan2(p[0] - q[0], p[1] - q[1]); return { ...f, cx: p[0], cy: p[1], w: f.w * warp.hs, h: f.h * warp.hs, r: (f.r || 0) + (t0 - t1) * 180 / Math.PI }; }
    }
    const p = warp.W(f.cx, f.cy), s = warp.span(f.cy - f.h / 2, f.cy + f.h / 2);
    return { ...f, cx: p[0], cy: (s.top + s.bot) / 2, w: f.w * s.kx, h: s.bot - s.top };
  }
  function itemScale(it, warp) {
    if (!warp || it.cat === 'model') return [1, 1];
    if (isHeadItem(it) || hangOf(it, warp)) return [warp.hs, warp.hs];
    const f = it.fit, s = warp.span(f.cy - f.h / 2, f.cy + f.h / 2);
    return [s.kx, (s.bot - s.top) / Math.max(1, f.h)];
  }

  /* A photo piece placed by its fit box. */
  const ARMS_FRONT = { tops: 1, jackets: 1, dresses: 1, bottoms: 1 };
  // doll's arms in front of a photo piece? default only for bottoms (tops/jackets/dresses have their own sleeves)
  const armsFront = it => !!ARMS_FRONT[it.cat] && (it.fit && it.fit.arms != null ? it.fit.arms !== false : it.cat === 'bottoms');
  /* Angle fixes for a piece photographed from the side, above or below. In the piece's own frame:
     sk  lean (degrees): slides the top sideways against the bottom
     tp  taper: + makes the top narrower and the bottom wider (a photo taken from above), − the reverse
     tl  side turn: + makes the left edge taller than the right (the piece turned away on the right)
     q   free corner pins: extra offsets for the corners TL, TR, BR, BL, in parts of the width / height */
  const isBent = ft => !!ft && (Math.abs(ft.sk || 0) > .05 || Math.abs(ft.tp || 0) > .002 || Math.abs(ft.tl || 0) > .002 || (Array.isArray(ft.q) && ft.q.some(v => Math.abs(v) > .0005)));
  const CORNER_U = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
  // the four corners in the piece's own frame (centre at 0,0; flip not applied), without (pins = false) or with the free pins
  function cornersLocal(ft, pins = true) {
    const t = Math.tan((ft.sk || 0) * Math.PI / 180), tp = ft.tp || 0, tl = ft.tl || 0, q = Array.isArray(ft.q) ? ft.q : null;
    return CORNER_U.map(([ux, uy], i) => {
      const y = uy * ft.h * (1 - tl * ux * 2) ;
      let x = ux * ft.w * (1 + tp * uy * 2) - y * t;
      let yy = y;
      if (pins && q) { x += (q[i * 2] || 0) * ft.w; yy += (q[i * 2 + 1] || 0) * ft.h; }
      return [x, yy];
    });
  }
  // the corners on the stage
  function quadCorners(ft) {
    const r = (ft.r || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), sx = ft.flip ? -1 : 1;
    return cornersLocal(ft).map(([x, y]) => [ft.cx + c * x * sx - s * y, ft.cy + s * x * sx + c * y]);
  }
  let meshN = 0;
  // the photo drawn over a grid of small pieces, each bent to its own patch of the four-corner shape
  function bentImage(url, ft) {
    const P = cornersLocal(ft), id = 'pm' + (++meshN).toString(36);
    const at = (u, v) => [
      (1 - u) * (1 - v) * P[0][0] + u * (1 - v) * P[1][0] + u * v * P[2][0] + (1 - u) * v * P[3][0],
      (1 - u) * (1 - v) * P[0][1] + u * (1 - v) * P[1][1] + u * v * P[2][1] + (1 - u) * v * P[3][1]];
    const NX = 8, NY = 10;
    let out = `<defs><image id="${id}" href="${url}" width="1" height="1" preserveAspectRatio="none"/></defs>`;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const u0 = i / NX, v0 = j / NY, du = 1 / NX, dv = 1 / NY;
      const o = at(u0, v0), a = at(u0 + du, v0), b = at(u0, v0 + dv);
      const m = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]].map(v => +v.toFixed(3));
      // each patch reaches 2 units into its neighbours so no hairline shows between them
      const ex = i < NX - 1 ? 1 + 2 / Math.max(1, Math.hypot(m[0], m[1])) : 1, ey = j < NY - 1 ? 1 + 2 / Math.max(1, Math.hypot(m[2], m[3])) : 1;
      out += `<g transform="matrix(${m.join(' ')})"><svg width="${+ex.toFixed(4)}" height="${+ey.toFixed(4)}" viewBox="${+u0.toFixed(4)} ${+v0.toFixed(4)} ${+(du * ex).toFixed(5)} ${+(dv * ey).toFixed(5)}" preserveAspectRatio="none"><use href="#${id}"/></svg></g>`;
    }
    return out;
  }
  /* What goes behind the body. A garment photographed flat shows the inside of its back at the neck: the
     lining, the label, the back of the collar or hood. it.bk outlines those parts as polygons in fractions
     of the picture's width and height. The picture is then drawn twice: the front with them cut out, and
     behind the body only them (grown a little, so no gap shows along the seam). */
  const hasBack = it => isNecklace(it) ? !!neckBk(it) : Array.isArray(it.bk) && it.bk.length > 0 && !!BEHIND_Z[it.cat];
  const BEHIND_Z = { jackets: 3, dresses: 5, tops: 6, bottoms: 7, jewelry: 8, shoes: 8 };
  /* A necklace photographed flat is a whole loop. Worn, everything above the base of the neck (NAPE in the
     drawn figure) runs round the back, so that part goes behind the body by itself, wherever the necklace is
     moved, and is drawn flattened (BACK_SQ), the way a ring looks seen from the front. */
  const BACK_SQ = .3;
  const isNecklace = it => it.cat === 'jewelry' && !it.builtin && (it.sub || 'neck') === 'neck';
  function neckBk(it) {
    const f = it.fit; if (!f || !(f.h > 0)) return null;
    const v = Math.min(.6, (NAPE[1] - (f.cy - f.h / 2)) / f.h);
    return v > .01 ? [[[-.05, -.05], [1.05, -.05], [1.05, v], [-.05, v]]] : null;
  }
  const bkOf = it => isNecklace(it) ? neckBk(it) : it.bk;
  function growPoly(P, d) {
    let a = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; });
    const s = a > 0 ? d : -d, n = P.length;
    return P.map((p, i) => {
      const q = P[(i + n - 1) % n], r = P[(i + 1) % n], l1 = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, l2 = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1;
      const nx = (p[1] - q[1]) / l1 + (r[1] - p[1]) / l2, ny = -(p[0] - q[0]) / l1 - (r[0] - p[0]) / l2, l = Math.hypot(nx, ny);
      return l < .2 ? p : [p[0] + nx / l * s, p[1] + ny / l * s];
    });
  }
  const backD = (it, map, grow) => bkOf(it).map(B => { const P = B.map(p => map(p[0], p[1])); return 'M' + (grow ? growPoly(P, grow) : P).map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L') + ' Z'; }).join(' ');
  // a soft shadow the front casts through the opening, along the seam (not where it leaves the picture)
  function backShade(it, map) {
    let d = '';
    for (const B of it.bk) { let on = false; for (const p of [...B, B[0]]) { const inside = p[0] > 0 && p[0] < 1 && p[1] > 0 && p[1] < 1, q = map(p[0], p[1]); if (inside) d += (on ? ' L' : ' M') + f1(q[0]) + ' ' + f1(q[1]); on = inside; } }
    return `<g fill="none" stroke="#2a0c1c" stroke-linejoin="round" pointer-events="none"><path d="${d}" stroke-width="7" opacity=".07"/><path d="${d}" stroke-width="4" opacity=".12"/><path d="${d}" stroke-width="1.7" opacity=".3"/></g>`;
  }
  // part: 'f' the front, 'b' what goes behind the body, nothing = the whole picture
  function partClip(it, part, map, s) {
    if (!part || !hasBack(it)) return part === 'b' ? '' : s;
    const id = 'bk' + (++meshN).toString(36), seam = part === 'b' && isNecklace(it) ? map(.5, neckBk(it)[0][2][1])[1] : null;
    const sq = g => seam == null ? g : `<g transform="translate(0 ${f1(seam * (1 - BACK_SQ))}) scale(1 ${BACK_SQ})">${g}</g>`;
    return `<defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse">` + (part === 'b' ? `<path d="${backD(it, map, 1.6)}"/>` : `<path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z ${backD(it, map)}"/>`) + `</clipPath></defs>` + (part === 'f' && it.cat !== 'bottoms' && !isNecklace(it) ? backShade(it, map) : '') + sq(`<g clip-path="url(#${id})">${s}</g>`);
  }
  /* The drawn figure's waist is much narrower than her hips, so trousers and skirts photographed flat would
     stand away from it with square corners. it.wb gives the garment's own side edges near the top ([v, left,
     right] in fractions of the picture); from the hips up to the waistband they are drawn in to follow the body. */
  const HIP_Y = 482;
  function cinch(it) {
    const f = it.fit, f0 = it.fit0 || f, top = f0.cy - f0.h / 2, vE = (HIP_Y - top) / f0.h, wb = it.wb, m = f.flip ? 1 : 0;
    if (!(vE > .02) || vE > .98 || Math.abs(f.r || 0) > 8) return null;
    const K = wb.map(([v, a, b]) => {
      const y = top + v * f0.h, t = Math.max(0, Math.min(1, (y - top) / (HIP_Y - top))), on = 1 - t * t * (3 - 2 * t), side = sideC(Math.max(330, y)) - 2.2;
      const l = m ? 1 - b : a, r = m ? 1 - a : b, L = f0.cx + (l - .5) * f0.w, R = f0.cx + (r - .5) * f0.w;
      const L1 = L + Math.max(0, Math.min(40, side - L)) * on, R1 = R - Math.max(0, Math.min(40, R - (W - side))) * on;
      const l1 = (L1 - f0.cx) / f0.w + .5, r1 = (R1 - f0.cx) / f0.w + .5, k = (r1 - l1) / Math.max(.05, r - l);
      return m ? [v, 1 - r1 + (0 - a) * k, k] : [v, l1 - a * k, k];   // u' = offset + k·u
    });
    if (K.every(q => q[2] > .985)) return null;
    const at = v => { if (v >= vE) return [0, 1]; if (v <= K[0][0]) return K[0].slice(1); for (let i = 0; i + 1 < K.length; i++) if (v <= K[i + 1][0]) { const a = K[i], b = K[i + 1], t = (v - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } const a = K[K.length - 1], t = (v - a[0]) / Math.max(1e-6, vE - a[0]); return [a[1] * (1 - t), a[2] + (1 - a[2]) * t]; };
    const draw = url => {
      const id = 'cn' + (++meshN).toString(36), n = Math.max(6, Math.round((HIP_Y - top) / 1.3)), w = f.w, h = f.h, o = 1.3 / h;
      let g = `<svg x="${f1(-w / 2)}" y="${((vE - .5) * h).toFixed(2)}" width="${f1(w)}" height="${((1 - vE) * h).toFixed(2)}" viewBox="0 ${vE.toFixed(5)} 1 ${(1 - vE).toFixed(5)}" preserveAspectRatio="none"><use href="#${id}"/></svg>`;
      for (let i = n - 1; i >= 0; i--) {
        const a = vE * i / n, e = vE / n + o, [x, k] = at(a + vE / n / 2);
        g += `<svg x="${((x - .5) * w).toFixed(2)}" y="${((a - .5) * h).toFixed(2)}" width="${(k * w).toFixed(2)}" height="${(e * h).toFixed(2)}" viewBox="0 ${a.toFixed(5)} 1 ${e.toFixed(5)}" preserveAspectRatio="none"><use href="#${id}"/></svg>`;
      }
      return `<defs><image id="${id}" href="${url}" width="1" height="1" preserveAspectRatio="none"/></defs>${g}`;
    };
    return { u: (u, v) => { const [x, k] = at(v); return x + k * u; }, draw };
  }
  function photo(it, url, dataCat, plain, ft = it.fit, part) {
    ft = ft || { cx: 200, cy: 400, w: 100, h: 100, r: 0, z: 0 };
    const sx = ft.flip ? -1 : 1, bent = isBent(ft), Q = bent && part ? cornersLocal(ft) : null;
    const at = Q ? (u, v) => [0, 1].map(k => (1 - u) * (1 - v) * Q[0][k] + u * (1 - v) * Q[1][k] + u * v * Q[2][k] + (1 - u) * v * Q[3][k]) : (u, v) => [(u - .5) * ft.w, (v - .5) * ft.h];
    const cn = !bent && it.cat === 'bottoms' && it.wb && ft === it.fit ? cinch(it) : null;
    const img = partClip(it, part, cn ? (u, v) => at(cn.u(u, v), v) : at, bent ? bentImage(url, ft) : cn ? cn.draw(url) : `<image href="${url}" x="${f1(-ft.w / 2)}" y="${f1(-ft.h / 2)}" width="${f1(ft.w)}" height="${f1(ft.h)}" preserveAspectRatio="none"/>`);
    let s = `<g data-cat="${dataCat || it.cat}"${plain ? '' : ` data-id="${it.id}"`} transform="translate(${f1(ft.cx)} ${f1(ft.cy)}) rotate(${f1(ft.r || 0)})${sx < 0 ? ' scale(-1 1)' : ''}">${img}</g>`;
    if (it.cat === 'jewelry' && it.sub === 'ears') s += `<g data-cat="${it.cat}" transform="translate(${f1(W - ft.cx)} ${f1(ft.cy)}) rotate(${f1(-(ft.r || 0))}) scale(${-sx} 1)">${img}</g>`;
    if (part !== 'b' && armsFront({ cat: it.cat, fit: ft })) s = armclip(s);
    return s;
  }
  /* A collection garment on a photo model. It is cut to the drawn figure's outline and it.sl gives each
     sleeve's inner edge, so the body of it hangs like any photo piece while the sleeves bend along the
     model's own arms. Returns null when the plain way is right (no sleeves, no marked arms, a turned piece). */
  // Keeps an edge that trims trousers beside a top from cutting into the figure's own hips (sg -1 left, 1 right).
  // Above the hips the top's own edge counts, so no waistband peeks out beside a slim top.
  function bodyEdge(warp) {
    const T = []; for (let y = 330; y <= 660; y += 10) { const l = [sideC(y), y], q = [W - sideC(y), y], a = warp ? warp.W(...l) : l, b = warp ? warp.W(...q) : q; T.push([a[0], b[0], a[1], y]); }
    return (x, y, sg) => { let i = 0; while (i < T.length - 2 && y > T[i + 1][2]) i++; const a = T[i], b = T[i + 1], t = Math.max(0, Math.min(1, (y - a[2]) / (b[2] - a[2]))), k = sg < 0 ? 0 : 1, e = a[k] + (b[k] - a[k]) * t + sg * 1.5, on = Math.max(0, Math.min(1, (a[3] + (b[3] - a[3]) * t - (warp ? 428 : 385)) / 26)); return (e - x) * sg > 0 ? x + (e - x) * on : x; };
  }
  function hungPhoto(it, url, dataCat, plain, warp, trims, over, part) {
    const f = it.fit, f0 = it.fit0 || f;
    if (!it.sl || !warp || !f || f.flip || Math.abs(f.r || 0) > .5 || isBent(f)) return null;
    const F = displayFit(it, warp), id = 'pm' + (++meshN).toString(36), left = f.cx - f.w / 2, top = f.cy - f.h / 2;
    const flat = (x, y) => [F.cx + (x - f.cx) * F.w / f.w, F.cy + (y - f.cy) * F.h / f.h];
    const pth = P => 'M' + P.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L') + ' Z';
    const uv = (u, v) => [F.cx + (u - .5) * F.w, F.cy + (v - .5) * F.h];
    if (part === 'b') return it.sl.L && warp.armMap('L') || it.sl.R && warp.armMap('R') ? `<g data-cat="${dataCat || it.cat}"${plain ? '' : ` data-id="${it.id}"`}>${partClip(it, 'b', uv, `<image href="${url}" x="${f1(F.cx - F.w / 2)}" y="${f1(F.cy - F.h / 2)}" width="${f1(F.w)}" height="${f1(F.h)}" preserveAspectRatio="none"/>`)}</g>` : null;
    let holes = part === 'f' && hasBack(it) ? ' ' + backD(it, uv) : '', out = '', defs = `<image id="${id}" href="${url}" width="1" height="1" preserveAspectRatio="none"/>`;
    for (const sd of ['L', 'R']) {
      const arm = warp.armMap(sd); if (!arm || !it.sl[sd]) continue;
      const S = sd === 'L' ? x => x : x => W - x;   // worked in left-side space
      // (the player may have moved or resized the piece)
      const L = it.sl[sd].map(([x, y]) => [S(f.cx + (x - f0.cx) * f.w / f0.w), f.cy + (y - f0.cy) * f.h / f0.h]), y0 = L[0][1], y1 = L[L.length - 1][1];
      const inner = y => interp(L, y), outer = y => aoC(Math.max(230, Math.min(y, 560))) - 48;
      const ys = []; for (let y = y0; y < y1; y += 6) ys.push(y); ys.push(y1 + 3);
      // the sleeve leaves the body's line gradually, from the shoulder down past the armpit
      const yA = Math.max(226, y0 - 56), x0 = inner(y0), up = []; for (let y = yA; y < y0 - 3; y += 6) up.push(y);
      // the body keeps going behind the sleeve as far as the figure's own side
      // (under a jacket, no further than the jacket's own side)
      const jl = over && over.sl && over.sl[sd] ? over.sl[sd].map(p => [S(p[0]), p[1]]) : null, jh = jl ? Math.min(jl[jl.length - 1][1], (over.ends || DEF_ENDS)[1]) - 6 : 0;
      const base = y => { const b = Math.min(inner(y) + 3.5, sideC(y) - 5); return jl && y < jh ? Math.max(b, Math.min(interp(jl, y) + 9, 175), sideC(y) + 3) : b; }, low = it.sb && it.sb[sd] != null ? S(f.cx + (it.sb[sd] - f0.cx) * f.w / f0.w) : null;
      // a long coat or dress flares out to its own side line by the time the sleeve ends
      const side = y => { const b = base(y); if (low == null || low > b) return b; const t = Math.max(0, Math.min(1, (y - y1 + 110) / 110)); return b + (low - 1 - b) * t * t; };
      holes += ' ' + pth([[-300, yA + 1.5], [x0 - .5, yA + 1.5], [x0 - .5, y0 + 1.5], ...ys.slice(1).map(y => [side(y), y]), [side(y1), y1 + 16], [-300, y1 + 16]].map(p => flat(S(p[0]), p[1])));
      const to = (x, y) => {
        const q = flat(S(x), y), a = arm(S(x), y), t = Math.max(0, Math.min(1, (y - yA) / (y0 + 52 - yA))), e = Math.max(0, Math.min(1, (y - y0) / 46)), k = e * e * (3 - 2 * e);
        const out = Math.max(0, (x0 - x) / Math.max(12, x0 - aoC(Math.max(230, y)) + 8)), w = t * t * (3 - 2 * t) * (out + (1 - out) * k);   // (above the armpit only the outside moves)
        return [q[0] + (a[0] - q[0]) * w, q[1] + (a[1] - q[1]) * w];
      };
      const cy = [...up, y0 - 1, ...ys.slice(1)];
      defs += `<clipPath id="${id}${sd}" clipPathUnits="userSpaceOnUse"><path d="${pth([...cy.map(y => to(outer(y), y)), ...cy.slice().reverse().map(y => to(Math.min(y < y0 ? x0 + .6 : inner(y) + 1.2 * Math.min(1, (y - y0 + 1) / 20), jl && y < jl[jl.length - 1][1] ? interp(jl, y) - 1 : 999), y))])}"/></clipPath>`;
      let g = '';
      for (let i = 0; i + 1 < cy.length; i++) {
        const ya = cy[i], yb = cy[i + 1], xa = Math.min(outer(ya), outer(yb)), xb = (yb < y0 ? x0 : Math.max(inner(ya), inner(yb))) + 2, xl = Math.min(S(xa), S(xb)), xr = Math.max(S(xa), S(xb));
        const at = (x, y) => to(S(x), y), a = at(xl, ya), b = at(xr, ya), d = at(xl, yb), e = at(xr, yb);
        // the closest straight-sided strip to the four mapped corners
        const ux = (b[0] - a[0] + e[0] - d[0]) / 2, uy = (b[1] - a[1] + e[1] - d[1]) / 2, vx = (d[0] - a[0] + e[0] - b[0]) / 2, vy = (d[1] - a[1] + e[1] - b[1]) / 2;
        const ox = (a[0] + b[0] + d[0] + e[0]) / 4 - (ux + vx) / 2, oy = (a[1] + b[1] + d[1] + e[1]) / 4 - (uy + vy) / 2;
        const ey = 1 + (ya < y0 + 60 ? 4 : 1.1) / Math.max(1, Math.hypot(vx, vy));   // each strip runs a little into the next, so no gap shows
        g += `<g transform="matrix(${[ux, uy, vx, vy, ox, oy].map(v => +v.toFixed(3)).join(' ')})"><svg width="1" height="${+ey.toFixed(4)}" viewBox="${[(xl - left) / f.w, (ya - top) / f.h, (xr - xl) / f.w, (yb - ya) / f.h * ey].map(v => +v.toFixed(5)).join(' ')}" preserveAspectRatio="none"><use href="#${id}"/></svg></g>`;
      }
      out += `<g clip-path="url(#${id}${sd})">${g}</g>`;
      // a skirt or trousers wider than the figure stay behind the top until its hem
      if (trims && it.ends) { const B = [], e = Math.min(it.ends[1] - 4, y1 + 16); const sg = sd === 'L' ? -1 : 1, edge = bodyEdge(warp); for (let y = 330; y < e; y += 8) { const q = flat(S(side(y) + 2), y); B.push([edge(q[0], q[1], sg), q[1]]); } if (B.length > 1) trims.push({ cat: it.cat, hip: true, d: pth([[S(-900), B[0][1]], ...B, [S(-900), B[B.length - 1][1]]]) }); }
      // the top or dress worn under a jacket stays inside the jacket's own side (a dress only above the waist, so its skirt can flare)
      if (trims && it.cat === 'jackets') for (const [cat, yE] of [['tops', 999], ['dresses', 410]]) {
        const B = [], h = (it.ends || DEF_ENDS)[1] - 6, e = Math.min(y1 - 2, yE); for (let y = y0 + 3; y < e; y += 6) B.push(flat(S(side(Math.min(y, h)) + 2.5), y));   // (a top longer than the jacket keeps the hem's width)
        if (B.length > 1) trims.push({ cat: it.cat, under: cat, d: pth([[S(-900), B[0][1]], ...B, [S(-900), B[B.length - 1][1]]]) });
      }
      // the photo's own arm is hidden outside this line, which the sleeve always covers
      if (trims) { const T = []; for (let y = 240; y < y1 - 10; y += 8) T.push(to(aoC(y) - 1.5, y)); if (T.length > 1) trims.push({ cat: it.cat, d: pth([[S(-900), T[0][1]], ...T, [S(-900), T[T.length - 1][1]]]) }); }
    }
    if (!out) return null;
    defs += `<clipPath id="${id}B" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z${holes}"/></clipPath>`;
    return `<g data-cat="${dataCat || it.cat}"${plain ? '' : ` data-id="${it.id}"`}><defs>${defs}</defs>${part === 'f' && hasBack(it) && it.cat !== 'bottoms' ? backShade(it, uv) : ''}<g clip-path="url(#${id}B)"><use href="#${id}" transform="translate(${f1(F.cx - F.w / 2)} ${f1(F.cy - F.h / 2)}) scale(${F.w.toFixed(3)} ${F.h.toFixed(3)})"/></g>${out}</g>`;
  }
  function selBox(ft) {
    if (isBent(ft)) { const q = quadCorners(ft); return `<polygon pointer-events="none" points="${q.map(p => p.map(f1).join(',')).join(' ')}" fill="none" stroke="#ff4fae" stroke-width="3" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/>`; }
    return `<g pointer-events="none" transform="translate(${f1(ft.cx)} ${f1(ft.cy)}) rotate(${f1(ft.r || 0)})"><rect x="${f1(-ft.w / 2 - 4)}" y="${f1(-ft.h / 2 - 4)}" width="${f1(ft.w + 8)}" height="${f1(ft.h + 8)}" fill="none" stroke="#ff4fae" stroke-width="3" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/></g>`;
  }
  /* Dashed outline of the doll, used to line up a photo model; follows the body points. */
  const GUIDE_ST = 'fill="none" stroke="#ff1f93" stroke-width="2.5" stroke-dasharray="7 6" stroke-linejoin="round" vector-effect="non-scaling-stroke"';
  const GUIDE_BODY = `<path d="${BODY_C}" ${GUIDE_ST}/>` + flattenMirror(both(`<path d="${ARM_LINE_C}" ${GUIDE_ST}/><path d="${HAND_EDGE}" ${GUIDE_ST}/><path d="${FOOT_EDGE}" ${GUIDE_ST}/>`));
  const GUIDE_HEAD = `<path d="${HEAD_D}" ${GUIDE_ST}/>` + both(`<path d="${EYE_D}" transform="${EYE_T}" ${GUIDE_ST}/>`);
  function guide(warp) {
    return `<g pointer-events="none">${warp ? mapSVG(GUIDE_BODY, warp.W) : GUIDE_BODY}<g transform="${warp ? warp.headT + ' ' : ''}${HEAD_T}">${GUIDE_HEAD}</g></g>`;
  }
  const HAIR_STRETCH = (x, y) => [x, y <= 236 ? y : 236 + (y - 236) * 1.25];
  const canonCache = new Map();
  const cached = (k, f) => { if (!canonCache.has(k)) canonCache.set(k, f()); return canonCache.get(k); };

  /* ---------- hats follow the hair ----------
     Each drawn hairstyle measured in head space: the top of the hair over the head, and the hair's
     half-width (from the centre line, on the face side) at a few heights. */
  const HAIR_FIT = {
    long: { top: 39, w: [[90, 80], [100, 83], [110, 86], [130, 89]] },
    bob: { top: 41, w: [[90, 78], [100, 81], [110, 84], [130, 87]] },
    pony: { top: 36, w: [[90, 68], [100, 71], [110, 74], [130, 79]] },
    curls: { top: 6, w: [[90, 134], [100, 138], [110, 138], [130, 149]] },
    buns: { top: 41, w: [[90, 76], [100, 79], [110, 81], [130, 84]] },
    pixie: { top: 43, w: [[90, 72], [100, 75], [110, 77], [130, 80]] },
    braids: { top: 43, w: [[90, 68], [100, 71], [110, 73], [130, 78]] },
    boxbraids: { top: 39, w: [[90, 89], [100, 92], [110, 94], [130, 97]] },
  };
  // per built-in hat: where its band sits (y), its lowest edge (bot, which stays put), the crown's half-width at the band, the crown top, how far the
  // crown should rise above the hair (rise), and the height to measure the hair at (at, default band)
  const HAT_FIT = {
    'b-bucket-denim': { band: 95, bot: 134, half: 74, top: 26, rise: 6 }, 'b-bucket-leo': { band: 95, bot: 134, half: 74, top: 26, rise: 6 },
    'b-bucket-fuzzy': { band: 94, bot: 136, half: 76, top: 22, rise: 7 },
    'b-beret-red': { band: 96, bot: 106, half: 84, top: 30, rise: 3 }, 'b-beret-black': { band: 96, bot: 106, half: 84, top: 30, rise: 3 },
    'b-cowboy': { band: 95, bot: 128, half: 82, top: 28, rise: 6 },
    'b-cap': { band: 104, bot: 125, half: 70, top: 30, rise: 4 },
    'b-headband': { band: 142, bot: 142, half: 76, top: 46, rise: -7, at: 122 },
    'b-tiara': { lift: true },   // keeps its size, rides up on taller hair
    'b-felt-hat': { band: 95, bot: 132, half: 82, top: 32, rise: 6 },
    'b-disco-cowgirl': { band: 95, bot: 128, half: 82, top: 28, rise: 6 },
    'b-antlers': { band: 142, bot: 142, half: 76, top: 46, rise: -7, at: 122 }, 'b-earmuffs': { band: 142, bot: 150, half: 78, top: 42, rise: -7, at: 122 },
    'b-santa-hat': { band: 96, bot: 114, half: 76, top: 12, rise: 6 },
    'b-band-padded': { band: 142, bot: 142, half: 76, top: 46, rise: -7, at: 122 },
  };
  function hatFit(it, hairId) {
    const f = HAT_FIT[it.id], h = HAIR_FIT[hairId];
    if (!f || !h) return '';
    if (f.lift) return h.top < 39 ? `translate(0 ${((h.top - 39) * .8).toFixed(1)})` : '';
    const at = f.at || f.band, w = lerpTable(h.w, at) + 4;
    const sx = Math.min(2, Math.max(.9, w / f.half));
    const need = (f.bot - (h.top - f.rise)) / (f.bot - f.top);
    const sy = Math.min(sx * 1.15, Math.max(sx * .7, need));
    if (Math.abs(sx - 1) < .01 && Math.abs(sy - 1) < .01) return '';
    return `translate(200 ${f.bot}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-200 ${-f.bot})`;
  }

  /* ---------- layering clean-up: a piece never pokes out from under the piece worn over it ----------
     Everything here is in canonical body units. Where each built-in jacket's sleeves and body end
     (measured from the drawings: [cuff, hem]), keyed by id or by the id's first word. A jacket that is
     not listed falls back to DEF_ENDS; photo pieces are estimated from their fit box. */
  const JACKET_ENDS = {
    blazer: [515, 483], denim: [515, 384], fur: [515, 623], moto: [515, 397], puffer: [515, 383], cardigan: [515, 439], cardi: [515, 439],
    trench: [515, 637], shrug: [515, 318], camo: [515, 460], 'bomber-souvenir': [504, 385], 'blazer-oversize': [522, 568], 'suede-fringe': [511, 415],
    'coat-furcollar': [519, 681], 'track-retro': [508, 392], 'teddy-camel': [519, 580], 'puffer-cloud': [501, 394], 'cardi-strawb': [511, 367],
    'fur-red-coat': [515, 623],
  };
  const DEF_ENDS = [515, 470];
  // the top of each built-in boot's shaft; shoes not listed here are not boots
  const BOOT_TOP = { boots: 669, 'boots-thigh': 568, 'boots-ankle': 846, 'boots-ankle-w': 846, 'boots-cowgirl': 748, fluffy: 766, sockboots: 794, 'boots-snake': 837 };
  const keyed = (t, id) => { const k = id.replace(/^b-/, ''); return t[k] || t[k.split('-')[0]] || null; };
  const fitBox = it => { const f = it.fit || {}; return { top: (f.cy || 0) - (f.h || 0) / 2, bot: (f.cy || 0) + (f.h || 0) / 2, h: f.h || 0 }; };
  function jacketEnds(it) {
    if (it._sz && it.ends) return it.ends;
    if (it.builtin) return keyed(JACKET_ENDS, it.id) || DEF_ENDS;
    if (it.ends) return it.ends;
    const b = fitBox(it);
    return b.h ? [b.bot - b.h * .03, b.bot - b.h * .12] : DEF_ENDS;
  }
  // where bottoms start (their waistband), read from the drawing's own outline
  function waistOf(it) {
    if (!it.builtin) { const b = fitBox(it); return b.h ? b.top + b.h * .02 : 380; }
    if (it.waistY == null) {
      let m = Infinity;
      for (const d of String(it.svg).matchAll(/\sd="([^"]*)"/g)) {
        const n = (d[1].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
        for (let i = 0; i + 1 < n.length; i += 2) if (n[i] > 150 && n[i] < 250 && n[i + 1] > 300) m = Math.min(m, n[i + 1]);
      }
      it.waistY = m === Infinity ? 380 : m;
    }
    return it.waistY;
  }
  const hasLegs = it => !/skirt|mini|midi|maxi|dress|tutu/i.test(it.name || '');
  function bootCut(it) {
    if (it.builtin) return keyed(BOOT_TOP, it.id) || 0;
    const b = fitBox(it);
    if (it.ct != null) return /boot/i.test(it.name || '') ? b.top + b.h * it.ct : 0;
    return b.h && b.top < 860 ? b.top + b.h * .04 : 0;
  }
  // boots go over narrow trousers by themselves (a shaft is wider than such a leg)
  const isSlim = it => hasLegs(it) && /legging|jegging|skinny|slim|cigarette|stirrup|tights/i.test((it.name || '') + ' ' + (it.builtin ? it.id : ''));
  const aoC = y => interp(AO_C, y), aiC = y => interp(AI_C, y), sideC = y => interp(OUT_C.slice(7), y);
  // the body's shoulder line raised 2.5: every jacket's shoulder sits at least that far above it
  const SHOULDER_UP = [[160, 194.9], [150, 199.5], [117, 207.5], [105, 214.5], [100, 220.5], [96.5, 226]];
  const zoneD = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L') + ' Z';
  const mirrorPts = pts => pts.map(p => [W - p[0], p[1]]).reverse();
  const rows = (y0, y1, fx) => { const o = []; for (let y = y0; y < y1; y += 10) o.push([fx(y), y]); o.push([fx(y1), y1]); return o; };
  /* Under a jacket: the inner piece is hidden outside the arms (above the shoulder too) and in the
     gap between arm and body, down to where the jacket covers it. Its sleeve inside the arm is left
     alone, so a longer sleeve still peeks out at the wrist, and so is anything below the jacket's hem.
     A dress is only tidied above the waist, so a full skirt shows around an open coat as it would;
     bottoms only in the gap beside the waist and hips (a photo's waistband is often wider than the body). */
  function underJacketZone(cuff, hem, kind, snug) {
    const yS = cuff < 400 ? (cuff > 240 && kind !== 'bottoms' ? cuff : 0) : kind === 'tops' ? Math.max(cuff, hem) :   // (a vest or short sleeves leave the inner sleeve showing)
      kind === 'dresses' ? Math.min(cuff, 410) : 0;
    const yG = kind === 'tops' ? hem : Math.min(hem, kind === 'dresses' ? 410 : 470);
    const L = [];
    if (yS) L.push([[-40, 100], [160, 100], ...SHOULDER_UP, ...rows(228, yS, y => aoC(y) - (snug ? 1 : 6)), [-40, yS]]);
    // (a sleeve's padding comes out narrower on the inside of the arm, where the gap to the body is tight)
    if (yG > 286) L.push([...rows(281, yG, y => aiC(y) + 2.5), ...rows(281, yG, y => Math.max(aiC(y) + 2.5, sideC(y) - 5)).reverse()]);
    return L.map(p => zoneD(p) + ' ' + zoneD(mirrorPts(p))).join(' ');
  }
  // a tucked-in top is hidden below the waistband, between the arms
  function tuckZone(waist) {
    const y0 = waist + 3, p = [...rows(y0, 1100, y => aiC(y) + 6), ...rows(y0, 1100, y => W - aiC(y) - 6).reverse()];
    return zoneD(p);
  }
  // trousers tucked into boots end at the top of the boot shaft
  const bootZone = cut => zoneD([...[-40, 40, 120, 200, 280, 360, 440].map(x => [x, cut]), [440, 1100], [-40, 1100]]);
  let clipSeq = 0;
  /* Clips for the pieces that sit under another piece: {wrap: {cat: [clip ids]}, defs}. bodyMap moves
     the zones onto a photo model's body exactly as it moves the clothes. */
  function layerClips(worn, lay, bodyMap) {
    const of = cat => worn.find(w => w.item.cat === cat);
    const jk = of('jackets'), bt = of('bottoms'), sh = of('shoes');
    const wrap = {}, defs = [];
    const clip = (cats, zone) => {
      const id = 'lc' + (++clipSeq), m = /\sd="([^"]*)"/.exec(bodyMap(`<path d="${zone}"/>`));
      defs.push(`<clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z ${m ? m[1] : zone}"/></clipPath>`);
      for (const c of cats) (wrap[c] = wrap[c] || []).push(id);
    };
    if (jk) {
      const [cuff, hem] = jacketEnds(jk.item);
      for (const k of ['tops', 'dresses', 'bottoms']) if (of(k)) { const z = underJacketZone(cuff, hem, k, jk.item.shop); if (z) clip([k], z); }
    }
    if (lay.tuck && bt && of('tops')) clip(['tops'], tuckZone(waistOf(bt.item)));
    if (lay.shoesOver && bt && sh && hasLegs(bt.item)) { const c = bootCut(sh.item); if (c) clip(['bottoms'], bootZone(c)); }
    return defs.length ? { wrap, defs: `<defs>${defs.join('')}</defs>` } : null;
  }
  /* A bag slung beside the arm passes behind it (the noarms clip). The bare arm is narrower than a
     sleeve, so the bag would still cover the sleeve's edges: it is masked by the arm and by the worn
     sleeves, below the shoulder (the strap lies over the shoulder). Drawn sleeves are known by shape;
     a photo garment's are read from its picture inside a narrow column around each arm. */
  const ARM_COL = (() => {
    const L = [...rows(300, 625, y => aoC(y) - 40), ...rows(300, 625, y => aiC(y) + 40).reverse()];
    return zoneD(L) + ' ' + zoneD(mirrorPts(L));
  })();
  const PHOTO_COL = (() => {
    const L = [...rows(300, 625, y => aoC(y) - 40), ...rows(300, 625, y => Math.max(aiC(y) + 1, Math.min(aiC(y) + 10, sideC(y) - 8))).reverse()];
    return zoneD(L) + ' ' + zoneD(mirrorPts(L));
  })();
  // (the bag meets the arm's drawn outline exactly, with no sliver of background between them)
  const ARM_TIGHT = (() => { const l = armCut(.9, .6), r = mir(l); return M(l[0]) + cr(l) + ' Z ' + M(r[0]) + cr(r) + ' Z'; })();
  function behindSleeves(layers) {
    const bags = layers.filter(l => l.cat === 'bags' && l.s.includes('url(#noarms)'));
    if (!bags.length) return;
    const sl = layers.filter(l => l.cat === 'tops' || l.cat === 'dresses' || l.cat === 'jackets');
    const drawn = [...new Set(sl.map(l => l.slv).filter(Boolean))].join(''), photos = sl.filter(l => l.slv === undefined).map(l => l.s).join('');
    const n = ++clipSeq, B = 'x="-600" y="-600" width="1600" height="2200"';
    layers.push({ z: -1, s: `<defs><clipPath id="ac${n}" clipPathUnits="userSpaceOnUse"><path d="${ARM_COL}"/></clipPath>` +
      (photos ? `<clipPath id="pc${n}" clipPathUnits="userSpaceOnUse"><path d="${PHOTO_COL}"/></clipPath>` : '') +
      `<mask id="bm${n}" maskUnits="userSpaceOnUse" ${B}><rect ${B} fill="#fff"/><path d="${ARM_TIGHT}" fill="#000"/>` +
      (drawn ? `<g clip-path="url(#ac${n})" fill="#000" stroke="#000" stroke-width="1.8">${drawn}</g>` : '') +
      (photos ? `<g clip-path="url(#pc${n})" filter="url(#inkblack)">${photos}</g>` : '') + `</mask></defs>` });
    for (const l of bags) l.s = l.s.replace(/ clip-path="url\(#noarms\)"/g, ` mask="url(#bm${n})"`);
  }
  /* A bag held in the hand hangs behind the fingers: the hand's shape is cut out of it, so the hand, its nails and
     rings and a long sleeve show in front of the handle. On a photo model the hand is whatever the photo shows
     around the spot where the drawn hand would be. A bag moved up to the shoulder or down to the floor is left alone. */
  const heldBag = it => {
    if (it.cat !== 'bags') return false;
    if (it.builtin) return !!it.parts;
    const f = it.fit; if (!f) return false;
    const t = f.cy - f.h / 2, x = f.cx > 200 ? W - f.cx : f.cx;
    return t > 515 && t < 604 && Math.abs(x - GRIP[0]) < f.w / 2 + 4;
  };
  const hangT = warp => { const g = warp.W(...GRIP); return `translate(${f1(g[0])} ${f1(g[1])}) scale(${warp.hs.toFixed(4)}) translate(${-GRIP[0]} ${-GRIP[1]})`; };
  const hullOf = P => {   // the outline around a set of points
    P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); };
    return [...half(P), ...half(P.reverse())];
  };
  const HAND_ZONE = hullOf(armCut(14, 14).filter(p => p[1] > 480));
  function inHand(layers, worn, model, warp) {
    const bag = worn.find(w => heldBag(w.item)); if (!bag) return;
    const n = ++clipSeq, B = 'x="-600" y="-600" width="1600" height="2200"', on = layers.filter(l => l.cat === 'bags' && (!bag.item.builtin || l.z === BACK_Z.bags));
    const at = p => warp ? warp.W(p[0], p[1]) : p;
    layers.push({ z: -1, s: '<defs>' + (model ? `<clipPath id="hz${n}" clipPathUnits="userSpaceOnUse"><path d="${zoneD(HAND_ZONE.map(at))} ${zoneD(mir(HAND_ZONE).map(at))}"/></clipPath>` : '') +
      `<mask id="hm${n}" maskUnits="userSpaceOnUse" ${B}><rect ${B} fill="#fff"/>` +
      (model ? `<g clip-path="url(#hz${n})"><g filter="url(#inkblack)">${photo(model.item, model.url, 'body', true)}</g></g>` : `<path d="${ARM_TIGHT}" fill="#000"/>`) + '</mask></defs>' });
    for (const l of on) l.s = `<g mask="url(#hm${n})">${l.s}</g>`;
  }
  /* Jewelry is worn one piece per spot: ears, choker, necklace, wrist, or in the hair. */
  function jewelSlot(it) {
    if (!it.builtin) return it.sub || 'neck';
    if (it.z === 86) return 'ears';
    if (it.z === 88) return 'hair';
    if (it.z === 64) return 'wrist';
    return /choker/.test(it.id) ? 'choker' : 'neck';
  }

  /* ---------- sizes: the same piece, drawn larger or smaller, longer or shorter ----------
     Works in the drawn figure's own space, before a photo model's points bend it, by handing the rest of
     the code a resized copy of the piece. A piece in the model's own size is passed through untouched. */
  function pieceBox(it) {
    if (!it.builtin) { const b = fitBox(it); return b.h ? { top: b.top, bot: it.ends && it.ends[1] > b.top + 30 ? it.ends[1] : b.bot } : null; }
    if (it.cat === 'bottoms') return { top: waistOf(it), bot: hemOf(it) };
    if (it.cat === 'jackets') return { top: 194, bot: jacketEnds(it)[1] };
    if (it.bodyBot == null) {   // the lowest point that isn't on a sleeve
      let m = 0;
      for (const s of it.parts ? it.parts.map(p => p.svg) : [it.svg]) for (const d of String(s).matchAll(/\sd="([^"]*)"/g)) { const n = (d[1].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); for (let i = 0; i + 1 < n.length; i += 2) if (n[i] > 60 && n[i] < 200 && n[i + 1] < 965 && armShare(n[i], n[i + 1]) < .5) m = Math.max(m, n[i + 1]); }
      it.bodyBot = m || 430;
    }
    return { top: 194, bot: it.bodyBot };
  }
  // (a player's own piece with no size given was fitted to this very model: it stays as it is at any height)
  const sizeOf = (it, b) => Sizes.effect(it.cat, pieceBox(it), it, it.builtin || it.shop || it.size || it.len || it.meas ? b : { ...b, h: Sizes.BASE.h });
  const sizeCache = new Map();
  let ID_WARP = null;
  const idWarp = () => ID_WARP || (ID_WARP = makeWarp({ ...ANCHORS0, ...ARM0 }));
  function sizeWorn(w, b) {
    const it = w.item, e = Sizes.SIZED.includes(it.cat) ? sizeOf(it, b) : null;
    if (Sizes.same(e)) return w;
    const { kx, ky, ay } = e, X = x => 200 + (x - 200) * kx, Y = y => ay + (y - ay) * ky;
    if (!it.builtin) {
      const f = it.fit; if (!f) return w;
      return { ...w, item: { ...it, fit: { ...f, cx: X(f.cx), cy: Y(f.cy), w: f.w * kx, h: f.h * ky }, fit0: it.fit0 || f, _sz: e, ...(it.ends ? { ends: it.ends.map(Y) } : {}) } };
    }
    const key = [it.id, kx.toFixed(3), ky.toFixed(3)].join('|');
    if (!sizeCache.has(key)) {
      const B = (x, y) => [X(x), y <= ay ? y : Y(y)], ks = 1 + (ky - 1) * .8;
      // a sleeve stays on its arm: it gets a little wider about it, and longer
      const arm = (x, y) => { const c = (aoC(Math.max(230, Math.min(515, y))) + aiC(Math.max(281, Math.min(515, y)))) / 2, t = Math.max(0, Math.min(1, (y - 226) / 289)); return [c + (x - c) * (1 + (kx - 1) * .6) - (kx - 1) * (85 - 55 * t), y <= 240 ? y : 240 + (y - 240) * ks]; };
      const M = (x, y) => { const q = B(x, y), L = x <= 200, x1 = L ? x : W - x, s = armShare(x1, y); if (s <= 0) return q; const r = arm(x1, y); if (!L) r[0] = W - r[0]; return [q[0] + (r[0] - q[0]) * s, q[1] + (r[1] - q[1]) * s]; };
      const map = s => wearSVG(s, it, { W: M, B });
      const o = { ...it, svg: it.svg && map(it.svg), _sz: e, waistY: null, hemY: null, bodyBot: null, ends: it.cat === 'jackets' ? jacketEnds(it).map((y, i) => i ? Y(y) : 240 + (y - 240) * ks) : it.ends };
      if (it.parts) o.parts = it.parts.map(p => ({ ...p, svg: map(p.svg) }));
      if (it.slv) o.slv = mapSVG(it.slv, M);
      if (sizeCache.size > 300) sizeCache.clear();
      sizeCache.set(key, o);
    }
    return { ...w, item: sizeCache.get(key) };
  }
  // the measurements of whoever is being dressed: the drawn doll's are kept with the avatar, a photo model's with the photo
  const bodyOf = (av, item) => Sizes.body(item ? item.body : av && av.body);

  /* Build the full doll. worn: [{item, url}] (built-in or photo pieces).
     opts: {fitId, withRoom, model: {item, url} for a photo model, guide, layers}
     A photo model's body points (item.anchors) reshape every body-anchored piece. */
  /* Shoes from photos. it.ct (a fraction of the picture's height) is where the leg disappears into the shoe:
     below it the leg, the foot, the nails and socks are hidden within the shoe's own box, so nothing shows
     beside a narrow ankle or through the gap under a heel. */
  function legsInShoes(layers, worn, warp) {
    const cuts = [];
    for (const { item: it } of worn) {
      if (it.cat !== 'shoes' || it.ct == null || !it.fit || Math.abs(it.fit.r || 0) > 12 || isBent(it.fit)) continue;
      const f = it.fit, F = displayFit(it, warp), G = f.pair ? displayFit({ ...it, fit: { ...f, cx: W - f.cx } }, warp) : null, mid = G ? (F.cx + G.cx) / 2 : 0;
      for (const B of G ? [F, G] : [F]) {
        const l = B.cx - B.w / 2 - 14, r = B.cx + B.w / 2 + 14, y = B.cy + (it.ct - .5) * B.h;
        cuts.push([G && B.cx > mid ? Math.max(l, mid) : l, G && B.cx < mid ? Math.min(r, mid) : r, y, B.cy + B.h / 2 + 14]);
      }
    }
    if (!cuts.length) return;
    const n = ++clipSeq, on = layers.filter(l => l.leg || l.cat === 'socks');
    for (const l of on) l.s = cuts.reduce((h, c, i) => `<g clip-path="url(#ls${n}-${i})">${h}</g>`, l.s);
    layers.push({ z: -1, s: `<defs>${cuts.map(([a, b, y, z], i) => `<clipPath id="ls${n}-${i}" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z M${f1(a)} ${f1(y)} H${f1(b)} V${f1(z)} H${f1(a)} Z"/></clipPath>`).join('')}</defs>` });
  }
  // how far down bottoms reach (a drawn pair: read from its outline, like waistOf)
  function hemOf(it) {
    if (!it.builtin) { const b = fitBox(it); return it.hm ? b.top + b.h * it.hm : b.bot; }   // (hm: an uneven hem, measured)
    if (it.hemY == null) {
      let m = 0;
      for (const d of String(it.svg).matchAll(/\sd="([^"]*)"/g)) { const n = (d[1].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); for (let i = 0; i + 1 < n.length; i += 2) if (n[i] > 90 && n[i] < 200 && n[i + 1] < 965) m = Math.max(m, n[i + 1]); }
      it.hemY = m;
    }
    return it.hemY;
  }
  /* A photo model is photographed in shoes and trousers of their own. item.ft outlines the feet (hem: the line
     along the bottom of the trousers, p: everything below it; in fractions of the photo, s: that photo's size).
     Shoes and socks replace their own shoes, full-length trousers, skirts and dresses their own trousers, so neither shows beside
     the new ones. Plain dark socks fill the ankle between. */
  const SOCK_D = top => `M${f1(interp([[139.5, 790], [150.6, 846], [151.6, 862], [156, 880]], top))} ${f1(top)} ` + [[150.6, 846], [151.6, 862], [156, 880]].filter(p => p[1] > top).map(p => `L${p[0]} ${p[1]} `).join('') + FOOT_D.slice(FOOT_D.indexOf('L')).replace(/ Z$/, '') + ` L187.6 862 L187.6 ${f1(Math.min(862, top))} Z`;
  function ownShoes(layers, it, worn, bodyMap, warp) {
    const f = it.fit, ft = it.ft; if (!f || !ft || !ft.p || !warp || ft.s[0] !== it.iw || ft.s[1] !== it.ih) return;
    const shod = worn.some(w => w.item.cat === 'shoes' || w.item.cat === 'socks'), of = cat => (worn.find(w => w.item.cat === cat) || {}).item;
    const bt = [of('dresses'), of('bottoms')].find(b => b && (b.cat === 'dresses' ? hemOf(b) > 845 : waistOf(b) < 470 && (hasLegs(b) ? hemOf(b) > 780 && !/short|skort|bermuda|capri/i.test(b.name || '') : hemOf(b) > 845))), long = !!(bt && ft.hem);
    if (!shod && !long) return;
    const a = (f.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = f.flip ? -1 : 1, id = 'os' + (++clipSeq);
    const at = p => { const x = (p[0] - .5) * f.w * k, y = (p[1] - .5) * f.h; return [f.cx + x * c - y * s, f.cy + x * s + y * c]; }, P = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L') + ' Z';
    const cuts = shod ? ft.p.map(q => P(q.map(at))) : [];
    if (long) {
      const A = warp.A, y0 = warp.W(200, 478)[1], hem = ft.hem.map(at), L = [[A.hiL[0] - 10, y0], [A.knL[0] - 18, A.knL[1]], [A.anL[0] - 34, A.anL[1] - 40]], R = [[A.anR[0] + 34, A.anR[1] - 40], [A.knR[0] + 18, A.knR[1]], [A.hiR[0] + 10, y0]];
      cuts.push(P([...L, ...(hem[0][0] < hem[hem.length - 1][0] ? hem : hem.reverse()), ...R]));
    }
    // (one clip inside the other, so areas that touch or overlap don't cancel out)
    cuts.forEach((d, i) => { layers[0].s = `<g clip-path="url(#${id}-${i})">${layers[0].s}</g>`; });
    layers.push({ z: -1, s: `<defs>${cuts.map((d, i) => `<clipPath id="${id}-${i}" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z ${d}"/></clipPath>`).join('')}</defs>` });
    layers.push({ z: 9, leg: true, s: `<g data-cat="body">${bodyMap(flattenMirror(both(`<path d="${SOCK_D(long ? Math.max(790, Math.min(878, hemOf(bt) - 6)) : 790)}" fill="#2c2830"/>`)))}</g>` });
  }
  // the part of the stage to show: the whole figure, with room above for a tall hat (same proportions)
  // (av: whose measurements count; left out, the standard figure is shown)
  function viewFor(worn, model, av) {
    const warp = model && model.anchors ? makeWarp(model.anchors) : null; let top = VB.y;
    for (const { item: it } of worn) if (it.cat === 'hats') { const F = !it.builtin && it.fit ? displayFit(it, warp) : null; top = Math.min(top, F ? F.cy - F.h / 2 - 7 : /antler|reindeer|santa|beanie|elf|party|witch/i.test(it.id + it.name) ? 1 : top); }
    top = Math.max(-140, top); const h = VB.y + VB.h - top, w = VB.w * h / VB.h;
    const v = top === VB.y ? [VB.x, VB.y, VB.w, VB.h] : [200 - w / 2, top, w, h];
    if (!av) return v;
    const g = Sizes.figure(bodyOf(av, model), !!model), k = Math.max(1, g.s, g.s * g.sx * .87);   // a taller or broader figure is shown whole
    return k === 1 ? v : [200 + (v[0] - 200) * k, FLOOR_Y + (v[1] - FLOOR_Y) * k, v[2] * k, v[3] * k];
  }
  // a spot on the standard figure, as [x, y, w, h], where it is on the figure as drawn (head: a part of the head)
  function figView(v, av, model, hd) {
    const g = Sizes.figure(bodyOf(av, model), !!model), kx = g.s * (hd ? 1 + (g.sx - 1) * .22 : g.sx), cx = 200 + (v[0] + v[2] / 2 - 200) * kx, cy = FLOOR_Y + (v[1] + v[3] / 2 - FLOOR_Y) * g.s, w = v[2] * g.s, h = v[3] * g.s;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function doll(av, mk, worn, opts = {}) {
    const hc = hairColors(av.hairColor, SKIN[av.skin]), hair = HAIR[av.hair] || HAIR.long, model = opts.model || null;
    const warp = model && model.item.anchors ? makeWarp(model.item.anchors) : null;
    const headT = warp ? `${warp.headT} ${HEAD_T}` : HEAD_T;
    // a photo model has its own arms, so clothes are never cut where the drawn doll's arms would be
    const reArm = s => model ? s.replace(/ clip-path="url\(#noarms\)"/g, '') : s;
    const bodyMap = s => reArm(warp ? mapSVG(s, warp.W) : s);
    const bodyY = y => warp ? warp.W(200, y)[1] : y;
    const inHead = s => warp ? `<g transform="${warp.headT}">${s}</g>` : s;
    const hatOn = worn.some(w => w.item.cat === 'hats'), lastIn = new Map();
    worn.forEach((w, i) => { if (w.item.cat === 'jewelry') lastIn.set(jewelSlot(w.item), i); });
    worn = worn.filter((w, i) => w.item.cat !== 'jewelry' || (lastIn.get(jewelSlot(w.item)) === i && !(hatOn && jewelSlot(w.item) === 'hair')));
    // sizes and measurements (left out while a piece is being fitted by hand, which is done on the standard figure)
    const bd = opts.neutral ? null : bodyOf(av, model && model.item), fig = bd ? Sizes.figure(bd, !!model) : { s: 1, sx: 1 };
    if (bd) worn = worn.map(w => sizeWorn(w, bd));
    const photoHair = worn.some(w => !w.item.builtin && w.item.cat === 'hair');
    const layers = [];
    // The face always sits above clothing (z 78): collars and tops stop under the chin.
    // Only hair (80+), earrings, hair clips, glasses and hats go over it.
    if (model) {
      layers.push({ z: 10, s: photo(model.item, model.url, 'body'), leg: true });
      const face = photo(model.item, model.url, 'body', true);
      layers.push({ z: 78, s: warp ? `<g transform="${warp.headT}"><g clip-path="url(#headclip)"><g transform="${warp.headTinv}">${face}</g></g></g>` : `<g clip-path="url(#headclip)">${face}</g>` });
      const pn = photoNails(model.item, mk, warp ? warp.A.knL[1] : ANCHORS0.knL[1], opts.nailMarks, opts.nailSel);
      if (pn) layers.push({ z: opts.nailMarks ? 997 : 12, s: pn, leg: !opts.nailMarks });
      if (opts.photoMakeup) { const pm = photoMakeup(mk, opts.photoMakeup); if (pm) layers.push({ z: 79, s: `<g data-cat="body" pointer-events="none" transform="${headT}">${pm}</g>` }); }
    } else {
      const hk = av.hair + '|' + av.hairColor + '|' + av.skin;
      if (!photoHair) layers.push({ z: 0, hd: true, s: `<g data-cat="hair" transform="${HEAD_T}">${cached('hb' + hk, () => mapSVG(hair.back(hc), HAIR_STRETCH))}</g>` });
      layers.push({ z: 10, s: `<g data-cat="body">${cached('body' + av.skin, () => body(av))}</g>`, leg: true });
      layers.push({ z: 78, hd: true, s: `<g data-cat="body" transform="${HEAD_T}">${head(av, mk)}</g>` });
      const uc = underChoice(av, worn), b0 = av.base || BASE_COLORS[0][1];
      layers.push({ z: 11, s: `<g data-cat="body">${cached(['base', uc.bra, uc.panty, av.braColor || b0, av.pantyColor || b0].join('|'), () => toCanon(base(av, worn)))}</g>` });
      const nl = nails(av, mk), covered = worn.some(w => !w.item.builtin && ARMS_FRONT[w.item.cat] && !armsFront(w.item));
      layers.push({ z: 12, s: `<g data-cat="body">${nl.feet}</g>`, leg: true }, { z: covered ? 12 : 61, s: `<g data-cat="body">${nl.hand}</g>` });
      if (!photoHair) layers.push({ z: 80, hd: true, s: `<g data-cat="hair" transform="${HEAD_T}">${cached('hf' + hk, () => mapSVG(hair.front(hc), HAIR_STRETCH))}</g>` });
    }
    let sel = model && opts.fitId === model.item.id ? model.item : null;
    const lay = { ...opts.layers }, wornOf = cat => (worn.find(w => w.item.cat === cat) || {}).item, shoe = wornOf('shoes'), pant = wornOf('bottoms'), shaft = shoe ? bootCut(shoe) : 0;
    if (shaft && pant && isSlim(pant) && hemOf(pant) > shaft + 12) lay.shoesOver = true;
    const trims = [], bare = layers[0], jkOn = (worn.find(w => w.item.cat === 'jackets' && w.item.shop) || {}).item;
    const zOf = it => {
      if (it.cat === 'tops' && lay.tuck) return 36;          // tucked in: under bottoms
      if (it.cat === 'shoes' && lay.shoesOver) return 42;    // boots over pants
      if (it.cat === 'jewelry') return it.builtin ? (it.z || 56) : (SUB_Z[it.sub] || 56);
      return CAT_Z[it.cat] || 50;
    };
    for (const w of worn) {
      const it = w.item;
      if (it.builtin) {
        const hf = it.cat === 'hats' && !model && !photoHair ? hatFit(it, HAIR[av.hair] ? av.hair : 'long') : '';
        const wrap = s => it.anchor === 'head' ? `<g data-cat="${it.cat}" transform="${headT}">${hf ? `<g transform="${hf}">${s}</g>` : s}</g>` :
          warp && heldBag(it) ? `<g data-cat="bags" transform="${hangT(warp)}">${s}</g>` :   // (a bag is stiff: it hangs from the hand and isn't bent with the body)
          it.cat === 'rings' && warp && warp.ringT ? `<g data-cat="rings" transform="${warp.ringT}">${s}</g>` : `<g data-cat="${it.cat}">${warp ? reArm(wearSVG(s, it, warp)) : bodyMap(s)}</g>`;
        // a tucked-in top drops the parts marked as going inside the waistband (a peplum's flare)
        const tk = s => it.cat === 'tops' && lay.tuck ? s.replace(/\x3c!--tuck--\x3e[\s\S]*?\x3c!--\/tuck--\x3e/g, '') : s;
        const top = it.anchor === 'head';
        if (it.parts) for (const p of it.parts) layers.push({ z: p.z || zOf(it), s: wrap(tk(p.svg)), cat: it.cat, slv: it.slv || '', hd: top });
        else layers.push({ z: zOf(it), s: wrap(tk(it.svg)), cat: it.cat, slv: it.slv || '', hd: top });
        continue;
      }
      if (opts.fitId === it.id) sel = it;
      const z = (it.fit && it.fit.z) || 0, hd = isHeadItem(it);
      // (on the drawn doll a resized piece's sleeves are kept on her arms the same way)
      const wd = !warp && it._sz && it.sl && Math.abs(it._sz.kx - 1) > .012 && !armsFront(it);
      const hung = (dc, plain, part) => it.shop && (warp || wd) ? hungPhoto(it, w.url, dc, plain, warp || idWarp(), model ? trims : null, it.cat === 'jackets' ? null : jkOn, part) : null;
      const ph = (dc, plain, part) => hd ? inHead(photo(it, w.url, dc, plain)) : hung(dc, plain, part) || reArm(photo(it, w.url, dc, plain, displayFit(it, warp), part));
      if (it.cat === 'hair') {
        // wrap (z 0): hair sits behind the head, and the part above the hairline is drawn over it
        if (z <= 0) layers.push({ z: 2, hd: true, s: ph() });
        if (z > 0) layers.push({ z: 82, hd: true, s: ph() });
        if (z === 0) layers.push({ z: 81, hd: true, s: inHead(`<g clip-path="url(#hairtop)">${photo(it, w.url, 'hair', true)}</g>`) });
        continue;
      }
      const back = !hd && hasBack(it);
      layers.push({ z: zOf(it) + z, s: ph(undefined, false, back ? 'f' : ''), cat: it.cat, hd });
      if (back) layers.push({ z: BEHIND_Z[it.cat], s: ph(undefined, false, 'b'), cat: it.cat, slv: '' });
      // one shoe or sock photo worn on both feet: draw a mirrored copy on the right
      if (it.fit && it.fit.pair && !hd) {
        const f = it.fit, mf = { ...f, cx: W - f.cx, r: -(f.r || 0), flip: !f.flip };
        const two = part => reArm(photo(it, w.url, it.cat, true, displayFit({ ...it, fit: mf }, warp), part));
        layers.push({ z: zOf(it) + z, s: two(back ? 'f' : ''), cat: it.cat });
        if (back) layers.push({ z: BEHIND_Z[it.cat], s: two('b'), cat: it.cat, slv: '' });
      }
    }
    if (model) ownShoes(layers, model.item, worn, bodyMap, warp);
    legsInShoes(layers, worn, warp);
    // a boot's shaft inside longer trousers, a skirt or a dress stays out of sight, however wide it is
    if (shaft && !lay.shoesOver) {
      const hemY = it => { const F = it.builtin ? null : displayFit(it, warp); return F ? F.cy + F.h * ((it.hm || 1) - .5) + (it.hm ? 7 : 0) : bodyY(hemOf(it)); }, over = [pant, wornOf('dresses')].filter(it => it && hemOf(it) > shaft + 12);
      if (over.length) {
        const y = Math.max(...over.map(hemY)) - 14, id = 'bh' + (++clipSeq);
        for (const l of layers) if (l.cat === 'shoes') l.s = `<g clip-path="url(#${id})">${l.s}</g>`;
        layers.push({ z: -1, s: `<defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path d="M-2000 ${f1(y)} H3000 V4000 H-2000 Z"/></clipPath></defs>` });
      }
    }
    if (model && trims.length) {
      const id = 'tr' + (++clipSeq);
      // (a jacket's sleeves hide the arm and also the sleeves worn under it)
      const cut = (g, keep) => trims.reduce((h, t, i) => keep(t) ? `<g clip-path="url(#${id}-${i})">${h}</g>` : h, g);
      bare.s = cut(bare.s, t => !t.hip && !t.under);
      for (const l of layers) if (l.cat === 'tops' || l.cat === 'dresses') l.s = cut(l.s, t => t.under ? t.under === l.cat : !t.hip && t.cat === 'jackets');
        else if (l.cat === 'bottoms') l.s = cut(l.s, t => t.hip && !(lay.tuck && t.cat === 'tops'));
      layers.push({ z: -1, s: `<defs>${trims.map((t, i) => `<clipPath id="${id}-${i}" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z ${t.d}"/></clipPath>`).join('')}</defs>` });
    }
    // bottoms stay inside the side edges of an untucked top or a jacket, down to its hem (but always cover the hips)
    const bt = worn.find(w => w.item.cat === 'bottoms');
    if (bt) for (const w of worn) {
      const it = w.item, F = it.sd && displayFit(it, warp);
      if (!F || !(it.cat === 'jackets' || (it.cat === 'tops' && !lay.tuck)) || Math.abs(F.r || 0) > 3 || isBent(F)) continue;
      const bf = bt.item.builtin ? null : displayFit(bt.item, warp), way = F.flip ? -1 : 1, far = hasLegs(bt.item) ? Infinity : (bf ? bf.cy - bf.h / 2 : bodyY(waistOf(bt.item))) + 34;
      const edge = bodyEdge(warp); let d = '';
      for (const sd of ['L', 'R']) {
        const sg = (sd === 'L' ? -1 : 1) * way, E = (it.sd[sd] || []).map(([u, v]) => [F.cx + way * (u - .5) * F.w - sg * .9, F.cy + (v - .5) * F.h]).filter(q => q[1] < far).map(q => [edge(q[0], q[1], sg), q[1]]);
        if (E.length > 1) d += ' ' + zoneD([[F.cx + sg * 900, E[0][1]], ...E, [F.cx + sg * 900, E[E.length - 1][1]]]);
      }
      if (!d) continue;
      const id = 'sd' + (++clipSeq);
      for (const l of layers) if (l.cat === 'bottoms') l.s = `<g clip-path="url(#${id})">${l.s}</g>`;
      layers.push({ z: -1, s: `<defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-2000 -2000 H3000 V4000 H-2000 Z${d}"/></clipPath></defs>` });
    }
    const lc = layerClips(worn, lay, bodyMap);
    if (lc) {
      for (const l of layers) for (const id of (l.cat && lc.wrap[l.cat]) || []) l.s = `<g clip-path="url(#${id})">${l.s}</g>`;
      layers.push({ z: -1, s: lc.defs });
    }
    if (!model) behindSleeves(layers);
    inHand(layers, worn, model, warp);
    if (sel && sel.fit && sel.cat !== 'model') layers.push({ z: 998, s: isHeadItem(sel) ? inHead(selBox(sel.fit)) : selBox(displayFit(sel, warp)) });
    if (opts.guide) layers.push({ z: 999, s: opts.guide === 'faint' ? `<g opacity=".45">${guide(warp)}</g>` : guide(warp) });
    layers.sort((a, b) => a.z - b.z);
    // the figure's height and build: scaled about the floor, wider with only a slightly fuller face
    const T = hd => `translate(200 ${FLOOR_Y}) scale(${(fig.s * (hd ? 1 + (fig.sx - 1) * .22 : fig.sx)).toFixed(4)} ${fig.s.toFixed(4)}) translate(-200 ${-FLOOR_Y})`;
    let out = opts.withRoom ? room(av, opts.wide) : '';
    if (fig.s === 1 && fig.sx === 1) return out + layers.map(l => l.s).join('');
    for (let i = 0; i < layers.length;) { const hd = !!layers[i].hd; let g = ''; while (i < layers.length && !!layers[i].hd === hd) g += layers[i++].s; out += `<g transform="${T(hd)}">${g}</g>`; }
    return out;
  }
  /* Makeup over a photo face: soft, blended colour at the doll's feature positions, placed by the
     model's crown and chin points. adj.dy moves it up/down, adj.sx spreads it wider or narrower. */
  function photoMakeup(mk, adj) {
    const dy = +adj.dy || 0, sx = Math.max(.7, Math.min(1.4, +adj.sx || 1)), op = Math.max(.2, Math.min(1, adj.op == null ? .8 : +adj.op));
    const mul = 'style="mix-blend-mode:multiply"', scr = 'style="mix-blend-mode:screen"';
    let s = '';
    if (mk.eyes) s += both(`<g transform="${EYE_T}"><ellipse cx="166" cy="144" rx="25" ry="12" fill="${mk.eyes.color}" opacity=".5" filter="url(#soft)" ${mul}/></g>`) +
      (mk.eyes.shimmer ? both(`<g transform="${EYE_T}"><ellipse cx="168" cy="140" rx="12" ry="5" fill="#fff" opacity=".35" filter="url(#soft)" ${scr}/></g>`) : '');
    if (mk.liner) s += both(`<g transform="${EYE_T}"><path d="M142 155 C150 141 180 137 194 156 M144 153 L131 146" fill="none" stroke="${mk.liner.color}" stroke-width="3.4" stroke-linecap="round" opacity=".7" ${String(mk.liner.color).toLowerCase() === '#ffffff' ? scr : mul}/></g>`);
    if (mk.cheeks) s += both(`<ellipse cx="154" cy="194" rx="19" ry="11" fill="${mk.cheeks.color}" opacity=".45" filter="url(#soft)" ${mul}/>`);
    if (mk.lips) {
      const lc = mk.lips.color;
      if (lc) s += `<g opacity=".62" ${mul}><path d="M178 214 C185 205 194 203 200 208 C206 203 215 205 222 214 C212 217 188 217 178 214 Z M178 214 C187 229 213 229 222 214 C211 219 189 219 178 214 Z" fill="${lc}" filter="url(#rimS)"/></g>`;
      if (mk.lips.gloss) s += `<ellipse cx="203" cy="220" rx="8" ry="2.6" fill="#fff" opacity=".55" filter="url(#rimS)" ${scr}/>`;
    }
    if (!s) return '';
    return `<g opacity="${op}" clip-path="url(#faceclip)"><g transform="translate(200 ${f1(180 + dy)}) scale(${sx.toFixed(3)} 1) translate(-200 -180)">${s}</g></g>`;
  }
  /* Nail polish on a photo model: the nails marked on the photo (item.nailPts) are tinted with the
     nails shade, or the toes shade for nails below the knees. Each mark is {u, v} (centre, as a
     fraction of the photo's width/height from its middle), s (length, fraction of photo height) and
     a (angle in degrees; 0 = fingertip pointing down the photo). */
  const NAIL10 = nailD(3.7, 10, 'round');
  function tintNail(sh) {
    const mul = 'style="mix-blend-mode:multiply"', scr = 'style="mix-blend-mode:screen"';
    if (sh.french) return `<ellipse cx="0" cy="8.4" rx="3.3" ry="1.9" fill="#fff" opacity=".85" ${scr}/>`;
    let s = `<path d="${NAIL10}" fill="${sh.color}" opacity=".8" ${mul}/><path d="${NAIL10}" fill="none" stroke="${dk(sh.color, .3)}" stroke-width=".7" opacity=".45"/>`;
    if (sh.gloss || sh.shimmer) s += `<path d="M-1.3 1.6 L-1.3 6" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".55" ${scr}/>`;
    return s;
  }
  // marks: draw each nail's outline too (while marking them); sel: index of the selected mark
  function photoNails(it, mk, kneeY, marks, sel) {
    const ft = it.fit; if (!ft || !Array.isArray(it.nailPts) || !it.nailPts.length) return '';
    let s = '';
    it.nailPts.forEach((n, i) => {
      const toe = ft.cy + n.v * ft.h > kneeY, sh = toe ? mk.toes : mk.nails;
      const inner = (sh && (sh.color || sh.french) ? tintNail(sh) : '') +
        (marks ? `<path d="${NAIL10}" fill="${i === sel ? '#ff2f9a' : 'none'}" fill-opacity=".25" stroke="${i === sel ? '#ff2f9a' : '#fff'}" stroke-width="${i === sel ? 2.2 : 1.6}" stroke-dasharray="${i === sel ? '' : '3 2'}" vector-effect="non-scaling-stroke"/>` : '');
      if (inner) s += `<g transform="translate(${f1(n.u * ft.w)} ${f1(n.v * ft.h)}) rotate(${f1(n.a || 0)}) scale(${(n.s * ft.h / 10).toFixed(4)}) translate(0 -5)">${inner}</g>`;
    });
    return s ? `<g pointer-events="none" transform="translate(${f1(ft.cx)} ${f1(ft.cy)}) rotate(${f1(ft.r || 0)})${ft.flip ? ' scale(-1 1)' : ''}">${s}</g>` : '';
  }
  function headOnly(av, mk) {
    const hc = hairColors(av.hairColor, SKIN[av.skin]), hair = HAIR[av.hair] || HAIR.long, skin = SKIN[av.skin] || SKIN[2];
    return hair.back(hc) + `<path d="M186 222 L186 262 L214 262 L214 222 Z" fill="${skin}"/>` + head(av, mk) + hair.front(hc);
  }

  return {
    VB, DEFS, CATALOG: C, MAKEUP, HAIR, SKIN, HAIR_COLORS, EYE_COLORS, ROOMS,
    doll, headOnly, heldBag, room, viewFor, nailD, BRA_STYLES, PANTY_STYLES, UNDER_COLORS, underFit, underChoice, underIcon, NAIL_SHAPES, dk, starPath,
    ANCHORS0, ARM0, RING0, makeWarp, displayFit, sizeOf, bodyOf, figView, itemScale, isHeadItem, armsFront, cornersLocal, quadCorners, isBent, jewelSlot,
  };
})();
