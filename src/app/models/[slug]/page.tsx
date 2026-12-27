import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { Band, Faq, JsonLd, crumbsLd, faqLd } from "@/components/SeoBlocks";
import { modelSamples } from "@/lib/showcase";
import { modelPages, modelPageBySlug, modelPrices } from "@/lib/seoPages";
import { videoModels, qualities } from "@/lib/rates";
import { base } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export const dynamicParams = false;
export function generateStaticParams() {
  return modelPages.map((p) => ({ slug: p.slug }));
}
async function load({ params }: Props) {
  const { slug } = await params;
  const p = modelPageBySlug[slug] ?? notFound();
  return { p, m: videoModels[p.key] };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { p } = await load(props);
  const title = p.title + " | 7Stories";
  const url = "/models/" + p.slug;
  return {
    title,
    description: p.description,
    alternates: { canonical: url },
    openGraph: { title, description: p.description, url, locale: "en_US", siteName: "7Stories" },
    twitter: { card: "summary_large_image", title, description: p.description },
  };
}
const logos: Record<string, string> = {
  happywan: "alibabacloud", seedance26: "bytedance", seedance: "bytedance", muse: "meta",
  magi: "magi", kling: "kling", pixverse: "pixverse", hailuo: "hailuo",
  grok: "grok", ltx: "lightricks", kling45: "kling", wan3: "wan", cinema: "higgsfield",
};
const lengths = [5, 10, 30, 60];

export default async function ModelPage(props: Props) {
  const { p, m } = await load(props);
  const sample = (await modelSamples())[p.key];
  const make = "/dashboard?create=video&videoModel=" + p.key;
  const offered = qualities.filter((_, i) => m.rates[i] != null);
  const from = modelPrices(p.key, 10)[0]?.[1];
  const faq: [string, string][] = [
    ["How much does a " + m.label + " video cost?", "A 10-second " + m.label + " movie starts at " + from + " (" + offered[0] + "). The studio shows the exact price for your length and quality before you make it."],
    ["How long can a " + m.label + " movie be?", (m.clip ? "Each shot is up to " + m.clip + " seconds, and 7Stories joins shots into movies of up to " : "Movies run from " + m.min + " seconds up to ") + (m.max >= 60 ? m.max / 60 + " minutes." : m.max + " seconds.")],
    ["Which qualities does " + m.label + " offer?", m.label + " renders in " + offered.join(", ") + "."],
    ...(p.sound ? [["Does " + m.label + " make sound?", "Yes. " + m.label + " makes movies with sound."] as [string, string]] : []),
    ["Do I need a " + p.maker + " account?", "No. You use " + m.label + " inside the 7Stories studio with your 7Stories account."],
  ];
  const others = modelPages.filter((o) => o.key !== p.key);
  return (
    <main className="sxPage">
      <JsonLd data={crumbsLd(base, [["7Stories", "/"], ["AI video models", "/models"], [m.label, "/models/" + p.slug]])} />
      <JsonLd data={faqLd(faq)} />
      <SiteHeader />
      <section>
        <article className="sxWatch sxModelHero">
          {sample ? (
            <video controls muted playsInline preload="metadata" poster={sample.thumb} src={sample.video}
              aria-label={m.label + " sample video"} />
          ) : (
            <div className="sxModelArt" aria-hidden="true">
              <img src={"/models/" + (logos[p.key] ?? "7stories") + ".svg"} alt="" width={96} height={96} />
              <b>{m.label}</b>
            </div>
          )}
          <div>
            <small><a href="/models">AI video models</a> · {p.maker}</small>
            <h1>{m.label} AI video generator</h1>
            <p>{p.description}</p>
            <ul className="sxFactList">
              <li><b>{m.clip ? m.clip + "s" : "10 min"}</b> longest {m.clip ? "shot" : "movie"}</li>
              <li><b>{offered[offered.length - 1]}</b> top quality</li>
              <li><b>{from}</b> for 10 seconds</li>
            </ul>
            <div className="sxActions">
              <a className="sxBtn" href={make}>Make a movie with {m.label}</a>
              <a className="sxGhost" href="/models">Compare models</a>
            </div>
          </div>
        </article>
      </section>
      <section className="sxSeo">
        <h2>About {m.label}</h2>
        {p.intro.map((t) => <p key={t}>{t}</p>)}
        <h2>What {m.label} is best at</h2>
        <ul className="sxGoodFor">
          {p.goodFor.map(([h, t]) => <li key={h}><h3>{h}</h3><p>{t}</p></li>)}
        </ul>
        <h2>{m.label} prices</h2>
        <div className="sxTable">
          <table>
            <thead><tr><th>Length</th>{offered.map((q) => <th key={q}>{q}</th>)}</tr></thead>
            <tbody>
              {lengths.filter((s) => s >= m.min && s <= m.max).map((s) => {
                const prices = Object.fromEntries(modelPrices(p.key, s));
                return (
                  <tr key={s}><td>{s} seconds</td>{offered.map((q) => <td key={q}>{prices[q]}</td>)}</tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>Prices are for one movie, shown before you make it. No subscription.</p>
        <h2>Tip for better results</h2>
        <p>{p.tip}</p>
      </section>
      <Faq items={faq} />
      <section className="sxRelated">
        <h2>Other AI video models</h2>
        <ul>
          {others.map((o) => <li key={o.key}><a href={"/models/" + o.slug}>{videoModels[o.key].label} →</a></li>)}
        </ul>
      </section>
      <Band title={"Make your movie with " + m.label + "."} text="Write a few lines, choose the length and quality, and see the price first." href={make} label="Make a movie" />
      <SiteFooter />
    </main>
  );
}
