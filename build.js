// Builds index.html (standalone / home-screen app) and dist/artifact.html (claude.ai page body).
const fs = require('fs'), path = require('path');
const dir = __dirname, src = p => fs.readFileSync(path.join(dir, 'src', p), 'utf8');
const LOGO = require('./src/logo.js');
const jsSrc = ['logo.js', 'scenes.js', 'prints.js', 'sizes.js', 'art.js', 'store.js', 'cutout.js', 'smart.js', 'links.js', 'sfx.js', 'app.js'].map(src).join('\n');
// The cheetah artwork, as pattern content: style classes turned into fills, clip removed,
// plus the repeat square from its clip rectangle. Used for the page background, the
// Leopard room and leopard clothing.
function cheetah() {
  let svg = src('cheetah.svg');
  if (/<script|on\w+=|javascript:/i.test(svg)) throw new Error('cheetah.svg contains script');
  const clip = /<clipPath[^>]*>\s*<rect[^>]*x="([\d.]+)"[^>]*y="([\d.]+)"[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/.exec(svg);
  const vb = clip ? `${clip[1]} ${clip[2]} ${clip[3]} ${clip[4]}` : (/viewBox="([^"]*)"/.exec(svg) || [])[1];
  const rules = {};
  for (const m of svg.matchAll(/\.(cls-\d+)\s*\{([^}]*)\}/g)) rules[m[1]] = m[2];
  svg = svg.replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<defs>[\s\S]*?<\/defs>/, '');
  svg = svg.replace(/ class="(cls-\d+)"/g, (_, c) => { const f = /fill:\s*([^;]+)/.exec(rules[c] || ''); return f ? ` fill="${f[1].trim()}"` : ''; });
  const body = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg)[1].replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();
  return { vb, body };
}
const js = `const CHEETAH = ${JSON.stringify(cheetah())};\n` + jsSrc;
if (/<\/script/i.test(js)) throw new Error('JS contains a closing script tag');
const page = src('template.html').replace('<!--LOGO-->', () => LOGO.svg('aria-hidden="true"', 'h')).replace('/*@JS*/', () => js);
fs.writeFileSync(path.join(dir, 'icon.svg'), LOGO.icon());
fs.writeFileSync(path.join(dir, 'index.html'), page);
const a = page.indexOf('<!--CONTENT-->') + '<!--CONTENT-->'.length, b = page.indexOf('<!--/CONTENT-->');
if (!page.includes('const SMALL_TILES = true;')) throw new Error('SMALL_TILES not found');
const body = page.slice(a, b).replace('const SMALL_TILES = true;', 'const SMALL_TILES = false;').replace('</head>\n<body>\n', '').trim().replace('</title>', '</title>\n<meta name="claude:search" content="A dress-up closet game. Dress a drawn doll or your own photo in clothes from a large collection, or add your own from photos: each piece is cut out, sorted and fitted for you. Set height, measurements and clothing sizes, change makeup, hair, rooms and backgrounds, and save looks.">') + '\n';
fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
fs.writeFileSync(path.join(dir, 'dist', 'artifact.html'), body);
console.log('index.html', page.length, 'bytes; dist/artifact.html', body.length, 'bytes');
