---
name: rapidraw
description: Operate and answer questions about RapidRAW, the RAW editor in this pipeline — its non-destructive sidecar model, UI map, editing recipes, and install quirks. Use for any RapidRAW question or how-to, when editing ARW files, when macOS calls the app "damaged", or when app behavior needs verifying against its source code.
---

# RapidRAW

Free AGPL RAW editor (Rust + GPU shaders), chosen as the developer for the RX100 III pipeline. It develops files; the Astro site owns catalog and export (`bun run import`).

## Ground truth

Answer behavior questions from the **source**, not from memory: local checkout at `~/dev/personal/RapidRAW` (UI in `src/components/`, engine in `src-tauri/src/`). If the checkout is missing, clone `https://github.com/CyberTimon/RapidRAW` and use the learn-codebase skill.

## The model

- **Non-destructive, no save button.** Every change auto-saves ~300 ms debounced into `<image>.rrdata` (JSON) next to the file. The ARW is never modified. Export is the only act that produces a file.
- ARW from the RX100 III (`DSC-RX100M3`) is fully supported: rawler ships a camera definition and a regression test for it, compiled into the app binary.
- **First-image test for any new decoder or version**: drag exposure hard up, then hard down. Real RAW pulls back highlight/shadow detail that was invisible; the embedded-JPEG fallback clips to flat white and muddy gray. Run it once, then trust the install.

## UI map

Right rail: Adjustments, Crop & Transform, Masks, Presets, Export, Metadata, AI.

- **Adjustments → Basic**: Tone Mapper (Basic | AgX; AgX rolls off bright skies more gently), EV Shift, Exposure, Contrast, Highlights, Shadows, Whites, Blacks. Then Curves.
- **Adjustments → Color**: Temperature (blue↔yellow) and Tint (green↔magenta) at the top; the Pipette neutralizes whatever you click (a cast-remover, not a warmth tool).
- **Masks**: Esc once drops the active mask's handles, Esc again exits the group. Exiting keeps the mask applied; only the delete action removes it.
- **Ratings** are written to the sidecar (see cull-shoot skill).

## Recipes

- **Overcast base** (saved as preset by the user, name like "Overskyet"): highlights −70, shadows +20, whites −10, blacks −5. Apply as starting point on any gray-sky frame, then fine-tune.
- Masks beat global sliders for skies (linear gradient from top, extra −0.5 EV and more highlight pull).
- Warmth: Temperature +5 to +10; white fabric should read cream and gray hair silver — hair going yellow means overshoot.
- Restraint is the house style: lowered white point, shadows lifted a little, saturation −5 to −10 with subject colors protected.

## Install and updates

Ad-hoc signed, so every update triggers macOS "RapidRAW is damaged". Nothing is damaged: verify the download's SHA-256 against the GitHub release, then `xattr -dr com.apple.quarantine /Applications/RapidRAW.app`. Expect to repeat this each release.

History and verification details: vault note `RapidRAW - Oppsett og ARW-verifisering` in `~/dev/personal/vault`.
