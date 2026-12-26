"use client";
import { useState } from "react";
import { Sparkles, Paperclip, ArrowUp } from "lucide-react";
import { quote, splitTime, usd, type Selection } from "@/lib/rates";
import { storyboard, type Shot, type Track } from "@/lib/astra";

export type Plan = { brief: string; duration: number; shots: Shot[] };
export function current(
  plan: Plan | undefined,
  brief: string,
  duration: number,
) {
  return plan?.brief === brief && plan.duration === duration
    ? plan.shots
    : undefined;
}
async function audio(file: File): Promise<Track> {
  if (file.size > 15000000) throw Error("Keep each audio file below 15 MB.");
  const src = URL.createObjectURL(file);
  try {
    const seconds = await new Promise<number>((ok, no) => {
      const el = new Audio();
      el.onloadedmetadata = () => ok(el.duration);
      el.onerror = () => no(Error("Cannot play " + file.name));
      el.src = src;
    });
    if (!Number.isFinite(seconds) || seconds < 2 || seconds > 45)
      throw Error("Choose a 2–45 second clip.");
    const url = await new Promise<string>((ok, no) => {
      const reader = new FileReader();
      reader.onload = () =>
        ok(
          String(reader.result).replace(
            /^data:.*?;/,
            file.name.toLowerCase().endsWith(".wav")
              ? "data:audio/wav;"
              : "data:audio/mp3;",
          ),
        );
      reader.onerror = () => no(Error("Could not read audio."));
      reader.readAsDataURL(file);
    });
    return { url, seconds, name: file.name };
  } finally {
    URL.revokeObjectURL(src);
  }
}
export default function Astra({
  brief,
  write,
  plan,
  save,
  settings,
  writer,
  source,
  tracks,
  setTracks,
  disabled,
  lock,
}: {
  brief: string;
  write: (s: string) => void;
  plan?: Plan;
  save: (p: Plan) => void;
  settings: Selection;
  writer: (value: string) => void;
  source?: { id: string; aspect: string };
  tracks: Track[];
  setTracks: (t: Track[]) => void;
  disabled: boolean;
  lock: (b: boolean) => void;
}) {
  const [note, say] = useState(""),
    [revision, revise] = useState(""),
    [pending, wait] = useState(false);
  const { duration, model } = settings,
    parts = splitTime(duration),
    shots = current(plan, brief, duration),
    max = Math.ceil(quote(settings).script * 800);
  async function add(files: File[]) {
    wait(true);
    lock(true);
    say("");
    try {
      const list = tracks.slice(),
        notes = [];
      for (const f of files) {
        if (/\.(mp3|wav)$/i.test(f.name)) list.push(await audio(f));
        else if (/\.(txt|md|csv|srt)$/i.test(f.name) && f.size <= 65000)
          notes.push(await f.text());
        else throw Error("Use short TXT, MD, CSV or SRT files, WAV or MP3.");
      }
      if (list.length > 10 || list.reduce((n, t) => n + t.seconds, 0) > 45)
        throw Error("Choose up to 10 clips and 45 seconds in total.");
      const text = [brief, ...notes].filter(Boolean).join("\n\n");
      if (text.length > 8000)
        throw Error("Shorten the script to 8,000 characters including notes.");
      setTracks(list);
      write(text);
      if (notes.length) say("Added the text to your brief. Review it above.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
      lock(false);
    }
  }
  async function send() {
    const text = [
      brief.trim(),
      revision.trim() && "Direction: " + revision.trim(),
    ]
      .filter(Boolean)
      .join("\n");
    if (!text || text.length > 8000) {
      say("Use 1–8,000 characters.");
      return;
    }
    wait(true);
    lock(true);
    say("");
    try {
      let draft = storyboard(text, duration);
      if (shots && model === "direct") {
        draft = revision.trim()
          ? shots.map((s) => ({
              ...s,
              body: s.body + "\nDirection: " + revision.trim(),
            }))
          : shots;
      }
      if (model !== "direct") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...settings,
            planOnly: true,
            extend: source?.id,
            aspectRatio: source?.aspect,
            facts:
              revision.trim() && shots
                ? text +
                  "\nRevise this existing script:\n" +
                  shots
                    .map((s) => s.body)
                    .join("\n")
                    .slice(0, 5500)
                : text,
            plotKey: "the-quest",
            maxCents: max,
          }),
        });
        const data = await res.json();
        if (!res.ok)
          throw Error(data.message || "Sign in to write with OpenAI.");
        draft = data.story.sections;
        say(
          "Script charged " +
            data.price +
            ". I switched to Direct to use these scenes without a second writing charge.",
        );
        writer("direct");
      } else
        say(
          "I split your brief into timed scenes. Adjust the directions below before generating.",
        );
      write(text);
      revise("");
      save({ brief: text, duration, shots: draft });
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
      lock(false);
    }
  }
  return (
    <fieldset className="astra7" disabled={disabled || pending}>
      <strong>
        <Sparkles size={17} /> Astra 6.3
      </strong>
      <p>
        {source
          ? "GPT reads your film so far and writes the next scenes with the same characters. Direct uses your words as written."
          : "Describe your movie above. Direct arranges your words into timed shots. Choose GPT to write new dialogue and action."}
      </p>
      <label>
        Screenwriter
        <select value={model} onChange={(e) => writer(e.target.value)}>
          <option value="direct">Direct · included</option>
          <option value="gpt-4o-mini">GPT-4o mini</option>
          <option value="gpt-4.1">GPT-4.1</option>
        </select>
      </label>
      {!source && (
        <>
          <label>
            <Paperclip size={15} /> Add script or voice files
            <input
              type="file"
              multiple
              accept=".mp3,.wav,.txt,.md,.srt,.csv"
              onChange={(e) => {
                add(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </label>
          <small>
            TXT, MD, CSV, SRT · 8,000 characters including your idea. MP3 or WAV
            · {tracks.length}/10 clips, 2–45s each, 15 MB each,{" "}
            {tracks.reduce((n, t) => n + t.seconds, 0).toFixed(1)}/45s total.
            Use only voices you have permission to share. Audio guides the
            opening shot and is used when you generate. Reattach audio
            after opening a saved draft.
          </small>
          {tracks.map((t, i) => (
            <div key={i}>
              <button
                type="button"
                onClick={() => setTracks(tracks.filter((_, j) => i !== j))}
              >
                × Remove {t.name}
              </button>
              <audio controls src={t.url} />
            </div>
          ))}
        </>
      )}
      <div className="ask7">
        <input
          aria-label="Message Astra"
          value={revision}
          onChange={(e) => revise(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Add a direction or revise the brief…"
        />
        <button
          type="button"
          onClick={send}
          disabled={pending || !(brief.trim() || revision.trim())}
        >
          <ArrowUp size={15} />
          {pending
            ? "Working…"
            : max
              ? "Write · " + usd(max) + " max"
              : "Plan scenes"}
        </button>
      </div>
      <small role="status">{note}</small>
      {shots && model === "direct" && (
        <>
          <b>
            {shots.length} scene{shots.length !== 1 ? "s" : ""} · {duration}s
          </b>
          {shots.map((s, i) => (
            <label key={i}>
              {i + 1} / {parts[i]}s · {s.heading}
              <textarea
                maxLength={16000}
                required
                value={s.body}
                onChange={(e) =>
                  save({
                    brief,
                    duration,
                    shots: shots.map((x, j) =>
                      i === j ? { ...x, body: e.target.value } : x,
                    ),
                  })
                }
              />
            </label>
          ))}
        </>
      )}
    </fieldset>
  );
}
