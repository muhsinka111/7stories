"use client";
import { sampleVideo, samplePoster } from "@/lib/studioSamples";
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
import {
  preview,
  quote,
  usd,
  money,
  withModel,
  astraPick,
  videoModels,
} from "@/lib/rates";
import { render, RenderMovie } from "@/lib/render";
import type { GeneratedStory } from "@/lib/story";
import {
  Showcase,
  Order,
  Sheet,
  Slate,
  Process,
  detectTime,
} from "./StudioKit";
import {
  Sparkles,
  Paperclip,
  ArrowUp,
  ScanFace,
  Video,
  Clapperboard,
} from "lucide-react";
import Downloads from "./Downloads";
import { Production } from "./Production";
import { ExtendMovie } from "./RenderShelf";
import "./remix.css";

export default function RemixStudio({ credits }: { credits: number | null }) {
  const [panel, sheet] = useState(""),
    [issue, report] = useState(""),
    [manual, setManual] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const [id, select] = useState(""),
    [link, setLink] = useState(""),
    [url, setUrl] = useState(""),
    [social, setSocial] = useState<ReturnType<typeof socialPreview>>(),
    [source, setSource] = useState<Source>(),
    [mode, setMode] = useState<Mode>("Remake"),
    [style, setStyle] = useState("Cinematic live action"),
    [idea, write] = useState(""),
    [photos, setPhotos] = useState<string[]>([]),
    [chosen, change] = useState(preview),
    [picked, setPicked] = useState(false),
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
    analysis = remixMax(source?.beats.length || 0),
    next = mode === "Continue",
    cast = next ? [] : photos;
  // Astra picks the model for this remix until the person picks one.
  const settings = picked
      ? chosen
      : withModel(
          chosen,
          astraPick(
            [style, idea, film?.description].filter(Boolean).join("\n"),
            chosen.duration,
            next || !!cast.length,
          ),
        ),
    price = quote(settings).max;
  const context = [
    !manual && mode + ". " + modes[mode],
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
  const authorized = rights || ((!!film || manual) && !cast.length);
  function reset() {
    scan.current?.abort();
    if (blob.current) URL.revokeObjectURL(blob.current);
    blob.current = "";
    edit([]);
    report("");
    setManual(false);
    markFree(false);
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
    if (board.length && !confirm("Replace this storyboard with a new source?"))
      return;
    sheet("");
    reset();
    select(gallery);
    if (next) setMode("Remake");
    const controller = new AbortController();
    scan.current = controller;
    const signal = controller.signal;
    try {
      let video = "";
      wait(gallery ? "Opening storyboard…" : "Finding scene changes…");
      if (typeof input === "string") {
        if (!gallery) {
          const embed = socialPreview(input);
          if (embed) {
            setSocial(embed);
            sheet("Source movie");
            setMode("Remake");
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
      const result: Source = gallery
        ? await fetch("/boards/" + encodeURIComponent(gallery) + ".json", {
            signal,
          }).then((r) => {
            if (!r.ok) throw Error("No storyboard");
            return r.json();
          })
        : await scanMovie(video, signal);
      if (!signal.aborted) setSource(result);
    } catch (e) {
      if (!signal.aborted) {
        setUrl("");
        select("");
        setMode("Remake");
        report(
          (gallery
            ? "The gallery preview couldn't load."
            : e instanceof Error
              ? e.message
              : "Could not open this clip.") +
            " You can still make a movie from your description.",
        );
      }
    } finally {
      if (!signal.aborted) wait("");
    }
  }
  const loadReference = useEffectEvent(() => {
    const params = new URLSearchParams(location.search),
      sample = movies.find((m) => m.id === params.get("source"));
    if (sample) void open(sampleVideo(sample.id), sample.id);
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
    sheet("Storyboard");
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
      paid("Astra analysis charged " + money(data.credits) + " separately.");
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
    window.scrollTo({ top: 0 });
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
      <div className="maker28">
        <Process label="Making your movie" stage={movie ? 2 : 1} live={!!movie}>
          <Production
            movie={movie}
            brief={context}
            photos={cast}
            estimate={price}
          />
        </Process>
      </div>
    );
  if (story && movie)
    return (
      <div className="maker28 mix25">
        <a className="save28" href="/dashboard?create=video">
          Create a new movie
        </a>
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

  const close = () => sheet("");
  const updateIdea = (v: string) => {
    const n = detectTime(v);
    if (n && n !== detectTime(idea))
      change(withModel({ ...chosen, duration: n }, chosen.videoModel));
    write(v);
    fail("");
  };
  function build(reviewOnly: boolean) {
    fail("");
    if (!source) {
      if (!idea.trim()) {
        input.current?.focus();
        fail("Add an idea or choose a movie to start.");
        return;
      }
      if (next) setMode("Remake");
      setManual(true);
      setSource({
        duration: 1,
        ratio: "16:9",
        last: "",
        ending: "",
        beats: [{ at: 0, image: "", look: "Your idea", direction: "" }],
      });
      edit([
        {
          at: 0,
          image: "",
          look: "Your idea",
          direction:
            "Follow the director’s notes, establish the scene, then finish on a close-up.",
        },
      ]);
    } else if (!board.length) {
      markFree(true);
      edit(
        source.beats.map((b, i) => ({
          ...b,
          direction:
            b.direction ||
            b.look +
              ". " +
              (i === 0
                ? "Open wide on the action."
                : i === source.beats.length - 1
                  ? "Close on the reveal."
                  : "Track the subject in motion."),
        })),
      );
    }
    sheet(reviewOnly ? "Review" : "Storyboard");
  }
  const reason =
    !source || needsBrief || (manual && !idea.trim())
      ? "Add your idea"
      : !authorized
        ? "Check permissions"
        : !board.length || board.some((b) => !b.direction.trim())
          ? "Complete storyboard"
          : undefined;
  const permission = ((!film && !manual) || !!cast.length) && (
    <label className="permit28">
      <input
        type="checkbox"
        checked={rights}
        onChange={(e) => allow(e.target.checked)}
      />{" "}
      I have permission to use these references and likenesses.
    </label>
  );
  const done = (
    <button className="gold28" onClick={close}>
      Done
    </button>
  );
  return (
    <div className="maker28">
      <Slate title="Movie remix">
        <a
          className="save28"
          onClick={() => {
            sessionStorage.setItem("own28", idea);
          }}
          href={
            "/dashboard?create=video&from=remix&duration=" +
            settings.duration +
            "&resolution=" +
            settings.resolution +
            "&videoModel=" +
            settings.videoModel
          }
        >
          Create my own ↗
        </a>
      </Slate>
      <nav className="tabs28">
        {(Object.keys(modes) as Mode[]).map((m) => (
          <button
            key={m}
            disabled={m === "Continue" && !source?.last}
            aria-pressed={mode === m}
            onClick={() => {
              if (m !== mode && board.length) {
                if (!confirm("Discard storyboard edits and switch modes?"))
                  return;
                edit([]);
              }
              setMode(m);
            }}
          >
            {m}
          </button>
        ))}
      </nav>
      <div className="layout28">
        <div className="composer28">
          <div className="chat28">
            <div className="row28">
              <span className="star28">
                <Sparkles />
              </span>
              <h2>
                Astra <em>6.3</em>
              </h2>
              <small>DIRECTOR</small>
            </div>
            <p>
              {!source || manual
                ? "Choose a film or describe your own movie."
                : modes[mode]}
            </p>
            <div className="message28">
              <textarea
                aria-label="Message Astra"
                ref={input}
                rows={4}
                maxLength={300}
                value={idea}
                onChange={(e) => updateIdea(e.target.value)}
                placeholder={
                  next
                    ? "What happens after the last frame?"
                    : "Give the lead a new identity and set the story in 1920s Paris. Make it 15 seconds…"
                }
              />
              <div className="row28">
                <button onClick={() => sheet("Source movie")}>
                  <Paperclip />
                  Upload or link
                </button>
                <button
                  aria-label="Plan with Astra"
                  className="send28"
                  onClick={() => build(false)}
                >
                  <ArrowUp />
                </button>
              </div>
            </div>
            <div className="tools28">
              <button onClick={() => sheet("Cast & style")}>
                <ScanFace />
                Cast & style{photos.length ? " · " + photos.length : ""}
              </button>
              <button
                onClick={() => (source ? sheet("Storyboard") : build(false))}
              >
                <Clapperboard />
                Storyboard{board.length ? " · " + board.length : ""}
              </button>
            </div>
          </div>
          {issue && (
            <p role="status" className="error28">
              {issue}
            </p>
          )}
          {error && (
            <p role="alert" className="error28">
              {error}
            </p>
          )}
          <div className="options28">
            <div className="row28">
              <h2>Production</h2>
              <button onClick={() => sheet("Cast & style")}>{style} ↗</button>
            </div>
            <p
              className="model28"
              title={
                picked
                  ? "Model you chose"
                  : "Astra chose this model for your remix"
              }
            >
              Model · {videoModels[settings.videoModel].label}
              {picked ? "" : " · chosen by Astra"}
            </p>
            <Order
              directOnly
              settings={settings}
              change={(s) => {
                if (s.videoModel !== settings.videoModel) setPicked(true);
                change(s);
              }}
              disabled={!!busy}
              balance={credits}
              open={() => {
                if (!source && !idea.trim()) {
                  sheet("Review");
                  return;
                }
                build(true);
              }}
              review={panel === "Review"}
              close={() => {
                close();
                if (!source || needsBrief || (manual && !idea.trim()))
                  input.current?.focus();
                else if (board.some((b) => !b.direction.trim()))
                  sheet("Storyboard");
              }}
              reason={reason}
              onConfirm={() => {
                close();
                void generate();
              }}
            >
              <p className="brief28">
                {idea ||
                  film?.description ||
                  "Describe your movie or select a reference first."}
              </p>
              {source && (
                <>
                  <p>
                    {manual ? "Prompt only" : mode} · {style} · {source.ratio}
                  </p>
                  <button
                    className="save28"
                    onClick={() => sheet("Storyboard")}
                  >
                    Edit {board.length} shots →
                  </button>
                  {permission}
                  <p>
                    {next
                      ? "Uses the final frame as the starting point."
                      : "7Stories uses your scene directions and any cast photos. Timing and likeness may vary."}
                  </p>
                </>
              )}
            </Order>
          </div>
          {receipt && <p>{receipt}</p>}
        </div>
        <div>
          <Showcase
            remix
            sample={id || undefined}
            src={url || undefined}
            label={url && !id ? "Uploaded reference" : undefined}
            // Remixing a gallery movie opens the movie maker with its brief,
            // where Astra picks the model for it.
            onPick={(v) =>
              location.assign(
                movies.find((m) => m.id === v)?.create ??
                  "/dashboard?create=video",
              )
            }
          />
          {source && !manual && (
            <div className="row28">
              <small>
                {source.beats.length} BEATS · {source.ratio}
              </small>
              <button onClick={() => sheet("Storyboard")}>
                View storyboard →
              </button>
            </div>
          )}
          {social && (
            <button className="save28" onClick={() => sheet("Source movie")}>
              Open {social.name} preview & notes
            </button>
          )}
        </div>
      </div>
      <Sheet
        open={panel === "Source movie"}
        title="Source movie"
        close={close}
        action={done}
      >
        <div className="mix25">
          <select
            aria-label="Gallery movie"
            value={id}
            onChange={(e) =>
              e.target.value
                ? open(sampleVideo(e.target.value), e.target.value)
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
                  edit([]);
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
                  setManual(false);
                  edit([]);
                  close();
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

          {issue && <p>{issue}</p>}
        </div>
      </Sheet>
      <Sheet
        open={panel === "Cast & style"}
        title="Cast & style"
        close={close}
        action={done}
      >
        <div className="mix25">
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
          {next ? (
            <p>
              7Stories starts a new clip from the final frame. Cast photos are paused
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
        </div>
      </Sheet>
      <Sheet
        open={panel === "Storyboard"}
        title="Storyboard"
        close={close}
        action={done}
      >
        <div className="mix25">
          {source && (
            <div ref={review}>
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

              {permission}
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
                        Analyze with Astra · up to {usd(analysis)}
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
                      <img
                        width="160"
                        alt="Opening frame"
                        src={source.ending}
                      />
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
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </Sheet>
      {busy && (
        <Process label={busy} stage={1}>
          <div className="pulse28" role="status">
            {busy}
          </div>
          {/Finding|Opening/.test(busy) && (
            <button onClick={reset}>Cancel</button>
          )}
        </Process>
      )}
    </div>
  );
}
