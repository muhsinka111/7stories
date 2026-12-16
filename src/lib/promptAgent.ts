// Free "Script & Prompt Generator": turns a rough idea into a title, logline,
// scene-by-scene script and a ready-to-film video prompt for the 7Stories studio.
export type PromptSettings = {
  genre: string;
  duration: number;
  aspect: string;
  style: string;
  language: string;
};
export type Scene = { heading: string; seconds: string; action: string; camera: string; audio: string };
export type PromptResult = {
  title: string;
  logline: string;
  scenes: Scene[];
  prompt: string;
  settings: PromptSettings;
};

export const GENRES = ["Any", "Action", "Drama", "Comedy", "Sci-Fi", "Fantasy", "Horror", "Romance", "Mystery", "Adventure", "Animation", "Ad / Commercial", "Music video", "Documentary"];
export const STYLES = ["Any", "Cinematic realism", "Anime", "3D animation", "Stop motion", "Film noir", "Vintage film", "Dreamy", "Neon cyberpunk", "Epic fantasy", "Handheld documentary"];
export const ASPECTS = ["16:9", "9:16", "1:1", "4:3"];
export const DURATIONS = [5, 10, 15, 30, 45, 60, 90, 120, 180, 300, 600];
export const LANGUAGES = ["English", "Turkish", "Spanish", "French", "German", "Arabic", "Italian", "Portuguese", "Japanese", "Korean", "Hindi", "Chinese"];
// The studio sends the prompt to the video model cut at 20,000 characters; keep well below that.
export const PROMPT_MAX = 12000;
export const IDEA_MAX = 1500;
export const REFINE_MAX = 400;

const pick = (list: string[], v: unknown, fallback: string) =>
  typeof v === "string" && list.includes(v) ? v : fallback;
export function cleanSettings(s: Record<string, unknown> | undefined): PromptSettings {
  const d = Math.round(Number(s?.duration));
  return {
    genre: pick(GENRES, s?.genre, "Any"),
    duration: Number.isFinite(d) ? Math.max(2, Math.min(600, d)) : 15,
    aspect: pick(ASPECTS, s?.aspect, "16:9"),
    style: pick(STYLES, s?.style, "Any"),
    language: pick(LANGUAGES, s?.language, "English"),
  };
}

// Same split the studio uses for films longer than one 45-second take.
export function takes(total: number) {
  const parts: number[] = [];
  while (total > 45) {
    const length = total === 46 ? 44 : 45;
    parts.push(length);
    total -= length;
  }
  return [...parts, total];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function writePrompt(input: {
  idea: string;
  settings: PromptSettings;
  previous?: Partial<PromptResult>;
  instruction?: string;
}): Promise<PromptResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw Error("not_configured");
  const baseURL = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const { settings } = input;
  const parts = takes(settings.duration);
  const words = Math.min(1400, Math.max(90, Math.round(settings.duration * 5)));
  const system = [
    "You are the head screenwriter and prompt director of 7Stories, a cinematic AI movie studio.",
    "Turn the user's rough idea into a movie that a text-to-video model can film exactly as intended.",
    "Return JSON only, with keys: title, logline, scenes, prompt.",
    "title: a short, memorable film title.",
    "logline: one or two sentences that say who wants what, what stands in the way, and the payoff.",
    "scenes: an array of {heading, seconds, action, camera, audio}. Each scene is one beat with a clear beginning and end. " +
      (parts.length === 1
        ? "Use " + (settings.duration <= 10 ? "1 to 2" : settings.duration <= 20 ? "2 to 3" : "3 to 5") + " scenes."
        : "The film is made of " + parts.length + " takes of about 45 seconds each, in order: " + parts.join("s, ") + "s. Write one scene per take, in that order, so each scene fills its take."),
    "prompt: the final video-generation prompt, written in English as flowing, concrete prose (dialogue may be in the chosen language). " +
      "Cover, in this order: the main subject and setting in precise visual detail; the action beat by beat in time order; shot types and camera movement; lighting and colour palette; visual style; mood; pacing; audio cues (ambience, sound effects, music, and any spoken lines in quotes). " +
      "Keep characters, wardrobe and locations consistent. Describe only what can be seen or heard. No on-screen text, subtitles, logos or watermarks. " +
      "Target about " + words + " words, never more than " + PROMPT_MAX + " characters." +
      (parts.length > 1 ? " Separate the prompt into " + parts.length + " paragraphs with a blank line between them, one paragraph per take, in order." : ""),
    "Respect the user's choices for genre, length, aspect ratio, style and language. If a choice is 'Any', pick what suits the idea best.",
    "Keep everything suitable for a general audience unless the idea clearly asks for darker themes; never include sexual content involving minors or real people.",
    "If a previous version and a change request are given, revise that version as asked and keep what still works.",
  ].join("\n");
  const user = [
    "IDEA: " + input.idea,
    "GENRE: " + settings.genre,
    "LENGTH: " + settings.duration + " seconds",
    "ASPECT RATIO: " + settings.aspect,
    "STYLE: " + settings.style,
    "DIALOGUE / STORY LANGUAGE: " + settings.language,
    ...(input.previous
      ? ["", "PREVIOUS VERSION:", JSON.stringify({ title: input.previous.title, logline: input.previous.logline, scenes: input.previous.scenes, prompt: input.previous.prompt }).slice(0, 16000)]
      : []),
    ...(input.instruction ? ["", "CHANGE REQUEST: " + input.instruction] : []),
  ].join("\n");
  const res = await fetch(baseURL + "/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(90000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    body: JSON.stringify({
      model: process.env.PROMPT_MODEL || "gpt-4.1",
      temperature: 0.8,
      response_format: { type: "json_object" },
      max_completion_tokens: 4000,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    console.warn("Prompt generator failed", res.status);
    throw Error("upstream");
  }
  const data = await res.json();
  let out: Record<string, unknown>;
  try {
    out = JSON.parse(data?.choices?.[0]?.message?.content ?? "");
  } catch {
    throw Error("bad_output");
  }
  const scenes: Scene[] = (Array.isArray(out.scenes) ? out.scenes : []).slice(0, 20).map((s: Record<string, unknown>, i: number) => ({
    heading: str(s?.heading, 120) || "Scene " + (i + 1),
    seconds: str(s?.seconds, 30),
    action: str(s?.action, 1500),
    camera: str(s?.camera, 400),
    audio: str(s?.audio, 400),
  }));
  let prompt = str(out.prompt, PROMPT_MAX);
  if (prompt.length === PROMPT_MAX) prompt = prompt.slice(0, prompt.lastIndexOf(" ") > 0 ? prompt.lastIndexOf(" ") : PROMPT_MAX);
  if (!prompt) throw Error("bad_output");
  return {
    title: str(out.title, 120) || "Untitled movie",
    logline: str(out.logline, 600),
    scenes,
    prompt,
    settings,
  };
}

export const scriptText = (scenes: Scene[]) =>
  scenes
    .map((s, i) =>
      ["Scene " + (i + 1) + ": " + s.heading + (s.seconds ? " (" + s.seconds + ")" : ""), s.action, s.camera && "Camera: " + s.camera, s.audio && "Sound: " + s.audio]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
