---
name: cull-shoot
description: Read RapidRAW star ratings from .rrdata sidecars and delete rejects so the shoot folder holds only keepers. Use when the user has rated a shoot and says "cull", "clean up", "execute the ratings", demotes a frame, or asks what is rated what.
---

# Cull Shoot

Turn RapidRAW star ratings into folder state. Rating system: **5 = keep; 1 or unrated = reject**. Ratings live ONLY in `<image>.rrdata` sidecars (JSON `rating` field), never in EXIF; Finder and exiftool cannot see them.

Rejects are **deleted outright**, no `_Utkast/` staging (policy changed 24.07.2026 at Magnus's request). The safety gates are the confirmation and the report, not a holding folder.

**"Wipe" and "delete" mean everywhere, archive and card alike** (policy added 29.07.2026 at Magnus's request). When he says to delete a frame, a shoot, or a folder, remove it from `/Volumes/Lacie` *and* from the SD card if the card is still mounted and still holds those frames. Do not leave copies behind on the card as an unrequested safety net, and do not describe a deletion as "recoverable until the card is wiped" as though that were the plan. If the card is not connected, say which frames still exist on it so they can be cleared next time it is.

## Steps

1. **Confirmation gate**: delete only when the user has said in this session that rating is done and asks for the cleanup ("cull", "clean up the rest"). A rated folder discovered on disk is not consent.
2. **Read ratings**: run `scripts/ratings.sh "<shoot folder>"`. It prints frame, rating, and whether the sidecar carries real edits (masks/crop).
3. **Report before acting**: the 5-star list, the reject count, and whether the SD card still holds copies (if it does, say so plainly, because those copies are going too). Stop and ask about anomalies: zero keepers, any rating 2–4, and a reject whose sidecar carries real edits. A bare test crop with every slider at default is browsing residue, not an edit; deliberate slider/mask/curve work is. When in doubt, show the frame and ask.
4. **Delete**: for each reject, remove the whole frame family (`DSC0xxxx.*`: ARW, JPG, both sidecars) from the shoot folder, then remove the same frames from the card's `DCIM/100MSDCF` if it is mounted.
5. **Orphan sweep**: a running RapidRAW re-creates sidecars for frames it still has in memory, so after deleting, re-list the folder and remove any orphan `.rrdata` stragglers, then tell the user to reopen the folder in the app.

Completion criterion: the shoot folder contains exactly the keepers' families, the card no longer holds the deleted frames either, and keeper and deleted counts are reported for both locations.
