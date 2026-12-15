"use client";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Clapperboard,
  LoaderCircle,
  Sparkles,
  Send,
  UserRound,
  Play,
} from "lucide-react";
import { render, type RenderMovie } from "@/lib/render";
import { preview, quote, usd } from "@/lib/rates";
import "./production.css";

function Wire({ photo }: { photo?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    function draw(t: number) {
      if (!ctx) return;
      const angle = Math.sin(t / 1700) * 0.47;
      ctx.clearRect(0, 0, 360, 300);
      function point(i: number, j: number) {
        const a = i * 0.072,
          b = j * 0.079,
          y = Math.sin(b),
          r = Math.cos(b);
        const x = r * Math.sin(a) * (0.95 + 0.13 * y);
        const bump = (cx: number, cy: number, w: number, h: number) =>
          Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / h) ** 2));
        const z =
          r * Math.cos(a) +
          0.25 * bump(0, -0.14, 0.14, 0.24) -
          0.13 * bump(0.34, 0.09, 0.21, 0.12) +
          0.07 * bump(0.32, 0.23, 0.25, 0.11) +
          0.065 * bump(0, -0.43, 0.27, 0.055) -
          0.05 * bump(0, -0.54, 0.27, 0.05);
        return [
          180 + 111 * (x * Math.cos(angle) + z * Math.sin(angle)),
          148 - 134 * y + 6 * z,
        ];
      }
      for (let axis = 0; axis < 2; axis++)
        for (let i = -19; i <= 19; i++) {
          ctx.beginPath();
          for (let j = -19; j <= 19; j++) {
            const [x, y] = axis ? point(i, j) : point(j, i);
            ctx.lineTo(x, y);
          }
          ctx.strokeStyle = axis ? "#ffc05d80" : "#ffca7999";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      // Use the same rotating surface coordinates for the facial contours.
      const contour = (points: number[][], fill = false) => {
        ctx.beginPath();
        for (const [i, j] of points) {
          const [x, y] = point(i, j);
          ctx.lineTo(x, y);
        }
        if (fill) {
          ctx.closePath();
          ctx.fillStyle = "#241709";
          ctx.fill();
        }
        ctx.strokeStyle = "#ffe0ad";
        ctx.lineWidth = 1.65;
        ctx.stroke();
      };
      for (const side of [-1, 1]) {
        contour(
          [
            [2, 1],
            [3.6, 1.85],
            [5.6, 2],
            [7.6, 1.35],
            [6, 0.48],
            [4, 0.4],
          ].map(([x, y]) => [x * side, y]),
          true,
        );
        contour(
          [
            [1.8, 2.7],
            [4.9, 3.4],
            [7.1, 3.1],
            [8.6, 2.3],
          ].map(([x, y]) => [x * side, y]),
        );
        contour(
          [
            [1.25, 0.5],
            [1, -0.6],
            [1.9, -2.3],
            [0.6, -2.7],
            [0, -2.5],
          ].map(([x, y]) => [x * side, y]),
        );
        const [x, y] = point(side * 4.8, 1.2);
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = "#ffd094";
        ctx.fill();
      }
      contour(
        [
          [-4, -5.1],
          [-1.3, -4.7],
          [0, -4.95],
          [1.3, -4.7],
          [4, -5.1],
          [1.8, -5.75],
          [0, -5.85],
          [-1.8, -5.75],
        ],
        true,
      );
      if (!reduced) frame = requestAnimationFrame(draw);
    }
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, [photo]);
  return (
    <div className="wire24" aria-hidden="true">
      {photo ? (
        <img src={photo} alt="" />
      ) : (
        <canvas width="360" height="300" ref={canvas} />
      )}
      <i />
    </div>
  );
}

const avatarSettings = { ...preview, assetMode: "image", model: "gpt-4o-mini" };
const max = quote(avatarSettings).max;
export function AvatarStudio({
  add,
  disabled,
  style,
  credits,
  lock,
}: {
  add: (url: string) => void;
  disabled: boolean;
  style: string;
  credits?: number | null;
  lock: (v: boolean) => void;
}) {
  const [prompt, setPrompt] = useState(""),
    [image, setImage] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  async function create() {
    if (!prompt.trim() || disabled || busy) return;
    wait(true);
    lock(true);
    say("");
    try {
      const body = {
        ...avatarSettings,
        plotKey: "the-quest",
        facts: prompt,
        style,
        avatar: true,
        aspectRatio: "1:1",
        category: "books",
        language: "English",
        format: "story",
        tone: "warm",
      };
      const res = await render(body, () => {});
      const data = await res.json();
      const url = data.story?.assets?.find(
        (a: { kind: string }) => a.kind === "image",
      )?.url;
      if (!res.ok || !url)
        throw Error(
          data.message || "Unable to create an avatar. Check your balance.",
        );
      setImage(url);
      say(
        "Portrait ready · " +
          (data.price || usd(Math.round(data.cost * 5))) +
          " charged. Add it as your lead or download a copy.",
      );
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
      lock(false);
      window.dispatchEvent(new Event("creditsChanged"));
    }
  }
  return (
    <details className="avatar24">
      <summary>
        <UserRound size={18} /> Create an avatar <span>Optional</span>
      </summary>
      <div className="studio24">
        <div className="agent24">
          <Sparkles size={16} /> Astra · Casting
        </div>
        <p>
          Describe an original character. I’ll create a square portrait with GPT
          Image 1 for your movie.
        </p>
        <textarea
          aria-label="Avatar description"
          disabled={busy || disabled}
          placeholder="A curious young inventor with copper goggles, freckles and a green canvas jacket…"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={360}
          rows={3}
        />
        {busy && (
          <>
            <Wire />
            <p role="status">Creating your character portrait…</p>
          </>
        )}
        {image && !busy && (
          <div className="portrait24">
            <img src={image} alt="Generated avatar" />
            <div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={disabled}
                onClick={() => {
                  add(image);
                  say(
                    "Lead reference added. Save your character under Add references to reuse it.",
                  );
                }}
              >
                Use as lead
              </button>
              <a download="7Stories-avatar.jpg" href={image}>
                Download portrait ↓
              </a>
            </div>
          </div>
        )}
        {message && <p role="status">{message}</p>}
        <button
          className="btn btn-ghost"
          type="button"
          disabled={
            busy ||
            disabled ||
            !prompt.trim() ||
            (credits != null && credits * 5 < max)
          }
          onClick={create}
        >
          {image ? "New avatar" : "Create avatar"} · up to {usd(max)}
        </button>
        <small>
          Separate from your movie · {usd(max)} maximum, including writing.
        </small>
      </div>
    </details>
  );
}

export function SceneList({
  movie: m,
  seek,
}: {
  movie: RenderMovie;
  seek?: (n: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current,
      active = el?.querySelector<HTMLElement>(".current24");
    if (el && active)
      el.scrollTop = Math.max(0, active.offsetTop - el.clientHeight / 2);
  }, [m.remaining]);
  const remaining = m.cost === null ? m.remaining : 0;
  const done = m.scenes.length - remaining;
  let time = m.duration - (m.lengths?.reduce((a, b) => a + b, 0) ?? m.duration);
  return (
    <div className="scenes24" ref={list}>
      {m.scenes.map((s, i) => {
        const start = time,
          len = m.lengths?.[i];
        time += len || 0;
        const ready = i < done,
          active = i === done;
        const label = ready ? "Ready" : active ? "Rendering" : "Queued";
        return (
          <details key={i} className={active ? "current24" : ""}>
            <summary>
              <span className="frame24">
                {ready && m.lengths ? (
                  <img
                    alt=""
                    src={
                      "/api/movie?id=" +
                      (m.cost === null && m.previous ? m.previous : m.id) +
                      "&scene=" +
                      i
                    }
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                ) : active ? (
                  <LoaderCircle size={18} className="spin24" />
                ) : (
                  <Clapperboard size={17} />
                )}
              </span>
              <span>
                <small>
                  Scene {String(i + 1).padStart(2, "0")}
                  {len ? " · " + len + "s" : ""}
                </small>
                <b>{s.heading}</b>
              </span>
              <em>
                {ready && <Check size={13} />}
                {label}
                <span aria-hidden="true">⌄</span>
              </em>
            </summary>
            <p>{s.body}</p>
            {seek && len && ready && (
              <button type="button" onClick={() => seek(start)}>
                <Play size={14} /> Play from {Math.floor(start / 60)}:
                {String(start % 60).padStart(2, "0")}
              </button>
            )}
          </details>
        );
      })}
    </div>
  );
}
// The best clips from the 7Stories gallery play until the first scene is ready.
const showreel = [
  "showdown",
  "premiere",
  "sleigh",
  "rap",
  "getawaycar",
  "dragon",
  "poolside",
  "vows",
  "quake",
];

/** An old television, turning in 3D, switches on in black and white and plays the movie in color as it renders. */
export function Premiere({
  movie,
  done = 0,
}: {
  movie?: RenderMovie;
  done?: number;
}) {
  const [clip, next] = useState(0),
    [count, setCount] = useState<number | null>(() =>
      typeof window !== "undefined" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? null
        : 3,
    ),
    [broken, setBroken] = useState(false);
  // A short film-leader countdown before each picture.
  useEffect(() => {
    if (count === null) return;
    const t = setTimeout(() => setCount(count > 1 ? count - 1 : null), 550);
    return () => clearTimeout(t);
  }, [count]);
  // Once scenes finish, play the movie made so far; until then, the showreel.
  const own = !!movie && done > 0 && !broken;
  const src = own
    ? "/api/movie?id=" + movie!.id + "&parts=" + done
    : "/films/" + showreel[clip % showreel.length] + ".mp4";
  return (
    <div className="premiere24" aria-hidden="true">
      <div className="tv24">
        <div className="ears24">
          <i />
          <i />
        </div>
        <div className="cab24" />
        <div className="crt24">
          {count !== null ? (
            <div className="leader24">
              <span>{count}</span>
            </div>
          ) : (
            <div className="on24" key={src}>
              <video
                src={src}
                autoPlay
                muted
                playsInline
                loop={own}
                onEnded={() => {
                  next((n) => n + 1);
                  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
                    setCount(2);
                }}
                onError={() => {
                  if (own) setBroken(true);
                  else next((n) => n + 1);
                }}
              />
            </div>
          )}
          <div className="grain24" />
        </div>
        <div className="panel24">
          <b />
          <i />
          <i />
        </div>
        <div className="legs24">
          <i />
          <i />
        </div>
      </div>
      <small>{own ? "Your movie so far" : "Now showing"}</small>
    </div>
  );
}

export function Production({
  movie,
  photos = [],
  brief,
  estimate,
}: {
  movie?: RenderMovie;
  photos?: string[];
  brief: string;
  estimate?: number;
}) {
  const [question, ask] = useState(""),
    [replies, respond] = useState<{ question: string; answer: string }[]>([]);
  const chat = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [replies]);
  const count = movie?.scenes.length || 0,
    done = count - (movie?.remaining || 0);
  const stage = movie
    ? "Rendering scene " + Math.min(count, done + 1) + " of " + count
    : "Preparing your movie";
  const maximum = estimate ?? movie?.held;
  function answer(q: string) {
    const match = q.match(/(?:scene|shot)\s*(\d+)/i);
    const scene = match && movie?.scenes[Number(match[1]) - 1];
    const result = match
      ? scene
        ? scene.body
        : "That scene isn’t in the current plan."
      : /price|credit|cost|budget/i.test(q)
        ? maximum != null
          ? "Your approved maximum is " +
            usd(maximum) +
            ". Anything unused returns to your balance after rendering."
          : "Check Billing for the amount held for this movie."
        : /long|time|when/i.test(q)
          ? "There’s no reliable finish time yet. I’ll update the scene list as each clip arrives."
          : /extend|next|change|edit/i.test(q)
            ? "This take is already in progress. When it finishes you can extend the ending or change your brief for another version."
            : /cast|photo|avatar/i.test(q)
              ? photos.length
                ? photos.length +
                  (photos.length === 1
                    ? " reference selected."
                    : " references selected.") +
                  " The first image guides the lead character."
                : "No cast previews are attached here."
              : stage +
                ". " +
                done +
                " of " +
                count +
                " scenes complete. Ask about a scene number, cost, cast or next steps.";
    ask("");
    respond((prev) => [...prev.slice(-7), { question: q, answer: result }]);
  }
  return (
    <section className="studio24">
      <div className="agent24">
        <Sparkles size={17} /> Astra · Movie studio <span>Live</span>
      </div>
      <div className="brief24">{brief}</div>
      <Premiere movie={movie} done={done} />
      <div role="status">
        <h3>{stage}</h3>
        <p>
          {movie
            ? "I’ll show a frame as each scene finishes. Your movie keeps rendering if you leave this page."
            : "I’m preparing the script and checking your references. Keep this page open until rendering begins."}
        </p>
      </div>
      {movie && (
        <>
          <div className="track24">
            {movie.scenes.map((_, i) => (
              <i
                key={i}
                data-step={i < done ? "done" : i === done ? "now" : "later"}
              />
            ))}
          </div>
          <SceneList movie={movie} />
        </>
      )}
      <div className="chips24">
        {["Status", "Cost", "Next steps"].map((q) => (
          <button type="button" key={q} onClick={() => answer(q)}>
            {q}
          </button>
        ))}
      </div>
      {replies.length > 0 && (
        <div
          className="dialog24"
          ref={chat}
          role="log"
          aria-label="Production questions"
        >
          {replies.map((r, i) => (
            <div key={i}>
              <div className="brief24">{r.question}</div>
              <p className="reply24">{r.answer}</p>
            </div>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) answer(question.trim());
        }}
      >
        <input
          aria-label="Ask about this render"
          maxLength={160}
          placeholder="Ask about scene 1, cast or timing…"
          value={question}
          onChange={(e) => ask(e.target.value)}
        />
        <button aria-label="Ask Astra" type="submit">
          <Send size={16} />
        </button>
      </form>
    </section>
  );
}
