---
name: color-grade
description: Read a photograph's real colour palette, name the harmony it already carries, and grade it in RapidRAW. Use for any colour question: picking a palette, complementary or analogous or triadic, split toning, teal and orange, which HSL band to move, why a grade looks muddy or overcooked, or how to make a frame's colours work together.
---

# Colour Grade

Grading is **enhancement, not rescue**. Every source behind this skill lands there
independently: if the light and the colour separation were not there at the shutter, no
wheel invents them. What grading does is find the palette the frame already has and commit
to it.

## The order

RapidRAW's shader applies colour as **white balance → calibration → colour mixer → colour
grading**. Work in that order or every later move rewrites what an earlier one was tuned
against. Engine details, band tables and scaling: **`rapidraw-color.md`**.

### 1. Name the feeling first

Before a slider moves, answer *how should this frame feel*, anchored on **what you remember
the light doing**, not on what looks good this minute. A grade with no target is why five
rounds produce five different images and none of them land.

### 2. Measure the palette, do not eyeball it

```bash
bun .claude/skills/color-grade/scripts/palette.ts <image...>
```

Per cluster it reports share of frame, hex, hue angle, **which Colour Mixer band owns it**,
and whether the Mixer can reach it at all. Then it names the dominant hue, its widest
counterpoint, and the harmony between them.

Squinting is free and tells you what dominates compositionally. It cannot tell you a cluster
sits at saturation 0.04 and is therefore **immune to the Colour Mixer at any slider value**.
That is where most wasted grading time goes.

**Two scripts, two different questions. Do not substitute one for the other.**

```bash
bun .claude/skills/color-grade/scripts/palette.ts <image...>   # what is the palette?
bun .claude/skills/color-grade/scripts/bands.ts   <image...>   # what can I actually move?
```

`palette.ts` clusters, and is the tool for **harmony**: dominant hue, counterpoint, the
relationship between them. `bands.ts` counts pixels with no clustering and no share
threshold, and is the tool for **reach**: per band, what fraction of the frame is above the
shader's full-reach threshold, what fraction is partial, and the mean saturation of the
reachable pixels (so you know whether a push will clip before you make it). It also flags
**surgical** bands, small enough to push hard without disturbing anything else.

**`palette.ts`'s "below the mixer floor" percentage is a statistic about cluster averages,
not about pixels, and on textured frames it is badly wrong.** A cluster spanning saturated
green pads and dark blue water averages to a desaturated grey and is reported dead, while
every pixel in it is reachable. Worked example, DSC01777 (29.07.2026): `palette.ts` reported
**83% below the floor**, which produced a flatly wrong instruction not to open the Colour
Mixer at all. `bands.ts` on the same frame reports **18.3%** below the floor, with Blues at
12.6% and Yellows at 8.1% fully reachable. The Mixer was the right tool all along.

**Rule: quote reach from `bands.ts`, harmony from `palette.ts`.** Never quote a dead-share
figure from `palette.ts` as a reason not to touch a slider.

**Whole-frame clustering under-reports any colour that is spatially localized.** The script
clusters over the entire frame, so a strongly saturated object of moderate area gets averaged
with the neutrals around it and comes back looking unreachable. Before concluding that
something cannot be gripped by the Mixer, **crop the region and measure it on its own**:

```bash
magick <img> -auto-orient -crop WxH+X+Y +repage /tmp/region.jpg
bun .claude/skills/color-grade/scripts/palette.ts /tmp/region.jpg
```

Worked example, DSC01710 (29.07.2026): whole-frame reported the red building at 354° and
saturation **0.09**, i.e. partial reach, which led to a wrongly prescribed luminance mask to
"lift it over the threshold first". Cropped and measured alone it is `#8d4f53` at 356° and
saturation **0.44**, full reach, needing no mask at all. The same pass surfaced orange window
frames at 18° / 0.40 that the whole-frame readout never showed.

Rule of thumb: whole-frame for the harmony and the dominant field, **regional for anything you
intend to actually move**.

### 3. Lean into the scheme the frame already has

Most frames arrive as one of three. Amplify, do not invent.

- **Monochromatic**, one hue across several luminances. What blue hour, overcast fjord light
  and low winter sun hand you by default. Hardest to ruin, and the one that suits Sunnmøre.
- **Analogous**, neighbours on the wheel. Sunsets, forest, water.
- **Complementary**, opposed hues, the only one that buys real **colour contrast**.

Exact angles, and the wheel trap that makes "opposite" ambiguous, live in **`harmony.md`**.
Read it before quoting any angle: the painter's wheel and the hue slider disagree by up to
97 degrees, so an uncited "complementary" is a coin flip.

### 4. Set white balance, then tone, then colour

**White balance to neutral first**, then deviate on purpose. Creative colour laid over an
uncorrected cast is two casts fighting. **The pipette works on this machine** (WGPU is off in
settings), so click a neutral rather than guessing on Temperature and Tint; see
`rapidraw-color.md`.

**Tone before colour, for a mechanical reason.** The black and white points gate what any
tint can reach. If a grade refuses to show up in the extremes, the fix is a **luminance
move**, not more saturation.

### 5. Mixer edits what is there, wheels add what is not

This is the whole distinction, and it is verified in RapidRAW's own shader order, not just
claimed by a tutorial: grading runs **after** the mixer, so the mixer cannot remove colour
the grading wheels put in.

- **Colour Mixer** to separate, mute or shift hues **already present**. Dead on neutrals.
- **Colour Grading wheels** to put colour into a tonal range that has none.

**Oppose the zones.** Cool shadows against warm highlights is the move; one tinted zone
alone reads as a cast. **Leaving a zone neutral is itself an opposition**, and it costs one
move instead of two.

**But check which side the frame already supplies, before deciding which zone to tint.** The
neutral-zone shortcut only works when the untinted zone carries the opposing hue on its own.
Run `palette.ts` and read the hue of the cluster that owns the zone you are about to tint: if
it already sits near the hue you are adding, you are not opposing anything, you are deepening
a cast, and it will look fake at any value. Tint the *other* zone instead and let the frame's
own colour be the counterweight.

Worked example, DSC01695 (29.07.2026): a blue-dominant harbour frame whose shadow cluster
measured 246° and whose near-blacks measured 345°, i.e. faintly warm. Shadows wheel at hue
220, saturation 28 read as an obvious blue cast and went milky, because the shadow tint is an
offset added into black (see `rapidraw-color.md`). The correct move was the mirror image:
shadows left at 0, Highlights at hue 40, saturation 10. Note the values are not symmetrical,
because the zone strengths are not either (0.30 against 0.80).

Then **Blending, then Balance**, always after the colours exist. Blending sets how abruptly
zones hand over; Balance sets which end wins.

### 6. Deal with the intruder

An off-palette colour is not automatically a problem. The test is **dominance, not purity**:
a warm face in an otherwise blue frame is fine while blue clearly rules.

When one genuinely fights, **shift it toward the palette rather than deleting it**. One hue
slider often does it. When it will not, use a **Colour mask** (or Luminance, or AI Sky) and
grade inside the mask.

### 7. Verify

- **Snapshot variants and compare side by side.** Never judge a single grade in isolation.
- **Walk away 30 to 60 minutes.** Colour fatigue is real and is the only rule Dalton states
  as an absolute: your eyes adapt, and a grade that looked dialled in reads funky after a
  gap. Expect five or six rounds.
- **Check the memory colours**: skin, sky, foliage. Viewers hold hard priors for these and
  spot deviation instantly.
- **Judge on a neutral surround.** A tinted background makes the eye manufacture its
  complement over the photograph. This is why the site's tokens are chroma 0.

## Restraint

The house style, and where each rule comes from.

- **Shadows down, never up.** Three sources converge here.
- **Vibrance, not Saturation.** The engine's vibrance actively protects skin (hue 25, damped
  to 0.6) and spares already-saturated pixels. Saturation has no protection at all and drags
  faces first. Use saturation for small negative moves.
- **Garish after a contrast push? Fix the contrast.** Darkening a colour saturates it, so
  contrast raises apparent saturation. The saturation slider was never the problem.
- **The shadow wheel needs roughly 2.7x the highlight value** to read equally: the engine
  weights shadow saturation at 0.30 against highlights at 0.80. Symmetrical numbers are not
  a symmetrical grade.
- **Never move skin's hue.** Melanin varies lightness and chroma; the underlying hue comes
  from haemoglobin and is near-constant across every skin group. Lightness and chroma are
  yours to move; hue is what looks wrong.
- **Treat tutorial values as upper bounds.** Demonstrators push harder than they ship, and
  say so.
- **Prefer selective to global.** Selective desaturation with a few colours kept bold is the
  durable principle; global saturation is the amateur tell.

Once a pairing works repeatedly, **bake it into a RapidRAW preset** rather than rebuilding
it per frame (the presets store is documented in the `rapidraw` skill).

## Sources

Four transcribed videos with verified frames, in the vault:

- `Learning/The Ultimate Guide to Color Theory - Pat Kay` (four axes, harmony groups, the
  one-colour-a-week drill)
- `Learning/Color Theory that Photographers Need to Know - Sean Dalton` (anatomy of colour,
  reading an existing palette, theory-to-slider table)
- `Learning/The Trick to Perfect Color Grades in Lightroom - Sean Dalton` (the ordered
  grading process, Blending and Balance, the verification procedure)
- `Learning/The Power of Simple Color Grading - Andrew` (minimal grades, split-toning with
  temperature instead of wheels, colour contrast as a shooting decision)
