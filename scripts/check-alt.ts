#!/usr/bin/env bun
/**
 * Report every photograph still carrying import-generated alt text.
 *
 * The schema guarantees alt text *exists*, the build fails without it. This
 * catches the softer failure: a placeholder that satisfies the schema and tells
 * a screen reader nothing.
 *
 *   bun run check:alt
 */

import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";

const ALBUMS_DIR = resolve(import.meta.dir, "../src/content/albums");

type Photo = { src: string; alt: string; needsAlt?: boolean };

async function main() {
  let albums: string[];
  try {
    albums = (await readdir(ALBUMS_DIR, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch {
    console.log("\n  No albums yet.\n");
    return;
  }

  let outstanding = 0;
  let total = 0;

  for (const album of albums) {
    const raw = await readFile(join(ALBUMS_DIR, album, "index.md"), "utf8").catch(() => null);
    if (!raw) continue;

    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) continue;

    const data = parseYaml(match[1]) as { photos?: Photo[]; draft?: boolean };
    const photos = data.photos ?? [];
    total += photos.length;

    const pending = photos.filter((photo) => photo.needsAlt);
    if (pending.length === 0) continue;

    outstanding += pending.length;
    console.log(`\n  ${album}${data.draft ? "  (draft)" : ""}`);
    for (const photo of pending) {
      console.log(`    ${photo.src} ,  "${photo.alt}"`);
    }
  }

  if (outstanding === 0) {
    console.log(`\n  All ${total} photographs have written alt text.\n`);
    return;
  }

  console.log(
    `\n  ${outstanding} of ${total} photographs still need real alt text.` +
      `\n  Describe what is in the frame, then remove the "needsAlt: true" line.\n`,
  );
  // Non-zero so CI can gate on it, but this is advisory: a draft album with
  // placeholder alt is a normal mid-edit state, not a broken build.
  process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
