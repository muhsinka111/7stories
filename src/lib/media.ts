// Media generation for 7stories — provider-agnostic image & video generation.
// All calls are server-side (route handlers / server actions only).
// Gated on env keys; returns a clear config error when a provider isn't set so
// the UI can tell the user exactly which key to add.

export type AssetMode = "text" | "image" | "video" | "both";

export type MediaAsset = {
  kind: "image" | "video";
  url: string;
  provider: string;
  prompt?: string;
};

export type MediaResult = {
  assets: MediaAsset[];
  providers: { image?: string; video?: string };
};

export class MediaConfigError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "MediaConfigError";
  }
}

function has(envVar: string): boolean {
  return !!process.env[envVar] && process.env[envVar]!.trim().length > 0;
}

/** Which providers are configured right now. */
export function mediaProviders(): { image?: string; video?: string } {
  const p: { image?: string; video?: string } = {};
  if (has("OPENAI_API_KEY")) {
    p.image = "openai";
  } else if (has("REPLICATE_API_TOKEN")) {
    p.image = "replicate";
    p.video = "replicate";
  }
  return p;
}

/** A short, visual, asset-friendly rendering prompt derived from a story. */
export function visualPrompt(
  title: string,
  hook: string,
  style: string,
  categoryLabel: string
): string {
  const styleDesc: Record<string, string> = {
    cinematic: "ultra-realistic cinematic film still, 35mm, shallow depth of field, dramatic golden-hour lighting, anamorphic, high detail, movie-quality color grade",
    photoreal: "ultra-photorealistic, professional studio photography, natural light, tack-sharp detail, 50mm lens",
    anime: "high-end anime key visual, Studio Ghibli inspired, rich painterly backgrounds, expressive, cinematic composition",
    illustration: "beautiful hand-painted book illustration, storybook style, warm textures, whimsical, detailed",
    vintage: "vintage film photograph, warm faded tones, film grain, nostalgic 1970s aesthetic, soft light",
    dreamy: "dreamy ethereal aesthetic, soft focus, pastel tones, gentle light, romantic atmosphere",
    documentary: "cinematic documentary still, naturalistic, candid, authentic, gritty real-world texture",
  };
  const styleText = styleDesc[style] ?? styleDesc.cinematic;
  return `A ${styleText} key visual for a ${categoryLabel.toLowerCase()} story titled "${title}". ${hook}. Aim for emotional impact and cinematic composition, no text in the image.`;
}

// ─────────────────────────── Image generation ───────────────────────────

const AR_TO_SIZE: Record<string, string> = {
  "1:1": "1024x1024",
  "16:9": "1536x1024",
  "9:16": "1024x1536",
  "4:3": "1024x1024",
};

async function imageViaOpenAI(prompt: string, aspectRatio?: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY!;
  const baseURL = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${baseURL}/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-image-1",
      prompt,
      n: 1,
      size: AR_TO_SIZE[aspectRatio ?? "1:1"] ?? "1024x1024",
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`OpenAI image failed (${res.status}): ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  const b64 = data?.data?.[0]?.b64_json;
  const url = data?.data?.[0]?.url;
  if (url) return url;
  if (b64) {
    // Persist the b64 payload to /public/generated so it's servable.
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = path.join(process.cwd(), "public", "generated");
    await fs.mkdir(dir, { recursive: true });
    const name = `img_${Date.now()}.png`;
    await fs.writeFile(path.join(dir, name), Buffer.from(b64, "base64"));
    return `/generated/${name}`;
  }
  throw new Error("OpenAI returned no image");
}

async function imageViaReplicate(prompt: string): Promise<string> {
  const key = process.env.REPLICATE_API_TOKEN!;
  const res = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ input: { prompt } }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Replicate image failed (${res.status}): ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  // Replicate returns a prediction URL; poll for the output.
  const { url } = data;
  if (!url) throw new Error("Replicate returned no prediction URL");
  return await pollReplicateOutput(url, key);
}

export async function generateImage(prompt: string, aspectRatio?: string): Promise<MediaAsset> {
  const url = await imageViaOpenAI(prompt, aspectRatio);
  return { kind: "image", url, provider: "openai", prompt };
}

/** Selectable image models. */
export const IMAGE_MODELS: { key: string; label: string; vendor: string; hint: string }[] = [
  { key: "gpt-image-1", label: "ChatGPT Image (GPT-4o)", vendor: "OpenAI", hint: "ChatGPT's image model" },
];

async function pollReplicateOutput(predictionUrl: string, key: string): Promise<string> {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(predictionUrl, {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) continue;
    const data = await res.json();
    if (data.status === "succeeded" && data.output) {
      const out = Array.isArray(data.output) ? data.output[0] : data.output;
      return typeof out === "string" ? out : out?.url;
    }
    if (data.status === "failed") throw new Error("Replicate prediction failed");
  }
  throw new Error("Timed out waiting for Replicate");
}

/**
 * Generate assets for a finished story. Returns the generated media + which
 * providers were used. Throws MediaConfigError if a requested mode needs a
 * provider that isn't configured.
 */
export async function generateStoryAssets(
  mode: AssetMode,
  opts: { category: string; style: string; title: string; hook: string; aspectRatio?: string }
): Promise<MediaResult> {
  if (mode === "text") return { assets: [], providers: mediaProviders() };
  const providers = mediaProviders();
  const prompt = visualPrompt(opts.title, opts.hook, opts.style, opts.category);
  const assets: MediaAsset[] = [];

  if (mode === "image" || mode === "both") {
    assets.push(await generateImage(prompt, opts.aspectRatio));
  }
  if (mode === "video" || mode === "both") {
    // Movies are made only through Higgsfield (src/lib/higgsfield.ts), from the studio.
    throw new MediaConfigError("Movies are made in the studio.");
  }
  return { assets, providers };
}
