---
name: cull-shoot
description: Read RapidRAW star ratings from .rrdata sidecars and move rejects into _Utkast/ so the shoot folder holds only keepers. Use when the user has rated a shoot and says "cull", "execute the ratings", "move the 1-stars", demotes a frame, or asks what is rated what.
---

# Cull Shoot

Turn RapidRAW star ratings into folder state, reversibly. Rating system: **5 = keep, 1 = reject** (Dalton). Ratings live ONLY in `<image>.rrdata` sidecars (JSON `rating` field), never in EXIF; Finder and exiftool cannot see them.

## Steps

1. **Read ratings**: run `scripts/ratings.sh "<shoot folder>"`. It prints frame, rating, and whether the sidecar carries real edits (masks/crop).
2. **Report before acting**: the 5-star list, the 1-star count, unrated frames, and flag anomalies for confirmation, specifically a 1-star on a frame that has edits (a mis-tag until confirmed), zero keepers, and orphan JPGs whose ARW was deleted in-app.
3. **Move, never delete**: for each non-keeper, move the whole frame family (`DSC0xxxx.*`, which catches ARW, JPG, and both sidecars) into `_Utkast/` inside the shoot folder. Deletion of `_Utkast/` is a human act, not yours.
4. **Orphan sweep**: a running RapidRAW re-creates sidecars for frames it still has in memory, so after moving, re-list the folder and move any orphan `.rrdata` stragglers, then tell the user to reopen the folder in the app.

Completion criterion: main folder contains exactly the keepers' families and `_Utkast/`; every other file is inside `_Utkast/`; counts for both reported.
