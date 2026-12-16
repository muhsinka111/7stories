import FilmCard from "./FilmCard";
import { byCollection, type SiteMovie } from "@/lib/showcase";
import "./happywan.css";

const rel = (u: string) => new URL(u).pathname;
function Grid({ items, large = false }: { items: SiteMovie[]; large?: boolean }) {
  return (
    <div className={"hwGrid" + (large ? " hwGridLarge" : "")}>
      {items.map((m) => (
        <FilmCard
          key={m.id}
          href={m.path}
          title={m.title}
          genre={m.genre}
          seconds={m.seconds}
          kind={m.kind}
          poster={rel(m.poster)}
          video={rel(m.video)}
          large={large}
        />
      ))}
    </div>
  );
}
export function SiteHeader() {
  return (
    <header className="hwTop">
      <a className="hwBrand" href="/">
        <img src="/logo.svg" width="150" alt="7Stories" />
        <span>powered by HappyWan</span>
      </a>
      <nav>
        <a href="/#films">Films</a>
        <a href="/#shorts">New cuts</a>
        <a href="/#collections">Collections</a>
        <a href="/tutorials/first-movie">Tutorials</a>
        <a href="/credits">Buy minutes</a>
        <a href="/dashboard">My studio</a>
      </nav>
      <a className="hwCta" href="/dashboard?create=video">
        Make a movie
      </a>
    </header>
  );
}
export function SiteFooter() {
  return (
    <footer className="hwFoot">
      <p>
        7Stories is an independent, authorized reseller of HappyWan movie generation.
        HappyWan is a video model developed by Alibaba; 7Stories is not operated by Alibaba.
        Films shown were shared by @HappyWanAI and made by the credited creators; a few early clips use HappyHorse, the model that came before HappyWan.
      </p>
      <nav>
        <a href="/movies">All films</a>
        <a href="/credits">Buy minutes</a>
        <a href="/tutorials/first-movie">Tutorials</a>
        <a href="/docs">Docs</a>
        <a href="/faq">FAQ</a>
        <a href="/terms">Terms</a>
        <a href="/privacy">Privacy</a>
      </nav>
    </footer>
  );
}
export default function HappyWanHome({ films }: { films: SiteMovie[] }) {
  const full = films.filter((m) => m.kind === "full");
  const shorts = films.filter((m) => m.kind !== "full");
  const hero = full[0] ?? films[0];
  return (
    <main className="hw">
      <SiteHeader />
      <section className="hwHero">
        {hero && (
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={rel(hero.poster)}
            src={rel(hero.video)}
            aria-label={hero.description}
          />
        )}
        <div>
          <small>HAPPYWAN MOVIE STUDIO</small>
          <h1>Make movies and stories with HappyWan.</h1>
          <p>
            Complete 45-second scenes in a single take, up to 70 photo and video
            references, true-to-life or animated looks, and dialogue in dozens of
            languages. Write your story, add your cast and let HappyWan film it.
          </p>
          <div className="hwActions">
            <a className="hwCta" href="/dashboard?create=video">
              Create with HappyWan
            </a>
            <a className="hwGhost" href="/tutorials/first-movie">
              How to make your first movie 🍿
            </a>
          </div>
          <ul className="hwFacts">
            <li><b>45s</b> per single take</li>
            <li><b>70</b> references per scene</li>
            <li><b>1080p</b> with sound</li>
          </ul>
        </div>
      </section>
      {!films.length && (
        <section className="hwEmpty">
          <p>New HappyWan films are being prepared. Check back in a few minutes.</p>
        </section>
      )}
      {full.length > 0 && (
        <section id="films">
          <h2>Full films</h2>
          <p>Standout stories made end to end with HappyWan.</p>
          <Grid items={full} large />
        </section>
      )}
      {shorts.length > 0 && (
        <section id="shorts">
          <h2>New cuts</h2>
          <p>Short highlights, 10 to 60 seconds.</p>
          <Grid items={shorts.slice(0, 12)} />
          {shorts.length > 12 && (
            <a className="hwGhost hwMore" href="/movies">
              See all {films.length} films
            </a>
          )}
        </section>
      )}
      {films.length > 0 && (
        <section id="collections">
          <h2>Collections</h2>
          {byCollection(films).map((c) => (
            <div key={c.title} className="hwShelf">
              <h3>{c.title}</h3>
              <Grid items={c.items} />
            </div>
          ))}
        </section>
      )}
      <section id="how" className="hwHow">
        <h2>How it works</h2>
        <ol>
          <li>
            <b>Tell the story</b>
            Describe your movie or pick an idea. We help write the scenes.
          </li>
          <li>
            <b>Add your cast</b>
            Upload photos of people, pets, places or products as references.
          </li>
          <li>
            <b>HappyWan films it</b>
            Spend the minutes you bought, then download your movie in up to 1080p.
          </li>
        </ol>
        <div className="hwActions">
          <a className="hwCta" href="/dashboard?create=video">
            Start my movie
          </a>
          <a className="hwGhost" href="/tutorials/first-movie">
            Read the step-by-step tutorial 🎥
          </a>
          <a className="hwGhost" href="/credits">
            Buy HappyWan minutes
          </a>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
