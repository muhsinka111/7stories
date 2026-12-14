"use client";
import Astra, { current, type Plan } from "./Astra";
import type { Track } from "@/lib/astra";
import Quote from "./Quote";
import { quote, usd } from "@/lib/rates";
import { render } from "@/lib/render";

import { useState } from "react";
import { Upload, X, ArrowUpRight } from "lucide-react";
import { CATEGORIES, categoryToPlot } from "@/lib/categories";
import { films, seconds, storyCategory, highlights } from "@/lib/films";
import { preparePhotos, draftPhotos } from "@/lib/photos";
import { loadLibrary, newId, saveStory } from "@/lib/library";
import { isAuthed, saveStory as saveCloud } from "@/lib/storiesClient";
export default function MovieMaker({
  index,
  ready,
}: {
  index: number;
  ready: boolean;
}) {
  const f = films[index];
  const [category, setCategory] = useState(storyCategory(f?.[0]));
  const cat = CATEGORIES.find((c) => c.key === category)!;
  const [tracks, setTracks] = useState<Track[]>([]),
    [plan, savePlan] = useState<Plan>(),
    [planning, lock] = useState(false);
  const [settings, change] = useState({
    videoModel: index === 11 ? "happywan-prime" : "happywan",
    model: "direct",
    resolution: "480p",
    duration: seconds(f?.[0]),
    assetMode: "video",
  });
  const [photos, set] = useState<string[]>([]),
    [busy, wait] = useState(""),
    [note, say] = useState(""),
    [prompt, write] = useState(f?.[3] || ""),
    [aspect, frame] = useState(highlights[f?.[0]]?.portrait ? "9:16" : "16:9"),
    [url, show] = useState(""),
    [saved, mark] = useState("");
  async function add(files: File[]) {
    if (busy || planning) return;
    wait("Preparing photos…");
    say("");
    try {
      const batch = await preparePhotos(files, 50 - photos.length);
      set([...photos, ...batch]);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait("");
    }
  }
  async function submit(generate: boolean) {
    if (!prompt.trim()) {
      say("Tell us what happens in your movie.");
      return;
    }
    wait(generate ? "Making your movie. Keep this window open…" : "Saving…");
    say("");
    const id = saved || newId(),
      now = new Date().toISOString(),
      title = f?.[1] || prompt.slice(0, 48);
    const brief = {
      sample: f?.[0],
      id,
      title,
      facts: prompt,
      createdAt: now,
      updatedAt: now,
      audience: "family" as const,

      plotKey: categoryToPlot(category) as import("@/lib/plots").PlotKey,
      status: "draft" as const,
      ...settings,
      assetMode: "video" as const,
      aspectRatio: aspect,
      category,
    };
    try {
      if (!generate) {
        await draftPhotos(id, photos);
        const account = await isAuthed();
        await saveCloud(account, {
          ...brief,
          shots: current(plan, prompt, settings.duration),
          story: { title, hook: prompt, sections: [], cta: "" },
        });
        if (!account && !loadLibrary().some((d) => d.id === id))
          throw Error("This device has no room for the draft.");
        mark(id);
        say(
          account
            ? "Draft saved to your projects. Photos stay on this device."
            : "Draft and photos saved on this device.",
        );
        return;
      }
      if (!(await isAuthed())) {
        say("Sign in before generating. Save your draft before leaving.");
        return;
      }
      const res = await render(
        {
          ...brief,
          company: title,
          referenceImages: photos,
          tracks,
          shots:
            settings.model === "direct"
              ? current(plan, prompt, settings.duration)
              : undefined,
          tone: "warm",
          style: "cinematic",
        } as typeof brief,
        wait,
      );
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Movie generation failed.");
      const movie = data.story.assets?.find(
        (a: { kind: string }) => a.kind === "video",
      );
      if (!movie) throw Error("The provider returned no movie.");
      show(movie.url);
      say(
        "Movie ready · " +
          data.price +
          " charged. Open My studio to download or extend.",
      );
      await saveCloud(true, { ...brief, story: data.story });
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait("");
    }
  }
  return (
    <div className="maker">
      <h2>{f ? f[1] : "Make your movie"}</h2>
      <div className="pick7">
        <label>
          Story category
          <select
            value={category}
            disabled={!!busy || planning}
            onChange={(e) => {
              const c = CATEGORIES.find((c) => c.key === e.target.value)!;
              setCategory(c.key);
              if (
                !prompt ||
                cat.videoConcepts.includes(prompt) ||
                prompt === f?.[3]
              )
                write(c.videoConcepts[0]);
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <p>{cat.tagline}</p>
        <a href={"/dashboard?create=text&category=" + category}>
          Write a story in this category ↗
        </a>
      </div>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(Array.from(e.dataTransfer.files));
        }}
      >
        <Upload />
        Upload reference photos{" "}
        <span>{photos.length} / 50 · JPEG, PNG or WebP</span>
        <input
          type="file"
          multiple
          disabled={!!busy || planning}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            add(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
      </label>
      <div className="thumbs">
        {photos.map((src, i) => (
          <button
            disabled={!!busy || planning}
            key={i}
            aria-label={"Remove photo " + (i + 1)}
            onClick={() => set(photos.filter((_, j) => i !== j))}
          >
            <img alt="" src={src} />
            <X />
          </button>
        ))}
      </div>
      <label>
        What happens in your movie?
        <textarea
          value={prompt}
          disabled={!!busy || planning}
          maxLength={8000}
          onChange={(e) => write(e.target.value)}
          placeholder="My sister and I find a secret door in our childhood home…"
        />
      </label>
      <Astra
        plan={plan}
        save={savePlan}
        settings={settings}
        tracks={tracks}
        setTracks={setTracks}
        lock={lock}
        brief={prompt}
        write={write}
        writer={(model) => change({ ...settings, model })}
        disabled={!!busy || planning}
      />
      <div className="choices">
        Frame{" "}
        <select
          aria-label="Frame"
          disabled={!!busy || planning}
          value={aspect}
          onChange={(e) => frame(e.target.value)}
        >
          {["16:9", "9:16", "1:1", "4:3"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <Quote
        settings={settings}
        change={change}
        disabled={!!busy || planning}
      />
      <p>
        Use photos you have permission to share. Put your main subject first.{" "}
        {ready
          ? "Generating sends your photos to Alibaba Cloud."
          : "Live generation is awaiting setup. You can save a draft now."}
      </p>
      <div className="choices">
        <button
          className={ready ? "ghost" : "primary"}
          disabled={!!busy || planning}
          onClick={() => submit(false)}
        >
          Save draft
        </button>
        {ready && (
          <button
            className="primary"
            disabled={!!busy || planning}
            onClick={() => submit(true)}
          >
            Generate · {usd(quote(settings).max)} max
          </button>
        )}
        {saved && (
          <a href={"/dashboard?create=video&draft=" + saved}>
            Open in studio <ArrowUpRight />
          </a>
        )}
      </div>
      <p role="status">{busy || note}</p>
      {note.includes("credits") && <a href="/credits">View credit packs →</a>}
      {note.startsWith("Sign in") && <a href="/login">Sign in →</a>}
      {url && (
        <>
          <video src={url} controls playsInline />
          <a href="/dashboard">Extend in My studio ↗</a>
        </>
      )}
    </div>
  );
}
