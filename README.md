# vdressup

![vdressup](share.jpg)

A dress-up closet for real clothes. Play it at **https://pucci24.github.io/vdressup/**

A single-page web app for phone and computer: photograph your clothes, they get cut out and hung in a
virtual closet, and you mix them on a doll with tops, jackets, bottoms, dresses, socks,
shoes, hats, glasses, jewelry, hair and makeup. You can also use a full-length photo as the
model instead of the drawn doll (BODY → MODEL), and hair photos as hairstyles (HAIR tab).
Saved looks, a runway show, look cards to share, auto-dress around pieces you keep on, favorites, search by name
or color, undo, scene rooms, closet colors, page backdrops, backups.

Adding photos: pick any number at once. Each is cut out, its type guessed (shape and file
name), stray bits dropped and sized to the doll from its shape (a top by its body, bottoms by
waist and hips, shoes by the pair; one shoe is mirrored onto both feet). A review grid lets you
fix types before adding them all; the touch-up editor has Erase/Keep area, a Lasso that re-cuts
inside the loop (it studies the photo while you draw, so the answer comes quickly), brushes and quick fixes (main piece, fill holes, smooth, grow/shrink, rotate).

The cut-out: small open-source models (`ai/`, see `ai/LICENSES.md`) find the piece in the photo, on the player's
own device; photos are never uploaded. They download once (19 MB), the first time a photo needs them. "Extra careful" uses
a bigger one (44 MB more), which on computers also steps in by itself on tricky photos. If they can't load, a simple
color-based cut-out does the job.

One piece off a person: when someone is wearing it, "Draw around it" (or the editor's Lasso) picks just that piece out of a
drawn loop. SlimSAM (14 MB, fetched the first time) makes several guesses, and the piece's colors against those outside the
loop decide between them (`Smart.inside` in `src/smart.js`). Parts hidden by hands, hair or a bag stay missing.

From a link: paste a product link and the name, brand, sizes, measurements and the best picture of just the piece are
filled in. The shop is asked directly first; a shop that won't answer is read through [Jina Reader](https://jina.ai/reader/),
which is sent the link and nothing else (the app says so when it happens). Shops that refuse that too: copy the picture
and paste it in. Pictures and links can also be pasted or dropped anywhere in the app.

Sizes: the model has a height, bust, waist and hips (BODY → SIZE). A piece can have a size (M, US 6, EU 38, UK 10, 27/32),
petite or tall, or its own measurements; it is then drawn tighter, roomier, shorter or longer on that body. A photo model
is only shown taller or shorter, never reshaped. `src/sizes.js` has the charts.

Front and back layers: a garment laid flat shows the inside of its back at the neck (lining, label,
back of the collar). The app finds that part on every top, jacket and dress you add and draws it behind
the neck. The editor's "Goes behind" side shows it in pink and lets you change it: trace the neckline
(the line snaps to the seam), loop, paint, or have it found again. `it.bk` holds the outlines.

## Files
- `index.html` — the whole app (built file; open or host this)
- `manifest.webmanifest`, `sw.js`, `icon*.png`, `icon.svg` — home-screen install + offline
- `src/` — source: `logo.js` (title graphic and icon), `scenes.js` (rooms), `prints.js` (zebra and cow), `art.js` (doll + starter wardrobe), `store.js` (saving), `cutout.js`
  (background removal, shape reading/type guess, touch-up editor), `smart.js` (runs the cut-out models),
  `links.js` (reads shop links), `sizes.js` (size charts and fit), `app.js` (UI, batch import,
  shape-based fit), `template.html` (markup + CSS)
- `build.js` — run `node build.js` after editing `src/` to rebuild `index.html` and
  `dist/artifact.html` (the claude.ai page version)

- `ai/` — the cut-out models and what runs them, with their licences
- `pack/` — the photo model, their clothes and looks (`pack.json`), and the brand collection
  (`brands/brands.json` and its pictures; `brands/t/` holds the same pictures at most 256 px tall or wide, for the
  closet's tiles, so a new picture needs a small copy there too). The app runs without this folder too.
- `share.jpg` — the picture shown when the link is shared

## Where data is saved
- Opened as the claude.ai artifact: saved to your Claude account (syncs across devices).
- Opened from `index.html` on a web host: saved in that browser (IndexedDB). Add it to the
  home screen so iOS doesn't clear it, and use Settings → Save backup now and then.

## Put it on your phone (self-hosted)
The service worker and home-screen install need HTTPS. Any static host works, e.g.
GitHub Pages or Netlify Drop: upload the contents of this folder (`src/` and `dist/` are not needed).
For a quick test on the same Wi-Fi: `python3 -m http.server 8026` in this folder, then open
`http://<your-Mac's-IP>:8026` on the phone (saving works; install/offline need HTTPS).

## Credits
A personal, non-commercial project, not connected to any brand. Product photos in `pack/brands/` belong to the
brands named with each piece, and every piece links to its shop page. If one of them is yours and you would like it
removed, open an issue on this repository. The drawn doll, clothes, rooms, title graphic and sounds were made for this app.
