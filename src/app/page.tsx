import HomePage from "@/components/HomePage";
import { showcaseMovies, categoryRows, modelSamples } from "@/lib/showcase";
import { base } from "@/lib/site";
export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };
export default async function Home() {
  const [films, samples] = await Promise.all([showcaseMovies(), modelSamples()]);
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "7Stories films",
    url: base,
    inLanguage: "en-US",
    hasPart: categoryRows(films).map((c) => ({ "@type": "CreativeWorkSeries", name: c.title })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
      />
      <HomePage films={films} samples={samples} />
    </>
  );
}
