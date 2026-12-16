import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import ScriptModes from "@/components/ScriptModes";
import "@/components/projects.css";

const title = "Free Movie Script & Prompt Generator | 7Stories";
const description =
  "Turn a rough idea into a title, logline, scene-by-scene script and a ready-to-film movie prompt. Free, then use it in the 7Stories studio whenever you like.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/script-generator" },
  openGraph: { title, description, url: "/script-generator", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
};
export default function ScriptGeneratorPage() {
  return (
    <main className="sxPage sgPage">
      <SiteHeader />
      <header className="sxIntro sgIntro">
        <small>Free tool · no minutes used</small>
        <h1>Script &amp; Prompt Generator</h1>
        <p>Tell us your idea in a few words. Our story director turns it into a polished script and the perfect movie prompt, ready to use whenever you want, or plans a whole film of up to 60 minutes in 6 sessions.</p>
      </header>
      <section className="sgWrap">
        <ScriptModes />
      </section>
      <SiteFooter />
    </main>
  );
}
