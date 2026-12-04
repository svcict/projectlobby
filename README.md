# Ayala Foundation lobby kiosk

Plain HTML/CSS/JS with no build step. It is built from the Claude Design files "Arts and Culture Kiosk" and "Kiosk Mobile".

**Lobby kiosk** (`index.html`, `styles.css`, `app.js`)

- Screens: Home, Our pillars (the carousel), a pillar page for each of the four pillars, a program page, and the "Still there?" warning
- `app.js` handles navigation, carousel swipe, photo rotation, the idle reset and stage scaling

**Phone page** (`mobile.html`, `mobile.css`, `mobile.js`)

- The same content in a single column for phones
- Each screen has its own address, so the phone's back button works: `#pillars`, `#arts`, `#leadership`, `#bigbets`, `#community`, and `#program/<id>` (e.g. `#program/museum`). Older `#programs` and `#project/<id>` links still work
- Phones that open `index.html` are sent here automatically
- Tablets and landscape phones (720px and wider) get a wider sheet with two-column pillar cards and program lists; landscape phones also get a side-by-side home screen and a shorter header

**Language:** English only. There is no language switch and no translated text.

**Shared**

- `data/copy.json` and `data/programs.json`: **all the content** (interface text, pillar text, every program page). Edit these, or use the CMS. `copy.js` and `programs.js` are generated from them (`node tools/build-content.mjs`; the git hook does it) and `shared/content-schema.mjs` checks them
- `pillar-page.js`: which text goes on which pillar page (logic, not content)
- `project-view.js`: turns `programs.js` into page sections for both the kiosk and the phone

## 65th-anniversary edition (the default)

The page opens on Our pillars, blurred, with the 65 years logo (`assets/logo-65-blue/top/bottom.webp`) pulsing in the middle (the logo's dots, triangles, arcs, compass star and bars spread out behind it one after another, orange and blue), with "TAP TO EXPLORE" straight under it, softly fading out and in. Each time the pulse returns the logo builds in (the 6 slides in, the lettering and bars drop in, the 5 and arcs rise), and a light sweep crosses it every few seconds. A touch anywhere clears the blur and the logo shrinks to a badge above "Our pillars" (it stays there while that screen shows; touching it goes back to the pulse). Each pillar carries one motif cut from the logo itself (`python3 tools/split-motifs-65.py` makes `assets/motif-*.webp` from `tools/logo-65-original.webp`): a white badge on the rule under the photo of its pillar page (dots = Community Development, arcs = Arts and Culture, compass star = Leadership Development, triangles = Education), the bars on the Corporate Citizenship and Volunteerism page, a bloom of the same shape wherever a pillar card, Learn more or the supporting card (bars) is touched, and the shapes also pulse behind the logo. The pillar cards drift like a carousel (one every 5 s, turning round at either end; paused while touched). Home is skipped and the Home button is hidden: after 30 seconds without a touch (`LANDING_IDLE_MS` in `app.js`) it returns to the blurred landing, with no warning. This is the default, and `?v=65` still works. The earlier design, which opens on Home, is at `index.html?v=classic`. The logo is the full 65 years + Ayala Foundation lockup. To change it, replace `tools/logo-65-source.webp` (transparent background, about 1200 px) and run `python3 tools/split-logo-65.py`, which cuts the three layers in `assets/`.

## Changing the content: the CMS

Staff edit the content in the CMS (`cms/`, see `cms/README.md`), published with the site at `/admin/`: forms for every pillar and program, a phone preview, photo upload and a history. Editors sign in with their own GitHub access token (or, with the optional Cloudflare service, an emailed code). Each save is one commit, and the kiosk picks it up within about 5 minutes. Developers can still edit `data/*.json` directly.

## Pillars and programs

The four carousel cards are **pillars**, in the order of the foundation's pillar diagram: Community Development, Arts and Culture, Leadership Development (the strategic pillars), then Education (the big bet). Each pillar has a page listing its **programs** (Ayala Museum, Filipinas Heritage Library, Scholarships, Ayala Young Leaders, Atletang Ayala, CENTEX Digital Education, CENTEX Early Grades Program, El Nido, Puerto Galera). Pillar page text is in `copy.js`. Each card is labelled Strategic pillar or Big bet. Corporate Citizenship and Volunteerism (`ccv`, pillar `support` in `programs.js`) supports all of them: it opens from the dashed "Supported by" strip on the pillars screen, and on the phone at `#program/ccv`. It has no hero photo yet.

All program pages use one layout, filled from `programs.js`. To add or edit a program, change `programs.js` only:

- `pillar` puts it in that pillar's program list, in file order
- `title`, an optional `hero` image, and `en` content: `lead`, `body` paragraphs, `sections`, and an optional `contact`
- Each section becomes a tab, on both the kiosk and the phone (where the tabs stick under the header). Types: `features`, `stats`, `results`, `packages`, `list` (examples and notes are at the top of the file)
- A program with no `en` content is listed but can't be opened yet

The kiosk adapts to longer content: four or more features sit in two columns, three or four stats use a compact 2×2 layout, five or six use three columns, and a long intro uses smaller text so the hero photo keeps some height. Keep each tab to roughly the length of the current ones.

## Font

Schibsted Grotesk (SIL Open Font License) is stored in `assets/fonts/`, so the kiosk keeps its typeface without an internet connection. Two variable font files (Latin and Latin Extended) cover every weight from 400 to 800; the `@font-face` rules are at the top of `styles.css` and `mobile.css`.

## Publishing updates

Scripts and stylesheets are loaded with a version (`app.js?v=…`) so browsers fetch fresh copies after an update instead of a cached older one. You never set it by hand: `node tools/stamp.js` stamps each file with a fingerprint of its contents, and the git hook in `.githooks` runs it on every commit. In a fresh clone, turn the hook on once:

```sh
git config core.hooksPath .githooks
```

(Editing files directly on GitHub skips the hook; run `node tools/stamp.js` afterwards, or `node tools/check.js` will tell you.) The lobby kiosk also notices a changed file by itself, stamped or not (see below).

## Checking a release

`node tools/check.js` opens the whole site in a real browser and checks it: the stamps, program content (one home figure per pillar, missing photos, repeated or empty text), every pillar and every program tab on the kiosk (fit, errors, failed downloads), the phone page at 320, 390 and 768px wide (every screen and tab, sideways scrolling, tap targets, the back arrow), the offline start, the idle reload rules, and unused photos. FAIL means fix before publishing; WARN means look at it. It needs Playwright (`npm i -D playwright`, then `npx playwright install chromium`).

## Phone page: 65th-anniversary view

`mobile.html` follows the same design: Home is the pulsing 65 logo (building in, swelling, with the logo's motifs spreading behind it and a light sweep) over the pillar photos, blurred and drifting; a tap anywhere opens Our pillars. The small 65 badge above "Our pillars" goes back to the pulse. Each pillar page, and the Corporate Citizenship and Volunteerism page, carries its logo motif on the orange rule under the photo. It fits phones, small phones, landscape phones and tablets without sideways scrolling. (`?v=classic` only applies to the lobby page.)

## 65 years of impact (after the first tap)

Tapping the pulsing logo opens a short sequence before Our pillars: each figure counts up beside real photos (and, for the beneficiaries, a scholar's own words), then a closing scene shows the 65 logo. It moves on by itself after about 7 seconds, a tap goes to the next scene, and Skip goes straight to Our pillars (the closing scene has no Skip, it has its own way on). Every touch leaves a soft ring (orange, with a white halo) so a visitor sees the screen heard them, and a tap on one of the five closing-scene shapes grows its colour (blue for the compass star, orange for the rest) across the screen before its pillar appears (both skipped for visitors who ask for reduced motion). The five shapes on the closing scene are tappable, so a stray touch lands somewhere useful: dots open Community Development, arcs Arts and Culture, the compass star Leadership Development, triangles Education, bars Corporate Citizenship and Volunteerism. The round logo badge stays over the photo scenes and steps aside for the closing scene, which shows the full logo itself. The content is `data/impact.json` (edited in the CMS under "65 years of impact"; `impact.js` is generated from it). Use only figures, photos and words you are sure of, and a real quote only with the speaker's permission. The phone page has the same sequence, laid out for a phone (tap Home, then tap for the next scene; Skip or Explore goes on to Our pillars).

## Touch taps

A fingertip rarely stays perfectly still. A touch that lifts within `TAP_SLOP` (28 design px, in `app.js`) of where it landed counts as a tap, and the pillar cards use the card that was pressed, not whatever is under the finger when it lifts. Fixed controls and the landing screen have `touch-action: none`, so a drifting finger is not taken for a scroll that cancels the tap. Swiping the cards still works.

## Kiosk reliability (`kiosk.js`, `sw.js`)

- **New releases:** every 5 minutes the kiosk checks `index.html`, and every script and stylesheet, for a change (the `?v=` stamps, or the file's own ETag or Last-Modified). If anything changed it reloads, but only from the idle Home screen (30 seconds with no touch, no warning, no thank-you card showing), so a visitor is never interrupted. It also reloads once a day to start clean.
- **Offline start:** `sw.js` keeps a copy of every file the kiosk loads. With the internet up it always gets the latest files; with it down (or slower than 4 seconds) it uses the kept copy, so a kiosk that reboots offline still starts. The kiosk needs to have been online once. If you add a new core file, add it to `CORE` in `sw.js`. Only the kiosk registers it, not the phone page.
- **Touch guards:** no pinch or double-tap zoom, no long-press menu, no pull-to-refresh (`kiosk.js`, plus `touch-action` in `styles.css`). The phone page keeps normal zoom.

## Link preview, icons and visitor counts

- Both pages carry a title, description and preview card (`assets/link-preview.jpg`, 1200×630) so a shared link shows the logo and a photo in Messenger, Viber and the like. The tab icon is `assets/favicon.ico`, `icon-32.png` and `icon-180.png` (home-screen icon). Chat apps cache previews, so a changed card can take a while to show.
- `analytics.js` counts visits to the phone page with GoatCounter: no cookies and no personal data. It does nothing until you put your site code in `CODE` at the top of the file. It records each screen opened and, separately, each visit that starts from the lobby QR code. The lobby screen is not counted.

## Run

Serve the folder and open it in a full-screen kiosk browser, for example:

```sh
python3 -m http.server 8080
chromium --kiosk http://localhost:8080/
```

The stage scales to fit the display and stretches to fill the full width and height at any aspect ratio.

## QR codes

Each pillar page's "Take this with you" code opens the phone page on that pillar:

- `assets/qr-arts.png` → https://svcict.github.io/projectlobby/mobile.html?from=lobby#arts
- `assets/qr-bigbets.png` → https://svcict.github.io/projectlobby/mobile.html?from=lobby#bigbets
- `assets/qr-leadership.png` → https://svcict.github.io/projectlobby/mobile.html?from=lobby#leadership
- `assets/qr-community.png` → https://svcict.github.io/projectlobby/mobile.html?from=lobby#community

`?from=lobby` makes the phone page show "Saved from the Ayala Foundation lobby" once. If the site moves to another address, regenerate the codes for the new address.

## Images

Each image spot loads a file from `assets/`. To change one, replace the file, or point that spot's `data-src` in `index.html` / `mobile.html` at a new file.

| Spot | Files | Upload size | Notes |
|---|---|---|---|
| Home logo | `logo.webp` | SVG, or 1440×600 PNG | Fits a 716×300 box uncropped; transparent background |
| Home rotating photos | the pillar's `*-card.jpg` (for now) | 1600×1000 | Same photos as the cards; sides may crop |
| Pillar cards | `*-card.jpg` | 1600×1000 (16:10) | Largest images; use the best you have |
| Pillar banners | the pillar's `*-card.jpg` | 1600×1000 | Same photo as the card |
| Program heroes | set in `programs.js` (`hero.src`) | 1600×1200 | Fills the kiosk's left column above the text; 16:10 on phones |
| Phone card photos | `m/*-card.webp` | 1080 wide, WebP ~78% | Smaller copies of the `*-card.jpg` photos used by the phone page (home slides, pillar cards and banners). Regenerate when a card photo changes |
| More pillars tiles | `*-tile.jpg` | 800×450 (16:9) | Cut from the pillar card photo; regenerate when a card changes |

Photos: JPG or WebP at 80–85% quality, under about 1 MB. Logos and illustrations: PNG or SVG. Don't put text in images; the pages set all text.

The Filipinas Heritage Library and U-GO heroes are small crops from their flyers and will look soft on a large TV; replace them with the original photos. Every program has a hero photo. A hero can set `pos` (CSS object-position) in `programs.js` to keep faces in frame when it is cropped. To set one, add the image to `assets/` and point the program's `hero.src` in `programs.js` at it.
