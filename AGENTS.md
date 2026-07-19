# AGENTS.md: Coding Agent Guidelines

Photography site for Magnus Rødseth, deployed to `photography.magnusrodseth.com`
and linked from `magnusrodseth.com`. Astro 7, static output, plain CSS.

## Tech Stack

- **Astro 7** (static, no adapter, no UI framework)
- **Plain CSS** with design tokens. Deliberately NOT Tailwind, unlike the
  homepage repo: every layout here is bespoke, and Astro scopes `<style>` per
  component natively
- **Content Layer API** for albums (`src/content.config.ts`)
- **`astro:assets`** for every image, never a raw `<img>` to a file in `public/`
- **Astro Fonts API**, self-hosted, subset, CLS-safe. No third-party requests
- **`@lucide/astro`** for icons. Inline SVG at build time, zero runtime JS
- **Bun** as package manager and script runtime
- **TypeScript 6.x**, pinned. TS 7 (native) does not expose the API `astro check`
  needs, so `bunx astro check` fails on 7.x

## Commands

```bash
bun dev                  # dev server
bun run build            # production build
bun run check            # astro check (types across .astro + .ts)
bun run check:contrast   # WCAG AA verification of colour tokens
bun run check:alt        # list photographs still on placeholder alt text

bun run import <dir> --album <slug> [--title "..."] [--location "..."] [--dry-run]
```

There is no test suite. `bun run check` plus `bun run check:contrast` is the gate.

## Adding photographs

```bash
bun run import ~/Pictures/export/sunnmore --album sunnmore-2026 --title "Sunnmøre"
```

The script:

1. Reads EXIF (date, 35mm-equivalent focal length, aperture, shutter, ISO, body)
2. Bakes in EXIF orientation, then re-encodes with **all metadata stripped**.
   That is what removes GPS. Never add `.withMetadata()` without deciding what
   happens to location data
3. Downscales to 2560px long edge (the widest derivative the lightbox requests)
4. Samples a dominant colour for the pre-decode backdrop
5. Merges into `index.md`, **preserving hand-written alt/caption/location/span**

Re-running on the same source is idempotent and will not clobber your prose.

New albums land as `draft: true`. Set `draft: false` to publish.

## Project Structure

```
src/
├── content.config.ts        # album + photo schema (single source of truth)
├── content/albums/
│   └── <slug>/
│       ├── index.md         # frontmatter, generated then hand-edited
│       └── *.jpg            # imported photographs (committed)
├── components/
│   ├── Plate.astro          # one photograph + caption + exposure
│   ├── Lightbox.astro       # native <dialog> enlarged view
│   ├── Exposure.astro       # EXIF strip as a <dl>
│   ├── SEO.astro            # meta, OG, JSON-LD
│   ├── SiteHeader.astro
│   └── SiteFooter.astro
├── layouts/Base.astro
├── pages/
│   ├── index.astro          # album index
│   ├── albums/[slug].astro  # album detail
│   ├── about.astro
│   ├── 404.astro
│   ├── rss.xml.ts
│   └── robots.txt.ts
├── styles/
│   ├── tokens.css           # design tokens, read the comments before editing
│   ├── reset.css
│   └── global.css
└── config.ts                # site metadata, nav
scripts/                     # Bun, not Astro. Run with `bun`, not `node`
```

## Design language

Read `src/styles/tokens.css` first; the reasoning is in the comments.

- **True neutral, chroma 0.** Not a warm or cool near-black. Any tint in the
  surround shifts the perceived colour of the photograph sitting on it. There is
  no accent colour, the photographs are the only colour on the site
- **Type carries the personality**, since the palette is functionally fixed.
  Instrument Serif (display, roman + italic) against Geist (body) and Geist Mono
  (exposure data). The masthead is a miniature of the index `h1`: same faces,
  same roman/italic pairing
- **Rhythm over grid.** Five plate spans (`bleed`/`full`/`wide`/`inset`/`narrow`)
  assigned from each photograph's aspect ratio, with small plates alternating
  off-centre. A uniform grid reads as a template
- **Motion is CSS-only** where possible: parallax and the masthead hairline use
  scroll-driven animations (`animation-timeline: view()` / `scroll()`), which run
  off the main thread and degrade to a still image when unsupported

### Non-negotiables

- **Never gate content visibility on a scroll-triggered transition.** The reveal
  animates `transform` ONLY, never `opacity`. An opacity-gated reveal ships blank
  content to anything that does not scroll, crawlers, headless renderers, print,
  deep anchors. This repo already lost four of five photographs to exactly that
- **`alt` is required by schema** and the build fails without it. The importer
  seeds a placeholder and flags `needsAlt: true`; `bun run check:alt` finds them
- **Re-run `bun run check:contrast` after touching any colour token.** It caught a
  real AA failure (`--faint` at 4.36:1) that looked fine on a good monitor
- **`--measure` is measured, not guessed.** `ch` is the width of "0" and
  overshoots; 68ch rendered 92 characters in Geist. Re-measure if the body face
  changes
- **`--line` is decorative only.** Anything identifying a link or control uses
  `--faint`, which clears 3:1

## Code Style

- Files/folders `kebab-case`; components `PascalCase.astro`
- `type` over `interface`
- No `any`, no `@ts-ignore`, no `as` to silence a real error
- Comments explain **why**, not what. Prefer none to a restatement of the code
- Every `<Image>` needs an honest `sizes`, a wrong one ships 3x the bytes on a
  phone while still technically being "responsive"

## Deployment

Vercel, static. `vercel.json` sets `cleanUrls` (paired with Astro's
`build.format: "file"` and `trailingSlash: "never"`), immutable caching for
`/_astro/*`, and a CSP that reflects the site loading nothing from anywhere else.

Bandwidth is the thing to watch: a photo site burns Vercel's hobby allowance far
faster than a text one. If it becomes a problem, this is a plain static `dist/`
and moves to Cloudflare Pages (unmetered) without a code change.

## Do Not

- Put photographs in `public/`, that bypasses `astro:assets` entirely and ships
  unoptimised originals with no srcset
- Add Tailwind or a UI framework
- Add a third-party font, analytics script, or CDN embed (the CSP forbids it)
- Use unicode glyphs as icons, use `@lucide/astro`. Typographic marks (`·`, `©`)
  are not icons and stay as text
- Commit camera originals (RAW or full-resolution JPEG)
