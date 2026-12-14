"use client";
import Snow from "@/components/Snow";
import { useEffect, useRef, useState } from "react";
import {
  Compass,
  Image as Picture,
  Video,
  BookOpen,
  LayoutGrid,
  ArrowUpRight,
  Snowflake,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Search,
  X,
  Sparkles,
  Clapperboard,
  Menu,
  ArrowRight,
  Film,
} from "lucide-react";
import { PLOTS } from "@/lib/plots";
import "./cinema.css";
import { films } from "@/lib/films";
const slides = [6, 1, 2];
const categories = ["All", "Animation", "Fashion", "Fantasy", "Automotive"];
const studio = (id: string) => "/dashboard?create=video&sample=" + id;
function Motion({ id, paused = false }: { id: string; paused?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !paused) v.play().catch(() => {});
      else v.pause();
    });
    observer.observe(v);
    return () => observer.disconnect();
  }, [paused]);
  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={"/films/" + id + ".webp"}
      src={"/films/" + id + ".mp4"}
    />
  );
}
export default function Home() {
  const [slide, S] = useState(0),
    [paused, P] = useState(false),
    [filter, F] = useState("All"),
    [query, Q] = useState(""),
    [saved, B] = useState<string[]>([]),
    [selected, M] = useState(6),
    [mobile, N] = useState(false),
    [search, H] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    P(matchMedia("(prefers-reduced-motion: reduce)").matches);
    B(JSON.parse(localStorage.getItem("seven.saved") || "[]"));
    if (["#make", "#studio"].includes(location.hash))
      location.replace("/dashboard?create=video");
    if (location.hash === "#examples")
      document.querySelector("#explore")?.scrollIntoView();
  }, []);
  const hero = slides[slide],
    film = films[hero],
    current = films[selected];
  function preview(i: number) {
    M(i);
    modal.current?.showModal();
    requestAnimationFrame(() =>
      modal.current
        ?.querySelector("video")
        ?.play()
        .catch(() => {}),
    );
  }
  function bookmark(id: string) {
    const list = saved.includes(id)
      ? saved.filter((k) => k !== id)
      : [...saved, id];
    B(list);
    localStorage.setItem("seven.saved", JSON.stringify(list));
  }
  const results = films.filter(
    ([id, title, cat]) =>
      (filter === "All" ||
        filter === cat ||
        (filter === "Saved" && saved.includes(id))) &&
      (title + " " + cat).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main className="cinema">
      <header>
        <a className="word" href="/">
          <img src="/logo-icon.svg" alt="7" />
          stories
        </a>
        <nav className={mobile ? "opened" : ""} onClick={() => N(false)}>
          <a href="#explore">
            <Compass />
            Explore
          </a>
          <a href="/dashboard?create=image">
            <Picture />
            Image
          </a>
          <a href="/dashboard?create=video">
            <Video />
            Video
          </a>
          <a href="/dashboard?create=text">
            <Clapperboard />
            Story Studio
          </a>
          <a href="#plots">
            <BookOpen />
            Learn
          </a>
        </nav>
        <div className="actions">
          <a href="/login">Sign in</a>
          <a href="/dashboard" className="light">
            <LayoutGrid />
            Dashboard
          </a>
          <button aria-label="Menu" onClick={() => N(!mobile)}>
            <Menu />
          </button>
        </div>
      </header>
      <section
        className="feature"
        onPointerMove={(e) => {
          const el = e.currentTarget;
          el.style.setProperty(
            "--dx",
            (e.clientX / innerWidth - 0.5) * 22 + "px",
          );
          el.style.setProperty(
            "--dy",
            ((e.clientY - el.getBoundingClientRect().top) / el.clientHeight -
              0.5) *
              14 +
              "px",
          );
        }}
      >
        <div className="scene" key={film[0]}>
          <Motion id={film[0]} paused={paused} />
        </div>
        {!paused && slide === 0 && <Snow />}
        <div className="script" key={slide}>
          <small>
            {slide ? <Film /> : <Snowflake />}
            {slide ? "Featured short" : "Holiday special"}
          </small>
          <h1>
            {slide ? film[1] : "Your Christmas movie."}
            <br />
            <em>
              {["Starring you.", "Beyond the clouds.", "Born to fly."][slide]}
            </em>
          </h1>
          <p>
            {slide
              ? film[3]
              : "Turn your family photos into a magical animated film."}
          </p>
          <div className="buttons">
            <a className="lime" href={studio(film[0])}>
              {slide ? "Use template" : "Create my movie"}
              <ArrowUpRight />
            </a>
            <button onClick={() => preview(hero)}>
              <Play fill="white" />
              Watch preview
            </button>
          </div>
        </div>
        <div className="transport">
          <button
            aria-label={paused ? "Play motion" : "Pause motion"}
            onClick={() => P(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <button
            aria-label="Previous feature"
            onClick={() => S((slide + 2) % 3)}
          >
            <ChevronLeft />
          </button>
          {slides.map((v, i) => (
            <button
              key={v}
              aria-label={"Feature " + (i + 1)}
              className={"dot " + (i === slide ? "on" : "")}
              onClick={() => S(i)}
            />
          ))}
          <button aria-label="Next feature" onClick={() => S((slide + 1) % 3)}>
            <ChevronRight />
          </button>
        </div>
      </section>
      <section id="explore">
        <div className="bar">
          <h2>Explore</h2>
          <div className="tabs">
            {categories.map((c) => (
              <button key={c} aria-pressed={filter === c} onClick={() => F(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="tools">
            <button
              aria-label="Search gallery"
              onClick={() => {
                H(!search);
                Q("");
              }}
            >
              <Search />
            </button>
            <button
              aria-label="Saved films"
              aria-pressed={filter === "Saved"}
              onClick={() => F(filter === "Saved" ? "All" : "Saved")}
            >
              <Bookmark />
            </button>
          </div>
        </div>
        {search && (
          <input
            autoFocus
            value={query}
            placeholder="Search films or styles"
            onChange={(e) => Q(e.target.value)}
          />
        )}
        <div className="posters">
          {results.map((f) => (
            <article key={f[0]}>
              <button
                className="screen"
                onClick={() => preview(films.indexOf(f))}
              >
                <Motion id={f[0]} paused={paused} />
                <span>
                  <Play size={12} fill="white" />
                  0:06
                </span>
                <strong>{f[1]}</strong>
              </button>
              <button
                aria-label={"Save " + f[1]}
                aria-pressed={saved.includes(f[0])}
                className="save"
                onClick={() => bookmark(f[0])}
              >
                <Bookmark
                  fill={saved.includes(f[0]) ? "currentColor" : "none"}
                />
              </button>
            </article>
          ))}
        </div>
        {!results.length && (
          <p>
            {filter === "Saved"
              ? "Bookmark a film to find it here."
              : "No matching films."}{" "}
            <button
              onClick={() => {
                Q("");
                F("All");
              }}
            >
              Show all
            </button>
          </p>
        )}
      </section>
      <section id="plots">
        <small>
          <BookOpen />
          The 7stories film school
        </small>
        <h2>Seven ways to tell a story</h2>
        <p>
          Long before the camera, storytellers gathered around the fire. A child
          left home, crossed a forest and came back changed. Christopher Booker
          called that pattern Voyage and Return. His seven plots give us seven
          ways to tell the same Christmas tale.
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
                  "A forgotten stray becomes the town’s celebrated sleigh dog.",
                  "Two friends cross the mountains to return a lost present.",
                  "A girl steps inside a snow globe and returns home ready to forgive.",
                  "A dozen mixed-up gift tags bring two feuding families to the same table.",
                  "A king hoards every candle and spends the longest night alone.",
                  "A lonely toymaker opens his shutters and welcomes the village in.",
                ][i]
              }
            </p>
            <a href={"/dashboard?create=text&plot=" + p.key}>
              Write this plot <ArrowRight />
            </a>
          </details>
        ))}
      </section>
      <footer>
        <a href="/docs">Docs</a>
        <a href="/templates">Templates</a>
        <a href="/tutorials">Tutorials</a>
        <a href="/credits">Credits</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </footer>
      <dialog
        ref={modal}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
        onClose={() => modal.current?.querySelector("video")?.pause()}
      >
        <button
          aria-label="Close"
          className="close"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        <video
          key={current[0]}
          src={"/films/" + current[0] + ".mp4"}
          controls
          muted
          playsInline
          loop
          ref={(el) => {
            if (el && modal.current?.open) el.play().catch(() => {});
          }}
        />
        <div>
          <h2>{current[1]}</h2>
          <p>{current[3]}</p>
          <a className="lime" href={studio(current[0])}>
            <Sparkles />
            Use template
          </a>
        </div>
      </dialog>
    </main>
  );
}
