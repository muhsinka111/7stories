import type { MetadataRoute } from "next";
import { base } from "@/lib/site";
import { showcaseMovies } from "@/lib/showcase";
import { CATEGORIES } from "@/lib/categories";
import { modelPages, useCases } from "@/lib/seoPages";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const movies = await showcaseMovies();
  const paths = [
    "/",
    "/christmas",
    ...useCases.map((u) => u.path),
    "/models",
    ...modelPages.map((p) => "/models/" + p.slug),
    "/templates",
    "/credits",
    "/docs",
    "/docs/getting-started",
    "/docs/studio",
    "/docs/models",
    "/docs/credits",
    "/docs/account",
    "/docs/faq",
    "/tutorials",
    "/tutorials/first-movie",
    "/tutorials/best-ai-images",
    "/tutorials/best-ai-videos",
    "/tutorials/consistent-characters",
    "/tutorials/prompt-guide",
    "/tutorials/brand-stories",
    "/tutorials/wedding-story",
    "/faq",
    "/terms",
    "/privacy",
    "/movies",
    "/script-generator",
  ];
  return [
    ...paths.map((path) => ({
      url: base + path,
      ...(path === "/"
        ? { images: [base + "/logo.svg"] }
        : {}),
    })),
    ...CATEGORIES.map((c) => ({ url: base + "/templates/" + c.key })),
    ...movies.map((m) => ({
      url: m.url,
      images: [m.poster],
      videos: [
        {
          title: m.title,
          description: m.description,
          thumbnail_loc: m.poster,
          content_loc: m.video,
          duration: m.seconds,
          publication_date: m.date,
          requires_subscription: "no" as const,
        },
      ],
    })),
  ];
}
