"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  CATEGORIES,
  VISUAL_STYLES,
  FORMATS,
  categoryToPlot,
  recommendedStyles,
} from "@/lib/categories";
import { AssetMode, VIDEO_MODELS, IMAGE_MODELS } from "@/lib/media";
import { LLM_MODELS } from "@/lib/models";
import { useToast } from "@/components/Toast";
import { loadLibrary } from "@/lib/library";
import { preparePhotos, draftPhotos } from "@/lib/photos";
import { films } from "@/lib/films";
import { PLOTS } from "@/lib/plots";
import { newId } from "@/lib/library";
import { isAuthed, saveStory, loadStories } from "@/lib/storiesClient";

interface StorySection {
  heading: string;
  body: string;
}
interface MediaAsset {
  kind: "image" | "video";
  url: string;
  provider: string;
}
interface GeneratedStory {
  title: string;
  hook: string;
  sections: StorySection[];
  pullQuote?: string;
  cta: string;
  assets?: MediaAsset[];
}

const OUTPUTS: { key: AssetMode; label: string; icon: string; desc: string }[] =
  [
    { key: "text", label: "Story", icon: "✍️", desc: "Written only" },
    { key: "image", label: "+ Image", icon: "🖼️", desc: "cinematic cover" },
    { key: "video", label: "+ Video", icon: "🎬", desc: "cinematic film" },
    { key: "both", label: "Both", icon: "🎥", desc: "image + video" },
  ];

export default function StoryGenerator() {
  const [category, setCategory] = useState(CATEGORIES[0].key);
  const [style, setStyle] = useState("cinematic");
  const [format, setFormat] = useState("story");
  const [videoModel, setVideoModel] = useState(VIDEO_MODELS[0].key);
  const [imageModel, setImageModel] = useState(IMAGE_MODELS[0].key);
  const [llmModel, setLlmModel] = useState(LLM_MODELS[0].key);
  const [tone, setTone] = useState("professional");
  const [language, setLanguage] = useState("English");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [resolution, setResolution] = useState("720p");
  const [duration, setDuration] = useState(5);
  const [preparing, setPreparing] = useState(false);
  const [platform, setPlatform] = useState("custom");
  const PLATFORMS = [
    { key: "custom", label: "Custom", ratio: null, res: null },
    { key: "tiktok", label: "TikTok / Reels", ratio: "9:16", res: "1080p" },
    { key: "youtube", label: "YouTube / Ads", ratio: "16:9", res: "1080p" },
    { key: "instagram", label: "Instagram", ratio: "1:1", res: "1080p" },
    { key: "cinematic", label: "Cinematic", ratio: "21:9", res: "1080p" },
  ] as const;
  function applyPlatform(k: string) {
    setPlatform(k);
    const p = PLATFORMS.find((x) => x.key === k);
    if (p && p.ratio) setAspectRatio(p.ratio as string);
    if (p && p.res) setResolution(p.res as string);
  }
  const [enhancing, setEnhancing] = useState(false);
  const [enhanceMsg, setEnhanceMsg] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [facts, setFacts] = useState("");
  const [refImages, setRefImages] = useState<string[]>([]);
  const [refUrl, setRefUrl] = useState("");
  const [characters, setCharacters] = useState<
    { id: string; name: string; image_url: string }[]
  >([]);
  const [charName, setCharName] = useState("");
  useEffect(() => {
    loadCharacters();
  }, []);
  async function loadCharacters() {
    try {
      const r = await fetch("/api/characters");
      const d = await r.json();
      if (d.ok) setCharacters(d.characters);
    } catch {}
  }
  async function saveCharacter() {
    if (!refImages[0] || !charName.trim()) {
      toast("Add a photo and name your character first.", "info");
      return;
    }
    const r = await fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: charName.trim(), imageUrl: refImages[0] }),
    });
    const d = await r.json();
    if (r.status === 401) {
      toast("Please sign in to save characters.", "info");
      router.push("/login");
      return;
    }
    if (!d.ok) {
      toast(d.message || "Couldn't save character.", "error");
      return;
    }
    toast(`Character "${charName.trim()}" saved!`);
    setCharName("");
    await loadCharacters();
  }
  function useCharacter(c: { id: string; name: string; image_url: string }) {
    setRefImages([c.image_url]);
    toast(`Loaded character "${c.name}" — it will appear in your story.`);
  }
  const [output, setOutput] = useState<AssetMode>("text");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("");
  const [story, setStory] = useState<GeneratedStory | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<GeneratedStory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const lastRef = useRef<any>(null);

  const [sample, setSample] = useState<string>();
  const [arc, setArc] = useState("");
  const [draftId, setDraftId] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(location.search),
      mode = q.get("create");
    if (mode === "image" || mode === "video" || mode === "text")
      setOutput(mode);
    const f = films.find((f) => f[0] === q.get("sample"));
    setCategory("family");
    if (f) {
      setSample(f[0]);
      setCompany(f[1]);
      setFacts(f[3]);
      setTone("warm");
      setCategory(
        f[0] === "vows"
          ? "wedding"
          : f[0] === "coast"
            ? "pets"
            : f[0] === "dawn"
              ? "travel"
              : "family",
      );
      setDuration(f[0] === "sleigh" ? 10 : 5);
    }
    setArc(PLOTS.find((p) => p.key === q.get("plot"))?.key || "");
    if (q.get("draft"))
      isAuthed()
        .then(loadStories)
        .then((list) => {
          const s = [...list, ...loadLibrary()].find(
            (item) => item.id === q.get("draft"),
          );
          if (s) {
            setFacts(s.facts);
            setCompany(s.title);
            setArc(s.plotKey);
            if (films.some((f) => f[0] === s.sample)) setSample(s.sample);
            setDuration(s.duration || 5);
            setAspectRatio(s.aspectRatio || "16:9");
            setDraftId(s.id);
            const found = CATEGORIES.find((c) => c.key === s.category);
            if (found) setCategory(found.key);
            draftPhotos(s.id)
              .then(setRefImages)
              .catch(() => toast("Could not load draft photos", "error"));
          }
        });
  }, []);
  async function keep() {
    const title = company.trim() || facts.slice(0, 44),
      now = new Date().toISOString(),
      id = draftId || newId();
    try {
      const signed = await isAuthed();
      if (!signed) await draftPhotos(id, refImages);
      await saveStory(signed, {
        id,
        title,
        facts,
        createdAt: now,
        updatedAt: now,
        assetMode: output,
        sample,
        duration,
        aspectRatio,
        category,
        status: "draft",
        audience: category === "family" ? "family" : "creator",
        plotKey:
          PLOTS.find((p) => p.key === (arc || categoryToPlot(category)))?.key ||
          "the-quest",
        story: story || { title, hook: facts, sections: [], cta: "" },
      });
      setDraftId(id);
      toast(signed ? "Saved to projects" : "Saved on this device");
    } catch {
      toast("Unable to save project", "error");
    }
  }
  async function submit(body: any) {
    const authed = await isAuthed();
    if (!authed) {
      toast("Please sign in to generate stories.", "info");
      router.push("/login");
      return false;
    }
    setLoading(true);
    setError(null);
    setStory(null);
    setEditing(false);
    setPhase("Writing your story…");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === "unauthorized") {
          toast("Please sign in to generate stories.", "info");
          router.push("/login");
        } else if (data.error === "insufficient_credits") {
          setError(data.message || "Not enough credits.");
          toast(data.message || "Not enough credits.", "error");
        } else if (data.error === "config_missing") {
          setError(
            "Story engine isn't configured yet (OPENAI_API_KEY missing).",
          );
          toast("Story engine isn't configured yet.", "error");
        } else if (data.error === "media_config_missing") {
          setError(data.message || "Image/video needs FAL_KEY.");
          toast(data.message || "Image/video needs FAL_KEY.", "error");
        } else {
          setError(data.message || "Generation failed.");
          toast(data.message || "Generation failed.", "error");
        }
        return false;
      }
      setStory(data.story);
      toast(
        data.cost
          ? `Your story is ready! (used ${data.cost} credits)`
          : "Your story is ready!",
      );
      return true;
    } catch (err) {
      const m = err instanceof Error ? err.message : "Something went wrong.";
      setError(m);
      toast(m, "error");
      return false;
    } finally {
      setLoading(false);
      setPhase("");
    }
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      plotKey: arc || categoryToPlot(category),
      category,
      style,
      format,
      videoModel,
      imageModel,
      model: llmModel,
      company,
      facts,
      referenceImages: refImages,
      tone,
      language,
      aspectRatio,
      duration,
      resolution,
      assetMode: output,
    };
    lastRef.current = body;
    await submit(body);
  }

  // Re-run the same story with a new random seed → a fresh variation.
  async function regenerate() {
    if (!lastRef.current) return;
    await submit({ ...lastRef.current, seed: Math.floor(Math.random() * 1e6) });
  }

  // Re-run with a new seed AND the current model/style/aspect/resolution choices
  // (change the style or engine in the form first, then Redesign for a new look).
  async function redesign() {
    if (!lastRef.current) return;
    await submit({
      ...lastRef.current,
      style,
      imageModel,
      videoModel,
      aspectRatio,
      duration,
      resolution,
      seed: Math.floor(Math.random() * 1e6),
    });
  }

  async function enhance() {
    if (!facts.trim()) {
      setEnhanceMsg("Write a short idea in the box, then enhance it.");
      return;
    }
    setEnhancing(true);
    setEnhanceMsg(null);
    try {
      const res = await fetch("/api/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: facts,
          category,
          style,
          format,
          model: llmModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEnhanceMsg(
          data.error === "config_missing"
            ? "Enhancer needs OPENAI_API_KEY."
            : data.error || "Enhance failed.",
        );
        return;
      }
      setFacts(data.prompt);
      setEnhanceMsg("✨ Enhanced — review and tweak, then generate.");
    } catch {
      setEnhanceMsg("Enhance failed. Try again.");
    } finally {
      setEnhancing(false);
    }
  }

  async function addRefFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    setPreparing(true);
    try {
      const photos = await preparePhotos(files, 50 - refImages.length);
      setRefImages((p) => [...p, ...photos].slice(0, 50));
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setPreparing(false);
    }
  }
  function addRefUrl() {
    const u = refUrl.trim();
    if (refImages.length >= 50) return toast("Maximum 50 photos", "error");
    if (u && /^https?:\/\//.test(u)) setRefImages((p) => [...p, u]);
    setRefUrl("");
  }

  const cat = CATEGORIES.find((c) => c.key === category)!;
  const styleOptions = recommendedStyles(category).map((s) =>
    VISUAL_STYLES.find((v) => v.key === s)!,
  );

  return (
    <>
      <div className="studioTitle">
        <h1>
          {output === "text" ? "Story" : output === "image" ? "Image" : "Video"}{" "}
          studio
        </h1>
        <button type="button" disabled={!facts.trim()} onClick={keep}>
          Save draft
        </button>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Form */}
        <form onSubmit={generate} className="card p-6 md:p-8 space-y-6">
          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Project title
            </label>
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Grandma Rosa's journey"
              className="w-full px-4 py-3"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Describe your scene
            </label>
            <textarea
              required
              rows={6}
              value={facts}
              onChange={(e) => setFacts(e.target.value)}
              placeholder={cat.starterPrompt}
              className="w-full px-4 py-3 resize-none"
            />
            <div className="flex items-center justify-between gap-3 mt-2">
              <p className="text-[11px] text-[--muted]">
                Optional: type a rough idea, then let the AI expand it into a
                full prompt.
              </p>
              <button
                type="button"
                onClick={enhance}
                disabled={enhancing}
                className="btn btn-ghost text-sm px-4 py-2 shrink-0 disabled:opacity-60"
              >
                {enhancing ? "Enhancing…" : "✨ Enhance prompt"}
              </button>
            </div>
            {enhanceMsg && (
              <p className="mt-2 text-xs text-[--accent]">{enhanceMsg}</p>
            )}
          </div>

          <label className="block">
            Story arc
            <select
              className="w-full p-3 mt-2"
              value={arc}
              onChange={(e) => setArc(e.target.value)}
            >
              <option value="">Match my category</option>
              {PLOTS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              What kind of story?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  type="button"
                  key={c.key}
                  onClick={() => {
                    setCategory(c.key);
                    setStyle(recommendedStyles(c.key)[0]);
                  }}
                  title={c.description}
                  className={`relative px-3 py-2.5 rounded-lg border text-left transition-all ${
                    c.key === category
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 shadow-[0_0_0_1px_var(--accent),0_0_22px_rgba(139,124,255,0.45)] text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  {c.key === category && (
                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[--accent] text-white text-xs grid place-items-center font-bold">
                      ✓
                    </span>
                  )}
                  <div className="text-lg mb-1">{c.emoji}</div>
                  <div className="font-semibold text-sm truncate">
                    {c.label}
                  </div>
                </button>
              ))}
            </div>
            <p className="text-xs text-[--muted] mt-2">{cat.tagline}</p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Visual style
            </label>
            <div className="flex flex-wrap gap-2">
              {styleOptions.map((s) => (
                <button
                  type="button"
                  key={s.key}
                  onClick={() => setStyle(s.key)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${
                    s.key === style
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 shadow-[0_0_0_1px_var(--accent),0_0_22px_rgba(139,124,255,0.45)] text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[--muted] mt-1">
              Recommended for {cat.label} — changes with your category.
            </p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Format
            </label>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => (
                <button
                  type="button"
                  key={f.key}
                  onClick={() => setFormat(f.key)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${
                    f.key === format
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 shadow-[0_0_0_1px_var(--accent),0_0_22px_rgba(139,124,255,0.45)] text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  {f.icon} {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Reference images{" "}
              <span className="normal-case text-[--muted]/70">
                (optional — add photos)
              </span>
            </label>
            <div className="flex items-center gap-2 mb-3">
              <label className="btn btn-ghost text-sm px-4 py-2 cursor-pointer shrink-0">
                {preparing ? "Preparing…" : "Upload photos"} ({refImages.length}
                /50)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={preparing}
                  onChange={addRefFiles}
                  className="hidden"
                />
              </label>
              <input
                value={refUrl}
                onChange={(e) => setRefUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRefUrl();
                  }
                }}
                placeholder="…or paste an image URL"
                className="flex-1 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addRefUrl}
                className="btn btn-ghost text-sm px-3 py-2 shrink-0"
              >
                Add
              </button>
            </div>
            {refImages.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {refImages.map((src, i) => (
                  <div
                    key={i}
                    className="relative w-16 h-16 rounded-lg overflow-hidden border border-[--border]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`reference ${i}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRefImages((p) => p.filter((_, j) => j !== i))
                      }
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-black/80 text-white text-xs grid place-items-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] text-[--muted] mt-2">
              HappyWan uses up to 50 photos in order. Other video models may use
              only the first photo.
            </p>

            {/* Character builder */}
            <div className="mt-4 pt-4 border-t border-[--border] space-y-3">
              <p className="text-xs uppercase tracking-widest text-[--muted]">
                🧑 Your characters
              </p>
              {characters.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {characters.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => useCharacter(c)}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-[--border] hover:border-[--accent]/50 text-xs"
                      title="Use this character in your story"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.image_url}
                        alt={c.name}
                        className="w-6 h-6 rounded object-cover"
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[--muted]">
                  No characters yet — upload a photo and save it to reuse the
                  same face.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  placeholder="Character name (e.g. Elif)"
                  className="flex-1 min-w-[140px] px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={saveCharacter}
                  className="btn btn-ghost text-sm px-3 py-2 shrink-0"
                >
                  💾 Save current photo as character
                </button>
              </div>
              <p className="text-[10px] text-[--muted]">
                The first uploaded photo is saved. Use a clear face-on shot for
                best consistency.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Output
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {OUTPUTS.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => setOutput(m.key)}
                  className={`px-3 py-3 rounded-lg border text-center transition-all ${
                    m.key === output
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 shadow-[0_0_0_1px_var(--accent),0_0_22px_rgba(139,124,255,0.45)] text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  <div className="text-xl mb-1">{m.icon}</div>
                  <div className="font-semibold text-sm">{m.label}</div>
                  <div className="text-[11px] text-[--muted]">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Image engine
            </label>
            <select
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value)}
              className="w-full px-4 py-3 appearance-none cursor-pointer"
            >
              {IMAGE_MODELS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} — {m.vendor} ({m.hint})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[--muted] mt-1">
              Used when output includes an image.
            </p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Video engine
            </label>
            <select
              value={videoModel}
              onChange={(e) => {
                setVideoModel(e.target.value);
                setResolution("720p");
              }}
              className="w-full px-4 py-3 appearance-none cursor-pointer"
            >
              {VIDEO_MODELS.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label} — {v.vendor} ({v.hint})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[--muted] mt-1">
              Choose HappyWan to use multiple photos.
            </p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Language model
            </label>
            <select
              value={llmModel}
              onChange={(e) => setLlmModel(e.target.value)}
              className="w-full px-4 py-3 appearance-none cursor-pointer"
            >
              {LLM_MODELS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} — {m.vendor} ({m.hint})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[--muted] mt-1">
              Powers the writing. GPT-4.1 gives the best prose.
            </p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Tone
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { k: "professional", l: "Professional" },
                { k: "warm", l: "Warm" },
                { k: "bold", l: "Bold" },
                { k: "empathetic", l: "Empathetic" },
              ].map((t) => (
                <button
                  type="button"
                  key={t.k}
                  onClick={() => setTone(t.k)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${
                    t.k === tone
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  {t.l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-4 py-3 appearance-none cursor-pointer"
            >
              {[
                "English",
                "Turkish",
                "Spanish",
                "French",
                "German",
                "Arabic",
                "Italian",
                "Portuguese",
              ].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[--muted] mt-1">
              The story is written in this language.
            </p>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Size & quality
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
              {PLATFORMS.map((p) => (
                <button
                  type="button"
                  key={p.key}
                  onClick={() => applyPlatform(p.key)}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] transition-all ${
                    platform === p.key
                      ? "border-[--accent] bg-[--accent]/25 ring-1 ring-[--accent] text-[--ink]"
                      : "border-[--border] text-[--muted] hover:text-[--ink]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
              {["16:9", "1:1", "9:16", "4:3"].map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setAspectRatio(r)}
                  className={`px-3 py-2 rounded-lg border text-center text-sm transition-all ${
                    r === aspectRatio
                      ? "border-2 border-[--accent] bg-[--accent]/25 ring-2 ring-[--accent]/60 text-[--ink]"
                      : "border-[--border] hover:bg-white/5"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              className="w-full px-4 py-3 appearance-none cursor-pointer"
            >
              {(videoModel === VIDEO_MODELS[0].key
                ? ["720p", "1080p"]
                : ["720p", "1080p", "4K"]
              ).map((s) => (
                <option key={s} value={s}>
                  {s === "4K"
                    ? "4K Ultra HD"
                    : s === "1080p"
                      ? "1080p Full HD"
                      : "720p HD"}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[--muted] mt-1">
              HappyWan supports landscape, square and portrait movies.
            </p>
          </div>

          {videoModel === VIDEO_MODELS[0].key &&
            (output === "video" || output === "both") && (
              <label>
                Movie length
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full p-3"
                >
                  <option value={5}>5 seconds · 25 video credits</option>
                  <option value={10}>10 seconds · 50 video credits</option>
                </select>
              </label>
            )}
          <button
            type="submit"
            disabled={loading || preparing}
            className="btn btn-primary w-full justify-center disabled:opacity-60"
          >
            {loading ? phase || "Working…" : "✨ Generate my story"}
          </button>

          {error && (
            <p className="text-sm text-red-400 bg-red-400/5 border border-red-400/20 rounded-lg px-4 py-3">
              {error}
            </p>
          )}
        </form>

        {/* Output */}
        <div className="card monitor">
          {!story && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-center text-[--muted]">
              <video
                className="w-full rounded-xl mb-5"
                key={sample}
                controls
                muted
                loop
                playsInline
                poster={"/films/" + (sample || "sleigh") + ".webp"}
                src={"/films/" + (sample || "sleigh") + ".mp4"}
              />
              <strong>Sample preview</strong>
              <p className="max-w-xs">
                Save your brief as a draft or sign in to generate your own
                story.
              </p>
            </div>
          )}

          {loading && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="text-4xl mb-4 animate-pulse">✍️</div>
              <p className="text-[--muted]">
                {phase || "Structuring your narrative…"}
              </p>
            </div>
          )}

          {story && (
            <article className="space-y-5">
              {/* Edit / Copy / Regenerate / Redesign toolbar */}
              <div className="flex items-center flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={regenerate}
                  disabled={loading}
                  className="btn btn-ghost text-sm px-3 py-1.5 disabled:opacity-60"
                  title="Re-run with a new seed for a fresh variation"
                >
                  🎲 Regenerate
                </button>
                <button
                  type="button"
                  onClick={redesign}
                  disabled={loading}
                  className="btn btn-ghost text-sm px-3 py-1.5 disabled:opacity-60"
                  title="Change the style or engine in the form, then apply a new look"
                >
                  🎨 Redesign
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = [
                      story.title,
                      story.hook,
                      ...story.sections.map((x) => `${x.heading}\n${x.body}`),
                      story.cta,
                    ].join("\n\n");
                    navigator.clipboard
                      ?.writeText(text)
                      .then(() => toast("Story copied!"))
                      .catch(() => toast("Couldn't copy.", "error"));
                  }}
                  className="btn btn-ghost text-sm px-3 py-1.5"
                >
                  ⤴ Copy
                </button>
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStory(draft);
                      setEditing(false);
                      toast("Changes saved!");
                    }}
                    className="btn btn-primary text-sm px-3 py-1.5"
                  >
                    ✓ Done editing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(JSON.parse(JSON.stringify(story)));
                      setEditing(true);
                    }}
                    className="btn btn-ghost text-sm px-3 py-1.5"
                  >
                    ✏️ Edit story
                  </button>
                )}
              </div>

              {story.assets && story.assets.length > 0 && (
                <div className="space-y-3">
                  {story.assets.map((a, i) =>
                    a.kind === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={i}
                        src={a.url}
                        alt={story.title}
                        className="w-full rounded-xl object-cover border border-[--border]"
                      />
                    ) : (
                      <video
                        key={i}
                        src={a.url}
                        controls
                        className="w-full rounded-xl border border-[--border]"
                      />
                    ),
                  )}
                  <p className="text-[11px] text-[--muted]">
                    Generated with{" "}
                    {story.assets.map((a) => a.provider).join(" · ")}
                  </p>
                </div>
              )}

              {editing && draft ? (
                <div className="space-y-4">
                  <label className="block text-xs uppercase tracking-widest text-[--muted]">
                    Title
                  </label>
                  <input
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                    className="w-full px-3 py-2"
                  />
                  <label className="block text-xs uppercase tracking-widest text-[--muted]">
                    Hook
                  </label>
                  <textarea
                    rows={2}
                    value={draft.hook}
                    onChange={(e) =>
                      setDraft({ ...draft, hook: e.target.value })
                    }
                    className="w-full px-3 py-2"
                  />
                  {draft.sections.map((s, i) => (
                    <div key={i} className="space-y-2">
                      <label className="block text-xs uppercase tracking-widest text-[--muted]">
                        Section {i + 1} — heading
                      </label>
                      <input
                        value={s.heading}
                        onChange={(e) => {
                          const sections = [...draft.sections];
                          sections[i] = {
                            ...sections[i],
                            heading: e.target.value,
                          };
                          setDraft({ ...draft, sections });
                        }}
                        className="w-full px-3 py-2"
                      />
                      <label className="block text-xs uppercase tracking-widest text-[--muted]">
                        Body
                      </label>
                      <textarea
                        rows={4}
                        value={s.body}
                        onChange={(e) => {
                          const sections = [...draft.sections];
                          sections[i] = {
                            ...sections[i],
                            body: e.target.value,
                          };
                          setDraft({ ...draft, sections });
                        }}
                        className="w-full px-3 py-2"
                      />
                    </div>
                  ))}
                  <label className="block text-xs uppercase tracking-widest text-[--muted]">
                    CTA
                  </label>
                  <input
                    value={draft.cta}
                    onChange={(e) =>
                      setDraft({ ...draft, cta: e.target.value })
                    }
                    className="w-full px-3 py-2"
                  />
                </div>
              ) : (
                <>
                  <p className="text-[--muted] text-sm italic">{story.hook}</p>
                  <h3 className="text-2xl font-black amber-grad">
                    {story.title}
                  </h3>
                  {story.sections.map((s, i) => (
                    <section key={i}>
                      <h4 className="text-sm font-bold uppercase tracking-wider text-[--accent] mb-1">
                        {s.heading}
                      </h4>
                      <p className="text-[--ink]/85 leading-relaxed">
                        {s.body}
                      </p>
                    </section>
                  ))}
                  {story.pullQuote && (
                    <blockquote className="border-l-2 border-[--accent] pl-4 italic text-[--ink]/90">
                      “{story.pullQuote}”
                    </blockquote>
                  )}
                  <div className="pt-4 border-t border-[--border]">
                    <p className="text-sm text-[--muted]">
                      <span className="font-semibold text-[--ink]">
                        Next step:
                      </span>{" "}
                      {story.cta}
                    </p>
                  </div>
                </>
              )}
            </article>
          )}
        </div>
      </div>
    </>
  );
}
