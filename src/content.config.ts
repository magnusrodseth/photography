import { defineCollection, type SchemaContext } from "astro:content";
// `z` re-exported from `astro:content` is deprecated in Astro 7; `astro/zod`
// is the supported path and is the same instance the schema validator uses.
import { z } from "astro/zod";
import { glob } from "astro/loaders";

/**
 * How a photograph sits in the scroll.
 *
 * This is the site's rhythm control. A uniform grid reads as a template; a
 * varied one reads as an edit. The import script rotates these by default and
 * you retune by hand once you have seen the album in the browser.
 */
export const SPANS = ["bleed", "full", "wide", "inset", "narrow"] as const;
export type Span = (typeof SPANS)[number];

/** Exposure settings, lifted from EXIF by `scripts/import-photos.ts`. */
const exposure = z.object({
  camera: z.string().optional(),
  lens: z.string().optional(),
  /** Rendered as written, e.g. "24mm". */
  focalLength: z.string().optional(),
  /** Rendered as written, e.g. "f/1.8". */
  aperture: z.string().optional(),
  /** Rendered as written, e.g. "1/500" or "2s". */
  shutter: z.string().optional(),
  iso: z.number().int().positive().optional(),
});

// `SchemaContext["image"]` rather than a hand-written `() => z.ZodType`: the
// latter type-checks but erases ImageMetadata, so every `photo.src` downstream
// degrades to `unknown` and loses its width/height.
const photo = ({ image }: { image: SchemaContext["image"] }) =>
  z.object({
    src: image(),

    /**
     * Required, and non-empty by schema, so a photograph physically cannot
     * ship without alt text, the build fails first. The import script seeds a
     * weak-but-valid placeholder and flags it via `needsAlt` so you can find
     * every one that still needs real words.
     */
    alt: z.string().min(1, "Every photograph needs alt text."),

    /** Set by the import script; cleared by you when you write the real alt. */
    needsAlt: z.boolean().default(false),

    /** Optional prose. The human part, this is what the EXIF cannot say. */
    caption: z.string().optional(),

    /** Free text, e.g. "Sunnmøre" or "Torshov, Oslo". Never GPS. */
    location: z.string().optional(),

    takenAt: z.coerce.date().optional(),
    exposure: exposure.default({}),
    span: z.enum(SPANS).default("wide"),

    /**
     * Dominant colour of the photograph, sampled at import. Painted behind the
     * frame so the space is already the right colour before any image data has
     * decoded, a colour fade-in instead of a flash of empty box, for a handful
     * of bytes rather than an inline base64 placeholder.
     */
    tone: z.string().default("oklch(0.17 0 0)"),

    /** Give the plate a slow drift as it passes through the viewport. */
    parallax: z.boolean().default(false),

    /** Promote to the front-page stream. */
    featured: z.boolean().default(false),
  });

const albums = defineCollection({
  loader: glob({
    pattern: "**/index.md",
    base: "./src/content/albums",
    // `sunnmore-2026/index.md` -> `sunnmore-2026`, so the directory name is
    // the URL slug and photographs co-locate with the album that owns them.
    generateId: ({ entry }) => entry.replace(/\/index\.md$/, ""),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),

      /** Shown under the title, and used as the meta description fallback. */
      standfirst: z.string().optional(),

      /** Meta description. Falls back to `standfirst` when absent. */
      description: z.string().optional(),

      location: z.string().optional(),

      /** Drives ordering on the index, newest first. */
      date: z.coerce.date(),

      /** Optional closing date, for albums shot over several days. */
      endDate: z.coerce.date().optional(),

      /**
       * Album cover. Omit and the first photograph is used, which is almost
       * always what you want anyway.
       */
      cover: image().optional(),
      coverAlt: z.string().optional(),

      /** Hide from the index and sitemap without deleting the files. */
      draft: z.boolean().default(false),

      photos: z.array(photo({ image })).default([]),
    }),
});

export const collections = { albums };
