import { notFound } from "next/navigation";
import { showcaseMovies } from "@/lib/showcase";
import { FilmGrid } from "@/components/FilmRow";
import { base } from "@/lib/site";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}
async function load({ params }: Props) {
  const { slug } = await params;
  const all = await showcaseMovies();
  const m = all.find((f) => f.id === slug) ?? notFound();
  return { m, all };
}
export async function generateMetadata(props: Props) {
  const { m } = await load(props);
  const title = m.title + " | 7Stories",
    description = m.description.slice(0, 200);
  const images = [{ url: base + m.thumb, alt: m.description }];
  return {
    title,
    description,
    alternates: { canonical: m.url },
    openGraph: {
      type: "video.other", title, description, siteName: "7Stories",
      locale: "en_US", url: m.url, images,
      videos: [{ url: m.video, type: "video/mp4" }],
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
const rel = (u: string) => new URL(u).pathname;
export default async function Watch(props: Props) {
  const { m, all } = await load(props);
  const same = all.filter((v) => v !== m && v.collection?.title === m.collection?.title);
  const genre = all.filter((v) => v !== m && !same.includes(v) && v.tags.some((t) => m.tags.includes(t)));
  const related = [...same, ...genre].slice(0, 8);
  const video = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: m.title,
    description: m.description,
    thumbnailUrl: [base + m.thumb],
    contentUrl: m.video,
    uploadDate: m.date,
    duration: "PT" + m.seconds + "S",
    url: m.url,
    genre: m.genre,
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "7Stories", url: base },
  };
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(video).replace(/</g, "\\u003c") }} />
      <section>
        <article className="sxWatch">
          <video controls playsInline preload="metadata" poster={m.thumb}
            src={rel(m.video)} aria-label={m.description} />
          <div>
            <small>
              {m.kind === "full" ? "Full film" : "Short cut"} · {m.genre === "Ads" ? "Ad & Commercial" : m.genre} · {m.seconds}s
            </small>
            <h1>{m.title}</h1>
            <p>{m.description}</p>
            <div className="sxActions">
              <a href={m.create} className="sxBtn">Make a movie like this</a>
              <a href="/credits" className="sxGhost">Buy minutes</a>
            </div>
          </div>
        </article>
      </section>
      {related.length > 0 && (
        <section>
          <h2>More like this</h2>
          <FilmGrid items={related} />
        </section>
      )}
    </>
  );
}
