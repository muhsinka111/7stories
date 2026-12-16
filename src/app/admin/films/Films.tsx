"use client";
import { useEffect, useState } from "react";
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
export default function Films() {
  const [films, setFilms] = useState<Film[]>([]),
    [storage, setStorage] = useState(true),
    [note, say] = useState(""),
    [busy, lock] = useState(false),
    [tick, refresh] = useState(0);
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
      collection: f.get("collection"),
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
