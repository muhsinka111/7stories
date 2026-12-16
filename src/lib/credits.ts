// Credit packages & subscription plans for 7stories.

export interface Plan {
  key: string;
  name: string;
  tagline: string;
  creditsPerMonth: number;
  usd: number;
  highlight?: boolean;
}

export const PLANS: Plan[] = [
  { key: "free", name: "Free", tagline: "Try the studio", creditsPerMonth: 50, usd: 0 },
  { key: "pro", name: "Pro", tagline: "For creators & founders", creditsPerMonth: 1000, usd: 19, highlight: true },
  { key: "studio", name: "Studio", tagline: "For agencies & teams", creditsPerMonth: 5000, usd: 49 },
];

export interface CreditPack {
  key: string;
  name: string;
  credits: number;
  usd: number;
  per?: string;
  // Extra balance included free, in credits (5-cent units), and the bonus in 720p minutes.
  bonusCredits?: number;
  bonusMinutes720?: number;
}

// 1 credit = $0.05 of balance. At the unchanged rates, 720p costs $48 per minute = 960 credits.
export const CREDITS_PER_720P_MINUTE = 960;

// Balance credited by a pack, including any bonus, in credits.
export const packCredits = (p: { credits: number; bonusCredits?: number }) => p.credits + (p.bonusCredits ?? 0);
// Minutes of movie this pack's balance buys at a per-minute customer price in dollars.
export const packMinutes = (p: CreditPack, usdPerMinute: number) => Math.floor((packCredits(p) * 5) / usdPerMinute) / 100;

export const CREDIT_PACKS: CreditPack[] = [
  { key: "pack_small", name: "Starter pack", credits: 100, usd: 5 },
  { key: "pack_medium", name: "Creator pack", credits: 500, usd: 25 },
  { key: "pack_large", name: "Studio pack", credits: 2000, usd: 100 },
  { key: "pack_producer", name: "Producer pack", credits: 10000, usd: 500 },
  {
    key: "pack_director",
    name: "Director pack",
    credits: 20000,
    usd: 1000,
    bonusCredits: 10 * CREDITS_PER_720P_MINUTE,
    bonusMinutes720: 10,
    per: "$1,000 · includes 10 bonus minutes",
  },
];

export function getCreditPack(key: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.key === key);
}
