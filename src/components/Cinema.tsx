"use client";
import { collections, descriptions, filmPath } from "@/lib/catalog";
import { briefs } from "@/lib/briefs";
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
import {
  films,
  seconds,
  concepts,
  genres,
  highlights,
  sampleLabel,
} from "@/lib/films";
import { useBookmarks } from "./useBookmarks";
import Trailers from "./Trailers";
import StoryPaths from "./StoryPaths";
import Legend from "./Legend";
import { quote, usd, preview as teaser } from "@/lib/rates";

const newCuts = Object.keys(highlights).map((id) =>
  films.findIndex((f) => f[0] === id),
);
const features = [
  "crossroads",
  "sleigh",
  "sleepyhead",
  "showdown",
  "rewind",
  "getawaycar",
  "encore",
  "poolside",
  "reboot",
  "helmet",
  "tiny",
  "greenlight",
].map((id) => films.findIndex((f) => f[0] === id));
const fromPrice = usd(quote(teaser).max);
const offers = [
  {
    name: "Teaser",
    note: "A first look at your story",
    duration: 5,
    resolution: "480p",
    film: "crossroads",
  },
  {
    name: "Short film",
    note: "Room for a full moment, sharper picture",
    duration: 10,
    resolution: "720p",
    film: "showdown",
    pick: true,
  },
  {
    name: "Premiere cut",
    note: "Our sharpest picture for the big screen",
    duration: 10,
    resolution: "1080p",
    film: "encore",
  },
].map((o) => ({
  ...o,
  price: usd(
    quote({ ...teaser, duration: o.duration, resolution: o.resolution }).max,
  ),
}));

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
      aria-label={descriptions[id][0]}
      loop={!onEnded}
      onEnded={onEnded}
      muted={!sound}
      playsInline
      preload={onEnded ? "auto" : "none"}
      style={
        onEnded
          ? {
              backgroundImage: "url(/films/" + id + ".webp)",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
      poster={"/films/" + id + ".webp"}
      src={"/films/" + id + ".mp4"}
    />
  );
}
export default function Cinema() {
  const { ids: favorites, change, disabled, guest } = useBookmarks();
  const [sound, listen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [hero, select] = useState(features[0]),
    [paused, pause] = useState(false),
    [menu, toggle] = useState(false),
    [saved, filter] = useState(false),
    [watch, play] = useState<number | null>(null),
    [first, scroll] = useState(0);
  const preview = useRef<HTMLDialogElement>(null);
  const current = films[hero],
    stop = paused || trailerOpen || watch !== null;
  function start(i: number) {
    preview.current?.close();
    location.assign(
      i >= 0
        ? "/dashboard?tab=remix&source=" + films[i][0]
        : "/dashboard?create=video",
    );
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
  const [limit, more] = useState(12);
  const [genre, choose] = useState("All");
  useEffect(() => {
    function showCuts() {
      if (location.hash !== "#new-cuts") return;
      filter(false);
      choose("New cuts");
      scroll(0);
      document.getElementById("movies")?.scrollIntoView();
    }
    showCuts();
    window.addEventListener("hashchange", showCuts);
    return () => window.removeEventListener("hashchange", showCuts);
  }, []);
  const order = Array.from(
    new Set([...features.slice(0, 4), ...newCuts, ...films.map((_, i) => i)]),
  ).filter(
    (i) =>
      saved ||
      genre === "All" ||
      (genre === "New cuts"
        ? newCuts.includes(i)
        : genre === "Concepts"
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
          <a href="#collections">Collections</a>
          <a href="#new-cuts">New cuts</a>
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
            <a href="/dashboard?tab=billing">Balance</a>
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
      <section
        className="bill"
        data-film={current[0]}
        data-cut={
          highlights[current[0]]?.portrait
            ? "portrait"
            : highlights[current[0]]
              ? "wide"
              : undefined
        }
      >
        {highlights[current[0]] && (
          <img
            aria-hidden="true"
            alt=""
            className="cutBackdrop"
            src={"/films/" + current[0] + ".webp"}
          />
        )}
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
            {hero === 0
              ? "Christmas special"
              : highlights[current[0]]
                ? current[2] + " · " + seconds(current[0]) + "s"
                : current[2] + " film"}
          </div>
          <h1>
            {highlights[current[0]] ? (
              <>
                {current[1].split(" ").slice(0, -1).join(" ")}
                <br />
                <em>{current[1].split(" ").at(-1)}</em>
              </>
            ) : (
              <>
                Your story.
                <br />
                <em>Your movie.</em>
              </>
            )}
          </h1>
          <p>
            {(
              {
                crossroads:
                  "Two drivers. One red light in the middle of nowhere. Turn your own road trip into a comedy.",
                sleepyhead:
                  "A sleepy kid has a plan to stay in bed. Dad has other ideas.",
                showdown:
                  "A shadow rises through the smoke. Give your hero a final showdown.",
                rewind:
                  "One old tape brings a whole Christmas morning back to life.",
                getawaycar:
                  "A red convertible, an open road and a party at the other end.",
                encore:
                  "Two hands meet in a garden. A mask hides the rest of the story.",
                poolside:
                  "Our hero surfaces from a mission just in time for a poolside drink.",
                greenlight:
                  "Night falls on a traffic jam. Someone decides to start a party.",
                morning:
                  "A little girl, her dad and the small morning ritual she’ll remember forever.",
                double:
                  "Two pairs of footsteps. One very familiar expression. Who taught her that?",
                reunion:
                  "One glance across the room brings back a whole summer of secrets.",
                player:
                  "He’s one win from a new record. Someone behind him has other plans.",
                pancakes:
                  "A kitchen confession catches Dad completely off guard.",
                rome: "Trace the rise of an empire through the streets of ancient Rome.",
                espresso:
                  "A coffee cup and a shark race through traffic on a mission to catch a thief.",
                reboot:
                  "A maker flips the switch. Two eyes open in the green glow of a screen.",
                helmet:
                  "After saving every coin, a cyclist finally tries on the helmet of his dreams.",
                tiny: "A visitor small enough to fit on a fingertip finds a friend in a quiet kitchen.",
              } as Record<string, string>
            )[current[0]] ??
              "Make your own movie from a photo, a memory or a few words. Start with a five-second scene for " +
                fromPrice +
                "."}
          </p>
          <div className="pair">
            <button className="primary" onClick={() => start(-1)}>
              <Images />
              Create my own movie
            </button>
            <button className="ghost" onClick={() => open(hero)}>
              <Play fill="currentColor" />
              Watch sample
            </button>
          </div>
          <form
            className="ask7"
            onSubmit={(e) => {
              e.preventDefault();
              const idea = String(
                new FormData(e.currentTarget).get("idea") || "",
              ).trim();
              if (idea) sessionStorage.setItem("own28", idea);
              location.assign(
                "/dashboard?create=video" + (idea ? "&from=remix" : ""),
              );
            }}
          >
            <input
              name="idea"
              aria-label="Describe your movie"
              placeholder="Describe your movie in one line…"
            />
            <button className="primary">
              Make it <ArrowRight />
            </button>
          </form>
          <small className="tag7">
            From {fromPrice} · You see the price before you make it
          </small>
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
            <div className="featureNav">
              <button
                aria-label="Previous feature"
                onClick={() =>
                  select(
                    features[
                      (features.indexOf(hero) + features.length - 1) %
                        features.length
                    ],
                  )
                }
              >
                <ArrowLeft />
              </button>
              <strong>{current[1]}</strong>
              <button
                aria-label="Next feature"
                onClick={() =>
                  select(
                    features[(features.indexOf(hero) + 1) % features.length],
                  )
                }
              >
                <ArrowRight />
              </button>
            </div>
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
      <section className="order7" id="order">
        <div className="order7head">
          <small>✦ The 7Stories box office ✦</small>
          <h2>
            Order your movie. <em>Starring your story.</em>
          </h2>
          <p>
            Pick a cut, add your photos and story, and we film it for you. Every
            movie shows its exact price before you make it.
          </p>
        </div>
        <div className="offers7">
          {offers.map((o) => (
            <article key={o.name} data-pick={o.pick || undefined}>
              <div className="poster7">
                <img src={"/films/" + o.film + ".webp"} alt="" loading="lazy" />
                {o.pick && <span>Most chosen</span>}
              </div>
              <h3>{o.name}</h3>
              <p>{o.note}</p>
              <ul>
                <li>{o.duration} seconds</li>
                <li>{o.resolution}</li>
                <li>Your photos and story</li>
              </ul>
              <div className="price7">
                <strong>{o.price}</strong>
                <small>per movie</small>
              </div>
              <a
                className={o.pick ? "primary" : "ghost"}
                href={
                  "/dashboard?create=video&duration=" +
                  o.duration +
                  "&resolution=" +
                  o.resolution
                }
              >
                Order this cut <ArrowRight />
              </a>
            </article>
          ))}
        </div>
        <p className="trust7">
          Price shown before you make it · Anything unused returns to your
          balance · Longer movies priced by the second
        </p>
      </section>
      <section id="movies">
        <div className="galleryTop">
          <h2>Movie ideas</h2>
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
          {list.slice(0, limit).map((i) => {
            const [id, name, cat] = films[i],
              fav = favorites.includes(id);
            return (
              <article key={id}>
                <div className="shot" data-portrait={highlights[id]?.portrait}>
                  {highlights[id]?.portrait && (
                    <img
                      className="cutBackdrop"
                      src={"/films/" + id + ".webp"}
                      alt=""
                    />
                  )}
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
                  <a href={filmPath(id, name)}>{name}</a>
                  <button
                    aria-label={"Make a " + cat + " movie"}
                    onClick={() => start(i)}
                  >
                    <ArrowUpRight />
                  </button>
                </div>
                <small>
                  {cat} · {sampleLabel(id)}
                </small>
                <button className="buy7" onClick={() => start(i)}>
                  Make yours · from {fromPrice}
                </button>
              </article>
            );
          })}
        </div>
        {list.length > limit && (
          <button className="more23" onClick={() => more(limit + 12)}>
            Show more movies <Plus />
          </button>
        )}
        {!list.length && (
          <p>Save a movie with the bookmark icon to find it here.</p>
        )}
      </section>
      <section className="pitch25">
        <div>
          <small>ASTRA &nbsp; / &nbsp; MOVIE REMIX</small>
          <h2>
            See a movie you love? <em>Make it yours.</em>
          </h2>
          <p>
            Remake a scene, restyle it, reimagine the ending or continue the
            story.
          </p>
        </div>
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sessionStorage.setItem(
                "remixSource",
                String(new FormData(e.currentTarget).get("link")).trim(),
              );
              location.assign("/dashboard?tab=remix&import=link");
            }}
          >
            <input
              aria-label="Video link"
              name="link"
              type="url"
              required
              placeholder="Paste a video link"
            />
            <button>Open Remix →</button>
          </form>
          <p>
            <a href="/dashboard?tab=remix">Upload a video</a> or preview social
            links and add scene notes.
          </p>
        </div>
      </section>
      <section className="collections23" id="collections">
        <div>
          <h2>Short film collections</h2>
          <a href="/movies">
            All movies <ArrowRight />
          </a>
        </div>
        <div className="shelves23">
          {collections.map(({ title, ids }, i) => {
            const cover = ids[[0, 0, 2, 1, 1, 2][i]],
              f = films.find((f) => f[0] === cover)!;
            return (
              <a key={title} href={filmPath(cover, f[1])}>
                <img
                  src={"/films/" + cover + ".webp"}
                  loading="lazy"
                  alt={descriptions[cover][0]}
                />
                <span>
                  <small>0{i + 1}　 /　 3 SHORTS</small>
                  <strong>{title}</strong>
                </span>
                <Play fill="currentColor" />
              </a>
            );
          })}
        </div>
      </section>
      <StoryPaths />
      <section className="history22">
        <div>
          <h2>Make a movie from your own history.</h2>
          <p>
            Start with a family photo. Tell us who was there, where it happened
            and the moment you wish you could see again.
          </p>
        </div>
        <a className="primary" href="/dashboard?create=video&brief=memory">
          Film my story <ArrowRight />
        </a>
      </section>
      <section className="show21">
        <h2>Six seconds to introduce your brand</h2>
        <div>
          {briefs
            .filter((b) => ["venture", "reveal", "spring"].includes(b.id))
            .map((b) => (
              <article key={b.id}>
                <video
                  preload="none"
                  controls
                  playsInline
                  poster={"/films/" + b.id + ".webp"}
                  src={"/films/" + b.id + ".mp4"}
                />
                <h3>{b.name}</h3>
                <p>{"tag" in b ? b.tag : ""}</p>
                <a href={"/dashboard?tab=remix&source=" + b.id}>
                  Start with this brief ↗
                </a>
              </article>
            ))}
        </div>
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
              "Choose a frame for your screen. We bring your scene to life in motion.",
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
                  alt={descriptions[films[+i][0]][0]}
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
        <small>✦ Now showing: your story ✦</small>
        <h2>Your turn to tell a story.</h2>
        <p>
          Movies from {fromPrice}. Every movie shows its price before you make
          it.
        </p>
        <div className="pair">
          <button className="primary" onClick={() => start(-1)}>
            Create my own movie <ArrowRight />
          </button>
          <a className="ghost" href="#order">
            See prices
          </a>
        </div>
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
              aria-label={descriptions[films[watch][0]][0]}
              src={"/films/" + films[watch][0] + ".mp4"}
              autoPlay
              muted={!sound}
              playsInline
              controls
              loop
            />
            <div className="previewFoot">
              <div>
                <h2>
                  <a href={filmPath(films[watch][0], films[watch][1])}>
                    {films[watch][1]} ↗
                  </a>
                </h2>
                <p className="ideaBrief">{films[watch][3]}</p>
                <small>
                  {sampleLabel(films[watch][0])} · {seconds(films[watch][0])}{" "}
                  seconds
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
    </main>
  );
}
