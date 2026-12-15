import { movies, itemList } from "@/lib/moviesCatalog";
import { collections } from "@/lib/catalog";
import Cards from "./cards";
const title = "Short Film Collections & AI Movie Ideas | 7Stories";
const description =
  "Watch short films in comedy, animation, fantasy and family storytelling. Explore scene prompts and create a movie from your photos.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/movies" },
  openGraph: {
    title,
    description,
    url: "/movies",
    locale: "en_US",
    images: [{ url: movies[0].poster, alt: movies[0].description }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [movies[0].poster],
  },
};
export default function Movies() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemList(movies)).replace(/</g, "\\u003c"),
        }}
      />
      <header>
        <small>{movies.length} short films</small>
        <h1>The movie collection</h1>
        <p>
          Pick a story, watch a scene and take the prompt into your own movie.
        </p>
      </header>
      {collections.map((c) => (
        <section key={c.title}>
          <h2>{c.title}</h2>
          <Cards items={movies.filter((m) => m.collection === c)} />
        </section>
      ))}
      {Object.entries({
        "Family & celebrations": ["Family", "Wedding", "Christmas", "Pets"],
        "Animation & adventure": [
          "Animation",
          "Fantasy",
          "Adventure",
          "Sci-fi",
          "Dark comedy",
          "Comedy",
          "Disaster fiction",
        ],
        "Brands & creators": [
          "Fashion",
          "Beauty",
          "Product",
          "Business",
          "Automotive",
          "Podcast",
          "Music",
          "Red carpet",
        ],
        "Places & history": ["Travel", "History"],
      }).map(([name, genres]) => (
        <section key={name}>
          <h2>{name}</h2>
          <Cards
            items={movies.filter(
              (m) => !m.collection && genres.includes(m.genre),
            )}
          />
        </section>
      ))}
    </>
  );
}
