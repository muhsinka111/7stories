"use client";
import { useState } from "react";
import { referenceMax, money, usd } from "@/lib/rates";

async function sample(source: string) {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  if (!source.startsWith("blob:")) v.crossOrigin = "anonymous";
  function wait(event: string, action: () => void) {
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => end(false), 20000);
      const ok = () => end(true),
        bad = () => end(false);
      function end(success: boolean) {
        clearTimeout(timer);
        v.removeEventListener(event, ok);
        v.removeEventListener("error", bad);
        if (success) resolve();
        else
          reject(
            Error("Cannot read this video. Choose a local MP4 or WebM file."),
          );
      }
      v.addEventListener(event, ok);
      v.addEventListener("error", bad);
      action();
    });
  }
  try {
    await wait("loadedmetadata", () => {
      v.src = source;
    });
    if (!Number.isFinite(v.duration) || !v.videoWidth)
      throw Error("Select a video file.");
    const canvas = document.createElement("canvas"),
      scale = 360 / Math.max(v.videoWidth, v.videoHeight);
    canvas.width = v.videoWidth * scale;
    canvas.height = v.videoHeight * scale;
    const frames = [];
    for (const t of [0.08, 0.36, 0.64, 0.92]) {
      await wait("seeked", () => {
        v.currentTime = t * v.duration;
      });
      canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.78));
    }
    return frames;
  } finally {
    v.removeAttribute("src");
    v.load();
    if (source.startsWith("blob:")) URL.revokeObjectURL(source);
  }
}
async function request(body: object) {
  const r = await fetch("/api/reference", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error((await r.json()).error);
  return r;
}
export default function ReferenceGuide({
  append,
  disabled,
}: {
  append: (text: string) => void;
  disabled: boolean;
}) {
  const [link, setLink] = useState(""),
    [frames, setFrames] = useState<string[]>([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [direction, setDirection] = useState("");
  function reset() {
    setFrames([]);
    setMessage("");
    setDirection("");
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Please try a different video.",
      );
    } finally {
      setBusy(false);
    }
  }
  function preview(file?: File) {
    reset();
    void run(async () => {
      let url = link.trim();
      if (file) url = URL.createObjectURL(file);
      else if (url.startsWith("https://photos.app.goo.gl/"))
        url = URL.createObjectURL(await (await request({ link: url })).blob());
      else if (!/^https:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(url))
        throw Error(
          "For a social media page, select a video file you have permission to use.",
        );
      setFrames(await sample(url));
    });
  }
  return (
    <>
      <p className="text-sm mt-3 text-zinc-400">
        Start with who, where and what changes. Add a camera move and an ending.
        Try “Follow Dad through the sunny kitchen. Move in as he opens my letter
        and smiles.”
      </p>
      <details className="mt-3 rounded-xl border border-white/15 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">
          Use a reference video · Link or file
        </summary>
        <fieldset
          disabled={disabled || busy}
          className="grid min-w-0 gap-3 mt-3"
        >
          <p>
            Paste a public Google Photos share link for one video up to 50 MB or
            a direct MP4 or WebM link that allows browser access. For social
            posts, choose a file you have permission to use.
          </p>
          <input
            aria-label="Reference video link"
            className="p-3 w-full min-w-0"
            placeholder="https://photos.app.goo.gl/…"
            value={link}
            onChange={(e) => {
              reset();
              setLink(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                preview();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!link.trim()}
            onClick={() => preview()}
          >
            Preview frames · Free
          </button>
          <input
            aria-label="Reference video file"
            type="file"
            className="w-full min-w-0"
            accept="video/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setLink("");
                preview(file);
              }
              e.target.value = "";
            }}
          />
          {frames.length > 0 && (
            <>
              <div className="grid grid-cols-4 gap-1">
                {frames.map((src, i) => (
                  <img
                    className="rounded-md"
                    key={i}
                    src={src}
                    alt={"Frame " + (i + 1)}
                  />
                ))}
              </div>
              <p>
                Astra sends these four stills to OpenAI for visual direction.
                Audio stays out of the analysis. Review the result before adding
                it to your scene.
              </p>
              {!direction && (
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() =>
                    run(async () => {
                      const data = await (await request({ frames })).json();
                      setDirection(data.prompt);
                      setMessage("Analyzed · " + money(data.credits) + " charged");
                      window.dispatchEvent(new Event("creditsChanged"));
                    })
                  }
                >
                  Analyze with Astra · up to {usd(referenceMax)}
                </button>
              )}
            </>
          )}
          {direction && (
            <>
              <textarea
                aria-label="Visual direction"
                rows={5}
                className="p-3 w-full"
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!direction.trim()}
                onClick={() => {
                  append(direction);
                  reset();
                  setLink("");
                  setMessage("Added to your scene.");
                }}
              >
                Add to my scene
              </button>
            </>
          )}
          <p role="status">{busy ? "Working…" : message}</p>
        </fieldset>
      </details>
    </>
  );
}
