"use client";
import { descriptions } from "@/lib/catalog";
import ReferenceGuide from "./ReferenceGuide";
import { briefs } from "@/lib/briefs";
import Downloads from "./Downloads";
import Astra, { current, type Plan } from "./Astra";
import type { Track } from "@/lib/astra";
import Quote from "./Quote";
import { quote, usd } from "@/lib/rates";
import { AvatarStudio, Production, SceneList } from "./Production";
import { ExtendMovie } from "./RenderShelf";
import { render, poll, type RenderMovie } from "@/lib/render";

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
import { films, seconds, storyCategory, highlights } from "@/lib/films";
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

export default function StoryGenerator({
  credits,
}: {
  credits?: number | null;
}) {
  const [category, setCategory] = useState(CATEGORIES[0].key);
  const [style, setStyle] = useState("cinematic");
  const [format, setFormat] = useState("story");
  const [videoModel, setVideoModel] = useState("happywan");
  const [imageModel] = useState(IMAGE_MODELS[0].key);
  const [llmModel, setLlmModel] = useState("gpt-4o-mini");
  const [tone, setTone] = useState("professional");
  const [language, setLanguage] = useState("English");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [resolution, setResolution] = useState("480p");
  const [duration, setDuration] = useState(5);
  const [preparing, setPreparing] = useState(false);
  const [platform, setPlatform] = useState("custom");
  const PLATFORMS = [
    { key: "custom", label: "Custom", ratio: null, res: null },
    { key: "tiktok", label: "TikTok / Reels", ratio: "9:16", res: "1080p" },
    { key: "youtube", label: "YouTube / Ads", ratio: "16:9", res: "1080p" },
    { key: "instagram", label: "Instagram", ratio: "1:1", res: "1080p" },
  ] as const;
  function applyPlatform(k: string) {
    setPlatform(k);
    const p = PLATFORMS.find((x) => x.key === k);
    if (p && p.ratio) setAspectRatio(p.ratio as string);
  }
  const [enhancing, setEnhancing] = useState(false);
  const [enhanceMsg, setEnhanceMsg] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]),
    [plan, savePlan] = useState<Plan>(),
    [planning, lock] = useState(false);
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
    setRefImages((old) =>
      [c.image_url, ...old.filter((url) => url !== c.image_url)].slice(0, 50),
    );
    toast(`Loaded character "${c.name}" — it will appear in your story.`);
  }
  const [output, setOutput] = useState<AssetMode>("text");
  const monitor = useRef<HTMLDivElement>(null),
    player = useRef<HTMLVideoElement>(null);
  const [movie, updateMovie] = useState<RenderMovie>();
  const [take, setTake] = useState<{
    brief: string;
    photos: string[];
    estimate?: number;
  }>();
  const [avatarBusy, setAvatarBusy] = useState(false);
  function focusMonitor() {
    requestAnimationFrame(() =>
      monitor.current?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
  }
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
    if (mode === "image" || mode === "video" || mode === "text") {
      setOutput(mode);
      if (mode === "video") setLlmModel("direct");
    }

    const preset = briefs.find((b) => b.id === q.get("brief"));
    if (preset) {
      setSample(preset.id);
      setStyle(preset.style);
      setCategory(preset.category);
      setFacts(preset.prompt);
    }
    const duration = Number(q.get("duration"));
    if (Number.isInteger(duration) && duration >= 2 && duration <= 600)
      setDuration(duration);
    if (["480p", "720p", "1080p"].includes(q.get("resolution") || ""))
      setResolution(q.get("resolution")!);
    if (q.get("videoModel") === "happywan-prime")
      setVideoModel("happywan-prime");
    if (["gpt-4.1", "gpt-4o-mini"].includes(q.get("model") || ""))
      setLlmModel(q.get("model")!);
    const f = films.find((f) => f[0] === q.get("sample"));
    const choice = CATEGORIES.find((c) => c.key === q.get("category"));
    if (!preset) setCategory(choice?.key || "family");
    if (choice) {
      setStyle(choice.visualStyle);
      setFacts(
        mode === "video" ? choice.videoConcepts[0] : choice.starterPrompt,
      );
    }
    if (f) {
      setSample(f[0]);

      setCompany(f[1]);
      setFacts(f[3]);
      setTone("warm");
      setCategory(storyCategory(f[0]));

      if (highlights[f[0]]?.portrait) setAspectRatio("9:16");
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
            if (Array.isArray(s.shots) && s.duration)
              savePlan({
                brief: s.facts,
                duration: s.duration,
                shots: s.shots,
              });
            setCompany(s.title);
            setArc(s.plotKey);
            if (
              films.some((f) => f[0] === s.sample) ||
              briefs.some((b) => b.id === s.sample)
            )
              setSample(s.sample);
            if (s.style) setStyle(s.style);
            if (s.language) setLanguage(s.language);
            if (s.format) setFormat(s.format);
            if (s.tone) setTone(s.tone);
            setDuration(s.duration || 5);
            setResolution(s.resolution || "480p");
            setLlmModel(
              s.model === "gpt-4.1" || s.model === "gpt-4o-mini"
                ? s.model
                : mode === "video"
                  ? "direct"
                  : "gpt-4o-mini",
            );
            setVideoModel(
              s.videoModel === "happywan-prime" ? s.videoModel : "happywan",
            );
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
      await draftPhotos(id, refImages);
      await saveStory(signed, {
        id,
        title,
        facts,
        createdAt: now,
        updatedAt: now,
        shots: current(plan, facts, duration),
        assetMode: output,
        model: llmModel,
        videoModel,
        resolution,
        sample,
        style,
        language,
        format,
        tone: tone as import("@/lib/library").SavedStory["tone"],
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
      toast(
        signed
          ? "Project saved. Reference photos stay on this device."
          : "Saved on this device",
      );
    } catch {
      toast("Unable to save project", "error");
    }
  }
  const settings = {
    model: llmModel,
    videoModel,
    resolution,
    duration,
    assetMode: output,
  };
  const short =
    credits != null && Math.round(credits * 5) < quote(settings).max;
  async function submit(body: any, queued?: string) {
    const authed = await isAuthed();
    if (!authed) {
      toast("Please sign in to generate stories.", "info");
      router.push("/login");
      return false;
    }
    if (queued) lastRef.current = null;
    setLoading(true);
    updateMovie(undefined);
    setTake(
      queued
        ? { brief: "Continue " + (movie?.title || "my movie"), photos: [] }
        : ["video", "both"].includes(settings.assetMode)
          ? {
              brief: body.facts,
              photos: body.referenceImages || [],
              estimate: quote(settings).max,
            }
          : undefined,
    );
    focusMonitor();
    setError(null);
    setStory(null);
    setEditing(false);
    setPhase("Writing your story…");
    try {
      const res = queued
        ? await poll(queued, updateMovie)
        : await render({ ...body, ...settings }, setPhase, updateMovie);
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
          setError(data.message || "Movie service unavailable.");
          toast(data.message || "Movie service unavailable.", "error");
        } else {
          setError(data.message || "Generation failed.");
          toast(data.message || "Generation failed.", "error");
        }
        return false;
      }
      setStory(data.story);
      updateMovie(data.movie);
      focusMonitor();
      setPhase(data.price + " charged");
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
      window.dispatchEvent(new Event("creditsChanged"));
      setLoading(false);
      setPhase("");
    }
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (short || avatarBusy || loading || planning) return;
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
      tracks: output === "video" ? tracks : [],
      shots: llmModel === "direct" ? current(plan, facts, duration) : undefined,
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
      setEnhanceMsg("Enhanced · " + usd(data.amount) + " charged");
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

  const extra = briefs.map((b) => ({
    key: b.style as string,
    label: b.style as string,
  }));
  const styleOptions = Array.from(
    new Map(
      [
        ...recommendedStyles(category).map((k) =>
          VISUAL_STYLES.find((v) => v.key === k)!,
        ),
        ...VISUAL_STYLES,
        ...extra.filter((e) => !VISUAL_STYLES.some((v) => v.key === e.key)),
      ].map((s) => [s.key, s]),
    ).values(),
  );
  return (
    <>
      <div className="studioTitle">
        <h1>
          {output === "text" ? "Story" : output === "image" ? "Image" : "Movie"}{" "}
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
              Output
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {OUTPUTS.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => {
                    setOutput(m.key);
                    setLlmModel(m.key === "video" ? "direct" : "gpt-4o-mini");
                  }}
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
          <h2 className="stage21">01 · Choose a starting point</h2>
          <div className="brief21">
            {briefs.map((b) => (
              <button
                type="button"
                key={b.id}
                disabled={planning || loading}
                aria-pressed={sample === b.id}
                onClick={() => {
                  const changed =
                    facts.trim() &&
                    !briefs.some((v) => v.prompt === facts) &&
                    !cat.videoConcepts.includes(facts) &&
                    facts !== cat.starterPrompt &&
                    !films.some((f) => f[3] === facts);
                  if (
                    changed &&
                    !confirm(
                      "Replace your current description with this example?",
                    )
                  )
                    return;
                  setCategory(b.category);
                  setStyle(b.style);
                  setSample(b.id);
                  setFacts(b.prompt);
                  savePlan(undefined);
                  setArc("");
                }}
              >
                <img
                  src={"/films/" + b.id + ".webp"}
                  alt={descriptions[b.id][0]}
                />
                <span>{b.name}</span>
              </button>
            ))}
          </div>
          <div className="pick7">
            <label>
              Story category
              <select
                className="w-full px-4 py-3 mt-2"
                value={category}
                disabled={loading || planning}
                onChange={(e) => {
                  const c = CATEGORIES.find((c) => c.key === e.target.value)!;
                  setCategory(c.key);
                  setStyle(c.visualStyle);
                  setSample(briefs.find((b) => b.category === c.key)?.id);
                  if (
                    !facts.trim() ||
                    briefs.some((b) => b.prompt === facts) ||
                    cat.videoConcepts.includes(facts) ||
                    facts === cat.starterPrompt
                  )
                    setFacts(
                      output === "text" ? c.starterPrompt : c.videoConcepts[0],
                    );
                }}
              >
                {CATEGORIES.map((c) => (
                  <option value={c.key} key={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <p>{cat.tagline}</p>
            <details>
              <summary>More ideas for {cat.label}</summary>{" "}
              <div>
                {(output === "text"
                  ? [cat.starterPrompt]
                  : cat.videoConcepts
                ).map((idea) => (
                  <button
                    type="button"
                    key={idea}
                    disabled={planning || loading}
                    onClick={() => {
                      if (!facts.includes(idea))
                        setFacts([facts, idea].filter(Boolean).join("\n"));
                    }}
                  >
                    + {idea}
                  </button>
                ))}
              </div>
            </details>{" "}
          </div>
          <h2 className="stage21">02 · Make it yours</h2>{" "}
          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              {category === "product"
                ? "Product name"
                : category === "brand"
                  ? "Company name"
                  : "Project title"}
            </label>
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={
                category === "brand"
                  ? "Your company"
                  : category === "product"
                    ? "Your product"
                    : "Grandma Rosa’s journey"
              }
              className="w-full px-4 py-3"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              {output === "text" ? "Tell us your story" : "Describe your scene"}
            </label>
            <textarea
              required
              rows={4}
              value={facts}
              disabled={planning}
              onChange={(e) => setFacts(e.target.value)}
              placeholder={cat.starterPrompt}
              className="w-full px-4 py-3 resize-none"
            />
            {output === "video" && (
              <>
                <a href="/dashboard?tab=remix">
                  Open Movie Remix for a timed storyboard →
                </a>
                <ReferenceGuide
                  disabled={planning || loading}
                  append={(text) =>
                    setFacts((prev) => [prev, text].filter(Boolean).join("\n"))
                  }
                />
              </>
            )}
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
                {enhancing ? "Enhancing…" : "Enhance · $0.03 max"}
              </button>
            </div>
            {enhanceMsg && (
              <p className="mt-2 text-xs text-[--accent]">{enhanceMsg}</p>
            )}
          </div>
          {(output === "video" || output === "both") && (
            <AvatarStudio
              style={style}
              credits={credits}
              lock={setAvatarBusy}
              disabled={loading || planning || refImages.length >= 50}
              add={(image) => {
                setRefImages((old) =>
                  [image, ...old.filter((v) => v !== image)].slice(0, 50),
                );
                toast("Lead avatar added to your references.");
              }}
            />
          )}
          <details className="fold21">
            <summary>Add references · {refImages.length} photos</summary>{" "}
            <div>
              <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
                Reference images{" "}
                <span className="normal-case text-[--muted]/70">
                  (optional — add photos)
                </span>
              </label>
              <div className="flex items-center gap-2 mb-3">
                <label className="btn btn-ghost text-sm px-4 py-2 cursor-pointer shrink-0">
                  {preparing ? "Preparing…" : "Upload photos"} (
                  {refImages.length}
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
                HappyWan uses up to 50 photos in order. Covers use the written
                brief.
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
                    placeholder="Character name (e.g. Maya)"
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
                  The first uploaded photo is saved. Use a clear face-on shot
                  for best consistency.
                </p>
              </div>
            </div>
          </details>
          <h2 className="stage21">03 · Direct the scene</h2>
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
              Choose a look for your scene. Suggested styles appear first.
            </p>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-[--muted] mb-2">
              Screen shape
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
                  onClick={() => {
                    setAspectRatio(r);
                    setPlatform("custom");
                  }}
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
          </div>
          <details className="fold21">
            <summary>Story arc, format, tone & language</summary>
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
          </details>
          <h2 className="stage21">04 · Set length & budget</h2>
          {sample && output === "video" && duration !== seconds(sample) && (
            <button
              type="button"
              disabled={loading || planning}
              className="btn btn-ghost text-sm"
              onClick={() => setDuration(seconds(sample))}
            >
              Match sample length · {seconds(sample)}s ·{" "}
              {quote({ ...settings, duration: seconds(sample) }).max / 5}{" "}
              credits
            </button>
          )}
          <Quote
            balance={credits}
            settings={settings}
            disabled={loading || planning}
            change={(s) => {
              setDuration(s.duration);
              setLlmModel(s.model);
              setVideoModel(s.videoModel);
              setResolution(s.resolution);
            }}
          />
          {output === "video" && (
            <Astra
              plan={plan}
              save={savePlan}
              settings={settings}
              tracks={tracks}
              setTracks={setTracks}
              lock={lock}
              brief={facts}
              write={setFacts}
              writer={setLlmModel}
              disabled={loading}
            />
          )}
          <button
            type="submit"
            disabled={short || loading || preparing || planning || avatarBusy}
            className="btn btn-primary w-full justify-center disabled:opacity-60"
          >
            {loading
              ? phase || "Working…"
              : (short ? "Need " : "Generate · ") +
                quote(settings).max / 5 +
                " credits · " +
                usd(quote(settings).max) +
                " max"}
          </button>
          {error && (
            <p className="text-sm text-red-400 bg-red-400/5 border border-red-400/20 rounded-lg px-4 py-3">
              {error}
            </p>
          )}
        </form>

        {/* Output */}
        <div className="card monitor" ref={monitor}>
          {!loading && error && (
            <p role="alert" className="text-red-300 mb-4">
              {error}
            </p>
          )}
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
                This is an example. Your movie will appear here after
                generation.
              </p>
            </div>
          )}

          {loading && take && <Production movie={movie} {...take} />}
          {loading && !take && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="text-4xl mb-4 animate-pulse">✍️</div>
              <p className="text-[--muted]">
                {phase || "Structuring your narrative…"}
              </p>
            </div>
          )}

          {story && (
            <article className="space-y-5">
              {movie && (
                <div className="finish24">
                  <small>
                    ✓ Movie ready · {movie.duration}s · {movie.resolution} ·{" "}
                    {(movie.cost || 0) / 5} credits
                  </small>
                  <h2>{movie.title}</h2>
                  <video
                    ref={player}
                    src={"/api/movie?id=" + movie.id}
                    preload="metadata"
                    controls
                    playsInline
                    className="w-full rounded-xl"
                  />
                  <h3>What happens next?</h3>
                  <ExtendMovie
                    key={movie.id}
                    movie={movie}
                    credits={credits}
                    refresh={(id) => void submit({}, id)}
                  />
                  <div className="chips24">
                    <button
                      type="button"
                      onClick={() => {
                        const last = story.sections.at(-1)?.body || facts;
                        setFacts(last);
                        setOutput("video");
                        setDuration(Math.min(5, movie.lengths?.at(-1) || 5));
                        setLlmModel("direct");
                        setResolution("480p");
                        setVideoModel("happywan");
                        toast(
                          "Last scene copied into a new preview brief. Review it before generating.",
                        );
                        savePlan(undefined);
                        document
                          .querySelector<HTMLTextAreaElement>(
                            ".work form.card textarea",
                          )
                          ?.focus();
                      }}
                    >
                      Remix last scene
                    </button>
                    <a href="/dashboard?create=video">Start new movie</a>
                  </div>
                  <SceneList
                    movie={movie}
                    seek={(start) => {
                      if (player.current) {
                        player.current.currentTime = start;
                        player.current.play().catch(() => {});
                        player.current.scrollIntoView({ block: "center" });
                      }
                    }}
                  />
                </div>
              )}
              <Downloads story={story} />
              {/* Edit / Copy / Regenerate / Redesign toolbar */}
              <div className="flex items-center flex-wrap justify-end gap-2">
                {lastRef.current && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={regenerate}
                      disabled={loading}
                      className="btn btn-ghost text-sm px-3 py-1.5 disabled:opacity-60"
                      title="Re-run with a new seed for a fresh variation"
                    >
                      Regenerate · {usd(quote(settings).max)} max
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
                  </>
                )}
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
                  {story.assets
                    .filter((a) => !movie || a.kind !== "video")
                    .map((a, i) =>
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
