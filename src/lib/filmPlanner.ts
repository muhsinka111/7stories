// One-shot planner for a whole film: a series bible, then one prompt per session (part),
// each written as one paragraph per ~45-second take so the studio films them in order.
import { takes, PROMPT_MAX } from "./promptAgent";
import type { Bible } from "./projects";

export { FILM_MINUTES } from "./filmLengths";
export type PlannedSession = { position: number; title: string; synopsis: string; duration: number; prompt: string };
export type FilmPlan = { title: string; logline: string; bible: Bible; sessions: PlannedSession[] };

// Splits a total runtime into 1–6 sessions of at most 10 minutes each.
export function sessionLengths(totalMinutes: number, sessions?: number) {
  const total = Math.max(10, Math.min(3600, Math.round(totalMinutes * 60)));
  const min = Math.ceil(total / 600);
  const n = Math.max(min, Math.min(6, Math.round(sessions || min)));
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => base + (i < total - base * n ? 1 : 0));
}

// Makes sure a session prompt has exactly one paragraph per take.
export function fitParagraphs(text: string, n: number) {
  const paras = text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (paras.length === n) return paras.join("\n\n");
  const sentences = paras.join(" ").split(/(?<=[.!?…])\s+/).filter(Boolean);
  if (sentences.length < n) return paras.join(" ");
  const out: string[] = [];
  for (let i = 0; i < n; i++)
    out.push(sentences.slice(Math.floor((i * sentences.length) / n), Math.floor(((i + 1) * sentences.length) / n)).join(" "));
  return out.join("\n\n");
}

async function chat(system: string, user: string, maxTokens: number) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw Error("not_configured");
  const baseURL = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(baseURL + "/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(120000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    body: JSON.stringify({
      model: process.env.PROMPT_MODEL || "gpt-4.1",
      temperature: 0.8,
      response_format: { type: "json_object" },
      max_completion_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    console.warn("Film planner failed", res.status);
    throw Error("upstream");
  }
  const data = await res.json();
  try {
    return JSON.parse(data?.choices?.[0]?.message?.content ?? "") as Record<string, unknown>;
  } catch {
    throw Error("bad_output");
  }
}
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function planFilm(input: {
  idea: string;
  totalMinutes: number;
  sessions?: number;
  genre: string;
  style: string;
  aspect: string;
  language: string;
}): Promise<FilmPlan> {
  const lengths = sessionLengths(input.totalMinutes, input.sessions);
  const brief = [
    "IDEA: " + input.idea,
    "GENRE: " + input.genre,
    "STYLE: " + input.style,
    "ASPECT RATIO: " + input.aspect,
    "DIALOGUE LANGUAGE: " + input.language,
    "SESSIONS: " + lengths.length + " parts, lengths in seconds: " + lengths.join(", "),
  ].join("\n");
  // Step 1: the series bible and an outline of every session.
  const outline = await chat(
    [
      "You are the showrunner of 7Stories, a cinematic AI movie studio. Plan a film told in consecutive sessions (parts).",
      "Return JSON only: {title, logline, bible:{characters:[{name, description}], setting, look, tone}, sessions:[{title, synopsis}]}.",
      "characters: 1 to 6 recurring characters. Each description is one precise visual sentence (age, build, face, hair, skin, wardrobe, one signature detail) so every shot looks like the same person.",
      "setting: the world and main locations in one or two sentences. look: camera, lens, lighting and colour palette used throughout. tone: mood and pacing.",
      "sessions: exactly the number requested, in order. Each synopsis (3 to 6 sentences) says what happens in that part. Together they form one complete story with a beginning, rising stakes, a climax and an ending; each part ends on a hook into the next.",
      "Keep it suitable for a general audience unless the idea clearly asks for darker themes.",
    ].join("\n"),
    brief,
    3000,
  );
  const bible: Bible = (outline.bible as Bible) ?? {};
  const characters = (Array.isArray(bible.characters) ? bible.characters : []).slice(0, 6).map((c) => ({
    name: str(c?.name, 60) || "Character",
    description: str(c?.description, 400),
  }));
  const cleanBible: Bible = { characters, setting: str(bible.setting, 600), look: str(bible.look, 600), tone: str(bible.tone, 300) };
  const outlines = (Array.isArray(outline.sessions) ? outline.sessions : []) as Record<string, unknown>[];
  const title = str(outline.title, 120) || "Untitled film";
  const logline = str(outline.logline, 600);
  // Step 2: one filmable prompt per session, written in parallel with the bible for continuity.
  const sessions = await Promise.all(
    lengths.map(async (seconds, i) => {
      const n = takes(seconds).length;
      const o = outlines[i] ?? {};
      const out = await chat(
        [
          "You are the prompt director of 7Stories. Write the video-generation prompt for one session of a multi-part film.",
          "Return JSON only: {prompt}.",
          "prompt: exactly " + n + " paragraph" + (n > 1 ? "s" : "") + " separated by a blank line. Each paragraph is one continuous take of about " + Math.round(seconds / n) + " seconds, in time order, that picks up exactly where the previous take ended.",
          "Every paragraph is concrete, filmable prose: who is in frame (refer to characters by name and keep them exactly as the bible describes), what they do beat by beat, shot type and camera movement, lighting and colour, mood and pacing, and audio (ambience, effects, music, and any spoken lines in quotes in the dialogue language).",
          "Write in English except spoken lines. Describe only what can be seen or heard. No on-screen text, subtitles, logos or watermarks.",
          "Keep each paragraph between 50 and 110 words. Total under " + Math.min(PROMPT_MAX, 11000) + " characters.",
        ].join("\n"),
        [
          brief,
          "FILM: " + title + " — " + logline,
          "BIBLE: " + JSON.stringify(cleanBible),
          "ALL SESSIONS: " + outlines.map((x, j) => j + 1 + ". " + str(x?.title, 80) + ": " + str(x?.synopsis, 600)).join(" | "),
          "WRITE SESSION " + (i + 1) + " of " + lengths.length + " (" + seconds + " seconds, " + n + " takes): " + str(o.title, 80) + " — " + str(o.synopsis, 800),
        ].join("\n\n"),
        Math.min(8000, 400 + n * 260),
      );
      const prompt = fitParagraphs(str(out.prompt, PROMPT_MAX), n);
      if (!prompt) throw Error("bad_output");
      return { position: i + 1, title: str(o.title, 120) || "Session " + (i + 1), synopsis: str(o.synopsis, 1200), duration: seconds, prompt };
    }),
  );
  return { title, logline, bible: cleanBible, sessions };
}
