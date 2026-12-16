"use client";
import { useEffect, useState } from "react";
import { GUEST_PROMPTS_KEY, HANDOFF_KEY, type Handoff } from "@/lib/promptHandoff";
import "./studioPrompts.css";

type Saved = { id: string; title: string; logline?: string; prompt: string; settings?: { duration?: number; aspect?: string; language?: string; style?: string } };

// Quiet studio helper: loads a script handed over from the script page and keeps "My scripts".
export default function StudioPrompts({ onUse }: { onUse: (h: Handoff) => void }) {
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
            setLoaded(h.title || "your script");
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

  if (!loaded && list.length === 0) return null;
  return (
    <div className="sp28">
      {loaded && <p className="sp28Note">Loaded “{loaded}”. Review it below, then make your movie.</p>}
      {list.length > 0 && (
        <details className="sp28Mine">
          <summary>My scripts ({list.length})</summary>
          <ul className="sp28List">
            {list.map((p) => (
              <li key={p.id}>
                <span><b>{p.title}</b><small>{p.logline || p.prompt.slice(0, 80)}</small></span>
                <button type="button" onClick={() => { onUse({ prompt: p.prompt, title: p.title, ...(p.settings || {}) }); setLoaded(p.title); }}>
                  Use
                </button>
              </li>
            ))}
            {!signedIn && <li className="sp28Note">Saved on this device. <a href="/login">Sign in</a> to keep them in your account.</li>}
          </ul>
        </details>
      )}
    </div>
  );
}
