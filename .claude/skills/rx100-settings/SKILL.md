---
name: rx100-settings
description: Field doctrine for the Sony RX100 III — mode, aperture intent, ISO cap, exposure compensation, zebra, histogram — and the failure patterns behind bad frames. Use before a shoot ("what settings"), when a photo went wrong (blur, noise, blown sky, black foreground), or when EXIF anomalies need explaining.
---

# RX100 III Field Doctrine

Camera: Sony RX100 III, 1" sensor, 24-70mm f/1.8-2.8, 12-bit compressed ARW. The small sensor and 12-bit files mean **exposure decided in the field is worth more here than on bigger cameras**; rescue headroom is real but short.

## Home base

**A-mode + Auto ISO (upper limit 3200, set 22.07.2026).** Aperture and exposure compensation are the two controls the photographer owns; ISO is the bill.

- **Superior Auto trap**: it protects the ISO number instead of sharpness (caps itself ~800, then drops shutter below safe handheld; produced a soft portrait at 1/20 @ 70mm). Blur is unfixable, noise is fixable; A-mode with the 3200 cap makes the right trade automatically.
- **Settings persist; ISO pays the bill.** The camera never forgets the last purchase: a stale f/9 cost ISO 5000 on a snapshot, a stale 1/1000 cost ISO 6400 on stationary sheep. Habit: when raising the camera, glance at the ISO it is being forced into. ISO in the thousands in daylight = a stale setting somewhere.

## Aperture by intent (not distance)

| f | When |
|---|---|
| 1.8-2.8 | One close subject, melted background. Effect vanishes on distant subjects |
| 4-5.6 | Default and landscapes; the lens's sweet spot, and far scenes are all-sharp anyway |
| 8 | Only when near foreground AND far background must both be sharp |
| 11 | Never; diffraction on a 1" sensor visibly costs sharpness |

Shutter matches motion in BOTH directions: fast enough to freeze what moves, no faster than the scene needs.

## Exposure compensation

Compensate for the **subject's own brightness**, not the weather: meters drag everything to middle gray, so white things need plus, dark things minus, bright sky in frame minus. Digital asymmetry: clipped highlights are gone forever, shadows recover. Quick map: overcast sky in frame −0.3 to −0.7; sky excluded 0 to +0.3; snow +1 to +2; backlit face +1 to +2 (or −1 to −2 for deliberate silhouette). Full table with sources: vault note `Eksponeringskompensasjon - Tommelfingerregler`.

## Zebra and histogram

- **Zebra 100, always on** (MENU → Custom → Zebra). Read stripes selectively: act on stripes over things needing texture (sky, white fabric, snow); ignore sun and speculars. Dial minus until stripes just release the important areas; that last click is maximum exposure without loss.
- **One-stop rule**: needing more than about −1 to clear the important zebras means the scene exceeds the sensor's window. Exposure compensation slides the captured window, it cannot widen it, so choose: expose for the subject and let the bright end blow, silhouette, recompose the bright area out, or change the light.
- **Histogram = walls, not shape.** Right wall climb = clipped highlights, left wall pile = crushed blacks, and the shape in between has no "correct" form. Enable via MENU → Custom → DISP Button, tick Histogram, cycle with DISP. Zebra shows WHERE (top end only); the histogram is the only live view of the left wall.
