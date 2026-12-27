import { randomUUID } from "node:crypto";
import { billedSeconds, qualities, shotLength, videoModels } from "./rates";
import { toWav } from "./movies";
import { base } from "./site";

// Every movie is filmed through the Higgsfield API: order a clip, then ask for its status.
// https://docs.higgsfield.ai/docs/how-to/introduction
const API = "https://api.higgsfield.ai/";

// HF_KEY is "key id:key secret" from the Higgsfield console.
const key = () => process.env.HF_KEY?.trim() ?? "";
export const hfReady = () => key().includes(":");

// What Higgsfield charges per second at 480p, 720p and 1080p with sound, before
// its discounts. What customers pay is in rates.ts.
const prices: Record<string, (number | null)[]> = {
  happywan: [0.05, 0.1, 0.2],
  "happywan-prime": [0.068, 0.14, 0.28],
  seedance26: [null, 0.2647, 0.6518],
  muse: [null, 0.08, null],
  magi: [null, null, 0.08],
  seedance: [0.0804, 0.1735, 0.4293],
  kling: [0.1071, 0.1071, 0.1443],
  pixverse: [0.078125, 0.15625, 0.296875],
  hailuo: [0.04, 0.06, null],
  grok: [0.08, 0.14, null],
  ltx: [null, null, 0.13],
  // Higgsfield's price list gives the 480p price; the others are estimates
  // until the price check below shows the real ones.
  kling45: [0.049, null, 0.147],
  wan3: [0.0375, 0.075, 0.15],
  cinema: [0.2057, 0.4114, null],
};
export const hfCost = (model: string, resolution: string, seconds: number) =>
  (prices[model]?.[qualities.indexOf(resolution)] ?? 0) *
  billedSeconds(seconds, model);

// One order: the endpoint and exactly the settings it knows. Unknown ones are refused.
export type Clip = { path: string; input: Record<string, unknown> };

const happyWan: Record<string, string> = {
  happywan: "alibaba/happy-wan/",
  "happywan-prime": "alibaba/happy-wan-prime/",
};
// A HappyWan clip: from words, from photos and sounds, or onward from a first frame.
export function movieClip(
  model: string,
  o: {
    prompt: string;
    duration: number;
    resolution: string;
    aspect: string;
    first?: string;
    images?: string[];
    sounds?: string[];
  },
): Clip {
  const path = happyWan[model];
  if (!path) throw Error("Unsupported model");
  const input = {
    prompt: o.prompt.slice(0, 25000),
    duration: o.duration,
    resolution: o.resolution,
    generate_audio: true,
  };
  if (o.first)
    return {
      path: path + "image-to-video",
      input: { ...input, aspect_ratio: "auto", image_url: o.first },
    };
  // Empty lists are refused, so they are left out.
  const references = {
    ...(o.images?.length ? { image_urls: o.images } : {}),
    ...(o.sounds?.length ? { audio_urls: o.sounds } : {}),
  };
  return {
    path:
      path +
      (Object.keys(references).length ? "reference-to-video" : "text-to-video"),
    input: { ...input, aspect_ratio: o.aspect, ...references },
  };
}

// A shot from words alone. Each model names its settings differently. Match the
// nearest supported value.
export function shotClip(
  model: string,
  o: {
    prompt: string;
    duration: number;
    resolution: string;
    aspect: string;
    style?: string;
  },
): Clip {
  // Keep below PixVerse's 2,048-byte limit, the strictest of these models.
  let prompt = o.prompt;
  while (Buffer.byteLength(prompt) > 2000) prompt = prompt.slice(0, -50);
  // Shorter shots than a model makes are rendered at its shortest length.
  const duration = shotLength(o.duration, model);
  const frame = (known: string[]) =>
    known.includes(o.aspect) ? o.aspect : "16:9";
  const any = frame(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]);
  switch (model) {
    case "seedance26":
      return {
        path: "bytedance/seedance-2.6/text-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution === "1080p" ? "1080p" : "720p",
          aspect_ratio: any,
          generate_audio: true,
        },
      };
    case "seedance":
      return {
        path: "bytedance/seedance-2.0/text-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution,
          aspect_ratio: any,
          generate_audio: true,
        },
      };
    case "muse":
      return {
        path: "meta/muse-video-2.0/text-to-video",
        input: { prompt, duration, resolution: "720p", aspect_ratio: any },
      };
    case "magi":
      return {
        path: "sand/magi-2/text-to-video",
        input: {
          prompt,
          duration,
          resolution: "1080p",
          aspect_ratio: any,
          generate_audio: true,
        },
      };
    case "kling":
      // Standard films in 720p and Pro in 1080p; neither takes a resolution.
      return {
        path:
          "kling-video/v3.0/" +
          (o.resolution === "1080p" ? "pro" : "std") +
          "/text-to-video",
        input: {
          prompt,
          duration,
          aspect_ratio: frame(["16:9", "9:16", "1:1"]),
          sound: "on",
        },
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
        path: "pixverse/v7/text-to-video",
        input: {
          prompt:
            style && !prompt.startsWith(style)
              ? (style + prompt).slice(0, 2000)
              : prompt,
          duration,
          resolution: o.resolution,
          aspect_ratio: any,
          generate_audio: true,
        },
      };
    }
    case "hailuo":
      return {
        path: "minimax/h3-highspeed/text-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution === "480p" ? "480P" : "768P",
          aspect_ratio: any,
          aigc_watermark: false,
        },
      };
    case "grok":
      // This endpoint also makes clips from words alone.
      return {
        path: "xai/grok-imagine-video/v1.5/reference-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution,
          aspect_ratio: frame(["16:9", "4:3", "1:1", "3:4", "9:16"]),
        },
      };
    case "kling45":
      // Kling 4.5 Preview has no sound setting; Kling adds music and sound itself.
      return {
        path: "kling-video/v4.5-preview/text-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution === "480p" ? "480p" : "1080p",
          aspect_ratio: any,
        },
      };
    case "wan3":
      return {
        path: "alibaba/wan-3.0/text-to-video",
        input: {
          prompt,
          duration,
          resolution: o.resolution,
          aspect_ratio: frame(["16:9", "4:3", "1:1", "3:4", "9:16"]),
          generate_audio: true,
        },
      };
    case "cinema":
      // Genre, era, lens and camera are left out, so its director picks them.
      return {
        path: "higgsfield/cinema-studio/4.0",
        input: {
          prompt,
          duration,
          resolution: o.resolution === "480p" ? "480p" : "720p",
          aspect_ratio: any,
          generate_audio: true,
        },
      };
    case "ltx":
      return {
        path: "lightricks/ltx-2.5/text-to-video/fast",
        input: {
          prompt,
          duration,
          resolution: "1080p",
          // 16:9 or 9:16 only: tall frames stay tall.
          aspect_ratio: ["9:16", "3:4"].includes(o.aspect) ? "9:16" : "16:9",
          // Movies are joined at 24 frames a second.
          fps: 24,
          generate_audio: true,
        },
      };
  }
  throw Error("Unsupported model");
}

// An answer that isn't a yes. `status` is 0 when no answer came back at all.
type Refusal = Error & { status?: number; wait?: number };
// Refusals that can clear up by themselves: Higgsfield is busy or down, or our
// balance or key needs attention.
export const mayPass = (e: unknown) => {
  const status = (e as Refusal)?.status;
  return (
    status !== undefined &&
    (status === 0 || status >= 500 || [401, 403, 423, 429].includes(status))
  );
};
async function ask(path: string, body?: unknown, order?: string) {
  if (!hfReady()) throw Error("HF_KEY is missing");
  const answer = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Key " + key(),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(order ? { "Idempotency-Key": order } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  }).catch(() => null);
  const data = await answer?.json().catch(() => null);
  if (answer?.ok) return data ?? {};
  const status = answer?.status ?? 0;
  // Name the setting it refused, never the customer's words.
  const why = Array.isArray(data?.detail)
    ? data.detail.map((d: { loc?: string[]; msg?: string }) => [d.loc, d.msg].flat().join(" ")).join("; ")
    : data?.detail;
  console.warn("Higgsfield refused", path, status || "no answer", String(why ?? "").slice(0, 300));
  throw Object.assign(Error("Higgsfield answered " + status), {
    status,
    wait: Number(answer?.headers.get("retry-after")) || 0,
  });
}
async function patiently<T>(tries: number, call: () => Promise<T>): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await call();
    } catch (e) {
      const { status, wait = 0 } = e as Refusal;
      const soon = status === 0 || status === 429 || (status ?? 0) >= 500;
      if (n >= tries || !soon) throw e;
      await new Promise((r) =>
        setTimeout(r, 1000 * Math.min(20, Math.max(wait, 2 * n))),
      );
    }
  }
}

// The address of an earlier order.
const request = (task: string) =>
  "requests/" + encodeURIComponent(task.slice("hf:".length));
// Orders a clip and returns its task. Asking again with the same order number
// returns the first request, so a lost answer never films or bills it twice.
export function hfSubmit(clip: Clip, order: string = randomUUID(), tries = 3) {
  return patiently(tries, async () => {
    const job = await ask(clip.path, clip.input, order);
    if (typeof job.request_id !== "string") throw Error("No Higgsfield request");
    return "hf:" + job.request_id;
  });
}
// Orders every clip or none: if one is refused, the ones still waiting are cancelled.
export async function hfSubmitAll(clips: Clip[]) {
  const orders = await Promise.allSettled(clips.map((c) => hfSubmit(c)));
  const refused = orders.find((o) => o.status === "rejected");
  if (!refused)
    return orders.map((o) => (o as PromiseFulfilledResult<string>).value);
  await Promise.allSettled(
    orders.map(
      (o) => o.status === "fulfilled" && ask(request(o.value) + "/cancel", {}),
    ),
  );
  throw refused.reason;
}
// url: the finished video; failed: it won't be made (never billed); neither: still filming.
export async function hfResult(
  task: string,
): Promise<{ url?: string; failed?: boolean }> {
  const job = await ask(request(task) + "/status").catch((e) => {
    if ((e as Refusal).status === 404) return { status: "failed", error: "not found" };
    throw e;
  });
  if (["failed", "nsfw", "canceled"].includes(job.status)) {
    console.warn("Higgsfield could not film a clip", task, job.status, String(job.error ?? "").slice(0, 200));
    return { failed: true };
  }
  if (job.status !== "completed") return {};
  const url = job.video?.url;
  return typeof url === "string" && url.startsWith("https://")
    ? { url }
    : { failed: true };
}

// Higgsfield reads photos and sounds from web addresses only, so one sent as data
// is uploaded first. Its files are temporary.
export async function hfUpload(url: string) {
  if (!url.startsWith("data:")) return url;
  const comma = url.indexOf(",");
  let type = url.slice("data:".length, url.indexOf(";")),
    bytes: Buffer = Buffer.from(url.slice(comma + 1), "base64");
  // Sound is taken as WAV only.
  if (type.startsWith("audio/") && type !== "audio/wav") {
    bytes = await toWav(bytes);
    type = "audio/wav";
  }
  return patiently(3, async () => {
    const slot = await ask("files/generate-upload-url", { content_type: type });
    if (![slot.upload_url, slot.public_url].every((u) => String(u).startsWith("https://")))
      throw Error("No Higgsfield upload address");
    const sent = await fetch(slot.upload_url, {
      method: "PUT",
      headers: slot.upload_headers ?? { "Content-Type": type },
      body: new Uint8Array(bytes),
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    }).catch(() => null);
    if (!sent?.ok)
      throw Object.assign(Error("Higgsfield upload failed"), {
        status: sent?.status ?? 0,
      });
    return slot.public_url as string;
  });
}
export async function hfUploads(urls: string[]) {
  const done: string[] = [];
  for (let i = 0; i < urls.length; i += 8)
    done.push(...(await Promise.all(urls.slice(i, i + 8).map(hfUpload))));
  return done;
}

// Asks for the price of a clip from every model at every quality. Estimates are free,
// so a changed model or a bad key shows up in the log before a customer meets it.
export async function checkModels() {
  if (!hfReady()) {
    console.warn("Higgsfield check: HF_KEY is missing, so movies are off");
    return;
  }
  const clips = Object.entries(videoModels).flatMap(([model, m]) =>
    qualities
      .filter((_, i) => m.rates[i] != null)
      .map((resolution) => {
        const o = { prompt: "A quiet lake at sunrise", duration: 10, resolution, aspect: "16:9" };
        return {
          name: model + " " + resolution,
          clip: m.textOnly ? shotClip(model, o) : movieClip(model, o),
        };
      }),
  );
  const o = { prompt: "A quiet lake at sunrise", duration: 10, resolution: "480p", aspect: "16:9" },
    picture = base + "/og-image.png";
  clips.push(
    { name: "happywan first frame", clip: movieClip("happywan", { ...o, first: picture }) },
    { name: "happywan photos", clip: movieClip("happywan", { ...o, images: [picture] }) },
  );
  const answers: string[] = [];
  let refused = 0;
  for (const { name, clip } of clips)
    answers.push(
      name +
        " " +
        (await ask("estimate/" + clip.path, clip.input).then(
          (r) =>
            Number.isFinite(Number(r.usd))
              ? "$" + (Number(r.usd) / 10).toFixed(4) + "/s"
              : "answer " + JSON.stringify(r).slice(0, 160),
          () => (refused++, "REFUSED"),
        )),
    );
  console.info(
    "Higgsfield check: " + (clips.length - refused) + " of " + clips.length + " accepted. " + answers.join(", "),
  );
}
