import { showcaseMovies, byCollection, type SiteMovie } from "@/lib/showcase";
import FilmCard from "@/components/FilmCard";
export const revalidate = 60;
const title = "HappyWan Films & Short Movies | 7Stories";
const description =
  "Watch full films and short cuts made with HappyWan, then create your own movie or story with the same model.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/movies" },
  openGraph: { title, description, url: "/movies", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
};
const rel = (u: string) => new URL(u).pathname;
function Grid({ items }: { items: SiteMovie[] }) {
  return (
    <div className="hwGrid">
      {items.map((m) => (
        <FilmCard key={m.id} href={m.path} title={m.title} genre={m.genre}
          seconds={m.seconds} kind={m.kind} poster={rel(m.poster)} video={rel(m.video)} />
      ))}
    </div>
  );
}
export default async function Movies() {
  const films = await showcaseMovies();
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "HappyWan films on 7Stories",
    numberOfItems: films.length,
    itemListElement: films.map((m, i) => ({
      "@type": "ListItem", position: i + 1, name: m.title, url: m.url,
    })),
  };
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(list).replace(/</g, "\\u003c") }} />
      <header className="hwIntro">
        <small>{films.length} films</small>
        <h1>Made with HappyWan</h1>
        <p>Full films and short cuts. Watch one, then make your own.</p>
      </header>
      {!films.length && (
        <section><p>New films are being prepared. Check back in a few minutes.</p></section>
      )}
      {byCollection(films).map((c) => (
        <section key={c.title}>
          <h2>{c.title}</h2>
          <Grid items={c.items} />
        </section>
      ))}
    </>
  );
}
