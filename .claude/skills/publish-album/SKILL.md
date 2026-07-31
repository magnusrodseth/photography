---
name: publish-album
description: Move chosen keepers from RapidRAW onto the photography site as a draft album, export → watch → bun run import → local render. Use when the user picks album frames, says "publish", "add to the album/site", "render locally", or exported JPEGs are waiting to be imported.
---

# Publish Album

The stage between a culled shoot and the Astro site: keepers become a **draft** album, reviewed locally, published by a human flipping `draft: false`.

## Hard constraints

- **Only RapidRAW may render a RapidRAW edit.** Never re-render sidecar adjustments with sharp or any other engine, the result would not be the picture the user approved on screen.
- **Since v1.6.0 RapidRAW has a headless export CLI**, so this no longer has to be a human step (it did up to 1.5.9, when the only CLI args opened a file on launch). Args are parsed in `src-tauri/src/launch_request.rs`, `parse_launch_args`, which returns a `LaunchRequest::HeadlessExport`. It still renders through the app's own GPU pipeline, so the output is the approved picture.

  ```bash
  /Applications/RapidRAW.app/Contents/MacOS/RapidRAW export <file-or-dir> \
    --output <file-or-dir> --format jpeg --quality 90 --keep-metadata
  ```

  Flags: `--output`, `--format` (jpeg/png/tiff), `--quality`, `--keep-metadata`, `--adjustments <preset.json>` to override sidecars. Pass `--keep-metadata` for the same reason the GUI export needs it: `bun run import` reads EXIF for the exposure strips and strips it all on re-encode.

  Useful beyond exporting: rendering a frame headlessly is the only way to *see* an edit as graded. Measuring the camera JPEG instead misleads, its curve crushes shadows roughly 10 points harder than the RAW.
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

- **`bun run import` never removes a photograph.** Entries whose files are no longer in the source directory are *carried forward*, not dropped (`import-photos.ts:340`, reported as `↻ N existing photograph(s) kept`). So importing one new frame into an existing album is safe. **To cut a frame you must do it by hand: delete its block from `index.md` and delete its JPEG from the album directory.** Removing it from the staging folder and re-importing does nothing.
- **Re-importing resets the plate order to chronological.** The merged list is sorted by `takenAt` (`import-photos.ts:361`). Alt, caption, location and span survive a re-import; a hand-built sequence does not. Order the plates *after* the last import, or be ready to re-apply the order.
- Re-feeding the album's own JPEGs is not a fix for anything: the importer strips EXIF on the way in, so a round-trip blanks every `exposure:` block.
