import { videoModels, writing } from "./rates";

// How each model reads a prompt best, from its makers' prompt guides.
export const promptGuide: Record<string, string> = {
  happywan:
    "Write a timed shooting script: subject, action, camera motion, lighting, ambience and exact spoken words in quotes.",
  "happywan-prime":
    "Write a timed shooting script: subject, action, camera motion, lighting, ambience and exact spoken words in quotes.",
  seedance:
    "Write natural sentences in this order: subject and look, action, setting, camera movement, lighting and mood. Put spoken lines in quotes and say who speaks and how. Name sounds and music.",
  seedance26:
    "Write natural sentences in this order: subject and look, action, setting, camera movement, lighting and mood. Put spoken lines in quotes and say who speaks and how. Name sounds and music.",
  muse:
    "Write a short, vivid paragraph: who is in frame and what they do, the setting, one clear camera move, the lighting and mood. Describe the sound, and put any spoken words in quotes.",
  magi:
    "Write it as one continuous take: the subject and look, the action from start to finish, the setting, the camera move, lighting and mood. Put dialogue in quotes with who says it and how, and name the sound effects and music.",
  kling:
    "Lead with the subject and its action, then the camera move (push in, orbit, dolly, tracking, macro), lens and depth of field, lighting and surface detail. Ask for realistic physics and textures. Describe the sound.",
  pixverse:
    "Keep it under 90 words. Start with the look (anime, 3D animated, claymation or comic). Describe the characters, their clear action and the setting, with one simple camera move and bright, readable shapes. Name the sound or music.",
  ltx:
    "Write one flowing paragraph in the present tense: the main action first, then movement and gestures, the look of characters and objects, the background, the camera angle and move, lighting and color. Be literal and precise, and describe the sound.",
  hailuo:
    "Describe the subject, action and setting, then the camera with bracketed moves such as [Push in], [Pan left], [Tracking shot], then lighting and mood.",
  kling45:
    "Write it as one continuous scene: the subject and its action from start to finish, then the camera moves and cuts in order, lighting and mood. Put spoken lines in quotes with who says them, and name the music and sounds.",
  wan3:
    "Write a timed shooting script: subject, action, camera motion, lighting, ambience and exact spoken words in quotes.",
  cinema:
    "Write it like a film scene: who is in frame and what they do, the setting, the camera angle and move, the lens look, lighting and color, and the era and genre. Put spoken lines in quotes and describe the sound.",
  grok: "Write two or three clear sentences: subject and action, setting and light, camera move. Describe the sound.",
};

/**
 * Astra rewrites each shot as the prompt the chosen model follows best.
 * Returns null on any failure, so the shot text is used as written.
 */
export async function writeShots(
  model: string,
  shots: { body: string; seconds: number }[],
  o: { look: string; aspect: string; language?: string },
) {
  const key = process.env.OPENAI_API_KEY;
  if (!key || !shots.length) return null;
  const writer = "gpt-4o-mini";
  const system = [
    `You are Astra, the director of 7stories. Write text-to-video prompts for ${videoModels[model]?.label ?? model}.`,
    promptGuide[model] ?? promptGuide.happywan,
    "Each prompt makes one shot on its own, so repeat the subject's look, colors and lighting in every prompt so the shots match.",
    "Fit the action to the shot length. Frame for the aspect ratio. Never add on-screen text, captions, logos or watermarks.",
    "Keep facts, names and spoken words from the shot text. Write in English, but keep spoken words in the language given.",
    'Return strict JSON: {"prompts": [one string per shot, in order]}. Each prompt is under 120 words.',
  ].join("\n");
  const user = [
    "LOOK: " + (o.look || "cinematic"),
    "ASPECT RATIO: " + o.aspect,
    o.language ? "SPOKEN LANGUAGE: " + o.language : "",
    "",
    ...shots.map(
      (s, i) => `SHOT ${i + 1} (${s.seconds} seconds): ${s.body.slice(0, 3000)}`,
    ),
  ]
    .filter((l) => l !== "")
    .join("\n");
  try {
    const r = await fetch(
      (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(
        /\/$/,
        "",
      ) + "/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        body: JSON.stringify({
          model: writer,
          temperature: 0.6,
          max_completion_tokens: Math.min(6000, 260 * shots.length + 200),
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      },
    );
    if (!r.ok) {
      console.warn("Astra prompt writer failed", r.status);
      return null;
    }
    const data = await r.json();
    const u = data.usage;
    const cost = u
      ? writing(
          writer,
          u.prompt_tokens,
          u.prompt_tokens_details?.cached_tokens || 0,
          u.completion_tokens,
        )
      : 0;
    const prompts = JSON.parse(data.choices?.[0]?.message?.content ?? "{}")
      .prompts;
    if (
      !Array.isArray(prompts) ||
      prompts.length !== shots.length ||
      prompts.some((p) => typeof p !== "string" || !p.trim())
    )
      return { prompts: null, cost };
    return { prompts: prompts.map((p: string) => p.trim()), cost };
  } catch {
    return null;
  }
}
