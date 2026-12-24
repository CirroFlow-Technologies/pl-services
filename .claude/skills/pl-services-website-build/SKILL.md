---
name: pl-services-website-build
description: Guidance for working on the PL Services LLC website, a static HTML/CSS/JS site with a daylight snow/navy/cyan design system, an interactive snow-clearing hero, shared nav/footer/quote/map partials stamped in by build.py, and deployment via GitHub -> Vercel. Covers the design tokens, partials, snow scene, before/after sliders, image conventions and mobile/responsive gotchas. Use this whenever editing or adding pages in the pl-services repo or debugging a layout, mobile or responsive bug on it.
---

# PL Services website — architecture and conventions

PL Services LLC (Sandusky, Ohio — lawn care, mobile detailing, junk removal, gutter cleaning, snow removal) has a static site of plain HTML, one shared CSS file and one JS file. Shared blocks are stamped into the pages by `build.py` (Python standard library only). Everything renders by opening the `.html` files directly or serving the folder as static files — there's no npm, no bundler, no framework. Keep it that way; adding a build system would be a net loss for a site this size and would break the "just edit and refresh" workflow the client relies on.

## Where things live

- **Real repo**: `pl-services/` (git-tracked, remote `ClearPath-Technology-Partners/pl-services`, deployed to Vercel on push to `main`)
- **Stale duplicate**: a root-level `assets/` folder exists one directory up from `pl-services/`, left over from before the repo got reorganized into a subfolder. It is **not** git-tracked and is **not** what gets deployed. New photos/videos the client drops in tend to land here by habit (same folder name, different path) — always check `pl-services/assets/images/` is where you're actually adding files, and copy from the stale folder into the real one when needed. This mismatch has caused confusion more than once; if an image "isn't showing up," check you didn't edit the wrong copy.
- `assets/css/styles.css` — the entire design system and every page's styles, one file
- `_partials/` — shared nav, footer, proof strip, quote form and county map, plus `site.json` (phone, email, review count, links)
- `build.py` — stamps the partials into every page
- `assets/js/script.js` — menu, sliders, job picker, FAQ, quote form and the snow scene
- `assets/fonts/` — self-hosted Archivo (variable weight and width)
- `assets/images/`, `assets/videos/` — all media, referenced with URL-encoded spaces (`%20`) since filenames keep their natural spaces (e.g. `Snow Removal Hero Image.png` → `Snow%20Removal%20Hero%20Image.png`)

## Design system

Tokens are at the top of `styles.css`; use them instead of hardcoded values. The palette comes from the logo: `--snow` page background, `--navy` headings and dark bands, `--cobalt` accents and links, `--cyan` as a fill, `--orange` for quote/text buttons only.

- Orange buttons carry `--ink` text. White on orange fails contrast.
- Cyan is never text on a light background. Use `--cobalt` there.
- One family, Archivo: headings are wide and heavy (`font-stretch:114%`, weight 850), sentence case. Body is normal width.
- The leaning divider on sliders and the slanted hero photos echo the slant of the logo.
- The logo's navy outline disappears on navy, so in the footer it sits on a white plate.

## Snow scene

`.snowy` heroes (home and snow removal) paint snow on a canvas over a photo, clear it in three passes on load, then let visitors clear more by mouse or swipe. The code is the `.scene` block in `script.js`. The area behind `.copy` is never cleared, so the text always sits on plain snow. With reduced motion it is drawn already cleared; without JS the photo shows with a soft edge. Below 900px the scene becomes a banner above the copy.

## Partials

Edit nav, footer, proof strip, quote form and map once in `_partials/`, then run `python3 build.py`. Never edit between the `<!-- @partial x -->` and `<!-- @end x -->` markers: the next build overwrites it. Run `python3 build.py --check` before committing. The warning about `googlece9ae6a17aa107e5.html` is expected: it is Google's verification file, not a page.

## Image and hero-background conventions

- Inner page heroes put the copy on snow and an `<img class="page-hero-photo">` beside it, cut on a slant and with no dark overlay. `.page-hero.plain` is the cyan version with no photo; `.page-hero.night` is the Christmas lights page.
- The `hero-*-wide` images and the snow, lights, gutters and home videos are generated scenes, not PL Services jobs. Use them only as hero backgrounds, never as service tiles, before/afters or gallery photos. `hero-home-wide` and `home.mp4`/`snow.mp4` are currently unused.
- `#hero-video` in a page hero gets a play/pause button from `script.js`; phones, reduced motion and data saver start on the still. Any `.ph-item` photo opens in the full-size viewer.
- Most job photos are only 414px square. Don't show them much wider than about 420px.
- Before/after photo grids use `.ph-grid` (3-col) or `.ph-grid-4` (4-col), both with responsive breakpoints already defined in `styles.css` (collapsing to 2-col at 768px, 1-col at 480px).
- **Never add `style="grid-template-columns:repeat(N,1fr)"` inline on a grid element.** Inline styles always win over class-based CSS regardless of media queries, so an inline grid override makes that element immune to the responsive breakpoints — it'll stay stuck at N columns on a 375px phone screen, causing horizontal overflow and squished/unreadable content. This exact bug hit `gallery.html`, `lawn-care.html`, and `gutter-cleaning.html` in earlier passes. If a section needs a non-default column count, give it a dedicated class (see `.ph-grid-4`, `.info-grid-3`, `.county-grid` for the established pattern) and put the override in CSS where the media queries can reach it.
- New hero photos should be at least ~1600px on the long edge — anything smaller gets visibly soft when stretched to fill a full-width banner. The client has occasionally supplied ~400x400px thumbnail-sized photos; if a hero photo looks blurry, check its actual pixel dimensions before assuming it's a CSS bug.

## Hero video background

The lawn care hero plays a looping video over its photo on large screens. Two things matter for this to behave correctly on mobile:

1. **Don't rely on the raw `autoplay` attribute.** Use `muted loop playsinline` on the `<video>` tag, then drive playback from JS:
   ```js
   const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   const saveData = navigator.connection && navigator.connection.saveData;
   if (!prefersReducedMotion && !saveData) video.play();
   ```
   This lets reduced-motion and data-saver users see just the poster frame (set via the `poster` attribute) instead of burning battery/data on an animation they've asked to avoid — `autoplay` alone can't check either of those signals.

2. **Cropping out an AI-generation watermark is a `transform`, not a covering element.** A floating button placed over a corner watermark is unreliable because `object-fit:cover`'s crop amount depends entirely on the container's aspect ratio — at some viewport widths the watermark sits fully inside the visible frame with room to spare, at others it's already cropped out. The button also has to track a moving target across every possible aspect ratio, which it can't.

   The fix that actually works: `transform: scale(S)` on the `<video>` with an **off-center `transform-origin`** biased toward the side you want to preserve. Scaling zooms in on the whole frame, but since content near the transform-origin barely moves while content far from it moves the most, biasing the origin toward (say) the left pushes almost all of the extra crop onto the right edge — exactly where a bottom-right watermark usually lives — while leaving the rest of the composition intact.
   ```css
   .hero-video-bg{ transform:scale(1.2); transform-origin:20% 50%; }
   ```
   Tune the scale/origin empirically: temporarily zoom the video 4x anchored at the suspect corner (`transform:scale(4); transform-origin:bottom right`) to see exactly where the mark sits, then dial in the smallest scale that reliably pushes it out of frame across a few test viewport widths (a very wide desktop, a laptop, and mobile portrait — they crop very differently).

## Mobile optimization checklist

Whenever you touch layout, verify at three widths — desktop (~1280+), tablet (~768), and mobile (~375) — and specifically check for horizontal overflow:

```js
document.documentElement.scrollWidth > window.innerWidth // should be false
```

A few gotchas specific to this project:
- Form inputs (`.ff`, `select.ff`, `textarea.ff`) must be **at least 16px font-size on mobile**. Below that, iOS Safari auto-zooms the whole page when the input is focused, which is jarring and hard to undo — there's a `@media(max-width:480px)` rule enforcing this, keep it if you touch form styles.
- Section padding drops at each breakpoint (100px desktop → 56px tablet → 40px mobile) specifically because the client complained about excessive scrolling on mobile. Don't let new sections default back to desktop padding values without a mobile override.
- The existing breakpoints are 1024px (small desktop/large tablet), 768px (tablet), 480px (phone) — reuse these rather than inventing new ones, so the cascade stays predictable.

## Cookies and analytics

`assets/js/analytics.js` holds the cookie banner. The contact page map stays in `data-src` until the visitor accepts or presses "Show the map". Google Analytics is off until `GA_ID` in that file is set. Then update the Cookies section of `privacy.html` to mention it. Never load anything that sets cookies outside this file.

## Quote form

`_partials/quote.html` posts JSON (`name, phone, email, town, project, message, submittedAt, source`) to the Make webhook in `form_webhook` (`_partials/site.json`), which feeds the "PL Services" scenario in Make. That scenario and webhook belong to PL Services only. Make answers 200 even when the scenario is switched off, so check its run history, not just the thank-you message.

## Cache-busting

CSS/JS are linked with a `?v=N` query string (`styles.css?v=5`, `script.js?v=3`) because the plain static hosts used here (Python's `http.server` locally, and depending on config, the production host) don't reliably send cache-control headers — browsers can serve a stale cached copy of a CSS/JS file indefinitely even after a hard reload, especially across dev-server restarts. **Bump the version number on every file whose content changed** when you commit, or you (and site visitors) may be testing against stale styles/scripts without realizing it. This bit debugging sessions more than once — if a change "isn't showing up" in the preview, suspect the cache before suspecting the code.

## Local dev workflow

No `npx`/`node` available in some environments this project has been worked in — use a plain Python server instead:

```json
// .claude/launch.json
{
  "version": "0.0.1",
  "configurations": [{
    "name": "pl-services",
    "runtimeExecutable": "python3",
    "runtimeArgs": ["-m", "http.server", "3200", "--directory", "pl-services"],
    "port": 3200
  }]
}
```

## Deploying

`git push origin main` triggers a Vercel redeploy automatically (repo is connected to Vercel). Git CLI push has intermittently required GitHub Desktop as a fallback in this environment (no stored credentials for `git push` over HTTPS) — if `git push` fails with `could not read Username for 'https://github.com'`, that's the known issue; commit locally as normal and tell the user to open GitHub Desktop and click "Push origin," or set up `gh auth login` / a credential helper if you want push to work directly next time.
