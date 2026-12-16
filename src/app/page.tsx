import HappyWanHome from "@/components/HappyWanHome";
import { showcaseMovies, byCollection } from "@/lib/showcase";
import { base } from "@/lib/site";
export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };
export default async function Home() {
  const films = await showcaseMovies();
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "HappyWan films on 7Stories",
    url: base,
    inLanguage: "en-US",
    hasPart: byCollection(films).map((c) => ({
      "@type": "CreativeWorkSeries",
      name: c.title,
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
      />
      <HappyWanHome films={films} />
    </>
  );
}
