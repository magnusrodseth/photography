/**
 * Reads a photograph's actual palette and reports it in RapidRAW's own terms.
 *
 * Eyes are unreliable about colour: a surround, a monitor and an adapted retina
 * all lie. This measures instead. Clustering runs in OKLab, so "close" means
 * close to a human, not close in RGB, and the seeding is fixed so the same
 * frame reports the same palette every run.
 *
 * Usage:
 *   bun .claude/skills/color-grade/scripts/palette.ts <image...> [--clusters 5] [--json]
 */

import sharp from "sharp";

// --------------------------------------------------------------- engine truth

// Centre and width of each Colour Mixer band, lifted from RapidRAW's
// shader.wgsl (HSL_RANGES). The swatch positions in the UI are cosmetic; these
// are the hues the engine actually weights, so a report keyed to anything else
// would send you to the wrong slider.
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

// shader.wgsl: saturation_mask = smoothstep(0.05, 0.20, hsv.y). Below the floor
// the Colour Mixer is a no-op no matter how far the slider travels.
const MIXER_DEAD_BELOW = 0.05;
const MIXER_WEAK_BELOW = 0.2;

// A hue under this share of the frame is a speck, and letting it define the
// palette produces confident nonsense about a red pinprick in a grey harbour.
const SIGNIFICANT_SHARE = 0.05;

type Cluster = {
  hex: string;
  share: number;
  rgb: [number, number, number];
  hue: number;
  saturation: number;
  value: number;
  band: string;
  bandInfluence: number;
  reach: "dead" | "weak" | "full";
  temperature: "warm" | "cool" | "neutral";
};

// ------------------------------------------------------------------- colour

type Lab = [number, number, number];

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Ottosson's OKLab. Euclidean distance here tracks perceived difference. */
function rgbToOklab(r: number, g: number, b: number): Lab {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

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

function toHex(r: number, g: number, b: number): string {
  const pair = (channel: number) => Math.round(channel).toString(16).padStart(2, "0");
  return `#${pair(r)}${pair(g)}${pair(b)}`;
}

function hueDistance(a: number, b: number): number {
  const raw = Math.abs(a - b);
  return Math.min(raw, 360 - raw);
}

// --------------------------------------------------------------------- bands

function classifyBand(hue: number): { band: string; influence: number } {
  // The same gaussian the shader uses, so the reported influence is the weight
  // your slider move will actually carry on that pixel.
  const weights = MIXER_BANDS.map(({ name, center, width }) => {
    const falloff = hueDistance(hue, center) / (width * 0.5);
    return { name, weight: Math.exp(-1.5 * falloff * falloff) };
  });

  const total = weights.reduce((sum, w) => sum + w.weight, 0);
  const best = weights.reduce((a, b) => (b.weight > a.weight ? b : a));

  return { band: best.name, influence: total === 0 ? 0 : best.weight / total };
}

function classifyReach(saturation: number): Cluster["reach"] {
  if (saturation < MIXER_DEAD_BELOW) return "dead";
  if (saturation < MIXER_WEAK_BELOW) return "weak";
  return "full";
}

function classifyTemperature(hue: number, saturation: number): Cluster["temperature"] {
  if (saturation < MIXER_DEAD_BELOW) return "neutral";
  // Split on the yellow-green boundary and its opposite: the conventional
  // warm/cool axis, not a perceptual claim.
  return hue >= 75 && hue < 255 ? "cool" : "warm";
}

// ------------------------------------------------------------------- k-means

/** Fixed-seed PRNG: a skill that reports a different palette each run is useless. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function kmeans(points: Lab[], k: number): { centroid: Lab; members: number[] }[] {
  const random = makeRandom(0x5eed);

  // k-means++ seeding, so a small cluster of vivid colour is not swallowed by
  // whatever the first random pick happened to be.
  const centroids: Lab[] = [points[Math.floor(random() * points.length)]];
  while (centroids.length < k) {
    const distances = points.map((p) =>
      Math.min(...centroids.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2)),
    );
    const total = distances.reduce((sum, d) => sum + d, 0);
    if (total === 0) break;

    let target = random() * total;
    let index = 0;
    while (index < distances.length - 1 && target > distances[index]) {
      target -= distances[index];
      index += 1;
    }
    centroids.push(points[index]);
  }

  let assignment = new Array<number>(points.length).fill(0);

  for (let iteration = 0; iteration < 40; iteration += 1) {
    let moved = false;

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      let bestIndex = 0;
      let bestDistance = Infinity;

      for (let c = 0; c < centroids.length; c += 1) {
        const centroid = centroids[c];
        const distance =
          (p[0] - centroid[0]) ** 2 + (p[1] - centroid[1]) ** 2 + (p[2] - centroid[2]) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = c;
        }
      }

      if (assignment[i] !== bestIndex) {
        assignment[i] = bestIndex;
        moved = true;
      }
    }

    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < points.length; i += 1) {
      const bucket = sums[assignment[i]];
      bucket[0] += points[i][0];
      bucket[1] += points[i][1];
      bucket[2] += points[i][2];
      bucket[3] += 1;
    }

    for (let c = 0; c < centroids.length; c += 1) {
      if (sums[c][3] === 0) continue;
      centroids[c] = [sums[c][0] / sums[c][3], sums[c][1] / sums[c][3], sums[c][2] / sums[c][3]];
    }

    if (!moved) break;
  }

  return centroids.map((centroid, c) => ({
    centroid,
    members: assignment.reduce<number[]>((acc, a, i) => (a === c ? (acc.push(i), acc) : acc), []),
  }));
}

// ------------------------------------------------------------------ harmony

const HARMONIES = [
  { name: "monochromatic", angle: 0, tolerance: 15 },
  { name: "analogous", angle: 40, tolerance: 25 },
  { name: "triadic", angle: 120, tolerance: 20 },
  { name: "split-complementary", angle: 150, tolerance: 15 },
  { name: "complementary", angle: 180, tolerance: 20 },
] as const;

function nameHarmony(separation: number): string {
  const hit = HARMONIES.find((h) => Math.abs(separation - h.angle) <= h.tolerance);
  return hit ? hit.name : "no named relationship";
}

// --------------------------------------------------------------------- report

async function analyse(path: string, k: number): Promise<Cluster[]> {
  // 128px long edge: enough pixels for stable clusters, few enough that k-means
  // finishes instantly. Alpha flattened onto black so transparency cannot
  // invent a colour that is not in the photograph.
  const { data, info } = await sharp(path)
    .resize(128, 128, { fit: "inside" })
    .flatten({ background: "#000000" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgb: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += info.channels) {
    rgb.push([data[i], data[i + 1], data[i + 2]]);
  }

  const lab = rgb.map(([r, g, b]) => rgbToOklab(r, g, b));
  const clusters = kmeans(lab, Math.min(k, rgb.length));

  return clusters
    .filter((c) => c.members.length > 0)
    .map((cluster) => {
      // Average the source pixels rather than inverting the centroid: the hex
      // must be a colour that is genuinely in the frame.
      const mean = cluster.members.reduce(
        (acc, i) => [acc[0] + rgb[i][0], acc[1] + rgb[i][1], acc[2] + rgb[i][2]],
        [0, 0, 0],
      );
      const count = cluster.members.length;
      const r = mean[0] / count;
      const g = mean[1] / count;
      const b = mean[2] / count;

      const [hue, saturation, value] = rgbToHsv(r, g, b);
      const { band, influence } = classifyBand(hue);

      return {
        hex: toHex(r, g, b),
        share: count / rgb.length,
        rgb: [Math.round(r), Math.round(g), Math.round(b)] as [number, number, number],
        hue,
        saturation,
        value,
        band,
        bandInfluence: influence,
        reach: classifyReach(saturation),
        temperature: classifyTemperature(hue, saturation),
      };
    })
    .sort((a, b) => b.share - a.share);
}

function render(path: string, clusters: Cluster[]): string {
  const lines: string[] = [`\n${path}`];

  lines.push("");
  lines.push("  share  hex      hue   sat   RapidRAW band        mixer reach");
  lines.push("  -----  -------  ----  ----  -------------------  -----------");

  for (const c of clusters) {
    lines.push(
      [
        `  ${(c.share * 100).toFixed(1).padStart(4)}%`,
        c.hex.padEnd(7),
        `${c.hue.toFixed(0).padStart(3)}°`,
        c.saturation.toFixed(2).padStart(4),
        `${c.band} (${(c.bandInfluence * 100).toFixed(0)}%)`.padEnd(19),
        c.reach === "dead"
          ? "none: neutral"
          : c.reach === "weak"
            ? "partial"
            : `full, ${c.temperature}`,
      ].join("  "),
    );
  }

  // Only genuinely chromatic clusters get to define the harmony. A cluster at
  // saturation 0.08 is a faint cast, not a colour, and letting one stand as a
  // "counterpoint" reports a confident split-complementary on what is really a
  // one-hue frame sitting on a neutral mass.
  const chromatic = clusters.filter((c) => c.reach === "full" && c.share >= SIGNIFICANT_SHARE);
  const faint = clusters.filter((c) => c.reach === "weak" && c.share >= SIGNIFICANT_SHARE);

  lines.push("");
  if (chromatic.length === 0) {
    lines.push("  Palette: no hue clears the mixer's floor at a meaningful area.");
    lines.push("  This frame is carried by tone. Build colour with the Grading wheels, not the Mixer.");
  } else {
    const dominant = chromatic[0];
    const counterpoint = chromatic
      .slice(1)
      .reduce<Cluster | null>(
        (best, c) =>
          best === null || hueDistance(dominant.hue, c.hue) > hueDistance(dominant.hue, best.hue)
            ? c
            : best,
        null,
      );

    lines.push(
      `  Dominant ${dominant.band.toLowerCase()} at ${dominant.hue.toFixed(0)}°, ` +
        `${(dominant.share * 100).toFixed(0)}% of frame.`,
    );

    if (counterpoint === null) {
      lines.push("  No second hue clears the saturation floor: single-hue frame.");
      for (const f of faint) {
        lines.push(
          `  Faint ${f.band.toLowerCase()} cast at ${f.hue.toFixed(0)}°, ` +
            `saturation ${f.saturation.toFixed(2)}, ${(f.share * 100).toFixed(0)}% of frame. ` +
            `Too weak for the Mixer to grip.`,
        );
      }
    } else {
      const separation = hueDistance(dominant.hue, counterpoint.hue);
      lines.push(
        `  Widest counterpoint ${counterpoint.band.toLowerCase()} at ${counterpoint.hue.toFixed(0)}°, ` +
          `${(counterpoint.share * 100).toFixed(0)}% of frame.`,
      );
      lines.push(`  Separation ${separation.toFixed(0)}°: ${nameHarmony(separation)}.`);
    }
  }

  const neutral = clusters.filter((c) => c.reach === "dead").reduce((sum, c) => sum + c.share, 0);
  if (neutral > 0.15) {
    lines.push(
      `  ${(neutral * 100).toFixed(0)}% of the frame is below the mixer's saturation floor.`,
    );
  }

  return lines.join("\n");
}

// ----------------------------------------------------------------------- main

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const clusterFlag = args.indexOf("--clusters");
const clusterCount = clusterFlag === -1 ? 5 : Number(args[clusterFlag + 1]);
const paths = args.filter(
  (a, i) => !a.startsWith("--") && !(clusterFlag !== -1 && i === clusterFlag + 1),
);

if (paths.length === 0) {
  console.error("usage: bun palette.ts <image...> [--clusters 5] [--json]");
  process.exit(1);
}

if (!Number.isFinite(clusterCount) || clusterCount < 2) {
  console.error("--clusters must be a number >= 2");
  process.exit(1);
}

const results: Record<string, Cluster[]> = {};

for (const path of paths) {
  try {
    const clusters = await analyse(path, clusterCount);
    if (asJson) results[path] = clusters;
    else console.log(render(path, clusters));
  } catch (error) {
    console.error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

if (asJson) console.log(JSON.stringify(results, null, 2));
