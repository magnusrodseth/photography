import type { APIRoute } from "astro";
import { site, isLive } from "../config";

// Generated rather than committed as a static file, so the sitemap URL can
// never drift out of sync with `site.url` and so the pre-launch lockout below
// cannot be left behind by accident.
const body = isLive
  ? `User-agent: *
Allow: /

Sitemap: ${site.url}/sitemap-index.xml
`
  : `# Not launched yet.
User-agent: *
Disallow: /
`;

export const GET: APIRoute = () =>
  new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
