// USD per generated second at 480p, 720p and 1080p (null: not offered).
// HappyWan runs on its own API (Singapore region):
// https://www.alibabacloud.com/help/en/model-studio/happywan
// https://www.alibabacloud.com/help/en/model-studio/happywan-prime
// Every other model runs on fal.ai, with audio where the model makes it:
// https://fal.ai/models/<endpoint>
export type VideoModel = {
  label: string;
  // The engine's own name, shown under the label.
  maker?: string;
  note: string;
  rates: (number | null)[];
  min: number;
  max: number;
  // Longest clip the model makes at once. Longer movies join several clips.
  clip?: number;
  // Shortest clip it makes, and whether clip lengths must be even. Shorter or
  // odd shots are rendered (and billed) a little longer.
  shotMin?: number;
  even?: boolean;
  // What the model is best at, for the picker and the landing page.
  best?: string;
  fal?: string;
};
export const videoModels: Record<string, VideoModel> = {
  happywan: {
    label: "7Stories Movie",
    maker: "7Stories",
    note: "Standard",
    best: "Every kind of story, photos, voices and long films",
    rates: [0.05, 0.1, 0.2],
    min: 2,
    max: 600,
  },
  "happywan-prime": {
    label: "7Stories Pro",
    maker: "7Stories",
    note: "Faster rendering",
    best: "The same movie quality, rendered faster",
    rates: [0.068, 0.14, 0.28],
    min: 2,
    max: 600,
  },
  seedance26: {
    label: "Seedance 2.6",
    note: "ByteDance · newest · 30s shots",
    best: "Top cinematic quality with sound and lip-synced speech",
    // fal bills tokens: (height x width x seconds x 24) / 1024, $0.0234 per
    // 1,000 at 720p and $0.0256 at 1080p (16:9).
    rates: [null, 0.50544, 1.24416],
    min: 4,
    max: 120,
    clip: 30,
    shotMin: 4,
    fal: "bytedance/seedance-2.6/text-to-video",
  },
  muse: {
    label: "Muse Video 2",
    maker: "Meta",
    note: "Meta · with sound · 30s shots",
    best: "Lively scenes with sound at a low price",
    rates: [null, 0.08, null],
    min: 4,
    max: 120,
    clip: 30,
    shotMin: 4,
    fal: "meta/muse-video-2/text-to-video",
  },
  magi: {
    label: "Magi 2",
    maker: "Sand AI",
    note: "Sand AI · Full HD · 30s shots",
    best: "Long Full HD takes with dialogue, lip sync and music",
    rates: [null, null, 0.1],
    min: 4,
    max: 120,
    clip: 30,
    shotMin: 4,
    fal: "sand-ai/magi-2/text-to-video",
  },
  seedance: {
    label: "Seedance 2.0",
    note: "ByteDance · 15s shots",
    best: "Multi-shot cinematic action and music videos",
    rates: [0.14, 0.3034, 0.682],
    min: 4,
    max: 120,
    clip: 15,
    shotMin: 4,
    fal: "bytedance/seedance-2.0/text-to-video",
  },
  kling: {
    label: "Kling 3",
    note: "Kuaishou · 15s shots",
    best: "Realistic motion, physics and 3D anatomy",
    rates: [0.126, 0.126, 0.126],
    min: 3,
    max: 120,
    clip: 15,
    shotMin: 3,
    fal: "fal-ai/kling-video/v3/standard/text-to-video",
  },
  omni: {
    label: "Gemini Omni",
    maker: "Google",
    note: "Realism with sound · 15s shots",
    best: "Lifelike people, dialogue and natural sound",
    rates: [null, 0.0819, 0.1229],
    min: 3,
    max: 120,
    clip: 15,
    shotMin: 3,
    fal: "google/gemini-omni-flash/v1.2/text-to-video",
  },
  pixverse: {
    label: "PixVerse V7",
    note: "PixVerse · stylized · 60s shots",
    best: "Anime, 3D animation and stylized looks",
    rates: [0.03552, 0.07104, 0.14208],
    min: 3,
    max: 120,
    clip: 60,
    shotMin: 3,
    fal: "pixverse/v7/text-to-video",
  },
  hailuo: {
    label: "Hailuo H3",
    note: "MiniMax · cartoons · 10s shots",
    best: "Family cartoons and Pixar-style animation",
    rates: [0.05, 0.08, 0.16],
    min: 2,
    max: 120,
    clip: 10,
    fal: "minimax/h3-max/text-to-video",
  },
  grok: {
    label: "Grok Imagine",
    note: "xAI · 10s shots",
    best: "Quick, punchy social clips",
    rates: [0.05, 0.07, null],
    min: 2,
    max: 120,
    clip: 10,
    fal: "xai/grok-imagine-video/text-to-video",
  },
  ltx: {
    label: "LTX-2.3 Fast",
    note: "Lightricks · Full HD value · 20s shots",
    best: "Low-cost Full HD scenes, products and portraits",
    rates: [null, null, 0.06],
    min: 6,
    max: 120,
    clip: 20,
    shotMin: 6,
    even: true,
    fal: "fal-ai/ltx-2.3/text-to-video/fast",
  },
  vidu: {
    label: "Vidu Q3 Turbo",
    note: "Shengshu · budget · 16s shots",
    best: "Budget clips with steady characters",
    rates: [0.035, 0.077, 0.077],
    min: 2,
    max: 120,
    clip: 16,
    fal: "fal-ai/vidu/q3/text-to-video/turbo",
  },
};
// The models customers can choose: every model above.
export const offerOnlyHappyWan = false;
export const offered = (key: string) => Object.hasOwn(videoModels, key);
export const videoRates = Object.fromEntries(
  Object.entries(videoModels).map(([k, m]) => [k, m.rates]),
) as Record<string, (number | null)[]>;
// A model the brief asks for by name, such as "make it with Kling".
export function namedModel(text: string) {
  const names: [RegExp, string][] = [
    [/\bseedance 2\.6\b/i, "seedance26"],
    [/\bseedance\b/i, "seedance"],
    [/\bmuse( video)?\b/i, "muse"],
    [/\bmagi\b/i, "magi"],
    [/\bkling\b/i, "kling"],
    [/\bpix ?verse\b/i, "pixverse"],
    [/\b(hailuo|minimax)\b/i, "hailuo"],
    [/\bgrok\b/i, "grok"],
    [/\b(gemini( omni)?|veo)\b/i, "omni"],
    [/\b(ltx|lightricks)\b/i, "ltx"],
    [/\bvidu\b/i, "vidu"],
    [/\bhappy ?wan (pro|prime)\b/i, "happywan-prime"],
    [/\bhappy ?wan\b/i, "happywan"],
  ];
  return names.find(([re]) => re.test(text))?.[1];
}
// HappyWan is the default. Without a named model, Astra moves off it only for
// looks HappyWan doesn't make as well: realistic 3D anatomy, anime and cartoons.
// In tests Hailuo drew a clean 2D cartoon from words alone. /api/astra reads
// the brief more closely for signed-in customers.
export function suggestModel(text: string): string | undefined {
  // Realistic 3D medical and science explainers, such as a look inside the body.
  if (explainer(text)) return "kling";
  // Anime and other drawn looks suit PixVerse; other cartoons suit Hailuo.
  if (/\b(anime|manga|ghibli|claymation|comic book)\b/i.test(text))
    return "pixverse";
  if (animated(text)) return "hailuo";
  return undefined;
}
// The model Astra uses: one named in the brief, else one suited to the scene
// that can make this length. Photos, audio or a starting frame need HappyWan.
export function astraPick(text: string, length: number, media: boolean) {
  const fits = (k: string | undefined, anyLength: boolean): k is string =>
    !!k &&
    (!videoModels[k].fal ||
      ((anyLength || length <= videoModels[k].max) && !media));
  const named = namedModel(text),
    guess = suggestModel(text);
  // A model asked for by name is used even if it shortens the movie to its limit.
  return fits(named, true)
    ? named
    : fits(guess, false)
      ? guess
      : "happywan";
}
// Words in a brief about realistic 3D anatomy, medicine or science.
export const explainer = (text: string) =>
  /\b(anatomy|anatomical|organs?|human body|inside (the|your|a|my) body|medical|surgery|surgical|biology|microscopic|magnified|blood ?cells?|red blood|bloodstream|arter(y|ies)|veins?|ventricles?|aortic|digestive|digestion|intestines?|colon|esophagus|stomach|vocal cords?|lungs?|kidneys?|liver|bacteria|virus(es)?|dna|molecules?|neurons?|3d render(ed|ing)?|cgi|scientific|science explainer)\b/i.test(
    text,
  );
// Lengths of the clips a fal model makes for a movie of this length.
export function clips(total: number, model: string) {
  const m = videoModels[model];
  // Models that only make even lengths get even shots, split in 2s steps.
  if (m.even && m.clip) {
    const units = Math.ceil(total / 2),
      n = Math.ceil((units * 2) / m.clip),
      base = Math.floor(units / n);
    return Array.from(
      { length: n },
      (_, i) => (base + (i < units - base * n ? 1 : 0)) * 2,
    );
  }
  const n = Math.ceil(total / (m.clip ?? total));
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => base + (i < total - base * n ? 1 : 0));
}
// The length a model actually renders for a shot of this length.
export function shotLength(seconds: number, model: string) {
  const m = videoModels[model];
  const n = Math.max(m.shotMin ?? 1, seconds);
  return m.even ? n + (n % 2) : n;
}
// Seconds a model renders and bills for a movie of this length.
export function billedSeconds(total: number, model: string) {
  if (!videoModels[model]?.fal) return total;
  return splitTime(total)
    .flatMap((n) => clips(n, model))
    .reduce((a, n) => a + shotLength(n, model), 0);
}
// Words in a brief that ask for an animated look.
export const animated = (text: string) =>
  /\b(cartoons?|animated|animation|anime|pixar|disney|claymation|comic|toon|2d|3d animation)\b/i.test(
    text,
  );
export const qualities = ["480p", "720p", "1080p"];
// USD per million input, cached input and output tokens.
export const writers = {
  "gpt-4o-mini": [0.15, 0.075, 0.6],
  "gpt-4.1": [2, 0.5, 8],
};
export function writing(
  model: string,
  input: number,
  cached: number,
  output: number,
) {
  const [a, b, c] = writers[model as keyof typeof writers];
  return ((input - cached) * a + cached * b + output * c) / 1e6;
}
export const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
export const cents = (apiUSD: number) => Math.round(apiUSD * 800 + 1e-8);
export type Selection = {
  assetMode: string;
  videoModel: string;
  resolution: string;
  duration: number;
  model: string;
  // Set when the movie continues an earlier one. Offers apply to new movies only.
  extend?: unknown;
};
// Launch offers for new 7Stories Movie (HappyWan) films at 480p or 720p.
// The first movie of an account, up to 10 seconds, costs $1.
// Until January 1 (UTC), any movie up to 15 seconds costs $4.99.
export const firstMovie = { seconds: 10, cents: 100 };
export const holiday = { seconds: 15, cents: 499, ends: Date.UTC(2027, 0, 2) };
// Who is buying, as the server knows it. In the browser the studio sets this
// from /api/me; on the server the generate route passes it to quote().
export type Shopper = { first?: boolean; now?: number };
let browserShopper: Shopper = {};
export const setShopper = (s: Shopper) => {
  if (typeof window !== "undefined") browserShopper = s;
};
const shopperNow = () => (typeof window === "undefined" ? {} : browserShopper);
export function offer(s: Selection, shopper: Shopper = shopperNow()) {
  if (
    s.extend ||
    !["video", "both"].includes(s.assetMode) ||
    s.videoModel !== "happywan" ||
    !["480p", "720p"].includes(s.resolution)
  )
    return null;
  if (shopper.first && s.duration <= firstMovie.seconds)
    return { name: "First movie price", cents: firstMovie.cents };
  if ((shopper.now ?? Date.now()) < holiday.ends && s.duration <= holiday.seconds)
    return { name: "Christmas price", cents: holiday.cents };
  return null;
}
export const holidayOn = (now = Date.now()) => now < holiday.ends;
export function quote(s: Selection, shopper?: Shopper) {
  const video = ["video", "both"].includes(s.assetMode);
  const image = ["image", "both"].includes(s.assetMode);
  const engine = Object.hasOwn(videoModels, s.videoModel)
    ? videoModels[s.videoModel]
    : undefined;
  const rate = engine?.rates[qualities.indexOf(s.resolution)];
  if (
    !(Object.hasOwn(writers, s.model) || (video && s.model === "direct")) ||
    !["text", "image", "video", "both"].includes(s.assetMode) ||
    (video &&
      (!engine ||
        !rate ||
        !Number.isInteger(s.duration) ||
        s.duration < engine.min ||
        s.duration > engine.max))
  )
    throw Error("Unsupported selection");
  const motion = video ? rate! * billedSeconds(s.duration, s.videoModel) : 0;
  const script =
    s.model === "direct"
      ? 0
      : writing(s.model, 12000, 0, video && s.duration > 180 ? 4200 : 1600);
  // GPT Image 1, medium, <= 2k text and 2k image tokens
  const cover = image ? 0.01 + 0.08 : 0;
  const full =
    !script && !cover
      ? cents(motion)
      : Math.ceil((motion + script + cover) * 800 - 1e-8);
  const deal = offer(s, shopper ?? shopperNow());
  return {
    motion,
    script,
    cover,
    // The regular price, shown crossed out when an offer is cheaper.
    full,
    deal: deal && deal.cents < full ? deal.name : undefined,
    max: deal ? Math.min(full, deal.cents) : full,
  };
}
// Switch model, keeping the length and quality where the new model allows them.
export function withModel(settings: Selection, key: string): Selection {
  const m = videoModels[key];
  const duration = Math.max(m.min, Math.min(m.max, settings.duration));
  // Keep the quality if the model offers it, else the next one up it offers.
  const at = Math.max(0, qualities.indexOf(settings.resolution)),
    up = m.rates.findIndex((r, i) => i >= at && r != null),
    resolution = qualities[
      up >= 0 ? up : m.rates.findLastIndex((r) => r != null)
    ];
  return { ...settings, videoModel: key, duration, resolution };
}
export function splitTime(total: number) {
  const parts = [];
  while (total > 45) {
    const length = total === 46 ? 44 : 45;
    parts.push(length);
    total -= length;
  }
  return [...parts, total];
}

export const preview: Selection = {
  assetMode: "video",
  model: "direct",
  videoModel: "happywan",
  duration: 5,
  resolution: "480p",
};
export function fitBudget(settings: Selection, balance: number) {
  if (settings.assetMode !== "video") return null;
  for (const base of [
    settings,
    { ...settings, videoModel: "happywan", resolution: "480p" },
  ]) {
    for (let duration = settings.duration; duration >= 2; duration--) {
      const option = { ...base, duration };
      try {
        if (quote(option).max <= Math.round(balance * 5)) return option;
      } catch {
        // Shorter than this model allows, or a quality it doesn't offer.
      }
    }
  }
  return null;
}
// Four low-detail GPT-4o mini images at 2,833 tokens each, plus instructions.
export const referenceMax = Math.ceil(
  writing("gpt-4o-mini", 12000, 0, 450) * 800,
);
// Balances are stored in 5-cent units; show them to people as dollars.
export const balanceCents = (units: number) => Math.round(units * 5);
export const money = (units: number) => usd(balanceCents(units));
