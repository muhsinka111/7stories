// URL of each video model's page, /models/<slug>. Kept apart from seoPages.ts so
// the model cards (client side) can link to them without loading the page copy.
export const modelSlugs: Record<string, string> = {
  happywan: "happywan",
  kling45: "kling-4-5-preview",
  wan3: "wan-3",
  cinema: "cinema-studio-4",
  seedance26: "seedance-2-6",
  muse: "muse-video-2",
  magi: "magi-2",
  seedance: "seedance-2",
  kling: "kling-3",
  pixverse: "pixverse-v7",
  hailuo: "hailuo-h3",
  grok: "grok-imagine",
  ltx: "ltx-2-5",
};
export const modelHref = (key: string) =>
  modelSlugs[key] ? "/models/" + modelSlugs[key] : "/models";
