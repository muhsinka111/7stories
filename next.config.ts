import type { NextConfig } from "next";
import slugRedirects from "./src/lib/slugRedirects.json";

const renamed = Object.entries(slugRedirects as Record<string, string>);
// Pages of video models that were replaced or are no longer offered.
const models = [
  { source: "/models/ltx-2-3", destination: "/models/ltx-2-5", permanent: true },
  { source: "/models/gemini-omni", destination: "/models", permanent: false },
  { source: "/models/vidu-q3", destination: "/models", permanent: false },
];
const nextConfig: NextConfig = {
  async redirects() {
    return [...models, ...renamed.flatMap(([from, to]) => [
      { source: "/movies/" + from, destination: "/movies/" + to, permanent: true },
      { source: "/api/showcase/" + from + "/:asset", destination: "/api/showcase/" + to + "/:asset", permanent: true },
    ])];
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
