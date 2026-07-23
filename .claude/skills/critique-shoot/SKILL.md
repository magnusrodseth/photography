---
name: critique-shoot
description: Review a whole shoot with an EXIF sweep plus a full visual pass, and deliver a root-cause critique of what the photographer has not yet understood. Use when the user asks to critique or review their photos, "what did I get wrong", or after importing a day's shoot.
---

# Critique Shoot

The goal is the **root misunderstanding**, not per-photo nitpicks. EXIF finds the patterns; eyes confirm them.

## Steps

1. **EXIF sweep** over every ARW in the shoot (install exiftool via brew if missing):
   ```bash
   exiftool -q -f -p '$FileName|$DateTimeOriginal|$ExposureProgram|$FNumber|$ExposureTime|$ISO|$FocalLengthIn35mmFormat|$ExposureCompensation|$MeteringMode|$WhiteBalance' *.ARW
   ```
2. **Hunt anomaly patterns** (each is a known failure mode, see rx100-settings):
   - ISO in the thousands in daylight → stale aperture/shutter from a previous scene
   - Exposure compensation 0.0 on every frame → the dial is not being used
   - Auto-mode share (Superior Auto) creeping up → camera making the wrong trade in dim light
   - Shutter below 1/focal-length → softness casualties
   - Focal lengths clumped at 24 and 70 → zooming with the ends, not the feet
   - f > 8 → paying diffraction for nothing
3. **Visual pass, exhaustive**: `sips -Z 1000` thumbnails into the session scratchpad, then view **every frame** in batches. Sampling is not reviewing; the completion criterion is all frames seen.
4. **Sharpness spot-check** the keeper candidates at full resolution before any verdict; thumbnails hide focus misses.
5. **Deliver the critique**:
   - Lead with the ONE root misunderstanding, evidenced by at least two frames cited by number
   - Secondary findings after, each with frame numbers
   - Name what already works (with frames), because a critique that only subtracts teaches nothing
   - End with the single habit for the next shoot

Cross-reference: settings doctrine in rx100-settings, editing follow-ups in rapidraw.
