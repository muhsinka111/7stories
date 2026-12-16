"use client";
import { useState } from "react";
import { ASPECTS, GENRES, IDEA_MAX, LANGUAGES, STYLES } from "@/lib/promptAgent";
import { FILM_MINUTES } from "@/lib/filmLengths";
import { PLAN_KEY, dollars, runtime } from "@/lib/projectFormat";

type Plan = {
  title: string; logline: string; idea: string; seconds: number; prices: Record<string, number>; signedIn: boolean;
  bible: { characters?: { name: string; description: string }[]; setting?: string; look?: string; tone?: string };
  settings: { genre: string; aspect: string; style: string; language: string };
  sessions: { position: number; title: string; synopsis: string; duration: number; prompt: string }[];
};

export default function FilmPlanner() {
  const [idea, setIdea] = useState("");
  const [minutes, setMinutes] = useState(10);
  const [sessions, setSessions] = useState(0);
  const [o, setO] = useState({ genre: "Any", aspect: "16:9", style: "Any", language: "English" });
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const minSessions = Math.ceil(minutes / 10);

  async function make() {
    if (idea.trim().length < 3) return setError("Describe your film idea in a few words.");
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "plan", idea, minutes, sessions: sessions || undefined, settings: { ...o, duration: 60 } }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.message || "The film planner could not finish. Please try again.");
      setPlan(d);
      setTimeout(() => document.getElementById("fpResult")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!plan) return;
    setSaving(true);
    const body = JSON.stringify({ title: plan.title, logline: plan.logline, idea: plan.idea, bible: plan.bible, settings: { aspect: plan.settings.aspect, language: plan.settings.language, style: plan.settings.style }, sessions: plan.sessions });
    const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (r.ok) return location.assign("/projects/" + (await r.json()).id);
    if (r.status === 401) {
      localStorage.setItem(PLAN_KEY, body);
      return location.assign("/login?next=" + encodeURIComponent("/projects?import=1"));
    }
    setSaving(false);
    setError((await r.json().catch(() => ({}))).message || "Could not save the project.");
  }

  return (
    <div className="sg">
      <ol className="sgSteps" aria-label="How it works">
        <li className="on"><b>1</b> Idea</li>
        <li className={plan ? "on" : ""}><b>2</b> Sessions</li>
        <li><b>3</b> Whole film</li>
      </ol>
      <section className="sgCard">
        <label className="sgLabel" htmlFor="fpIdea">Your film idea</label>
        <textarea id="fpIdea" value={idea} maxLength={IDEA_MAX} rows={4} onChange={(e) => setIdea(e.target.value)} placeholder="A retired detective and her teenage grandson chase a stolen painting across Istanbul…" />
        <div className="sgCount">{idea.length}/{IDEA_MAX}</div>
        <div className="sgOpts">
          <label>Film length
            <select value={minutes} onChange={(e) => { const m = Number(e.target.value); setMinutes(m); if (sessions && sessions < Math.ceil(m / 10)) setSessions(0); }}>
              {FILM_MINUTES.map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label>Sessions
            <select value={sessions} onChange={(e) => setSessions(Number(e.target.value))}>
              <option value={0}>Auto</option>
              {[1, 2, 3, 4, 5, 6].filter((n) => n >= minSessions).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Genre<select value={o.genre} onChange={(e) => setO({ ...o, genre: e.target.value })}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select></label>
          <label>Aspect ratio<select value={o.aspect} onChange={(e) => setO({ ...o, aspect: e.target.value })}>{ASPECTS.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>Style / mood<select value={o.style} onChange={(e) => setO({ ...o, style: e.target.value })}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Language<select value={o.language} onChange={(e) => setO({ ...o, language: e.target.value })}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
        </div>
        <p className="sgNote">Up to 60 minutes in up to 6 sessions of 10 minutes each. Planning is free.</p>
        <button className="sxBtn sgGo" type="button" disabled={busy} onClick={make}>
          {busy ? "Writing your whole film… (up to a minute)" : "Plan my whole film"}
        </button>
        {error && <p className="sgError" role="alert">{error}</p>}
      </section>

      {plan && (
        <section className="sgResult" id="fpResult">
          <div className="sgCard">
            <small>Your film · {plan.sessions.length} sessions · {runtime(plan.seconds)}</small>
            <h2>{plan.title}</h2>
            {plan.logline && <p className="sgLogline">{plan.logline}</p>}
            <p className="sgMeta">To make it: {dollars(plan.prices["480p"])} at 480p · {dollars(plan.prices["720p"])} at 720p · {dollars(plan.prices["1080p"])} at 1080p</p>
            <div className="sgButtons">
              <button className="sxBtn" type="button" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save as a film project →"}</button>
            </div>
            {!plan.signedIn && <p className="sgNote">You’ll sign in first; your plan is kept and saved right after.</p>}
          </div>
          {plan.bible?.characters?.length ? (
            <div className="sgCard">
              <h3>Series bible</h3>
              <ul className="fpBible">{plan.bible.characters.map((c) => <li key={c.name}><b>{c.name}</b> {c.description}</li>)}</ul>
              {plan.bible.setting && <p className="sgSub"><span>World</span> {plan.bible.setting}</p>}
              {plan.bible.look && <p className="sgSub"><span>Look</span> {plan.bible.look}</p>}
              {plan.bible.tone && <p className="sgSub"><span>Tone</span> {plan.bible.tone}</p>}
            </div>
          ) : null}
          <div className="sgCard">
            <h3>Sessions</h3>
            <ol className="sgScenes">
              {plan.sessions.map((s) => (
                <li key={s.position}>
                  <b>Session {s.position}: {s.title}<em> · {runtime(s.duration)}</em></b>
                  <p>{s.synopsis}</p>
                  <details><summary>Movie prompt</summary><p className="sgPrompt">{s.prompt}</p></details>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </div>
  );
}
