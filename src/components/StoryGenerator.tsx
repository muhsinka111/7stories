"use client";
import { sampleVideo, samplePoster } from "@/lib/studioSamples";

import { useAstraPick } from "./useAstraPick";
import ReferenceGuide from "./ReferenceGuide";
import { findYoutubeLinks, mostlyYoutubeLink, withoutYoutubeLinks, imageLinkIn } from "@/lib/youtubeUrl";
import { briefs, holidayBriefs } from "@/lib/briefs";
import Downloads from "./Downloads";
import Astra, { current, type Plan } from "./Astra";
import StudioPrompts from "./StudioPrompts";
import { storyboard, type Track } from "@/lib/astra";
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
  BookOpen,
  AudioLines,
  Video,
  Bookmark,
  SlidersHorizontal,
  Clapperboard,
} from "lucide-react";
import {
  quote,
  usd,
  videoModels,
  withModel,
  animated,
  explainer,
  astraPick,
  setShopper,
} from "@/lib/rates";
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

export default function StoryGenerator({
  credits,
}: {
  credits?: number | null;
}) {
  const [category, setCategory] = useState(CATEGORIES[0].key);
  const [style, setStyle] = useState("cinematic");
  const [format, setFormat] = useState("story");
  const [videoModel, setVideoModel] = useState("happywan");
  // True once the person picks a model themselves; until then Astra picks.
  const [picked, setPicked] = useState(false);
  const [imageModel] = useState(IMAGE_MODELS[0].key);
  const [llmModel, setLlmModel] = useState("direct");
  const [tone, setTone] = useState("professional");
  const [language, setLanguage] = useState("English");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [resolution, setResolution] = useState("480p");
  const [duration, setDuration] = useState(15);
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
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [linkDone, setLinkDone] = useState<{ title: string; hasTranscript: boolean } | null>(null);
  const [enhanceMsg, setEnhanceMsg] = useState<string | null>(null);
  const [hasMovie, setHasMovie] = useState(false);
  useEffect(() => {
    fetch("/api/generate", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.pending?.length) setHasMovie(true);
      })
      .catch(() => {});
  }, []);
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
  const [output, setOutput] = useState<AssetMode>("video");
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
  const [paying, setPaying] = useState(false);
  const [payable, setPayable] = useState(false);
  const [resume, setResume] = useState<number | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search),
      mode = q.get("create");
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => {
        setShopper({ first: Boolean(d.firstMovie) });
        setPayable(Boolean(d.movieCheckout));
      })
      .catch(() => {});
    if (q.get("payment") === "cancelled")
      toast("Checkout cancelled. Nothing was charged.", "info");
    if (mode) {
      setOutput("video");
      setLlmModel("direct");
    }

    if (q.get("from") === "remix") {
      const brief = sessionStorage.getItem("own28");
      if (brief) {
        setFacts(brief);
        sessionStorage.removeItem("own28");
      }
    }
    const holidayIdea = holidayBriefs.find((b) => b.id === q.get("brief"));
    if (holidayIdea) {
      setStyle(holidayIdea.style);
      setCategory(holidayIdea.category);
      setFacts(holidayIdea.prompt);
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
    if (Object.hasOwn(videoModels, q.get("videoModel") || "")) {
      setVideoModel(q.get("videoModel")!);
      setPicked(true);
    }
    if (["gpt-4.1", "gpt-4o-mini"].includes(q.get("model") || ""))
      setLlmModel(q.get("model")!);
    const f = films.find((f) => f[0] === q.get("sample"));
    const choice = CATEGORIES.find((c) => c.key === q.get("category"));
    if (!preset && !holidayIdea) setCategory(choice?.key || "family");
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
              Object.hasOwn(videoModels, s.videoModel || "")
                ? s.videoModel!
                : "happywan",
            );
            setPicked(Object.hasOwn(videoModels, s.videoModel || ""));
            setAspectRatio(s.aspectRatio || "16:9");
            setDraftId(s.id);
            const found = CATEGORIES.find((c) => c.key === s.category);
            if (found) setCategory(found.key);
            draftPhotos(s.id)
              .then(setRefImages)
              .catch(() => toast("Could not load draft photos", "error"))
              .finally(() => {
                if (q.get("payment") !== "paid") return;
                toast("Thanks! Confirming your payment…", "info");
                setResume(0);
              });
          }
        });
  }, []);
  async function keep(quiet = false) {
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
        videoModel: settings.videoModel,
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
      if (quiet) return id;
      toast(
        signed
          ? "Project saved. Reference photos stay on this device."
          : "Saved on this device",
      );
    } catch {
      toast("Unable to save project", "error");
    }
    return null;
  }
  // Pay for this one movie at checkout when the balance doesn't cover it.
  async function checkout() {
    if (!(await isAuthed())) {
      toast("Please sign in to make your movie.", "info");
      router.push("/login");
      return;
    }
    setPaying(true);
    try {
      const id = await keep(true);
      if (!id) return;
      const res = await fetch("/api/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movie: true,
          amountCents: quote(settings).max - Math.round((credits ?? 0) * 5),
          draft: id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) location.assign(data.url);
      else toast(data.message || "Checkout could not start.", "error");
    } finally {
      setPaying(false);
    }
  }
  // Astra picks the model from the brief: one named in it, or one suited to
  // the kind of scene, as long as it can make this length without photos or
  // audio. A model the person chose in the review always wins.
  const astraModel = (text: string, length: number) =>
    astraPick(text, length, !!(refImages.length || tracks.length));
  const astra = useAstraPick(
    facts,
    duration,
    !!(refImages.length || tracks.length),
    !picked && (output === "video" || output === "both"),
  );
  const chosen = picked
    ? Object.hasOwn(videoModels, videoModel)
      ? videoModel
      : "happywan"
    : astra.model;
  // A length or quality the chosen model can't make falls back to the nearest it can.
  const settings = withModel(
    {
      model: llmModel,
      videoModel: chosen,
      resolution,
      duration,
      assetMode: output,
    },
    chosen,
  );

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
          setError(data.message || "Your balance is too low for this video.");
          toast(
            data.message || "Your balance is too low for this video.",
            "error",
          );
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
          ? `Your story is ready! (${data.price} charged)`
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

  // After checkout, start the paid movie once Stripe's payment reaches the balance.
  useEffect(() => {
    if (resume === null || !draftId || loading) return;
    const ready =
      credits != null &&
      Math.round(credits * 5) >= quote(settings).max &&
      Boolean(facts.trim());
    const t = setTimeout(
      () => {
        if (ready) {
          setResume(null);
          history.replaceState(null, "", location.pathname + "?create=video");
          toast("Payment received. Your movie is starting.");
          void generate();
        } else if (resume > 40) {
          setResume(null);
          setError(
            "Your payment is still being confirmed. It will show in your balance shortly, then press Generate movie.",
          );
        } else {
          window.dispatchEvent(new Event("creditsChanged"));
          setResume(resume + 1);
        }
      },
      ready ? 0 : 3000,
    );
    return () => clearTimeout(t);
  }, [resume, draftId, credits, facts, loading]);

  async function generate() {
    if (
      short ||
      avatarBusy ||
      loading ||
      planning ||
      !facts.trim() ||
      preparing ||
      enhancing ||
      linkBusy
    )
      return;
    if (mostlyYoutubeLink(facts)) {
      await linkToPrompt();
      return;
    }
    const body = {
      plotKey: arc || categoryToPlot(category),
      category,
      style,
      format,
      videoModel: settings.videoModel,
      imageModel,
      model: llmModel,
      company,
      facts,
      referenceImages: refImages,
      tracks: output === "video" ? tracks : [],
      shots:
        llmModel === "direct"
          ? current(plan, facts, settings.duration)
          : undefined,
      tone,
      language,
      aspectRatio,
      duration: settings.duration,
      resolution: settings.resolution,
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
      videoModel: settings.videoModel,
      aspectRatio,
      duration: settings.duration,
      resolution: settings.resolution,
      seed: Math.floor(Math.random() * 1e6),
    });
  }

  // Turn a pasted YouTube link into an original movie prompt in the idea box.
  async function linkToPrompt() {
    const link = findYoutubeLinks(facts)[0];
    if (!link || linkBusy) return false;
    setLinkBusy(true);
    setLinkMsg("Reading the YouTube video and writing your prompt…");
    setLinkDone(null);
    try {
      const res = await fetch("/api/link-to-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: "https://www.youtube.com/watch?v=" + link.id,
          notes: withoutYoutubeLinks(facts),
          settings: { duration, aspect: aspectRatio, language },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.prompt) {
        setLinkMsg(data.message || "Could not turn that link into a prompt. Try again.");
        return false;
      }
      setFacts(String(data.prompt).replace(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be)\/\S*/gi, "").trim());
      setLinkDone({ title: data.source?.title || "", hasTranscript: !!data.source?.hasTranscript });
      setLinkMsg(null);
      return true;
    } catch {
      setLinkMsg("Could not turn that link into a prompt. Try again.");
      return false;
    } finally {
      setLinkBusy(false);
    }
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
      window.dispatchEvent(new Event("creditsChanged"));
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
        ...recommendedStyles(category).map(
          (k) => VISUAL_STYLES.find((v) => v.key === k)!,
        ),
        ...VISUAL_STYLES,
        ...extra.filter((e) => !VISUAL_STYLES.some((v) => v.key === e.key)),
      ].map((s) => [s.key, s]),
    ).values(),
  );

  const [panel, setPanel] = useState(""),
    [tip, setTip] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const film = output === "video" || output === "both";
  // Tell the customer when Astra's reading of the brief changes the model.
  const [told, setTold] = useState("");
  if (film && !picked && astra.reason && told !== astra.model + astra.reason) {
    setTold(astra.model + astra.reason);
    setTip(
      "Astra picked " +
        videoModels[astra.model].label +
        ": " +
        astra.reason.replace(/\.?$/, ".") +
        " Change it in the review.",
    );
  }
  const locked = loading || planning || avatarBusy || enhancing || preparing;
  const close = () => setPanel("");
  const open = (title: string) => () => setPanel(title);
  const ask = () => {
    setTip("Tell Astra what happens in your movie.");
    input.current?.focus();
  };
  const direction = (v: string) => {
    const n = detectTime(v);
    if (n && film && n !== detectTime(facts)) setDuration(n);
    setFacts(v);
    setTip("");
    setEnhanceMsg(null);
    setLinkMsg(null);
    setLinkDone(null);
    setError(null);
    // A brief about the inside of the body gets a realistic 3D medical look.
    if (film && explainer(v) && !explainer(facts) && !explainer(style)) {
      setStyle("Realistic 3D medical render");
      setTip("I switched to a realistic 3D medical look. Change it in Style.");
    }
    // A brief that newly asks for a cartoon gets an animated look.
    else if (film && animated(v) && !explainer(v) && !animated(facts) && !animated(style)) {
      setStyle(/anime/i.test(v) ? "anime" : "2D cartoon animation");
      setTip("I switched to a cartoon look. Change it in Style.");
    }
    const next = astraModel(v, n || duration);
    if (film && !picked && next !== astraModel(facts, duration))
      setTip(
        "Astra picked " +
          videoModels[next].label +
          " for this movie" +
          ((n || duration) > videoModels[next].max
            ? ", which makes up to " + videoModels[next].max + " seconds"
            : "") +
          ". Change it in the review.",
      );
  };
  const sheet = (title: string, body: React.ReactNode) => (
    <Sheet
      title={title}
      open={panel === title}
      close={close}
      action={
        <button type="button" className="gold28" onClick={close}>
          Done
        </button>
      }
    >
      {body}
    </Sheet>
  );
  return (
    <div className="maker28">
      <Slate
        title={
          film
            ? "Movie maker"
            : output === "text"
              ? "Story maker"
              : "Cover maker"
        }
      >
        <button
          className="save28"
          type="button"
          onClick={() => void keep()}
          disabled={!facts.trim()}
        >
          <Bookmark />
          Save draft
        </button>
      </Slate>
      {sample && (
        <button
          className="save28"
          onClick={() => {
            setSample(undefined);
            setStyle("cinematic");
            setCategory("family");
            setFacts("");
            setCompany("");
            savePlan(undefined);
            setTip("");
            input.current?.focus();
          }}
        >
          × Start from scratch
        </button>
      )}
      <div className="layout28">
        <div className="composer28">
          <div className="chat28">
            <h2 className="step28">
              <i>1</i>
              {film ? "Describe your movie" : "Describe your story"}
              <small>Who is in it, where it happens, what goes on</small>
            </h2>
            {(tip || enhanceMsg) && <p className="tip28">{tip || enhanceMsg}</p>}
            <div className="message28">
              <textarea
                ref={input}
                aria-label="Message Astra"
                rows={4}
                className={linkDone ? "ytFilled28" : undefined}
                value={facts}
                onChange={(e) => direction(e.target.value)}
                disabled={locked}
                placeholder={
                  film
                    ? "My family discovers a hidden city under the snow…"
                    : cat.starterPrompt
                }
              />
              {findYoutubeLinks(facts).length > 0 && (
                <div className="ytChip28" role="status">
                  <span>YouTube link detected</span>
                  <button type="button" onClick={() => void linkToPrompt()} disabled={locked || linkBusy}>
                    <Sparkles />
                    {linkBusy ? "Writing…" : "Turn into prompt"} · Free
                  </button>
                </div>
              )}
              {film && imageLinkIn(facts) && refImages.length < 50 && (
                <div className="ytChip28" role="status">
                  <span>Image link detected</span>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      const u = imageLinkIn(facts);
                      if (!u) return;
                      setRefImages((p) => (p.includes(u) ? p : [...p, u].slice(0, 50)));
                      setFacts("");
                      setTip("Added as a reference photo. Now describe your movie.");
                    }}
                  >
                    Use as reference image
                  </button>
                </div>
              )}
              {(linkMsg || linkDone) && (
                <p className="tip28 ytNote28">
                  {linkMsg ||
                    "Prompt ready" +
                      (linkDone?.title ? " · inspired by “" + linkDone.title + "”" : "") +
                      (linkDone && !linkDone.hasTranscript ? " (from the video’s title and description)" : "") +
                      ". Edit it, then generate your movie."}
                </p>
              )}
              <div className="row28">
                {film && (
                  <button
                    aria-label="Add photos"
                    title="Add photos"
                    onClick={open("Cast & photos")}
                  >
                    <Paperclip />
                    {refImages.length || ""}
                  </button>
                )}
                <button onClick={enhance} disabled={locked}>
                  <Sparkles />
                  Enhance · 3¢ max
                </button>
                <button
                  className="send28"
                  aria-label="Send to Astra"
                  onClick={() => {
                    if (!facts.trim()) return ask();
                    if (mostlyYoutubeLink(facts)) {
                      void linkToPrompt();
                      return;
                    }
                    if (output === "video") {
                      if (
                        llmModel === "direct" &&
                        !current(plan, facts, duration)
                      ) {
                        savePlan({
                          brief: facts,
                          duration,
                          shots: storyboard(facts, duration),
                        });
                      }
                      setPanel("Script & voice");
                    } else setPanel("Review");
                  }}
                >
                  <ArrowUp />
                </button>
              </div>
            </div>
            {refImages.length > 0 && film && (
              <div className="strip25">
                {refImages.slice(0, 5).map((src, i) => (
                  <img key={i} src={src} alt={"Reference " + (i + 1)} />
                ))}
              </div>
            )}
          </div>
          {film && (
            <section className="setup28" aria-label="Movie setup">
              <h2 className="step28">
                <i>2</i>
                Set it up
                <small>Shape, length and quality. The price updates as you choose.</small>
              </h2>
              <div className="field28">
                <span>Shape</span>
                <div className="aspect28 frames28" role="group" aria-label="Aspect ratio">
                  {(
                    [
                      ["16:9", "Wide", "YouTube, TV"],
                      ["9:16", "Vertical", "TikTok, Reels"],
                      ["1:1", "Square", "Instagram"],
                      ["4:3", "Classic", "Old film"],
                    ] as const
                  ).map(([r, name, use]) => (
                    <button
                      type="button"
                      key={r}
                      aria-pressed={r === aspectRatio}
                      disabled={locked}
                      onClick={() => setAspectRatio(r)}
                    >
                      <i style={{ aspectRatio: r.replace(":", "/") }} aria-hidden="true" />
                      <b>{name}</b>
                      <small>
                        {r} · {use}
                      </small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="field28">
                <span>Length</span>
                <div className="aspect28 lengths28" role="group" aria-label="Movie length">
                  {[10, 15, 30, 45, 60, 120, 300, 600]
                    .filter((n) => n <= (videoModels[settings.videoModel]?.max ?? 600) && n >= (videoModels[settings.videoModel]?.min ?? 2))
                    .map((n) => (
                      <button type="button" key={n} aria-pressed={n === duration} disabled={locked} onClick={() => setDuration(n)}>
                        {n < 60 ? n + "s" : n / 60 + " min"}
                      </button>
                    ))}
                  <button type="button" aria-pressed={![10, 15, 30, 45, 60, 120, 300, 600].includes(duration)} disabled={locked} onClick={open("Review")}>
                    {[10, 15, 30, 45, 60, 120, 300, 600].includes(duration) ? "Custom" : duration + "s"}
                  </button>
                </div>
              </div>
              <div className="field28">
                <span>Quality</span>
                <div className="aspect28 quality28" role="group" aria-label="Video quality">
                  {(["480p", "720p", "1080p"] as const)
                    .filter((r, i) => videoModels[settings.videoModel]?.rates[i] != null)
                    .map((r) => (
                      <button
                        type="button"
                        key={r}
                        aria-pressed={r === resolution}
                        disabled={locked}
                        onClick={() => setResolution(r)}
                      >
                        <b>{r === "480p" ? "Preview" : r === "720p" ? "HD" : "Full HD"}</b>
                        <small>
                          {r} · {usd(quote({ ...settings, resolution: r }).max)}
                        </small>
                      </button>
                    ))}
                </div>
              </div>
              <div className="field28">
                <span>Look</span>
                <div className="lookRow28">
                  <button type="button" onClick={open("Style & framing")} disabled={locked}>
                    <SlidersHorizontal />
                    {styleOptions
                      .find((s) => s.key === style)
                      ?.label.replace(/^[^a-zA-Z]+/, "") || style}
                  </button>
                  {output === "video" && (
                    <button
                      type="button"
                      onClick={open("Review")}
                      disabled={locked}
                      title={picked ? "Model you chose" : "Astra chose this model for your brief"}
                    >
                      <Clapperboard />
                      {videoModels[settings.videoModel].label}
                      {picked ? "" : " · Astra"}
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
          <section className="extras28" aria-label="Extras">
            <h2 className="step28">
              <i>{film ? 3 : 2}</i>
              Extras
              <small>Optional: add your cast, a voice-over, or start from a template</small>
            </h2>
            <div className="tools28">

              {film && (
                <button onClick={open("Cast & photos")}>
                  <ScanFace />
                  Cast & photos
                </button>
              )}
              {output === "video" && (
                <button onClick={open("Script & voice")}>
                  <AudioLines />
                  Script{tracks.length ? " · " + tracks.length : " & voice"}
                </button>
              )}
              <button onClick={open("Story details")}>
                <BookOpen />
                Story details
              </button>
              {output === "video" && (
                <button onClick={open("Video reference")}>
                  <Video />
                  Video link
                </button>
              )}
              {film && (
              <StudioPrompts
                onUse={(h) => {
                  setFacts(h.prompt);
                  savePlan(undefined);
                  if (h.title) setCompany(h.title.slice(0, 80));
                  if (h.duration && h.duration >= 2 && h.duration <= 600)
                    setDuration(Math.round(h.duration));
                  if (h.aspect && ["16:9", "9:16", "1:1", "4:3"].includes(h.aspect))
                    setAspectRatio(h.aspect);
                  if (h.language) setLanguage(h.language);
                  setLlmModel("direct");
                }}
              />
            )}
                {film && (
                  <a className="scriptLink28" href="/script-generator">Script generator</a>
                )}
            </div>
            {film && (hasMovie || !!movie) && (
              <a className="filmLink28" href="/script-generator?mode=film">
                <Clapperboard />
                <span><b>Make a longer film</b><small>Up to 60 min in 6 sessions</small></span>
                <span aria-hidden="true">→</span>
              </a>
            )}
          </section>
          <div className={"options28" + (film ? " set28" : "")}>
            <div className="row28">
              <h2>{film ? "Length & quality" : "Production"}</h2>
              <button onClick={open("Style & framing")}>
                <SlidersHorizontal />
                {styleOptions
                  .find((s) => s.key === style)
                  ?.label.replace(/^[^a-zA-Z]+/, "") || style}
                {film ? " · " + aspectRatio : ""}
              </button>
            </div>
            <Order
              settings={settings}
              astra={astra.model}
              balance={credits}
              change={(s) => {
                setDuration(s.duration);
                setLlmModel(s.model);
                if (s.videoModel !== settings.videoModel) setPicked(true);
                setVideoModel(s.videoModel);
                setResolution(s.resolution);
              }}
              disabled={locked}
              open={open("Review")}
              review={panel === "Review"}
              close={() => {
                close();
                if (!facts.trim()) ask();
              }}
              reason={!facts.trim() ? "Add your idea" : undefined}
              onConfirm={() => {
                close();
                void generate();
              }}
              onPay={
                payable && output === "video"
                  ? () => {
                      close();
                      void checkout();
                    }
                  : undefined
              }
              paying={paying || resume !== null}
            >
              <p className="brief28">
                {facts || "Add an idea or pick a template before generating."}
              </p>
              <p>
                {cat.label} · {style}
                {film
                  ? " · " + aspectRatio + " · " + refImages.length + " photos"
                  : ""}
              </p>
              {sample &&
                output === "video" &&
                duration !== seconds(sample) &&
                seconds(sample) <= videoModels[settings.videoModel].max &&
                seconds(sample) >= videoModels[settings.videoModel].min && (
                <button
                  type="button"
                  disabled={loading || planning}
                  className="btn btn-ghost text-sm"
                  onClick={() => setDuration(seconds(sample))}
                >
                  Match sample length · {seconds(sample)}s ·{" "}
                  {usd(quote({ ...settings, duration: seconds(sample) }).max)}
                </button>
              )}
            </Order>
          </div>
          {error && (
            <p className="error28" role="alert">
              {error}
            </p>
          )}
        </div>
        <Showcase
          sample={sample}
          onPick={(id) => {
            const b = briefs.find((b) => b.id === id)!;
            const changed =
              facts.trim() &&
              !briefs.some((v) => v.prompt === facts) &&
              !cat.videoConcepts.includes(facts) &&
              facts !== cat.starterPrompt &&
              !films.some((f) => f[3] === facts);
            if (
              changed &&
              !confirm("Replace your current description with this example?")
            )
              return;
            setCategory(b.category);
            setStyle(b.style);
            setSample(b.id);
            input.current?.scrollIntoView({
              block: "center",
              behavior: "smooth",
            });
            setFacts(b.prompt);
            savePlan(undefined);
            setArc("");

            setTip(
              "I loaded the " +
                b.name.toLowerCase() +
                " brief. Change the characters or setting to make it yours.",
            );
          }}
        />
      </div>
      {sheet(
        "Cast & photos",
        <>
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
          <details className="fold21" open>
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
                Your movie uses up to 50 photos in order. Covers use the written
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
                    Save current photo as character
                  </button>
                </div>
                <p className="text-[10px] text-[--muted]">
                  The first uploaded photo is saved. Use a clear face-on shot
                  for best consistency.
                </p>
              </div>
            </div>
          </details>
        </>,
      )}
      {sheet(
        "Story details",
        <>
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
        </>,
      )}
      {sheet(
        "Style & framing",
        <>
          {" "}
          <div className="looks28">
            {[
              ["cinematic", "Cinematic", "dawn"],
              ["storybook 3D animation", "3D animation", "sleigh"],
              ["vintage", "Vintage", "vows"],
              ["documentary", "Documentary", "mic"],
              ["historical epic", "Epic", "rome"],
              ["photoreal", "Photoreal", "spring"],
            ].map(([key, label, id]) => (
              <button
                key={key}
                aria-pressed={style === key}
                onClick={() => setStyle(key)}
              >
                <img src={samplePoster(id)} alt="" />
                <span>{label}</span>
              </button>
            ))}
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
                  {s.label.replace(/^[^a-zA-Z]+/, "")}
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
        </>,
      )}
      {sheet(
        "Script & voice",
        <>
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
        </>,
      )}
      {sheet(
        "Video reference",
        <>
          <ReferenceGuide
            disabled={locked}
            append={(text) =>
              setFacts((prev) => [prev, text].filter(Boolean).join("\n"))
            }
          />
        </>,
      )}
      {loading && (
        <Process
          label={take ? "Making your movie" : phase || "Writing your story"}
          stage={movie ? 2 : 1}
          live={!!movie}
        >
          {take && <Production movie={movie} {...take} />}
        </Process>
      )}
      {(planning || enhancing || preparing) && (
        <Process
          label={
            planning
              ? "Arranging scenes"
              : enhancing
                ? "Refining your story"
                : "Preparing photos"
          }
          stage={1}
        />
      )}
      <div ref={monitor} className={story ? "card monitor finished28" : ""}>
        {story && (
          <article className="space-y-5">
            {movie && (
              <div className="finish24">
                <small>
                  ✓ Movie ready · {movie.duration}s · {movie.resolution} ·{" "}
                  {usd(movie.cost || 0)}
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
                <a className="filmLink28 filmLinkResult28" href="/script-generator?mode=film">
                  <Clapperboard />
                  <span><b>Make a longer film</b><small>Up to 60 min in 6 sessions</small></span>
                  <span aria-hidden="true">→</span>
                </a>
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
                          ".message28 textarea",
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
                  {story.assets
                    .map((a) =>
                      a.provider === "HappyWan" ? "7Stories" : a.provider,
                    )
                    .join(" · ")}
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
                  onChange={(e) => setDraft({ ...draft, hook: e.target.value })}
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
                  onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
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
                    <p className="text-[--ink]/85 leading-relaxed">{s.body}</p>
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
  );
}
