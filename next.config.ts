import type { NextConfig } from "next";
import slugRedirects from "./src/lib/slugRedirects.json";

const renamed = Object.entries(slugRedirects as Record<string, string>);
const nextConfig: NextConfig = {
  async redirects() {
    return renamed.flatMap(([from, to]) => [
      { source: "/movies/" + from, destination: "/movies/" + to, permanent: true },
      { source: "/api/showcase/" + from + "/:asset", destination: "/api/showcase/" + to + "/:asset", permanent: true },
    ]);
  },
  async headers() {
    return [
      {
        // Card posters and preview clips: small, static, cacheable.
        source: "/showcase/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
