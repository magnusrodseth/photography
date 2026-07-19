import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { site, isLive } from "../config";

export const GET: APIRoute = async (context) => {
  // An empty feed before launch, rather than a feed advertising unlaunched albums.
  const albums = isLive
    ? (await getCollection("albums", ({ data }) => !data.draft)).sort(
        (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
      )
    : [];

  return rss({
    title: site.title,
    description: site.description,
    site: context.site ?? site.url,
    trailingSlash: false,
    items: albums.map((album) => ({
      title: album.data.title,
      description:
        album.data.description ??
        album.data.standfirst ??
        `${album.data.photos.length} photographs.`,
      pubDate: album.data.date,
      link: `/albums/${album.id}`,
    })),
    customData: `<language>en-gb</language>`,
  });
};
