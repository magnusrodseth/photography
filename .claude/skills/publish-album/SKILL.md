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
4. **Write the alt text, in the same pass.** Never hand back an album on placeholder alt. Read every imported frame with the vision model, one description per photograph, then replace the placeholder and delete that frame's `needsAlt: true` line. Rules:
   - Describe what is in the frame for someone who cannot see it: subject, what it is doing, where it sits, the light and weather. Concrete over poetic.
   - **Alt is never displayed.** `Plate.astro` sends it to `data-label` (screen readers) and sends `caption` to `data-caption` (the visible lightbox text). Do not write alt as if it will be read as prose, and do not duplicate it into `caption`.
   - Each one must stand alone. Two frames of the same scene get two self-contained descriptions, never "the same view as above".
   - Name things correctly. Ask rather than guess on breed, place, or vessel names; "Alaskan Malamute" was once shipped as "husky".
   - English, matching the site.
   - Show the user the list for confirmation before writing it in. Captions stay their job; alt text is yours.
5. **Verify**: album `index.md` has `draft: true`; `bun run check` passes; `bun run check:alt` exits 0.
6. **Render locally**: dev server (assume it may already run; check the port before launching, background only), give the user the album URL to judge.
7. **Afterwards, when the user asks**: write captions, order the plates, flip `draft: false`, and only then talk about pushing.

Completion criterion: every selected frame renders in the local album at the URL handed over, every frame has real alt text, the album is `draft: true`, and nothing has been committed.

## Gotchas

- **`bun run import` rebuilds the photo list from the source directory alone.** Importing one new frame into an existing album deletes every entry whose file is not in that directory. Either point it at a directory holding the album's whole set, or add the single entry to `index.md` by hand. Re-feeding the album's own JPEGs is not a fix: the importer strips EXIF on the way in, so a round-trip blanks every `exposure:` block.
