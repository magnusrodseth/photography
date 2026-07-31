/**
 * Reports how much of a frame each Colour Mixer band can actually reach.
 *
 * `palette.ts` answers "what is this frame's palette", by clustering. That
 * question and this one are different, and the difference has bitten twice:
 * clustering averages a localised colour together with whatever surrounds it,
 * so a deer against a meadow, or a red building among grey stairs, comes back
 * looking desaturated and unreachable when the object itself is neither.
 *
 * This counts pixels instead. No clustering, no averaging, no share threshold:
 * every pixel is assigned to the band that owns its hue and bucketed by whether
 * the shader's saturation mask lets a slider touch it. That makes it the right
 * instrument for the question you ask just before moving a slider: "if I push
 * Oranges, how much of this frame moves, and how saturated is it already?"
 *
 * Usage:
 *   bun .claude/skills/color-grade/scripts/bands.ts <image...> [--json]
 *
 * Pair it with a crop when you care about one object:
 *   magick <img> -auto-orient -crop WxH+X+Y +repage /tmp/region.jpg
 */

import sharp from "sharp";

// --------------------------------------------------------------- engine truth

// Centre and width of each Colour Mixer band, lifted from RapidRAW's
// shader.wgsl (HSL_RANGES). Kept byte-identical to palette.ts on purpose: two
// scripts disagreeing about where Oranges ends would be worse than neither.
const MIXER_BANDS = [
  { name: "Reds", center: 358, width: 35 },
  { name: "Oranges", center: 25, width: 45 },
  { name: "Yellows", center: 60, width: 40 },
  { name: "Greens", center: 115, width: 90 },
  { name: "Aquas", center: 180, width: 60 },
  { name: "Blues", center: 225, width: 60 },
  { name: "Purples", center: 280, width: 55 },
  { name: "Magentas", center: 330, width: 50 },
] as const;

// shader.wgsl: saturation_mask = smoothstep(0.05, 0.20, hsv.y).
const MIXER_DEAD_BELOW = 0.05;
const MIXER_WEAK_BELOW = 0.2;

// Mixer saturation is a 0..2 multiplier (UI/100 + 1). Past roughly this point a
// push clips the band to poster colour, so the report says so rather than
// leaving you to discover it on the tower in DSC01706.
const CROWDED_SATURATION = 0.55;

// Below this share a band is a speck. Printing it invites grading a rounding
// error.
const REPORTABLE_SHARE = 0.003;

type BandCoverage = {
  band: string;
  full: number;
  partial: number;
  meanSaturationOfFull: number;
};

type Coverage = {
  pixels: number;
  belowFloor: number;
  bands: BandCoverage[];
};

// ------------------------------------------------------------------- colour

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }

  return [(hue + 360) % 360, max === 0 ? 0 : delta / max, max / 255];
}

function hueDistance(a: number, b: number): number {
  const raw = Math.abs(a - b);
  return Math.min(raw, 360 - raw);
}

/** The band whose gaussian carries the most weight on this hue. */
function owningBand(hue: number): string {
  // Annotated, not inferred: `as const` narrows MIXER_BANDS[0].name to "Reds",
  // which then rejects every other band name on assignment.
  let best: string = MIXER_BANDS[0].name;
  let bestWeight = -Infinity;

  for (const { name, center, width } of MIXER_BANDS) {
    const falloff = hueDistance(hue, center) / (width * 0.5);
    const weight = Math.exp(-1.5 * falloff * falloff);
    if (weight > bestWeight) {
      bestWeight = weight;
      best = name;
    }
  }

  return best;
}

// -------------------------------------------------------------------- measure

async function measure(path: string): Promise<Coverage> {
  // 512px long edge, not palette.ts's 128: this is a proportion estimate, and a
  // small bright object needs enough pixels to register as more than noise.
  const { data, info } = await sharp(path)
    .resize(512, 512, { fit: "inside" })
    .flatten({ background: "#000000" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const tally = new Map<string, { full: number; partial: number; satSum: number }>();
  for (const { name } of MIXER_BANDS) tally.set(name, { full: 0, partial: 0, satSum: 0 });

  let pixels = 0;
  let belowFloor = 0;

  for (let i = 0; i < data.length; i += info.channels) {
    pixels += 1;
    const [hue, saturation] = rgbToHsv(data[i], data[i + 1], data[i + 2]);

    if (saturation < MIXER_DEAD_BELOW) {
      belowFloor += 1;
      continue;
    }

    const entry = tally.get(owningBand(hue));
    if (entry === undefined) continue;

    if (saturation < MIXER_WEAK_BELOW) {
      entry.partial += 1;
    } else {
      entry.full += 1;
      entry.satSum += saturation;
    }
  }

  const bands = MIXER_BANDS.map(({ name }) => {
    const entry = tally.get(name) ?? { full: 0, partial: 0, satSum: 0 };
    return {
      band: name,
      full: entry.full / pixels,
      partial: entry.partial / pixels,
      meanSaturationOfFull: entry.full === 0 ? 0 : entry.satSum / entry.full,
    };
  });

  return { pixels, belowFloor: belowFloor / pixels, bands };
}

// --------------------------------------------------------------------- report

function render(path: string, coverage: Coverage): string {
  const lines: string[] = ["", path];
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

  lines.push("");
  lines.push(`  ${"band".padEnd(10)}${"full".padStart(8)}${"partial".padStart(10)}${"mean sat".padStart(11)}   note`);
  lines.push(`  ${"----".padEnd(10)}${"----".padStart(8)}${"-------".padStart(10)}${"--------".padStart(11)}   ----`);

  // Canonical band order, matching the swatch order in the Colour panel, so the
  // report reads in the same sequence as the UI you are about to touch.
  const shown = coverage.bands.filter((b) => b.full >= REPORTABLE_SHARE || b.partial >= REPORTABLE_SHARE);

  for (const b of shown) {
    const note =
      b.full < REPORTABLE_SHARE
        ? "partial reach only"
        : b.meanSaturationOfFull >= CROWDED_SATURATION
          ? "already saturated, push gently"
          : "";
    lines.push(
      `  ${b.band.padEnd(10)}${pct(b.full).padStart(8)}${pct(b.partial).padStart(10)}` +
        `${(b.meanSaturationOfFull === 0 ? "-" : b.meanSaturationOfFull.toFixed(2)).padStart(11)}   ${note}`,
    );
  }

  if (shown.length === 0) lines.push("  (no band holds a reportable share)");

  lines.push("");
  lines.push(`  Below the mixer's floor (sat < ${MIXER_DEAD_BELOW}): ${pct(coverage.belowFloor)}`);

  if (coverage.belowFloor > 0.5) {
    lines.push("  Most of this frame is unreachable by the Colour Mixer at any slider value.");
    lines.push("  Grade it with the Colour Grading wheels, a Colour mask, or tone.");
  }

  const dominant = [...coverage.bands].sort((a, b) => b.full - a.full)[0];
  if (dominant !== undefined && dominant.full >= 0.02) {
    lines.push(
      `  Largest reachable band: ${dominant.band} at ${pct(dominant.full)} of frame, ` +
        `mean saturation ${dominant.meanSaturationOfFull.toFixed(2)}.`,
    );
  }

  // The surgical case is worth naming: a band small enough that moving it
  // cannot disturb the rest of the frame is the cheapest grade available.
  const surgical = coverage.bands.filter((b) => b.full > 0.005 && b.full < 0.06);
  if (surgical.length > 0) {
    lines.push(
      `  Surgical: ${surgical.map((b) => `${b.band} ${pct(b.full)}`).join(", ")}. ` +
        `Small enough to push hard without touching the rest of the frame.`,
    );
  }

  return lines.join("\n");
}

// ----------------------------------------------------------------------- main

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const paths = args.filter((a) => !a.startsWith("--"));

if (paths.length === 0) {
  console.error("usage: bun bands.ts <image...> [--json]");
  process.exit(1);
}

const results: Record<string, Coverage> = {};

for (const path of paths) {
  try {
    const coverage = await measure(path);
    if (asJson) results[path] = coverage;
    else console.log(render(path, coverage));
  } catch (error) {
    console.error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

if (asJson) console.log(JSON.stringify(results, null, 2));
