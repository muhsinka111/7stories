"use client";
import { sampleVideo, samplePoster } from "@/lib/studioSamples";
import { useEffect, useState, useRef } from "react";
import { films, seconds, makeLike } from "@/lib/films";
import Astra, { current, type Plan } from "./Astra";
import { ScriptLink } from "./Downloads";
import { useBookmarks } from "./useBookmarks";
import Quote from "./Quote";
import { quote, usd, videoModels } from "@/lib/rates";
import { Production, SceneList } from "./Production";
import type { RenderMovie as Movie } from "@/lib/render";
export function ExtendMovie({
  movie: m,
  refresh,
  credits,
}: {
  movie: Movie;
  refresh: (id: string) => void;
  credits?: number | null;
}) {
  const [plan, savePlan] = useState<Plan>(),
    [planning, lock] = useState(false);
  const [open, set] = useState(false),
    [idea, write] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  const [settings, change] = useState({
    // Continuing from the last frame uses HappyWan, whatever made the movie.
    videoModel: videoModels[m.model]?.fal ? "happywan" : m.model,
    // GPT writes the next scenes from the film so far; Direct stays available.
    model: "gpt-4o-mini",
    resolution: m.resolution,
    duration: Math.min(5, 600 - m.duration),
    assetMode: "video",
  });

  const total = m.duration + settings.duration;
  async function extend() {
    if (!idea.trim()) return;
    wait(true);
    try {
      const body = {
        ...settings,
        extend: m.id,
        aspectRatio: m.aspect,
        plotKey: "the-quest",
        company: m.title,
        facts: idea,
        shots:
          settings.model === "direct"
            ? current(plan, idea, settings.duration)
            : undefined,
        style: "cinematic",
      };
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, maxCents: quote({ ...settings, extend: m.id }).max }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Sign in again to continue.");
      say("Extension queued. Your original is unchanged.");
      set(false);
      window.dispatchEvent(new Event("creditsChanged"));
      refresh(data.rid);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (m.duration > 598)
    return (
      <p>Ten-minute limit reached. Start a new movie to continue the story.</p>
    );
  return (
    <div className="extend24">
      <button
        type="button"
        className="btn btn-primary"
        aria-expanded={open}
        disabled={busy || planning}
        onClick={() => set(!open)}
      >
        {open ? "Close extension" : "Extend this movie +"}
      </button>
      {open && (
        <>
          <div className="how24">
            <figure>
              <video
                src={"/api/movie?id=" + m.id + "#t=" + Math.max(0, m.duration - 0.1)}
                muted
                playsInline
                preload="metadata"
                aria-label="Last frame of your movie"
              />
              <figcaption>The new part starts here</figcaption>
            </figure>
            <div>
              <b>How extending works</b>
              <ol>
                <li>The new part starts from the last frame of this movie.</li>
                <li>
                  The screenwriter reads your film so far and keeps the same
                  characters, places and look.
                </li>
                <li>
                  You get a new {total}s version. Your {m.duration}s original
                  stays in My studio.
                </li>
                <li>
                  You can keep extending the new version, up to 10 minutes.
                  Each extension is charged on its own.
                </li>
              </ol>
            </div>
          </div>
          <div
            className="bar24"
            role="img"
            aria-label={m.duration + "s now, plus " + settings.duration + "s new, " + total + "s total of 600s"}
          >
            <i style={{ width: (m.duration / 6) + "%" }} />
            <i style={{ width: (settings.duration / 6) + "%" }} />
          </div>
          <div className="barText24">
            <span>Now {m.duration}s</span>
            <span>+{settings.duration}s new</span>
            <span>= {total}s · max 10 min</span>
          </div>
          <h4 className="step24">1. What happens next?</h4>
          <div className="chips24">
            {["Reveal a surprise", "Change location", "Roll credits"].map(
              (label, i) => (
                <button
                  type="button"
                  disabled={busy || planning}
                  key={label}
                  onClick={() =>
                    write((old) =>
                      [
                        old,
                        [
                          "Pull back to reveal an unexpected visitor in the background.",
                          "Follow the lead through a doorway into a new setting, keeping the same outfit.",
                          "End on a wide shot and fade to black for the credits.",
                        ][i],
                      ]
                        .filter(Boolean)
                        .join(" "),
                    )
                  }
                >
                  {label}
                </button>
              ),
            )}
          </div>
          <textarea
            className="w-full p-3 my-3"
            maxLength={8000}
            disabled={busy || planning}
            value={idea}
            placeholder="What happens after the final shot? Describe the next scene…"
            onChange={(e) => write(e.target.value)}
          />
          <h4 className="step24">2. Script</h4>
          <Astra
            source={m}
            plan={plan}
            save={savePlan}
            settings={settings}
            brief={idea}
            write={write}
            writer={(model) => change({ ...settings, model })}
            tracks={[]}
            setTracks={() => {}}
            disabled={busy || planning}
            lock={lock}
          />
          <h4 className="step24">3. Length and price</h4>
          <Quote
            balance={credits}
            settings={settings}
            previous={m.duration}
            disabled={busy || planning}
            change={change}
          />
          <button
            disabled={
              busy ||
              planning ||
              !idea.trim() ||
              (credits != null && credits * 5 < quote({ ...settings, extend: m.id }).max)
            }
            className="btn btn-primary mt-3"
            onClick={extend}
          >
            Create the {total}s version ·{" "}
            up to {usd(quote({ ...settings, extend: m.id }).max)}
          </button>
          <p className="fine24">
            Up to {usd(quote({ ...settings, extend: m.id }).max)} is held from
            your balance and only what the render uses is charged. If it fails,
            the hold comes back.
          </p>
        </>
      )}
      <p role="status">{note}</p>
    </div>
  );
}
function Progress({
  movie: m,
  refresh,
}: {
  movie: Movie;
  refresh: () => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const url = "/api/movie?id=" + m.id;
  if (m.cost === null)
    return (
      <div className="render7">
        <Production movie={m} brief={m.title} />
        <div>
          <h3>{m.title}</h3>
          <small>
            {m.duration}s · {m.resolution} · {m.model}
          </small>
          <p>Check back here for the finished movie.</p>
        </div>
      </div>
    );
  return (
    <article className="render7">
      <div>
        <video ref={player} playsInline preload="metadata" controls src={url} />
      </div>
      <div>
        <small>
          {m.resolution} · {m.duration}s · {m.model}{" "}
          {m.cost !== null && " · " + usd(m.cost)}
        </small>
        <h3>{m.title}</h3>
        <details>
          <summary>Scene script · {m.scenes.length} scenes</summary>
          <SceneList
            movie={m}
            seek={(time) => {
              if (player.current) {
                player.current.currentTime = time;
                player.current.play().catch(() => {});
                player.current.scrollIntoView({ block: "center" });
              }
            }}
          />
        </details>
        {m.cost !== null && (
          <div className="flex gap-2 flex-wrap">
            <a
              className="btn btn-ghost"
              href={url + "&download=1"}
              download={m.title + ".mp4"}
            >
              Download MP4
            </a>
            <a
              className="btn btn-ghost"
              href={"/dashboard?tab=publish&movie=" + m.id}
            >
              Share & post
            </a>
            <ScriptLink title={m.title} sections={m.scenes} />
            <a href="/dashboard?create=video" className="btn btn-ghost">
              New movie
            </a>
          </div>
        )}
        <ExtendMovie movie={m} refresh={refresh} />
      </div>
    </article>
  );
}
export default function RenderShelf({
  mode = "home",
}: {
  mode?: "home" | "downloads" | "saved";
}) {
  const {
    ids: saved,
    change: bookmark,
    disabled,
    guest,
  } = useBookmarks(mode === "saved");
  const [query, find] = useState(""),
    [message, say] = useState("Loading movies…");
  const [movies, set] = useState<Movie[]>([]);
  async function refresh() {
    const r = await fetch("/api/generate", { cache: "no-store" });
    if (r.ok) {
      set((await r.json()).pending);
      say("Your movie downloads will appear here.");
    } else
      say(
        r.status === 401
          ? "Sign in to access your movies."
          : "Could not load movies.",
      );
  }
  useEffect(() => {
    if (mode !== "saved")
      refresh().catch(() => say("Could not connect to the studio."));
  }, [mode]);
  useEffect(() => {
    if (movies.some((m) => m.cost === null)) {
      const t = setInterval(() => refresh().catch(() => {}), 10000);
      return () => clearInterval(t);
    }
  }, [movies]);
  if (mode === "saved")
    return (
      <>
        <h1>Saved ideas</h1>
        <p>
          {guest ? "Bookmarks on this device" : "Your bookmarks"} ·{" "}
          <a href="/#movies">Explore more ideas ↗</a>
        </p>
        <div className="saved7">
          {films
            .filter((f) => saved.includes(f[0]))
            .map(([id, title, cat]) => (
              <article key={id}>
                <video
                  src={sampleVideo(id)}
                  poster={samplePoster(id)}
                  controls
                  playsInline
                  preload="none"
                />
                <small>
                  {cat} · {seconds(id)}s
                </small>
                <h2>{title}</h2>
                <div className="toolbar7">
                  <a href={makeLike(id)}>
                    Use idea ↗
                  </a>
                  <button disabled={disabled} onClick={() => bookmark(id)}>
                    Remove
                  </button>
                </div>
              </article>
            ))}
        </div>
        {!saved.length && (
          <p>Tap a bookmark in Get ideas to save a movie here.</p>
        )}
      </>
    );
  return (
    <>
      {mode === "downloads" &&
        (!movies.length ? (
          <p className="my-5">{message}</p>
        ) : (
          <input
            className="p-3 w-full my-4"
            placeholder="Search movies"
            aria-label="Search movies"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
        ))}
      {movies.length > 0 && (
        <h2 className="text-xl font-semibold">Your movies</h2>
      )}
      {movies
        .filter((m) => m.title.toLowerCase().includes(query.toLowerCase()))
        .map((m) => (
          <Progress key={m.id} movie={m} refresh={refresh} />
        ))}
      {mode === "home" && (
        <>
          <h2 className="text-xl font-semibold">Start from a scene</h2>
          <div className="shelf7">
            {films.slice(5).map(([id, name, cat]) => (
              <a key={id} href={makeLike(id)}>
                <img alt="" src={samplePoster(id)} />
                <b>{name}</b>
                <small>
                  {cat} · {seconds(id)}s ↗
                </small>
              </a>
            ))}
          </div>
        </>
      )}
    </>
  );
}
