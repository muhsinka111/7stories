import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import ModelRow from "@/components/ModelRow";
import { modelCards } from "@/components/HomePage";
import { Band, Faq, JsonLd, Related, crumbsLd, faqLd } from "@/components/SeoBlocks";
import { modelSamples } from "@/lib/showcase";
import { modelPages, modelPrices } from "@/lib/seoPages";
import { videoModels, qualities } from "@/lib/rates";
import { base } from "@/lib/site";

export const revalidate = 300;
const title = "AI Video Models Compared: Seedance, Kling, Muse, Magi and More | 7Stories";
const description =
  "Compare " + modelPages.length + " AI video models in one studio: HappyWan, Seedance 2.6, Muse Video 2, Magi 2, Kling 3, PixVerse V7, Hailuo H3 and more. Watch samples and see prices.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/models" },
  openGraph: { title, description, url: "/models", locale: "en_US", siteName: "7Stories" },
  twitter: { card: "summary_large_image", title, description },
};

const faq: [string, string][] = [
  ["Which AI video model should I choose?", "HappyWan for movies with your own photos or long films, Seedance 2.6 or Magi 2 for cinematic scenes with dialogue, Kling 3 for realistic motion, PixVerse V7 for anime and Hailuo H3 for cartoons. If you are not sure, the studio suggests a model from your story."],
  ["Do I need a separate account for each model?", "No. Every model is available in the 7Stories studio with one account and one balance."],
  ["How are prices calculated?", "Each model has a price per second at each quality. The studio shows the exact price of your movie before you make it, and you only pay for the movies you make."],
  ["Which models make sound?", "HappyWan, Kling 4.5 Preview, Wan 3.0, Cinema Studio 4.0, Seedance 2.6, Muse Video 2 and Magi 2 make movies with sound, and Seedance 2.6 and Magi 2 add lip-synced dialogue."],
];

export default async function Models() {
  const samples = await modelSamples();
  const cards = modelCards(samples);
  return (
    <main className="sxPage">
      <JsonLd data={crumbsLd(base, [["7Stories", "/"], ["AI video models", "/models"]])} />
      <JsonLd data={faqLd(faq)} />
      <SiteHeader />
      <header className="sxIntro">
        <small>AI video models</small>
        <h1>The best AI video models, in one studio</h1>
        <p>
          Watch a sample from each model, compare what it does best and what a movie costs,
          then make your own with the one that fits your story.
        </p>
      </header>
      <ModelRow models={cards} />
      <section className="sxSeo">
        <h2>Compare the models</h2>
        <div className="sxTable">
          <table>
            <thead>
              <tr><th>Model</th><th>Best for</th><th>Longest shot</th><th>Qualities</th><th>10 seconds from</th></tr>
            </thead>
            <tbody>
              {modelPages.map((p) => {
                const m = videoModels[p.key];
                return (
                  <tr key={p.key}>
                    <td><a href={"/models/" + p.slug}><b>{m.label}</b></a><span>{p.maker}</span></td>
                    <td>{m.best}</td>
                    <td>{m.clip ? m.clip + " seconds" : "Up to 10 minutes"}</td>
                    <td>{qualities.filter((_, i) => m.rates[i] != null).join(", ")}</td>
                    <td>{modelPrices(p.key, 10)[0]?.[1]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          Shots longer than a model&apos;s longest shot are joined into one movie. HappyWan makes
          movies up to ten minutes; the other models make movies up to two minutes.
        </p>
      </section>
      <Faq items={faq} />
      <Related paths={["/ai-movie-maker", "/story-to-video", "/photo-to-video"]} />
      <Band title="Pick a model, make a movie." text="Write a few lines and see the price before anything is made." />
      <SiteFooter />
    </main>
  );
}
