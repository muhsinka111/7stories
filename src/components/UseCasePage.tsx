// A search landing page for one way to use 7Stories, such as /story-to-video.
import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { FilmGrid } from "./FilmRow";
import { Band, Faq, JsonLd, Related, crumbsLd, faqLd } from "./SeoBlocks";
import { showcaseMovies } from "@/lib/showcase";
import { useCaseByPath } from "@/lib/seoPages";
import { base } from "@/lib/site";

export function useCaseMetadata(path: string): Metadata {
  const u = useCaseByPath[path];
  const title = u.title + " | 7Stories";
  return {
    title,
    description: u.description,
    alternates: { canonical: path },
    openGraph: { title, description: u.description, url: path, locale: "en_US", siteName: "7Stories", images: ["/og-image.png"] },
    twitter: { card: "summary_large_image", title, description: u.description, images: ["/og-image.png"] },
  };
}

export default async function UseCasePage({ path }: { path: string }) {
  const u = useCaseByPath[path];
  // One film per story, so a film and its short cuts don't repeat.
  const seen = new Set<string>();
  const films = (await showcaseMovies().catch(() => []))
    .filter((m) => u.films.includes(m.genre))
    .filter((m) => {
      const story = m.collection?.title ?? m.id;
      if (seen.has(story)) return false;
      seen.add(story);
      return true;
    })
    .slice(0, 8);
  return (
    <main className="sxPage">
      <JsonLd data={crumbsLd(base, [["7Stories", "/"], [u.kicker, path]])} />
      <JsonLd data={faqLd(u.faq)} />
      <SiteHeader />
      <header className="sxIntro">
        <small>{u.kicker}</small>
        <h1>{u.h1}</h1>
        <p>{u.lede}</p>
        <div className="sxActions">
          <a className="sxBtn" href="/dashboard?create=video">Make a movie</a>
          <a className="sxGhost" href="/movies">Watch films</a>
        </div>
      </header>
      <section className="sxHow">
        <small>How it works</small>
        <h2>Three steps</h2>
        <ol>
          {u.steps.map(([h, t], i) => <li key={h}><b>{i + 1}</b><h3>{h}</h3><p>{t}</p></li>)}
        </ol>
      </section>
      <section className="sxSeo">
        {u.sections.map((s) => (
          <div key={s.h2}>
            <h2>{s.h2}</h2>
            {s.body.map((t) => <p key={t}>{t}</p>)}
          </div>
        ))}
      </section>
      {films.length > 0 && (
        <section>
          <h2>Films made on 7Stories</h2>
          <FilmGrid items={films} />
        </section>
      )}
      <Faq items={u.faq} />
      <Related paths={u.related} />
      <Band title="Your story could be next." text="Write a few lines and see the price before anything is made." />
      <SiteFooter />
    </main>
  );
}
