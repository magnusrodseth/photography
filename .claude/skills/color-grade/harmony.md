# Colour harmony, with the angles pinned to a named space

## The trap: three wheels disagree

An angle on "the colour wheel" is meaningless until you say which wheel. Three are in play:

| Wheel | Primaries | Used by |
|---|---|---|
| **RYB** (Itten, the artist's wheel) | red 0, yellow 120, blue 240 | art school, colour-harmony teaching, **Adobe Color's harmony rules** |
| **HSV / HSL hue** (RGB-derived) | red 0, green 120, blue 240 | every hue slider in every editor, including RapidRAW |
| **OKLCH** (perceptual) | no primaries, opponent-axis angle | CSS `oklch()`, colour-difference work |

On the painter's wheel green sits opposite red. On the hue slider, 180 degrees from red is
**cyan**, and green is at 120. So "the complement of red" is green to a painter and cyan to
a slider. That is not rounding: **the two models disagree by up to 97 degrees.**

Adobe Color computes its harmonies on the RYB wheel and converts back, which is why a
palette pulled from it will not match "+180 on the hue slider".

### Naive "+180 on the hue slider" error, per base colour

Computed via the standard Gossett & Chen RYB conversion (IEEE InfoVis 2004).

| Base | Error of naive HSV+180 |
|---|---:|
| red | **-77.7** |
| red-orange | -16.8 |
| **orange** | **+1.2** |
| yellow-orange | +21.9 |
| yellow | **+86.2** |
| yellow-green | **+97.0** |
| green | +77.7 |
| blue-green | +16.8 |
| **blue** | **-1.2** |
| blue-violet | -21.9 |
| violet | -86.2 |
| red-violet | -97.0 |

**The orange/blue axis is the one place the two models agree**, to within 1.2 degrees. HSV
30 (orange) against HSV 211 (azure) is a true complement in both the painter's model and
the slider's. Every other axis disagrees badly, and yellow/violet is the worst case at 86.

This is the strongest available argument for **teal and orange**: it is the axis where
naive slider work and classical colour theory land in the same place, so it survives being
done carelessly. It also happens to be where skin already sits. (The convention is credited
to colourist Stefan Sonnenfeld on *Bad Boys II*, 2003, popularised by *Transformers*.)

## Scheme geometry, in HSV degrees

These are the numbers to use, because they are the space the sliders and `palette.ts` work
in. Offsets are applied on the artist's wheel and converted, so they match what a harmony
tool would give you.

| Scheme | Shape | HSV example from orange (30) |
|---|---|---|
| **Monochromatic** | one hue, vary luminance and chroma | 30 only |
| **Analogous** | base and its two neighbours | 12, 30, 48 |
| **Complementary** | base and its opposite | 30, 211 |
| **Split-complementary** | base and the two flanking its opposite | 30, 175, 250 |
| **Triadic** | three, evenly spaced | 30, 102, 326 |
| **Tetradic (rectangle)** | two complementary pairs | 30, 60, 211, 326 |
| **Square** | four, evenly spaced | 30, 73, 211, 350 |

`palette.ts` classifies a measured separation with these tolerances: monochromatic 0-15,
analogous 15-65, triadic 100-140, split-complementary 135-165, complementary 160-200. The
65-100 band has no classical name, and the script says so rather than inventing one.

**Tetradic offsets are not standardised.** The 0/60/180/240 rectangle is convention, not a
standard. Do not present it as one.

## Proportion, and why an equal split looks wrong

**60-30-10**: a dominant colour, a secondary, an accent. For a photograph read it as areas
of the frame. It is the same idea as Itten's **contrast of extension**, the one photographers
under-use: a small area of saturated colour against a large muted field beats two equal
areas every time.

Tetradic in particular needs a dominant. Equal amounts of four hues reads as an awkward mess.

## The luminance lie in HSL

Every colour below is nominally HSL L = 50%, "the same lightness":

| Colour | Oklab L | Rec.709 luminance |
|---|---:|---:|
| yellow | **0.968** | **0.928** |
| teal | 0.905 | 0.787 |
| green | 0.866 | 0.715 |
| orange | 0.731 | 0.366 |
| magenta | 0.702 | 0.285 |
| red | 0.628 | 0.213 |
| azure | 0.614 | 0.225 |
| blue | **0.452** | **0.072** |

Yellow at "50% lightness" carries **12.9x** the luminance of blue at the same nominal
lightness. Poynton's objection to HSV is exactly this: it computes lightness as `(R+G+B)/3`,
which "conflicts badly with the properties of colour vision".

**The practical failure**: rotate a hue slider at constant nominal lightness and the image
visibly brightens or darkens. Push a blue sky toward cyan and it lightens; push a yellow
field toward green and it darkens. The tool reports that only hue changed. It is lying.

So when a Colour Mixer hue move changes how bright an area reads, that is expected, and the
fix is the luminance slider in the same band, not undoing the hue move.

## Memory colours

Skin, sky and foliage. Viewers hold hard priors for these and detect deviation instantly.

### Skin is the only one that is well quantified

Skin from **all ethnicities clusters tightly in hue**. Melanin varies lightness and
saturation; the hue comes from haemoglobin and is near-constant. Darker skin plots *further
along the same line*, not at a different angle.

| Space | Value | Use |
|---|---|---|
| CIELAB hue angle | **~49 degrees** at D50 (Zeng & Luo), held across African, Caucasian and Oriental groups | the target |
| HSV | H 0-50, S 0.23-0.68 (Sobottka & Pitas) | masking, deliberately generous |
| Vectorscope | the skin tone line, **116 to 126 degrees** depending on vendor, 123 standard | live check |
| RapidRAW | the **Oranges** band, centre 25 | which slider touches it |

Failure directions, in order of how damning they are:

- **Toward green**: illness, corpse. No healthy skin goes there. The worst error.
- **Toward magenta**: sunburn, cooked.
- **Toward yellow**: jaundice.
- **Too saturated**: cartoon tan.
- **Too desaturated**: grey and lifeless, reads as broken colour management.

**Corollary for a teal-and-orange grade**: the cool push belongs in the shadows and the
background, **not** the midtones where faces live. Cooling the whole frame and warming skin
back is two grades fighting, and skin ends up desaturated.

### Sky and foliage

No comparably precise published centres exist. Heuristic only: sky drifting toward cyan, or
deep blues drifting toward purple, announces the edit at once. Treat as a direction to
avoid, not a measurement.

### Preferred is not accurate

Preferred reproductions are consistently brighter and more colourful than colorimetrically
accurate ones. A perfectly measured neutral render looks slightly dead. The often-quoted
"one unit of lightness, two units of chroma" figure is directionally supported but not
traceable to a named study; treat the direction as real and the numbers as approximate.

## Colour temperature in Kelvin

Standards anchors: **CIE A = 2856 K** (tungsten), **D50 = 5003 K**, **D65 = 6504 K**.

| Light | Kelvin |
|---|---:|
| Candle, sun at the horizon | 1850 |
| Domestic tungsten | 2700 |
| Studio tungsten | 3200 |
| Golden hour | 3000-4000, varies with sun elevation |
| Horizon daylight | 5000 |
| Midday daylight | 5500-6000 |
| Overcast | 6500 |
| Open shade | 7000-7500 |
| Blue hour | above 9000, highly variable |

**Two caveats.** Golden hour sources split between 3000-4000 K and 2500-3500 K because the
window spans a continuum; quote the range, not a number. Blue hour figures run from 9000 to
27000 K across sources measuring different things (ambient twilight versus a patch of clear
sky), so anyone quoting a single blue-hour value is over-claiming.

**Kelvin does not map to RapidRAW's Temperature slider.** That slider is a channel
multiplier, not a colour temperature (see `rapidraw-color.md`). Raising a white balance
number makes an image *warmer*, the opposite of the light getting cooler. Do not translate a
Kelvin figure from a tutorial into it.

## Colour contrast is not tonal contrast

- **Tonal contrast**: brightness difference. Survives conversion to greyscale.
- **Colour contrast**: hue difference, independent of brightness. Vanishes entirely in
  greyscale.

Two frames can share a histogram and have completely different colour contrast. So a frame
that reads flat may need **hue separation**, not a contrast curve.

**The diagnostic**: convert to greyscale. If the subject still reads, the tonal hierarchy is
sound and the problem is colour. If the subject vanishes, colour was doing a job that value
should have been doing, and no grade fixes that.

## Sourcing notes

Strongest: skin hue centre (Zeng & Luo), the RYB/RGB conversion (Gossett & Chen), Poynton on
HSV, CIE illuminants, Oklab (Ottosson). Weakest: saturation limits, which have **no**
standards-body figure at all and circulate only via content blogs. Sky and foliage centres
are heuristic. Tetradic offsets are convention.
