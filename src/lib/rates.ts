// USD per generated second at 480p, 720p and 1080p (null: not offered).
// HappyWan runs on its own API (Singapore region):
// https://www.alibabacloud.com/help/en/model-studio/happywan
// https://www.alibabacloud.com/help/en/model-studio/happywan-prime
// Every other model runs on fal.ai, with audio where the model makes it:
// https://fal.ai/models/<endpoint>
export type VideoModel = {
  label: string;
  note: string;
  rates: (number | null)[];
  min: number;
  max: number;
  // Longest clip the model makes at once. Longer movies join several clips.
  clip?: number;
  fal?: string;
};
export const videoModels: Record<string, VideoModel> = {
  happywan: {
    label: "Movie",
    note: "Standard",
    rates: [0.05, 0.1, 0.2],
    min: 2,
    max: 600,
  },
  "happywan-prime": {
    label: "Pro",
    note: "Faster rendering",
    rates: [0.068, 0.14, 0.28],
    min: 2,
    max: 600,
  },
  seedance: {
    label: "Seedance 2.0",
    note: "ByteDance · 15s shots",
    rates: [0.14, 0.3034, 0.682],
    min: 4,
    max: 120,
    clip: 15,
    fal: "bytedance/seedance-2.0/text-to-video",
  },
  kling: {
    label: "Kling 3",
    note: "Kuaishou · 15s shots",
    rates: [0.126, 0.126, 0.126],
    min: 3,
    max: 120,
    clip: 15,
    fal: "fal-ai/kling-video/v3/standard/text-to-video",
  },
  pixverse: {
    label: "PixVerse V6",
    note: "Cartoon and anime · 15s shots",
    rates: [0.045, 0.06, 0.115],
    min: 2,
    max: 120,
    clip: 15,
    fal: "fal-ai/pixverse/v6/text-to-video",
  },
  hailuo: {
    label: "Hailuo H3",
    note: "MiniMax · 10s shots",
    rates: [0.05, 0.08, 0.16],
    min: 2,
    max: 120,
    clip: 10,
    fal: "minimax/h3-max/text-to-video",
  },
  grok: {
    label: "Grok Imagine",
    note: "xAI · 10s shots",
    rates: [0.05, 0.07, null],
    min: 2,
    max: 120,
    clip: 10,
    fal: "xai/grok-imagine-video/text-to-video",
  },
};
export const videoRates = Object.fromEntries(
  Object.entries(videoModels).map(([k, m]) => [k, m.rates]),
) as Record<string, (number | null)[]>;
// A model the brief asks for by name, such as "make it with Kling".
export function namedModel(text: string) {
  const names: [RegExp, string][] = [
    [/\bseedance\b/i, "seedance"],
    [/\bkling\b/i, "kling"],
    [/\bpix ?verse\b/i, "pixverse"],
    [/\b(hailuo|minimax)\b/i, "hailuo"],
    [/\bgrok\b/i, "grok"],
    [/\bhappy ?wan (pro|prime)\b/i, "happywan-prime"],
    [/\bhappy ?wan\b/i, "happywan"],
  ];
  return names.find(([re]) => re.test(text))?.[1];
}
// Without a named model, Astra picks one for the kind of scene described.
export function suggestModel(text: string) {
  // Realistic 3D medical and science explainers, such as a look inside the body.
  if (explainer(text)) return "kling";
  if (animated(text)) return "pixverse";
  if (
    /\b(says?|said|speaks?|talk(s|ing)?|dialogue|conversation|interview|sings?|singing|song|rap(s|ping)?|music video|lip ?sync|podcast|monologue|speech)\b|["“][^"”]{4,}["”]/i.test(
      text,
    )
  )
    return "seedance";
  if (
    /\b(action|chase|fight(s|ing)?|battle|race|racing|sports?|football|soccer|basketball|dance|dancing|stunt|explosion|superhero|parkour|skate|surf(ing)?|crash)\b/i.test(
      text,
    )
  )
    return "kling";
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
  const n = Math.ceil(total / (m.clip ?? total));
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => base + (i < total - base * n ? 1 : 0));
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
};
export function quote(s: Selection) {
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
  const motion = video ? rate! * s.duration : 0;
  const script =
    s.model === "direct"
      ? 0
      : writing(s.model, 12000, 0, video && s.duration > 180 ? 4200 : 1600);
  // GPT Image 1, medium, <= 2k text and 2k image tokens
  const cover = image ? 0.01 + 0.08 : 0;
  return {
    motion,
    script,
    cover,
    max:
      !script && !cover
        ? cents(motion)
        : Math.ceil((motion + script + cover) * 800 - 1e-8),
  };
}
// Switch model, keeping the length and quality where the new model allows them.
export function withModel(settings: Selection, key: string): Selection {
  const m = videoModels[key];
  const duration = Math.max(m.min, Math.min(m.max, settings.duration));
  const resolution =
    m.rates[qualities.indexOf(settings.resolution)] != null
      ? settings.resolution
      : "720p";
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
