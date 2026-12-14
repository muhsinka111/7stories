"use client";
import { useEffect, useState } from "react";
import { films } from "@/lib/films";
import Astra, { current, type Plan } from "./Astra";
import Quote from "./Quote";
import { quote, usd } from "@/lib/rates";
type Movie = {
  id: string;
  title: string;
  duration: number;
  aspect: string;
  resolution: string;
  model: string;
  cost: number | null;
  remaining: number;
  scenes: { heading: string; body: string }[];
};
function Progress({
  movie: m,
  refresh,
}: {
  movie: Movie;
  refresh: () => void;
}) {
  const [plan, savePlan] = useState<Plan>(),
    [planning, lock] = useState(false);
  const [open, set] = useState(false),
    [idea, write] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  const [settings, change] = useState({
    videoModel: m.model,
    model: "direct",
    resolution: m.resolution,
    duration: Math.min(5, 600 - m.duration),
    assetMode: "video",
  });
  const url = "/api/movie?id=" + m.id;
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
        body: JSON.stringify({ ...body, maxCents: quote(settings).max }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Sign in again to continue.");
      say("Extension queued. Your original is unchanged.");
      set(false);
      refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <article className="render7">
      <div>
        {m.cost !== null ? (
          <video preload="metadata" controls src={url} />
        ) : (
          <div className="waiting7">
            Rendering · {m.remaining} scene(s) left
          </div>
        )}
      </div>
      <div>
        <small>
          {m.resolution} · {m.duration}s · {m.model}{" "}
          {m.cost !== null && " · " + usd(m.cost)}
        </small>
        <h3>{m.title}</h3>
        <details>
          <summary>Scene script · {m.scenes.length} scenes</summary>
          {m.scenes.map((scene, i) => (
            <p key={i}>
              <b>
                {i + 1}. {scene.heading}
              </b>{" "}
              {scene.body}
            </p>
          ))}
        </details>
        {m.cost !== null && (
          <div className="flex gap-2 flex-wrap">
            <a className="btn btn-ghost" href={url} download="7stories.mp4">
              Download
            </a>
            {m.duration <= 598 && (
              <button className="btn btn-primary" onClick={() => set(!open)}>
                {open ? "Cancel" : "Extend movie +"}
              </button>
            )}
          </div>
        )}
        {open && (
          <>
            <textarea
              className="w-full p-3 my-3"
              maxLength={8000}
              disabled={busy || planning}
              value={idea}
              placeholder="What happens after the final shot? Describe the next scene…"
              onChange={(e) => write(e.target.value)}
            />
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
            <Quote
              settings={settings}
              previous={m.duration}
              disabled={busy || planning}
              change={change}
            />
            <button
              disabled={busy || planning || !idea.trim()}
              className="btn btn-primary mt-3"
              onClick={extend}
            >
              Create {m.duration + settings.duration}s version ·{" "}
              {usd(quote(settings).max)} max
            </button>
          </>
        )}
        <p role="status">{note}</p>
      </div>
    </article>
  );
}
export default function RenderShelf() {
  const [movies, set] = useState<Movie[]>([]);
  async function refresh() {
    const r = await fetch("/api/generate", { cache: "no-store" });
    if (r.ok) set((await r.json()).pending);
  }
  useEffect(() => {
    refresh().catch(() => {});
  }, []);
  useEffect(() => {
    if (movies.some((m) => m.cost === null)) {
      const t = setTimeout(() => refresh().catch(() => {}), 10000);
      return () => clearTimeout(t);
    }
  }, [movies]);
  return (
    <>
      {movies.length > 0 && (
        <h2 className="text-xl font-semibold">Your movies</h2>
      )}
      {movies.map((m) => (
        <Progress key={m.id} movie={m} refresh={refresh} />
      ))}
      <h2 className="text-xl font-semibold">Start from a scene</h2>
      <div className="shelf7">
        {films.slice(5).map(([id, name, cat]) => (
          <a key={id} href={"/dashboard?create=video&sample=" + id}>
            <img alt="" src={"/films/" + id + ".webp"} />
            <b>{name}</b>
            <small>
              {cat} · {id === "rome" ? 15 : 5}s ↗
            </small>
          </a>
        ))}
      </div>
    </>
  );
}
