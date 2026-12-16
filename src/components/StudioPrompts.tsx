"use client";
import { useEffect, useState } from "react";
import { GUEST_PROMPTS_KEY, HANDOFF_KEY, type Handoff } from "@/lib/promptHandoff";
import "./studioPrompts.css";

type Saved = { id: string; title: string; logline?: string; prompt: string; settings?: { duration?: number; aspect?: string; language?: string; style?: string } };

// Studio helper: shows the Idea → Prompt → Movie steps and a "My prompts" picker,
// and loads a prompt handed over from the free Script & Prompt Generator.
export default function StudioPrompts({ onUse }: { onUse: (h: Handoff) => void }) {
  const [openList, setOpenList] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [list, setList] = useState<Saved[]>([]);
  const [loaded, setLoaded] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("prompt") === "1") {
      try {
        const raw = localStorage.getItem(HANDOFF_KEY);
        if (raw) {
          const h = JSON.parse(raw) as Handoff;
          if (h?.prompt) {
            onUse(h);
            setLoaded(h.title || "your prompt");
          }
        }
        localStorage.removeItem(HANDOFF_KEY);
      } catch {}
    }
    fetch("/api/prompts")
      .then((r) => r.json())
      .then((d) => {
        setSignedIn(!!d.signedIn);
        let guest: Saved[] = [];
        try { guest = JSON.parse(localStorage.getItem(GUEST_PROMPTS_KEY) || "[]"); } catch {}
        setList(d.signedIn ? [...(d.prompts || []), ...guest] : guest);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sp28">
      <ol className="sp28Steps" aria-label="Movie steps">
        <li><a href="/script-generator"><b>1</b> Idea</a></li>
        <li><a href="/script-generator"><b>2</b> Prompt</a></li>
        <li className="on"><b>3</b> Movie</li>
      </ol>
      <div className="sp28Row">
        <a className="sp28Free" href="/script-generator">✨ Free script &amp; prompt generator</a>
        <a className="sp28Free" href="/projects">🎬 Film projects · up to 60 min</a>
        {list.length > 0 && (
          <button type="button" onClick={() => setOpenList((v) => !v)} aria-expanded={openList}>
            My prompts ({list.length})
          </button>
        )}
      </div>
      {loaded && <p className="sp28Note">Loaded “{loaded}”. Review it below, then make your movie.</p>}
      {openList && (
        <ul className="sp28List">
          {list.map((p) => (
            <li key={p.id}>
              <span><b>{p.title}</b><small>{p.logline || p.prompt.slice(0, 80)}</small></span>
              <button type="button" onClick={() => { onUse({ prompt: p.prompt, title: p.title, ...(p.settings || {}) }); setLoaded(p.title); setOpenList(false); }}>
                Use
              </button>
            </li>
          ))}
          {!signedIn && <li className="sp28Note">Prompts saved on this device. <a href="/login">Sign in</a> to keep them in your account.</li>}
        </ul>
      )}
    </div>
  );
}
