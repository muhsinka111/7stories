"use client";
import { useState, useEffect } from "react";
import { CREDIT_PACKS, packCredits, packMinutes } from "@/lib/credits";
import { usd } from "@/lib/rates";
import BuyButton from "./BuyButton";
type Entry = {
  id: string;
  created_at: string;
  label: string;
  status: string;
  cents: number;
};
type Wallet = {
  account: { balance: number; reserved: number; spent: number; plan: string };
  history: Entry[];
  checkout: boolean;
};
export default function Billing() {
  const [data, set] = useState<Wallet>(),
    [message, say] = useState(""),
    [error, fail] = useState(""),
    [filter, choose] = useState("All");
  async function load() {
    try {
      const r = await fetch("/api/billing", { cache: "no-store" });
      if (!r.ok) {
        fail(
          r.status === 401
            ? "Sign in to see your balance and payment history."
            : "Unable to load your balance.",
        );
        return;
      }
      set(await r.json());
      fail("");
      window.dispatchEvent(new Event("creditsChanged"));
    } catch {
      fail("Unable to load your balance.");
    }
  }
  useEffect(() => {
    load();
    const status = new URLSearchParams(location.search).get("payment");
    if (status === "cancelled") say("Checkout cancelled.");
    if (status === "returned")
      say("Funds appear when Stripe confirms payment.");
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);
  const rows =
    data?.history.filter(
      (r) =>
        filter === "All" || (filter === "Orders" ? r.cents > 0 && r.status !== "adjusted" : r.cents <= 0 && r.status !== "adjusted"),
    ) || [];
  const csv = [
    "Date,Status,USD,Reference",
    ...rows.map((r) =>
      [
        r.created_at,
        r.status,
        (r.cents / 100).toFixed(2),
        r.id,
      ].join(","),
    ),
  ].join("\n");
  return (
    <section className="wallet7">
      <h1>Billing</h1>
      {error ? (
        <p role="alert">
          {error} <a href="/login">Sign in →</a>
        </p>
      ) : !data ? (
        <p>Loading your balance…</p>
      ) : (
        <>
          {message && <p role="status">{message}</p>}
          <p className="capitalize">{data.account.plan} plan</p>
          <div className="balances7">
            <article>
              <small>Your balance</small>
              <strong>{usd(Math.round(data.account.balance * 5))}</strong>
              Ready to spend on movies
            </article>
            <article>
              <small>Reserved for generation</small>
              <strong>{usd(data.account.reserved)}</strong>Anything unused returns
              automatically
            </article>
            <article>
              <small>Used this month</small>
              <strong>{usd(data.account.spent)}</strong>
              Spent on movies and stories
            </article>
          </div>
          <h2>Add funds</h2>
          <p>
            Each video shows its price before you make it.{" "}
            {data.checkout
              ? "One-time purchase through Stripe. Smartseek may appear on your statement."
              : "Requests are reviewed manually. No payment is taken here."}
          </p>
          <div className="balances7 packs7">
            {CREDIT_PACKS.map((pack) => (
              <article key={pack.key}>
                <small>{pack.name}{pack.bonusCredits ? " · includes " + pack.bonusMinutes720 + " bonus minutes" : ""}</small>
                <strong>
                  {usd(pack.usd * 100)} <em>{pack.bonusCredits ? "pack" : "balance"}</em>
                </strong>
                {pack.usd >= 500 && (
                  <span>
                    {usd(packCredits(pack) * 5)} balance{" "}
                    · about {packMinutes(pack, 24)} min at 480p · {packMinutes(pack, 48)} min at 720p · {packMinutes(pack, 96)} min at 1080p
                  </span>
                )}
                <BuyButton
                  packageKey={pack.key}
                  credits={pack.credits}
                  usd={pack.usd}
                  live={data.checkout}
                  onOrder={() => {
                    say("Request recorded. Check Orders below.");
                    choose("Orders");
                    load();
                  }}
                />
              </article>
            ))}
          </div>
          <div className="toolbar7">
            <h2>Recent activity</h2>
            <a
              download="7stories-activity.csv"
              href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
            >
              Export CSV ↓
            </a>
          </div>
          <div className="toolbar7">
            {["All", "Usage", "Orders"].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => choose(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {rows.map((r) => (
            <div className="entry7" key={r.id}>
              <div>
                <b>{r.label}</b>
                <small>
                  {new Date(r.created_at).toLocaleString()} · {r.status}
                </small>
              </div>
              <div>
                {r.cents < 0 ? "−" : r.cents > 0 ? "+" : ""}
                {usd(Math.abs(r.cents))}
              </div>
            </div>
          ))}
          {!rows.length && <p>No activity here yet.</p>}
        </>
      )}
    </section>
  );
}
