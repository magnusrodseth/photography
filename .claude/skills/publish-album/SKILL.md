---
name: publish-album
description: Move chosen keepers from RapidRAW onto the photography site as a draft album, export → watch → bun run import → local render. Use when the user picks album frames, says "publish", "add to the album/site", "render locally", or exported JPEGs are waiting to be imported.
---

# Publish Album

The stage between a culled shoot and the Astro site: keepers become a **draft** album, reviewed locally, published by a human flipping `draft: false`.

## Hard constraints

- **RapidRAW has no headless export.** Its only CLI args open a file on launch (`src-tauri/src/lib.rs`, `parse_launch_args`); export renders exclusively through the app's GPU pipeline. Never re-render sidecar adjustments with sharp or any other engine, the result would not be the picture the user approved on screen. The in-app export is a human step; automate everything around it.
- **Never commit or push without an explicit ask.** A trip in progress means the album is work-in-progress by default.

## Steps

1. **Agree the selection.** Curation is the user's call; recommend, then take his list. Note the count `N`.
2. **Stage and watch.** `mkdir -p ~/Pictures/export/<album>` (one folder per album, reused across the trip's days). Arm a background watcher that fires when the folder holds `N` new JPEGs, then hand the user the export clicks:
   - Select the agreed frames in RapidRAW (per shoot folder; an album may span several days).
   - Export panel: **JPEG, quality 90, no resize, Keep Metadata ON.** The importer reads EXIF for the exposure strips and strips all metadata itself on re-encode (that is where GPS dies), so keeping it leaks nothing.
3. **Import on arrival**: `bun run import ~/Pictures/export/<album> --album <slug> --title "<Title>"` from the repo root. Re-running later with more frames is idempotent and preserves hand-written alt/captions/spans.
4. **Verify**: album `index.md` has `draft: true`; `bun run check` passes; `bun run check:alt` lists the new frames (placeholder alt is expected at this point).
5. **Render locally**: dev server (assume it may already run; check the port before launching, background only), give the user the album URL to judge.
6. **Afterwards, when the user asks**: write real alt text and captions together, order the plates, flip `draft: false`, and only then talk about pushing.

Completion criterion: every selected frame renders in the local album at the URL handed over, the album is `draft: true`, and nothing has been committed.
