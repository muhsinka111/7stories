import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { FilmRow } from "@/components/FilmRow";
import { showcaseMovies } from "@/lib/showcase";
import { holiday, firstMovie, holidayOn, usd } from "@/lib/rates";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "AI Christmas Video From Your Family Photos | 7Stories",
  description:
    "Turn your family photos into a 15-second Christmas movie with sound for " +
    usd(holiday.cents) +
    ". Your first movie on 7Stories costs " +
    usd(firstMovie.cents) +
    ".",
  alternates: { canonical: "/christmas" },
  openGraph: {
    title: "AI Christmas Video From Your Family Photos | 7Stories",
    description: "Turn family photos into a Christmas movie with sound. Send it to grandparents or play it on Christmas morning.",
    url: "/christmas",
    locale: "en_US",
    siteName: "7Stories",
    images: ["/og-image.png"],
  },
};

// Opens the studio with a Christmas idea, 15 seconds at 720p on HappyWan.
const make = (brief: string) =>
  "/dashboard?create=video&brief=" +
  brief +
  "&duration=" +
  holiday.seconds +
  "&resolution=720p&videoModel=happywan";

const ideas = [
  {
    id: "xmas-morning",
    title: "Christmas morning",
    text: "Your kids racing down the stairs to a glowing tree, snow outside, one special present.",
  },
  {
    id: "xmas-santa",
    title: "Santa's visit",
    text: "Your child catches Santa in your living room and gets a magic snow globe.",
  },
  {
    id: "xmas-card",
    title: "Holiday card",
    text: "Your whole family waving Merry Christmas from a snowy cabin. Perfect for grandparents.",
  },
];

export default async function Christmas() {
  const on = holidayOn();
  const films = await showcaseMovies().catch(() => []);
  const shorts = films.filter((m) => m.kind !== "full" && m.seconds <= 32).slice(0, 12);
  return (
    <main className="sx">
      <SiteHeader />
      <section className="sxHero xmHero">
        <video autoPlay muted loop playsInline preload="auto" poster="/showcase/hero.jpg" src="/showcase/hero.mp4" aria-hidden="true" />
        <div className="sxHeroShade" />
        <div className="sxHeroText">
          <small>{on ? "Christmas offer · until January 1" : "Christmas movies"}</small>
          <h1>
            Your family.<br />
            <em>A Christmas movie.</em>
          </h1>
          <p>
            Upload a few family photos, pick an idea and 7Stories turns them into a
            cinematic Christmas movie with sound. Send it to grandparents, post it, or
            play it on the big screen on Christmas morning.
          </p>
          <div className="xmPrice">
            {on && (
              <div>
                <b>{usd(holiday.cents)}</b>
                <span>any movie up to {holiday.seconds} seconds, 480p or 720p</span>
              </div>
            )}
            <div>
              <b>{usd(firstMovie.cents)}</b>
              <span>your first movie, up to {firstMovie.seconds} seconds</span>
            </div>
          </div>
          <div className="sxActions">
            <a className="sxBtn sxBtnLg" href={make("xmas-morning")}>Make my Christmas movie</a>
            <a className="sxGhost sxBtnLg" href="#ideas">See ideas</a>
          </div>
        </div>
      </section>

      <section id="ideas" className="sxHow xmIdeas">
        <small>Pick an idea</small>
        <h2>Three Christmas movies to make tonight</h2>
        <ol>
          {ideas.map((idea, i) => (
            <li key={idea.id}>
              <b>{i + 1}</b>
              <h3>{idea.title}</h3>
              <p>{idea.text}</p>
              <a className="sxBtn sxBtnSm" href={make(idea.id)}>Make this movie</a>
            </li>
          ))}
        </ol>
        <p className="xmNote">Or write your own idea in the studio. Every idea works.</p>
      </section>

      <section className="sxHow">
        <small>How it works</small>
        <h2>Ready in minutes</h2>
        <ol>
          <li><b>1</b><h3>Pick an idea</h3><p>Start from a Christmas idea above or describe your own in a few lines.</p></li>
          <li><b>2</b><h3>Add family photos</h3><p>Upload photos of your kids, family or pets so they star in the movie.</p></li>
          <li><b>3</b><h3>Watch and share</h3><p>Your movie renders with sound. Download it and send it to everyone you love.</p></li>
        </ol>
      </section>

      {shorts.length > 0 && (
        <div className="sxRows">
          <FilmRow id="xmas-films" title="Made with 7Stories" items={shorts} />
        </div>
      )}

      <section className="sxBand">
        <div>
          <h2>Give a gift no one else can.</h2>
          <p>
            {on
              ? "A 15-second Christmas movie starring your family for " + usd(holiday.cents) + ". Offer ends January 1."
              : "A Christmas movie starring your family, made in minutes."}
          </p>
        </div>
        <div className="sxActions">
          <a className="sxBtn" href={make("xmas-morning")}>Make my Christmas movie</a>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
