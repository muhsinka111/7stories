"use client";
import { useEffect, useState } from "react";
import { ASPECTS, DURATIONS, GENRES, IDEA_MAX, LANGUAGES, STYLES } from "@/lib/promptAgent";
import { GUEST_PROMPTS_KEY, studioUrl } from "@/lib/promptHandoff";

type Scene = { heading: string; seconds: string; action: string; camera: string; audio: string };
type Settings = { genre: string; duration: number; aspect: string; style: string; language: string };
type Result = { title: string; logline: string; scenes: Scene[]; script: string; prompt: string; settings: Settings; savedId?: string | null };
type Saved = { id: string; title: string; logline: string; script: string; prompt: string; idea: string; settings: Settings; created_at?: string };

const lengthLabel = (n: number) => (n < 60 ? n + " seconds" : n % 60 ? Math.floor(n / 60) + " min " + (n % 60) + " s" : n / 60 + (n === 60 ? " minute" : " minutes"));

function guestList(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(GUEST_PROMPTS_KEY) || "[]");
  } catch {
    return [];
  }
}

export default function ScriptGenerator() {
  const [idea, setIdea] = useState("");
  const [settings, setSettings] = useState<Settings>({ genre: "Any", duration: 15, aspect: "16:9", style: "Any", language: "English" });
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [refine, setRefine] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [mine, setMine] = useState<Saved[]>([]);

  useEffect(() => {
    fetch("/api/prompts")
      .then((r) => r.json())
      .then((d) => {
        setSignedIn(!!d.signedIn);
        setMine(d.signedIn ? d.prompts : guestList());
      })
      .catch(() => setSignedIn(false));
  }, []);

  const set = (k: keyof Settings, v: string | number) => setSettings((s) => ({ ...s, [k]: v }));

  async function generate(mode: "new" | "refine" | "again") {
    if (idea.trim().length < 3) return setError("Describe your movie idea in a few words.");
    setBusy(true);
    setError("");
    setNote("");
    try {
      const r = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          idea,
          settings,
          ...(mode !== "new" && result ? { previous: result } : {}),
          ...(mode === "refine" ? { instruction: refine } : {}),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.message || "Something went wrong. Please try again.");
      setResult(d);
      setSignedIn(!!d.signedIn);
      setRefine("");
      if (d.signedIn) {
        setNote("Saved to My prompts.");
        fetch("/api/prompts").then((x) => x.json()).then((x) => setMine(x.prompts || [])).catch(() => {});
      } else {
        const item: Saved = { id: "g" + Date.now(), title: d.title, logline: d.logline, script: d.script, prompt: d.prompt, idea, settings: d.settings, created_at: new Date().toISOString() };
        const list = [item, ...guestList()].slice(0, 30);
        try { localStorage.setItem(GUEST_PROMPTS_KEY, JSON.stringify(list)); } catch {}
        setMine(list);
      }
      setTimeout(() => document.getElementById("sgResult")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied.");
    } catch {
      setNote("Copy failed. Select the text and copy it.");
    }
  }
  function usePrompt(p: { prompt: string; title?: string; settings: Settings }) {
    location.assign(studioUrl({ prompt: p.prompt, title: p.title, duration: p.settings?.duration, aspect: p.settings?.aspect, language: p.settings?.language, style: p.settings?.style }));
  }
  async function remove(id: string) {
    if (signedIn) await fetch("/api/prompts?id=" + encodeURIComponent(id), { method: "DELETE" }).catch(() => {});
    else {
      try { localStorage.setItem(GUEST_PROMPTS_KEY, JSON.stringify(guestList().filter((x) => x.id !== id))); } catch {}
    }
    setMine((m) => m.filter((x) => x.id !== id));
  }
  function open(p: Saved) {
    setIdea(p.idea || p.title);
    setSettings({ ...settings, ...p.settings });
    setResult({ title: p.title, logline: p.logline, scenes: [], script: p.script, prompt: p.prompt, settings: p.settings });
    setTimeout(() => document.getElementById("sgResult")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <div className="sg">
      <ol className="sgSteps" aria-label="How it works">
        <li className="on"><b>1</b> Idea</li>
        <li className={result ? "on" : ""}><b>2</b> Prompt</li>
        <li><b>3</b> Movie</li>
      </ol>

      <section className="sgCard">
        <label className="sgLabel" htmlFor="sgIdea">Your movie idea</label>
        <textarea
          id="sgIdea"
          value={idea}
          maxLength={IDEA_MAX}
          rows={4}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="A lonely lighthouse keeper finds a message in a bottle from the future…"
        />
        <div className="sgCount">{idea.length}/{IDEA_MAX}</div>
        <div className="sgOpts">
          <label>Genre<select value={settings.genre} onChange={(e) => set("genre", e.target.value)}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select></label>
          <label>Length<select value={settings.duration} onChange={(e) => set("duration", Number(e.target.value))}>{DURATIONS.map((d) => <option key={d} value={d}>{lengthLabel(d)}</option>)}</select></label>
          <label>Aspect ratio<select value={settings.aspect} onChange={(e) => set("aspect", e.target.value)}>{ASPECTS.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>Style / mood<select value={settings.style} onChange={(e) => set("style", e.target.value)}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Language<select value={settings.language} onChange={(e) => set("language", e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
        </div>
        <button className="sxBtn sgGo" type="button" disabled={busy} onClick={() => generate("new")}>
          {busy ? "Writing your script…" : "Generate my script & prompt"}
        </button>
        {error && <p className="sgError" role="alert">{error}</p>}
      </section>

      {result && (
        <section className="sgResult" id="sgResult">
          <div className="sgCard">
            <small>Your movie</small>
            <h2>{result.title}</h2>
            {result.logline && <p className="sgLogline">{result.logline}</p>}
            <p className="sgMeta">{result.settings.genre !== "Any" ? result.settings.genre + " · " : ""}{lengthLabel(result.settings.duration)} · {result.settings.aspect}{result.settings.style !== "Any" ? " · " + result.settings.style : ""} · {result.settings.language}</p>
          </div>

          {(result.scenes.length > 0 || result.script) && (
            <div className="sgCard">
              <h3>Scene-by-scene script</h3>
              {result.scenes.length > 0 ? (
                <ol className="sgScenes">
                  {result.scenes.map((s, i) => (
                    <li key={i}>
                      <b>{s.heading}{s.seconds ? <em> · {s.seconds}</em> : null}</b>
                      <p>{s.action}</p>
                      {s.camera && <p className="sgSub"><span>Camera</span> {s.camera}</p>}
                      {s.audio && <p className="sgSub"><span>Sound</span> {s.audio}</p>}
                    </li>
                  ))}
                </ol>
              ) : (
                <pre className="sgPre">{result.script}</pre>
              )}
            </div>
          )}

          <div className="sgCard sgPromptCard">
            <div className="sgRow">
              <h3>Movie prompt</h3>
              <span>{result.prompt.length.toLocaleString("en-US")} characters</span>
            </div>
            <p className="sgPrompt">{result.prompt}</p>
            <div className="sgButtons">
              <button className="sxBtn" type="button" onClick={() => usePrompt(result)}>Use this prompt → Make the movie</button>
              <button className="sxGhost" type="button" onClick={() => copy(result.prompt)}>Copy prompt</button>
              {result.script && <button className="sxGhost" type="button" onClick={() => copy(result.title + "\n\n" + result.logline + "\n\n" + result.script)}>Copy script</button>}
            </div>
            {note && <p className="sgNote" role="status">{note}</p>}
            {signedIn === false && (
              <p className="sgNote">Saved on this device. <a href="/signup?next=/script-generator">Create a free account</a> to keep your prompts in your studio.</p>
            )}
          </div>

          <div className="sgCard">
            <h3>Refine it</h3>
            <div className="sgChips">
              {["Make it more dramatic", "Make it funnier", "Darker mood", "Faster pacing", "More cinematic camera work", "Add dialogue"].map((c) => (
                <button key={c} type="button" disabled={busy} onClick={() => setRefine(c)}>{c}</button>
              ))}
            </div>
            <div className="sgRefine">
              <input value={refine} maxLength={400} onChange={(e) => setRefine(e.target.value)} placeholder="Tell us what to change…" aria-label="What to change" />
              <button className="sxBtn" type="button" disabled={busy || !refine.trim()} onClick={() => generate("refine")}>{busy ? "…" : "Refine"}</button>
            </div>
            <button className="sxGhost sgAgain" type="button" disabled={busy} onClick={() => generate("again")}>Regenerate a new version</button>
          </div>
        </section>
      )}

      {mine.length > 0 && (
        <section className="sgCard sgMine">
          <h3>My prompts</h3>
          {!signedIn && <p className="sgNote">Kept on this device. <a href="/signup?next=/script-generator">Sign up</a> to save them to your account.</p>}
          <ul>
            {mine.map((p) => (
              <li key={p.id}>
                <button type="button" className="sgMineOpen" onClick={() => open(p)}>
                  <b>{p.title}</b>
                  <span>{p.logline || p.prompt.slice(0, 90)}</span>
                </button>
                <div className="sgMineActions">
                  <button type="button" onClick={() => usePrompt(p)}>Use</button>
                  <button type="button" onClick={() => copy(p.prompt)}>Copy</button>
                  <button type="button" aria-label={"Delete " + p.title} onClick={() => remove(p.id)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
