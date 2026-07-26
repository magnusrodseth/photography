#!/usr/bin/env bun
/**
 * Import photographs into an album.
 *
 *   bun run import <source-dir> --album <slug> [--title "Album title"]
 *
 * What it does, per file:
 *   1. Reads EXIF (date, focal length, aperture, shutter, ISO, body).
 *   2. Bakes in EXIF orientation, then writes the image with ALL metadata
 *      stripped, which is what removes any GPS coordinates. The settings
 *      survive in frontmatter; your location does not leave your machine.
 *   3. Downscales to a sane long edge. A 20MP original is far more than the
 *      largest derivative the site ever serves, and git is a bad place for it.
 *   4. Samples the dominant colour, used as the pre-decode backdrop.
 *   5. Merges into the album's index.md, PRESERVING any alt text, caption,
 *      location or span you have already written by hand.
 *
 * The source directory names the frames being ADDED, never the album's full
 * contents. Existing entries this run does not touch are carried forward as
 * long as their file is still in the album folder, so you can grow an album
 * one shoot at a time. An entry is only removed by deleting its image file.
 *
 * The merged list is sorted by capture time, and the album's date/endDate are
 * recomputed to span everything it holds.
 *
 * Re-running on the same source is safe and idempotent.
 */

import { parseArgs } from "node:util";
import { basename, extname, join, resolve } from "node:path";
import { mkdir, readdir, readFile, writeFile, access } from "node:fs/promises";
import sharp from "sharp";
import exifr from "exifr";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

const ALBUMS_DIR = resolve(import.meta.dir, "../src/content/albums");

/**
 * Long-edge cap, matched exactly to the widest derivative the lightbox ever
 * requests. Storing pixels the site cannot serve is pure repository weight:
 * these files are committed, and a 20MP original is ~8x this.
 *
 * Keep your untouched originals elsewhere (Photos, an external drive). If you
 * ever need larger derivatives, raise this and re-import from those.
 */
const MAX_EDGE = 2560;
const JPEG_QUALITY = 88;

const SUPPORTED = new Set([".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"]);

type Exposure = {
  camera?: string;
  lens?: string;
  focalLength?: string;
  aperture?: string;
  shutter?: string;
  iso?: number;
};

type PhotoEntry = {
  src: string;
  alt: string;
  needsAlt?: boolean;
  caption?: string;
  location?: string;
  takenAt?: string;
  exposure: Exposure;
  span: string;
  tone: string;
  parallax?: boolean;
  featured?: boolean;
};

// ---------------------------------------------------------------- formatting

/** 0.002 -> "1/500"; 2.5 -> "2.5s". How a photographer reads it, not a float. */
function formatShutter(seconds: unknown): string | undefined {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return undefined;
  if (seconds >= 1) {
    return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
  }
  return `1/${Math.round(1 / seconds)}`;
}

function formatAperture(fnumber: unknown): string | undefined {
  if (typeof fnumber !== "number" || !Number.isFinite(fnumber) || fnumber <= 0) return undefined;
  // f/1.8 keeps its decimal; f/8 does not need ".0".
  return `f/${Number.isInteger(fnumber) ? fnumber : fnumber.toFixed(1)}`;
}

/**
 * Prefer the 35mm-equivalent focal length. On a 1" sensor the native number
 * (8.8mm) means nothing to anyone; the equivalent (24mm) is the number you
 * actually compose with and the one your practice notes are written in.
 */
function formatFocal(exif: Record<string, unknown>): string | undefined {
  const equiv = exif.FocalLengthIn35mmFormat ?? exif.FocalLengthIn35mmFilm;
  const native = exif.FocalLength;
  const value = typeof equiv === "number" && equiv > 0 ? equiv : native;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return `${Math.round(value)}mm`;
}

function formatCamera(exif: Record<string, unknown>): string | undefined {
  const make = typeof exif.Make === "string" ? exif.Make.trim() : "";
  const model = typeof exif.Model === "string" ? exif.Model.trim() : "";
  if (!make && !model) return undefined;
  // "SONY" + "DSC-RX100M3" -> "Sony DSC-RX100M3", not "SONY SONY DSC-RX100M3".
  if (model.toLowerCase().startsWith(make.toLowerCase())) return model;
  const pretty = make.charAt(0) + make.slice(1).toLowerCase();
  return [pretty, model].filter(Boolean).join(" ");
}

// -------------------------------------------------------------------- layout

/**
 * Pick a span from the photograph's own shape.
 *
 * Aspect-aware rather than a flat rotation, because a portrait frame at full
 * bleed is three screens tall on a phone, the single most common way a
 * photo grid stops being readable.
 */
function pickSpan(width: number, height: number, index: number): string {
  const ratio = width / height;
  if (ratio < 0.9) {
    // Portrait: never wider than the reading column.
    return (["inset", "narrow"] as const)[index % 2];
  }
  // 1.4, not 1.6: the RX100 III shoots 3:2 (1.5), so a 1.6 cutoff would put
  // every single landscape frame in the middle bucket and `bleed` would never
  // once fire on the camera this site actually exists for.
  if (ratio >= 1.4) {
    return (["full", "bleed", "wide"] as const)[index % 3];
  }
  // 4:3 and square-ish crops. Full width suits them far less well.
  return (["wide", "inset"] as const)[index % 2];
}

/** Drift is an accent. Only the widest frames get it, and never two in a row. */
function pickParallax(span: string, index: number): boolean {
  return (span === "bleed" || span === "full") && index % 2 === 0;
}

// --------------------------------------------------------------------- tone

async function dominantTone(buffer: Buffer): Promise<string> {
  const { dominant } = await sharp(buffer).stats();
  const { r, g, b } = dominant;
  // Darkened toward the page: a literal dominant colour is far brighter than
  // the surrounding surface and flashes before the image decodes.
  const mix = (channel: number) => Math.round(channel * 0.45);
  return `rgb(${mix(r)} ${mix(g)} ${mix(b)})`;
}

// ------------------------------------------------------------------ frontmatter

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

function readFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const match = raw.match(FRONTMATTER);
  if (!match) return { data: {}, body: raw.trim() };
  return { data: (parseYaml(match[1]) as Record<string, unknown>) ?? {}, body: match[2].trim() };
}

function writeFrontmatter(data: Record<string, unknown>, body: string): string {
  const yaml = stringifyYaml(data, { lineWidth: 0 }).trimEnd();
  return `---\n${yaml}\n---\n${body ? `\n${body}\n` : ""}`;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------------- main

async function main() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      album: { type: "string" },
      title: { type: "string" },
      location: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });

  const source = positionals[0];
  const slug = values.album;

  if (!source || !slug) {
    console.error(
      "Usage: bun run import <source-dir> --album <slug> [--title <title>] [--location <place>] [--dry-run]",
    );
    process.exit(1);
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    console.error(`Album slug must be kebab-case; got "${slug}".`);
    process.exit(1);
  }

  const sourceDir = resolve(source.replace(/^~/, process.env.HOME ?? "~"));
  if (!(await exists(sourceDir))) {
    console.error(`Source directory not found: ${sourceDir}`);
    process.exit(1);
  }

  const albumDir = join(ALBUMS_DIR, slug);
  const indexPath = join(albumDir, "index.md");

  const files = (await readdir(sourceDir))
    .filter((name) => SUPPORTED.has(extname(name).toLowerCase()))
    .sort();

  if (files.length === 0) {
    console.error(`No supported images in ${sourceDir}`);
    console.error(`Looked for: ${[...SUPPORTED].join(", ")}`);
    process.exit(1);
  }

  console.log(`\n  ${files.length} images in ${sourceDir}`);
  console.log(`  → album "${slug}"${values["dry-run"] ? "  (dry run)" : ""}\n`);

  // Preserve everything already written by hand.
  let existingData: Record<string, unknown> = {};
  let body = "";
  const existingByFile = new Map<string, PhotoEntry>();

  if (await exists(indexPath)) {
    const parsed = readFrontmatter(await readFile(indexPath, "utf8"));
    existingData = parsed.data;
    body = parsed.body;
    for (const entry of (parsed.data.photos as PhotoEntry[] | undefined) ?? []) {
      existingByFile.set(basename(entry.src), entry);
    }
    console.log(`  Merging with ${existingByFile.size} existing entries.\n`);
  }

  if (!values["dry-run"]) await mkdir(albumDir, { recursive: true });

  const photos: PhotoEntry[] = [];
  const needAlt: string[] = [];
  const imported = new Map<string, PhotoEntry>();
  let earliest: Date | undefined;
  let strippedGps = 0;

  for (const [index, file] of files.entries()) {
    const sourcePath = join(sourceDir, file);
    const outName = `${basename(file, extname(file))}.jpg`.toLowerCase().replace(/[^a-z0-9.-]/g, "-");
    const outPath = join(albumDir, outName);

    const exif = ((await exifr.parse(sourcePath, {
      tiff: true,
      exif: true,
      gps: true,
    })) ?? {}) as Record<string, unknown>;

    if (exif.latitude !== undefined || exif.longitude !== undefined) strippedGps++;

    const pipeline = sharp(sourcePath)
      // Apply EXIF orientation to the pixels BEFORE metadata is dropped,
      // otherwise portrait frames ship rotated.
      .rotate()
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true });
    // No `.withMetadata()`: sharp drops all EXIF by default, which is exactly
    // what strips GPS. The settings we care about are already in frontmatter.

    const buffer = await pipeline.toBuffer();
    const meta = await sharp(buffer).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;

    const tone = await dominantTone(buffer);

    if (!values["dry-run"]) await writeFile(outPath, buffer);

    const exposure: Exposure = {
      camera: formatCamera(exif),
      focalLength: formatFocal(exif),
      aperture: formatAperture(exif.FNumber),
      shutter: formatShutter(exif.ExposureTime),
      iso: typeof exif.ISO === "number" ? exif.ISO : undefined,
    };
    if (typeof exif.LensModel === "string" && exif.LensModel.trim()) {
      exposure.lens = exif.LensModel.trim();
    }

    const takenRaw = exif.DateTimeOriginal ?? exif.CreateDate ?? exif.ModifyDate;
    const takenAt = takenRaw instanceof Date && !Number.isNaN(takenRaw.valueOf()) ? takenRaw : undefined;
    if (takenAt && (!earliest || takenAt < earliest)) earliest = takenAt;

    const previous = existingByFile.get(outName);
    const span = previous?.span ?? pickSpan(width, height, index);

    const entry: PhotoEntry = {
      src: `./${outName}`,
      // Hand-written words always win over anything regenerated here.
      alt: previous && !previous.needsAlt ? previous.alt : `Photograph ${index + 1}`,
      ...(previous && !previous.needsAlt ? {} : { needsAlt: true }),
      ...(previous?.caption ? { caption: previous.caption } : {}),
      ...(previous?.location ?? values.location
        ? { location: previous?.location ?? values.location }
        : {}),
      ...(takenAt ? { takenAt: takenAt.toISOString() } : {}),
      exposure,
      span,
      tone,
      ...(previous?.parallax !== undefined
        ? { parallax: previous.parallax }
        : pickParallax(span, index)
          ? { parallax: true }
          : {}),
      ...(previous?.featured ? { featured: true } : {}),
    };

    if (entry.needsAlt) needAlt.push(outName);
    imported.set(outName, entry);
    photos.push(entry);

    const summary =
      [exposure.focalLength, exposure.aperture, exposure.shutter, exposure.iso && `ISO ${exposure.iso}`]
        .filter(Boolean)
        .join(" · ") || "no exif";
    console.log(`  ✓ ${file.padEnd(24)} ${summary}`);
  }

  // An import names the frames being ADDED, not the album's full contents.
  // Carry forward every existing entry this run did not touch, so importing a
  // single new photograph grows the album instead of truncating it to that one
  // photograph. Only an entry whose file is actually gone from the album folder
  // is dropped, because that is a real deletion rather than an omission.
  let carried = 0;
  const dropped: string[] = [];
  for (const [name, entry] of existingByFile) {
    if (imported.has(name)) continue;
    if (await exists(join(albumDir, name))) {
      photos.push(entry);
      carried++;
    } else {
      dropped.push(name);
    }
  }
  if (carried > 0) console.log(`\n  ↻ ${carried} existing photograph(s) kept.`);
  for (const name of dropped) {
    console.log(`  ✗ ${name} dropped: no such file in the album folder.`);
  }

  // Chronological, so added frames land in sequence rather than at the end.
  // Entries without a date keep their relative order, after the dated ones.
  photos.sort((a, b) => {
    if (!a.takenAt && !b.takenAt) return 0;
    if (!a.takenAt) return 1;
    if (!b.takenAt) return -1;
    return a.takenAt.localeCompare(b.takenAt);
  });

  const dates = photos
    .map((p) => p.takenAt)
    .filter((d): d is string => typeof d === "string")
    .sort();
  const firstShot = dates[0];
  const lastShot = dates[dates.length - 1];

  // Span the album across everything it now holds. Taking the existing value
  // unconditionally is what leaves endDate stale when an album grows.
  const existingDate = existingData.date as string | undefined;
  const albumDate =
    [existingDate, firstShot].filter(Boolean).sort()[0] ??
    earliest?.toISOString() ??
    new Date().toISOString();
  const existingEnd = existingData.endDate as string | undefined;
  const albumEnd = [existingEnd, lastShot].filter(Boolean).sort().pop();

  const frontmatter: Record<string, unknown> = {
    title: values.title ?? existingData.title ?? slug.replace(/-/g, " "),
    ...(existingData.standfirst ? { standfirst: existingData.standfirst } : {}),
    ...(existingData.description ? { description: existingData.description } : {}),
    ...(values.location ?? existingData.location
      ? { location: existingData.location ?? values.location }
      : {}),
    date: albumDate,
    ...(albumEnd && albumEnd !== albumDate ? { endDate: albumEnd } : {}),
    ...(existingData.cover ? { cover: existingData.cover, coverAlt: existingData.coverAlt } : {}),
    // New albums land as drafts, so a half-captioned import is never live by
    // accident. Flip it when the album is ready.
    draft: existingData.draft ?? true,
    photos,
  };

  if (!values["dry-run"]) {
    await writeFile(indexPath, writeFrontmatter(frontmatter, body), "utf8");
  }

  console.log(`\n  ${photos.length} photographs written to src/content/albums/${slug}/`);
  if (strippedGps > 0) console.log(`  GPS stripped from ${strippedGps} file(s).`);

  if (needAlt.length > 0) {
    console.log(`\n  ${needAlt.length} photograph(s) still need real alt text:`);
    console.log(`    src/content/albums/${slug}/index.md`);
    console.log(`  Replace the placeholder, then delete the "needsAlt: true" line.\n`);
  }

  if (frontmatter.draft) {
    console.log(`  This album is a DRAFT. Set "draft: false" to publish it.\n`);
  }
}

main().catch((error) => {
  console.error("\nImport failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
