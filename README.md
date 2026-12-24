# vdressup

![vdressup](share.jpg)

A dress-up closet for real clothes. Play it at **https://pucci24.github.io/vdressup/**

A single-page web app for phone and computer: photograph your clothes, they get cut out and hung in a
virtual closet, and you mix them on a doll with tops, jackets, bottoms, dresses, socks,
shoes, hats, glasses, jewelry, hair and makeup. You can also use a full-length photo as the
model instead of the drawn doll (BODY → MODEL), and hair photos as hairstyles (HAIR tab).
Saved looks, a runway show, look cards to share, auto-dress around pieces you keep on, favorites, search by name
or color, undo, scene rooms, backups.

Adding photos: pick any number at once. Each is cut out, its type guessed (shape and file
name), stray bits dropped and sized to the doll from its shape (a top by its body, bottoms by
waist and hips, shoes by the pair; one shoe is mirrored onto both feet). A review grid lets you
fix types before adding them all; the touch-up editor has Erase/Keep area, a Lasso that re-cuts
inside the loop, brushes and quick fixes (main piece, fill holes, smooth, grow/shrink, rotate).

Front and back layers: a garment laid flat shows the inside of its back at the neck (lining, label,
back of the collar). The app finds that part on every top, jacket and dress you add and draws it behind
the neck. The editor's "Goes behind" side shows it in pink and lets you change it: trace the neckline
(the line snaps to the seam), loop, paint, or have it found again. `it.bk` holds the outlines.

## Files
- `index.html` — the whole app (built file; open or host this)
- `manifest.webmanifest`, `sw.js`, `icon*.png`, `icon.svg` — home-screen install + offline
- `src/` — source: `logo.js` (title graphic and icon), `scenes.js` (rooms), `art.js` (doll + starter wardrobe), `store.js` (saving), `cutout.js`
  (background removal, shape reading/type guess, touch-up editor), `app.js` (UI, batch import,
  shape-based fit), `template.html` (markup + CSS)
- `build.js` — run `node build.js` after editing `src/` to rebuild `index.html` and
  `dist/artifact.html` (the claude.ai page version)

- `pack/` — the photo model, their clothes and looks (`pack.json`), and the brand collection
  (`brands/brands.json` and its pictures). The app runs without this folder too.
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
