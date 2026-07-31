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
  - **The two exposure sliders are crossed in the sidecar.** The slider labelled **EV Shift** writes the `exposure` key (`Basic.tsx:187`), and the slider labelled **Exposure** writes the `brightness` key (`Basic.tsx:205`). Reading a `.rrdata` and assuming `exposure` is the Exposure slider gets it backwards every time.
- **Adjustments → Color**: Temperature (blue↔yellow) and Tint (green↔magenta) at the top, then Presence, Colour Grading wheels, Colour Mixer and Calibration. **The Pipette works on this machine**: use it first on any frame with a neutral to click. It neutralizes whatever you click (a cast-remover, not a warmth tool). It is gated on the WGPU renderer (`Color.tsx:479`, `disabled={isWgpuEnabled}`), and Magnus has `useWgpuRenderer: false` in `~/Library/Application Support/io.github.CyberTimon.RapidRAW/settings.json`, so the gate is open. Do not repeat the shipped-default claim that it is greyed out; read the settings file if in doubt. Anything deeper about colour belongs to the **color-grade skill**, which carries the engine's band table, zone strengths and scaling.
- **Masks**: Esc once drops the active mask's handles, Esc again exits the group. Exiting keeps the mask applied; only the delete action removes it.
- **Ratings** are written to the sidecar (see cull-shoot skill).

## Recipes

- **Overcast base**, saved as the user preset **"Overcast"** (created 24.07.2026; preset names are in English): highlights −70, shadows +20, whites −10, blacks −5. Apply as starting point on any gray-sky frame, then fine-tune.

## Presets store

- Location: `~/Library/Application Support/io.github.CyberTimon.RapidRAW/presets/presets.json`, a JSON array of `{"preset": {id, name, adjustments, presetType}}` and `{"folder": {id, name, children}}` entries.
- `adjustments` is partial by design: a preset stores only the keys it changes and is applied as a shallow merge over the current adjustments (`PresetsPanel.tsx` spread). `presetType: "tool"` = partial; `"style"` captures every copyable key.
- **Never edit presets.json while the app runs**: the frontend loads it once at startup and rewrites the whole file from memory on any preset mutation (500 ms debounced), clobbering external edits. Quit the app, edit, relaunch.
- Downloaded community presets land in a folder literally named "Community" pinned to the top; user presets append to the root list below it.
- Masks beat global sliders for skies (linear gradient from top, extra −0.5 EV and more highlight pull).
- Warmth: Temperature +5 to +10; white fabric should read cream and gray hair silver — hair going yellow means overshoot.
- Restraint is the house style: lowered white point, shadows lifted a little, saturation −5 to −10 with subject colors protected.

## Per-image edit tutorials

When walking Magnus through developing frames, one block per frame, structured, never prose paragraphs (his explicit ask, 24.07.2026):

- **Story**: one line, why the frame survived the cull; every step must serve it
- **Move**: the single structural edit (crop, commit-to-dark, monochrome), or "none"
- **Steps**: numbered, in strict order crop/straighten → white balance (pipette) → tone (preset/tone mapper, sliders with starting values) → masks → color/HSL → noise reduction
- **Watch**: the one thing to verify before moving on (clipping, halos, cream-tinted fur)

Name controls exactly as the UI names them and always give a concrete starting value.

## Install and updates

Ad-hoc signed, so every update triggers macOS "RapidRAW is damaged". Nothing is damaged: verify the download's SHA-256 against the GitHub release, then `xattr -dr com.apple.quarantine /Applications/RapidRAW.app`. Expect to repeat this each release.

History and verification details: vault note `RapidRAW - Oppsett og ARW-verifisering` in `~/dev/personal/vault`.
