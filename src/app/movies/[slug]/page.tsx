import { notFound } from "next/navigation";
import { movies } from "@/lib/moviesCatalog";
import { base } from "@/lib/site";
import Cards from "../cards";
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return movies.map((m) => ({ slug: m.path.split("/").pop()! }));
}
async function find({ params }: Props) {
  const { slug } = await params;
  return movies.find((m) => m.path === "/movies/" + slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const m = await find(props);
  const title = m.name + " | 7Stories",
    description =
      m.description +
      " Watch the " +
      m.seconds +
      "-second clip and explore its scene prompt.";
  const images = [{ url: m.poster, alt: m.description }];
  return {
    title,
    description,
    alternates: { canonical: m.url },
    openGraph: {
      type: "video.other",
      title,
      description,
      siteName: "7Stories",
      locale: "en_US",
      url: m.url,
      images,
      videos: [{ url: m.video, type: "video/mp4" }],
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
export default async function Watch(props: Props) {
  const m = await find(props);
  const related = movies.filter(
    (v) =>
      v !== m &&
      (m.collection ? v.collection === m.collection : v.genre === m.genre),
  );
  const video = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: m.title,
    description: m.description,
    thumbnailUrl: [m.poster],
    contentUrl: m.video,
    uploadDate: m.date,
    duration: "PT" + m.seconds + "S",
    url: m.url,
    genre: m.genre,
    isAccessibleForFree: true,
    mainEntityOfPage: m.url,
    publisher: { "@type": "Organization", name: "7Stories", url: base },
    thumbnail: {
      "@type": "ImageObject",
      contentUrl: m.poster,
      caption: m.description,
    },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(video).replace(/</g, "\\u003c"),
        }}
      />
      <article className="watch23">
        <video
          controls
          playsInline
          preload="metadata"
          poster={new URL(m.poster).pathname}
          src={new URL(m.video).pathname}
          aria-label={m.description}
        />
        <div>
          <small>
            {m.genre} · {m.seconds} seconds
          </small>
          <h1>{m.title}</h1>
          <p>{m.description}</p>
          <a href={m.create} className="create23">
            Make my version ↗
          </a>
          <details open>
            <summary>Try this scene prompt</summary>
            <p>{m.prompt}</p>
          </details>
        </div>
      </article>
      <section>
        <h2>{m.collection?.title ?? "More short films"}</h2>
        <Cards
          items={(related.length
            ? related
            : movies.filter((v) => v !== m)
          ).slice(0, 3)}
        />
      </section>
    </>
  );
}
