"use client";
import { useState } from "react";
import { Upload, X, ArrowUpRight } from "lucide-react";
import { films } from "@/lib/films";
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
  const [photos, set] = useState<string[]>([]),
    [busy, wait] = useState(""),
    [note, say] = useState(""),
    [prompt, write] = useState(f?.[3] || ""),
    [length, time] = useState(index === 0 ? 10 : 5),
    [aspect, frame] = useState("16:9"),
    [url, show] = useState(""),
    [saved, mark] = useState("");
  async function add(files: File[]) {
    if (busy) return;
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
      title = f?.[1] || prompt.slice(0, 48),
      category =
        ["family", "wedding", "pets", "travel", "family"][index] || "family";
    const brief = {
      sample: f?.[0],
      id,
      title,
      facts: prompt,
      createdAt: now,
      updatedAt: now,
      audience: "family" as const,
      assetMode: "video" as const,
      plotKey: "the-quest" as const,
      status: "draft" as const,
      duration: length,
      aspectRatio: aspect,
      category,
    };
    try {
      if (!generate) {
        await draftPhotos(id, photos);
        saveStory({
          ...brief,
          story: { title, hook: prompt, sections: [], cta: "" },
        });
        if (!loadLibrary().some((d) => d.id === id))
          throw Error("This device has no room for the draft.");
        mark(id);
        say("Draft and photos saved on this device.");
        return;
      }
      if (!(await isAuthed())) {
        say("Sign in before generating. Save your draft before leaving.");
        return;
      }
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...brief,
          company: title,
          referenceImages: photos,
          videoModel: "alibaba/happy-wan/reference-to-video",
          resolution: "720p",
          tone: "warm",
          style: "cinematic",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.message || "Movie generation failed.");
      const movie = data.story.assets?.find(
        (a: { kind: string }) => a.kind === "video",
      );
      if (!movie) throw Error("The provider returned no movie.");
      show(movie.url);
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
          disabled={!!busy}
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
            disabled={!!busy}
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
          disabled={!!busy}
          maxLength={4000}
          onChange={(e) => write(e.target.value)}
          placeholder="My sister and I find a secret door in our childhood home…"
        />
      </label>
      <div className="choices">
        <select
          aria-label="Length"
          value={length}
          disabled={!!busy}
          onChange={(e) => time(+e.target.value)}
        >
          <option value="5">5 seconds</option>
          <option value="10">10 seconds</option>
        </select>
        <select
          aria-label="Frame"
          disabled={!!busy}
          value={aspect}
          onChange={(e) => frame(e.target.value)}
        >
          {["16:9", "9:16", "1:1", "4:3"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        HappyWan · 720p
      </div>
      <p>
        Use photos you have permission to share. Put your main subject first.{" "}
        {ready
          ? "Generating sends your photos to fal."
          : "Live generation is awaiting setup. You can save a draft now."}
      </p>
      <div className="choices">
        <button
          className={ready ? "ghost" : "primary"}
          disabled={!!busy}
          onClick={() => submit(false)}
        >
          Save draft
        </button>
        {ready && (
          <button
            className="primary"
            disabled={!!busy}
            onClick={() => submit(true)}
          >
            Generate · {length * 5 + 4} credits
          </button>
        )}
        {saved && (
          <a href={"/dashboard?create=video&draft=" + saved}>
            Open in studio <ArrowUpRight />
          </a>
        )}
      </div>
      <p role="status">{busy || note}</p>
      {url && <video src={url} controls playsInline />}
    </div>
  );
}
