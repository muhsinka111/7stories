"use client";
import { useEffect, useState } from "react";
import { videoModels, qualities } from "@/lib/rates";
type OwnMovie = { id: string; model: string; seconds: number; resolution: string; title: string | null; created_at: string };
// Ideas for 30-second model samples. Cartoon models get a cartoon idea.
const ideas = {
  film: "A lighthouse keeper's daughter races a storm along the cliffs at dusk to light the lamp before a lost fishing boat hits the rocks. Waves explode on the rocks, she shouts to the crew over the wind, the great beam sweeps the sea and the boat turns to safety. Cinematic, with sound and music.",
  cartoon: "A clumsy little dragon tries to bake a birthday cake for a sleepy grandma owl, sneezing sparks and toasting everything in the kitchen, until the burnt cake becomes the best surprise of the night. Bright 3D animated family cartoon with music.",
};
const cartoonModels = ["hailuo", "pixverse"];
const sampleModels = Object.keys(videoModels).filter((k) => k !== "happywan-prime");
// 30 seconds at 720p, or the model's lowest quality above it.
function sampleQuality(key: string) {
  const r = videoModels[key].rates;
  const i = [1, 2, 0].find((n) => r[n] != null)!;
  return qualities[i];
}
function makeSample(key: string) {
  sessionStorage.setItem("own28", cartoonModels.includes(key) ? ideas.cartoon : ideas.film);
  const quality = sampleQuality(key);
  location.assign(
    "/dashboard?create=video&from=remix&duration=30&resolution=" + quality + "&videoModel=" + key,
  );
}
type Film = {
  id: string;
  slug: string;
  title: string;
  genre: string;
  kind: string;
  collection: string | null;
  source_url: string | null;
  seconds: number;
  width: number | null;
  height: number | null;
  size_bytes: string | null;
  status: string;
  error: string | null;
  published: boolean;
  created_at: string;
};
const headers = { "x-studio-action": "owner" };
const busyStates = ["queued", "downloading", "transcoding", "uploading"];
export default function Films({ costs }: { costs: Record<string, Record<string, number>> }) {
  const [films, setFilms] = useState<Film[]>([]),
    [storage, setStorage] = useState(true),
    [note, say] = useState(""),
    [busy, lock] = useState(false),
    [tick, refresh] = useState(0),
    [mine, setMine] = useState<OwnMovie[]>([]),
    [pick, setPick] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/api/admin/samples", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setMine(d.movies || []))
      .catch(() => {});
  }, [tick]);
  async function chooseSample(id: string) {
    lock(true);
    say("Adding the sample…");
    try {
      const r = await fetch("/api/admin/samples", {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const d = await r.json().catch(() => ({ error: "Request failed." }));
      say(d.error || "Sample added. It shows on the home page a few minutes after it finishes processing.");
    } finally {
      lock(false);
      refresh((v) => v + 1);
    }
  }
  useEffect(() => {
    let live = true;
    fetch("/api/admin/showcase", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (d.error) say(d.error);
        else {
          setFilms(d.films);
          setStorage(d.storage);
        }
      })
      .catch(() => say("Could not load films."));
    return () => {
      live = false;
    };
  }, [tick]);
  const working = films.some((f) => busyStates.includes(f.status));
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => refresh((v) => v + 1), 5000);
    return () => clearInterval(t);
  }, [working]);
  const collections = [...new Set(films.map((f) => f.collection).filter(Boolean))] as string[];
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    const details = {
      title: f.get("title"),
      genre: f.get("genre"),
      description: f.get("description"),
      prompt: f.get("prompt"),
      // A model sample is a film in the "model:<key>" collection.
      collection: f.get("model") ? "model:" + f.get("model") : f.get("collection"),
      ...(f.get("model") ? { genre: "Model sample" } : {}),
      publish: f.get("publish") === "on",
      link: f.get("link"),
    };
    const file = f.get("file");
    const upload = file instanceof File && file.size > 0;
    lock(true);
    say(upload ? "Uploading file…" : "Starting import…");
    try {
      const r = upload
        ? await fetch(
            "/api/admin/showcase?meta=" + encodeURIComponent(JSON.stringify(details)),
            {
              method: "PUT",
              headers: { ...headers, "content-type": (file as File).type || "video/mp4" },
              body: file as File,
            },
          )
        : await fetch("/api/admin/showcase", {
            method: "POST",
            headers: { ...headers, "content-type": "application/json" },
            body: JSON.stringify(details),
          });
      const d = await r.json().catch(() => ({ error: "Request failed." }));
      if (d.error) say(d.error);
      else {
        say("Added. Processing takes a few minutes; this list updates on its own.");
        form.reset();
      }
    } finally {
      lock(false);
      refresh((v) => v + 1);
    }
  }
  async function act(kind: "toggle" | "retry" | "delete", film: Film) {
    if (kind === "delete" && !confirm("Delete “" + film.title + "” and its files?")) return;
    const r =
      kind === "delete"
        ? await fetch("/api/admin/showcase?id=" + film.id, { method: "DELETE", headers })
        : await fetch("/api/admin/showcase", {
            method: "PATCH",
            headers: { ...headers, "content-type": "application/json" },
            body: JSON.stringify(
              kind === "retry"
                ? { id: film.id, retry: true }
                : { id: film.id, published: !film.published },
            ),
          });
    const d = await r.json().catch(() => ({}));
    say(d.error || "Saved.");
    refresh((v) => v + 1);
  }
  return (
    <main className="owner26">
      <header>
        <a href="/admin">← Owner console</a>
        <a href="/movies">View films</a>
      </header>
      <small>7STORIES &nbsp; / &nbsp; SHOWCASE FILMS</small>
      <h1>Add a film</h1>
      {!storage && <p role="alert">Storage is not configured on the server.</p>}
      <form onSubmit={submit} className="films26">
        <label>
          X post link (or direct .mp4 link)
          <input name="link" type="url" placeholder="https://x.com/…/status/…" />
        </label>
        <label>
          …or upload a video file
          <input name="file" type="file" accept="video/*" />
        </label>
        <label>
          Title
          <input name="title" required maxLength={120} />
        </label>
        <label>
          Genre
          <input name="genre" defaultValue="Showcase" maxLength={40} />
        </label>
        <label>
          Collection (optional)
          <input name="collection" list="collections26" maxLength={80} />
          <datalist id="collections26">
            {collections.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label>
          Home page sample for a model (optional)
          <select name="model" defaultValue="">
            <option value="">Not a model sample</option>
            {sampleModels.map((k) => (
              <option key={k} value={k}>{videoModels[k].label}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea name="description" rows={3} maxLength={600} />
        </label>
        <label>
          Scene prompt (optional)
          <textarea name="prompt" rows={2} maxLength={1200} />
        </label>
        <label className="check26">
          <input name="publish" type="checkbox" defaultChecked /> Publish when ready
        </label>
        <button disabled={busy}>{busy ? "Working…" : "Add film"}</button>
      </form>
      {note && <p role="status">{note}</p>}
      <h2>Model samples on the home page</h2>
      <p>
        Each model card on the home page plays its newest sample. Add one above from an X post link
        or a video file and choose the model, or make a 30-second movie with the model in the studio
        and choose it here. The cost is what Higgsfield charges you for 30 seconds, before
        discounts.
      </p>
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>Sample</th>
            <th>Use one of my movies</th>
          </tr>
        </thead>
        <tbody>
          {sampleModels.map((key) => {
            const m = videoModels[key],
              quality = sampleQuality(key),
              current = films.find((f) => f.collection === "model:" + key),
              own = mine.filter((x) => x.model === key);
            return (
              <tr key={key}>
                <td>
                  {m.label}
                  <br />
                  <small>
                    {"Costs about $" + costs[key][quality].toFixed(2) + " for 30s at " + quality}
                  </small>
                </td>
                <td>
                  {current ? (
                    current.status === "ready" ? (
                      <a href={"/api/showcase/" + current.slug + "/video"} target="_blank">
                        Watch ({current.seconds}s){current.published ? "" : " · hidden"}
                      </a>
                    ) : (
                      current.status
                    )
                  ) : (
                    <small>None yet</small>
                  )}
                  <br />
                  <button type="button" onClick={() => makeSample(key)}>Make a 30s sample</button>
                </td>
                <td>
                  {own.length ? (
                    <>
                      <select value={pick[key] ?? own[0].id} onChange={(e) => setPick({ ...pick, [key]: e.target.value })}>
                        {own.map((x) => (
                          <option key={x.id} value={x.id}>
                            {(x.title || "Untitled") + " · " + x.seconds + "s · " + new Date(x.created_at).toLocaleDateString()}
                          </option>
                        ))}
                      </select>{" "}
                      <button type="button" disabled={busy} onClick={() => chooseSample(pick[key] ?? own[0].id)}>
                        Use as sample
                      </button>
                    </>
                  ) : (
                    <small>No finished movies with this model yet</small>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h2>Films ({films.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Film</th>
            <th>Status</th>
            <th>Details</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {films.map((f) => (
            <tr key={f.id}>
              <td>
                {f.status === "ready" ? (
                  <a href={"/movies/" + f.slug} target="_blank">
                    {f.title}
                  </a>
                ) : (
                  f.title
                )}
                <br />
                <small>
                  {f.kind === "short" ? "Short" : "Full"} · {f.genre}
                  {f.collection ? " · " + f.collection : ""}
                </small>
              </td>
              <td>
                {f.status === "ready" ? (f.published ? "Published" : "Hidden") : f.status}
                {f.error && (
                  <>
                    <br />
                    <small>{f.error}</small>
                  </>
                )}
              </td>
              <td>
                <small>
                  {f.seconds ? f.seconds + "s" : ""}
                  {f.width ? " · " + f.width + "×" + f.height : ""}
                  {f.size_bytes ? " · " + Math.round(Number(f.size_bytes) / 1048576) + " MB" : ""}
                </small>
              </td>
              <td>
                {f.status === "ready" && (
                  <button onClick={() => act("toggle", f)}>
                    {f.published ? "Unpublish" : "Publish"}
                  </button>
                )}{" "}
                {f.status === "failed" && <button onClick={() => act("retry", f)}>Retry</button>}{" "}
                <button onClick={() => act("delete", f)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
