import { showcaseMovies, categoryRows } from "@/lib/showcase";
import { FilmGrid } from "@/components/FilmRow";
export const revalidate = 60;
const title = "Films & Short Movies | 7Stories";
const description =
  "Watch full films and short cuts made on 7Stories, then turn your own idea into a cinematic movie.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/movies" },
  openGraph: { title, description, url: "/movies", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
};
export default async function Movies() {
  const films = await showcaseMovies();
  const rows = categoryRows(films);
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "7Stories films",
    numberOfItems: films.length,
    itemListElement: films.map((m, i) => ({
      "@type": "ListItem", position: i + 1, name: m.title, url: m.url,
    })),
  };
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(list).replace(/</g, "\\u003c") }} />
      <header className="sxIntro">
        <small>{films.length} films</small>
        <h1>Made on 7Stories</h1>
        <p>Full films and short cuts. Watch one, then make your own.</p>
        <div className="sxActions"><a className="sxBtn" href="/dashboard?create=video">Make a movie</a></div>
      </header>
      {!films.length && (
        <section><p>New films are being prepared. Check back in a few minutes.</p></section>
      )}
      {rows.map((r) => (
        <section key={r.id} id={"row-" + r.id}>
          <h2>{r.title}</h2>
          <FilmGrid items={r.items} />
        </section>
      ))}
    </>
  );
}
