# RapidRAW's colour engine, as it actually behaves

Every number here is read out of the source, not out of the manual: UI in
`~/dev/personal/RapidRAW/src/components/adjustments/Color.tsx`, engine in
`src-tauri/src/shaders/shader.wgsl`, scaling in `src-tauri/src/image_processing.rs`.
Verified 29.07.2026 against `feat/sidecar-schema-v1` @ 45d03139. Re-read the shader if
behaviour ever contradicts this file: the source wins, and this file is then wrong.

## Engine order

The shader applies colour in exactly this order (`shader.wgsl` ~1616):

    white balance -> colour calibration -> colour mixer (HSL) -> colour grading

Edit in that order. Working backwards means every earlier move silently rewrites what a
later one was tuned against, and you re-tune the grade three times.

## The Colour Mixer bands are not where the swatches suggest

`shader.wgsl:186`, `HSL_RANGES`. Influence per band is a gaussian,
`exp(-1.5 * (dist / (width / 2))^2)`, normalised across all eight.

| Band | Centre | Width |
|---|---|---|
| Reds | 358 | 35 |
| Oranges | 25 | 45 |
| Yellows | 60 | 40 |
| Greens | 115 | 90 |
| Aquas | 180 | 60 |
| Blues | 225 | 60 |
| Purples | 280 | 55 |
| Magentas | 330 | 50 |

The swatch hue map in `Color.tsx:424` (reds 0, greens 120, blues 240, magentas 340) only
paints the slider track gradient. Target with the table above.

Three consequences that bite:

- Influences are **normalised**, so every coloured pixel is divided among all eight bands
  and nothing sits outside them. Adjacent band moves partly cancel: pushing Oranges and
  pulling Yellows on a hue at 42 degrees is two hands on the same pixel.
- **Green is enormous** (width 90) and **Red is narrow** (35). A green move is blunt; a red
  move is a scalpel.
- **Skin is Oranges**, centre 25 degrees. Anything you do to Oranges, you do to people.

## The Mixer is dead on neutrals

`shader.wgsl:631` returns the pixel untouched when R, G and B are within 0.001 of each
other, and `saturation_mask = smoothstep(0.05, 0.20, hsv.y)` means:

- saturation below **0.05**: no hue or saturation effect at all, at any slider value
- 0.05 to 0.20: partial
- above 0.20: full

Luminance is weighted by saturation too (`smoothstep(0, 1, hsv.y)`).

So a flat grey sky, fog, wet asphalt or a near-monochrome Nordic frame cannot be moved with
the Colour Mixer. Reaching for it there and getting nothing is not a broken install. Use
Colour Grading, or a Colour / Luminance mask, instead. `scripts/palette.ts` reports which
clusters fall below the floor precisely so this is decided before the slider is touched.

## Colour Grading zones are deliberately unequal

`shader.wgsl:688`. Per zone the shader adds
`(hsv_to_rgb(hue, 1, 1) - 0.5) * saturation * mask * strength`:

| Zone | Saturation strength | Luminance strength |
|---|---|---|
| Shadows | 0.30 | 0.5 |
| Midtones | 0.60 | 0.8 |
| Highlights | 0.80 | 1.0 |
| Global | 1.00 | 1.0 |

**The same wheel value reads far weaker in shadows than in highlights.** Matching a highlight
tint by eye takes roughly 2.7x the saturation on the shadow wheel. A split-tone set to
symmetrical numbers is not symmetrical on screen, and this is why a shadow tint that "does
nothing" is usually just under-pushed rather than wrong.

It is an **offset, not a multiply**: it lifts colour into black rather than scaling black by
it. That is what lets a shadow tint show at all, and also what makes an over-pushed shadow
wheel go milky instead of saturated.

## Balance and Blending move the crossovers

- `shadow_crossover = 0.1 + max(0, -balance) * 0.5`
- `highlight_crossover = 0.5 - max(0, balance) * 0.5`
- `feather = 0.2 * blending`

Balance is divided by 200, so UI +100 gives 0.5 and drags the highlight crossover from 0.5
down to 0.25, handing far more of the frame to the highlight wheel. Negative balance does
the same for shadows. Blending is divided by 100; the default 50 feathers 0.1 of luma
either side of a crossover.

Reach for Balance when the wheel is right but landing on the wrong parts of the frame. Reach
for Blending when the transition between graded zones is visible as a band.

## Vibrance protects skin, Saturation does not

`apply_creative_color` in the shader:

- **Vibrance** computes `skin_center = 25.0`, weights pixels fully within 10 degrees of it,
  falls to zero by 35 degrees, and multiplies the effect there by **0.6**. It also only acts
  on pixels that are not already saturated (`1 - smoothstep(0.4, 0.9, current_sat)`).
- **Saturation** is a flat `mix(luma, colour, 1 + sat)`. No protection of any kind.

So vibrance is the tool for lifting a flat frame, and saturation is for small negative
moves. Positive global saturation on a frame with a face in it drags the face first.

## Scaling, UI value to engine value

`image_processing.rs:1644`, `SCALES`.

| Control | UI range | Engine |
|---|---|---|
| Mixer hue | -100..100 | x0.3, then x2 in shader, so max +/-60 degrees of rotation |
| Mixer saturation | -100..100 | /100, a 0..2 multiplier |
| Mixer luminance | -100..100 | /100 |
| Grading saturation | 0..100 | /500 |
| Grading luminance | -100..100 | /500 |
| Grading blending | 0..100 | /100 |
| Grading balance | -100..100 | /200 |
| Temperature | -100..100 | /25 |
| Tint | -100..100 | /100 |
| Calibration hue | -100..100 | /400 |
| Calibration saturation | -100..100 | /120 |

Temperature is **not** Kelvin. It is a channel multiplier:
`R x (1 + 0.2t)`, `G x (1 + 0.05t)`, `B x (1 - 0.2t)` after the /25. Do not translate a
Kelvin figure from a tutorial into this slider.

## The white balance pipette works on this machine

`Color.tsx:479` sets `disabled={isWgpuEnabled}`, where
`isWgpuEnabled = appSettings?.useWgpuRenderer !== false` (`Color.tsx:408`). So the pipette is
disabled only when the WGPU renderer is on.

`SettingsPanel.tsx:541` defaults `useWgpuRenderer` to true everywhere except Linux and
Android, but **the shipped default is not what is on this machine**. Magnus's
`~/Library/Application Support/io.github.CyberTimon.RapidRAW/settings.json` carries
`"useWgpuRenderer": false` (confirmed 29.07.2026), so `isWgpuEnabled` is false, `disabled` is
false, and **the eyedropper is live**.

Use it: set white balance by clicking a neutral, before touching Temperature and Tint. Fall
back to the sliders only on frames with no neutral to click.

The lesson this file got wrong once: a settings-dependent control is not a fact about the
app. Read the settings file before claiming a control is unavailable, rather than quoting the
default.

## Curves are per channel

`Curves.tsx:50`: both parametric and point curves exist for **luma, red, green and blue**.
Per-channel curves are the precise tool for a classic split tone (lift the blue channel's
black point, pull its white point down) when the grading wheels are too coarse.

## Masks that matter for colour

`Masks.tsx:20`: `ai-sky`, `ai-subject`, `ai-foreground`, `ai-depth`, `linear`, `radial`,
`brush`, `flow`, **`color`**, **`luminance`**, `quick-eraser`, `clone`, `heal`.
Sub-masks combine additive, subtractive or **intersect**.

- **Colour mask**: the tool for an off-palette intruder, a single bin or jacket that fights
  the frame.
- **Luminance mask**: the tool for a zone the grading crossovers will not isolate cleanly.
- **AI Sky**: the honest answer for a grey sky the Mixer cannot reach.
