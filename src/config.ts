/**
 * Is the site ready to be seen?
 *
 * Build-time flag, managed as a Vercel environment variable. The default is
 * deliberately "no": anything other than the exact string "true" holds the site
 * behind the coming-soon page. A deploy that forgets to set it fails closed,
 * which is the only safe direction for a switch like this.
 *
 * Set on Vercel as:
 *   Production → SITE_LIVE=false   (holding page)
 *   Preview    → SITE_LIVE=true    (full site, for reviewing your own work)
 *
 * Locally:  SITE_LIVE=true bun dev
 */
export const isLive = import.meta.env.SITE_LIVE === "true";

export const site = {
  name: "Magnus Rødseth",
  title: "Photographs by Magnus Rødseth",
  tagline: "Photographs",
  url: "https://photography.magnusrodseth.com",
  homepage: "https://magnusrodseth.com",
  locale: "en",
  description: "Photographs by Magnus Rødseth.",
  author: {
    name: "Magnus Rødseth",
    url: "https://magnusrodseth.com",
  },
} as const;

export const nav = [
  { href: "/", label: "Albums" },
  { href: "/about", label: "About" },
  { href: site.homepage, label: "magnusrodseth.com", external: true },
] as const;
