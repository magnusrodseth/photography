# photography.magnusrodseth.com

Photographs by Magnus Rødseth. Astro, static, no framework.

Shot on a Sony RX100 III. Each frame carries the settings it was taken at,
lifted straight out of EXIF at import time.

## Running it

```bash
bun install
bun dev                    # holding page, unless .env says otherwise
SITE_LIVE=true bun dev     # the real site
```

## Publishing a set of photographs

```bash
bun run import ~/Pictures/export/sunnmore --album sunnmore-2026 --title "Sunnmøre"
```

That reads EXIF, strips GPS, downscales, samples a backdrop colour and writes
`src/content/albums/sunnmore-2026/index.md`. Then:

1. Open the generated `index.md`
2. Replace each `alt: Photograph N` with a real description, and delete the
   `needsAlt: true` line under it (`bun run check:alt` lists what is outstanding)
3. Add captions where you have something to say. Most frames do not need one
4. Retune `span:` if the rhythm does not read right in the browser
5. Set `draft: false` when the album is ready

## The launch switch

`SITE_LIVE` decides whether the world sees the site or a holding page. It fails
closed: anything other than the exact string `true` shows the holding page.

| Where | Value | Result |
|---|---|---|
| Vercel Production | `false` | Holding page, `noindex`, `Disallow: /`, no album routes, no sitemap |
| Vercel Preview | `true` | The real site, for reviewing your own work |
| Local | your call | `SITE_LIVE=true bun dev` |

Flip production to `true` when you want to be found.

## Checks

```bash
bun run check            # types
bun run check:contrast   # WCAG AA on the colour tokens
bun run check:alt        # photographs still on placeholder alt text
```

Agent and contributor guidance lives in [AGENTS.md](./AGENTS.md).
