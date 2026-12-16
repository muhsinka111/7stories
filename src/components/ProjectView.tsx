"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { dollars, runtime } from "@/lib/projectFormat";

type Session = {
  id: string; position: number; title: string; synopsis: string; prompt: string; duration: number;
  status: string; error: string | null; attempts: number; price: number; charged: number;
  video: string | null; progress: { done: number; total: number } | null;
};
type Settings = { speed: string; resolution: string; aspect: string; language: string; style: string };
type Data = {
  project: { id: string; title: string; logline: string; bible: { characters?: { name: string; description: string }[]; setting?: string; look?: string; tone?: string }; settings: Settings };
  sessions: Session[];
  balance: number;
};
const LABEL: Record<string, string> = {
  draft: "Not made yet", queued: "Waiting in line", starting: "Starting", rendering: "Rendering",
  done: "Ready", failed: "Failed", blocked: "Needs balance",
};

export default function ProjectView({ id }: { id: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, { title: string; prompt: string; duration: number }>>({});
  const [playing, setPlaying] = useState(0);
  const player = useRef<HTMLVideoElement>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/projects/" + id);
    if (r.status === 401) return location.assign("/login?next=/projects/" + id);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setError(d.message || "Could not load this project.");
    setData(d);
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  const working = data?.sessions.some((s) => ["queued", "starting", "rendering"].includes(s.status));
  useEffect(() => {
    if (!working) return;
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [working, load]);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/projects/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.message || "Something went wrong.");
      setData(d);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (error && !data) return <p className="pjError">{error}</p>;
  if (!data) return <p className="pjMuted">Loading…</p>;
  const { project, sessions, balance } = data;
  const ready = sessions.filter((s) => s.status === "done" && s.video);
  const planned = sessions.reduce((a, s) => a + s.duration, 0);
  const readySeconds = ready.reduce((a, s) => a + s.duration, 0);
  const toMake = sessions.filter((s) => ["draft", "failed", "blocked"].includes(s.status));
  const need = toMake.reduce((a, s) => a + s.price, 0);
  const locked = sessions.some((s) => ["queued", "starting", "rendering"].includes(s.status));
  const current = ready[Math.min(playing, ready.length - 1)];
  const move = (i: number, d: number) => {
    const order = sessions.map((s) => s.id);
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    patch({ order });
  };
  const edit = (s: Session) => draft[s.id] ?? { title: s.title, prompt: s.prompt, duration: s.duration };

  return (
    <div className="pj">
      <header className="pjHead">
        <small>Film project · {sessions.length} of 6 sessions</small>
        <h1>{project.title}</h1>
        {project.logline && <p>{project.logline}</p>}
        <ul className="pjStats">
          <li><b>{runtime(planned)}</b> planned</li>
          <li><b>{runtime(readySeconds)}</b> ready to watch</li>
          <li><b>{dollars(balance)}</b> balance</li>
        </ul>
      </header>

      {ready.length > 0 && current && (
        <section className="pjPlayer">
          <video
            ref={player}
            key={current.id}
            src={current.video!}
            controls
            playsInline
            autoPlay={playing > 0}
            onEnded={() => setPlaying((p) => (p + 1 < ready.length ? p + 1 : p))}
          />
          <div className="pjChips">
            {ready.map((s, i) => (
              <button key={s.id} type="button" aria-pressed={i === playing} onClick={() => setPlaying(i)}>
                {s.position}. {s.title}
              </button>
            ))}
          </div>
          {playing + 1 < ready.length && (
            <button className="sxGhost pjNext" type="button" onClick={() => setPlaying(playing + 1)}>Next session ▸</button>
          )}
        </section>
      )}

      <section className="pjRun">
        <div className="pjSettings">
          <label>Quality
            <select disabled={locked || busy} value={project.settings.resolution} onChange={(e) => patch({ settings: { resolution: e.target.value } })}>
              <option value="480p">480p</option><option value="720p">720p</option><option value="1080p">1080p</option>
            </select>
          </label>
          <label>Speed
            <select disabled={locked || busy} value={project.settings.speed} onChange={(e) => patch({ settings: { speed: e.target.value } })}>
              <option value="standard">Standard</option><option value="pro">Pro</option>
            </select>
          </label>
          <label>Frame
            <select disabled={locked || busy} value={project.settings.aspect} onChange={(e) => patch({ settings: { aspect: e.target.value } })}>
              {["16:9", "9:16", "1:1", "4:3"].map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
        </div>
        {toMake.length > 0 ? (
          <>
            <button className="sxBtn pjGo" type="button" disabled={busy} onClick={() => patch({ run: "all" })}>
              🎬 Make the whole film · {runtime(toMake.reduce((a, s) => a + s.duration, 0))} · {dollars(need)}
            </button>
            <p className="pjMuted">
              {need > balance
                ? <>You need {dollars(need)} and have {dollars(balance)}. <a href="/credits">Add minutes</a> first.</>
                : <>Each session is charged only when it finishes. Failed tries are never charged.</>}
            </p>
          </>
        ) : locked ? (
          <p className="pjMuted">Your film is being made. You can close this page; it keeps rendering.</p>
        ) : (
          <p className="pjMuted">Every session is made. Regenerate any session below.</p>
        )}
        {locked && <button className="sxGhost" type="button" disabled={busy} onClick={() => patch({ cancel: true })}>Stop sessions that haven’t started</button>}
        {error && <p className="pjError" role="alert">{error}</p>}
      </section>

      {project.bible?.characters?.length ? (
        <details className="pjBible">
          <summary>Series bible · characters and look</summary>
          <ul>{project.bible.characters.map((c) => <li key={c.name}><b>{c.name}</b> {c.description}</li>)}</ul>
          {project.bible.setting && <p><b>World</b> {project.bible.setting}</p>}
          {project.bible.look && <p><b>Look</b> {project.bible.look}</p>}
          {project.bible.tone && <p><b>Tone</b> {project.bible.tone}</p>}
        </details>
      ) : null}

      <ol className="pjSessions">
        {sessions.map((s, i) => {
          const e = edit(s);
          const active = ["queued", "starting", "rendering"].includes(s.status);
          return (
            <li key={s.id} className={"pjS pj-" + s.status}>
              <div className="pjSTop">
                <span className="pjNum">{s.position}</span>
                <div className="pjSInfo">
                  <b>{s.title || "Session " + s.position}</b>
                  <em>{runtime(s.duration)} · {dollars(s.price)}</em>
                </div>
                <span className="pjBadge">{LABEL[s.status] ?? s.status}</span>
              </div>
              {s.progress && (
                <div className="pjBar" aria-label={"Take " + s.progress.done + " of " + s.progress.total}>
                  <i style={{ width: Math.max(4, (100 * s.progress.done) / s.progress.total) + "%" }} />
                  <span>Take {Math.min(s.progress.done + 1, s.progress.total)} of {s.progress.total}</span>
                </div>
              )}
              {s.synopsis && <p className="pjSyn">{s.synopsis}</p>}
              {s.error && <p className="pjError">{s.error}</p>}
              <div className="pjSActions">
                {s.status === "done" && <button type="button" onClick={() => setPlaying(ready.findIndex((r) => r.id === s.id))}>Watch</button>}
                {!active && <button type="button" disabled={busy} onClick={() => patch({ run: s.id })}>{s.status === "done" ? "Regenerate · " + dollars(s.price) : "Generate this session · " + dollars(s.price)}</button>}
                {!active && <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? "Close" : "Edit"}</button>}
                <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button type="button" disabled={busy || i === sessions.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                {!["starting", "rendering"].includes(s.status) && (
                  <button type="button" disabled={busy} onClick={() => confirm("Delete session " + s.position + "?") && patch({ remove: s.id })}>Delete</button>
                )}
              </div>
              {open === s.id && (
                <div className="pjEdit">
                  <label>Title<input value={e.title} maxLength={120} onChange={(x) => setDraft({ ...draft, [s.id]: { ...e, title: x.target.value } })} /></label>
                  <label>Length
                    <select value={e.duration} onChange={(x) => setDraft({ ...draft, [s.id]: { ...e, duration: Number(x.target.value) } })}>
                      {[...new Set([10, 15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 480, 540, 600, s.duration])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{runtime(d)}</option>)}
                    </select>
                  </label>
                  <label>Prompt (one paragraph per 45-second take)<textarea rows={8} maxLength={12000} value={e.prompt} onChange={(x) => setDraft({ ...draft, [s.id]: { ...e, prompt: x.target.value } })} /></label>
                  <button className="sxBtn" type="button" disabled={busy} onClick={async () => { if (await patch({ session: { id: s.id, ...e } })) setOpen(null); }}>Save session</button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {sessions.length < 6 && (
        <button className="sxGhost pjAdd" type="button" disabled={busy} onClick={() => patch({ add: { title: "Session " + (sessions.length + 1), duration: 60, prompt: "" } })}>
          + Add session {sessions.length + 1}
        </button>
      )}
      <p className="pjFoot">
        <a href="/projects">← All projects</a>
        <button type="button" onClick={async () => { if (!confirm("Delete this project? Finished sessions stay in your movies.")) return; const r = await fetch("/api/projects/" + id, { method: "DELETE" }); if (r.ok) location.assign("/projects"); else setError((await r.json()).message); }}>Delete project</button>
      </p>
    </div>
  );
}
