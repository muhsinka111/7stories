import { shotLength, videoModels } from "./rates";

// fal.ai queue: submit, then poll the status URL and read the response URL.
// https://docs.fal.ai/model-apis/model-endpoints/queue
const QUEUE = "https://queue.fal.run/";
function headers() {
  if (!process.env.FAL_KEY) throw Error("fal_key_missing");
  return {
    Authorization: "Key " + process.env.FAL_KEY,
    "Content-Type": "application/json",
  };
}
function queueUrl(url: unknown) {
  if (typeof url !== "string" || !url.startsWith(QUEUE)) throw Error();
  return url;
}
export const usesFal = (model: string) =>
  Object.hasOwn(videoModels, model) && !!videoModels[model].fal;

// Each model names its settings differently. Match the nearest supported value.
export function falInput(
  model: string,
  o: {
    prompt: string;
    duration: number;
    resolution: string;
    aspect: string;
    style?: string;
  },
) {
  // Keep below PixVerse's 2,048-byte limit, the strictest of these models.
  let prompt = o.prompt;
  while (Buffer.byteLength(prompt) > 2000) prompt = prompt.slice(0, -50);
  const square = (r: string[]) => (r.includes(o.aspect) ? o.aspect : "16:9");
  // Shorter shots than a model makes are rendered at its shortest length.
  const duration = shotLength(o.duration, model);
  // 16:9 or 9:16 only: tall frames stay tall.
  const wide = ["9:16", "3:4"].includes(o.aspect) ? "9:16" : "16:9";
  switch (model) {
    case "seedance":
      return {
        prompt,
        duration: String(duration),
        resolution: o.resolution,
        aspect_ratio: square(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]),
        generate_audio: true,
      };
    case "seedance26":
      return {
        prompt,
        duration: String(duration),
        resolution: o.resolution === "1080p" ? "1080p" : "720p",
        aspect_ratio: square(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]),
        generate_audio: true,
      };
    case "muse":
      return {
        prompt,
        duration,
        resolution: "720p",
        aspect_ratio: square(["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"]),
      };
    case "magi":
      return {
        prompt,
        duration,
        aspect_ratio: square(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]),
        generate_audio: true,
      };
    case "kling":
      return {
        prompt,
        duration: String(duration),
        aspect_ratio: square(["16:9", "9:16", "1:1"]),
        generate_audio: true,
      };
    case "pixverse": {
      // V7 has no style setting, so name the look at the start of the prompt.
      const look = (o.style || "") + " " + o.prompt;
      const style = /anime/i.test(look)
        ? "Anime style. "
        : /claymation/i.test(look)
          ? "Claymation style. "
          : /3d|pixar|storybook/i.test(look)
            ? "3D animated film style. "
            : /comic/i.test(look)
              ? "Comic book style. "
              : /cartoon|animat|toon|\b2d\b/i.test(look)
                ? "2D cartoon style. "
                : "";
      return {
        prompt: style && !prompt.startsWith(style) ? (style + prompt).slice(0, 2000) : prompt,
        duration,
        resolution: o.resolution,
        aspect_ratio: square(["16:9", "4:3", "3:2", "21:9", "1:1", "9:16", "3:4", "2:3"]),
        generate_audio_switch: true,
      };
    }
    case "omni":
      return {
        prompt,
        duration,
        resolution: o.resolution === "1080p" ? "1080p" : "720p",
        aspect_ratio: wide,
      };
    case "ltx":
      return {
        prompt,
        duration,
        resolution: "1080p",
        aspect_ratio: wide,
        generate_audio: true,
      };
    case "vidu":
      return {
        prompt,
        duration,
        resolution: o.resolution === "480p" ? "540p" : o.resolution,
        aspect_ratio: square(["16:9", "9:16", "4:3", "3:4", "1:1"]),
        audio: true,
      };
    case "hailuo":
      return {
        prompt,
        duration,
        resolution: { "480p": "480P", "720p": "768P" }[o.resolution] ?? "1080P",
        aspect_ratio: square(["16:9", "4:3", "1:1", "3:4", "9:16"]),
        prompt_expansion_mode: "balanced",
      };
    case "grok":
      return {
        prompt,
        duration,
        resolution: o.resolution,
        aspect_ratio: square(["16:9", "4:3", "1:1", "3:4", "9:16"]),
      };
  }
  throw Error("Unsupported model");
}

export async function falSubmit(model: string, input: unknown) {
  const r = await fetch(QUEUE + videoModels[model].fal, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(input),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  const job = await r.json().catch(() => ({}));
  if (!r.ok || !job.request_id) {
    console.warn("fal request failed", model, r.status, job?.detail);
    throw Error("fal unavailable");
  }
  return {
    task: "fal:" + job.request_id,
    status: queueUrl(job.status_url),
    response: queueUrl(job.response_url),
  };
}

// done: video URL; failed: provider gave up; undefined: still rendering.
export async function falResult(p: { status: string; response: string }) {
  const s = await fetch(queueUrl(p.status), {
    headers: headers(),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  const state = await s.json().catch(() => ({}));
  if (!s.ok) {
    if ([400, 404, 410, 422].includes(s.status)) return { failed: true };
    throw Error("fal status " + s.status);
  }
  if (state.status !== "COMPLETED") return {};
  const r = await fetch(queueUrl(p.response), {
    headers: headers(),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  const result = await r.json().catch(() => ({}));
  const url = result?.video?.url;
  if (!r.ok || typeof url !== "string" || !url.startsWith("https://")) {
    console.warn("fal render failed", r.status, result?.detail);
    return { failed: true };
  }
  return { url: url as string };
}
