"use client";
import { useState, useEffect } from "react";
import { CREDIT_PACKS } from "@/lib/credits";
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
      say("Credits appear when Stripe confirms payment.");
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);
  const rows =
    data?.history.filter(
      (r) =>
        filter === "All" || (filter === "Orders" ? r.cents > 0 && r.status !== "adjusted" : r.cents <= 0 && r.status !== "adjusted"),
    ) || [];
  const csv = [
    "Date,Status,USD,Credits,Reference",
    ...rows.map((r) =>
      [
        r.created_at,
        r.status,
        (r.cents / 100).toFixed(2),
        r.cents / 5,
        r.id,
      ].join(","),
    ),
  ].join("\n");
  return (
    <section className="wallet7">
      <h1>Billing & credits</h1>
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
              <small>Available credits</small>
              <strong>{data.account.balance.toLocaleString()}</strong>
              {usd(Math.round(data.account.balance * 5))} available
            </article>
            <article>
              <small>Reserved for generation</small>
              <strong>{data.account.reserved / 5}</strong>Unused credits return
              automatically
            </article>
            <article>
              <small>Used this month</small>
              <strong>{usd(data.account.spent)}</strong>
              {data.account.spent / 5} credits
            </article>
          </div>
          <h2>Add credits</h2>
          <p>
            20 credits = $1.{" "}
            {data.checkout
              ? "One-time purchase through Stripe. Smartseek may appear on your statement."
              : "Requests are reviewed manually. No payment is taken here."}
          </p>
          <div className="balances7 packs7">
            {CREDIT_PACKS.map((pack) => (
              <article key={pack.key}>
                <small>{pack.name}</small>
                <strong>
                  {pack.credits.toLocaleString()} <em>credits</em>
                </strong>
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
                <small>{Math.abs(r.cents) / 5} credits</small>
              </div>
            </div>
          ))}
          {!rows.length && <p>No activity here yet.</p>}
        </>
      )}
    </section>
  );
}
