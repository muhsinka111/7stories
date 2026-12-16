"use client";
import { useEffect, useState } from "react";
import { PLAN_KEY, runtime } from "@/lib/projectFormat";

type P = { id: string; title: string; logline: string; sessions: number; seconds: number; done: number; done_seconds: number; working: number };

export default function ProjectsList() {
  const [list, setList] = useState<P[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [msg, setMsg] = useState("");
  async function load() {
    const r = await fetch("/api/projects");
    if (r.status === 401) return setSignedOut(true);
    setList((await r.json()).projects);
  }
  useEffect(() => {
    (async () => {
      // A film planned before signing in is saved here, then turned into a project.
      const raw = localStorage.getItem(PLAN_KEY);
      if (raw) {
        const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: raw });
        if (r.ok) {
          localStorage.removeItem(PLAN_KEY);
          location.assign("/projects/" + (await r.json()).id);
          return;
        }
        if (r.status !== 401) {
          localStorage.removeItem(PLAN_KEY);
          setMsg("Could not save your planned film. Please plan it again.");
        }
      }
      await load();
    })();
  }, []);
  async function create() {
    const r = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Untitled film", sessions: [{ title: "Session 1", duration: 60, prompt: "" }] }) });
    if (r.ok) location.assign("/projects/" + (await r.json()).id);
    else setMsg((await r.json().catch(() => ({}))).message || "Could not create a project.");
  }
  if (signedOut)
    return (
      <div className="pjEmpty">
        <p>Sign in to see your film projects.</p>
        <a className="sxBtn" href="/login?next=/projects">Log in</a>
      </div>
    );
  return (
    <div className="pjList">
      <div className="sxActions">
        <a className="sxBtn" href="/script-generator?mode=film">✨ Plan a whole film from one idea</a>
        <button className="sxGhost" type="button" onClick={create}>Start an empty project</button>
      </div>
      {msg && <p className="pjError">{msg}</p>}
      {list === null && <p className="pjMuted">Loading…</p>}
      {list?.length === 0 && <p className="pjMuted">No projects yet. Plan your first film from a single idea.</p>}
      <ul>
        {list?.map((p) => (
          <li key={p.id}>
            <a href={"/projects/" + p.id}>
              <b>{p.title}</b>
              <span>{p.logline}</span>
              <em>
                {p.sessions} session{p.sessions === 1 ? "" : "s"} · {runtime(p.seconds)} planned · {p.done}/{p.sessions} made
                {p.working ? " · rendering…" : ""}
              </em>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
