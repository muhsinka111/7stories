"use client";
import { useState, useRef, useEffect, useEffectEvent } from "react";
import { movies } from "@/lib/moviesCatalog";
import {
  modes,
  Mode,
  Source,
  Beat,
  makeShots,
  socialPreview,
  remixMax,
} from "@/lib/remix";
import { scanMovie } from "@/lib/scanMovie";
import { preparePhotos } from "@/lib/photos";
import { preview, quote, usd } from "@/lib/rates";
import { render, RenderMovie } from "@/lib/render";
import type { GeneratedStory } from "@/lib/story";
import Quote from "./Quote";
import Downloads from "./Downloads";
import { Production } from "./Production";
import { ExtendMovie } from "./RenderShelf";
import "./remix.css";

export default function RemixStudio({ credits }: { credits: number | null }) {
  const [id, select] = useState(""),
    [link, setLink] = useState(""),
    [url, setUrl] = useState(""),
    [social, setSocial] = useState<ReturnType<typeof socialPreview>>(),
    [source, setSource] = useState<Source>(),
    [mode, setMode] = useState<Mode>("Remake"),
    [style, setStyle] = useState("Cinematic live action"),
    [idea, write] = useState(""),
    [photos, setPhotos] = useState<string[]>([]),
    [settings, change] = useState(preview),
    [board, edit] = useState<Beat[]>([]),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [rights, allow] = useState(false),
    [movie, update] = useState<RenderMovie>(),
    [story, finish] = useState<GeneratedStory>(),
    [notes, setNotes] = useState(""),
    [receipt, paid] = useState("");
  const scan = useRef<AbortController | null>(null),
    blob = useRef(""),
    review = useRef<HTMLDivElement>(null);
  const film = movies.find((m) => m.id === id),
    price = quote(settings).max,
    analysis = remixMax(source?.beats.length || 0),
    next = mode === "Continue",
    cast = next ? [] : photos;
  const context = [
    mode + ". " + modes[mode],
    style,
    idea.trim(),
    !next && film
      ? "Reference premise only. Prioritize the new direction and cast over this premise. " +
        film.description
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  const [freeDraft, markFree] = useState(false);
  const needsBrief =
    freeDraft && !film && !!source?.last && !next && !idea.trim();
  const authorized = rights || (!!film && !cast.length);
  function reset() {
    scan.current?.abort();
    if (blob.current) URL.revokeObjectURL(blob.current);
    blob.current = "";
    edit([]);
    setSource(undefined);
    setUrl("");
    setSocial(undefined);
    select("");
    setNotes("");
    allow(false);
    fail("");
    wait("");
  }
  async function open(input: File | string, gallery = "") {
    reset();
    select(gallery);
    const controller = new AbortController();
    scan.current = controller;
    const signal = controller.signal;
    try {
      let video = "";
      wait("Finding scene changes…");
      if (typeof input === "string") {
        if (!gallery) {
          const embed = socialPreview(input);
          if (embed) {
            setSocial(embed);
            return;
          }
          const address = new URL(input);
          if (
            address.protocol !== "https:" ||
            address.username ||
            address.password
          )
            throw Error("Use an HTTPS video link.");
          if (address.hostname === "photos.app.goo.gl") {
            const r = await fetch("/api/reference", {
              method: "POST",
              signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ link: input }),
            });
            if (!r.ok) throw Error((await r.json()).error);
            const file = await r.blob();
            if (signal.aborted) return;
            video = blob.current = URL.createObjectURL(file);
          } else if (!/\.(mp4|webm|mov)$/i.test(address.pathname))
            throw Error(
              "Use a direct video file, a full YouTube, Instagram or TikTok post link, or upload a permitted copy.",
            );
        }
        video ||= input;
      } else video = blob.current = URL.createObjectURL(input);
      setUrl(video);
      const result = await scanMovie(video, signal);
      if (!signal.aborted) setSource(result);
    } catch (e) {
      if (!signal.aborted) {
        setUrl("");
        fail(e instanceof Error ? e.message : "Try uploading a file.");
      }
    } finally {
      if (!signal.aborted) wait("");
    }
  }
  const loadReference = useEffectEvent(() => {
    const params = new URLSearchParams(location.search),
      sample = movies.find((m) => m.id === params.get("source"));
    if (sample) void open("/films/" + sample.id + ".mp4", sample.id);
    else if (params.get("import") === "link") {
      const input = sessionStorage.getItem("remixSource");
      if (input) {
        setLink(input);
        void open(input);
        sessionStorage.removeItem("remixSource");
      }
    }
  });
  useEffect(() => {
    const initial = window.setTimeout(loadReference, 0);
    return () => {
      window.clearTimeout(initial);
      scan.current?.abort();
      if (blob.current) URL.revokeObjectURL(blob.current);
    };
  }, []);
  function show(beats: Beat[]) {
    edit(beats);
    setTimeout(
      () =>
        review.current?.scrollIntoView({ block: "start", behavior: "smooth" }),
      60,
    );
  }
  function refresh() {
    window.dispatchEvent(new Event("creditsChanged"));
  }
  async function analyze() {
    if (!source || !authorized) return;
    wait("Astra is drafting camera and scene directions…");
    fail("");
    try {
      const frames = source.beats.map((b) => b.image);
      if (next) frames[frames.length - 1] = source.ending;
      const r = await fetch("/api/reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frames,
          remix: true,
          mode,
          idea: style + "\n" + idea,
          maxCents: analysis,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      markFree(false);
      paid("Astra analysis charged " + data.credits + " credits separately.");
      show(
        source.beats.map((b, i) => ({ ...b, direction: data.directions[i] })),
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not read frames.");
    } finally {
      wait("");
      refresh();
    }
  }
  async function generate() {
    if (!source || !authorized || busy || !board.length) return;
    wait("Rendering");
    fail("");
    update(undefined);
    const body = {
      ...settings,
      style,
      language: "English",
      category: "books",
      plotKey: "the-quest",
      facts: context,
      company: (film?.title || "My movie") + " · " + mode,
      aspectRatio: source.ratio,
      shots: makeShots(board, settings.duration, source.duration, context),
      referenceImages: cast,
      startFrame: next ? source.last : undefined,
    };
    try {
      const r = await render(body, () => {}, update),
        data = await r.json();
      if (!r.ok) throw Error(data.message || data.error);
      update(data.movie);
      finish(data.story);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check My projects for progress.");
    } finally {
      wait("");
      refresh();
    }
  }
  if (busy === "Rendering")
    return (
      <Production
        movie={movie}
        brief={context}
        photos={cast}
        estimate={price}
      />
    );
  if (story && movie)
    return (
      <div className="mix25">
        <h1>{story.title}</h1>
        <video controls playsInline src={"/api/movie?id=" + movie.id} />
        <Downloads story={story} />
        <h2>What happens next?</h2>
        <ExtendMovie
          movie={movie}
          credits={credits}
          refresh={() => location.assign("/dashboard?tab=downloads")}
        />
        <button
          className="go25"
          onClick={() => {
            finish(undefined);
            update(undefined);
          }}
        >
          Edit another version
        </button>
      </div>
    );
  const lines = notes
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const time = (i: number) =>
    (
      ((board[i]?.at ?? source!.duration) / source!.duration) *
      settings.duration
    ).toFixed(2);
  return (
    <div className="mix25">
      <small>7STORIES &nbsp; / &nbsp; ASTRA</small>
      <h1>Movie Remix</h1>
      <p>
        Choose a reference. Direct your version. Review every scene before
        rendering.
      </p>
      <fieldset disabled={!!busy || !!board.length} className="mixgrid25">
        <section>
          <h2>01 &nbsp; Source movie</h2>
          <select
            aria-label="Gallery movie"
            value={id}
            onChange={(e) =>
              e.target.value
                ? open("/films/" + e.target.value + ".mp4", e.target.value)
                : reset()
            }
          >
            <option value="">Choose from the gallery</option>
            {movies.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <div className="row25">
            <input
              aria-label="Video link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Paste a video link"
            />
            <button disabled={!link.trim()} onClick={() => open(link.trim())}>
              Open
            </button>
          </div>
          <label className="file25">
            Upload your video
            <input
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void open(file);
                e.target.value = "";
              }}
            />
          </label>
          {url && (
            <video src={url} controls playsInline crossOrigin="anonymous" />
          )}
          {social && (
            <>
              <iframe
                title={social.name + " preview"}
                src={social.url}
                allowFullScreen
              />
              <p>
                <a target="_blank" rel="noreferrer" href={social.original}>
                  {social.name} preview ↗
                </a>{" "}
                · Embeds depend on the creator’s settings. Upload an authorized
                file for frame analysis or describe each scene below.
              </p>
              <textarea
                placeholder="One scene per line, up to 8"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setSource(undefined);
                }}
              />
              <button
                disabled={
                  !lines.length ||
                  lines.length > 8 ||
                  lines.some((l) => l.length > 650)
                }
                onClick={() => {
                  if (next) setMode("Remake");
                  setSource({
                    duration: lines.length,
                    last: "",
                    ending: "",
                    ratio: "9:16",
                    beats: lines.map((direction, at) => ({
                      direction,
                      at,
                      image: "",
                      look: "Scene note",
                    })),
                  });
                }}
              >
                Use scene notes
              </button>
            </>
          )}
          {!source && !social && (
            <p>
              Google Photos up to 50 MB or a direct video with browser access.
              YouTube, Instagram and TikTok support previews and manual notes.
            </p>
          )}
          {source && (
            <>
              <p>
                {source.last
                  ? source.duration.toFixed(1) + "s"
                  : "Manual timing"}{" "}
                · {source.ratio} · {source.beats.length} beats
              </p>
              <div className="strip25">
                {source.beats.map(
                  (b, i) =>
                    b.image && (
                      <img key={i} src={b.image} alt={"Beat " + (i + 1)} />
                    ),
                )}
              </div>
            </>
          )}
        </section>
        <section>
          <h2>02 &nbsp; Creative direction</h2>
          <div className="modes25">
            {(Object.keys(modes) as Mode[]).map((m) => (
              <button
                key={m}
                disabled={m === "Continue" && !!social}
                aria-pressed={m === mode}
                onClick={() => setMode(m)}
              >
                <strong>{m}</strong>
                {modes[m]}
              </button>
            ))}
          </div>
          <label>
            Visual style
            <select value={style} onChange={(e) => setStyle(e.target.value)}>
              {[
                "Cinematic live action",
                "Handcrafted 3D animation",
                "Vintage western",
                "Watercolor storybook",
                "Noir thriller",
                "Documentary",
                "Luxury product film",
                "Stop motion",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Director’s notes
            <textarea
              rows={3}
              maxLength={300}
              value={idea}
              onChange={(e) => write(e.target.value)}
              placeholder={
                next
                  ? "What happens after the last frame?"
                  : "Describe your cast, location, action and new dialogue…"
              }
            />
          </label>
          {next ? (
            <p>
              Wan starts a new clip from the final frame. Cast photos are paused
              for this mode.
            </p>
          ) : (
            <>
              <label className="file25">
                Add cast photos · {photos.length}/50 · lead first
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    wait("Preparing photos…");
                    fail("");
                    try {
                      setPhotos([
                        ...photos,
                        ...(await preparePhotos(files, 50 - photos.length)),
                      ]);
                      allow(false);
                    } catch (e) {
                      fail(String(e));
                    } finally {
                      wait("");
                    }
                  }}
                />
              </label>
              <div className="strip25">
                {photos.map((src, i) => (
                  <button
                    key={i}
                    aria-label={"Remove photo " + (i + 1)}
                    onClick={() => setPhotos(photos.filter((_, j) => i !== j))}
                  >
                    <img alt="" src={src} />×
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </fieldset>
      {source && (
        <section ref={review}>
          <h2>03 &nbsp; Storyboard</h2>
          {(!film || !!cast.length) && (
            <label>
              <input
                type="checkbox"
                checked={rights}
                onChange={(e) => allow(e.target.checked)}
              />{" "}
              I have permission to use these references and likenesses.
            </label>
          )}
          {!board.length ? (
            <>
              <p>
                Start free with{" "}
                {source.last ? "timing and lighting cues" : "your notes"}.{" "}
                {source.last &&
                  "For scene descriptions and suggested camera moves, send sampled stills and notes to Astra. Source audio is excluded."}
              </p>
              <div className="row25">
                <button
                  disabled={!!busy}
                  onClick={() => {
                    markFree(true);
                    show(
                      source.beats.map((b, i) => ({
                        ...b,
                        direction:
                          b.direction ||
                          [
                            b.look,
                            i === 0
                              ? "Open wide on the action."
                              : i === source.beats.length - 1
                                ? "Close on the reveal."
                                : "Track the subject in motion.",
                          ].join(". "),
                      })),
                    );
                  }}
                >
                  Build free storyboard
                </button>
                {!!source.last && (
                  <button
                    className="go25"
                    disabled={
                      !!busy ||
                      !authorized ||
                      credits == null ||
                      credits * 5 < analysis
                    }
                    onClick={analyze}
                  >
                    Analyze with Astra · up to {analysis / 5} credits
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p>
                {mode} · {style} · {source.ratio}
              </p>
              {!next && film && <p>{film.description}</p>}
              <label>
                Final direction
                <textarea
                  value={idea}
                  onChange={(e) => write(e.target.value)}
                  maxLength={300}
                  placeholder="Who is in your movie and what happens?"
                />
              </label>
              {next && (
                <>
                  <p>Opening frame</p>
                  <img width="160" alt="Opening frame" src={source.ending} />
                </>
              )}
              {board.map((b, i) => (
                <div key={i} className="beat25">
                  <div>
                    {!next && b.image && (
                      <img src={b.image} alt={"Reference " + (i + 1)} />
                    )}
                    <small>
                      {time(i)}–{time(i + 1)}s
                    </small>
                  </div>
                  <textarea
                    aria-label={"Scene " + (i + 1)}
                    rows={3}
                    maxLength={650}
                    value={b.direction}
                    onChange={(e) =>
                      edit(
                        board.map((x, j) =>
                          i === j ? { ...x, direction: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </div>
              ))}
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Discard this storyboard and change the source or direction?",
                    )
                  )
                    edit([]);
                }}
              >
                Change direction
              </button>
            </>
          )}
        </section>
      )}
      {receipt && <p>{receipt}</p>}
      {busy && (
        <p role="status">
          {busy}{" "}
          {busy === "Finding scene changes…" && (
            <button onClick={reset}>Cancel</button>
          )}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {source && (
        <section>
          <h2>04 &nbsp; Production</h2>
          {needsBrief && !!board.length && (
            <p>
              Add a final direction above so Wan knows the subject and action of
              your uploaded video.
            </p>
          )}
          <Quote
            settings={settings}
            change={change}
            directOnly
            balance={credits}
            disabled={!!busy}
          />
          <p>
            Timing and likeness are approximate. Wan uses the written directions
            {next
              ? " and final frame"
              : cast.length
                ? " and cast photos"
                : ""}{" "}
            to generate an original movie with new audio.
          </p>
          <button
            className="go25"
            disabled={
              needsBrief ||
              !!busy ||
              !authorized ||
              !board.length ||
              board.some((b) => !b.direction.trim()) ||
              credits == null ||
              credits * 5 < price
            }
            onClick={generate}
          >
            Generate {settings.duration}s · {price / 5} credits · {usd(price)}
          </button>
        </section>
      )}
    </div>
  );
}
