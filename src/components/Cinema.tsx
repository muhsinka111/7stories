"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Play,
  Pause,
  X,
  Menu,
  Bookmark,
  Images,
  Clapperboard,
  PenLine,
  Plus,
  Snowflake,
  LayoutGrid,
} from "lucide-react";
import { films } from "@/lib/films";
import { PLOTS } from "@/lib/plots";
import MovieMaker from "./MovieMaker";

function Loop({ id, stop }: { id: string; stop: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current!,
      observer = new IntersectionObserver(([entry]) => {
        if (!stop && entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      });
    observer.observe(el);
    return () => observer.disconnect();
  }, [stop]);
  return (
    <video
      ref={ref}
      loop
      muted
      playsInline
      preload="none"
      poster={"/films/" + id + ".webp"}
      src={"/films/" + id + ".mp4"}
    />
  );
}
export default function Cinema({ ready }: { ready: boolean }) {
  const [hero, select] = useState(0),
    [paused, pause] = useState(false),
    [menu, toggle] = useState(false),
    [favorites, save] = useState<string[]>([]),
    [saved, filter] = useState(false),
    [watch, play] = useState<number | null>(null),
    [make, create] = useState<number | null>(null),
    [first, scroll] = useState(0);
  const preview = useRef<HTMLDialogElement>(null),
    maker = useRef<HTMLDialogElement>(null);
  const current = films[hero],
    stop = paused || watch !== null || make !== null;
  function start(i: number) {
    preview.current?.close();
    create(i);
    maker.current?.showModal();
  }
  function open(i: number) {
    play(i);
    preview.current?.showModal();
  }
  useEffect(() => {
    pause(matchMedia("(prefers-reduced-motion: reduce)").matches);
    save(JSON.parse(localStorage.getItem("seven.saved") || "[]"));
    if (["#make", "#studio"].includes(location.hash)) start(-1);
    if (location.hash === "#examples")
      document.getElementById("movies")?.scrollIntoView();
  }, []);
  const order = [1, 4, 3, 2, 0];
  const list = order
    .map((_, i) => order[(first + i) % order.length])
    .filter((i) => !saved || favorites.includes(films[i][0]));
  return (
    <main className="premiere">
      <header>
        <a className="brand7" href="/">
          <img src="/logo-icon.svg" alt="7" />
          stories
        </a>
        <nav className={menu ? "navOpen" : ""} onClick={() => toggle(false)}>
          <a href="#movies">Movies</a>
          <a href="#how">How it works</a>
          <a href="/credits">Pricing</a>
          <a href="/dashboard">
            <LayoutGrid />
            My studio
          </a>
        </nav>
        <div className="account">
          <a href="/login">Sign in</a>
          <button className="primary" onClick={() => start(-1)}>
            <Plus />
            Create movie
          </button>
          <button aria-label="Menu" onClick={() => toggle(!menu)}>
            <Menu />
          </button>
        </div>
      </header>
      <section className="bill" data-film={current[0]}>
        <Loop key={current[0]} id={current[0]} stop={stop} />
        <div className="copy">
          <div className="season">
            {hero === 0 ? <Snowflake /> : <Clapperboard />}
            {hero === 0 ? "Christmas special" : current[2] + " film"}
          </div>
          <h1>
            Your photos.
            <br />
            <em>Your movie.</em>
          </h1>
          <p>
            Upload your photos, tell your story, and star in your own AI movie.
          </p>
          <div className="pair">
            <button className="primary" onClick={() => start(hero)}>
              <Images />
              Make my movie
            </button>
            <button className="ghost" onClick={() => open(hero)}>
              <Play fill="currentColor" />
              Watch sample
            </button>
          </div>
        </div>
        <div className="featureControls">
          <button
            aria-label={paused ? "Play previews" : "Pause previews"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <div>
            <strong>{current[1]}</strong>
            <div className="lines">
              {films.map((f, i) => (
                <button
                  key={i}
                  aria-label={"Feature " + f[1]}
                  aria-pressed={hero === i}
                  onClick={() => select(i)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      <section id="movies">
        <div className="galleryTop">
          <h2>Made with 7stories</h2>
          <div>
            <button
              className="favorites"
              aria-label="Saved movies"
              aria-pressed={saved}
              onClick={() => filter(!saved)}
            >
              <Bookmark fill={saved ? "currentColor" : "none"} />
              Saved
            </button>
            {!saved && (
              <>
                <button
                  aria-label="Previous movies"
                  onClick={() => scroll((first + 4) % 5)}
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label="Next movies"
                  onClick={() => scroll((first + 1) % 5)}
                >
                  <ArrowRight />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="movieGrid">
          {list.slice(0, saved ? 5 : 4).map((i) => {
            const [id, name, cat] = films[i],
              fav = favorites.includes(id);
            return (
              <article key={id}>
                <div className="shot">
                  <button
                    className="frame"
                    aria-label={"Play " + name}
                    onClick={() => open(i)}
                  >
                    <Loop id={id} stop={stop} />
                    <span>
                      <Play fill="white" />
                      {i ? "0:05" : "0:10"}
                    </span>
                  </button>
                  <button
                    aria-label={"Save " + name}
                    aria-pressed={fav}
                    className="mark"
                    onClick={() => {
                      const v = fav
                        ? favorites.filter((x) => x !== id)
                        : [...favorites, id];
                      save(v);
                      localStorage.setItem("seven.saved", JSON.stringify(v));
                    }}
                  >
                    <Bookmark fill={fav ? "white" : "none"} />
                  </button>
                </div>
                <div className="caption">
                  <button onClick={() => open(i)}>{name}</button>
                  <button
                    aria-label={"Make a " + cat + " movie"}
                    onClick={() => start(i)}
                  >
                    <ArrowUpRight />
                  </button>
                </div>
                <small>{cat} · Studio sample</small>
              </article>
            );
          })}
        </div>
        {!list.length && (
          <p>Save a movie with the bookmark icon to find it here.</p>
        )}
      </section>
      <section id="how">
        <h2>How it works</h2>
        <div>
          {[
            [
              Images,
              "Choose your cast",
              "Add up to 50 photos of people, pets and places. Put your main character first.",
            ],
            [
              PenLine,
              "Tell your story",
              "Describe one moment, from a first dance to a dragon ride. Choose five or ten seconds.",
            ],
            [
              Clapperboard,
              "Make your movie",
              "Choose a frame for your screen. HappyWan brings your scene to life in motion.",
            ],
          ].map(([Icon, title, body], i) => (
            <article key={i}>
              <Icon />
              <h3>{String(title)}</h3>
              <p>{String(body)}</p>
            </article>
          ))}
        </div>
        <button className="primary" onClick={() => start(-1)}>
          Start my story
          <ArrowUpRight />
        </button>
      </section>
      <section id="plots">
        <h2>Why seven stories?</h2>
        <p>
          Long before cinema, a storyteller could send someone into the woods
          and bring them home changed. Christopher Booker called this Voyage and
          Return. Explore his seven plots and choose one for your script.
        </p>
        {PLOTS.map((p, i) => (
          <details key={p.key}>
            <summary>
              0{i + 1}　{p.title}
            </summary>
            <p>
              {p.oneLiner}{" "}
              {
                [
                  "A child faces the frost giant who stole the village fire.",
                  "A stray becomes the town’s celebrated sleigh dog.",
                  "Two friends cross the mountains to return a lost present.",
                  "A girl steps inside a snow globe and returns home ready to forgive.",
                  "Mixed-up gift tags bring two feuding families to the same table.",
                  "A king hoards every candle and spends the longest night alone.",
                  "A lonely toymaker opens his shutters and welcomes the village in.",
                ][i]
              }
            </p>
            <a href={"/dashboard?create=text&plot=" + p.key}>
              Write this story <ArrowRight />
            </a>
          </details>
        ))}
      </section>
      <footer>
        <a href="/dashboard">My studio</a>
        <a href="/templates">Templates</a>
        <a href="/credits">Pricing</a>
        <a href="/tutorials">Tutorials</a>
        <a href="/docs">Docs</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </footer>
      <dialog
        ref={preview}
        onClose={() => play(null)}
        onClick={(e) => {
          if (e.target === preview.current) preview.current.close();
        }}
      >
        {watch !== null && (
          <div>
            <button
              aria-label="Close preview"
              className="close"
              onClick={() => preview.current?.close()}
            >
              <X />
            </button>
            <video
              src={"/films/" + films[watch][0] + ".mp4"}
              autoPlay
              muted
              playsInline
              controls
              loop
            />
            <div className="previewFoot">
              <div>
                <h2>{films[watch][1]}</h2>
                <small>
                  7stories studio sample · HappyWan · {watch ? "5" : "10"}{" "}
                  seconds
                </small>
              </div>
              <button className="primary" onClick={() => start(watch)}>
                Make my version
                <ArrowUpRight />
              </button>
            </div>
          </div>
        )}
      </dialog>
      <dialog className="creator" ref={maker} onClose={() => create(null)}>
        <button
          className="close"
          aria-label="Close creator"
          onClick={() => maker.current?.close()}
        >
          <X />
        </button>
        {make !== null && <MovieMaker index={make} ready={ready} />}
      </dialog>
    </main>
  );
}
