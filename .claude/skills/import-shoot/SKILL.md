---
name: import-shoot
description: Copy a shoot from the RX100 III's SD card to the LaCie archive with checksum verification, and wipe the card only after proof. Use when the SD card is inserted after shooting, or the user says "import today's photos", "card is in", "get the pictures over", or asks to clean/format the card.
---

# Import Shoot

Move a day's shoot from card to archive so that no frame ever exists in zero verified copies. Paths and hardware: see "Camera workflow" in AGENTS.md.

## Steps

1. **Find both volumes.** Card = any volume matching `/Volumes/*/DCIM` (the label has changed mid-session before: `Untitled` → `SONYRX100`, so glob, never hardcode). Archive = `/Volumes/Lacie`. If either is missing, ask the user to connect it and arm a background `until`-loop on the mount path; do not poll by hand.
2. **Create the shoot folder** `/Volumes/Lacie/Fotografi/YYYY-MM-DD <short name>/` (one folder per shoot). Infer the name from context; ask only if you cannot.
3. **Copy, then verify.** `rsync -rt "<card>/DCIM/100MSDCF/" "<shoot folder>/"`, then run `scripts/verify-copy.sh <card DCIM dir> <shoot folder>`. Completion criterion: the script reports **zero mismatches and zero missing**, and file counts match the card. A mismatch or missing file means stop, re-copy, re-verify; never proceed past a failed verify.
4. **Report** frame counts (ARW/JPG), total size, and where the shoot landed. The card is untouched at this point.
5. **Wipe only on explicit request, and only after step 3 passed in this session.** `rm` the image files under `DCIM/100MSDCF`, `diskutil unmount` the card, then tell the user two things: run an in-camera format before the next shoot (Sony's image database dislikes computer-side deletion), and the LaCie is now the only copy, so treat it like the negatives until it syncs to a second location.

## Gotchas

- Frames deliberately deleted in RapidRAW exist on the card but not the archive; `verify-copy.sh` lists them as missing. Confirm each one was an intentional deletion before wiping the card, because the wipe erases their last copy.
- Sony writes RAW+JPEG pairs; both halves belong to the shoot folder.
