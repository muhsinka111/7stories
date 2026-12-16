import { notFound } from "next/navigation";
import { showcaseMovies } from "@/lib/showcase";
import FilmCard from "@/components/FilmCard";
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
  const title = m.title + " | Made with HappyWan | 7Stories",
    description = m.description.slice(0, 200);
  const images = [{ url: m.poster, alt: m.description }];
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
  const related = (same.length ? same : all.filter((v) => v !== m)).slice(0, 6);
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
    publisher: { "@type": "Organization", name: "7Stories", url: base },
  };
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(video).replace(/</g, "\\u003c") }} />
      <section>
        <article className="hwWatch">
          <video controls playsInline preload="metadata" poster={rel(m.poster)}
            src={rel(m.video)} aria-label={m.description} />
          <div>
            <small>
              {m.kind === "full" ? "Full film" : "Short cut"} · {m.genre} · {m.seconds}s
            </small>
            <h1>{m.title}</h1>
            <p>{m.description}</p>
            <a href={m.create} className="hwCta">Make my movie with HappyWan ↗</a>
            {m.sourceUrl && (
              <a className="hwSource" href={m.sourceUrl} target="_blank" rel="noopener">
                Original post by @HappyWanAI on X
              </a>
            )}
          </div>
        </article>
      </section>
      {related.length > 0 && (
        <section>
          <h2>{same.length ? m.collection!.title : "More HappyWan films"}</h2>
          <div className="hwGrid">
            {related.map((v) => (
              <FilmCard key={v.id} href={v.path} title={v.title} genre={v.genre}
                seconds={v.seconds} kind={v.kind} poster={rel(v.poster)} video={rel(v.video)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
