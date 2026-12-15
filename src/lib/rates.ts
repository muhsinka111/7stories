// USD by region (Singapore) per generated second. Inputs are stills or text only.
// https://www.alibabacloud.com/help/en/model-studio/happywan
// https://www.alibabacloud.com/help/en/model-studio/happywan-prime
export const videoRates = {
  happywan: [0.05, 0.1, 0.2],
  "happywan-prime": [0.068, 0.14, 0.28],
};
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
  const rate =
    videoRates[s.videoModel as keyof typeof videoRates]?.[
      qualities.indexOf(s.resolution)
    ];
  if (
    !(Object.hasOwn(writers, s.model) || (video && s.model === "direct")) ||
    !["text", "image", "video", "both"].includes(s.assetMode) ||
    (video &&
      (!rate ||
        !Number.isInteger(s.duration) ||
        s.duration < 2 ||
        s.duration > 600))
  )
    throw Error("Unsupported selection");
  const motion = video ? rate * s.duration : 0;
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
      if (quote(option).max <= Math.round(balance * 5)) return option;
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
