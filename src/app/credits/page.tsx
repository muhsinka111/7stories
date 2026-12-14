import { checkoutEnabled } from "@/lib/checkout";
export const dynamic = "force-dynamic";
import { videoRates, usd, cents } from "@/lib/rates";
import Link from "next/link";
import type { Metadata } from "next";
import { PLANS, CREDIT_PACKS } from "@/lib/credits";
import BuyButton from "@/components/BuyButton";

export const metadata: Metadata = {
  title: "Credits & pricing — 7stories",
  description:
    "Buy credits or pick a plan to generate AI stories, images, and films.",
};

export default function CreditsPage() {
  return (
    <main className="min-h-screen px-6 py-16">
      <div className="max-w-5xl mx-auto">
        <Link href="/" className="text-sm text-[--muted] hover:text-[--ink]">
          ← Back to 7stories
        </Link>
        <p className="mono text-xs uppercase tracking-[0.3em] text-[--accent] mt-8 mb-3">
          Pricing
        </p>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-3">
          Credits & plans
        </h1>
        <p className="text-[--muted] max-w-xl mb-12">
          One credit is worth $0.05. Your first 50 credits are included. The
          studio shows your maximum before you generate and returns any unused
          balance.
        </p>
        <section className="grid sm:grid-cols-2 gap-5 mb-12">
          {["HappyWan", "HappyWan Prime"].map((name, i) => (
            <article key={name} className="card p-6">
              <h2 className="text-xl font-bold">{name}</h2>
              <p className="text-sm mb-4">5 seconds · Video with sound</p>
              {["480p", "720p", "1080p"].map((q, j) => (
                <p
                  key={q}
                  className="flex justify-between py-2 border-t border-white/10"
                >
                  {q}
                  <b>
                    {usd(
                      cents(
                        videoRates[i ? "happywan-prime" : "happywan"][j] * 5,
                      ),
                    )}
                  </b>
                </p>
              ))}
              <p className="mt-4 text-sm">
                Plus writing · up to $0.03 with GPT-4o mini or $0.30 with
                GPT-4.1.
              </p>
              <Link
                className="btn btn-primary mt-5"
                href="/dashboard?create=video"
              >
                Open studio
              </Link>
            </article>
          ))}
        </section>
        {/* A-la-carte packs */}
        <h2 className="text-sm uppercase tracking-widest text-[--muted] mb-4">
          Credit packs
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CREDIT_PACKS.map((pack) => (
            <div key={pack.key} className="card p-7 flex flex-col">
              {pack.per && (
                <span className="self-start text-[10px] uppercase tracking-widest mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 mb-3">
                  {pack.per}
                </span>
              )}
              <h3 className="text-lg font-bold">{pack.name}</h3>
              <div className="text-3xl font-black mt-1">
                {pack.credits.toLocaleString()}
                <span className="text-sm font-normal text-[--muted]">
                  {" "}
                  credits
                </span>
              </div>
              <p className="text-sm text-[--muted] mb-6 mt-1">
                ${pack.usd} ·{" "}
                {pack.per === "best value"
                  ? `${Math.round((pack.usd / (pack.credits / 100)) * 100) / 100}c / credit`
                  : `${Math.round((pack.usd / pack.credits) * 100) / 100}c / credit`}
              </p>
              <div className="mt-auto">
                <BuyButton
                  live={checkoutEnabled()}
                  packageKey={pack.key}
                  credits={pack.credits}
                  usd={pack.usd}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-[--muted] mt-10 max-w-xl">
          {checkoutEnabled()
            ? "Checkout is handled by Stripe."
            : "Orders are requests only. No payment is taken here."}{" "}
          <Link href="/dashboard?tab=billing">View billing history →</Link>
        </p>
      </div>
    </main>
  );
}
