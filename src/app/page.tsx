import Cinema from "@/components/Cinema";
import "./cinema.css";
import { base } from "@/lib/site";
import { collections } from "@/lib/catalog";
export const metadata = { alternates: { canonical: "/" } };
export default function Home() {
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "7Stories short film collections",
    url: base,
    inLanguage: "en-US",
    hasPart: collections.map((c) => ({
      "@type": "CreativeWorkSeries",
      name: c.title,
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
      />
      <Cinema />
    </>
  );
}
