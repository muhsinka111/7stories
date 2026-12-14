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
  Volume2,
  VolumeX,
  LayoutGrid,
} from "lucide-react";
import { films, seconds, concepts, genres } from "@/lib/films";
import { useBookmarks } from "./useBookmarks";
import Trailers from "./Trailers";
import StoryPaths from "./StoryPaths";
import Legend from "./Legend";
import MovieMaker from "./MovieMaker";

const features = [0, 12, 7, 11, 9, 10, 8, 5];

function Loop({
  id,
  stop,
  sound = false,
  onEnded,
}: {
  id: string;
  stop: boolean;
  sound?: boolean;
  onEnded?: () => void;
}) {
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
      loop={!onEnded}
      onEnded={onEnded}
      muted={!sound}
      playsInline
      preload={onEnded?"auto":"none"}
      style={onEnded?{backgroundImage:"url(/films/"+id+".webp)",backgroundSize:"cover",backgroundPosition:"center"}:undefined}
      poster={"/films/" + id + ".webp"}
      src={"/films/" + id + ".mp4"}
    />
  );
}
export default function Cinema({ ready }: { ready: boolean }) {
  const { ids: favorites, change, disabled, guest } = useBookmarks();
  const [sound, listen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [hero, select] = useState(0),
    [paused, pause] = useState(false),
    [menu, toggle] = useState(false),
    [saved, filter] = useState(false),
    [watch, play] = useState<number | null>(null),
    [make, create] = useState<number | null>(null),
    [first, scroll] = useState(0);
  const preview = useRef<HTMLDialogElement>(null),
    maker = useRef<HTMLDialogElement>(null);
  const current = films[hero],
    stop = paused || trailerOpen || watch !== null || make !== null;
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

    if (["#make", "#studio"].includes(location.hash)) start(-1);
    if (location.hash === "#saved") {
      filter(true);
      document.getElementById("movies")?.scrollIntoView();
    }
    if (location.hash === "#examples")
      document.getElementById("movies")?.scrollIntoView();
  }, []);
  const [genre, choose] = useState("All");
  const order = [
    0, 12, 13, 14, 11, 15, 16, 7, 1, 17, 8, 18, 6, 5, 9, 10, 4, 3, 2, 19,
  ].filter(
    (i) =>
      saved ||
      genre === "All" ||
      (genre === "Concepts"
        ? concepts.includes(films[i][0])
        : genres[genre]?.includes(films[i][2])),
  );
  const list = order
    .map((_, i) => order[(first + i) % order.length])
    .filter((i) => !saved || favorites.includes(films[i][0]));
  return (
    <main className="premiere">
      <header>
        <a className="brand7" href="/">
          <img src="/logo.svg" width="160" alt="7Stories" />
        </a>
        <nav className={menu ? "navOpen" : ""} onClick={() => toggle(false)}>
          <a href="#movies">Get ideas</a>
          <a href="#trailers">Trailers</a>
          <a href="#how">How it works</a>
          <a href="#legend">Our story</a>
          <a href="/credits">Pricing</a>
          <a href="/dashboard">
            <LayoutGrid />
            My studio
          </a>
        </nav>
        <div className="account">
          {guest === false ? (
            <a href="/dashboard?tab=billing">Credits</a>
          ) : (
            <a href="/login">Sign in</a>
          )}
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
        <Loop
          key={current[0]}
          id={current[0]}
          stop={stop}
          sound={sound}
          onEnded={() => {
            if (!stop)
              select(features[(features.indexOf(hero) + 1) % features.length]);
          }}
        />
        <div className="copy">
          <div className="season">
            {hero === 0 ? <Snowflake /> : <Clapperboard />}
            {hero === 0 ? "Christmas special" : current[2] + " film"}
          </div>
          <h1>
            Your story.
            <br />
            <em>Your movie.</em>
          </h1>
          <p>
            Start with a memory, a photo or a few words. Turn it into a movie or
            a story of your own.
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
            aria-label={sound ? "Mute movie" : "Play with sound"}
            aria-pressed={sound}
            onClick={() => {
              if (!sound) pause(false);
              listen(!sound);
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            aria-label={paused ? "Play previews" : "Pause previews"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <div>
            <strong>{current[1]}</strong>
            <div className="lines">
              {features.map((i) => (
                <button
                  key={i}
                  aria-label={"Feature " + films[i][1]}
                  aria-pressed={hero === i}
                  onClick={() => select(i)}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      <StoryPaths />
      <section id="movies">
        <div className="galleryTop">
          <h2>Get ideas</h2>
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
                  onClick={() =>
                    scroll((first + order.length - 1) % order.length)
                  }
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label="Next movies"
                  onClick={() => scroll((first + 1) % order.length)}
                >
                  <ArrowRight />
                </button>
              </>
            )}
          </div>
        </div>
        {!saved && (
          <div className="genres7">
            {["All", ...Object.keys(genres)].map((g) => (
              <button
                key={g}
                aria-pressed={genre === g}
                onClick={() => {
                  choose(g);
                  scroll(0);
                }}
              >
                {g}
              </button>
            ))}
          </div>
        )}
        <div className="movieGrid">
          {list.map((i) => {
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
                      {"0:" + String(seconds(id)).padStart(2, "0")}
                    </span>
                  </button>
                  <button
                    aria-label={"Save " + name}
                    aria-pressed={fav}
                    className="mark"
                    disabled={disabled}
                    onClick={() => change(id)}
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
                <small>
                  {cat} ·{" "}
                  {concepts.includes(id)
                    ? "Concept"
                    : i === 11
                      ? "HappyWan Prime"
                      : "HappyWan"}
                </small>
              </article>
            );
          })}
        </div>
        {!list.length && (
          <p>Save a movie with the bookmark icon to find it here.</p>
        )}
      </section>
      <Trailers onOpenChange={setTrailerOpen} />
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
              "Describe one moment, from a first dance to a dragon ride. Choose 2 seconds to 10 minutes.",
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
      <section className="uses7">
        <h2>What will you make next?</h2>
        <div>
          {[
            [
              8,
              "Podcast teaser",
              "Open with a punchline. Frame the speaker vertically for a 5-second Reel.",
            ],
            [
              6,
              "History in 15 seconds",
              "Write three facts. Pair each one with a scene and a short voiceover for YouTube Shorts.",
            ],
            [
              9,
              "Music video",
              "Start with your own lyric. Give the camera one move to follow through the chorus.",
            ],
          ].map(([i, title, desc]) => (
            <article key={i}>
              <button onClick={() => open(+i)}>
                <img
                  src={"/films/" + films[+i][0] + ".webp"}
                  alt={"Play " + title}
                />
                <Play />
              </button>
              <h3>{title}</h3>
              <p>{desc}</p>
              <button onClick={() => start(+i)}>
                Use this idea <ArrowUpRight />
              </button>
            </article>
          ))}
        </div>
      </section>
      <Legend paused={paused} />
      <div className="end7">
        <h2>Your turn to tell a story.</h2>
        <button className="primary" onClick={() => start(-1)}>
          Make my movie <ArrowRight />
        </button>
      </div>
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
              muted={!sound}
              playsInline
              controls
              loop
            />
            <div className="previewFoot">
              <div>
                <h2>{films[watch][1]}</h2>
                <p className="ideaBrief">{films[watch][3]}</p>
                <small>
                  {concepts.includes(films[watch][0])
                    ? "Concept preview"
                    : watch === 11
                      ? "HappyWan Prime"
                      : "HappyWan"}{" "}
                  · {seconds(films[watch][0])} seconds
                </small>
              </div>
              <a
                className="ghost"
                href={"/dashboard?create=text&sample=" + films[watch][0]}
              >
                Write a story
              </a>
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
