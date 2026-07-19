#!/usr/bin/env bun
/**
 * Verify every text/background pairing in the design tokens against WCAG AA.
 *
 * The ratios are asserted in a comment in tokens.css. Comments rot; this does
 * not. Run it after touching any colour token.
 *
 *   bun run check:contrast
 */

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const TOKENS = resolve(import.meta.dir, "../src/styles/tokens.css");

/**
 * OKLCH -> relative luminance.
 *
 * For an achromatic colour (chroma 0) the OKLab->linear-sRGB matrix collapses:
 * a = b = 0 makes the three cone responses equal, the row sums of the matrix
 * are all 1, and linear R = G = B = L³. Relative luminance is then just L³.
 * Every token on this site is chroma 0, so that is all we need, and the guard
 * below refuses to guess for anything that is not.
 */
function luminance(lightness: number, chroma: number): number {
  if (chroma !== 0) {
    throw new Error(
      `This checker only handles achromatic tokens; got chroma ${chroma}. ` +
        `Add a full OKLCH->sRGB conversion if the palette stops being neutral.`,
    );
  }
  return lightness ** 3;
}

function contrast(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

const OKLCH = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/;

async function main() {
  const css = await readFile(TOKENS, "utf8");

  const tokens = new Map<string, number>();
  for (const line of css.split("\n")) {
    const nameMatch = line.match(/^\s*(--[a-z-]+):\s*(oklch\([^)]+\))/);
    if (!nameMatch) continue;
    const parsed = nameMatch[2].match(OKLCH);
    if (!parsed) continue;
    tokens.set(nameMatch[1], luminance(Number(parsed[1]), Number(parsed[2])));
  }

  /*
    [foreground, background, minimum ratio, what it is used for]

    --line and --line-soft are deliberately absent. They are decorative
    hairlines carrying no information, which WCAG 1.4.11 exempts from the 3:1
    floor. The moment either is used to identify a control or a link, it moves
    into this table and has to earn its ratio.
  */
  const pairs: [string, string, number, string][] = [
    ["--ink", "--void", 4.5, "body text"],
    ["--muted", "--void", 4.5, "captions, secondary text"],
    ["--faint", "--void", 4.5, "exposure data (smallest text on the site)"],
    ["--ink", "--surface", 4.5, "text on raised surfaces"],
    ["--muted", "--surface", 4.5, "secondary text on raised surfaces"],
    ["--faint", "--void", 3.0, "link underlines (UI affordance, 3:1)"],
    ["--focus", "--void", 3.0, "focus ring (non-text, 3:1)"],
  ];

  let failed = 0;
  console.log("\n  Contrast against WCAG 2.1 AA\n");

  for (const [fg, bg, min, use] of pairs) {
    const fgLum = tokens.get(fg);
    const bgLum = tokens.get(bg);

    if (fgLum === undefined || bgLum === undefined) {
      console.log(`  ?  ${fg} on ${bg}, token not found`);
      failed++;
      continue;
    }

    const ratio = contrast(fgLum, bgLum);
    const ok = ratio >= min;
    if (!ok) failed++;

    console.log(
      `  ${ok ? "✓" : "✗"}  ${fg.padEnd(10)} on ${bg.padEnd(10)} ` +
        `${ratio.toFixed(2).padStart(6)}:1  (min ${min.toFixed(1)})  ${use}`,
    );
  }

  console.log("");

  if (failed > 0) {
    console.error(`  ${failed} pairing(s) below the minimum.\n`);
    process.exit(1);
  }
  console.log("  All pairings pass.\n");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
