import type { MetadataRoute } from "next";

import { base } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  return {
    // Film posters and videos are served from /api/showcase/, and the sitemap
    // lists them for video search, so crawlers may fetch those but not other APIs.
    rules: [{ userAgent: "*", allow: ["/", "/api/showcase/"], disallow: ["/api/", "/projects"] }],
    sitemap: base + "/sitemap.xml",
  };
}
