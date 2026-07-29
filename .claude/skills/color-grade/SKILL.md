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
uncorrected cast is two casts fighting. The pipette is greyed out on macOS by default; see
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
