// One readable movie script: title, logline, then the scenes as plain paragraphs.
// This single text is what the user reads, edits and turns into a movie.
export type ScriptLike = {
  title?: string;
  logline?: string;
  scenes?: { heading?: string; seconds?: string; action?: string; camera?: string; audio?: string }[];
  script?: string;
  prompt?: string;
};
const sentence = (label: string, text?: string) => {
  const t = (text || "").trim();
  if (!t) return "";
  return label + " " + t + (/[.!?…"'”]$/.test(t) ? "" : ".");
};
export function movieScript(r: ScriptLike) {
  const head = [r.title?.trim(), r.logline?.trim()].filter(Boolean).join("\n");
  let body = "";
  if (r.scenes?.length) {
    body = r.scenes
      .map((s, i) => {
        const h = (s.heading || "").trim();
        const title = "Scene " + (i + 1) + (h ? " · " + h : "") + (s.seconds ? " (" + s.seconds.trim() + ")" : "");
        return [title, (s.action || "").trim(), [sentence("Camera:", s.camera), sentence("Sound:", s.audio)].filter(Boolean).join(" ")].filter(Boolean).join("\n");
      })
      .join("\n\n");
  } else if (r.script?.trim()) body = r.script.trim();
  else body = (r.prompt || "").trim();
  return [head, body].filter(Boolean).join("\n\n");
}

type FilmSession = { position: number; title: string; synopsis: string; duration: number; prompt: string };
const mins = (sec: number) => (sec < 60 ? sec + " s" : sec % 60 ? Math.floor(sec / 60) + " min " + (sec % 60) + " s" : sec / 60 + " min");
// Whole film as one readable text: title, logline, then each session with its story.
export function filmScript(p: { title?: string; logline?: string; sessions: FilmSession[] }) {
  const head = [p.title?.trim(), p.logline?.trim()].filter(Boolean).join("\n");
  const body = p.sessions
    .map((s) => ["Session " + s.position + (s.title && s.title.trim() !== "Session " + s.position ? " · " + s.title : "") + " (" + mins(s.duration) + ")", (s.synopsis || "").trim(), (s.prompt || "").trim()].filter(Boolean).join("\n"))
    .join("\n\n");
  return [head, body].filter(Boolean).join("\n\n");
}
// If the user edited the film text, give each session its edited part as the prompt.
export function applyEdits<T extends FilmSession>(sessions: T[], text: string): T[] {
  const marks = [...text.matchAll(/^Session (\d+)\b.*$/gm)];
  if (marks.length !== sessions.length) return sessions;
  return sessions.map((s, i) => {
    const from = (marks[i].index ?? 0) + marks[i][0].length;
    const to = i + 1 < marks.length ? marks[i + 1].index ?? text.length : text.length;
    const part = text.slice(from, to).trim();
    return part.length >= 20 ? { ...s, prompt: part.slice(0, 12000) } : s;
  });
}
