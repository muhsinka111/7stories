"use client";
import { sampleVideo, samplePoster } from "@/lib/studioSamples";
import { useEffect, useState, useRef } from "react";
import { films, seconds, makeLike } from "@/lib/films";
import { ScriptLink } from "./Downloads";
import { useBookmarks } from "./useBookmarks";
import { quote, usd } from "@/lib/rates";
import { Production, SceneList } from "./Production";
import type { RenderMovie as Movie } from "@/lib/render";
const LENGTHS = [5, 10, 15, 30, 45, 60];
const AUTO = "Continue the action naturally from the last frame, with the same people, place and mood.";
export function ExtendMovie({
  movie: m,
  refresh,
  credits,
}: {
  movie: Movie;
  refresh: (id: string) => void;
  credits?: number | null;
}) {
  const [open, set] = useState(false),
    [idea, write] = useState(""),
    [exact, setExact] = useState(false),
    [fast, setFast] = useState(false),
    [length, setLength] = useState(5),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  const room = 600 - m.duration;
  const lengths = LENGTHS.filter((n) => n <= room);
  const add = Math.min(length, room);
  const settings = {
    // Continuing from the last frame uses HappyWan, whatever made the movie.
    videoModel: fast ? "happywan-prime" : "happywan",
    // GPT writes the next scene from the film so far; "my words" sends them as written.
    model: exact && idea.trim() ? "direct" : "gpt-4o-mini",
    resolution: m.resolution,
    duration: add,
    assetMode: "video",
  };
  const total = m.duration + add;
  let max = 0;
  try {
    max = quote({ ...settings, extend: m.id }).max;
  } catch {
    max = 0;
  }
  const short = credits != null && credits * 5 < max;

  async function extend() {
    wait(true);
    say("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          extend: m.id,
          aspectRatio: m.aspect,
          plotKey: "the-quest",
          company: m.title,
          facts: idea.trim() || AUTO,
          style: "cinematic",
          maxCents: max,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Sign in again to continue.");
      say("Extension started. Your original stays unchanged.");
      set(false);
      write("");
      window.dispatchEvent(new Event("creditsChanged"));
      refresh(data.rid);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (room < 2)
    return (
      <p>Ten-minute limit reached. Start a new movie to continue the story.</p>
    );
  return (
    <div className="extend24">
      <button
        type="button"
        className="btn btn-primary"
        aria-expanded={open}
        disabled={busy}
        onClick={() => set(!open)}
      >
        {open ? "Close" : "Extend this movie +"}
      </button>
      {open && (
        <div className="ext25">
          <div className="extTop25">
            <video
              src={"/api/movie?id=" + m.id + "#t=" + Math.max(0, m.duration - 0.1)}
              muted
              playsInline
              preload="metadata"
              aria-label="Last frame of your movie"
            />
            <p>
              <b>Continues from this last frame</b>
              Same characters, place and look. You get a new {total}s version;
              your {m.duration}s original stays in My studio.
            </p>
          </div>
          <label className="extLabel25" htmlFor={"next-" + m.id}>
            What happens next? <span>Optional</span>
          </label>
          <textarea
            id={"next-" + m.id}
            maxLength={8000}
            disabled={busy}
            value={idea}
            rows={3}
            placeholder="Leave empty and the AI continues the scene, or describe the next moment…"
            onChange={(e) => write(e.target.value)}
          />
          <div className="chips24">
            {[
              ["Reveal a surprise", "Pull back to reveal an unexpected visitor in the background."],
              ["Change location", "Follow the lead through a doorway into a new setting, keeping the same outfit."],
              ["Roll credits", "End on a wide shot and fade to black for the credits."],
            ].map(([label, text]) => (
              <button
                type="button"
                disabled={busy}
                key={label}
                onClick={() => write((old) => [old, text].filter(Boolean).join(" "))}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="extCheck25">
            <input
              type="checkbox"
              checked={exact}
              disabled={busy || !idea.trim()}
              onChange={(e) => setExact(e.target.checked)}
            />
            Use my words exactly (no AI script, no writing charge)
          </label>
          <span className="extLabel25">Add</span>
          <div className="extLen25" role="group" aria-label="Length to add">
            {lengths.map((n) => (
              <button
                type="button"
                key={n}
                disabled={busy}
                aria-pressed={add === n}
                onClick={() => setLength(n)}
              >
                +{n < 60 ? n + "s" : n / 60 + " min"}
              </button>
            ))}
          </div>
          <div className="bar24" aria-hidden="true">
            <i style={{ width: m.duration / 6 + "%" }} />
            <i style={{ width: add / 6 + "%" }} />
          </div>
          <div className="barText24">
            <span>Now {m.duration}s</span>
            <span>+{add}s</span>
            <span>= {total}s of 10 min</span>
          </div>
          <label className="extCheck25">
            <input
              type="checkbox"
              checked={fast}
              disabled={busy}
              onChange={(e) => setFast(e.target.checked)}
            />
            Faster render (HappyWan Prime)
          </label>
          <p className="extMeta25">
            {fast ? "HappyWan Prime" : "HappyWan"} · {m.resolution} like your movie
            {credits != null && " · balance " + usd(Math.round(credits * 5))}
          </p>
          <button
            type="button"
            disabled={busy || short || !max}
            className="btn btn-primary mt-3"
            onClick={extend}
          >
            {busy ? "Starting…" : "Extend to " + total + "s · up to " + usd(max)}
          </button>
          <p className="fine24">
            {short
              ? "Your balance is too low for this length. Choose a shorter one or add credit."
              : "Up to " + usd(max) + " is held and only what the render uses is charged. If it fails, the hold comes back."}
          </p>
        </div>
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
