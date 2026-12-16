"use client";
import { useEffect, useState } from "react";
import { networks, uploadLimit, type Account } from "@/lib/networks";
import { cleanMovieTitle } from "@/lib/movieTitle";
export default function PublishStudio() {
  const [accounts, set] = useState<Account[]>([]),
    [live, enable] = useState(false),
    [loading, wait] = useState(true),
    [note, say] = useState(""),
    [chosen, pick] = useState<string[]>([]),
    [movies, list] = useState<{ id: string; title: string; cost: number }[]>(
      [],
    ),
    [id, choose] = useState(""),
    [file, upload] = useState<File>(),
    [src, preview] = useState(""),
    [share, prepare] = useState<File>(),
    [returned, setReturned] = useState(false);
  const refresh = () =>
    fetch("/api/social")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) say(d.error);
        enable(!!d.configured);
        set(d.accounts || []);
      });
  useEffect(() => {
    Promise.all([
      fetch("/api/social").then((r) => r.json()),
      fetch("/api/generate").then((r) => r.json()),
    ])
      .then(([d, m]) => {
        if (d.error) say(d.error);
        enable(!!d.configured);
        set(d.accounts || []);
        const films = (m.pending || []).filter(
          (v: { cost: number }) => v.cost > 0,
        );
        list(films);
        const params = new URLSearchParams(location.search);
        choose(params.get("movie") || films[0]?.id || "");
        if (params.get("connected")) {
          setReturned(true);
          say(
            "Connected. Tick the account below, review your post and tap Post now.",
          );
        } else if (params.get("error")) {
          say("The account was not connected. Tap Connect to try again.");
        }
      })
      .catch(() => say("Could not load your studio. Reload to retry."))
      .finally(() => wait(false));
  }, []);
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible") refresh().catch(() => {});
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("pageshow", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("pageshow", again);
    };
  }, []);
  // Tick the account that was just connected.
  useEffect(() => {
    if (!returned || !accounts.length) return;
    const connected = new URLSearchParams(location.search).get("accountId");
    const match = accounts.find((a) => a.id === connected);
    if (match) pick([match.id]);
  }, [returned, accounts]);
  useEffect(() => {
    prepare(file);
    const url = file
      ? URL.createObjectURL(file)
      : id
        ? "/api/movie?id=" + id
        : "";
    preview(url);
    return () => {
      if (file) URL.revokeObjectURL(url);
    };
  }, [id, file]);
  const selected = (key: string) =>
    accounts.some((a) => a.platform === key && chosen.includes(a.id));
  async function send(action: string, data: FormData) {
    if (loading) return;
    data.set("action", action);
    wait(true);
    say("");
    try {
      const r = await fetch("/api/social", { method: "POST", body: data }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (d.authUrl) location.assign(d.authUrl);
      else if (d.removed) location.reload();
      else {
        say(d.results.join("\n"));
        pick([]);
      }
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function phone() {
    try {
      if (!share) {
        const r = await fetch(src);
        if (!r.ok) throw Error();
        prepare(
          new File([await r.blob()], "7Stories.mp4", { type: "video/mp4" }),
        );
        say("Ready. Tap Share to choose an app.");
      } else if (navigator.canShare?.({ files: [share] }))
        await navigator.share({ files: [share] });
      else
        say(
          "This browser cannot share videos. Download the MP4 and upload it in your app.",
        );
    } catch {
      say("Sharing canceled or unavailable.");
    }
  }
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">Share your movie</h1>
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-4 min-w-0">
          <h2>1 · Pick a finished movie</h2>
          <select
            className="w-full p-3"
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              upload(undefined);
            }}
          >
            <option value="">Select from library</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <label className="btn btn-ghost cursor-pointer">
            Upload your own MP4
            <input
              hidden
              type="file"
              accept="video/mp4"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = "";
                if (f.size > uploadLimit || f.type !== "video/mp4")
                  return say("Choose an MP4 up to 75 MB.");
                choose("");
                upload(f);
                say("");
              }}
            />
          </label>
          <p className="text-sm break-all">
            {file?.name} · 75 MB limit for direct posts
          </p>
          {src && (
            <>
              <video
                src={src}
                controls
                className="w-full max-h-96 rounded-xl"
              />
              <div className="flex flex-wrap gap-2">
                <a
                  href={file ? src : src + "&download=1"}
                  download
                  className="btn btn-primary"
                >
                  Download MP4 ↓
                </a>
                <button className="btn btn-ghost" onClick={phone}>
                  {share ? "Share" : "Prepare for phone sharing"}
                </button>
              </div>
            </>
          )}
        </div>
        <div className="card p-5 space-y-4 min-w-0">
          <h2>2 · Choose destinations</h2>
          {!live && !loading && (
            <p>
              Direct posting is unavailable. Use your phone’s share menu or
              download the MP4.
            </p>
          )}
          {Object.entries(networks).map(([key, name]) => (
            <div
              className="flex items-center flex-wrap justify-between gap-2"
              key={key}
            >
              {name}
              <button
                className="btn btn-ghost disabled:opacity-40"
                disabled={!live || loading}
                onClick={() => {
                  const d = new FormData();
                  d.set("platform", key);
                  if (id) d.set("movie", id);
                  send("connect", d);
                }}
              >
                Connect
              </button>
            </div>
          ))}
          {accounts.map((a) => (
            <div key={a.id} className="flex gap-2 justify-between">
              <label>
                <input
                  type="checkbox"
                  checked={chosen.includes(a.id)}
                  onChange={(e) =>
                    pick(
                      e.target.checked
                        ? [...chosen, a.id]
                        : chosen.filter((x) => x !== a.id),
                    )
                  }
                />{" "}
                {networks[a.platform]} · {a.username}
              </label>
              <button
                disabled={loading}
                onClick={() => {
                  if (confirm("Disconnect " + a.username + "?")) {
                    const d = new FormData();
                    d.set("account", a.id);
                    send("disconnect", d);
                  }
                }}
              >
                Disconnect
              </button>
            </div>
          ))}
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              chosen.forEach((a) => d.append("account", a));
              if (file) d.set("file", file);
              else d.set("movie", id);
              send("publish", d);
            }}
          >
            <h2>3 · Review your post</h2>
            <input
              className="p-3 w-full"
              name="title"
              required
              placeholder="Movie title"
              maxLength={100}
              key={id}
              defaultValue={
                id
                  ? cleanMovieTitle(movies.find((m) => m.id === id)?.title)
                  : file
                    ? cleanMovieTitle(file.name.replace(/\.mp4$/i, ""))
                    : ""
              }
            />
            <textarea
              name="caption"
              className="p-3 w-full"
              placeholder="Write a caption"
              key={"caption" + id + (file?.name || "")}
              defaultValue={
                id
                  ? cleanMovieTitle(movies.find((m) => m.id === id)?.title)
                  : ""
              }
              required
              maxLength={selected("twitter") ? 280 : 2200}
            />
            {selected("youtube") && (
              <>
                <select className="p-3 w-full" name="visibility">
                  <option value="private">YouTube · Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
                <select className="p-3 w-full" required name="kids">
                  <option value="">Made for kids?</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </>
            )}
            {selected("tiktok") && (
              <>
                <select className="p-3 w-full" required name="tiktokPrivacy" defaultValue="">
                  <option value="">TikTok · Who can see this post?</option>
                  <option value="PUBLIC_TO_EVERYONE">Everyone</option>
                  <option value="MUTUAL_FOLLOW_FRIENDS">Friends</option>
                  <option value="FOLLOWER_OF_CREATOR">Followers</option>
                  <option value="SELF_ONLY">Only me</option>
                </select>
                <label className="flex items-start gap-2 text-xs">
                  <input type="checkbox" name="tiktokConsent" value="yes" required />
                  I reviewed this video and agree to post it to my TikTok account.
                </label>
              </>
            )}
            <p className="text-xs">
              Posting sends your file and caption to our posting partner, which
              delivers it to the accounts you choose. Posts outside YouTube may
              be public. Only share material you have permission to publish.
            </p>
            <button
              className="btn btn-primary disabled:opacity-40"
              disabled={!live || loading || !chosen.length || !src}
            >
              Post now to {chosen.length} accounts
            </button>
          </form>
        </div>
      </div>
      <p role="status" className="whitespace-pre-line">
        {note}
      </p>
    </section>
  );
}
