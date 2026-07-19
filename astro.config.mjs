// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";

export const SITE = "https://photography.magnusrodseth.com";

// Mirrors `isLive` in src/config.ts. Fails closed: anything but "true" holds
// the site back. Read here as well so the sitemap is not even generated
// pre-launch, since robots.txt is the only other thing pointing at it.
const isLive = process.env.SITE_LIVE === "true";

export default defineConfig({
  site: SITE,
  trailingSlash: "never",

  build: {
    // Emit `/albums/sunnmore.html` rather than `/albums/sunnmore/index.html`,
    // so served paths agree with the canonical URLs `trailingSlash: "never"`
    // makes us advertise.
    format: "file",
  },

  integrations: [
    // No `priority` / `changefreq`: Google has stated it ignores both. `lastmod`
    // is the one hint it does consume, and @astrojs/sitemap derives that itself.
    ...(isLive ? [sitemap({ filter: (page) => !page.includes("/404") })] : []),
  ],

  image: {
    // Astro emits AVIF/WebP with a full srcset from these defaults, so every
    // <Image> is responsive without repeating the same six props at each call.
    responsiveStyles: true,
    layout: "constrained",
    objectFit: "cover",
    objectPosition: "center",
  },

  fonts: [
    {
      // Display. High-contrast editorial serif. The one place with personality.
      provider: fontProviders.fontsource(),
      name: "Instrument Serif",
      cssVariable: "--font-display",
      weights: [400],
      styles: ["normal", "italic"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["Iowan Old Style", "Palatino", "Georgia", "serif"],
    },
    {
      // Body / UI. Quiet grotesque that recedes behind the photographs.
      // Shared with magnusrodseth.com so the two sites read as siblings.
      provider: fontProviders.fontsource(),
      name: "Geist",
      cssVariable: "--font-sans",
      weights: [400, 500],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
    },
    {
      // Exposure data. Tabular, technical, deliberately small.
      provider: fontProviders.fontsource(),
      name: "Geist Mono",
      cssVariable: "--font-mono",
      weights: [400],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
    },
  ],

  prefetch: {
    prefetchAll: true,
    defaultStrategy: "viewport",
  },
});
