import { SiteHeader, SiteFooter } from "./SiteChrome";
import { FilmRow } from "./FilmRow";
import { categoryRows, trendingFilms, type SiteMovie } from "@/lib/showcase";
import FilmCard from "./FilmCard";

function Cta({ title, text }: { title: string; text: string }) {
  return (
    <section className="sxBand">
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="sxActions">
        <a className="sxBtn" href="/dashboard?create=video">Make a movie</a>
        <a className="sxGhost" href="/credits">See minute packs</a>
      </div>
    </section>
  );
}
export default function HomePage({ films }: { films: SiteMovie[] }) {
  const rows = categoryRows(films);
  const first = rows.slice(0, 3), rest = rows.slice(3);
  const trending = trendingFilms(films);
  return (
    <main className="sx">
      <SiteHeader />
      {trending.length > 0 && (
        <section className="sxTrend" id="trending">
          <div className="sxTrendHead">
            <h2><span aria-hidden="true">🔥</span> Trending now</h2>
            <small>New this week</small>
          </div>
          <div className="sxTrendGrid">
            {trending.map((m, i) => (
              <div key={m.id} className="sxTrendItem">
                <span className="sxTrendRank" aria-hidden="true">{i + 1}</span>
                <FilmCard href={m.path} title={m.title} genre={m.genre} seconds={m.seconds}
                  kind={m.kind} thumb={m.thumb} preview={m.preview} large />
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="sxHero">
        <video autoPlay muted loop playsInline preload="auto" poster="/showcase/hero.jpg" src="/showcase/hero.mp4" aria-hidden="true" />
        <div className="sxHeroShade" />
        <div className="sxHeroText">
          <small>The 7Stories movie studio</small>
          <h1>Your idea.<br /><em>A real movie.</em></h1>
          <p>
            Write a few lines, add your cast and 7Stories turns it into a cinematic
            film with sound. No crew, no editing. Buy minutes and start making movies today.
          </p>
          <div className="sxActions">
            <a className="sxBtn sxBtnLg" href="/dashboard?create=video">Make a movie</a>
            <a className="sxGhost sxBtnLg" href="#rows">Watch films</a>
          </div>
          <ul className="sxFacts">
            <li><b>45s</b> scenes in one take</li>
            <li><b>1080p</b> with sound</li>
            <li><b>Any</b> style or genre</li>
          </ul>
        </div>
      </section>
      <nav className="sxChips" aria-label="Categories">
        {rows.map((r) => (
          <a key={r.id} href={"#row-" + r.id}>{r.title}</a>
        ))}
      </nav>
      <div id="rows" className="sxRows">
        {!films.length && <p className="sxEmpty">New films are being prepared. Check back in a few minutes.</p>}
        {first.map((r) => <FilmRow key={r.id} {...r} />)}
      </div>
      {films.length > 0 && (
        <Cta title="Your story could be next." text="Every film here started as a few lines of text. Yours can be on screen in minutes." />
      )}
      <div className="sxRows">
        {rest.map((r) => <FilmRow key={r.id} {...r} large={r.id === "full"} />)}
        {films.length > 0 && (
          <p className="sxMore"><a href="/movies">Browse all {films.length} films →</a></p>
        )}
      </div>
      <section id="how" className="sxHow">
        <small>How it works</small>
        <h2>From idea to movie in three steps</h2>
        <ol>
          <li><b>1</b><h3>Tell the story</h3><p>Describe your movie in a few lines, or pick an idea. We help you write the scenes.</p></li>
          <li><b>2</b><h3>Add your cast</h3><p>Upload photos of people, pets, places or products so they star in your film.</p></li>
          <li><b>3</b><h3>Watch it come to life</h3><p>Spend your minutes, then download your movie in up to 1080p and share it anywhere.</p></li>
        </ol>
        <div className="sxActions sxCenter">
          <a className="sxBtn" href="/dashboard?create=video">Start my movie</a>
          <a className="sxGhost" href="/tutorials/first-movie">Step-by-step tutorial</a>
        </div>
      </section>
      <section id="story" className="sxStory">
        <div className="sxStoryHead">
          <small>The 7Stories story</small>
          <h2>Every idea deserves to be a movie.</h2>
        </div>
        <div className="sxStoryBody">
          <p>
            The best stories aren’t only in Hollywood. They live in bedtime stories, family
            photos, group chats, product ideas and daydreams. Most of them never get made,
            because making a movie has always needed a crew, a budget and months of work.
          </p>
          <p>
            7Stories exists to change that. We are a movie studio with one product: you bring
            the idea, and we turn it into a cinematic film with a cast, camera moves, lighting
            and sound. No software to learn, no timeline to edit.
          </p>
          <p>
            Paying is just as simple. Buy minutes, spend them on the movies you want to make,
            and keep everything you create.
          </p>
          <span className="sxSign">— The 7Stories team</span>
        </div>
        <ul className="sxPillars">
          <li><h3>One product</h3><p>A movie and story studio that does one thing, and does it well.</p></li>
          <li><h3>Buy minutes</h3><p>Pay once for the minutes you need. No subscriptions to juggle.</p></li>
          <li><h3>Your film</h3><p>Download in up to 1080p and share it anywhere you like.</p></li>
        </ul>
      </section>
      <Cta title="Ready for your first movie?" text="Create a free account, pick a minute pack and make something worth watching." />
      <SiteFooter />
    </main>
  );
}
