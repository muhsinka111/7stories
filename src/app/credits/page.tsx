import { checkoutEnabled } from "@/lib/checkout";
export const dynamic = "force-dynamic";
import Calculator from "@/components/Calculator";
import Link from "next/link";
import type { Metadata } from "next";
import { preview, quote } from "@/lib/rates";
import { CREDIT_PACKS, packCredits, packMinutes } from "@/lib/credits";
import BuyButton from "@/components/BuyButton";

export const metadata: Metadata = {
  alternates:{canonical:"/credits"},
  title: "Pricing | 7Stories",
  description:
    "Buy minutes of 7Stories movie time. See the price of each movie before you make it.",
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
          Buy 7Stories minutes
        </h1>
        <p className="text-[--muted] max-w-xl mb-12">
          One product: you buy minutes of 7Stories movie time and
          spend them on the movies and stories you make. Every video shows its
          price before you create it. New accounts start with $2.50 free, and
          anything unused stays in your balance.
        </p>
        <Calculator /> {/* A-la-carte packs */}
        <h2 className="text-sm uppercase tracking-widest text-[--muted] mb-4">
          Add funds
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CREDIT_PACKS.map((pack) => (
            <div key={pack.key} className="card p-7 flex flex-col">
              {pack.bonusCredits ? (
                <span className="self-start text-[10px] uppercase tracking-widest mono px-2 py-0.5 rounded-full bg-[--accent]/15 text-[--accent] mb-3">
                  {pack.per}
                </span>
              ) : null}
              <h3 className="text-lg font-bold">{pack.name}</h3>
              <div className="text-3xl font-black mt-1">
                ${pack.usd.toLocaleString("en-US")}
                <span className="text-sm font-normal text-[--muted]">
                  {" "}
                  {pack.bonusCredits ? "pack" : "balance"}
                </span>
              </div>
              {pack.bonusCredits ? (
                <p className="text-sm text-[--accent] mt-1">
                  ${(packCredits(pack) * 5 / 100).toLocaleString("en-US")} balance: ${pack.usd.toLocaleString("en-US")} + $
                  {(pack.bonusCredits * 5 / 100).toLocaleString("en-US")} free ({pack.bonusMinutes720} bonus minutes at 720p).
                </p>
              ) : null}
              <p className="text-sm text-[--muted] mb-6 mt-1">
                {pack.usd >= 500 ? (
                  <>
                    About {packMinutes(pack, 24)} minutes at 480p · {packMinutes(pack, 48)} minutes at 720p ·{" "}
                    {packMinutes(pack, 96)} minutes at 1080p.
                  </>
                ) : (
                  <>
                    About{" "}
                    {Math.floor((((pack.credits * 5) / quote(preview).max) * 5) / 6) / 10}{" "}
                    minutes of 7Stories movie at 480p (
                    {Math.floor((pack.credits * 5) / quote(preview).max)} five-second
                    movies).
                  </>
                )}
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
            ? "Stripe handles this one-time payment. Smartseek may appear on your statement. Funds go to the verified checkout email."
            : "Orders are requests only. No payment is taken here."}{" "}
          <Link href="/dashboard?tab=billing">View billing history →</Link>
        </p>
      </div>
    </main>
  );
}
